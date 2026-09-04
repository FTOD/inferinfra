---
title: "第 1 层：模型、推理算法与统一表示"
description: 说明任务如何成为可运行的模型与推理程序，并进一步形成供 Serving、Execution 和 Compilation 使用的统一 Model Package。
tags:
  - software
  - inference-stack
  - model-algorithm
  - model-representation
last_reviewed: 2026-07-29
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 2
slug: /software/model-and-inference-algorithm/
---

# 第 1 层：模型、推理算法与统一表示 {#layer-1-model-and-inference-algorithm}

## 概要 {#summary}

第 1 层回答的是：**给定什么数据，要运行什么模型和推理过程，最后得到什么结果，
以及怎样把这份定义交给后续推理软件？**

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

同一层还会把 Serving、Execution Engine 或 Compiler 需要使用的部分统一化：
选择 `forward`、`prefill`、`decode` 等部署 Entry Point，并把它们的
Signature、State 角色、支持的 Shape Domain 与 Operator Semantics 显式写入
输出。最终输出是一个逻辑上的 **Model Package**；它可以保留可运行的 Framework
程序，也可以包含 PyTorch `ExportedProgram`、ONNX Model、TensorFlow
SavedModel 或 StableHLO Module 等 Exported Artifact。

JAX、TensorFlow 和 PyTorch 是同一抽象层级上的 Machine Learning
Framework：它们都能表示 Tensor 计算、模型参数和状态，只是 API 与状态组织方式
不同。本页用 PyTorch + Transformers 举例，不要求模型必须采用这两个库。

因此，Capture 与 Export 是第 1 层内部形成统一输出的步骤，而不是独立的顶层
Layer。依赖 Target 的 Fusion、Bufferization、Kernel Scheduling 与 Code
Generation 仍属于[图/张量编译](./4-graph-tensor-compilation-and-optimization.md)。

## 第 1 层拿到什么 {#abstraction-boundary}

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

### 模型编写、推理与统一化选择 {#layer-local-parameters}

推理算法就是普通的 Framework/Python 程序。它先调用 Tokenizer，再重复调用模型
计算，并用 Framework Tensor Function 实现 Greedy Selection、Sampling 或
Search，最后按 EOS 或长度条件停止。

算法作者还要规定调用者可以传入哪些值。例如，程序可以定义
`max_new_tokens: int`；如果支持 Sampling，还可以定义 `temperature` 和
`top_p` 的含义、范围与默认值。Schema 和含义由程序作者定义，而一次调用使用
`max_new_tokens=16` 还是 `32`，由该次调用决定。

本层还要选择部署 Entry Point、Capture Example、Dynamic Shape 声明、目标
Operator Set 或 IR Dialect、Decomposition Policy 与验证容差。这些选择决定
可运行程序中的哪些部分会被显式写入 Model Package；它们不是模型 Weight，也
不是逐请求 Generation Parameter。

### 贯穿示例 {#input-example}

同一个例子可以写成：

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

统一化选择：
  deployment entrypoints = generate, decode
  decode batch B = 1..8
  decode cache length T = 1..context_limit-1
  exported representation = optional ExportedProgram/ONNX/StableHLO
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

### 统一部署 Entry Point {#normalizing-model-output}

可运行程序是语义上的 Source of Truth，但后续组件不应依靠执行任意 Python
程序来重新猜测接口。第 1 层因此会选择真正跨过模型边界的部分，并把它们的角色
和有效条件显式写出来。

在贯穿示例中，`TextGenerator.generate()` 保留完整 Reference Behavior，同时
选择单 Token `decode` 作为部署 Entry Point：

```text
源程序：
  generate(prompt, max_new_tokens) -> GenerateResult
  model.forward(input_ids, positions, kv_cache, use_cache=True)
      -> (logits, kv_cache_next)

统一后的部署 Entry Point：
  decode(
    token_ids: i64[B,1],
    positions: i64[B],
    kv_cache: request_state f16[B,L,2,H,T,D]
  ) -> (
    logits: f16[B,V],
    kv_cache_next: updated_request_state
  )
  constraints: 1 <= B <= 8, 1 <= T < context_limit

不在这个 Entry Point 内：
  tokenizer
  Python sampling and stopping loop
```

在 PyTorch 中，作者可以用 `torch.export` 把选定的 Module 与声明的 Shape
Domain 转成 `ExportedProgram`：

```python
batch = torch.export.Dim("batch", min=1, max=8)
cache_length = torch.export.Dim(
    "cache_length", min=1, max=context_limit - 1
)

exported_decode = torch.export.export(
    decode_module,
    args=(example_token_ids, example_positions, example_kv_cache),
    dynamic_shapes={
        "token_ids": {0: batch},
        "positions": {0: batch},
        "kv_cache": {0: batch, 4: cache_length},
    },
)
```

