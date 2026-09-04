---
title: DeepSeek V3.2 与 V4
description: 介绍 DeepSeekMoE、压缩稀疏 Attention 与 1M Context 状态对推理系统的要求。
tags:
  - deepseek
  - transformer
  - moe
  - sparse-attention
  - long-context
last_reviewed: 2026-09-04
status: active
kind: model
model_family: deepseek
architecture_tags:
  - decoder-only
  - mixture-of-experts
  - sparse-attention
  - compressed-attention
  - multi-token-prediction
sidebar_position: 4
slug: /models/deepseek/
---

# DeepSeek V3.2 与 V4

## 概要 {#summary}

DeepSeek V3 建立了 DeepSeekMoE、Multi-head Latent Attention（MLA）和
Multi-Token Prediction（MTP）的公开实现；V3.2 在此基础上加入 DeepSeek Sparse
Attention（DSA）。DeepSeek V4 是更大的架构修订：它保留细粒度 MoE 和 MTP，
但用 Compressed Sparse Attention（CSA）与 Heavily Compressed Attention（HCA）
交错取代 V3 的 MLA/DSA 路径，并把普通 Residual Connection 换成
Manifold-Constrained Hyper-Connections（mHC）。

对推理系统而言，V4 接收 Text Token 和请求级压缩历史，经过 Local Window、历史
压缩、动态 Top-k 选择与 Expert Routing，返回 Logits 和更新后的异构 Attention
State。它不是“普通 MoE + 更长 Context”：Indexer、压缩格式、每层 Attention 类型、
FP4/FP8 混合 Weight 和 mHC 都要求专门实现。

:::info[Documented]
本页的 V4 结构边界是 2026-04 公开的
[DeepSeek-V4-Pro Checkpoint 与 Technical Report](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro)。
2026-08 的 V4-Pro GA Release Note 描述了 Agent/Post-training 与 API 更新，但没有
发布一份替代 Architecture Table；因此这里不根据 API 行为推断未公开变更。
:::

## 版本与代表性配置 {#versions}

| Checkpoint | 总参数 / Active Parameter | Layer | MoE | Context |
| --- | --- | --- | --- | --- |
| DeepSeek V3 / V3.2 | 671B Main Model / 37B Active；另有 MTP Weight | 61 个 Main Transformer Layer | 256 Routed Expert，8 Routed + Shared Expert 路径（V3） | 128K |
| DeepSeek V4-Flash | 284B / 13B | 43 | 256 Routed Expert，6 Routed + 1 Shared；前部 Hash-routed Layer | 1M |
| DeepSeek V4-Pro | 1.6T / 49B | 61 | 384 Routed Expert，6 Routed + 1 Shared；前 3 层 Hash Routing | 1M |

V4 的官方 Model Card 提供 Total/Active Parameter 与混合精度 Checkpoint；
[V4-Pro `config.json`](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/main/config.json)
给出 61 Layer、384 Routed Expert、Top-6、1 Shared Expert、1024 Index Top-k 和
1,048,576 Max Position。V3 的 671B 不包括 14B MTP Module，比较 Weight Capacity
时必须写清是否计入该模块。

## 推理接口与请求状态 {#inference-contract}

V4 的 Decode 边界可以简化为：

```text
deepseek_v4_step(
  token_ids:          i64[B, S],
  local_state:        recent 128-token window,
  compressed_state:   layer-specific 4:1 or 128:1 history entries,
  index_state:        keys/features used by sparse selection,
  weights:            all shared/routed experts + attention/mHC weights
) -> logits + updated_local/compressed/index_state
```

两类 Attention 分担不同角色：

- **CSA** 先把历史按 4:1 压缩，使用 Lightning Indexer 为当前 Query 选择相关的
  Top-k 压缩条目，同时保留 128 Token Local Window；
- **HCA** 使用更强的 128:1 压缩，再对较短的压缩序列做 Dense Attention，并同样
  保留 Local Window；
- V4-Pro 前两层使用 HCA，随后大体交错 CSA/HCA；确切顺序由 Checkpoint
  `compress_ratios`/Layer Configuration 定义。

