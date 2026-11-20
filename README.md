# Namaz Timings Pakistan

Daily prayer times for **854 city pages** in Pakistan, plus exact times for any of **~149,000 towns and villages** through search and "Use my location". It runs on Node.js with SQLite, for an Ubuntu VPS.

## How it works

- **One template, every page.** The Node server (Hono) renders each page when it's requested. The result is cached in memory until **midnight Pakistan time**, then the date, title, times and 30-day timetable roll over automatically. No pages are pre-generated.
- **City pages (854).**
  - **Which places:** GeoNames places that have a population or are an administrative seat, plus notable towns from Wikidata (4+ Wikipedia articles).
  - **Exclusions:** neighbourhoods inside big cities.
  - **Order:** a curated list of the biggest cities comes first.
- **Villages (~148k).** These have no page of their own. Search and "Use my location" open the nearest city page with `?near=<id>`, showing times for the exact village. Those views are `noindex` with the city as canonical, so Google sees no duplicate pages.
- **Times.**
  - **City pages:** AlAdhan API (Karachi method, Hanafi + Shafi'i Asr), fetched by `npm run refresh`.
  - **Everything else, and fallback:** the same calculation done locally with the `adhan` library.
  - **Derived times:** Sehri/Iftar, Tahajjud, Ishraq, Chasht and forbidden windows follow the conventions in `src/lib/config.ts`.
- **Page content.**
  - **Data-driven text** in `src/lib/content.ts`: location, daylight, nearest city comparison, Qibla, Jumu'ah, Ramadan and FAQ.
  - **Optional articles:**
    - `content/cities/<province>/<city>.md`
    - `content/provinces/<province>.md`

## Pages

| URL | What |
|---|---|
| `/` | Homepage: search, location, today's times for major cities |
| `/<province>` and `/<province>/<city>` | Province A–Z lists and 854 city pages; `?near=<id>` shows a village's own times |
| `/islamic-events` | Upcoming Islamic events with expected dates and day counts |
| `/islamic-events/<event>` | One page per event (Shab-e-Barat, Shab-e-Miraj, Shab-e-Qadr, Eid ul-Fitr, Day of Arafah, Eid ul-Adha, Islamic New Year, Ashura, 12 Rabi ul Awal): live countdown, meaning, how it is observed in Pakistan, Quran and hadith references with grades, five-year dates, FAQ. Content lives in `src/lib/event-content.ts` |
| `/islamic-date` | Today's Hijri date, month calendar, Gregorian↔Hijri converter |
| `/ramadan` | Ramadan countdown, key dates, first-day Sehri/Iftar in major cities |
| `/ramadan/<province>/<city>` | City Ramadan calendar: Hanafi and Fiqh Jafria Sehri/Iftar, fast length, print layout. The top 100 cities are indexed; the rest are `noindex` |
| `/surah` and `/surah/<name>` | All 114 surahs in Arabic (Tanzil Uthmani) with Pickthall's English translation |
| `/duas` and `/duas/<name>` | Dua hub, plus one page per dua: Arabic, transliteration, meaning, source, FAQ |
| `/hadith` and `/hadith/<id>` | Every hadith cited on the site, by topic, with a filter search. Each page: the Arabic text (data/hadith.json, as printed by the standard editions), Alif Meem's own English rendering of the meaning, collection, number, book, narrator, grade, and the pages that cite it. Data and English in `src/lib/references.ts` |
| `/ayat` and `/ayat/<id>` | Quran passages cited on the site, by topic, plus a search of all 6,236 ayahs in English or Arabic (`?q=`, also `/api/quran-search?q=`; references like `2:255` work). Each page: Arabic, Pickthall's English, context, and the pages that cite it |
| `/namaz-guide` | Prayer time windows, rakats, nafl and forbidden times |
| `/about`, `/privacy-policy`, `/terms` | Site pages, linked from the footer |

References never link to other websites: any hadith or verse cited in the content is linked to its own page here (citations such as "Sahih al-Bukhari 2017" or "Quran 97:1" in FAQs and dua sources are linked automatically). To cite a new hadith or passage, add it to `src/lib/references.ts` (and its Arabic to `data/hadith.json`). The only outside links are the licence credits in the footer.

The Quran text lives in `data/quran.json`, and `npm run db:build` loads it into SQLite. The Arabic is the Tanzil Uthmani text, reproduced verbatim; keep the Tanzil attribution. The English translation is Pickthall's (1930, public domain).

**Speed:**
- **Server:** gzip and ETags.
- **Cache warm-up:** at startup, and again just after each Pakistan midnight, the server renders every city and surah page so visitors get cached pages in a few milliseconds.
- **Navigation:** speculation rules make Chrome prefetch links on hover.
- **Rendering:** below-the-fold sections use `content-visibility`.

## Project layout

| Path | What |
|---|---|
| `src/server.tsx` | Node entry: static files and the app |
| `src/app.tsx` | Routes, page cache, sitemap, robots.txt, JSON API |
| `src/views.tsx` | Page templates: home, province (A–Z), city, 404 |
| `src/lib/engine.ts` | Prayer-time engine |
| `src/lib/content.ts` | Generated paragraphs and FAQ |
| `src/lib/refresh.ts` | AlAdhan fetcher (`npm run refresh`) |
| `scripts/build-db.mjs` | Builds `data/namaz.db` from GeoNames and Wikidata |
| `db/schema.sql` | SQLite schema |
| `public/` | CSS, JS, favicon |

## Local development

```bash
npm install
npm run db:build      # ~5 s: builds data/namaz.db (149k places, 854 cities)
npm run build
npm run refresh       # ~15-20 min first time: AlAdhan data for all cities
npm run dev           # http://localhost:3000, rebuilds and restarts on change
```

`npm run verify` checks the engine against AlAdhan. `node scripts/check-uniqueness.mjs 60` samples 60 city pages and lists any paragraph repeated on more than 5% of them. To test the midnight rollover, set `NOW_OVERRIDE=2026-11-19T19:01:00Z` in `.env`.

## Settings (`.env`, see `.env.example`)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` / `HOST` | 3000 / 127.0.0.1 | Where Node listens (nginx proxies to it) |
| `SITE_URL` | http://localhost:3000 | Used for canonical URLs and the sitemap. **Set it to your domain** |
| `MAGHRIB_OFFSET_MIN` | 0 | Minutes added to sunset for Maghrib/Iftar |
| `ISHRAQ_AFTER_SUNRISE_MIN` | 20 | When Ishraq begins |
| `FORBIDDEN_AFTER_SUNRISE_MIN` | 15 | Forbidden window after sunrise |
| `ZAWAL_BEFORE_DHUHR_MIN` | 5 | Zawal window before Dhuhr; Chasht ends here |
| `FORBIDDEN_BEFORE_SUNSET_MIN` | 20 | Forbidden window before sunset |
| `HIJRI_OFFSET_DAYS` | 0 | Shift the Umm al-Qura date, e.g. -1 to follow Ruet-e-Hilal |
| `RAMADAN_START` / `RAMADAN_EID` | (none) | First fast and Eid dates once Pakistan's Ruet-e-Hilal Committee announces them (e.g. `2027-02-09` / `2027-03-10`). Without them the Ramadan countdown uses the Umm al-Qura calendar (1 Ramadan 1448 = 8 Feb 2027). Ignored automatically after that Eid |
| `EVENT_DATES` | (none) | Announced event dates as JSON, e.g. `{"shab-e-barat":"2027-01-24"}` (the Hijri day; night events start the evening before). Without it, events show the day after the Umm al-Qura date, Pakistan's usual sighting, with the Umm al-Qura date as the alternative |
| `REFRESH_NEXT_MONTH_FROM_DAY` | 20 | Day of the month from which next month is fetched |
| `REFRESH_CONCURRENCY` | 2 | Parallel AlAdhan requests (keep low; more triggers 503 errors) |

## Deploy on an Ubuntu VPS

```bash
# Node 22+ (node:sqlite is built in), nginx, certbot
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx certbot python3-certbot-nginx
sudo useradd -m -s /bin/bash namaz && sudo -iu namaz
git clone https://github.com/abdulmajeed-devs/alifmeem.git app && cd app
npm ci && npm run db:build && npm run build && npm run refresh
cp .env.example .env    # set SITE_URL=https://yourdomain.com
```

`/etc/systemd/system/namaz.service`:

```ini
[Unit]
Description=Namaz Timings Pakistan
After=network.target

[Service]
User=namaz
WorkingDirectory=/home/namaz/app
ExecStart=/usr/bin/node --env-file-if-exists=.env dist/server.mjs
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

Daily AlAdhan refresh at 03:00 PKT: `namaz-refresh.service` with `ExecStart=/usr/bin/npm run refresh` and the same User/WorkingDirectory, plus `namaz-refresh.timer` with `OnCalendar=*-*-* 22:00:00 UTC` and `Persistent=true`.

nginx site (then run `sudo certbot --nginx -d yourdomain.com`):

```nginx
server {
  server_name yourdomain.com;
  gzip on; gzip_types text/css application/javascript application/json application/xml;
  location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto $scheme; }
}
```

Enable and start everything:

```bash
sudo systemctl enable --now namaz namaz-refresh.timer
```

To update: `git pull && npm ci && npm run build && sudo systemctl restart namaz`. Back up `data/namaz.db` nightly.

## Attribution (required, shown in the footer)

- Place data © [GeoNames](https://www.geonames.org/) (CC BY 4.0)
- City notability from [Wikidata](https://www.wikidata.org/) (CC0)
- Reference timings: [AlAdhan](https://aladhan.com/)
