---
title: Mistral 3 与 Mistral Small 4
description: 比较当前 Mistral Dense 与 Granular MoE 多模态模型的推理相关结构。
tags:
  - mistral
  - transformer
  - moe
  - multimodal
  - quantization
last_reviewed: 2026-09-04
status: active
kind: model
model_family: mistral
architecture_tags:
  - decoder-only
  - dense
  - mixture-of-experts
  - grouped-query-attention
  - multimodal
sidebar_position: 6
slug: /models/mistral/
---

# Mistral 3 与 Mistral Small 4

## 概要 {#summary}

Mistral 当前公开家族同时覆盖两种部署尺度：Ministral 3 是 3B/8B/14B Dense
Multimodal Model；Mistral Large 3 是 675B Total、41B Active 的 Granular MoE；
Mistral Small 4 则把 Granular MoE 缩到 119B Total、约 6–6.5B Active，并统一
Instruct、Reasoning、Coding 和 Vision 路径。

这些模型都接收 Text，当前代表 Checkpoint 还可通过 Vision Encoder 接收 Image，
最后生成 Text Logits。它们之间不能只按参数量缩放：Ministral 3 使用常规 GQA；
Large 3 与 Small 4 的公开参数含 Low-rank Q/KV Projection、拆分的 RoPE/NoPE Head
Dimension 和细粒度 Expert。相应 Cache Layout、Attention Kernel 与 Runtime
支持不同。

:::info[Documented]
本页以 2025-12 的 [Mistral 3 Release](https://mistral.ai/news/mistral-3/)
和 2026-03 的 [Mistral Small 4 Release](https://mistral.ai/news/mistral-small-4/)
为边界。早期 Mistral 7B/Mixtral 8x7B 对 GQA、Sliding-window Attention 与开放
MoE 普及很重要，但当前 Checkpoint 的配置应以本页链接的 `params.json` 为准。
:::

## 版本与代表性配置 {#versions}

| Checkpoint | 参数结构 | Language Backbone | Context | 输入 → 输出 |
| --- | --- | --- | --- | --- |
| Ministral 3 3B / 8B / 14B | Dense；14B 为约 13.5B LM + 0.4B Vision Encoder | 14B：40 Layer，32 Q Head / 8 KV Head | 256K | Text、Image → Text |
| Mistral Large 3 | 675B Total / 41B Active；约 673B/39B 为 Language MoE，另有 2.5B Vision Encoder | 61 Layer；128 Expert，4 Routed + 1 Shared；前三层 Dense | 256K | Text、Image → Text |
| Mistral Small 4 | 119B Total / 约 6B Active（文档另以 6.5B 计入口/出口） | 36 Layer；128 Expert，4 Routed + 1 Shared | 256K | Text、Image → Text |

Active Parameter 的差异来自统计口径：Small 4 发布文章用 6B 描述 Token 路径，并
注明计入 Embedding/Output Layer 后为约 8B；Mistral Model Catalog 标为 6.5B。
本页保留该不确定性，而不把不同口径拼成一个伪精确数字。

## 推理接口与请求状态 {#inference-contract}

```text
mistral_step(
  token_ids:       i64[B, S_text],
  image_values:    optional image tensor(s),
  attention_state: GQA KV or checkpoint-specific low-rank K/V state,
  weights:         dense weights or all routed/shared experts + vision encoder
) -> text_logits + attention_state_next
```

Ministral 3 14B 的
[官方配置](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512/blob/main/config.json)
给出 40 Layer、32 Q/8 KV Head、256K Position 与独立 Pixtral Vision Encoder。
这是普通 GQA Cache：容量随 `L × H_KV × T × D_head` 增长。

Mistral Large 3 和 Small 4 的公开
[`params.json`](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512/blob/main/params.json)
包含 `q_lora_rank`、`kv_lora_rank`、`qk_rope_head_dim` 与
`qk_nope_head_dim`。这表示 Q/KV 经过低秩 Projection，且 Head 内只有部分维度应用
RoPE。Engine 需要按该 Checkpoint 的压缩表示保存/恢复 State，不能直接套用
Ministral 的 GQA Cache Layout，也不应未经上游命名就把它等同于另一个家族的 MLA。

## 系统影响 {#system-implications}

### Dense Edge Model 与大规模 MoE {#dense-edge-and-moe}

Ministral 3 的 Dense 权重路径适合单 Device 或较简单 Tensor Parallel；Large 3 和
Small 4 则把多数 FFN Weight 放入 Expert。MoE 降低 Active Compute，但总权重仍
决定 Load/Shard 时间；Top-4 Routed Expert + Shared Expert 也比 Top-1 Routing
产生更多每 Token Expert Work 和可能的网络目的地。

### 低秩 Attention State {#low-rank-attention-state}

Low-rank K/V 可降低 Cache Width，但会引入 Projection、Deprojection 或融合 Kernel。
实际收益取决于 Engine 是否把压缩 State 保留到 Attention Kernel，而不是提前展开成
普通 Head Layout。Context 上限同为 256K，不代表三个 Variant 的每 Token State
容量相同。

### Vision Prefill {#vision-prefill}

Ministral 3 14B 的配置包含 24-Layer Vision Encoder、14×14 Patch 与 Spatial Merge；
Large 3 Model Card 则把 2.5B Vision Encoder 单独计入参数。图像分辨率和 Patch 数
直接影响 Vision Compute 与 Prefill Token。仅比较 Language Active Parameter 会漏掉
多模态请求的一次性成本。

### FP8、NVFP4 与 Draft Model {#quantization-and-draft-models}

官方 Checkpoint 提供 FP8，并为部分 Large/Small Model 发布 NVFP4 和 EAGLE Draft
Variant。量化可减少 Weight Footprint，Draft 可提高候选 Decode Throughput，但二者
都改变 Artifact 与 Kernel 要求；性能声明必须注明具体 Checkpoint、Draft 配置和
验证方法。

## 软件支持 {#software-support}

支持状态必须按 Revision 写：

- Ministral 3 官方 Artifact 提供 Transformers `Mistral3ForConditionalGeneration`
  配置并标注 vLLM；
- Mistral Large 3 初始官方 Model Card 以 vLLM/`mistral-common` 为主要路径，并明确
  当时尚未合入 Transformers；
- Mistral Small 4 发布说明列出 vLLM、SGLang、Transformers 与 llama.cpp，但仍需
  分别核对 Multimodal Processor、Low-rank Attention、MoE、FP8/NVFP4 和 EAGLE。

因此“支持 Mistral”不是足够的兼容性结论。相关执行层见
[模型执行引擎](../software/3-model-execution-engine.md)和
[设备 Kernel](../software/7-device-kernels-and-operator-implementations.md)。

## 相关分析 {#related-analyses}

适合后续测量的问题包括：Small 4 Low-rank Cache 的真实容量、Top-4 Expert 在单节点
与跨节点的延迟、Ministral 3 Vision Prefill，以及 FP8/NVFP4 + EAGLE 的组合收益。
当前分析目录见[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- [Mistral 3 Release](https://mistral.ai/news/mistral-3/)
- [Mistral Small 4 Release](https://mistral.ai/news/mistral-small-4/)
- [Mistral Large 3 Model Card](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512)
- [Mistral Large 3 Parameters](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512/blob/main/params.json)
- [Mistral Small 4 Parameters](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603/blob/main/params.json)
- [Ministral 3 14B Configuration](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512/blob/main/config.json)
- [Mistral Model Catalog](https://docs.mistral.ai/models/)
