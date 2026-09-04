---
title: Vera Rubin 与 Groq 3 LPX 系统
description: Vera Rubin NVL72、Superchip、NVL4、DGX 集成机架和 Groq 3 LPX 的公开系统参数。
tags:
  - hardware
  - nvidia
  - vera-rubin
  - rack-scale
  - lpx
last_reviewed: 2026-09-04
status: active
kind: hardware
hardware_categories:
  - rack-scale-system
  - accelerator-system
vendor: NVIDIA
sidebar_position: 2
slug: /hardware/nvidia-data-center-systems/vera-rubin/
---

# Vera Rubin 与 Groq 3 LPX 系统 {#vera-rubin-systems}

## 概要 {#summary}

Vera Rubin 把 Vera CPU、Rubin GPU、HBM4、LPDDR5X 和 NVLink 6 组合成多个系统
边界：2 GPU Superchip、4 GPU NVL4、72 GPU NVL72，以及在 NVL72 外增加 DGX
Network/Software/Support 的集成机架。Groq 3 LPX 是另一个 256 LPU 机架；NVIDIA
把它描述为与 Rubin GPU 共同执行 Decode，而不是独立通用服务器。

平台接收 Host Data、模型 Weight 和分布式执行命令，在 NVLink Scale-up Domain 内
完成 GPU/CPU 数据移动，并通过 ConnectX/BlueField 连接 Scale-out 与 Infrastructure
Network。具体输出是 Kernel Completion、更新后的模型/请求状态和网络传输结果。

:::warning[Preliminary]
NVIDIA 的 Rubin Datasheet 把这些数值标为 Preliminary/Subject to Change。以下
FLOPS 是理论峰值；除 NVFP4 Inference 外，表中低精度 Tensor Core 数字按 Datasheet
脚注为 Dense Specification。它们不是模型吞吐量。
:::

## Vera Rubin 配置矩阵 {#vera-rubin-configuration-matrix}

| 参数 | Vera Rubin NVL72 | Vera Rubin Superchip | Vera Rubin NVL4 |
| --- | ---: | ---: | ---: |
| 组成 | 72 Rubin GPU + 36 Vera CPU | 2 Rubin GPU + 1 Vera CPU | 4 Rubin GPU + 2 Vera CPU |
| NVFP4 Inference | 3,600 PFLOPS | 100 PFLOPS | 200 PFLOPS |
| NVFP4 Training | 2,520 PFLOPS | 70 PFLOPS | 140 PFLOPS |
| FP8/FP6 Training | 1,260 PFLOPS | 35 PFLOPS | 70 PFLOPS |
| FP16/BF16 | 288 PFLOPS | 8 PFLOPS | 16 PFLOPS |
| TF32 | 144 PFLOPS | 4 PFLOPS | 8 PFLOPS |
| FP32 | 9,360 TFLOPS | 260 TFLOPS | 520 TFLOPS |
| FP64 | 2,400 TFLOPS | 67 TFLOPS | 133 TFLOPS |
| GPU Memory | 20.7 TB HBM4 | 576 GB HBM4 | 1.1 TB HBM4 |
| HBM Bandwidth | 1,580 TB/s | 44 TB/s | 88 TB/s |
| NVLink Bandwidth | 260 TB/s NVLink 6 Switch | 7.2 TB/s | 14.4 TB/s |
| NVLink-C2C | 65 TB/s Aggregate | 1.8 TB/s | 1.8 TB/s |
| CPU Core | 3,168 Olympus Arm-compatible | 88 Olympus | 176 Olympus |
| CPU Memory | 54 TB LPDDR5X | 1.5 TB LPDDR5X | 1.5 TB LPDDR5X |
| Scale-out Network | 28.8 TB/s | 0.8 TB/s | 0.4 TB/s |

NVL4 的 CPU Memory 与 HBM 不能简单解释成一个等延迟内存池；数据是否能由 GPU
直接访问、以什么 Bandwidth 访问，取决于 NVLink-C2C、Addressing 和 Software
Placement。NVL72 的 260 TB/s 也表示整个 NVLink Switch Fabric 的聚合口径，不是
任意 GPU Pair 的单向带宽。

