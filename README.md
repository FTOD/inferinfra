# InferInfra

InferInfra is a living, research-oriented field guide to AI inference systems. It
connects model architectures, inference software, hardware platforms, and
constraint-driven cross-layer analyses.

## Prerequisites

- Node.js 20 or newer
- npm 10 or newer

No Python environment is required for the site itself.

## Local development

```bash
npm install
npm run start
```

The development server watches both the Docusaurus configuration and content in
`docs/`.

## Validation

```bash
npm run typecheck
npm run build
```

The production build is written to `build/`. Docusaurus also checks internal
links during this build.

## Content map

- `docs/models/` — Model Architectures
- `docs/software/` — Software Stack
- `docs/hardware/` — Hardware Platforms
- `docs/analyses/` — Cross-Layer Analyses

Read [AGENTS.md](./AGENTS.md) before adding or changing content. It defines the
project's scope, evidence policy, page metadata, terminology, and validation
requirements.

## Deployment configuration

`docusaurus.config.ts` currently uses the repository's GitHub organization and
name (`FTOD/inferinfra`) as the GitHub Pages deployment target. Update `url` and
`baseUrl` before deploying somewhere else or attaching a custom domain.

