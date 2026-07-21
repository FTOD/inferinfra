---
title: Software Stack
description: An eight-layer map of the inputs, abstractions, optimizations, and output contracts in an AI inference software stack.
tags:
  - software
  - inference-stack
last_reviewed: 2026-07-21
status: active
sidebar_position: 1
slug: /software/
---

# Software Stack {#software-stack}

A model is first designed or selected to satisfy a task's mathematical and
quality requirements. Deployment is a separate step: it combines a represented
model with a runtime request stream and service quality-of-service (QoS)
objectives, then turns the resulting work into hardware execution. This guide
uses eight logical layers to keep those concerns and their handoffs visible.

:::info[Logical roles, not product boxes]

The numbering is a reading aid, not a claim that every artifact flows through
eight components in order. A serving system may include a model engine; an
engine may invoke a compiler; a compiler or engine may call an operator library;
and a library uses a device runtime to launch its kernels. Classify a decision by
the abstraction it changes, not by the product name that implements it.

Layer 1 defines the workload above executable software. Physical hardware is the
substrate below Layer 8. Deployments may skip or combine intermediate roles.

:::

## How to read every layer {#reading-method}

Each dedicated layer page follows the same contract-first method:

1. **Inputs:** distinguish upstream/external artifacts and values from
   layer-local parameters.
2. **Internal abstraction:** show the entities and constraints the layer uses to
   reason about those inputs, followed immediately by a concrete example.
3. **Optimizations and decisions:** explain transformations only after their
   target representation is visible.
4. **Output contract:** name each real consumer and the minimum semantics passed
   to it.

The word *parameter* must be qualified. A model weight, request-time value,
request-scoped state, compiler option, library preference, and kernel tile size
all enter some computation, but they have different owners and lifetimes.

Use an adjacent page as the canonical definition. For example, Layer 2 defines
the callable model contract; Layer 3 lists only the callable fields needed for
scheduling rather than redefining export semantics.

## Handoffs are non-linear {#non-linear-handoffs}

```mermaid
flowchart TD
  accTitle: Logical handoffs in the inference software stack
  accDescr: Task semantics and model quality requirements produce a mathematical model and inference algorithm, which becomes a model representation. Separately, deployment QoS requirements and a runtime request stream enter serving. Serving schedules engine steps; compilation and libraries provide executable plans; the device runtime submits kernels to hardware, and results return to serving.

  task["Task semantics and model quality requirements"]
  deploy["Deployment workload and QoS objectives"]
  requests["Runtime request stream"]
  l1["1. Model and inference algorithm"]
  l2["2. Framework and model representation"]
  l3["3. Serving and request scheduling"]
  l4["4. Model execution engine"]
  l5["5. Graph/tensor compilation"]
  l6["6. Device runtime and command submission"]
  l7["7. Operator and collective libraries"]
  l8["8. Device kernels"]
  hw["Hardware"]

  task -->|"quality target and mathematical task"| l1
  deploy -->|"traffic model, SLOs, and service policy"| l3
  requests -->|"live requests"| l3
  l1 -->|"mathematical model and algorithm contract"| l2
  l2 -->|"callable contract"| l3
  l2 -->|"model package"| l4
  l2 -->|"compiler-facing IR"| l5
  l3 -->|"scheduled StepPlan"| l4
  l4 -->|"compile request"| l5
  l5 -->|"compiled artifact"| l4
  l4 -->|"command plan"| l6
  l4 -->|"primitive requests"| l7
  l5 -->|"primitive requests or target commands"| l7
  l7 -->|"selected implementations"| l8
  l7 -->|"enqueue through runtime"| l6
  l6 -->|"launch and synchronize"| l8
  l8 -->|"device instructions and memory operations"| hw
  l4 -->|"per-request results"| l3
```

*Conceptual handoff map created for this project. Arrows show important data and
control contracts, not a required process topology. Layer-local policies,
budgets, and target descriptions enter each relevant layer independently.*

The three top inputs must remain distinct. Task semantics and model
quality/accuracy requirements define Layer 1. Only after a callable model exists
do deployment workload, QoS objectives, and live requests enter Layer 3. A
deadline or TTFT target therefore constrains scheduling; it is not a property of
the model's mathematical function.

More generally, “the previous layer's output” is not always the only input.
Layer 5 may be called by Layer 4 and return an artifact to it. Layer 7 accepts
operation requests from engines or compilers and then enqueues work through
Layer 6.

## Layer contracts at a glance {#layer-summary}

