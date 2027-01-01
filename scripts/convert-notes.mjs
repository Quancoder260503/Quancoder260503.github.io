// Converts your LaTeX notes into web pages, one page per chapter.
//
//   notes-src/<name>/main.tex   →   generated/notes/<name>/…   (read by the website)
//                                    public/notes/<name>/media/… (figures)
//
// Chapters are the top-level headings: \chapter in a book/report, \section in an article.
// Maths is rendered with KaTeX here, at build time, so pages load fast.
// Put \viz{Name} in your LaTeX to show src/components/viz/Name.astro at that spot
// (add \providecommand{\viz}[1]{} to your preamble so LaTeX ignores it).
//
// Needs pandoc (https://pandoc.org — on a Mac: brew install pandoc).
//   npm run notes                   convert notes that changed
//   npm run notes -- --all          convert everything
//   npm run notes -- statml         convert only the named set(s)
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, extname, basename, dirname } from 'node:path';
import { fromHtml } from 'hast-util-from-html';
import { toHtml } from 'hast-util-to-html';
import { visit } from 'unist-util-visit';
import katex from 'katex';

const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'notes-src');
const outRoot = join(root, 'generated', 'notes');
const mediaRoot = join(root, 'public', 'notes');
const forceAll = process.argv.includes('--all');
const inCI = !!process.env.CI;

// ── pandoc available? ─────────────────────────────────────────────────────
try {
  execFileSync('pandoc', ['--version'], { stdio: 'ignore' });
} catch {
  const msg = 'pandoc is not installed, so LaTeX notes were not converted (on a Mac: brew install pandoc).';
  if (inCI) { console.error(`✗ ${msg}`); process.exit(1); }
  console.warn(`! ${msg} Using the last converted version, if any.`);
  process.exit(0);
}

const newest = (p) => {
  const s = statSync(p);
  if (!s.isDirectory()) return s.mtimeMs;
  return Math.max(0, ...readdirSync(p).filter((f) => !f.startsWith('.')).map((f) => newest(join(p, f))));
};
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '') || 'chapter';
const textOf = (node) => node.type === 'text' ? node.value : (node.children || []).map(textOf).join('');
const hasClass = (n, c) => n.type === 'element' && [].concat(n.properties?.className || []).includes(c);

// ── LaTeX tweaks applied to a temporary copy (your files are never changed) ──
// Find the argument of a command starting at the "{" at position i; returns [content, endIndex].
function braced(tex, i) {
  let depth = 0;
  for (let j = i; j < tex.length; j++) {
    if (tex[j] === '\\') { j++; continue; }
    if (tex[j] === '{') depth++;
    else if (tex[j] === '}' && --depth === 0) return [tex.slice(i + 1, j), j + 1];
  }
  return [tex.slice(i + 1), tex.length];
}

function replaceCommand(tex, name, fn) {
  const re = new RegExp(`\\\\${name}(?![A-Za-z])\\s*\\{`, 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(tex))) {
    const [arg, end] = braced(tex, m.index + m[0].length - 1);
    out += tex.slice(last, m.index) + fn(arg);
    last = re.lastIndex = end;
  }
  return out + tex.slice(last);
}

// Split the body of a maths environment into rows at its top-level \\ (not those inside braces
// or inside a nested \begin…\end such as a matrix). Returns [{ row, sep }], sep being the "\\" (with any [2pt]) after it.
function mathRows(body) {
  const rows = [];
  let depth = 0, start = 0;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '\\') {
      if (body.startsWith('\\begin{', i)) { depth++; i += 6; continue; }
      if (body.startsWith('\\end{', i)) { depth--; i += 4; continue; }
      if (body[i + 1] === '\\' && depth === 0) {
        const m = body.slice(i).match(/^\\\\(\s*\[[^\]]*\])?/);
        rows.push({ row: body.slice(start, i), sep: m[0] });
        i += m[0].length - 1;
        start = i + 1;
        continue;
      }
      i++; // skip the escaped character
    }
  }
  rows.push({ row: body.slice(start), sep: '' });
  return rows;
}