样例 Tensor 提供 Capture 时使用的一次执行；真正决定 Exported Program 还承诺
哪些 Shape 的，是 `torch.export.Dim` 声明，而不是样例值本身。

Capture 会运行或符号执行选定的 Callable，并记录遇到的 Tensor Operation。
这个过程通常称为 **Tracing**。Tracing 不会把任意 Python Syntax 原样复制进
Graph：

| Export 时遇到的源程序行为 | 统一化结果 |
| --- | --- |
| 支持的 Tensor Operation | Operator 及其数据依赖 |
| 支持的 Data-dependent Condition 或 Loop | 显式 IR Control Flow |
| 被 Export 配置固定的 Python Value | 选中的值或分支 |
| 只对部分 Shape/Value 成立的假设 | Guard/Constraint 或 Specialized Artifact |
| 当前表示无法表达的行为 | 缩小 Entry Point、改写源程序或 Export 失败 |

例如，以 `use_cache=True` Export 时，可以只保留更新 Cache 的路径，并把这一选择
写入 Artifact 的有效域。如果某个动态 Branch 无法表示，作者必须使用受支持的
Control-flow Operation，或者缩小 Export Boundary。

统一后的计算可以用与格式无关的伪 IR 表示：

```text
graph decode(
    %weights:    parameter ModelWeights,
    %token_ids:  user_input i64[B,1],
    %positions:  user_input i64[B],
    %kv_cache:   request_state f16[B,L,2,H,T,D])
  constraints: 1 <= B <= 8, 1 <= T < context_limit
  %hidden       = embedding(%weights.embedding, %token_ids)
  %q, %k, %v    = project_qkv(%weights.attention, %hidden)
  %context      = attention(%q, %k, %v, %kv_cache, %positions)
  %cache_next   = cache_update(%kv_cache, %k, %v, %positions)
  %logits       = output_projection(%weights, %context)
  return user_output %logits, updated_state %cache_next
```

这个表示明确了选定的 Entry Point、随模型保存的 Weight、Caller Data、请求级
State Transition、Dependency 与有效 Shape Domain；它还没有选择 Attention
Kernel、物理 KV Layout 或 Buffer Schedule。

常见的统一表示会暴露这份契约的不同部分：

| 形式 | 通常包含的信息 |
| --- | --- |
| PyTorch `ExportedProgram` | ATen/FX Graph、Graph Signature、提升为输入的 Parameter/Buffer、Constant 与 Shape Constraint |
| TensorFlow SavedModel | 序列化 Function/Signature 与被追踪的 State |
| ONNX Model | 版本化可移植 Graph、Typed Input/Output、Initializer、Opset Import 与 Metadata |
| StableHLO Module | 稳定 Framework-to-Compiler Dialect 中带类型的高层 Tensor Operation |

ONNX 是典型的统一模型表示。StableHLO 是 Framework-to-Compiler Handoff：
产生 StableHLO Module 属于本层；依赖 Target 的 Fusion、Lowering、
Bufferization 与 Code Generation 属于编译层。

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

统一表示还要决定：Export 哪些 Entry Point、承诺怎样的 Shape Domain、是否把
State Mutation 改成显式 Value Flow、保留还是 Decompose Attention 等高层
Operator，以及怎样验证 Source/Export Equivalence。这些决策追求的是语义忠实
和可用的 Handoff，而不是 Target-specific Kernel Performance。

## 输出契约 {#downward-contract}

第 1 层输出一个**统一的 Model Package**：既包含可运行的语义定义，也包含后续
实际组件需要的显式接口与可选 IR。一个典型目录可能是：

```text
model/
├── modeling_my_causal_lm.py   # MyCausalLM.forward()
├── configuration_my_causal_lm.py
├── config.json
├── model.safetensors          # 训练得到的 Weight
├── tokenizer.json
├── generation_config.json     # 或项目自己的 generate.py
├── exported/
│   ├── decode.pt2             # 可选 ExportedProgram
│   └── decode.onnx            # 可选 Interchange Form
└── reference_tests/           # Shape、行为和质量检查
```

它在逻辑上包含：

```text
ModelPackage {
  task_contract: 外部输入输出含义与质量标准
  reference_program: model.forward() + generation procedure
  model_state: weights, constants, and configuration
  preprocessing: tokenizer and required postprocessing
  entrypoints: generate, prefill, decode
  signatures: argument/result roles, dtypes, Shapes, and State transitions
  validity: Constraints and Guards for each representation
  representations: optional ExportedProgram, SavedModel, ONNX, or StableHLO
  validation: reference behavior, boundary, and quality tests
}
```

