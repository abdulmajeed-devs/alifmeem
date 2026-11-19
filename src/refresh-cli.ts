// `npm run refresh` — run daily by a systemd timer on the VPS (see README).
import { openDb } from './db.ts';
import { refreshAladhan } from './lib/refresh.ts';

const result = await refreshAladhan(openDb());
process.exit(result.failed > 0 && result.fetched === 0 ? 1 : 0);
