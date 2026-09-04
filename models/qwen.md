---
title: Qwen3 与 Qwen3.8
description: 介绍 Qwen 从 Dense/MoE GQA Transformer 到 Gated DeltaNet 混合架构的推理契约。
tags:
  - qwen
  - transformer
  - linear-attention
  - moe
  - multimodal
last_reviewed: 2026-09-04
status: active
kind: model
model_family: qwen
architecture_tags:
  - decoder-only
  - dense
  - mixture-of-experts
  - grouped-query-attention
  - linear-attention
  - multimodal
sidebar_position: 3
slug: /models/qwen/
---

# Qwen3 与 Qwen3.8

## 概要 {#summary}

Qwen3 同时提供 Dense 与 MoE Decoder-only Transformer，是常见 GQA + KV Cache
架构的代表。Qwen3-Next 之后的 Qwen3.5–3.8 把大多数 Attention Layer 换成
Gated DeltaNet（GDN）Linear Attention，并每四层保留一层 Gated GQA。这一变化把
请求状态从“每层都增长的 KV Cache”变为“多数层的固定大小循环状态 + 少数层随
Context 增长的 KV Cache”。

本页用 Qwen3 说明传统基线，以当前公开的 Qwen3.8-27B Dense 与
Qwen3.8-2.4T-A95B MoE 说明混合架构。两者都返回自回归 Logits；27B Checkpoint
还包含 Vision Encoder，可接收 Image/Video，而 2.4T-A95B 官方 Model Card 描述的
是 Text Causal Language Model，不能把一个 Checkpoint 的模态能力自动外推到另一个。

