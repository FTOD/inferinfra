---
title: Llama 3.1 与 Llama 4
description: 比较 Llama 从 Dense GQA Transformer 到多模态 MoE 的推理相关演进。
tags:
  - llama
  - transformer
  - moe
  - multimodal
last_reviewed: 2026-09-04
status: active
kind: model
model_family: llama
architecture_tags:
  - decoder-only
  - dense
  - mixture-of-experts
  - grouped-query-attention
  - multimodal
sidebar_position: 2
slug: /models/llama/
---

# Llama 3.1 与 Llama 4

## 概要 {#summary}

Llama 3.1 是公开推理生态中常见的 Dense Decoder-only Transformer 基线：请求把
Text Token 交给模型，每层使用 Grouped-Query Attention（GQA）和 Dense FFN，
模型返回 Vocabulary Logits 与更新后的 KV Cache。Llama 4 保留自回归 Text
输出，却把输入扩展为 Text + Image，并把 FFN 改为 Dense Layer 与 Mixture of
Experts（MoE）Layer 交错。

这不是小版本差异。Llama 3.1 的总参数量基本也是每 Token 的 Active Parameter；
Llama 4 的 Scout/Maverick 必须保存 109B/400B 总权重，但每个 Token 约激活 17B。
Llama 4 还引入局部与全局 Attention 交错和 Early-fusion Multimodality，因而需要
MoE Dispatch、异构 KV Cache 与 Vision Preprocessing 支持。

:::info[Documented]
本页用 [Llama 3.1 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_1/MODEL_CARD.md)
作为 Dense 基线，用 2025-04-05 发布的
[Llama 4 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama4/MODEL_CARD.md)
与参考实现描述 Scout/Maverick。不同量化或微调 Checkpoint 不另建架构页。
:::

## 版本与代表性配置 {#versions}

| Revision | 总参数 / Active Parameter | FFN 结构 | Context | 输入 → 输出 |
| --- | --- | --- | --- | --- |
| Llama 3.1 8B / 70B / 405B | 8B / 70B / 405B，Dense | 每层 Dense SwiGLU FFN | 128K | Text → Text/Code |
| Llama 4 Scout | 109B / 17B | 16 个 Routed Expert，Shared Expert + Top-1 Route；Dense/MoE Layer 交错 | 10M（Instruct Model Card） | Text、Image → Text/Code |
| Llama 4 Maverick | 400B / 17B | 128 个 Routed Expert，Shared Expert + Top-1 Route；Dense/MoE Layer 交错 | 1M（Instruct Model Card） | Text、Image → Text/Code |

