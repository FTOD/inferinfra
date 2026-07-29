---
title: "Layer 2: Model Capture and Explicit Representation"
description: How a selected part of a framework model program becomes an explicit, bounded artifact for deployment and compilation.
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-29
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/framework-and-model-representation/
---

# Layer 2: Model Capture and Explicit Representation {#layer-2-framework-and-model-representation}

## Summary {#summary}

Layer 1 has already used PyTorch, JAX, TensorFlow, or another programming
environment to define the model and inference algorithm. Layer 2 does not
define a second algorithm. It **selects deployable entry points from that source
program and captures the representable computation, state roles, signatures,
and valid input domain as an explicit artifact** that another tool can inspect
without rediscovering them from arbitrary source-language execution.

For example, Layer 1 may provide both
`TextGenerator.generate(prompt, max_new_tokens)` and
`model.decode(token, position, kv_cache)`. Layer 2 may export only `decode`.
The resulting artifact can state that weights are packaged model parameters,
the KV cache is caller-owned request state, batch size is between 1 and 8, and
the output is logits plus an updated cache. The tokenizer and Python sampling
loop remain outside that artifact. Layer 2 therefore does not change what
`decode` is supposed to compute; it makes the chosen boundary and its
assumptions explicit.

The same framework can participate in both layers:

| Framework object or action | Logical role |
| --- | --- |
| Writing `torch.nn.Module.forward()` or a generation loop | Layer 1 defines model and algorithm semantics |
| Calling `torch.export.export()` and obtaining an `ExportedProgram` | Layer 2 captures an explicit, bounded representation |
| Compiling that representation for a target device | Primarily Layer 5 |

These are logical roles, not mandatory product boundaries. An engine may call
the Layer-1 PyTorch program directly, or `torch.compile` may perform capture
internally without leaving a user-visible file. A distinct Layer-2 artifact
becomes especially useful for ahead-of-time compilation, cross-tool exchange,
independent validation, and deployment without the original Python object
model.

[ONNX](https://onnx.ai/onnx/repo-docs/Overview.html) is a classic Layer-2
representation: it defines a portable computation graph, standard data types,
operator sets, initializers, and serialization. [StableHLO](https://openxla.org/stablehlo)
also serves as a Layer-2 handoff because it is a portability layer between ML
frameworks and ML compilers. The boundary is determined by the action, not just
the format name: exporting a StableHLO module is Layer 2, while fusing,
bufferizing, lowering, or generating code from it is Layer 5.

The central question is:

> Which part of the Layer-1 program is represented by this artifact, for which
> inputs and state is it equivalent to the source program, and which facts may
> a consumer rely on?

## Inputs {#layer-input-contract}

The word *input* has three easily confused meanings here:

| Meaning | Example |
| --- | --- |
| Input **to Layer 2** | Layer-1 source program and state, selected entry point, and export configuration |
| Capture input/specification | Example decode tensors plus declarations for dynamic batch and cache length |
| Runtime model input | The actual token, position, and KV cache passed to the exported `decode` entry point |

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
Layer-1 source objects:
  model.forward(input_ids, positions, kv_cache)
      -> (logits, kv_cache_next)
  generator.generate(prompt, max_new_tokens)
      -> generated_text

selected entry point:
  decode = model.forward for one-token input

left outside this artifact:
  tokenizer
  Python sampling and stopping loop

packaged model state:
  weights: embedding, attention, MLP, and output-projection parameters

capture input/specification:
  example token_ids: i64[2,1]
  example positions: i64[2]
  example kv_cache:  f16[2,L,2,H,128,D]
  dynamic batch B: 1 <= B <= 8
  dynamic cache length T: 1 <= T < context_limit

layer-local parameters:
  target operator set=ATen, ONNX, or StableHLO
  decomposition policy=selected table
  strict=true
```

In PyTorch, the capture operation is conceptually:

```python
batch = torch.export.Dim("batch", min=1, max=8)
cache_length = torch.export.Dim(
    "cache_length", min=1, max=context_limit - 1
)

exported_decode = torch.export.export(
    decode_module,
    args=(example_token_ids, example_positions, example_kv_cache),
    dynamic_shapes={
        "token_ids": {0: batch},
        "positions": {0: batch},
        "kv_cache": {0: batch, 4: cache_length},
    },
)
```

Here `batch` and `cache_length` are `torch.export.Dim` declarations with the
ranges above. The example tensors provide one execution from which to capture;
the separate dynamic-shape declarations determine which other shapes the
artifact promises. Export can fail or require a source rewrite if the program
cannot satisfy that declared domain.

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

The selected decode entry point can become format-neutral pseudo-IR:

```text
graph decode(
    %weights:    parameter ModelWeights,
    %token_ids:  user_input i64[B,1],
    %positions:  user_input i64[B],
    %kv_cache:   request_state f16[B,L,2,H,T,D])
  constraints: 1 <= B <= 8, 1 <= T < context_limit
  %hidden       = embedding(%weights.embedding, %token_ids)
  %q, %k, %v    = project_qkv(%weights.attention, %hidden)
  %context      = attention(%q, %k, %v, %kv_cache, %positions)
  %cache_next   = cache_update(%kv_cache, %k, %v, %positions)
  %decoded      = decoder_rest(%weights, %context)
  %logits       = matmul(%decoded, %weights.lm_head)
  return user_output %logits, updated_state %cache_next
```

This representation says more than the source method name. It identifies the
chosen entry point, weights, caller inputs, request-scoped state transition,
data dependencies, and valid values of `B` and `T`. It does not contain the
whole `generate()` program, nor does it choose an attention kernel, physical
cache layout, or buffer schedule.

### Typical Layer-2 artifacts {#typical-artifacts}

| Artifact | What it commonly makes explicit |
| --- | --- |
| PyTorch `ExportedProgram` | An ATen/FX graph, graph signature, lifted parameters and buffers, constants, and shape constraints |
| TensorFlow SavedModel | Serialized functions/signatures together with tracked state |
| ONNX model | A versioned portable graph, typed inputs/outputs, initializers, operator-set imports, and metadata |
| StableHLO module | Typed high-level tensor operations in a stable framework-to-compiler interchange dialect |

These artifacts do not have identical expressiveness or packaging rules.
Calling one of them “Layer 2” means it is being used to make the selected model
contract explicit. Transforming the artifact into target-specific buffers,
commands, or machine code is a later compilation role.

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
specialization. For the decode example, decomposition may expose attention as
primitive tensor operations for a portable consumer. Preserving a higher-level
attention operation instead may retain useful intent for a consumer that
supports it.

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

For the example, the output package contains the decode graph, stored weights,
the signature
`(token_ids[B,1], positions[B], cache[B,...,T,...]) -> (logits[B,V], cache_next)`,
constraints `1<=B<=8` and `1<=T<context_limit`, and operator/dialect versions.
It intentionally omits tokenizer behavior, the sampling loop, kernel choice,
final buffer reuse, and stream assignment.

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
- [ONNX overview](https://onnx.ai/onnx/repo-docs/Overview.html).
- [StableHLO overview](https://openxla.org/stablehlo).
- [StableHLO specification](https://openxla.org/stablehlo/spec).
- [`torch.export` overview](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export.html).
- [`torch.export` programming model](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html).
- [`torch.export` API reference](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/api_reference.html).
- [JAX: Jaxpr language](https://docs.jax.dev/en/latest/jaxpr.html).
- [TensorFlow SavedModel guide](https://www.tensorflow.org/guide/saved_model).

Sources and links checked on 2026-07-29.
