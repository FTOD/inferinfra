---
title: "Layer 4: Graph/Tensor Compilation and Optimization"
description: How graph and tensor IR plus target constraints become guarded, executable programs.
tags:
  - software
  - inference-stack
  - compiler
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 5
slug: /software/graph-tensor-compilation-and-optimization/
---

# Layer 4: Graph/Tensor Compilation and Optimization {#layer-5-graph-tensor-compilation-and-optimization}

## Summary {#summary}

This layer transforms inspectable graph or tensor intermediate representation
(IR) into a program specialized enough for one or more targets. Its result may
contain generated kernels, calls to operator/collective libraries, a memory
plan, host-side control code, and runtime guards.

Compilation can happen ahead of deployment, while an engine loads a model, or
just in time for observed shapes. The compiler's essential job is to refine
semantic computation into legal target execution—not merely to “make a graph
faster.”

## Inputs {#abstraction-boundary}

### Upstream inputs {#upstream-inputs}

The computation normally comes from [Layer 1's compiler-facing
contract](./1-model-and-inference-algorithm.md#compiler-contract), sometimes
through a Layer-3 compile request. It should include:

- graph/region structure and entry points;
- typed values, shapes, symbolic constraints, constants, and parameters;
- operator definitions, versions, attributes, and numerical semantics;
- effects, aliasing, mutation, and ordering constraints;
- optional layout, sharding, placement, quantization, sparsity, and source
  metadata.

The compiler may also consume target capability data from runtimes and
libraries: supported instructions, memory spaces, operator implementations,
collectives, alignment rules, and resource limits.

### Layer-local parameters {#layer-local-parameters}

Compilation parameters include target architecture, optimization level,
permitted precision changes, dynamic-shape policy, specialization profiles,
workspace or memory limit, fusion policy, autotuning budget, determinism rules,
fallback/partition policy, and reusable tuning caches.

These parameters guide compilation. Runtime input tensors and model weights are
IR values or packaged data, not compiler knobs.

### Concrete input example {#input-example}

```text
IR:
  func linear_gelu(%x: f16[B,128], %w: f16[128,256], %bias: f16[256])
    constraints: 1 <= B <= 32
    %m = matmul(%x, %w)       : f16[B,256]
    %a = add(%m, %bias)       : f16[B,256]
    %y = gelu(%a)             : f16[B,256]
    return %y

target description:
  gpu architecture G; library GEMM available; device memory space

compiler parameters:
  profiles = [B: 1..8, B: 9..32]
  precision = preserve-f16
  workspace_limit = 64 MiB
  autotune_budget = 20 candidates
```

The IR is the upstream computation. Profiles, workspace limit, and search budget
belong to this layer. The actual `%x` supplied at inference time does not.

## Internal abstraction {#internal-abstraction}

Compilers usually use several related IR levels rather than one universal graph:

| IR level | Information represented |
| --- | --- |
| Graph/region IR | Operators, tensor values, control flow, effects, and symbolic shapes |
| Fused or partitioned graph | Legal regions, backend/device assignment, and boundary values |
| Tensor/loop IR | Iteration domains, reductions, indexing maps, tiles, and layouts |
| Bufferized IR | Storage objects, memory spaces, views, lifetimes, aliases, and copies |
| Runtime/command IR | Kernel/library calls, host logic, dependencies, and entry-point ABI |
| Target code | Device instructions/binaries and host executable code |

Each lowering should preserve the information needed to prove the next form
implements the prior one. Higher-level intent may be retained as attributes even
after operations are decomposed.

### Concrete abstraction example {#abstraction-example}

The input graph may be represented at three successive levels:

```text
graph IR:
  y = gelu(add(matmul(x, w), bias))

fused-region IR:
  y = gemm_epilogue(x, w, bias, activation=gelu)

buffer/command IR:
  workspace = alloc(48 MiB)
  call gemm_plan_17(x_ptr, w_ptr, bias_ptr, y_ptr, workspace, B)
```

The fused region states *what may execute together*. The command form commits to
a selected library plan and physical buffers. Neither form is merely a prettier
serialization of the source graph.

XLA's GPU architecture, for example, includes HLO scheduling and buffer
assignment, then chooses library calls or code generation. TVM's design likewise
separates graph-level and tensor-program transformations.

## Optimizations and decisions {#optimization-targets}

Optimizations operate at the IR level that exposes the needed facts:

| Transformation or search | Required abstraction | Trade-off or invariant |
| --- | --- | --- |
| Constant folding, dead-code elimination, algebraic rewrites | Graph semantics and effects | Numerical legality and side effects |
| Fusion and graph partitioning | Dependencies, backend coverage, boundary cost | Register/live-state growth and portability |
| Layout propagation and conversion placement | Tensor layouts and consumers | Local kernel speed versus conversion cost |
| Precision/quantization lowering | Numerical intent and target support | Accuracy, overflow, and calibration contract |
| Tiling, vectorization, instruction selection | Tensor/loop IR and hardware resources | Shape coverage and resource pressure |
| Buffer reuse and memory planning | Lifetimes, aliases, memory spaces | Peak memory versus parallelism |
| Shape specialization | Symbolic constraints and observed profiles | Runtime guards, code size, and compile latency |
| Library-plan/kernel search | Candidate implementations and measurement policy | Build time, cache validity, and determinism |

For the example, the compiler may prove that `matmul + bias + GELU` fits a
supported fused epilogue, select `gemm_plan_17`, and reuse one workspace. It must
emit separate guarded variants if the best plan for `B<=8` differs from the plan
for `9<=B<=32`. One fast execution at `B=4` does not justify using that variant
outside its guard.

Compilation quality balances runtime, peak memory, compilation time, artifact
size, numerical behavior, dynamic-shape coverage, and portability. The fastest
single specialization is not automatically the best deployable result.

## Output contract {#output-contract}

A compiler artifact handed back to the execution engine and runtime should
contain, as applicable:

- named entry points and an application binary interface (ABI);
- accepted shapes/types plus guards or dispatch logic for specializations;
- constants and transformed/packed weights, with their interpretation;
- buffer sizes, alignments, memory spaces, lifetimes, and workspace requirements;
- ordered generated kernels, library/collective calls, and their dependencies;
- target architecture and runtime/library compatibility requirements;
- fallback partitions or an explicit unsupported diagnostic;
- source/IR mapping and numerical metadata needed for debugging and validation.

For the example, the output can be a module with two entry variants, their
`B` guards, `gemm_plan_17`-style library dependencies, 48 MiB workspace, and the
buffer binding ABI. That optimized runtime IR plus target binaries *is* the
output; no additional graph format is required.

## Representative systems {#representative-systems}

| System or entry point | Role at this layer |
| --- | --- |
| XLA | Optimizes HLO and emits target executables through backends |
| Apache TVM | Transforms graphs and tensor programs for multiple targets |
| `torch.compile` | PyTorch user-facing compilation entry point |
| TorchInductor | Default compiler backend used by `torch.compile` |
| TensorRT builder | Builds a target-specific serialized engine from a network and configuration |

These products cross boundaries. TensorRT's builder is Layer 4, while its
runtime and execution context participate in Layers 3 and 5.

## Common failure modes {#common-failure-modes}

| Failure | Lost or incorrect information | Symptom |
| --- | --- | --- |
| Graph break before optimization | Unsupported source behavior | Small fusion regions and high dispatch overhead |
| Unsound algebraic rewrite | Numerical/effect semantics ignored | Silent wrong result |
| Over-specialization | Real shape distribution omitted | Recompilation storms and artifact growth |
| Local layout choice | Consumer conversions omitted from cost | Faster operator, slower graph |
| Buffer reuse across live values | Lifetime/alias analysis incorrect | Data corruption |
| Hidden library/runtime dependency | Artifact compatibility incomplete | Load or execution failure on deployment target |
| Autotune cache reused on wrong target | Cache key lacks hardware/software context | Invalid or suboptimal plan |

## Evaluation questions {#evaluation-questions}

- What exact IR and target/configuration form the compiler input?
- Which abstraction level owns each optimization?
- What fraction is compiled without graph breaks or fallback partitions?
- Which shapes cause guards, dispatch, or recompilation?
- Which fusion/layout decisions reduce end-to-end movement or launches?
- What are compile latency, peak build/runtime memory, artifact size, and cache
  behavior?
- Does the output state its ABI, compatibility, workspace, and dependencies?
- Is numerical behavior checked after precision and algebraic transformations?

## Related layers {#related-layers}

- Semantic IR source: [Model, Inference Algorithm, and Normalized Representation](./1-model-and-inference-algorithm.md)
- Compile requester/consumer: [Model Execution Engine](./3-model-execution-engine.md)
- Command consumer: [Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md)
- Primitive provider: [Operator and Collective Libraries](./6-operator-and-collective-libraries.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [XLA:GPU architecture overview](https://openxla.org/xla/gpu_architecture).
- Chen et al., [*TVM: An Automated End-to-End Optimizing Compiler for Deep Learning*](https://www.usenix.org/conference/osdi18/presentation/chen), OSDI 2018.
- [PyTorch compiler documentation](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html).
- [TensorRT: how TensorRT works](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html).

Sources and links checked on 2026-07-21.
