---
title: Model Architectures
description: A systems-oriented comparison of common open model architectures by weights, compute, request state, modality, and parallelism.
tags:
  - models
  - architecture
last_reviewed: 2026-09-04
status: active
sidebar_position: 1
slug: /models/
---

# Model Architectures

This section treats a model as a **workload contract** implemented by inference
software and hardware. The model author supplies a checkpoint, tokenizer,
modality preprocessing, and model program; a request supplies tokens, images,
or other runtime values. Internally, attention, recurrent state, expert
routing, and modality encoders transform that information and return logits
plus updated request state to the inference algorithm.

The documentation unit is normally a model family or a revision that changes
this contract—not every checkpoint, fine-tune, or API name. The current set
focuses on autoregressive language and vision-language models with public
weights, configurations, or reference implementations. “Mainstream” means
common in the open deployment ecosystem; it is not a quality ranking.

:::info[Coverage boundary]
This page was last checked on 2026-09-04. For service models such as GPT,
Claude, and Gemini that disclose product capabilities but not enough structural
detail, this guide does not infer an internal architecture from a name, latency,
or API behavior. Encoder-only, encoder–decoder, diffusion, speech generation,
and embedding/reranker workloads have different output and state contracts;
they are outside the decode comparison below and should not be forced into the
same architecture table.
:::

## Common inference contract {#common-inference-contract}

This framework-neutral interface is the starting point for the family pages:

```text
model_step(
  runtime_values = token_ids + optional modality values,
  request_state  = KV Cache and/or recurrent/compressed state,
  persistent     = model weights + architecture configuration
) -> logits + updated_request_state
```

Architecture fixes three facts that serving policy cannot remove: how many
weights must be resident or moved, which computation each token traverses, and
what request state grows with context. A scheduler can change batching and
request order, and a compiler can change kernels and layouts, but both must
preserve this model semantics.

For conventional full attention or GQA, a first-order unquantized KV Cache
capacity estimate is:

```text
M_KV ≈ 2 × B × T × L × H_KV × D_head × bytes_per_element
```

Here `B` is the number of concurrent sequences, `T` is cached tokens, `L` is
the number of layers retaining KV, and `H_KV` is the number of KV heads. This
formula cannot be applied directly to Gated DeltaNet, compressed attention,
local/global heterogeneous caches, or other recurrent state; the family pages
describe those differences.

## Representative families covered {#covered-families}

| Family and revision | Main sequence mixer | FFN / parameter activation | Request-scoped state | Main systems question in this guide |
| --- | --- | --- | --- | --- |
| [Llama 3.1 and Llama 4](./llama.md) | From all-layer GQA to interleaved local/global attention | From dense to a shared expert plus a top-1 routed expert | Attention KV Cache | Very large total weights, expert parallelism, extreme context, and early multimodal fusion |
| [Qwen3 and Qwen3.8](./qwen.md) | From all-layer GQA to three Gated DeltaNet layers plus one gated-attention layer | Both dense and fine-grained MoE | Fixed-size recurrent state plus KV Cache in some layers | Mixed kernels, heterogeneous cache, ultra-sparse experts, and optional MTP draft |
| [DeepSeek V3.2 and V4](./deepseek.md) | From MLA/DSA to interleaved CSA and HCA | DeepSeekMoE with shared and routed experts | Local, compressed, and sparse-selection state | Compressed 1M-context state, indexer kernels, FP4/FP8, and expert parallelism |
| [Gemma 4](./gemma.md) | Interleaved sliding-window local and global attention | Both dense and MoE | Different KV lifetimes in local and global layers | Edge-to-server sizes, encoder-free multimodality, and MTP |
| [Mistral 3 and Mistral Small 4](./mistral.md) | GQA or attention with low-rank Q/KV projections | Both dense and granular MoE | Conventional or low-rank attention state | Per-checkpoint kernel, quantization, and runtime support boundaries |

The table is only a map of differences. Context length, total parameters, and
active parameters must be tied to a concrete checkpoint: whether a count
includes a vision encoder, embeddings, output head, or MTP module can explain
small differences between a model name and its weight files.

## Four comparison dimensions {#comparison-dimensions}

### Weight capacity is not per-token compute {#weights-versus-active-compute}

In a dense model, each token normally traverses every FFN weight. An MoE model
activates only a subset of experts. Unless weights are offloaded, however, the
device or node must still hold the **total parameters**. Active parameters are
closer to per-token arithmetic; total parameters are closer to weight capacity
and sharding pressure. They are not interchangeable.

### Request state determines service concurrency {#request-state}

GQA reduces cache by reducing KV heads. Local attention may retain only a
window in some layers. Gated DeltaNet folds most layer history into fixed-size
recurrent state. Compressed/sparse attention retains compressed entries and
selection metadata. A runtime must allocate and move state by actual layer
type; it cannot assume every model has a homogeneous paged KV Cache.

### Multimodality changes prefill first {#multimodality}

Images, video, or audio commonly pass through a dedicated encoder/projector to
become sequence representations consumed with text tokens. Extra modalities
increase preprocessing, prefill tokens, and cache. Some unified models project
raw patches or waveforms directly into the backbone and therefore have a
different operator mix and activation peak.

### MoE makes model compute a topology problem {#moe-topology}

When experts are distributed across devices, router results cause token
dispatch, all-to-all, or equivalent point-to-point transfers. Fewer active
parameters do not automatically mean lower latency: small-batch imbalance,
cross-node bandwidth, and expert-kernel utilization may dominate.

## What a model page captures {#what-a-model-page-captures}

- dense, sparse, mixture-of-experts, multimodal, recurrent, state-space, or
  hybrid structure;
- parameter counts, active parameters, context limits, and inference-relevant
  tensor shapes;
- attention, key-value (KV) cache, expert-routing, and other recurring compute
  or memory motifs;
- precision, quantization, parallelism, and communication implications;
- known support boundaries in major inference software.

Model pages stay compact and neutral. Details that do not affect inference
behavior belong in the upstream paper, model card, or repository. Workload-
specific recommendations belong in
[Cross-Layer Analyses](../analyses/index.md).

The boundary between model programs, capture/export, and a normalized Model
Package is defined in
[Layer 1: Model, Inference Algorithm, and Normalized Representation](../software/1-model-and-inference-algorithm.md).
How a runtime loads and executes these structures is covered by the
[Model Execution Engine](../software/3-model-execution-engine.md).

[Return to the field guide overview](../index.md).