| Layer | Main non-local input | Internal abstraction | Main optimization target | Output |
| --- | --- | --- | --- | --- |
| [1. Model and inference algorithm](./model-and-inference-algorithm.md) | Task semantics, input/output domain, quality target, model/checkpoint | Mathematical model, state transition, and inference algorithm | Task quality/accuracy and mathematical correctness | Mathematical model-and-algorithm contract |
| [2. Framework and model representation](./framework-and-model-representation.md) | Layer-1 workload, source program, state | Typed graph/package with roles, effects, and validity domain | Fidelity, analyzability, portability, and useful specialization | Callable model contract and compiler-facing IR |
| [3. Inference serving and request scheduling](./inference-serving-and-request-scheduling.md) | Deployment/QoS contract, request stream, callable model, engine capacity | Request/sequence state, queues, cache records, `StepPlan` | TTFT, TPOT, SLO goodput, fairness, reuse | Scheduled engine work and client responses |
| [4. Model execution engine](./model-execution-engine.md) | `StepPlan`, model package, compiled artifacts | Loaded `ModelInstance`, bindings, state store, `ExecutionPlan` | Model-step latency, capacity, backend coverage, parallel execution | Results, compile requests, and bound lower-level work |
| [5. Graph/tensor compilation](./graph-tensor-compilation-and-optimization.md) | Compiler-facing IR and target capabilities | Multi-level graph, tensor/loop, buffer, and command IR | Fusion, layout, precision, memory, specialization, code generation | Guarded executable artifact and ABI |
| [6. Device runtime and command submission](./device-runtime-and-command-submission.md) | Executable commands, buffers, dependencies | Context/resource table, streams, events, command DAG | Submission overhead, safe reuse, dependency ordering, overlap | Queued device work and completion/error state |
| [7. Operator and collective libraries](./operator-and-collective-libraries.md) | Operation/collective descriptor and runtime buffers | Problem descriptor, candidates, execution plan | Reusable shape/layout/topology-aware plan selection | Plan, workspace/packing contract, enqueued implementation |
| [8. Device kernels](./device-kernels-and-operator-implementations.md) | Tensor program, target, runtime shapes/buffers | Parallel tile/thread/memory/instruction schedule | Data movement, locality, occupancy, vector/matrix utilization | Device binary/launch contract and updated buffers |

The dedicated pages define layer-local parameters separately. This table omits
them to keep the cross-layer handoffs visible.

## One decode token across the stack {#end-to-end-example}

A compact trace makes the distinctions concrete:

```text
Layer 1 workload:
  probability model p(next_token | prefix) + mathematically defined sampling rule

Layer 2 representation:
  decode(token[1,1], position[1], cache_state) -> logits[1,V], cache_state_next

deployment contract:
  arrival/concurrency model + TTFT/TPOT/tail-latency and goodput objectives

runtime input:
  live requests carrying token sequences and generation parameters

Layer 3 abstraction:
  StepPlan {request=A, phase=decode, position=800, cache=A.cache}

Layer 4 abstraction:
  ExecutionPlan {variant=decode_B1_8, bindings, tensor-parallel ranks}

Layer 5 artifact:
  guarded entrypoint + buffer plan + generated kernels/library calls

Layer 6 abstraction:
  command DAG of waits, launches, collective, and completion event

Layer 7 abstraction:
  selected GEMM/attention/all-reduce execution plans and workspaces

Layer 8 abstraction:
  concrete tile/thread/memory schedule and target binary
```

At every step, information is both added and hidden. Layer 3 adds request
identity and deadline but should not expose them to a GEMM kernel. Layer 5 adds
buffer layout and target choices but must preserve the Layer-2 operator and
numerical contract. Layer 8 adds machine mapping but must still produce the
Layer-1-acceptable result.

## Boundaries in real systems {#boundaries-in-practice}

| System or term | Why it spans roles |
| --- | --- |
| PyTorch | Framework/model representation in Layer 2; graph capture and `torch.compile` reach Layer 5; dispatch reaches libraries and kernels |
| vLLM and SGLang | Combine Layer-3 scheduling/cache policy, Layer-4 execution, distributed work, and custom Layer-8 kernels |
| NVIDIA Triton Inference Server | Provides request scheduling and delegates model execution to backends |
| ONNX Runtime and OpenVINO Runtime | Expose model sessions, apply graph optimization, and connect to device/library backends |
| TensorRT | Builder performs compilation; runtime loads and executes the resulting engine |
| cuDNN and oneDNN | Expose primitive/graph APIs while containing or generating concrete implementations |

The right placement depends on the question. “Which request runs next?” is
Layer 3. “Which compiled model variant handles that step?” is Layer 4. “How is
the attention tile moved through on-chip memory?” is Layer 8.

On this site, **ACL means Huawei AscendCL**. Arm Compute Library is a different
project and belongs primarily with operator libraries.

## How to evaluate an optimization {#how-to-evaluate-an-optimization}

A local speedup matters only if it improves the constrained end-to-end
objective. Record both the layer-local metric and the service-level result.

| Layer | Example evidence |
| --- | --- |
| Model/algorithm | Task quality/accuracy, output semantics, model state transition, algorithmic equivalence |
| Representation/compiler | Coverage, graph breaks, guards, compile time, artifact size, planned memory |
| Serving | TTFT, TPOT, latency distribution, SLO goodput, fairness, cache work avoided |
| Execution engine | Prefill/decode time, weight/KV/workspace memory, artifact/backend coverage |
| Runtime | Submission/synchronization overhead, timeline overlap, allocation and graph reuse |
| Library/kernel | Operation latency, packing/workspace cost, achieved bandwidth/FLOP rate, resource use |

Every result still needs an exact model revision, software versions, numerical
format, request/shape distribution, concurrency, hardware, and topology.
Comparative conclusions belong in [Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

- Chen et al., [*TVM: An Automated End-to-End Optimizing Compiler for Deep Learning*](https://www.usenix.org/conference/osdi18/presentation/chen), OSDI 2018.
- Tillet, Kung, and Cox, [*Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations*](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf), MAPL 2019.
- Dao et al., [*FlashAttention*](https://arxiv.org/abs/2205.14135), NeurIPS 2022.
- Kwon et al., [*PagedAttention*](https://doi.org/10.1145/3600006.3613165), SOSP 2023.
- [TensorRT: how TensorRT works](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html).
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html).

Official documentation and links checked on 2026-07-21.

[Return to the field guide overview](../index.md).
