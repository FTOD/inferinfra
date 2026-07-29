---
title: Software Stack
description: A hierarchical map of the information contracts and logical roles in an AI inference software stack.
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
first treats that complete software stack as one module, then uses seven logical
layers to add detail without losing the system boundary.

:::info[Logical roles, not product boxes]

The numbering is a reading aid, not a claim that every artifact flows through
seven components in order. A serving system may include a model engine; an
engine may invoke a compiler; a compiler or engine may call an operator library;
and a library uses a device runtime to launch its kernels. Classify a decision by
the abstraction it changes, not by the product name that implements it.

Layer 1 defines and normalizes the workload above executable software. Physical
hardware is the substrate below Layer 7. Deployments may skip or combine
intermediate roles.

:::

## How to read every layer {#reading-method}

Each dedicated layer page follows the same contract-first method:

1. **Incoming information and controls:** name the source component and
   distinguish external values, cross-layer artifacts, and layer-local
   configuration. Use `Inputs` as a section title only when it cannot be
   confused with model inputs.
2. **Internal abstraction:** show the entities and constraints the layer uses to
   reason about those inputs, followed immediately by a concrete example.
3. **Optimizations and decisions:** explain transformations only after their
   target representation is visible.
4. **Output contract:** name the actual receiving component and the minimum
   semantics passed to it.

The word *parameter* must be qualified. A model weight, request-time value,
request-scoped state, compiler option, library preference, and kernel tile size
all enter some computation, but they have different owners and lifetimes.

Use an adjacent page as the canonical definition. For example, Layer 1 defines
the callable model contract; Layer 2 lists only the fields needed for scheduling
rather than redefining model or Export semantics.

The [English–Chinese terminology table](../terminology.md) defines recurring
terms and recommended Simplified Chinese usage.

## System-level inputs {#system-inputs}

At this page's scope, the software stack receives five information families.
They enter at different times and must not be collapsed into one “model
configuration” object:

- **model and task contract:** input/output meaning, model parameters and
  logical state, inference procedure, and acceptable quality or correctness;
- **deployment contract:** workload distribution, service-level objectives
  (SLOs), isolation, availability, and resource constraints;
- **runtime work:** concrete requests, invocation values, cancellations, and
  request-scoped algorithm choices;
- **target contract:** available hardware, memory and communication topology,
  supported numerical operations, and runtime/library compatibility;
- **stack-local configuration:** representation, scheduling, compilation,
  execution, library, runtime, and kernel policies at their respective owners.

Training is outside this boundary. Physical device execution is below it.
Model weights may cross the boundary as model-owned state, but they are not
interchangeable with a compiler option, a serving policy, or request-time data.

A deliberately abstract input snapshot is:

```text
SoftwareStackInput {
  model_task:      required function, model state, inference procedure
  deployment:      workload assumptions, SLOs, capacity constraints
  runtime_work:    invocations and request-scoped state
  target:          device, topology, and supported execution capabilities
  local_policies:  configuration owned by the relevant logical roles
}
```

Each child page expands only the family that crosses its own boundary.

## Internal abstraction: a contract graph {#non-linear-handoffs}

At system scope, the stack is represented as a **graph of logical roles and
typed handoffs**, not as one universal IR or a strict pipeline. The high-level
view retains four progressively refined kinds of information:

| View | Information represented | Canonical detail |
| --- | --- | --- |
| Semantic workload | Required computation, model-owned state, input/output meaning, normalized Entry Points, and allowed approximation | Layer 1 |
| Deployment execution | Request identity and lifecycle, QoS, schedulable work, loaded model state, and result ownership | Layers 2–3 |
| Executable program | Target-specialized operations, buffers, primitive plans, and concrete parallel programs | Layers 4, 6, and 7 |
| Device work | Resources, command dependencies, submission, completion, and error visibility | Layer 5 |

A role owns the decisions made in one of these views. An edge states which
information another role may rely on. This is the root page's internal
abstraction; `StepPlan`, command DAG, and tile schedule are child-level
refinements rather than competing representations of the whole stack.

