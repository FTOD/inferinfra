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

### Model-owned state and layer-local parameters {#layer-local-parameters}

This layer also owns two distinct kinds of parameters:

- **model parameters and state:** trained weights, architecture constants,
  recurrent state definitions, and the logical key-value (KV) cache;
- **algorithm parameters:** sampling temperature, top-p threshold, beam width,
  speculative-decoding policy, diffusion step schedule, or other choices that
  control how model evaluations are composed.

Model weights are mathematical operands, whereas algorithm parameters configure
the mathematical inference procedure. Neither should be confused with later
serving policy or compiler/runtime tuning knobs.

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

algorithm parameters:
  decoding = autoregressive sampling with mathematically specified rule R
  stopping = EOS or mathematical maximum generation length
```

The evaluation corpus is evidence for model quality, not a production request
stream. The checkpoint is model state and rule `R` is part of the inference
algorithm. A queue deadline, compiler fusion flag, or CUDA stream count is not a
Layer-1 input.

## Internal abstraction {#internal-abstraction}

Layer 1 converts these inputs into a **model-plus-inference-algorithm workload**.
A useful abstract representation contains:

| Entity | Information retained |
| --- | --- |
| Entry point | Logical operation such as `encode`, `prefill`, `decode`, `sample`, or `denoise_step` |
| Value | Mathematical meaning, shape family, numerical domain, and whether it is an input, intermediate, or parameter |
| State | Initial value, state-transition rule, and visibility across algorithm steps |
| Dependency | Data/control order such as prefill before decode or draft verification before acceptance |
| Semantic constraint | Output distribution, accuracy tolerance, stopping behavior, determinism, or allowed approximation |
| Computational motif | Dense projection, attention, expert routing, convolution, recurrence, or another mathematical subcomputation |

This is not necessarily a serialized IR. It may be distributed across a paper,
model code, checkpoint metadata, tokenizer files, and generation configuration.
The purpose of the abstraction is to state the workload before a framework
chooses how to encode it.

### Concrete abstraction example {#abstraction-example}

The chat input above becomes the following simplified state machine:

```text
prefill(input_ids[1,S], weights, empty_state)
  -> logits[1,V], kv_state[layers, positions=0..S-1]

repeat according to stopping rule:
  token = sample(logits, rule=R, rng_state)
  decode(token[1,1], position, weights, kv_state)
    -> logits_next[1,V], kv_state_next
```

This abstraction makes the serial decode dependency and logical state transition
explicit without introducing requests, queues, a physical cache layout, a
kernel, or a device. Those concepts belong to deployment and lower layers.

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

Layer 1 hands Layer 2 a workload that can be represented. At minimum it must
identify:

- named computations and their input/output semantics;
- model parameters, constants, and logical recurrent or sequence state;
- tensor ranks, relevant shape families, dtypes, and numerical intent;
- control and state-update dependencies among inference steps;
- preprocessing and postprocessing that are part of the model contract;
- allowed approximations and required output semantics.

For the example, the handoff is not just “a Transformer.” It includes a
tokenizer revision, checkpoint and architecture, `prefill`/`decode` behavior,
logical KV state, sampling/stopping rules, and the supported sequence domain.
[Layer 2](./framework-and-model-representation.md#layer-input-contract) explains
how these facts become explicit source, state, signatures, constraints, and IR.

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

Sources and links checked on 2026-07-21.
