// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// ─────────────────────────────────────────────────────────────
// GitHub Pages settings — the only two lines you must edit.
//
// If your repository is called  <username>.github.io :
//   SITE = 'https://<username>.github.io'   BASE = '/'
//
// If your repository has any other name, e.g. "website":
//   SITE = 'https://<username>.github.io'   BASE = '/website'
// ─────────────────────────────────────────────────────────────
const SITE = 'https://your-username.github.io';
const BASE = '/';

export default defineConfig({
  site: SITE,
  base: BASE,
  integrations: [mdx(), sitemap()],
  markdown: {
    // Lets you write LaTeX in posts:  $inline$  and  $$display$$
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
    shikiConfig: { theme: 'github-light' },
  },
});
