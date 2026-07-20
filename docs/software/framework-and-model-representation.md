---
title: "Layer 2: Framework and Model Representation"
description: How tensor programs and portable model representations expose semantics to inference tooling.
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/framework-and-model-representation/
---

# Layer 2: Framework and Model Representation {#layer-2-framework-and-model-representation}

## Summary {#summary}

This layer gives model authors tensors, operations, modules, parameters, and
program transformations, then represents some or all of that program in a form
that other software can inspect. PyTorch, TensorFlow, and JAX are programming
frameworks; ONNX is a serialized intermediate representation (IR). They are
related, but they are not interchangeable categories.

The central trade-off is between expressive source programs and representations
that are explicit, analyzable, portable, and safe to optimize.

## Abstraction boundary {#abstraction-boundary}

A framework program may combine tensor operations with host-language control
flow, mutation, data structures, and external effects. A captured graph exposes
only the portion that a tracing, scripting, or export mechanism can represent.

The [ONNX IR specification](https://onnx.ai/onnx/repo-docs/IR.html), for example,
defines a versioned computation graph, standard data types, operator sets, and
stored model metadata without prescribing how a runtime executes them. JAX
traces a specialized Python computation to Jaxpr, lowers it to StableHLO, and
compiles it for a target in its
[AOT path](https://docs.jax.dev/en/latest/aot.html). `torch.export` similarly
captures the operations and input conditions observed while tracing, as
described by its
[programming model](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html).

## Representation pipeline {#representation-pipeline}

```text
framework program
      ↓ capture / trace / export
framework graph or portable IR
      ↓ validation / conversion / partitioning
compiler or execution-engine input
```

Each arrow can lose information or introduce constraints. Python-side behavior
may be unavailable after export; dynamic shapes may require guards; a custom
operator may lack portable semantics; and an operator-set version may not be
supported by the target runtime.

## What this layer optimizes {#optimization-targets}

This layer primarily optimizes the quality of the program representation:

- **semantic fidelity:** captured behavior matches the source program within
  documented input constraints;
- **expressiveness:** required control flow, shapes, state, and custom operators
  can be represented;
- **visibility:** lower layers can see types, shapes, aliasing, constants, and
  side-effect boundaries;
- **interoperability:** producers and consumers agree on operator and IR
  versions;
- **author productivity:** model code, parameters, and transformations remain
  manageable before deployment.

Representation choices enable later optimization but do not normally select the
final kernel schedule. Static shapes and side-effect-free regions make fusion
and memory planning easier; preserving dynamic behavior can be more faithful
but may reduce compilation coverage.

## Common failure modes {#common-failure-modes}

| Failure | Why it matters downstream |
| --- | --- |
| Graph break or uncaptured host logic | Splits optimization regions and reintroduces framework overhead |
| Unsupported or custom operator | Requires decomposition, a plugin, or fallback execution |
| Incorrect dynamic-shape constraint | Causes recompilation, rejection, or incorrect specialization |
| Lost quantization or layout metadata | Prevents the engine from selecting the intended representation |
| Operator-set mismatch | Breaks portability even when the file format is accepted |

## Evaluation questions {#evaluation-questions}

- Which source behaviors are captured, guarded, specialized, or omitted?
- Are shapes, data types, aliasing, mutation, and state explicit?
- Which IR and operator-set versions are produced and consumed?
- How many graph breaks or fallback regions remain on representative inputs?
- Can the representation express quantization, sparsity, and distributed
  placement required by the deployment?
- Is numerical equivalence checked across export and conversion boundaries?

## Related layers {#related-layers}

- Previous: [Model and Inference Algorithm](./model-and-inference-algorithm.md)
- Next: [Inference Serving and Request Scheduling](./inference-serving-and-request-scheduling.md)
- Closely related: [Graph/Tensor Compilation and Optimization](./graph-tensor-compilation-and-optimization.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [ONNX Intermediate Representation Specification](https://onnx.ai/onnx/repo-docs/IR.html).
- [JAX ahead-of-time lowering and compilation](https://docs.jax.dev/en/latest/aot.html).
- [The `torch.export` programming model](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html).