不要求一种物理格式同时装下所有字段。Hugging Face Repository 可以承载面向
源码的 Package，ONNX File 或 StableHLO Module 则承载可检查的部署 Entry
Point。它们属于同一个第 1 层 Handoff，因为它们描述同一模型，并且必须保持
语义一致。

### 面向 Serving 与 Execution 的 Callable View {#callable-contract}

Serving 与 Execution Engine 需要知道具名 Entry Point、用途、Argument/Result
结构、支持的 Shape Domain、State Ownership/Update Rule、Preprocessing/
Postprocessing，以及超出有效域时怎样失败。完整 Reference Interface 是：

```text
TextGenerator.generate(
  prompt: str,
  max_new_tokens: int
) -> GenerateResult {token_ids: list[int], text: str}
```

对于贯穿示例，一个示意结果是
`GenerateResult(token_ids=[...], text=" Paris.")`。

### 面向 Compilation 的 Inspectable View {#compiler-contract}

Compiler 需要选定 Graph/Region 的 Dependency、带版本的 Operator Semantics、
Typed Value、Constant、Shape Symbol 与 Guard、Parameter/Buffer Binding、显式
State Update，以及相关的 Effect、Quantization、Sparsity、Layout 或 Sharding
Metadata。前面的统一 `decode` Graph 就是同一模型的这类 View。

只有 Checkpoint 而没有模型代码或约定好的 IR，无法知道 Weight 对应什么计算；
只有 `forward()` 而没有推理过程，无法知道怎样从 Logit 得到最终文本；Exported
Graph 如果没有有效 Shape/State Domain，也无法说明后续组件何时可以安全使用它。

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

## 评估问题 {#evaluation-questions}

- 外部输入和最终结果分别是什么？
- `forward()` 接收、保存和返回哪些 Tensor？它们的 Dtype、Shape 和有效范围是
  什么？
- 哪些 Tensor 是训练得到并跨请求共享的 Weight，哪些是单次推理不断更新的
  State？
- 哪段程序负责 Sampling/Search 和 Stopping？
- 交付物是否包含可复现该行为的模型代码、Weight、Configuration、Tokenizer 和
  测试？
- 为 Serving、Execution 或 Compilation 统一了哪些 Entry Point？
- 每种 Exported Representation 是否写明 Signature、State 角色、有效 Shape
  Domain、Guard 与 Operator/Dialect Version？
- 是否在 Capture Example 之外检查过 Source/Export Equivalence？
- 需要向下层暴露哪些动态 Shape、State Growth、串行依赖与近似边界？

单个架构的规范描述属于[模型架构](../models/index.md)，特定工作负载比较属于
[跨层分析](../analyses/index.md)。

## 相关层级 {#related-layers}

- 下一层：[推理服务与请求调度](./2-inference-serving-and-request-scheduling.md)
- 使用 IR 的组件：[图/张量编译与优化](./4-graph-tensor-compilation-and-optimization.md)
- 总览：[软件栈](./index.md)
- 术语：[中英术语表](../terminology.md)

## 资料来源 {#sources}

- [PyTorch `torch.nn.Module` API](https://docs.pytorch.org/docs/stable/generated/torch.nn.Module.html)。
- [Hugging Face Transformers：自定义模型](https://huggingface.co/docs/transformers/en/custom_models)。
- [Hugging Face Hub：上传模型](https://huggingface.co/docs/hub/en/models-uploading)。
- [Hugging Face Transformers：Model Output](https://huggingface.co/docs/transformers/main_classes/output)。
- [Hugging Face Transformers：Text Generation API](https://huggingface.co/docs/transformers/main_classes/text_generation)。
- [Hugging Face Transformers：加载自定义模型](https://huggingface.co/docs/transformers/en/models#custom-models)。
- [`torch.export` 概览](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export.html)。
- [`torch.export` 编程模型](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)。
- [ONNX 中间表示规范](https://onnx.ai/onnx/repo-docs/IR.html)。
- [StableHLO 概览与规范](https://openxla.org/stablehlo)。
- [TensorFlow SavedModel 指南](https://www.tensorflow.org/guide/saved_model)。
- Vaswani 等，[《Attention Is All You Need》](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)，NeurIPS 2017。
- Leviathan、Kalman 与 Matias，[《Fast Inference from Transformers via Speculative Decoding》](https://proceedings.mlr.press/v202/leviathan23a.html)，ICML 2023。

资料与 API 链接检查于 2026-07-29。
