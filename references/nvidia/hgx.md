# NVIDIA HGX Platform

Supercharging AI and high-performance computing for every data center.

[Explore Systems](https://marketplace.nvidia.com/en-us/enterprise/qualified-system-catalog/?limit=15)

- [Overview](#overview)
- [NVIDIA Vera CPU](#vera-cpu)
- [Networking](#networking)
- [Specifications](#specifications)

- [Overview](#overview)
- [NVIDIA Vera CPU](#vera-cpu)
- [Networking](#networking)
- [Specifications](#specifications)

- [Overview](#overview)
- [NVIDIA Vera CPU](#vera-cpu)
- [Networking](#networking)
- [Specifications](#specifications)

[Notify Me](#notify-me)

### Overview

## Supercharging AI and HPC for Every Data Center

The NVIDIA HGX™ platform brings together the full power of NVIDIA GPUs, [NVIDIA Vera CPUs](https://www.nvidia.com/en-sg/data-center/vera-cpu/) , [NVIDIA NVLink™](https://www.nvidia.com/en-sg/data-center/nvlink/) , [NVIDIA networking](https://www.nvidia.com/en-sg/networking/) , and fully optimized AI and [high-performance computing (HPC)](https://www.nvidia.com/en-sg/high-performance-computing/) software stacks to provide the highest application performance and drive the fastest time to insights for every data center.

The NVIDIA HGX Rubin NVL8 integrates eight NVIDIA Rubin GPUs with sixth-generation high-speed NVLink interconnects, delivering up to 10x more token factory throughput versus HGX B200 and matching its training performance with 4x fewer GPUs. NVIDIA Rubin-based HGX systems are designed for the most demanding agentic AI, data analytics, and HPC workloads. NVIDIA HGX Rubin NVL8 can be paired with either NVIDIA Vera CPUs-configured as HGX Vera Rubin NVL8-or with x86-based CPU baseboards.

### NVIDIA Vera Rubin Ramps Into Full Production to Power Agentic AI Factories Worldwide

The NVIDIA Vera Rubin is ramping into full production, with Taiwan's top server makers and global supply chain leaders manufacturing at scale and shipping Vera Rubin-based systems- fueling AI labs, cloud providers, and hyperscalers to build tomorrow's intelligence.

[Read the Press Release](https://nvidianews.nvidia.com/news/vera-rubin-full-production-agentic-ai-factory)

## Accelerating the Next Generation of Agentic AI

### Boost Token Factory Throughput With HGX Rubin NVL8

Serving agentic AI and reasoning models at scale demands extreme inference throughput. With architectural innovations including 400 PFLOPS of NVFP4 compute, 3x more memory bandwidth at 176 TB/s, and 2x more NVLink Switch bandwidth at 28.8 TB/s for high-throughput inter-GPU communication, HGX Rubin NVL8 delivers 10x more token factory throughput versus HGX B200. This leap in performance allows AI factories to serve more users, maximize token revenue, and lower cost per token.

Projected performance subject to change. Kimi K2-Thinking model with FTL&lt;=500ms, ISL=4K, OSL=4K. HGX Rubin NVL8 with Sparse NVFP4, HGX B200 with Dense NVFP4

Projected performance subject to change. Number of GPUs based on DeepSeek-R1 pretrained on 15T tokens with 4K sequence length.

### Train Next-Generation AI Models With 4x Fewer GPUs

HGX Rubin NVL8 brings breakthrough mixture-of-experts pretraining to the 8 GPU server form factor, training next-generation agentic AI models with 4x fewer GPUs, enabled by architectural innovations including 4x more NVFP4 training FLOPS, 1.6x more high-speed HBM memory capacity, and 2x more NVLink bandwidth versus HGX B200. This leap in training efficiency enables organizations to train more models within the same infrastructure footprint, lower the cost of model development, and maximize the return on AI infrastructure investment.

NVIDIA Vera CPU

<!-- image -->

## NVIDIA Vera CPU

NVIDIA Vera is the CPU for the age of AI-purpose-built for agentic AI, reinforcement learning, and data processing at scale. NVIDIA Olympus cores, high-bandwidth LPDDR5X memory, and NVIDIA Scalable Coherency Fabric deliver fast, efficient CPU execution alongside accelerated compute, helping AI factories run more agents, evaluations, and data pipelines.

[Learn More](https://www.nvidia.com/en-sg/data-center/vera-cpu/)

## Accelerating HGX With NVIDIA Networking

AI factories and supercomputing centers span thousands of GPUs as a single distributed computing engine. To keep accelerators fully utilized, AI and scientific workloads demand deterministic latency, lossless throughput, stable iteration times, and the ability to scale not only within a data center but also across multiple sites.

NVIDIA networking delivers the full-stack fabric that makes this possible, combining NVIDIA NVLink scale-up, NVIDIA Quantum InfiniBand and Spectrum-X™ Ethernet scale-out, Spectrum-XGS Ethernet multi-data-center scale-across, NVIDIA® BlueField® DPU and DOCA™ for infrastructure services, and next-generation silicon-photonics platforms-enabling the world's most demanding AI data centers.

## NVIDIA HGX Specifications

NVIDIA HGX is available in a single baseboard with eight NVIDIA Rubin, NVIDIA Blackwell, or NVIDIA Blackwell Ultra SXMs. Rubin GPUs can be paired with an NVIDIA Vera CPU or x86-based baseboard. These powerful combinations of hardware and software lay the foundation for unprecedented AI and supercomputing performance.

1. NVIDIA Rubin NVL8
2. NVIDIA Blackwell

| System Specifications        | NVIDIA HGX Vera Rubin NVL8<sup>1</sup>                                                                    | NVIDIA HGX Rubin NVL8<sup>1</sup>   |
|------------------------------|-----------------------------------------------------------------------------------------------------------|-------------------------------------|
| Configuration                | 8x NVIDIA Rubin SXM with Single Socket Vera CPU                                                           | 8x NVIDIA Rubin SXM                 |
| CPU &#124; Core Count        | NVIDIA Vera CPU &#124; 88 Custom NVIDIA Olympus Cores (Arm® compatible) with Spatial Multithreading (SMT) | x86 CPU<sup>4</sup>                 |
| CPU Memory &#124; Bandwidth  | 1.5TB LPDDR5X &#124; 1.2 TB/s                                                                             | x86 CPU<sup>4</sup>                 |
| NVFP4 Inference              | 400 PFLOPS                                                                                                | 400 PFLOPS                          |
| NVFP4 Training<sup>2</sup>   | 280 PFLOPS                                                                                                | 280 PFLOPS                          |
| FP8/FP6 Training<sup>2</sup> | 140 PFLOPS                                                                                                | 140 PFLOPS                          |
| INT8<sup>2</sup>             | 2 POPS                                                                                                    | 2 POPS                              |
| FP16/BF16<sup>2</sup>        | 32 PFLOPS                                                                                                 | 32 PFLOPS                           |
| TF32<sup>2</sup>             | 16 PFLOPS                                                                                                 | 16 PFLOPS                           |
| FP32                         | 1,040 TFLOPS                                                                                              | 1,040 TFLOPS                        |
| FP64                         | 265 TFLOPS                                                                                                | 265 TFLOPS                          |
| FP32 SGEMM<sup>3</sup>       | 3,200 TFLOPS                                                                                              | 3,200 TFLOPS                        |
| FP64 DGEMM<sup>3</sup>       | 1,600 TFLOPS                                                                                              | 1,600 TFLOPS                        |
| GPU Memory &#124; Bandwidth  | 2.3 TB HBM4 &#124; 176 TB/s                                                                               | 2.3 TB HBM4 &#124; 176 TB/s         |
| NVLink Switch Bandwidth      | 28.8 TB/s                                                                                                 | 28.8 TB/s                           |
| NVIDIA NVLink                | Sixth Generation                                                                                          | Sixth Generation                    |
| Networking Bandwidth         | 1.6 TB/s                                                                                                  | 1.6 TB/s                            |

| Individual GPU Specifications   | NVIDIA Rubin GPU<sup>1</sup>   |
|---------------------------------|--------------------------------|
| NVFP4 Inference                 | 50 PFLOPS                      |
| NVFP4 Training<sup>2</sup>      | 35 PFLOPS                      |
| FP8/FP6 Training<sup>2</sup>    | 17.5 PFLOPS                    |
| INT8<sup>2</sup>                | 250 TOPS                       |
| FP16/BF16<sup>2</sup>           | 4 PFLOPS                       |
| TF32<sup>2</sup>                | 2 PFLOPS                       |
| FP32                            | 130 TFLOPS                     |
| FP64                            | 33 TFLOPS                      |
| FP32 SGEMM<sup>2</sup>          | 400 TFLOPS                     |
| FP64 DGEMM<sup>2</sup>          | 200 TFLOPS                     |
| NVLink Bandwidth                | 3.6 TB/s                       |
| NVIDIA NVLink                   | Sixth Generation               |
| GPU Memory &#124; Bandwidth     | 288 GB HBM4 &#124; 22 TB/s     |

1. Preliminary information. All values are up to and subject to change. NVFP4 Inference specification is sparse.
2. Dense specification.
3. Peak performance using Tensor Core-based emulation algorithms.
4. CPU and memory specs are defined by OEM offerings.

[Read the NVIDIA Vera Rubin Datasheet](https://resources.nvidia.com/en-us-blackwell-architecture/blackwell-ultra-datasheet)

|                                   | HGX B300<sup>4</sup>          | HGX B200<sup>4</sup>        |
|-----------------------------------|-------------------------------|-----------------------------|
| Form Factor                       | 8x NVIDIA Blackwell Ultra SXM | 8x NVIDIA Blackwell SXM     |
| FP4 Tensor Core<sup>1</sup>       | 144 PFLOPS &#124; 108 PFLOPS  | 144 PFLOPS &#124; 72 PFLOPS |
| FP8/FP6 Tensor Core<sup>2</sup>   | 72 PFLOPS                     | 72 PFLOPS                   |
| INT8 Tensor Core<sup>2</sup>      | 3 POPS                        | 72 POPS                     |
| FP16/BF16 Tensor Core<sup>2</sup> | 36 PFLOPS                     | 36 PFLOPS                   |
| TF32 Tensor Core<sup>2</sup>      | 18 PFLOPS                     | 18 PFLOPS                   |
| FP32                              | 600 TFLOPS                    | 600 TFLOPS                  |
| FP64/FP64 Tensor Core             | 10 TFLOPS                     | 296 TFLOPS                  |
| Total Memory                      | 2.1 TB                        | 1.4 TB                      |
| NVIDIA NVLink                     | Fifth generation              | Fifth generation            |
| NVIDIA NVLink Switch™             | NVLink 5 Switch               | NVLink 5 Switch             |
| NVLink GPU-to-GPU Bandwidth       | 1.8 TB/s                      | 1.8 TB/s                    |
| Total NVLink Bandwidth            | 14.4 TB/s                     | 14.4 TB/s                   |
| Networking Bandwidth              | 1.6 TB/s                      | 0.8 TB/s                    |
| Attention Performance<sup>3</sup> | 2x                            | 1x                          |

1. Specification in Sparse | Dense
2. Specification in Sparse. Dense is ½ sparse spec shown.
3. vs. NVIDIA Blackwell.
4. HGX B300 and HGX B200 shipping now.

|                                   | HGX B300                      | HGX B200                    |
|-----------------------------------|-------------------------------|-----------------------------|
| Form Factor                       | 8x NVIDIA Blackwell Ultra SXM | 8x NVIDIA Blackwell SXM     |
| FP4 Tensor Core<sup>1</sup>       | 144 PFLOPS &#124; 108 PFLOPS  | 144 PFLOPS &#124; 72 PFLOPS |
| FP8/FP6 Tensor Core<sup>2</sup>   | 72 PFLOPS                     | 72 PFLOPS                   |
| INT8 Tensor Core<sup>2</sup>      | 3 POPS                        | 72 POPS                     |
| FP16/BF16 Tensor Core<sup>2</sup> | 36 PFLOPS                     | 36 PFLOPS                   |
| TF32 Tensor Core<sup>2</sup>      | 18 PFLOPS                     | 18 PFLOPS                   |
| FP32                              | 600 TFLOPS                    | 600 TFLOPS                  |
| FP64/FP64 Tensor Core             | 10 TFLOPS                     | 296 TFLOPS                  |
| Total Memory                      | 2.1 TB                        | 1.4 TB                      |
| NVIDIA NVLink                     | Fifth generation              | Fifth generation            |
| NVIDIA NVLink Switch™             | NVLink 5 Switch               | NVLink 5 Switch             |
| NVLink GPU-to-GPU Bandwidth       | 1.8 TB/s                      | 1.8 TB/s                    |
| Total NVLink Bandwidth            | 14.4 TB/s                     | 14.4 TB/s                   |
| Networking Bandwidth              | 1.6 TB/s                      | 0.8 TB/s                    |
| Attention Performance<sup>3</sup> | 2x                            | 1x                          |

[Read the NVIDIA Blackwell Ultra Datasheet](https://resources.nvidia.com/en-us-blackwell-architecture/blackwell-ultra-datasheet)

[Read the NVIDIA Blackwell Datasheet](https://nvdam.widen.net/s/wwnsxrhm2w/blackwell-datasheet-3384703)

Learn more about the NVIDIA Vera Rubin Platform.

[Learn More](https://www.nvidia.com/en-sg/data-center/technologies/rubin/)

Products

- [Data Center GPUs](https://resources.nvidia.com/l/en-us-gpu)
- [NVIDIA DGX Platform](https://www.nvidia.com/en-sg/data-center/dgx-platform/)
- [NVIDIA HGX Platform](https://www.nvidia.com/en-sg/data-center/hgx/)
- [Networking Products](https://www.nvidia.com/en-sg/networking/products/)
- [Virtual GPUs](https://www.nvidia.com/en-sg/data-center/virtual-solutions/)

Technologies

- [NVIDIA Blackwell Architecture](https://www.nvidia.com/en-sg/data-center/technologies/blackwell-architecture/)
- [NVIDIA Hopper Architecture](https://www.nvidia.com/en-sg/data-center/technologies/hopper-architecture/)
- [MGX](https://www.nvidia.com/en-sg/data-center/products/mgx/)
- [Confidential Computing](https://www.nvidia.com/en-sg/data-center/solutions/confidential-computing/)
- [Multi-Instance GPU](https://www.nvidia.com/en-sg/technologies/multi-instance-gpu/)
- [NVLink-C2C](https://www.nvidia.com/en-sg/data-center/nvlink-c2c/)
- [NVLink/NVSwitch](https://www.nvidia.com/en-sg/data-center/nvlink/)
- [Tensor Cores](https://www.nvidia.com/en-sg/data-center/tensor-cores/)

Resources

- [Accelerated Apps Catalog](https://www.nvidia.com/en-us/accelerated-applications/)
- [Blackwell Resources Center](https://resources.nvidia.com/l/en-us-blackwell-architecture)
- [Data Center GPUs](https://www.nvidia.com/en-sg/data-center/data-center-gpus/)
- [Data Center GPU Line Card](https://docs.nvidia.com/data-center-gpu/line-card.pdf)
- [Data Center GPUs Resource Center](https://www.nvidia.com/en-sg/data-center/tesla-product-literature/)
- [Data Center Product Performance](https://developer.nvidia.com/deep-learning-performance-training-inference)
- [Deep Learning Institute](https://www.nvidia.com/en-sg/training/)
- [Energy Efficiency Calculator](https://www.nvidia.com/en-us/data-center/sustainable-computing/energy-efficiency-calculator)
- [GPU Cloud Computing](https://www.nvidia.com/en-sg/data-center/gpu-cloud-computing/)
- [MLPerf Benchmarks](https://www.nvidia.com/en-sg/data-center/resources/mlperf-benchmarks/)
- [NGC Catalog](https://www.nvidia.com/en-sg/gpu-cloud/)
- [NVIDIA-Certified Systems](https://www.nvidia.com/en-sg/data-center/products/certified-systems/)
- [NVIDIA Data Center Corporate Blogs](https://blogs.nvidia.com/blog/category/enterprise/)
- [NVIDIA Data Center Technical Blogs](https://developer.nvidia.com/blog/category/data-center-cloud/)
- [Qualified System Catalog](https://www.nvidia.com/en-sg/data-center/data-center-gpus/tesla-qualified-servers-catalog/)
- [Where to Buy](https://www.nvidia.com/en-sg/data-center/where-to-buy/)

Company Info

- [About Us](https://www.nvidia.com/en-sg/about-nvidia/)
- [Company Overview](https://www.nvidia.com/en-sg/about-nvidia/)
- [Investors](https://investor.nvidia.com/home/default.aspx)
- [Venture Capital (NVentures)](https://www.nventures.ai/)
- [NVIDIA Foundation](https://www.nvidia.com/en-sg/foundation/)
- [Research](https://www.nvidia.com/en-us/research/)
- [Social Responsibility](https://www.nvidia.com/en-us/sustainability/)
- [Technologies](https://www.nvidia.com/en-sg/technologies/)
- [Careers](https://www.nvidia.com/en-us/about-nvidia/careers/)

Follow Data Center

NVIDIA

[Singapore](https://www.nvidia.com/object/country-selector.html)

- [Privacy Policy](https://www.nvidia.com/en-sg/about-nvidia/privacy-policy/)
- [Your Privacy Choices](https://www.nvidia.com/en-sg/about-nvidia/privacy-center/)
- [Legal](https://www.nvidia.com/en-sg/legal-info/)
- [Accessibility](https://www.nvidia.com/en-sg/about-nvidia/accessibility/)
- [Corporate Policies](https://www.nvidia.com/en-sg/about-nvidia/company-policies/)
- [Product Security](https://www.nvidia.com/en-us/security/)
- [Contact](https://www.nvidia.com/en-sg/contact/)

Copyright © 2026 NVIDIA Corporation