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

它的输出不是设备可执行程序，而是一份**可运行的模型推理参考定义**：由 Framework 层的模型代码，以及复现预期行为所需的权重、状态、预处理/后处理、推理控制代码与约束共同组成。

一种常见的 PyTorch + Hugging Face Transformers 实现如下：

| 定义的组成部分 | 典型表示 | 所定义的信息 |
| --- | --- | --- |
| 模型计算 | 一个 [`torch.nn.Module`](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html)，其 `forward()` 使用 Tensor Operation 与 Submodule | Input、Weight 与先前 State 如何产生 Logit 和更新后的 State |
| 模型拥有的数据 | `state_dict()` 中的具名 Parameter/Persistent Buffer，加上 Model Configuration | 哪些 Tensor/Constant 属于模型，以及由什么架构解释它们 |
| 单步接口与逻辑状态 | `forward(input_ids, past_key_values=..., use_cache=True)` 返回带 `logits` 和 `past_key_values` 的 [`CausalLMOutputWithPast`](https://huggingface.co/docs/transformers/main_classes/output#transformers.CausalLMOutputWithPast) | 一次模型求值的含义，以及传给下一次求值的状态 |
| 预处理与后处理 | 带版本的 Tokenizer 及其 `encode`/`decode` 行为 | 文本如何映射为 Token ID，生成的 ID 如何还原为文本 |
| 推理控制器 | Transformers [`GenerationMixin.generate()`](https://huggingface.co/docs/transformers/main_classes/text_generation) 与 `GenerationConfig`，或作者编写的等价代码 | Sampling/Search、Stopping、Cache 使用，以及多次模型求值如何组成生成序列 |

这里不要求使用某一个 API。JAX 或 TensorFlow 程序可以用不同函数和状态容器表达同样的信息。“可运行的参考定义”表示这些代码与数据能够在源 Framework 中被实际调用，并且足以作为行为基准。它此时还不是 Portable Graph、Compiler IR、Kernel 或 Hardware Binary；这些表示从第 2 层及更低层开始构造。

使用 Framework API 并不意味着模型语义被移到了第 2 层。`forward()` 的函数体与契约承载第 1 层定义；当 Framework 把这段程序作为对象进行 Capture、Type、Functionalization、Serialization 或翻译成另一种表示时，才进入第 2 层。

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

### 模型拥有的参数与状态 {#model-owned-state}

选定或训练完成的模型提供：

- 训练得到的模型参数，例如权重；
- 架构常量，以及 Tokenizer 或 Vocabulary 定义；
- 持久、循环或请求级逻辑状态的定义，例如 KV Cache 及其数学更新规则。

这些信息是被表示工作负载的数学 Operand 或状态，不是用于优化本层如何理解工作负载的调优参数。

### 推理算法定义与调用参数 {#layer-local-parameters}

模型或算法作者需要定义一次或多次模型求值如何组成推理过程，包括 Sampling/Search、Stopping、状态初始化，以及各 Entry Point 的调用顺序。作者还要定义算法参数的 Schema、含义、有效范围与默认值。

固定的 Diffusion Schedule 等值可能属于算法定义；Temperature、Top-p、Beam Width 或最大输出长度则可能由每次调用提供。即使第 3 层通过 Request 传递具体值，它们的数学含义仍由第 1 层定义。它们不能与 Queue Policy 或 Compiler/Runtime 调优参数混为一谈。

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

算法定义：
  decoding = 使用指定规则 R 的自回归 Sampling
  stopping = EOS 或 max_new_tokens

调用参数：
  temperature: (0, +inf) 范围内的浮点数
  top_p: (0, 1] 范围内的浮点数
  max_new_tokens: [0, generation_limit] 范围内的整数
```

Evaluation Corpus 是模型质量的证据，不是生产 Request Stream。Checkpoint 是模型状态；规则 `R` 以及 `temperature`、`top_p`、`max_new_tokens` 的含义属于推理算法，它们在一次调用中的具体值可以稍后随 Request 到达。Queue Deadline、Compiler Fusion 开关和 CUDA Stream 数量都不是第 1 层输入。

## 内部抽象 {#internal-abstraction}

第 1 层把这些输入转成**模型程序加推理控制程序**。模型作者在这一表示上进行推理：

| 实体 | 保留的信息 |
| --- | --- |
| 预处理与后处理程序 | 外部输入如何成为模型值，模型值如何成为用户可见结果 |
| 模型计算 | Embedding、Attention、Expert Routing、Recurrence 与 Output Projection 等架构运算 |
| 具名 Entry Point | `prefill`、`decode`、`encode`、`sample` 或 `denoise_step` 等可调用单元，以及参数和结果的含义 |
| 模型参数 | 具名权重/常量，以及它们的数学角色、Shape 与数值域 |
| 逻辑状态 | 初始值、所有权、State-transition Rule 与跨调用可见性 |
| 推理控制器 | 调用模型 Entry Point、Sampling/Search 与 Stopping Logic 的循环或状态机 |
| 语义约束 | 有效输入域、输出分布、确定性、质量容差与允许的近似 |

### 模型作者必须定义什么 {#author-definition}

对于 Decoder Language Model，一份最低限度完整的定义需要回答：

1. 文本与 Token 如何双向转换？
2. 什么计算把 Token ID、Position、Weight 与先前状态变成 Logit 和更新后的状态？
3. 逻辑状态具有怎样的结构和初始值？
4. 存在哪些 Callable Entry Point？每个参数和结果分别表示什么？
5. Logit 如何变成下一个 Token？
6. 哪个循环负责调用 `prefill`、`sample` 与 `decode`？它在什么条件下停止？
7. 哪些值可以随调用变化？它们的定义域与语义是什么？
8. 哪些输出行为是精确、随机或近似的？哪些行为受质量标准约束？

答案可以分散在 Source File、Checkpoint、Tokenizer Data 与 Configuration 中，但仅仅把架构命名为“Transformer”无法补回缺失的信息。

### 具体抽象示例 {#abstraction-example}

下面是一个小而完整的、与具体 Framework 无关的第 1 层伪代码程序。`decoder_block` 等 Helper Function 仍须在模型 Source 中给出数学定义；它们不会被委托给 Serving Scheduler 或 Kernel Library。

```python
record GenerationConfig:
    temperature: float       # 有效域：> 0
    top_p: float             # 有效域：0 < top_p <= 1
    max_new_tokens: int      # 有效域：0..generation_limit

record LayerKV:
    keys: Tensor
    values: Tensor

record KVState:
    length: int
    per_layer: list[LayerKV]

record StepResult:
    logits: Tensor["V"]
    state: KVState

record GenerateResult:
    token_ids: list[int]
    text: str
    finish_reason: "eos" | "length"

def model_step(token_ids, positions, state, weights) -> StepResult:
    x = token_embedding(token_ids, weights.embedding)
    next_state = []
    for layer, old_kv in zip(weights.layers, state.per_layer):
        x, new_kv = decoder_block(
            x=x,
            positions=positions,
            prior_kv=old_kv,
            weights=layer,
            causal=True,
        )
        next_state.append(new_kv)
    logits = output_projection(final_norm(x), weights.output)
    return StepResult(
        last_position(logits),
        KVState(state.length + len(token_ids), next_state),
    )

def prefill(input_ids, weights) -> StepResult:
    require(1 <= len(input_ids) <= context_limit)
    return model_step(
        token_ids=input_ids,
        positions=range(0, len(input_ids)),
        state=empty_kv_state(),
        weights=weights,
    )

def decode(token_id, state, weights) -> StepResult:
    require(state.length < context_limit)
    return model_step(
        token_ids=[token_id],
        positions=[state.length],
        state=state,
        weights=weights,
    )

def generate(text, config, rng, tokenizer, weights) -> GenerateResult:
    prompt_ids = tokenizer.encode(text)
    step = prefill(prompt_ids, weights)
    generated = []

    for _ in range(config.max_new_tokens):
        token_id, rng = sample(
            step.logits,
            temperature=config.temperature,
            top_p=config.top_p,
            rng=rng,
        )
        if token_id == tokenizer.eos_token_id:
            return GenerateResult(generated, tokenizer.decode(generated), "eos")
        generated.append(token_id)
        step = decode(token_id, step.state, weights)

    return GenerateResult(generated, tokenizer.decode(generated), "length")
```

这段程序定义了两种不同的输出：`model_step` 返回 Logit 和新的逻辑 KV State；`generate` 返回算法面向用户的 Token Sequence、文本与结束原因。它也明确了串行 Decode 依赖：下一次调用会消费上一次调用的状态与采样 Token。

它有意不选择物理 KV Layout、不对 Request 做 Batch、不分配 Device、不选择 Kernel，也不定义 Queue Deadline。这些决策属于更低层或部署层。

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

这里必须区分两种输出：

- **所定义算法的运行时输出：** 在本例中是一个包含生成 Token、解码后文本与结束原因的 `GenerateResult`；在内部，每次 Model Step 还会返回 Logit 与更新后的逻辑状态；
- **第 1 层交给第 2 层的输出：** 一份完整语义定义，后续表示系统必须把它变成可调用、可检查的形式。

第 1 层的交付可以概念性地写成：

```text
ModelAlgorithmDefinition {
  preprocessing: tokenizer.encode 及其 Vocabulary/Revision
  model_program: model_step、prefill、decode 与 decoder_block 定义
  parameters: Checkpoint W，以及具名权重的角色与 Shape
  state: KVState Schema、初始化、所有权与更新语义
  controller: generate 与 sample 定义
  invocation_schema: 带定义域和默认值的 GenerationConfig
  result_schema: StepResult 与 GenerateResult 的语义
  validity_domain: Context/Generation Limit、可接受的 Dtype/Shape
  semantic_constraints: Causal Attention、Sampling Distribution、
                        Stopping Behavior 与允许的近似
  reference_evidence: 质量标准与行为/正确性测试
}
```

这条记录不必真的序列化为一个文件。它可以由模型 Source、Checkpoint 文件、Tokenizer/Configuration Data 与 Test 共同实现。关键要求是这些交付物合起来能够定义完整行为；如果状态转移、Sampling 或 Stopping Procedure 仍然隐式，“使用 Checkpoint W 的 Transformer”并不足够。

[第 2 层](./framework-and-model-representation.md#layer-input-contract)解释如何把这份定义变成显式 Source、打包 State、Callable Signature、Constraint 与 IR。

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
- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html)。
- [Hugging Face Transformers Model Output](https://huggingface.co/docs/transformers/main_classes/output)。
- [Hugging Face Transformers Text Generation API](https://huggingface.co/docs/transformers/main_classes/text_generation)。

架构资料与链接检查于 2026-07-21；Framework API 链接新增并检查于 2026-07-28。
