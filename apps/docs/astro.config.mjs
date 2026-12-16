// @ts-check
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import starlightLinksValidator from 'starlight-links-validator';
import { remarkBaseLinks } from './src/plugins/remark-base-links.mjs';

const base = '/reqmeta';

// https://astro.build/config
export default defineConfig({
  site: 'https://yarychh.github.io',
  base,
  markdown: {
    remarkPlugins: [[remarkBaseLinks, { base }]],
  },
  integrations: [
    starlight({
      plugins: [starlightLinksValidator()],
      title: 'reqmeta',
      description:
        'Request metadata, classification and rotating visitor IDs for server-side TypeScript.',
      favicon: '/favicon.svg',
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/yarychh/reqmeta',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/yarychh/reqmeta/edit/main/apps/docs/',
      },
      lastUpdated: true,
      sidebar: [
        {
          label: 'Project',
          items: [{ label: 'Status and roadmap', slug: 'project/roadmap' }],
        },
      ],
    }),
  ],
});