// pandoc turns every numbered environment into plain display maths (equation → \[…\], align → aligned),
// so before it runs, mark each line that LaTeX would number with \EQNUM. Lines with \nonumber,
// \notag or their own \tag are left alone, as are starred environments.
function markEquationNumbers(tex) {
  return tex.replace(/\\begin\{(equation|multline|align|gather|flalign|alignat)\}(\{[^}]*\})?([\s\S]*?)\\end\{\1\}/g, (_m, env, arg, body) => {
    const plain = (row) => !/\\(nonumber|notag|tag)\b/.test(row) && row.trim() !== '';
    if (env === 'equation' || env === 'multline') {
      return `\\begin{${env}}${arg || ''}${body}${plain(body) ? ' \\EQNUM ' : ''}\\end{${env}}`;
    }
    const rows = mathRows(body).map(({ row, sep }) => `${row}${plain(row) ? ' \\EQNUM ' : ''}${sep}`).join('');
    return `\\begin{${env}}${arg || ''}${rows}\\end{${env}}`;
  });
}

function prepareTex(tex, ctx) {
  tex = markEquationNumbers(tex);
  // Bibliography: \bibitem → numbered anchors, \cite → numbered links, the list → its own chapter.
  tex = tex
    .replace(/\\begin\{thebibliography\}\{[^}]*\}(\\small|\\footnotesize)?/g, `\n\n\\${ctx.top}*{References}\n\n`)
    .replace(/\\end\{thebibliography\}/g, '')
    .replace(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g, (_m, key) => `\n\n\\noindent\\hypertarget{bib-${key.trim()}}{[${ctx.cite(key.trim())}]} `)
    .replace(/\\cite[pt]?\*?(?:\[([^\]]*)\])?\{([^}]+)\}/g, (_m, note, keys) => {
      const links = keys.split(',').map((k) => `\\hyperlink{bib-${k.trim()}}{${ctx.cite(k.trim())}}`).join(', ');
      return `{[${links}${note ? `, ${note}` : ''}]}`;
    })
    .replace(/\\appendix\b/g, '\\appendix\n\nAPPENDIXMARK\n\n');
  // \part{Title}: groups the chapters that follow it.
  tex = replaceCommand(tex.replace(/\\part\*?(?:\[[^\]]*\])?\s*\{/g, '\\part{'), 'part', (arg) => `\n\nPARTMARK${arg.trim()}ENDPART\n\n`);
  // \planned{...}: a visible note for sections that aren't written yet.
  tex = replaceCommand(tex, 'planned', (arg) => `\n\n\\begin{quote}\\textit{Planned section.} ${arg}\\end{quote}\n\n`);
  return tex
    // visualisation markers
    .replace(/\\viz\{([A-Za-z0-9_-]+)\}/g, '\n\nVIZMARK$1ENDVIZ\n\n')
    // \maybefigure{file}{width}: pandoc can't evaluate \IfFileExists, so treat it as a plain image
    .replace(/\\newcommand\{\\maybefigure\}(?:\[\d\])?\{%?[\s\S]*?\n\s*\{\\fbox[^\n]*\n/, '')
    .replace(/\\maybefigure\{([^{}]+)\}\{([^{}]+)\}/g, '\\includegraphics[width=$2]{$1}')
    // algorithmic: keep one step per line and show the control words
    .replace(/\\(State|Statex)\b/g, '\n\n')
    .replace(/\\Require\b/g, '\n\n\\textbf{Input:} ')
    .replace(/\\Ensure\b/g, '\n\n\\textbf{Output:} ')
    .replace(/\\Return\b/g, '\n\n\\textbf{return} ')
    .replace(/\\While\{((?:[^{}]|\{[^{}]*\})*)\}/g, '\n\n\\textbf{while} $1 \\textbf{do}\n\n')
    .replace(/\\For\{((?:[^{}]|\{[^{}]*\})*)\}/g, '\n\n\\textbf{for} $1 \\textbf{do}\n\n')
    .replace(/\\ForAll\{((?:[^{}]|\{[^{}]*\})*)\}/g, '\n\n\\textbf{for all} $1 \\textbf{do}\n\n')
    .replace(/\\If\{((?:[^{}]|\{[^{}]*\})*)\}/g, '\n\n\\textbf{if} $1 \\textbf{then}\n\n')
    .replace(/\\ElsIf\{((?:[^{}]|\{[^{}]*\})*)\}/g, '\n\n\\textbf{else if} $1 \\textbf{then}\n\n')
    .replace(/\\Else\b/g, '\n\n\\textbf{else}\n\n')
    .replace(/\\End(While|For|If)\b/g, (_m, w) => `\n\n\\textbf{end ${w.toLowerCase()}}\n\n`)
    .replace(/\\Comment\{((?:[^{}]|\{[^{}]*\})*)\}/g, ' \\emph{($1)}');
}

function copyPrepared(from, to, warnings) {
  cpSync(from, to, { recursive: true, filter: (p) => !/[/\\](out|\.git)$/.test(p) });
  const files = [];
  const walk = (d) => readdirSync(d).sort().forEach((f) => {
    const p = join(d, f);
    if (statSync(p).isDirectory()) return walk(p);
    // The copy keeps the source's permissions; make it writable so read-only originals still convert.
    chmodSync(p, 0o644);
    if (p.endsWith('.tex')) files.push(p);
  });
  walk(to);
  // Number the references in the order they are listed.
  const keys = [];
  for (const p of files) for (const m of readFileSync(p, 'utf-8').matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g)) keys.push(m[1].trim());
  const main = readFileSync(join(to, 'main.tex'), 'utf-8');
  const ctx = {
    top: /\\documentclass(\[[^\]]*\])?\{(report|book)\}/.test(main) ? 'chapter' : 'section',
    cite: (k) => {
      const i = keys.indexOf(k);
      if (i < 0) { warnings.push(`\\cite{${k}} has no matching \\bibitem`); return '?'; }
      return i + 1;
    },
  };
  for (const p of files) writeFileSync(p, prepareTex(readFileSync(p, 'utf-8'), ctx));
}

