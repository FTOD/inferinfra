---
title: "Layer 7: Device Kernels and Operator Implementations"
description: How tensor programs and launch parameters become concrete parallel programs for a device.
tags:
  - software
  - inference-stack
  - kernels
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 8
slug: /software/device-kernels-and-operator-implementations/
---

# Layer 7: Device Kernels and Operator Implementations {#layer-8-device-kernels-and-operator-implementations}

## Summary {#summary}

A device kernel is a concrete parallel program executed by a GPU, NPU, CPU, or
other accelerator. Operations such as GEMM, attention, softmax, and layer
normalization define mathematical results; Layer 7 decides how an implementation
maps that work to tiles, threads/cores, instructions, and the memory hierarchy.

This is the lowest logical software layer in the map. It produces executable
device code and, when launched, updated output buffers. Its constraints come
directly from the hardware and the semantic contract above.

## Inputs {#abstraction-boundary}

### Upstream inputs {#upstream-inputs}

A compiler or library supplies:

- operation or tensor-program semantics, including reductions and permitted
  reassociation/approximation;
- tensor extents, strides, layouts, dtypes, alignments, and buffer addresses or
  symbolic pointers;
- target architecture, available instructions, memory spaces, and resource
  limits;
- fusion boundary and required synchronization/ordering;
- launch-time scalar values and dynamic dimensions.

The kernel must not infer quantization scales, masking semantics, or output
layout from packed bytes alone; those belong in the supplied contract.

### Layer-local parameters {#layer-local-parameters}

Kernel parameters include tile/block sizes, work-group or warp count, vector
width, software-pipeline stages, unroll factor, traversal order, shared-memory
allocation, persistent/non-persistent strategy, and sometimes a split-reduction
scheme. They may be hand selected, generated, or autotuned.

Launch dimensions can be derived from both runtime shapes and these kernel
parameters. Model weights and input tensors are operands, not tuning parameters.

### Concrete input example {#input-example}

```text
operation:
  C[M,N] = A[M,K] @ B[K,N]
  A/B/C=f16, accumulation=f32, row-major, M=128, N=256, K=512

target:
  GPU architecture G with matrix instructions and on-chip shared memory

kernel parameters:
  BLOCK_M=64, BLOCK_N=64, BLOCK_K=32
  num_warps=4, num_stages=3, GROUP_M=8
```

The matrix equation, shapes, layouts, and target are supplied facts. Tile sizes,
warps, stages, and traversal grouping select one Layer-7 implementation.

## Internal abstraction {#internal-abstraction}

Layer 7 converts the operation into a **parallel program and memory schedule**:

| Entity | Information represented |
| --- | --- |
| Iteration/tile space | Which output/reduction region one program instance computes |
| Thread/core mapping | Which lane, warp, work-group, vector, or core owns each element |
| Memory access | Address calculation, vectorization, coalescing, alignment, and masking |
| On-chip storage | Shared-memory/SRAM tiles, registers, double buffers, and lifetimes |
| Instruction schedule | Loads, matrix/vector operations, reductions, stores, and pipeline stages |
| Synchronization | Barriers, atomics, warp operations, or cross-core communication |
| Launch contract | Grid/work-group dimensions, arguments, dynamic shared memory, and support guards |

CUDA expresses this with grids, thread blocks, threads, and memory spaces. The
Triton language uses blocked tensor programs and lets a compiler map those
programs to a target. A kernel DSL still has a concrete Layer-7 abstraction even
when final register allocation and instruction scheduling happen later.

### Concrete abstraction example {#abstraction-example}

The GEMM input becomes a tiled program:

```text
parallel for tile (m, n) in grid(ceil(M/64), ceil(N/64)):
  acc[64,64] = 0.0f
  for k in 0..K step 32:
    a_tile = load A[m:m+64, k:k+32] with boundary mask
    b_tile = load B[k:k+32, n:n+64] with boundary mask
    acc += matrix_multiply(a_tile, b_tile)
  store cast_f16(acc) -> C[m:m+64, n:n+64] with boundary mask
```

`GROUP_M=8` can alter the order in which `(m,n)` tiles are assigned to program
instances to improve cache reuse. `num_stages=3` describes overlapped loading and
compute. Neither changes the GEMM's logical output shape.

## Optimizations and decisions {#optimization-targets}

