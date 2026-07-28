---
title: "Layer 1: Model and Inference Algorithm"
description: The workload semantics, state, and algorithmic choices that define what lower inference layers must execute.
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# Layer 1: Model and Inference Algorithm {#layer-1-model-and-inference-algorithm}

## Summary {#summary}

This layer defines the **mathematical task and model contract**: the input and
output domains, the function or probability distribution to compute, the model
state and parameters, the inference procedure, and the quality or correctness
criterion. It is the algorithmic layer above deployment software.

Its output is not a device executable. It is a **runnable reference definition
of model inference**: framework-level model code plus the weights, state,
pre/postprocessing, inference-control code, and constraints needed to reproduce
the intended behavior.

A common PyTorch and Hugging Face Transformers realization looks like this:

| Part of the definition | Typical representation | Information it defines |
| --- | --- | --- |
| Model computation | A [`torch.nn.Module`](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html) whose `forward()` uses tensor operations and submodules | How inputs, weights, and prior state produce logits and updated state |
| Model-owned data | Named parameters and persistent buffers in `state_dict()`, plus model configuration | Which tensors/constants belong to the model and what architecture interprets them |
| Step interface and logical state | `forward(input_ids, past_key_values=..., use_cache=True)` returning a [`CausalLMOutputWithPast`](https://huggingface.co/docs/transformers/main_classes/output#transformers.CausalLMOutputWithPast) with `logits` and `past_key_values` | The meaning of one model evaluation and the state carried to the next evaluation |
| Pre/postprocessing | A versioned tokenizer with `encode`/`decode` behavior | How text maps to token IDs and generated IDs map back to text |
| Inference controller | Transformers [`GenerationMixin.generate()`](https://huggingface.co/docs/transformers/main_classes/text_generation) plus `GenerationConfig`, or equivalent author-written code | Sampling/search, stopping, cache use, and how repeated model evaluations become a generated sequence |

No single API is mandatory. A JAX or TensorFlow program can express the same
information with different functions and state containers. “Runnable reference
definition” means that this collection can actually be invoked in its source
framework and is complete enough to serve as the behavioral reference. It is
not yet a portable graph, compiler IR, kernel, or hardware binary; constructing
those representations begins at Layer 2 and below.

The use of a framework API does not move the model semantics into Layer 2.
The body and contract of `forward()` carry the Layer-1 definition. Layer 2
begins when the framework treats that program as an object to capture, type,
functionalize, serialize, or translate into another representation.

Layer 1 does not describe kernels or device commands. It describes *what must be
computed*. Lower layers may change how the work is represented and executed,
but they must either preserve this contract or make an accuracy/quality trade-off
explicit.

## Inputs {#abstraction-boundary}

Layer 1 is the top of this map, so its inputs do not come from another software
layer. They come from the task definition, the trained model, and the algorithm
designer.

### Task semantics and quality requirements {#upstream-inputs}

The model designer starts from:

- a task, such as next-token prediction, image classification, or denoising;
- the mathematical input and output domains, including valid shapes and values;
- output semantics, such as logits, a conditional distribution, labels, or a
  reconstructed sample;
- a quality/accuracy metric, evaluation distribution, and acceptance target;
- semantic requirements such as deterministic versus stochastic output,
  stopping rules, or permitted mathematical approximation.

Request arrival rate, queueing, deadlines, TTFT/TPOT, throughput, availability,
and fairness do **not** enter this layer. They exist only when the completed
model is deployed as a service and belong to Layer 3.

### Model-owned parameters and state {#model-owned-state}

The selected or trained model contributes:

- trained model parameters such as weights;
- architecture constants and tokenizer or vocabulary definitions;
- persistent, recurrent, or request-scoped logical state definitions, such as
  the key-value (KV) cache and its mathematical update rule.

These are mathematical operands or state of the represented workload. They are
not knobs used to optimize how this layer interprets that workload.

### Inference-algorithm definition and invocation parameters {#layer-local-parameters}

The model or algorithm author defines how one or more model evaluations form the
inference procedure: sampling or search, stopping, state initialization, and
the order in which entry points are called. The author also defines the schema,
meaning, valid range, and defaults of algorithm parameters.

Some values, such as a fixed diffusion schedule, may belong to the algorithm
definition. Others, such as temperature, top-p, beam width, or maximum output
length, may be supplied for each invocation. Their mathematical meaning belongs
to Layer 1 even when Layer 3 transports their concrete values inside a request.
They should not be confused with queue policy or compiler/runtime tuning knobs.

### Concrete input example {#input-example}

For a language-model design, the Layer-1 input might be summarized as:

```text
task:
  map a token prefix to p(next_token | prefix)

input/output domain:
  input_ids: integer sequence with 1 <= S <= context_limit
  output: probability distribution over vocabulary V

quality requirement:
  evaluate perplexity and task accuracy on evaluation suite D
  acceptance threshold = model-design requirement Q

model-owned definition and state:
  tokenizer = tokenizer revision T
  checkpoint = decoder weights revision W
  architecture = causal decoder with grouped-query attention
  initial_state = empty logical KV cache

algorithm definition:
  decoding = autoregressive sampling with specified rule R
  stopping = EOS or max_new_tokens

invocation parameters:
  temperature: float in (0, +inf)
  top_p: float in (0, 1]
  max_new_tokens: integer in [0, generation_limit]
```

The evaluation corpus is evidence for model quality, not a production request
stream. The checkpoint is model state; rule `R` and the meanings of
`temperature`, `top_p`, and `max_new_tokens` are part of the inference
algorithm. Their concrete invocation-time values may arrive later in a request.
A queue deadline, compiler fusion flag, or CUDA stream count is not a Layer-1
input.

## Internal abstraction {#internal-abstraction}

Layer 1 converts these inputs into a **model program plus an inference-controller
program**. This is the representation on which a model author reasons:

| Entity | Information retained |
| --- | --- |
| Pre/postprocessing program | How external inputs become model values and how model values become user-visible results |
| Model computation | Architecture operations such as embedding, attention, expert routing, recurrence, and output projection |
| Named entry point | Callable unit such as `prefill`, `decode`, `encode`, `sample`, or `denoise_step`, with argument and result meaning |
| Model parameters | Named weights/constants, their mathematical roles, shapes, and numerical domains |
| Logical state | Initial value, ownership, state-transition rule, and visibility across calls |
| Inference controller | The loop or state machine that calls model entry points, sampling/search, and stopping logic |
| Semantic constraint | Valid input domain, output distribution, determinism, quality tolerance, and allowed approximation |

### What the model author must define {#author-definition}

For a decoder language model, a minimally complete definition answers all of
the following:

1. How are text and tokens converted in both directions?
2. What computation maps token IDs, positions, weights, and prior state to
   logits and updated state?
3. What is the logical structure and initial value of the state?
4. Which callable entry points exist, and what does each argument and result
   mean?
5. How are logits converted into the next token?
6. What loop calls `prefill`, `sample`, and `decode`, and exactly when does it
   stop?
7. Which values may vary per invocation, and what domains and semantics do they
   have?
8. Which output behavior is exact, stochastic, approximate, or subject to a
   quality criterion?

The answer may be spread across source files, a checkpoint, tokenizer data, and
configuration, but missing information cannot be recovered merely by naming the
architecture “Transformer.”

### Concrete abstraction example {#abstraction-example}

The following framework-neutral pseudocode is a small but complete Layer-1
program. Helper functions such as `decoder_block` still need mathematical
definitions in the model source; they are not delegated to a serving scheduler
or kernel library.

```python
record GenerationConfig:
    temperature: float       # valid domain: > 0
    top_p: float             # valid domain: 0 < top_p <= 1
    max_new_tokens: int      # valid domain: 0..generation_limit

record LayerKV:
    keys: Tensor
    values: Tensor

record KVState:
    length: int
    per_layer: list[LayerKV]

record StepResult:
    logits: Tensor["V"]
    state: KVState

record GenerateResult:
    token_ids: list[int]
    text: str
    finish_reason: "eos" | "length"

def model_step(token_ids, positions, state, weights) -> StepResult:
    x = token_embedding(token_ids, weights.embedding)
    next_state = []
    for layer, old_kv in zip(weights.layers, state.per_layer):
        x, new_kv = decoder_block(
            x=x,
            positions=positions,
            prior_kv=old_kv,
            weights=layer,
            causal=True,
        )
        next_state.append(new_kv)
    logits = output_projection(final_norm(x), weights.output)
    return StepResult(
        last_position(logits),
        KVState(state.length + len(token_ids), next_state),
    )

def prefill(input_ids, weights) -> StepResult:
    require(1 <= len(input_ids) <= context_limit)
    return model_step(
        token_ids=input_ids,
        positions=range(0, len(input_ids)),
        state=empty_kv_state(),
        weights=weights,
    )

def decode(token_id, state, weights) -> StepResult:
    require(state.length < context_limit)
    return model_step(
        token_ids=[token_id],
        positions=[state.length],
        state=state,
        weights=weights,
    )

def generate(text, config, rng, tokenizer, weights) -> GenerateResult:
    prompt_ids = tokenizer.encode(text)
    step = prefill(prompt_ids, weights)
    generated = []

    for _ in range(config.max_new_tokens):
        token_id, rng = sample(
            step.logits,
            temperature=config.temperature,
            top_p=config.top_p,
            rng=rng,
        )
        if token_id == tokenizer.eos_token_id:
            return GenerateResult(generated, tokenizer.decode(generated), "eos")
        generated.append(token_id)
        step = decode(token_id, step.state, weights)

    return GenerateResult(generated, tokenizer.decode(generated), "length")
```

This program defines two different outputs. `model_step` returns logits and a
new logical KV state. `generate` returns the algorithm's user-visible token
sequence, text, and finish reason. It also makes the serial decode dependency
explicit: the next call consumes the prior call's state and sampled token.

It deliberately does not choose a physical KV layout, batch requests, assign a
device, select a kernel, or define a queue deadline. Those decisions belong to
lower or deployment layers.

## Optimizations and decisions {#optimization-targets}

Optimizations here change the architecture or the algorithm that invokes it.
They operate on the workload abstraction above and are constrained by its output
semantics.

| Decision | Mathematical or quality effect | Semantic obligation |
| --- | --- | --- |
| Architecture family, depth, width, or expert structure | Changes the represented function class and attainable quality | Meet the task-quality target |
| Attention and state organization | Changes which dependencies and context the model can express | Preserve the defined attention and context semantics |
| Sampling, beam search, or stopping rule | Changes the output distribution or selected sequence | State the intended output semantics |
| Speculative decoding | Reorganizes evaluation using a draft and target model | Preserve the target distribution when claimed |
| Early exit, pruning, or fewer diffusion steps | Approximates the original mathematical procedure | Measure the resulting quality change |

For the concrete example, replacing ordinary decoding with speculative decoding
would change the state machine to include draft, verify, and accept/reject steps.
The [speculative decoding paper](https://proceedings.mlr.press/v202/leviathan23a.html)
describes a method that preserves the target distribution; an approximate early
exit would instead require a quality study.

The objective at this layer is task quality/accuracy and mathematical
correctness. Operation count, state growth, and dependency structure are useful
consequences to expose to lower layers, but runtime speed and service QoS are not
Layer-1 optimization objectives.

## Output contract {#downward-contract}

Two outputs must be distinguished:

- **runtime output of the defined algorithm:** for the example, a
  `GenerateResult` containing generated tokens, decoded text, and a finish
  reason; internally, each model step also returns logits and updated logical
  state;
- **Layer-1 handoff to Layer 2:** the complete semantic definition that another
  representation system must make callable and inspectable.

The Layer-1 handoff is conceptually the following record:

```text
ModelAlgorithmDefinition {
  preprocessing: tokenizer.encode and its vocabulary/revision
  model_program: model_step, prefill, decode, and decoder_block definitions
  parameters: checkpoint W with named weight roles and shapes
  state: KVState schema, initialization, ownership, and update semantics
  controller: generate and sample definitions
  invocation_schema: GenerationConfig with domains and defaults
  result_schema: StepResult and GenerateResult with semantic meaning
  validity_domain: context and generation limits, accepted dtypes/shapes
  semantic_constraints: causal attention, sampling distribution,
                        stopping behavior, allowed approximations
  reference_evidence: quality criteria and behavior/correctness tests
}
```

This record need not exist as one serialized file. It may be implemented by
model source, checkpoint files, tokenizer/configuration data, and tests. The
requirement is that the combined handoff defines the behavior; “a Transformer
with checkpoint W” is not enough if the state transition, sampling, or stopping
procedure remains implicit.

[Layer 2](./framework-and-model-representation.md#layer-input-contract) explains
how this definition becomes explicit source, packaged state, callable
signatures, constraints, and IR.

This output deliberately excludes request arrival distributions, queue policy,
deadlines, TTFT/TPOT targets, and availability objectives. Those enter
[Layer 3](./inference-serving-and-request-scheduling.md) through a separate
deployment contract after the model is representable and callable.

## Common failure modes {#common-failure-modes}

| Failure | Missing distinction | Consequence |
| --- | --- | --- |
| Treating `forward()` as the whole workload | Generation loop, sampling, or stopping stays implicit | Lower layers optimize one call but cannot reproduce the application behavior |
| Mixing model parameters with mathematical inputs | Roles in the function are not separated | Incorrect signatures and state binding |
| Hiding state | Recurrent or cache transitions are absent from the algorithm | The represented computation is incomplete |
| Calling an approximation semantics-preserving | Quality constraint is omitted | A speedup silently changes the requested result |
| Importing service QoS into model semantics | Deployment and mathematics are conflated | A model artifact incorrectly owns deadlines or queue behavior |
| Omitting the mathematical input domain | Only one example value is visible | The represented function has an unclear validity domain |

## Evaluation questions {#evaluation-questions}

- What mathematical task, input/output domain, and quality metric are defined?
- Which values are model parameters, mathematical inputs, intermediate values,
  state, and algorithm parameters?
- What state transition and output distribution does the inference algorithm
  define?
- Which dimensions and control paths vary across the mathematical domain?
- Which dependencies remain sequential?
- Does each proposed optimization preserve semantics or require quality
  measurement?
- What operation count, state growth, and communication motif must lower layers
  support, independently of any service SLO?

Canonical descriptions of individual architectures belong in
[Model Architectures](../models/index.md); workload-specific comparisons belong
in [Cross-Layer Analyses](../analyses/index.md).

## Related layers {#related-layers}

- Next: [Framework and Model Representation](./framework-and-model-representation.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- Vaswani et al., [*Attention Is All You Need*](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html), NeurIPS 2017.
- Dosovitskiy et al., [*An Image is Worth 16x16 Words*](https://arxiv.org/abs/2010.11929), ICLR 2021.
- Fedus, Zoph, and Shazeer, [*Switch Transformers*](https://jmlr.org/papers/v23/21-0998.html), JMLR 2022.
- Leviathan, Kalman, and Matias, [*Fast Inference from Transformers via Speculative Decoding*](https://proceedings.mlr.press/v202/leviathan23a.html), ICML 2023.
- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html).
- [Hugging Face Transformers model outputs](https://huggingface.co/docs/transformers/main_classes/output).
- [Hugging Face Transformers text-generation API](https://huggingface.co/docs/transformers/main_classes/text_generation).

Architecture sources and links checked on 2026-07-21. Framework API links added
and checked on 2026-07-28.
