---
title: "第 1 层：模型与推理算法"
description: 定义下层推理系统必须执行的工作负载语义、状态与算法选择。
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# 第 1 层：模型与推理算法 {#layer-1-model-and-inference-algorithm}

## 概要 {#summary}

这一层定义**数学任务与模型契约**：输入输出域、要计算的函数或概率分布、模型状态与参数、推理过程，以及质量或正确性标准。它是部署软件之上的纯算法层。

第 1 层不描述 Kernel 或设备命令，而是描述“必须计算什么”。下层可以改变工作的表示和执行方式，但必须保留这份契约；如果改变了精度或质量，则必须显式说明。

## 输入 {#abstraction-boundary}

第 1 层位于本图最上方，因此它的输入不来自另一个软件层，而来自任务定义、训练好的模型和算法设计者。

### 任务语义与质量要求 {#upstream-inputs}

模型设计从以下内容开始：

- Next-token Prediction、Image Classification 或 Denoising 等任务；
- 数学输入输出域，包括有效 Shape 与 Value；
- Logit、Conditional Distribution、Label 或 Reconstructed Sample 等输出语义；
- Quality/Accuracy Metric、Evaluation Distribution 与 Acceptance Target；
- Deterministic/Stochastic Output、Stopping Rule 或允许的数学近似等语义要求。

Request Arrival Rate、Queueing、Deadline、TTFT/TPOT、Throughput、Availability 与 Fairness **不进入本层**。它们只在完整模型作为服务部署时出现，属于第 3 层。

### 模型状态与本层参数 {#layer-local-parameters}

这一层还拥有两类不同的参数：

- **模型参数和状态：** 训练权重、架构常量、循环状态定义和逻辑 KV Cache；
- **算法参数：** Sampling Temperature、Top-p 阈值、Beam Width、Speculative Decoding 策略、Diffusion Step Schedule，以及控制多次模型求值如何组合的其他选项。

模型权重是数学运算的 Operand；算法参数配置数学推理过程。两者都不应与后续 Serving Policy 或 Compiler/Runtime 调优参数混为一谈。

### 具体输入示例 {#input-example}

一个语言模型设计的第 1 层输入可以概括为：

```text
任务：
  把 Token Prefix 映射为 p(next_token | prefix)

输入输出域：
  input_ids: 长度满足 1 <= S <= context_limit 的整数序列
  output: Vocabulary V 上的概率分布

质量要求：
  在 Evaluation Suite D 上评估 Perplexity 与 Task Accuracy
  acceptance threshold = 模型设计要求 Q

模型定义与状态：
  tokenizer = Tokenizer 版本 T
  checkpoint = Decoder 权重版本 W
  architecture = 使用 Grouped-query Attention 的 Causal Decoder
  initial_state = 空的逻辑 KV Cache

算法参数：
  decoding = 使用数学定义规则 R 的自回归 Sampling
  stopping = EOS 或数学上限长度
```

Evaluation Corpus 是模型质量的证据，不是生产 Request Stream。Checkpoint 是模型状态，规则 `R` 属于推理算法；Queue Deadline、Compiler Fusion 开关和 CUDA Stream 数量都不是第 1 层输入。

## 内部抽象 {#internal-abstraction}

第 1 层把这些输入转成一个**模型加推理算法的工作负载**。有用的抽象表示包含：

| 实体 | 保留的信息 |
| --- | --- |
| Entry Point | `encode`、`prefill`、`decode`、`sample` 或 `denoise_step` 等逻辑操作 |
| Value | 数学含义、Shape Family、数值域，以及它属于 Input、Intermediate 还是 Parameter |
| State | 初始值、State-transition Rule 与跨算法步骤的可见性 |
| Dependency | Prefill 先于 Decode、Draft Verification 先于 Acceptance 等数据/控制顺序 |
| Semantic Constraint | 输出分布、精度容差、停止行为、确定性或允许的近似 |
| Computational Motif | Dense Projection、Attention、Expert Routing、Convolution、Recurrence 或其他数学子计算 |

它不一定是序列化 IR，也可能分散在论文、模型代码、Checkpoint Metadata、Tokenizer 文件和 Generation Config 中。这一抽象的目的，是在 Framework 选择编码方式前先说清工作负载。

### 具体抽象示例 {#abstraction-example}

上面的 Chat 输入可以变成下面的简化状态机：

```text
prefill(input_ids[1,S], weights, empty_state)
  -> logits[1,V], kv_state[layers, positions=0..S-1]

按 Stopping Rule 循环：
  token = sample(logits, rule=R, rng_state)
  decode(token[1,1], position, weights, kv_state)
    -> logits_next[1,V], kv_state_next
```

这个抽象明确了串行 Decode 依赖和逻辑状态转移，但没有引入 Request、Queue、物理 Cache Layout、Kernel 或 Device；这些属于部署和下层。

