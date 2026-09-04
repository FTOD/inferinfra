---
title: Qwen3 and Qwen3.8
description: The inference contract of Qwen's evolution from dense/MoE GQA Transformers to a Gated DeltaNet hybrid.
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

# Qwen3 and Qwen3.8

## Summary {#summary}

Qwen3 provides both dense and MoE decoder-only Transformers and represents the
common GQA plus KV Cache design. Beginning with Qwen3-Next, Qwen3.5–3.8 replace
most attention layers with Gated DeltaNet (GDN) linear attention while
retaining one gated GQA layer in every four. Request state changes from “a
growing KV Cache in every layer” to “fixed-size recurrent state in most layers
plus a context-growing KV Cache in a minority of layers.”

This page uses Qwen3 as the conventional baseline and the current open
Qwen3.8-27B dense and Qwen3.8-2.4T-A95B MoE checkpoints for the hybrid design.
Both return autoregressive logits. The 27B checkpoint also contains a vision
encoder for image/video input; the official 2.4T-A95B model card describes a
text causal language model, so modality support must not be transferred from
one checkpoint to another.

:::info[Documented]
Qwen3 configuration comes from the
[Qwen3 release](https://qwenlm.github.io/blog/qwen3/). Qwen3.8 structure and
support boundaries come from Qwen's official
[27B Model Card](https://huggingface.co/Qwen/Qwen3.8-27B),
[2.4T-A95B Model Card](https://huggingface.co/Qwen/Qwen3.8-2.4T-A95B), and
[Qwen3.8 repository](https://github.com/QwenLM/Qwen3.8).
:::

## Versions and representative configurations {#versions}

| Checkpoint | Total / active parameters | Layers and sequence mixer | Experts | Context |
| --- | --- | --- | --- | --- |
| Qwen3-32B | 32B / 32B | 64 GQA layers, 64 Q heads / 8 KV heads | Dense FFN | 128K |
| Qwen3-30B-A3B | 30B / 3B | 48 GQA layers, 32 Q heads / 4 KV heads | 128 total / 8 active | 128K |
| Qwen3.8-27B | 27B / 27B | 64 layers; 16 × (3 GDN + 1 gated attention), with 24 Q / 4 KV heads in attention layers | Dense FFN | 262,144 native; model card reports extension to about 1M |
| Qwen3.8-2.4T-A95B | 2.4T / 95B | 92 layers; 23 × (3 GDN + 1 gated attention), with 64 Q / 4 KV heads in attention layers | 512 total; 10 routed + 1 shared active | 262,144 native; model card reports extension to 1,010,000 |

`A3B` and `A95B` are the publisher's active-parameter convention, not the
weight-file size. Although Qwen3.8-2.4T-A95B activates only part of its weights
for one token, deployment must still shard, quantize, or offload 2.4T total
parameters.

## Inference interface and request state {#inference-contract}

A Qwen3.8 model step can be abstracted as:

```text
qwen_step(
  token_ids:          i64[B, S],
  visual_values:      optional image/video values,
  recurrent_state:    GDN state for 3/4 of language layers,
  kv_state:           K/V for every fourth gated-attention layer,
  weights:            dense weights or all routed/shared experts
) -> logits + recurrent_state_next + kv_state_next
```

Gated DeltaNet is not another name for a conventional KV Cache. During
token-by-token decode it updates history into a fixed-shape matrix state rather
than retaining K/V for every historical token in that layer. Periodic gated
attention layers still retain standard KV that grows with `T`, so whole-model
state is not strictly constant, but its growth slope differs substantially
from 64/92 layers of full attention.

The official 3:1 layout also requires an engine to maintain two kernel paths
and two cache objects in one model instance. Continuous batching, prefix
sharing, state copies, and beam search must handle both recurrent and KV state.
Representing all request state using an abstraction that only understands
paged KV blocks loses the GDN lifetime contract.

Qwen3.8-27B's vision encoder converts images/video into sequence
representations for the language backbone. Video frame and visual-token counts
mainly affect prefill; decode still produces text tokens.

## System implications {#system-implications}

### Hybrid-attention kernels and memory {#hybrid-attention-kernels}

GDN prefill needs a parallel scan/chunk algorithm, while decode uses small
recurrent-state updates. Periodic GQA layers use flash/paged-attention paths. A
runtime optimized only for dense GQA may load the checkpoint but still lack
comparable kernel maturity or quantization fidelity for GDN.

### Ultra-sparse MoE {#ultra-sparse-moe}

The 2.4T-A95B model has 512 experts and activates 10 routed plus one shared
expert. Fine-grained experts create more placement choices: expert parallelism
distributes weights, but also increases token-dispatch destinations, balancing
pressure, and fragmentation at small batch sizes. Active parameters alone
cannot predict communication latency.

### MTP and speculative decode {#mtp}

Qwen3.8 is trained and released with multi-token-prediction (MTP) components.
A runtime can use them as a draft and verify candidates with the main model.
Without that speculative algorithm, the additional weights do not
automatically reduce TPOT. Performance reports must say whether MTP is enabled
and give draft length and acceptance rate.

### Context-extension validity domain {#context-extension}

262,144 is the public checkpoint's native context. Operation near 1M depends
on the RoPE/YaRN extension configuration described in the model card and on
engine support. It is not a quality guarantee for arbitrary input
distributions, nor does it remove KV growth in the periodic attention layers.

## Software support {#software-support}

As of this page's review date, the official Qwen3.8 repository/model cards give
loading or serving examples for Transformers, vLLM, SGLang, and TokenSpeed;
the 27B card explicitly lists compatibility for these artifacts. Deployment
still needs to verify:

- whether the selected version supports GDN prefill/decode, the vision
  processor, and MTP together;
- whether an MoE checkpoint has matching expert-parallel and quantization
  kernels;
- whether the engine interprets the RoPE configuration for 1M extension
  correctly;
- whether prefix cache, beam search, and state migration understand hybrid
  request state.

See the [Model Execution Engine](../software/3-model-execution-engine.md) and
[Graph/Tensor Compilation](../software/4-graph-tensor-compilation-and-optimization.md).

## Related analyses {#related-analyses}

Useful measurements include GDN+GQA state capacity versus all-GQA at the same
batch/context, GDN quantization sensitivity, dispatch for 512 experts across
node boundaries, and effective MTP acceptance rate. See the current
[Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- [Qwen3: Think Deeper, Act Faster](https://qwenlm.github.io/blog/qwen3/)
- [Qwen3 Technical Report](https://arxiv.org/abs/2505.09388)
- [Qwen3.8 official repository](https://github.com/QwenLM/Qwen3.8)
- [Qwen3.8-27B Model Card](https://huggingface.co/Qwen/Qwen3.8-27B)
- [Qwen3.8-2.4T-A95B Model Card](https://huggingface.co/Qwen/Qwen3.8-2.4T-A95B)
- [Qwen3-Next-80B-A3B Model Card](https://huggingface.co/Qwen/Qwen3-Next-80B-A3B-Instruct)
