import type { Child } from 'hono/jsx';
import { raw } from 'hono/html';
import { fmtDate, type Facts } from './lib/content.ts';
import { h12, hijri, ymdKey, type YMD } from './lib/date.ts';
import type { Day, Window } from './lib/engine.ts';
import { PROVINCE_NAMES, type Place } from './lib/repo.ts';
import { asset } from './lib/assets.ts';

export const SITE_NAME = 'Namaz Timings Pakistan';

const jsonLd = (data: unknown) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

type LayoutProps = {
  title: string; description: string; canonical: string; noindex?: boolean;
  ld?: unknown[]; showHeaderSearch?: boolean; children: Child;
};

export function Layout(p: LayoutProps) {
  return (
    <>
      {raw('<!doctype html>')}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{p.title}</title>
          <meta name="description" content={p.description} />
          <link rel="canonical" href={p.canonical} />
          {p.noindex && <meta name="robots" content="noindex, follow" />}
          <meta property="og:type" content="website" />
          <meta property="og:site_name" content={SITE_NAME} />
          <meta property="og:title" content={p.title} />
          <meta property="og:description" content={p.description} />
          <meta property="og:url" content={p.canonical} />
          <meta name="theme-color" content="#0f6b4a" />
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
          <link rel="stylesheet" href={asset('style.css')} />
          <script src={asset('app.js')} defer></script>
          {(p.ld ?? []).map(jsonLd)}
        </head>
        <body>
          <header class="site-header">
            <div class="container header-row">
              <a class="brand" href="/" aria-label={`${SITE_NAME} home`}>
                <span class="brand-mark" aria-hidden="true">◐</span> {SITE_NAME}
              </a>
              {p.showHeaderSearch !== false && <SearchBox compact />}
            </div>
          </header>
          <main>{p.children}</main>
          <Footer />
        </body>
      </html>
    </>
  );
}

export function SearchBox(p: { compact?: boolean }) {
  return (
    <div class={p.compact ? 'search-row compact' : 'search-row'}>
      <form class="search" action="/search" method="get" role="search">
        <label class="sr-only" for={p.compact ? 'q-head' : 'q'}>Search a city, town or village</label>
        <input id={p.compact ? 'q-head' : 'q'} class="search-input" name="q" type="search"
          placeholder="Search city, town or village…" autocomplete="off" />
        <ul class="suggest" hidden></ul>
      </form>
      <button class="btn locate" type="button" data-locate>
        <span aria-hidden="true">⌖</span><span class="label-long">Use my location</span><span class="label-short">Near me</span>
      </button>
    </div>
  );
}

function Footer() {
  return (
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <p class="footer-brand">{SITE_NAME}</p>
          <p>Daily namaz timings for every city in Pakistan, calculated with the University of Islamic Sciences, Karachi method. Times may differ from your local mosque by 1–2 minutes; follow your mosque for jamaat times.</p>
        </div>
        <div>
          <p class="footer-title">Provinces</p>
          <ul class="footer-links">
            {Object.entries(PROVINCE_NAMES).map(([slug, name]) => <li><a href={`/${slug}`}>{name}</a></li>)}
          </ul>
        </div>
        <div>
          <p class="footer-title">Sources</p>
          <p>Place data © <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0). Reference timings: <a href="https://aladhan.com/">AlAdhan</a>.</p>
        </div>
      </div>
    </footer>
  );
}

const Section = (p: { title?: string; id?: string; lead?: string; children: Child }) => (
  <section class="section" id={p.id}>
    {p.title && <h2 class="section-title">{p.title}</h2>}
    {p.lead && <p class="section-lead">{p.lead}</p>}
    {p.children}
  </section>
);

