---
title: "第 3 层：推理服务与请求调度"
description: 推理服务如何把请求流转换为批次和经过调度的模型任务。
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

# 第 3 层：推理服务与请求调度 {#layer-3-inference-serving-and-request-scheduling}

## 概要 {#summary}

这一层把客户端请求流转换为经过调度的模型任务。它负责面向请求的行为，包括 API、队列、准入、取消、优先级、流式返回、批处理和请求级状态，并把张量执行委托给模型执行引擎。

它的优化单元不是孤立的一次 Forward，而是在服务目标约束下，争用有限模型、内存和设备容量的一组请求。

## 抽象边界 {#abstraction-boundary}

服务层接收带有到达时间、输入、优先级和 Deadline 的请求，为一个或多个已加载模型实例生成 Batch 或执行步骤，再把执行引擎输出转换为响应。

```text
请求流
  -> 准入与排队
  -> Batch / Token Step 形成
  -> 调用模型执行引擎
  -> 流式或完整响应
```

对于自回归模型，调度器可能区分 Prefill 与 Decode，按 Token 交错执行多个序列，并负责 KV cache Block 的生命周期或复用策略。对于通用推理，它可以形成 Dynamic Batch、保持 Sequence Affinity 或执行 Ensemble。例如，NVIDIA Triton Inference Server 记录了默认、动态批处理、序列和 Ensemble [调度器](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html)。

## 优化什么 {#optimization-targets}

| 目标 | 典型测量指标 |
| --- | --- |
| 响应速度 | 首 Token 时间（TTFT）、每输出 Token 时间（TPOT）、请求延迟 |
| 有效容量 | 满足服务等级目标（SLO）时的 Throughput 或 Goodput |
| 可预测性 | 长尾延迟百分位与 Deadline 达成率 |
| 隔离性 | 租户公平性、优先级行为和取消延迟 |
| 复用 | Prefix Cache Hit Rate 与避免的工作量 |
| 利用率 | Batch 占用率、队列深度和执行引擎空闲时间 |

这些目标彼此冲突。等待可以形成更大 Batch 并提高设备利用率，但会增加排队延迟。优先执行 Decode 可以改善 Token 间延迟，却会推迟 Prefill。Prefix Cache 可以避免计算，但会占用容量，并且只有请求分布产生 Hit 时才有效。

[vLLM/PagedAttention 论文](https://doi.org/10.1145/3600006.3613165)把 Block 化 KV 内存与服务吞吐联系起来；[SGLang 论文](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)则介绍了通过 RadixAttention 复用前缀。它们也跨越第 4 层和第 8 层，但请求和缓存策略属于本层。

## 调度决策 {#scheduling-decisions}

- 请求应被接纳、拒绝、延迟还是取消；
- 应进入哪个模型副本和队列；
- 多个请求是否能够组成一个 Batch；
- 如何交错 Prefill 与 Decode；
- 发生争用时采用哪种优先级、公平性或 Deadline 策略；
- 何时保留、淘汰或共享缓存前缀；
- 如何向用户呈现错误、重试和流式部分响应。

模型副本放置和集群自动扩缩容通常位于这一层之上，不过具体产品可能把这些控制与请求调度器打包在一起。

## 评估问题 {#evaluation-questions}

- 测试使用什么到达过程、输入长度、输出长度和并发？
- 是否分别报告 TTFT、TPOT、端到端延迟和吞吐量？
- 哪个百分位和 SLO 定义 Goodput？
- 策略在过载、取消和混合优先级下如何表现？
- Cache Hit 指标是否对应真正避免的计算或延迟？
- 衡量 Batch 收益时是否同时计入排队成本？

## 相关层级 {#related-layers}

- 上一层：[框架与模型表示](./framework-and-model-representation.md)
- 下一层：[模型执行引擎](./model-execution-engine.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [NVIDIA Triton Inference Server 调度器文档](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html)。
- Kwon 等，[《Efficient Memory Management for Large Language Model Serving with PagedAttention》](https://doi.org/10.1145/3600006.3613165)，SOSP 2023。
- Zheng 等，[《SGLang: Efficient Execution of Structured Language Model Programs》](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)，NeurIPS 2024。
