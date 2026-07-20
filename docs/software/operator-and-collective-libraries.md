---
title: "Layer 7: Operator and Collective Libraries"
description: Stable primitive APIs that select optimized computation and communication implementations.
tags:
  - software
  - inference-stack
  - operator-library
  - collective-communication
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 8
slug: /software/operator-and-collective-libraries/
---

# Layer 7: Operator and Collective Libraries {#layer-7-operator-and-collective-libraries}

## Summary {#summary}

This layer exposes reusable computation and communication primitives through
stable APIs. A caller describes tensors, shapes, layouts, data types, and
sometimes preferences; the library selects, configures, or generates an
implementation suited to the device and topology.

The abstraction lets engines and compilers use optimized GEMM, convolution,
attention, normalization, and collective communication without owning every
device-specific kernel.

## Abstraction boundary {#abstraction-boundary}

Computation libraries include interfaces such as
[cuBLAS](https://docs.nvidia.com/cuda/cublas/index.html) for BLAS and GEMM,
[cuDNN](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)
for deep-learning operations and small operation graphs, and
[oneDNN](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)
for primitives executed by an engine on a stream.

Collective libraries expose operations such as all-reduce, all-gather,
reduce-scatter, broadcast, and point-to-point transfer. NVIDIA
[NCCL](https://docs.nvidia.com/deeplearning/nccl/) maps those calls to
multi-device communication paths and algorithms.

```text
operation or collective request
  + shapes, layouts, types, topology, preferences
  -> selected/configured implementation
  -> one or more device kernels and transfers
```

## What this layer optimizes {#optimization-targets}

- dispatch among implementations for a shape, layout, type, and device;
- weight packing and reusable transformed operands;
- matrix-multiplication tactics and supported epilogues;
- small operation-graph fusion;
- workspace size versus execution time;
- collective algorithm, channel count, chunking, and transport path;
- topology-aware use of links within and across nodes.

The optimization unit is a reusable primitive or small operation graph, not the
complete request workload. The locally fastest collective or GEMM may still be a
poor end-to-end choice if it consumes too much workspace, blocks overlap, or
forces layout conversions elsewhere.

## Library versus kernel {#library-versus-kernel}

The layer boundary is an interface boundary, not necessarily a binary boundary.
A library contains kernels and may generate them just in time. It belongs here
when the caller sees a stable operation-level contract and delegates
implementation selection.

Layer 8 begins when the question concerns the concrete parallel program: tile
sizes, thread mapping, registers, shared memory, instructions, and
synchronization. “Which GEMM API and tactic should the engine request?” is a
layer-7 question; “how does this GEMM tile move operands through the memory
hierarchy?” is a layer-8 question.

## Evaluation questions {#evaluation-questions}

- Which shapes, layouts, types, epilogues, and device generations are supported?
- Does selection happen heuristically, through profiling, or from a cached plan?
- What workspace and preprocessing does an implementation require?
- Are layout conversion and packing costs included in measurements?
- Which topology and transport paths does a collective actually use?
- Are collective latency, algorithm bandwidth, and bus bandwidth reported with
  device count and message size?
- Can computation or communication overlap with adjacent work?

## Related layers {#related-layers}

- Previous: [Device Runtime and Command Submission](./device-runtime-and-command-submission.md)
- Next: [Device Kernels and Operator Implementations](./device-kernels-and-operator-implementations.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [NVIDIA cuBLAS documentation](https://docs.nvidia.com/cuda/cublas/index.html).
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html).
- [oneDNN basic concepts](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html).
- [NVIDIA NCCL documentation](https://docs.nvidia.com/deeplearning/nccl/).
