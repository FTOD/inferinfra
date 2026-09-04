---
title: "第 7 层：设备 Kernel 与算子实现"
description: Tensor Program 与 Launch Parameter 如何成为设备上的具体并行程序。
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

# 第 7 层：设备 Kernel 与算子实现 {#layer-8-device-kernels-and-operator-implementations}

## 概要 {#summary}

Device Kernel 是在 GPU、NPU、CPU 或其他 Accelerator 上执行的具体并行程序。GEMM、Attention、Softmax 与 Layer Normalization 定义数学结果；第 7 层决定如何把工作映射成 Tile、Thread/Core、Instruction 与 Memory Hierarchy。

这是本图最低的逻辑软件层。它产生可执行设备代码；被启动后则更新 Output Buffer。它直接受硬件和上层语义契约约束。

## 输入 {#abstraction-boundary}

### 上游输入 {#upstream-inputs}

Compiler 或 Library 提供：

- Operation/Tensor-program Semantics，包括 Reduction 与允许的 Reassociation/Approximation；
- Tensor Extent、Stride、Layout、Dtype、Alignment 与 Buffer Address/Symbolic Pointer；
- Target Architecture、可用 Instruction、Memory Space 与 Resource Limit；
- Fusion Boundary 与所需 Synchronization/Ordering；
- Launch-time Scalar 与 Dynamic Dimension。

Kernel 不能只从 Packed Byte 猜测 Quantization Scale、Masking Semantics 或 Output Layout；它们必须属于上游契约。

### 本层参数 {#layer-local-parameters}

Kernel 参数包括 Tile/Block Size、Work-group/Warp Count、Vector Width、Software-pipeline Stage、Unroll Factor、Traversal Order、Shared-memory Allocation、Persistent Strategy 与 Split-reduction Scheme。它们可能由人工、生成器或 Autotuning 选择。

Launch Dimension 同时由 Runtime Shape 与这些 Kernel Parameter 推导。模型权重和 Input Tensor 是 Operand，而非调优参数。

### 具体输入示例 {#input-example}

```text
operation:
  C[M,N] = A[M,K] @ B[K,N]
  A/B/C=f16, accumulation=f32, row-major, M=128, N=256, K=512

target:
  GPU 架构 G，具有 Matrix Instruction 与片上 Shared Memory

本层参数：
  BLOCK_M=64, BLOCK_N=64, BLOCK_K=32
  num_warps=4, num_stages=3, GROUP_M=8
```

Matrix Equation、Shape、Layout 与 Target 是上游事实；Tile Size、Warp、Stage 与 Traversal Group 选择一个第 7 层实现。

## 内部抽象 {#internal-abstraction}

第 7 层把 Operation 转换成**并行程序与 Memory Schedule**：

| 实体 | 表示的信息 |
| --- | --- |
| Iteration/Tile Space | 一个 Program Instance 计算哪块 Output/Reduction Region |
| Thread/Core Mapping | 哪个 Lane、Warp、Work-group、Vector 或 Core 拥有各 Element |
| Memory Access | Address Calculation、Vectorization、Coalescing、Alignment 与 Masking |
| On-chip Storage | Shared-memory/SRAM Tile、Register、Double Buffer 与 Lifetime |
| Instruction Schedule | Load、Matrix/Vector Operation、Reduction、Store 与 Pipeline Stage |
| Synchronization | Barrier、Atomic、Warp Operation 或 Cross-core Communication |
| Launch Contract | Grid/Work-group Dimension、Argument、Dynamic Shared Memory 与 Support Guard |

CUDA 用 Grid、Thread Block、Thread 与 Memory Space 表达它。Triton Language 使用 Blocked Tensor Program，由 Compiler 映射到 Target。即使最终 Register Allocation 与 Instruction Scheduling 稍后发生，Kernel DSL 也已有具体的第 7 层抽象。

### 具体抽象示例 {#abstraction-example}

GEMM 输入成为 Tiled Program：

```text
parallel for tile (m, n) in grid(ceil(M/64), ceil(N/64)):
  acc[64,64] = 0.0f
  for k in 0..K step 32:
    a_tile = load A[m:m+64, k:k+32] with boundary mask
    b_tile = load B[k:k+32, n:n+64] with boundary mask
    acc += matrix_multiply(a_tile, b_tile)
  store cast_f16(acc) -> C[m:m+64, n:n+64] with boundary mask
```

`GROUP_M=8` 可以改变 `(m,n)` Tile 到 Program Instance 的分配顺序，以改善 Cache Reuse；`num_stages=3` 描述 Load 与 Compute 的重叠。两者都不改变 GEMM 的逻辑输出 Shape。

## 优化与决策 {#optimization-targets}

