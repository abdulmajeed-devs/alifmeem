import { Hono } from 'hono';
import { LRUCache } from 'lru-cache';
import type { DatabaseSync } from 'node:sqlite';
import { loadArticles } from './lib/articles.ts';
import { conventionsFromEnv } from './lib/config.ts';
import { aboutParagraphs, faqs, type Facts } from './lib/content.ts';
import { pktMs, ramadanPeriod } from './lib/ramadan.ts';
import { addDays, h12 as hhmm12, hhmm, parseYm, parseYmd, pktToday, secondsUntilPktMidnight, ymdKey, hijri, type YMD } from './lib/date.ts';
import type { Day } from './lib/engine.ts';
import { qibla } from './lib/geo.ts';
import { compareNearby, ramadanPreview, yearOverview } from './lib/cityfacts.ts';
import { refreshStatus } from './lib/refresh.ts';
import { PROVINCE_NAMES, Repo, TimesSource, type Place } from './lib/repo.ts';
import { CityPage, HomePage, NotFoundPage, ProvincePage, type RamadanCountdown } from './views.tsx';
import { DuaPage, DuasHubPage, EventPage, EventsPage, IslamicDatePage, NamazGuidePage, PANJ, QuranIndexPage, RamadanCityPage, RamadanPage, SitePage, SurahPage } from './pages.tsx';
import { loadSurahContent } from './lib/surah-content.ts';
import { eventDatesByYear, hijriMonthDays, hijriToGregorian, upcomingEvents, HIJRI_MONTHS } from './lib/islamic.ts';
import { EVENT_CONTENT, eventContentBySlug, REFS } from './lib/event-content.ts';
import { AYAT, HADITH, ayatById, hadithById, splitCitations } from './lib/references.ts';
import { createQuranSearch } from './lib/quran-search.ts';
import { AyatHubPage, AyatPage, HadithHubPage, HadithPage, type CitedOn } from './refpages.tsx';
import { DUA_GROUPS } from './lib/duas.ts';
import { readFileSync } from 'node:fs';

/** Current time; NOW_OVERRIDE (ISO string) lets you test the midnight roll-over. */
export const now = () => (process.env.NOW_OVERRIDE ? new Date(process.env.NOW_OVERRIDE) : new Date());

type Cached = { status: number; type: string; body: string; expires: number };

