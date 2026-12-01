import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadArticles } from './articles.ts';
import { assetVersions } from './assets.ts';
import { loadSurahContent } from './surah-content.ts';
import type { HadithSource } from './references.ts';
import type { SiteContent } from './site-content.ts';

export function loadSiteContent(root = 'content', strict = false): SiteContent {
  const articles = loadArticles(root);
  const read = <T>(path: string, fallback: T): T => {
    try {
      return JSON.parse(readFileSync(path, 'utf8')) as T;
    } catch (error) {
      if (strict) throw error;
      return fallback;
    }
  };
  return {
    articles: { cities: [...articles.cities], provinces: [...articles.provinces], ramadan: [...articles.ramadan] },
    surahs: [...loadSurahContent(join(root, 'surahs'))],
    assets: assetVersions(),
    hadith: read<HadithSource[]>('data/hadith.json', []),
    bismillah: read<{ bismillah: string }>('data/quran.json', { bismillah: '' }).bismillah,
  };
}
