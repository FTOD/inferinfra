---
title: AI inference systems, across the stack
description: A guide to how model structures, software systems, and hardware constraints shape AI inference.
tags:
  - overview
  - inference-systems
last_reviewed: 2026-07-20
status: active
slug: /
---

# AI inference systems, across the stack

Inference behavior is not determined by a model, runtime, or accelerator in
isolation. It emerges from their interaction under a concrete workload and a
specific deployment objective.

InferInfra organizes that interaction into four connected sections:

- [Model Architectures](./models/index.md) describes the model structures and
  tensor shapes that create inference requirements.
- [Software Stack](./software/index.md) covers the engines, compilers, kernels,
  libraries, and orchestration systems that map those requirements to machines.
- [Hardware Platforms](./hardware/index.md) focuses on compute, memory, data
  movement, topology, and deployable systems.
- [Cross-Layer Analyses](./analyses/index.md) starts with a constraint or
  question and reasons across the other sections.

## How to read the guide

Use the three reference sections to establish stable facts and support
boundaries. Use the analysis section to evaluate a particular combination of
model, software, hardware, workload, and objective.

Use the [English–Chinese terminology table](./terminology.md) for canonical
technical terms and recommended Simplified Chinese wording. The Chinese pages
may retain an English term when a forced translation would be unfamiliar or
misleading.

Conclusions in this guide are scoped. A configuration that improves offline
throughput may degrade time to first token, tail latency, cost, power, or
operational simplicity. Each analysis should state the conditions under which
its conclusions hold.

## Evidence model

Pages distinguish documented facts, project measurements, externally reported
results, inference, and author commentary. Fast-changing claims should identify
the relevant version or date and link to a primary source near the claim.

The guide is intentionally selective: an entry belongs here when it helps
explain an inference-system distinction, not merely because a product or model
exists.
