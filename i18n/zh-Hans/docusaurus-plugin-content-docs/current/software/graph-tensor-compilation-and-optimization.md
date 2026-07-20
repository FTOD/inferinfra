---
title: "第 5 层：图/张量编译与优化"
description: 如何把计算图和张量 IR 变换为高效的目标相关程序。
tags:
  - software
  - inference-stack
  - compiler
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 6
slug: /software/graph-tensor-compilation-and-optimization/
---

# 第 5 层：图/张量编译与优化 {#layer-5-graph-tensor-compilation-and-optimization}

## 概要 {#summary}

这一层把捕获到的计算图或张量中间表示（IR）变换为面向目标的低层程序。输出可以是另一种计算图、对优化库的调用、生成的设备 Kernel，或者由 Runtime 使用的序列化可执行文件。

编译会逐步把可移植计算落实为更具体的布局、融合、内存、指令和硬件选择。它可以提前发生，也可以在模型加载时发生，还可以针对观察到的形状即时发生。

## 抽象边界 {#abstraction-boundary}

```text
捕获的计算图 / 张量 IR
  -> 语义与代数重写
  -> 计算图分区与融合
  -> 布局与精度决策
  -> Bufferization 与内存规划
  -> 算子库选择和/或代码生成
  -> 目标程序或可执行文件
```

编译器依赖第 2 层提供有效语义、形状、数据类型、Alias 和副作用信息，然后生成由第 4 层协调、第 6 层提交的任务。

[XLA 架构](https://openxla.org/xla/architecture)区分与目标无关的 StableHLO/HLO 变换和 Backend 特有的优化与代码生成。Apache TVM 的[端到端设计](https://www.usenix.org/conference/osdi18/presentation/chen)也区分计算图级优化和张量程序调度。

## 优化什么 {#optimization-targets}

- 常量折叠、死代码消除与代数简化；
- 通过算子融合消除中间存储和 Launch 边界；
- 在不同 Backend 或设备之间进行计算图分区；
- 数据布局传播与转换位置选择；
- 精度选择与 Quantize/Dequantize 操作插入；
- Buffer 生命周期分析、复用与峰值内存规划；
- 面向目标的指令选择与 Kernel 生成；
- 针对形状、数据类型和硬件能力进行特化。

目标不一定是让单次执行最快。编译时间、缓存大小、动态形状覆盖、峰值内存、数值行为和可移植性同样可能成为硬约束。激进特化可以为某个形状生成快速代码，却可能导致可变工作负载频繁重编译或代码体积膨胀。

## 代表性系统 {#representative-systems}

| 系统或入口 | 在本层中的角色 |
| --- | --- |
| XLA | 优化 HLO，并通过 Backend 生成目标可执行文件 |
| Apache TVM | 面向多种目标优化计算图和张量程序 |
| `torch.compile` | PyTorch 面向用户的编译入口 |
| TorchInductor | `torch.compile` 使用的默认编译器 Backend |
| TensorRT Builder | 优化网络并为 Engine 选择实现 |

`torch.compile` 是 API，而不是其下每个组件的名称；[PyTorch 编译器文档](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html)说明 TorchInductor 是默认 Backend。TensorRT 同样跨层：Builder 属于本层，而 Runtime 参与模型执行和设备任务提交。

## 评估问题 {#evaluation-questions}

- 有多少工作负载能够在没有 Graph Break 的情况下被捕获并编译？
- 哪些形状会触发特化、Guard 或重新编译？
- 哪些融合真正减少了数据移动或 Launch 开销？
- 编译延迟、产物大小和缓存行为如何？
- 规划后的程序需要多少峰值内存？
- 哪些算子会 Fallback 到其他 Backend？
- 是否在精度与代数变换之后检查数值行为？

## 相关层级 {#related-layers}

- 上一层：[模型执行引擎](./model-execution-engine.md)
- 下一层：[设备 Runtime 与命令提交](./device-runtime-and-command-submission.md)
- 表示输入：[框架与模型表示](./framework-and-model-representation.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [XLA 架构](https://openxla.org/xla/architecture)。
- Chen 等，[《TVM: An Automated End-to-End Optimizing Compiler for Deep Learning》](https://www.usenix.org/conference/osdi18/presentation/chen)，OSDI 2018。
- [PyTorch 编译器文档](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html)。
- [TensorRT 构建与 Runtime 阶段](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)。
