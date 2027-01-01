// Live preview for writing notes: `npm run dev:notes`
//
// Starts the website on http://localhost:4321 and watches notes-src/. Whenever you save a
// .tex file, that set of notes is converted again and the open page in the browser reloads.
// Stop it with Ctrl+C.
//
// The web page is not the PDF: pandoc reads most of LaTeX but not all of it. To see the
// typeset PDF while you write, run `latexmk -pdf -pvc main.tex` in the notes folder as well.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'notes-src');
const convertScript = join(root, 'scripts', 'convert-notes.mjs');

// ── the website itself ──────────────────────────────────────────────────────
// In some terminals Astro starts the server in the background and returns straight away;
// the watcher keeps running either way, and Ctrl+C stops both.
const astro = spawn('npx', ['astro', 'dev'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' });
let astroRunning = true;
astro.on('exit', (code) => {
  astroRunning = false;
  if (code) process.exit(code); // the server failed to start
});
const stop = () => {
  if (astroRunning) astro.kill('SIGINT');
  else spawnSync('npx', ['astro', 'dev', 'stop'], { cwd: root, stdio: 'ignore', shell: process.platform === 'win32' });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

// ── re-convert a set of notes after its files change ────────────────────────
// Saving often fires several events in a row, so wait until the files have been quiet for a moment.
const pending = new Set();
let timer;
let running = false;

function convertPending() {
  if (running || pending.size === 0) return;
  const names = [...pending];
  pending.clear();
  running = true;
  console.log(`\n↻ converting ${names.join(', ')} …`);
  const job = spawn(process.execPath, [convertScript, ...names], { cwd: root, stdio: 'inherit' });
  job.on('exit', () => {
    running = false;
    convertPending(); // files saved while this one ran
  });
}

if (!existsSync(srcDir)) {
  console.warn('! notes-src/ not found, so there is nothing to watch.');
} else {
  watch(srcDir, { recursive: true }, (_event, file) => {
    if (!file) return;
    // Ignore LaTeX's own output files (.aux, .log, .pdf, …) so a PDF build doesn't trigger a convert.
    if (!/\.(tex|bib|sty|cls|png|jpe?g|pdf|svg)$/i.test(file) || /\.(aux|log|out|toc|fls|fdb_latexmk|synctex\.gz)$/i.test(file)) return;
    if (/(^|[\\/])main\.pdf$/i.test(file)) return;
    const name = file.split(/[\\/]/)[0] || file.split(sep)[0];
    if (!existsSync(join(srcDir, name, 'main.tex'))) return;
    pending.add(name);
    clearTimeout(timer);
    timer = setTimeout(convertPending, 300);
  });
  console.log('Watching notes-src/ for changes. Save a .tex file and the page reloads.');
}
