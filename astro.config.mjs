// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sections } from './src/site.config.ts';

// Sections switched off in src/site.config.ts are left out of the built site and the sitemap.
const hidden = Object.entries(sections).filter(([, on]) => !on).map(([name]) => name);
const isHidden = (path) => hidden.some((h) => path === h || path.startsWith(h + '/'));

// ─────────────────────────────────────────────────────────────
// GitHub Pages settings — the only two lines you must edit.
//
// If your repository is called  <username>.github.io :
//   SITE = 'https://<username>.github.io'   BASE = '/'
//
// If your repository has any other name, e.g. "website":
//   SITE = 'https://<username>.github.io'   BASE = '/website'
// ─────────────────────────────────────────────────────────────
const SITE = 'https://quancoder260503.github.io';
const BASE = '/';

// Images in Markdown (project pages, posts) load only when scrolled near, so long pages open quickly.
const lazyImages = () => (tree) => {
  const walk = (node) => {
    if (node.type === 'element' && node.tagName === 'img') {
      node.properties = { loading: 'lazy', decoding: 'async', ...node.properties };
    }
    (node.children || []).forEach(walk);
  };
  walk(tree);
};

// While `npm run dev:notes` is running, reload the open page whenever a chapter is re-converted.
const reloadOnNotes = {
  name: 'reload-on-notes',
  configureServer(server) {
    server.watcher.add('generated/notes');
    let timer;
    server.watcher.on('all', (_event, file) => {
      if (!file.replaceAll('\\', '/').includes('generated/notes/')) return;
      clearTimeout(timer);
      timer = setTimeout(() => server.ws.send({ type: 'full-reload' }), 150);
    });
  },
};

export default defineConfig({
  // Fetch a page in the background as soon as a visitor hovers over (or taps) a link to it,
  // so the click feels instant.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  site: SITE,
  base: BASE,
  integrations: [
    mdx(),
    sitemap({ filter: (page) => !isHidden(new URL(page).pathname.replace(BASE, '').replace(/^\//, '')) }),
    {
      name: 'hide-sections',
      hooks: {
        'astro:build:done': ({ dir }) => {
          for (const h of hidden) {
            rmSync(new URL(`${h}/`, dir), { recursive: true, force: true });
            rmSync(new URL(`${h}.html`, dir), { force: true });
          }
        },
      },
    },
  ],
  vite: { plugins: [reloadOnNotes] },
  markdown: {
    // Lets you write LaTeX in posts:  $inline$  and  $$display$$
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex, lazyImages],
    shikiConfig: { theme: 'github-light' },
  },
});