## 优化与决策 {#optimization-targets}

这一层的优化会改变架构，或改变调用架构的算法。它们作用于上述工作负载抽象，并受输出语义约束。

| 决策 | 数学或质量影响 | 语义义务 |
| --- | --- | --- |
| Architecture Family、Depth、Width 或 Expert Structure | 改变可表示函数族与可达到质量 | 满足任务质量目标 |
| Attention 与状态组织 | 改变模型能表达的依赖与上下文 | 保持定义的 Attention/Context Semantics |
| Sampling、Beam Search 或 Stopping Rule | 改变输出分布或选中序列 | 明确预期输出语义 |
| Speculative Decoding | 用 Draft/Target Model 重新组织求值 | 在作此声明时保持 Target Distribution |
| Early Exit、Pruning 或更少 Diffusion Step | 近似原数学过程 | 测量质量变化 |

在示例中，用 Speculative Decoding 替换普通解码，会在状态机中加入 Draft、Verify 和 Accept/Reject 步骤。[Speculative Decoding 论文](https://proceedings.mlr.press/v202/leviathan23a.html)描述了一种保持目标分布的方法；近似 Early Exit 则必须另做质量研究。

本层目标是任务质量/准确度与数学正确性。Operation Count、State Growth 与 Dependency Structure 是应暴露给下层的数学后果，但运行速度与服务 QoS 不是第 1 层优化目标。

## 输出契约 {#downward-contract}

第 1 层向第 2 层交付一个可表示的工作负载，至少应标明：

- 具名计算及其输入/输出语义；
- 模型参数、常量和逻辑循环/序列状态；
- Tensor Rank、相关 Shape Family、Dtype 和数值意图；
- 推理步骤之间的控制与状态更新依赖；
- 属于模型契约的预处理和后处理；
- 允许的近似和必须满足的输出语义。

对本例而言，交付物不能只写“一个 Transformer”，还应包含 Tokenizer 版本、Checkpoint 与架构、`prefill`/`decode` 行为、逻辑 KV 状态、Sampling/Stopping 规则和支持的序列范围。[第 2 层](./framework-and-model-representation.md#layer-input-contract)解释如何把这些事实变成显式 Source、State、Signature、Constraint 与 IR。

这个输出有意排除 Request Arrival Distribution、Queue Policy、Deadline、TTFT/TPOT Target 与 Availability Objective。模型可表示、可调用之后，它们才通过独立部署契约进入[第 3 层](./inference-serving-and-request-scheduling.md)。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失的区分 | 后果 |
| --- | --- | --- |
| 把 `forward()` 当作完整工作负载 | Generation Loop、Sampling 或 Stopping 仍然隐式 | 下层只优化一次调用，无法复现应用行为 |
| 混淆模型参数与数学输入 | 未分开函数中的角色 | 错误 Signature 与 State Binding |
| 隐藏状态 | 算法缺少循环或 Cache Transition | 被表示的计算不完整 |
| 把近似称为语义保持 | 省略质量约束 | 加速静默改变结果 |
| 把服务 QoS 写进模型语义 | 混淆部署与数学 | Model Artifact 错误拥有 Deadline/Queue Behavior |
| 省略数学输入域 | 只暴露一个样例值 | 被表示函数的 Validity Domain 不清 |

## 评估问题 {#evaluation-questions}

- 定义了什么数学任务、输入输出域与质量 Metric？
- 哪些值是 Model Parameter、Mathematical Input、Intermediate、State 与 Algorithm Parameter？
- 推理算法定义怎样的 State Transition 与 Output Distribution？
- 数学定义域中哪些维度与控制路径会变化？
- 哪些依赖仍然串行？
- 每项优化保持语义，还是需要质量测量？
- 不依赖任何 Service SLO，下层必须支持怎样的 Operation Count、State Growth 与 Communication Motif？

单个架构的规范描述属于[模型架构](../models/index.md)，特定工作负载比较属于[跨层分析](../analyses/index.md)。

## 相关层级 {#related-layers}

- 下一层：[框架与模型表示](./framework-and-model-representation.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- Vaswani 等，[《Attention Is All You Need》](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)，NeurIPS 2017。
- Dosovitskiy 等，[《An Image is Worth 16x16 Words》](https://arxiv.org/abs/2010.11929)，ICLR 2021。
- Fedus、Zoph 与 Shazeer，[《Switch Transformers》](https://jmlr.org/papers/v23/21-0998.html)，JMLR 2022。
- Leviathan、Kalman 与 Matias，[《Fast Inference from Transformers via Speculative Decoding》](https://proceedings.mlr.press/v202/leviathan23a.html)，ICML 2023。

资料与链接检查于 2026-07-21。
