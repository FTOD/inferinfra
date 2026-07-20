---
title: 跨层分析
description: 连接模型、推理软件和硬件平台，由实际约束驱动的系统研究。
tags:
  - analysis
  - cross-layer
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /analyses/
---

# 跨层分析

本节是 InferInfra 最主要的原创贡献。每篇分析都从一个研究或工程问题出发，至少连接模型架构、软件映射和硬件属性中的两个方面，通常会同时连接三者。

## 一篇分析需要明确什么 {#what-an-analysis-establishes}

- 模型和软件版本、数值格式与硬件拓扑；
- 输入和输出长度、批处理或并发，以及请求分布；
- 延迟、吞吐量、容量、功耗、成本或确定性等目标；
- 哪些结果来自本项目测量、外部报告、分析推导或推断；
- 权衡、限制、复现细节和尚未解决的问题。

分析不会认定某个系统在所有条件下都“最佳”。结论只适用于声明的工作负载和约束，并会链接所使用的规范[模型架构](../models/index.md)、[软件栈](../software/index.md)和[硬件平台](../hardware/index.md)页面。

[返回技术指南概览](../index.md)。

