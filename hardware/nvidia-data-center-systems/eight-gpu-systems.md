---
title: NVIDIA HGX 与 DGX 八 GPU 系统
description: 比较 Rubin、B300、B200、H200 和 H100 的 HGX 平台与 DGX 整机参数边界。
tags:
  - hardware
  - nvidia
  - hgx
  - dgx
  - nvswitch
last_reviewed: 2026-09-04
status: active
kind: hardware
hardware_categories:
  - accelerator-platform
  - integrated-system
vendor: NVIDIA
sidebar_position: 4
slug: /hardware/nvidia-data-center-systems/eight-gpu-systems/
---

# NVIDIA HGX 与 DGX 八 GPU 系统 {#eight-gpu-systems}

## 概要 {#summary}

HGX 与 DGX 都可以包含 8 个由 NVSwitch/NVLink 连接的 SXM GPU，但交付契约不同。
HGX 是 GPU Baseboard/Platform：OEM 决定 Host CPU、System Memory、Storage、NIC、
Chassis、Power 与 Cooling。DGX 是 NVIDIA 集成整机，公开规格进一步固定这些字段并
附带 DGX OS、Management Software 和 Support。

推理引擎看到的是一个 8 GPU Scale-up Domain、Host Memory、Local Storage 与
Scale-out NIC。它加载模型 Weight，按 Tensor/Expert/Pipeline Parallelism 切分执行，
并向 Scheduler 返回结果与更新后的 KV/Model State。不能把 HGX GPU-plane 峰值当成
任意 OEM Server 的完整规格。

## HGX 平台矩阵 {#hgx-platform-matrix}

| HGX Platform | GPU Memory | Aggregate HBM Bandwidth | NVLink | Published Low-precision Peak | Host / Network Boundary |
| --- | ---: | ---: | ---: | ---: | --- |
| HGX Rubin NVL8 | 8 × 288 GB HBM4 = 2.3 TB | 176 TB/s | NVLink 6；28.8 TB/s Switch Fabric | 400 PFLOPS Sparse NVFP4 Inference | Vera CPU（88 Core、1.5 TB）或 OEM x86；1.6 TB/s Network |
| HGX B300 | 8 × 288 GB HBM3E = 2.30 TB（产品页也写 2.1 TB） | 最高 64 TB/s | NVLink 5；14.4 TB/s | 144 / 108 PFLOPS Sparse/Dense FP4 | OEM x86；最高 1.6 TB/s Network |
| HGX B200 | 8 × 180 GB HBM3E = 1.44 TB | 最高 64 TB/s | NVLink 5；14.4 TB/s | 144 / 72 PFLOPS Sparse/Dense FP4 | OEM x86；最高 0.8 TB/s Network |
| HGX H200 | 8 × 141 GB HBM3E = 1,128 GB | 38.4 TB/s | NVLink 4；900 GB/s Bidirectional per GPU | 约 32 PFLOPS Sparse FP8（8 GPU） | OEM x86；NIC/Power 由系统决定 |
| HGX H100 | 8 × 80 GB HBM3 = 640 GB | 26.8 TB/s | NVLink 4；900 GB/s Bidirectional per GPU | 约 32 PFLOPS Sparse FP8（8 GPU） | OEM x86；NIC/Power 由系统决定 |

2.30 TB 与 2.1 TB 是同一组 `8 × 288 GB` Memory 用 Decimal/Binary 近似表达产生
的口径差异，并非两个 B300 SKU。Hopper 的“约 32 PFLOPS”来自单 GPU Sparse FP8
峰值聚合，只用于数量级定位；模型性能仍受 Memory、Kernel 与 Power 限制。

