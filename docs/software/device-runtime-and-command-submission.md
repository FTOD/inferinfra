---
title: "Layer 6: Device Runtime and Command Submission"
description: How host software manages devices and submits ordered compute, communication, and data movement.
tags:
  - software
  - inference-stack
  - device-runtime
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 7
slug: /software/device-runtime-and-command-submission/
---

# Layer 6: Device Runtime and Command Submission {#layer-6-device-runtime-and-command-submission}

## Summary {#summary}

This layer presents accelerators to host software through devices, contexts,
modules, memory allocations, streams or queues, events, copies, kernel launches,
and synchronization. It turns an execution plan into ordered device work without
needing to know that a particular launch implements attention or an LLM decode
step.

The runtime is the control boundary between model-aware software and the device
driver, firmware, and hardware scheduler.

## Abstraction boundary {#abstraction-boundary}

An execution engine supplies buffers and a dependency graph of operations. The
runtime provides mechanisms to:

- discover and select devices;
- create contexts and load executable modules;
- allocate, map, copy, and free memory;
- enqueue kernels and collectives on streams or queues;
- record events and express dependencies;
- synchronize host and device work;
- report asynchronous errors and device status.

CUDA exposes both Runtime and Driver APIs at this boundary. The Runtime API
provides implicit context and module management, whereas the Driver API exposes
more explicit control, as described in NVIDIA's
[API comparison](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html).
On AMD platforms, ROCm is the broader software platform and the
[HIP runtime](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)
is the closer analogue here. Huawei
[AscendCL](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)
also exposes device, context, stream, memory, model, and operator APIs, so it
reaches into adjacent layers as well.

## What this layer optimizes {#optimization-targets}

| Mechanism | Optimization opportunity |
| --- | --- |
| Memory pools and reusable allocations | Reduce allocation latency and fragmentation |
| Asynchronous copies and streams | Overlap transfers, communication, and compute |
| Events and dependency tracking | Avoid unnecessary host or device synchronization |
| Command or graph reuse | Reduce repeated submission and launch overhead |
| Pinned or mapped host memory | Improve or avoid particular transfer paths |
| Context and module reuse | Avoid repeated initialization and loading |

Correct ordering comes first: overlap is useful only when dependencies and
buffer lifetimes remain valid. More streams do not automatically create more
parallelism; hardware resources, dependencies, and lower-level scheduling decide
whether queued work can execute concurrently.

## Two meanings of scheduling {#two-meanings-of-scheduling}

Layer 3 and layer 6 both use the word *scheduling*, but their decisions differ:

| Serving scheduler | Device runtime |
| --- | --- |
| Chooses requests, sequences, or token steps | Orders copies, kernels, and collectives |
| Reasons about priorities, SLOs, and fairness | Reasons about dependencies, streams, and events |
| Operates on request-scoped state | Operates on buffers and command completion |

The driver, firmware, and hardware make a further scheduling decision when they
map submitted work onto physical engines. Higher software may observe but not
fully control that mechanism.

## Evaluation questions {#evaluation-questions}

- How much time is spent allocating, launching, synchronizing, or waiting on the
  host?
- Which transfers and kernels overlap on an actual timeline?
- Are contexts, modules, graphs, and allocations reused across inference steps?
- Where are implicit synchronizations introduced?
- How are asynchronous errors surfaced and attributed?
- Do stream count and command granularity match available hardware concurrency?

## Related layers {#related-layers}

- Previous: [Graph/Tensor Compilation and Optimization](./graph-tensor-compilation-and-optimization.md)
- Next: [Operator and Collective Libraries](./operator-and-collective-libraries.md)
- Request scheduling: [Inference Serving and Request Scheduling](./inference-serving-and-request-scheduling.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [CUDA Runtime API: difference between the Driver and Runtime APIs](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html).
- [HIP programming model](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html).
- [AscendCL application development overview](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html).
