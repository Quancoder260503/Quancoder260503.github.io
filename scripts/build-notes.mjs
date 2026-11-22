// Compiles every LaTeX note in notes-src/<name>/main.tex into
//   public/notes/build/<name>.pdf
// Then scripts/split_notes.py cuts it into one PDF per chapter.
//
//   npm run notes            build notes that changed since the last build
//   npm run notes -- --all   rebuild everything
//
// Needs a TeX distribution with latexmk (TeX Live, MacTeX or MiKTeX).
// On GitHub this runs automatically before the site is built.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'notes-src');
const outDir = join(root, 'public', 'notes', 'build');
const forceAll = process.argv.includes('--all');

// Loaded into every note without touching your .tex files:
//  - makes sure the PDF has bookmarks (via hyperref): that's how the website finds chapters;
//  - in article-style notes (no \chapter), starts each \section on a new page, so every
//    chapter's PDF begins cleanly at its own heading.
const PRETEX = String.raw`\AddToHook{begindocument/before}{\IfPackageLoadedTF{hyperref}{}{\RequirePackage[hidelinks]{hyperref}}\ifdefined\chapter\else\AddToHook{cmd/section/before}{\clearpage}\fi}`;

// Newest modification time of any file inside a folder (recursively).
function newest(path) {
  const s = statSync(path);
  if (!s.isDirectory()) return s.mtimeMs;
  return Math.max(0, ...readdirSync(path).filter((f) => !f.startsWith('.') && f !== 'out').map((f) => newest(join(path, f))));
}

mkdirSync(outDir, { recursive: true });
const shared = readdirSync(srcDir).filter((f) => statSync(join(srcDir, f)).isFile()).map((f) => join(srcDir, f));
const sharedTime = Math.max(0, ...shared.map(newest));

const notes = readdirSync(srcDir).filter((d) => existsSync(join(srcDir, d, 'main.tex')));
if (notes.length === 0) console.log('No notes found in notes-src/ (each note needs its own folder with a main.tex).');

let failed = [];
for (const name of notes) {
  const dir = join(srcDir, name);
  const target = join(outDir, `${name}.pdf`);
  const upToDate = existsSync(target) && statSync(target).mtimeMs > Math.max(newest(dir), sharedTime);
  if (upToDate && !forceAll) { console.log(`✓ ${name} (unchanged)`); continue; }

  console.log(`… compiling ${name}`);
  try {
    execFileSync('latexmk', [...(forceAll ? ['-g'] : []), '-pdf', `-usepretex=${PRETEX}`, '-interaction=nonstopmode', '-halt-on-error', '-file-line-error', '-outdir=out', 'main.tex'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    copyFileSync(join(dir, 'out', 'main.pdf'), target);
    console.log(`✓ ${name} → public/notes/build/${name}.pdf`);
  } catch (err) {
    failed.push(name);
    const log = String(err.stdout ?? '').split('\n');
    const errors = log.filter((l) => /:\d+: |^! /.test(l)).slice(0, 8);
    console.error(`✗ ${name} failed to compile. First errors:\n  ${errors.join('\n  ') || 'see notes-src/' + name + '/out/main.log'}`);
  }
}

if (failed.length) {
  console.error(`\n${failed.length} note(s) failed: ${failed.join(', ')}`);
  process.exit(1);
}
