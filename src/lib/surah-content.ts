// Written content for surah pages: content/surahs/<slug>.json (added in the writing phases).
// The loader rejects any virtue without a source, grade and link, so unsourced claims
// can never reach a page; weak-but-popular claims go in `weak` with an explanation.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type SurahContent = {
  intro: string;                                                   // 100–200 words, shown above the ayahs
  themes: { title: string; ayahs: [number, number]; text: string }[];
  context?: string;                                                // revelation context (shan-e-nuzool)
  virtues: { text: string; source: string; grade: string; url: string }[];
  weak?: { claim: string; note: string; source?: string }[];       // "Often shared, but weak"
  whenToRecite?: { text: string; source: string }[];
  keyAyahs?: { n: number; note: string }[];
  faq: { q: string; a: string }[];
  references?: string[];                                           // tafsir / works consulted
};

function problems(c: SurahContent): string[] {
  const out: string[] = [];
  if (!c.intro || typeof c.intro !== 'string') out.push('intro missing');
  if (!Array.isArray(c.themes)) out.push('themes must be an array');
  if (!Array.isArray(c.virtues)) out.push('virtues must be an array');
  (c.virtues ?? []).forEach((v, i) => {
    if (!v.source || !v.grade || !/^https:\/\//.test(v.url ?? '')) out.push(`virtue ${i + 1} needs source, grade and https url`);
  });
  (c.whenToRecite ?? []).forEach((w, i) => { if (!w.source) out.push(`whenToRecite ${i + 1} needs a source`); });
  if (!Array.isArray(c.faq)) out.push('faq must be an array');
  return out;
}

/** Loaded once at startup. Invalid files are skipped with a console error naming the problem. */
export function loadSurahContent(dir = 'content/surahs'): Map<string, SurahContent> {
  const map = new Map<string, SurahContent>();
  if (!existsSync(dir)) return map;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const slug = f.replace(/\.json$/, '');
    try {
      const c = JSON.parse(readFileSync(join(dir, f), 'utf8')) as SurahContent;
      const bad = problems(c);
      if (bad.length) { console.error(`Skipping content/surahs/${f}: ${bad.join('; ')}`); continue; }
      map.set(slug, c);
    } catch (err) {
      console.error(`Skipping content/surahs/${f}: ${(err as Error).message}`);
    }
  }
  return map;
}
