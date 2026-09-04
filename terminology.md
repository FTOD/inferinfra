---
title: 中英术语表
description: AI 推理系统文档采用的规范英文术语、推荐简体中文写法与使用说明。
tags:
  - terminology
  - writing
  - inference-systems
last_reviewed: 2026-09-04
status: active
slug: /terminology/
---

# 中英术语表 {#terminology}

这张表固定英文版与简体中文版反复使用的术语。英文术语是规范键；中文栏记录
推荐写法，不要求逐字翻译。

如果中文翻译不常见、容易误导或会改变技术含义，应使用清楚的中英混合表达。
中文版通常保留 *Artifact*、IR、Runtime、Guard、Prefill、Decode 等英文词，
并在第一次出现时解释其含义。产品名、Class 名、Function 名、文件格式与 API
Identifier 保留官方拼写。

正文应尽量写出真实组件。例如，用“Compiler 读取 ONNX Model”，而不是
“Consumer 读取 Artifact”。只有在 Diagram 或确实无法确定具体组件的泛化讨论
中，才使用 Producer/Consumer。

## 范围、接口与交接 {#scope-and-handoffs}

| English term | 推荐简体中文写法 | 含义与使用说明 |
| --- | --- | --- |
| Artifact | Artifact；避免使用**制品** | 一个工具产生、可以持久保存或交给其他工具的对象/文件，例如 `ExportedProgram`、ONNX Model、编译后的 Executable 或 Profiling Report。已知具体类型时直接写类型名。 |
| Package | Package；包 | 把代码、状态、Metadata 或多个 Artifact 组合在一起的容器。不要把所有 Artifact 都称为 Package。 |
| Model Package | Model Package；模型包 | 第 1 层的逻辑 Handoff，组合 Callable 或可检查的模型定义、Entry Point、Weight/Constant、State Semantics、Constraint 与必要 Metadata。它可以表现为 Directory、Repository、Framework Object 或多个 Artifact，不一定是单一标准文件。 |
| Contract | 契约；Interface Contract | 另一个组件在边界上可以预期的行为与信息。后文必须继续说明具体字段或行为。 |
| Interface | 接口；Interface | Callable、API、ABI、文件格式或其他定义明确的交互面。 |
| Entry point | Entry Point；入口函数 | Program 或 Artifact 暴露的具名 Callable，例如 `prefill` 或 `decode`。 |
| Callable | Callable；可调用对象 | 可以调用的 Function、Method、Module 或 Object。 |
| Producer | 产生该信息的组件；必要时用 Producer | 创建 Value 或 Artifact 的组件。正文优先写真实组件名称。 |
| Consumer | 使用该输出的组件；必要时用 Consumer | 读取或操作 Value/Artifact 的组件。已知时优先写 Compiler、Engine 等真实组件。 |
| Upstream | 上游 | 信息或控制的来源，不一定是编号紧邻的上一层。 |
| Downstream | 下游 | 后续使用或变换信息的组件，不一定是编号紧邻的下一层。 |
| Semantics | 语义 | Program、Operator、Value 或 Result 表示的含义，而不只是 Syntax 或 Storage Format。 |
| Constraint | 约束；Constraint | 有效 Value、Shape、Schedule 或 Transformation 必须满足的条件。 |
| State | 状态；State | 跨 Operation 或 Call 保留、更新的信息。必须说明 Owner 与 Lifetime。 |
| Parameter | 模型参数 / 配置参数 / 调优参数 | Weight、Configuration 与 Tuning Value 可能混淆时，不要单独使用未限定的“参数”。 |
| Runtime input | 运行时输入；Runtime Input | 一次调用实际提供的 Value。它不同于 Export Example 和本层配置。 |
| Internal representation | 内部表示 | 组件为了推理、变换或执行而保留的 Entity 与 Relation；它不一定是 Compiler IR。 |

## 模型与推理 {#models-and-inference}

