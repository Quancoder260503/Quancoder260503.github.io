// Adds the site's base path to internal links, so the site works both at
// https://user.github.io/ and at https://user.github.io/repo-name/
export function withBase(path: string): string {
  if (/^(https?:|mailto:|#)/.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return base + (path.startsWith('/') ? path : '/' + path);
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString('en-AU', { year: 'numeric', month: 'short', day: 'numeric' });
}

// "Competitive programming" → "competitive-programming", for tag page URLs.
export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// Turns plain text with Markdown-style links into safe HTML:
//   "supervised by [Prof. Stephen Gould](https://...)"  →  supervised by <a href="https://...">Prof. Stephen Gould</a>
// Links starting with "/" are pages on this site, e.g. [Projects page](/projects).
export function inlineLinks(text: string): string {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  return escape(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => {
    const url = href.startsWith('/') ? withBase(href) : href;
    if (!/^(https?:|mailto:|\/|#)/.test(url)) return label; // ignore anything that isn't a web link
    return `<a href="${url}">${label}</a>`;
  });
}
