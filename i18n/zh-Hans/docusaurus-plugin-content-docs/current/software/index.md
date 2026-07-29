---
title: 软件栈
description: 从信息契约与逻辑角色出发，分层理解 AI 推理软件栈。
tags:
  - software
  - inference-stack
last_reviewed: 2026-07-21
status: active
sidebar_position: 1
slug: /software/
---

# 软件栈 {#software-stack}

模型首先为了满足任务的数学与质量要求而被设计或选定。部署是另一个阶段：它把已经表示好的模型与运行时请求流、服务质量（QoS）目标组合，再把所得工作转成硬件执行。本页先把完整软件栈视为一个模块，再用八个逻辑层逐步增加细节，同时保持整体边界清晰。

:::info[逻辑角色，而非产品框]

层号是阅读辅助，并不表示每个 Artifact 都必须按顺序流过八个组件。Serving System 可以包含 Model Engine；Engine 可以调用 Compiler；Compiler 或 Engine 可以调用 Operator Library；Library 则通过 Device Runtime 启动 Kernel。应按一项决策改变的抽象来归类，而不是按实现它的产品名归类。

第 1 层定义可执行软件之上的工作负载；物理硬件是第 8 层之下的基础。实际部署可以跳过或合并某些角色。

:::

## 如何阅读每一层 {#reading-method}

每个 Layer 页面都遵循同一套 Contract-first 方法：

1. **输入：** 区分 Upstream/External Artifact 与 Value，以及本层 Parameter。
2. **内部抽象：** 先说明本层用哪些 Entity/Constraint 推理输入，并立即给出具体示例。
3. **优化与决策：** 只有在 Target Representation 清晰后，才说明作用于它的 Transformation。
4. **输出契约：** 标出每个真实 Consumer，以及交付给它的最小语义。

“Parameter”必须带限定词。Model Weight、Request-time Value、Request-scoped State、Compiler Option、Library Preference 与 Kernel Tile Size 都会进入某项计算，但 Owner 与 Lifetime 完全不同。

相邻页面应作为规范定义。例如第 2 层定义 Callable Model Contract，第 3 层只列出调度所需字段，而不会重写 Export Semantics。

## 系统级输入 {#system-inputs}

在本页的范围内，软件栈接收五类信息。它们在不同时间进入系统，不能被合并成一个含义模糊的“模型配置”对象：

- **模型与任务契约：** 输入输出的含义、模型参数与逻辑状态、推理过程，以及可接受的质量或正确性；
- **部署契约：** 工作负载分布、服务级目标（SLO）、隔离与可用性要求，以及资源约束；
- **运行时工作：** 具体请求、调用值、取消事件，以及请求级算法选择；
- **目标平台契约：** 可用硬件、内存与通信拓扑、支持的数值运算，以及 Runtime/Library 兼容性；
- **软件栈本地配置：** 分别由表示、调度、编译、执行、Library、Runtime 与 Kernel 等逻辑角色拥有的策略。

训练不在这个边界内，物理设备执行则位于这个边界之下。模型权重可以作为模型拥有的状态跨越边界，但不能与 Compiler Option、Serving Policy 或 Request-time Data 混为一谈。

下面是一个刻意保持抽象的输入快照：

```text
SoftwareStackInput {
  model_task:      要求的函数、模型状态与推理过程
  deployment:      工作负载假设、SLO 与容量约束
  runtime_work:    调用与请求级状态
  target:          设备、拓扑与受支持的执行能力
  local_policies:  由相应逻辑角色拥有的配置
}
```

每个子页面只展开真正跨越该层边界的信息。

## 内部抽象：契约图 {#non-linear-handoffs}

在系统范围内，软件栈被表示成一张由**逻辑角色与带类型的交付关系**组成的图，而不是一种通用 IR 或严格流水线。高层视图保留四类逐步细化的信息：

