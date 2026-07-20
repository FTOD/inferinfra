---
title: NVIDIA Data Center Systems
description: Configurations and intended workloads of current NVIDIA rack-scale systems, DGX appliances, HGX platforms, and RTX PRO servers.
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

# NVIDIA Data Center Systems {#nvidia-data-center-systems}

## Scope {#scope}

This page covers the deployable rack, appliance, baseboard, and partner-server
systems listed in NVIDIA's
[Data Center Products catalog](https://www.nvidia.com/en-sg/data-center/products/)
as of July 20, 2026. It does not treat individual CPUs, GPUs, NICs, DPUs, or
switches as systems. DGX SuperPOD and DGX BasePOD are cluster-level designs and
will be covered separately from the node and rack configurations below.

The product names describe different delivery models:

- **NVL72** is a liquid-cooled, rack-scale compute domain;
- **HGX** is a platform or baseboard integrated into OEM servers;
- **DGX** is NVIDIA's integrated system with a specified software and support
  stack;
- **RTX PRO Server** is a family of partner systems based on NVIDIA reference
  configurations rather than one fixed bill of materials;
- **LPX** is a specialized inference rack designed to operate with Vera Rubin.

:::warning[Vendor-published and time-sensitive]

The configurations below are transcribed from NVIDIA product pages and
datasheets, not measured by this project. Rubin specifications are preliminary
and explicitly subject to change. Peak FLOPS, bandwidth, and vendor performance
comparisons do not establish application performance without a model, precision,
batch, sequence shape, software version, power limit, and topology.

:::

## At a glance {#at-a-glance}

| System | Delivery model | Core configuration | Important capacity or fabric | Primary intended use |
| --- | --- | --- | --- | --- |
| Vera Rubin NVL72 | Rack-scale platform | 72 Rubin GPUs, 36 Vera CPUs | 20.7 TB HBM4; 260 TB/s NVLink 6 switch fabric | Frontier model training and high-throughput agentic inference |
| Groq 3 LPX | Specialized inference rack | 256 Groq 3 LPUs | 128 GB SRAM; 40 PB/s SRAM bandwidth; 640 TB/s scale-up | Deterministic, low-latency decode paired with Vera Rubin |
| DGX Vera Rubin NVL72 | Integrated DGX rack | 72 Rubin GPUs, 36 Vera CPUs | Vera Rubin fabric plus DGX networking, software, and support | Turnkey enterprise and SuperPOD-scale training and inference |
| HGX Rubin NVL8 | OEM server platform | 8 Rubin SXM GPUs; Vera or x86 host | 2.3 TB HBM4; 28.8 TB/s NVLink switch bandwidth | Dense 8-GPU nodes for AI and HPC |
| DGX Rubin NVL8 | Integrated DGX server | 8 Rubin GPUs, 2 Xeon 6776P CPUs | 2.3 TB HBM4; four NVLink switches; about 24 kW | Enterprise training, inference, post-training, and scale-out clusters |
| GB300 NVL72 | Rack-scale platform | 72 Blackwell Ultra GPUs, 36 Grace CPUs | 20 TB HBM3E plus 17 TB LPDDR5X; 130 TB/s NVLink | Reasoning and test-time-scaling inference, training, and data processing |
| GB200 NVL72 | Rack-scale platform | 72 Blackwell GPUs, 36 Grace CPUs | 13.4 TB HBM3E plus 17 TB LPDDR5X; 130 TB/s NVLink | Large-model training, inference, HPC, and data processing |
| RTX PRO Server | Partner server family | 2 or 8 RTX PRO 6000 GPUs, or 8 RTX PRO 4500 GPUs | PCIe-based configurations with ConnectX and BlueField options | Enterprise AI, industrial AI, visualization, simulation, and edge deployments |

## Component and topology views {#component-and-topology-views}

The diagrams below show logical component and fabric boundaries. Repeated
devices are aggregated to keep the figures readable; the diagrams do not claim
to reproduce tray placement, port-level cabling, or every management link.

### NVL72 rack-scale platforms {#nvl72-topology}

Vera Rubin NVL72, GB300 NVL72, and GB200 NVL72 share the same high-level
pattern: CPU and GPU resources are coupled inside a liquid-cooled rack, the 72
GPUs form one NVLink scale-up domain, and ConnectX interfaces reach an external
InfiniBand or Ethernet scale-out network. Their processor generations, memory
capacities, and fabric bandwidths differ as listed above.

```mermaid
flowchart LR
  accTitle: Logical topology of NVIDIA NVL72 rack-scale platforms
  accDescr: Vera Rubin, GB300, and GB200 NVL72 systems combine 36 host CPUs, 72 GPUs, an NVLink scale-up fabric, ConnectX scale-out interfaces, and BlueField infrastructure processors in a liquid-cooled rack.

  vera["Vera Rubin: Rubin GPUs, Vera CPUs, ConnectX-9, BlueField-4"]
  blackwell["GB200 or GB300: Blackwell GPUs, Grace CPUs, ConnectX-8, BlueField-3"]

  subgraph rack ["Liquid-cooled NVL72 rack"]
    cpu["36 host CPUs and CPU memory"]
    gpu["72 GPUs and HBM"]
    nvlink["NVLink Switch System: one 72-GPU scale-up domain"]
    supernic["ConnectX SuperNIC interfaces"]
    dpu["BlueField infrastructure processors"]

    cpu <-->|NVLink-C2C| gpu
    gpu <-->|NVLink| nvlink
    gpu -->|RDMA data path| supernic
  end

  vera -.-> rack
  blackwell -.-> rack
  supernic -->|InfiniBand or Ethernet| network["Scale-out network to other racks"]
  dpu -->|network, storage, and infrastructure services| services["Management and service networks"]
```

*Conceptual NVL72 topology; physical trays and cabling are intentionally
omitted. Sources: the official [Vera Rubin](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/),
[GB300](https://www.nvidia.com/en-sg/data-center/gb300-nvl72/), and
[GB200](https://www.nvidia.com/en-sg/data-center/gb200-nvl72/) product pages.*

### Vera Rubin with Groq 3 LPX {#vera-rubin-lpx-topology}

LPX adds a separate LPU rack to a Vera Rubin deployment. NVIDIA states that
Rubin GPUs and LPUs jointly compute model layers during decode, but the product
page does not specify the physical inter-rack link in enough detail to draw it;
the dotted relationship below is therefore functional, not a cabling diagram.

```mermaid
flowchart LR
  accTitle: Functional topology of Vera Rubin NVL72 with Groq 3 LPX
  accDescr: An inference runtime coordinates Rubin GPUs with HBM in a Vera Rubin rack and 256 interconnected Groq 3 LPUs with SRAM and DDR5 in an LPX rack for joint decode execution.

  request["Decode request"] --> runtime["Inference runtime"]

  subgraph vrack ["Vera Rubin NVL72 rack"]
    rubin["72 Rubin GPUs"]
    hbm["20.7 TB HBM4"]
    hbm --> rubin
  end

  subgraph lpxrack ["Groq 3 LPX rack"]
    lpu["256 Groq 3 LPUs"]
    lpxfabric["Direct chip-to-chip scale-up: 640 TB/s per rack"]
    sram["128 GB SRAM: 40 PB/s bandwidth"]
    ddr["12 TB DDR5"]
    lpu <-->|chip-to-chip links| lpxfabric
    sram --> lpu
    ddr --> lpu
  end

  runtime --> rubin
  runtime --> lpu
  rubin -.->|joint layer execution during decode| lpu
  lpu -.-> rubin
  rubin --> output["Generated tokens"]
  lpu --> output
```

*Functional inference view; the dotted GPU–LPU relationship does not specify a
physical interconnect. Sources: the official [Vera Rubin](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/)
and [Groq 3 LPX](https://www.nvidia.com/en-sg/data-center/lpx/) product pages.*

### DGX Vera Rubin NVL72 integration {#dgx-vera-rubin-topology}

The DGX variant adds a specified network, software, management, and support
envelope around the Vera Rubin compute domain. This is the distinction between
the platform-level NVL72 entry and the integrated DGX system.

```mermaid
flowchart TB
  accTitle: Integrated topology of DGX Vera Rubin NVL72
  accDescr: The DGX rack packages a 72-GPU and 36-CPU Vera Rubin compute domain with nine L1 NVLink switches, more than 144 ConnectX-9 interfaces, more than 18 BlueField-4 interfaces, and the DGX software stack.

  subgraph dgx ["DGX Vera Rubin NVL72"]
    software["Mission Control, AI Enterprise, and DGX OS"]
    compute["36 Vera CPUs and 72 Rubin GPUs"]
    nvls["9 L1 NVLink switches"]
    cx[">144 ConnectX-9 800 Gb/s interfaces"]
    bf[">18 dual-port BlueField-4 400 Gb/s interfaces"]

    compute <-->|NVLink scale-up| nvls
    compute -->|workload data path| cx
    software -.->|provision and operate| compute
    software -.->|manage| bf
  end

  cx -->|InfiniBand or Ethernet| cluster["DGX SuperPOD or other scale-out cluster"]
  bf -->|infrastructure services| management["Management, tenant, and storage networks"]
```

*Logical DGX integration view, not a port-to-port wiring diagram. Source:
[DGX Vera Rubin NVL72 product page](https://www.nvidia.com/en-sg/data-center/dgx-vera-rubin-nvl72/).*

### HGX and DGX Rubin NVL8 {#rubin-nvl8-topology}

Both NVL8 offerings center on eight Rubin GPUs and an NVLink switch fabric.
HGX leaves the complete server integration to an OEM and supports Vera or x86
hosts; DGX fixes the host, networking, software, and support configuration.

```mermaid
flowchart LR
  accTitle: Logical topology of HGX and DGX Rubin NVL8 systems
  accDescr: Eight Rubin GPUs connect through an NVLink switch fabric inside an HGX OEM platform or DGX integrated server, with host processors and external networking determined by the delivery model.

  hgxhost["HGX host: one Vera CPU or OEM-defined x86"]
  dgxhost["DGX host: two Intel Xeon 6776P CPUs"]

  subgraph nvl8 ["Rubin NVL8 compute node"]
    host["Selected host and system memory"]
    gpu8["8 Rubin SXM GPUs and 2.3 TB HBM4"]
    fabric["NVLink Switch fabric: 28.8 TB/s"]
    networkio["External network interfaces"]

    host -->|host attachment| gpu8
    gpu8 <-->|NVLink| fabric
    gpu8 -->|workload data path| networkio
  end

  hgxhost -.-> host
  dgxhost -.-> host
  networkio -->|DGX: 8 ConnectX-9 interfaces| scaleout["InfiniBand or Ethernet scale-out"]
  networkio -->|DGX: 2 BlueField-4 DPUs| infra["Infrastructure networks"]
```

*Conceptual NVL8 topology. OEM HGX networking varies; the ConnectX and
BlueField counts shown apply to DGX Rubin NVL8. Sources: the official
[HGX](https://www.nvidia.com/en-sg/data-center/hgx/) and
[DGX Rubin NVL8](https://www.nvidia.com/en-sg/data-center/dgx-rubin-nvl8/) product pages.*

### RTX PRO Server family {#rtx-pro-server-topology}

RTX PRO Server configurations use a conventional PCIe server boundary. The GPU
count and model, PCIe fabric, SuperNIC, DPU, cooling, and chassis depend on the
partner configuration.

```mermaid
flowchart LR
  accTitle: Conceptual NVIDIA RTX PRO Server topology
  accDescr: A partner server connects host CPUs and memory through a PCIe fabric to two or eight RTX PRO GPUs, with ConnectX or BlueField network interfaces and an optional BlueField infrastructure DPU.

  subgraph server ["Partner RTX PRO Server"]
    hostcpu["OEM host CPUs, memory, and storage"]
    pcie["PCIe fabric; PCIe Gen 6 switch in ConnectX-8 configurations"]
    rtx["2 or 8 RTX PRO 6000 GPUs, or 8 RTX PRO 4500 GPUs"]
    nic["ConnectX-7, ConnectX-8, or BlueField-3 SuperNIC"]
    dpu3["BlueField-3 DPU"]

    hostcpu <-->|PCIe| pcie
    pcie <-->|PCIe| rtx
    pcie --> nic
    hostcpu --> dpu3
  end

  nic -->|Ethernet or supported data-center network| datanet["Workload network"]
  dpu3 -->|network, data access, and security services| infranet["Infrastructure network"]
```

*Conceptual partner-server topology; consult the selected OEM system for the
complete bill of materials and lane topology. Source:
[RTX PRO Server product page](https://www.nvidia.com/en-sg/data-center/products/rtx-pro-server/).*

## NVIDIA Vera Rubin NVL72 {#vera-rubin-nvl72}

Vera Rubin NVL72 is NVIDIA's sixth-generation NVLink rack-scale platform. Its
72 GPUs form one scale-up domain, while external InfiniBand or Ethernet carries
traffic between racks.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators and hosts | 72 NVIDIA Rubin GPUs; 36 NVIDIA Vera CPUs |
| GPU memory | 20.7 TB HBM4; up to 1,580 TB/s aggregate bandwidth |
| CPU resources | 3,168 custom NVIDIA Olympus Arm-compatible cores; 54 TB LPDDR5X |
| Scale-up fabric | Sixth-generation NVLink; 260 TB/s NVLink 6 switch bandwidth |
| CPU–GPU links | 65 TB/s aggregate NVLink-C2C bandwidth |
| Scale-out bandwidth | 28.8 TB/s aggregate; ConnectX-9, BlueField-4, Quantum-X800 InfiniBand, or Spectrum-X Ethernet are named in the platform |
| Published inference peak | Up to 3,600 PFLOPS NVFP4 |

NVIDIA positions the system for frontier mixture-of-experts (MoE) training,
agentic and reasoning inference, and workloads with very large models or
contexts. The 72-GPU NVLink domain is most relevant when model state or frequent
collectives do not fit efficiently within a smaller node. The practical limit
also includes liquid cooling, rack power, scale-out topology, and whether the
runtime can exploit the full domain.

Source: [Vera Rubin NVL72 product page](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/)
and its linked datasheet.

## NVIDIA Groq 3 LPX {#groq-3-lpx}

LPX is not a general-purpose GPU rack. It is a language-processing-unit (LPU)
inference rack co-designed to complement Rubin GPUs in a Vera Rubin deployment.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators | 256 interconnected NVIDIA Groq 3 LPUs per rack |
| Per-LPU SRAM | 500 MB |
| Rack SRAM | 128 GB |
| Additional memory | 12 TB DDR5 per rack |
| SRAM bandwidth | 150 TB/s per LPU; 40 PB/s per rack |
| Scale-up bandwidth | 2.5 TB/s per LPU; 640 TB/s per rack |

Its intended role is deterministic, low-latency token generation for
large-context and trillion-parameter agentic models. NVIDIA describes Rubin GPUs
and LPUs jointly computing model layers during decode. That makes the connection
to Vera Rubin part of the system contract: an LPX-only number should not be
treated as performance for an independent conventional accelerator server.

Source: [NVIDIA Groq 3 LPX product page](https://www.nvidia.com/en-sg/data-center/lpx/).

## NVIDIA DGX Vera Rubin NVL72 {#dgx-vera-rubin-nvl72}

DGX Vera Rubin NVL72 packages the Vera Rubin rack-scale compute platform as an
integrated NVIDIA system. The GPU, CPU, and HBM configuration matches Vera Rubin
NVL72; the DGX page additionally specifies networking, management software, and
enterprise support.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators and hosts | 72 Rubin GPUs; 36 Vera CPUs |
| GPU memory | 20.7 TB; up to 1,580 TB/s aggregate bandwidth |
| Scale-out interfaces | More than 144 single-port ConnectX-9 VPI OSFP interfaces at 800 Gb/s |
| Infrastructure interfaces | More than 18 dual-port BlueField-4 VPI interfaces at 400 Gb/s |
| NVLink switch system | 9 L1 NVLink switches |
| Included software | NVIDIA Mission Control, NVIDIA AI Enterprise, NVIDIA DGX OS |
| Support | Three years of business-standard hardware and software support |

The main distinction from the platform-level NVL72 entry is operational. DGX is
positioned for organizations that want a specified, supported building block for
DGX SuperPOD rather than integrating an MGX rack through an OEM. Its primary
uses are large-scale training, inference, and post-training where deployment,
cluster operations, and support are part of the purchasing decision.

Source: [DGX Vera Rubin NVL72 product page](https://www.nvidia.com/en-sg/data-center/dgx-vera-rubin-nvl72/).

## NVIDIA HGX Rubin NVL8 {#hgx-rubin-nvl8}

HGX Rubin NVL8 is an eight-GPU platform for OEM servers. It is offered with a
Vera CPU as **HGX Vera Rubin NVL8**, or with an OEM-defined x86 host as
**HGX Rubin NVL8**.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators | 8 NVIDIA Rubin SXM GPUs |
| Host options | 1 Vera CPU with 88 Olympus cores, or an OEM-defined x86 baseboard |
| Vera host memory | 1.5 TB LPDDR5X at 1.2 TB/s |
| GPU memory | 2.3 TB HBM4 at 176 TB/s aggregate bandwidth |
| Scale-up fabric | Sixth-generation NVLink; 28.8 TB/s NVLink switch bandwidth |
| Networking bandwidth | 1.6 TB/s |
| Published inference peak | Up to 400 PFLOPS NVFP4 |

HGX targets conventional server-sized AI and HPC deployments that need tightly
connected GPUs but not a 72-GPU rack domain. OEMs determine the rest of the
server—CPU choice for the x86 variant, storage, cooling, power delivery, and
external networking—so an HGX result is not automatically a specification for
every server containing the baseboard.

Source: [NVIDIA HGX platform and specification page](https://www.nvidia.com/en-sg/data-center/hgx/).

## NVIDIA DGX Rubin NVL8 {#dgx-rubin-nvl8}

DGX Rubin NVL8 is NVIDIA's integrated eight-GPU Rubin server. Unlike the Vera
host option on HGX, the published DGX configuration uses two Intel Xeon CPUs.

| Configuration item | NVIDIA-published value |
| --- | --- |
| GPUs | 8 NVIDIA Rubin GPUs |
| CPUs | 2 Intel Xeon 6776P processors |
| GPU memory | 2.3 TB; 160 TB/s aggregate bandwidth on the DGX product page |
| Scale-up fabric | 4 NVLink switches; 28.8 TB/s total NVLink bandwidth |
| Scale-out networking | 8 single-port ConnectX-9 VPI OSFP interfaces, up to 800 Gb/s each |
| Infrastructure networking | 2 BlueField-4 DPUs with 400G QSFP112 connectivity |
| System power | Approximately 24 kW |
| Software | DGX OS, Ubuntu, Red Hat Enterprise Linux, or Rocky Linux |

The system is positioned for enterprise AI training, inference, reinforcement
learning and other post-training, and as a supported node in larger DGX
clusters. The approximately 24 kW power figure makes facility planning and
cooling part of deployment suitability, even before multiple nodes are
connected.

Source: [DGX Rubin NVL8 product page](https://www.nvidia.com/en-sg/data-center/dgx-rubin-nvl8/).

## NVIDIA GB300 NVL72 {#gb300-nvl72}

GB300 NVL72 is the Blackwell Ultra generation of the liquid-cooled NVL72 rack.
It retains the Grace CPU and 72-GPU scale-up structure while increasing GPU
memory relative to GB200.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators and hosts | 72 Blackwell Ultra GPUs; 36 Grace CPUs |
| GPU memory | 20 TB HBM3E; up to 576 TB/s aggregate bandwidth |
| CPU memory | 17 TB LPDDR5X; 14 TB/s aggregate bandwidth |
| Total fast memory | 37 TB |
| CPU cores | 2,592 Arm Neoverse V2 cores |
| Scale-up fabric | 130 TB/s NVLink bandwidth |
| Published FP4 peak | 1,440 PFLOPS sparse; 1,080 PFLOPS without sparsity |

NVIDIA positions GB300 NVL72 for AI reasoning and test-time-scaling inference,
as well as training and data processing. Compared with a smaller node, its
system-level value is the combination of memory capacity and a 72-GPU NVLink
domain. Whether that helps a deployment depends on model placement, KV-cache
pressure, parallelism, communication, and rack power rather than the FP4 peak
alone.

Source: [GB300 NVL72 product page](https://www.nvidia.com/en-sg/data-center/gb300-nvl72/).

## NVIDIA GB200 NVL72 {#gb200-nvl72}

GB200 NVL72 is the first Grace Blackwell NVL72 rack generation. It combines 36
Grace CPUs and 72 Blackwell GPUs in a liquid-cooled NVLink domain.

| Configuration item | NVIDIA-published value |
| --- | --- |
| Accelerators and hosts | 72 Blackwell GPUs; 36 Grace CPUs |
| GPU memory | 13.4 TB HBM3E; 576 TB/s aggregate bandwidth |
| CPU memory | 17 TB LPDDR5X; 14 TB/s aggregate bandwidth |
| CPU cores | 2,592 Arm Neoverse V2 cores |
| Scale-up fabric | 130 TB/s NVLink bandwidth |
| Published NVFP4 peak | 1,440 PFLOPS sparse; 720 PFLOPS dense |

Its intended workload range includes large-language-model training and
inference, data processing, and HPC. The large coherent scale-up domain is
particularly relevant to trillion-parameter model placement and communication-
intensive parallelism. GB200 remains a distinct configuration from GB300:
results and capacity calculations should not use the names interchangeably.

Source: [GB200 NVL72 product page](https://www.nvidia.com/en-sg/data-center/gb200-nvl72/).

## NVIDIA RTX PRO Server {#rtx-pro-server}

RTX PRO Server is a partner-system family, not one NVIDIA appliance. The
official page gives example MGX-based configurations; OEM choices determine the
complete CPU, memory, storage, power, and cooling specification.

| Example configuration | GPUs | Networking and infrastructure |
| --- | --- | --- |
| MGX 6U | 8 liquid-cooled RTX PRO 6000 Blackwell Server Edition GPUs | ConnectX-8 SuperNICs with PCIe Gen 6 switch; BlueField-3 DPU |
| MGX 4U | 8 RTX PRO 6000 Blackwell Server Edition GPUs | ConnectX-8 SuperNICs with PCIe Gen 6 switch; BlueField-3 DPU |
| MGX 2U | 2 RTX PRO 6000 Blackwell Server Edition GPUs | ConnectX-7 or BlueField-3 SuperNIC; BlueField-3 DPU |
| MGX 2U | 8 RTX PRO 4500 Blackwell Server Edition GPUs | ConnectX-7 SuperNICs; BlueField-3 DPU |

NVIDIA positions these systems for a broader enterprise workload mix than
NVL72 or DGX: agentic and generative AI, LLM inference, industrial and physical
AI, simulation, analytics, rendering, graphics, digital twins, and some edge
deployments. The PCIe server form factor and RTX feature set can be more relevant
than a large NVLink domain when visualization, media, or industry software must
share the same infrastructure. Exact capacity and performance must be taken
from the selected partner system.

Source: [RTX PRO Server product page](https://www.nvidia.com/en-sg/data-center/products/rtx-pro-server/).

## Selection boundaries {#selection-boundaries}

These systems should not be ranked from peak compute alone:

- choose between an 8-GPU node and NVL72 based on model and state capacity,
  collective frequency, scale-up locality, rack power, and deployment size;
- distinguish an **HGX platform** from a fully specified **DGX system**;
- treat LPX as a specialized decode component of a Vera Rubin design;
- use an RTX PRO partner server when workload breadth, graphics, conventional
  server integration, or edge form factors matter;
- state whether a result uses GB200, GB300, Rubin, or a particular DGX/HGX host
  configuration.

Comparative conclusions require an exact model, precision, software release,
input/output lengths, batch or concurrency, device count, topology, and power
limit. Those comparisons belong in
[Cross-Layer Analyses](../analyses/index.md).

## Sources {#sources}

Primary NVIDIA product pages are linked in each section. Local source snapshots
and Docling-generated Markdown conversions are stored under
`references/nvidia/`; see its manifest for capture dates and conversion notes.

[Return to Hardware Platforms](./index.md).
