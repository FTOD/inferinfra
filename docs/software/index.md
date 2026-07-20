---
title: Software Stack
description: An eight-role map of the abstractions and optimization targets in an AI inference software stack.
tags:
  - software
  - inference-stack
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /software/
---

# Software Stack

An AI inference system turns a model definition and a stream of requests into
work executed by processors. Between those endpoints, each layer hides some
details from the layer above and exposes new choices to optimize. This page uses
eight roles to make those abstraction boundaries visible.

:::info[How to read this map]

This is a **logical view**, not a rule that every product occupies exactly one
box. Real systems deliberately cross boundaries: a serving system may contain a
model executor, an execution engine may optimize graphs, and an operator library
contains kernels. Classify a component by the abstraction being discussed, not
by whether its name contains “framework,” “runtime,” or “engine.”

Layer 1 is the workload contract above the software stack, and physical hardware
is the substrate below it. Not every deployment uses every intermediate layer.
The examples are illustrative, not recommendations or an exhaustive catalog.

On this page, **ACL means Huawei AscendCL**. Arm Compute Library is a different
project and belongs primarily with operator libraries in layer 7.

:::

```text
model semantics and application objective
                    │
  1. model and inference algorithm
  2. framework and model representation
  3. inference serving and request scheduling
  4. model execution engine
  5. graph/tensor compilation and optimization
  6. device runtime and command submission
  7. operator and collective libraries
  8. device kernels and operator implementations
                    │
       GPU / NPU / CPU / other accelerators
```

The downward direction progressively commits abstract model semantics to a
particular execution strategy and machine. Capabilities and constraints flow in
the other direction: available data types, memory, interconnect, kernels, and
compiler support determine which high-level choices are practical.

## Layer summary

| Layer | What it abstracts | Primary optimization target |
| --- | --- | --- |
| [1. Model and inference algorithm](./model-and-inference-algorithm.md) | The mathematical workload and output semantics | Quality or correctness under compute, memory, communication, and latency constraints |
| [2. Framework and model representation](./framework-and-model-representation.md) | Tensor programs, model state, and portable graphs | Expressiveness, faithful representation, graph visibility, and portability |
| [3. Inference serving and request scheduling](./inference-serving-and-request-scheduling.md) | Requests, queues, batches, and request-scoped state | End-to-end latency, throughput, fairness, cache reuse, and service-level objectives |
| [4. Model execution engine](./model-execution-engine.md) | A loaded model that performs prefill, decode, or forward steps | Model-level latency, memory capacity, numerical format, and parallel execution |
| [5. Graph/tensor compilation and optimization](./graph-tensor-compilation-and-optimization.md) | Graph or tensor IR transformed into a target program | Fusion, data layout, memory planning, code generation, and launch reduction |
| [6. Device runtime and command submission](./device-runtime-and-command-submission.md) | Devices, contexts, streams, events, memory, and kernel launches | Dispatch overhead, dependency ordering, and copy/compute overlap |
| [7. Operator and collective libraries](./operator-and-collective-libraries.md) | Stable calls for compute primitives and communication collectives | Reusable, shape- and topology-aware implementation selection |
| [8. Device kernels and operator implementations](./device-kernels-and-operator-implementations.md) | Concrete tiled and parallel programs executed by a device | Data movement, locality, occupancy, vectorization, and specialized-unit utilization |

Select a layer name for its dedicated page. The shorter sections below explain
how the layers fit together; the dedicated pages provide the contract,
optimization levers, failure modes, and evaluation questions for each layer.

## 1. Model and inference algorithm

**Abstraction.** This layer specifies what computation must happen and what
counts as an acceptable output. It includes model structures such as Transformer
decoders, vision transformers, diffusion models, mixture-of-experts (MoE)
routing, and the inference algorithm around them, such as autoregressive
sampling or speculative decoding. A useful language-model contract is roughly
“tokens plus model state produce logits plus updated state.”

