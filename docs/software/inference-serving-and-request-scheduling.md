---
title: "Layer 3: Inference Serving and Request Scheduling"
description: How inference services turn request streams into batches and scheduled model work.
tags:
  - software
  - inference-stack
  - serving
  - scheduling
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 4
slug: /software/inference-serving-and-request-scheduling/
---

# Layer 3: Inference Serving and Request Scheduling {#layer-3-inference-serving-and-request-scheduling}

## Summary {#summary}

This layer converts a stream of client requests into scheduled model work. It
owns request-facing behavior—APIs, queues, admission, cancellation, priorities,
streaming, batching, and request-scoped state—while delegating tensor execution
to a model execution engine.

Its optimization unit is not an isolated forward pass. It is a workload of
requests competing for finite model, memory, and device capacity under a service
objective.

## Abstraction boundary {#abstraction-boundary}

The serving layer accepts requests with arrival times, inputs, priorities, and
deadlines. It emits batches or execution steps for one or more loaded model
instances, then turns engine outputs into responses.

```text
request stream
  -> admission and queueing
  -> batch / token-step formation
  -> model-engine invocation
  -> streaming or complete response
```

For autoregressive models, the scheduler may distinguish prefill from decode,
interleave sequences token by token, and own the lifetime or reuse policy for
KV-cache blocks. For general inference, it may form dynamic batches, preserve
sequence affinity, or execute an ensemble. NVIDIA Triton Inference Server, for
example, documents default, dynamic-batching, sequence, and ensemble
[schedulers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html).

## What this layer optimizes {#optimization-targets}

| Objective | Typical measurement |
| --- | --- |
| Responsiveness | Time to first token (TTFT), time per output token (TPOT), request latency |
| Useful capacity | Throughput or goodput while meeting a service-level objective (SLO) |
| Predictability | Tail-latency percentiles and deadline attainment |
| Isolation | Per-tenant fairness, priority behavior, and cancellation latency |
| Reuse | Prefix-cache hit rate and work avoided |
| Utilization | Batch occupancy, queue depth, and engine idle time |

These objectives conflict. Waiting can form a larger batch and improve device
utilization, but it adds queueing delay. Giving decode steps priority can improve
inter-token latency while delaying prefill. Prefix caching can avoid computation
but consumes capacity and helps only when the request distribution creates hits.

The [vLLM/PagedAttention paper](https://doi.org/10.1145/3600006.3613165)
connects block-managed KV memory to serving throughput, while the
[SGLang paper](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)
describes prefix reuse through RadixAttention. These systems cross into layer 4
and layer 8, but the request and cache policies belong here.

## Scheduling decisions {#scheduling-decisions}

- whether a request is admitted, rejected, delayed, or cancelled;
- which model replica and queue receive it;
- whether requests can be combined into a batch;
- how prefill and decode steps are interleaved;
- which priority, fairness, or deadline policy wins contention;
- when cached prefixes are retained, evicted, or shared;
- how failures, retries, and streamed partial responses are exposed.

Replica placement and cluster autoscaling are normally above this layer,
although a product may package those controls with the request scheduler.

## Evaluation questions {#evaluation-questions}

- What arrival process, input length, output length, and concurrency are tested?
- Are TTFT, TPOT, end-to-end latency, and throughput reported separately?
- What percentile and SLO define goodput?
- How does the policy behave under overload, cancellation, and mixed priorities?
- Does a cache-hit metric correspond to computation or latency actually avoided?
- Are batching gains measured together with their queueing cost?

## Related layers {#related-layers}

- Previous: [Framework and Model Representation](./framework-and-model-representation.md)
- Next: [Model Execution Engine](./model-execution-engine.md)
- Overview: [Software Stack](./index.md)

## Sources {#sources}

- [NVIDIA Triton Inference Server scheduler documentation](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html).
- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://doi.org/10.1145/3600006.3613165), SOSP 2023.
- Zheng et al., [*SGLang: Efficient Execution of Structured Language Model Programs*](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html), NeurIPS 2024.
