# My personal website

Built with [Astro](https://astro.build) and hosted free on GitHub Pages.
You write Markdown files and drop in PDFs; Astro turns them into web pages.

---

## Where things live

```
src/site.config.ts      ← your name, bio, links, education, note topics. Start here.
notes-src/              ← your LaTeX notes: one folder per set of notes (main.tex inside)
src/content/notes/      ← one small .md file per set of notes (title, topic, sources)
src/content/chapters/   ← optional visualisations for individual chapters (.mdx)
src/components/viz/     ← interactive visualisation components
src/content/blog/       ← blog posts, written in Markdown (math with $...$ works)
src/content/projects/   ← one .md file per project (add `demo:` for a live model)
public/notes/           ← PDFs you made elsewhere (compiled ones go to public/notes/build/)
public/files/           ← cv.pdf and transcript.pdf
public/images/          ← pictures used in posts (create the folder when needed)

src/pages/              ← page layouts (you rarely need to touch these)
src/components/         ← reusable parts: PDF viewer, demo frame, home animation
src/styles/global.css   ← colours and fonts
astro.config.mjs        ← GitHub Pages address settings
.github/workflows/      ← the robot that publishes the site when you push
```

---

## One-time setup on your computer

1. Install **Node.js 22 (LTS)** from https://nodejs.org
2. Install **Git** from https://git-scm.com (macOS: run `xcode-select --install`)
3. Install **VS Code** from https://code.visualstudio.com (optional but recommended),
   then add the "Astro" extension.

Open a terminal in this folder and run:

```bash
npm install      # downloads the libraries (once, or after package.json changes)
npm run notes    # compiles LaTeX notes and splits them into chapters (needs TeX + `pip install pypdf`)
npm run dev      # starts a preview at http://localhost:4321
```

Leave `npm run dev` running. Every time you save a file, the browser page refreshes.
Press `Ctrl + C` in the terminal to stop it.

---

## Putting it on GitHub (one time)

1. Create a new **empty** repository on github.com (no README, no .gitignore).
   - Name it `<your-username>.github.io` → the site lives at `https://<your-username>.github.io`
   - Or any other name, e.g. `website` → the site lives at `https://<your-username>.github.io/website`
2. Edit the two lines at the top of `astro.config.mjs` (`SITE` and `BASE`) to match.
3. In the terminal, in this folder:
   ```bash
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git branch -M main
   git push -u origin main
   ```
4. On GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
5. Open the **Actions** tab and watch the "Deploy to GitHub Pages" run. A green tick
   (about 1–2 minutes) means the site is live.

After this, publishing is just:

```bash
git add .
git commit -m "Add flow matching notes"
git push
```

---

## Everyday tasks

### How notes are organised
**Topic** (set in `src/site.config.ts`) → **set of notes** (one LaTeX project) → **chapters**.
Chapters are found automatically: every `\chapter` (book/report) or top-level `\section`
(article) becomes its own page with its own PDF. Add, rename or reorder chapters in LaTeX and
the website follows.

### Add a set of LaTeX notes
1. Put the LaTeX project in `notes-src/<name>/` with `main.tex` at the top
   (e.g. `notes-src/statml/main.tex`, chapters and figures alongside). Use lowercase and dashes in `<name>`.
2. Create `src/content/notes/<name>.md`:
   ```md
   ---
   title: Statistical Machine Learning
   topic: stat-ml              # dl-basics | stat-ml | rl | planning | advanced-dl
   description: A formal treatment, from regression to variational inference.
   sources:
     - "Bishop, Pattern Recognition and Machine Learning (2006)"
     - "[d2l.ai](https://d2l.ai) figures, CC BY-SA 4.0"
   status: in-progress         # or complete
   updated: 2026-11-22
   order: 1
   ---
   ```
3. Preview locally: `npm run notes` (needs TeX Live/MacTeX and `pip install pypdf`), then `npm run dev`.
   On GitHub you don't need either: just push.

### Add visualisations to a chapter
Each chapter page can show your own figures, plots or interactive demos above its PDF.
While previewing, the bottom of every chapter page tells you the exact file name to create, e.g.
`src/content/chapters/statml/gaussian-processes.mdx`:
```mdx
---
summary: Distributions over functions, and how kernel choice shapes them.
---
import GaussianProcessPrior from '../../../components/viz/GaussianProcessPrior.astro';

Text and maths ($k(x, x')$) work as in blog posts.

<GaussianProcessPrior samples={5} />

![Plot made with my Python code](/notes/viz/statml/blr_to_gp.png)
```
- **Static plots** (from Python, matplotlib…): save PNG/SVG/GIF/MP4 into `public/notes/viz/<name>/`.
- **Interactive demos**: copy `src/components/viz/GaussianProcessPrior.astro` as a template
  (HTML + a `<script>` drawing on a `<canvas>`), then import it in the chapter file.

### Add a PDF you made elsewhere
Copy it to `public/notes/`, e.g. `public/notes/old-rl-notes.pdf`, create the matching `.md`
file as above, and add the line `pdf: /notes/old-rl-notes.pdf`.

### Write a blog post
Create `src/content/blog/my-post-name.md`. The file name becomes the address
(`/blog/my-post-name`). Copy the front matter from the sample post. Set `draft: true`
to hide a post until it is ready.

### Add a project with a live model demo
GitHub Pages can only serve static files, so the model runs somewhere else and the
site shows it in a frame. The easiest host is a free **Hugging Face Space** using Gradio:
create a Space, push your `app.py`, then paste its address into the project file:
```md
demo: https://<your-hf-username>-<space-name>.hf.space
```

### Show a demo GIF or video on a project
Put the file in `public/projects/<project-name>/` and add to the project's `.md`:
```md
preview:
  file: /projects/thesis/demo.gif
  caption: One sentence on what the viewer is watching.
```
It appears at the top of the page. **Tip:** GIFs are often 10–50 MB. Converting to MP4 gives the same
silent looping playback at a fraction of the size, so the page loads faster:
```bash
ffmpeg -i demo.gif -movflags +faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" demo.mp4
```
then use `file: /projects/thesis/demo.mp4`. (GitHub refuses files over 100 MB.)

### Add a poster, slides or other documents to a project
Put the files in `public/projects/<project-name>/` and list them in the project's `.md`:
```md
documents:
  - title: Poster
    file: /projects/thesis/poster.pdf
  - title: Presentation slides
    file: /projects/thesis/slides.pdf
notice: The full thesis will be available after examination.
```
PDFs open in a viewer; `.png`/`.jpg` images are shown directly. `notice:` adds a highlighted line at the top.
Your thesis page is `src/content/projects/thesis.md`; it stays hidden until you change `draft: true` to `draft: false`.

> ⚠️ `draft: true` hides the *page*, not files. **Everything in `public/` is published and downloadable**,
> even if no page links to it. Keep files that aren't cleared for release (e.g. the thesis PDF during
> marking) outside this project folder until you're ready.

### Replace your CV and transcript
Overwrite `public/files/cv.pdf` and `public/files/transcript.pdf`, keeping the names.

### Images in posts
Put images in `public/images/` and write `![What the plot shows](/images/plot.png)`.
If your `BASE` is not `/`, include it: `![...](/website/images/plot.png)`.

---

## If something breaks

- **The terminal shows a red error after you save** – it names the file and the field.
  Usually a missing field in the front matter, or a `topic:` that isn't one of the four ids.
- **The Actions run shows a red cross** – click it, open the failed step, and read the
  last lines. Run `npm run build` locally to see the same error.
- **The site works locally but has no styling online** – `SITE`/`BASE` in
  `astro.config.mjs` don't match your repository name.