因此 V4 的 Request State 不是传统 Shape 为 `[L, 2, H_KV, T, D]` 的同构 KV
Cache。Engine 需要保存不同压缩率的历史、Local Ring/Window 和 Indexer 所需状态，
并在 Prefix Sharing、Eviction 与 Offload 时保持每层语义。

## 系统影响 {#system-implications}

### 长 Context 的计算从 Attention 转向压缩与检索 {#long-context-compute}

官方报告称，在 1M Context 下 V4-Pro 相对 V3.2 使用 27% 的 Single-token FLOPs
和 10% 的 KV Cache；这是发布方报告的同族对比，不是本项目测量。即使主 Attention
读取更少条目，Compression 和 Lightning Indexer 仍要处理历史。Kernel 是否能融合
Indexer、Top-k、Gather 与 Attention，会决定理论稀疏性是否转化为 TPOT。

### MoE 权重与通信 {#moe-communication}

V4-Pro 的 1.6T Total Parameter 仍需被存储和分片；每 Token 的 49B Active
Parameter 主要描述计算路径。Top-6 Routed Expert 加 Shared Expert 意味着一个 Token
可能触达多个 Expert Shard。Expert Parallel、Data Parallel Attention 与节点拓扑的
组合比单一 Tensor Parallel Degree 更重要。

### mHC 与非标准 Block {#mhc-block}

mHC 把单一路 Residual Stream 扩展为多分支并通过受约束的 Mixing Matrix 读写。
它增加额外 Projection/Reduction，并改变 Fusion Boundary。Compiler 或 Engine 即使
已有 V3 MLA/MoE Kernel，也不能据此假定 V4 Block 可直接复用。

### 混合精度与 MTP {#precision-and-mtp}

官方 Instruct Checkpoint 使用 FP4 Expert Weight + FP8 其余权重的混合形式，Base
Checkpoint 则列为 FP8 Mixed。降低 Weight Footprint 依赖相应 FP4×FP8 GEMM、Scale
Layout 和通信格式。MTP Module 可作为 Speculative Draft；若 Runtime 不实现候选验证，
它只增加待加载 Artifact，不会自动提高 Decode Throughput。

## 软件支持 {#software-support}

官方 Hugging Face Model Card 给出 Transformers、vLLM 与 SGLang 的加载/Serving
入口；Hugging Face 也有专门的
[DeepSeek V4 Architecture Implementation](https://huggingface.co/docs/transformers/model_doc/deepseek_v4)。
有效支持至少应覆盖：

- CSA/HCA 的压缩、Indexer、Top-k 与 Local Window；
- mHC Block 和 Hash-routed 初始 Layer；
- DeepSeekMoE Top-6 + Shared Expert、Expert Parallel 与混合 FP4/FP8；
- 异构 Cache 的 Prefix Reuse/Offload，以及可选 MTP Draft。

这些需求分别落在[模型执行引擎](../software/3-model-execution-engine.md)、
[图/张量编译](../software/4-graph-tensor-compilation-and-optimization.md)、
[算子与集合通信库](../software/6-operator-and-collective-libraries.md)和
[设备 Kernel](../software/7-device-kernels-and-operator-implementations.md)。

## 相关分析 {#related-analyses}

适合后续测量的问题包括：CSA Indexer 在 128K–1M Context 中的耗时占比、压缩 State
的 Offload/Prefix Sharing、Top-6 Expert Dispatch 的节点边界，以及 FP4 Expert 对
Bandwidth 与数值误差的影响。当前分析目录见[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437)
- [DeepSeek-V3 Official Repository](https://github.com/deepseek-ai/DeepSeek-V3)
- [DeepSeek-V3.2 Model Card](https://huggingface.co/deepseek-ai/DeepSeek-V3.2)
- [DeepSeek-V4-Pro Model Card and Technical Report](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro)
- [DeepSeek-V4-Pro Configuration](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/main/config.json)
- [DeepSeek V4 Preview Release](https://api-docs.deepseek.com/news/news260424/)
- [DeepSeek V4-Pro GA Release](https://api-docs.deepseek.com/news/news260813/)
