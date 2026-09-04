---
title: 模型架构
description: 从权重、计算、请求状态、模态与并行需求比较当前常见的开放模型架构。
tags:
  - models
  - architecture
last_reviewed: 2026-09-04
status: active
sidebar_position: 1
slug: /models/
---

# 模型架构

本节把模型看成推理软件和硬件需要执行的**工作负载契约**。模型作者提供
Checkpoint、Tokenizer、模态预处理与模型程序；一次请求提供 Token、图像或其他
运行时数据。模型内部用 Attention、循环状态、专家路由和模态 Encoder 等结构处理
这些信息，向推理算法返回 Logits 与更新后的请求状态。

页面通常以模型家族或会改变这份契约的重要架构修订为单位，而不是为每个
Checkpoint、微调版本或 API 名称分别建页。当前条目聚焦能够取得公开权重、配置或
参考实现的自回归语言模型与视觉语言模型；“主流”表示它们在公开部署生态中常见，
不是质量排名。

:::info[收录边界]
本页内容最后核对日期为 2026-09-04。对于 GPT、Claude、Gemini 等只公开产品能力而没有
足够结构细节的服务模型，本节不会根据名称、延迟或 API 行为猜测其内部架构。
Encoder-only、Encoder–Decoder、Diffusion、语音生成与 Embedding/Reranker
工作负载有不同的输出和状态契约，不纳入下面的 Decode 对比，也不应硬塞进同一张
架构表。
:::

## 共同的推理契约 {#common-inference-contract}

下面这个框架无关接口是阅读各家族页面的起点：

```text
model_step(
  runtime_values = token_ids + optional modality values,
  request_state  = KV Cache and/or recurrent/compressed state,
  persistent     = model weights + architecture configuration
) -> logits + updated_request_state
```

模型架构决定三类不会由 Serving 策略消除的事实：需要常驻或搬运多少权重；每个
Token 实际经过哪些计算；一个请求随上下文增长要保留什么状态。Scheduler 可以改变
Batching 和请求次序，Compiler 可以改变 Kernel 与 Layout，但二者都必须保持这份
模型语义。

对普通全 Attention 或 GQA，未量化 KV Cache 的一阶容量估算为：

```text
M_KV ≈ 2 × B × T × L × H_KV × D_head × bytes_per_element
```

其中 `B` 是并发序列数，`T` 是已缓存 Token 数，`L` 是需要保存 KV 的层数，
`H_KV` 是 KV Head 数。这个式子不能直接套到 Gated DeltaNet、压缩 Attention、
局部—全局混合 Cache 或其他循环状态；相应家族页面会写出其不同之处。

## 当前覆盖的代表性家族 {#covered-families}

| 家族与修订 | 主要序列混合结构 | FFN / 模型参数激活 | 请求级状态 | 本节关注的系统问题 |
| --- | --- | --- | --- | --- |
| [Llama 3.1 与 Llama 4](./llama.md) | 从全层 GQA 变为局部/全局 Attention 交错 | 从 Dense 变为共享 Expert + Top-1 Routed Expert | Attention KV Cache | 超大总权重、Expert Parallelism、超长上下文和早期多模态融合 |
| [Qwen3 与 Qwen3.8](./qwen.md) | 从全层 GQA 变为 3 层 Gated DeltaNet + 1 层 Gated Attention | 同时提供 Dense 与细粒度 MoE | 固定大小循环状态 + 部分层 KV Cache | 混合 Kernel、异构 Cache、超稀疏专家和可选 MTP Draft |
| [DeepSeek V3.2 与 V4](./deepseek.md) | 从 MLA/DSA 演进为 CSA 与 HCA 交错 | DeepSeekMoE，少量共享 Expert + 多个 Routed Expert | 局部、压缩与稀疏选择状态 | 1M Context 的压缩 Cache、Indexer Kernel、FP4/FP8 与 Expert Parallelism |
| [Gemma 4](./gemma.md) | Sliding-window Local Attention 与 Global Attention 交错 | Dense 与 MoE 均有 | 局部层与全局层不同的 KV 生命周期 | Edge 到 Server 的多尺寸部署、Encoder-free 多模态和 MTP |
| [Mistral 3 与 Mistral Small 4](./mistral.md) | GQA 或低秩 Q/KV 投影 Attention | Dense 与 Granular MoE 均有 | 标准或低秩 Attention State | 同一家族不同 Checkpoint 的 Kernel、量化和 Runtime 支持边界 |

这张表只用于定位差异。Context Length、总参数量和 Active Parameter 的口径必须
回到具体 Checkpoint：例如是否计入 Vision Encoder、Embedding、Output Head 或
MTP Module，会让模型名称与权重文件统计出现小幅差别。

## 四个比较维度 {#comparison-dimensions}

### 权重容量不等于每 Token 计算量 {#weights-versus-active-compute}

Dense 模型通常让每个 Token 经过全部 FFN Weight；MoE 模型只激活部分 Expert。
但是，若不做 Offload，设备或节点仍需容纳**总参数**。因此 Active Parameter 更接近
每 Token 算术量，Total Parameter 更接近权重容量与分片压力，两者不能互换。

### 请求状态决定可服务的并发度 {#request-state}

GQA 通过减少 KV Head 降低 Cache；Local Attention 可以让部分层只保留窗口内历史；
Gated DeltaNet 把大多数层的历史折叠到固定大小循环状态；Compressed/Sparse
Attention 则保存压缩条目和选择所需的索引信息。Runtime 必须按实际层类型分配和
迁移状态，不能假设所有模型都有同构的分页 KV Cache。

### 多模态首先改变 Prefill {#multimodality}

图像、视频或音频通常先经专用 Encoder/Projector 变成序列表示，再与 Text Token
一起进入语言 Backbone。额外模态增加预处理、Prefill Token 和 Cache；某些 Unified
模型直接把原始 Patch 或 Waveform 投影到 Backbone，则具有不同的算子和内存峰值。

### MoE 把模型计算变成拓扑问题 {#moe-topology}

当 Expert 分布在多个 Device 上时，Router 结果会触发 Token Dispatch、All-to-All
或等价的点对点交换。较少的 Active Parameter 不自动意味着较低延迟：小 Batch 的
负载不均、跨节点带宽和 Expert Kernel 利用率都可能成为主导因素。

## 模型页面记录什么 {#what-a-model-page-captures}

- 稠密、稀疏、混合专家（MoE）、多模态、循环、状态空间或混合结构；
- 参数量、激活参数量、上下文限制，以及与推理相关的张量形状；
- Attention、键值缓存（KV cache）、专家路由，以及其他反复出现的计算或存储模式；
- 数值精度、量化、并行方式和通信方面的影响；
- 主要推理软件中已知的支持边界。

模型页面保持紧凑和中立。不会影响推理行为的细节应查阅上游论文、模型卡或代码仓库。针对具体工作负载的建议属于[跨层分析](../analyses/index.md)。

模型程序、Capture/Export 与统一 Model Package 的边界见
[第 1 层：模型、推理算法与统一表示](../software/1-model-and-inference-algorithm.md)；
Runtime 如何加载并执行这些结构见
[模型执行引擎](../software/3-model-execution-engine.md)。

[返回技术指南概览](../index.md)。
