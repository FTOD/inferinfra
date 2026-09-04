---
title: NVIDIA 数据中心系统
description: NVIDIA 机架级平台、DGX 整机、HGX 平台和 RTX PRO 服务器的分层索引与配置比较。
tags:
  - hardware
  - nvidia
  - systems
  - rack-scale
last_reviewed: 2026-09-04
status: active
kind: hardware
hardware_categories:
  - system
  - server-platform
vendor: NVIDIA
sidebar_position: 1
slug: /hardware/nvidia-data-center-systems/
---

# NVIDIA 数据中心系统 {#nvidia-data-center-systems}

## 范围 {#scope}

本类别收录 NVIDIA 当前发布的机架级计算域、DGX 整机、HGX/OEM 平台和 RTX PRO
合作伙伴服务器。CPU、GPU、NIC、DPU 或 Switch 的单芯片规格只在解释系统组成时
引用；DGX SuperPOD/BasePOD 的集群设计不与单节点或单机架规格混为一谈。

同一个加速器名称可能出现在不同交付边界中：

- **NVL72** 是 72 GPU 的液冷机架级 Scale-up Domain；
- **HGX** 是由 OEM 补齐 CPU、内存、存储、供电和机箱的八 GPU 平台；
- **DGX** 是 NVIDIA 固定主要物料、软件和支持边界的集成系统；
- **RTX PRO Server** 是多家 OEM 按参考设计交付的 PCIe 服务器系列；
- **LPX** 是与 Vera Rubin 协同部署的专用 Decode 机架。

:::warning[厂商发布且会随时间变化]
本类别的规格最后核对于 2026-09-04，数值来自 NVIDIA 产品页、数据手册和系统
指南，并非本项目实测。Rubin 数字仍标为 Preliminary/Subject to Change。峰值
FLOPS 只有在精度、稀疏口径、模型、Batch、序列长度、软件版本、功率和拓扑一致时
才可比较。
:::

## 怎样阅读系统参数 {#how-to-read-system-specifications}

| 口径 | 它回答的问题 | 常见误用 |
| --- | --- | --- |
| 单 GPU / LPU | 一个加速器的显存、带宽、TDP 和数值格式 | 直接乘数量后当作应用可达性能 |
| 节点 / Baseboard | 一个 HGX、DGX 或 PCIe Server 内可共同工作的加速器、主机与 Scale-up Fabric | 把 OEM 可选项当成固定整机配置 |
| 机架 / NVL72 / LPX | 一个 Rack-scale Domain 的聚合容量、互连和外部网络 | 把 Aggregate/Bidirectional Bandwidth 当成任意一对端点带宽 |

容量表同时列 GPU Memory 与 Host Memory 时，两者并不自动形成统一可寻址池。类似地，
NVLink Scale-up Bandwidth、NIC Scale-out Bandwidth 与 HBM Bandwidth 处于不同数据
路径，不能相加为一个“总带宽”。

## 分页索引 {#page-index}

| 专题页 | 覆盖系统 | 主要参数边界 |
| --- | --- | --- |
| [Vera Rubin 与 LPX](./vera-rubin.md) | Vera Rubin NVL72、Superchip、NVL4、DGX Vera Rubin NVL72、Groq 3 LPX | HBM4/LPDDR5X、NVLink 6、NVLink-C2C、ConnectX-9/BlueField-4、LPU SRAM |
| [Blackwell NVL72](./blackwell-nvl72.md) | GB200 NVL72、GB300 NVL72 | 72 GPU Rack、HBM3E、Grace Memory、NVLink 5、不同精度峰值 |
| [HGX 与 DGX 八 GPU 系统](./eight-gpu-systems.md) | HGX/DGX Rubin NVL8、B300、B200、H200、H100 | Baseboard 与整机差异、NVSwitch、Host Memory、Storage、Power、Scale-out NIC |
| [RTX PRO Server](./rtx-pro-servers.md) | 2/8 GPU RTX PRO 6000 与 8 GPU RTX PRO 4500 参考配置 | PCIe、GDDR7、MIG、GPU Power、OEM 可变项 |

## 快速定位 {#at-a-glance}

| 部署边界 | 当前代表配置 | 加速器容量 | Scale-up | 采购时最先确认 |
| --- | --- | --- | --- | --- |
| Rack-scale | Vera Rubin、GB300、GB200 NVL72 | 72 GPU + 36 CPU | 单个 72 GPU NVLink Domain | 液冷、Rack Power、外部网络和整机可维护性 |
| Specialized Decode Rack | Groq 3 LPX | 256 LPU、128 GB SRAM、12 TB DDR5 | 640 TB/s LPU Scale-up | 与 Rubin 的实际连接、模型切分和 Runtime 支持 |
| OEM 8-GPU Platform | HGX Rubin/B300/B200/H200/H100 | 8 个 SXM GPU | NVSwitch/NVLink | OEM CPU、Memory、NIC、Storage、Cooling 和 Power |
| Integrated 8-GPU System | DGX Rubin/B300/B200/H200/H100 | 8 个 GPU + 固定主机配置 | NVSwitch/NVLink | 机架空间、供电、Support、DGX OS 和 Scale-out |
| Partner PCIe Server | RTX PRO Server | 2 或 8 个 PCIe GPU | PCIe Fabric；不等同 NVL8 | OEM BOM、PCIe Lane、GPU Airflow/Power 和网络 |

## 选择边界 {#selection-boundaries}

- 模型 Weight/KV State 能否放入一个 Node 或 Rack，先于峰值 FLOPS；
- Tensor/Expert/Context Parallelism 的通信频率决定 NVLink Domain 与 Scale-out
  Network 是否成为瓶颈；
- HGX 结果只描述平台能力，不能自动代表某一 OEM Server；
- DGX 的价值包含固定 Software、Management 与 Support，不只是 GPU 数量；
- RTX PRO Server 适合 AI、Graphics、Video 和 Simulation 共用的常规 PCIe 形态，
  但不提供 NVL72 式的共享 Scale-up Domain。

具体性能比较必须给出模型、精度、输入/输出长度、Batch/Concurrency、Engine、
Kernel、设备数量、网络拓扑与功率限制；这类结论属于
[跨层分析](../../analyses/index.md)。

## 来源 {#sources}

各专题页在参数附近链接 NVIDIA 一手来源。2026-07-20 抓取的网页/PDF 快照及
Docling Markdown 转换保存在 `references/nvidia/`；本轮新增的 B300/B200/Hopper
系统数值另以 2026-09-04 访问的 NVIDIA 在线产品页和系统指南核对。

[返回硬件平台](../index.md)。
