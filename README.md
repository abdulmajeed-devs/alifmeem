# Namaz Timings Pakistan

Prayer times for every city, town and village in Pakistan (~149,000 places), running entirely on Cloudflare.

## Stack (why each piece)

| Piece | Cloudflare product | Why |
|---|---|---|
| Web server + API | **Workers** (Hono, server-rendered JSX) | One Worker serves pages and JSON; place pages are rendered on demand instead of building 149k static files |
| CSS / client JS | **Workers Static Assets** (`public/`) | Served from the edge, no Worker CPU used |
| Places + cached timetables | **D1** (`alifmeem-db`) | 149k places with prefix search and nearest-place lookup; AlAdhan monthly calendars for Tier A |
| Timing updates | **Cron Trigger** every 30 min | Fills AlAdhan calendars for this month, and next month from the 20th, in small batches |
| Speed | **Cache API** | Every page/API response is cached until the next midnight in Pakistan (PKT), then rebuilt for the new day |

**Where times come from:**
- **Tier A** (599 cities and district headquarters): AlAdhan API (Karachi method). Tribune and ProPakistani match it to the minute.
- **Tier B** (148,724 towns and villages): calculated in the Worker with the `adhan` library, using the same settings. It agrees with AlAdhan within 0–2 minutes.
- **Fallback:** if AlAdhan data for a Tier A city isn't fetched yet, that city falls back to the calculated times.

## Free vs paid Cloudflare plan

The site is designed to work on the **Workers Free** plan:
- **AlAdhan calls:** each cron run fetches 15 places × 2 calls. The free plan allows 50 subrequests per run.
- **Database writes:** about 600 a month, far below D1's free quota.
- **CPU time:** the free plan gives each request **10 ms**. Measured in Node on a dev machine, one day takes about 0.25 ms. A full month for a village takes about 6.6 ms warm, which is close to the limit before page rendering is added. Cold starts may exceed it. The edge cache absorbs repeat views.

If you see CPU-limit errors, move to **Workers Paid ($5/month)**, which gives each request 30 s of CPU and 10,000 subrequests per run.

## Timing settings (change without touching code)

Edit `vars` in `wrangler.jsonc`, then run `npm run deploy`:

| Variable | Default | Meaning |
|---|---|---|
| `MAGHRIB_OFFSET_MIN` | 0 | Minutes added to sunset for Maghrib/Iftar (Dawateislami uses about 2) |
| `ISHRAQ_AFTER_SUNRISE_MIN` | 20 | When Ishraq begins |
| `FORBIDDEN_AFTER_SUNRISE_MIN` | 15 | Forbidden window after sunrise |
| `ZAWAL_BEFORE_DHUHR_MIN` | 5 | Zawal window before Dhuhr; Chasht ends here |
| `FORBIDDEN_BEFORE_SUNSET_MIN` | 20 | Forbidden window before sunset |
| `HIJRI_OFFSET_DAYS` | 0 | Shift the Umm al-Qura Hijri date (set -1 to follow Ruet-e-Hilal when it lags) |
| `REFRESH_BATCH_PLACES` | 15 | AlAdhan places fetched per cron run (max 24 on the free plan) |
| `REFRESH_NEXT_MONTH_FROM_DAY` | 20 | Day of the month from which next month is pre-fetched |

`GET /api/status` shows the active settings and how many cities have AlAdhan data for each month.

## Local development

```bash
npm install
npm run data:build          # downloads GeoNames PK.zip, writes data/places.sql
npm run db:migrate:local
npm run db:seed:local       # ~30 s
npm run dev                 # http://localhost:8787
npm run verify              # engine vs AlAdhan + nafl formula check
```

To run the cron locally, start `npx wrangler dev --test-scheduled` and open `http://localhost:8787/__scheduled?cron=*/30+*+*+*+*`.

## Deploy to Cloudflare (one time)

```bash
npx wrangler login
npx wrangler d1 create alifmeem-db      # paste the database_id into wrangler.jsonc
npm run db:migrate:remote
npm run db:seed:remote
npm run deploy
```

Then, in the Cloudflare dashboard, add your domain under **Workers → alifmeem-namaz → Settings → Domains & Routes**. The edge cache only works on a custom domain, not on `*.workers.dev`.

## API

- `GET /api/search?q=lah`: places by name prefix (big cities first)
- `GET /api/nearest?lat=31.52&lon=74.36`: closest place
- `GET /api/times?place=punjab/lahore&date=2026-11-17`: one day; `place` can be a slug or GeoNames id
- `GET /api/month?place=1172451&month=2026-11`: whole month
- `GET /api/status`: settings and refresh progress

## Attribution (required)

- Place data © [GeoNames](https://www.geonames.org/) (CC BY 4.0)
- Reference timings: [AlAdhan](https://aladhan.com/)

Both are credited in the site footer.