const crumbsLd = (items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});
const faqLd = (list: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: list.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

const Crumbs = (p: { items: [string, string | null][] }) => (
  <nav class="crumbs" aria-label="Breadcrumb">
    {p.items.map(([name, href], i) => (
      <>{i > 0 && <span aria-hidden="true"> › </span>}{href ? <a href={href}>{name}</a> : <span>{name}</span>}</>
    ))}
  </nav>
);

const FiveTimes = (p: { day: Day }) => (
  <dl class="mini-times">
    {([['Fajr', p.day.fajr], ['Dhuhr', p.day.dhuhr], ['Asr', p.day.asrHanafi], ['Maghrib', p.day.maghrib], ['Isha', p.day.isha]] as const).map(([n, t]) => (
      <div><dt>{n}</dt><dd>{h12(t).slice(0, -3)}<small>{h12(t).slice(-2).toLowerCase()}</small></dd></div>
    ))}
  </dl>
);

const CityCards = (p: { items: { place: Place; day: Day }[] }) => (
  <div class="card-grid city-grid">
    {p.items.map(({ place, day }) => (
      <a class="card city-card" href={`/${place.slug}`}>
        <span class="city-card-name">{place.name}</span>
        <FiveTimes day={day} />
      </a>
    ))}
  </div>
);

/** Names only; duplicate names get "near X" so they stay distinguishable. */
function NameList(p: { places: Place[]; nearNames: Map<number, string> }) {
  const counts = new Map<string, number>();
  for (const x of p.places) counts.set(x.name, (counts.get(x.name) ?? 0) + 1);
  return (
    <ul class="name-list">
      {p.places.map((x) => (
        <li><a href={`/${x.slug}`}>{x.name}{(counts.get(x.name) ?? 0) > 1 && p.nearNames.get(x.id) ? <span class="muted"> near {p.nearNames.get(x.id)}</span> : ''}</a></li>
      ))}
    </ul>
  );
}

function Faq(p: { list: { q: string; a: string }[] }) {
  return (
    <div class="faq">
      {p.list.map((f) => (
        <details class="faq-item">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}

// ---------------- Home ----------------
export function HomePage(p: {
  site: string; date: YMD; hijriOffset: number; majors: { place: Place; day: Day }[];
  popular: Place[]; provinces: { slug: string; name: string; count: number }[]; cityCount: number;
}) {
  const faq = [
    { q: 'How accurate are these namaz timings?', a: 'Times follow the University of Islamic Sciences, Karachi method used across Pakistan and match leading Pakistani timetables to within about a minute. Your local mosque may differ by 1–2 minutes.' },
    { q: 'Which Asr time should I follow, Hanafi or Shafi?', a: "Most Pakistanis follow the Hanafi Asr time, which starts later. Every city page shows both, so you can follow your school of thought." },
    { q: 'When do the timings update?', a: 'Every page updates automatically at midnight Pakistan time with the new date, times and 30-day timetable.' },
    { q: 'My village is not listed. How do I get its times?', a: 'Type your village in the search box or tap “Use my location”. We cover about 149,000 places in Pakistan and show times for your exact location on the nearest city page.' },
  ];
  return (
    <Layout title={`Namaz Timings Pakistan Today – Prayer Times for ${p.cityCount} Cities`}
      description={`Today's namaz timings for ${p.cityCount} cities in Pakistan: Fajr, Dhuhr, Asr, Maghrib, Isha, Sehri and Iftar, updated daily. Find your city or use your location.`}
      canonical={`${p.site}/`} showHeaderSearch={false}
      ld={[{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: `${p.site}/`,
        potentialAction: { '@type': 'SearchAction', target: `${p.site}/search?q={query}`, 'query-input': 'required name=query' } }, faqLd(faq)]}>
      <section class="hero">
        <div class="container hero-inner">
          <p class="hero-date">{fmtDate(p.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {hijri(p.date, p.hijriOffset).text}</p>
          <h1 class="hero-title">Namaz Timings in Pakistan Today</h1>
          <p class="hero-lead">Accurate prayer times for {p.cityCount} cities and every village — Fajr, Dhuhr, Asr, Maghrib, Isha, Sehri and Iftar.</p>
          <SearchBox />
          <p class="hero-note">Times update automatically every night at 12:00 AM Pakistan time.</p>
        </div>
      </section>
      <div class="container">
        <Section title="Today in major cities" lead="Tap a city for Sunrise, Sehri, Iftar, nafl times and the 30-day timetable.">
          <CityCards items={p.majors} />
        </Section>
        <Section title="Browse by province">
          <div class="card-grid province-grid">
            {p.provinces.map((pr) => (
              <a class="card province-card" href={`/${pr.slug}`}>
                <span class="province-name">{pr.name}</span>
                <span class="muted">{pr.count} cities</span>
              </a>
            ))}
          </div>
        </Section>
        <Section title="Popular cities">
          <ul class="name-list">{p.popular.map((x) => <li><a href={`/${x.slug}`}>{x.name}</a></li>)}</ul>
        </Section>
        <Section title="How we calculate prayer times">
          <div class="card-grid three">
            <div class="card"><h3>Karachi method</h3><p>Fajr and Isha at 18° below the horizon, the standard method in Pakistan.</p></div>
            <div class="card"><h3>Hanafi and Shafi Asr</h3><p>Both Asr times are shown on every city page, with Hanafi first.</p></div>
            <div class="card"><h3>Checked daily</h3><p>City times are cross-checked with the AlAdhan service and refresh every day.</p></div>
          </div>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

// ---------------- Province ----------------
export function ProvincePage(p: {
  site: string; slug: string; name: string; date: YMD; majors: { place: Place; day: Day }[];
  all: Place[]; nearNames: Map<number, string>; article: string | null;
}) {
  const groups = new Map<string, Place[]>();
  for (const c of p.all) {
    const L = (c.name[0] ?? '#').toUpperCase();
    const k = /[A-Z]/.test(L) ? L : '#';
    groups.set(k, [...(groups.get(k) ?? []), c]);
  }
  const letters = [...groups.keys()].sort();
  const url = `${p.site}/${p.slug}`;
  return (
    <Layout title={`${p.name} Namaz Timings Today – Prayer Times for ${p.all.length} Cities`}
      description={`Namaz timings for all ${p.all.length} cities in ${p.name} for ${fmtDate(p.date)}: Fajr, Dhuhr, Asr, Maghrib and Isha, plus an A–Z list of every city.`}
      canonical={url} ld={[crumbsLd([['Pakistan', `${p.site}/`], [p.name, url]])]}>
      <div class="container">
        <Crumbs items={[['Pakistan', '/'], [p.name, null]]} />
        <header class="page-head">
          <h1>{p.name} Namaz Timings</h1>
          <p class="page-sub">{fmtDate(p.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · {p.all.length} cities</p>
        </header>
        <Section title={`Major cities in ${p.name}`}><CityCards items={p.majors} /></Section>
        {p.article && <Section><div class="prose" dangerouslySetInnerHTML={{ __html: p.article }} /></Section>}
        <Section title={`All cities in ${p.name} (A–Z)`} id="a-z">
          <nav class="letter-bar" aria-label="Jump to letter">
            {letters.map((L) => <a href={`#letter-${L}`}>{L}</a>)}
          </nav>
          {letters.map((L) => (
            <div class="letter-group" id={`letter-${L}`}>
              <h3 class="letter">{L}</h3>
              <NameList places={groups.get(L)!} nearNames={p.nearNames} />
            </div>
          ))}
        </Section>
      </div>
    </Layout>
  );
}

// ---------------- City ----------------
/** begin = Maghrib on the eve of the first fast; days = [sehriEndMs, iftarMs] per fast (UTC ms). */
export type RamadanCountdown = { start: string; eid: string; announced: boolean; begin: number; days: [number, number][] };

const ymdFromKey = (k: string): YMD => { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; };

function RamadanTimer(p: { r: RamadanCountdown }) {
  const start = ymdFromKey(p.r.start);
  const startText = fmtDate(start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div class="ramadan" id="ramadan" data-ramadan={JSON.stringify(p.r)}>
      <p class="ramadan-label" data-r-label>Ramadan begins in</p>
      <div class="ramadan-clock" data-r-clock aria-live="off">
        {(['days', 'hours', 'min', 'sec'] as const).map((u) => (
          <div class="ramadan-unit"><span class="ramadan-num" data-r={u}>--</span><span class="ramadan-unit-label">{u}</span></div>
        ))}
      </div>
      <p class="ramadan-note" data-r-note>
        {p.r.announced
          ? <>First fast: {startText} (announced by the Ruet-e-Hilal Committee).</>
          : <>Expected first fast: {startText}, or a day later subject to moon sighting by Pakistan's Ruet-e-Hilal Committee.</>}
      </p>
    </div>
  );
}
const win = (w: Window) => `${h12(w.start)} – ${h12(w.end)}`;

export function CityPage(p: {
  site: string; city: Place; local: Place | null; facts: Facts; month: { date: YMD; day: Day }[];
  about: string[]; faq: { q: string; a: string }[]; nearby: Place[]; article: string | null; hijriOffset: number;
  ramadan: RamadanCountdown | null;
}) {
  const { city, local, facts: f } = p;
  const day = f.day;
  const prov = PROVINCE_NAMES[city.province];
  const target = local ?? city;
  const url = `${p.site}/${city.slug}`;
  const dateLong = fmtDate(f.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const prayers: [string, number][] = [
    ['Fajr', day.fajr], ['Sunrise', day.sunrise], ['Dhuhr', day.dhuhr], ['Asr', day.asrHanafi], ['Maghrib', day.maghrib], ['Isha', day.isha],
  ];
  const title = local
    ? `${local.name} Namaz Time Today (near ${city.name}) – ${SITE_NAME}`
    : `${city.name} Namaz Time Today, ${fmtDate(f.date, { day: 'numeric', month: 'short', year: 'numeric' })} – Fajr ${h12(day.fajr)}`;
  const description = `Prayer times in ${target.name} for ${dateLong}: Fajr ${h12(day.fajr)}, Sunrise ${h12(day.sunrise)}, Dhuhr ${h12(day.dhuhr)}, Asr ${h12(day.asrHanafi)}, Maghrib ${h12(day.maghrib)}, Isha ${h12(day.isha)}. Sehri, Iftar and 30-day timetable.`;
  return (
    <Layout title={title} description={description} canonical={url} noindex={!!local}
      ld={local ? [] : [
        crumbsLd([['Pakistan', `${p.site}/`], [prov, `${p.site}/${city.province}`], [city.name, url]]),
        { '@context': 'https://schema.org', '@type': 'Place', name: city.name, url,
          geo: { '@type': 'GeoCoordinates', latitude: city.lat, longitude: city.lon },
          address: { '@type': 'PostalAddress', addressRegion: prov, addressCountry: 'PK' } },
        faqLd(p.faq),
      ]}>
      <div class="container">
        <Crumbs items={[['Pakistan', '/'], [prov, `/${city.province}`], [city.name, local ? `/${city.slug}` : null], ...(local ? [[local.name, null] as [string, null]] : [])]} />
        <header class="page-head">
          <h1>{local ? `${local.name} Namaz Timings` : `${city.name} Namaz Time Today`}</h1>
          <p class="page-sub">{dateLong} · {hijri(f.date, p.hijriOffset).text}</p>
          {local && <p class="notice">Showing times for your location, {local.name}, about {Math.round(local.near_km ?? 0)} km from {city.name}. <a href={`/${city.slug}`}>See {city.name} times</a></p>}
          <div class="page-actions">
            <button class="btn locate" type="button" data-locate><span aria-hidden="true">⌖</span> Use my location for exact times</button>
          </div>
        </header>

        <div class="today-grid">
          <section class="card today" id="today" data-date={ymdKey(f.date)} data-times={JSON.stringify(prayers)}>
            <p class="next" id="next" hidden></p>
            <table class="times">
              <caption class="sr-only">Prayer times today in {target.name}</caption>
              <tbody>
                {prayers.map(([name, t]) => <tr data-name={name}><th scope="row">{name}</th><td>{h12(t)}</td></tr>)}
                <tr class="sub"><th scope="row">Asr (Shafi'i)</th><td>{h12(day.asrShafi)}</td></tr>
              </tbody>
            </table>
          </section>
          <div class="side-cards">
            <section class="card">
              <h2 class="card-title">Sehri &amp; Iftar</h2>
              {p.ramadan && <RamadanTimer r={p.ramadan} />}
              <table class="times compact"><tbody>
                <tr><th scope="row">Sehri ends</th><td>{h12(day.sehriEnd)}</td></tr>
                <tr><th scope="row">Iftar</th><td>{h12(day.iftar)}</td></tr>
              </tbody></table>
            </section>
            <section class="card">
              <h2 class="card-title">Nafl prayers</h2>
              <table class="times compact"><tbody>
                <tr><th scope="row">Tahajjud</th><td>{win(day.tahajjud)}</td></tr>
                <tr><th scope="row">Ishraq</th><td>{win(day.ishraq)}</td></tr>
                <tr><th scope="row">Chasht</th><td>{win(day.chasht)}</td></tr>
              </tbody></table>
            </section>
            <section class="card warn">
              <h2 class="card-title">Forbidden times</h2>
              <table class="times compact"><tbody>
                <tr><th scope="row">After sunrise</th><td>{win(day.forbidden.sunrise)}</td></tr>
                <tr><th scope="row">Zawal</th><td>{win(day.forbidden.zawal)}</td></tr>
                <tr><th scope="row">Before sunset</th><td>{win(day.forbidden.sunset)}</td></tr>
              </tbody></table>
            </section>
          </div>
        </div>

        <Section title={`${target.name} prayer timetable – next 30 days`} id="timetable">
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Date</th><th>Hijri</th><th>Fajr</th><th>Sunrise</th><th>Dhuhr</th><th>Asr</th><th>Asr (S)</th><th>Maghrib</th><th>Isha</th></tr></thead>
              <tbody>
                {p.month.map(({ date, day: d }, i) => (
                  <tr class={i === 0 ? 'is-today' : (new Date(Date.UTC(date.y, date.m - 1, date.d)).getUTCDay() === 5 ? 'is-friday' : '')}>
                    <td>{fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                    <td>{hijri(date, p.hijriOffset).d}</td>
                    <td>{h12(d.fajr)}</td><td>{h12(d.sunrise)}</td><td>{h12(d.dhuhr)}</td>
                    <td>{h12(d.asrHanafi)}</td><td>{h12(d.asrShafi)}</td><td>{h12(d.maghrib)}</td><td>{h12(d.isha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted small">Asr = Hanafi, Asr (S) = Shafi'i. Fridays are highlighted (Jumu'ah replaces Dhuhr).</p>
        </Section>

        <div class="two-col">
          <Section title={`About prayer times in ${target.name}`}>
            <div class="prose">{p.about.map((t) => <p>{t}</p>)}</div>
            {p.article && !local && <div class="prose" dangerouslySetInnerHTML={{ __html: p.article }} />}
          </Section>
          <Section title="Qibla direction">
            <div class="card qibla">
              <svg viewBox="0 0 100 100" class="compass" role="img" aria-label={`Qibla ${f.qibla.bearing} degrees from north`}>
                <circle cx="50" cy="50" r="46" class="compass-ring" />
                <text x="50" y="14" class="compass-n">N</text>
                <g transform={`rotate(${f.qibla.bearing} 50 50)`}>
                  <line x1="50" y1="50" x2="50" y2="16" class="compass-needle" />
                  <circle cx="50" cy="16" r="4" class="compass-tip" />
                </g>
                <circle cx="50" cy="50" r="3" class="compass-hub" />
              </svg>
              <p class="qibla-deg">{f.qibla.bearing}°</p>
              <p class="muted">{f.qibla.compass} from true north · {f.qibla.km.toLocaleString('en-US')} km to Makkah</p>
            </div>
          </Section>
        </div>

        {p.nearby.length > 0 && (
          <Section title={`Cities near ${target.name}`}>
            <ul class="name-list">{p.nearby.map((x) => <li><a href={`/${x.slug}`}>{x.name}</a></li>)}</ul>
          </Section>
        )}

        <Section title="Frequently asked questions"><Faq list={p.faq} /></Section>
      </div>
    </Layout>
  );
}

export function NotFoundPage(p: { site: string }) {
  return (
    <Layout title={`Page not found – ${SITE_NAME}`} description="Page not found" canonical={`${p.site}/`} noindex>
      <div class="container">
        <header class="page-head">
          <h1>Page not found</h1>
          <p class="page-sub">Search for your city or village, or use your location.</p>
        </header>
        <SearchBox />
      </div>
    </Layout>
  );
}
