---
title: "第 2 层：框架与模型表示"
description: 张量程序和可移植模型表示如何向推理工具暴露语义。
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/framework-and-model-representation/
---

# 第 2 层：框架与模型表示 {#layer-2-framework-and-model-representation}

## 概要 {#summary}

这一层向模型作者提供 Tensor、Operator、Module、Parameter 和程序变换，然后把部分或全部程序表示为其他软件能够检查的形式。PyTorch、TensorFlow 和 JAX 是编程框架；ONNX 是序列化中间表示（IR）。两者有关联，但不是可以互换的类别。

核心权衡是在表达能力丰富的源程序，与语义明确、可分析、可移植且能够安全优化的表示之间取得平衡。

## 抽象边界 {#abstraction-boundary}

框架程序可以把张量运算与宿主语言控制流、Mutation、数据结构和外部副作用组合起来。捕获到的计算图只暴露 Trace、Script 或 Export 机制能够表示的部分。

例如，[ONNX IR 规范](https://onnx.ai/onnx/repo-docs/IR.html)定义了版本化计算图、标准数据类型、Operator Set 和模型元数据，但不规定 Runtime 如何执行它们。JAX 在其 [AOT 流程](https://docs.jax.dev/en/latest/aot.html)中把特化后的 Python 计算追踪为 Jaxpr，再 Lower 到 StableHLO，并为目标编译。`torch.export` 也会捕获追踪过程中观察到的算子和输入条件，详见其[编程模型](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)。

## 表示流程 {#representation-pipeline}

```text
框架程序
   ↓ Capture / Trace / Export
框架计算图或可移植 IR
   ↓ 验证 / 转换 / 分区
编译器或执行引擎输入
```

每个箭头都可能丢失信息或引入约束。Export 后可能无法使用 Python 侧行为；动态形状可能需要 Guard；自定义算子可能没有可移植语义；目标 Runtime 也可能不支持某个 Operator Set 版本。

## 优化什么 {#optimization-targets}

这一层主要优化程序表示本身的质量：

- **语义忠实度：** 在已记录的输入约束内，捕获行为与源程序一致；
- **表达能力：** 能够表示需要的控制流、形状、状态和自定义算子；
- **可见性：** 下层能够看到类型、形状、Alias、常量与副作用边界；
- **互操作性：** Producer 与 Consumer 对 Operator 和 IR 版本达成一致；
- **开发效率：** 部署前的模型代码、参数和变换仍然容易管理。

表示选择会为后续优化创造条件，但通常不会决定最终 Kernel 调度。静态形状和无副作用区域更有利于融合与内存规划；保留动态行为可能更加忠实，却会降低编译覆盖率。

## 常见失败模式 {#common-failure-modes}

| 问题 | 对下层的影响 |
| --- | --- |
| Graph Break 或未捕获的宿主逻辑 | 切断优化区域并重新引入框架开销 |
| 不支持或自定义的算子 | 需要分解、Plugin 或 Fallback 执行 |
| 错误的动态形状约束 | 导致重新编译、拒绝输入或错误特化 |
| 丢失量化或布局元数据 | 执行引擎无法选择预期表示 |
| Operator Set 不匹配 | 即使文件格式可读取，也无法互操作 |

## 评估问题 {#evaluation-questions}

- 哪些源程序行为被捕获、Guard、特化或省略？
- 形状、数据类型、Alias、Mutation 和状态是否明确？
- Producer 和 Consumer 使用哪些 IR 与 Operator Set 版本？
- 代表性输入上还存在多少 Graph Break 或 Fallback 区域？
- 表示能否表达部署所需的量化、稀疏性和分布式放置？
- 是否跨 Export 和转换边界检查了数值等价性？

## 相关层级 {#related-layers}

- 上一层：[模型与推理算法](./model-and-inference-algorithm.md)
- 下一层：[推理服务与请求调度](./inference-serving-and-request-scheduling.md)
- 密切相关：[图/张量编译与优化](./graph-tensor-compilation-and-optimization.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [ONNX 中间表示规范](https://onnx.ai/onnx/repo-docs/IR.html)。
- [JAX 提前 Lower 与编译](https://docs.jax.dev/en/latest/aot.html)。
- [`torch.export` 编程模型](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)。
