---
title: "第 4 层：图/张量编译与优化"
description: Graph/Tensor IR 与目标约束如何成为带 Guard 的可执行程序。
tags:
  - software
  - inference-stack
  - compiler
last_reviewed: 2026-07-21
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 5
slug: /software/graph-tensor-compilation-and-optimization/
---

# 第 4 层：图/张量编译与优化 {#layer-5-graph-tensor-compilation-and-optimization}

## 概要 {#summary}

这一层把可检查的 Graph/Tensor 中间表示（IR）变成针对一个或多个 Target 的程序。结果可以包含 Generated Kernel、Operator/Collective Library Call、Memory Plan、Host-side Control Code 和 Runtime Guard。

编译可以在部署前、Engine 加载模型时或观察到具体 Shape 后即时发生。Compiler 的本质任务是把语义计算逐步具体化为合法的目标执行，而不只是“让一张图更快”。

## 输入 {#abstraction-boundary}

### 上游输入 {#upstream-inputs}

计算通常来自[第 1 层面向编译的契约](./1-model-and-inference-algorithm.md#compiler-contract)，有时由第 3 层发起 Compile Request。它应包含：

- Graph/Region 结构与 Entry Point；
- Typed Value、Shape、Symbolic Constraint、Constant 与 Parameter；
- Operator Definition、Version、Attribute 与 Numerical Semantics；
- Effect、Alias、Mutation 与 Ordering Constraint；
- 可选 Layout、Sharding、Placement、Quantization、Sparsity 与 Source Metadata。

Compiler 还可能从 Runtime/Library 获取 Target Capability：支持的 Instruction、Memory Space、Operator Implementation、Collective、Alignment Rule 与 Resource Limit。

### 本层参数 {#layer-local-parameters}

编译参数包括 Target Architecture、Optimization Level、允许的 Precision Change、Dynamic-shape Policy、Specialization Profile、Workspace/Memory Limit、Fusion Policy、Autotuning Budget、Determinism Rule、Fallback/Partition Policy 与 Tuning Cache。

它们指导编译；运行时 Input Tensor 和模型权重是 IR Value 或 Packaged Data，不是 Compiler Knob。

### 具体输入示例 {#input-example}

```text
IR:
  func linear_gelu(%x: f16[B,128], %w: f16[128,256], %bias: f16[256])
    constraints: 1 <= B <= 32
    %m = matmul(%x, %w)       : f16[B,256]
    %a = add(%m, %bias)       : f16[B,256]
    %y = gelu(%a)             : f16[B,256]
    return %y

目标描述：
  GPU 架构 G；可用 Library GEMM；Device Memory Space

本层参数：
  profiles = [B: 1..8, B: 9..32]
  precision = preserve-f16
  workspace_limit = 64 MiB
  autotune_budget = 20 candidates
```

IR 是上游计算；Profile、Workspace Limit 与 Search Budget 属于本层；推理时实际传入的 `%x` 不属于编译输入。

## 内部抽象 {#internal-abstraction}

Compiler 通常使用多个相关 IR Level，而非一张万能 Graph：

| IR 层级 | 表示的信息 |
| --- | --- |
| Graph/Region IR | Operator、Tensor Value、Control Flow、Effect 与 Symbolic Shape |
| Fused/Partitioned Graph | 合法 Region、Backend/Device Assignment 与 Boundary Value |
| Tensor/Loop IR | Iteration Domain、Reduction、Indexing Map、Tile 与 Layout |
| Bufferized IR | Storage Object、Memory Space、View、Lifetime、Alias 与 Copy |
| Runtime/Command IR | Kernel/Library Call、Host Logic、Dependency 与 Entry-point ABI |
| Target Code | Device Instruction/Binary 与 Host Executable Code |

每次 Lowering 都应保留足以证明下一层表示实现上一层语义的信息。高层意图在 Operator 被 Decompose 后也可以作为 Attribute 保留。

### 具体抽象示例 {#abstraction-example}

输入 Graph 可以连续表示为：

```text
graph IR:
  y = gelu(add(matmul(x, w), bias))

fused-region IR:
  y = gemm_epilogue(x, w, bias, activation=gelu)

buffer/command IR:
  workspace = alloc(48 MiB)
  call gemm_plan_17(x_ptr, w_ptr, bias_ptr, y_ptr, workspace, B)
```

Fused Region 表示“哪些工作可以一起执行”；Command Form 则进一步确定 Library Plan 与 Physical Buffer。它们都不只是 Source Graph 的另一种序列化。

XLA GPU 架构包含 HLO Scheduling 与 Buffer Assignment，随后选择 Library Call 或 Code Generation。TVM 的设计也区分 Graph-level 与 Tensor-program Transformation。

## 优化与决策 {#optimization-targets}

优化作用在能暴露所需事实的 IR Level 上：

| 变换或搜索 | 所需抽象 | 权衡或不变量 |
| --- | --- | --- |
| Constant Folding、DCE、Algebraic Rewrite | Graph Semantics 与 Effect | Numerical Legality 与 Side Effect |
| Fusion 与 Graph Partition | Dependency、Backend Coverage、Boundary Cost | Register/Live-state 增长与 Portability |
| Layout Propagation 与 Conversion Placement | Tensor Layout 与后续 Operation | 局部 Kernel 速度与转换成本 |
| Precision/Quantization Lowering | Numerical Intent 与 Target Support | Accuracy、Overflow 与 Calibration Contract |
| Tiling、Vectorization、Instruction Selection | Tensor/Loop IR 与硬件资源 | Shape Coverage 与 Resource Pressure |
| Buffer Reuse 与 Memory Planning | Lifetime、Alias 与 Memory Space | Peak Memory 与 Parallelism |
| Shape Specialization | Symbolic Constraint 与 Profile | Runtime Guard、Code Size 与 Compile Latency |
| Library-plan/Kernel Search | Candidate 与 Measurement Policy | Build Time、Cache Validity 与 Determinism |

对示例而言，Compiler 可以证明 `matmul + bias + GELU` 符合某个 Fused Epilogue，选择 `gemm_plan_17` 并复用一块 Workspace。如果 `B<=8` 与 `9<=B<=32` 的最优 Plan 不同，就应发出带独立 Guard 的 Variant；不能因为 `B=4` 很快就把该 Variant 用到 Guard 之外。

编译质量需要平衡 Runtime、Peak Memory、Compile Time、Artifact Size、Numerical Behavior、Dynamic-shape Coverage 与 Portability。

## 输出契约 {#output-contract}

交回 Execution Engine 与 Runtime 的编译 Artifact 应按需包含：

- 具名 Entry Point 与应用二进制接口（ABI）；
- 接受的 Shape/Type，以及 Specialization 的 Guard/Dispatch Logic；
- Constant 与 Transformed/Packed Weight 及其解释；
- Buffer Size、Alignment、Memory Space、Lifetime 与 Workspace Requirement；
- 有序 Generated Kernel、Library/Collective Call 与 Dependency；
- Target Architecture 和 Runtime/Library Compatibility Requirement；
- Fallback Partition 或显式 Unsupported Diagnostic；
- Debug/Validation 所需 Source/IR Mapping 与 Numerical Metadata。

示例输出可以是一个带两个 Entry Variant、各自 `B` Guard、`gemm_plan_17` 类 Library Dependency、48 MiB Workspace 和 Buffer Binding ABI 的 Module。这个优化后的 Runtime IR 加 Target Binary 本身就是输出，无须额外 Graph Format。

## 代表性系统 {#representative-systems}

| 系统或入口 | 本层角色 |
| --- | --- |
| XLA | 优化 HLO 并通过 Backend 产生 Target Executable |
| Apache TVM | 面向多 Target 变换 Graph 与 Tensor Program |
| `torch.compile` | PyTorch 面向用户的编译入口 |
| TorchInductor | `torch.compile` 默认 Compiler Backend |
| TensorRT Builder | 从 Network 与 Config 构建 Target-specific Serialized Engine |

这些产品会跨层。TensorRT Builder 属于第 4 层，其 Runtime/Execution Context 则参与第 3、5 层。

## 常见失败模式 {#common-failure-modes}

| 问题 | 丢失或错误的信息 | 症状 |
| --- | --- | --- |
| 优化前 Graph Break | 不支持的 Source Behavior | Fusion Region 小、Dispatch Overhead 高 |
| 不可靠 Algebraic Rewrite | 忽略 Numerical/Effect Semantics | 静默错误结果 |
| 过度特化 | 缺少真实 Shape Distribution | Recompilation Storm 与 Artifact 膨胀 |
| 局部 Layout Choice | Cost 中漏掉后续组件所需的 Conversion | Operator 更快但 Graph 更慢 |
| 复用仍存活 Value 的 Buffer | Lifetime/Alias Analysis 错误 | 数据破坏 |
| 隐藏 Library/Runtime Dependency | Artifact Compatibility 不完整 | 部署目标加载或执行失败 |
| 在错误 Target 复用 Autotune Cache | Cache Key 缺少软硬件上下文 | 无效或次优 Plan |

## 评估问题 {#evaluation-questions}

- Compiler Input 的精确 IR 与 Target/Config 是什么？
- 每项优化由哪一级抽象负责？
- 有多少工作负载能在没有 Graph Break/Fallback Partition 时编译？
- 哪些 Shape 触发 Guard、Dispatch 或 Recompile？
- 哪些 Fusion/Layout 决策真正减少端到端数据移动或 Launch？
- Compile Latency、Build/Runtime Peak Memory、Artifact Size 和 Cache Behavior 如何？
- 输出是否说明 ABI、Compatibility、Workspace 与 Dependency？
- Precision/Algebraic Transformation 后是否检查数值行为？

## 相关层级 {#related-layers}

- 语义 IR 来源：[模型、推理算法与统一表示](./1-model-and-inference-algorithm.md)
- 发起 Compile Request 并加载结果的组件：[模型执行引擎](./3-model-execution-engine.md)
- 执行 Command 的组件：[设备 Runtime 与命令提交](./5-device-runtime-and-command-submission.md)
- 提供 Primitive 的组件：[Operator 与集合通信库](./6-operator-and-collective-libraries.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [XLA:GPU 架构概览](https://openxla.org/xla/gpu_architecture)。
- Chen 等，[《TVM: An Automated End-to-End Optimizing Compiler for Deep Learning》](https://www.usenix.org/conference/osdi18/presentation/chen)，OSDI 2018。
- [PyTorch Compiler 文档](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html)。
- [TensorRT 工作原理](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)。

资料与链接检查于 2026-07-21。