来源：[Vera Rubin NVL72 产品页](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/)
与其链接的 [Vera Rubin Datasheet](https://nvdam.widen.net/s/7hztspzswk/gpu-architecture-datasheet-vera-rubin-nvidia-us-5198950-web)。

## DGX Vera Rubin NVL72 的集成边界 {#dgx-vera-rubin-nvl72}

DGX Vera Rubin NVL72 使用同一个 72 GPU/36 CPU Compute Domain，但进一步固定
Scale-out Interface、Infrastructure DPU、Management Software 和 Support：

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| GPU / CPU | 72 Rubin GPU；36 Vera CPU |
| GPU Memory | 20.7 TB HBM4；最高 1,580 TB/s Aggregate Bandwidth |
| NVLink Switch | 9 个 L1 NVLink Switch |
| Scale-out | 超过 144 个单端口 ConnectX-9 VPI OSFP，800 Gb/s |
| Infrastructure Network | 超过 18 个双端口 BlueField-4 VPI，400 Gb/s |
| Software | NVIDIA Mission Control、NVIDIA AI Enterprise、NVIDIA DGX OS |
| Support | 三年 Business-standard Hardware/Software Support |

```mermaid
flowchart TB
  accTitle: DGX Vera Rubin NVL72 集成拓扑
  accDescr: DGX 机架将 72 个 Rubin GPU 和 36 个 Vera CPU 的计算域，与 9 个 L1 NVLink 交换机、ConnectX-9、BlueField-4 及 DGX 软件栈组合。

  subgraph dgx ["DGX Vera Rubin NVL72"]
    software["Mission Control、AI Enterprise、DGX OS"]
    compute["36 Vera CPU + 72 Rubin GPU"]
    nvls["9 个 L1 NVLink Switch"]
    cx[">144 个 ConnectX-9 800 Gb/s Interface"]
    bf[">18 个双端口 BlueField-4 400 Gb/s Interface"]

    compute <-->|"NVLink Scale-up"| nvls
    compute -->|"Workload Data Path"| cx
    software -.->|"配置与运行"| compute
    software -.->|"管理"| bf
  end

  cx -->|"InfiniBand 或 Ethernet"| cluster["DGX SuperPOD / Scale-out Cluster"]
  bf -->|"Infrastructure Service"| management["Management、Tenant、Storage Network"]
```

*逻辑集成图，不表示端口到端口布线。来源：NVIDIA
[DGX Vera Rubin NVL72 产品页](https://www.nvidia.com/en-us/data-center/dgx-vera-rubin-nvl72/)。*

## Groq 3 LPX {#groq-3-lpx}

| 参数 | 单 LPU | 256 LPU Rack |
| --- | ---: | ---: |
| SRAM Capacity | 500 MB | 128 GB |
| SRAM Bandwidth | 150 TB/s | 40 PB/s |
| Scale-up Bandwidth | 2.5 TB/s | 640 TB/s |
| Additional Memory | — | 12 TB DDR5 |

```mermaid
flowchart LR
  accTitle: Vera Rubin NVL72 与 Groq 3 LPX 的功能关系
  accDescr: 推理 Runtime 协调 Vera Rubin 机架中带 HBM4 的 Rubin GPU，以及 LPX 机架中带 SRAM 和 DDR5 的 256 个互连 LPU，共同执行 Decode。

  request["Decode Request"] --> runtime["Inference Runtime"]

  subgraph vrack ["Vera Rubin NVL72"]
    rubin["72 Rubin GPU"]
    hbm["20.7 TB HBM4"]
    hbm --> rubin
  end

  subgraph lpxrack ["Groq 3 LPX"]
    lpu["256 Groq 3 LPU"]
    fabric["Chip-to-chip Scale-up：640 TB/s"]
    sram["128 GB SRAM：40 PB/s"]
    ddr["12 TB DDR5"]
    lpu <-->|"Direct Link"| fabric
    sram --> lpu
    ddr --> lpu
  end

  runtime --> rubin
  runtime --> lpu
  rubin -.->|"共同执行 Model Layer"| lpu
  lpu -.-> rubin
  rubin --> output["Generated Token"]
  lpu --> output
```

*功能图中的 GPU–LPU 虚线不代表某种已公开的物理互连。NVIDIA 产品页没有给出足够
的机架间布线、端口数量或一致性语义，因此这里不作推断。来源：
[Vera Rubin](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/)与
[Groq 3 LPX](https://www.nvidia.com/en-us/data-center/lpx/)。*

## 推理系统含义 {#inference-implications}

- NVL72 适合 Weight、KV State 或高频 Collective 需要大 Scale-up Domain 的模型；
  但液冷、Rack Power、Fault Domain 和 Scale-out Oversubscription 同样决定可用性。
- NVL4/Superchip 把相同 Programming Model 放到更小边界，更适合不需要 72 GPU
  Collective Domain 的模型或 HPC Pipeline。
- LPX 的大 SRAM Bandwidth 面向低延迟 Decode；12 TB DDR5、128 GB SRAM 与 Rubin
  HBM 如何承载具体 Layer/Weight/State，必须由 Runtime 的 Model Partition 定义。
- DGX 与 Platform-level NVL72 的差别主要是 Network、Management、Software 与
  Support Contract，不能把两者当成两个不同 GPU 架构。

## 相关页面 {#related-pages}

- [NVIDIA 系统总览](./index.md)
- [Blackwell NVL72](./blackwell-nvl72.md)
- [HGX 与 DGX 八 GPU 系统](./eight-gpu-systems.md)
- [软件栈：模型执行引擎](../../software/3-model-execution-engine.md)

## 资料来源 {#sources}

- [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/)
- [NVIDIA Vera Rubin Datasheet](https://nvdam.widen.net/s/7hztspzswk/gpu-architecture-datasheet-vera-rubin-nvidia-us-5198950-web)
- [NVIDIA DGX Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/dgx-vera-rubin-nvl72/)
- [NVIDIA Groq 3 LPX](https://www.nvidia.com/en-us/data-center/lpx/)
