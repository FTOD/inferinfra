---
title: "Layer 5: Device Runtime and Command Submission"
description: How executable plans and buffer bindings become ordered asynchronous device work.
tags:
  - software
  - inference-stack
  - device-runtime
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 6
slug: /software/device-runtime-and-command-submission/
---

# Layer 5: Device Runtime and Command Submission {#layer-6-device-runtime-and-command-submission}

## Summary {#summary}

This layer presents devices through contexts, modules, memory objects, streams
or queues, events, copies, kernel launches, and synchronization. It turns an
executable plan into ordered asynchronous work without needing to know that the
work implements attention or an LLM decode step.

The runtime is a control and resource boundary between model-aware host software
and device drivers, firmware, and hardware schedulers.

## Inputs {#abstraction-boundary}

### Upstream inputs {#upstream-inputs}

The runtime receives work from an execution engine, compiler-generated host
stub, or operator/collective library:

- executable module or kernel/library handles;
- concrete buffer bindings, sizes, alignments, and memory-space requirements;
- a dependency graph of allocations, copies, kernels, collectives, and callbacks;
- launch dimensions and arguments;
- device/topology selection and completion/error requirements.

The runtime sees buffer and command dependencies. It normally does not need the
meaning of “request A,” “GELU,” or “next token.”

### Layer-local parameters {#layer-local-parameters}

Runtime controls include device/context selection, stream pool and priorities,
memory-pool policy, graph/command-capture mode, host-memory type, event strategy,
module cache, synchronization policy, and error-handling mode.

These are distinct from compiler profiles and kernel tile sizes. A compiler may
emit a command graph, but the runtime owns the concrete context, queue, event,
and allocation handles used to submit it.

### Concrete input example {#input-example}

```text
executable work:
  copy_h2d(input_host -> input_dev, 4 KiB)
  launch(k_projection, grid=G1, args=[input_dev, weight_dev, hidden_dev])
  launch(k_reduce,     grid=G2, args=[hidden_dev, output_dev])
  copy_d2h(output_dev -> output_host, 1 KiB)

dependencies:
  H2D -> projection -> reduce -> D2H -> completion(step-103)

runtime parameters:
  device=gpu0, compute_streams=2, copy_streams=1,
  memory_pool=pool0, capture_repeated_decode=true
```

Kernel handles and buffer requirements are upstream artifacts. Stream counts,
pool choice, and capture policy are Layer-5 parameters.

## Internal abstraction {#internal-abstraction}

The runtime converts this work into a **resource table plus command DAG**:

| Entity | Information represented |
| --- | --- |
| Device/context | Address space, loaded modules, ownership, and target device |
| Allocation/buffer handle | Address, size, memory kind, lifetime, and visibility |
| Stream/queue | FIFO submission order, priority, and device association |
| Event/fence | Completion state and cross-stream/host dependency |
| Command node | Copy, kernel, collective, allocation, callback, or wait plus arguments |
| Captured graph | Reusable command topology and rules for rebinding parameters |

Dependencies, not source-code order alone, define legal concurrency. Commands
in one stream are ordered; work in different streams may overlap only when the
device and dependencies allow it.

### Concrete abstraction example {#abstraction-example}

The input can be lowered to:

```text
S_copy:    memcpy_async(input_host, input_dev); record(E_input)
S_compute: wait(E_input)
S_compute: launch(k_projection, input_dev, weight_dev, hidden_dev)
S_compute: launch(k_reduce, hidden_dev, output_dev); record(E_output)
S_copy:    wait(E_output)
S_copy:    memcpy_async(output_dev, output_host); record(E_done)
host:      on(E_done, complete(step-103))
```

The abstraction makes two possible overlap domains visible—copy and compute—yet
retains the data dependency that prevents projection from starting early.

## Optimizations and decisions {#optimization-targets}

