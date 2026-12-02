import { createContext, useContext, type Child } from 'hono/jsx';
import { raw } from 'hono/html';
import { fmtDate, type Facts } from './lib/content.ts';
import { h12, hijri, ymdKey, type YMD } from './lib/date.ts';
import type { Day, Window } from './lib/engine.ts';
import { PROVINCE_NAMES, type Place } from './lib/repo.ts';
import { RAKATS, type NearbyRow, type RamadanPreview, type YearOverview } from './lib/cityfacts.ts';
import type { SiteContent } from './lib/site-content.ts';
import { splitCitations } from './lib/references.ts';

export const SITE_NAME = 'Alif Meem';

// Drawn icons (one 1.75px stroke family), never glyphs or emoji.
export const Icon = (p: { d: string; size?: number }) => (
  <svg class="icon" width={p.size ?? 20} height={p.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={p.d} /></svg>
);
const PIN = 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z';
const SEARCH = 'M10.8 18.1a7.3 7.3 0 1 0 0-14.6 7.3 7.3 0 0 0 0 14.6zM16.2 16.2 21 21';
export const ARROW = 'M5 12h14M13 6l6 6-6 6';
const CHEVRON = 'M6 9l6 6 6-6';

/** Mark: a mihrab arch, the niche that shows the prayer direction. */
const Mark = () => (
  <svg class="brand-mark" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="currentColor" opacity=".16" />
    <path d="M9 25.5V15.2c0-4.6 3.1-8 7-10 3.9 2 7 5.4 7 10v10.3z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" />
    <path d="M12.8 25.5v-8.6c0-2.4 1.3-4.3 3.2-5.5 1.9 1.2 3.2 3.1 3.2 5.5v8.6z" fill="currentColor" />
  </svg>
);

/**
 * The card's own top edge as a pointed four-centred (Mughal) arch, the mihrab niche: the side walls rise straight into
 * convex shoulders that meet at a point under the star finial. Stretches to the card's width; the stroke stays 1px.
 */
const ARCH_D = 'M0 10C0 5.4 20 3 38 1.7C44 1.2 48.4 .55 50 0C51.6 .55 56 1.2 62 1.7C80 3 100 5.4 100 10';
export const ArchTop = () => (
  <>
    <svg class="arch-cap" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <path class="fill" d={`${ARCH_D}Z`} /><path class="line" d={ARCH_D} />
    </svg>
    <span class="arch-finial" aria-hidden="true"></span>
  </>
);
export const STAR_D = 'M12 1L15.22 4.22L19.78 4.22L19.78 8.78L23 12L19.78 15.22L19.78 19.78L15.22 19.78L12 23L8.78 19.78L4.22 19.78L4.22 15.22L1 12L4.22 8.78L4.22 4.22L8.78 4.22Z';

const jsonLd = (data: unknown) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

type LayoutProps = {
  title: string; description: string; canonical: string; noindex?: boolean;
  ld?: unknown[]; showHeaderSearch?: boolean; hero?: Child; path?: string; children: Child;
};

/** Main navigation, centred in the header on every page. */
export const NAV: [string, string][] = [
  ['Upcoming events', '/islamic-events'], ['Read Surah', '/surah'], ['Ramadan countdown', '/ramadan'],
  ['Islamic date', '/islamic-date'], ['Duas', '/duas'],
];

// Chrome prefetches same-site links as soon as the visitor hovers or presses, so pages open instantly.
const SPECULATION = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: ['/api/*', '/search*', '/*\?*'] } }] }, eagerness: 'moderate' }] });

export const LayoutRuntime = createContext<{
  theme?: string;
  staticMode?: string;
  assets: SiteContent['assets'];
}>({ assets: { 'style.css': 'dev', 'app.js': 'dev' } });

