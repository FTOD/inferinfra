---
title: "第 2 层：推理服务与请求调度"
description: 推理服务如何把请求流与可调用模型契约转成计划执行的模型工作。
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

# 第 2 层：推理服务与请求调度 {#layer-3-inference-serving-and-request-scheduling}

## 概要 {#summary}

这一层把客户端请求工作负载转成模型执行工作。它负责 Admission、Queue、Cancellation、Priority、Streaming、Batching 与请求状态生命周期，把 Tensor 执行委托给第 3 层。

服务部署会引入数学模型中不存在的目标：Arrival/Concurrency Assumption、Latency/Goodput Target、Availability、Fairness 与 Overload Behavior。第 2 层是这些 QoS Requirement 首次成为优化约束的地方。

它的优化单位是不断变化、争用有限模型、内存和设备容量的一组请求。只有当 Scheduler 能把一次快速 Forward 转成可接受的端到端延迟和 Goodput 时，这个局部速度才有意义。

## 输入 {#abstraction-boundary}

第 2 层把四种外部交付与服务策略组合起来。只有 Model Package 来自第 1 层；部署要求与实时流量是独立信息。

### 上游与外部输入 {#upstream-inputs}

- **部署与 QoS 契约：** 预期 Arrival/Concurrency 与 Request-size Distribution；TTFT、TPOT、端到端/Tail Latency、Goodput、Availability、Fairness、Isolation 和 Overload Objective。
- **请求流：** Arrival Time、Model/Entry Point、Payload/Tensor、Request ID、Priority/Deadline、Generation Parameter、Cancellation State 和 Response Mode。
- **可调用模型契约：** 输入输出 Signature、支持的 Shape Domain、State Ownership 和 `prefill`/`decode` 等入口。它来自[第 1 层](./1-model-and-inference-algorithm.md#callable-contract)。
- **执行容量与反馈：** 可用 Model Instance、Memory/Cache Capacity、可接受 Batch Shape，以及第 3 层的 Completion、Error 和 Output Tensor。

服务层不应从不透明文件名猜测 Tokenizer、Cache Ownership 或输出含义；这些必须属于版本化的模型或预处理契约。反过来，服务层也不能把 Queue Deadline 或 SLO 写回模型的数学语义。

### 本层参数 {#layer-local-parameters}

常见控制包括最大 Queue Delay、最大 Batch/Token Budget、Admission Limit、Priority/Fairness Policy、Prefill-vs-Decode Policy、Cache Retention/Eviction、Timeout、Retry 与 Streaming 配置。它们是调度参数，不是模型权重或 Compiler Flag。

### 具体输入示例 {#input-example}

```text
可调用模型：
  prefill(input_ids[B,S], cache_handles[B]) -> logits[B,V], cache_handles_next[B]
  decode(input_ids[B,1], cache_handles[B])   -> logits[B,V], cache_handles_next[B]
  accepted batch domain: 1 <= B <= 32

部署/QoS 契约：
  traffic = Arrival、Prompt Length 与 Output Length 的分布
  objectives = {p99_TTFT <= T_first, p99_TPOT <= T_token,
                goodput >= G, overload_behavior=reject_or_defer}

request A @ 0.0 ms:
  prompt_tokens=800, max_new_tokens=64, priority=normal, stream=true
request B @ 0.3 ms:
  prompt_tokens=20,  max_new_tokens=32, priority=high,   stream=true

Engine Capacity：
  replica-0 ready; max_scheduled_tokens=2048

本层策略：
  max_batch_tokens=2048, max_wait=2 ms, decode_priority=true
```

QoS Contract 定义部署是否成功；两个请求是实时 Runtime Data；Callable Signature 是模型交付物；Capacity 由 Engine 报告。`max_batch_tokens` 与 `decode_priority` 是第 2 层为了追求 QoS 目标而选择的 Policy。

## 内部抽象 {#internal-abstraction}

Scheduler 把输入转换成一个**请求状态与可调度工作模型**：

| 实体 | 表示的信息 |
| --- | --- |
| `RequestState` | Identity、Arrival/Deadline、Input、Phase、Generated Token、Priority、Cancellation 和 Response Channel |
| `Queue` | Eligible Request 与排序策略 |
| `SequenceState` | Prefill/Decode Position、Stopping State 和对前一个 Token Result 的依赖 |
| `CacheRecord` | 逻辑 Prefix/KV Ownership、Size、Sharing、Residency 和 Eviction Eligibility |
| `ModelInstance` | Availability、接受的 Work Shape 与 Capacity |
| `BatchPlan`/`StepPlan` | 选中的请求/序列、Phase、Token Count、Tensor Packing Map 与目标 Instance |

该抽象回答“谁接下来运行、携带什么状态”。物理 Kernel Tiling 和 Stream/Event Dependency 属于下层。

### 具体抽象示例 {#abstraction-example}

A 完成 Prefill 且 B 到达后，简化状态可以是：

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

这个记录可以表达 Continuous/Chunked Scheduling，却不决定 Engine 如何存储 KV Block 或启动 Attention。

## 优化与决策 {#optimization-targets}

第 2 层优化把 Eligible Request Set 变换成连续的 Step Plan，并管理请求资源：

| 决策 | 目标 | 主要约束 |
| --- | --- | --- |
| Admission 与 Backpressure | 避免过载和无效排队 | Capacity 与服务策略 |
| Dynamic/Continuous Batching | 增加每步有效设备工作 | Queue Delay 和兼容 Shape/State |
| Prefill/Decode Interleaving | 平衡首 Token 时间（TTFT）与每输出 Token 时间（TPOT） | Decode 串行依赖 |
| Priority 与 Fairness | 满足差异化目标且避免 Starvation | Tenant/Request Policy |
| Prefix/KV Reuse 与 Eviction | 避免重复计算并保留容量 | Cache Correctness、Ownership 与 Hit Distribution |
| Replica Selection | 降低排队并改善 Locality | Model Availability 与 State Affinity |

对示例而言，Strict Decode Priority 会先运行 A 的下一 Token；如果 Engine 支持，也可以把 A 的 Decode 与 B 的 20-Token Prefill 组成 Mixed Step。等待更多工作可能提高 Utilization，但会消耗 `max_wait` 延迟预算。决策取决于 TTFT/TPOT 与 SLO，而非 Batch Size 本身。

NVIDIA Triton 文档说明 Dynamic Batcher 可在配置时间内等待更多请求形成 Batch，Sequence Scheduler 则处理有状态请求序列。vLLM/PagedAttention 与 SGLang 论文把 KV/Prefix Memory Management 和请求调度联系起来。它们是该抽象的产品案例，并非通用策略。

## 输出契约 {#output-contract}

第 2 层产生两类输出。

### 交给执行引擎的工作 {#engine-work-output}

每一步应标明：

- 目标 Model Instance 与 Entry Point；
- Request/Sequence ID 和 Phase（`prefill`、`decode` 或普通 Forward）；
- Batched/Packed Input 及其到请求的映射；
- Position、Mask、逻辑 State/Cache Handle 与更新顺序；
- 此步骤所需的逐请求算法参数；
- Completion、Cancellation 与 Error Hook。

上面的 `StepPlan` 可以成为：

```text
execute_step(replica-0, {
  decode:  [{request: A, token: a_last, position: 800, cache: A.cache}],
  prefill: [{request: B, tokens: b[0:20], cache: allocate(B)}]
})
```

Engine 需要请求身份与状态绑定，不需要 Scheduler 的完整 Queue 或 Fairness History。

### 交给客户端的响应 {#client-output}

完成后的 Engine Output 被拆回 Token/Tensor、Finish Reason、Usage Metadata、Streaming Event 或 Terminal Error。即使 Tensor Value 来自第 3 层，响应顺序和 Cancellation Semantics 仍由第 2 层负责。

## 两种调度决策 {#scheduling-decisions}

第 5 层也使用“调度”一词。第 2 层按 SLO 与请求状态选择 Request/Token Step；第 5 层按 Buffer Dependency 与 Device Stream 排列 Copy、Kernel 和 Collective。详见[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md#two-meanings-of-scheduling)。

## 常见失败模式 {#common-failure-modes}

| 问题 | 抽象错误 | 症状 |
| --- | --- | --- |
| 只最大化 Batch Size | 目标中没有 Queue Time | Throughput 提高但 Tail Latency 恶化 |
| 丢失 Request-to-row Mapping | 把 Batch 当成匿名 Tensor | Output/State 更新发给错误请求 |
| 隐藏 Cache Ownership | Cache 只是一根 Device Pointer | 不安全共享、泄漏或错误 Eviction |
| 混合不兼容 Phase/Shape | 忽略 Engine Capability Contract | 拒绝、Padding 浪费或 Fallback |
| 只测 Cache Hit Count | 未表示避免的工作 | Hit Rate 高但延迟收益很小 |
| 把 Cancellation 只当 API 事件 | 未更新 In-flight State 与 Queued Work | 浪费计算或发送过期输出 |

## 评估问题 {#evaluation-questions}

- 测试使用怎样的 Arrival Process、Input/Output Length 与 Concurrency？
- 哪些字段属于 Request，哪些属于本层 Policy？
- `BatchPlan` 或 `StepPlan` 具体包含什么？
- 是否分别报告 TTFT、TPOT、端到端延迟、Throughput 和 SLO Goodput？
- Overload、Cancellation、Mixed Priority 与 Starvation 如何表现？
- Cache Reuse 是否对应实际避免的计算和延迟？
- 是否把 Batching 收益与 Queueing Cost 一起报告？

## 相关层级 {#related-layers}

- 模型契约：[模型、推理算法与统一表示](./1-model-and-inference-algorithm.md)
- 执行计划工作的组件：[模型执行引擎](./3-model-execution-engine.md)
- Device Scheduling 区别：[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [NVIDIA Triton Inference Server：Batcher](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html)。
- Kwon 等，[《Efficient Memory Management for Large Language Model Serving with PagedAttention》](https://doi.org/10.1145/3600006.3613165)，SOSP 2023。
- Zheng 等，[《SGLang: Efficient Execution of Structured Language Model Programs》](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)，NeurIPS 2024。

资料与链接检查于 2026-07-21。