| Runtime decision | Objective | Correctness constraint |
| --- | --- | --- |
| Reuse allocations/memory pools | Reduce allocation latency and fragmentation | Buffer lifetimes and isolation |
| Assign commands to streams | Expose copy/compute or independent-kernel overlap | Data and resource dependencies |
| Replace host synchronization with events | Keep submission asynchronous | Completion visibility and error propagation |
| Capture/replay a command graph | Reduce repeated submission overhead | Stable topology and valid rebinding |
| Reuse contexts/modules | Avoid initialization and module-load cost | Device and process lifetime |
| Pin/map/prefetch memory | Improve the selected data path | Capacity, access pattern, and platform support |
| Coarsen command submission | Reduce host overhead | Available concurrency and latency |

For the example, separate copy/compute streams can overlap this request's D2H
copy with independent work from another request. They cannot overlap
`projection` with its own H2D dependency. Capturing the repeated decode command
topology can avoid rebuilding the same submission structure, provided buffer
addresses/parameters can be rebound legally.

CUDA exposes Runtime and Driver APIs at this boundary; HIP provides analogous
device, memory, stream, event, launch, and synchronization facilities. Their
exact implicit synchronization and graph-capture rules are API- and
version-specific and should be checked for a concrete deployment.

## Output contract {#output-contract}

The optimized command DAG is usually the runtime's output. Submission produces:

- ordered commands in device queues, with concrete module, buffer, and launch
  bindings;
- events/fences or callbacks that expose completion to the engine/library;
- output buffers whose contents become valid after the declared completion;
- asynchronous error/status information associated with a context, stream, or
  command where the API permits;
- reusable captured graph and allocation/module handles retained for later work.

In the example, Layer 3 does not receive `output_host` merely because submission
returned. It receives a completion event/future whose contract says when the
buffer is valid. Confusing enqueue completion with device completion creates
races.

## Two meanings of scheduling {#two-meanings-of-scheduling}

| Serving scheduler (Layer 2) | Device runtime (Layer 5) |
| --- | --- |
| Chooses requests, sequences, or token steps | Orders copies, kernels, and collectives |
| Reasons about SLOs, priorities, and fairness | Reasons about dependencies, queues, and events |
| Owns request-scoped lifecycle | Owns command and buffer completion |

The driver, firmware, and hardware perform further scheduling when submitted
work is mapped onto physical engines. Layer 5 can expose work and priorities but
does not fully determine that physical schedule.

## Common failure modes {#common-failure-modes}

| Failure | Missing abstraction fact | Symptom |
| --- | --- | --- |
| Host-wide synchronization in a hot path | Only local dependency was needed | Lost overlap and latency spikes |
| Reusing a buffer too early | Lifetime not tied to completion event | Nondeterministic corruption |
| More streams assumed to mean more parallelism | Resource/dependency constraints ignored | No speedup or added overhead |
| Capturing unstable work | Addresses, shapes, or topology change | Capture failure or invalid replay |
| Pageable/pinned/mapped memory treated alike | Memory kind omitted | Unexpected blocking or transfer cost |
| Checking only synchronous return codes | Asynchronous error model omitted | Failure appears at an unrelated later call |

## Evaluation questions {#evaluation-questions}

- What exact command/dependency form enters the runtime?
- Which settings are runtime parameters rather than compiler or kernel choices?
- How much time is spent allocating, submitting, synchronizing, and waiting on
  the host?
- Which transfers and kernels overlap on an actual timeline?
- Are contexts, modules, graphs, and allocations reused safely?
- Where are implicit synchronizations introduced?
- How are completion and asynchronous errors attributed?
- Does command granularity match available hardware concurrency?

## Related layers {#related-layers}

- Plan producers: [Model Execution Engine](./3-model-execution-engine.md) and [Graph/Tensor Compilation](./4-graph-tensor-compilation-and-optimization.md)
- Library caller/callee: [Operator and Collective Libraries](./6-operator-and-collective-libraries.md)
- Concrete programs: [Device Kernels and Operator Implementations](./7-device-kernels-and-operator-implementations.md)
- Request scheduling: [Inference Serving and Request Scheduling](./2-inference-serving-and-request-scheduling.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [CUDA Runtime API: Driver versus Runtime APIs](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html).
- [CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/).
- [HIP programming model](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html).
- [HIP memory management](https://rocm.docs.amd.com/projects/HIP/en/latest/how-to/hip_runtime_api/memory_management.html).
- [AscendCL application development overview](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html).

Sources and links checked on 2026-07-21.
