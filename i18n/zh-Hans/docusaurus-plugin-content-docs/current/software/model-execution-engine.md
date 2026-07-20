---
title: "第 4 层：模型执行引擎"
description: 已加载的模型或 Session 如何把调度后的输入转换为完整推理步骤。
tags:
  - software
  - inference-stack
  - execution-engine
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 5
slug: /software/model-execution-engine/
---

# 第 4 层：模型执行引擎 {#layer-4-model-execution-engine}

## 概要 {#summary}

模型执行引擎向上提供已加载的 Model 或 Session。它接收服务调度器选出的 Tensor Batch 或 Token Step，并执行 Forward、Prefill 或 Decode。执行引擎协调完整模型的执行；更下层负责计算图编译、设备任务提交和具体算子实现。

在这一层，模型覆盖范围、数值格式、持久执行状态和多设备策略会共同形成可执行的模型级计划。

## 抽象边界 {#abstraction-boundary}

执行引擎通常负责：

- 加载、转换、分片和存储模型权重；
- 创建 Session 或可执行模型实例；
- 绑定输入、输出、Workspace 和持久状态；
- 选择 Backend 或算子实现；
- 调用 Forward、Prefill 或 Decode；
- 管理 LLM 的 KV cache 布局与生成循环状态；
- 执行 Tensor、Pipeline、Data 或 Expert Parallelism；
- 在优化路径无法处理某个算子或形状时执行 Fallback。

ONNX Runtime 根据有序的 [Execution Provider](https://onnxruntime.ai/docs/execution-providers/)对计算图进行分区。OpenVINO 则提供由[设备 Plugin 和执行模式](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html)支持的统一推理接口。vLLM 和 SGLang 等 LLM 系统也包含模型执行组件，尽管它们同时覆盖服务层和 Kernel 层。

## 优化什么 {#optimization-targets}

执行引擎在保持受支持语义和可预测行为的前提下，减少模型级执行时间和内存占用。重要决策包括：

| 决策 | 模型级影响 |
| --- | --- |
| 权重与 KV cache 布局 | 容量、局部性与转换开销 |
| 数值格式与量化 | 容量、带宽、快速路径覆盖和质量 |
| Backend 或算子 Dispatch | 覆盖范围与实际性能 |
| Graph 或 Command Capture 复用 | 重复步骤中的宿主与 Launch 开销 |
| Workspace 与 Buffer 复用 | 峰值内存与分配开销 |
| 并行策略 | 单设备内存、通信量与关键路径 |
| Fallback 策略 | 正确性覆盖与性能断崖 |

因此，执行引擎需要的不只是快速 Kernel。部署可能受限于权重容量、KV cache 增长、算子之间的同步点，或者一个破坏整条优化路径的不支持节点。

## 与相邻层的区别 {#adjacent-layers}

- **服务调度器**决定应运行哪些请求或 Token Step。
- **执行引擎**决定如何实现选中的模型步骤。
- **编译器**变换捕获到的计算图和张量程序。
- **设备 Runtime**提交数据复制、Kernel 和 Collective。
- **算子库和 Kernel**实现执行引擎所需的计算原语。

这些是逻辑边界。TensorRT、ONNX Runtime、OpenVINO、TensorRT-LLM、vLLM 和 SGLang 都会打包多个角色。描述这些系统时，应明确一项论断针对哪个角色，并在架构随版本变化时固定具体版本。

## 评估问题 {#evaluation-questions}

- 哪些模型结构、算子、形状和数值格式具有原生路径？
- 遇到不支持的算子或形状时会发生什么？
- 权重、KV cache、Workspace 和临时 Buffer 分别占用多少内存？
- 在明确的 Batch 和序列形状下，Prefill 与 Decode 耗时是多少？
- 哪些 Graph Capture 或编译产物会跨步骤复用？
- 执行计划假设了什么并行方式和拓扑？
- 在选定精度下，是否与参考实现进行输出检查？

## 相关层级 {#related-layers}

- 上一层：[推理服务与请求调度](./inference-serving-and-request-scheduling.md)
- 下一层：[图/张量编译与优化](./graph-tensor-compilation-and-optimization.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [ONNX Runtime Execution Provider](https://onnxruntime.ai/docs/execution-providers/)。
- [OpenVINO 推理设备与模式](https://docs.openvino.ai/2025/openvino-workflow/running-inference/inference-devices-and-modes.html)。
- [TensorRT 构建与 Runtime 阶段](https://docs.nvidia.com/deeplearning/tensorrt/latest/architecture/how-trt-works.html)。
