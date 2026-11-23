// Cache-busting: /style.css?v=<hash> changes whenever the file changes, so browsers
// can cache static files for a long time and still get updates right after a deploy.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

function version(file: string) {
  try { return createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 10); } catch { return 'dev'; }
}

export const assetVersions = () => ({ 'style.css': version('public/style.css'), 'app.js': version('public/app.js') });