| 视图 | 所表示的信息 | 规范细节 |
| --- | --- | --- |
| 语义工作负载 | 要求的计算、模型状态、输入输出含义与允许的近似 | 第 1–2 层 |
| 部署执行 | 请求身份与生命周期、QoS、可调度工作、已加载模型状态与结果归属 | 第 3–4 层 |
| 可执行程序 | 面向目标平台特化的算子、Buffer、Primitive Plan 与具体并行程序 | 第 5、7、8 层 |
| 设备工作 | 资源、命令依赖、提交、完成与错误可见性 | 第 6 层 |

每个角色拥有其中一个视图上的决策，每条边说明另一个角色可以依赖哪些信息。这才是根页面的内部抽象；`StepPlan`、Command DAG 与 Tile Schedule 是子页面中的细化表示，而不是整个软件栈彼此竞争的表示。

```mermaid
flowchart TD
  accTitle: 推理软件栈中的逻辑交付关系
  accDescr: 任务语义与模型质量要求先产生数学模型和推理算法，再形成模型表示。部署 QoS 要求与运行时请求流独立进入服务层。服务层调度执行步骤，编译器与算子库提供可执行计划，设备 Runtime 把 Kernel 提交给硬件，结果再返回服务层。

  task["任务语义与模型质量要求"]
  deploy["部署工作负载与 QoS 目标"]
  requests["运行时请求流"]
  l1["1. 模型与推理算法"]
  l2["2. 模型捕获与显式表示"]
  l3["3. 服务与请求调度"]
  l4["4. 模型执行引擎"]
  l5["5. 图/张量编译"]
  l6["6. 设备 Runtime 与命令提交"]
  l7["7. 算子与集合通信库"]
  l8["8. 设备 Kernel"]
  hw["硬件"]

  task -->|"质量目标与数学任务"| l1
  deploy -->|"流量模型、SLO 与服务策略"| l3
  requests -->|"实时请求"| l3
  l1 -->|"数学模型与算法契约"| l2
  l2 -->|"可调用契约"| l3
  l2 -->|"模型包"| l4
  l2 -->|"面向编译器的 IR"| l5
  l3 -->|"计划执行的 StepPlan"| l4
  l4 -->|"编译请求"| l5
  l5 -->|"编译制品"| l4
  l4 -->|"命令计划"| l6
  l4 -->|"Primitive 请求"| l7
  l5 -->|"Primitive 请求或目标命令"| l7
  l7 -->|"选中的实现"| l8
  l7 -->|"通过 Runtime 入队"| l6
  l6 -->|"启动与同步"| l8
  l8 -->|"设备指令与内存操作"| hw
  l4 -->|"逐请求结果"| l3
```

*为本项目绘制的概念性交付图。箭头表示重要的数据与控制契约，并非要求的进程拓扑。各层所需 Policy、Budget 和 Target Description 独立进入相应层。*

顶部三种输入必须分开。任务语义与模型质量/准确度要求定义第 1 层；只有在可调用模型已经存在后，部署工作负载、QoS 目标与实时请求才进入第 3 层。因此 Deadline 或 TTFT Target 约束的是调度，而不是模型数学函数的属性。

更一般地说，“上一层输出”不一定是唯一输入。第 5 层可能由第 4 层调用并把 Artifact 返回给它；第 7 层接收 Engine/Compiler 的 Operation Request，再通过第 6 层把工作入队。

## 各层契约速览 {#layer-summary}

