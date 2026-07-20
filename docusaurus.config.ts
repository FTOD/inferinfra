import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import {themes as prismThemes} from 'prism-react-renderer';

const config: Config = {
  title: 'InferInfra',
  tagline: 'A cross-layer field guide to AI inference systems',
  url: 'https://ftod.github.io',
  baseUrl: '/inferinfra/',
  organizationName: 'FTOD',
  projectName: 'inferinfra',

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  markdown: {
    format: 'detect',
    hooks: {
      onBrokenMarkdownLinks: 'throw',
      onBrokenMarkdownImages: 'throw',
    },
  },

  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/FTOD/inferinfra/edit/main/',
          showLastUpdateAuthor: true,
          showLastUpdateTime: true,
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    colorMode: {
      defaultMode: 'light',
      respectPrefersColorScheme: true,
    },
    docs: {
      sidebar: {
        hideable: true,
        autoCollapseCategories: true,
      },
    },
    navbar: {
      title: 'InferInfra',
      hideOnScroll: true,
      items: [
        {
          to: '/docs/',
          label: 'Overview',
          position: 'left',
          activeBaseRegex: '^/inferinfra/docs/?$',
        },
        {
          type: 'docSidebar',
          sidebarId: 'models',
          label: 'Model Architectures',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'software',
          label: 'Software Stack',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'hardware',
          label: 'Hardware Platforms',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'analyses',
          label: 'Cross-Layer Analyses',
          position: 'left',
        },
        {
          href: 'https://github.com/FTOD/inferinfra',
          label: 'GitHub',
          position: 'right',
        },
      ],
    },
    footer: {
      style: 'dark',
      links: [
        {
          title: 'Field guide',
          items: [
            {label: 'Overview', to: '/docs/'},
            {label: 'Model Architectures', to: '/docs/models/'},
            {label: 'Software Stack', to: '/docs/software/'},
          ],
        },
        {
          title: 'Systems view',
          items: [
            {label: 'Hardware Platforms', to: '/docs/hardware/'},
            {label: 'Cross-Layer Analyses', to: '/docs/analyses/'},
          ],
        },
        {
          title: 'Project',
          items: [
            {
              label: 'Source repository',
              href: 'https://github.com/FTOD/inferinfra',
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} InferInfra contributors.`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