| English term | 推荐简体中文写法 | 含义与使用说明 |
| --- | --- | --- |
| Model weights | 模型权重 | 训练得到、通常跨请求长期存在的 Tensor。 |
| Checkpoint | Checkpoint；模型检查点 | 特定训练或发布 Revision 保存的模型状态及相关 Metadata。 |
| Model program | 模型程序 | 定义模型计算的可运行 Framework Code，例如 `torch.nn.Module`。 |
| Inference algorithm | 推理算法 | Model Evaluation 外围的过程，例如 Sampling、Search、Cache Update 与 Stopping。 |
| Tokenizer | Tokenizer；分词器 | 在外部 Text 与 Token ID 之间转换的 Code 与 Files。 |
| Logits | Logits | 通常位于 Vocabulary 上的未归一化模型分数。不要翻译为“概率”。 |
| Prefill | Prefill | 处理已有 Prompt/Prefix，并通常构造相应 KV Cache State。 |
| Decode | Decode | Prefix 之后的自回归推理；一次 Model Step 通常产生一个或少量新 Token Position。 |
| KV Cache | KV Cache | 在自回归 Attention Step 之间复用的请求级 Key/Value State。 |
| Dense model | Dense 模型 | 每个 Token 通常经过同一组 Layer Weight 的模型。与 MoE 对比时说明比较的是 FFN 还是整个模型。 |
| Mixture of Experts (MoE) | 混合专家模型（MoE）；后文用 MoE | 用 Router 为每个 Token 选择部分 Expert 的结构。必须同时说明 Total Expert、Active Expert 和 Shared Expert。 |
| Expert routing | Expert Routing；专家路由 | Router 选择 Expert，并在分布式执行时触发 Token Dispatch、合并与可能的跨 Device 通信。 |
| Total parameters | 总参数量；Total Parameters | Checkpoint 中所有模型参数的规模。应说明是否计入 Embedding、Output Head、模态 Encoder 或 Draft Module。 |
| Active parameters | Active Parameters；激活参数量 | 一次 Token 计算实际使用的参数规模；它不代表加载模型所需的总权重容量。必须说明统计口径。 |
| Grouped-Query Attention (GQA) | 分组查询注意力（GQA）；后文用 GQA | 多个 Query Head 共享较少的 Key/Value Head，从而减少 KV Cache 与 K/V 投影规模。 |
| Linear attention | Linear Attention；线性注意力 | 用可结合或循环更新的状态避免显式构造完整 Attention Matrix 的序列混合方法。具体状态、复杂度与语义依算法而异。 |
| Sliding-window attention | Sliding-window Attention；滑动窗口注意力 | 每个位置只关注有限邻域的 Attention。必须写明窗口及是否与 Global Layer/Token 组合。 |
| Sparse attention | Sparse Attention；稀疏注意力 | 只计算完整 Token Pair 子集的 Attention。应说明稀疏模式是固定、局部、Block-wise 还是动态选择。 |
| Multi-token prediction (MTP) | Multi-Token Prediction（MTP）；后文用 MTP | 训练或推理时预测多个后续位置的机制。作为 Draft 用于 Speculative Decoding 时，Runtime 必须实现验证步骤。 |
| Vision encoder | Vision Encoder；视觉编码器 | 把图像或视频输入变成可由语言 Backbone 消费的 Feature/Token 的模型组件。 |
| Multimodal model | 多模态模型；Multimodal Model | 接收两种或更多数据模态的模型。必须分别说明每种输入怎样表示以及输出模态。 |
| Sampling | Sampling；采样 | 按照定义明确的规则，从模型分数中选择 Token ID。 |

## Capture、表示与编译 {#representation-and-compilation}

