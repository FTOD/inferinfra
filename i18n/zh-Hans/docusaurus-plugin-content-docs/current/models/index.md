---
title: 模型架构
description: 面向推理系统，介绍模型家族与架构模式。
tags:
  - models
  - architecture
last_reviewed: 2026-07-20
status: active
sidebar_position: 1
slug: /models/
---

# 模型架构

本节介绍模型中会实质影响推理系统的部分。通常以模型家族或具有重要意义的架构修订为文档单位，而不是为每个 checkpoint 或微调版本分别建立页面。

## 模型页面记录什么 {#what-a-model-page-captures}

- 稠密、稀疏、混合专家（MoE）、多模态、循环、状态空间或混合结构；
- 参数量、激活参数量、上下文限制，以及与推理相关的张量形状；
- Attention、键值缓存（KV cache）、专家路由，以及其他反复出现的计算或存储模式；
- 数值精度、量化、并行方式和通信方面的影响；
- 主要推理软件中已知的支持边界。

模型页面保持紧凑和中立。不会影响推理行为的细节应查阅上游论文、模型卡或代码仓库。针对具体工作负载的建议属于[跨层分析](../analyses/index.md)。

[返回技术指南概览](../index.md)。

