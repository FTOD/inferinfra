---
title: NVIDIA 数据中心系统
description: 当前 NVIDIA 机架级系统、DGX 整机、HGX 平台和 RTX PRO 服务器的配置与目标工作负载。
tags:
  - hardware
  - nvidia
  - systems
  - rack-scale
last_reviewed: 2026-07-20
status: active
kind: hardware
hardware_categories:
  - system
  - server-platform
vendor: NVIDIA
sidebar_position: 2
slug: /hardware/nvidia-data-center-systems/
---

# NVIDIA 数据中心系统 {#nvidia-data-center-systems}

## 范围 {#scope}

本页收录截至 2026 年 7 月 20 日 NVIDIA
[数据中心产品目录](https://www.nvidia.com/en-sg/data-center/products/)中列出的可部署机架、整机、基板平台与合作伙伴服务器系统。单独的 CPU、GPU、NIC、DPU
或交换机不作为系统收录。DGX SuperPOD 和 DGX BasePOD 属于集群级设计，将与下文的节点和机架配置分开介绍。

这些产品名称代表不同的交付模式：

- **NVL72** 是液冷机架级计算域；
- **HGX** 是由 OEM 集成到服务器中的平台或基板；
- **DGX** 是 NVIDIA 提供指定软件和支持栈的集成系统；
- **RTX PRO Server** 是基于 NVIDIA 参考配置的合作伙伴系统系列，并非一套固定物料清单；
- **LPX** 是面向 Vera Rubin 协同部署的专用推理机架。

:::warning[厂商发布且会随时间变化]

以下配置摘录自 NVIDIA 产品页和数据手册，并非本项目的实测结果。Rubin 规格为初步数据，NVIDIA 明确说明其可能发生变化。若未说明模型、精度、批量、序列形状、软件版本、功率限制和拓扑，峰值 FLOPS、带宽以及厂商性能对比都不能代表应用性能。

:::

## 配置概览 {#at-a-glance}

| 系统 | 交付模式 | 核心配置 | 重要容量或互连 | 主要目标用途 |
| --- | --- | --- | --- | --- |
| Vera Rubin NVL72 | 机架级平台 | 72 个 Rubin GPU、36 个 Vera CPU | 20.7 TB HBM4；260 TB/s NVLink 6 交换网络 | 前沿模型训练与高吞吐量智能体推理 |
| Groq 3 LPX | 专用推理机架 | 256 个 Groq 3 LPU | 128 GB SRAM；40 PB/s SRAM 带宽；640 TB/s Scale-up | 与 Vera Rubin 配合的确定性低延迟解码 |
| DGX Vera Rubin NVL72 | 集成式 DGX 机架 | 72 个 Rubin GPU、36 个 Vera CPU | Vera Rubin 互连，加上 DGX 网络、软件和支持 | 交钥匙企业部署及 SuperPOD 规模训练与推理 |
| HGX Rubin NVL8 | OEM 服务器平台 | 8 个 Rubin SXM GPU；Vera 或 x86 主机 | 2.3 TB HBM4；28.8 TB/s NVLink 交换带宽 | 面向 AI 与 HPC 的高密度八 GPU 节点 |
| DGX Rubin NVL8 | 集成式 DGX 服务器 | 8 个 Rubin GPU、2 个 Xeon 6776P CPU | 2.3 TB HBM4；4 个 NVLink 交换机；约 24 kW | 企业训练、推理、后训练和 Scale-out 集群 |
| GB300 NVL72 | 机架级平台 | 72 个 Blackwell Ultra GPU、36 个 Grace CPU | 20 TB HBM3E 加 17 TB LPDDR5X；130 TB/s NVLink | 推理与测试时扩展、训练和数据处理 |
| GB200 NVL72 | 机架级平台 | 72 个 Blackwell GPU、36 个 Grace CPU | 13.4 TB HBM3E 加 17 TB LPDDR5X；130 TB/s NVLink | 大模型训练、推理、HPC 与数据处理 |
| RTX PRO Server | 合作伙伴服务器系列 | 2 或 8 个 RTX PRO 6000 GPU，或 8 个 RTX PRO 4500 GPU | 基于 PCIe 的配置，可选 ConnectX 和 BlueField | 企业 AI、工业 AI、可视化、仿真及边缘部署 |

## 组件与拓扑图 {#component-and-topology-views}

下图展示逻辑组件和互连边界。为保证可读性，重复器件以聚合节点表示；这些图不表示实际托盘位置、端口级布线或每一条管理链路。

### NVL72 机架级平台 {#nvl72-topology}

Vera Rubin NVL72、GB300 NVL72 和 GB200 NVL72 具有相同的高层模式：CPU 和 GPU 资源耦合在一个液冷机架内，72 个 GPU 构成一个 NVLink Scale-up 域，ConnectX 接口连接外部 InfiniBand 或以太网 Scale-out 网络。三者的处理器代际、内存容量和互连带宽见上表。

```mermaid
flowchart LR
  accTitle: NVIDIA NVL72 机架级平台逻辑拓扑
  accDescr: Vera Rubin、GB300 和 GB200 NVL72 系统在液冷机架中集成 36 个主机 CPU、72 个 GPU、NVLink Scale-up 网络、ConnectX Scale-out 接口和 BlueField 基础设施处理器。

  vera["Vera Rubin：Rubin GPU、Vera CPU、ConnectX-9、BlueField-4"]
  blackwell["GB200 或 GB300：Blackwell GPU、Grace CPU、ConnectX-8、BlueField-3"]

  subgraph rack ["液冷 NVL72 机架"]
    cpu["36 个主机 CPU 及 CPU 内存"]
    gpu["72 个 GPU 及 HBM"]
    nvlink["NVLink 交换系统：一个 72 GPU Scale-up 域"]
    supernic["ConnectX SuperNIC 接口"]
    dpu["BlueField 基础设施处理器"]

    cpu <-->|NVLink-C2C| gpu
    gpu <-->|NVLink| nvlink
    gpu -->|RDMA 数据路径| supernic
  end

  vera -.-> rack
  blackwell -.-> rack
  supernic -->|InfiniBand 或以太网| network["连接其他机架的 Scale-out 网络"]
  dpu -->|网络、存储和基础设施服务| services["管理与服务网络"]
```

*NVL72 概念拓扑；有意省略物理托盘和布线。来源：NVIDIA 官方
[Vera Rubin](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/)、
[GB300](https://www.nvidia.com/en-sg/data-center/gb300-nvl72/)和
[GB200](https://www.nvidia.com/en-sg/data-center/gb200-nvl72/)产品页。*

### Vera Rubin 与 Groq 3 LPX {#vera-rubin-lpx-topology}

LPX 为 Vera Rubin 部署增加一个独立 LPU 机架。NVIDIA 表示 Rubin GPU 和 LPU 在解码期间共同计算模型层，但产品页没有提供足以绘制物理机架间链路的细节；因此，下图中的虚线表示功能关系，而不是布线。

```mermaid
flowchart LR
  accTitle: Vera Rubin NVL72 与 Groq 3 LPX 的功能拓扑
  accDescr: 推理 Runtime 协调 Vera Rubin 机架中带 HBM 的 Rubin GPU，以及 LPX 机架中带 SRAM 和 DDR5 的 256 个互连 Groq 3 LPU，共同执行解码。

  request["解码请求"] --> runtime["推理 Runtime"]

  subgraph vrack ["Vera Rubin NVL72 机架"]
    rubin["72 个 Rubin GPU"]
    hbm["20.7 TB HBM4"]
    hbm --> rubin
  end

  subgraph lpxrack ["Groq 3 LPX 机架"]
    lpu["256 个 Groq 3 LPU"]
    lpxfabric["芯片直连 Scale-up：每机架 640 TB/s"]
    sram["128 GB SRAM：40 PB/s 带宽"]
    ddr["12 TB DDR5"]
    lpu <-->|芯片直连| lpxfabric
    sram --> lpu
    ddr --> lpu
  end

  runtime --> rubin
  runtime --> lpu
  rubin -.->|解码时共同执行模型层| lpu
  lpu -.-> rubin
  rubin --> output["生成的 Token"]
  lpu --> output
```

*功能推理视图；GPU–LPU 虚线不表示某种具体物理互连。来源：NVIDIA 官方
[Vera Rubin](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/)和
[Groq 3 LPX](https://www.nvidia.com/en-sg/data-center/lpx/)产品页。*

### DGX Vera Rubin NVL72 集成 {#dgx-vera-rubin-topology}

DGX 版本在 Vera Rubin 计算域外增加了具有明确规格的网络、软件、管理和支持边界。这正是平台级 NVL72 条目与集成式 DGX 系统之间的区别。

```mermaid
flowchart TB
  accTitle: DGX Vera Rubin NVL72 集成拓扑
  accDescr: DGX 机架将包含 72 个 GPU 和 36 个 CPU 的 Vera Rubin 计算域，与 9 个 L1 NVLink 交换机、超过 144 个 ConnectX-9 接口、超过 18 个 BlueField-4 接口及 DGX 软件栈集成。

  subgraph dgx ["DGX Vera Rubin NVL72"]
    software["Mission Control、AI Enterprise 和 DGX OS"]
    compute["36 个 Vera CPU 和 72 个 Rubin GPU"]
    nvls["9 个 L1 NVLink 交换机"]
    cx[">144 个 ConnectX-9 800 Gb/s 接口"]
    bf[">18 个双端口 BlueField-4 400 Gb/s 接口"]

    compute <-->|NVLink Scale-up| nvls
    compute -->|工作负载数据路径| cx
    software -.->|配置与运行| compute
    software -.->|管理| bf
  end

  cx -->|InfiniBand 或以太网| cluster["DGX SuperPOD 或其他 Scale-out 集群"]
  bf -->|基础设施服务| management["管理、租户和存储网络"]
```

*DGX 逻辑集成视图，并非端口到端口的布线图。来源：
[DGX Vera Rubin NVL72 产品页](https://www.nvidia.com/en-sg/data-center/dgx-vera-rubin-nvl72/)。*

### HGX 与 DGX Rubin NVL8 {#rubin-nvl8-topology}

两种 NVL8 产品都以八个 Rubin GPU 和 NVLink 交换网络为中心。HGX 将完整服务器集成交给 OEM，并支持 Vera 或 x86 主机；DGX 则固定了主机、网络、软件和支持配置。

```mermaid
flowchart LR
  accTitle: HGX 与 DGX Rubin NVL8 系统逻辑拓扑
  accDescr: 八个 Rubin GPU 通过 NVLink 交换网络互连，组成 HGX OEM 平台或 DGX 集成服务器；主机处理器和外部网络由交付模式决定。

  hgxhost["HGX 主机：一个 Vera CPU 或 OEM 定义的 x86"]
  dgxhost["DGX 主机：两个 Intel Xeon 6776P CPU"]

  subgraph nvl8 ["Rubin NVL8 计算节点"]
    host["选定的主机及系统内存"]
    gpu8["8 个 Rubin SXM GPU 和 2.3 TB HBM4"]
    fabric["NVLink 交换网络：28.8 TB/s"]
    networkio["外部网络接口"]

    host -->|主机连接| gpu8
    gpu8 <-->|NVLink| fabric
    gpu8 -->|工作负载数据路径| networkio
  end

  hgxhost -.-> host
  dgxhost -.-> host
  networkio -->|DGX：8 个 ConnectX-9 接口| scaleout["InfiniBand 或以太网 Scale-out"]
  networkio -->|DGX：2 个 BlueField-4 DPU| infra["基础设施网络"]
```

*NVL8 概念拓扑。OEM HGX 的网络配置会变化；图中的 ConnectX 和 BlueField
数量仅适用于 DGX Rubin NVL8。来源：NVIDIA 官方
[HGX](https://www.nvidia.com/en-sg/data-center/hgx/)和
[DGX Rubin NVL8](https://www.nvidia.com/en-sg/data-center/dgx-rubin-nvl8/)产品页。*

### RTX PRO Server 系列 {#rtx-pro-server-topology}

RTX PRO Server 配置采用常规 PCIe 服务器边界。GPU 数量和型号、PCIe 网络、SuperNIC、DPU、冷却与机箱取决于合作伙伴配置。

```mermaid
flowchart LR
  accTitle: NVIDIA RTX PRO Server 概念拓扑
  accDescr: 合作伙伴服务器通过 PCIe 网络将主机 CPU 和内存连接到两个或八个 RTX PRO GPU，并使用 ConnectX 或 BlueField 网络接口以及可选的 BlueField 基础设施 DPU。

  subgraph server ["合作伙伴 RTX PRO Server"]
    hostcpu["OEM 主机 CPU、内存和存储"]
    pcie["PCIe 网络；ConnectX-8 配置包含 PCIe Gen 6 交换机"]
    rtx["2 或 8 个 RTX PRO 6000 GPU，或 8 个 RTX PRO 4500 GPU"]
    nic["ConnectX-7、ConnectX-8 或 BlueField-3 SuperNIC"]
    dpu3["BlueField-3 DPU"]

    hostcpu <-->|PCIe| pcie
    pcie <-->|PCIe| rtx
    pcie --> nic
    hostcpu --> dpu3
  end

  nic -->|以太网或受支持的数据中心网络| datanet["工作负载网络"]
  dpu3 -->|网络、数据访问和安全服务| infranet["基础设施网络"]
```

*合作伙伴服务器概念拓扑；完整物料清单和 PCIe Lane 拓扑应以所选 OEM
系统为准。来源：
[RTX PRO Server 产品页](https://www.nvidia.com/en-sg/data-center/products/rtx-pro-server/)。*

## NVIDIA Vera Rubin NVL72 {#vera-rubin-nvl72}

Vera Rubin NVL72 是 NVIDIA 第六代 NVLink 机架级平台。72 个 GPU 构成一个 Scale-up 域，机架间通信则使用外部 InfiniBand 或以太网。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器与主机 | 72 个 NVIDIA Rubin GPU；36 个 NVIDIA Vera CPU |
| GPU 显存 | 20.7 TB HBM4；聚合带宽最高 1,580 TB/s |
| CPU 资源 | 3,168 个定制 NVIDIA Olympus Arm 兼容核心；54 TB LPDDR5X |
| Scale-up 网络 | 第六代 NVLink；260 TB/s NVLink 6 交换带宽 |
| CPU–GPU 链路 | 65 TB/s 聚合 NVLink-C2C 带宽 |
| Scale-out 带宽 | 聚合 28.8 TB/s；平台列出 ConnectX-9、BlueField-4、Quantum-X800 InfiniBand 或 Spectrum-X 以太网 |
| 公开推理峰值 | 最高 3,600 PFLOPS NVFP4 |

NVIDIA 将其定位于前沿混合专家（Mixture of Experts，MoE）模型训练、智能体和推理工作负载，以及超大模型或长上下文。若模型状态或高频集合通信无法在较小节点内高效容纳，72 GPU NVLink 域最有意义。实际限制还包括液冷、机架功率、Scale-out 拓扑，以及 Runtime 能否利用整个计算域。

来源：[Vera Rubin NVL72 产品页](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/)及其链接的数据手册。

## NVIDIA Groq 3 LPX {#groq-3-lpx}

LPX 不是通用 GPU 机架，而是与 Vera Rubin 部署中的 Rubin GPU 协同设计的语言处理器（LPU）推理机架。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器 | 每机架 256 个互连的 NVIDIA Groq 3 LPU |
| 单 LPU SRAM | 500 MB |
| 机架 SRAM | 128 GB |
| 额外内存 | 每机架 12 TB DDR5 |
| SRAM 带宽 | 每 LPU 150 TB/s；每机架 40 PB/s |
| Scale-up 带宽 | 每 LPU 2.5 TB/s；每机架 640 TB/s |

其目标用途是为长上下文和万亿参数智能体模型提供确定性、低延迟的 Token 生成。NVIDIA 描述 Rubin GPU 与 LPU 在解码时共同计算模型层。因此，与 Vera Rubin 的连接是系统契约的一部分：LPX 的独立数字不能当作常规独立加速器服务器的性能。

来源：[NVIDIA Groq 3 LPX 产品页](https://www.nvidia.com/en-sg/data-center/lpx/)。

## NVIDIA DGX Vera Rubin NVL72 {#dgx-vera-rubin-nvl72}

DGX Vera Rubin NVL72 将 Vera Rubin 机架级计算平台封装为 NVIDIA 集成系统。其 GPU、CPU 和 HBM 配置与 Vera Rubin NVL72 相同；DGX 产品页还明确给出网络、管理软件和企业支持。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器与主机 | 72 个 Rubin GPU；36 个 Vera CPU |
| GPU 显存 | 20.7 TB；聚合带宽最高 1,580 TB/s |
| Scale-out 接口 | 超过 144 个单端口 ConnectX-9 VPI OSFP 接口，速率 800 Gb/s |
| 基础设施接口 | 超过 18 个双端口 BlueField-4 VPI 接口，速率 400 Gb/s |
| NVLink 交换系统 | 9 个 L1 NVLink 交换机 |
| 随附软件 | NVIDIA Mission Control、NVIDIA AI Enterprise、NVIDIA DGX OS |
| 支持 | 三年工作时间标准硬件和软件支持 |

与平台级 NVL72 条目的主要区别在于运维交付。DGX 面向希望获得有明确规格和支持的 DGX SuperPOD 构建模块，而非通过 OEM 自行集成 MGX 机架的组织。主要用途是大规模训练、推理和后训练；部署、集群运维与支持本身也是采购决策的一部分。

来源：[DGX Vera Rubin NVL72 产品页](https://www.nvidia.com/en-sg/data-center/dgx-vera-rubin-nvl72/)。

## NVIDIA HGX Rubin NVL8 {#hgx-rubin-nvl8}

HGX Rubin NVL8 是用于 OEM 服务器的八 GPU 平台。搭配 Vera CPU 时称为 **HGX Vera Rubin NVL8**，搭配 OEM 定义的 x86 主机时称为 **HGX Rubin NVL8**。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器 | 8 个 NVIDIA Rubin SXM GPU |
| 主机选项 | 1 个具有 88 个 Olympus 核心的 Vera CPU，或 OEM 定义的 x86 基板 |
| Vera 主机内存 | 1.5 TB LPDDR5X，带宽 1.2 TB/s |
| GPU 显存 | 2.3 TB HBM4，聚合带宽 176 TB/s |
| Scale-up 网络 | 第六代 NVLink；28.8 TB/s NVLink 交换带宽 |
| 网络带宽 | 1.6 TB/s |
| 公开推理峰值 | 最高 400 PFLOPS NVFP4 |

HGX 面向需要紧密互连 GPU、但不需要 72 GPU 机架域的常规服务器规模 AI 和 HPC 部署。服务器其余部分——x86 版本的 CPU 选择、存储、冷却、供电和外部网络——由 OEM 决定，因此 HGX 的结果不能自动视为每台采用该基板服务器的规格。

来源：[NVIDIA HGX 平台与规格页](https://www.nvidia.com/en-sg/data-center/hgx/)。

## NVIDIA DGX Rubin NVL8 {#dgx-rubin-nvl8}

DGX Rubin NVL8 是 NVIDIA 集成式八 GPU Rubin 服务器。与 HGX 上的 Vera 主机选项不同，公开的 DGX 配置采用两颗 Intel Xeon CPU。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| GPU | 8 个 NVIDIA Rubin GPU |
| CPU | 2 个 Intel Xeon 6776P 处理器 |
| GPU 显存 | 2.3 TB；DGX 产品页标注聚合带宽 160 TB/s |
| Scale-up 网络 | 4 个 NVLink 交换机；NVLink 总带宽 28.8 TB/s |
| Scale-out 网络 | 8 个单端口 ConnectX-9 VPI OSFP 接口，每个最高 800 Gb/s |
| 基础设施网络 | 2 个 BlueField-4 DPU，采用 400G QSFP112 连接 |
| 系统功率 | 约 24 kW |
| 软件 | DGX OS、Ubuntu、Red Hat Enterprise Linux 或 Rocky Linux |

该系统面向企业 AI 训练、推理、强化学习等后训练任务，也可作为更大 DGX 集群中的受支持节点。约 24 kW 的功率意味着，即使在连接多个节点之前，机房供电规划和冷却也已经是部署适用性的一部分。

来源：[DGX Rubin NVL8 产品页](https://www.nvidia.com/en-sg/data-center/dgx-rubin-nvl8/)。

## NVIDIA GB300 NVL72 {#gb300-nvl72}

GB300 NVL72 是 Blackwell Ultra 代液冷 NVL72 机架。它保留 Grace CPU 和 72 GPU Scale-up 结构，同时相较 GB200 增加 GPU 显存。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器与主机 | 72 个 Blackwell Ultra GPU；36 个 Grace CPU |
| GPU 显存 | 20 TB HBM3E；聚合带宽最高 576 TB/s |
| CPU 内存 | 17 TB LPDDR5X；聚合带宽 14 TB/s |
| 高速内存总量 | 37 TB |
| CPU 核心 | 2,592 个 Arm Neoverse V2 核心 |
| Scale-up 网络 | 130 TB/s NVLink 带宽 |
| 公开 FP4 峰值 | 稀疏 1,440 PFLOPS；不使用稀疏时 1,080 PFLOPS |

NVIDIA 将 GB300 NVL72 定位于 AI 推理和测试时扩展，也包括训练与数据处理。相较小型节点，其系统级价值是内存容量与 72 GPU NVLink 域的组合。它能否改善具体部署取决于模型放置、KV Cache 压力、并行策略、通信和机架功率，而非单看 FP4 峰值。

来源：[GB300 NVL72 产品页](https://www.nvidia.com/en-sg/data-center/gb300-nvl72/)。

## NVIDIA GB200 NVL72 {#gb200-nvl72}

GB200 NVL72 是第一代 Grace Blackwell NVL72 机架，在一个液冷 NVLink 域中集成 36 个 Grace CPU 和 72 个 Blackwell GPU。

| 配置项 | NVIDIA 发布值 |
| --- | --- |
| 加速器与主机 | 72 个 Blackwell GPU；36 个 Grace CPU |
| GPU 显存 | 13.4 TB HBM3E；聚合带宽 576 TB/s |
| CPU 内存 | 17 TB LPDDR5X；聚合带宽 14 TB/s |
| CPU 核心 | 2,592 个 Arm Neoverse V2 核心 |
| Scale-up 网络 | 130 TB/s NVLink 带宽 |
| 公开 NVFP4 峰值 | 稀疏 1,440 PFLOPS；稠密 720 PFLOPS |

其目标工作负载包括大语言模型训练和推理、数据处理与 HPC。大型一致性 Scale-up 域对于万亿参数模型放置和通信密集型并行尤其相关。GB200 与 GB300 仍是不同配置：性能结果和容量计算不应混用两个名称。

来源：[GB200 NVL72 产品页](https://www.nvidia.com/en-sg/data-center/gb200-nvl72/)。

## NVIDIA RTX PRO Server {#rtx-pro-server}

RTX PRO Server 是合作伙伴系统系列，并非某一款 NVIDIA 整机。官方页面给出基于 MGX 的示例配置；完整的 CPU、内存、存储、功率和冷却规格由 OEM 决定。

| 示例配置 | GPU | 网络与基础设施 |
| --- | --- | --- |
| MGX 6U | 8 个液冷 RTX PRO 6000 Blackwell Server Edition GPU | 搭配 PCIe Gen 6 交换机的 ConnectX-8 SuperNIC；BlueField-3 DPU |
| MGX 4U | 8 个 RTX PRO 6000 Blackwell Server Edition GPU | 搭配 PCIe Gen 6 交换机的 ConnectX-8 SuperNIC；BlueField-3 DPU |
| MGX 2U | 2 个 RTX PRO 6000 Blackwell Server Edition GPU | ConnectX-7 或 BlueField-3 SuperNIC；BlueField-3 DPU |
| MGX 2U | 8 个 RTX PRO 4500 Blackwell Server Edition GPU | ConnectX-7 SuperNIC；BlueField-3 DPU |

与 NVL72 或 DGX 相比，NVIDIA 将这些系统定位于更广泛的企业工作负载组合：智能体和生成式 AI、LLM 推理、工业和物理 AI、仿真、分析、渲染、图形、数字孪生，以及部分边缘部署。当可视化、媒体或行业软件需要共享同一基础设施时，PCIe 服务器形态和 RTX 功能可能比大型 NVLink 域更重要。准确容量和性能必须以所选合作伙伴系统为准。

来源：[RTX PRO Server 产品页](https://www.nvidia.com/en-sg/data-center/products/rtx-pro-server/)。

## 选择边界 {#selection-boundaries}

不应只按峰值算力给这些系统排序：

- 应根据模型和状态容量、集合通信频率、Scale-up 局部性、机架功率及部署规模，在八 GPU 节点和 NVL72 之间选择；
- 区分 **HGX 平台**和具备完整规格的 **DGX 系统**；
- 将 LPX 视为 Vera Rubin 设计中的专用解码组件；
- 当工作负载广度、图形、常规服务器集成或边缘形态更重要时，选择 RTX PRO 合作伙伴服务器；
- 明确结果使用 GB200、GB300、Rubin，还是特定的 DGX/HGX 主机配置。

比较结论需要给出准确的模型、精度、软件版本、输入/输出长度、批量或并发、设备数量、拓扑和功率限制。这类比较属于[跨层分析](../analyses/index.md)。

## 来源 {#sources}

各节均链接了 NVIDIA 一手产品页面。源网页快照和 Docling 生成的 Markdown 转换文件保存在 `references/nvidia/`；抓取日期与转换说明见该目录的清单。

[返回硬件平台](./index.md)。
