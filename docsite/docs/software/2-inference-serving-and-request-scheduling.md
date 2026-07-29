---
title: "Layer 2: Inference Serving and Request Scheduling"
description: How inference services turn request streams and callable model contracts into scheduled model work.
tags:
  - software
  - inference-stack
  - serving
  - scheduling
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/inference-serving-and-request-scheduling/
---

# Layer 2: Inference Serving and Request Scheduling {#layer-3-inference-serving-and-request-scheduling}

## Summary {#summary}

This layer turns a workload of client requests into model-execution work. It
owns request-facing behavior—admission, queues, cancellation, priority,
streaming, batching, and request-scoped lifecycle—while delegating tensor
execution to Layer 3.

Service deployment introduces objectives that do not exist in the mathematical
model: arrival/concurrency assumptions, latency and goodput targets,
availability, fairness, and overload behavior. Layer 2 is where those QoS
requirements first become optimization constraints.

Its optimization unit is a changing population of requests competing for model,
memory, and device capacity. A fast isolated forward pass is useful only if the
scheduler turns it into acceptable end-to-end latency and goodput.

## Inputs {#abstraction-boundary}

Layer 2 combines four external handoffs with service-specific policy. Only one
is a Model Package from Layer 1; deployment requirements and live traffic are
independent inputs.

### Upstream and external inputs {#upstream-inputs}

- **Deployment and QoS contract:** expected arrival/concurrency and request-size
  distributions; TTFT, TPOT, end-to-end/tail-latency, goodput, availability,
  fairness, isolation, and overload objectives.
- **Request stream:** arrival time, model/entry point, input payload or tensor,
  request ID, priority/deadline, generation parameters, cancellation state, and
  response mode.