export function Layout(p: LayoutProps) {
  const { theme, staticMode, assets } = useContext(LayoutRuntime);
  return (
    <>
      {raw('<!doctype html>')}
      <html lang="en" data-theme={theme || undefined} data-static={staticMode ? "" : undefined}>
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
          <meta name="theme-color" content="#064e3b" />
          <link rel="preload" href="/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin="" />
          <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
          <link rel="stylesheet" href={`/style.css?v=${assets['style.css']}`} />
          <script src={`/app.js?v=${assets['app.js']}`} defer></script>
          <script type="speculationrules" dangerouslySetInnerHTML={{ __html: SPECULATION }} />
          {(p.ld ?? []).map(jsonLd)}
        </head>
        <body>
          <div class={p.hero ? 'masthead has-hero' : 'masthead'}>
            {p.hero && <span class="masthead-light" aria-hidden="true"></span>}
            <header class="site-header">
              <div class="container header-row">
                <a class="brand" href="/" aria-label={`${SITE_NAME} home`}><Mark /> {SITE_NAME}</a>
                <nav class="header-nav" aria-label="Main">
                  {NAV.map(([label, href]) => <a href={href} aria-current={p.path?.startsWith(href) ? 'page' : undefined}>{label}</a>)}
                </nav>
                <div class="header-end">{p.showHeaderSearch !== false && <SearchBox compact />}</div>
              </div>
            </header>
            {p.hero}
          </div>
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
        <Icon d={SEARCH} size={p.compact ? 18 : 20} />
        <input id={p.compact ? 'q-head' : 'q'} class="search-input" name="q" type="search"
          placeholder={p.compact ? 'Search' : 'City or village'} autocomplete="off" />
        <ul class="suggest" hidden></ul>
      </form>
      <button class="btn locate" type="button" data-locate aria-label="Use my location" title="Use my location">
        <Icon d={PIN} size={p.compact ? 18 : 20} /><span class="label-long">Use my location</span><span class="label-short">Near me</span>
      </button>
    </div>
  );
}

