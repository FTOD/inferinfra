---
title: "第 5 层：设备 Runtime 与命令提交"
description: 可执行计划与 Buffer Binding 如何成为有序的异步设备工作。
tags:
  - software
  - inference-stack
  - device-runtime
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 6
slug: /software/device-runtime-and-command-submission/
---

# 第 5 层：设备 Runtime 与命令提交 {#layer-6-device-runtime-and-command-submission}

## 概要 {#summary}

这一层通过 Context、Module、Memory Object、Stream/Queue、Event、Copy、Kernel Launch 和 Synchronization 暴露设备。它把 Executable Plan 转成有序异步工作，无须知道这些工作实现的是 Attention 还是一次 LLM Decode。

Runtime 是模型感知 Host Software 与 Device Driver、Firmware、Hardware Scheduler 之间的控制和资源边界。

## 输入 {#abstraction-boundary}

### 上游输入 {#upstream-inputs}

Runtime 从 Execution Engine、Compiler-generated Host Stub 或 Operator/Collective Library 接收：

- Executable Module 或 Kernel/Library Handle；
- 具体 Buffer Binding、Size、Alignment 与 Memory-space Requirement；
- Allocation、Copy、Kernel、Collective 与 Callback 的 Dependency Graph；
- Launch Dimension 与 Argument；
- Device/Topology Selection 与 Completion/Error Requirement。

Runtime 看见的是 Buffer 和 Command Dependency，通常不需要知道“请求 A”“GELU”或“下一 Token”的含义。

### 本层参数 {#layer-local-parameters}

Runtime 控制包括 Device/Context Selection、Stream Pool/Priority、Memory-pool Policy、Graph/Command Capture Mode、Host-memory Type、Event Strategy、Module Cache、Synchronization Policy 与 Error-handling Mode。

它们不同于 Compiler Profile 和 Kernel Tile Size。Compiler 可以产生 Command Graph，但 Runtime 拥有实际用于提交的 Context、Queue、Event 与 Allocation Handle。

### 具体输入示例 {#input-example}

```text
可执行工作：
  copy_h2d(input_host -> input_dev, 4 KiB)
  launch(k_projection, grid=G1, args=[input_dev, weight_dev, hidden_dev])
  launch(k_reduce,     grid=G2, args=[hidden_dev, output_dev])
  copy_d2h(output_dev -> output_host, 1 KiB)

依赖：
  H2D -> projection -> reduce -> D2H -> completion(step-103)

本层参数：
  device=gpu0, compute_streams=2, copy_streams=1,
  memory_pool=pool0, capture_repeated_decode=true
```

Kernel Handle 和 Buffer Requirement 是上游 Artifact；Stream Count、Pool Choice 与 Capture Policy 是第 5 层参数。

## 内部抽象 {#internal-abstraction}

Runtime 把工作转换成**资源表与 Command DAG**：

| 实体 | 表示的信息 |
| --- | --- |
| Device/Context | Address Space、Loaded Module、Ownership 与 Target Device |
| Allocation/Buffer Handle | Address、Size、Memory Kind、Lifetime 与 Visibility |
| Stream/Queue | FIFO Submission Order、Priority 与 Device Association |
| Event/Fence | Completion State 与 Cross-stream/Host Dependency |
| Command Node | Copy、Kernel、Collective、Allocation、Callback 或 Wait 及其 Argument |
| Captured Graph | 可复用 Command Topology 与 Parameter Rebinding Rule |

合法并发由 Dependency 决定，而不只是 Source Order。单个 Stream 内 Command 有序；不同 Stream 的工作只有在设备能力和依赖允许时才能重叠。

### 具体抽象示例 {#abstraction-example}

输入可以 Lower 成：

```text
S_copy:    memcpy_async(input_host, input_dev); record(E_input)
S_compute: wait(E_input)
S_compute: launch(k_projection, input_dev, weight_dev, hidden_dev)
S_compute: launch(k_reduce, hidden_dev, output_dev); record(E_output)
S_copy:    wait(E_output)
S_copy:    memcpy_async(output_dev, output_host); record(E_done)
host:      on(E_done, complete(step-103))
```

该抽象暴露 Copy 和 Compute 两个潜在重叠域，同时保留 Projection 不能早于自身 H2D 的数据依赖。

## 优化与决策 {#optimization-targets}

