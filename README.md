# Ming's personal website

**Live at <https://quancoder260503.github.io>**

The personal website of Minh Quan (Ming) Le: my research projects and the notes I write while
studying machine learning, mostly generative models.

## What's on it

- **Projects.** My honours thesis on fast diffusion sampling for stochastic human motion
  prediction, and Diffusion GRPO, critic-free reinforcement learning fine-tuning of Stable
  Diffusion. Each has a write-up, results and a link to its code.
- **Notes.** Long-form notes written in LaTeX and published as web pages, with full derivations:
  - Machine Learning and Deep Learning
  - Statistical Machine Learning
  - Deep Reinforcement Learning
  - Advanced Deep Learning: score matching, diffusion models, flow matching and stochastic
    interpolants

## How it's built

- [Astro](https://astro.build), a static site, deployed to GitHub Pages with GitHub Actions.
- The notes are written in LaTeX and converted at build time with [pandoc](https://pandoc.org);
  the maths is rendered with [KaTeX](https://katex.org) ahead of time, so pages load without
  any maths scripts.
- Kept light so pages switch quickly: links are fetched in the background when you hover over
  them, the header photo for each page is preloaded, and figures further down a page load only
  as you scroll to them.
- No trackers, no cookies.

## How the code is organised

The site is an [Astro](https://docs.astro.build) project. Most of it is `.astro` files, which are
HTML templates with a small script on top. Each file has up to three parts:

```astro
---
// 1. A script between the --- fences. It runs once, when the site is built
//    (never in the visitor's browser): load data, import components.
import Base from '../layouts/Base.astro';
const notes = await getNotes();
---
<!-- 2. The HTML. {curly braces} insert values from the script above. -->
<Base title="Notes">
  {notes.map((n) => <h2>{n.data.title}</h2>)}
</Base>

<style>
  /* 3. Optional CSS. It only applies to this file's HTML. */
  h2 { font-weight: 600; }
</style>
```

Because the script runs at build time, the published site is plain HTML and CSS. The few
interactive pieces (the Langevin animation, the plots) add their own small `<script>` that does
run in the browser.

### Where things live

```text
src/
  pages/          Every file here becomes a page; the file path is the web address.
    index.astro               → /              (home page)
    about.astro               → /about/
    projects/index.astro      → /projects/     (list of projects)
    projects/[...slug].astro  → /projects/<name>/   one page per project
    notes/index.astro         → /notes/        (list of note sets)
    notes/[book]/index.astro  → /notes/<set>/  (a set's overview and chapters)
    notes/[book]/[chapter].astro → /notes/<set>/<chapter>/
    blog/, other.astro        the Blog and Other stuff (switched off for now)
    404.astro                 the "page not found" page
  layouts/
    Base.astro    The frame around every page: <head>, header, footer, background image.
  components/     Reusable pieces used inside pages:
    Header.astro, Footer.astro   site menu and footer
    LangevinHero.astro           the animated samples on the home page
    PdfViewer.astro              shows a PDF inside a page (project reports)
    DocImage.astro               a poster or figure sheet, linked to full size
    DemoEmbed.astro              embeds a live model demo
    viz/                         interactive plots for notes (template to copy)
  content/        The words: one Markdown file per project, blog post and note set.
  content.config.ts   What each of those files must contain (title, date, …).
  site.config.ts  Your name, links, menu sections, About text, header images. Start here.
  lib/            Small helpers (lists of notes and projects, links that respect the base path).
  styles/global.css   Colours, fonts and layout shared by every page.
notes-src/        The LaTeX source of each note set.
scripts/convert-notes.mjs   Turns notes-src/ into web pages at build time (pandoc + KaTeX).
public/           Files copied as they are: images, PDFs, favicon.
astro.config.mjs  Astro settings: the site address, maths rendering, sitemap.
.github/workflows/deploy.yml   Builds and publishes the site on every push to main.
```

Square brackets in a file name, like `[book]`, mean the page is a template: Astro builds one page
for each note set, chapter or project it is given.

## Running it locally

```bash
npm ci
npm run dev        # http://localhost:4321
```

Converting the notes needs `pandoc` on your PATH. The full guide to adding notes, projects and
posts is in [`docs/MAINTAINING.md`](docs/MAINTAINING.md).

## Credits and rights

The text, notes and my own photographs on this site are © Minh Quan Le; please ask before
reusing them. Figures reproduced from papers are credited where they appear. Code for the
projects lives in their own repositories, under their own licences.

The site icon is by [Nikita Golubev](https://www.flaticon.com/authors/nikita-golubev) from
[Flaticon](https://www.flaticon.com/), used under the Flaticon licence with attribution.