function renderMath(tex, display, warnings) {
  // LaTeX accepts \tilde\bx (one token), but after macro expansion KaTeX sees \tilde\mathbf{x}: add the braces back.
  tex = tex.replace(/\\begin\{([pbBvV]?)smallmatrix\}([\s\S]*?)\\end\{\1smallmatrix\}/g, (_m, k, body) => {
    const d = { p: ['(', ')'], b: ['[', ']'], B: ['\\{', '\\}'], v: ['|', '|'], V: ['\\|', '\\|'] }[k];
    return d ? `\\left${d[0]}\\begin{smallmatrix}${body}\\end{smallmatrix}\\right${d[1]}` : _m;
  });
  tex = tex.replace(/\\(tilde|hat|bar|dot|ddot|vec|check|breve|acute|grave|widetilde|widehat|overline|underline|mathring)\s*\\(mathbf|mathrm|mathcal|mathbb|mathsf|mathit|boldsymbol|bm)\s*(\{[^{}]*\}|\\[A-Za-z]+|[A-Za-z0-9])/g, '\\$1{\\$2$3}');
  // \qedhere puts the proof's end mark inside the maths in LaTeX; KaTeX doesn't know it, and pandoc already adds the mark.
  tex = tex.replace(/\\qedhere\b/g, '');
  const html = katex.renderToString(tex, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false, output: 'html' });
  if (html.includes('katex-error')) warnings.push(`maths KaTeX can't render: ${tex.slice(0, 80)}`);
  return html;
}

