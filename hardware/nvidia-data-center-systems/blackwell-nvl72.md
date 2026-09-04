---
title: NVIDIA GB200 与 GB300 NVL72
description: 比较 Grace Blackwell 和 Blackwell Ultra 两代 NVL72 机架的容量、带宽与精度规格。
tags:
  - hardware
  - nvidia
  - blackwell
  - nvl72
  - rack-scale
last_reviewed: 2026-09-04
status: active
kind: hardware
hardware_categories:
  - rack-scale-system
vendor: NVIDIA
sidebar_position: 3
slug: /hardware/nvidia-data-center-systems/blackwell-nvl72/
---

# NVIDIA GB200 与 GB300 NVL72 {#blackwell-nvl72}

## 概要 {#summary}

GB200 NVL72 和 GB300 NVL72 都在一个液冷 Rack 中放置 36 个 Grace CPU 与 72 个
Blackwell GPU，并用第五代 NVLink/NVSwitch 形成一个 72 GPU Scale-up Domain。
GB300 使用 Blackwell Ultra，提高单 GPU HBM3E 容量和 Dense FP4/Attention 能力；
两者的 CPU Memory、CPU Core Count、Aggregate HBM Bandwidth 和 NVLink Fabric
Bandwidth 则相同。

系统接收来自 Storage/Network 的模型和数据，通过 Grace Host、NVLink-C2C 与 GPU
HBM 放置工作集，在 72 GPU Domain 内执行 Collective，再由 ConnectX-8 接入
InfiniBand 或 Spectrum-X Ethernet Scale-out Network。

## 规格对比 {#specification-comparison}

| 配置项 | GB200 NVL72 | GB300 NVL72 |
| --- | ---: | ---: |
| GPU / CPU | 72 Blackwell GPU + 36 Grace CPU | 72 Blackwell Ultra GPU + 36 Grace CPU |
| GPU Memory | 13.4 TB HBM3E | 20 TB HBM3E |
| Aggregate HBM Bandwidth | 576 TB/s | 最高 576 TB/s |
| CPU Memory | 17 TB LPDDR5X | 17 TB LPDDR5X |
| Aggregate CPU-memory Bandwidth | 14 TB/s | 14 TB/s |
| CPU Core | 2,592 Arm Neoverse V2 | 2,592 Arm Neoverse V2 |
| NVLink Fabric | 130 TB/s | 130 TB/s |
| Sparse / Dense FP4 Tensor Core | 1,440 / 720 PFLOPS | 1,440 / 1,080 PFLOPS |
| Sparse FP8/FP6 Tensor Core | 720 PFLOPS | 720 PFLOPS |
| Sparse FP16/BF16 Tensor Core | 360 PFLOPS | 360 PFLOPS |
| Sparse TF32 Tensor Core | 180 PFLOPS | 180 PFLOPS |
| FP32 | 5,760 TFLOPS | 6 PFLOPS |
| FP64 / FP64 Tensor Core | 2,880 TFLOPS | 100 TFLOPS |

NVIDIA 的 GB300 页面还把 20 TB HBM3E 与 17 TB LPDDR5X 合称 37 TB Fast Memory。
这是一项容量汇总，不表示 CPU/GPU Memory 有相同带宽或访问代价。表中的 Tensor
Core 数字带 Sparsity 口径；不使用 Sparsity 时应按页面脚注使用 Dense 值，不能把
GB300 的 1,080 PFLOPS 与 GB200 的 1,440 PFLOPS 直接比较。

来源：[GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)与
[GB300 NVL72](https://www.nvidia.com/en-us/data-center/gb300-nvl72/)官方规格表。

## 逻辑拓扑 {#topology}

```mermaid
flowchart LR
  accTitle: GB200 与 GB300 NVL72 的逻辑拓扑
  accDescr: 一个液冷机架包含 36 个 Grace CPU、72 个 Blackwell 或 Blackwell Ultra GPU、NVLink Scale-up Fabric、ConnectX-8 Scale-out Interface 与 BlueField Infrastructure Processor。

  subgraph rack ["GB200 / GB300 NVL72 液冷 Rack"]
    cpu["36 Grace CPU\n17 TB LPDDR5X"]
    gpu["72 Blackwell GPU\n13.4 或 20 TB HBM3E"]
    nvlink["NVLink 5 Switch Fabric\n130 TB/s Aggregate"]
    cx["ConnectX-8 Scale-out Interface"]
    bf["BlueField-3 Infrastructure Processor"]

    cpu <-->|"NVLink-C2C"| gpu
    gpu <-->|"NVLink Scale-up"| nvlink
    gpu -->|"RDMA Data Path"| cx
  end

  cx -->|"Quantum InfiniBand 或 Spectrum-X Ethernet"| network["其他 NVL72 / Storage"]
  bf -->|"Management、Storage、Security"| services["Infrastructure Network"]
```

*概念图聚合了重复器件，不表示 Tray、Port 或 Cable 的物理位置。来源：NVIDIA
[GB200](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)和
[GB300](https://www.nvidia.com/en-us/data-center/gb300-nvl72/)产品页。*

## 推理系统含义 {#inference-implications}

- GB300 相比 GB200 增加约 6.6 TB HBM3E，可用于更多 Weight、KV Cache 或更大
  Batch；能否转化为吞吐取决于 Engine 的 Placement 与 Scheduler。
- 两代平台的 Aggregate HBM 和 NVLink 数字相同，但 Dense FP4 与 Attention
  Capability 不同；计算受限与容量受限工作负载的代际收益不会相同。
- 72 GPU Domain 适合把 Tensor/Expert/Context Parallel Collective 留在 Scale-up
  Fabric 内；跨 Rack 时仍受 Scale-out NIC、Switch Topology 和 Oversubscription
  约束。
- 产品页没有给出一个可跨所有 OEM Installation 使用的单一 Rack Power 数字；供电、
  Cooling Distribution Unit 与 Facility Design 必须由具体交付配置确认。

## 相关页面 {#related-pages}

- [NVIDIA 系统总览](./index.md)
- [Vera Rubin 与 LPX](./vera-rubin.md)
- [HGX 与 DGX 八 GPU 系统](./eight-gpu-systems.md)

## 资料来源 {#sources}

- [NVIDIA GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)
- [NVIDIA GB300 NVL72](https://www.nvidia.com/en-us/data-center/gb300-nvl72/)
- [NVIDIA DGX GB Rack Systems Documentation](https://docs.nvidia.com/dgx-systems/index.html#dgx-gb-rack-systems)
