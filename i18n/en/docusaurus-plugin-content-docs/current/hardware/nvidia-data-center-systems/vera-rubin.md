---
title: Vera Rubin and Groq 3 LPX Systems
description: Published system parameters for Vera Rubin NVL72, Superchip, NVL4, the integrated DGX rack, and Groq 3 LPX.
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

# Vera Rubin and Groq 3 LPX Systems {#vera-rubin-systems}

## Summary {#summary}

Vera Rubin combines Vera CPUs, Rubin GPUs, HBM4, LPDDR5X, and NVLink 6 at
several system boundaries: a 2-GPU Superchip, 4-GPU NVL4, 72-GPU NVL72, and an
integrated DGX rack that adds specified networking, software, and support
around NVL72. Groq 3 LPX is a separate 256-LPU rack that NVIDIA describes as
jointly executing decode with Rubin GPUs rather than as an independent
general-purpose server.

The platform receives host data, model weights, and distributed-execution
commands, moves GPU/CPU data within an NVLink scale-up domain, and reaches
scale-out and infrastructure networks through ConnectX and BlueField. Its
observable outputs are kernel completion, updated model/request state, and
network-transfer results.

:::warning[Preliminary]
NVIDIA marks the Rubin datasheet figures as preliminary/subject to change. The
FLOPS below are theoretical peaks. Except for NVFP4 inference, the low-precision
Tensor Core figures use the datasheet's dense-specification convention. They
are not model throughput.
:::

## Vera Rubin configuration matrix {#vera-rubin-configuration-matrix}

| Parameter | Vera Rubin NVL72 | Vera Rubin Superchip | Vera Rubin NVL4 |
| --- | ---: | ---: | ---: |
| Composition | 72 Rubin GPUs + 36 Vera CPUs | 2 Rubin GPUs + 1 Vera CPU | 4 Rubin GPUs + 2 Vera CPUs |
| NVFP4 inference | 3,600 PFLOPS | 100 PFLOPS | 200 PFLOPS |
| NVFP4 training | 2,520 PFLOPS | 70 PFLOPS | 140 PFLOPS |
| FP8/FP6 training | 1,260 PFLOPS | 35 PFLOPS | 70 PFLOPS |
| FP16/BF16 | 288 PFLOPS | 8 PFLOPS | 16 PFLOPS |
| TF32 | 144 PFLOPS | 4 PFLOPS | 8 PFLOPS |
| FP32 | 9,360 TFLOPS | 260 TFLOPS | 520 TFLOPS |
| FP64 | 2,400 TFLOPS | 67 TFLOPS | 133 TFLOPS |
| GPU memory | 20.7 TB HBM4 | 576 GB HBM4 | 1.1 TB HBM4 |
| HBM bandwidth | 1,580 TB/s | 44 TB/s | 88 TB/s |
| NVLink bandwidth | 260 TB/s NVLink 6 switch | 7.2 TB/s | 14.4 TB/s |
| NVLink-C2C | 65 TB/s aggregate | 1.8 TB/s | 1.8 TB/s |
| CPU cores | 3,168 Olympus Arm-compatible | 88 Olympus | 176 Olympus |
| CPU memory | 54 TB LPDDR5X | 1.5 TB LPDDR5X | 1.5 TB LPDDR5X |
| Scale-out network | 28.8 TB/s | 0.8 TB/s | 0.4 TB/s |

NVL4 CPU memory and HBM do not become one equal-latency pool. Direct GPU
access and effective bandwidth depend on NVLink-C2C, addressing, and software
placement. Likewise, the NVL72 260 TB/s figure is an aggregate NVLink switch
fabric convention, not unidirectional bandwidth between any GPU pair.

