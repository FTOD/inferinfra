---
title: Gemma 4
description: Gemma 4 dense/MoE, multimodal, and local-global attention variants and their deployment implications.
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

## Summary {#summary}

Gemma 4 is not one architecture scaled only by width. It is a set of public
architectures for different deployment boundaries: E2B/E4B target mobile and
edge environments; 31B is a dense server/workstation model; 26B-A4B is an MoE
activating about 4B parameters; and 12B Unified removes separate vision/audio
encoders and sends image patches and audio waveforms through lightweight
linear projections directly into the language backbone.

These models receive text and, depending on the checkpoint, images, audio, or
video. They interleave local sliding-window and global attention and return
text logits plus updated KV state. Dense versus MoE, separate encoder versus
direct projection, and local versus global cache all change the inference path
under the single “Gemma 4” name.

:::info[Documented]
This page checks the [Gemma 4 overview](https://ai.google.dev/gemma/docs/core),
[Gemma 4 Model Card](https://ai.google.dev/gemma/docs/core/model_card_4), and
official checkpoint model cards. Gemma 4 was released in stages beginning in
March 2026, with 12B Unified following in June 2026. Gemma 3 configuration
should not be projected onto this page.
:::

## Versions and representative configurations {#versions}

| Variant | Parameter structure | Layers | Context | Input modalities |
| --- | --- | --- | --- | --- |
| Gemma 4 E2B / E4B | Small dense models; the official docs distinguish effective parameters from totals including embeddings | 35 / 42 | 128K | Text, image, audio; video through the preprocessing path |
| Gemma 4 12B Unified | 11.95B dense; no separate vision/audio encoder | 48 | 256K | Text, image, audio, video |
| Gemma 4 31B | 30.7B dense | 60 | 256K | Text, image |
| Gemma 4 26B-A4B | 25.2B total / 3.8B active | 30; 8 routed experts active among 128 plus 1 shared | 256K | Text, image |

Google's [official 12B Model Card](https://huggingface.co/google/gemma-4-12B)
and [26B-A4B Model Card](https://huggingface.co/google/gemma-4-26B-A4B)
provide these structures. `A4B` is a rounded name; the configuration table's
3.8B active count is not contradictory.

## Inference interface and request state {#inference-contract}

The Gemma 4 interface branches by modality path:

```text
gemma4_step(
  token_ids:       i64[B, S_text],
  modality_values: optional image/audio/video values,
  kv_state:        local-layer windows + global-layer history,
  weights:         dense or all MoE weights + optional modality encoder
) -> text_logits + kv_state_next
```

The language backbone interleaves two attention types. Local layers see a
bounded sliding window, while global layers retain long-range information, and
the final layer is always global. The official 26B-A4B configuration uses a
1024-token local window; the exact layer schedule for another variant belongs
to its `config.json`. Global layers also use unified keys/values and
Proportional RoPE (p-RoPE).

“No encoder” in 12B Unified does not mean no modality computation: raw image
patches and audio waveforms pass through lightweight projections before being
inserted directly into the decoder sequence. Other Gemma 4 variants use
separate vision/audio encoders. An execution engine must derive inputs from a
specific checkpoint's processor and signature, not merely
`model_family=gemma4`.

## System implications {#system-implications}

### Layered KV lifetimes {#layered-kv-lifetime}

Local layers need only window-covered history in principle, while global-layer
KV grows with context. Allocating the same 256K cache for every layer wastes
the local-layer advantage; truncating every layer breaks global semantics.
Paged KV, prefix cache, and eviction policy should carry layer type.

### Dense and MoE deployment trade-offs {#dense-versus-moe}

The 31B dense model uses all backbone weights for each token. 26B-A4B activates
eight routed plus one shared expert, but still needs capacity for about 25.2B
total weights. On one device, MoE reduces arithmetic but not all weight
bandwidth; sharding experts across devices adds dispatch and merge traffic.

### Unified multimodality {#unified-multimodality}

12B Unified removes a separate encoder model boundary and one intermediate
feature set, but patch/waveform counts entering the backbone directly can
create a large prefill activation peak. E2B/E4B edge runtimes must also support
audio/video preprocessing; validating text generation alone does not validate
the complete multimodal path.

### MTP and quantized artifacts {#mtp-and-quantization}

Gemma 4 publishes MTP drafts for each size to support speculative decoding and
also provides QAT Q4_0 and other quantized collections. MTP speedup depends on
main-model verification and acceptance rate. A QAT checkpoint depends on the
runtime supporting its weight/scale layout and modality components.

## Software support {#software-support}

- Google provides the [Gemma Library](https://ai.google.dev/gemma/docs/core/gemma_library)
  and official checkpoints in Transformers format;
- the 12B/26B model cards use `AutoProcessor` with
  `AutoModelForMultimodalLM`, making the processor part of the input contract;
- third-party engines should be checked separately for local/global attention
  schedules, unified KV, the MoE variant, audio/video processing, MTP, and a
  specific quantization format. Support for older `GemmaForCausalLM` or
  text-only Gemma 3 is not equivalent to full Gemma 4 support.

See the [Model Execution Engine](../software/3-model-execution-engine.md) and
[Device Kernels](../software/7-device-kernels-and-operator-implementations.md).

## Related analyses {#related-analyses}

Useful measurements include actual capacity saved by layered local/global
cache, 12B Unified versus separate-encoder TTFT and activation peak, the
26B-A4B crossover between one device and expert parallelism, and the
quality-memory relationship for edge QAT artifacts. See the current
[Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- [Google Gemma 4 overview](https://ai.google.dev/gemma/docs/core)
- [Google Gemma 4 Model Card](https://ai.google.dev/gemma/docs/core/model_card_4)
- [Google Gemma release notes](https://ai.google.dev/gemma/docs/releases)
- [Gemma 4 12B Unified Model Card](https://huggingface.co/google/gemma-4-12B)
- [Gemma 4 26B-A4B Model Card](https://huggingface.co/google/gemma-4-26B-A4B)
- [Gemma Library documentation](https://ai.google.dev/gemma/docs/core/gemma_library)
