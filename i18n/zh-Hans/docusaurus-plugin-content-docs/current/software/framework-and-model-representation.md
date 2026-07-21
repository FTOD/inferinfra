---
title: "第 2 层：框架与模型表示"
description: 模型程序、状态、签名和捕获策略如何成为显式模型契约与面向编译器的 IR。
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 3
slug: /software/framework-and-model-representation/
---

# 第 2 层：框架与模型表示 {#layer-2-framework-and-model-representation}

## 概要 {#summary}

这一层把语义丰富的编程环境中表达的模型，变成部署软件可以调用、检查、变换和验证的显式契约。Python Method、Module Parameter、符号维度、Mutation 与 Custom Operation 会在此变成明确表示，或被有意留在表示之外。

PyTorch、TensorFlow 和 JAX 是编程框架；ONNX 与 StableHLO 是模型/程序中间表示（IR）。TensorFlow SavedModel 或 PyTorch `ExportedProgram` 则是包含不止一张算子图的打包制品。这些类别彼此交互，但不能互换。

核心问题是：

> 对哪些输入和状态，这个制品与源程序含义相同？哪些事实足够显式，能让 Consumer 依赖？

## 输入 {#layer-input-contract}

这里的“输入”有三种容易混淆的含义：

| 含义 | 示例 |
| --- | --- |
| **第 2 层的输入** | Source Program、模型状态、第 1 层工作负载契约和 Export 配置 |
| Capture Input/Specification | 一个 `f16[4,128]` 样例 Tensor，外加第一维动态的声明 |
| Runtime Model Input | 推理时实际传给导出 Entry Point 的 Tensor |

模型权重是数学运算的 Operand，也是 Capture 的输入，但应用通常不会在每次运行时调用中重新传入它。

### 来自第 1 层的上游输入 {#upstream-inputs}

