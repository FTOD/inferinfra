# NVIDIA reference archive

These files are local snapshots of primary NVIDIA product material used by the
Hardware Platforms section. Public documentation should continue to cite the
authoritative online pages; these snapshots support review when a live product
page changes.

Captured: 2026-07-20.

| Source | Local source | Markdown conversion |
| --- | --- | --- |
| [Data Center Products](https://www.nvidia.com/en-sg/data-center/products/) | `data-center-products.html` | `data-center-products.md` |
| [NVIDIA Vera Rubin NVL72](https://www.nvidia.com/en-sg/data-center/vera-rubin-nvl72/) | `vera-rubin-nvl72.html` | `vera-rubin-nvl72.md` |
| [NVIDIA Groq 3 LPX](https://www.nvidia.com/en-sg/data-center/lpx/) | `groq-3-lpx.html` | `groq-3-lpx.md` |
| [NVIDIA DGX Vera Rubin NVL72](https://www.nvidia.com/en-sg/data-center/dgx-vera-rubin-nvl72/) | `dgx-vera-rubin-nvl72.html` | `dgx-vera-rubin-nvl72.md` |
| [NVIDIA HGX](https://www.nvidia.com/en-sg/data-center/hgx/) | `hgx.html` | `hgx.md` |
| [NVIDIA DGX Rubin NVL8](https://www.nvidia.com/en-sg/data-center/dgx-rubin-nvl8/) | `dgx-rubin-nvl8.html` | `dgx-rubin-nvl8.md` |
| [NVIDIA GB300 NVL72](https://www.nvidia.com/en-sg/data-center/gb300-nvl72/) | `gb300-nvl72.html` | `gb300-nvl72.md` |
| [NVIDIA GB200 NVL72](https://www.nvidia.com/en-sg/data-center/gb200-nvl72/) | `gb200-nvl72.html` | `gb200-nvl72.md` |
| [NVIDIA RTX PRO Server](https://www.nvidia.com/en-sg/data-center/products/rtx-pro-server/) | `rtx-pro-server.html` | `rtx-pro-server.md` |
| NVIDIA Vera Rubin datasheet linked from the product page | `datasheet-vera-rubin.pdf` | `datasheet-vera-rubin.md` |

## Conversion notes

- Converted with Docling 2.113.0 and docling-core 2.87.1.
- The PDF used the standard pipeline with table extraction and placeholder
  images. The evaluator reported `pass`: 11 pages, 37 section headings, four
  tables, 19 pictures, and no Unicode replacement characters.
- The HTML pages used direct HTML conversion with placeholder images. The
  DGX pages passed the evaluator. Several other pages produced a `warn` because
  NVIDIA's source HTML repeats responsive navigation text; their product body,
  headings, specification tables, and units were reviewed manually.
- The PDF's HGX Rubin cross-column table has imperfect reading order in the
  generated Markdown. Use the official online HGX specification table or the
  PDF itself when verifying that configuration.
