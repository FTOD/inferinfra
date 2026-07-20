---
title: "第 8 层：设备 Kernel 与算子实现"
description: 在设备上实现推理算子的具体分块并行程序。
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

# 第 8 层：设备 Kernel 与算子实现 {#layer-8-device-kernels-and-operator-implementations}

## 概要 {#summary}

设备 Kernel 是 GPU、NPU、CPU 或其他加速器执行的具体并行程序。GEMM、Attention、Softmax 和 Layer Normalization 是算子；Kernel 实现决定如何对它们进行分块、映射、流水化和同步，以及如何使用目标设备的指令与内存层次。

这是图中最低的逻辑软件层。它向下产生设备任务，其约束直接来自硬件资源。

## 抽象边界 {#abstraction-boundary}

一个算子可能需要多个 Kernel，一个融合 Kernel 也可能实现多个算子的一部分。Kernel 实现需要选择：

- Tile 形状与任务分解；
- Thread、Warp、Work-group、Core 或 Vector 映射；
- Register、Cache、Shared Memory、SRAM 与 Global Memory 的使用方式；
- 向量宽度与矩阵或 Tensor 指令；
- Kernel 内部的同步与通信；
- Software Pipeline Stage 与指令排序；
- 哪些中间值需要融合、物化或重新计算。

Kernel 可以用 CUDA C++、HIP C++、汇编或更高层 Kernel DSL 编写。[Triton 语言与编译器论文](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)以分块张量程序作为抽象。本层的 Triton 语言与第 3 层的 NVIDIA Triton Inference Server 无关。

## 优化什么 {#optimization-targets}

| 资源或影响 | 典型关注点 |
| --- | --- |
| Global Memory | Coalescing、Alignment、数据移动字节数与 Transaction 数量 |
| 片上存储 | Tile 复用、Bank Conflict 与容量 |
| Register | 复用与寄存器压力、Spill 之间的权衡 |
| 并行执行 | Occupancy、负载均衡与可用独立任务 |
| 专用单元 | 向量宽度与矩阵/Tensor 指令利用率 |
| Pipeline | 隐藏内存和指令延迟 |
| 融合 | 减少数据移动和 Launch，但扩大 Live State |

这些选择与形状和硬件相关。更大的 Tile 可以提高复用，却可能增加 Register 或片上存储占用，最终降低 Occupancy。融合可以避免一次 HBM 往返，却也可能生成难以调度或形状覆盖有限的 Kernel。

[FlashAttention 论文](https://arxiv.org/abs/2205.14135)展示了这一层对整个系统的重要性：它把精确 Attention 视为 I/O-aware 算法，通过 Tiling 减少高带宽内存（HBM）与片上 SRAM 之间的数据传输。在保持 Attention 数学结果的同时，具体数据移动方式发生了改变。

## Kernel 与算法语义 {#kernel-versus-algorithm-semantics}

第 1 层决定什么结果是可接受的，第 8 层在机器上实现这份契约。运算重排、近似或低精度指令都可能改变数值行为，因此这一边界并不意味着可以忽略语义。Kernel 验证不应只测速度，还应在代表性形状和困难数值条件下与参考输出比较。

## 评估问题 {#evaluation-questions}

- Benchmark 使用哪些准确的形状、Stride、布局和数据类型？
- 算子延迟和实际带宽或 FLOP Rate 是多少？
- 每个相关内存层次移动多少字节？
- Occupancy、Register、片上存储与 Spill 情况如何？
- 实际执行哪些硬件指令，专用单元是否得到利用？
- 计入 Dispatch 和布局之后，融合是否仍减少端到端工作？
- 是否记录正确性容差和参考输出？

Kernel Microbenchmark 必不可少，但并不充分。结果还必须放回具体模型、Batch、序列形状、Runtime 和服务工作负载中测量。

## 相关层级 {#related-layers}

- 上一层：[算子库与集合通信库](./operator-and-collective-libraries.md)
- 工作负载契约：[模型与推理算法](./model-and-inference-algorithm.md)
- 硬件载体：[硬件平台](../hardware/index.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- Tillet、Kung 与 Cox，[《Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations》](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)，MAPL 2019。
- Dao 等，[《FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness》](https://arxiv.org/abs/2205.14135)，NeurIPS 2022。
