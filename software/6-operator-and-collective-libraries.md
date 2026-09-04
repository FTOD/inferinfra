---
title: "第 6 层：算子与集合通信库"
description: Operation Descriptor 与 Preference 如何成为可复用的计算或通信执行计划。
tags:
  - software
  - inference-stack
  - operator-library
  - collective-communication
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 7
slug: /software/operator-and-collective-libraries/
---

# 第 6 层：算子与集合通信库 {#layer-7-operator-and-collective-libraries}

## 概要 {#summary}

这一层通过稳定的 Operation-level API 暴露可复用的计算与通信 Primitive。Caller 描述“需要什么 Primitive”，Library 验证 Descriptor，并针对 Device 以及 Collective 的 Communicator/Topology 选择、配置或生成具体实现。

边界的关键是委托实现选择。Caller 可以请求 GEMM、Convolution、Attention、Normalization、All-reduce 或 All-gather，而不必拥有所有设备专用 Kernel。

## 输入 {#abstraction-boundary}

Library 并不只是“位于 Runtime 下方”。Compiler 或 Execution Engine 通常构造 Library Request，而 Library 再使用第 5 层把选中的实现入队。

### 上游输入 {#upstream-inputs}

Compute Primitive Request 通常包含 Operation Kind/Semantics、Tensor Shape/Stride/Layout/Dtype、Scalar Coefficient 或 Epilogue、Input/Output Buffer、Device/Stream Handle 和 Workspace Pointer。

Collective Request 还包含 Communicator/Rank、Send/Receive Buffer、Element Count/Type、Reduction Operation、按需 Root 与 Submission Stream。这些字段定义哪个 Rank 拥有哪个 Slice 等语义，不是可省略的性能 Hint。

### 本层参数 {#layer-local-parameters}

Library-specific 控制包括 Heuristic Mode、Algorithm/Engine Choice、Workspace Limit、Determinism/Numerical Preference、Autotuning Budget、Cached Plan、Channel/Chunk Parameter、Transport Policy，以及允许的 Preprocessing/Weight Packing。

Caller 的 Input Tensor 是 Runtime Data；Constant Weight 的 Transformed Copy 可能成为 Library-owned Cache State；Workspace Limit 与 Heuristic Mode 是第 6 层优化参数。

### 具体输入示例 {#input-example}

```text
operation request:
  D = GELU(A @ B + bias)
  A: f16[4,128], row-major, device_ptr=a
  B: f16[128,256], packed_weight, device_ptr=b
  bias: f16[256], D: f16[4,256]
  compute_type=f32_accumulate, stream=s0

本层 Preference：
  workspace_limit=64 MiB
  deterministic=true
  allow_jit=false
  plan_cache_key=(device, shapes, layouts, dtypes, epilogue)
```

Tensor Descriptor 与 Epilogue 来自 Caller 的计算；Workspace、Determinism 与 Search/Cache Policy 控制本层。

对于 Tensor-parallel Projection，另一个 Collective Input 可以是 `all_reduce(sum, f16[4,256], communicator=tp_group, stream=s0)`。

## 内部抽象 {#internal-abstraction}

Library 把请求转换成**经过验证的 Problem Descriptor 与 Execution Plan**：

| 实体 | 表示的信息 |
| --- | --- |
| Operation Graph/Primitive Descriptor | 数学操作、Attribute、Tensor Descriptor 与 Dependency |
| Communicator/Collective Descriptor | Rank Set、Operation、Count/Type、Root 与 Buffer Placement |
| Candidate Implementation | Support Condition、Engine/Kernel Family、Tunable Knob 与 Numerical Behavior |
| Execution Plan | Selected Candidate、Packed Operand、Workspace、Launch Sequence 与 Compatibility Key |
| Handle/Context | Device/Runtime Association、Stream、Cache 与 Library State |

Descriptor 把 Operation Semantics 与 Implementation 分开。例如，cuDNN Graph API 独立表示 Operation Graph 和 Candidate Engine/Engine Configuration，再由 Heuristic 或 Autotuning 选择 Execution Plan；oneDNN 也区分 Primitive Descriptor 与 Primitive Execution。

### 具体抽象示例 {#abstraction-example}

```text
ProblemDescriptor gemm_gelu_42:
  M=4, N=256, K=128
  layouts=(row_major, packed_B_v3, row_major)
  types=(f16, f16, f16), accumulation=f32
  epilogue=bias+gelu

candidates:
  plan_17 {workspace=48 MiB, deterministic=true,  jit=false}
  plan_23 {workspace=96 MiB, deterministic=true,  jit=false}  # 超出空间限制
  plan_31 {workspace=8 MiB,  deterministic=false, jit=true}   # 不符合策略

selected ExecutionPlan:
  plan_17, packed_weight=B_pack, workspace=48 MiB
```