| 层级 | 主要非本层输入 | 内部抽象 | 主要优化目标 | 输出 |
| --- | --- | --- | --- | --- |
| [1. 模型与推理算法](./model-and-inference-algorithm.md) | 任务语义、输入输出域、质量目标与模型/Checkpoint | 模型程序、逻辑状态与推理控制程序 | 任务质量/准确度与数学正确性 | 模型与推理过程的可执行语义定义 |
| [2. 模型捕获与显式表示](./framework-and-model-representation.md) | 第 1 层源程序与 State、选定的 Entry Point | 带 Role、Effect 与 Validity Domain 的 Typed Graph/Package | Fidelity、Analyzability、Portability 与有效特化 | 显式 Callable Model Contract 与 Compiler-facing IR |
| [3. 推理服务与请求调度](./inference-serving-and-request-scheduling.md) | Deployment/QoS Contract、Request Stream、Callable Model 与 Engine Capacity | Request/Sequence State、Queue、Cache Record、`StepPlan` | TTFT、TPOT、SLO Goodput、Fairness 与 Reuse | 计划执行的 Engine Work 与 Client Response |
| [4. 模型执行引擎](./model-execution-engine.md) | `StepPlan`、Model Package 与 Compiled Artifact | Loaded `ModelInstance`、Binding、State Store、`ExecutionPlan` | Model-step Latency、Capacity、Backend Coverage 与 Parallel Execution | Result、Compile Request 与绑定后的下层工作 |
| [5. 图/张量编译](./graph-tensor-compilation-and-optimization.md) | Compiler-facing IR 与 Target Capability | 多级 Graph、Tensor/Loop、Buffer 与 Command IR | Fusion、Layout、Precision、Memory、Specialization 与 Codegen | 带 Guard 的 Executable Artifact 与 ABI |
| [6. 设备 Runtime 与命令提交](./device-runtime-and-command-submission.md) | Executable Command、Buffer 与 Dependency | Context/Resource Table、Stream、Event、Command DAG | Submission Overhead、安全复用、Dependency Order 与 Overlap | Queued Device Work 与 Completion/Error State |
| [7. 算子与集合通信库](./operator-and-collective-libraries.md) | Operation/Collective Descriptor 与 Runtime Buffer | Problem Descriptor、Candidate 与 Execution Plan | 可复用的 Shape/Layout/Topology-aware Plan Selection | Plan、Workspace/Packing Contract 与入队实现 |
| [8. 设备 Kernel](./device-kernels-and-operator-implementations.md) | Tensor Program、Target 与 Runtime Shape/Buffer | Parallel Tile/Thread/Memory/Instruction Schedule | Data Movement、Locality、Occupancy 与 Vector/Matrix Utilization | Device Binary/Launch Contract 与更新后的 Buffer |

为让跨层交付清晰，这张表省略了本层参数；Dedicated Page 会分别定义它们。

## 系统级输出契约 {#system-output-contract}

软件栈可以从多个入口被使用，因此并不总是产生一种实体 Artifact。根据它充当模型工具链、编译器还是在线服务，对外可见的输出包括：

- **模型可见结果：** 满足第 1 层语义契约的 Tensor、Token、结束状态与逻辑模型状态转移；
- **部署可见结果：** 逐请求响应、流式传输与取消行为、用量/错误归属，以及服务遥测；
- **可复用制品：** 带有效域与兼容域的模型表示包、Guarded Executable、Packed State 或 Cached Plan；
- **目标平台可见效果：** 设备命令与内存更新，以及相应的完成和错误语义。

尽管更低层会有意丢弃请求名称与数学意图，软件栈仍必须在这些输出间保持请求到结果的归属关系和模型语义。一个高层结果可以概括为：

```text
SoftwareStackOutcome {
  semantic_result:  输出与模型状态转移
  service_result:   响应归属、状态与可观察时序
  reusable_state:   可选制品及其有效条件
  target_effect:    已提交工作、更新后的 Buffer、完成/错误状态
}
```

这份契约并不要求每个产品都暴露全部四项。Compiler 主要返回 `reusable_state`；在线 Serving Stack 最终必须返回 `semantic_result` 与 `service_result`。

## 一个 Decode Token 如何穿过软件栈 {#end-to-end-example}

下面的 Zoom Trace 用于导航：它展示同一项工作如何在子层级逐步增加细节，而不会把任何一个子层对象误当成整个软件栈的表示。

