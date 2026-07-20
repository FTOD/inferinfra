---
title: "Layer 1: Model and Inference Algorithm"
description: The workload semantics, state, and algorithmic choices that define what lower inference layers must execute.
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# Layer 1: Model and Inference Algorithm {#layer-1-model-and-inference-algorithm}

## Summary {#summary}

This layer defines the workload contract: what computation is required, what
state persists between steps, and what counts as an acceptable output. Lower
layers may change how that contract is executed, but they must not silently
change its semantics.

Layer 1 sits just above the software stack because a model is not itself a
runtime. It nevertheless determines most of the shapes, dependencies, memory
requirements, and communication patterns that the software stack must handle.

## Abstraction boundary {#abstraction-boundary}

The layer receives an application objective—such as next-token generation,
image classification, or denoising—and exposes a model-plus-algorithm workload.
For an autoregressive language model, a simplified step is:

```text
tokens + weights + model state -> logits + updated model state
```

The contract includes more than a graph of tensor operators. It can also
include tokenization, stopping rules, sampling, beam search, speculative
decoding, recurrent state, mixture-of-experts (MoE) routing, and the distinction
between prefill and decode. The original
[Transformer](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html),
[Vision Transformer](https://arxiv.org/abs/2010.11929), and
[Switch Transformer](https://jmlr.org/papers/v23/21-0998.html) papers illustrate
how different structures present different workloads to the system.

## What this layer optimizes {#optimization-targets}

| Decision | System consequence | Constraint that must remain visible |
| --- | --- | --- |
| Dense versus sparse or MoE structure | Active FLOPs and communication pattern | Routing behavior and model quality |
| Attention and KV-head organization | KV-cache capacity and bandwidth | Attention semantics and supported context |
| Context length and generation procedure | State size and serial critical path | Output requirements and stopping behavior |
| Quantization or reduced precision | Weight, activation, and cache footprint | Accuracy and numerical stability |
| Speculative decoding | Number of serial target-model steps | Acceptance behavior and target distribution |

The optimization objective is therefore not simply minimum latency. It is
quality or correctness under limits on compute, capacity, bandwidth,
communication, energy, and response time. A semantics-preserving algorithm can
change the execution schedule without changing the requested result;
[speculative decoding](https://proceedings.mlr.press/v202/leviathan23a.html), for
example, can preserve the target distribution while reducing serial target
steps. Quantization or an architectural change may instead alter quality and
must be evaluated as a quality–systems trade-off.

## What is passed downward {#downward-contract}

Lower layers need an explicit description of:

- operators and tensor shapes, including dynamic dimensions;
- weights, numerical formats, sparsity, and quantization metadata;
- persistent state such as the KV cache or recurrent state;
- ordering constraints between prefill, decode, routing, and sampling;
- allowable approximations and required output semantics;
- parallelism opportunities and required collectives.

If these properties remain implicit in Python control flow or application code,
the representation and compiler layers may not be able to preserve or optimize
them.

## Evaluation questions {#evaluation-questions}

- What quality or correctness metric defines an acceptable result?
- How many parameters are stored and how many are active per step?
- What are the FLOPs, bytes moved, and KV-cache bytes per token or sample?
- Which dimensions vary with batch, sequence, image, or expert assignment?
- How much of the workload is parallel, and what remains sequential?
- Does an optimization preserve semantics, or does it require a quality study?

Canonical descriptions of individual architectures belong in
[Model Architectures](../models/index.md). Workload-specific comparisons belong
in [Cross-Layer Analyses](../analyses/index.md).

## Related layers {#related-layers}

- Next: [Framework and Model Representation](./framework-and-model-representation.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- Vaswani et al., [*Attention Is All You Need*](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html), NeurIPS 2017.
- Dosovitskiy et al., [*An Image is Worth 16x16 Words*](https://arxiv.org/abs/2010.11929), ICLR 2021.
- Fedus, Zoph, and Shazeer, [*Switch Transformers*](https://jmlr.org/papers/v23/21-0998.html), JMLR 2022.
- Leviathan, Kalman, and Matias, [*Fast Inference from Transformers via Speculative Decoding*](https://proceedings.mlr.press/v202/leviathan23a.html), ICML 2023.