Plan 内部可能是一个 Fused Kernel，也可能是多个 Launch。Caller 依赖 Descriptor Semantics 与 Plan Requirement，而非其私有 Tile Schedule。

## 优化与决策 {#optimization-targets}

| 决策 | 优化目标 | 约束 |
| --- | --- | --- |
| Candidate Filtering/Dispatch | 在支持 Shape/Type 时降低 Primitive Latency | Correctness、Workspace、Determinism |
| Heuristic Selection/Autotuning | 为具体 Problem 找到更优 Plan | Search Cost 与 Cache Validity |
| Weight Packing/Preprocessing | 改善可复用的 Device Access | Packing Time、额外 Storage、Weight Lifetime |
| Epilogue/Small-graph Fusion | 避免 Intermediate 与 Launch | Supported Pattern 与 Numerical Behavior |
| Workspace Trade-off | 允许更快 Algorithm | Deployment Memory Budget 与 Concurrency |
| Collective Algorithm/Chunk/Channel | 降低通信 Critical Path | Message Size、Rank Count、Topology、Contention |
| Transport/Topology Selection | 使用合适 Local/Remote Path | Reachability 与 Registration Requirement |

对示例而言，策略过滤后选择 Plan 17。它的 Latency 不是全部成本：Engine 还要摊销 Weight Packing，并为允许的并发执行预留 48 MiB Workspace。若局部更快的 Plan 强迫上游转换 Layout，端到端仍可能更慢。

## 输出契约 {#output-contract}

Plan Creation 会返回或缓存：

- Plan/Primitive Handle 与它支持的准确 Descriptor Domain；
- 所需 Packed Operand 或 Preprocessing Artifact；
- Workspace Size/Alignment 与 Concurrency/Lifetime Rule；
- API 暴露的 Numerical、Determinism、JIT 与 Compatibility Property；
- Library 通过第 5 层提交的 Launch/Communication Sequence。

Plan Execution 产生 Output Buffer 与 Runtime Completion/Error State。GEMM 示例中，只有 `s0` 上的工作完成后 `D` 才有效；All-reduce 则在 Collective 完成后，让所有参与 Rank 的 Receive Buffer 具有该 Collective 定义的结果。

优化后的 Execution Plan 通常直接就是输出；Library 不必暴露 Kernel-level IR。

## Library 与 Kernel 的边界 {#library-versus-kernel}

这是一条 Interface Boundary，而不一定是 Binary Boundary。Library 内含或生成 Kernel；当 Caller 看到稳定的 Operation/Collective Contract，并把实现选择委托出去时，它属于本层。

当问题转向 Tile、Thread Mapping、Register、Shared Memory、Instruction 与 Synchronization 等具体 Parallel Program 时，就进入第 7 层。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失信息 | 症状 |
| --- | --- | --- |
| Descriptor 漏掉真实 Stride/Layout | 只按 Logical Shape Dispatch | 错误结果或隐藏 Reorder |
| Benchmark 漏掉 Packing/Workspace Setup | 未分类 Persistent/One-time Cost | Plan 选择误导 |
| Plan Cache Key 不完整 | Device、Version、Epilogue 或 Shape 不同 | 不支持或慢速复用 |
| Fast Plan 违反 Numerical Policy | 忽略 Candidate Note/Preference | Nondeterminism 或 Accuracy Regression |
| Collective 缺少精确 Rank/Count Contract | Buffer Partition Semantics 不清 | Hang 或 Memory Corruption |
| 隔离优化 Primitive | 漏掉相邻 Conversion/Overlap | 端到端无收益 |

## 评估问题 {#evaluation-questions}

- 进入 Library 的确切 Operation/Collective Descriptor 是什么？
- 哪些字段是语义，哪些是本层 Preference？
- Candidate 如何表示、过滤、调优和缓存？
- 支持哪些 Shape、Stride、Layout、Dtype、Epilogue 与 Device？
- 需要多少 Workspace、Packing、Initialization 与 JIT Cost？
- Plan 是否暴露 Determinism 与 Numerical Behavior？
- Collective 实际使用哪种 Topology 与 Transport？
- 端到端结果是否包含 Conversion、Packing 与 Synchronization？

## 相关层级 {#related-layers}

- Caller：[模型执行引擎](./3-model-execution-engine.md)与[图/张量编译](./4-graph-tensor-compilation-and-optimization.md)
- 提交机制：[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md)
- Implementation：[设备 Kernel 与算子实现](./7-device-kernels-and-operator-implementations.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [NVIDIA cuBLAS 文档](https://docs.nvidia.com/cuda/cublas/index.html)。
- [NVIDIA cuDNN Graph API](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)。
- [oneDNN 基本概念](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)。
- [NVIDIA NCCL 文档](https://docs.nvidia.com/deeplearning/nccl/user-guide/)。

资料与链接检查于 2026-07-21。