```text
第 1 层工作负载：
  概率模型 p(next_token | prefix) + 数学定义的 Sampling Rule

第 2 层表示：
  decode(token[1,1], position[1], cache_state) -> logits[1,V], cache_state_next

部署契约：
  Arrival/Concurrency Model + TTFT/TPOT/Tail-latency 与 Goodput 目标

运行时输入：
  携带 Token Sequence 与 Generation Parameter 的实时请求

第 3 层抽象：
  StepPlan {request=A, phase=decode, position=800, cache=A.cache}

第 4 层抽象：
  ExecutionPlan {variant=decode_B1_8, bindings, tensor-parallel ranks}

第 5 层制品：
  Guarded Entry Point + Buffer Plan + Generated Kernel/Library Call

第 6 层抽象：
  由 Wait、Launch、Collective 与 Completion Event 组成的 Command DAG

第 7 层抽象：
  选中的 GEMM/Attention/All-reduce Execution Plan 与 Workspace

第 8 层抽象：
  具体 Tile/Thread/Memory Schedule 与 Target Binary
```

每一步都会增加并隐藏部分信息。第 3 层增加 Request Identity/Deadline，却不应把它们暴露给 GEMM Kernel；第 5 层增加 Buffer Layout/Target Choice，却必须保留第 2 层的 Operator/Numerical Contract；第 8 层增加机器映射，却仍须产生第 1 层可接受的结果。

## 真实系统中的边界 {#boundaries-in-practice}

| 系统或术语 | 为什么横跨多层 |
| --- | --- |
| PyTorch | 第 1 层的模型编写与 Eager Semantics；第 2 层的 Export/Capture Artifact；`torch.compile` 进入第 5 层；Dispatch 触达 Library/Kernel |
| vLLM 与 SGLang | 组合第 3 层 Scheduling/Cache Policy、第 4 层 Execution、Distributed Work 与第 8 层 Custom Kernel |
| NVIDIA Triton Inference Server | 提供请求调度，并把模型执行委托给 Backend |
| ONNX Runtime 与 OpenVINO Runtime | 暴露 Model Session、应用 Graph Optimization，并连接 Device/Library Backend |
| TensorRT | Builder 执行 Compilation；Runtime 加载并执行所得 Engine |
| cuDNN 与 oneDNN | 暴露 Primitive/Graph API，同时包含或生成具体实现 |

正确归类取决于问题。“哪个请求接下来运行？”属于第 3 层；“哪个编译 Variant 处理这一步？”属于第 4 层；“Attention Tile 如何通过片上内存？”属于第 8 层。

本站的 **ACL 指 Huawei AscendCL**。Arm Compute Library 是不同项目，主要属于 Operator Library。

## 如何评估优化 {#how-to-evaluate-an-optimization}

局部加速只有在改善受约束的端到端目标时才有意义。应同时记录 Layer-local Metric 与 Service-level Result。

| 层级 | 证据示例 |
| --- | --- |
| Model/Algorithm | 任务质量/准确度、输出语义、模型状态转移与算法等价性 |
| Representation/Compiler | Coverage、Graph Break、Guard、Compile Time、Artifact Size、Planned Memory |
| Serving | TTFT、TPOT、Latency Distribution、SLO Goodput、Fairness、避免的 Cache Work |
| Execution Engine | Prefill/Decode Time、Weight/KV/Workspace Memory、Artifact/Backend Coverage |
| Runtime | Submission/Synchronization Overhead、Timeline Overlap、Allocation/Graph Reuse |
| Library/Kernel | Operation Latency、Packing/Workspace Cost、Achieved Bandwidth/FLOP Rate、Resource Use |

每个结果仍需准确的 Model Revision、Software Version、Numerical Format、Request/Shape Distribution、Concurrency、Hardware 与 Topology。比较性结论属于[跨层分析](../analyses/index.md)。

## 资料来源 {#sources}

- Chen 等，[《TVM: An Automated End-to-End Optimizing Compiler for Deep Learning》](https://www.usenix.org/conference/osdi18/presentation/chen)，OSDI 2018。
- Tillet、Kung 与 Cox，[《Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations》](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)，MAPL 2019。
- Dao 等，[《FlashAttention》](https://arxiv.org/abs/2205.14135)，NeurIPS 2022。
- Kwon 等，[《PagedAttention》](https://doi.org/10.1145/3600006.3613165)，SOSP 2023。
- [TensorRT 工作原理](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)。
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)。

官方文档与链接检查于 2026-07-21。

[返回本站总览](../index.md)。