function convert(name) {
  // Notes marked `draft: true` are only built on your computer, never on the deploy server,
  // so their figures don't end up online before you publish them.
  const page = join(root, 'src', 'content', 'notes', `${name}.md`);
  if (inCI && existsSync(page) && /^draft:\s*true\b/m.test(readFileSync(page, 'utf-8').split(/^---$/m)[1] || '')) {
    rmSync(join(mediaRoot, name), { recursive: true, force: true });
    rmSync(join(outRoot, name), { recursive: true, force: true });
    console.log(`- ${name}: draft, skipped`);
    return true;
  }
  const dir = join(srcDir, name);
  const outDir = join(outRoot, name);
  const indexFile = join(outDir, 'index.json');
  if (!forceAll && existsSync(indexFile) && statSync(indexFile).mtimeMs > Math.max(newest(dir), statSync(import.meta.filename).mtimeMs)) {
    console.log(`✓ ${name} (unchanged)`);
    return true;
  }

  const work = join(tmpdir(), 'notes-convert', name);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(dirname(work), { recursive: true });
  const warnings = [];
  copyPrepared(dir, work, warnings);

  let html;
  try {
    html = execFileSync('pandoc', ['main.tex', '-f', 'latex', '-t', 'html5', '--section-divs', '--number-sections', '--mathjax', '--wrap=none'],
      { cwd: work, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  } catch (err) {
    console.error(`✗ ${name}: pandoc could not read main.tex\n  ${String(err.stderr || err.message).split('\n').slice(0, 5).join('\n  ')}`);
    return false;
  }

  const tree = fromHtml(html, { fragment: true });
  const mediaDir = join(mediaRoot, name, 'media');
  rmSync(mediaDir, { recursive: true, force: true });
  mkdirSync(mediaDir, { recursive: true });

  // Equations: number them like amsmath ("(3.2)" within chapters of a book or report, or with
  // \numberwithin{equation}{section}; "(7)" otherwise), give each \label an anchor, and remember
  // the numbers so \eqref and \ref can show them.
  const eqNumbers = new Map(); // label → "3.2"
  {
    const mainTex = readFileSync(join(dir, 'main.tex'), 'utf-8');
    const byChapter = /\\documentclass(\[[^\]]*\])?\{(report|book)\}/.test(mainTex) || /\\numberwithin\{equation\}\{(section|chapter)\}/.test(mainTex);
    let overall = 0;
    // The chapters, and where the appendices start (the chapter after the one holding \appendix).
    const chapterSecs = tree.children.filter((n) => n.type === 'element' && n.tagName === 'section' && hasClass(n, 'level1'));
    let appendixFrom = chapterSecs.length;
    chapterSecs.forEach((sec, i) => visit(sec, 'element', (n) => {
      if (n.tagName === 'p' && textOf(n).trim() === 'APPENDIXMARK') appendixFrom = Math.min(appendixFrom, i + 1);
    }));
    chapterSecs.forEach((sec, i) => {
      const h1 = sec.children.find((n) => n.type === 'element' && n.tagName === 'h1');
      const numSpan = h1?.children.find((c) => hasClass(c, 'header-section-number'));
      const chapterNo = i >= appendixFrom ? String.fromCharCode(65 + i - appendixFrom) : numSpan ? textOf(numSpan).trim() : '';
      let count = 0;
      const anchors = [];
      visit(sec, 'element', (node, idx, parent) => {
        if (!(node.tagName === 'span' && hasClass(node, 'math') && hasClass(node, 'display'))) return;
        const raw = textOf(node);
        if (!/\\EQNUM|\\label|\\tag/.test(raw)) return 'skip';
        let inner = raw.replace(/^\\\[/, '').replace(/\\\]$/, '');
        const env = inner.match(/^\s*\\begin\{(aligned|gathered|alignedat|split)\}(\{[^}]*\})?/);
        let head = '', tail = '';
        if (env) {
          const end = inner.lastIndexOf(`\\end{${env[1]}}`);
          head = inner.slice(0, env[0].length); tail = inner.slice(end); inner = inner.slice(env[0].length, end);
        }
        const labels = [];
        let tagged = false;
        const rows = (env ? mathRows(inner) : [{ row: inner, sep: '' }]).map(({ row, sep }) => {
          const numbered = /\\EQNUM\b/.test(row);
          const own = row.match(/\\tag\*?\{([^}]*)\}/);
          const ids = [...row.matchAll(/\\label\{([^}]*)\}/g)].map((m) => m[1].trim());
          row = row.replace(/\\EQNUM\b/g, '').replace(/\\label\{[^}]*\}/g, '').replace(/\\(nonumber|notag)\b/g, '');
          let num = own ? own[1] : '';
          if (!own && numbered) {
            count++; overall++;
            num = byChapter && chapterNo ? `${chapterNo}.${count}` : String(overall);
            row = `${row} \\tag{${num}}`;
          }
          if (num) tagged = true;
          for (const id of ids) { labels.push(id); if (num) eqNumbers.set(id, num); }
          return row + sep;
        }).join('');
        // KaTeX numbers lines only in align*/gather*, not in aligned/gathered.
        if (env && tagged) {
          const to = { aligned: 'align*', gathered: 'gather*', alignedat: 'alignat*', split: 'align*' }[env[1]];
          head = head.replace(`\\begin{${env[1]}}`, `\\begin{${to}}`);
          tail = tail.replace(`\\end{${env[1]}}`, `\\end{${to}}`);
        }
        node.children = [{ type: 'text', value: `\\[${head}${rows}${tail}\\]` }];
        if (labels.length) {
          node.properties.id = labels[0];
          for (const id of labels.slice(1)) anchors.push([parent, node, id]);
        }
        return 'skip';
      });
      // Extra labels in a multi-line equation get an empty anchor just before it.
      for (const [parent, node, id] of anchors) {
        parent.children.splice(parent.children.indexOf(node), 0, { type: 'element', tagName: 'span', properties: { id, className: ['eq-anchor'] }, children: [] });
      }
    });
  }

  // Maths → KaTeX, images → copied into public/, widths capped at 100%.
  visit(tree, 'element', (node) => {
    if (node.tagName === 'span' && hasClass(node, 'math')) {
      const raw = textOf(node);
      const display = hasClass(node, 'display');
      const tex = raw.replace(/^\\[([]/, '').replace(/\\[)\]]$/, '');
      node.children = [{ type: 'raw', value: renderMath(tex, display, warnings) }];
      node.data = { ...node.data, texLength: tex.replace(/\s+/g, '').length }; // for the reading time
      return 'skip';
    }
    if (node.tagName === 'div' && hasClass(node, 'proof')) {
      // Wrap pandoc's end-of-proof mark so the stylesheet can push it to the right margin.
      const last = [...node.children].reverse().find((c) => c.type === 'element');
      const tail = last?.tagName === 'p' ? last.children[last.children.length - 1] : null;
      if (tail?.type === 'text' && /\s*◻\s*$/.test(tail.value)) {
        tail.value = tail.value.replace(/\s*◻\s*$/, '');
        last.children.push({ type: 'element', tagName: 'span', properties: { className: ['qed'], ariaLabel: 'End of proof' }, children: [{ type: 'text', value: '◻' }] });
      }
    }
    if (node.tagName === 'img') {
      const src = String(node.properties.src || '');
      if (!/^https?:/.test(src)) {
        const candidates = [src, `${src}.png`, `${src}.jpg`, `${src}.jpeg`, join('figures', src), join('figures', `${src}.png`)];
        const found = candidates.map((c) => join(work, c)).find((p) => existsSync(p) && statSync(p).isFile());
        if (found) {
          const file = basename(found).replace(/\s+/g, '-');
          copyFileSync(found, join(mediaDir, file));
          node.properties.src = `%BASE%/notes/${name}/media/${file}`;
          if (extname(file).toLowerCase() === '.pdf') warnings.push(`figure ${file} is a PDF; browsers can't show it inline (export it as PNG or SVG)`);
        } else {
          warnings.push(`figure not found: ${src} (put it next to main.tex)`);
          node.tagName = 'span';
          node.properties = { className: ['figure-missing'] };
          node.children = [{ type: 'text', value: `Figure ${src} is missing.` }];
          return 'skip';
        }
      }
      node.properties.loading = 'lazy';
      const style = String(node.properties.style || '');
      const w = style.match(/width:\s*([\d.]+)%/);
      node.properties.style = w ? `width:${Math.min(100, parseFloat(w[1]))}%` : undefined;
    }
  });

  // Top-level sections become chapters.
  const sections = tree.children.filter((n) => n.type === 'element' && n.tagName === 'section' && hasClass(n, 'level1'));
  if (sections.length === 0) warnings.push('no \\section or \\chapter found, so the notes have no chapters');

  // \part markers: each chapter belongs to the most recent part before it.
  const partOf = new Map();
  {
    let current = '';
    const markerOf = (n) => (n.type === 'element' && n.tagName === 'p' ? textOf(n).trim().match(/^PARTMARK([\s\S]*)ENDPART$/) : null);
    for (let i = 0; i < tree.children.length; i++) {
      const n = tree.children[i];
      const m = markerOf(n);
      if (m) { current = m[1].trim(); tree.children.splice(i--, 1); continue; }
      if (sections.includes(n)) {
        partOf.set(n, current);
        const found = [];
        visit(n, 'element', (c, idx, parent) => { if (markerOf(c)) found.push([c, parent]); });
        for (const [c, parent] of found) { parent.children.splice(parent.children.indexOf(c), 1); current = markerOf(c)[1].trim(); }
      }
    }
  }

  // \appendix: the chapters after the marker are lettered A, B, C, …
  let firstAppendix = sections.length;
  sections.forEach((sec, i) => {
    const found = [];
    visit(sec, 'element', (n, idx, parent) => { if (n.tagName === 'p' && textOf(n).trim() === 'APPENDIXMARK') found.push([n, parent]); });
    for (const [n, parent] of found) { parent.children.splice(parent.children.indexOf(n), 1); firstAppendix = Math.min(firstAppendix, i + 1); }
  });
  tree.children = tree.children.filter((n) => !(n.type === 'element' && n.tagName === 'p' && textOf(n).trim() === 'APPENDIXMARK'));

  // First pass: names, numbers and the ids each chapter owns.
  const used = new Set();
  const kinds = ['theorem', 'lemma', 'proposition', 'corollary', 'definition', 'assumption', 'example', 'algorithm', 'technique', 'remark'];
  const owner = new Map(); // id → { slug, kind, chapter }
  const info = sections.map((sec, i) => {
    const heading = sec.children.find((n) => n.type === 'element' && n.tagName === 'h1');
    const numberSpan = heading?.children.find((n) => hasClass(n, 'header-section-number'));
    let number = sec.properties.dataNumber != null ? String(sec.properties.dataNumber) : '';
    const appendix = i >= firstAppendix && number !== '';
    const letter = appendix ? String.fromCharCode(65 + sections.slice(firstAppendix, i).filter((x) => x.properties.dataNumber != null).length) : '';
    const titleNodes = (heading?.children || []).filter((n) => n !== numberSpan);
    const title = titleNodes.map(textOf).join('').trim();
    let slug = slugify(title), k = 2;
    while (used.has(slug)) slug = `${slugify(title)}-${k++}`;
    used.add(slug);
    const ch = { sec, heading, numberSpan, number, appendix, letter, title, titleNodes, slug, part: appendix ? 'Appendices' : number === '' ? '' : partOf.get(sec) || '' };
    visit(sec, 'element', (n) => {
      const id = n.properties?.id;
      if (!id) return;
      let kind = '';
      if (n === sec) kind = appendix ? 'Appendix' : ctxKind(sec);
      else if (n.tagName === 'section') kind = 'Section';
      else if (n.tagName === 'figure') kind = 'Figure';
      else if (hasClass(n, 'math') || hasClass(n, 'eq-anchor')) kind = 'Equation';
      else if (n.tagName === 'div') { const c = kinds.find((x) => hasClass(n, x)); if (c) kind = c[0].toUpperCase() + c.slice(1); }
      owner.set(String(id), { slug, kind, ch });
    });
    return ch;
  });
  function ctxKind() { return /\\documentclass(\[[^\]]*\])?\{(report|book)\}/.test(readFileSync(join(dir, 'main.tex'), 'utf-8')) ? 'Chapter' : 'Section'; }

  // pandoc numbers theorems straight through the document even when the LaTeX says
  // \newtheorem{theorem}{Theorem}[section]; restart the count in each top-level section ("Theorem 7.3").
  const renumbered = new Map(); // id → new number
  {
    const mainTex = readFileSync(join(dir, 'main.tex'), 'utf-8');
    const perSection = [...mainTex.matchAll(/\\newtheorem\{(\w+)\}\{[^}]*\}\[section\]/g)].map((m) => m[1]);
    if (perSection.length && !/\\documentclass(\[[^\]]*\])?\{(report|book)\}/.test(mainTex)) {
      const counters = new Map(); // env → counter name
      for (const env of perSection) counters.set(env, env);
      for (const m of mainTex.matchAll(/\\newtheorem\{(\w+)\}\[(\w+)\]\{/g)) if (counters.has(m[2])) counters.set(m[1], counters.get(m[2]));
      for (const ch of info) {
        if (!ch.number) continue;
        const count = new Map();
        visit(ch.sec, 'element', (n) => {
          if (n.tagName !== 'div') return;
          const env = [...counters.keys()].find((e) => hasClass(n, e));
          if (!env) return;
          const strong = n.children.find((c) => c.type === 'element' && c.tagName === 'p')?.children.find((c) => c.type === 'element' && c.tagName === 'strong');
          const t = strong?.children.find((c) => c.type === 'text');
          if (!t || !/\s\d+$/.test(t.value)) return;
          const key = counters.get(env);
          count.set(key, (count.get(key) || 0) + 1);
          const num = `${ch.number}.${count.get(key)}`;
          t.value = t.value.replace(/\d+$/, num);
          if (n.properties.id) renumbered.set(String(n.properties.id), num);
        });
      }
    }
  }

  // Appendix numbers: "14.2" → "A.2" in headings, theorem labels and references.
  const reletter = (text, ch) => (ch.appendix ? text.replace(new RegExp(`(^|\\s)${ch.number}(?=\\.|$|\\s)`), `$1${ch.letter}`) : text);
  for (const ch of info.filter((c) => c.appendix)) {
    visit(ch.sec, 'element', (n) => {
      if (hasClass(n, 'header-section-number') || n.tagName === 'strong') {
        const t = n.children.find((c) => c.type === 'text');
        if (t) t.value = reletter(t.value, ch);
      }
    });
  }

  // References: name them like cleveref ("Proposition 2.8"), and point links at the right chapter page.
  for (const ch of info) {
    visit(ch.sec, 'element', (n, index, parent) => {
      if (n.tagName !== 'a') return;
      const href = String(n.properties.href || '');
      if (!href.startsWith('#')) return;
      const target = owner.get(decodeURIComponent(href.slice(1)));
      if (!target) return;
      if (n.properties.dataReferenceType) {
        const t = n.children.find((c) => c.type === 'text');
        if (t) {
          const id = decodeURIComponent(href.slice(1));
          if (eqNumbers.has(id)) t.value = n.properties.dataReferenceType === 'eqref' ? `(${eqNumbers.get(id)})` : eqNumbers.get(id);
          else if (renumbered.has(id)) t.value = renumbered.get(id);
          t.value = reletter(t.value, target.ch);
          const before = parent && index > 0 ? parent.children[index - 1] : null;
          const prevText = before?.type === 'text' ? before.value : '';
          if (target.kind && !new RegExp(`${target.kind}s?[\\s\\u00a0~]*$`, 'i').test(prevText) && /^[A-Z0-9]/.test(t.value)) t.value = `${target.kind} ${t.value}`;
        }
      }
      if (target.slug !== ch.slug) n.properties.href = `%BASE%/notes/${name}/${target.slug}/${href}`;
    });
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const chapters = info.map((ch) => {
    const { sec, heading, slug, title } = ch;
    const number = ch.appendix ? ch.letter : ch.number;
    const titleHtml = toHtml({ type: 'root', children: ch.titleNodes }, { allowDangerousHtml: true }).trim();
    const body = sec.children.filter((n) => n !== heading);
    const empty = !body.some((n) => n.type === 'element' || (n.type === 'text' && n.value.trim()));

    const toc = [];
    // Give headings the id of their section so the table of contents can link to them.
    visit({ type: 'root', children: body }, 'element', (n) => {
      if (n.tagName === 'section') {
        const h = n.children.find((c) => c.type === 'element' && /^h[2-6]$/.test(c.tagName));
        if (h) { h.properties.id = n.properties.id; delete n.properties.id; }
      }
    });
    visit({ type: 'root', children: body }, 'element', (n) => {
      if (/^h[23]$/.test(n.tagName)) {
        const s = n.children.find((c) => hasClass(c, 'header-section-number'));
        toc.push({ level: Number(n.tagName[1]), number: s ? textOf(s) : '', title: n.children.filter((c) => c !== s).map(textOf).join('').trim(), id: n.properties.id });
      }
    });

    // Split the body at \viz markers.
    const segments = [];
    let current = [];
    const flush = () => { if (current.length) segments.push({ html: toHtml({ type: 'root', children: current }, { allowDangerousHtml: true }) }); current = []; };
    body.forEach((n) => {
      const t = n.type === 'element' && n.tagName === 'p' ? textOf(n).trim() : '';
      const m = t.match(/^VIZMARK([A-Za-z0-9_-]+)ENDVIZ$/);
      if (m) { flush(); segments.push({ viz: m[1] }); }
      else current.push(n);
    });
    flush();

    // Reading time: prose at 200 words a minute, plus maths, which is skipped by the word count but
    // takes longer to read. A formula counts as one word per 4 characters of its LaTeX source.
    const words = textOf({ type: 'root', children: body }).split(/\s+/).filter(Boolean).length;
    let texChars = 0;
    visit({ type: 'root', children: body }, 'element', (n) => { if (n.data?.texLength) texChars += n.data.texLength; });
    const minutes = Math.max(1, Math.round((words + texChars / 4) / 200));
    const chapter = { number, appendix: ch.appendix, part: ch.part, title, titleHtml, slug, empty, minutes, toc, segments };
    writeFileSync(join(outDir, `${slug}.json`), JSON.stringify(chapter));
    return { number, appendix: ch.appendix, part: ch.part, title, titleHtml, slug, empty, minutes: chapter.minutes };
  });

  writeFileSync(indexFile, JSON.stringify({ chapters, warnings }, null, 2));
  const empties = chapters.filter((c) => c.empty).length;
  console.log(`✓ ${name}: ${chapters.length} chapters${empties ? ` (${empties} not written yet)` : ''}`);
  const unique = [...new Set(warnings)];
  unique.slice(0, 12).forEach((w) => console.log(`  ! ${w}`));
  if (unique.length > 12) console.log(`  ! …and ${unique.length - 12} more (see generated/notes/${name}/index.json)`);
  return true;
}

if (!existsSync(srcDir)) process.exit(0);
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const names = readdirSync(srcDir)
  .filter((d) => existsSync(join(srcDir, d, 'main.tex')))
  .filter((d) => only.length === 0 || only.includes(d));
const failed = names.filter((n) => !convert(n));
if (failed.length) {
  console.error(`\n${failed.length} set(s) of notes failed: ${failed.join(', ')}`);
  process.exit(1);
}
