---
title: Gemma 4
description: 介绍 Gemma 4 的 Dense/MoE、多模态与局部—全局 Attention 变体及其部署含义。
tags:
  - gemma
  - transformer
  - multimodal
  - moe
  - edge-inference
last_reviewed: 2026-09-04
status: active
kind: model
model_family: gemma
architecture_tags:
  - decoder-only
  - dense
  - mixture-of-experts
  - sliding-window-attention
  - multimodal
sidebar_position: 5
slug: /models/gemma/
---

# Gemma 4

## 概要 {#summary}

Gemma 4 不是一个宽度缩放表，而是一组面向不同部署边界的公开架构：E2B/E4B 面向
移动与 Edge，31B 是 Dense Server/Workstation 模型，26B-A4B 是只激活约 4B 的
MoE，12B Unified 则移除独立 Vision/Audio Encoder，直接把 Image Patch 与 Audio
Waveform 通过轻量 Linear Projection 送入语言 Backbone。

这些模型接收 Text，以及依 Checkpoint 而定的 Image/Audio/Video，内部交错 Local
Sliding-window Attention 与 Global Attention，返回 Text Logits 和更新后的 KV
State。Dense/MoE、独立 Encoder/Direct Projection 和 Local/Global Cache 都会改变
同一“Gemma 4”名称下的推理路径。

:::info[Documented]
本页核对 [Gemma 4 Overview](https://ai.google.dev/gemma/docs/core)、
[Gemma 4 Model Card](https://ai.google.dev/gemma/docs/core/model_card_4)与官方
Checkpoint Model Card。Gemma 4 于 2026-03 起分批发布，12B Unified 于
2026-06 发布；旧 Gemma 3 的配置不应外推到本页。
:::

## 版本与代表性配置 {#versions}

| Variant | 参数结构 | Layer | Context | 模态输入 |
| --- | --- | --- | --- | --- |
| Gemma 4 E2B / E4B | 小型 Dense；官方同时区分 Effective Parameter 与包含 Embedding 的总量 | 35 / 42 | 128K | Text、Image、Audio；Video 由预处理路径支持 |
| Gemma 4 12B Unified | 11.95B Dense；无独立 Vision/Audio Encoder | 48 | 256K | Text、Image、Audio、Video |
| Gemma 4 31B | 30.7B Dense | 60 | 256K | Text、Image |
| Gemma 4 26B-A4B | 25.2B Total / 3.8B Active | 30；128 Expert 中激活 8 Routed + 1 Shared | 256K | Text、Image |

Google 的 [12B Official Model Card](https://huggingface.co/google/gemma-4-12B)
和 [26B-A4B Model Card](https://huggingface.co/google/gemma-4-26B-A4B)
给出上述结构。名称中的 `A4B` 是约数；配置表的 3.8B Active 与产品名并不矛盾。

## 推理接口与请求状态 {#inference-contract}

Gemma 4 的接口依模态路径而分叉：

```text
gemma4_step(
  token_ids:       i64[B, S_text],
  modality_values: optional image/audio/video values,
  kv_state:        local-layer windows + global-layer history,
  weights:         dense or all MoE weights + optional modality encoder
) -> text_logits + kv_state_next
```

语言 Backbone 交错两种 Attention：Local Layer 只看有限 Sliding Window，Global
Layer 保留长程信息，且最后一层始终是 Global。官方 26B-A4B 配置给出的 Local
Window 是 1024 Token；不同 Variant 的确切 Layer Schedule 应由相应 `config.json`
决定。Global Layer 还使用 Unified Key/Value 和 Proportional RoPE（p-RoPE）。

12B Unified 的“无 Encoder”不表示没有模态计算：它把 Raw Image Patch 与 Audio
Waveform 经过轻量 Projection 后直接并入 Decoder 序列。其他 Gemma 4 Variant
使用独立 Vision/Audio Encoder。Execution Engine 因而要从具体 Checkpoint 的
Processor 与 Signature 判断输入，而不是只看 `model_family=gemma4`。

## 系统影响 {#system-implications}

### 分层 KV 生命周期 {#layered-kv-lifetime}

Local Layer 原则上只需保留窗口覆盖的历史，Global Layer 的 KV 则随 Context 增长。
如果 Engine 为所有 Layer 按 256K 分配同样大小的 Cache，会浪费 Local Layer 的
容量优势；如果一律截断，又会破坏 Global Layer 语义。Paged KV、Prefix Cache 和
Eviction Policy 应携带 Layer Type。

### Dense 与 MoE 的部署取舍 {#dense-versus-moe}

31B Dense 每 Token 使用全部 Backbone Weight；26B-A4B 只激活 8 Routed + 1 Shared
Expert，却仍需容纳约 25.2B 总权重。单 Device 部署时 MoE 可减少算术量但不能消除
Weight Bandwidth；跨 Device 分 Expert 时又引入 Dispatch 与合并通信。

### Unified Multimodality {#unified-multimodality}

12B Unified 省去独立 Encoder 的 Model Boundary 和一组中间 Feature，但直接进入
Backbone 的 Patch/Waveform 数量可能形成较大的 Prefill Activation。E2B/E4B 的
Edge Runtime 还需覆盖 Audio/Video Preprocessing；只验证 Text Generation 不代表
完整多模态路径可用。

### MTP 与量化 Artifact {#mtp-and-quantization}

Gemma 4 Family 为各尺寸发布 MTP Draft，用于支持 Speculative Decoding；官方也提供
QAT Q4_0 等量化集合。MTP 的速度收益依赖主模型验证实现和 Acceptance Rate；QAT
Checkpoint 能否运行依赖 Runtime 对其 Weight/Scale Layout 与模态组件的支持。

## 软件支持 {#software-support}

- Google 提供 [Gemma Library](https://ai.google.dev/gemma/docs/core/gemma_library)
  和 Transformers 格式的官方 Checkpoint；
- 12B/26B Model Card 使用 `AutoProcessor` 与 `AutoModelForMultimodalLM`，说明
  Processor 是输入契约的一部分；
- 检查第三方 Engine 时，应分别验证 Local/Global Attention Schedule、Unified KV、
  MoE Variant、Audio/Video Processor、MTP 和具体量化格式。仅支持旧 `GemmaForCausalLM`
  或 Text-only Gemma 3 并不等价于支持 Gemma 4 全家族。

相关执行边界见[模型执行引擎](../software/3-model-execution-engine.md)和
[设备 Kernel](../software/7-device-kernels-and-operator-implementations.md)。

## 相关分析 {#related-analyses}

适合后续测量的问题包括：Local/Global Cache 分层节省的实际容量、12B Unified 与
独立 Encoder 的 TTFT/Activation Peak、26B-A4B 在单 Device 与 Expert Parallel
下的拐点，以及 Edge QAT Artifact 的质量—内存关系。当前分析目录见
[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- [Google Gemma 4 Overview](https://ai.google.dev/gemma/docs/core)
- [Google Gemma 4 Model Card](https://ai.google.dev/gemma/docs/core/model_card_4)
- [Google Gemma Release Notes](https://ai.google.dev/gemma/docs/releases)
- [Gemma 4 12B Unified Model Card](https://huggingface.co/google/gemma-4-12B)
- [Gemma 4 26B-A4B Model Card](https://huggingface.co/google/gemma-4-26B-A4B)
- [Gemma Library Documentation](https://ai.google.dev/gemma/docs/core/gemma_library)
