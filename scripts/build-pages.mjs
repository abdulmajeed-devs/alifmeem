import { createHash, randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadSiteContent } from '../src/lib/load-site-content.ts';
import { quranSearchRows } from '../src/lib/quran-search.ts';
import { readQuran } from './quran-data.mjs';

const output = new URL('../dist/pages/', import.meta.url);
const generated = new URL('../dist/generated/', import.meta.url);
const contentDir = process.env.CONTENT_DIR ?? 'content';
if (process.env.CONTENT_DIR && !existsSync(contentDir)) {
  throw new Error(`Configured CONTENT_DIR does not exist: ${contentDir}`);
}

const { chapters, ayahs } = readQuran();
const revision = createHash('sha256')
  .update(process.env.CF_PAGES_COMMIT_SHA ?? '')
  .update(process.env.CF_PAGES_URL ?? randomUUID()).digest('hex').slice(0, 24);
const content = {
  ...loadSiteContent(contentDir, true),
  quran: quranSearchRows(chapters, ayahs.map(({ surah, n, ar, en }) => ({ surah, n, ar, en }))),
  revision,
};
mkdirSync(generated, { recursive: true });
writeFileSync(new URL('alifmeem-content.generated.mjs', generated), `export default ${JSON.stringify(content)};\n`);

// This project-owned directory holds exactly the assets in the Pages upload.
rmSync(output, { recursive: true, force: true });
mkdirSync(new URL('fonts/', output), { recursive: true });
const files = ['style.css', 'app.js', 'favicon.svg'];
for (const file of [...files, ...readdirSync('public/fonts').filter((f) => f.endsWith('.woff2')).map((f) => `fonts/${f}`)]) {
  copyFileSync(join('public', file), new URL(file, output));
}
writeFileSync(new URL('_routes.json', output), JSON.stringify({
  version: 1,
  include: ['/*'],
  exclude: [...files.map((file) => `/${file}`), '/fonts/*'],
}, null, 2) + '\n');

const immutable = '  Cache-Control: public, max-age=31536000, immutable';
const headers = ['/style.css', immutable, '/app.js', immutable, '/fonts/*', immutable,
  '/favicon.svg', '  Cache-Control: public, max-age=604800'];
writeFileSync(new URL('_headers', output), headers.join('\n') + '\n');
