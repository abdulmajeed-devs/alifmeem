import { Hono } from 'hono';
import { LRUCache } from 'lru-cache';
import type { DatabaseSync } from 'node:sqlite';
import { loadArticles } from './lib/articles.ts';
import { conventionsFromEnv } from './lib/config.ts';
import { aboutParagraphs, faqs, type Facts } from './lib/content.ts';
import { pktMs, ramadanPeriod } from './lib/ramadan.ts';
import { addDays, hhmm, parseYm, parseYmd, pktToday, secondsUntilPktMidnight, ymdKey, hijri, type YMD } from './lib/date.ts';
import type { Day } from './lib/engine.ts';
import { qibla } from './lib/geo.ts';
import { refreshStatus } from './lib/refresh.ts';
import { PROVINCE_NAMES, Repo, TimesSource, type Place } from './lib/repo.ts';
import { CityPage, HomePage, NotFoundPage, ProvincePage, type RamadanCountdown } from './views.tsx';

/** Current time; NOW_OVERRIDE (ISO string) lets you test the midnight roll-over. */
export const now = () => (process.env.NOW_OVERRIDE ? new Date(process.env.NOW_OVERRIDE) : new Date());

type Cached = { status: number; type: string; body: string; expires: number };

export function createApp(db: DatabaseSync) {
  const app = new Hono();
  const repo = new Repo(db);
  const conv = conventionsFromEnv(process.env);
  const site = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const articles = loadArticles(process.env.CONTENT_DIR ?? 'content');
  const cache = new LRUCache<string, Cached>({ max: Number(process.env.CACHE_MAX) || 5000 });
  const times = () => new TimesSource(repo, conv);
  const today = () => pktToday(now());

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

  // ---------------- JSON API ----------------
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
    const urls = [`${site}/`, ...Object.keys(PROVINCE_NAMES).map((s) => `${site}/${s}`), ...repo.allCities().map((x) => `${site}/${x.slug}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `<url><loc>${u}</loc><lastmod>${d}</lastmod><changefreq>daily</changefreq></url>`).join('\n')}\n</urlset>\n`;
    return c.body(xml, 200, { 'Content-Type': 'application/xml; charset=UTF-8' });
  });

  // ---------------- Pages ----------------
  app.get('/', (c) => {
    const date = today();
    const cities = repo.allCities();
    const provinces = Object.entries(PROVINCE_NAMES).map(([slug, name]) => ({ slug, name, count: cities.filter((x) => x.province === slug).length }));
    return c.html(<HomePage site={site} date={date} hijriOffset={conv.hijriOffsetDays} cityCount={cities.length}
      majors={withDays(cities.slice(0, 12), date)} popular={cities.slice(12, 72)} provinces={provinces} />);
  });

  app.get('/search', (c) => {
    const [first] = repo.search(c.req.query('q') ?? '', 1);
    return first ? c.redirect(placeUrl(first)) : c.html(<NotFoundPage site={site} />, 404);
  });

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
    const period = ramadanPeriod(date, conv.hijriOffsetDays, process.env);
    const ramadanDay = period ? t.day(target, period.start) : null;
    // Countdown data as absolute timestamps, so the browser timer keeps running correctly
    // (through cached pages, sleeping tabs and day changes) until Eid.
    const countdown: RamadanCountdown | null = period && {
      start: ymdKey(period.start), eid: ymdKey(period.eid), announced: period.announced,
      begin: pktMs(addDays(period.start, -1), t.day(target, addDays(period.start, -1)).maghrib),
      days: t.days(target, period.start, period.days).map(({ date: d, day: x }) => [pktMs(d, x.sehriEnd), pktMs(d, x.iftar)] as [number, number]),
    };
    const facts: Facts = {
      place: target, provinceName: PROVINCE_NAMES[target.province], date, day,
      near: nearPlace, nearDay: nearPlace ? t.day(nearPlace, date) : null,
      qibla: qibla(target.lat, target.lon), dayLength: day.sunset - day.sunrise,
      hijriText: hijri(date, conv.hijriOffsetDays).text,
      friday: { date: fri, dhuhr: t.day(target, fri).dhuhr },
      ramadan: period && ramadanDay ? { start: period.start, eid: period.eid, announced: period.announced, sehri: ramadanDay.sehriEnd, iftar: ramadanDay.iftar } : null,
    };
    return c.html(<CityPage site={site} city={city} local={local} facts={facts} month={t.days(target, date, 30)}
      about={aboutParagraphs(facts)} faq={faqs(facts)} nearby={repo.nearbyCities(target)}
      article={articles.cities.get(city.slug!) ?? null} hijriOffset={conv.hijriOffsetDays} ramadan={countdown} />);
  });

  app.notFound((c) => c.html(<NotFoundPage site={site} />, 404));
  return app;
}
