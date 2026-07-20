---
name: docusaurus-mermaid-diagrams
description: Add and maintain accessible Mermaid diagrams in Docusaurus Markdown or MDX sites. Use when enabling @docusaurus/theme-mermaid, drawing architecture or topology diagrams in documentation, translating diagrams across locales, or reviewing Mermaid syntax, sourcing, accessibility, theming, and build behavior.
---

# Docusaurus Mermaid Diagrams

Create diagrams that are technically accurate, readable in both color modes,
accessible, localized, and validated with the site rather than as isolated
snippets.

## Workflow

1. Inspect `package.json`, the lockfile, `docusaurus.config.*`, the target page,
   and its localized counterpart before editing.
2. Verify changing product or topology facts against primary sources. Mark a
   diagram as conceptual when it does not reproduce exact physical wiring.
3. Enable Mermaid only if needed:
   - install `@docusaurus/theme-mermaid` at the same version as Docusaurus core;
   - preserve existing Markdown options while adding `mermaid: true`;
   - add `@docusaurus/theme-mermaid` to `themes` without replacing other themes;
   - configure light and dark Mermaid themes under `themeConfig.mermaid` only
     when the defaults are insufficient.
4. Prefer a fenced `mermaid` block in ordinary Markdown. Use the dynamic
   `@theme/Mermaid` component only when the diagram value must be generated at
   runtime.
5. Add an accessible title and description inside every diagram with
   `accTitle` and `accDescr`. Add surrounding prose that explains the same key
   relationships and identifies the source.
6. Keep localized pages structurally equivalent. Translate visible labels,
   `accTitle`, `accDescr`, captions, and explanatory prose; preserve stable page
   slugs and heading IDs.
7. Run the repository's type check and full production build. Inspect both
   locale routes and render the page in both light and dark modes when visual
   browser inspection is available.

Official integration reference:
<https://docusaurus.io/docs/markdown-features/diagrams>. Mermaid accessibility
reference: <https://mermaid.js.org/config/accessibility>.

## Authoring rules

- Use ASCII identifiers and quoted, reader-facing labels.
- Use `subgraph` boundaries to distinguish racks, nodes, compute trays, fabrics,
  host resources, and external networks.
- Label edges by semantics such as `NVLink`, `PCIe`, `InfiniBand`, or Ethernet;
  do not imply full connectivity from an unlabeled line.
- Represent repeated hardware as an aggregate node when expanding every device
  would make the diagram unreadable. State the count in the label.
- Show scale-up and scale-out as separate fabrics when the distinction matters.
- Avoid inventing internal switches, port counts, or physical cabling. Draw only
  what primary sources establish, and say when grouping is logical rather than
  physical.
- Keep diagrams compact enough to read on a documentation page. Split a dense
  diagram by delivery model or abstraction level instead of shrinking labels.
- Do not rely on color alone. Prefer labels, boundaries, line styles, and arrow
  directions, and avoid custom colors unless checked in both site themes.
- Avoid experimental diagram types unless they materially improve the result
  and the installed Mermaid version supports them. A `flowchart` with subgraphs
  is the default for component and topology views.

## Recommended pattern

````markdown
```mermaid
flowchart LR
  accTitle: Example accelerator system topology
  accDescr: A host connects through PCIe to an accelerator group, which connects to an external network through a network interface.

  subgraph node ["Compute node"]
    host["Host CPU and memory"]
    accelerators["Accelerator group"]
    nic["Network interface"]
    host -->|"PCIe"| accelerators
    accelerators -->|"data path"| nic
  end

  nic -->|"Ethernet or InfiniBand"| network["Scale-out network"]
```

*Conceptual topology. Source: the cited official system documentation.*
````

## Validation checklist

- Dependency version matches `@docusaurus/core` and the selected package
  manager updated its lockfile.
- Every diagram has `accTitle`, `accDescr`, a nearby explanation, and a source.
- Counts, units, component names, and fabric labels match cited primary sources.
- English and translated pages cover the same topology with localized labels.
- The complete multi-locale production build succeeds without broken links or
  anchors.
