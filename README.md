# My personal website

Built with [Astro](https://astro.build) and hosted free on GitHub Pages.
You write Markdown files and drop in PDFs; Astro turns them into web pages.

---

## Where things live

```
src/site.config.ts      ← your name, bio, links, education, note topics. Start here.
notes-src/              ← your LaTeX notes: one folder per note + shared preamble.tex
src/content/notes/      ← one small .md file per note (title, topic, date)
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
npm run notes    # compiles your LaTeX notes into PDFs (needs a TeX installation)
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

### Add a LaTeX note (recommended)
Your `.tex` sources live in `notes-src/`, one folder per note, and GitHub compiles them for you.

1. Make a folder `notes-src/ddpm/` (lowercase, dashes, no spaces) and write `main.tex` in it.
   Start it like this so it picks up the shared packages and macros:
   ```latex
   \documentclass[11pt]{article}
   \input{../preamble}
   \begin{document}
   ...
   \end{document}
   ```
   Figures, `.bib` files etc. go in the same folder.
2. Create `src/content/notes/ddpm.md` with the **same name** as the folder:
   ```md
   ---
   title: Denoising diffusion probabilistic models
   topic: advanced-dl          # dl-basics | stat-ml | rl | advanced-dl
   subtopic: Diffusion
   description: The DDPM objective as a weighted sum of denoising losses.
   updated: 2026-11-22
   order: 4                    # position within the topic
   ---
   ```
   No `pdf:` line is needed. The site uses the compiled PDF.
3. To see it locally, run `npm run notes` (needs TeX Live / MacTeX / MiKTeX), then `npm run dev`.
   On GitHub you don't need TeX at all: just push.

Shared macros (`\R`, `\E`, `\score`, theorem environments…) live in `notes-src/preamble.tex`.
Change them once and every note picks it up.

If a note fails to compile, `npm run notes` (or the Actions log on GitHub) prints the file and
line, e.g. `main.tex:42: Undefined control sequence`.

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
