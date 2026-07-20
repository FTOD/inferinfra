---
title: "第 7 层：算子库与集合通信库"
description: 通过稳定原语 API 选择优化过的计算与通信实现。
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

# 第 7 层：算子库与集合通信库 {#layer-7-operator-and-collective-libraries}

## 概要 {#summary}

这一层通过稳定 API 提供可复用的计算与通信原语。调用方描述 Tensor、形状、布局、数据类型，有时也提供偏好；算子库则选择、配置或生成适合设备和拓扑的实现。

这一抽象使执行引擎和编译器能够使用优化的 GEMM、卷积、Attention、Normalization 与 Collective，而不必各自维护所有设备相关 Kernel。

## 抽象边界 {#abstraction-boundary}

计算库包括在 CUDA 上提供 BLAS 和 GEMM 的 [cuBLAS](https://docs.nvidia.com/cuda/cublas/index.html)、提供深度学习算子与小型 Operation Graph 的 [cuDNN](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)，以及把计算表示为由 Engine 在 Stream 中执行的 Primitive 的 [oneDNN](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)。

集合通信库提供 All-reduce、All-gather、Reduce-scatter、Broadcast 和 Point-to-point Transfer 等操作。NVIDIA [NCCL](https://docs.nvidia.com/deeplearning/nccl/)把这些调用映射为多设备通信路径和算法。

```text
算子或 Collective 请求
  + 形状、布局、类型、拓扑与偏好
  -> 选中或配置后的实现
  -> 一个或多个设备 Kernel 与数据传输
```

## 优化什么 {#optimization-targets}

- 根据形状、布局、类型与设备选择实现；
- 权重 Packing 与可复用的 Operand 变换；
- 矩阵乘法 Tactic 与受支持的 Epilogue；
- 小型 Operation Graph 融合；
- Workspace 大小与执行时间的权衡；
- Collective Algorithm、Channel 数量、Chunk 与传输路径；
- 感知节点内外 Link 拓扑的通信。

优化单元是可复用 Primitive 或小型 Operation Graph，而不是完整请求工作负载。如果一个局部最快的 Collective 或 GEMM 占用过多 Workspace、阻碍重叠，或迫使其他位置进行布局转换，它仍可能不是端到端最优选择。

## 算子库与 Kernel 的区别 {#library-versus-kernel}

这里是接口边界，不一定对应两个 Binary。算子库内部包含 Kernel，也可能即时生成 Kernel。当调用方看到稳定的算子级契约，并把实现选择委托给库时，它属于本层。

当问题转向具体并行程序时，就进入第 8 层：Tile 大小、Thread 映射、寄存器、Shared Memory、指令和同步。“执行引擎应请求哪个 GEMM API 和 Tactic？”是第 7 层问题；“这个 GEMM Tile 如何在内存层次中移动 Operand？”则是第 8 层问题。

## 评估问题 {#evaluation-questions}

- 支持哪些形状、布局、类型、Epilogue 和设备代际？
- 实现选择来自 Heuristic、Profiling 还是缓存计划？
- 一项实现需要多少 Workspace 和预处理？
- 测量中是否包含布局转换和 Packing 成本？
- Collective 实际使用什么拓扑和传输路径？
- 报告 Collective 延迟、Algorithm Bandwidth 和 Bus Bandwidth 时，是否记录设备数量和消息大小？
- 计算或通信能否与相邻任务重叠？

## 相关层级 {#related-layers}

- 上一层：[设备 Runtime 与命令提交](./device-runtime-and-command-submission.md)
- 下一层：[设备 Kernel 与算子实现](./device-kernels-and-operator-implementations.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [NVIDIA cuBLAS 文档](https://docs.nvidia.com/cuda/cublas/index.html)。
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)。
- [oneDNN 基础概念](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)。
- [NVIDIA NCCL 文档](https://docs.nvidia.com/deeplearning/nccl/)。