| 决策 | 预期效果 | 限制资源或风险 |
| --- | --- | --- |
| Tile Shape 与 Traversal | 增加 Data Reuse 与 Cache Locality | Edge Waste 与 On-chip Capacity |
| Coalesced/Vectorized Access | 减少 Memory Transaction | Alignment、Stride 与 Masking |
| Register/Shared-memory Allocation | 让 Value 靠近 Compute 复用 | Occupancy 与 Spill |
| Matrix/Vector Instruction Mapping | 提高有效 Instruction Throughput | Shape、Dtype 与 Alignment 支持 |
| Software Pipelining | 隐藏 Load/Instruction Latency | Live State 与 Synchronization |
| Persistent Work Mapping | 摊销 Launch/State 并改善 Reuse | Load Balance 与 Residency |
| Fusion | 移除 Intermediate Traffic 与 Launch | Register Pressure 与 Shape Coverage |
| Recompute | 节省 Storage/Traffic | 额外 Arithmetic 与 Numerical Effect |

对示例而言，增大 `BLOCK_N` 可能复用更多 `A`，却需要更多 Accumulator Register，从而减少 Resident Block。Autotuning 应面向有代表性的 `(M,N,K)` Group 搜索合法配置，并使用准确 Target/Software Context 缓存结果。

FlashAttention 是更大的案例：它保持 Exact Attention，同时改变 Tiled Algorithm，减少 HBM 与片上 SRAM 之间的传输，说明 Memory Hierarchy 中的 Bytes Moved 可能比 Operator Arithmetic Count 更关键。

## 输出契约 {#output-contract}

执行前，第 7 层产生：

- Device Binary 或 Lower Target Code，以及所需 Architecture/Feature；
- Kernel Symbol/Signature 与 Argument Layout；
- Launch-grid Formula 与 Dynamic Shared-memory Requirement；
- 支持的 Shape/Dtype/Alignment Domain 与 Dispatch Guard；
- 可获得时的 Register/On-chip Storage 等 Resource Metadata；
- Caller 依赖的 Numerical/Synchronization Behavior。

第 5 层启动 Kernel Artifact 后，可观察输出是更新的 Device Memory 和 Completion/Error State。GEMM 示例承诺在 Launch Completion Event 后，`C[128,256]` 才包含所定义的 f16 结果，而不是 Asynchronous Launch API 返回时。

此边界之下不需要另一种软件表示；Device Driver、Firmware、ISA 与硬件执行程序。硬件属性在[硬件平台](../hardware/index.md)中规范记录。

## Kernel 与算法语义 {#kernel-versus-algorithm-semantics}

第 1 层规定可接受结果，第 7 层在机器上实现它。Reassociation、Approximate Math、Reduced Precision、Atomic 与 Race Behavior 可能改变数值语义。因此 Kernel Validation 除性能测试外，还需要代表性 Shape 与困难数值。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失的抽象事实 | 症状 |
| --- | --- | --- |
| 只 Benchmark 一个有利 Shape | 漏掉 Support/Dispatch Domain | 真实 Shape Regression 或 Fallback |
| 假设 Tile 越大越好 | 未建模 Register/Shared Memory | Occupancy 降低或 Spill |
| 只按 Launch Count 判断 Fusion | 漏掉 Live State 与新 Bottleneck | Launch 更少但 Kernel 更慢 |
| 只按物理存储解释 Packed Dtype | 缺少 Scale/Packing Semantics | 数值结果错误 |
| Boundary Mask/Alignment Guard 错误 | 缺少 Edge-domain Constraint | Out-of-bounds 或边界值错误 |
| Microbenchmark 忽略 Caller Layout | 漏掉 Reorder/Dispatch Cost | 模型级无加速 |

## 评估问题 {#evaluation-questions}

- 进入实现的确切 Operation/Tensor Program、Shape、Layout 与 Target 是什么？
- 哪些 Knob 是第 7 层参数，其 Validity Domain 是什么？
- 如何表示 Iteration Space、Thread/Core、Memory 与 Instruction？
- Latency、Achieved Bandwidth/FLOP Rate 和各 Memory Level Bytes 是多少？
- Register、On-chip Storage、Occupancy 与 Spill 如何？
- Fusion 在计入 Dispatch/Layout 后是否减少端到端工作？
- 是否说明 Correctness Tolerance、Reference Output 与 Numerical Mode？
- 所选 Kernel 是否在 Model/Service Workload 内测量？

## 相关层级 {#related-layers}

- Plan/Dispatch Provider：[Operator 与集合通信库](./6-operator-and-collective-libraries.md)
- 提交：[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md)
- 语义工作负载：[模型与推理算法](./1-model-and-inference-algorithm.md)
- 硬件基础：[硬件平台](../hardware/index.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- Tillet、Kung 与 Cox，[《Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations》](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)，MAPL 2019。
- [Triton Matrix Multiplication Tutorial](https://triton-lang.org/main/getting-started/tutorials/03-matrix-multiplication.html)。
- [CUDA Programming Guide：Programming Model](https://docs.nvidia.com/cuda/cuda-programming-guide/01-introduction/programming-model.html)。
- Dao 等，[《FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness》](https://arxiv.org/abs/2205.14135)，NeurIPS 2022。

资料与链接检查于 2026-07-21。