```mermaid
flowchart TD
  accTitle: Logical handoffs in the inference software stack
  accDescr: Task semantics and model quality requirements produce a mathematical model and inference algorithm, which becomes a model representation. Separately, deployment QoS requirements and a runtime request stream enter serving. Serving schedules engine steps; compilation and libraries provide executable plans; the device runtime submits kernels to hardware, and results return to serving.

  task["Task semantics and model quality requirements"]
  deploy["Deployment workload and QoS objectives"]
  requests["Runtime request stream"]
  l1["1. Model, inference algorithm, and normalized representation"]
  l2["2. Serving and request scheduling"]
  l3["3. Model execution engine"]
  l4["4. Graph/tensor compilation"]
  l5["5. Device runtime and command submission"]
  l6["6. Operator and collective libraries"]
  l7["7. Device kernels"]
  hw["Hardware"]

  task -->|"quality target and mathematical task"| l1
  deploy -->|"traffic model, SLOs, and service policy"| l2
  requests -->|"live requests"| l2
  l1 -->|"callable contract"| l2
  l1 -->|"Model Package"| l3
  l1 -->|"compiler-facing IR"| l4
  l2 -->|"scheduled StepPlan"| l3
  l3 -->|"compile request"| l4
  l4 -->|"compiled Artifact"| l3
  l3 -->|"command plan"| l5
  l3 -->|"primitive requests"| l6
  l4 -->|"primitive requests or target commands"| l6
  l6 -->|"selected implementations"| l7
  l6 -->|"enqueue through Runtime"| l5
  l5 -->|"launch and synchronize"| l7
  l7 -->|"device instructions and memory operations"| hw
  l3 -->|"per-request results"| l2
```

*Conceptual handoff map created for this project. Arrows show important data and
control contracts, not a required process topology. Layer-local policies,
budgets, and target descriptions enter each relevant layer independently.*

The three top inputs must remain distinct. Task semantics and model
quality/accuracy requirements define Layer 1. Only after a callable model exists
do deployment workload, QoS objectives, and live requests enter Layer 2. A
deadline or TTFT target therefore constrains scheduling; it is not a property of
the model's mathematical function.

More generally, “the previous layer's output” is not always the only input.
Layer 4 may be called by Layer 3 and return an Artifact to it. Layer 6 accepts
Operation requests from Engines or Compilers and then enqueues work through
Layer 5.

## Layer contracts at a glance {#layer-summary}

| Layer | Main non-local input | Internal abstraction | Main optimization target | Output |
| --- | --- | --- | --- | --- |
| [1. Model, inference algorithm, and normalized representation](./1-model-and-inference-algorithm.md) | Task semantics, input/output domain, quality target, model/checkpoint | Runnable model/inference programs plus normalized Entry Points and representations | Task quality, semantic fidelity, and a usable model handoff | Model Package with callable contract, state, files, validity domain, and optional compiler-facing IR |
| [2. Inference serving and request scheduling](./2-inference-serving-and-request-scheduling.md) | Deployment/QoS contract, request stream, callable model, engine capacity | Request/sequence state, queues, cache records, `StepPlan` | TTFT, TPOT, SLO goodput, fairness, reuse | Scheduled engine work and client responses |
| [3. Model execution engine](./3-model-execution-engine.md) | `StepPlan`, Model Package, compiled Artifacts | Loaded `ModelInstance`, bindings, state store, `ExecutionPlan` | Model-step latency, capacity, backend coverage, parallel execution | Results, compile requests, and bound lower-level work |
| [4. Graph/tensor compilation](./4-graph-tensor-compilation-and-optimization.md) | Compiler-facing IR and target capabilities | Multi-level graph, tensor/loop, buffer, and command IR | Fusion, layout, precision, memory, specialization, code generation | Guarded executable Artifact and ABI |
| [5. Device runtime and command submission](./5-device-runtime-and-command-submission.md) | Executable commands, buffers, dependencies | Context/resource table, streams, events, command DAG | Submission overhead, safe reuse, dependency ordering, overlap | Queued device work and completion/error state |
| [6. Operator and collective libraries](./6-operator-and-collective-libraries.md) | Operation/collective descriptor and runtime buffers | Problem descriptor, candidates, execution plan | Reusable shape/layout/topology-aware plan selection | Plan, workspace/packing contract, enqueued implementation |
| [7. Device kernels](./7-device-kernels-and-operator-implementations.md) | Tensor program, target, runtime shapes/buffers | Parallel tile/thread/memory/instruction schedule | Data movement, locality, occupancy, vector/matrix utilization | Device binary/launch contract and updated buffers |