[第 1 层](./model-and-inference-algorithm.md#downward-contract)提供：

- `forward`、`prefill`、`decode` 等具名计算；
- 源 Tensor 运算、控制流与调用结构；
- 模型 Parameter、Buffer、Constant 和持久/请求级 State；
- 公开输入输出含义，以及所需预处理/后处理；
- Shape Family、Dtype、数值意图、Effect 和顺序约束；
- 允许的近似与要求的输出语义。

这些事实最初可能分散在源码、Module Object、Checkpoint Metadata、Tokenizer/Config 文件和文档中。

### 本层参数 {#layer-local-parameters}

Capture/Export 参数包括样例值、Dynamic Shape 声明、Strictness、Decomposition Table、目标 Operator Set/Dialect、Custom Operator Registration、Constant Folding 策略，以及验证输入和容差。

它们决定“构造哪一种表示”，不同于模型权重、一次调用的数据和后续 Compiler 优化开关。

### 具体输入示例 {#input-example}

```text
源程序：
  forward(x) = relu(linear(x, weight, bias))

模型状态：
  weight: f16[256,128]
  bias:   f16[256]

Capture Input/Specification：
  example x: f16[4,128]
  dynamic dimension B = x.shape[0], 1 <= B <= 32

本层参数：
  export entrypoint=forward
  decompose linear=true
  target operator set=portable-set-vN
  strict=true
```

样例值 `x[4,128]` 只是 Capture 时使用的证据；只有独立的 Dynamic Shape Policy 定义了 `B`，导出的运行时签名才会承诺 `x[B,128]`。

## 内部抽象 {#abstraction-boundary}

第 2 层把宿主语言对象与行为转成一个**带显式角色和有效性约束的 Typed Graph/Package**：

| 实体 | 表示的信息 |
| --- | --- |
| Entry Point/Signature | 具名 User Argument/Result 及其嵌套结构 |
| Graph/Region | Operator 与数据/控制依赖 |
| Typed Value | Rank、Dtype、Shape Symbol、Constant，以及可选 Placement/Layout 事实 |
| State Binding | Value 属于 Parameter、Buffer、Constant、Caller Input 还是 Updated State |
| Effect/Alias Relation | Mutation、View、随机性、I/O 与顺序要求 |
| Shape Domain/Guard | 静态、符号、范围、关系和特化约束 |
| Operator Schema | Namespace、Version、Attribute、Custom Definition 与数值含义 |
| Package Metadata | State Dictionary、Producer/IR Version、Entry Point 与外部依赖 |

这一抽象使每个 Consumer 无须复现完整 Python Interpreter 和 Framework Object Model。

### 具体抽象示例 {#abstraction-example}

上面的输入可以成为与格式无关的伪 IR：

```text
graph(%weight: parameter f16[256,128],
      %bias:   parameter f16[256],
      %x:      user_input f16[B,128])
  constraints: 1 <= B <= 32
  %w_t = transpose(%weight, [1,0])   # f16[128,256]
  %z   = matmul(%x, %w_t)            # f16[B,256]
  %a   = add(%z, %bias)              # 在 Batch 维广播 bias
  %y   = relu(%a)                    # f16[B,256]
  return user_output %y
```

它表达的不只是四个算子名：`weight` 和 `bias` 是绑定的模型状态，`x` 是 Caller Data，`B` 的范围为 1 到 32，输出保留该 Symbol；它还没有选择 GEMM Kernel 或物理 Buffer Schedule。

### 捕获并分类行为 {#capture}

Tracing 用代表性输入观察操作；Scripting 或显式构图能更直接地描述控制流；Export 常把 Tracing、符号推理和声明约束组合起来。Capture 必须把源码行为归类为：

- **动态表示：** 保留在 IR 的 Conditional/Loop 中；
- **特化并加 Guard：** 只对某个输入子集有效；
- **导出时求值：** 保存为 Constant；
- **不支持或留在图外：** 失败、Graph Break 或回退到源 Framework。

[`torch.export`](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)记录 Tensor 计算与有效性约束。JAX 把函数 Trace 成静态类型的 [Jaxpr](https://docs.jax.dev/en/latest/jaxpr.html)；动态分支需要合适的 Primitive，而不能对 Traced Value 使用普通 Python 分支。

### 显式化状态与副作用 {#state-and-effects}

可用表示必须区分 User Input、Parameter、Constant、Buffer、Output 和 Updated State，并在支持时记录 Alias、Mutation、随机性、通信与 I/O。Functionalization 可以把隐式更新变成显式 Value Flow：

```text
隐式：cache.update(position, new_kv); return logits
显式：(logits, cache_next) = decode(token, position, cache, weights)
```

这样 Scheduler 可以推理 Ownership，Compiler 可以推理 Dependency。它并不要求物理复制整个 Cache；后续 Memory Planner 可以证明 In-place Reuse 安全。

### 定义 Shape Domain {#shapes-and-guards}

“Dynamic Shape”不是一个布尔值。抽象应区分静态维度、共享 Symbol、范围/关系、Runtime Guard 和 Data-dependent Size。`torch.export` 可以记录 Range Constraint；StableHLO Tensor Type 可以有动态 Dimension，同时保持已知 Rank。目标表示若不能表达全部源约束，就必须在其他位置保留、显式缩小输入域或拒绝转换。

### 规范化算子词汇 {#operator-normalization}

Framework API 通常比可移植/Backend Operator Set 更广。表示层可以 Inline Module Call、Canonicalize 调用形式、Decompose Composite、保留语义重要的 Custom Operation、附加 Namespace/Version，并插入显式 Cast 或 Quantization Operation。Decomposition 是兼容性权衡：把 Fused Attention 拆成 Primitive 可能扩大覆盖，却抹去专用实现需要的意图。

### 验证与打包 {#verification-and-packaging}

这一层可以推断中间 Type/Shape、验证 Schema/Constraint、在代表性和边界输入上对比 Source 与 Export，并序列化所需状态和版本信息。序列化只证明可重建，不能单独证明语义等价或目标支持。

## 优化与决策 {#optimization-targets}

首要目标是**表示质量**：

| 目标 | 能力 | 常见代价 |
| --- | --- | --- |
| 语义忠实度 | 在承诺输入域内正确 | 保留难以 Lower 的 Effect/高层操作 |
| 表达能力 | 动态控制流、状态和非常规操作 | Consumer 更复杂、可移植性更低 |
| 可分析性 | 全局变换、内存推理和验证 | 显式 State/Effect 与受限源码行为 |
| 可移植性 | 跨 Framework/Backend 交换 | 更小公共算子集与 Decomposition |
| 特化程度 | 更强 Shape 事实和更简单下游代码 | Guard、多制品与编译/Code Size 成本 |
| 可调试性 | Source-to-IR 映射与可解释失败 | 更多 Metadata |

本层优化包括 Functionalization、Canonicalization、Decomposition、Constant Folding、Dead-code Elimination、Shape Inference 和选择性特化。在线性层示例中，Decomposition 暴露 Transpose、Matmul、Add 和 ReLU 供可移植 Consumer 使用；保留 `linear` 则可能为支持它的 Consumer 保存有用意图。

依赖 Target 的 Fusion、Layout Search、Bufferization、Kernel Scheduling 与 Code Generation 主要属于[第 5 层](./graph-tensor-compilation-and-optimization.md)。

## 输出契约 {#downward-contract}

软件栈并非线性：Serving 需要可调用模型，Engine 与 Compiler 需要可检查计算。同一制品可以提供两种 View。

### 面向服务与执行的可调用契约 {#callable-contract}

- 具名 Entry Point 及其用途；
- 公开 Argument/Result Tree、Dtype/Rank/Shape Domain 与 Optional Value；
- 打包状态与 Caller-owned State，以及初始化、更新和 Lifetime；
- Result 含义和仍位于制品外的预处理/后处理；
- 输入超出表示域时的预期失败。

### 面向编译的可检查契约 {#compiler-contract}

- Graph/Region 的数据与控制依赖；
- Operator Semantics、Version、Attribute 与 Custom Definition；
- Typed Value、Constant、Symbolic Constraint 与 Guard；
- Parameter/Buffer Binding 与显式状态更新；
- Alias、Effect、Ordering、Quantization 与 Sparsity Semantics；
- 可选 Source、Module、Layout、Placement 与 Sharding Metadata。

对本例而言，输出包包含上述 Graph、保存的 `weight/bias`、签名 `x[B,128] -> y[B,256]`、约束 `1<=B<=32` 和 Operator/Dialect Version；它有意不决定 Kernel、最终 Buffer Reuse 与 Stream Assignment。

`ExportedProgram` 包含 Graph、Graph Signature、State、Constant 与 Constraint。TensorFlow [SavedModel](https://www.tensorflow.org/guide/saved_model)包含序列化 Signature 和 State。[ONNX Model](https://onnx.ai/onnx/repo-docs/IR.html)包含版本化 Graph、Typed Input/Output、Initializer、Operator-set Import 与 Metadata。

## 更多边界示例 {#additional-examples}

### 特化与动态控制流 {#example-control-flow}

```python
def forward(x):
    if x.shape[1] == 128:
        return fast_projection(x)
    return general_projection(x)
```

用 `x.shape == [4,128]` Capture，可能得到特化分支加 Guard、包含两条分支的 IR Conditional，或 Graph Break/Fallback。三者都可能在样例输入上运行，但承诺不同的输入域与可移植性。

### 自回归状态 {#example-decode}

```text
decode(token_ids: i64[B,1], positions: i64[B],
       kv_cache: request_state Cache[B,L,...])
  -> (logits: f16[B,V], kv_cache_next: request_state Cache[B,L+1,...])
```

该签名表明 Cache 由请求独占、跨调用更新，并与权重逻辑分离。第 3 层可调度请求身份，第 4 层可绑定物理 Block，第 5 层可保留更新依赖。

### 量化状态 {#example-quantization}

一个 `u8[256,64]` Blob 无法说明它存的是 Integer、Packed INT4 还是私有 Layout。可用表示还需要 Logical/Expressed Type、Scale 与 Zero Point 粒度、Quantized Axis、Group Size、Packing Order 和 Rounding/Saturation Semantics。StableHLO 有 Quantized Tensor Type；ONNX 可以用 [`QuantizeLinear`](https://onnx.ai/onnx/operators/onnx__QuantizeLinear.html)等算子表示线性量化。

## 常见失败模式 {#common-failure-modes}

| 问题 | 缺失或混淆的信息 | 后果 |
| --- | --- | --- |
| Graph Break | Tensor 语义依赖未捕获的宿主行为 | 失去可移植性和更大优化区域 |
| 过度特化 | 把样例值误当作承诺输入域 | Guard Failure 或 Recompilation 增长 |
| 隐藏 State/Mutation | 更新不在 Signature/Effect Model 中 | 不安全复用或无法调度请求 |
| 不支持/自定义算子 | Producer 与 Consumer 无共享语义 | Export 失败、Plugin 或 Fallback |
| 丢失 Quantization/Layout 含义 | 只保留物理字节 | 错误结果或无法使用 Fast Path |
| Dialect/Opset 不匹配 | 语法可读但语义版本不同 | 拒绝加载或不兼容 |
| Wrapper 不匹配 | Tokenizer、Nested Argument 或输出名改变 | 数值正确的 Graph 仍不可用 |

## 评估问题 {#evaluation-questions}

- 哪些值是 Runtime Input、Model State、Capture Example 和第 2 层参数？
- 制品承诺怎样的公开 Signature 与 Input Domain？
- 哪些源码行为是动态、Guarded、Constant、Rejected 或 Fallback？
- State、Mutation、Alias、Randomness 与 Ordering 是否显式？
- 下游变换看到的确切抽象是什么？
- Consumer 必须支持哪些 Operator/Dialect/Custom Definition？
- Decomposition 保留还是抹去了 Attention、Quantization、Sparsity 意图？
- 不依赖原 Python Object 能否加载？是否在 Capture Example 之外验证等价性？

## 相关层级 {#related-layers}

- Producer：[模型与推理算法](./model-and-inference-algorithm.md)
- 可调用契约 Consumer：[推理服务与请求调度](./inference-serving-and-request-scheduling.md)
- 执行 Consumer：[模型执行引擎](./model-execution-engine.md)
- IR Consumer：[图/张量编译与优化](./graph-tensor-compilation-and-optimization.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [ONNX 中间表示规范](https://onnx.ai/onnx/repo-docs/IR.html)。
- [StableHLO 规范](https://openxla.org/stablehlo/spec)。
- [`torch.export` 编程模型](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/programming_model.html)。
- [`torch.export` API 参考](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/export/api_reference.html)。
- [JAX：Jaxpr 语言](https://docs.jax.dev/en/latest/jaxpr.html)。
- [TensorFlow SavedModel 指南](https://www.tensorflow.org/guide/saved_model)。

资料与链接检查于 2026-07-21。