function Footer() {
  return (
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-about">
          <p class="footer-brand"><Mark /> {SITE_NAME}</p>
          <p>Daily namaz timings for every city in Pakistan, calculated with the University of Islamic Sciences, Karachi method. Times may differ from your local mosque by 1–2 minutes; follow your mosque for jamaat times.</p>
          <p class="footer-sources">Place data © <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0) and <a href="https://www.wikidata.org/">Wikidata</a>. Prayer times: <a href="https://aladhan.com/">AlAdhan</a>. Quran text: <a href="https://tanzil.net/">Tanzil.net</a>.</p>
        </div>
        <div>
          <p class="footer-title">Explore</p>
          <ul class="footer-links">{NAV.map(([label, href]) => <li><a href={href}>{label}</a></li>)}<li><a href="/hadith">Hadith</a></li><li><a href="/ayat">Ayats</a></li></ul>
        </div>
        <div>
          <p class="footer-title">Provinces</p>
          <ul class="footer-links">
            {Object.entries(PROVINCE_NAMES).map(([slug, name]) => <li><a href={`/${slug}`}>{name}</a></li>)}
          </ul>
        </div>
        <div>
          <p class="footer-title">Alif Meem</p>
          <ul class="footer-links">
            <li><a href="/about">About us</a></li>
            <li><a href="/privacy-policy">Privacy policy</a></li>
            <li><a href="/terms">Terms and disclaimer</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export const Section = (p: { title?: string; id?: string; lead?: string; children: Child }) => (
  <section class="section" id={p.id}>
    {p.title && <h2 class="section-title">{p.title}</h2>}
    {p.lead && <p class="section-lead">{p.lead}</p>}
    {p.children}
  </section>
);

export const crumbsLd = (items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
});
export const faqLd = (list: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: list.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

export const Crumbs = (p: { items: [string, string | null][] }) => (
  <nav class="crumbs" aria-label="Breadcrumb">
    {p.items.map(([name, href], i) => (
      <>{i > 0 && <span aria-hidden="true"> › </span>}{href ? <a href={href}>{name}</a> : <span>{name}</span>}</>
    ))}
  </nav>
);

const FiveTimes = (p: { day: Day }) => (
  <dl class="mini-times">
    {([['Fajr', p.day.fajr], ['Dhuhr', p.day.dhuhr], ['Asr', p.day.asrHanafi], ['Maghrib', p.day.maghrib], ['Isha', p.day.isha]] as const).map(([n, t]) => (
      <div><dt>{n}</dt><dd>{h12(t).slice(0, -3)}<small>{h12(t).slice(-2)}</small></dd></div>
    ))}
  </dl>
);

const CityCards = (p: { items: { place: Place; day: Day }[]; date?: YMD }) => (
  <div class="card-grid city-grid">
    {p.items.map(({ place, day }) => (
      <a class="city-card" href={`/${place.slug}`} data-date={p.date ? ymdKey(p.date) : undefined}
        data-times={JSON.stringify([day.fajr, day.dhuhr, day.asrHanafi, day.maghrib, day.isha])}>
        <div class="card arch arch-sm">
          <ArchTop />
          <span class="city-card-head"><span class="city-card-name">{place.name}</span><span class="city-card-next" hidden></span></span>
          <FiveTimes day={day} />
          {p.date && <span class="day-track" aria-hidden="true"><i></i><b></b></span>}
        </div>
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

/** Text with every hadith or Quran citation that has a page on this site turned into an internal link. */
export const RefText = (p: { text: string }) => (
  <>{splitCitations(p.text).map((part) => (typeof part === 'string' ? part : <a href={part.href}>{part.text}</a>))}</>
);

export function Faq(p: { list: { q: string; a: string }[] }) {
  return (
    <div class="faq">
      {p.list.map((f) => (
        <details class="faq-item">
          <summary>{f.q}<Icon d={CHEVRON} size={18} /></summary>
          <div class="faq-a"><p><RefText text={f.a} /></p></div>
        </details>
      ))}
    </div>
  );
}

// ---------------- Home ----------------
export function HomePage(p: {
  site: string; date: YMD; hijriOffset: number; majors: { place: Place; day: Day }[];
  popular: Place[]; provinces: { slug: string; name: string; count: number }[]; cityCount: number;
  explore: { hijri: string; nextEvent: { name: string; days: number } | null; ramadanDays: number | null; ramadanYear: number | null };
  surahs: { slug: string; name: string; meaning: string }[]; duas: { slug: string; title: string }[];
  az: { letter: string; letters: string[]; cities: { name: string; url: string; note: string | null }[] }; noindex?: boolean;
}) {
  const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);
  const faq = [
    { q: 'How accurate are these namaz timings?', a: 'Times follow the University of Islamic Sciences, Karachi method used across Pakistan. City times come from the AlAdhan service, and our own calculation for every other place agrees with it within 2 minutes. Your local mosque may differ by 1–2 minutes.' },
    { q: 'Which Asr time should I follow, Hanafi or Shafi?', a: "Most Pakistanis follow the Hanafi Asr time, which starts later. Every city page shows both, so you can follow your school of thought." },
    { q: 'When do the timings update?', a: 'Every page updates automatically at midnight Pakistan time with the new date, times and 30-day timetable.' },
    { q: 'My village is not listed. How do I get its times?', a: 'Type your village in the search box or tap “Use my location”. We cover about 149,000 places in Pakistan and show times for your exact location on the nearest city page.' },
    { q: 'Do you show Fiqh Jafria Sehri and Iftar times?', a: 'Yes. Every city page shows Fiqh Jafria Sehri and Iftar next to the Hanafi times: Iftar when the sun is 4.5° below the horizon, and Sehri ending 10 minutes before Fajr, as Pakistani Jafria timetables publish them.' },
    { q: 'When will Ramadan start in Pakistan?', a: `${p.explore.ramadanDays != null ? `Ramadan ${p.explore.ramadanYear} is ${inDays(p.explore.ramadanDays)}. ` : ''}The exact date is announced by Pakistan's Central Ruet-e-Hilal Committee after moon sighting; our Ramadan page shows the expected date, a live countdown and Sehri and Iftar timetables for each city.` },
    { q: 'Is Alif Meem free to use?', a: 'Yes. Every page is free, needs no account and sets no tracking cookies.' },
  ];
  return (
    <Layout title={`Namaz Timings Pakistan Today – Prayer Times for ${p.cityCount} Cities`}
      description={`Today's namaz timings for ${p.cityCount} cities in Pakistan: Fajr, Dhuhr, Asr, Maghrib, Isha, Sehri and Iftar, updated daily. Find your city or use your location.`}
      canonical={`${p.site}/`} noindex={p.noindex} showHeaderSearch={false}
      ld={[{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: `${p.site}/`,
        potentialAction: { '@type': 'SearchAction', target: `${p.site}/search?q={query}`, 'query-input': 'required name=query' } }, faqLd(faq)]}
      hero={
        <section class="hero" data-cursor-light>
          <div class="container hero-inner">
            <div class="hero-search">
              <h1 class="hero-title">Namaz Timings in Pakistan Today</h1>
              <p class="hero-lead">Accurate prayer times for {p.cityCount} cities and every village, with Sehri, Iftar and the next 30 days.</p>
              <SearchBox />
            </div>
            <div class="hero-calendar">
              <ArchTop />
              <p class="hero-date">
                <time datetime={ymdKey(p.date)}>{fmtDate(p.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
                <span class="sep" aria-hidden="true">·</span>
                <span>{hijri(p.date, p.hijriOffset).text}</span>
              </p>
              <p class="hero-note">Pakistan time <strong data-pk-clock>&nbsp;</strong><span><span class="sep" aria-hidden="true"> · </span>times refresh at 12:00 AM</span></p>
            </div>
          </div>
        </section>
      }>
      <div class="container home-sections">
        <Section title="Today in major cities" id="cities" lead="The next prayer is marked in each city. Open a city for Sunrise, Sehri, Iftar, nafl times and the 30-day timetable.">
          <CityCards items={p.majors} date={p.date} />
        </Section>
        <Section title="Explore" id="explore">
          <div class="explore-list">
            <a class="explore-row" href="/islamic-date"><span class="explore-name">Islamic date</span><span class="explore-value">{p.explore.hijri}</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/islamic-events"><span class="explore-name">Upcoming events</span><span class="explore-value">{p.explore.nextEvent ? `${p.explore.nextEvent.name} ${inDays(p.explore.nextEvent.days)}` : 'Islamic events this year'}</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/ramadan"><span class="explore-name">Ramadan countdown</span><span class="explore-value">{p.explore.ramadanDays != null ? `Ramadan ${p.explore.ramadanYear} ${inDays(p.explore.ramadanDays)}` : 'Sehri and Iftar timetables'}</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/surah"><span class="explore-name">Read Surah</span><span class="explore-value">All 114 surahs in Arabic with English</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/duas"><span class="explore-name">Duas</span><span class="explore-value">Daily duas with Arabic, Urdu and English</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/namaz-guide"><span class="explore-name">Namaz guide</span><span class="explore-value">Prayer times, rakats and steps</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/hadith"><span class="explore-name">Hadith</span><span class="explore-value">Arabic, English meaning and grade</span><Icon d={ARROW} size={18} /></a>
            <a class="explore-row" href="/ayat"><span class="explore-name">Ayats</span><span class="explore-value">Search the Quran by topic</span><Icon d={ARROW} size={18} /></a>
          </div>
        </Section>
        <Section title="Browse by province" id="provinces">
          <div class="province-list">
            {p.provinces.map((pr) => (
              <a class="province-row" href={`/${pr.slug}`}>
                <span class="province-name">{pr.name}</span>
                <span class="province-count">{pr.count} cities</span>
                <Icon d={ARROW} size={18} />
              </a>
            ))}
          </div>
        </Section>
        <Section title="Popular cities">
          <ul class="name-list">{p.popular.map((x) => <li><a href={`/${x.slug}`}>{x.name}</a></li>)}</ul>
        </Section>
        <Section title="Cities A to Z" id="a-z" lead={`All ${p.cityCount} city pages by first letter. Pick a letter to list its cities.`}>
          <nav class="letter-bar az-bar" aria-label="Cities by first letter" data-az>
            {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((L) => p.az.letters.includes(L)
              ? <a href={`/?letter=${L.toLowerCase()}#a-z`} data-letter={L} aria-current={L === p.az.letter ? 'true' : undefined} aria-label={`Cities starting with ${L}`}>{L}</a>
              : <span class="az-off" aria-hidden="true">{L}</span>)}
          </nav>
          <div class="az-list" data-az-list aria-live="polite">
            <p class="az-head"><strong>{p.az.letter}</strong> · {p.az.cities.length} {p.az.cities.length === 1 ? 'city' : 'cities'}</p>
            <ul class="name-list">{p.az.cities.map((x) => <li><a href={x.url}>{x.name}{x.note ? <span class="muted"> · {x.note}</span> : ''}</a></li>)}</ul>
          </div>
        </Section>
        <div class="split">
          <Section title="Popular surahs">
            <ul class="link-list">{p.surahs.map((x) => <li><a href={`/surah/${x.slug}`}>Surah {x.name}</a><span class="muted"> · {x.meaning}</span></li>)}</ul>
          </Section>
          <Section title="Popular duas">
            <ul class="link-list">{p.duas.map((x) => <li><a href={`/duas/${x.slug}`}>{x.title}</a></li>)}</ul>
          </Section>
        </div>
        <Section title="How we calculate prayer times">
          <dl class="facts">
            <div><dt>Karachi method</dt><dd>Fajr and Isha begin when the sun is 18° below the horizon, the standard used across Pakistan.</dd></div>
            <div><dt>Hanafi and Shafi'i Asr</dt><dd>Both Asr times are on every city page. Hanafi, followed by most Pakistanis, is shown first.</dd></div>
            <div><dt>Sourced from AlAdhan</dt><dd>City times come from the AlAdhan service, refreshed daily. Our own calculation for every other place agrees with it within 2 minutes.</dd></div>
            <div><dt>Every village</dt><dd>Search any of about 149,000 places, or use your location, for times calculated at your exact spot.</dd></div>
          </dl>
        </Section>
        <Section title="About Alif Meem" id="about">
          <div class="prose">
            <p>Alif Meem shows namaz times for every city, town and village in Pakistan: {p.cityCount} cities with their own page, and about 149,000 smaller places you can reach by search or by tapping “Use my location”. Each page shows today's five prayers, Sunrise, Sehri and Iftar for both Hanafi and Fiqh Jafria, the nafl and forbidden times, and the next 30 days.</p>
            <p>Times follow the University of Islamic Sciences, Karachi method, with Fajr and Isha when the sun is 18° below the horizon, which is the standard used across Pakistan. City times come from the AlAdhan service and are refreshed daily; every other place is calculated for its exact coordinates and agrees with AlAdhan within two minutes. Pages update themselves at midnight Pakistan time, so the date, times and timetable are always current.</p>
            <p>Islamic dates follow the Umm al-Qura calendar until Pakistan's Ruet-e-Hilal Committee announces a moon sighting, and we say so wherever a date may move by a day. Your local mosque may set its jamaat a few minutes later than the start times shown here.</p>
          </div>
        </Section>
        <Section title="Frequently asked questions" id="faq"><Faq list={faq} /></Section>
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
export type RamadanCountdown = { start: string; eid: string; announced: boolean; alt: string | null; begin: number; days: [number, number][] };

export const ymdFromKey = (k: string): YMD => { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; };

export function RamadanTimer(p: { r: RamadanCountdown }) {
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
          : <>Expected first fast in Pakistan: {startText}{p.r.alt ? <>, or {fmtDate(ymdFromKey(p.r.alt), { weekday: 'long', day: 'numeric', month: 'long' })} if the moon is sighted a day earlier</> : ', subject to moon sighting'}. Pakistan's Ruet-e-Hilal Committee confirms the date.</>}
      </p>
    </div>
  );
}
/**
 * The sun's path over the day: altitude follows a cosine around solar noon (Dhuhr), crossing the horizon
 * at Sunrise and Maghrib. Drawn from 40 minutes before Fajr to 40 minutes after Isha. app.js marks "now".
 */
function DayArc(p: { day: Day; name: string }) {
  const d = p.day;
  const W = 400, padX = 12, top = 18, horizon = 94, below = 24;
  const t0 = d.fajr - 40, t1 = d.isha + 40;
  const c0 = Math.cos((2 * Math.PI * (d.sunrise - d.dhuhr)) / 1440);
  const alt = (t: number) => Math.cos((2 * Math.PI * (t - d.dhuhr)) / 1440) - c0;
  const max = 1 - c0, minAbs = Math.max(-alt(t0), -alt(t1), 0.01);
  const x = (t: number) => padX + ((t - t0) / (t1 - t0)) * (W - 2 * padX);
  const y = (t: number) => { const a = alt(t); return a >= 0 ? horizon - (a / max) * (horizon - top) : horizon + (-a / minAbs) * below; };
  const pts = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  const f1 = (v: number) => v.toFixed(1);
  const curve = pts(t0, t1, 90).map((t, i) => `${i ? 'L' : 'M'}${f1(x(t))} ${f1(y(t))}`).join('');
  const daylight = pts(d.sunrise, d.maghrib, 60).map((t, i) => `${i ? 'L' : 'M'}${f1(x(t))} ${f1(y(t))}`).join('') + 'Z';
  const marks: [string, number][] = [['Fajr', d.fajr], ['Sunrise', d.sunrise], ['Dhuhr', d.dhuhr], ['Asr', d.asrHanafi], ['Maghrib', d.maghrib], ['Isha', d.isha]];
  const geo = { t0, t1, W, padX, top, horizon, below, dhuhr: d.dhuhr, c0, max, minAbs };
  return (
    <svg class="day-arc" viewBox={`0 0 ${W} ${horizon + below + 6}`} role="img" data-arc={JSON.stringify(geo)}
      aria-label={`The sun's path over ${p.name} today: Fajr ${h12(d.fajr)}, Sunrise ${h12(d.sunrise)}, Dhuhr ${h12(d.dhuhr)}, Asr ${h12(d.asrHanafi)}, Maghrib ${h12(d.maghrib)}, Isha ${h12(d.isha)}`}>
      <defs>
        <linearGradient id="arc-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="arc-grad-top" /><stop offset="1" class="arc-grad-bottom" /></linearGradient>
        <clipPath id="arc-clip"><rect x="0" y="-20" width="0" height="200" /></clipPath>
      </defs>
      <path d={daylight} fill="url(#arc-grad)" />
      <line class="arc-horizon" x1="0" x2={W} y1={horizon} y2={horizon} />
      <path class="arc-path" d={curve} />
      <path class="arc-done" d={curve} pathLength="1" clip-path="url(#arc-clip)" />
      {marks.map(([n, t]) => <circle class="arc-dot" data-name={n} cx={f1(x(t))} cy={f1(y(t))} r="4"><title>{n} {h12(t)}</title></circle>)}
      <text class="arc-label" x={f1(x(d.sunrise) - 8)} y={horizon - 7} text-anchor="end">Sunrise</text>
      <text class="arc-label" x={f1(x(d.maghrib) + 8)} y={horizon - 7} text-anchor="start">Sunset</text>
      <g class="arc-sun" transform={`translate(${f1(x(d.dhuhr))} ${top})`}>
        <circle class="arc-sun-glow" r="13" />
        <path class="arc-sun-star" d={STAR_D} transform="translate(-8 -8) scale(.667)" />
      </g>
    </svg>
  );
}

const win = (w: Window) => `${h12(w.start)} – ${h12(w.end)}`;
const durShort = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
const diffLabel = (d: number) => (d === 0 ? 'same time' : `${Math.abs(d)} min ${d > 0 ? 'later' : 'earlier'}`);

/**
 * Task 1 display name: the plain city name, unless another city page shares
 * it. Same-name cities in different provinces get a province qualifier
 * ("Thatta (Sindh)"); a same-province city whose slug carries a suffix gets
 * its nearest place as qualifier ("Wah Cantt (Taxila)") — the suffix IS the
 * nearest place, see scripts/build-db.mjs. The plain base city keeps the
 * plain name. No district/tehsil exists in repo data (GeoNames admin2 is a
 * numeric code, admin3 empty), so no district is claimed here. Returns the
 * plain name when no honest qualifier exists (Hattian Bala: the two pages
 * share name, province and nearest place — that pair is merged in Task 6).
 */
export function cityDisplayName(city: Place, all: Place[], near: Place | null): string {
  const same = all.filter((c) => c.name === city.name);
  if (same.length === 1) return city.name;
  const sameProv = same.filter((c) => c.province === city.province);
  const isBase = sameProv.every((c) => (c.slug ?? '').length >= (city.slug ?? '').length);
  if (!isBase) {
    if (near && near.name !== city.name) return `${city.name} (${near.name})`;
    return city.name;
  }
  if (same.some((c) => c.province !== city.province)) return `${city.name} (${PROVINCE_NAMES[city.province]})`;
  return city.name;
}

/** Task 1 title tiers: first template that fits 50-60 chars wins. */
export function cityTitle(name: string): string {
  const tiers = [
    `${name} Namaz Time Today & Prayer Timetable | ${SITE_NAME}`,
    `${name} Namaz Times Today & Timetable | ${SITE_NAME}`,
    `${name} Prayer Times Today | ${SITE_NAME}`,
    `${name} Namaz Time Today | ${SITE_NAME}`,
    `${name} Namaz Times | ${SITE_NAME}`,
    `${name} Namaz Times Today`,
  ];
  return tiers.find((t) => t.length >= 50 && t.length <= 60) ?? tiers[tiers.length - 1];
}

/** Task 1 meta tiers: first template that fits 140-160 chars wins. */
export function cityDescription(name: string, day: Day): string {
  const tiers = [
    `Prayer times in ${name} today: Fajr ${h12(day.fajr)}, Sunrise ${h12(day.sunrise)}, Maghrib ${h12(day.maghrib)}, Isha ${h12(day.isha)}. See the full 30-day timetable and Ramadan 2027 dates.`,
    `Prayer times in ${name} today: Fajr ${h12(day.fajr)}, Sunrise ${h12(day.sunrise)}, Maghrib ${h12(day.maghrib)}. See the full 30-day timetable and Ramadan 2027 dates.`,
    `Prayer times in ${name} today: Fajr ${h12(day.fajr)}, Maghrib ${h12(day.maghrib)}. See the full 30-day timetable and Ramadan 2027 dates.`,
    `Prayer times in ${name}: Fajr ${h12(day.fajr)}, Maghrib ${h12(day.maghrib)}. See the full 30-day timetable and Ramadan 2027 dates.`,
  ];
  return tiers.find((t) => t.length >= 140 && t.length <= 160) ?? tiers[tiers.length - 1];
}

export function CityPage(p: {
  site: string; city: Place; local: Place | null; facts: Facts; month: { date: YMD; day: Day }[];
  about: string[]; faq: { q: string; a: string }[]; nearby: Place[]; article: string | null; hijriOffset: number;
  year: YearOverview; compare: NearbyRow[]; preview: RamadanPreview | null;
  ramadan: RamadanCountdown | null; displayName: string;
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
  // Task 1: titles carry no daily date and no Fajr time; tiered templates pick
  // the first that lands in 50-60 chars. Metas carry 2+ city-specific values
  // plus a CTA and land in 140-160 chars. Never truncated mid-word: whole
  // templates only, so a page that fits no tier keeps the shortest template
  // and is logged by the validator (none do today: names run 3-41 chars).
  const title = local
    ? `${local.name} Namaz Time Today (near ${city.name}) – ${SITE_NAME}`
    : cityTitle(p.displayName);
  const description = local
    ? `Prayer times in ${target.name} for ${dateLong}: Fajr ${h12(day.fajr)}, Sunrise ${h12(day.sunrise)}, Dhuhr ${h12(day.dhuhr)}, Asr ${h12(day.asrHanafi)}, Maghrib ${h12(day.maghrib)}, Isha ${h12(day.isha)}. Sehri, Iftar and 30-day timetable.`
    : cityDescription(p.displayName, day);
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
          <h1>{local ? `${local.name} Namaz Timings` : `${p.displayName} Namaz Time Today`}</h1>
          <p class="page-sub">{dateLong} · {hijri(f.date, p.hijriOffset).text}</p>
          {local && <p class="notice">Showing times for your location, {local.name}, about {Math.round(local.near_km ?? 0)} km from {city.name}. <a href={`/${city.slug}`}>See {city.name} times</a></p>}
          <div class="page-actions">
            <button class="btn locate" type="button" data-locate><Icon d={PIN} size={18} /> Use my location for exact times</button>
          </div>
        </header>

        <div class="today-grid">
          <section class="card arch today" id="today" data-date={ymdKey(f.date)} data-times={JSON.stringify(prayers)}>
            <ArchTop />
            <div class="today-head">
              <h2 class="card-title">Today in {target.name}</h2>
            </div>
            <DayArc day={day} name={target.name} />
            <table class="times">
              <caption class="sr-only">Prayer times today in {target.name}</caption>
              <tbody>
                {prayers.map(([name, t]) => <tr data-name={name}><th scope="row">{name}</th><td>{h12(t)}</td></tr>)}
                <tr class="sub"><th scope="row">Asr (Shafi'i)</th><td>{h12(day.asrShafi)}</td></tr>
              </tbody>
            </table>
          </section>
          <div class="side-stack">
          <section class="card arch next-card" id="next-prayer"
            data-next={JSON.stringify({ date: ymdKey(f.date), friday: new Date(Date.UTC(f.date.y, f.date.m - 1, f.date.d)).getUTCDay() === 5,
              times: [['Fajr', day.fajr], ['Dhuhr', day.dhuhr], ['Asr', day.asrHanafi], ['Maghrib', day.maghrib], ['Isha', day.isha]],
              tomorrowFajr: p.month[1]?.day.fajr ?? null })}>
            <ArchTop />
            <h2 class="card-title">Next prayer in {target.name}</h2>
            <p class="next-big"><span class="next-big-name" data-n-name>&nbsp;</span> <span class="next-big-at" data-n-at></span></p>
            <div class="ramadan-clock next-clock" aria-hidden="true">
              {(['hours', 'min', 'sec'] as const).map((u) => (
                <div class="ramadan-unit"><span class="ramadan-num" data-n={u}>--</span><span class="ramadan-unit-label">{u}</span></div>
              ))}
            </div>
            <p class="next-then" data-n-then>&nbsp;</p>
            <p class="sr-only" data-n-status aria-live="polite"></p>
          </section>
          <section class="card warn">
            <h2 class="card-title">Forbidden times</h2>
            <table class="times compact"><tbody>
              <tr><th scope="row">After sunrise</th><td>{win(day.forbidden.sunrise)}</td></tr>
              <tr><th scope="row">Zawal</th><td>{win(day.forbidden.zawal)}</td></tr>
              <tr><th scope="row">Before sunset</th><td>{win(day.forbidden.sunset)}</td></tr>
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
          </div>
        </div>

        {p.ramadan && (
          <Section title={`Ramadan ${p.ramadan.start.slice(0, 4)} countdown`} id="ramadan-countdown">
            <div class="card arch arch-xl ramadan-band">
              <ArchTop />
              <RamadanTimer r={p.ramadan} />
              <p class="ramadan-band-link"><a href={`/ramadan/${city.slug}`}>{city.name} Ramadan timetable</a> · <a href="/ramadan">Ramadan countdown</a></p>
            </div>
          </Section>
        )}

        <Section title={`${target.name} prayer timetable – next 30 days`} id="timetable">
          <div class="table-scroll">
            <table class="month numeric-columns">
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

        <Section title={`${target.name} prayer times month by month`} id="year"
          lead={`Over the next 12 months Fajr is earliest on ${fmtDate(p.year.earliestFajr.date)} (${h12(p.year.earliestFajr.min)}) and latest on ${fmtDate(p.year.latestFajr.date)} (${h12(p.year.latestFajr.min)}). The longest day has ${durShort(p.year.longestDay.min)} of daylight (${fmtDate(p.year.longestDay.date, { day: 'numeric', month: 'long' })}); the shortest has ${durShort(p.year.shortestDay.min)} (${fmtDate(p.year.shortestDay.date, { day: 'numeric', month: 'long' })}).`}>
          <div class="table-scroll">
            <table class="month numeric-columns">
              <thead><tr><th>Date</th><th>Fajr</th><th>Sunrise</th><th>Dhuhr</th><th>Asr</th><th>Maghrib</th><th>Isha</th></tr></thead>
              <tbody>
                {p.year.months.map((m) => (
                  <tr class={m.date.m === f.date.m ? 'is-today' : ''}>
                    <td>{fmtDate(m.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>{h12(m.fajr)}</td><td>{h12(m.sunrise)}</td>
                    <td>{h12(m.dhuhr)}</td><td>{h12(m.asr)}</td><td>{h12(m.maghrib)}</td><td>{h12(m.isha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted small">Times for the 1st of each month, calculated with the Karachi method (Hanafi Asr).</p>
        </Section>

        {p.compare.length > 0 && (
          <Section title={`${target.name} compared with nearby cities`} id="nearby"
            lead="Today's Fajr and Maghrib difference. Places to the west see each prayer later, because the sun reaches them later.">
            <div class="table-scroll">
              <table class="month numeric-columns">
                <thead><tr><th>City</th><th>Distance</th><th>Fajr</th><th>Maghrib</th></tr></thead>
                <tbody>
                  {p.compare.map((r) => (
                    <tr>
                      <td><a href={`/${r.place.slug}`}>{r.place.name}</a></td>
                      <td>{r.km} km {r.direction}</td>
                      <td>{diffLabel(r.dFajr)}</td>
                      <td>{diffLabel(r.dMaghrib)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        )}

        {p.preview && (
          <Section title={`Ramadan ${p.preview.period.start.y} in ${target.name}`} id="ramadan-preview">
            <dl class="facts">
              <div><dt>{p.preview.period.announced ? 'First fast' : 'Expected first fast'}</dt><dd>{fmtDate(p.preview.period.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{p.preview.period.alternative ? ` (or ${fmtDate(p.preview.period.alternative, { weekday: 'short', day: 'numeric', month: 'short' })} after moon sighting)` : ''}</dd></div>
              <div><dt>First day Sehri and Iftar</dt><dd>Hanafi {h12(p.preview.first.sehriEnd)} and {h12(p.preview.first.iftar)} · Jafria {h12(p.preview.first.jafria.sehriEnd)} and {h12(p.preview.first.jafria.iftar)}</dd></div>
              <div><dt>Longest and shortest fast</dt><dd>{durShort(p.preview.longest.min)} on {fmtDate(p.preview.longest.date, { day: 'numeric', month: 'short' })} · {durShort(p.preview.shortest.min)} on {fmtDate(p.preview.shortest.date, { day: 'numeric', month: 'short' })}</dd></div>
              <div><dt>Eid ul-Fitr</dt><dd>{fmtDate(p.preview.period.eid, { weekday: 'long', day: 'numeric', month: 'long' })} (expected)</dd></div>
            </dl>
            <p class="note-line"><a href={`/ramadan/${city.slug}`}>Full {city.name} Ramadan timetable</a> · <a href="/duas/iftar">Iftar dua</a> · <a href="/ramadan">Ramadan countdown</a></p>
          </Section>
        )}

        <Section title="Namaz in brief" id="rakats" lead="Rakats as commonly prayed in Pakistan (Hanafi).">
          <div class="table-scroll">
            <table class="month numeric-columns">
              <thead><tr><th>Prayer</th><th>Sunnah before</th><th>Fard</th><th>Sunnah after</th><th>Witr</th></tr></thead>
              <tbody>{RAKATS.map((r) => <tr><td>{r.prayer}</td><td>{r.before}</td><td>{r.fard}</td><td>{r.after}</td><td>{r.witr}</td></tr>)}</tbody>
            </table>
          </div>
          <p class="muted small">* Sunnah ghair mu'akkadah (recommended, not emphasised). Nafl rakats not shown. <a href="/namaz-guide">Read the full namaz guide</a>.</p>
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
                <g class="compass-turn" style={`--bearing:${f.qibla.bearing}deg`}>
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
