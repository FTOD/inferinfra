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
cd docsite
npm install
npm run start
```

The development server watches both the Docusaurus configuration and the
content directories at the repository root. Development mode serves one locale
at a time, so the language switcher is intentionally hidden there. Simplified
Chinese is the default locale. To work on the English site, run this from
`docsite/`:

```bash
npm run start:en
```

To preview both languages with the navbar language switcher, use:

```bash
npm run preview -- --host 127.0.0.1 --port 3000 --no-open
```

Open the Simplified Chinese site at
<http://127.0.0.1:3000/inferinfra/> or the English site at
<http://127.0.0.1:3000/inferinfra/en/>. This command rebuilds all locales before
serving them. Do not use `npm run start` to test language switching because a
Docusaurus development server contains only one locale.

## Validation

Run the checks from `docsite/`:

```bash
npm run typecheck
npm run build
```

The production build is written to `docsite/build/`. Docusaurus also checks
internal links during this build.

## Content map

- `models/` — Chinese source pages for Model Architectures
- `software/` — Chinese source pages for the Software Stack
- `hardware/` — Chinese source pages for Hardware Platforms
- `analyses/` — Chinese source pages for Cross-Layer Analyses
- `index.md` — Chinese source for the documentation landing page
- `terminology.md` — Chinese-source English–Chinese terminology table
- `i18n/en/docusaurus-plugin-content-docs/current/` — English translations of
  the documentation tree
- `docsite/` — Docusaurus configuration, site pages, styles, static assets, and
  Node.js project files
- `references/` — source snapshots and conversion manifests kept outside the
  deployable site project

Read [AGENTS.md](./AGENTS.md) before adding or changing content. It defines the
project's scope, evidence policy, page metadata, terminology, and validation
requirements.

## Deployment configuration

`docsite/docusaurus.config.ts` uses `FTOD/inferinfra` as a GitHub Pages project
site. The production URL is <https://ftod.github.io/inferinfra/>.

Pull requests run the site validation workflow. A push to `main` runs the
deployment workflow, which builds both locales and publishes `docsite/build/`
with the official GitHub Pages actions. Deployment can also be started manually
from the repository's Actions tab.

Before the first deployment, set **Settings → Pages → Build and deployment →
Source** to **GitHub Actions**. Update `url` and `baseUrl` before deploying
somewhere else or attaching a custom domain.
