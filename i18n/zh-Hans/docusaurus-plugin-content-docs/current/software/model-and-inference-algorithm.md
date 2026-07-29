---
title: "第 1 层：模型与推理算法"
description: 说明模型作者如何用可运行程序定义推理任务、模型计算、状态和生成过程。
tags:
  - software
  - inference-stack
  - model-algorithm
last_reviewed: 2026-07-28
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# 第 1 层：模型与推理算法 {#layer-1-model-and-inference-algorithm}

## 概要 {#summary}

第 1 层回答的是：**给定什么数据，要运行什么模型和推理过程，最后得到什么结果？**

对于文本生成，它通常不是一份抽象的数学说明，而是一组可以直接运行的
Framework 程序和模型文件。例如，一份典型的 PyTorch + Hugging Face
Transformers 定义包括：

- 一个继承 `torch.nn.Module` 或 Transformers `PreTrainedModel` 的模型类；
  它的 `forward()` 定义 Tensor 如何经过 Embedding、Attention、MLP 和
  Output Projection；
- 一组训练得到的权重，以及描述层数、Hidden Size、Vocabulary Size 等信息的
  Model Configuration；
- 一个 Tokenizer，定义文本和 Token ID 之间的转换；
- 一段调用 `model.generate()` 的生成程序，或等价的 Sampling、Cache 更新和
  Stopping Loop；
- 输入 Shape、有效 Token 范围、最大 Context Length 以及质量检查用例。

因此，“可运行的模型推理参考定义”可以先理解为：**一段能在 PyTorch 中调用的
Python 程序，加上运行它所需的权重、配置和 Tokenizer**。它既定义程序的最终
结果，也定义中间一次模型调用产生的 Logit 和 KV Cache。

JAX、TensorFlow 和 PyTorch 是同一抽象层级上的 Machine Learning
Framework：它们都能表示 Tensor 计算、模型参数和状态，只是 API 与状态组织方式
不同。本页用 PyTorch + Transformers 举例，不要求模型必须采用这两个库。

第 2 层从这份程序出发，对它进行 Graph Capture、Functionalization、
Serialization 或 IR Translation；第 1 层本身还不是 Compiler IR、Kernel 或
Device Binary。

## 输入 {#abstraction-boundary}

下面沿用一个具体任务：程序接收提示文本 `"The capital of France is"`，调用一个
Causal Language Model 生成后续 Token，并返回续写文本；`" Paris."` 是可能的
示意结果，不代表任意 Checkpoint 都一定产生该答案。

### 任务、数据类型与质量要求 {#upstream-inputs}

任务定义已经同时说明了输入和输出：输入是提示文本，输出是模型生成的续写文本。
为了让它能成为程序接口，还需要进一步定义数据类型、Shape 和有效范围：

```text
外部输入：
  prompt: str

Tokenizer 之后的模型输入：
  input_ids: int64 Tensor[B, S]
  约束：1 <= S <= context_limit，且每个 ID 满足 0 <= id < V

单次模型调用的输出：
  logits: float Tensor[B, S, V]
  past_key_values: 可供后续调用继续使用的逻辑 Cache

整个生成程序的输出：
  generated_token_ids: int64 Tensor[B, T]
  generated_text: str
  约束：0 <= T <= max_new_tokens
```

这里定义的是值的**有效范围**，例如 Token ID 必须落在 Vocabulary 内；不是预先
列出程序运行时会收到的具体 Token。模型是否产生有用答案，则通过指定
Evaluation Dataset 上的 Perplexity、Exact Match 或其他任务指标验证。

### 模型权重与临时状态 {#model-owned-state}

模型计算会同时读到两类生命周期不同的数据：

| 数据 | 例子 | 生命周期 |
| --- | --- | --- |
| 训练得到的模型参数 | Embedding、Attention 和 MLP Weight | Checkpoint 确定后固定，通常由许多请求共享 |
| 一次推理过程中的临时状态 | 某个请求已经生成部分所对应的 KV Cache | 从空状态开始，随 Prefill/Decode 更新，请求结束后释放或复用 |

二者都是 `forward()` 的 Operand，但不能只笼统称为“模型状态”：Weight 表示训练
得到的模型，KV Cache 表示这一次生成已经进行到哪里。

### 推理算法与调用参数 {#layer-local-parameters}

推理算法就是普通的 Framework/Python 程序。它先调用 Tokenizer，再重复调用模型
计算，并用 Framework Tensor Function 实现 Greedy Selection、Sampling 或
Search，最后按 EOS 或长度条件停止。

算法作者还要规定调用者可以传入哪些值。例如，程序可以定义
`max_new_tokens: int`；如果支持 Sampling，还可以定义 `temperature` 和
`top_p` 的含义、范围与默认值。Schema 和含义由程序作者定义，而一次调用使用
`max_new_tokens=16` 还是 `32`，由该次调用决定。

### 具体输入示例 {#input-example}

同一个例子的输入可以写成：

