---
title: "第 6 层：设备 Runtime 与命令提交"
description: 宿主软件如何管理设备并提交有序的计算、通信和数据移动任务。
tags:
  - software
  - inference-stack
  - device-runtime
last_reviewed: 2026-07-20
status: active
kind: software
software_categories:
  - stack-layer
sidebar_position: 7
slug: /software/device-runtime-and-command-submission/
---

# 第 6 层：设备 Runtime 与命令提交 {#layer-6-device-runtime-and-command-submission}

## 概要 {#summary}

这一层通过 Device、Context、Module、内存分配、Stream/Queue、Event、数据复制、Kernel Launch 和同步，把加速器呈现给宿主软件。它把执行计划转换为有序设备任务，但不需要知道某次 Launch 实现的是 Attention 还是 LLM Decode。

Runtime 是模型感知软件与设备 Driver、Firmware 和硬件调度器之间的控制边界。

## 抽象边界 {#abstraction-boundary}

执行引擎提供 Buffer 和操作依赖图，Runtime 则提供以下机制：

- 发现和选择设备；
- 创建 Context 并加载可执行 Module；
- 分配、映射、复制和释放内存；
- 在 Stream 或 Queue 上加入 Kernel 与 Collective；
- 记录 Event 并表达依赖；
- 同步宿主与设备任务；
- 报告异步错误和设备状态。

CUDA 在这一边界同时提供 Runtime API 和 Driver API。Runtime API 提供隐式 Context 与 Module 管理，Driver API 暴露更显式的控制，详见 NVIDIA 的 [API 对比](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html)。在 AMD 平台上，ROCm 是更广泛的软件平台，而 [HIP Runtime](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)更接近这一层。华为 [AscendCL](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)也暴露 Device、Context、Stream、Memory、Model 与 Operator API，因此会延伸到相邻层。

## 优化什么 {#optimization-targets}

| 机制 | 优化机会 |
| --- | --- |
| 内存池与可复用分配 | 降低分配延迟和碎片化 |
| 异步复制与 Stream | 重叠传输、通信和计算 |
| Event 与依赖跟踪 | 避免不必要的宿主或设备同步 |
| Command 或 Graph 复用 | 降低重复提交与 Launch 开销 |
| Pinned 或 Mapped Host Memory | 改善或绕过特定传输路径 |
| Context 与 Module 复用 | 避免重复初始化和加载 |

正确排序是第一要求：只有依赖和 Buffer 生命周期仍然有效时，重叠才有价值。更多 Stream 不会自动产生更多并行；硬件资源、依赖关系和下层调度共同决定排队任务能否并发执行。

## 两种“调度” {#two-meanings-of-scheduling}

第 3 层和第 6 层都使用“调度”一词，但决策对象不同：

| 服务调度器 | 设备 Runtime |
| --- | --- |
| 选择请求、序列或 Token Step | 排列数据复制、Kernel 与 Collective |
| 关注优先级、SLO 和公平性 | 关注依赖、Stream 和 Event |
| 操作请求级状态 | 操作 Buffer 与命令完成状态 |

Driver、Firmware 和硬件还会进一步把提交的任务映射到物理执行单元。上层软件可以观察，却不一定能完整控制这一过程。

## 评估问题 {#evaluation-questions}

- 宿主在内存分配、Launch、同步或等待上花费多少时间？
- 时间线上哪些传输和 Kernel 真正发生重叠？
- Context、Module、Graph 和内存分配是否跨推理步骤复用？
- 哪些地方引入了隐式同步？
- 如何呈现和定位异步错误？
- Stream 数量与命令粒度是否匹配硬件可用并发能力？

## 相关层级 {#related-layers}

- 上一层：[图/张量编译与优化](./graph-tensor-compilation-and-optimization.md)
- 下一层：[算子库与集合通信库](./operator-and-collective-libraries.md)
- 请求调度：[推理服务与请求调度](./inference-serving-and-request-scheduling.md)
- 总览：[软件栈](./index.md)

## 资料来源 {#sources}

- [CUDA Runtime API：Driver 与 Runtime API 的区别](https://docs.nvidia.com/cuda/cuda-runtime-api/driver-vs-runtime-api.html)。
- [HIP 编程模型](https://rocm.docs.amd.com/projects/HIP/en/latest/understand/programming_model.html)。
- [AscendCL 应用开发概览](https://www.hiascend.com/document/detail/en/canncommercial/800/appdevg/aclcppdevg/aclcppdevg_000004.html)。
