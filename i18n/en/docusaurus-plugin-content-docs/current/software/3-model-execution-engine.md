---
title: "Layer 3: Model Execution Engine"
description: How a loaded model turns scheduled work and model artifacts into complete inference steps.
tags:
  - software
  - inference-stack
  - execution-engine
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 4
slug: /software/model-execution-engine/
---

# Layer 3: Model Execution Engine {#layer-4-model-execution-engine}

## Summary {#summary}

A model execution engine owns a loaded model or session and realizes a complete
forward, prefill, or decode step. It bridges model-aware work from the serving
scheduler with compiler artifacts, operator libraries, and device commands.

The layer's core abstraction is not an individual operator. It is an executable
model instance with bound weights, state, backends, memory, and entry points.

## Inputs {#abstraction-boundary}

Layer 3 has several information sources; there is no single “previous-layer file.”

### Upstream and external inputs {#upstream-inputs}

- **Scheduled work from Layer 2:** selected requests/sequences, entry point,
  packed inputs, positions/masks, state handles, and completion mapping.
- **Model Package from Layer 1:** graph/signature, weights, constants, state
  semantics, shape constraints, and operator definitions.
- **Compiled artifacts from Layer 4, when available:** target executables,
  guards, entry-point ABI, memory plan, and required library/kernel calls.
- **Device and backend capabilities:** available devices, memory, operator
  coverage, communication topology, and errors/completions from lower layers.

The scheduler decides *which work is ready*. It does not decide how a model
weight is sharded or which backend executes an operator.

### Layer-local parameters {#layer-local-parameters}

Engine configuration commonly includes backend/provider order, numerical and
quantization policy, weight/KV layout, memory budget, number of model instances,
parallelism/sharding strategy, graph-capture policy, workspace limits, and
fallback behavior.

These differ from model parameters (weights) and request parameters
(`temperature`, requested outputs). The engine consumes both but does not treat
them as engine tuning knobs.

### Concrete input example {#input-example}

```text
model package:
  entrypoint decode(token_ids[B,1], positions[B], cache_handles[B]) -> logits[B,V]
  weights = checkpoint W; B in [1,32]

scheduled work:
  requests=[A,B], token_ids=[42,17], positions=[800,20], caches=[cache_A,cache_B]

compiled artifact:
  decode_profile_1_8 for 1 <= B <= 8; target=gpu0; workspace=64 MiB

engine parameters:
  tensor_parallel=2, weight_dtype=int4, kv_dtype=fp16,
  workspace_limit=1 GiB, fallback=reject
```

The model artifact and scheduled step are handoffs. `tensor_parallel=2` and the
fallback policy are Layer-3 parameters. The actual weights remain model state.

## Internal abstraction {#internal-abstraction}

The engine turns those inputs into a **loaded model instance and execution
plan**:

| Entity | Information represented |
| --- | --- |
| `ModelInstance` | Entry points, target devices, loaded/sharded weights, and lifecycle |
| `ExecutionPlan` | Ordered model regions, backend assignments, collectives, and dependencies |
| `TensorBinding` | Logical value to concrete buffer/view, shape, layout, dtype, and device |
| `StateStore` | Request/model state handles, ownership, physical KV layout, and update rules |
| `ArtifactVariant` | Shape/precision specialization, guards, compiled module, and compatibility |
| `FallbackRoute` | Unsupported region or input and the alternate backend/error policy |

The abstraction retains model-level identity: a cache block belongs to request
A; a collective joins two shards of one projection; a compiled variant is valid
only for a shape guard. Lower layers may see only buffers and commands.

### Concrete abstraction example {#abstraction-example}

The input above might become:

```text
ModelInstance decoder-0:
  ranks = [gpu0, gpu1]
  weights = shard(checkpoint W, axis=output_channel, dtype=int4)
  variants.decode = [{guard: 1 <= B <= 8, artifact: decode_profile_1_8}]

ExecutionPlan step-103:
  bind token_ids -> input_buffer[2,1]
  bind cache rows -> {A: physical_blocks_A, B: physical_blocks_B}
  run decode shard on gpu0 and gpu1
  all_reduce(partial_projection)
  update cache mappings for A and B
  return logits rows -> {A, B}
```

This representation is more specific than Layer 2's step plan but still does
not expose GEMM tile sizes or thread mapping.

## Optimizations and decisions {#optimization-targets}

Engine decisions operate on the loaded-model abstraction:

