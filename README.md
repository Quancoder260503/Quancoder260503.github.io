# My personal website

Built with [Astro](https://astro.build) and hosted free on GitHub Pages.
You write LaTeX notes and Markdown posts; the site turns them into web pages.

---

## Where things live

```
src/site.config.ts      ← your name, bio, links, education, note topics. Start here.
notes-src/              ← your LaTeX notes: one folder per set (main.tex + chapters/ + figures)
src/content/notes/      ← one small .md file per set of notes (title, topic, sources)
src/content/chapters/   ← optional extra material for individual chapters (.mdx), for later
src/components/viz/     ← interactive visualisations, placed in LaTeX with \viz{Name}
scripts/convert-notes.mjs ← turns the LaTeX into web pages (runs automatically)
src/content/blog/       ← blog posts, written in Markdown (math with $...$ works)
src/content/projects/   ← one .md file per project (add `demo:` for a live model)
public/files/           ← cv.pdf and transcript.pdf
public/images/          ← pictures used in posts (create the folder when needed)

src/pages/              ← page layouts (you rarely need to touch these)
src/components/         ← reusable parts: PDF viewer (CV, posters), demo frame, home animation
src/styles/global.css   ← colours and fonts
astro.config.mjs        ← GitHub Pages address settings
.github/workflows/      ← the robot that publishes the site when you push
```

---

## One-time setup on your computer

1. Install **Node.js 22 (LTS)** from https://nodejs.org
2. Install **pandoc** (it reads your LaTeX): macOS `brew install pandoc`, or the installer from https://pandoc.org/installing.html
3. Install **Git** from https://git-scm.com (macOS: run `xcode-select --install`)
4. Install **VS Code** from https://code.visualstudio.com (optional but recommended),
   then add the "Astro" extension.

Open a terminal in this folder and run:

```bash
npm install      # downloads the libraries (once, or after package.json changes)
npm run dev      # converts your LaTeX notes, then starts a preview at http://localhost:4321
```

Leave `npm run dev` running. Every time you save a Markdown file, the browser page refreshes.
After editing LaTeX, run `npm run notes` in a second terminal to convert it again (only changed sets are redone).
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


### Add a background image to the top of the pages

1. Put the image in `public/images/headers/`, e.g. `public/images/headers/default.jpg`. A wide landscape image works best (about 2400 × 900 pixels; under 500 KB keeps pages fast).
2. In `src/site.config.ts`, find `headerImages` and set `default: '/images/headers/default.jpg'`. That puts it on every page.
3. To use a different image for one section, fill in that section's line (`home`, `notes`, `projects`, `blog`, `about`, `other`).
4. If the titles are hard to read over the image, raise `veil` (closer to 1 = paler image); for a quiet image you can lower it.
### How notes are organised
**Topic** (set in `src/site.config.ts`) → **set of notes** (one LaTeX project) → **parts** → **chapters**.
Your LaTeX stays the master copy; the site converts it to web pages (maths, theorems, figures,
code listings, references) every time it is built. There is no PDF on the site.

- Every `\chapter` (report/book) or top-level `\section` (article) becomes its own page.
- `\part{Score matching}` in `main.tex` groups the chapters that follow it.
- Each chapter lives in its own file, `chapters/NN_name.tex`, pulled in by `\input` in `main.tex`.
  **The order of the `\input` lines is the order on the website.**
- `\cref`, `\cite` and the `thebibliography` list become links; references get their own page.
- `\appendix` makes the following chapters A, B, C.
- `\planned{...}` shows a dashed "Planned section" box.
- Notes marked `draft: true` in their `.md` file show up only on your computer, never online.

### Add a chapter
1. Create `notes-src/<set>/chapters/NN_short_name.tex` starting with `\chapter{Title}`
   (all sets now use the report class, like statml).
2. Add `\input{chapters/NN_short_name}` to `main.tex` under the right `\part`.
3. Put its figures in the set's `figures/` folder and its scripts in `code/`. A missing figure shows as a dashed
   box saying which file is missing.

### Add a set of LaTeX notes
1. Put the LaTeX project in `notes-src/<name>/` with `main.tex` at the top. Use lowercase and dashes in `<name>`.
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
   Anything you write below the second `---` appears on the set's overview page.
3. Preview: `npm run notes`, then `npm run dev`. On GitHub you don't need pandoc: just push.

### Add a visualisation or experiment to a chapter (later)
Write `\viz{GaussianProcessPrior}` in the LaTeX where it should appear, and add
`\providecommand{\viz}[1]{}` to the preamble so LaTeX itself ignores it. The site then shows
`src/components/viz/GaussianProcessPrior.astro` at that spot; copy that file as a template
(HTML + a `<script>` drawing on a `<canvas>`).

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

- **A chapter shows red maths or "Figure … is missing"** – `npm run notes` lists every problem
  with the file name; fix it in the LaTeX.
- **The terminal shows a red error after you save** – it names the file and the field.
  Usually a missing field in the front matter, or a `topic:` that isn't one of the four ids.
- **The Actions run shows a red cross** – click it, open the failed step, and read the
  last lines. Run `npm run build` locally to see the same error.
- **The site works locally but has no styling online** – `SITE`/`BASE` in
  `astro.config.mjs` don't match your repository name.
