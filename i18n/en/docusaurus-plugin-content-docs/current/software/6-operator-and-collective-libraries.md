---
title: "Layer 6: Operator and Collective Libraries"
description: How operation descriptors and preferences become reusable compute or communication execution plans.
tags:
  - software
  - inference-stack
  - operator-library
  - collective-communication
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 7
slug: /software/operator-and-collective-libraries/
---

# Layer 6: Operator and Collective Libraries {#layer-7-operator-and-collective-libraries}

## Summary {#summary}

This layer exposes reusable computation and communication primitives through
stable operation-level APIs. A caller describes *what primitive is needed*;
the library validates the descriptor and selects, configures, or generates a
concrete implementation for a device and, for collectives, a communicator and
topology.

The boundary is the delegated implementation choice. Callers can request GEMM,
convolution, attention, normalization, all-reduce, or all-gather without owning
every device-specific kernel that implements it.

## Inputs {#abstraction-boundary}

Libraries are not simply “below the runtime.” A compiler or execution engine
often constructs a library request, while the library uses Layer 5 to enqueue
its chosen implementation.

### Upstream inputs {#upstream-inputs}

A compute-primitive request commonly includes operation kind and semantics,
tensor shapes/strides/layouts/dtypes, scalar coefficients or epilogue, input and
output buffers, device/stream handle, and workspace pointer.

A collective request additionally includes communicator/ranks, send and receive
buffers, element count/type, reduction operation when applicable, root when
applicable, and submission stream. These fields define semantics such as which
rank owns which slice; they are not optional performance hints.

### Layer-local parameters {#layer-local-parameters}

Library-specific controls include heuristic mode, algorithm or engine choice,
workspace limit, determinism/numerical preferences, autotuning budget, cached
plan, channel/chunk parameters, transport policy, and permitted preprocessing or
weight packing.

The caller's input tensor is runtime data. A transformed copy of a constant
weight may become library-owned cached state. The workspace limit and heuristic
mode are Layer-6 optimization parameters.

### Concrete input example {#input-example}

```text
operation request:
  D = GELU(A @ B + bias)
  A: f16[4,128], row-major, device_ptr=a
  B: f16[128,256], packed_weight, device_ptr=b
  bias: f16[256], D: f16[4,256]
  compute_type=f32_accumulate, stream=s0

layer-local preferences:
  workspace_limit=64 MiB
  deterministic=true
  allow_jit=false
  plan_cache_key=(device, shapes, layouts, dtypes, epilogue)
```

The tensor descriptors and epilogue come from the caller's computation. The
workspace, determinism, and search/cache policy control this layer.

For a tensor-parallel projection, a separate collective input might be
`all_reduce(sum, f16[4,256], communicator=tp_group, stream=s0)`.

## Internal abstraction {#internal-abstraction}

The library converts each request into a **validated problem descriptor and
execution plan**:

| Entity | Information represented |
| --- | --- |
| Operation graph/primitive descriptor | Mathematical operation, attributes, tensor descriptors, and dependencies |
| Communicator/collective descriptor | Rank set, operation, count/type, root, and buffer placement |
| Candidate implementation | Support conditions, engine/kernel family, tunable knobs, numerical behavior |
| Execution plan | Selected candidate, packed operands, workspace, launch sequence, and compatibility key |
| Handle/context | Device/runtime association, stream, caches, and library state |

The descriptor separates operation semantics from implementation. cuDNN's Graph
API, for example, represents an operation graph independently of candidate
engines and engine configurations; heuristics or autotuning then choose an
execution plan. oneDNN similarly distinguishes primitive descriptors from
primitive execution.

### Concrete abstraction example {#abstraction-example}

```text
ProblemDescriptor gemm_gelu_42:
  M=4, N=256, K=128
  layouts=(row_major, packed_B_v3, row_major)
  types=(f16, f16, f16), accumulation=f32
  epilogue=bias+gelu

candidates:
  plan_17 {workspace=48 MiB, deterministic=true,  jit=false}
  plan_23 {workspace=96 MiB, deterministic=true,  jit=false}  # filtered: too large
  plan_31 {workspace=8 MiB,  deterministic=false, jit=true}   # filtered: policy

selected ExecutionPlan:
  plan_17, packed_weight=B_pack, workspace=48 MiB
```

