---
title: Model Architectures
description: Inference-relevant descriptions of model families and architectural motifs.
tags:
  - models
  - architecture
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /models/
---

# Model Architectures

This section describes the parts of a model that materially affect inference
systems. The unit of documentation is normally a model family or meaningful
architectural revision, not every checkpoint or fine-tune.

## What a model page captures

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

[Return to the field guide overview](../index.md).