Llama and Qwen are model families, ViT is an architecture family, and diffusion
and MoE are broader computational motifs; they are not peer software products.
The original [Transformer paper](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html),
[Vision Transformer paper](https://arxiv.org/abs/2010.11929), and
[Switch Transformer paper](https://jmlr.org/papers/v23/21-0998.html) illustrate
how changing the model structure changes the workload presented to lower layers.

**What it optimizes.** Design choices trade model quality and output semantics
against active FLOPs, parameter and key-value (KV) cache capacity, memory
bandwidth, communication, and sequential dependencies. Some transformations are
semantics-preserving: for example,
[speculative decoding](https://proceedings.mlr.press/v202/leviathan23a.html)
can reduce serial target-model steps while preserving the target distribution.
Others, such as changing a numerical format or model structure, may alter model
quality and must be evaluated as an accuracy–systems trade-off.

This layer is included to define the workload boundary. Canonical descriptions
of particular architectures belong in [Model Architectures](../models/index.md).

## 2. Framework and model representation

**Abstraction.** Frameworks expose tensors, operations, modules, parameters,
devices, and program transformations. PyTorch, TensorFlow, and JAX let authors
express and compose model computations. A model representation or intermediate
representation (IR) captures some of that program as a graph with operators,
typed values, shapes, and stored weights. ONNX is such a representation—not an
execution framework; its
[IR specification](https://onnx.ai/onnx/repo-docs/IR.html) defines a serialized
computation graph and standard operator semantics.

The distinction matters because a framework program can contain dynamic host
language behavior that an exported graph does not represent. JAX, for example,
traces a Python function to Jaxpr, lowers it to StableHLO, and then compiles it
for a target device in its
[ahead-of-time compilation path](https://docs.jax.dev/en/latest/aot.html).
PyTorch similarly spans eager execution, graph capture, export, and compilation.

**What it optimizes.** The first goals are faithful semantics, author
productivity, reusable model state, and interoperability. For inference, the
representation also determines how much structure lower layers can see: static
shapes, explicit data types, side-effect-free regions, and standardized
operators make graph partitioning and compilation easier. This layer can expose
quantization and layout information, but it usually does not decide the final
kernel or device schedule.

## 3. Inference serving and request scheduling

**Abstraction.** This layer turns local model execution into a service. It owns
request APIs, queues, admission and cancellation, streaming responses, request
priorities, batching, model replicas, observability, and request-scoped state.
For autoregressive models, it may schedule prefill and decode work token by
token and manage the lifetime or reuse of KV-cache blocks.

NVIDIA Triton Inference Server is a general server that schedules requests and
delegates execution to backends. Its
[scheduler documentation](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html)
describes default, dynamic-batching, sequence, and ensemble schedulers. vLLM and
SGLang couple serving to LLM-specific memory and execution policies: the
[vLLM/PagedAttention paper](https://doi.org/10.1145/3600006.3613165) studies
block-managed KV memory and request scheduling, while the
[SGLang paper](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)
describes prefix-cache reuse through RadixAttention. Text Generation Inference
(TGI) is another example of a combined LLM server and engine.

**What it optimizes.** The objective is normally end-to-end service behavior:
time to first token (TTFT), inter-token latency or time per output token (TPOT),
request latency, throughput or goodput, tail latency, fairness, and
service-level-objective attainment. Continuous batching can improve utilization,
but a larger batch may increase queueing delay. Prefix caching can avoid work,
but only when workload reuse and cache policy produce hits. These trade-offs
cannot be judged from single-kernel latency alone.

Replica placement and cluster autoscaling sit above this request/token
scheduler, although products may package both responsibilities together.

## 4. Model execution engine

**Abstraction.** An execution engine exposes a loaded model or session that
accepts a scheduled tensor or token batch and performs a forward, prefill, or
decode step. It loads weights, maintains model execution state, selects operator
implementations or backends, invokes kernels, and returns tensors, logits, or
sampled tokens. LLM-oriented engines often also implement the generation loop,
KV-cache management, sampling, and multi-device parallelism.

ONNX Runtime partitions model graphs among ordered
[Execution Providers](https://onnxruntime.ai/docs/execution-providers/), and
OpenVINO Runtime uses device plugins behind a common
[inference interface](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html).
TensorRT-LLM, ONNX Runtime, and OpenVINO are representative examples, as are the
execution halves of vLLM and SGLang.

**What it optimizes.** The engine tries to minimize model-level execution time
and memory use while preserving supported semantics. Its choices include weight
and KV-cache layout, numerical format and quantization, operator dispatch,
graph-capture reuse, batching within an execution step, tensor/pipeline/expert
parallelism, and fallback behavior for unsupported operators. Backend and model
coverage are part of the abstraction: a fast path is not useful when the model
cannot be represented or an operator silently falls back to a slow path.

TensorRT-LLM also shows why versions matter. It has historically spanned model
definition, TensorRT engine building, runtime execution, and serving. The
TensorRT backend is removed in the current v1.3 prerelease line, whose
[migration guide](https://nvidia.github.io/TensorRT-LLM/legacy/tensorrt-backend-removal.html)
describes PyTorch as the sole execution backend. Individual system pages should
therefore state the exact TensorRT-LLM release instead of inferring architecture
from the project name.

## 5. Graph/tensor compilation and optimization

**Abstraction.** A compiler accepts a captured graph or tensor IR and emits a
lowered graph, generated kernels, calls into optimized libraries, or a
target-specific executable. Compilation may happen ahead of time, while loading
a model, or just in time for observed shapes.

Typical transformations include constant folding, dead-code and redundant-node
elimination, algebraic rewrites, operator fusion, layout propagation, precision
selection, graph partitioning, buffer reuse, memory planning, and target-specific
code generation. The
[XLA architecture](https://openxla.org/xla/architecture) separates
target-independent StableHLO/HLO passes from backend-specific optimization and
code generation. Apache TVM similarly separates graph-level and tensor-program
optimization in its
[end-to-end compiler design](https://www.usenix.org/conference/osdi18/presentation/chen).

**What it optimizes.** Compilers reduce intermediate memory traffic and storage,
operator and host-launch overhead, and redundant computation; they also select
layouts and instructions suited to a target. The result must balance execution
speed, peak memory, compilation time, dynamic-shape coverage, numerical
behavior, and portability.

XLA, Apache TVM, TensorRT, and the PyTorch compilation path are examples. More
precisely, `torch.compile` is the user-facing API and TorchInductor is its
default compiler backend, as described by the
[PyTorch compiler documentation](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html).
TensorRT spans this layer and layer 4/6: its builder compiles a network and
selects kernels, while its runtime loads and executes the serialized engine
([TensorRT build and runtime phases](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)).

## 6. Device runtime and command submission

**Abstraction.** This layer presents devices to host software through contexts,
modules, memory allocations, streams or queues, events, copies, kernel launches,
and synchronization. It converts an engine's execution plan into ordered device
work without needing to understand that the work implements attention or an LLM
decode step.

CUDA Runtime and Driver APIs both live here. The Runtime API provides implicit
context and module management, while the Driver API exposes finer control
([CUDA Runtime versus Driver APIs](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html)).
For AMD systems, ROCm is the umbrella software platform; the
[HIP runtime](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)
is the closer analogue at this boundary. For Huawei Ascend systems,
[AscendCL](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)
exposes device, context, stream, memory, model, and operator APIs and therefore
also reaches into adjacent layers.

**What it optimizes.** Runtime policy reduces allocation and dispatch overhead,
reuses resources, orders dependencies correctly, and overlaps host work, device
computation, communication, and data movement. “Scheduling” here means command
submission through streams or queues. The lower driver, firmware, and hardware
perform the final scheduling onto physical execution resources; that mechanism
may be only partly visible to higher software.

This is distinct from layer 3: a serving scheduler chooses **which requests and
tokens** should run, while a device runtime orders **which copies, kernels, and
collectives** are submitted.

## 7. Operator and collective libraries

**Abstraction.** These libraries expose reusable calls such as matrix
multiplication, convolution, attention, normalization, and collective
communication. Callers specify tensors, shapes, layouts, data types, and
sometimes algorithm preferences; the library selects or creates a suitable
implementation. This provides a stable interface without requiring every engine
or compiler to maintain device-specific kernels.

[cuBLAS](https://docs.nvidia.com/cuda/cublas/index.html) provides BLAS and GEMM
interfaces over CUDA. [cuDNN](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)
provides deep-learning operations and small operation graphs.
[oneDNN](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)
models computations as primitives executed by an engine on a stream. Communication
libraries expose a different class of primitive: NVIDIA
[NCCL](https://docs.nvidia.com/deeplearning/nccl/) provides topology-aware
multi-GPU collectives such as all-reduce, all-gather, and reduce-scatter.

**What it optimizes.** A library can dispatch among implementations based on
shape, layout, data type, device generation, and topology; prepack weights;
choose a GEMM tactic; fuse supported epilogues; or select a collective algorithm
and transport path. Its optimization unit is the reusable primitive or small
operation graph, rather than an entire model or service workload.

The library/kernel boundary is an interface boundary, not necessarily a binary
boundary. Libraries contain kernels internally and may JIT-generate them. Their
caller sees a stable operation or collective API, so they belong primarily in
this layer.

## 8. Device kernels and operator implementations

**Abstraction.** A kernel is the concrete parallel program executed on a device.
GEMM, attention, softmax, and layer normalization are operations; their kernel
implementations choose tiles, thread/warp/work-group mappings, memory spaces,
vector widths, synchronization, pipelines, and hardware instructions. One
operator may launch several kernels, while one fused kernel may implement parts
of several operators.

Kernels may be written in CUDA C++, HIP C++, assembly, or higher-level kernel
DSLs. The [Triton language and compiler paper](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)
uses tiled tensor programs as its abstraction. This **Triton kernel language is
not NVIDIA Triton Inference Server** from layer 3.

**What it optimizes.** Kernel work focuses on the actual machine: coalesced and
aligned memory access, cache and on-chip-memory reuse, register pressure,
occupancy, vector or matrix-unit use, instruction mix, software pipelining,
synchronization, and fusion. These goals are shape- and hardware-dependent.
For example, the
[FlashAttention paper](https://arxiv.org/abs/2205.14135) treats attention as an
I/O-aware algorithm and uses tiling to reduce transfers between high-bandwidth
memory (HBM) and on-chip SRAM. That optimization is below the mathematical
definition of attention even though it preserves the same result.

## Boundaries in practice

The eight roles answer different questions; they are not eight mutually
exclusive product categories.

| System or term | Why it spans layers |
| --- | --- |
| PyTorch | Framework and eager runtime in layer 2; graph capture and `torch.compile` enter layer 5; dispatch reaches layers 7 and 8. |
| vLLM and SGLang | Combine request scheduling, KV-cache policy, model execution, distributed execution, and custom kernels across layers 3, 4, and 8. |
| NVIDIA Triton Inference Server | Provides layer-3 serving and scheduling, then delegates model execution to layer-4 backends. |
| ONNX Runtime and OpenVINO Runtime | Expose layer-4 sessions, apply layer-5 graph optimizations, and connect to layer-6/7 device backends. |
| TensorRT | Its builder performs layer-5 compilation; its runtime executes the resulting engine through lower CUDA layers. |
| cuDNN and oneDNN | Present layer-7 primitive APIs while containing or generating layer-8 implementations. |

The right placement depends on the question. “How does vLLM choose the next
requests?” is layer 3; “how does its model runner form the next forward pass?” is
layer 4; “how does its attention kernel move KV data?” is layer 8.

## How to evaluate an optimization

A local speedup is useful only if it improves the constrained end-to-end
objective. Track metrics at the layer where the decision is made and at the
service boundary where its effect is observed.

| Layer | Example evidence |
| --- | --- |
| Model/algorithm | Quality metric, active parameters, FLOPs/token, KV bytes/token, number of serial model steps |
| Representation/compiler | Graph coverage, graph breaks, compile time, generated-code size, peak planned memory |
| Serving | TTFT, TPOT/inter-token latency, request latency distribution, goodput under an SLO, fairness, cache-hit rate |
| Execution engine | Prefill/decode time, tokens/s under a stated batch and sequence shape, weight/KV/workspace memory, backend coverage |
| Runtime | Launch and synchronization overhead, copy/compute overlap, allocation behavior, stream concurrency |
| Library/kernel | Operation latency, achieved bandwidth/FLOP rate, collective bus bandwidth, occupancy, register and on-chip-memory use |

Every result still needs an exact model, software revision, numerical format,
request shape, batch or concurrency, hardware, and topology. Comparative
conclusions belong in [Cross-Layer Analyses](../analyses/index.md), where these
conditions can be stated and tested.

## Sources

Primary papers that motivate several of the layer boundaries and optimization
examples above:

- Vaswani et al., [*Attention Is All You Need*](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html), NeurIPS 2017.
- Chen et al., [*TVM: An Automated End-to-End Optimizing Compiler for Deep Learning*](https://www.usenix.org/conference/osdi18/presentation/chen), OSDI 2018.
- Tillet, Kung, and Cox, [*Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations*](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf), MAPL 2019.
- Dao et al., [*FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness*](https://arxiv.org/abs/2205.14135), NeurIPS 2022.
- Kwon et al., [*Efficient Memory Management for Large Language Model Serving with PagedAttention*](https://doi.org/10.1145/3600006.3613165), SOSP 2023.
- Zheng et al., [*SGLang: Efficient Execution of Structured Language Model Programs*](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html), NeurIPS 2024.

Official documentation is linked next to the corresponding claims throughout
the page. It was checked on 2026-07-20; individual software pages should pin
versions or commits when behavior differs across releases.

[Return to the field guide overview](../index.md).