The plan may internally contain one fused kernel or several launches. The caller
relies on the descriptor semantics and plan requirements, not its private tile
schedule.

## Optimizations and decisions {#optimization-targets}

| Decision | Optimization target | Constraint |
| --- | --- | --- |
| Candidate filtering and dispatch | Low primitive latency with supported shapes/types | Correctness, workspace, determinism |
| Heuristic selection or autotuning | Better plan for the concrete problem | Search cost and cache validity |
| Weight packing/preprocessing | Reuse-friendly device access | Packing time, extra storage, weight lifetime |
| Epilogue/small-graph fusion | Avoid intermediates and launches | Supported patterns and numerical behavior |
| Workspace trade-off | Enable faster algorithms | Deployment memory budget and concurrency |
| Collective algorithm/chunk/channel choice | Reduce communication critical path | Message size, rank count, topology, contention |
| Transport/topology selection | Use appropriate local/remote paths | Reachability and registration requirements |

For the example, plan 17 wins after policy filtering. Its latency is not the only
cost: the engine should amortize weight packing and reserve 48 MiB workspace for
the number of concurrent executions it permits. A locally faster plan that
forces upstream layout conversion can still lose end to end.

## Output contract {#output-contract}

Plan creation returns or caches:

- a plan/primitive handle and the exact descriptor domain it supports;
- required packed operands or preprocessing artifacts;
- workspace size/alignment and concurrency/lifetime rules;
- numerical, determinism, JIT, and compatibility properties exposed by the API;
- a launch/communication sequence that the library submits through Layer 5.

Plan execution produces output buffers plus runtime completion/error state. For
the GEMM example, `D` is valid only after work enqueued on `s0` completes. For an
all-reduce, every participating rank's receive buffer has the collective-defined
result after collective completion.

The optimized execution plan is normally the direct output; the library need
not expose its kernel-level IR.

## Library versus kernel {#library-versus-kernel}

The boundary is an interface boundary, not necessarily a binary boundary. A
library contains or generates kernels. It belongs here when the caller sees a
stable operation/collective contract and delegates implementation selection.

Layer 7 begins when the object under discussion is the concrete parallel
program: tiles, thread mapping, registers, shared memory, instructions, and
synchronization.

## Common failure modes {#common-failure-modes}

| Failure | Missing information | Symptom |
| --- | --- | --- |
| Descriptor omits real strides/layout | Logical shape alone is used for dispatch | Wrong result or hidden reorder |
| Benchmark excludes packing/workspace setup | Persistent and one-time costs are unclassified | Misleading plan choice |
| Plan cache key is incomplete | Device, version, epilogue, or shape differs | Unsupported or slow reuse |
| Fast plan violates numerical policy | Candidate notes/preferences ignored | Nondeterminism or accuracy regression |
| Collective lacks exact rank/count contract | Buffer partition semantics unclear | Hang or memory corruption |
| Primitive optimized in isolation | Adjacent conversion/overlap omitted | No end-to-end improvement |

## Evaluation questions {#evaluation-questions}

- What exact operation/collective descriptor enters the library?
- Which fields are semantic and which are layer-local preferences?
- How are candidates represented, filtered, tuned, and cached?
- Which shapes, strides, layouts, dtypes, epilogues, and devices are supported?
- What workspace, packing, initialization, and JIT costs are required?
- Does the plan expose determinism and numerical behavior?
- Which topology and transport does a collective actually use?
- Are conversion, packing, and synchronization included in end-to-end results?

## Related layers {#related-layers}

- Callers: [Model Execution Engine](./3-model-execution-engine.md) and [Graph/Tensor Compilation](./4-graph-tensor-compilation-and-optimization.md)
- Submission mechanism: [Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md)
- Implementations: [Device Kernels and Operator Implementations](./7-device-kernels-and-operator-implementations.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [NVIDIA cuBLAS documentation](https://docs.nvidia.com/cuda/cublas/index.html).
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html).
- [oneDNN basic concepts](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html).
- [NVIDIA NCCL documentation](https://docs.nvidia.com/deeplearning/nccl/user-guide/).

Sources and links checked on 2026-07-21.
