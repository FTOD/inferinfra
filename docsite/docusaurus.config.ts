import type {Config} from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import {themes as prismThemes} from 'prism-react-renderer';

const isDevelopment = process.env.NODE_ENV === 'development';

const config: Config = {
  title: 'InferInfra',
  tagline: '一份贯穿模型、软件与硬件的 AI 推理系统指南',
  url: 'https://ftod.github.io',
  baseUrl: '/inferinfra/',
  organizationName: 'FTOD',
  projectName: 'inferinfra',
  trailingSlash: true,

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  markdown: {
    format: 'detect',
    mermaid: true,
    hooks: {
      onBrokenMarkdownLinks: 'throw',
      onBrokenMarkdownImages: 'throw',
    },
  },

  i18n: {
    path: '../i18n',
    defaultLocale: 'zh-Hans',
    locales: ['zh-Hans', 'en'],
    localeConfigs: {
      'zh-Hans': {
        label: '简体中文',
        htmlLang: 'zh-CN',
      },
      en: {
        label: 'English',
        htmlLang: 'en',
      },
    },
  },

  presets: [
    [
      'classic',
      {
        docs: {
          path: '..',
          include: [
            'index.md',
            'terminology.md',
            'models/**/*.{md,mdx}',
            'software/**/*.{md,mdx}',
            'hardware/**/*.{md,mdx}',
            'analyses/**/*.{md,mdx}',
          ],
          sidebarPath: './sidebars.ts',
          editUrl: ({locale, docPath}) => {
            const repositoryPath =
              locale === 'zh-Hans'
                ? docPath
                : `i18n/${locale}/docusaurus-plugin-content-docs/current/${docPath}`;
            return `https://github.com/FTOD/inferinfra/edit/main/${repositoryPath}`;
          },
        },
        blog: false,
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themes: ['@docusaurus/theme-mermaid'],

  themeConfig: {
    mermaid: {
      theme: {light: 'neutral', dark: 'dark'},
    },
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
          label: '概览',
          position: 'left',
          activeBaseRegex: '^/inferinfra/(?:en/)?docs/?$',
        },
        {
          type: 'docSidebar',
          sidebarId: 'models',
          label: '模型架构',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'software',
          label: '软件栈',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'hardware',
          label: '硬件平台',
          position: 'left',
        },
        {
          type: 'docSidebar',
          sidebarId: 'analyses',
          label: '跨层分析',
          position: 'left',
        },
        // A Docusaurus dev server contains only one locale. Showing this menu in
        // `docusaurus start` sends users to an application that is not running;
        // the production preview and deployed site contain both locales.
        ...(!isDevelopment
          ? ([
              {
                type: 'localeDropdown',
                position: 'right',
              },
            ] satisfies Preset.ThemeConfig['navbar']['items'])
          : []),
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
          title: '技术指南',
          items: [
            {label: '概览', to: '/docs/'},
            {label: '模型架构', to: '/docs/models/'},
            {label: '软件栈', to: '/docs/software/'},
          ],
        },
        {
          title: '系统视角',
          items: [
            {label: '硬件平台', to: '/docs/hardware/'},
            {label: '跨层分析', to: '/docs/analyses/'},
          ],
        },
        {
          title: '项目',
          items: [
            {
              label: '源代码仓库',
              href: 'https://github.com/FTOD/inferinfra',
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} InferInfra 贡献者。`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
