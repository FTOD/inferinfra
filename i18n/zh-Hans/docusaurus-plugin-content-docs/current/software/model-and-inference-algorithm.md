---
title: "第 1 层：模型与推理算法"
description: 定义下层推理软件必须执行的工作负载语义、状态与算法选择。
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# 第 1 层：模型与推理算法 {#layer-1-model-and-inference-algorithm}

## 概要 {#summary}

这一层定义工作负载契约：必须完成什么计算、哪些状态需要在步骤之间保留，以及什么样的输出是可接受的。下层可以改变执行契约的方式，但不能悄悄改变其语义。

第 1 层位于软件栈的上边界，因为模型本身不是 Runtime。不过，模型会决定软件栈必须处理的大部分形状、依赖、内存需求和通信模式。

## 抽象边界 {#abstraction-boundary}

这一层接收应用目标，例如下一个 Token 生成、图像分类或去噪，并向下提供“模型加算法”的工作负载。对于自回归语言模型，可以把一个步骤简化为：

```text
Token + 权重 + 模型状态 -> Logit + 更新后的模型状态
```

这份契约不只是张量算子图。它还可以包括 Tokenization、停止条件、采样、Beam Search、Speculative Decoding、循环状态、混合专家（MoE）路由，以及 Prefill 和 Decode 的区别。原始的 [Transformer](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)、[Vision Transformer](https://arxiv.org/abs/2010.11929)和 [Switch Transformer](https://jmlr.org/papers/v23/21-0998.html)论文展示了不同结构如何向系统提出不同工作负载。

## 优化什么 {#optimization-targets}

| 决策 | 系统影响 | 必须保持可见的约束 |
| --- | --- | --- |
| Dense、Sparse 或 MoE 结构 | 激活 FLOPs 与通信模式 | 路由行为与模型质量 |
| Attention 与 KV Head 组织方式 | KV cache 容量和带宽 | Attention 语义与支持的上下文 |
| 上下文长度与生成过程 | 状态大小与串行关键路径 | 输出需求与停止行为 |
| 量化或低精度 | 权重、Activation 与 Cache 占用 | 准确率与数值稳定性 |
| Speculative Decoding | 串行目标模型执行次数 | 接受行为与目标分布 |

因此，优化目标不只是最低延迟，而是在计算、容量、带宽、通信、能耗和响应时间限制下维持质量或正确性。保持语义的算法可以改变执行调度而不改变要求的结果。例如，[Speculative Decoding](https://proceedings.mlr.press/v202/leviathan23a.html)可以在保持目标分布的同时减少串行目标模型步骤。量化或架构变化则可能改变质量，必须作为质量与系统效率之间的权衡来评估。

## 向下层传递什么 {#downward-contract}

下层需要获得以下内容的明确描述：

- 算子和 Tensor 形状，包括动态维度；
- 权重、数值格式、稀疏性和量化元数据；
- KV cache 或循环状态等持久状态；
- Prefill、Decode、路由和采样之间的顺序约束；
- 允许的近似方式与要求的输出语义；
- 可用的并行方式和所需 Collective。

如果这些属性隐含在 Python 控制流或应用代码中，表示层和编译器可能无法保持或优化它们。

## 评估问题 {#evaluation-questions}

- 什么质量或正确性指标定义了可接受结果？
- 需要存储多少参数，每一步激活多少参数？
- 每个 Token 或 Sample 的 FLOPs、数据移动量和 KV cache 字节数是多少？
- 哪些维度随 Batch、序列、图像或专家分配变化？
- 工作负载中有多少可以并行，多少必须串行？
- 一项优化保持语义，还是需要进行质量评估？

具体架构的规范说明属于[模型架构](../models/index.md)，针对特定工作负载的比较属于[跨层分析](../analyses/index.md)。

## 相关层级 {#related-layers}

- 下一层：[框架与模型表示](./framework-and-model-representation.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- Vaswani 等，[《Attention Is All You Need》](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)，NeurIPS 2017。
- Dosovitskiy 等，[《An Image is Worth 16x16 Words》](https://arxiv.org/abs/2010.11929)，ICLR 2021。
- Fedus、Zoph 与 Shazeer，[《Switch Transformers》](https://jmlr.org/papers/v23/21-0998.html)，JMLR 2022。
- Leviathan、Kalman 与 Matias，[《Fast Inference from Transformers via Speculative Decoding》](https://proceedings.mlr.press/v202/leviathan23a.html)，ICML 2023。
