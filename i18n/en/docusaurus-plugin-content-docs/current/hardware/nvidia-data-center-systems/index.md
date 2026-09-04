---
title: NVIDIA Data Center Systems
description: A layered index and configuration comparison of NVIDIA rack-scale platforms, DGX appliances, HGX platforms, and RTX PRO servers.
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

# NVIDIA Data Center Systems {#nvidia-data-center-systems}

## Scope {#scope}

This category covers NVIDIA's currently published rack-scale compute domains,
DGX appliances, HGX/OEM platforms, and RTX PRO partner servers. Individual CPU,
GPU, NIC, DPU, and switch specifications appear only when needed to explain a
system. DGX SuperPOD/BasePOD cluster designs are not mixed with node- or
rack-level specifications.

The same accelerator name can appear at different delivery boundaries:

- **NVL72** is a liquid-cooled, 72-GPU rack-scale domain;
- **HGX** is an 8-GPU platform for which an OEM supplies CPUs, memory, storage,
  power, and chassis;
- **DGX** is an integrated system with major components, software, and support
  specified by NVIDIA;
- **RTX PRO Server** is a family of PCIe servers delivered by several OEMs from
  reference designs;
- **LPX** is a specialized decode rack deployed with Vera Rubin.

:::warning[Vendor-published and time-sensitive]
These specifications were last checked on 2026-09-04 against NVIDIA product
pages, datasheets, and system guides; they are not measurements by this
project. Rubin figures remain preliminary/subject to change. Peak FLOPS are
comparable only with matching precision, sparsity convention, model, batch,
sequence length, software, power, and topology.
:::

## How to read system specifications {#how-to-read-system-specifications}

| Scope | Question answered | Common misuse |
| --- | --- | --- |
| Per GPU / LPU | Memory, bandwidth, TDP, and formats of one accelerator | Multiplying by device count and treating the result as attainable application performance |
| Node / baseboard | Accelerators, hosts, and scale-up fabric cooperating in one HGX, DGX, or PCIe server | Treating OEM-selectable components as a fixed appliance configuration |
| Rack / NVL72 / LPX | Aggregate capacity, fabric, and external networking of a rack-scale domain | Treating aggregate/bidirectional bandwidth as bandwidth between any endpoint pair |

GPU memory and host memory listed in the same table do not automatically form
one uniformly addressable pool. Likewise, NVLink scale-up bandwidth, NIC
scale-out bandwidth, and HBM bandwidth are different data paths and cannot be
added into one “total bandwidth.”

## Page index {#page-index}

| Topic page | Systems covered | Main specification boundary |
| --- | --- | --- |
| [Vera Rubin and LPX](./vera-rubin.md) | Vera Rubin NVL72, Superchip, NVL4, DGX Vera Rubin NVL72, Groq 3 LPX | HBM4/LPDDR5X, NVLink 6, NVLink-C2C, ConnectX-9/BlueField-4, and LPU SRAM |
| [Blackwell NVL72](./blackwell-nvl72.md) | GB200 NVL72 and GB300 NVL72 | 72-GPU racks, HBM3E, Grace memory, NVLink 5, and precision-specific peaks |
| [8-GPU HGX and DGX systems](./eight-gpu-systems.md) | HGX/DGX Rubin NVL8, B300, B200, H200, and H100 | Baseboard versus appliance, NVSwitch, host memory, storage, power, and scale-out NICs |
| [RTX PRO Server](./rtx-pro-servers.md) | 2/8-GPU RTX PRO 6000 and 8-GPU RTX PRO 4500 reference configurations | PCIe, GDDR7, MIG, GPU power, and OEM-variable fields |

## At a glance {#at-a-glance}

| Deployment boundary | Current representative configurations | Accelerator capacity | Scale-up | First procurement checks |
| --- | --- | --- | --- | --- |
| Rack-scale | Vera Rubin, GB300, and GB200 NVL72 | 72 GPUs + 36 CPUs | One 72-GPU NVLink domain | Liquid cooling, rack power, external networking, and serviceability |
| Specialized decode rack | Groq 3 LPX | 256 LPUs, 128 GB SRAM, 12 TB DDR5 | 640 TB/s LPU scale-up | Physical Rubin attachment, model partition, and runtime support |
| OEM 8-GPU platform | HGX Rubin/B300/B200/H200/H100 | 8 SXM GPUs | NVSwitch/NVLink | OEM CPU, memory, NICs, storage, cooling, and power |
| Integrated 8-GPU system | DGX Rubin/B300/B200/H200/H100 | 8 GPUs plus a specified host | NVSwitch/NVLink | Rack space, power, support, DGX OS, and scale-out |
| Partner PCIe server | RTX PRO Server | 2 or 8 PCIe GPUs | PCIe fabric, not NVL8 | OEM BOM, PCIe lanes, GPU airflow/power, and networking |

## Selection boundaries {#selection-boundaries}

- Whether model weights and KV state fit in a node or rack matters before peak
  FLOPS.
- Communication frequency under tensor, expert, and context parallelism
  determines whether the NVLink domain or scale-out network becomes limiting.
- An HGX result describes platform capability, not every OEM server containing
  that platform.
- DGX value includes specified software, management, and support, not only GPU
  count.
- RTX PRO Server offers a conventional PCIe form factor for mixed AI,
  graphics, video, and simulation workloads, but not an NVL72-style shared
  scale-up domain.

Concrete comparisons require a model, precision, input/output lengths,
batch/concurrency, engine, kernels, device count, network topology, and power
limit. Those conclusions belong in
[Cross-Layer Analyses](../../analyses/index.md).

## Sources {#sources}

Each topic page links primary NVIDIA sources next to its specifications.
Web/PDF snapshots captured on 2026-07-20 and Docling Markdown conversions are
stored under `references/nvidia/`. Newly added B300/B200/Hopper system figures
were also checked against NVIDIA's online product pages and system guides on
2026-09-04.

[Return to Hardware Platforms](../index.md).
