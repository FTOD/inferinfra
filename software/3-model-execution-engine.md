---
title: "第 3 层：模型执行引擎"
description: 已加载模型如何把计划工作与模型 Artifact 转成完整推理步骤。
tags:
  - software
  - inference-stack
  - execution-engine
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 4
slug: /software/model-execution-engine/
---

# 第 3 层：模型执行引擎 {#layer-4-model-execution-engine}

## 概要 {#summary}

模型执行引擎拥有已加载的 Model/Session，并实现一次完整 Forward、Prefill 或 Decode Step。它连接服务 Scheduler 的模型级工作与 Compiler Artifact、Operator Library 和 Device Command。

这一层的核心抽象不是单个 Operator，而是绑定了 Weight、State、Backend、Memory 和 Entry Point 的可执行模型实例。

## 输入 {#abstraction-boundary}

第 3 层从多个组件接收信息，并不存在唯一的“上一层文件”。

### 上游与外部输入 {#upstream-inputs}

- **来自第 2 层的计划工作：** 被选中的请求/序列、Entry Point、Packed Input、Position/Mask、State Handle 与 Completion Mapping。
- **来自第 1 层的 Model Package：** Graph/Signature、Weight、Constant、State Semantics、Shape Constraint 与 Operator Definition。
- **来自第 4 层的编译 Artifact：** Target Executable、Guard、Entry-point ABI、Memory Plan 与所需 Library/Kernel Call。
- **Device/Backend Capability：** 可用设备、内存、Operator Coverage、通信拓扑，以及下层 Completion/Error。

Scheduler 决定“哪些工作已就绪”，并不决定权重如何 Shard 或哪个 Backend 执行 Operator。

### 本层参数 {#layer-local-parameters}

Engine 配置通常包括 Backend/Provider Order、Numerical/Quantization Policy、Weight/KV Layout、Memory Budget、Model Instance 数量、Parallelism/Sharding Strategy、Graph Capture Policy、Workspace Limit 与 Fallback Behavior。

它们不同于 Model Parameter（权重）和 Request Parameter（`temperature`、Requested Output）。Engine 会消费后两者，但不能把它们当作本层调优开关。

### 具体输入示例 {#input-example}

```text
模型包：
  entrypoint decode(token_ids[B,1], positions[B], cache_handles[B]) -> logits[B,V]
  weights = checkpoint W; B in [1,32]

计划工作：
  requests=[A,B], token_ids=[42,17], positions=[800,20], caches=[cache_A,cache_B]

编译 Artifact：
  decode_profile_1_8 for 1 <= B <= 8; target=gpu0; workspace=64 MiB

本层参数：
  tensor_parallel=2, weight_dtype=int4, kv_dtype=fp16,
  workspace_limit=1 GiB, fallback=reject
```

模型 Artifact 与计划步骤是 Handoff；`tensor_parallel=2` 与 Fallback Policy 是第 3 层参数；实际权重仍是模型状态。

## 内部抽象 {#internal-abstraction}

Engine 把输入转换成一个**已加载模型实例与执行计划**：

| 实体 | 表示的信息 |
| --- | --- |
| `ModelInstance` | Entry Point、Target Device、已加载/分片权重与 Lifecycle |
| `ExecutionPlan` | 有序 Model Region、Backend Assignment、Collective 与 Dependency |
| `TensorBinding` | Logical Value 到具体 Buffer/View、Shape、Layout、Dtype 与 Device 的映射 |
| `StateStore` | Request/Model State Handle、Ownership、物理 KV Layout 与更新规则 |
| `ArtifactVariant` | Shape/Precision Specialization、Guard、Compiled Module 与 Compatibility |
| `FallbackRoute` | Unsupported Region/Input 和替代 Backend/Error Policy |

这一抽象保留模型级身份：某个 Cache Block 属于请求 A；某个 Collective 合并一条 Projection 的两个 Shard；某个编译 Variant 只在 Shape Guard 内有效。下层可能只看到 Buffer 与 Command。

### 具体抽象示例 {#abstraction-example}

上面的输入可以变成：

```text
ModelInstance decoder-0:
  ranks = [gpu0, gpu1]
  weights = shard(checkpoint W, axis=output_channel, dtype=int4)
  variants.decode = [{guard: 1 <= B <= 8, artifact: decode_profile_1_8}]

ExecutionPlan step-103:
  bind token_ids -> input_buffer[2,1]
  bind cache rows -> {A: physical_blocks_A, B: physical_blocks_B}
  run decode shard on gpu0 and gpu1
  all_reduce(partial_projection)
  update cache mappings for A and B
  return logits rows -> {A, B}
```

这个表示比第 2 层的 Step Plan 更具体，但仍不暴露 GEMM Tile Size 或 Thread Mapping。

## 优化与决策 {#optimization-targets}

Engine 决策作用于 Loaded-model Abstraction：

