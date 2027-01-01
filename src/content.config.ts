// Defines the three kinds of content and which fields each one needs.
// If you forget a required field, `npm run dev` tells you which file and which field.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { existsSync, readdirSync } from 'node:fs';

// True when src/content/chapters/ holds at least one .md/.mdx file (searched in subfolders too).
const hasChapterExtras = (() => {
  const walk = (dir: string): boolean =>
    existsSync(dir) && readdirSync(dir, { withFileTypes: true }).some((e) =>
      e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.mdx?$/.test(e.name));
  return walk('./src/content/chapters');
})();

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false), // true = hidden from the site
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    repo: z.string().url().optional(),
    // URL of a live demo to embed, e.g. a Hugging Face Space: https://<user>-<space>.hf.space
    demo: z.string().url().optional(),
    // Optional text and still image for the box that loads the demo
    demoNote: z.string().optional(),
    demoPoster: z.string().optional(),   // path inside public/
    featured: z.boolean().default(false), // true = shown on the home page
    // A GIF, image or short video shown at the top of the project page.
    // .mp4/.webm play silently on loop like a GIF but are ~10x smaller.
    preview: z.object({ file: z.string(), caption: z.string().optional() }).optional(),
    // Files shown on the project page: posters, slides, reports.
    // `file` is a path inside public/ — PDFs open in a viewer, images (.png/.jpg/.webp) are shown directly.
    documents: z.array(z.object({ title: z.string(), file: z.string() })).default([]),
    // A short highlighted message, e.g. "The full thesis will be available after examination."
    notice: z.string().optional(),
    // Background image for the band at the top of this project's page, overriding the Projects one.
    // Either a path inside public/, or { file, veil, position } to also set how strongly it is faded (0 to 1)
    // and which part stays in view when a wide screen crops it ('top', 'center' or 'bottom').
    // tall: true makes the band about twice as tall (for a 2:1 picture instead of 3:1).
    header: z.union([z.string(), z.object({ file: z.string(), veil: z.number().min(0).max(1).optional(), position: z.enum(['top', 'center', 'bottom']).optional(), tall: z.boolean().optional() })]).optional(),
    draft: z.boolean().default(false),
  }),
});

// A set of notes: one LaTeX project in notes-src/<same-name>/main.tex.
// Its chapters (top-level \chapter or \section) become web pages automatically.
const notes = defineCollection({
  loader: glob({ pattern: '*.{md,mdx}', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    topic: z.enum(['dl-basics', 'stat-ml', 'rl', 'planning', 'advanced-dl', 'signal-processing']),
    description: z.string().optional(),
    // Books, courses, papers the notes are based on. Links allowed: [text](address)
    sources: z.array(z.string()).default([]),
    // 'in-progress' shows a label so readers know some sections are still to come.
    status: z.enum(['complete', 'in-progress']).default('complete'),
    updated: z.coerce.date(),
    order: z.number().default(100), // smaller numbers appear first within a topic
    draft: z.boolean().default(false),
  }),
});

// Optional extras shown at the top of one chapter (e.g. experiments, a summary).
// File: src/content/chapters/<notes-name>/<chapter-slug>.mdx
// While previewing, the bottom of each chapter page shows the file name to use.
// While there are none yet, an empty loader avoids Astro's "no files found" warning on every build.
const chapters = defineCollection({
  loader: hasChapterExtras
    ? glob({ pattern: '**/*.{md,mdx}', base: './src/content/chapters' })
    : { name: 'no-chapter-extras', load: async () => {} },
  schema: z.object({
    summary: z.string().optional(),
  }),
});

export const collections = { blog, projects, notes, chapters };