```text
模型文件：
  model_id + pinned revision
  config.json
  model weights
  tokenizer files

一次调用：
  prompt = "The capital of France is"
  max_new_tokens = 4

质量检查：
  evaluation_dataset = 指定版本的数据集
  metric = 指定的 Perplexity 或任务准确率
  acceptance_target = 模型设计者设定的阈值
```

## 内部抽象 {#internal-abstraction}

第 1 层内部用**模型程序 + 推理控制程序**表示这项工作。下面的两个接口构成最常见
的核心：

```text
model.forward(input_ids, attention_mask, past_key_values, use_cache)
    -> CausalLMOutputWithPast(logits, past_key_values)

generate(prompt, max_new_tokens)
    -> GenerateResult(token_ids, text)
```

`forward()` 表示一次模型求值；`generate()` 表示怎样把 Tokenization、多次模型
求值、选取下一个 Token 和停止条件连成完整推理过程。

### 具体的 PyTorch + Transformers 示例 {#abstraction-example}

如果作者实现一个新的 Causal Language Model，核心 Model Class 通常类似下面
这样。省略的 `decoder` 必须在真实模型源码中由 PyTorch Module 和 Tensor
Operation 完整定义。

```python
import torch
from transformers import PreTrainedModel
from transformers.modeling_outputs import CausalLMOutputWithPast

class MyCausalLM(PreTrainedModel):
    config_class = MyCausalLMConfig

    def __init__(self, config):
        super().__init__(config)
        self.decoder = MyDecoder(config)
        self.lm_head = torch.nn.Linear(
            config.hidden_size, config.vocab_size, bias=False
        )

    def forward(
        self,
        input_ids: torch.LongTensor,       # [B, S]
        attention_mask=None,              # [B, S]
        past_key_values=None,             # 前面 Token 的逻辑 Cache
        use_cache: bool = True,
    ) -> CausalLMOutputWithPast:
        hidden, next_cache = self.decoder(
            input_ids=input_ids,
            attention_mask=attention_mask,
            past_key_values=past_key_values,
            use_cache=use_cache,
        )
        logits = self.lm_head(hidden)      # [B, S, V]
        return CausalLMOutputWithPast(
            logits=logits,
            past_key_values=next_cache,
        )
```

在模型类、配置、权重和 Tokenizer 已经存在时，推理算法作者可以写出一个很短的
完整生成程序：

```python
from dataclasses import dataclass
import torch
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    GenerationConfig,
)

@dataclass
class GenerateResult:
    token_ids: list[int]
    text: str

class TextGenerator:
    def __init__(self, model_id: str, revision: str):
        self.tokenizer = AutoTokenizer.from_pretrained(
            model_id, revision=revision
        )
        self.model = AutoModelForCausalLM.from_pretrained(
            model_id, revision=revision
        ).eval()

    @torch.inference_mode()
    def generate(self, prompt: str, max_new_tokens: int) -> GenerateResult:
        batch = self.tokenizer(prompt, return_tensors="pt")
        prompt_length = batch["input_ids"].shape[1]

        all_ids = self.model.generate(
            **batch,
            generation_config=GenerationConfig(
                do_sample=False,           # Greedy Decoding
                max_new_tokens=max_new_tokens,
                use_cache=True,
            ),
        )

        new_ids = all_ids[0, prompt_length:]
        return GenerateResult(
            token_ids=new_ids.tolist(),
            text=self.tokenizer.decode(new_ids, skip_special_tokens=True),
        )
```

这段程序把前面的信息放到了同一处：

- `model_id` 与固定的 `revision` 选择模型代码、Configuration、Weight 和
  Tokenizer；
- Tokenizer 把 `str` 变成 `[B, S]` 的 `input_ids`；
- 模型的 `forward()` 定义 Logit 和 KV Cache 怎样产生；
- `GenerationConfig` 与 `generate()` 定义 Greedy Decoding、Cache 使用和停止；
- `GenerateResult` 定义调用者最终拿到 Token ID 与文本。

对于已有的 Transformers 架构，应用作者不必重新实现 `forward()`；它由库中的
Model Class 提供。设计新架构的人则必须提供这个实现、相应的 Configuration 和
可加载的 Weight。

## 优化与决策 {#optimization-targets}

本页不展开模型设计中的数学优化，只记录会改变推理程序契约的决定：

- Model Architecture 与训练得到的 Weight 决定 `forward()` 做什么以及可达到的
  任务质量；
- Greedy、Sampling、Beam Search 和 Stopping Rule 决定 `generate()` 怎样从
  Logit 得到结果；
- Speculative Decoding 等算法会改变模型调用顺序和状态，但仍须明确最终结果与
 原算法是否等价；Early Exit 等近似方法则需要重新测量质量。

对后续系统最重要的暴露信息是 Tensor Shape、Operation Structure、KV State
如何增长、哪些 Decode Step 存在串行依赖，以及允许哪些精度或质量近似。

## 输出契约 {#downward-contract}

第 1 层交给第 2 层的核心输出就是上面的**可运行程序**，以及让它有完整含义所需的
模型文件。一个典型目录可能是：

