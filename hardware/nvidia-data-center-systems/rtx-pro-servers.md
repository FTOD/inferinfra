---
title: NVIDIA RTX PRO Server
description: RTX PRO 6000 与 4500 Blackwell Server Edition 合作伙伴服务器的配置、容量和 PCIe 边界。
tags:
  - hardware
  - nvidia
  - rtx-pro
  - pcie
  - partner-server
last_reviewed: 2026-09-04
status: active
kind: hardware
hardware_categories:
  - partner-server
  - accelerator-system
vendor: NVIDIA
sidebar_position: 5
slug: /hardware/nvidia-data-center-systems/rtx-pro-servers/
---

# NVIDIA RTX PRO Server {#rtx-pro-servers}

## 概要 {#summary}

RTX PRO Server 是基于 NVIDIA MGX 等参考设计、由合作伙伴交付的 PCIe Server
系列，不是一套固定整机。NVIDIA 规定代表性 GPU、Network 与 DPU 组合，OEM 决定
Host CPU、System Memory、Storage、PCIe Lane Map、Power Supply、Cooling 和具体
Chassis。

它面向 AI Inference、Data Processing、Vision/Video、Simulation、Rendering 与
Virtual Workstation 等混合工作负载。与 NVL72/HGX 不同，GPU 之间通过服务器 PCIe
Fabric 协作；不能把 ConnectX-8 内置的 PCIe Switch 描述成 GPU NVLink Domain。

## 参考服务器配置 {#reference-configurations}

| MGX 参考形态 | GPU | Network / Infrastructure | Cooling |
| --- | --- | --- | --- |
| 6U | 8 × RTX PRO 6000 Blackwell Server Edition | ConnectX-8 SuperNIC + PCIe Gen 6 Switch；BlueField-3 DPU | Liquid |
| 4U | 8 × RTX PRO 6000 Blackwell Server Edition | ConnectX-8 SuperNIC + PCIe Gen 6 Switch；BlueField-3 DPU | OEM Configuration |
| 2U | 2 × RTX PRO 6000 Blackwell Server Edition | ConnectX-7 或 BlueField-3 SuperNIC；BlueField-3 DPU | OEM Configuration |
| 2U | 8 × RTX PRO 4500 Blackwell Server Edition | ConnectX-7 SuperNIC；BlueField-3 DPU | Air / OEM Configuration |

来源：[NVIDIA RTX PRO Server](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/)。

## GPU 参数与可推导的节点容量 {#gpu-and-derived-node-capacity}

| 参数 | RTX PRO 6000 Server Edition | RTX PRO 4500 Server Edition |
| --- | ---: | ---: |
| CUDA Core | 24,064 | 10,496 |
| GPU Memory | 96 GB GDDR7 ECC | 32 GB GDDR7 |
| Memory Bandwidth | 1,597 GB/s | 800 GB/s |
| FP4 Tensor Core Peak | 4 PFLOPS | 1.6 PFLOPS |
| FP8 Tensor Core Peak | 2 PFLOPS | 811 TFLOPS |
| FP16/BF16 Tensor Core Peak | 1 PFLOP | 406 TFLOPS |
| FP32 | 120 TFLOPS | 51 TFLOPS |
| Max Power | 最高 600 W，可配置 | 165 W |
| PCIe | Server PCIe Form Factor | PCIe 5.0 x16 |
| MIG | 以具体 Software/License 支持为准 | 最多 2 个 16 GB MIG Instance |

按单 GPU 公布值做直接算术，8 × RTX PRO 6000 是 768 GB Nominal GDDR7、约
12.8 TB/s Memory Bandwidth 和最高 4.8 kW GPU Power；8 × RTX PRO 4500 是
256 GB、6.4 TB/s 与 1.32 kW GPU Power。这些是**推导值**，未包含 Host、NIC、
Switch、DPU、Fan/Pump 和 PSU Loss，不是 OEM System Power。

NVIDIA 的 RTX PRO Server Quick Specs 把 8 × 6000 容量/带宽近似写为 800 GB
与 13 TB/s；同表的 “FP4 AI Performance 30 FLOPS” 缺少 `Peta` 量级，与单卡
4 PFLOPS 规格不一致。本页不把这个疑似单位错误当作可比较系统峰值。

来源：[RTX PRO 6000 Specifications](https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/)
与 [RTX PRO 4500 Specifications](https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/)。

## 逻辑拓扑 {#topology}

```mermaid
flowchart LR
  accTitle: NVIDIA RTX PRO Server 的概念拓扑
  accDescr: OEM 主机通过 PCIe Fabric 连接两个或八个 RTX PRO GPU、ConnectX 或 BlueField SuperNIC，并可使用独立 BlueField DPU 提供基础设施服务。

  subgraph server ["Partner RTX PRO Server"]
    host["OEM Host CPU、Memory、NVMe"]
    pcie["PCIe Fabric\nConnectX-8 Configuration 可含 PCIe Gen 6 Switch"]
    gpu["2/8 × RTX PRO 6000\n或 8 × RTX PRO 4500"]
    nic["ConnectX-7 / ConnectX-8 / BlueField-3 SuperNIC"]
    dpu["Optional BlueField-3 DPU"]

    host <-->|"PCIe"| pcie
    pcie <-->|"PCIe"| gpu
    pcie --> nic
    host --> dpu
  end

  nic -->|"Ethernet / Supported Data-center Network"| data["Workload Network"]
  dpu -->|"Storage、Security、Infrastructure Service"| infra["Infrastructure Network"]
```

*合作伙伴服务器概念图；完整 BOM 和 PCIe Lane Topology 以所选 OEM SKU 为准。
来源：[RTX PRO Server 产品页](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/)。*

## 推理系统含义 {#inference-implications}

- 96 GB GPU 适合较大单卡 Weight/KV Capacity；32 GB/165 W GPU 更适合受 Power、
  Form Factor 或 Video-density 限制的 Edge/Enterprise Node。
- 多 GPU Model Parallelism 经过 PCIe Fabric，Collective Bandwidth/Topology 必须
  从 OEM System Diagram 获取，不能用单卡 GDDR7 Bandwidth 代替。
- RTX/Video/Graphics 能力使同一 Server 可承载 VLM Preprocessing、Rendering 或
  Digital Twin；这也会让 GPU Memory、Encoder 与 Scheduler 争用更复杂。
- MIG/vGPU、Confidential Compute 与 Software License 是 Deployment Contract 的
  一部分，不能只从硬件表推断可用 Isolation Mode。

## 相关页面 {#related-pages}

- [NVIDIA 系统总览](./index.md)
- [HGX 与 DGX 八 GPU 系统](./eight-gpu-systems.md)
- [硬件平台总览](../index.md)

## 资料来源 {#sources}

- [NVIDIA RTX PRO Server](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/)
- [NVIDIA RTX PRO 6000 Blackwell Server Edition](https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/)
- [NVIDIA RTX PRO 4500 Blackwell Server Edition](https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/)
- [NVIDIA Enterprise Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/white-paper/latest/key-building-blocks.html)
