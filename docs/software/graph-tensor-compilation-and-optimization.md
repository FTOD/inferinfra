---
title: "Layer 5: Graph/Tensor Compilation and Optimization"
description: How graph and tensor IR is transformed into efficient target-specific programs.
tags:
  - software
  - inference-stack
  - compiler
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 6
slug: /software/graph-tensor-compilation-and-optimization/
---

# Layer 5: Graph/Tensor Compilation and Optimization {#layer-5-graph-tensor-compilation-and-optimization}

## Summary {#summary}

This layer transforms a captured graph or tensor intermediate representation
(IR) into a lower-level program for a target. Its output may be another graph,
calls into optimized libraries, generated device kernels, or a serialized
executable consumed by a runtime.

Compilation commits a portable computation to increasingly specific choices
about layout, fusion, memory, instructions, and hardware. It can happen ahead of
time, while loading a model, or just in time for observed shapes.

## Abstraction boundary {#abstraction-boundary}

```text
captured graph / tensor IR
  -> semantic and algebraic rewrites
  -> graph partitioning and fusion
  -> layout and precision decisions
  -> bufferization and memory planning
  -> library selection and/or code generation
  -> target program or executable
```

The compiler relies on layer 2 to expose valid semantics, shapes, data types,
aliasing, and side effects. It then produces work that layer 4 coordinates and
layer 6 submits.

[XLA's architecture](https://openxla.org/xla/architecture) distinguishes
target-independent StableHLO/HLO transformations from backend-specific
optimization and code generation. Apache TVM's
[end-to-end design](https://www.usenix.org/conference/osdi18/presentation/chen)
similarly separates graph-level optimization from tensor-program scheduling.

## What this layer optimizes {#optimization-targets}

- constant folding, dead-code elimination, and algebraic simplification;
- operator fusion to remove intermediate storage and launch boundaries;
- graph partitioning across supported backends or devices;
- data-layout propagation and conversion placement;
- precision selection and insertion of quantize/dequantize operations;
- buffer lifetime analysis, reuse, and peak-memory planning;
- target-specific instruction selection and kernel generation;
- specialization for shapes, data types, and hardware capabilities.

The desired result is not always the fastest single execution. Compilation time,
cache size, dynamic-shape coverage, peak memory, numerical behavior, and
portability can be equally binding. Aggressive specialization may produce fast
code for one shape but trigger recompilation or code-size growth for a variable
workload.

## Representative systems {#representative-systems}

| System or entry point | Role at this layer |
| --- | --- |
| XLA | Optimizes HLO and emits target executables through backends |
| Apache TVM | Optimizes graphs and tensor programs for multiple targets |
| `torch.compile` | User-facing PyTorch compilation entry point |
| TorchInductor | Default compiler backend used by `torch.compile` |
| TensorRT builder | Optimizes a network and selects implementations for an engine |

`torch.compile` is an API rather than the name of every component below it; the
[PyTorch compiler documentation](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html)
describes TorchInductor as its default backend. TensorRT also crosses layers:
its builder belongs here, while its runtime participates in model execution and
device submission.

## Evaluation questions {#evaluation-questions}

- What fraction of the workload is captured and compiled without graph breaks?
- Which shapes cause specialization, guards, or recompilation?
- Which fusions remove material data movement or launch overhead?
- What are compile latency, artifact size, and cache behavior?
- What peak memory does the planned program require?
- Which operations fall back to another backend?
- Is numerical behavior checked after precision and algebraic transformations?

## Related layers {#related-layers}

- Previous: [Model Execution Engine](./model-execution-engine.md)
- Next: [Device Runtime and Command Submission](./device-runtime-and-command-submission.md)
- Representation input: [Framework and Model Representation](./framework-and-model-representation.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [XLA architecture](https://openxla.org/xla/architecture).
- Chen et al., [*TVM: An Automated End-to-End Optimizing Compiler for Deep Learning*](https://www.usenix.org/conference/osdi18/presentation/chen), OSDI 2018.
- [PyTorch compiler documentation](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html).
- [TensorRT build and runtime phases](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html).
