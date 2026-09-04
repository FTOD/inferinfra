---
title: Mistral 3 and Mistral Small 4
description: Inference-relevant structures in current dense and granular-MoE multimodal Mistral models.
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

# Mistral 3 and Mistral Small 4

## Summary {#summary}

Mistral's current public family covers two deployment scales. Ministral 3 is a
set of 3B/8B/14B dense multimodal models. Mistral Large 3 is a granular MoE
with 675B total and 41B active parameters. Mistral Small 4 reduces granular MoE
to 119B total and roughly 6–6.5B active parameters while unifying instruct,
reasoning, coding, and vision paths.

All receive text, and the representative current checkpoints also accept
images through a vision encoder before producing text logits. They are not
merely parameter-scaled copies. Ministral 3 uses conventional GQA; public Large
3 and Small 4 parameters include low-rank Q/KV projections, split RoPE/no-RoPE
head dimensions, and fine-grained experts. Their cache layouts, attention
kernels, and runtime support differ.

:::info[Documented]
This page is bounded by the December 2025
[Mistral 3 release](https://mistral.ai/news/mistral-3/) and March 2026
[Mistral Small 4 release](https://mistral.ai/news/mistral-small-4/). Earlier
Mistral 7B/Mixtral 8x7B models were important in popularizing GQA,
sliding-window attention, and open MoE, but current checkpoint configuration
must come from the linked `params.json` files.
:::

## Versions and representative configurations {#versions}

| Checkpoint | Parameter structure | Language backbone | Context | Input → output |
| --- | --- | --- | --- | --- |
| Ministral 3 3B / 8B / 14B | Dense; 14B is about a 13.5B LM plus 0.4B vision encoder | 14B: 40 layers, 32 Q heads / 8 KV heads | 256K | Text, image → text |
| Mistral Large 3 | 675B total / 41B active; about 673B/39B is the language MoE plus a 2.5B vision encoder | 61 layers; 128 experts, 4 routed + 1 shared; first three layers dense | 256K | Text, image → text |
| Mistral Small 4 | 119B total / about 6B active (another document reports 6.5B under a broader convention) | 36 layers; 128 experts, 4 routed + 1 shared | 256K | Text, image → text |

The active-parameter variation is a counting-convention issue. The Small 4
release uses 6B for the token path and separately notes about 8B including
embedding/output layers; the Mistral model catalog lists 6.5B. This page
preserves that uncertainty instead of combining conventions into a
spuriously precise number.

## Inference interface and request state {#inference-contract}

```text
mistral_step(
  token_ids:       i64[B, S_text],
  image_values:    optional image tensor(s),
  attention_state: GQA KV or checkpoint-specific low-rank K/V state,
  weights:         dense weights or all routed/shared experts + vision encoder
) -> text_logits + attention_state_next
```

The [official Ministral 3 14B configuration](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512/blob/main/config.json)
defines 40 layers, 32 Q/8 KV heads, 256K positions, and a separate Pixtral
vision encoder. This is a conventional GQA cache whose capacity grows with
`L × H_KV × T × D_head`.

Public
[`params.json`](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512/blob/main/params.json)
files for Mistral Large 3 and Small 4 include `q_lora_rank`, `kv_lora_rank`,
`qk_rope_head_dim`, and `qk_nope_head_dim`. Q/KV therefore pass through
low-rank projections, with RoPE applied to only part of each head. An engine
must preserve/restore state in the checkpoint's compressed representation; it
cannot directly reuse Ministral's GQA cache layout. Nor should this be labeled
as another family's MLA without an upstream definition.

## System implications {#system-implications}

### Dense edge models and large MoE {#dense-edge-and-moe}

Ministral 3's dense path suits one device or relatively simple tensor
parallelism. Large 3 and Small 4 place most FFN weights in experts. MoE lowers
active compute but total weights still determine load/shard time. Four routed
experts plus a shared expert also create more per-token expert work and
potential network destinations than top-1 routing.

### Low-rank attention state {#low-rank-attention-state}

Low-rank K/V can reduce cache width but adds projection, deprojection, or fused
kernel work. Real benefit depends on retaining compressed state until the
attention kernel rather than expanding it early into a conventional head
layout. A common 256K context limit does not imply equal per-token state across
the three variants.

### Vision prefill {#vision-prefill}

The Ministral 3 14B configuration includes a 24-layer vision encoder, 14×14
patches, and spatial merge. The Large 3 model card separately counts a 2.5B
vision encoder. Resolution and patch count directly affect vision compute and
prefill tokens. Comparing only language active parameters misses this
one-time multimodal cost.

### FP8, NVFP4, and draft models {#quantization-and-draft-models}

Official checkpoints include FP8, with NVFP4 and EAGLE draft variants for
selected Large/Small models. Quantization can reduce weight footprint and a
draft can increase candidate-decode throughput, but both change artifact and
kernel requirements. Performance claims must identify the checkpoint, draft
configuration, and verification method.

## Software support {#software-support}

Support must be stated per revision:

- official Ministral 3 artifacts provide a Transformers
  `Mistral3ForConditionalGeneration` configuration and are tagged for vLLM;
- the initial Mistral Large 3 model card selected vLLM/`mistral-common` as the
  main path and explicitly said it had not yet been merged into Transformers;
- the Mistral Small 4 release lists vLLM, SGLang, Transformers, and llama.cpp,
  but multimodal processing, low-rank attention, MoE, FP8/NVFP4, and EAGLE
  still need separate checks.

“Supports Mistral” is therefore not a sufficient compatibility conclusion.
See the [Model Execution Engine](../software/3-model-execution-engine.md) and
[Device Kernels](../software/7-device-kernels-and-operator-implementations.md).

## Related analyses {#related-analyses}

Useful measurements include real Small 4 low-rank cache capacity, top-4 expert
latency within and across nodes, Ministral 3 vision prefill, and combined
FP8/NVFP4 plus EAGLE gains. See the current
[Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- [Mistral 3 release](https://mistral.ai/news/mistral-3/)
- [Mistral Small 4 release](https://mistral.ai/news/mistral-small-4/)
- [Mistral Large 3 Model Card](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512)
- [Mistral Large 3 parameters](https://huggingface.co/mistralai/Mistral-Large-3-675B-Instruct-2512/blob/main/params.json)
- [Mistral Small 4 parameters](https://huggingface.co/mistralai/Mistral-Small-4-119B-2603/blob/main/params.json)
- [Ministral 3 14B configuration](https://huggingface.co/mistralai/Ministral-3-14B-Instruct-2512/blob/main/config.json)
- [Mistral model catalog](https://docs.mistral.ai/models/)
