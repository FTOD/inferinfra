---
title: "模型 Capture 与显式表示"
description: 原第二层内容已合并到“模型、推理算法与统一表示”；本页保留旧 URL。
tags:
  - software
  - inference-stack
  - model-representation
last_reviewed: 2026-07-29
status: archived
kind: software
software_categories:
  - compatibility-page
unlisted: true
slug: /software/framework-and-model-representation/
---

# 模型 Capture 与显式表示 {#layer-2-framework-and-model-representation}

本页内容已于 2026-07-29 合并到
[第 1 层：模型、推理算法与统一表示](./1-model-and-inference-algorithm.md)。

Capture、Export、ONNX、StableHLO、显式 Signature、State 角色与 Shape
Constraint 描述的是模型定义怎样形成统一 Handoff。它们现在属于第 1 层内部
形成输出的过程，不再作为独立的顶层 Layer。

本页保留旧 URL 以兼容已有链接。新链接应指向规范的第 1 层页面。

## 原来的输入边界 {#layer-input-contract}

参见[第 1 层拿到什么](./1-model-and-inference-algorithm.md#abstraction-boundary)与
[贯穿示例](./1-model-and-inference-algorithm.md#input-example)。

## 原来的内部抽象 {#abstraction-boundary}

参见[统一部署 Entry Point](./1-model-and-inference-algorithm.md#normalizing-model-output)。

## Callable Contract {#callable-contract}

参见规范的
[Callable View](./1-model-and-inference-algorithm.md#callable-contract)。

## Compiler-facing Contract {#compiler-contract}

参见规范的
[Inspectable View](./1-model-and-inference-algorithm.md#compiler-contract)。

## 典型 Artifact {#typical-artifacts}

参见[第 1 层统一表示](./1-model-and-inference-algorithm.md#normalizing-model-output)
中的表格。
