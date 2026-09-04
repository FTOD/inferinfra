---
title: DeepSeek V3.2 and V4
description: The inference requirements created by DeepSeekMoE, compressed sparse attention, and 1M-context state.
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

# DeepSeek V3.2 and V4

## Summary {#summary}

DeepSeek V3 established public implementations of DeepSeekMoE, multi-head
latent attention (MLA), and multi-token prediction (MTP). V3.2 added DeepSeek
Sparse Attention (DSA). DeepSeek V4 is a larger architectural revision: it
retains fine-grained MoE and MTP but replaces the V3 MLA/DSA path with
interleaved Compressed Sparse Attention (CSA) and Heavily Compressed Attention
(HCA), and replaces conventional residual connections with
Manifold-Constrained Hyper-Connections (mHC).

For an inference system, V4 receives text tokens and compressed request
history, applies a local window, history compression, dynamic top-k selection,
and expert routing, then returns logits and updated heterogeneous attention
state. It is not merely “ordinary MoE with longer context”: the indexer,
compression formats, per-layer attention types, mixed FP4/FP8 weights, and mHC
all require specialized implementation.

:::info[Documented]
The V4 architecture boundary in this page is the public April 2026
[DeepSeek-V4-Pro checkpoint and technical report](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro).
The August 2026 V4-Pro GA release note describes agent/post-training and API
updates but does not publish a replacement architecture table, so this page
does not infer undisclosed changes from API behavior.
:::

## Versions and representative configurations {#versions}

| Checkpoint | Total / active parameters | Layers | MoE | Context |
| --- | --- | --- | --- | --- |
| DeepSeek V3 / V3.2 | 671B main model / 37B active, plus MTP weights | 61 main Transformer layers | 256 routed experts, 8 routed plus a shared-expert path (V3) | 128K |
| DeepSeek V4-Flash | 284B / 13B | 43 | 256 routed experts, 6 routed + 1 shared; hash-routed front layers | 1M |
| DeepSeek V4-Pro | 1.6T / 49B | 61 | 384 routed experts, 6 routed + 1 shared; first 3 layers use hash routing | 1M |

The official V4 model card reports total/active parameters and mixed-precision
checkpoints. The
[V4-Pro `config.json`](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/main/config.json)
defines 61 layers, 384 routed experts, top-6, one shared expert, index top-k
1024, and 1,048,576 maximum positions. The V3 671B count excludes a 14B MTP
module, so weight-capacity comparisons must state whether that module is
included.

## Inference interface and request state {#inference-contract}

The V4 decode boundary can be simplified as:

```text
deepseek_v4_step(
  token_ids:          i64[B, S],
  local_state:        recent 128-token window,
  compressed_state:   layer-specific 4:1 or 128:1 history entries,
  index_state:        keys/features used by sparse selection,
  weights:            all shared/routed experts + attention/mHC weights
) -> logits + updated_local/compressed/index_state
```

The two attention types divide responsibilities:

- **CSA** compresses history 4:1, uses a Lightning Indexer to select relevant
  top-k compressed entries for the current query, and retains a 128-token local
  window;
- **HCA** uses stronger 128:1 compression, applies dense attention to the much
  shorter compressed sequence, and also retains the local window;
- V4-Pro begins with two HCA layers and then largely alternates CSA/HCA; the
  exact order is defined by the checkpoint's `compress_ratios`/layer
  configuration.

V4 request state is therefore not a homogeneous KV Cache with shape
`[L, 2, H_KV, T, D]`. An engine must retain histories at different compression
rates, a local ring/window, and indexer state while preserving each layer's
semantics during prefix sharing, eviction, and offload.

## System implications {#system-implications}

### Long-context compute moves from attention to compression and retrieval {#long-context-compute}

The official report says that at 1M context V4-Pro uses 27% of V3.2's
single-token FLOPs and 10% of its KV Cache. This is a publisher-reported
within-family comparison, not a measurement by this project. Even when main
attention reads fewer entries, compression and the Lightning Indexer still
process history. Whether index scoring, top-k, gather, and attention can be
fused determines whether theoretical sparsity improves TPOT.

### MoE weights and communication {#moe-communication}

V4-Pro's 1.6T total parameters still need storage and sharding; 49B active
parameters mainly describe the compute path. Six routed experts plus one
shared expert may send one token to multiple expert shards. The combination of
expert parallelism, data-parallel attention, and node topology matters more
than a single tensor-parallel degree.

### mHC and non-standard blocks {#mhc-block}

mHC expands one residual stream into several branches and uses constrained
mixing matrices for reads and writes. It adds projections/reductions and
changes fusion boundaries. An engine or compiler with V3 MLA/MoE kernels
cannot assume that a V4 block is directly reusable.

### Mixed precision and MTP {#precision-and-mtp}

The official instruct checkpoint uses FP4 expert weights with FP8 for the
remaining weights; base checkpoints are listed as FP8 mixed. Reducing weight
footprint depends on matching FP4×FP8 GEMMs, scale layouts, and communication
formats. The MTP module can act as a speculative draft. Without candidate
verification in the runtime, it adds an artifact but does not automatically
increase decode throughput.

## Software support {#software-support}

The official Hugging Face model card provides Transformers, vLLM, and SGLang
loading/serving entry points. Hugging Face also has a dedicated
[DeepSeek V4 architecture implementation](https://huggingface.co/docs/transformers/model_doc/deepseek_v4).
Effective support includes at least:

- CSA/HCA compression, indexer, top-k, and local window;
- mHC blocks and hash-routed initial layers;
- DeepSeekMoE top-6 plus shared expert, expert parallelism, and mixed FP4/FP8;
- heterogeneous-cache prefix reuse/offload and optional MTP drafting.

These requirements span the
[Model Execution Engine](../software/3-model-execution-engine.md),
[Graph/Tensor Compilation](../software/4-graph-tensor-compilation-and-optimization.md),
[Operator and Collective Libraries](../software/6-operator-and-collective-libraries.md),
and [Device Kernels](../software/7-device-kernels-and-operator-implementations.md).

## Related analyses {#related-analyses}

Useful measurements include CSA indexer time from 128K to 1M context,
compressed-state offload/prefix sharing, the node boundary for top-6 expert
dispatch, and the effect of FP4 experts on bandwidth and numerical error. See
the current [Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437)
- [DeepSeek-V3 official repository](https://github.com/deepseek-ai/DeepSeek-V3)
- [DeepSeek-V3.2 Model Card](https://huggingface.co/deepseek-ai/DeepSeek-V3.2)
- [DeepSeek-V4-Pro Model Card and technical report](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro)
- [DeepSeek-V4-Pro configuration](https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro/blob/main/config.json)
- [DeepSeek V4 preview release](https://api-docs.deepseek.com/news/news260424/)
- [DeepSeek V4-Pro GA release](https://api-docs.deepseek.com/news/news260813/)
