// Search the whole Quran (6,236 ayahs) in English (Pickthall) or Arabic. Kept in memory: about 2 MB,
// built on first use, answers in a few milliseconds. Arabic is matched without diacritics, so a plain
// typed word finds the Uthmani text.
import type { Repo, SearchAyah, Surah } from './repo.ts';

export type QuranHit = { surah: number; n: number; ar: string; en: string; slug: string; name: string };
export type QuranResults = { q: string; total: number; terms: string[]; arabic: boolean; any: boolean; results: QuranHit[] };

const AR_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
export const normAr = (s: string) => s.replace(AR_MARKS, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export type QuranSearchRow = QuranHit & { enL: string; arN: string };

export function quranSearchRows(surahs: Pick<Surah, 'n' | 'slug' | 'name'>[], ayahs: SearchAyah[]): QuranSearchRow[] {
  const names = new Map(surahs.map((s) => [s.n, s]));
  return ayahs.map((r) => ({ ...r, slug: names.get(r.surah)?.slug ?? String(r.surah), name: names.get(r.surah)?.name ?? '', enL: r.en.toLowerCase(), arN: normAr(r.ar) }));
}

export function createQuranSearch(builtRows?: QuranSearchRow[]) {
  let rows = builtRows;
  const strip = ({ enL: _e, arN: _a, ...hit }: QuranSearchRow): QuranHit => hit;

  return async (repo: Repo, raw: string, limit = 30): Promise<QuranResults> => {
    const q = raw.trim().replace(/\s+/g, ' ').slice(0, 80);
    const empty: QuranResults = { q, total: 0, terms: [], arabic: false, any: false, results: [] };
    if (q.length < 2) return empty;
    const all = rows ?? (rows = quranSearchRows(...await Promise.all([repo.surahs(), repo.allAyahs()])));
    // A reference such as 2:255, 2 255 or 97:1-5 goes straight to those ayahs.
    const ref = /^(\d{1,3})\s*[:.\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/.exec(q);
    if (ref) {
      const s = +ref[1], a = +ref[2], b = Math.min(ref[3] ? +ref[3] : a, a + 19);
      const hits = all.filter((r) => r.surah === s && r.n >= a && r.n <= b).map(strip);
      return { q, total: hits.length, terms: [], arabic: false, any: false, results: hits };
    }
    const arabic = /[\u0600-\u06FF]/.test(q);
    const text = arabic ? normAr(q) : q.toLowerCase();
    const terms = [...new Set(text.split(' ').filter((t) => t.length >= 2))].slice(0, 6);
    if (!terms.length) return empty;
    // English terms match at the start of a word ("fast" finds "fasting"); Arabic terms anywhere.
    const res = terms.map((t) => new RegExp(arabic ? esc(t) : `(?:^|[^a-z])${esc(t)}`, 'g'));
    // All words first; if no ayah has every word, fall back to ayahs with any of them,
    // ranked by how many of the words they contain.
    const run = (any: boolean) => {
      const scored: { row: QuranSearchRow; score: number }[] = [];
      for (const row of all) {
        const hay = arabic ? row.arN : row.enL;
        let score = 0, matched = 0;
        for (let i = 0; i < res.length; i++) {
          const n = hay.includes(terms[i]) ? hay.match(res[i])?.length ?? 0 : 0;
          if (n) { matched++; score += n; } else if (!any) { matched = -1; break; }
        }
        if (matched <= 0) continue;
        score += matched * 10;
        if (terms.length > 1 && hay.includes(text)) score += 20; // the exact phrase
        scored.push({ row, score });
      }
      return scored.sort((x, y) => y.score - x.score || x.row.surah - y.row.surah || x.row.n - y.row.n);
    };
    let any = false;
    let scored = run(false);
    if (!scored.length && terms.length > 1) { scored = run(true); any = true; }
    return { q, total: scored.length, terms, arabic, any, results: scored.slice(0, limit).map((s) => strip(s.row)) };
  };
}
