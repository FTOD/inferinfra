---
title: "Layer 2: Framework and Model Representation"
description: How model programs, state, signatures, and capture policy become an explicit model contract and compiler-facing IR.
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/framework-and-model-representation/
---

# Layer 2: Framework and Model Representation {#layer-2-framework-and-model-representation}

## Summary {#summary}

This layer turns a model expressed in a semantically rich programming
environment into an explicit contract that deployment software can call,
inspect, transform, and validate. It makes concepts such as a Python method,
module parameter, symbolic dimension, mutation, and custom operation explicit—or
deliberately leaves them outside the representation.

PyTorch, TensorFlow, and JAX are programming frameworks. ONNX and StableHLO are
model/program intermediate representations (IRs). A TensorFlow SavedModel or a
PyTorch `ExportedProgram` is a packaged artifact containing more than a bare
operator graph. These categories interact, but are not interchangeable.

The central question is:

> For which inputs and state does this artifact mean the same thing as the
> source program, and which facts are explicit enough for a consumer to rely on?

## Inputs {#layer-input-contract}

The word *input* has three easily confused meanings here:

| Meaning | Example |
| --- | --- |
| Input **to Layer 2** | Source program, model state, Layer-1 workload contract, and export configuration |
| Capture input/specification | An example `f16[4,128]` tensor plus a declaration that its first dimension is dynamic |
| Runtime model input | The actual tensor passed to an exported entry point during inference |

A model weight is a mathematical operand and an input to capture, but normally
is not supplied by the application on every runtime invocation.

### Upstream inputs from Layer 1 {#upstream-inputs}