| Runtime 决策 | 目标 | 正确性约束 |
| --- | --- | --- |
| 复用 Allocation/Memory Pool | 降低分配延迟与 Fragmentation | Buffer Lifetime 与 Isolation |
| 把 Command 分配给 Stream | 暴露 Copy/Compute 或独立 Kernel Overlap | Data/Resource Dependency |
| 用 Event 替代 Host Synchronization | 保持异步提交 | Completion Visibility 与 Error Propagation |
| Capture/Replay Command Graph | 降低重复提交开销 | 稳定 Topology 与合法 Rebinding |
| 复用 Context/Module | 避免初始化与 Module Load 成本 | Device/Process Lifetime |
| Pin/Map/Prefetch Memory | 改善选定 Data Path | Capacity、Access Pattern 与平台支持 |
| 合并 Command Submission | 降低 Host Overhead | 可用 Concurrency 与 Latency |

对示例而言，独立 Copy/Compute Stream 可以把本请求的 D2H 与另一份独立工作重叠，但不能让 `projection` 越过自己的 H2D 依赖。Capture 重复 Decode Command Topology 能避免反复构造提交结构，前提是 Buffer Address/Parameter 可以合法 Rebind。

CUDA 在该边界提供 Runtime 与 Driver API；HIP 提供类似的 Device、Memory、Stream、Event、Launch 与 Synchronization 功能。确切的 Implicit Synchronization 与 Graph Capture 规则依 API 和版本变化，具体部署时必须核查。

## 输出契约 {#output-contract}

优化后的 Command DAG 通常就是 Runtime 输出。提交会产生：

- 进入 Device Queue 的有序 Command，以及具体 Module、Buffer 与 Launch Binding；
- 向 Engine/Library 暴露完成状态的 Event/Fence 或 Callback；
- 在声明的 Completion 后才有效的 Output Buffer；
- API 能提供的、关联到 Context/Stream/Command 的异步 Error/Status；
- 为后续工作保留的 Captured Graph 与 Allocation/Module Handle。

在示例中，Submission 返回并不意味着第 3 层已经能读取 `output_host`；它拿到的是一个 Event/Future，契约说明 Buffer 何时有效。混淆 Enqueue Completion 与 Device Completion 会制造 Race。

## 两种调度 {#two-meanings-of-scheduling}

| 服务 Scheduler（第 2 层） | 设备 Runtime（第 5 层） |
| --- | --- |
| 选择 Request、Sequence 或 Token Step | 排列 Copy、Kernel 与 Collective |
| 推理 SLO、Priority 与 Fairness | 推理 Dependency、Queue 与 Event |
| 拥有请求级生命周期 | 拥有 Command/Buffer Completion |

Driver、Firmware 与 Hardware 会进一步把提交工作映射到物理引擎。第 5 层可以暴露 Work 与 Priority，却不能完全决定物理 Schedule。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失的抽象事实 | 症状 |
| --- | --- | --- |
| 热路径中的 Host-wide Synchronization | 实际只需局部 Dependency | 失去 Overlap、Latency Spike |
| 过早复用 Buffer | Lifetime 未绑定 Completion Event | 非确定性数据破坏 |
| 假设 Stream 更多就更并行 | 忽略 Resource/Dependency Constraint | 无加速或额外开销 |
| Capture 不稳定工作 | Address、Shape 或 Topology 改变 | Capture Failure 或无效 Replay |
| 把 Pageable/Pinned/Mapped Memory 当成一样 | 缺少 Memory Kind | 意外 Blocking 或 Transfer Cost |
| 只检查同步返回值 | 忽略 Asynchronous Error Model | Failure 在不相关的后续调用出现 |

## 评估问题 {#evaluation-questions}

- 进入 Runtime 的确切 Command/Dependency 形式是什么？
- 哪些设置属于 Runtime，而不是 Compiler 或 Kernel？
- Host 在 Allocation、Submission、Synchronization 与 Waiting 上花多少时间？
- Timeline 上哪些 Transfer 与 Kernel 真正重叠？
- Context、Module、Graph 与 Allocation 是否安全复用？
- 哪里引入了 Implicit Synchronization？
- Completion 与 Asynchronous Error 如何归因？
- Command Granularity 是否匹配硬件并发能力？

## 相关层级 {#related-layers}

- Command Plan 来源：[模型执行引擎](./3-model-execution-engine.md)与[图/张量编译](./4-graph-tensor-compilation-and-optimization.md)
- Library Caller/Callee：[Operator 与集合通信库](./6-operator-and-collective-libraries.md)
- 具体程序：[设备 Kernel 与算子实现](./7-device-kernels-and-operator-implementations.md)
- 请求调度：[推理服务与请求调度](./2-inference-serving-and-request-scheduling.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [CUDA Runtime API：Driver API 与 Runtime API 的区别](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html)。
- [CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/)。
- [HIP 编程模型](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)。
- [HIP Memory Management](https://rocm.docs.amd.com/projects/HIP/en/latest/how-to/hip_runtime_api/memory_management.html)。
- [AscendCL 应用开发概览](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)。

资料与链接检查于 2026-07-21。