Sources: the [Vera Rubin NVL72 product page](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/)
and its [Vera Rubin datasheet](https://nvdam.widen.net/s/7hztspzswk/gpu-architecture-datasheet-vera-rubin-nvidia-us-5198950-web).

## DGX Vera Rubin NVL72 integration boundary {#dgx-vera-rubin-nvl72}

DGX Vera Rubin NVL72 uses the same 72-GPU/36-CPU compute domain, but further
specifies scale-out interfaces, infrastructure DPUs, management software, and
support:

| Configuration item | NVIDIA-published value |
| --- | --- |
| GPUs / CPUs | 72 Rubin GPUs; 36 Vera CPUs |
| GPU memory | 20.7 TB HBM4; up to 1,580 TB/s aggregate bandwidth |
| NVLink switches | 9 L1 NVLink switches |
| Scale-out | More than 144 single-port ConnectX-9 VPI OSFP interfaces at 800 Gb/s |
| Infrastructure network | More than 18 dual-port BlueField-4 VPI interfaces at 400 Gb/s |
| Software | NVIDIA Mission Control, NVIDIA AI Enterprise, NVIDIA DGX OS |
| Support | Three-year business-standard hardware/software support |

```mermaid
flowchart TB
  accTitle: Integrated topology of DGX Vera Rubin NVL72
  accDescr: The DGX rack combines a 72-Rubin-GPU and 36-Vera-CPU compute domain with nine L1 NVLink switches, ConnectX-9, BlueField-4, and the DGX software stack.

  subgraph dgx ["DGX Vera Rubin NVL72"]
    software["Mission Control, AI Enterprise, DGX OS"]
    compute["36 Vera CPUs + 72 Rubin GPUs"]
    nvls["9 L1 NVLink switches"]
    cx[">144 ConnectX-9 800 Gb/s interfaces"]
    bf[">18 dual-port BlueField-4 400 Gb/s interfaces"]

    compute <-->|"NVLink scale-up"| nvls
    compute -->|"workload data path"| cx
    software -.->|"provision and operate"| compute
    software -.->|"manage"| bf
  end

  cx -->|"InfiniBand or Ethernet"| cluster["DGX SuperPOD / scale-out cluster"]
  bf -->|"infrastructure services"| management["Management, tenant, and storage networks"]
```

*Logical integration, not port-to-port wiring. Source: NVIDIA's
[DGX Vera Rubin NVL72 product page](https://www.nvidia.com/en-us/data-center/dgx-vera-rubin-nvl72/).*

## Groq 3 LPX {#groq-3-lpx}

| Parameter | Per LPU | 256-LPU rack |
| --- | ---: | ---: |
| SRAM capacity | 500 MB | 128 GB |
| SRAM bandwidth | 150 TB/s | 40 PB/s |
| Scale-up bandwidth | 2.5 TB/s | 640 TB/s |
| Additional memory | — | 12 TB DDR5 |

```mermaid
flowchart LR
  accTitle: Functional relationship between Vera Rubin NVL72 and Groq 3 LPX
  accDescr: An inference runtime coordinates Rubin GPUs with HBM4 in a Vera Rubin rack and 256 interconnected LPUs with SRAM and DDR5 in an LPX rack for joint decode execution.

  request["Decode request"] --> runtime["Inference runtime"]

  subgraph vrack ["Vera Rubin NVL72"]
    rubin["72 Rubin GPUs"]
    hbm["20.7 TB HBM4"]
    hbm --> rubin
  end

  subgraph lpxrack ["Groq 3 LPX"]
    lpu["256 Groq 3 LPUs"]
    fabric["Chip-to-chip scale-up: 640 TB/s"]
    sram["128 GB SRAM: 40 PB/s"]
    ddr["12 TB DDR5"]
    lpu <-->|"direct links"| fabric
    sram --> lpu
    ddr --> lpu
  end

  runtime --> rubin
  runtime --> lpu
  rubin -.->|"joint model-layer execution"| lpu
  lpu -.-> rubin
  rubin --> output["Generated tokens"]
  lpu --> output
```

*The dotted GPU–LPU relationship is functional and does not identify a
published physical interconnect. NVIDIA does not disclose enough inter-rack
wiring, port-count, or coherency detail for this page to infer it. Sources:
[Vera Rubin](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) and
[Groq 3 LPX](https://www.nvidia.com/en-us/data-center/lpx/).*

## Inference-system implications {#inference-implications}

- NVL72 suits models whose weights, KV state, or frequent collectives require
  a large scale-up domain, but liquid cooling, rack power, fault domain, and
  scale-out oversubscription still bound availability.
- NVL4/Superchip provide the same programming family at a smaller boundary for
  models or HPC pipelines that do not need a 72-GPU collective domain.
- LPX's large SRAM bandwidth targets low-latency decode. How 12 TB DDR5, 128 GB
  SRAM, and Rubin HBM hold model layers, weights, and state must be defined by
  the runtime's model partition.
- The distinction between DGX and platform-level NVL72 is mainly the network,
  management, software, and support contract—not a different GPU
  architecture.

## Related pages {#related-pages}

- [NVIDIA systems overview](./index.md)
- [Blackwell NVL72](./blackwell-nvl72.md)
- [8-GPU HGX and DGX systems](./eight-gpu-systems.md)
- [Software Stack: Model Execution Engine](../../software/3-model-execution-engine.md)

## Sources {#sources}

- [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/)
- [NVIDIA Vera Rubin datasheet](https://nvdam.widen.net/s/7hztspzswk/gpu-architecture-datasheet-vera-rubin-nvidia-us-5198950-web)
- [NVIDIA DGX Vera Rubin NVL72](https://www.nvidia.com/en-us/data-center/dgx-vera-rubin-nvl72/)
- [NVIDIA Groq 3 LPX](https://www.nvidia.com/en-us/data-center/lpx/)
