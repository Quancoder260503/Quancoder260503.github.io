// Small helpers so pages can ask for "published posts, newest first" etc.
import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync, readFileSync } from 'node:fs';
import { noteTopics } from '../site.config';

export async function getPosts() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getProjects() {
  const projects = await getCollection('projects', ({ data }) => !data.draft);
  return projects.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getNotes() {
  const notes = await getCollection('notes', ({ data }) => !data.draft);
  return notes.sort((a, b) => a.data.order - b.data.order || a.data.title.localeCompare(b.data.title));
}

export function topicTitle(id: string) {
  return noteTopics.find((t) => t.id === id)?.title ?? id;
}

export interface Chapter {
  empty: boolean; // heading with no text under it yet
  number: number;
  title: string;
  slug: string;
  startPage: number;
  endPage: number;
  pages: number;
  pdf: string; // path on the site
}

// Everything the site knows about one set of notes: the full PDF and its chapters
// (from public/notes/build/<id>.json, written by scripts/split_notes.py).
export function noteInfo(note: CollectionEntry<'notes'>) {
  if (note.data.pdf) {
    return { pdf: note.data.pdf, built: existsSync(`public${note.data.pdf}`), fromLatex: false, chapters: [] as Chapter[], pages: 0 };
  }
  const pdf = `/notes/build/${note.id}.pdf`;
  const metaFile = `public/notes/build/${note.id}.json`;
  let chapters: Chapter[] = [];
  let pages = 0;
  if (existsSync(metaFile)) {
    const meta = JSON.parse(readFileSync(metaFile, 'utf-8'));
    pages = meta.pages;
    chapters = meta.chapters.map((c: Omit<Chapter, 'pdf'>) => ({ ...c, pdf: `/notes/build/${note.id}/${c.slug}.pdf` }));
  }
  return { pdf, built: existsSync(`public${pdf}`), fromLatex: true, chapters, pages };
}