| English term | 推荐简体中文写法 | 含义与使用说明 |
| --- | --- | --- |
| Capture | Capture；捕获 | 从选定的源程序执行边界构造显式表示。 |
| Export | Export；导出 | 产生可序列化或可交给其他工具的 Model/Program Artifact；Export 内部可能使用 Capture。 |
| Normalized representation | 统一表示；Normalized Representation | 一种选定的显式 Handoff Form；接收方不必从任意 Application Code 重新猜测，就能解释它的 Entry Point、Signature、State、Operator/IR 与 Constraint。“统一”不表示所有 Framework 共用一种万能格式。 |
| Tracing | Tracing；跟踪执行 | 运行或符号执行 Callable，并记录遇到的 Tensor Operation；它不会把任意 Python Syntax 原样复制进 Graph。 |
| Scripting | Scripting | 与具体工具相关、把受支持源语言结构翻译成 IR 的方法。必须说明具体工具，不要暗示每个 Export Workflow 都使用它。 |
| Graph | Graph；计算图 | Operation 及其数据依赖，以及被表示时的控制依赖。 |
| Intermediate representation (IR) | 中间表示（IR）；后文用 IR | 用于分析或变换的、定义明确的 Program Representation。必要时说明具体 Dialect 或 Operator Vocabulary。 |
| Operator / Op | Operator / Op；算子 | Framework 或 IR 中有明确语义的 Operation；Op 是常用缩写。 |
| Custom operator | Custom Op；自定义算子 | Schema 或 Implementation 不属于标准 Operator Set 的 Operation。 |
| Signature | Signature；签名 | Callable 的具名 Argument/Result Structure，以及相关 Type、Shape 与 Role。 |
| Dynamic shape | Dynamic Shape；动态 Shape | 在表示域内可以变化的 Dimension 或 Relation。应写明 Symbol、Range 与 Guard，而不是笼统称整个模型“动态”。 |
| Guard | Guard；守卫条件 | 使用一个 Specialized Program 前必须成立的 Runtime 或 Selection-time Condition。 |
| Specialization | 特化；Specialization | 把 Program 限制在更窄的 Input/Shape/Configuration Domain，以得到更强的信息。 |
| Decomposition | Decomposition；算子分解 | 用一组定义明确的低层 Operation 替换高层 Operation。 |
| Functionalization | Functionalization；函数式化 | 在支持范围内，把 Mutation 或 Aliasing 改写成显式 Value Flow。 |
| Dialect | Dialect | 具名 IR Vocabulary 及其规则，例如 StableHLO。 |
| Operator set (opset) | Operator Set；Opset | 带版本的 Operator Definition 集合，尤其用于 ONNX。 |
| Lowering | Lowering；降层转换 | 把 Program 翻译成更接近 Target 或更低层的 Representation。 |
| Bufferization | Bufferization | 把 Tensor/Value Semantics 转成显式 Storage 与 Buffer Operation。 |
| Code generation | Code Generation；Codegen | 从低层 Representation 产生 Target Code、Device Binary 或 Command。 |
| Layout | Layout；数据布局 | Tensor Dimension 与 Element 的逻辑或物理排列；相关时必须说明具体 Convention。 |

## 执行与部署 {#execution-and-deployment}

| English term | 推荐简体中文写法 | 含义与使用说明 |
| --- | --- | --- |
| Inference engine | 推理引擎；Inference Engine | 加载模型状态并执行 Model Step 的系统，通常协调多个更低层 Backend。 |
| Serving | Serving；推理服务 | 面向请求、负责 Admission、Batching、Scheduling、Streaming、Cancellation 与服务目标的角色。 |
| Scheduler | Scheduler；调度器 | 决定哪些 Work 在何时、以怎样的分组与资源运行的组件。 |
| Runtime | Runtime；运行时 | 管理 Resource、启动 Work 并暴露 Completion/Error 的执行环境。有歧义时说明是 Framework、Model 还是 Device Runtime。 |
| Backend | Backend；后端 | Framework、Engine、Compiler 或 Runtime 背后的 Target-specific Implementation Path。应说明它属于哪个系统。 |
| Target | Target；目标平台 | Artifact 或 Plan 面向的 Hardware 与 Software Capability。 |
| Kernel | Kernel；设备 Kernel | 可由 Device 执行的具体 Implementation。不要把它当作高层 Operator 的同义词。 |
| Latency | 延迟；Latency | 定义明确的 Operation 或 Request Interval 所需时间。相关时说明起止点与 Percentile。 |
| Throughput | 吞吐量；Throughput | 在定义明确的 Workload 与 Concurrency 下，单位时间完成的 Work。 |
| Time to first token (TTFT) | 首 Token 延迟（TTFT） | 从定义的 Request Start 到第一个 Generated Token 可见的时间。 |
| Time per output token (TPOT) | 每输出 Token 时间（TPOT） | 按照说明过的 Aggregation Convention 计算的 Token 间 Decode 时间。 |

## 维护规则 {#maintenance}

一个术语在多个页面反复出现，或者不一致翻译会改变技术含义时，应加入本表。
不要把每个 Product-specific Class 或一次性短语都收进来。规范写法发生变化时，
必须同时更新本页的两个 Locale，并在同一次修改中修正受影响的公开页面。
