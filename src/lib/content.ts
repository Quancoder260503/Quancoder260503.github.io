// Small helpers so pages can ask for "published posts, newest first" etc.
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync, readFileSync } from 'node:fs';
import { noteTopics } from '../site.config';

export async function getPosts() {
  const posts = await getCollection('blog', ({ data }) => import.meta.env.DEV || !data.draft); // drafts show in `npm run dev` only
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getProjects() {
  const projects = await getCollection('projects', ({ data }) => import.meta.env.DEV || !data.draft); // drafts show in `npm run dev` only
  return projects.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getNotes() {
  const notes = await getCollection('notes', ({ data }) => import.meta.env.DEV || !data.draft);
  return notes.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

export function topicTitle(id: string) {
  return noteTopics.find((t) => t.id === id)?.title ?? id;
}

export interface ChapterSummary {
  number: string; // as in your LaTeX: "3", "A" for an appendix, "" for an unnumbered chapter such as References
  part: string; // the \part{...} it sits under, '' if none
  appendix: boolean;
  title: string;
  titleHtml: string;
  slug: string;
  empty: boolean; // heading with no text under it yet
  minutes: number; // reading time
}

export interface ChapterPage extends ChapterSummary {
  toc: { level: number; number: string; title: string; id: string }[];
  segments: ({ html: string } | { viz: string })[];
}

const generated = (id: string) => `generated/notes/${id}`;

// The chapters of one set of notes, as converted by scripts/convert-notes.mjs.
export function noteInfo(note: CollectionEntry<'notes'>) {
  const file = `${generated(note.id)}/index.json`;
  if (!existsSync(file)) return { built: false, chapters: [] as ChapterSummary[], warnings: [] as string[] };
  const data = JSON.parse(readFileSync(file, 'utf-8'));
  return { built: true, chapters: data.chapters as ChapterSummary[], warnings: data.warnings as string[] };
}

export function readChapter(id: string, slug: string): ChapterPage {
  return JSON.parse(readFileSync(`${generated(id)}/${slug}.json`, 'utf-8'));
}

/** Consecutive chapters that share a \part, in order. Chapters with no part form groups with part ''. */
export function groupByPart<T extends { part?: string }>(chapters: T[]): { part: string; chapters: T[] }[] {
  const groups: { part: string; chapters: T[] }[] = [];
  for (const c of chapters) {
    const part = c.part ?? '';
    const last = groups[groups.length - 1];
    if (last && last.part === part) last.chapters.push(c);
    else groups.push({ part, chapters: [c] });
  }
  return groups;
}

/** "4 chapters", or "3 of 5 written" when some chapters are still empty. */
export function partCount(chapters: { empty?: boolean }[]): string {
  const n = chapters.length;
  const written = chapters.filter((c) => !c.empty).length;
  if (written === n) return `${n} ${n === 1 ? 'chapter' : 'chapters'}`;
  return `${written} of ${n} written`;
}

/** URL-safe id for a part heading, e.g. "Score matching" -> "part-score-matching". */
export function partId(part: string): string {
  return 'part-' + part.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
}