[Layer 1](./model-and-inference-algorithm.md#downward-contract) provides:

- named computations such as `forward`, `prefill`, and `decode`;
- source tensor operations, control flow, and call structure;
- model parameters, buffers, constants, and persistent/request-scoped state;
- public input/output meaning and required preprocessing/postprocessing;
- shape families, dtypes, numerical intent, effects, and ordering constraints;
- acceptable approximations and required output semantics.

These facts may initially be scattered across source code, module objects,
checkpoint metadata, tokenizer/configuration files, and documentation.

### Layer-local parameters {#layer-local-parameters}

Capture/export controls include example values, dynamic-shape declarations,
strictness, decomposition tables, target operator set/dialect, custom-operator
registrations, constant-folding policy, and validation inputs/tolerances.

These decide *which representation is constructed*. They are distinct from
model weights, one-call runtime data, and later compiler optimization flags.

### Concrete input example {#input-example}

```text
source program:
  forward(x) = relu(linear(x, weight, bias))

model-owned state:
  weight: f16[256,128]
  bias:   f16[256]

capture input/specification:
  example x: f16[4,128]
  dynamic dimension B = x.shape[0], 1 <= B <= 32

layer-local parameters:
  export entrypoint=forward
  decompose linear=true
  target operator set=portable-set-vN
  strict=true
```

The sample value `x[4,128]` is evidence used during capture; the exported
runtime signature promises `x[B,128]` only because the separate dynamic-shape
policy defines `B`.

## Internal abstraction {#abstraction-boundary}

Layer 2 converts host-language objects and behavior into a **typed graph/package
with explicit roles and validity constraints**:

| Entity | Information represented |
| --- | --- |
| Entry point/signature | Named user arguments/results and their nested structure |
| Graph/region | Operators plus data and control dependencies |
| Typed value | Rank, dtype, shape symbols, constants, and optional placement/layout facts |
| State binding | Whether a value is a parameter, buffer, constant, caller input, or updated state |
| Effect/alias relation | Mutation, views, randomness, I/O, and required ordering |
| Shape domain/guard | Static, symbolic, range, relational, and specialization constraints |
| Operator schema | Namespace, version, attributes, custom definition, and numerical meaning |
| Package metadata | State dictionary, producer/IR version, entry points, and external dependencies |

The abstraction removes the need for every consumer to reproduce the complete
Python interpreter and framework object model.

### Concrete abstraction example {#abstraction-example}

The input above can become format-neutral pseudo-IR:

```text
graph(%weight: parameter f16[256,128],
      %bias:   parameter f16[256],
      %x:      user_input f16[B,128])
  constraints: 1 <= B <= 32
  %w_t = transpose(%weight, [1,0])   # f16[128,256]
  %z   = matmul(%x, %w_t)            # f16[B,256]
  %a   = add(%z, %bias)              # broadcast bias on batch dimension
  %y   = relu(%a)                    # f16[B,256]
  return user_output %y
```

This says more than four operator names: `weight` and `bias` are bound model
state; `x` is caller data; `B` ranges from 1 to 32; and the output preserves that
symbol. It does not choose a GEMM kernel or physical buffer schedule.

### Capture and classify behavior {#capture}

Tracing observes operations for representative inputs; scripting or explicit
construction can describe control flow more directly; export often combines
tracing with symbolic reasoning and declared constraints. Capture must classify
source behavior as:

- **represented dynamically** in an IR conditional/loop;
- **specialized and guarded** for a valid subset of inputs;
- **evaluated at export time** and stored as a constant;
- **unsupported or outside the graph**, requiring failure, graph break, or
  source-framework fallback.

[`torch.export`](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)
records tensor computation and validity constraints. JAX traces functions to
statically typed [Jaxpr](https://docs.jax.dev/en/latest/jaxpr.html); dynamic
conditionals must be expressed with suitable primitives rather than an ordinary
Python branch over a traced value.

### Make state and effects explicit {#state-and-effects}

A usable representation distinguishes user inputs, parameters, constants,
buffers, outputs, and updated state; it also records aliasing, mutation,
randomness, communication, and I/O where supported. Functionalization can turn
an implicit update into an explicit value flow:

```text
implicit: cache.update(position, new_kv); return logits
explicit: (logits, cache_next) = decode(token, position, cache, weights)
```

This helps schedulers reason about ownership and compilers reason about
dependencies. It does not require physically copying the cache: a later memory
planner may prove that in-place reuse is safe.

### Define the shape domain {#shapes-and-guards}

“Dynamic shape” is not one bit. The abstraction should distinguish a static
dimension, a shared symbol, a range/relation, a runtime guard, and a
data-dependent size. `torch.export` can record range constraints; StableHLO
tensor types can contain dynamic dimensions while retaining known rank. A
conversion that cannot express all source constraints must preserve them
elsewhere or narrow/reject the domain explicitly.

### Normalize operator vocabulary {#operator-normalization}

Framework APIs are broader than portable/backend operator sets. Representation
work may inline module calls, canonicalize call forms, decompose composites,
preserve semantically important custom operations, attach namespace/version,
and insert explicit casts or quantization operations. Decomposition is a
compatibility trade-off: breaking fused attention into primitives may increase
coverage but erase intent needed for a specialized implementation.

### Verify and package {#verification-and-packaging}

The layer can infer intermediate types/shapes, validate schemas and constraints,
compare source and export on representative/boundary inputs, and serialize all
required state and version metadata. Serialization proves reconstructability;
it does not by itself prove semantic equivalence or target support.

## Optimizations and decisions {#optimization-targets}

The primary objective is **representation quality**:

| Objective | Enables | Typical cost |
| --- | --- | --- |
| Semantic fidelity | Correct behavior over the promised domain | Retains effects/high-level operations that may be hard to lower |
| Expressiveness | Dynamic control flow, state, unusual operations | More complex consumers and less portability |
| Analyzability | Global transforms, memory reasoning, validation | Explicit state/effects and restricted source behavior |
| Portability | Exchange across framework/backend boundaries | Smaller common operator set and decomposition |
| Specialization | Strong shape facts and simpler downstream code | Guards, multiple artifacts, and code-size/compile cost |
| Debuggability | Source-to-IR mapping and explainable failures | Additional metadata |

Optimizations here include functionalization, canonicalization, decomposition,
constant folding, dead-code elimination, shape inference, and selective
specialization. For the linear example, decomposition exposes transpose,
matmul, add, and ReLU for portable consumers. Preserving `linear` instead might
retain useful intent for a consumer that supports it.

Target-dependent fusion, layout search, bufferization, kernel scheduling, and
code generation belong primarily to [Layer 5](./graph-tensor-compilation-and-optimization.md).

## Output contract {#downward-contract}

The stack is non-linear: serving needs a callable model, while engines and
compilers need inspectable computation. One artifact may provide both views.

### Callable contract for serving and execution {#callable-contract}

- named entry points and their purpose;
- public argument/result tree, dtype/rank/shape domain, and optional values;
- packaged versus caller-owned state, including initialization/update/lifetime;
- result meaning and remaining external preprocessing/postprocessing;
- expected failure outside the represented domain.

### Inspectable contract for compilation {#compiler-contract}

- graph/region data and control dependencies;
- operator semantics, versions, attributes, and custom definitions;
- typed values, constants, symbolic constraints, and guards;
- parameter/buffer bindings and explicit state updates;
- aliasing, effects, ordering, quantization, and sparsity semantics;
- optional source, module, layout, placement, and sharding metadata.

For the example, the output package contains the graph above, stored
`weight/bias`, signature `x[B,128] -> y[B,256]`, constraint `1<=B<=32`, and
operator/dialect versions. It intentionally omits kernel choice, final buffer
reuse, and stream assignment.

An `ExportedProgram` contains graph, graph signature, state, constants, and
constraints. A TensorFlow [SavedModel](https://www.tensorflow.org/guide/saved_model)
contains serialized signatures and state. An [ONNX model](https://onnx.ai/onnx/repo-docs/IR.html)
contains a versioned graph, typed inputs/outputs, initializers, operator-set
imports, and metadata.

## Additional boundary examples {#additional-examples}

### Specialization versus dynamic control flow {#example-control-flow}

```python
def forward(x):
    if x.shape[1] == 128:
        return fast_projection(x)
    return general_projection(x)
```

Capturing with `x.shape == [4,128]` can yield a specialized branch plus guard,
an IR conditional containing both branches, or a graph break/fallback. All may
work for the sample input, but they promise different input domains and
portability.

### Autoregressive state {#example-decode}

```text
decode(token_ids: i64[B,1], positions: i64[B],
       kv_cache: request_state Cache[B,L,...])
  -> (logits: f16[B,V], kv_cache_next: request_state Cache[B,L+1,...])
```

The signature states that cache is request-scoped, updated across calls, and
logically separate from weights. Layer 3 can schedule identities, Layer 4 can
bind physical blocks, and Layer 5 can preserve the dependency.

### Quantized state {#example-quantization}

An `u8[256,64]` blob cannot say whether it stores integers, packed INT4 values,
or a private layout. A usable representation also needs logical/expressed type,
scale and zero point granularity, quantized axis, group size, packing order, and
rounding/saturation semantics. StableHLO has quantized tensor types; ONNX can
represent linear quantization using operators such as
[`QuantizeLinear`](https://onnx.ai/onnx/operators/onnx__QuantizeLinear.html).

## Common failure modes {#common-failure-modes}

| Failure | Missing or confused information | Symptom |
| --- | --- | --- |
| Graph break | Tensor semantics depend on uncaptured host behavior | Lost portability and smaller optimization regions |
| Over-specialized capture | Example value is mistaken for promised domain | Guard failures or recompilation growth |
| Hidden state/mutation | Update is absent from signature/effect model | Unsafe reuse or unschedulable requests |
| Unsupported/custom operator | Producer and consumer lack shared semantics | Export failure, plugin, or fallback |
| Lost quantization/layout meaning | Only physical bytes remain | Wrong result or unusable fast path |
| Dialect/opset mismatch | Syntax loads but semantic version differs | Rejection or incompatibility |
| Wrapper mismatch | Tokenizer, nested arguments, or output names differ | Numerically correct graph is unusable by the application |

## Evaluation questions {#evaluation-questions}

- Which values are runtime inputs, model state, capture examples, and Layer-2
  parameters?
- What public signature and input domain does the artifact promise?
- Which source behavior is dynamic, guarded, constant, rejected, or fallback?
- Are state, mutation, aliasing, randomness, and ordering explicit?
- What exact abstraction do downstream transformations see?
- Which operator/dialect/custom definitions must consumers support?
- Does decomposition retain or erase useful attention/quantization/sparsity
  intent?
- Can the artifact load without original Python objects, and has equivalence
  been checked beyond the capture examples?

## Related layers {#related-layers}

- Producer: [Model and Inference Algorithm](./model-and-inference-algorithm.md)
- Callable-contract consumer: [Inference Serving and Request Scheduling](./inference-serving-and-request-scheduling.md)
- Execution consumer: [Model Execution Engine](./model-execution-engine.md)
- IR consumer: [Graph/Tensor Compilation and Optimization](./graph-tensor-compilation-and-optimization.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [ONNX intermediate representation specification](https://onnx.ai/onnx/repo-docs/IR.html).
- [StableHLO specification](https://openxla.org/stablehlo/spec).
- [`torch.export` programming model](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html).
- [`torch.export` API reference](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/api_reference.html).
- [JAX: Jaxpr language](https://docs.jax.dev/en/latest/jaxpr.html).
- [TensorFlow SavedModel guide](https://www.tensorflow.org/guide/saved_model).

Sources and links checked on 2026-07-21.
