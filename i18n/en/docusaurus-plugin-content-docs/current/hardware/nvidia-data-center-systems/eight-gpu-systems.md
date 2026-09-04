---
title: NVIDIA 8-GPU HGX and DGX Systems
description: Platform and appliance boundaries for Rubin, B300, B200, H200, and H100 8-GPU HGX/DGX configurations.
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

# NVIDIA 8-GPU HGX and DGX Systems {#eight-gpu-systems}

## Summary {#summary}

HGX and DGX can both contain eight SXM GPUs connected by NVSwitch/NVLink, but
their delivery contracts differ. HGX is a GPU baseboard/platform: an OEM
selects host CPUs, system memory, storage, NICs, chassis, power, and cooling.
DGX is an NVIDIA integrated appliance whose public specification fixes these
fields more completely and includes DGX OS, management software, and support.

An inference engine sees an 8-GPU scale-up domain, host memory, local storage,
and scale-out NICs. It loads model weights, partitions execution with tensor,
expert, or pipeline parallelism, and returns results plus updated KV/model
state to the scheduler. HGX GPU-plane peaks are not a complete specification
for every OEM server.

## HGX platform matrix {#hgx-platform-matrix}

| HGX platform | GPU memory | Aggregate HBM bandwidth | NVLink | Published low-precision peak | Host / network boundary |
| --- | ---: | ---: | ---: | ---: | --- |
| HGX Rubin NVL8 | 8 × 288 GB HBM4 = 2.3 TB | 176 TB/s | NVLink 6; 28.8 TB/s switch fabric | 400 PFLOPS sparse NVFP4 inference | Vera CPU (88 cores, 1.5 TB) or OEM x86; 1.6 TB/s network |
| HGX B300 | 8 × 288 GB HBM3E = 2.30 TB (product page also says 2.1 TB) | Up to 64 TB/s | NVLink 5; 14.4 TB/s | 144 / 108 PFLOPS sparse/dense FP4 | OEM x86; up to 1.6 TB/s network |
| HGX B200 | 8 × 180 GB HBM3E = 1.44 TB | Up to 64 TB/s | NVLink 5; 14.4 TB/s | 144 / 72 PFLOPS sparse/dense FP4 | OEM x86; up to 0.8 TB/s network |
| HGX H200 | 8 × 141 GB HBM3E = 1,128 GB | 38.4 TB/s | NVLink 4; 900 GB/s bidirectional per GPU | About 32 PFLOPS sparse FP8 (8 GPUs) | OEM x86; NICs/power set by system |
| HGX H100 | 8 × 80 GB HBM3 = 640 GB | 26.8 TB/s | NVLink 4; 900 GB/s bidirectional per GPU | About 32 PFLOPS sparse FP8 (8 GPUs) | OEM x86; NICs/power set by system |

The 2.30 TB and 2.1 TB figures are decimal/binary approximations of the same
`8 × 288 GB` memory, not different B300 SKUs. Hopper's “about 32 PFLOPS” is
an aggregate of per-GPU sparse-FP8 peaks for scale orientation only; memory,
kernels, and power still bound model performance.