- **Callable model contract:** input/output signature, supported shape domain,
  state ownership rules, and entry points such as `prefill` and `decode`. This
  comes from [Layer 1](./1-model-and-inference-algorithm.md#callable-contract).
- **Execution capacity and feedback:** ready model instances, memory/cache
  capacity, accepted batch shapes, completions, errors, and output tensors from
  Layer 3.

The serving layer should not infer a tokenizer, cache ownership rule, or output
meaning from an opaque model filename. Those must be part of a versioned model
or preprocessing contract. Conversely, the serving layer must not write its
queue deadlines or SLOs back into the model's mathematical semantics.

### Layer-local parameters {#layer-local-parameters}

Typical controls include maximum queue delay, maximum batch/token budget,
admission limit, priority/fairness policy, prefill-versus-decode policy, cache
retention/eviction policy, timeout, retry, and streaming configuration. These
are scheduling parameters, not model weights or compiler flags.

### Concrete input example {#input-example}

```text
callable model:
  prefill(input_ids[B,S], cache_handles[B]) -> logits[B,V], cache_handles_next[B]
  decode(input_ids[B,1], cache_handles[B])   -> logits[B,V], cache_handles_next[B]
  accepted batch domain: 1 <= B <= 32

deployment/QoS contract:
  traffic = distribution over arrivals, prompt lengths, and output lengths
  objectives = {p99_TTFT <= T_first, p99_TPOT <= T_token,
                goodput >= G, overload_behavior=reject_or_defer}

request A @ 0.0 ms:
  prompt_tokens=800, max_new_tokens=64, priority=normal, stream=true
request B @ 0.3 ms:
  prompt_tokens=20,  max_new_tokens=32, priority=high,   stream=true

engine capacity:
  replica-0 ready; max_scheduled_tokens=2048

layer-local policy:
  max_batch_tokens=2048, max_wait=2 ms, decode_priority=true
```

The QoS contract describes deployment success; the two requests are live
runtime data; the callable signature is a model handoff; and capacity is
reported by the engine. `max_batch_tokens` and `decode_priority` are Layer-2
policy choices used to pursue the QoS objectives.

## Internal abstraction {#internal-abstraction}

The scheduler converts inputs into a **request-state and schedulable-work
model**. Common entities are:

| Entity | Information represented |
| --- | --- |
| `RequestState` | Identity, arrival/deadline, inputs, phase, generated tokens, priority, cancellation, and response channel |
| `Queue` | Eligible requests and their ordering policy |
| `SequenceState` | Prefill/decode position, stopping status, and dependency on prior token results |
| `CacheRecord` | Logical prefix or KV ownership, size, sharing, residency, and eviction eligibility |
| `ModelInstance` | Availability, accepted work shapes, and capacity |
| `BatchPlan` or `StepPlan` | Selected requests/sequences, phase, token counts, tensor packing map, and target instance |

The abstraction is about *who runs next and with which state*. Physical kernel
tiling and stream/event dependencies remain below this layer.

### Concrete abstraction example {#abstraction-example}

After A finishes prefill and B arrives, a simplified scheduler state could be:

```text
requests:
  A = {phase: decode, next_position: 800, priority: normal,  cache: blocks[0..49]}
  B = {phase: prefill, prompt_tokens: 20, priority: high, cache: unallocated}

ready queues:
  decode = [A]
  prefill = [B]

candidate StepPlan:
  model_instance = replica-0
  decode_sequences = [A]
  prefill_chunks = [{request: B, token_range: 0..19}]
  scheduled_tokens = 21
```

This record can express continuous or chunked scheduling without deciding how
the engine stores a KV block or launches attention.

## Optimizations and decisions {#optimization-targets}

Layer-2 optimizations transform the eligible request set into successive step
plans and manage request-scoped resources:

| Decision | Objective | Main constraint |
| --- | --- | --- |
| Admission and backpressure | Avoid overload and futile queueing | Capacity and service policy |
| Dynamic/continuous batching | Increase useful device work per step | Queueing delay and compatible shapes/state |
| Prefill/decode interleaving | Balance time to first token (TTFT) and time per output token (TPOT) | Sequential decode dependencies |
| Priority and fairness | Meet differentiated objectives without starvation | Tenant/request policy |
| Prefix/KV reuse and eviction | Avoid repeated compute and preserve capacity | Cache correctness, ownership, and hit distribution |
| Replica selection | Reduce queueing and improve locality | Model availability and state affinity |

For the example, strict decode priority would run A's next token first; a mixed
step could schedule A's decode together with B's 20-token prefill if the engine
supports that plan. Waiting for more work may improve utilization but consumes
the `max_wait` latency budget. The correct choice depends on TTFT/TPOT and SLO
targets, not batch size alone.

NVIDIA Triton documents that its dynamic batcher can delay requests for a
configured time to form a batch; its sequence scheduler handles stateful request
sequences. The vLLM/PagedAttention and SGLang papers connect KV/prefix-memory
management to request scheduling. These are product examples of the abstraction,
not universal policies.

## Output contract {#output-contract}

Layer 2 produces two kinds of output.

### Work handed to the execution engine {#engine-work-output}

A step should identify:

- target model instance and entry point;
- request/sequence IDs and phase (`prefill`, `decode`, or general forward);
- batched or packed input values and the map back to requests;
- positions, masks, logical state/cache handles, and required update order;
- per-request algorithm parameters needed during the step;
- completion, cancellation, and error-reporting hooks.

The concrete `StepPlan` above could become:

```text
execute_step(replica-0, {
  decode:  [{request: A, token: a_last, position: 800, cache: A.cache}],
  prefill: [{request: B, tokens: b[0:20], cache: allocate(B)}]
})
```

The engine needs identities and state bindings, not the scheduler's entire queue
or fairness history.

### Responses handed to clients {#client-output}

Completed engine outputs are demultiplexed into tokens/tensors, finish reasons,
usage metadata, streamed events, or terminal errors. Request ordering and
cancellation semantics remain Layer-2 responsibilities even when tensor values
come from Layer 3.

## Scheduling decisions {#scheduling-decisions}

The word *scheduling* also appears at Layer 5. Layer 2 selects requests and token
steps using SLOs and request state; Layer 5 orders copies, kernels, and
collectives using buffer dependencies and device streams. See
[Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md#two-meanings-of-scheduling)
for that separate abstraction.

## Common failure modes {#common-failure-modes}

| Failure | Abstraction mistake | Symptom |
| --- | --- | --- |
| Maximizing batch size alone | Queue time is absent from the objective | Higher throughput but worse tail latency |
| Losing request-to-row mapping | Batch is treated as an anonymous tensor | Outputs or state updates go to the wrong request |
| Hidden cache ownership | Cache is only a device pointer | Unsafe sharing, leaks, or incorrect eviction |
| Mixing incompatible phases/shapes | Engine capability contract is ignored | Rejection, padding waste, or fallback |
| Measuring cache hit count only | Avoided work is not represented | High hit rate with little latency benefit |
| Treating cancellation as an API-only event | In-flight state and queued work are not updated | Wasted work or stale streamed output |

## Evaluation questions {#evaluation-questions}

- What arrival process, input/output lengths, and concurrency are tested?
- Which fields enter a request and which policy fields are layer-local?
- What exactly does a `BatchPlan` or `StepPlan` contain?
- Are TTFT, TPOT, end-to-end latency, throughput, and SLO goodput separated?
- How does overload, cancellation, mixed priority, and starvation behave?
- Does cache reuse correspond to computation and latency actually avoided?
- Are batching gains reported together with queueing cost?

## Related layers {#related-layers}

- Model contract: [Model, Inference Algorithm, and Normalized Representation](./1-model-and-inference-algorithm.md)
- Consumer: [Model Execution Engine](./3-model-execution-engine.md)
- Device scheduling distinction: [Device Runtime and Command Submission](./5-device-runtime-and-command-submission.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [NVIDIA Triton Inference Server: batchers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html).
- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://doi.org/10.1145/3600006.3613165), SOSP 2023.
- Zheng et al., [*SGLang: Efficient Execution of Structured Language Model Programs*](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html), NeurIPS 2024.

Sources and links checked on 2026-07-21.
