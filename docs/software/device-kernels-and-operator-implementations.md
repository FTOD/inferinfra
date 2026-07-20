---
title: "Layer 8: Device Kernels and Operator Implementations"
description: Concrete tiled and parallel programs that implement inference operators on a device.
tags:
  - software
  - inference-stack
  - kernels
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 9
slug: /software/device-kernels-and-operator-implementations/
---

# Layer 8: Device Kernels and Operator Implementations {#layer-8-device-kernels-and-operator-implementations}

## Summary {#summary}

A device kernel is a concrete parallel program executed by a GPU, NPU, CPU, or
other accelerator. GEMM, attention, softmax, and layer normalization are
operations; kernel implementations decide how those operations are tiled,
mapped, pipelined, synchronized, and expressed using the target's instructions
and memory hierarchy.

This is the lowest logical software layer in the map. Its output is device work,
and its constraints come directly from hardware resources.

## Abstraction boundary {#abstraction-boundary}

One operation can require several kernels, and one fused kernel can implement
parts of several operations. A kernel implementation chooses:

- tile shapes and work decomposition;
- thread, warp, work-group, core, or vector mapping;
- register, cache, shared-memory, SRAM, and global-memory use;
- vector width and matrix or tensor instructions;
- synchronization and communication within the kernel;
- software-pipeline stages and instruction ordering;
- which intermediate values to fuse, materialize, or recompute.

Kernels may be written in CUDA C++, HIP C++, assembly, or a higher-level kernel
DSL. The
[Triton language and compiler paper](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)
uses tiled tensor programs as its abstraction. The Triton language in this layer
is unrelated to NVIDIA Triton Inference Server in layer 3.

## What this layer optimizes {#optimization-targets}

| Resource or effect | Typical concern |
| --- | --- |
| Global memory | Coalescing, alignment, bytes transferred, and transaction count |
| On-chip storage | Tile reuse, bank conflicts, and capacity |
| Registers | Reuse versus register pressure and spilling |
| Parallel execution | Occupancy, load balance, and available independent work |
| Specialized units | Vector width and matrix/tensor instruction utilization |
| Pipelines | Hiding memory and instruction latency |
| Fusion | Saved traffic and launches versus larger live state |

These choices are shape- and hardware-dependent. A larger tile can improve reuse
but increase registers or on-chip storage enough to reduce occupancy. Fusion can
avoid an HBM round trip but create a kernel with poor scheduling or limited shape
coverage.

The
[FlashAttention paper](https://arxiv.org/abs/2205.14135) demonstrates the
system-level importance of this layer: it treats exact attention as an
I/O-aware algorithm and tiles the computation to reduce transfers between high-
bandwidth memory (HBM) and on-chip SRAM. The mathematical attention result is
preserved while its concrete data movement changes.

## Kernel versus algorithm semantics {#kernel-versus-algorithm-semantics}

Layer 1 decides what result is acceptable. Layer 8 implements that contract on a
machine. A reassociation, approximation, or reduced-precision instruction may
change numerical behavior, so the boundary is not permission to ignore
semantics. Kernel validation should compare outputs over representative shapes
and difficult numerical cases, not only measure speed.

## Evaluation questions {#evaluation-questions}

- Which exact shapes, strides, layouts, and data types are benchmarked?
- What are operation latency and achieved bandwidth or FLOP rate?
- How many bytes move through each relevant memory level?
- What are occupancy, register use, on-chip-memory use, and spill behavior?
- Which hardware instructions execute, and are specialized units utilized?
- Does fusion reduce end-to-end work after accounting for dispatch and layout?
- Are correctness tolerances and reference outputs documented?

Kernel microbenchmarks are necessary but insufficient. The result must also be
measured inside its model, batch, sequence shape, runtime, and service workload.

## Related layers {#related-layers}

- Previous: [Operator and Collective Libraries](./operator-and-collective-libraries.md)
- Workload contract: [Model and Inference Algorithm](./model-and-inference-algorithm.md)
- Hardware substrate: [Hardware Platforms](../hardware/index.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- Tillet, Kung, and Cox, [*Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations*](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf), MAPL 2019.
- Dao et al., [*FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness*](https://arxiv.org/abs/2205.14135), NeurIPS 2022.