export function createApp(db: DatabaseSync) {
  const app = new Hono();
  const repo = new Repo(db);
  const conv = conventionsFromEnv(process.env);
  const site = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const articles = loadArticles(process.env.CONTENT_DIR ?? 'content');
  const surahContent = loadSurahContent(`${process.env.CONTENT_DIR ?? 'content'}/surahs`);
  const cache = new LRUCache<string, Cached>({ max: Number(process.env.CACHE_MAX) || 5000 });
  const times = () => new TimesSource(repo, conv);
  const today = () => pktToday(now());
  const bismillah = (() => { try { return JSON.parse(readFileSync('data/quran.json', 'utf8')).bismillah as string; } catch { return ''; } })();

  /** Ramadan countdown data for a place, as absolute timestamps (see RamadanTimer). */
  const ramadanFor = (target: Place, t: TimesSource, date: YMD) => {
    const period = ramadanPeriod(date, conv.hijriOffsetDays, process.env);
    if (!period) return null;
    const eve = addDays(period.start, -1);
    const countdown: RamadanCountdown = {
      start: ymdKey(period.start), eid: ymdKey(period.eid), announced: period.announced, alt: period.alternative ? ymdKey(period.alternative) : null,
      begin: pktMs(eve, t.day(target, eve).maghrib),
      days: t.days(target, period.start, period.days).map(({ date: d, day: x }) => [pktMs(d, x.sehriEnd), pktMs(d, x.iftar)] as [number, number]),
    };
    return { period, countdown };
  };

  // Page cache: every GET response is kept until the next midnight in Pakistan;
  // the key includes today's date, so pages roll over automatically.
  const NO_CACHE = new Set(['/api/status', '/api/nearest', '/search']);
  app.use('*', async (c, next) => {
    if (c.req.method !== 'GET' || NO_CACHE.has(c.req.path)) return next();
    const u = new URL(c.req.url);
    const key = `${ymdKey(today())}|${u.pathname}${u.search}`;
    const hit = cache.get(key);
    const ttl = secondsUntilPktMidnight(now());
    const cc = `public, max-age=${Math.min(ttl, 300)}`; // browsers recheck every 5 min; server cache lasts till midnight
    if (hit && hit.expires > Date.now()) {
      return c.body(hit.body, hit.status as 200, { 'Content-Type': hit.type, 'Cache-Control': cc, 'X-Cache': 'HIT' });
    }
    await next();
    if (c.res.status === 200 || c.res.status === 404) {
      const body = await c.res.clone().text();
      cache.set(key, { status: c.res.status, type: c.res.headers.get('Content-Type') ?? 'text/html; charset=UTF-8', body, expires: Date.now() + ttl * 1000 });
      c.res.headers.set('Cache-Control', cc);
      c.res.headers.set('X-Cache', 'MISS');
    }
  });

  const placeUrl = (p: Place) => {
    if (p.is_city) return `/${p.slug}`;
    const near = p.near_id ? repo.byId(p.near_id) : null;
    return near ? `/${near.slug}?near=${p.id}` : '/';
  };
  const placeJson = (p: Place) => {
    const near = !p.is_city && p.near_id ? repo.byId(p.near_id) : null;
    return { id: p.id, name: p.name, province: PROVINCE_NAMES[p.province], city: !!p.is_city, near: near?.name ?? null, url: placeUrl(p) };
  };
  const dayJson = (d: Day) => ({
    source: d.source, fajr: hhmm(d.fajr), sunrise: hhmm(d.sunrise), dhuhr: hhmm(d.dhuhr),
    asrHanafi: hhmm(d.asrHanafi), asrShafi: hhmm(d.asrShafi), maghrib: hhmm(d.maghrib), isha: hhmm(d.isha),
    sunset: hhmm(d.sunset), sehriEnd: hhmm(d.sehriEnd), iftar: hhmm(d.iftar),
    jafria: { sehriEnd: hhmm(d.jafria.sehriEnd), iftar: hhmm(d.jafria.iftar) },
    tahajjud: [hhmm(d.tahajjud.start), hhmm(d.tahajjud.end)], ishraq: [hhmm(d.ishraq.start), hhmm(d.ishraq.end)],
    chasht: [hhmm(d.chasht.start), hhmm(d.chasht.end)],
    forbidden: Object.fromEntries(Object.entries(d.forbidden).map(([k, w]) => [k, [hhmm(w.start), hhmm(w.end)]])),
  });
  const withDays = (list: Place[], date: YMD) => { const t = times(); return list.map((place) => ({ place, day: t.day(place, date) })); };
  const nearNames = (list: Place[]) => {
    const m = new Map<number, string>();
    for (const x of list) if (x.near_id) { const n = repo.byId(x.near_id); if (n) m.set(x.id, n.name); }
    return m;
  };

  // Cities grouped by first letter, for the homepage A–Z list (names only; duplicates get their province).
  const azIndex = (() => {
    let built: { letters: string[]; by: Map<string, { name: string; url: string; note: string | null }[]> } | null = null;
    return () => {
      if (built) return built;
      const all = repo.allCities().slice().sort((a, b) => a.name.localeCompare(b.name, 'en'));
      const same = new Map<string, Place[]>();
      for (const x of all) same.set(x.name, [...(same.get(x.name) ?? []), x]);
      // Shared names: the province tells them apart, or, within one province, the nearest big city.
      const note = (x: Place) => {
        const twins = same.get(x.name) ?? [];
        if (twins.length < 2) return null;
        const local = twins.filter((t) => t.province === x.province).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
        const near = local.length > 1 && local[0].id !== x.id && x.near_id ? repo.byId(x.near_id) : null;
        return near && near.name !== x.name ? `near ${near.name}` : PROVINCE_NAMES[x.province];
      };
      const by = new Map<string, { name: string; url: string; note: string | null }[]>();
      for (const x of all) {
        const L = /^[a-z]/i.test(x.name) ? x.name[0].toUpperCase() : '#';
        by.set(L, [...(by.get(L) ?? []), { name: x.name, url: `/${x.slug}`, note: note(x) }]);
      }
      built = { letters: [...by.keys()].filter((L) => L !== '#').sort(), by };
      return built;
    };
  })();

  // ---------------- JSON API ----------------
  app.get('/api/cities', (c) => {
    const L = (c.req.query('letter') ?? '').toUpperCase();
    const list = azIndex().by.get(L);
    if (!/^[A-Z]$/.test(L) || !list) return c.json({ error: 'letter must be A–Z' }, 404);
    return c.json({ letter: L, count: list.length, cities: list });
  });

  app.get('/api/search', (c) => c.json(repo.search(c.req.query('q') ?? '').map(placeJson)));

  app.get('/api/nearest', (c) => {
    const lat = Number(c.req.query('lat'));
    const lon = Number(c.req.query('lon'));
    if (!(lat >= 23 && lat <= 38 && lon >= 60 && lon <= 78)) return c.json({ error: 'This location is outside Pakistan.' }, 400);
    const p = repo.nearest(lat, lon);
    return p ? c.json(placeJson(p)) : c.json({ error: 'No place found nearby.' }, 404);
  });

  app.get('/api/times', (c) => {
    const id = Number(c.req.query('place'));
    const place = id ? repo.byId(id) : repo.cityBySlug(c.req.query('place') ?? '');
    if (!place) return c.json({ error: 'Unknown place (use ?place=<id or province/city>)' }, 404);
    const date = c.req.query('date') ? parseYmd(c.req.query('date')) : today();
    if (!date) return c.json({ error: 'date must be YYYY-MM-DD' }, 400);
    return c.json({ place: placeJson(place), date: ymdKey(date), timezone: 'Asia/Karachi', times: dayJson(times().day(place, date)) });
  });

  app.get('/api/month', (c) => {
    const id = Number(c.req.query('place'));
    const place = id ? repo.byId(id) : repo.cityBySlug(c.req.query('place') ?? '');
    if (!place) return c.json({ error: 'Unknown place' }, 404);
    const ym = c.req.query('month') ? parseYm(c.req.query('month')) : today();
    if (!ym) return c.json({ error: 'month must be YYYY-MM' }, 400);
    const n = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
    const rows = times().days(place, { y: ym.y, m: ym.m, d: 1 }, n);
    return c.json({ place: placeJson(place), timezone: 'Asia/Karachi', days: rows.map((r) => ({ date: ymdKey(r.date), ...dayJson(r.day) })) });
  });

  app.get('/api/status', (c) => c.json({ conventions: conv, refresh: refreshStatus(db, now()), cacheEntries: cache.size }));

  // ---------------- SEO files ----------------
  app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /search\n\nSitemap: ${site}/sitemap.xml\n`));

  app.get('/sitemap.xml', (c) => {
    const d = ymdKey(today());
    const pages = ['/islamic-events', '/islamic-date', '/ramadan', '/surah', '/duas', '/namaz-guide', '/about', '/privacy-policy', '/terms'];
    const urls = [`${site}/`, ...pages.map((p) => `${site}${p}`), ...Object.keys(PROVINCE_NAMES).map((s) => `${site}/${s}`),
      ...repo.allCities().map((x) => `${site}/${x.slug}`), ...repo.surahs().map((x) => `${site}/surah/${x.slug}`),
      ...DUA_GROUPS.flatMap((g) => g.duas).map((d) => `${site}/duas/${d.id}`),
      ...EVENT_CONTENT.map((e) => `${site}/islamic-events/${e.slug}`),
      `${site}/hadith`, ...HADITH.map((h) => `${site}/hadith/${h.id}`), `${site}/ayat`, ...AYAT.map((a) => `${site}/ayat/${a.id}`),
      ...repo.topCities(null, RAMADAN_INDEXED).map((x) => `${site}/ramadan/${x.slug}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `<url><loc>${u}</loc><lastmod>${d}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`;
    return c.body(xml, 200, { 'Content-Type': 'application/xml; charset=UTF-8' });
  });

  // ---------------- Pages ----------------
  app.get('/', (c) => {
    const date = today();
    const cities = repo.allCities();
    const provinces = Object.entries(PROVINCE_NAMES).map(([slug, name]) => ({ slug, name, count: cities.filter((x) => x.province === slug).length }));
    const period = ramadanPeriod(date, conv.hijriOffsetDays, process.env);
    const next = upcomingEvents(date, conv.hijriOffsetDays, period)[0];
    const dayDiff = (d: YMD) => Math.round((Date.UTC(d.y, d.m - 1, d.d) - Date.UTC(date.y, date.m - 1, date.d)) / 86_400_000);
    const explore = {
      hijri: hijri(date, conv.hijriOffsetDays).text,
      nextEvent: next ? { name: next.name, days: next.daysUntil } : null,
      ramadanDays: period && dayDiff(period.start) >= 0 ? dayDiff(period.start) : null,
      ramadanYear: period ? period.start.y : null,
    };
    const surahs = ['yaseen', 'rahman', 'mulk', 'kahf', 'waqia', 'fatiha'].map((s) => repo.surah(s)).filter((s): s is NonNullable<typeof s> => !!s);
    const allDuas = DUA_GROUPS.flatMap((g) => g.duas);
    const duas = ['iftar', 'before-sleeping', 'travelling', 'leaving-home', 'after-eating', 'laylat-al-qadr']
      .map((id) => allDuas.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d).map((d) => ({ slug: d.id, title: d.title }));
    const az = azIndex();
    const asked = (c.req.query('letter') ?? '').toUpperCase();
    const letter = az.letters.includes(asked) ? asked : 'A';
    return c.html(<HomePage site={site} date={date} hijriOffset={conv.hijriOffsetDays} cityCount={cities.length}
      majors={withDays(cities.slice(0, 12), date)} popular={cities.slice(12, 72)} provinces={provinces}
      explore={explore} surahs={surahs} duas={duas}
      az={{ letter, letters: az.letters, cities: az.by.get(letter) ?? [] }} noindex={!!c.req.query('letter')} />);
  });

  app.get('/search', (c) => {
    const [first] = repo.search(c.req.query('q') ?? '', 1);
    return first ? c.redirect(placeUrl(first)) : c.html(<NotFoundPage site={site} />, 404);
  });

  // ---------------- Content pages (registered before the /:province catch-all) ----------------
  app.get('/islamic-events', (c) => {
    const date = today();
    const events = upcomingEvents(date, conv.hijriOffsetDays, ramadanPeriod(date, conv.hijriOffsetDays, process.env));
    return c.html(<EventsPage site={site} today={date} offset={conv.hijriOffsetDays} events={events} />);
  });

  // ---------------- Reference library: hadith, ayats, Quran search ----------------
  const quranSearch = createQuranSearch(repo);
  // Which pages cite each hadith or passage, so every reference page links back to them.
  const citedOn = (() => {
    let map: Map<string, CitedOn> | null = null;
    return (href: string): CitedOn => {
      if (!map) {
        map = new Map();
        const add = (to: string, title: string, from: string) => {
          const list = map!.get(to) ?? [];
          if (!list.some((x) => x.href === from)) list.push({ title, href: from });
          map!.set(to, list);
        };
        for (const e of EVENT_CONTENT) {
          const page = `/islamic-events/${e.slug}`;
          const keys = new Set([...e.refs, ...e.importance.map((i) => i.ref).filter((k): k is string => !!k)]);
          for (const k of keys) if (REFS[k]?.url) add(REFS[k].url, e.name, page);
        }
        for (const g of DUA_GROUPS) for (const d of g.duas) {
          for (const part of splitCitations(d.source)) if (typeof part !== 'string') add(part.href, d.roman ?? d.title, `/duas/${d.id}`);
          if (d.quran) for (const a of AYAT) if (a.surah === d.quran.surah && d.quran.ayahs.some((n) => n >= a.from && n <= a.to)) add(`/ayat/${a.id}`, d.roman ?? d.title, `/duas/${d.id}`);
        }
      }
      return map.get(href) ?? [];
    };
  })();

  app.get('/api/quran-search', (c) => {
    const r = quranSearch(c.req.query('q') ?? '');
    return c.json({ q: r.q, total: r.total, terms: r.terms, arabic: r.arabic, any: r.any,
      results: r.results.map((h) => ({ ref: `${h.surah}:${h.n}`, surah: h.surah, n: h.n, name: h.name, slug: h.slug, ar: h.ar, en: h.en })) });
  });

  app.get('/hadith', (c) => c.html(<HadithHubPage site={site} list={HADITH} q={c.req.query('q') ?? ''} />));
  app.get('/hadith/:id', (c) => {
    const h = hadithById.get(c.req.param('id'));
    if (!h) return c.html(<NotFoundPage site={site} />, 404);
    return c.html(<HadithPage site={site} h={h} cited={citedOn(`/hadith/${h.id}`)} more={HADITH.filter((x) => x.category === h.category && x.id !== h.id).slice(0, 8)} />);
  });
  app.get('/ayat', (c) => {
    const list = AYAT.map((a) => ({ a, surah: repo.surah(String(a.surah))!, first: repo.ayahs(a.surah, [a.from])[0]?.en ?? '' }));
    const q = c.req.query('q');
    return c.html(<AyatHubPage site={site} list={list} search={q ? quranSearch(q) : null} />);
  });
  app.get('/ayat/:id', (c) => {
    const a = ayatById.get(c.req.param('id'));
    const surah = a ? repo.surah(String(a.surah)) : null;
    if (!a || !surah) return c.html(<NotFoundPage site={site} />, 404);
    const nums = Array.from({ length: a.to - a.from + 1 }, (_, i) => a.from + i);
    return c.html(<AyatPage site={site} a={a} surah={surah} ayahs={repo.ayahs(a.surah, nums)} cited={citedOn(`/ayat/${a.id}`)}
      more={AYAT.filter((x) => x.category === a.category && x.id !== a.id)} />);
  });

  // One page per event: countdown, meaning, references. Night events count down to Maghrib in Islamabad.
  app.get('/islamic-events/:slug', (c) => {
    const content = eventContentBySlug.get(c.req.param('slug'));
    if (!content) return c.html(<NotFoundPage site={site} />, 404);
    const date = today();
    const events = upcomingEvents(date, conv.hijriOffsetDays, ramadanPeriod(date, conv.hijriOffsetDays, process.env));
    const event = events.find((e) => e.id === content.id);
    if (!event) return c.html(<NotFoundPage site={site} />, 404);
    const t = times();
    const isb = repo.cityBySlug('islamabad/islamabad');
    let start = pktMs(event.date, 0), end = pktMs(event.date, 1440), startText = '12:00 AM';
    if (event.night && isb) {
      const eve = addDays(event.date, -1);
      const maghrib = t.day(isb, eve).maghrib;
      start = pktMs(eve, maghrib); end = pktMs(event.date, t.day(isb, event.date).fajr); startText = hhmm12(maghrib);
    }
    return c.html(<EventPage site={site} event={event} content={content} timer={{ start, end }} startText={startText}
      future={eventDatesByYear(event.id, event.hijriYear + 1, 4, conv.hijriOffsetDays)} others={events.filter((e) => e.id !== event.id)} />);
  });

  app.get('/islamic-date', (c) => {
    const date = today();
    let conversion: Parameters<typeof IslamicDatePage>[0]['conv'] = null;
    const dir = c.req.query('dir');
    const g = parseYmd(c.req.query('date'));
    const hd = Number(c.req.query('hd')), hm = Number(c.req.query('hm')), hy = Number(c.req.query('hy'));
    const hValid = hd >= 1 && hd <= 30 && hm >= 1 && hm <= 12 && hy >= 1300 && hy <= 1600;
    if (dir !== 'h2g' && g) conversion = { kind: 'g2h', from: g, to: hijri(g, conv.hijriOffsetDays) };
    else if (dir !== 'g2h' && hValid) conversion = { kind: 'h2g', from: `${hd} ${HIJRI_MONTHS[hm - 1]} ${hy} AH`, input: { d: hd, m: hm, y: hy }, to: hijriToGregorian(hy, hm, hd, conv.hijriOffsetDays) };
    return c.html(<IslamicDatePage site={site} today={date} offset={conv.hijriOffsetDays} month={hijriMonthDays(date, conv.hijriOffsetDays)} conv={conversion} />);
  });

  const RAMADAN_INDEXED = 100; // top cities indexed; the rest are served with noindex until demand shows
  app.get('/ramadan', (c) => {
    const want = c.req.query('city');
    if (want && repo.cityBySlug(want)) return c.redirect(`/ramadan/${want}`, 301);
    const date = today();
    const t = times();
    const majors = repo.topCities(null, 16);
    const rp = ramadanFor(majors[0], t, date);
    if (!rp) return c.html(<NotFoundPage site={site} />, 404);
    const cities = majors.map((city) => {
      const rows = t.days(city, rp.period.start, rp.period.days);
      return { city, first: rows[0].day, longest: Math.max(...rows.map((r) => r.day.iftar - r.day.sehriEnd)) };
    });
    return c.html(<RamadanPage site={site} today={date} period={rp.period} countdown={rp.countdown} cities={cities}
      allCities={repo.topCities(null, RAMADAN_INDEXED)} />);
  });

  app.get('/ramadan/:province/:city', (c) => {
    const city = repo.cityBySlug(`${c.req.param('province')}/${c.req.param('city')}`);
    if (!city) return c.html(<NotFoundPage site={site} />, 404);
    const date = today();
    const t = times();
    const rp = ramadanFor(city, t, date);
    if (!rp) return c.html(<NotFoundPage site={site} />, 404);
    return c.html(<RamadanCityPage site={site} today={date} period={rp.period} city={city} countdown={rp.countdown}
      rows={t.days(city, rp.period.start, rp.period.days)} nearby={repo.nearbyCities(city, 8)}
      indexable={(city.rank ?? 9999) <= RAMADAN_INDEXED} hijriOffset={conv.hijriOffsetDays} />);
  });

  app.get('/surah', (c) => c.html(<QuranIndexPage site={site} surahs={repo.surahs()} />));

  app.get('/surah/:slug', (c) => {
    const s = repo.surah(c.req.param('slug'));
    if (!s) return c.html(<NotFoundPage site={site} />, 404);
    if (/^\d+$/.test(c.req.param('slug'))) return c.redirect(`/surah/${s.slug}`, 301);
    const panj = PANJ.filter((x) => x !== s.slug).map((x) => repo.surah(x)).filter((x): x is NonNullable<typeof x> => !!x);
    return c.html(<SurahPage site={site} surah={s} ayahs={repo.ayahs(s.n)} prev={repo.surah(String(s.n - 1))} next={repo.surah(String(s.n + 1))} bismillah={bismillah}
      content={surahContent.get(s.slug) ?? null} panj={panj} sameJuz={repo.surahsInJuz(s)} />);
  });

  const resolvedDuaGroups = () => DUA_GROUPS.map((g) => ({
    ...g, duas: g.duas.map((d) => (d.quran ? { ...d, verses: repo.ayahs(d.quran.surah, d.quran.ayahs), surah: repo.surah(String(d.quran.surah)) } : d)),
  }));
  app.get('/duas', (c) => c.html(<DuasHubPage site={site} groups={resolvedDuaGroups()} />));

  app.get('/duas/:slug', (c) => {
    const groups = resolvedDuaGroups();
    const group = groups.find((g) => g.duas.some((d) => d.id === c.req.param('slug')));
    const dua = group?.duas.find((d) => d.id === c.req.param('slug'));
    if (!group || !dua) return c.html(<NotFoundPage site={site} />, 404);
    const links: [string, string][] = group.id === 'ramadan'
      ? [['Ramadan countdown and timetables', '/ramadan'], ['Sehri and Iftar times in your city', '/'], ['Upcoming Islamic events', '/islamic-events']]
      : group.id === 'prayer'
        ? [['Prayer times in your city', '/'], ['Namaz guide: times and rakats', '/namaz-guide'], ['Islamic date today', '/islamic-date']]
        : [['All duas', '/duas'], ['Read Surah Yaseen', '/surah/yaseen'], ['Prayer times in your city', '/']];
    return c.html(<DuaPage site={site} dua={dua} group={group} links={links} />);
  });

  app.get('/namaz-guide', (c) => {
    const city = repo.topCities(null, 1)[0];
    return c.html(<NamazGuidePage site={site} example={{ city, day: times().day(city, today()) }} />);
  });

  app.get('/about', (c) => c.html(
    <SitePage site={site} path="/about" title="About us" heading="About Alif Meem" description="Alif Meem gives accurate daily namaz timings for every city, town and village in Pakistan.">
      <p>Alif Meem helps Muslims in Pakistan find accurate namaz times for wherever they are. Search any of about 149,000 cities, towns and villages, or use your location, and see today's Fajr, Dhuhr, Asr, Maghrib and Isha with Sehri, Iftar and the next 30 days.</p>
      <h2>How the times are worked out</h2>
      <p>We use the University of Islamic Sciences, Karachi method (Fajr and Isha at 18°), the standard in Pakistan, and show both Hanafi and Shafi'i Asr. Times for city pages come from the AlAdhan service; times for every other place are calculated for its exact coordinates and agree with AlAdhan within 2 minutes.</p>
      <h2>What we don't do</h2>
      <p>We don't publish jamaat times, which each mosque sets. Islamic dates follow the Umm al-Qura calendar until Pakistan's Ruet-e-Hilal Committee announces moon sightings, so a date can differ by a day.</p>
      <h2>Sources</h2>
      <p>Place names and coordinates: GeoNames (CC BY 4.0) and Wikidata. Prayer times: AlAdhan. Quran text: Tanzil.net (Uthmani); English translation by M. M. Pickthall.</p>
    </SitePage>));

  app.get('/privacy-policy', (c) => c.html(
    <SitePage site={site} path="/privacy-policy" title="Privacy policy" heading="Privacy policy" updated="19 November 2026" description="How Alif Meem handles your information: no accounts, no tracking cookies, and location used only to find the nearest place.">
      <p>Alif Meem is a prayer-times website. You can use every page without an account, and we do not ask for your name, email or phone number.</p>
      <h2>Your location</h2>
      <p>If you tap “Use my location”, your browser asks for permission first. If you allow it, your browser sends your coordinates, rounded to about one kilometre, to our server so we can find the nearest place and show its times. We do not save these coordinates in any database or link them to you.</p>
      <h2>Cookies and tracking</h2>
      <p>We do not set cookies and we do not use advertising or tracking scripts. Countdowns to prayers and Ramadan run on your device's clock, entirely in your browser.</p>
      <h2>Server logs</h2>
      <p>Like most websites, our web server keeps short-term technical logs (such as the page requested, time, browser type and IP address) to keep the site secure and working. These logs are not used to identify you and are deleted on a regular schedule.</p>
      <h2>Third parties</h2>
      <p>We do not sell or share personal information. Prayer-time data is fetched by our server from AlAdhan; your browser does not contact them.</p>
      <h2>Changes</h2>
      <p>If this policy changes, we will update this page and its date.</p>
    </SitePage>));

  app.get('/terms', (c) => c.html(
    <SitePage site={site} path="/terms" title="Terms and disclaimer" heading="Terms and disclaimer" updated="19 November 2026" description="Terms of use and disclaimer for Alif Meem namaz timings, Islamic dates and Quran pages.">
      <p>By using Alif Meem you agree to these terms. The site is provided free of charge for personal, non-commercial use.</p>
      <h2>Accuracy of prayer times</h2>
      <p>Prayer times are calculated astronomically and may differ from your local mosque by a few minutes. Forbidden-time windows are approximate. Always follow your local mosque and scholars for jamaat times and religious rulings.</p>
      <h2>Islamic dates and events</h2>
      <p>Hijri dates and event dates follow the Umm al-Qura calendar. In Pakistan they are confirmed by the Central Ruet-e-Hilal Committee after moon sighting and may differ by a day.</p>
      <h2>Quran and duas</h2>
      <p>The Arabic Quran text is the Tanzil Uthmani text, reproduced without change. Translations convey meaning and are not a substitute for the Arabic. If you are unsure about the wording of a dua, please confirm it with a qualified scholar.</p>
      <h2>No warranty</h2>
      <p>The site is provided “as is”, without warranties of any kind. We are not liable for any loss arising from its use.</p>
      <h2>Attribution</h2>
      <p>Place data © GeoNames contributors (CC BY 4.0) and Wikidata (CC0). Prayer times from AlAdhan. Quran text from Tanzil.net.</p>
    </SitePage>));

  app.get('/:province', (c) => {
    const slug = c.req.param('province');
    const name = PROVINCE_NAMES[slug];
    if (!name) return c.html(<NotFoundPage site={site} />, 404);
    const all = repo.citiesAlphabetical(slug);
    const date = today();
    return c.html(<ProvincePage site={site} slug={slug} name={name} date={date} all={all} nearNames={nearNames(all)}
      majors={withDays(repo.topCities(slug, 12), date)} article={articles.provinces.get(slug) ?? null} />);
  });

  app.get('/:province/:city', (c) => {
    const city = repo.cityBySlug(`${c.req.param('province')}/${c.req.param('city')}`);
    if (!city) return c.html(<NotFoundPage site={site} />, 404);
    const nearId = Number(c.req.query('near'));
    const localRaw = nearId ? repo.byId(nearId) : null;
    if (localRaw?.is_city && localRaw.id !== city.id) return c.redirect(`/${localRaw.slug}`);
    const local = localRaw && localRaw.id !== city.id ? localRaw : null;
    const target = local ?? city;
    const date = today();
    const t = times();
    const day = t.day(target, date);
    const nearPlace = target.near_id ? repo.byId(target.near_id) : null;
    const fri = (() => { for (let i = 0; i < 7; i++) { const d = addDays(date, i); if (new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay() === 5) return d; } return date; })();
    const rp = ramadanFor(target, t, date);
    const period = rp?.period ?? null;
    const countdown = rp?.countdown ?? null;
    const ramadanDay = period ? t.day(target, period.start) : null;
    const year = yearOverview(target, { y: date.y, m: date.m }, conv);
    const nearby = repo.nearbyCities(target);
    const compare = compareNearby(target, day, nearby.slice(0, 5), t, date);
    const preview = period ? ramadanPreview(period, t.days(target, period.start, period.days)) : null;
    const facts: Facts = {
      place: target, provinceName: PROVINCE_NAMES[target.province], date, day,
      near: nearPlace, nearDay: nearPlace ? t.day(nearPlace, date) : null,
      qibla: qibla(target.lat, target.lon), dayLength: day.sunset - day.sunrise,
      hijriText: hijri(date, conv.hijriOffsetDays).text,
      friday: { date: fri, dhuhr: t.day(target, fri).dhuhr },
      ramadan: period && ramadanDay ? { start: period.start, eid: period.eid, announced: period.announced, alternative: period.alternative, sehri: ramadanDay.sehriEnd, iftar: ramadanDay.iftar } : null,
      year,
    };
    return c.html(<CityPage site={site} city={city} local={local} facts={facts} month={t.days(target, date, 30)}
      about={aboutParagraphs(facts)} faq={faqs(facts)} nearby={nearby} year={year} compare={compare} preview={preview}
      article={articles.cities.get(city.slug!) ?? null} hijriOffset={conv.hijriOffsetDays} ramadan={countdown} />);
  });

  app.notFound((c) => c.html(<NotFoundPage site={site} />, 404));
  return app;
}