来源：[NVIDIA HGX 产品规格](https://www.nvidia.com/en-us/data-center/hgx/)、
[HGX B300 Enterprise Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/components.html)
和 [HGX H100/H200/B200 Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory-h100-h200-b200/latest/components.html)。

## DGX 整机矩阵 {#dgx-appliance-matrix}

| DGX System | GPU Memory / HBM Bandwidth | Host | System Memory | Network | Power / Form Factor |
| --- | --- | --- | --- | --- | --- |
| DGX Rubin NVL8 | 2.3 TB / 产品页列 160 TB/s | 2 × Xeon 6776P | 产品页未列 | 8 × ConnectX-9 800G；2 × BlueField-4 | 约 24 kW；Liquid-cooled |
| DGX B300 | 2.1/2.3 TB / 最高 64 TB/s | 2 × Xeon 6776P | 2 TB，可扩至 4 TB | 8 × ConnectX-8 800G；2 × BlueField-3 400G | 约 14–14.5 kW；10U；AC PSU 或 DC Busbar |
| DGX B200 | 1,440 GB / 64 TB/s | 2 × Xeon Platinum 8570，112 Core | 2 TB，可扩至 4 TB | 8 × ConnectX-7 400G；2 × BlueField-3 400G | 约 14.3 kW Max；10U Air-cooled |
| DGX H200 | 1,128 GB / 38.4 TB/s | 2 × Xeon Platinum 8480C，112 Core | 2 TB | 8 × ConnectX-7 400G；2 × Dual-port ConnectX-7 | 8U；6 × 3.3 kW PSU |
| DGX H100 | 640 GB / 26.8 TB/s | 2 × Xeon Platinum 8480C，112 Core | 2 TB | 8 × ConnectX-7 400G；2 × Dual-port ConnectX-7 | 10.2 kW Max；8U Air-cooled |

B300 Product Page 把 Aggregate Memory 写成 2.1 TB，而 User Guide 用
`8 × 288 GB = 2.3 TB`；本页保留两种公开口径。DGX Rubin 的 160 TB/s 与 HGX
Rubin 的 176 TB/s 也是两个 NVIDIA 页面各自发布的系统/平台值，不能自行挑一个替换。

DGX B300/B200 都包含 2 × 1.92 TB M.2 Boot Drive 和 8 × 3.84 TB Local Cache
Drive；B300 使用 E1.S，B200 使用 U.2。H100/H200 User Guide 给出相同容量的 M.2
RAID1 与 U.2 Data-cache 配置。Storage 是 Model Loading、Checkpoint Staging 和
Cache Spill 的输入，但不等价于 GPU Memory。

来源：[DGX Rubin NVL8](https://www.nvidia.com/en-us/data-center/dgx-rubin-nvl8/)、
[DGX B300](https://www.nvidia.com/en-us/data-center/dgx-b300/)、
[DGX B200](https://www.nvidia.com/en-us/data-center/dgx-b200/)及
[DGX H100/H200 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html)。

## 平台与整机拓扑 {#platform-and-appliance-topology}

```mermaid
flowchart LR
  accTitle: HGX 平台与 DGX 八 GPU 整机的边界
  accDescr: HGX 提供由 NVSwitch 连接的八 GPU 平台并由 OEM 补齐主机和系统组件；DGX 在类似 GPU Scale-up Domain 外固定主机、存储、网络、软件和支持。

  subgraph hgx ["HGX / OEM Server"]
    hgxhost["OEM-defined Host CPU、Memory、Storage"]
    hgxgpu["8 SXM GPU"]
    hgxfabric["NVSwitch / NVLink Scale-up"]
    hgxnic["OEM-selected Scale-out NIC"]
    hgxhost -->|"PCIe / Host Interface"| hgxgpu
    hgxgpu <-->|"NVLink"| hgxfabric
    hgxgpu --> hgxnic
  end

  subgraph dgx ["DGX Integrated System"]
    dgxhost["Specified x86 Host + System Memory"]
    dgxgpu["8 GPU"]
    dgxfabric["Specified NVSwitch / NVLink"]
    storage["Boot + Local Cache NVMe"]
    dgxnic["ConnectX Scale-out + Infrastructure NIC/DPU"]
    software["DGX OS、Mission Control、AI Enterprise"]
    dgxhost --> dgxgpu
    dgxgpu <-->|"NVLink"| dgxfabric
    dgxhost --> storage
    dgxgpu --> dgxnic
    software -.->|"配置与管理"| dgxhost
  end

  hgxnic -->|"InfiniBand / Ethernet"| network["Scale-out Network"]
  dgxnic -->|"InfiniBand / Ethernet"| network
```

*概念边界图；不表示具体 Baseboard Lane、NIC Slot 或 Cable。来源：NVIDIA
[HGX](https://www.nvidia.com/en-us/data-center/hgx/)与
[DGX Systems Documentation](https://docs.nvidia.com/dgx-systems/index.html)。*

## 推理系统含义 {#inference-implications}

- H100 → H200 的主要系统变化是 HBM Capacity/Bandwidth；H200 适合 Weight/KV
  容量受限的模型，不代表所有 Compute-bound Kernel 同比例加速。
- B200/B300 使用更宽 HBM 与 NVLink 5；B300 再提高每 GPU 容量和 Dense FP4，适合
  Reasoning/Long-context 下更大的 Batch 或 State，但 Facility Power 仍接近 14 kW。
- Rubin NVL8 把 NVLink Fabric 提高到 28.8 TB/s 并显著提高 HBM Bandwidth；其约
  24 kW 和 Liquid Cooling 使它与 Air-cooled DGX B200 不是直接替换关系。
- HGX 适合 OEM 定制，DGX 适合需要一致 BOM、Management 与 Support 的部署；
  Runtime Kernel 相同并不消除运维边界差异。

## 相关页面 {#related-pages}

- [NVIDIA 系统总览](./index.md)
- [Vera Rubin 与 LPX](./vera-rubin.md)
- [Blackwell NVL72](./blackwell-nvl72.md)
- [RTX PRO Server](./rtx-pro-servers.md)

## 资料来源 {#sources}

- [NVIDIA HGX](https://www.nvidia.com/en-us/data-center/hgx/)
- [NVIDIA DGX Systems Documentation](https://docs.nvidia.com/dgx-systems/index.html)
- [NVIDIA DGX B300 User Guide](https://docs.nvidia.com/dgx/dgxb300-user-guide/introduction-to-dgxb300.html)
- [NVIDIA DGX B200 User Guide](https://docs.nvidia.com/dgx/dgxb200-user-guide/)
- [NVIDIA DGX H100/H200 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html)
- [NVIDIA DGX OS Supported Systems](https://docs.nvidia.com/dgx/dgx-os-7-user-guide/introduction.html)