| Decision | Model-level effect | Constraint |
| --- | --- | --- |
| Weight/KV placement and layout | Capacity, locality, conversion cost | Model/state semantics and device memory |
| Quantized artifact selection | Weight traffic and supported fast paths | Accuracy and available kernels |
| Backend partition and dispatch | Coverage and realized performance | Cross-backend copies and operator support |
| Variant/graph reuse | Lower host and launch overhead | Shape guards and stable addresses/control flow |
| Workspace/buffer reuse | Lower peak memory and allocation cost | Lifetimes and concurrency |
| Tensor/pipeline/expert parallel plan | Per-device memory and critical path | Topology, collectives, and load balance |
| Fallback route | Wider correctness coverage | Performance cliffs and operational predictability |

In the example, `B=2` selects `decode_profile_1_8`; the engine binds two request
caches, launches both tensor-parallel shards, then joins their partial result.
If `B=12`, it must select another valid artifact, request compilation, use a
fallback, or reject the step. Running the guarded artifact anyway is not an
optimization.

ONNX Runtime's Execution Provider mechanism is a concrete example of graph
partitioning and provider assignment. TensorRT separates a build phase that
creates a serialized engine from a runtime phase that creates execution contexts
and executes it. Products may combine these roles, so claims should name the
specific component and version.

## Output contract {#output-contract}

Layer 3 sends different outputs along different edges.

### Results returned to Layer 2 {#serving-output}

- per-request logits, sampled tokens, or requested tensors;
- updated logical state/cache handles and sequence positions;
- a mapping from batch rows back to request IDs;
- completion status, timing/usage signals, and attributed errors.

For the example, the result is conceptually
`{A: (logits_A, cache_A'), B: (logits_B, cache_B')}`, even if logits are
temporarily stored as one `[2,V]` tensor.

### Work sent downward or sideways {#lower-output}

- a compile request containing IR, target, shapes, precision, and constraints
  for Layer 4 when no valid artifact exists;
- executable entry-point calls, buffer bindings, and command dependencies for
  Layer 5;
- operation/collective descriptors and workspace preferences for Layer 6;
- state updates and artifact/cache metadata retained by the engine itself.

The engine's optimized `ExecutionPlan` is often the output; it need not be
serialized as a second format. [Layer 4](./4-graph-tensor-compilation-and-optimization.md)
defines compiler inputs/outputs, while [Layer 5](./5-device-runtime-and-command-submission.md)
defines command submission.

## Engine versus adjacent layers {#adjacent-layers}

- Layer 2 decides which requests or token steps should run.
- Layer 3 binds that work to a loaded model, state, artifacts, and devices.
- Layer 4 transforms graph/tensor IR and may return compiled variants.
- Layer 5 submits concrete device commands.
- Layers 6 and 7 provide primitive plans and implementations.

These are logical roles. ONNX Runtime, OpenVINO, TensorRT, vLLM, and SGLang can
each package more than one role.

## Common failure modes {#common-failure-modes}

| Failure | Missing information | Symptom |
| --- | --- | --- |
| Opaque state pointers without ownership | Request identity/lifetime | Cache corruption or unsafe reuse |
| Variant chosen without checking guards | Shape validity domain | Wrong result or runtime failure |
| Silent backend fallback | Coverage and route are hidden | Large, unpredictable latency cliff |
| Counting only weight memory | KV, workspace, temporary, and replica memory omitted | Out-of-memory under real concurrency |
| Parallelism specified without topology | Communication edges are abstracted away too early | More devices but longer critical path |
| Output rows not tied to requests | Scheduler mapping is lost | Incorrect response/state association |

## Evaluation questions {#evaluation-questions}

- Which model structures, operators, shapes, and numerical formats have a native
  path?
- What does the internal execution plan represent, and when is it rebuilt?
- Which guards select compiled or captured variants?
- How are weights, KV state, workspace, and temporary buffers placed and owned?
- What happens when an operator, shape, or device is unsupported?
- What are prefill/decode time and memory for stated shapes and concurrency?
- Which topology assumptions are built into parallel execution?
- Are outputs checked against the Layer-1 reference semantics?

## Related layers {#related-layers}

- Work producer: [Inference Serving and Request Scheduling](./2-inference-serving-and-request-scheduling.md)
- Model Package: [Model, Inference Algorithm, and Normalized Representation](./1-model-and-inference-algorithm.md)
- Compiler: [Graph/Tensor Compilation and Optimization](./4-graph-tensor-compilation-and-optimization.md)
- Command submission: [Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [ONNX Runtime Execution Providers](https://onnxruntime.ai/docs/execution-providers/).
- [OpenVINO inference devices and modes](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html).
- [TensorRT: how TensorRT works](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html).

Sources and links checked on 2026-07-21.
