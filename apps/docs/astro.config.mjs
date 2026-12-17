// @ts-check
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';
import { remarkBaseLinks } from './src/plugins/remark-base-links.mjs';

const base = '/reqmeta';

// https://astro.build/config
export default defineConfig({
  site: 'https://velakit.github.io',
  base,
  markdown: {
    remarkPlugins: [[remarkBaseLinks, { base }]],
  },
  integrations: [
    starlight({
      plugins: [starlightLinksValidator()],
      title: 'reqmeta',
      description:
        'Read what an HTTP request says about who sent it. Privacy-first request metadata for TypeScript.',
      favicon: '/favicon.svg',
      logo: { src: './src/assets/logo.svg', alt: '' },
      customCss: ['./src/styles/theme.css'],
      components: { Hero: './src/components/Hero.astro' },
      expressiveCode: {
        styleOverrides: {
          codeFontFamily: "'IBM Plex Mono', ui-monospace, monospace",
          uiFontFamily: "'Atkinson Hyperlegible Next Variable', system-ui, sans-serif",
          borderRadius: '0.375rem',
        },
      },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/velakit/reqmeta',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/velakit/reqmeta/edit/main/apps/docs/',
      },
      lastUpdated: true,
      sidebar: [
        {
          label: 'Start',
          items: [
            { label: 'Install', slug: 'start/install' },
            { label: 'Quickstart', slug: 'start/quickstart' },
          ],
        },
        {
          label: 'Concepts',
          items: [
            { label: 'Trusted context', slug: 'concepts/trusted-context' },
            { label: 'inspect() and analyze()', slug: 'concepts/lifecycle' },
            { label: 'Classification', slug: 'concepts/classification' },
            { label: 'Channels', slug: 'concepts/channels' },
            { label: 'Visitor ID', slug: 'concepts/visitor-id' },
            { label: 'Privacy and limits', slug: 'concepts/privacy' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { label: 'Choosing a geo source', slug: 'guides/geo-sources' },
            { label: 'Cloudflare Workers', slug: 'guides/cloudflare' },
            { label: 'Vercel', slug: 'guides/vercel' },
            { label: 'Netlify', slug: 'guides/netlify' },
            { label: 'Node.js and frameworks', slug: 'guides/node' },
            { label: 'Bun, Deno and Hono', slug: 'guides/other-runtimes' },
            { label: 'Counting clicks', slug: 'guides/counting' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'API', slug: 'reference/api' },
            { label: 'Results and issues', slug: 'reference/issues' },
          ],
        },
        {
          label: 'Project',
          items: [{ label: 'Status and roadmap', slug: 'project/roadmap' }],
        },
      ],
    }),
  ],
});