```text
model/
├── modeling_my_causal_lm.py   # MyCausalLM.forward()
├── configuration_my_causal_lm.py
├── config.json
├── model.safetensors          # 训练得到的 Weight
├── tokenizer.json
├── generation_config.json     # 或项目自己的 generate.py
└── reference_tests/           # Shape、行为和质量检查
```

从接口上看，第 2 层接到的是：

```text
TextGenerator.generate(
  prompt: str,
  max_new_tokens: int
) -> GenerateResult {
  token_ids: list[int],
  text: str
}
```

对示例调用，运行时可能返回：

```text
GenerateResult(
  token_ids=[...],
  text=" Paris."
)
```

程序、Weight、Configuration 和 Tokenizer 合在一起才是完整输出：只有
Checkpoint 而没有模型代码，无法知道 Weight 对应什么计算；只有 `forward()`
而没有生成循环，也无法知道怎样从 Logit 得到最终文本。

### 发布到 Hugging Face Hub {#publishing-to-hugging-face}

一个 Hugging Face Model Repository 可以保存构成这份第 1 层定义的 Weight、
Configuration、Tokenizer、Generation Configuration、模型代码、测试和 Model
Card。把文件上传到 Hub，首先是让这份定义可以按版本保存和分享；进一步遵循
Transformers 的约定，才能让别人通过 `from_pretrained()` 加载它。

如果模型架构已经由 Transformers 实现，Repository 通常不用再放一份 Model
Class：`config.json` 会指出应使用库中的哪个实现，Repository 提供该模型自己的
Weight 与其他文件。如果是 `MyCausalLM` 这样的新架构，作者需要在上传前注册
Custom Configuration 与 Model Class：

```python
MyCausalLMConfig.register_for_auto_class()
MyCausalLM.register_for_auto_class("AutoModelForCausalLM")

model.push_to_hub("my-org/my-causal-lm")
tokenizer.push_to_hub("my-org/my-causal-lm")
```

Transformers 会在 Configuration 中记录 AutoClass Mapping，并把需要的自定义
Python 文件复制到 Model Repository。使用者随后可以加载一个固定的 Hub
Revision：

```python
model_id = "my-org/my-causal-lm"
revision = "<commit-hash>"

tokenizer = AutoTokenizer.from_pretrained(model_id, revision=revision)
model = AutoModelForCausalLM.from_pretrained(
    model_id,
    revision=revision,
    trust_remote_code=True,
)
```

这里的 `trust_remote_code=True` 表示加载过程会执行 Model Repository 提供的
自定义 Python 代码；把 `revision` 固定到已经审查过的 Commit，可以避免
Repository 后续更新时悄悄改变这段代码。`TextGenerator` 或 `generate.py`
这样的任意 Wrapper 也可以作为普通文件上传，但 `AutoModelForCausalLM` 不会自动
调用它；作者仍须说明它的 Callable Interface 与调用方法，或由另一个 Library/
Application 完成集成。同样，上传模型本身并不会自动创建一个正在运行的推理服务。

[第 2 层](./framework-and-model-representation.md#layer-input-contract)接收这些
Python Object、Tensor、Callable Signature 和约束，再把它们表示为可分析或可转换
的 Framework Graph/IR。

## 评估问题 {#evaluation-questions}

- 外部输入和最终结果分别是什么？
- `forward()` 接收、保存和返回哪些 Tensor？它们的 Dtype、Shape 和有效范围是
  什么？
- 哪些 Tensor 是训练得到并跨请求共享的 Weight，哪些是单次推理不断更新的
  State？
- 哪段程序负责 Sampling/Search 和 Stopping？
- 交付物是否包含可复现该行为的模型代码、Weight、Configuration、Tokenizer 和
  测试？
- 需要向下层暴露哪些动态 Shape、State Growth、串行依赖与近似边界？

单个架构的规范描述属于[模型架构](../models/index.md)，特定工作负载比较属于
[跨层分析](../analyses/index.md)。

## 相关层级 {#related-layers}

- 下一层：[模型捕获与显式表示](./framework-and-model-representation.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html)。
- [Hugging Face Transformers：自定义模型](https://huggingface.co/docs/transformers/en/custom_models)。
- [Hugging Face Hub：上传模型](https://huggingface.co/docs/hub/en/models-uploading)。
- [Hugging Face Transformers：Model Output](https://huggingface.co/docs/transformers/main_classes/output)。
- [Hugging Face Transformers：Text Generation API](https://huggingface.co/docs/transformers/main_classes/text_generation)。
- [Hugging Face Transformers：加载自定义模型](https://huggingface.co/docs/transformers/en/models#custom-models)。
- Vaswani 等，[《Attention Is All You Need》](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)，NeurIPS 2017。
- Leviathan、Kalman 与 Matias，[《Fast Inference from Transformers via Speculative Decoding》](https://proceedings.mlr.press/v202/leviathan23a.html)，ICML 2023。

资料与 API 链接检查于 2026-07-28。
