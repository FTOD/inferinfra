---
title: English–Chinese Terminology
description: Canonical English terms, recommended Simplified Chinese usage, and writing notes for AI inference systems.
tags:
  - terminology
  - writing
  - inference-systems
last_reviewed: 2026-09-04
status: active
slug: /terminology/
---

# English–Chinese Terminology {#terminology}

This table fixes recurring terminology across the English and Simplified
Chinese documentation. The English term is the canonical key; the Chinese
column records the recommended wording, not necessarily a literal translation.

Clear mixed-language writing is preferable to a Chinese translation that is
unfamiliar or changes the technical meaning. In particular, the Chinese pages
normally retain terms such as *Artifact*, IR, Runtime, Guard, Prefill, and
Decode in English, while explaining their meaning when first introduced.
Product names, class names, function names, file formats, and API identifiers
keep their official spelling.

In prose, name the actual component whenever possible. For example, write “the
Compiler reads the ONNX Model” instead of “the Consumer reads the Artifact.”
The general Producer/Consumer terms remain useful in diagrams and discussions
where the exact component genuinely varies.

## Scope, interfaces, and handoffs {#scope-and-handoffs}

| English term | Recommended Simplified Chinese usage | Meaning and writing note |
| --- | --- | --- |
| Artifact | Artifact; avoid **制品** | A persistent or transferable object/file produced by one tool, such as an `ExportedProgram`, ONNX Model, compiled executable, or profiling report. Name the concrete kind when known. |
| Package | Package；包 | A container that groups code, state, metadata, or several Artifacts. Do not use as a synonym for every Artifact. |
| Model Package | Model Package；模型包 | The logical Layer-1 handoff that groups the callable or inspectable model definition, Entry Points, weights/constants, state semantics, constraints, and required metadata. It may be a directory, repository, framework object, or several Artifacts—not necessarily one standard file. |
| Contract | 契约；Interface Contract | The behavior and information that another component may expect at a boundary. Follow it with the concrete fields or behavior. |
| Interface | 接口；Interface | A callable, API, ABI, file format, or other defined interaction surface. |
| Entry point | Entry Point；入口函数 | A named callable exposed by a program or Artifact, such as `prefill` or `decode`. |
| Callable | Callable；可调用对象 | A function, method, module, or object that can be invoked. |
| Producer | 产生该信息的组件；必要时用 Producer | The component that creates a value or Artifact. Prefer its real name in prose. |
| Consumer | 使用该输出的组件；必要时用 Consumer | The component that reads or acts on a value or Artifact. Prefer “Compiler,” “Engine,” or another real component name when known. |
| Upstream | 上游 | A source of information or control. It does not necessarily mean the immediately preceding numbered layer. |
| Downstream | 下游 | A later user or transformation of information. It does not necessarily mean the immediately following numbered layer. |
| Semantics | 语义 | What a program, operator, value, or result means—not merely its syntax or storage format. |
| Constraint | 约束；Constraint | A condition that valid values, shapes, schedules, or transformations must satisfy. |
| State | 状态；State | Information retained or updated across operations or calls. State must be qualified by owner and lifetime. |
| Parameter | 模型参数 / 配置参数 / 调优参数 | Never use the unqualified word when weights, configuration, and tuning values could be confused. |
| Runtime input | 运行时输入；Runtime Input | A concrete value supplied for one invocation. Keep it distinct from export examples and layer-local configuration. |
| Internal representation | 内部表示 | The entities and relations a component retains to reason, transform, or execute. It need not be a compiler IR. |

## Models and inference {#models-and-inference}

| English term | Recommended Simplified Chinese usage | Meaning and writing note |
| --- | --- | --- |
| Model weights | 模型权重 | Trained tensors that normally persist across requests. |
| Checkpoint | Checkpoint；模型检查点 | A saved model state and associated metadata at a particular training or publication revision. |
| Model program | 模型程序 | Runnable framework code that defines model computation, such as a `torch.nn.Module`. |
| Inference algorithm | 推理算法 | The procedure around model evaluation, such as sampling, search, cache update, and stopping. |
| Tokenizer | Tokenizer；分词器 | The code and files that map between external text and token IDs. |
| Logits | Logits | Unnormalized model scores, usually over the vocabulary. Do not translate as “probability.” |
| Prefill | Prefill | Processing an existing prompt/prefix and normally constructing its KV Cache state. |
| Decode | Decode | Autoregressive inference after the prefix, usually producing one or a small number of new token positions per model step. |
| KV Cache | KV Cache | Request-scoped key/value state reused across autoregressive attention steps. |
| Dense model | Dense 模型 | A model in which each token normally traverses the same layer weights. When contrasting with MoE, say whether “dense” describes the FFN or the whole model. |
| Mixture of Experts (MoE) | 混合专家模型（MoE）；后文用 MoE | A structure whose router selects a subset of experts for each token. State total, active, and shared expert counts together. |
| Expert routing | Expert Routing；专家路由 | Router selection plus token dispatch, result combination, and possible cross-device communication in distributed execution. |
| Total parameters | 总参数量；Total Parameters | The size of all model parameters in a checkpoint. State whether embeddings, output heads, modality encoders, or draft modules are included. |
| Active parameters | Active Parameters；激活参数量 | The parameter volume used for one token's computation; it is not the total weight capacity required to load the model. State the counting convention. |
| Grouped-Query Attention (GQA) | 分组查询注意力（GQA）；后文用 GQA | Attention in which multiple query heads share fewer key/value heads, reducing KV Cache and K/V projection size. |
| Linear attention | Linear Attention；线性注意力 | A sequence mixer that uses associative or recurrent state instead of explicitly materializing the full attention matrix. Exact state, complexity, and semantics are algorithm-specific. |
| Sliding-window attention | Sliding-window Attention；滑动窗口注意力 | Attention in which each position sees only a bounded neighborhood. State the window and whether it is combined with global layers or tokens. |
| Sparse attention | Sparse Attention；稀疏注意力 | Attention computed for only a subset of all token pairs. State whether the pattern is fixed, local, block-wise, or dynamically selected. |
| Multi-token prediction (MTP) | Multi-Token Prediction（MTP）；后文用 MTP | A mechanism that predicts several future positions during training or inference. When used as a speculative-decoding draft, the runtime must implement verification. |
| Vision encoder | Vision Encoder；视觉编码器 | A model component that converts image or video input into features/tokens consumed by the language backbone. |
| Multimodal model | 多模态模型；Multimodal Model | A model that accepts two or more data modalities. Describe how each input is represented and identify the output modality. |
| Sampling | Sampling；采样 | Selecting token IDs from model scores according to a defined rule. |