Meta 的 [Llama 4 发布说明](https://ai.meta.com/blog/llama-4-multimodal-intelligence/)
同时给出 Total/Active Parameter、Expert 数与 Context 上限。Active Parameter
衡量一次 Token 路径上的参数规模，不代表加载模型只需要 17B Weight；未 Offload
时仍需放置整个 Expert 集合。

## 推理接口与请求状态 {#inference-contract}

Llama 4 的核心接口可以抽象为：

```text
llama4_step(
  token_ids:       i64[B, S],
  image_features:  optional f16[B, N_image, D],
  kv_state:        per-attention-layer request state,
  weights:         shared dense weights + all expert weights
) -> logits: f16[B, S, V], kv_state_next
```

Vision Encoder 基于 MetaCLIP，把 Image 转成可与 Text Token 共同进入 Backbone 的
表示；Early Fusion 表示这些 Vision Token 不是在最后单独查询语言模型。它们会增加
模态预处理和 Prefill 工作量，并参与后续 Attention 状态。

Llama 4 的 [参考实现](https://github.com/meta-llama/llama-models/blob/main/models/llama4/model.py)
显示了三项关键结构：

- GQA 使用少于 Query Head 的 KV Head，降低每层每 Token 的 KV 宽度；
- 大多数 RoPE Layer 使用 Chunked Local Attention，每隔若干层插入不使用 RoPE
  的 Global Attention Layer（实现参数名为 `nope_layer_interval`）；
- MoE Layer 中每个 Token 同时经过 Shared Expert 和一个 Routed Expert。

由此可以推断，Runtime 在 Local Layer 上原则上只需保留当前 Attention Chunk 所需
历史，但 Global Layer 的 KV 仍随 Context 增长。是否实际释放旧 Local KV，取决于
Engine 是否实现了这种按层 Cache Policy；仅声明支持普通 Llama GQA 不足以保证
10M Context 的可用容量。

## 系统影响 {#system-implications}

### 权重放置与专家通信 {#weight-placement-and-expert-communication}

Maverick 的 400B 总权重决定了最小存储、加载时间和分片规模。Expert Parallelism
可以把 Routed Expert 分散到多个 Device，但 Router 之后的 Token 必须发送到所选
Expert，再合并结果。小 Batch 时 Expert 利用率和通信启动开销可能比 17B Active
Parameter 所暗示的算术量更重要。

### 长上下文不是单一 KV 数字 {#long-context-state}

Local/Global Layer 交错使 Cache 呈异构结构。Global Layer 保留长程信息，Local
Layer 限制 Attention 范围；Engine 的 Paged KV、Prefix Cache、Offload 与
Context Parallelism 必须知道哪些历史在每层仍然有效。10M/1M 是 Model Card 的
有效域声明，不表示任意 Runtime、Batch Size 或硬件都能经济地实现该上限。

### 多模态 Prefill {#multimodal-prefill}

Image 会先产生 Vision Token，再与 Text 一起 Prefill。图像数量、分辨率和 Token
化策略会改变 `N_image`，所以只用 Text Token Length 估算 TTFT、Activation Peak
或 KV 容量会漏掉模态成本。

### 精度与量化 {#precision-and-quantization}

官方参考代码包含 BF16、FP8 与 INT4 相关加载/量化路径；官方发布说明称 Scout 的
INT4 版本可放入单张 H100，Maverick 面向单个 H100 Host。这里是发布方报告的容量
边界，不是本项目测量；具体 Checkpoint 的 Attention、Expert 和 Vision Tensor
是否都被量化，以及 Runtime 是否有对应 Kernel，必须逐项核对。

## 软件支持 {#software-support}

- Meta 提供 [Llama 4 Reference Implementation](https://github.com/meta-llama/llama-models/tree/main/models/llama4)，
  明确定义 iRoPE/Chunked Attention、MoE 与 Vision 路径；
- 官方 Hugging Face Checkpoint 使用 `AutoModelForMultimodalLM` 接口，见
  [Scout Model Card](https://huggingface.co/meta-llama/Llama-4-Scout-17B-16E)；
- 评估 Engine 支持时，应分别检查 Multimodal Processor、Shared + Top-1 MoE、
  Chunked/Global Attention、量化格式和分布式 Expert Kernel，不能只检查模型名是否
  出现在兼容列表中。

模型程序如何形成 Model Package 见
[模型、推理算法与统一表示](../software/1-model-and-inference-algorithm.md)；Engine 如何
绑定 KV 与 Weight 见[模型执行引擎](../software/3-model-execution-engine.md)。

## 相关分析 {#related-analyses}

适合后续验证的问题包括：Maverick 的 Expert Parallelism 在不同互连拓扑上的拐点、
Scout 超长上下文的分层 KV Offload，以及多图 Prompt 的 Prefill/Decode 分离。当前
分析目录见[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- [Meta Llama 3.1 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_1/MODEL_CARD.md)
- [Meta Llama 4 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama4/MODEL_CARD.md)
- [Meta：The Llama 4 herd](https://ai.meta.com/blog/llama-4-multimodal-intelligence/)
- [Meta Llama 4 Reference Model](https://github.com/meta-llama/llama-models/blob/main/models/llama4/model.py)
- [Meta Llama model registry](https://github.com/meta-llama/llama-models/blob/main/models/sku_list.py)
