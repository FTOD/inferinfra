---
title: Cross-Layer Analyses
description: Constraint-driven studies connecting models, inference software, and hardware platforms.
tags:
  - analysis
  - cross-layer
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /analyses/
---

# Cross-Layer Analyses

This section is the primary original contribution of InferInfra. Each analysis
starts with a research or engineering question and connects at least two—and
normally all three—of model architecture, software mapping, and hardware
properties.

## What an analysis establishes

- the model and software versions, numerical formats, and hardware topology;
- input/output lengths, batching or concurrency, and request distribution;
- the objective, such as latency, throughput, capacity, power, cost, or
  determinism;
- which results are measured, externally reported, analytically derived, or
  inferred;
- the trade-offs, limitations, reproduction details, and open questions.

An analysis does not identify a universally best system. Its conclusions apply
to the stated workload and constraints, and it links back to the canonical
[Model Architectures](../models/index.md),
[Software Stack](../software/index.md), and
[Hardware Platforms](../hardware/index.md) pages it uses.

[Return to the field guide overview](../index.md).