The dedicated pages define layer-local parameters separately. This table omits
them to keep the cross-layer handoffs visible.

## System-level output contract {#system-output-contract}

The stack has more than one entry point, so it does not always emit one material
artifact. Depending on whether it is used as a model toolchain, compiler, or
online service, externally visible outputs include:

- **model-visible results:** tensors, tokens, finish status, and logical model
  state transitions that satisfy the Layer-1 semantic contract;
- **deployment-visible results:** per-request responses, streaming and
  cancellation behavior, usage/error attribution, and service telemetry;
- **reusable artifacts:** represented model packages, guarded executables,
  packed state, or cached plans, each with a validity and compatibility domain;
- **target-visible effects:** device commands and memory updates, together with
  completion and error semantics.

The stack must preserve request-to-result ownership and model semantics across
these outputs even though lower levels intentionally discard request names and
mathematical intent. A high-level outcome can therefore be summarized as:

```text
SoftwareStackOutcome {
  semantic_result:  outputs and model-state transition
  service_result:   response ownership, status, and observable timing
  reusable_state:   optional artifacts plus validity conditions
  target_effect:    submitted work, updated buffers, completion/error state
}
```

This contract does not require every product to expose all four fields. A
compiler primarily returns `reusable_state`; an online serving stack must
eventually return `semantic_result` and `service_result`.

## One decode token across the stack {#end-to-end-example}

The following zoom trace is navigational: it shows how the same work gains
detail at child scopes without making any child object the representation of
the whole stack.

```text
Layer 1 normalized model:
  probability model p(next_token | prefix) + sampling rule
  decode(token[1,1], position[1], cache_state) -> logits[1,V], cache_state_next

deployment contract:
  arrival/concurrency model + TTFT/TPOT/tail-latency and goodput objectives

runtime input:
  live requests carrying token sequences and generation parameters

Layer 2 abstraction:
  StepPlan {request=A, phase=decode, position=800, cache=A.cache}

Layer 3 abstraction:
  ExecutionPlan {variant=decode_B1_8, bindings, tensor-parallel ranks}

Layer 4 Artifact:
  guarded entrypoint + buffer plan + generated kernels/library calls

Layer 5 abstraction:
  command DAG of waits, launches, collective, and completion event

Layer 6 abstraction:
  selected GEMM/attention/all-reduce execution plans and workspaces

Layer 7 abstraction:
  concrete tile/thread/memory schedule and target binary
```

At every step, information is both added and hidden. Layer 2 adds request
identity and deadline but should not expose them to a GEMM Kernel. Layer 4 adds
Buffer Layout and Target choices but must preserve the Layer-1 Operator and
numerical contract. Layer 7 adds machine mapping but must still produce the
Layer-1-acceptable result.

## Boundaries in real systems {#boundaries-in-practice}

| System or term | Why it spans roles |
| --- | --- |
| PyTorch | Model authoring, eager semantics, and Export/Capture Artifacts in Layer 1; `torch.compile` reaches Layer 4; dispatch reaches Libraries and Kernels |
| vLLM and SGLang | Combine Layer-2 scheduling/cache policy, Layer-3 execution, distributed work, and custom Layer-7 Kernels |
| NVIDIA Triton Inference Server | Provides request scheduling and delegates model execution to backends |
| ONNX Runtime and OpenVINO Runtime | Expose model sessions, apply graph optimization, and connect to device/library backends |
| TensorRT | Builder performs compilation; runtime loads and executes the resulting engine |
| cuDNN and oneDNN | Expose primitive/graph APIs while containing or generating concrete implementations |

The right placement depends on the question. “Which request runs next?” is
Layer 2. “Which compiled model variant handles that step?” is Layer 3. “How is
the Attention tile moved through on-chip memory?” is Layer 7.

On this site, **ACL means Huawei AscendCL**. Arm Compute Library is a different
project and belongs primarily with operator libraries.

## How to evaluate an optimization {#how-to-evaluate-an-optimization}

A local speedup matters only if it improves the constrained end-to-end
objective. Record both the layer-local metric and the service-level result.

| Layer | Example evidence |
| --- | --- |
| Model/algorithm/representation | Task quality, output semantics, State transition, Export coverage, Graph Breaks, and Guards |
| Compiler | Compile time, Artifact size, planned memory, numerical validation |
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
