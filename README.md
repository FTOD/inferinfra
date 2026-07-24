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
`docs/`. Development mode serves one locale at a time, so the language switcher
is intentionally hidden there. To work on the Simplified Chinese site, run:

```bash
npm run start:zh
```

To preview both languages with the navbar language switcher, use:

```bash
npm run preview -- --host 127.0.0.1 --port 3000 --no-open
```

Open the English site at <http://127.0.0.1:3000/inferinfra/> or the Simplified
Chinese site at <http://127.0.0.1:3000/inferinfra/zh-Hans/>. This command rebuilds
all locales before serving them. Do not use `npm run start` to test language
switching because a Docusaurus development server contains only one locale.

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
- `i18n/zh-Hans/docusaurus-plugin-content-docs/current/` — Simplified Chinese
  translations of the documentation tree

Read [AGENTS.md](./AGENTS.md) before adding or changing content. It defines the
project's scope, evidence policy, page metadata, terminology, and validation
requirements.

## Deployment configuration

`docusaurus.config.ts` uses `FTOD/inferinfra` as a GitHub Pages project site.
The production URL is <https://ftod.github.io/inferinfra/>.

Pull requests run the site validation workflow. A push to `main` runs the
deployment workflow, which builds both locales and publishes `build/` with the
official GitHub Pages actions. The deployment can also be started manually from
the repository's Actions tab.

Before the first deployment, set **Settings → Pages → Build and deployment →
Source** to **GitHub Actions**. Update `url` and `baseUrl` before deploying
somewhere else or attaching a custom domain.