## Capture, representation, and compilation {#representation-and-compilation}

| English term | Recommended Simplified Chinese usage | Meaning and writing note |
| --- | --- | --- |
| Capture | Capture；捕获 | Constructing an explicit representation from a selected source-program execution boundary. |
| Export | Export；导出 | Producing a serializable or transferable model/program Artifact. Export may use Capture internally. |
| Normalized representation | 统一表示；Normalized Representation | A selected, explicit handoff form whose Entry Points, signatures, state, operators/IR, and constraints can be interpreted without rediscovering them from arbitrary application code. “Normalized” does not mean that all frameworks use one universal format. |
| Tracing | Tracing；跟踪执行 | Running or symbolically evaluating a callable and recording encountered tensor operations. It does not copy arbitrary Python syntax into a graph. |
| Scripting | Scripting | A tool-specific technique that translates supported source-language constructs into an IR. Define the concrete tool; do not imply that every export workflow uses it. |
| Graph | Graph；计算图 | Operations plus their data and, where represented, control dependencies. |
| Intermediate representation (IR) | 中间表示（IR）；后文用 IR | A defined program representation used for analysis or transformation. Name the dialect or operator vocabulary when it matters. |
| Operator / Op | Operator / Op；算子 | A semantically defined operation in a framework or IR. “Op” is the usual abbreviation. |
| Custom operator | Custom Op；自定义算子 | An operation whose schema or implementation is outside the standard operator set. |
| Signature | Signature；签名 | The named argument/result structure and associated types, shapes, and roles of a callable. |
| Dynamic shape | Dynamic Shape；动态 Shape | A dimension or relation that may vary within a represented domain. State symbols, ranges, and guards rather than calling the whole model “dynamic.” |
| Guard | Guard；守卫条件 | A runtime or selection-time condition that must hold before a specialized program may be used. |
| Specialization | 特化；Specialization | Restricting a program to a narrower input/shape/configuration domain to expose stronger facts. |
| Decomposition | Decomposition；算子分解 | Replacing a higher-level operation with a defined set of lower-level operations. |
| Functionalization | Functionalization；函数式化 | Rewriting mutation or aliasing into explicit value flow where supported. |
| Dialect | Dialect | A named IR vocabulary and its rules, such as StableHLO. |
| Operator set (opset) | Operator Set；Opset | A versioned collection of operator definitions, especially in ONNX. |
| Lowering | Lowering；降层转换 | Translating a program into a more target-specific or lower-level representation. |
| Bufferization | Bufferization | Converting tensor/value semantics into explicit storage and buffer operations. |
| Code generation | Code Generation；Codegen | Producing target code, device binaries, or commands from a lower-level representation. |
| Layout | Layout；数据布局 | The logical or physical arrangement of tensor dimensions and elements. Specify the convention when it matters. |

## Execution and deployment {#execution-and-deployment}

| English term | Recommended Simplified Chinese usage | Meaning and writing note |
| --- | --- | --- |
| Inference engine | 推理引擎；Inference Engine | A system that loads model state and executes model steps, often coordinating several lower-level backends. |
| Serving | Serving；推理服务 | The request-facing role that owns admission, batching, scheduling, streaming, cancellation, and service objectives. |
| Scheduler | Scheduler；调度器 | The component that chooses which work runs when and with which grouping/resources. |
| Runtime | Runtime；运行时 | The execution environment that owns resources, launches work, and exposes completion/errors. Qualify it as framework, model, or device Runtime when ambiguous. |
| Backend | Backend；后端 | A target-specific implementation path behind a framework, engine, compiler, or Runtime. Name the owning system. |
| Target | Target；目标平台 | The hardware and software capabilities for which an Artifact or plan is created. |
| Kernel | Kernel；设备 Kernel | A concrete device-executable implementation. Do not use it as a synonym for a high-level Operator. |
| Latency | 延迟；Latency | Time for a defined operation or request interval. State the endpoints and percentile when relevant. |
| Throughput | 吞吐量；Throughput | Completed work per unit time under a defined workload and concurrency. |
| Time to first token (TTFT) | 首 Token 延迟（TTFT） | Time from the defined request start to the first generated token becoming observable. |
| Time per output token (TPOT) | 每输出 Token 时间（TPOT） | Inter-token decode time under a stated aggregation convention. |

## Maintaining this table {#maintenance}

Add a term when it recurs across pages or when inconsistent translation changes
its technical meaning. Do not add every product-specific class or one-off
phrase. When a canonical choice changes, update both locale versions of this
page and revise affected public pages in the same change.