| Decision | Intended effect | Limiting resource or risk |
| --- | --- | --- |
| Tile shape and traversal | Increase data reuse and cache locality | Edge waste and on-chip capacity |
| Coalesced/vectorized access | Reduce memory transactions | Alignment, strides, and masking |
| Register/shared-memory allocation | Reuse values close to compute | Occupancy and spills |
| Matrix/vector instruction mapping | Raise useful instruction throughput | Shape, dtype, and alignment support |
| Software pipelining | Hide load/instruction latency | Live state and synchronization |
| Persistent work mapping | Amortize launch/state and improve reuse | Load balance and residency |
| Fusion | Remove intermediate traffic and launches | Register pressure and reduced shape coverage |
| Recompute | Save storage/traffic | Additional arithmetic and numerical effects |

For the example, increasing `BLOCK_N` may reuse more of `A` but require more
accumulator registers, reducing the number of resident blocks. Autotuning should
therefore search legal configurations for representative `(M,N,K)` groups and
cache results with the exact target/software context.

FlashAttention is a larger example: it preserves exact attention while changing
the tiled algorithm to reduce transfers between high-bandwidth memory and
on-chip SRAM. That demonstrates why bytes moved through the hierarchy can matter
more than an operator's arithmetic count.

## Output contract {#output-contract}

Before execution, Layer 7 produces:

- device binary or lower target code plus required architecture/features;
- kernel symbol/signature and argument layout;
- launch-grid formula and dynamic shared-memory requirement;
- supported shape/dtype/alignment domain and dispatch guards;
- resource metadata such as registers/on-chip storage where available;
- numerical and synchronization behavior required by the caller.

When Layer 5 launches that artifact, the observable output is updated device
memory and a completion/error state. For the GEMM example, the artifact promises
that `C[128,256]` contains the specified f16 result after the launch's completion
event—not when the asynchronous launch API merely returns.

No further software representation is required below this boundary; the device
driver, firmware, ISA, and hardware execute the program. Hardware properties are
documented canonically under [Hardware Platforms](../hardware/index.md).

## Kernel versus algorithm semantics {#kernel-versus-algorithm-semantics}

Layer 1 states what result is acceptable; Layer 7 must implement that result on
a machine. Reassociation, approximate math, reduced precision, atomics, and race
behavior can change numerical semantics. Kernel validation therefore needs
representative shapes and difficult values in addition to performance tests.

## Common failure modes {#common-failure-modes}

| Failure | Missing abstraction fact | Symptom |
| --- | --- | --- |
| Benchmarking one favorable shape | Support/dispatch domain omitted | Regression or fallback on real shapes |
| Larger tile assumed better | Registers/shared memory not modeled | Lower occupancy or spilling |
| Fusion judged by launch count | Live state and new bottleneck omitted | Fewer launches but slower kernel |
| Packed dtype interpreted physically only | Scale/packing semantics missing | Numerically wrong result |
| Boundary mask/alignment guard incorrect | Edge-domain constraints missing | Out-of-bounds access or wrong edge values |
| Microbenchmark ignores caller layout | Reorder and dispatch costs omitted | No model-level speedup |

## Evaluation questions {#evaluation-questions}

- What exact operation/tensor program, shapes, layouts, and target enter the
  implementation?
- Which knobs are Layer-7 parameters, and what is their validity domain?
- How are iteration space, threads/cores, memory, and instructions represented?
- What are latency, achieved bandwidth/FLOP rate, and bytes per memory level?
- What are register use, on-chip storage, occupancy, and spill behavior?
- Does fusion reduce end-to-end work after dispatch and layout costs?
- Are correctness tolerances, reference outputs, and numerical modes stated?
- Is the selected kernel measured inside the model and service workload?

## Related layers {#related-layers}

- Plan/dispatch provider: [Operator and Collective Libraries](./6-operator-and-collective-libraries.md)
- Submission: [Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md)
- Semantic workload: [Model and Inference Algorithm](./1-model-and-inference-algorithm.md)
- Hardware substrate: [Hardware Platforms](../hardware/index.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- Tillet, Kung, and Cox, [*Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations*](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf), MAPL 2019.
- [Triton matrix multiplication tutorial](https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html).
- [CUDA Programming Guide: programming model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html).
- Dao et al., [*FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness*](https://arxiv.org/abs/2205.14135), NeurIPS 2022.

Sources and links checked on 2026-07-21.
