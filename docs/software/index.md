---
title: Software Stack
description: Inference engines, compilers, kernels, libraries, and orchestration systems.
tags:
  - software
  - inference-runtime
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /software/
---

# Software Stack

This section covers systems that compile, execute, serve, or operate inference
workloads. Each page identifies the layer a system occupies and the boundaries
of its model and hardware support.

## What a software page captures

- execution, compilation, scheduling, batching, and memory-management models;
- supported operators, model structures, numerical formats, and backends;
- tensor, pipeline, expert, data, and sequence parallelism where relevant;
- key-value (KV) cache behavior and distributed communication choices;
- extensibility, integrations, maturity, limitations, and version-sensitive
  behavior.

These pages are maps of system design and support—not installation manuals.
Performance claims require a defined workload and machine configuration, and
comparative conclusions belong in
[Cross-Layer Analyses](../analyses/index.md).

[Return to the field guide overview](../index.md).

