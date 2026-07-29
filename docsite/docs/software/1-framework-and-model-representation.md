---
title: "Model Capture and Explicit Representation"
description: Compatibility page for material merged into Layer 1 on model, inference algorithm, and normalized representation.
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-29
status: archived
kind: software
software_categories:
  - compatibility-page
unlisted: true
slug: /software/framework-and-model-representation/
---

# Model Capture and Explicit Representation {#layer-2-framework-and-model-representation}

This material was merged into
[Layer 1: Model, Inference Algorithm, and Normalized Representation](./1-model-and-inference-algorithm.md)
on 2026-07-29.

Capture, Export, ONNX, StableHLO, explicit Signatures, State roles, and Shape
Constraints describe how the model definition is normalized for handoff. They
are now treated as the output-forming part of Layer 1 rather than a separate
top-level layer.

This URL remains available for compatibility. New links should point to the
canonical Layer-1 page.

## Previous input boundary {#layer-input-contract}

See [what Layer 1 receives](./1-model-and-inference-algorithm.md#abstraction-boundary)
and the [running example](./1-model-and-inference-algorithm.md#input-example).

## Previous internal abstraction {#abstraction-boundary}

See [normalizing deployment Entry Points](./1-model-and-inference-algorithm.md#normalizing-model-output).

## Callable contract {#callable-contract}

See the canonical
[Callable View](./1-model-and-inference-algorithm.md#callable-contract).

## Compiler-facing contract {#compiler-contract}

See the canonical
[Inspectable View](./1-model-and-inference-algorithm.md#compiler-contract).

## Typical Artifacts {#typical-artifacts}

See the normalized-form table under
[Layer 1](./1-model-and-inference-algorithm.md#normalizing-model-output).
