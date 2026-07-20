# Docling agent skill — improvement log

Agents may append a short entry after running **evaluate → refine** on a document
so similar files are faster to process next time. This file is optional and is
not tracked by every user; it is meant for **local** learning.

## Template (copy for each entry)

```markdown
### YYYY-MM-DD — <short source label>
- **Source type:** (e.g. scanned PDF / digital PDF / DOCX / URL)
- **Issues (first run):** …
- **Pipeline / flags that helped:** …
- **Final evaluator status:** pass | warn | fail
- **Notes:** …
```

## Entries

### 2026-07-19 — sinf theory
- **Source type:** DOCX
- **Issues (first run):** Automated evaluator reported no issues; manual review found source style/outline numbering produced duplicated and over-deep Markdown headings.
- **Pipeline / flags that helped:** Direct DOCX conversion with `--to md --image-export-mode referenced`; normalized four obvious heading lines after export.
- **Final evaluator status:** pass
- **Notes:** Text and two referenced figures were preserved; no replacement characters, tables, or duplicate-heavy content were detected.

### 2026-07-20 — NVIDIA system references
- **Source type:** Born-digital product PDF and HTML product pages
- **Issues (first run):** The default Markdown export embedded megabytes of base64 images; one cross-column PDF table had imperfect reading order. Several HTML pages triggered duplicate-heavy warnings because the source repeats responsive navigation.
- **Pipeline / flags that helped:** Standard PDF/HTML conversion with `--image-export-mode placeholder`; kept the standard PDF result after a Granite-Docling VLM attempt produced no usable artifact. Reviewed specification tables against the live product pages.
- **Final evaluator status:** PDF pass; two HTML pages pass; seven HTML pages warn
- **Notes:** The 11-page PDF retained 37 headings and four tables with no replacement characters. HTML body content is readable; warnings are limited to repeated source navigation, and the PDF HGX table limitation is recorded in the reference manifest.
