// Loads optional hand/AI-written articles from content/ (written by Codex, reviewed by Claude):
//   content/cities/<province>/<city>.md   e.g. content/cities/punjab/lahore.md
//   content/provinces/<province>.md
// Tiny Markdown subset: ## / ### headings, paragraphs, "- " lists, **bold**.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export function markdownToHtml(md: string): string {
  const out: string[] = [];
  let list: string[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`);
    if (list.length) out.push(`<ul>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`);
    para = []; list = [];
  };
  for (const raw of md.replace(/^---[\s\S]*?---\s*/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith('# ')) { flush(); continue; } // page already has an H1
    if (line.startsWith('### ')) { flush(); out.push(`<h3>${inline(line.slice(4))}</h3>`); continue; }
    if (line.startsWith('## ')) { flush(); out.push(`<h2>${inline(line.slice(3))}</h2>`); continue; }
    if (/^[-*] /.test(line)) { if (para.length) flush(); list.push(line.slice(2)); continue; }
    if (list.length) flush();
    para.push(line);
  }
  flush();
  return out.join('\n');
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
  });
}

/** key = "punjab/lahore" for cities, "punjab" for provinces. Loaded once at startup. */
export function loadArticles(root = 'content'): { cities: Map<string, string>; provinces: Map<string, string> } {
  const load = (dir: string) =>
    new Map(walk(dir).map((f) => [relative(dir, f).replace(/\\/g, '/').replace(/\.md$/, ''), markdownToHtml(readFileSync(f, 'utf8'))]));
  return { cities: load(join(root, 'cities')), provinces: load(join(root, 'provinces')) };
}
