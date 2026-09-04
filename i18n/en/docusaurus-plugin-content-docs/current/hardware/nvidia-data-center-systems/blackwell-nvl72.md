---
title: NVIDIA GB200 and GB300 NVL72
description: A comparison of capacity, bandwidth, and precision specifications for Grace Blackwell and Blackwell Ultra NVL72 racks.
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

# NVIDIA GB200 and GB300 NVL72 {#blackwell-nvl72}

## Summary {#summary}

GB200 NVL72 and GB300 NVL72 both place 36 Grace CPUs and 72 Blackwell GPUs in
one liquid-cooled rack and use fifth-generation NVLink/NVSwitch as a 72-GPU
scale-up domain. GB300 moves to Blackwell Ultra and increases per-GPU HBM3E
capacity and dense-FP4/attention capability. CPU memory, CPU core count,
aggregate HBM bandwidth, and NVLink fabric bandwidth remain the same.

The system receives models and data from storage/network, places the working
set across Grace hosts, NVLink-C2C, and GPU HBM, executes collectives inside
the 72-GPU domain, and reaches an InfiniBand or Spectrum-X Ethernet scale-out
network through ConnectX-8.

## Specification comparison {#specification-comparison}

| Configuration item | GB200 NVL72 | GB300 NVL72 |
| --- | ---: | ---: |
| GPUs / CPUs | 72 Blackwell GPUs + 36 Grace CPUs | 72 Blackwell Ultra GPUs + 36 Grace CPUs |
| GPU memory | 13.4 TB HBM3E | 20 TB HBM3E |
| Aggregate HBM bandwidth | 576 TB/s | Up to 576 TB/s |
| CPU memory | 17 TB LPDDR5X | 17 TB LPDDR5X |
| Aggregate CPU-memory bandwidth | 14 TB/s | 14 TB/s |
| CPU cores | 2,592 Arm Neoverse V2 | 2,592 Arm Neoverse V2 |
| NVLink fabric | 130 TB/s | 130 TB/s |
| Sparse / dense FP4 Tensor Core | 1,440 / 720 PFLOPS | 1,440 / 1,080 PFLOPS |
| Sparse FP8/FP6 Tensor Core | 720 PFLOPS | 720 PFLOPS |
| Sparse FP16/BF16 Tensor Core | 360 PFLOPS | 360 PFLOPS |
| Sparse TF32 Tensor Core | 180 PFLOPS | 180 PFLOPS |
| FP32 | 5,760 TFLOPS | 6 PFLOPS |
| FP64 / FP64 Tensor Core | 2,880 TFLOPS | 100 TFLOPS |

NVIDIA's GB300 page also combines 20 TB HBM3E and 17 TB LPDDR5X as 37 TB of
“fast memory.” That is a capacity sum, not a claim of equal CPU/GPU memory
bandwidth or access cost. Tensor Core rows use a sparsity convention. Dense
values from the footnotes must be used when sparsity is disabled; comparing
GB300's 1,080 dense PFLOPS with GB200's 1,440 sparse PFLOPS would mix scopes.

Sources: the official [GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)
and [GB300 NVL72](https://www.nvidia.com/en-us/data-center/gb300-nvl72/)
specification tables.

## Logical topology {#topology}

```mermaid
flowchart LR
  accTitle: Logical topology of GB200 and GB300 NVL72
  accDescr: One liquid-cooled rack contains 36 Grace CPUs, 72 Blackwell or Blackwell Ultra GPUs, an NVLink scale-up fabric, ConnectX-8 scale-out interfaces, and BlueField infrastructure processors.

  subgraph rack ["GB200 / GB300 NVL72 liquid-cooled rack"]
    cpu["36 Grace CPUs\n17 TB LPDDR5X"]
    gpu["72 Blackwell GPUs\n13.4 or 20 TB HBM3E"]
    nvlink["NVLink 5 switch fabric\n130 TB/s aggregate"]
    cx["ConnectX-8 scale-out interfaces"]
    bf["BlueField-3 infrastructure processors"]

    cpu <-->|"NVLink-C2C"| gpu
    gpu <-->|"NVLink scale-up"| nvlink
    gpu -->|"RDMA data path"| cx
  end

  cx -->|"Quantum InfiniBand or Spectrum-X Ethernet"| network["Other NVL72 racks / storage"]
  bf -->|"management, storage, security"| services["Infrastructure network"]
```

*Conceptual diagram with repeated devices aggregated; it does not reproduce
physical tray, port, or cable placement. Sources: NVIDIA [GB200](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)
and [GB300](https://www.nvidia.com/en-us/data-center/gb300-nvl72/) product pages.*

## Inference-system implications {#inference-implications}

- GB300 adds about 6.6 TB of HBM3E over GB200 for more weights, KV Cache, or a
  larger batch. Whether capacity becomes throughput depends on engine placement
  and scheduling.
- Aggregate HBM and NVLink numbers are the same across the generations, but
  dense FP4 and attention capabilities differ; compute-bound and
  capacity-bound workloads will not see the same generational gain.
- A 72-GPU domain can keep tensor/expert/context-parallel collectives on the
  scale-up fabric. Cross-rack traffic still depends on NICs, switch topology,
  and oversubscription.
- The product pages do not publish one rack-power figure applicable to every
  OEM installation. Power delivery, coolant distribution, and facility design
  belong to the concrete delivered configuration.

## Related pages {#related-pages}

- [NVIDIA systems overview](./index.md)
- [Vera Rubin and LPX](./vera-rubin.md)
- [8-GPU HGX and DGX systems](./eight-gpu-systems.md)

## Sources {#sources}

- [NVIDIA GB200 NVL72](https://www.nvidia.com/en-us/data-center/gb200-nvl72/)
- [NVIDIA GB300 NVL72](https://www.nvidia.com/en-us/data-center/gb300-nvl72/)
- [NVIDIA DGX GB rack systems documentation](https://docs.nvidia.com/dgx-systems/index.html#dgx-gb-rack-systems)
