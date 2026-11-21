// Small helpers so pages can ask for "published posts, newest first" etc.
import { getCollection } from 'astro:content';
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