| 决策 | 模型级影响 | 约束 |
| --- | --- | --- |
| Weight/KV Placement 与 Layout | Capacity、Locality 与转换成本 | Model/State Semantics 与 Device Memory |
| Quantized Artifact Selection | Weight Traffic 与 Fast Path | Accuracy 与可用 Kernel |
| Backend Partition/Dispatch | Coverage 与实际性能 | 跨 Backend Copy 与 Operator Support |
| Variant/Graph Reuse | 降低 Host/Launch Overhead | Shape Guard 与稳定 Address/Control Flow |
| Workspace/Buffer Reuse | 降低 Peak Memory 与 Allocation Cost | Lifetime 与 Concurrency |
| Tensor/Pipeline/Expert Parallel Plan | Per-device Memory 与 Critical Path | Topology、Collective 与 Load Balance |
| Fallback Route | 扩大正确性覆盖 | Performance Cliff 与可预测性 |

在示例中，`B=2` 选择 `decode_profile_1_8`；Engine 绑定两个请求 Cache，启动 Tensor-parallel Shard，然后合并 Partial Result。若 `B=12`，必须选择另一个有效 Artifact、请求编译、使用 Fallback 或拒绝；强行运行超出 Guard 的 Artifact 不是优化。

ONNX Runtime 的 Execution Provider 是 Graph Partition/Provider Assignment 的实际例子。TensorRT 把生成 Serialized Engine 的 Build Phase 与创建 Execution Context 并执行的 Runtime Phase 分开。产品可能组合多层角色，所以论述时应标明组件和版本。

## 输出契约 {#output-contract}

第 3 层沿不同边产生不同输出。

### 返回第 2 层的结果 {#serving-output}

- Per-request Logit、Sampled Token 或 Requested Tensor；
- 更新后的逻辑 State/Cache Handle 与 Sequence Position；
- Batch Row 到 Request ID 的映射；
- Completion Status、Timing/Usage Signal 与归因后的 Error。

对示例而言，结果在概念上是 `{A: (logits_A, cache_A'), B: (logits_B, cache_B')}`，即使 Logit 暂时存成一个 `[2,V]` Tensor。

### 向下或横向交付的工作 {#lower-output}

- 没有有效 Artifact 时，交给第 4 层的 Compile Request，其中含 IR、Target、Shape、Precision 与 Constraint；
- 交给第 5 层的 Executable Entry-point Call、Buffer Binding 与 Command Dependency；
- 交给第 6 层的 Operation/Collective Descriptor 与 Workspace Preference；
- Engine 自己保留的 State Update 与 Artifact/Cache Metadata。

优化后的 `ExecutionPlan` 本身通常就是输出，不必再序列化为第二种格式。[第 4 层](./4-graph-tensor-compilation-and-optimization.md)定义 Compiler I/O，[第 5 层](./5-device-runtime-and-command-submission.md)定义命令提交。

## 执行引擎与相邻层 {#adjacent-layers}

- 第 2 层决定哪些 Request/Token Step 应运行。
- 第 3 层把工作绑定到已加载模型、状态、Artifact 与设备。
- 第 4 层变换 Graph/Tensor IR，并可能返回 Compiled Variant。
- 第 5 层提交具体设备命令。
- 第 6、7 层提供 Primitive Plan 与 Implementation。

这些是逻辑角色。ONNX Runtime、OpenVINO、TensorRT、vLLM 与 SGLang 都可能打包多个角色。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失信息 | 症状 |
| --- | --- | --- |
| 只有不透明 State Pointer | Request Identity/Lifetime | Cache Corruption 或不安全复用 |
| 不检查 Guard 就选 Variant | Shape Validity Domain | 错误结果或运行失败 |
| 静默 Backend Fallback | Coverage/Route 被隐藏 | 巨大且不可预测的延迟跳变 |
| 只计算 Weight Memory | 漏掉 KV、Workspace、Temporary 与 Replica | 真实并发下 OOM |
| Parallelism 不包含 Topology | 过早抽掉 Communication Edge | 设备更多但 Critical Path 更长 |
| Output Row 未关联 Request | 丢失 Scheduler Mapping | Response/State 关联错误 |

## 评估问题 {#evaluation-questions}

- 哪些模型结构、Operator、Shape 与 Numerical Format 有 Native Path？
- 内部 Execution Plan 表示什么，何时重建？
- 哪些 Guard 选择 Compiled/Captured Variant？
- Weight、KV、Workspace 与 Temporary Buffer 如何放置和归属？
- Operator、Shape 或 Device 不支持时会怎样？
- 指定 Shape/Concurrency 下的 Prefill/Decode 时间和内存是多少？
- Parallel Execution 隐含什么 Topology Assumption？
- Output 是否对照第 1 层 Reference Semantics 验证？

## 相关层级 {#related-layers}

- 计划工作的来源：[推理服务与请求调度](./2-inference-serving-and-request-scheduling.md)
- Model Package：[模型、推理算法与统一表示](./1-model-and-inference-algorithm.md)
- Compiler：[图/张量编译与优化](./4-graph-tensor-compilation-and-optimization.md)
- 命令提交：[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [ONNX Runtime Execution Provider](https://onnxruntime.ai/docs/execution-providers/)。
- [OpenVINO 推理设备与模式](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html)。
- [TensorRT 工作原理](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)。

资料与链接检查于 2026-07-21。