Sources: [NVIDIA HGX specifications](https://www.nvidia.com/en-us/data-center/hgx/),
the [HGX B300 Enterprise Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory/latest/components.html),
and the [HGX H100/H200/B200 Reference Architecture](https://docs.nvidia.com/enterprise-reference-architectures/hgx-ai-factory-h100-h200-b200/latest/components.html).

## DGX appliance matrix {#dgx-appliance-matrix}

| DGX system | GPU memory / HBM bandwidth | Host | System memory | Network | Power / form factor |
| --- | --- | --- | --- | --- | --- |
| DGX Rubin NVL8 | 2.3 TB / product page lists 160 TB/s | 2 × Xeon 6776P | Not listed on product page | 8 × ConnectX-9 800G; 2 × BlueField-4 | About 24 kW; liquid-cooled |
| DGX B300 | 2.1/2.3 TB / up to 64 TB/s | 2 × Xeon 6776P | 2 TB, expandable to 4 TB | 8 × ConnectX-8 800G; 2 × BlueField-3 400G | About 14–14.5 kW; 10U; AC PSU or DC busbar |
| DGX B200 | 1,440 GB / 64 TB/s | 2 × Xeon Platinum 8570, 112 cores | 2 TB, expandable to 4 TB | 8 × ConnectX-7 400G; 2 × BlueField-3 400G | About 14.3 kW max; 10U air-cooled |
| DGX H200 | 1,128 GB / 38.4 TB/s | 2 × Xeon Platinum 8480C, 112 cores | 2 TB | 8 × ConnectX-7 400G; 2 × dual-port ConnectX-7 | 8U; 6 × 3.3 kW PSUs |
| DGX H100 | 640 GB / 26.8 TB/s | 2 × Xeon Platinum 8480C, 112 cores | 2 TB | 8 × ConnectX-7 400G; 2 × dual-port ConnectX-7 | 10.2 kW max; 8U air-cooled |

The B300 product page reports 2.1 TB aggregate memory while its user guide
uses `8 × 288 GB = 2.3 TB`; both public conventions are retained. DGX Rubin's
160 TB/s and HGX Rubin's 176 TB/s are likewise system/platform figures from
two NVIDIA pages, and this guide does not silently replace one with the other.

DGX B300/B200 both include two 1.92 TB M.2 boot drives and eight 3.84 TB local
cache drives; B300 uses E1.S while B200 uses U.2. The H100/H200 user guide gives
the same capacity pattern with M.2 RAID1 and U.2 data cache. Storage is an input
to model loading, checkpoint staging, and spill, but it is not GPU memory.

Sources: [DGX Rubin NVL8](https://www.nvidia.com/en-us/data-center/dgx-rubin-nvl8/),
[DGX B300](https://www.nvidia.com/en-us/data-center/dgx-b300/),
[DGX B200](https://www.nvidia.com/en-us/data-center/dgx-b200/), and the
[DGX H100/H200 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html).

## Platform and appliance topology {#platform-and-appliance-topology}

```mermaid
flowchart LR
  accTitle: Boundary between an HGX platform and a DGX 8-GPU appliance
  accDescr: HGX supplies an eight-GPU platform connected by NVSwitch and an OEM completes the host and system; DGX fixes the host, storage, network, software, and support around a similar GPU scale-up domain.

  subgraph hgx ["HGX / OEM server"]
    hgxhost["OEM-defined host CPUs, memory, storage"]
    hgxgpu["8 SXM GPUs"]
    hgxfabric["NVSwitch / NVLink scale-up"]
    hgxnic["OEM-selected scale-out NICs"]
    hgxhost -->|"PCIe / host interface"| hgxgpu
    hgxgpu <-->|"NVLink"| hgxfabric
    hgxgpu --> hgxnic
  end

  subgraph dgx ["DGX integrated system"]
    dgxhost["Specified x86 host + system memory"]
    dgxgpu["8 GPUs"]
    dgxfabric["Specified NVSwitch / NVLink"]
    storage["Boot + local-cache NVMe"]
    dgxnic["ConnectX scale-out + infrastructure NIC/DPU"]
    software["DGX OS, Mission Control, AI Enterprise"]
    dgxhost --> dgxgpu
    dgxgpu <-->|"NVLink"| dgxfabric
    dgxhost --> storage
    dgxgpu --> dgxnic
    software -.->|"configure and manage"| dgxhost
  end

  hgxnic -->|"InfiniBand / Ethernet"| network["Scale-out network"]
  dgxnic -->|"InfiniBand / Ethernet"| network
```

*Conceptual boundary, not a specific baseboard lane, NIC-slot, or cabling
diagram. Sources: NVIDIA [HGX](https://www.nvidia.com/en-us/data-center/hgx/)
and [DGX systems documentation](https://docs.nvidia.com/dgx-systems/index.html).*

## Inference-system implications {#inference-implications}

- H100 to H200 is primarily an HBM capacity/bandwidth change. H200 helps
  weight/KV-capacity-bound models but does not imply equal speedup for every
  compute-bound kernel.
- B200/B300 add wider HBM and NVLink 5; B300 further increases per-GPU capacity
  and dense FP4 for larger batch or state in reasoning/long-context workloads,
  while facility power remains near 14 kW.
- Rubin NVL8 raises the NVLink fabric to 28.8 TB/s and substantially increases
  HBM bandwidth. Its roughly 24 kW and liquid cooling make it a different
  facility envelope from air-cooled DGX B200.
- HGX favors OEM customization; DGX favors a consistent BOM, management, and
  support contract. Common runtime kernels do not erase operational
  differences.

## Related pages {#related-pages}

- [NVIDIA systems overview](./index.md)
- [Vera Rubin and LPX](./vera-rubin.md)
- [Blackwell NVL72](./blackwell-nvl72.md)
- [RTX PRO Server](./rtx-pro-servers.md)

## Sources {#sources}

- [NVIDIA HGX](https://www.nvidia.com/en-us/data-center/hgx/)
- [NVIDIA DGX systems documentation](https://docs.nvidia.com/dgx-systems/index.html)
- [NVIDIA DGX B300 User Guide](https://docs.nvidia.com/dgx/dgxb300-user-guide/introduction-to-dgxb300.html)
- [NVIDIA DGX B200 User Guide](https://docs.nvidia.com/dgx/dgxb200-user-guide/)
- [NVIDIA DGX H100/H200 User Guide](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html)
- [NVIDIA DGX OS supported systems](https://docs.nvidia.com/dgx/dgx-os-7-user-guide/introduction.html)
