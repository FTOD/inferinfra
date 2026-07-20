---
title: 软件栈
description: 从八种角色理解 AI 推理软件栈中的抽象边界与优化目标。
tags:
  - software
  - inference-stack
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /software/
---

# 软件栈

AI 推理系统把模型定义和持续到来的请求转化为处理器真正执行的工作。在这两个端点之间，每一层都会向上层隐藏一部分细节，同时暴露新的优化选择。本页用八种角色来说明这些抽象边界。

:::info[如何阅读这张图]

这是一种**逻辑视图**，不是要求每个产品只能占据一个方框的规则。真实系统会有意跨越边界：服务系统可能内置模型执行器，执行引擎也可能优化计算图，算子库本身则包含 Kernel。应根据当前讨论的抽象来分类，而不是根据产品名称中是否包含“框架”“Runtime”或“引擎”。

第 1 层是位于软件栈之上的工作负载契约，物理硬件则是软件栈下方的载体。并非每个部署都会经过所有中间层。文中的例子用于帮助理解，并非产品推荐或完整目录。

本页中的 **ACL 指华为 AscendCL**。Arm Compute Library 是另一个项目，主要属于第 7 层的算子库。

:::

```text
模型语义与应用目标
          │
  1. 模型与推理算法
  2. 框架与模型表示
  3. 推理服务与请求调度
  4. 模型执行引擎
  5. 图/张量编译与优化
  6. 设备 Runtime 与命令提交
  7. 算子库与集合通信库
  8. 设备 Kernel 与算子实现
          │
 GPU / NPU / CPU / 其他加速器
```

从上到下，抽象的模型语义逐步被落实为特定执行策略和机器上的程序。能力与约束则沿反方向传播：可用数值类型、存储、互连、Kernel 和编译器支持共同决定了哪些高层选择真正可行。

## 分层概览 {#layer-summary}

| 层级 | 抽象什么 | 主要优化目标 |
| --- | --- | --- |
| [1. 模型与推理算法](./model-and-inference-algorithm.md) | 数学工作负载与输出语义 | 在计算、存储、通信和延迟约束下维持质量或正确性 |
| [2. 框架与模型表示](./framework-and-model-representation.md) | 张量程序、模型状态和可移植计算图 | 表达能力、忠实表示、计算图可见性与可移植性 |
| [3. 推理服务与请求调度](./inference-serving-and-request-scheduling.md) | 请求、队列、批次和请求级状态 | 端到端延迟、吞吐量、公平性、缓存复用与服务等级目标 |
| [4. 模型执行引擎](./model-execution-engine.md) | 能够执行 Prefill、Decode 或 Forward 的已加载模型 | 模型级延迟、内存容量、数值格式与并行执行 |
| [5. 图/张量编译与优化](./graph-tensor-compilation-and-optimization.md) | 把计算图或张量 IR 变换为目标程序 | 融合、数据布局、内存规划、代码生成与减少 Launch |
| [6. 设备 Runtime 与命令提交](./device-runtime-and-command-submission.md) | 设备、Context、Stream、Event、内存与 Kernel Launch | 降低调度开销、正确排序依赖并重叠数据传输与计算 |
| [7. 算子库与集合通信库](./operator-and-collective-libraries.md) | 稳定的计算原语和集合通信调用 | 复用针对形状和拓扑优化过的实现选择 |
| [8. 设备 Kernel 与算子实现](./device-kernels-and-operator-implementations.md) | 设备实际执行的分块并行程序 | 数据移动、局部性、Occupancy、向量化与专用计算单元利用率 |

点击层级名称可进入对应专题页。下方较短的章节用于说明各层如何衔接；专题页则分别展开每一层的契约、优化手段、常见失败模式和评估问题。

## 1. 模型与推理算法 {#1-model-and-inference-algorithm}

**抽象什么。** 这一层规定必须完成什么计算，以及什么样的输出是可接受的。它包括 Transformer Decoder、Vision Transformer、Diffusion、混合专家（MoE）路由等模型结构，也包括自回归采样或 Speculative Decoding 等围绕模型的推理算法。对于语言模型，可以把其契约粗略理解为“Token 加模型状态，产生 Logit 和更新后的状态”。