:::info[Documented]
Qwen3 的配置来自 [Qwen3 发布说明](https://qwenlm.github.io/blog/qwen3/)；Qwen3.8
的结构与支持范围来自 Qwen 官方的
[27B Model Card](https://huggingface.co/Qwen/Qwen3.8-27B)、
[2.4T-A95B Model Card](https://huggingface.co/Qwen/Qwen3.8-2.4T-A95B) 与
[Qwen3.8 Repository](https://github.com/QwenLM/Qwen3.8)。
:::

## 版本与代表性配置 {#versions}

| Checkpoint | 总参数 / Active Parameter | Layer 与 Sequence Mixer | Expert | Context |
| --- | --- | --- | --- | --- |
| Qwen3-32B | 32B / 32B | 64 层 GQA，64 Q Head / 8 KV Head | Dense FFN | 128K |
| Qwen3-30B-A3B | 30B / 3B | 48 层 GQA，32 Q Head / 4 KV Head | 128 Total / 8 Active | 128K |
| Qwen3.8-27B | 27B / 27B | 64 层；16 ×（3 GDN + 1 Gated Attention），Attention Layer 为 24 Q / 4 KV | Dense FFN | 262,144 Native；Model Card 报告可扩展至约 1M |
| Qwen3.8-2.4T-A95B | 2.4T / 95B | 92 层；23 ×（3 GDN + 1 Gated Attention），Attention Layer 为 64 Q / 4 KV | 512 Total；10 Routed + 1 Shared Active | 262,144 Native；Model Card 报告可扩展至 1,010,000 |

`A3B`、`A95B` 表示官方口径下的 Active Parameter，不是 Weight File 大小。
Qwen3.8-2.4T-A95B 每 Token 虽只激活总权重的一部分，部署仍需分片、量化或 Offload
2.4T 总参数。

## 推理接口与请求状态 {#inference-contract}

Qwen3.8 的模型步骤可以抽象为：

```text
qwen_step(
  token_ids:          i64[B, S],
  visual_values:      optional image/video values,
  recurrent_state:    GDN state for 3/4 of language layers,
  kv_state:           K/V for every fourth Gated-Attention layer,
  weights:            dense weights or all routed/shared experts
) -> logits + recurrent_state_next + kv_state_next
```

Gated DeltaNet 不是普通 KV Cache 的别名。Token-by-token Decode 时，它把历史更新到
固定 Shape 的矩阵状态，而不是保存该层每个历史 Token 的 K/V。周期性的 Gated
Attention Layer 仍保留标准随 `T` 增长的 KV，因此整模型状态不是严格常数，但增长
斜率显著不同于“64/92 层全 Attention”。

官方配置中的 3:1 Layout 还意味着 Engine 需要在同一 Model Instance 内维护两种
Kernel 与两种 Cache Object。Continuous Batching、Prefix Sharing、State Copy 和
Beam Search 都必须同时处理循环状态与 KV State；把整个请求状态塞进只认识 Paged
KV Block 的抽象会丢失 GDN 的生命周期。

Qwen3.8-27B 的 Vision Encoder 把 Image/Video 转成序列表示后交给语言 Backbone。
视频 Frame 数和视觉 Token 数会主要影响 Prefill；Decode 仍产生 Text Token。

## 系统影响 {#system-implications}

### 混合 Attention 的 Kernel 与内存 {#hybrid-attention-kernels}

GDN Prefill 需要并行 Scan/Chunk 算法，Decode 则需要小型 Recurrent-state Update；
周期性 GQA Layer 使用 Flash/Paged Attention 路径。一个仅对 Dense GQA 优化良好的
Runtime，可能能加载 Checkpoint，却无法在 GDN 上获得相同 Kernel 成熟度或量化
精度。

### 超稀疏 MoE {#ultra-sparse-moe}

2.4T-A95B 使用 512 个 Expert 并激活 10 Routed + 1 Shared Expert。较细粒度 Expert
增加并行映射选择：Expert Parallelism 能分散权重，但也会增加 Token Dispatch 的
目的地数量、负载均衡压力和小 Batch 下的碎片化。95B Active Parameter 不能单独
预测通信延迟。

### MTP 与 Speculative Decode {#mtp}

Qwen3.8 训练并发布 Multi-Token Prediction（MTP）相关模块。Runtime 可把它作为
Draft 产生候选 Token，再由主模型验证；若 Engine 不实现相应 Speculative Algorithm，
这些附加权重不会自动降低 TPOT。性能对比必须写明是否启用 MTP、Draft Length 和
Acceptance Rate。

### Context 扩展的有效域 {#context-extension}

262,144 是公开 Checkpoint 的 Native Context。接近 1M 的使用依赖 Model Card
给出的 RoPE/YaRN 扩展配置和 Engine 支持；它不等价于任意输入分布上的质量保证，
也不消除周期性 Attention Layer 的 KV 增长。

## 软件支持 {#software-support}

截至本页 Review Date，Qwen3.8 官方 Repository/Model Card 给出 Transformers、
vLLM、SGLang 与 TokenSpeed 的加载或 Serving 示例；27B Model Card 明确列出这些
Artifact 的兼容性。部署时仍要核对：

- 当前版本是否同时支持 GDN Prefill/Decode、Vision Processor 和 MTP；
- MoE Checkpoint 是否有对应 Expert Parallel 与量化 Kernel；
- 1M 扩展所需的 RoPE 配置是否由 Engine 原样解释；
- Prefix Cache、Beam Search 或 State Migration 是否理解混合 Request State。

相关软件边界见[模型执行引擎](../software/3-model-execution-engine.md)与
[图/张量编译](../software/4-graph-tensor-compilation-and-optimization.md)。

## 相关分析 {#related-analyses}

适合后续测量的问题包括：相同 Batch/Context 下 GDN + GQA 相比全 GQA 的状态容量、
GDN 量化敏感度、512 Expert 在节点内外拓扑上的 Dispatch，以及 MTP 的有效接受率。
当前分析目录见[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- [Qwen3: Think Deeper, Act Faster](https://qwenlm.github.io/blog/qwen3/)
- [Qwen3 Technical Report](https://arxiv.org/abs/2505.09388)
- [Qwen3.8 Official Repository](https://github.com/QwenLM/Qwen3.8)
- [Qwen3.8-27B Model Card](https://huggingface.co/Qwen/Qwen3.8-27B)
- [Qwen3.8-2.4T-A95B Model Card](https://huggingface.co/Qwen/Qwen3.8-2.4T-A95B)
- [Qwen3-Next-80B-A3B Model Card](https://huggingface.co/Qwen/Qwen3-Next-80B-A3B-Instruct)
