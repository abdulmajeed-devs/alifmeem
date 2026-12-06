import { Hono, type Context } from 'hono';
import { etag } from 'hono/etag';
import type { Child } from 'hono/jsx';
import { LRUCache } from 'lru-cache';
import type { Database } from './lib/database.ts';
import { cacheMax, clock, conventionsFromEnv, type RuntimeSettings } from './lib/config.ts';
import type { SiteContent } from './lib/site-content.ts';
import { aboutParagraphs, faqs, type Facts } from './lib/content.ts';
import { seasonalArticle } from './lib/seasonal-articles.ts';
import { pktMs, ramadanPeriod, ramadanPeriodForYear } from './lib/ramadan.ts';
import { CALENDARS_PATH, CALENDAR_YEARS, RAMADAN_CALENDAR_PATH, RAMADAN_CALENDAR_YEAR, islamicCalendarYear } from './lib/calendars.ts';
import { calendarEventGuide } from './lib/calendar-events.ts';
import { addDays, h12 as hhmm12, hhmm, parseYm, parseYmd, pktToday, secondsUntilPktMidnight, ymKey, ymdKey, hijri, type YMD } from './lib/date.ts';
import type { Day } from './lib/engine.ts';
import { qibla } from './lib/geo.ts';
import { compareNearby, ramadanPreview, yearOverview } from './lib/cityfacts.ts';
import { PROVINCE_NAMES, Repo, TimesSource, type Place, type Surah } from './lib/repo.ts';
import { CityPage, HomePage, LayoutRuntime, NotFoundPage, ProvincePage, type RamadanCountdown } from './views.tsx';
import { CalendarArchivePage, CalendarYearPage, DuaPage, DuasHubPage, EventPage, EventsPage, IslamicDatePage, NamazGuidePage, PANJ, QuranIndexPage, RamadanCalendarPage, RamadanCityPage, RamadanPage, SitePage, SurahPage } from './pages.tsx';
import { eventDatesByYear, hijriMonthDays, hijriToGregorian, upcomingEvents, HIJRI_MONTHS } from './lib/islamic.ts';
import { EVENT_CONTENT, eventContentBySlug, REFS } from './lib/event-content.ts';
import { AYAT, HADITH, ayatById, hadithById, splitCitations } from './lib/references.ts';
import { createQuranSearch, type QuranSearchRow } from './lib/quran-search.ts';
import { AyatHubPage, AyatPage, HadithHubPage, HadithPage, type CitedOn } from './refpages.tsx';
import { DUA_GROUPS } from './lib/duas.ts';
type Cached = { status: number; type: string; body: string; expires: number };
type AppEnv = {
  Bindings: { db: Database; now?: Date };
  Variables: { repo: Repo; now: Date };
};
export const NO_RESPONSE_CACHE = new Set(['/api/status', '/api/nearest', '/search']);

