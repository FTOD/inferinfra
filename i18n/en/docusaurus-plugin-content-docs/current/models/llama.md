---
title: Llama 3.1 and Llama 4
description: Inference-relevant evolution of Llama from a dense GQA Transformer to multimodal MoE.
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

# Llama 3.1 and Llama 4

## Summary {#summary}

Llama 3.1 is a common dense decoder-only Transformer baseline in the open
inference ecosystem. A request passes text tokens to the model; every layer
uses grouped-query attention (GQA) and a dense FFN; the model returns
vocabulary logits and an updated KV Cache. Llama 4 retains autoregressive text
output, extends input to text plus images, and alternates dense and
mixture-of-experts (MoE) FFN layers.

This is not a minor version change. For Llama 3.1, total parameters are
essentially also the active parameters for each token. Llama 4 Scout/Maverick
must store 109B/400B total weights while activating about 17B per token. Llama
4 also interleaves local and global attention and uses early-fusion
multimodality, requiring MoE dispatch, heterogeneous KV state, and vision
preprocessing support.

:::info[Documented]
This page uses the
[Llama 3.1 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_1/MODEL_CARD.md)
as the dense baseline and the
[Llama 4 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama4/MODEL_CARD.md)
plus reference implementation for Scout/Maverick, released on 2025-04-05.
Quantized and fine-tuned checkpoints do not receive separate architecture
pages.
:::

## Versions and representative configurations {#versions}

| Revision | Total / active parameters | FFN structure | Context | Input → output |
| --- | --- | --- | --- | --- |
| Llama 3.1 8B / 70B / 405B | 8B / 70B / 405B, dense | Dense SwiGLU FFN in every layer | 128K | Text → text/code |
| Llama 4 Scout | 109B / 17B | 16 routed experts, shared expert + top-1 route; interleaved dense/MoE layers | 10M (Instruct model card) | Text, image → text/code |
| Llama 4 Maverick | 400B / 17B | 128 routed experts, shared expert + top-1 route; interleaved dense/MoE layers | 1M (Instruct model card) | Text, image → text/code |

Meta's [Llama 4 release](https://ai.meta.com/blog/llama-4-multimodal-intelligence/)
also reports total/active parameters, expert counts, and context limits. Active
parameters approximate the parameter volume on one token path; they do not
mean that only 17B weights need to be loaded. Without offload, the complete
expert set must still be placed.

## Inference interface and request state {#inference-contract}

The core Llama 4 interface can be abstracted as:

```text
llama4_step(
  token_ids:       i64[B, S],
  image_features:  optional f16[B, N_image, D],
  kv_state:        per-attention-layer request state,
  weights:         shared dense weights + all expert weights
) -> logits: f16[B, S, V], kv_state_next
```

A MetaCLIP-based vision encoder converts images into representations that
enter the backbone with text tokens. Early fusion means those vision tokens do
not query the language model only at the end. They add modality preprocessing
and prefill work and participate in subsequent attention state.

The [Llama 4 reference implementation](https://github.com/meta-llama/llama-models/blob/main/models/llama4/model.py)
exposes three important structures:

- GQA uses fewer KV heads than query heads, reducing per-layer, per-token KV
  width;
- most RoPE layers use chunked local attention, with a no-RoPE global-attention
  layer inserted periodically (the implementation parameter is
  `nope_layer_interval`);
- in an MoE layer, every token traverses a shared expert and one routed expert.

It follows that a runtime can in principle retain only the current attention
chunk's history in local layers, while global-layer KV still grows with
context. Whether old local KV is actually released depends on an engine having
a per-layer cache policy. Supporting conventional Llama GQA alone is not
enough to make 10M context capacity practical.

## System implications {#system-implications}

### Weight placement and expert communication {#weight-placement-and-expert-communication}

Maverick's 400B total weights determine minimum storage, load time, and
sharding scale. Expert parallelism can distribute routed experts across
devices, but tokens must be sent to their selected experts and results merged.
At small batch sizes, expert utilization and communication startup may matter
more than the arithmetic suggested by 17B active parameters.

### Long context is not one KV number {#long-context-state}

Interleaved local/global layers create a heterogeneous cache. Global layers
retain long-range information while local layers bound their attention span.
An engine's paged KV, prefix cache, offload, and context parallelism must know
which history remains valid in each layer. The 10M/1M figures are model-card
validity domains, not a claim that every runtime, batch size, or hardware
configuration implements the limit economically.

### Multimodal prefill {#multimodal-prefill}

Images first become vision tokens and then join text during prefill. Image
count, resolution, and tokenization determine `N_image`; estimating TTFT,
activation peak, or cache capacity from text length alone omits modality cost.

### Precision and quantization {#precision-and-quantization}

The official reference code includes BF16, FP8, and INT4-related
loading/quantization paths. Meta reports that an INT4 Scout fits one H100 and
that Maverick targets one H100 host. These are publisher-reported capacity
boundaries, not measurements by this project. For a concrete checkpoint,
verify which attention, expert, and vision tensors are quantized and whether
the runtime has matching kernels.

## Software support {#software-support}

- Meta provides a [Llama 4 reference implementation](https://github.com/meta-llama/llama-models/tree/main/models/llama4)
  that defines iRoPE/chunked attention, MoE, and vision paths;
- the official Hugging Face checkpoint uses `AutoModelForMultimodalLM`; see the
  [Scout Model Card](https://huggingface.co/meta-llama/Llama-4-Scout-17B-16E);
- engine evaluation should separately check the multimodal processor, shared
  plus top-1 MoE, chunked/global attention, quantization format, and distributed
  expert kernels—not merely whether “Llama 4” appears in a compatibility list.

See [Model, Inference Algorithm, and Normalized Representation](../software/1-model-and-inference-algorithm.md)
for model packaging and the
[Model Execution Engine](../software/3-model-execution-engine.md) for binding
weights and KV state.

## Related analyses {#related-analyses}

Useful follow-up questions include the expert-parallelism crossover for
Maverick on different interconnects, hierarchical KV offload for Scout's very
long context, and prefill/decode separation for multi-image prompts. See the
current [Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- [Meta Llama 3.1 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama3_1/MODEL_CARD.md)
- [Meta Llama 4 Model Card](https://github.com/meta-llama/llama-models/blob/main/models/llama4/MODEL_CARD.md)
- [Meta: The Llama 4 herd](https://ai.meta.com/blog/llama-4-multimodal-intelligence/)
- [Meta Llama 4 reference model](https://github.com/meta-llama/llama-models/blob/main/models/llama4/model.py)
- [Meta Llama model registry](https://github.com/meta-llama/llama-models/blob/main/models/sku_list.py)
