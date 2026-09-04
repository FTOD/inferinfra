---
title: NVIDIA RTX PRO Server
description: Configuration, capacity, and PCIe boundaries for partner servers using RTX PRO 6000 and 4500 Blackwell Server Edition GPUs.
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

## Summary {#summary}

RTX PRO Server is a family of PCIe servers delivered by partners from NVIDIA
MGX and other reference designs, not one fixed appliance. NVIDIA specifies
representative GPU, networking, and DPU combinations; an OEM selects host CPUs,
system memory, storage, PCIe lane map, power supplies, cooling, and chassis.

It targets a mixed workload set including AI inference, data processing,
vision/video, simulation, rendering, and virtual workstations. Unlike
NVL72/HGX, GPUs cooperate over the server PCIe fabric. A PCIe switch integrated
with a ConnectX-8 design must not be described as a GPU NVLink domain.

## Reference server configurations {#reference-configurations}

| MGX reference form | GPUs | Network / infrastructure | Cooling |
| --- | --- | --- | --- |
| 6U | 8 × RTX PRO 6000 Blackwell Server Edition | ConnectX-8 SuperNIC + PCIe Gen 6 switch; BlueField-3 DPU | Liquid |
| 4U | 8 × RTX PRO 6000 Blackwell Server Edition | ConnectX-8 SuperNIC + PCIe Gen 6 switch; BlueField-3 DPU | OEM configuration |
| 2U | 2 × RTX PRO 6000 Blackwell Server Edition | ConnectX-7 or BlueField-3 SuperNIC; BlueField-3 DPU | OEM configuration |
| 2U | 8 × RTX PRO 4500 Blackwell Server Edition | ConnectX-7 SuperNIC; BlueField-3 DPU | Air / OEM configuration |

Source: [NVIDIA RTX PRO Server](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/).

## GPU parameters and derived node capacity {#gpu-and-derived-node-capacity}

| Parameter | RTX PRO 6000 Server Edition | RTX PRO 4500 Server Edition |
| --- | ---: | ---: |
| CUDA cores | 24,064 | 10,496 |
| GPU memory | 96 GB GDDR7 ECC | 32 GB GDDR7 |
| Memory bandwidth | 1,597 GB/s | 800 GB/s |
| FP4 Tensor Core peak | 4 PFLOPS | 1.6 PFLOPS |
| FP8 Tensor Core peak | 2 PFLOPS | 811 TFLOPS |
| FP16/BF16 Tensor Core peak | 1 PFLOP | 406 TFLOPS |
| FP32 | 120 TFLOPS | 51 TFLOPS |
| Maximum power | Up to 600 W, configurable | 165 W |
| PCIe | Server PCIe form factor | PCIe 5.0 x16 |
| MIG | Check concrete software/license support | Up to two 16 GB MIG instances |

Direct arithmetic from per-GPU figures gives an 8 × RTX PRO 6000 node 768
GB nominal GDDR7, about 12.8 TB/s memory bandwidth, and up to 4.8 kW GPU power.
An 8 × RTX PRO 4500 node gives 256 GB, 6.4 TB/s, and 1.32 kW GPU power. These
are **derived figures** that exclude the host, NICs, switches, DPU, fans/pumps,
and PSU loss; they are not OEM system power.

NVIDIA's RTX PRO Server quick specs round the 8 × 6000 capacity/bandwidth to
800 GB and 13 TB/s. The same table renders “FP4 AI Performance 30 FLOPS,”
missing the `Peta` scale and inconsistent with the 4 PFLOPS per-GPU
specification. This page does not treat that apparent unit error as a
comparable system peak.

Sources: [RTX PRO 6000 specifications](https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/)
and [RTX PRO 4500 specifications](https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/).

## Logical topology {#topology}

```mermaid
flowchart LR
  accTitle: Conceptual NVIDIA RTX PRO Server topology
  accDescr: An OEM host connects over a PCIe fabric to two or eight RTX PRO GPUs, a ConnectX or BlueField SuperNIC, and optionally a separate BlueField DPU for infrastructure services.

  subgraph server ["Partner RTX PRO Server"]
    host["OEM host CPUs, memory, NVMe"]
    pcie["PCIe fabric\nConnectX-8 configurations may include a PCIe Gen 6 switch"]
    gpu["2/8 × RTX PRO 6000\nor 8 × RTX PRO 4500"]
    nic["ConnectX-7 / ConnectX-8 / BlueField-3 SuperNIC"]
    dpu["Optional BlueField-3 DPU"]

    host <-->|"PCIe"| pcie
    pcie <-->|"PCIe"| gpu
    pcie --> nic
    host --> dpu
  end

  nic -->|"Ethernet / supported data-center network"| data["Workload network"]
  dpu -->|"storage, security, infrastructure services"| infra["Infrastructure network"]
```

*Conceptual partner-server diagram; consult the selected OEM SKU for the
complete BOM and PCIe lane topology. Source:
[RTX PRO Server product page](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/).*

## Inference-system implications {#inference-implications}

- A 96 GB GPU fits larger single-device weights/KV state. A 32 GB, 165 W GPU
  suits edge or enterprise nodes bounded by power, form factor, or video
  density.
- Multi-GPU model parallelism crosses the PCIe fabric. Collective bandwidth
  and topology must come from an OEM system diagram, not per-GPU GDDR7
  bandwidth.
- RTX/video/graphics capabilities let one server host VLM preprocessing,
  rendering, or digital-twin work, but also create more complex contention for
  GPU memory, encoders, and scheduling.
- MIG/vGPU, confidential compute, and software licensing are part of the
  deployment contract and cannot be inferred from the hardware table alone.

## Related pages {#related-pages}

- [NVIDIA systems overview](./index.md)
- [8-GPU HGX and DGX systems](./eight-gpu-systems.md)
- [Hardware Platforms overview](../index.md)

## Sources {#sources}

- [NVIDIA RTX PRO Server](https://www.nvidia.com/en-us/data-center/products/rtx-pro-server/)
- [NVIDIA RTX PRO 6000 Blackwell Server Edition](https://www.nvidia.com/en-us/data-center/rtx-pro-6000-blackwell-server-edition/)
- [NVIDIA RTX PRO 4500 Blackwell Server Edition](https://www.nvidia.com/en-us/data-center/rtx-pro-4500-blackwell-server-edition/)
- [NVIDIA Enterprise Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/white-paper/latest/key-building-blocks.html)