Llama 和 Qwen 是模型家族，ViT 是架构家族，而 Diffusion 和 MoE 是更广泛的计算模式；它们不是同一类别的软件产品。原始的 [Transformer 论文](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)、[Vision Transformer 论文](https://arxiv.org/abs/2010.11929)和 [Switch Transformer 论文](https://jmlr.org/papers/v23/21-0998.html)展示了模型结构的变化如何改变交给下层软件的工作负载。

**优化什么。** 架构和算法需要在模型质量、输出语义与激活 FLOPs、参数和键值缓存（KV cache）容量、内存带宽、通信量以及串行依赖之间进行权衡。有些变换保持语义不变，例如 [Speculative Decoding](https://proceedings.mlr.press/v202/leviathan23a.html) 可以减少目标模型的串行执行步数，同时保持目标分布。另一些选择，例如改变数值格式或模型结构，可能影响模型质量，必须作为准确率与系统效率之间的权衡来评估。

这里包含这一层，是为了明确工作负载边界。具体架构的规范说明属于[模型架构](../models/index.md)部分。

## 2. 框架与模型表示 {#2-framework-and-model-representation}

**抽象什么。** 框架向开发者暴露 Tensor、Operator、Module、Parameter、Device 和程序变换。PyTorch、TensorFlow 和 JAX 用于表达和组合模型计算。模型表示或中间表示（IR）则把程序的一部分捕获为包含算子、有类型的值、形状和已保存权重的计算图。ONNX 就是一种模型表示，而不是执行框架；它的 [IR 规范](https://onnx.ai/onnx/repo-docs/IR.html)定义了序列化计算图和标准算子语义。

这一区别很重要，因为框架程序可能包含导出的计算图无法表达的动态宿主语言行为。例如，JAX 在其[提前编译流程](https://docs.jax.dev/en/latest/aot.html)中，把 Python 函数追踪为 Jaxpr，再 Lower 到 StableHLO，最终为目标设备编译。PyTorch 同样跨越 Eager Execution、Graph Capture、Export 和 Compilation 等阶段。

**优化什么。** 首要目标是语义忠实、开发效率、模型状态复用和互操作性。对于推理系统，模型表示还决定下层能够观察到多少结构：静态形状、明确的数据类型、无副作用区域和标准算子都有利于计算图分区与编译。这一层可以携带量化和布局信息，但通常不决定最终使用哪个 Kernel 或如何进行设备调度。

## 3. 推理服务与请求调度 {#3-inference-serving-and-request-scheduling}

**抽象什么。** 这一层把本地模型执行变成可访问的服务。它负责请求 API、队列、准入与取消、流式返回、请求优先级、批处理、模型副本、可观测性和请求级状态。对于自回归模型，它还可能按 Token 调度 Prefill 和 Decode，并管理 KV cache Block 的生命周期与复用。

NVIDIA Triton Inference Server 是通用推理服务器，负责调度请求并把执行委托给 Backend。其[调度器文档](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/scheduler.html)介绍了默认、动态批处理、序列和 Ensemble 调度器。vLLM 与 SGLang 则把服务层和 LLM 特有的内存、执行策略紧密结合：[vLLM/PagedAttention 论文](https://doi.org/10.1145/3600006.3613165)研究了分块管理的 KV 内存与请求调度，[SGLang 论文](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)描述了通过 RadixAttention 复用前缀缓存。Text Generation Inference（TGI）也是把 LLM 服务与执行引擎结合起来的例子。

**优化什么。** 目标通常是端到端服务行为：首 Token 时间（TTFT）、Token 间延迟或每输出 Token 时间（TPOT）、请求延迟、吞吐量或 Goodput、长尾延迟、公平性，以及服务等级目标（SLO）的达成情况。Continuous Batching 能够提高利用率，但更大的 Batch 也可能增加排队延迟。Prefix Caching 可以避免重复计算，但只有当请求确实存在复用，且缓存策略能够产生 Hit 时才有收益。这些权衡无法只靠单个 Kernel 的延迟来判断。

模型副本放置和集群自动扩缩容位于请求/Token 调度器的更上层，不过具体产品也可能把这些职责打包在一起。

## 4. 模型执行引擎 {#4-model-execution-engine}

**抽象什么。** 执行引擎向上提供已加载的 Model 或 Session，接收调度好的 Tensor/Token Batch，并执行 Forward、Prefill 或 Decode。它会加载权重、维护模型执行状态、选择算子实现或 Backend、调用 Kernel，并返回 Tensor、Logit 或采样后的 Token。面向 LLM 的引擎通常还实现生成循环、KV cache 管理、采样和多设备并行。

ONNX Runtime 会根据有序的 [Execution Provider](https://onnxruntime.ai/docs/execution-providers/) 对模型计算图进行分区；OpenVINO Runtime 则通过统一的[推理接口](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html)使用设备插件。TensorRT-LLM、ONNX Runtime 和 OpenVINO 都是代表性例子，vLLM 与 SGLang 中负责模型执行的部分也属于这一层。

**优化什么。** 执行引擎在保持受支持语义的前提下，尽量减少模型级执行时间和内存占用。可选策略包括权重与 KV cache 布局、数值格式与量化、算子分发、计算图捕获复用、单个执行步内部的批处理、Tensor/Pipeline/Expert Parallelism，以及不受支持算子的 Fallback 行为。Backend 和模型覆盖范围也是这一层抽象的一部分：如果模型无法表示，或者某个算子悄悄退回慢速路径，那么快速路径本身没有意义。

TensorRT-LLM 也说明了为什么必须记录版本。它在历史上跨越模型定义、TensorRT Engine 构建、Runtime 执行与服务。当前 v1.3 预发布版本已经移除 TensorRT Backend，其[迁移指南](https://nvidia.github.io/TensorRT-LLM/legacy/tensorrt-backend-removal.html)说明 PyTorch 成为唯一执行 Backend。因此，具体系统页面应记录准确的 TensorRT-LLM 版本，而不能根据项目名称推断内部架构。

## 5. 图/张量编译与优化 {#5-graphtensor-compilation-and-optimization}

**抽象什么。** 编译器接收捕获到的计算图或张量 IR，输出 Lower 后的计算图、生成的 Kernel、对优化库的调用，或者面向目标硬件的可执行文件。编译可以提前发生，也可以在模型加载时发生，还可以针对实际观察到的形状即时发生。

常见变换包括常量折叠、死代码和冗余节点消除、代数重写、算子融合、布局传播、精度选择、计算图分区、Buffer 复用、内存规划，以及面向目标的代码生成。[XLA 架构](https://openxla.org/xla/architecture)把与目标无关的 StableHLO/HLO Pass，同 Backend 特有的优化和代码生成区分开来。Apache TVM 的[端到端编译器设计](https://www.usenix.org/conference/osdi18/presentation/chen)同样区分计算图级优化和张量程序级优化。

**优化什么。** 编译器会减少中间结果的数据移动与存储、算子和宿主 Launch 开销以及重复计算；它还会选择适合目标硬件的布局与指令。最终结果需要在执行速度、峰值内存、编译时间、动态形状覆盖、数值行为和可移植性之间取得平衡。

XLA、Apache TVM、TensorRT 和 PyTorch 编译路径都属于这一层。更准确地说，`torch.compile` 是用户入口 API，TorchInductor 是其默认编译器 Backend，详见 [PyTorch 编译器文档](https://docs.pytorch.org/docs/main/user_guide/torch_compiler/torch.compiler.html)。TensorRT 同时跨越这一层和第 4/6 层：Builder 编译网络并选择 Kernel，Runtime 则加载并执行序列化 Engine（参见 [TensorRT 的构建与 Runtime 阶段](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)）。

## 6. 设备 Runtime 与命令提交 {#6-device-runtime-and-command-submission}

**抽象什么。** 这一层通过 Device、Context、Module、内存分配、Stream/Queue、Event、数据复制、Kernel Launch 和同步，把设备呈现给宿主软件。它把执行引擎的计划转换为有序设备任务，但并不需要理解这些任务实现的是 Attention 还是一次 LLM Decode。

CUDA Runtime API 和 Driver API 都位于这一层。Runtime API 提供隐式 Context 与 Module 管理，Driver API 则暴露更细粒度的控制（参见 [CUDA Runtime 与 Driver API 的区别](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html)）。在 AMD 系统上，ROCm 是覆盖多种组件的软件平台；位于这一边界、与 CUDA Runtime 更接近的是 [HIP Runtime](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)。在华为昇腾系统上，[AscendCL](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)暴露 Device、Context、Stream、Memory、Model 与 Operator API，因此也会延伸到相邻层。

**优化什么。** Runtime 策略负责降低内存分配和命令提交开销，复用资源，正确排列依赖，并重叠宿主工作、设备计算、通信与数据移动。这里的“调度”是指通过 Stream 或 Queue 提交命令。更下层的 Driver、Firmware 和硬件负责最终把任务调度到物理执行资源上，而这些机制对于上层软件可能只部分可见。

这与第 3 层不同：服务调度器决定**哪些请求和 Token** 应当运行，设备 Runtime 则对**哪些数据复制、Kernel 与 Collective** 被提交进行排序。

## 7. 算子库与集合通信库 {#7-operator-and-collective-libraries}

**抽象什么。** 这类库提供矩阵乘法、卷积、Attention、Normalization 和集合通信等可复用调用。调用方指定 Tensor、形状、布局、数据类型，有时还会给出算法偏好；算子库负责选择或生成合适的实现。这样，执行引擎和编译器可以使用稳定接口，而不必各自维护面向不同设备的 Kernel。

[cuBLAS](https://docs.nvidia.com/cuda/cublas/index.html) 在 CUDA 之上提供 BLAS 和 GEMM 接口。[cuDNN](https://docs.nvidia.com/deeplearning/cudnn/latest/developer/graph-api.html)提供深度学习算子和小型 Operation Graph。[oneDNN](https://uxlfoundation.github.io/oneDNN/dev_guide_basic_concepts.html)把计算建模为由 Engine 在 Stream 中执行的 Primitive。通信库提供另一类原语：NVIDIA [NCCL](https://docs.nvidia.com/deeplearning/nccl/)提供能够感知拓扑的多 GPU Collective，例如 All-reduce、All-gather 与 Reduce-scatter。

**优化什么。** 算子库可以根据形状、布局、数据类型、设备代际和拓扑在不同实现间 Dispatch；可以预打包权重、选择 GEMM Tactic、融合受支持的 Epilogue，也可以选择 Collective Algorithm 与传输路径。其优化单元是可复用的 Primitive 或小型 Operation Graph，而不是完整模型或服务工作负载。

算子库和 Kernel 之间是接口边界，不一定对应两个二进制文件。算子库内部包含 Kernel，也可能即时生成 Kernel。因为调用方看到的是稳定的算子或 Collective API，所以它们主要归入这一层。

## 8. 设备 Kernel 与算子实现 {#8-device-kernels-and-operator-implementations}

**抽象什么。** Kernel 是设备实际执行的具体并行程序。GEMM、Attention、Softmax 和 Layer Normalization 是算子；它们的 Kernel 实现需要决定 Tile、Thread/Warp/Work-group 映射、Memory Space、向量宽度、同步、Pipeline 和硬件指令。一个算子可能 Launch 多个 Kernel，而一个融合 Kernel 也可能实现多个算子的一部分。

Kernel 可以用 CUDA C++、HIP C++、汇编或更高层的 Kernel DSL 编写。[Triton 语言与编译器论文](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)以分块张量程序作为抽象。这里的 **Triton Kernel Language 与第 3 层的 NVIDIA Triton Inference Server 不是同一个项目**。

**优化什么。** Kernel 优化直接面向机器，包括合并且对齐的内存访问、Cache 和片上存储复用、寄存器压力、Occupancy、向量/矩阵单元利用、指令组合、Software Pipelining、同步和融合。这些目标与具体形状和硬件密切相关。例如，[FlashAttention 论文](https://arxiv.org/abs/2205.14135)把 Attention 视为 I/O-aware 算法，并使用 Tiling 减少高带宽内存（HBM）与片上 SRAM 之间的数据传输。即使数学结果不变，这项优化也位于 Attention 数学定义的下层。

## 真实系统中的边界 {#boundaries-in-practice}

八种角色回答的是不同问题，并不是八个互斥的产品类别。

| 系统或术语 | 为什么会跨层 |
| --- | --- |
| PyTorch | 在第 2 层提供框架与 Eager Runtime；Graph Capture 和 `torch.compile` 进入第 5 层；Dispatch 最终触达第 7、8 层。 |
| vLLM 与 SGLang | 把请求调度、KV cache 策略、模型执行、分布式执行和自定义 Kernel 结合在一起，跨越第 3、4、8 层。 |
| NVIDIA Triton Inference Server | 提供第 3 层的服务与调度，再把模型执行委托给第 4 层 Backend。 |
| ONNX Runtime 与 OpenVINO Runtime | 暴露第 4 层 Session，应用第 5 层计算图优化，并连接第 6/7 层设备 Backend。 |
| TensorRT | Builder 执行第 5 层编译；Runtime 通过更下层的 CUDA 组件执行生成的 Engine。 |
| cuDNN 与 oneDNN | 向上提供第 7 层 Primitive API，同时在内部包含或生成第 8 层实现。 |

正确归类取决于问题本身。“vLLM 如何选择下一批请求？”属于第 3 层；“它的 Model Runner 如何构造下一次 Forward？”属于第 4 层；“它的 Attention Kernel 如何移动 KV 数据？”则属于第 8 层。

## 如何评估一项优化 {#how-to-evaluate-an-optimization}

只有当局部加速改善了带约束的端到端目标时，它才真正有价值。既要记录做出决策所在层的指标，也要记录在服务边界上观察到的最终效果。

| 层级 | 证据示例 |
| --- | --- |
| 模型/算法 | 质量指标、激活参数量、FLOPs/Token、KV bytes/Token、串行模型执行次数 |
| 表示/编译器 | 计算图覆盖率、Graph Break、编译时间、生成代码大小、规划后的峰值内存 |
| 服务 | TTFT、TPOT/Token 间延迟、请求延迟分布、SLO 下的 Goodput、公平性、Cache Hit Rate |
| 执行引擎 | 在明确 Batch 和序列形状下的 Prefill/Decode 时间与 Tokens/s，权重/KV/Workspace 内存，Backend 覆盖范围 |
| Runtime | Launch 与同步开销、数据复制和计算的重叠、内存分配行为、Stream 并发 |
| 算子库/Kernel | 算子延迟、实际带宽/FLOP Rate、Collective Bus Bandwidth、Occupancy、寄存器与片上存储使用量 |

每项结果仍然需要记录准确的模型、软件版本、数值格式、请求形状、Batch 或并发、硬件和拓扑。比较性结论属于[跨层分析](../analyses/index.md)，可以在那里明确并检验这些条件。

## 资料来源 {#sources}

以下一手论文为上文若干分层边界与优化示例提供了基础：

- Vaswani 等，[《Attention Is All You Need》](https://proceedings.neurips.cc/paper_files/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html)，NeurIPS 2017。
- Chen 等，[《TVM: An Automated End-to-End Optimizing Compiler for Deep Learning》](https://www.usenix.org/conference/osdi18/presentation/chen)，OSDI 2018。
- Tillet、Kung 与 Cox，[《Triton: An Intermediate Language and Compiler for Tiled Neural Network Computations》](https://www.eecs.harvard.edu/~htk/publication/2019-mapl-tillet-kung-cox.pdf)，MAPL 2019。
- Dao 等，[《FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness》](https://arxiv.org/abs/2205.14135)，NeurIPS 2022。
- Kwon 等，[《Efficient Memory Management for Large Language Model Serving with PagedAttention》](https://doi.org/10.1145/3600006.3613165)，SOSP 2023。
- Zheng 等，[《SGLang: Efficient Execution of Structured Language Model Programs》](https://papers.nips.cc/paper_files/paper/2024/hash/724be4472168f31ba1c9ac630f15dec8-Abstract-Conference.html)，NeurIPS 2024。

官方文档链接放在正文相应论断附近。这些链接已于 2026-07-20 检查；当软件行为随版本变化时，具体系统页面应固定到某个版本或 Commit。

[返回技术指南概览](../index.md)。