export function createApp(settings: RuntimeSettings, content: SiteContent, pages?: {
  quran: QuranSearchRow[];
  cacheEntries: () => number;
}) {
  const app = new Hono<AppEnv>();
  const conv = conventionsFromEnv(settings);
  const site = (settings.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const articles = { cities: new Map(content.articles.cities), provinces: new Map(content.articles.provinces) };
  const ramadanArticles = new Map(content.articles.ramadan);
  const surahContent = new Map(content.surahs);
  const hadithSources = new Map(content.hadith.map((row) => [row.key, row]));
  const cache = pages ? null : new LRUCache<string, Cached>({ max: cacheMax(settings) });
  const now = clock(settings);
  const today = (c: Context<AppEnv>) => pktToday(c.var.now);
  const periodFor = (date: YMD) => ramadanPeriod(date, conv.hijriOffsetDays, settings);
  const calendarRamadan = () => ramadanPeriodForYear(RAMADAN_CALENDAR_YEAR, conv.hijriOffsetDays, settings);
  const eventsFor = (date: YMD) => upcomingEvents(date, conv.hijriOffsetDays, periodFor(date), settings);
  const quranSearch = createQuranSearch(pages?.quran);
  let surahIndex: Surah[] | undefined;
  const surahs = async (repo: Repo) => surahIndex ?? (surahIndex = await repo.surahs());
  const layout = { theme: settings.FORCE_THEME, staticMode: settings.FORCE_STATIC, assets: content.assets };
  const html = (c: Context<AppEnv>, node: Child, status?: 404) => c.html(<LayoutRuntime.Provider value={layout}>{node}</LayoutRuntime.Provider>, status);

  /** Ramadan countdown data for a place, as absolute timestamps (see RamadanTimer). */
  const ramadanCountdown = (target: Place, t: TimesSource, period: NonNullable<ReturnType<typeof periodFor>>): RamadanCountdown => {
    const eve = addDays(period.start, -1);
    return {
      start: ymdKey(period.start), eid: ymdKey(period.eid), announced: period.announced, alt: period.alternative ? ymdKey(period.alternative) : null,
      begin: pktMs(eve, t.day(target, eve).maghrib),
      days: t.days(target, period.start, period.days).map(({ date: d, day: x }) => [pktMs(d, x.sehriEnd), pktMs(d, x.iftar)] as [number, number]),
    };
  };

  if (pages) app.use('*', etag());
  app.use('*', async (c, next) => {
    c.set('repo', new Repo(c.env.db));
    c.set('now', c.env.now ?? now());
    await next();
  });
  // Page cache: every GET response is kept until the next midnight in Pakistan;
  // the key includes today's date, so pages roll over automatically.
  if (cache) app.use('*', async (c, next) => {
    if (c.req.method !== 'GET' || NO_RESPONSE_CACHE.has(c.req.path)) return next();
    const u = new URL(c.req.url);
    const key = `${ymdKey(today(c))}|${u.pathname}${u.search}`;
    const hit = cache.get(key);
    const ttl = secondsUntilPktMidnight(c.var.now);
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

  const placeUrl = (c: Context<AppEnv>, p: Place, near?: Place) => {
    if (p.is_city) return `/${p.slug}`;
    return near ? `/${near.slug}?near=${p.id}` : '/';
  };
  const placeJson = (c: Context<AppEnv>, p: Place, near?: Place) => {
    return { id: p.id, name: p.name, province: PROVINCE_NAMES[p.province], city: !!p.is_city, near: p.is_city ? null : near?.name ?? null, url: placeUrl(c, p, near) };
  };
  const villageCities = (repo: Repo, places: Place[]) => repo.nearPlaces(places.filter((p) => !p.is_city));
  const dayJson = (d: Day) => ({
    source: d.source, fajr: hhmm(d.fajr), sunrise: hhmm(d.sunrise), dhuhr: hhmm(d.dhuhr),
    asrHanafi: hhmm(d.asrHanafi), asrShafi: hhmm(d.asrShafi), maghrib: hhmm(d.maghrib), isha: hhmm(d.isha),
    sunset: hhmm(d.sunset), sehriEnd: hhmm(d.sehriEnd), iftar: hhmm(d.iftar),
    jafria: { sehriEnd: hhmm(d.jafria.sehriEnd), iftar: hhmm(d.jafria.iftar) },
    tahajjud: [hhmm(d.tahajjud.start), hhmm(d.tahajjud.end)], ishraq: [hhmm(d.ishraq.start), hhmm(d.ishraq.end)],
    chasht: [hhmm(d.chasht.start), hhmm(d.chasht.end)],
    forbidden: Object.fromEntries(Object.entries(d.forbidden).map(([k, w]) => [k, [hhmm(w.start), hhmm(w.end)]])),
  });
  const withDays = async (repo: Repo, places: Place[], date: YMD) => {
    const t = await TimesSource.load(repo, conv, { places, from: date, count: 1 });
    return places.map((place) => ({ place, day: t.day(place, date) }));
  };

  // Cities grouped by first letter, for the homepage A–Z list (names only; duplicates get their province).
  const azIndex = (() => {
    let built: { letters: string[]; by: Map<string, { name: string; url: string; note: string | null }[]> } | null = null;
    return async (c: Context<AppEnv>, cities?: Place[]) => {
      if (built) return built;
      const repo = c.var.repo;
      const all = (cities ?? await repo.allCities()).slice().sort((a, b) => a.name.localeCompare(b.name, 'en'));
      const same = new Map<string, Place[]>();
      for (const x of all) {
        const twins = same.get(x.name);
        if (twins) twins.push(x);
        else same.set(x.name, [x]);
      }
      const nearPlaces = await repo.nearPlaces(all.filter((x) => (same.get(x.name)?.length ?? 0) > 1));
      // Shared names: the province tells them apart, or, within one province, the nearest big city.
      const note = (x: Place) => {
        const twins = same.get(x.name) ?? [];
        if (twins.length < 2) return null;
        const local = twins.filter((t) => t.province === x.province).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9));
        const near = local.length > 1 && local[0].id !== x.id && x.near_id ? nearPlaces.get(x.near_id) : null;
        return near && near.name !== x.name ? `near ${near.name}` : PROVINCE_NAMES[x.province];
      };
      const by = new Map<string, { name: string; url: string; note: string | null }[]>();
      for (const x of all) {
        const L = /^[a-z]/i.test(x.name) ? x.name[0].toUpperCase() : '#';
        const entry = { name: x.name, url: `/${x.slug}`, note: note(x) };
        const group = by.get(L);
        if (group) group.push(entry);
        else by.set(L, [entry]);
      }
      built = { letters: [...by.keys()].filter((L) => L !== '#').sort(), by };
      return built;
    };
  })();

  // ---------------- JSON API ----------------
  app.get('/api/cities', async (c) => {
    const L = (c.req.query('letter') ?? '').toUpperCase();
    if (!/^[A-Z]$/.test(L)) return c.json({ error: 'letter must be A–Z' }, 404);
    const list = (await azIndex(c)).by.get(L) ?? [];
    return c.json({ letter: L, count: list.length, cities: list });
  });

  app.get('/api/search', async (c) => {
    const repo = c.var.repo;
    const places = await repo.search(c.req.query('q') ?? '');
    const near = await villageCities(repo, places);
    return c.json(places.map((p) => placeJson(c, p, near.get(p.near_id ?? 0))));
  });

  app.get('/api/nearest', async (c) => {
    const lat = Number(c.req.query('lat'));
    const lon = Number(c.req.query('lon'));
    if (!(lat >= 23 && lat <= 38 && lon >= 60 && lon <= 78)) return c.json({ error: 'This location is outside Pakistan.' }, 400);
    const repo = c.var.repo;
    const p = await repo.nearest(lat, lon);
    if (!p) return c.json({ error: 'No place found nearby.' }, 404);
    const near = await villageCities(repo, [p]);
    return c.json(placeJson(c, p, near.get(p.near_id ?? 0)));
  });

  app.get('/api/times', async (c) => {
    const repo = c.var.repo;
    const id = Number(c.req.query('place'));
    const place = await (id ? repo.byId(id) : repo.cityBySlug(c.req.query('place') ?? ''));
    if (!place) return c.json({ error: 'Unknown place (use ?place=<id or province/city>)' }, 404);
    const date = c.req.query('date') ? parseYmd(c.req.query('date')) : today(c);
    if (!date) return c.json({ error: 'date must be YYYY-MM-DD' }, 400);
    const [near, t] = await Promise.all([
      villageCities(repo, [place]),
      TimesSource.load(repo, conv, { places: [place], from: date, count: 1 }),
    ]);
    return c.json({ place: placeJson(c, place, near.get(place.near_id ?? 0)), date: ymdKey(date), timezone: 'Asia/Karachi', times: dayJson(t.day(place, date)) });
  });

  app.get('/api/month', async (c) => {
    const repo = c.var.repo;
    const id = Number(c.req.query('place'));
    const place = await (id ? repo.byId(id) : repo.cityBySlug(c.req.query('place') ?? ''));
    if (!place) return c.json({ error: 'Unknown place' }, 404);
    const ym = c.req.query('month') ? parseYm(c.req.query('month')) : today(c);
    if (!ym) return c.json({ error: 'month must be YYYY-MM' }, 400);
    const n = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
    const from = { ...ym, d: 1 };
    const [near, t] = await Promise.all([
      villageCities(repo, [place]),
      TimesSource.load(repo, conv, { places: [place], from, count: n }),
    ]);
    const rows = t.days(place, from, n);
    return c.json({ place: placeJson(c, place, near.get(place.near_id ?? 0)), timezone: 'Asia/Karachi', days: rows.map((r) => ({ date: ymdKey(r.date), ...dayJson(r.day) })) });
  });

  app.get('/api/status', async (c) => c.json({
    conventions: conv, refresh: await c.var.repo.refreshStatus(ymKey(today(c))), cacheEntries: pages?.cacheEntries() ?? cache?.size ?? 0,
  }));

  // ---------------- SEO files ----------------
  app.get('/robots.txt', (c) => c.text('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /search\n'));

  // ---------------- Pages ----------------
  app.get('/', async (c) => {
    const repo = c.var.repo;
    const date = today(c);
    const [cities, allSurahs] = await Promise.all([repo.allCities(), surahs(repo)]);
    const provinces = Object.entries(PROVINCE_NAMES).map(([slug, name]) => ({ slug, name, count: cities.filter((x) => x.province === slug).length }));
    const period = periodFor(date);
    const next = upcomingEvents(date, conv.hijriOffsetDays, period, settings)[0];
    const dayDiff = (d: YMD) => Math.round((Date.UTC(d.y, d.m - 1, d.d) - Date.UTC(date.y, date.m - 1, date.d)) / 86_400_000);
    const explore = {
      hijri: hijri(date, conv.hijriOffsetDays).text,
      nextEvent: next ? { name: next.name, days: next.daysUntil } : null,
      ramadanDays: period && dayDiff(period.start) >= 0 ? dayDiff(period.start) : null,
      ramadanYear: period ? period.start.y : null,
    };
    const featuredSurahs = ['yaseen', 'rahman', 'mulk', 'kahf', 'waqia', 'fatiha'].flatMap((slug) => allSurahs.find((s) => s.slug === slug) ?? []);
    const allDuas = DUA_GROUPS.flatMap((g) => g.duas);
    const duas = ['iftar', 'before-sleeping', 'travelling', 'leaving-home', 'after-eating', 'laylat-al-qadr']
      .map((id) => allDuas.find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => !!d).map((d) => ({ slug: d.id, title: d.title }));
    const [az, majors] = await Promise.all([azIndex(c, cities), withDays(repo, cities.slice(0, 12), date)]);
    const asked = (c.req.query('letter') ?? '').toUpperCase();
    const letter = az.letters.includes(asked) ? asked : 'A';
    return html(c, <HomePage site={site} date={date} hijriOffset={conv.hijriOffsetDays} cityCount={cities.length}
      majors={majors.map((item) => ({ ...item, url: placeUrl(c, item.place) }))} popular={cities.slice(12, 72)} provinces={provinces}
      explore={explore} surahs={featuredSurahs} duas={duas}
      az={{ letter, letters: az.letters, cities: az.by.get(letter) ?? [] }} noindex={!!c.req.query('letter')} />);
  });

  app.get('/search', async (c) => {
    const repo = c.var.repo;
    const [first] = await repo.search(c.req.query('q') ?? '', 1);
    if (!first) return html(c, <NotFoundPage site={site} />, 404);
    const near = await villageCities(repo, [first]);
    return c.redirect(placeUrl(c, first, near.get(first.near_id ?? 0)));
  });

  app.get('/prayer-lookup', async (c) => {
    const id = Number(c.req.query('place'));
    const place = Number.isSafeInteger(id) && id > 0 ? await c.var.repo.byId(id) : null;
    if (!place) return html(c, <NotFoundPage site={site} />, 404);
    const near = await villageCities(c.var.repo, [place]);
    return c.redirect(placeUrl(c, place, near.get(place.near_id ?? 0)));
  });

  // ---------------- Content pages (registered before the /:province catch-all) ----------------
  app.get('/islamic-events', (c) => {
    const date = today(c);
    return html(c, <EventsPage site={site} today={date} offset={conv.hijriOffsetDays} events={eventsFor(date)} />);
  });

  app.get(CALENDARS_PATH, (c) => html(c, <CalendarArchivePage site={site} />));

  app.get(`${CALENDARS_PATH}/:year`, (c) => {
    const param = c.req.param('year');
    const year = Number(param);
    if (String(year) !== param || !CALENDAR_YEARS.includes(year)) return html(c, <NotFoundPage site={site} />, 404);
    const isCurrentCalendar = year === RAMADAN_CALENDAR_YEAR;
    const period = isCurrentCalendar ? calendarRamadan() : null;
    const calendar = islamicCalendarYear(year, conv.hijriOffsetDays, period);
    const projected = isCurrentCalendar ? [1, 7].flatMap((month) =>
      upcomingEvents({ y: year, m: month, d: 1 }, conv.hijriOffsetDays, period, settings)) : [];
    return html(c, <CalendarYearPage site={site} calendar={calendar} guide={calendarEventGuide(calendar, projected)} />);
  });

  app.get(RAMADAN_CALENDAR_PATH, async (c) => {
    const period = calendarRamadan();
    if (!period) return html(c, <NotFoundPage site={site} />, 404);
    const cities = await c.var.repo.topCities(null, 12);
    const preceding = eventsFor({ y: RAMADAN_CALENDAR_YEAR, m: 1, d: 1 })
      .filter((event) => event.id === 'shab-e-miraj' || event.id === 'shab-e-barat');
    return html(c, <RamadanCalendarPage site={site} period={period} cities={cities} preceding={preceding} />);
  });

  // ---------------- Reference library: hadith, ayats, Quran search ----------------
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

  app.get('/api/quran-search', async (c) => {
    const r = await quranSearch(c.var.repo, c.req.query('q') ?? '');
    return c.json({ q: r.q, total: r.total, terms: r.terms, arabic: r.arabic, any: r.any,
      results: r.results.map((h) => ({ ref: `${h.surah}:${h.n}`, surah: h.surah, n: h.n, name: h.name, slug: h.slug, ar: h.ar, en: h.en })) });
  });

  app.get('/hadith', (c) => html(c, <HadithHubPage site={site} list={HADITH} q={c.req.query('q') ?? ''} />));
  app.get('/hadith/:id', (c) => {
    const h = hadithById.get(c.req.param('id'));
    if (!h) return html(c, <NotFoundPage site={site} />, 404);
    return html(c, <HadithPage site={site} h={h} src={hadithSources.get(`${h.collection}:${h.number}`) ?? null}
      cited={citedOn(`/hadith/${h.id}`)} more={HADITH.filter((x) => x.category === h.category && x.id !== h.id).slice(0, 8)} />);
  });
  app.get('/ayat', async (c) => {
    const repo = c.var.repo;
    const q = c.req.query('q');
    const [allSurahs, excerpts, search] = await Promise.all([
      surahs(repo),
      repo.excerpts(AYAT.map((a) => ({ surah: a.surah, n: a.from }))),
      q ? quranSearch(repo, q) : null,
    ]);
    const list = AYAT.flatMap((a) => {
      const surah = allSurahs.find((s) => s.n === a.surah);
      return surah ? [{ a, surah, first: excerpts.get(`${a.surah}:${a.from}`)?.en ?? '' }] : [];
    });
    return html(c, <AyatHubPage site={site} list={list} search={search} />);
  });
  app.get('/ayat/:id', async (c) => {
    const repo = c.var.repo;
    const a = ayatById.get(c.req.param('id'));
    const surah = a ? await repo.surah(String(a.surah)) : null;
    if (!a || !surah) return html(c, <NotFoundPage site={site} />, 404);
    const nums = Array.from({ length: a.to - a.from + 1 }, (_, i) => a.from + i);
    return html(c, <AyatPage site={site} a={a} surah={surah} ayahs={await repo.ayahs(a.surah, nums)} cited={citedOn(`/ayat/${a.id}`)}
      more={AYAT.filter((x) => x.category === a.category && x.id !== a.id)} />);
  });

  // One page per event: countdown, meaning, references. Night events count down to Maghrib in Islamabad.
  app.get('/islamic-events/:slug', async (c) => {
    const repo = c.var.repo;
    const content = eventContentBySlug.get(c.req.param('slug'));
    if (!content) return html(c, <NotFoundPage site={site} />, 404);
    const date = today(c);
    const events = eventsFor(date);
    const event = events.find((e) => e.id === content.id);
    if (!event) return html(c, <NotFoundPage site={site} />, 404);
    const isb = event.night ? await repo.cityBySlug('islamabad/islamabad') : null;
    let start = pktMs(event.date, 0), end = pktMs(event.date, 1440), startText = '12:00 AM';
    if (event.night && isb) {
      const eve = addDays(event.date, -1);
      const t = await TimesSource.load(repo, conv, { places: [isb], from: eve, count: 2 });
      const maghrib = t.day(isb, eve).maghrib;
      start = pktMs(eve, maghrib); end = pktMs(event.date, t.day(isb, event.date).fajr); startText = hhmm12(maghrib);
    }
    return html(c, <EventPage site={site} event={event} content={content} timer={{ start, end }} startText={startText}
      future={eventDatesByYear(event.id, event.hijriYear + 1, 4, conv.hijriOffsetDays)} others={events.filter((e) => e.id !== event.id)} />);
  });

  app.get('/islamic-date', (c) => {
    const date = today(c);
    let conversion: Parameters<typeof IslamicDatePage>[0]['conv'] = null;
    const dir = c.req.query('dir');
    const g = parseYmd(c.req.query('date'));
    const hd = Number(c.req.query('hd')), hm = Number(c.req.query('hm')), hy = Number(c.req.query('hy'));
    const hValid = hd >= 1 && hd <= 30 && hm >= 1 && hm <= 12 && hy >= 1300 && hy <= 1600;
    if (dir !== 'h2g' && g) conversion = { kind: 'g2h', from: g, to: hijri(g, conv.hijriOffsetDays) };
    else if (dir !== 'g2h' && hValid) conversion = { kind: 'h2g', from: `${hd} ${HIJRI_MONTHS[hm - 1]} ${hy} AH`, input: { d: hd, m: hm, y: hy }, to: hijriToGregorian(hy, hm, hd, conv.hijriOffsetDays) };
    return html(c, <IslamicDatePage site={site} today={date} offset={conv.hijriOffsetDays} month={hijriMonthDays(date, conv.hijriOffsetDays)} conv={conversion} />);
  });

  app.get('/ramadan', async (c) => {
    const repo = c.var.repo;
    const want = c.req.query('city');
    const requestedCity = want ? await repo.cityBySlug(want) : null;
    if (requestedCity) return c.redirect(`/ramadan/${requestedCity.slug}`, 301);
    const date = today(c);
    const period = periodFor(date);
    if (!period) return html(c, <NotFoundPage site={site} />, 404);
    const allCities = await repo.allCities();
    const majors = allCities.slice(0, 16);
    if (!majors.length) return html(c, <NotFoundPage site={site} />, 404);
    const t = await TimesSource.load(repo, conv, { places: majors, from: addDays(period.start, -1), count: period.days + 1 });
    const cities = majors.map((city) => {
      const rows = t.days(city, period.start, period.days);
      return { city, first: rows[0].day, longest: Math.max(...rows.map((r) => r.day.iftar - r.day.sehriEnd)),
        linked: true };
    });
    return html(c, <RamadanPage site={site} today={date} period={period} countdown={ramadanCountdown(majors[0], t, period)} cities={cities}
      allCities={allCities} />);
  });

  app.get('/ramadan/:province/:city', async (c) => {
    const repo = c.var.repo;
    const city = await repo.cityBySlug(`${c.req.param('province')}/${c.req.param('city')}`);
    const date = today(c);
    const period = periodFor(date);
    if (!city || !period) return html(c, <NotFoundPage site={site} />, 404);
    const [t, nearby] = await Promise.all([
      TimesSource.load(repo, conv, { places: [city], from: addDays(period.start, -1), count: period.days + 1 }),
      repo.nearbyCities(city, 8),
    ]);
    const rows = t.days(city, period.start, period.days);
    return html(c, <RamadanCityPage site={site} today={date} period={period} city={city} countdown={ramadanCountdown(city, t, period)}
      rows={rows} nearby={nearby} article={seasonalArticle(ramadanArticles.get(city.slug!), { kind: 'ramadan', name: city.name, period, rows }) ?? undefined}
      hijriOffset={conv.hijriOffsetDays} />);
  });

  app.get('/surah', async (c) => html(c, <QuranIndexPage site={site} surahs={await surahs(c.var.repo)} />));

  app.get('/surah/:slug', async (c) => {
    const repo = c.var.repo;
    const all = await surahs(repo);
    const slug = c.req.param('slug');
    const numeric = /^\d+$/.test(slug);
    const s = all.find((x) => numeric ? x.n === Number(slug) : x.slug === slug);
    if (!s) return html(c, <NotFoundPage site={site} />, 404);
    if (numeric) return c.redirect(`/surah/${s.slug}`, 301);
    const panj = PANJ.filter((x) => x !== s.slug).flatMap((x) => all.find((row) => row.slug === x) ?? []);
    const sameJuz = all.filter((x) => x.n !== s.n && x.juz_to >= s.juz_from && x.juz_from <= s.juz_to);
    return html(c, <SurahPage site={site} surah={s} ayahs={await repo.ayahs(s.n)} prev={all.find((x) => x.n === s.n - 1) ?? null}
      next={all.find((x) => x.n === s.n + 1) ?? null} bismillah={content.bismillah}
      content={surahContent.get(s.slug) ?? null} panj={panj} sameJuz={sameJuz} />);
  });

  const resolvedDuaGroups = async (repo: Repo) => {
    const refs = DUA_GROUPS.flatMap((g) => g.duas.flatMap((d) => d.quran?.ayahs.map((n) => ({ surah: d.quran!.surah, n })) ?? []));
    const [allSurahs, excerpts] = await Promise.all([surahs(repo), repo.excerpts(refs)]);
    return DUA_GROUPS.map((g) => ({
      ...g, duas: g.duas.map((d) => {
        const q = d.quran;
        if (!q) return d;
        return { ...d, verses: [...new Set(q.ayahs)].sort((a, b) => a - b).flatMap((n) => excerpts.get(`${q.surah}:${n}`) ?? []),
          surah: allSurahs.find((s) => s.n === q.surah) ?? null };
      }),
    }));
  };
  app.get('/duas', async (c) => html(c, <DuasHubPage site={site} groups={await resolvedDuaGroups(c.var.repo)} />));

  app.get('/duas/:slug', async (c) => {
    const groups = await resolvedDuaGroups(c.var.repo);
    const group = groups.find((g) => g.duas.some((d) => d.id === c.req.param('slug')));
    const dua = group?.duas.find((d) => d.id === c.req.param('slug'));
    if (!group || !dua) return html(c, <NotFoundPage site={site} />, 404);
    const links: [string, string][] = group.id === 'ramadan'
      ? [['Ramadan countdown and timetables', '/ramadan'], ['Sehri and Iftar times in your city', '/'], ['Upcoming Islamic events', '/islamic-events']]
      : group.id === 'prayer'
        ? [['Prayer times in your city', '/'], ['Namaz guide: times and rakats', '/namaz-guide'], ['Islamic date today', '/islamic-date']]
        : [['All duas', '/duas'], ['Read Surah Yaseen', '/surah/yaseen'], ['Prayer times in your city', '/']];
    return html(c, <DuaPage site={site} dua={dua} group={group} links={links} />);
  });

  app.get('/namaz-guide', async (c) => {
    const repo = c.var.repo;
    const [city] = await repo.topCities(null, 1);
    if (!city) return html(c, <NotFoundPage site={site} />, 404);
    const [{ day }] = await withDays(repo, [city], today(c));
    return html(c, <NamazGuidePage site={site} example={{ city, day }} />);
  });

  app.get('/about', (c) => html(c,
    <SitePage site={site} path="/about" title="About us" heading="About Alif Meem" description="Alif Meem gives accurate daily namaz timings for every city, town and village in Pakistan.">
      <p>Alif Meem helps Muslims in Pakistan find accurate namaz times for wherever they are. Search any of about 149,000 cities, towns and villages, or use your location, and see today's Fajr, Dhuhr, Asr, Maghrib and Isha with Sehri, Iftar and the next 30 days.</p>
      <h2>How the times are worked out</h2>
      <p>We use the University of Islamic Sciences, Karachi method (Fajr and Isha at 18°), the standard in Pakistan, and show both Hanafi and Shafi'i Asr. Times for city pages come from the AlAdhan service; times for every other place are calculated for its exact coordinates and agree with AlAdhan within 2 minutes.</p>
      <h2>What we don't do</h2>
      <p>We don't publish jamaat times, which each mosque sets. Islamic dates follow the Umm al-Qura calendar until Pakistan's Ruet-e-Hilal Committee announces moon sightings, so a date can differ by a day.</p>
      <h2>Sources</h2>
      <p>Place names and coordinates: GeoNames (CC BY 4.0) and Wikidata. Prayer times: AlAdhan. Quran text: Tanzil.net (Uthmani); English translation by M. M. Pickthall.</p>
    </SitePage>));

  app.get('/privacy-policy', (c) => html(c,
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

  app.get('/terms', (c) => html(c,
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

  app.get('/:province', async (c) => {
    const repo = c.var.repo;
    const slug = c.req.param('province');
    const name = PROVINCE_NAMES[slug];
    if (!name) return html(c, <NotFoundPage site={site} />, 404);
    const date = today(c);
    const [all, top] = await Promise.all([repo.citiesAlphabetical(slug), repo.topCities(slug, 12)]);
    const [near, majors] = await Promise.all([repo.nearPlaces(all), withDays(repo, top, date)]);
    const names = new Map(all.flatMap((p) => {
      const n = near.get(p.near_id ?? 0);
      return n ? [[p.id, n.name] as const] : [];
    }));
    return html(c, <ProvincePage site={site} slug={slug} name={name} date={date} all={all} nearNames={names}
      majors={majors.map((item) => ({ ...item, url: placeUrl(c, item.place) }))}
      article={seasonalArticle(articles.provinces.get(slug), { kind: 'province', name, period: periodFor(date) })} />);
  });

  app.get('/:province/:city', async (c) => {
    const repo = c.var.repo;
    const nearId = Number(c.req.query('near'));
    const [city, localRaw] = await Promise.all([
      repo.cityBySlug(`${c.req.param('province')}/${c.req.param('city')}`),
      nearId ? repo.byId(nearId) : null,
    ]);
    if (!city) return html(c, <NotFoundPage site={site} />, 404);
    if (localRaw?.is_city && localRaw.id !== city.id) return c.redirect(placeUrl(c, localRaw));
    const local = localRaw && localRaw.id !== city.id ? localRaw : null;
    const target = local ?? city;
    const date = today(c);
    const period = periodFor(date);
    const [nearPlace, nearby] = await Promise.all([
      target.near_id ? repo.byId(target.near_id) : null,
      repo.nearbyCities(target),
    ]);
    const comparePlaces = nearby.slice(0, 5);
    const t = await TimesSource.load(repo, conv,
      { places: [target], from: date, count: 30 },
      { places: nearPlace ? [...comparePlaces, nearPlace] : comparePlaces, from: date, count: 1 },
      ...(period ? [{ places: [target], from: addDays(period.start, -1), count: period.days + 1 }] : []),
    );
    const day = t.day(target, date);
    const fri = (() => { for (let i = 0; i < 7; i++) { const d = addDays(date, i); if (new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay() === 5) return d; } return date; })();
    const countdown = period ? ramadanCountdown(target, t, period) : null;
    const ramadanDay = period ? t.day(target, period.start) : null;
    const year = yearOverview(target, { y: date.y, m: date.m }, conv);
    const compare = compareNearby(target, day, comparePlaces, t, date);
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
    return html(c, <CityPage site={site} city={city} local={local} facts={facts} month={t.days(target, date, 30)}
      about={aboutParagraphs(facts)} faq={faqs(facts)} nearby={nearby} year={year} compare={compare} preview={preview}
      article={local ? null : seasonalArticle(articles.cities.get(city.slug!), { kind: 'city', name: city.name, facts })}
      hijriOffset={conv.hijriOffsetDays} ramadan={countdown} />);
  });

  app.notFound((c) => html(c, <NotFoundPage site={site} />, 404));
  return app;
}
