import type { HadithSource } from './references.ts';
import type { QuranSearchRow } from './quran-search.ts';
import type { SurahContent } from './surah-content.ts';

export type SiteContent = {
  articles: { cities: [string, string][]; provinces: [string, string][]; ramadan?: [string, string][] };
  surahs: [string, SurahContent][];
  hadith: HadithSource[];
  bismillah: string;
  assets: Record<'style.css' | 'app.js', string>;
};

export type PagesContent = SiteContent & { quran: QuranSearchRow[]; revision: string };
