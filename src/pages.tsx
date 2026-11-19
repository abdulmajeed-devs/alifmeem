// Templates for the content pages: events, Islamic date, Ramadan, Quran, duas, and site pages.
import type { Child } from 'hono/jsx';
import { fmtDate } from './lib/content.ts';
import { h12, hijri, ymdKey, type YMD } from './lib/date.ts';
import type { Day } from './lib/engine.ts';
import { HIJRI_MONTHS, type IslamicEvent } from './lib/islamic.ts';
import type { RamadanPeriod } from './lib/ramadan.ts';
import type { Ayah, Place, Surah } from './lib/repo.ts';
import type { Dua, DuaGroup } from './lib/duas.ts';
import { ARROW, Crumbs, crumbsLd, Faq, faqLd, Icon, Layout, RamadanTimer, Section, SITE_NAME, type RamadanCountdown } from './views.tsx';

const longDate = (d: YMD) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (d: YMD) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const prevDay = (d: YMD): YMD => { const t = new Date(Date.UTC(d.y, d.m - 1, d.d - 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
const inDays = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);

function PageHead(p: { crumbs: [string, string | null][]; title: string; sub?: Child }) {
  return (
    <>
      <Crumbs items={p.crumbs} />
      <header class="page-head">
        <h1>{p.title}</h1>
        {p.sub && <p class="page-sub">{p.sub}</p>}
      </header>
    </>
  );
}

// ---------------- Upcoming events ----------------
export function EventsPage(p: { site: string; today: YMD; offset: number; events: IslamicEvent[] }) {
  const url = `${p.site}/islamic-events`;
  const next = p.events[0];
  const faq = [
    { q: 'Are these dates final for Pakistan?', a: "No. They follow the Umm al-Qura calendar. Pakistan's Central Ruet-e-Hilal Committee announces each month after moon sighting, so an event can fall one day later than shown." },
    { q: 'Why are some events shown on the evening before?', a: 'In the Islamic calendar the day begins at sunset, so night observances such as Shab-e-Barat and Laylat al-Qadr start on the evening before their Hijri date.' },
  ];
  return (
    <Layout title={`Upcoming Islamic Events ${p.today.y}–${p.today.y + 1} in Pakistan – Dates and Countdown`}
      description={`Expected dates of upcoming Islamic events in Pakistan${next ? `, starting with ${next.name} on ${longDate(next.date)}` : ''}: Ramadan, Eid ul-Fitr, Eid ul-Adha, Ashura, Shab-e-Barat and more.`}
      canonical={url} path="/islamic-events" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Upcoming events', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Upcoming events', null]]} title="Upcoming Islamic events"
          sub={<>Expected dates for Pakistan over the next twelve months · today is {hijri(p.today, p.offset).text}</>} />
        <Section>
          <ol class="event-list">
            {p.events.map((e) => (
              <li class={e === next ? 'event is-next' : 'event'}>
                <div class="event-when">
                  <span class="event-day">{e.date.d}</span>
                  <span class="event-month">{fmtDate(e.date, { month: 'short', year: 'numeric' })}</span>
                </div>
                <div class="event-body">
                  <h2 class="event-name">{e.name}</h2>
                  <p class="event-meta">
                    {e.night ? <>Night of {longDate(prevDay(e.date))} (evening)</> : longDate(e.date)}
                    <span aria-hidden="true"> · </span>{e.hijri.d} {HIJRI_MONTHS[e.hijri.m - 1]}
                  </p>
                  <p class="event-about">{e.about}</p>
                </div>
                <span class="event-count">{inDays(e.daysUntil)}</span>
              </li>
            ))}
          </ol>
          <p class="muted small note-line">Dates follow the Umm al-Qura calendar and may move by a day in Pakistan after moon sighting.</p>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

// ---------------- Islamic date ----------------
export function IslamicDatePage(p: {
  site: string; today: YMD; offset: number; month: { date: YMD; h: ReturnType<typeof hijri> }[];
  conv: { kind: 'g2h'; from: YMD; to: ReturnType<typeof hijri> } | { kind: 'h2g'; from: string; to: YMD | null } | null;
}) {
  const url = `${p.site}/islamic-date`;
  const h = hijri(p.today, p.offset);
  const faq = [
    { q: 'What is the Islamic date today in Pakistan?', a: `Today, ${longDate(p.today)}, is ${h.text} by the Umm al-Qura calendar. Pakistan's date follows moon sighting by the Ruet-e-Hilal Committee and may be one day behind.` },
    { q: 'When does the Islamic day start?', a: 'The Islamic (Hijri) day begins at sunset (Maghrib), so the date changes in the evening, not at midnight.' },
  ];
  return (
    <Layout title={`Islamic Date Today – ${h.d} ${HIJRI_MONTHS[h.m - 1]} ${h.y} AH | Hijri Date in Pakistan`}
      description={`Today's Islamic date is ${h.text} (${longDate(p.today)}). Hijri calendar for ${HIJRI_MONTHS[h.m - 1]} and a Hijri–Gregorian date converter.`}
      canonical={url} noindex={!!p.conv} path="/islamic-date" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Islamic date', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Islamic date', null]]} title="Islamic date today" />
        <section class="date-hero card">
          <p class="date-hero-hijri">{h.d} {HIJRI_MONTHS[h.m - 1]} {h.y} <abbr title="Anno Hegirae">AH</abbr></p>
          <p class="date-hero-greg">{longDate(p.today)}</p>
          <p class="muted small">Umm al-Qura calendar. The Hijri date changes at Maghrib, and Pakistan's date can be one day behind after moon sighting.</p>
        </section>

        <Section title="Date converter" id="convert">
          <div class="convert-grid">
            <form class="card convert" method="get" action="/islamic-date#convert">
              <label for="g">Gregorian to Hijri</label>
              <div class="convert-row">
                <input id="g" name="date" type="date" value={p.conv?.kind === 'g2h' ? ymdKey(p.conv.from) : ymdKey(p.today)} required />
                <button class="btn" type="submit">Convert</button>
              </div>
              {p.conv?.kind === 'g2h' && <p class="convert-result">{longDate(p.conv.from)} = <strong>{p.conv.to.text}</strong></p>}
            </form>
            <form class="card convert" method="get" action="/islamic-date#convert">
              <label for="hd">Hijri to Gregorian</label>
              <div class="convert-row">
                <input id="hd" name="hd" type="number" min="1" max="30" value={String(h.d)} aria-label="Hijri day" required />
                <select name="hm" aria-label="Hijri month">
                  {HIJRI_MONTHS.map((m, i) => <option value={String(i + 1)} selected={i + 1 === h.m}>{m}</option>)}
                </select>
                <input name="hy" type="number" min="1300" max="1600" value={String(h.y)} aria-label="Hijri year" required />
                <button class="btn" type="submit">Convert</button>
              </div>
              {p.conv?.kind === 'h2g' && (
                <p class="convert-result">{p.conv.to ? <>{p.conv.from} = <strong>{longDate(p.conv.to)}</strong></> : <>That Hijri date does not exist (the month has 29 days). Try the 29th.</>}</p>
              )}
            </form>
          </div>
        </Section>

        <Section title={`${HIJRI_MONTHS[h.m - 1]} ${h.y} calendar`}>
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Hijri</th><th>Gregorian</th><th>Day</th></tr></thead>
              <tbody>
                {p.month.map((r) => (
                  <tr class={ymdKey(r.date) === ymdKey(p.today) ? 'is-today' : ''}>
                    <td>{r.h.d} {HIJRI_MONTHS[r.h.m - 1]}</td>
                    <td>{fmtDate(r.date, { day: 'numeric', month: 'long', year: 'numeric' })}</td>
                    <td>{fmtDate(r.date, { weekday: 'long' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

// ---------------- Ramadan countdown ----------------
export function RamadanPage(p: {
  site: string; today: YMD; offset: number; period: RamadanPeriod; city: Place; cities: Place[];
  countdown: RamadanCountdown; rows: { date: YMD; day: Day }[]; isDefaultCity: boolean;
}) {
  const url = `${p.site}/ramadan`;
  const yr = p.period.start.y;
  const qadr = p.rows[26]?.date;
  const faq = [
    { q: `When will Ramadan ${yr} start in Pakistan?`, a: p.period.announced
      ? `The first fast is on ${longDate(p.period.start)}, as announced by the Ruet-e-Hilal Committee.`
      : `Ramadan is expected to begin with the first fast on ${longDate(p.period.start)}, or one day later depending on moon sighting by Pakistan's Central Ruet-e-Hilal Committee on the evening of 29 Sha'ban.` },
    { q: `When is Eid ul-Fitr ${yr}?`, a: `Eid ul-Fitr is expected on ${longDate(p.period.eid)}, subject to moon sighting.` },
    { q: `What are the Sehri and Iftar times on the first day in ${p.city.name}?`, a: `On the first fast, Sehri ends at ${h12(p.rows[0].day.sehriEnd)} and Iftar is at ${h12(p.rows[0].day.iftar)} in ${p.city.name}.` },
  ];
  return (
    <Layout title={`Ramadan ${yr} Countdown – Expected Date in Pakistan, Sehri and Iftar Timetable`}
      description={`Countdown to Ramadan ${yr} in Pakistan. Expected first fast ${longDate(p.period.start)}, Eid ul-Fitr ${longDate(p.period.eid)}, and the full Sehri and Iftar timetable for ${p.city.name}.`}
      canonical={url} noindex={!p.isDefaultCity} path="/ramadan" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Ramadan countdown', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Ramadan countdown', null]]} title={`Ramadan ${yr} countdown`}
          sub={<>{p.period.announced ? 'Announced' : 'Expected'} first fast: {longDate(p.period.start)} · Eid ul-Fitr: {longDate(p.period.eid)}</>} />
        <section class="card ramadan-hero"><RamadanTimer r={p.countdown} /></section>

        <Section title="Key dates">
          <dl class="facts">
            <div><dt>Moon sighting</dt><dd>Evening of {longDate(prevDay(p.period.start))} (29 Sha'ban)</dd></div>
            <div><dt>First fast</dt><dd>{longDate(p.period.start)}</dd></div>
            {qadr && <div><dt>Laylat al-Qadr (27th night)</dt><dd>Evening of {longDate(prevDay(qadr))}</dd></div>}
            <div><dt>Eid ul-Fitr</dt><dd>{longDate(p.period.eid)}</dd></div>
          </dl>
        </Section>

        <Section title={`Sehri and Iftar timetable – ${p.city.name}`} id="timetable" lead="Choose your city:">
          <nav class="chip-row" aria-label="City">
            {p.cities.map((c) => <a class="chip" href={c.id === p.cities[0].id ? '/ramadan#timetable' : `/ramadan?city=${encodeURIComponent(c.slug!)}#timetable`} aria-current={c.id === p.city.id ? 'true' : undefined}>{c.name}</a>)}
          </nav>
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Roza</th><th>Date</th><th>Sehri ends</th><th>Iftar</th></tr></thead>
              <tbody>
                {p.rows.map((r, i) => (
                  <tr class={ymdKey(r.date) === ymdKey(p.today) ? 'is-today' : ''}>
                    <td>{i + 1}</td><td>{shortDate(r.date)}</td><td>{h12(r.day.sehriEnd)}</td><td>{h12(r.day.iftar)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted small note-line">Sehri ends at Fajr (Karachi method); Iftar is at sunset. Open your <a href={`/${p.city.slug}`}>{p.city.name} prayer times</a> for daily namaz.</p>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

// ---------------- Quran ----------------
const POPULAR = ['yaseen', 'rahman', 'mulk', 'kahf', 'waqia', 'fatiha', 'muzzammil', 'ikhlas'];

export function QuranIndexPage(p: { site: string; surahs: Surah[] }) {
  const url = `${p.site}/surah`;
  const popular = POPULAR.map((s) => p.surahs.find((x) => x.slug === s)).filter(Boolean) as Surah[];
  return (
    <Layout title="Read Quran Online – All 114 Surahs in Arabic with English Translation"
      description="Read any surah of the Holy Quran online: Surah Yaseen, Rahman, Mulk, Kahf and all 114 surahs in Arabic (Uthmani script) with English translation."
      canonical={url} path="/surah" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Read Surah', url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Read Surah', null]]} title="Read Surah" sub="All 114 surahs of the Holy Quran in Arabic with English translation" />
        <Section title="Popular surahs">
          <div class="surah-grid">
            {popular.map((s) => <SurahCard s={s} />)}
          </div>
        </Section>
        <Section title="All surahs">
          <div class="surah-grid">{p.surahs.map((s) => <SurahCard s={s} />)}</div>
        </Section>
      </div>
    </Layout>
  );
}

function SurahCard(p: { s: Surah }) {
  return (
    <a class="surah-card" href={`/surah/${p.s.slug}`}>
      <span class="surah-num">{p.s.n}</span>
      <span class="surah-names"><span class="surah-name">{p.s.name}</span><span class="muted small">{p.s.meaning} · {p.s.ayah_count} ayahs</span></span>
      <span class="surah-ar" lang="ar" dir="rtl">{p.s.ar_name.replace(/^سُورَةُ\s*/, '')}</span>
    </a>
  );
}

const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

export function SurahPage(p: { site: string; surah: Surah; ayahs: Ayah[]; prev: Surah | null; next: Surah | null; bismillah: string }) {
  const s = p.surah;
  const url = `${p.site}/surah/${s.slug}`;
  return (
    <Layout title={`Surah ${s.name} (${s.meaning}) – Read in Arabic with English Translation`}
      description={`Read Surah ${s.name} (${s.meaning}), surah ${s.n} of the Quran: ${s.ayah_count} ayahs, ${s.type}. Full Arabic text in Uthmani script with English translation.`}
      canonical={url} path="/surah" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Read Surah', `${p.site}/surah`], [`Surah ${s.name}`, url]])]}>
      <div class="container">
        <Crumbs items={[['Home', '/'], ['Read Surah', '/surah'], [`Surah ${s.name}`, null]]} />
        <header class="page-head surah-head">
          <p class="surah-head-ar" lang="ar" dir="rtl">{s.ar_name}</p>
          <h1>Surah {s.name}</h1>
          <p class="page-sub">{s.meaning} · Surah {s.n} · {s.ayah_count} ayahs · {s.type}</p>
        </header>
        <article class="quran">
          {s.n !== 1 && s.n !== 9 && <p class="bismillah" lang="ar" dir="rtl">{p.bismillah}</p>}
          {p.ayahs.map((a) => (
            <div class="ayah" id={`ayah-${a.n}`}>
              <p class="ayah-ar" lang="ar" dir="rtl">{a.ar} <span class="ayah-end" aria-label={`Ayah ${a.n}`}>{'﴿'}{toArabicDigits(a.n)}{'﴾'}</span></p>
              <p class="ayah-en"><span class="ayah-num">{s.n}:{a.n}</span> {a.en}</p>
            </div>
          ))}
        </article>
        <nav class="surah-nav" aria-label="Surahs">
          {p.prev ? <a class="surah-nav-link" href={`/surah/${p.prev.slug}`}><span class="flip"><Icon d={ARROW} size={18} /></span>{p.prev.n}. {p.prev.name}</a> : <span />}
          <a href="/surah">All surahs</a>
          {p.next ? <a class="surah-nav-link" href={`/surah/${p.next.slug}`}>{p.next.n}. {p.next.name}<Icon d={ARROW} size={18} /></a> : <span />}
        </nav>
        <p class="muted small note-line">Arabic text: Tanzil Quran Text (Uthmani), <a href="https://tanzil.net/">tanzil.net</a>, used verbatim under its terms. English translation: Mohammed Marmaduke Pickthall (1930).</p>
      </div>
    </Layout>
  );
}

// ---------------- Duas ----------------
export type ResolvedDua = Dua & { verses?: Ayah[] };

export function DuasPage(p: { site: string; groups: (Omit<DuaGroup, 'duas'> & { duas: ResolvedDua[] })[] }) {
  const url = `${p.site}/duas`;
  return (
    <Layout title="Daily Duas in Arabic with English Meaning – Iftar, Travel, Sleeping and More"
      description="Authentic daily duas with Arabic text, transliteration and English meaning: before and after eating, leaving home, sleeping, mosque, Iftar, Laylat al-Qadr and duas from the Quran."
      canonical={url} path="/duas" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Duas', url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Duas', null]]} title="Duas" sub="Daily duas from the Quran and Sunnah with Arabic, transliteration and meaning" />
        <nav class="chip-row" aria-label="Dua topics">{p.groups.map((g) => <a class="chip" href={`#${g.id}`}>{g.title}</a>)}</nav>
        {p.groups.map((g) => (
          <Section title={g.title} id={g.id}>
            <div class="dua-list">
              {g.duas.map((d) => (
                <article class="card dua" id={d.id}>
                  <header class="dua-head"><h3>{d.title}</h3><span class="muted small">{d.when}</span></header>
                  {d.verses
                    ? d.verses.map((v) => <><p class="dua-ar" lang="ar" dir="rtl">{v.ar}</p><p class="dua-meaning">{v.en}</p></>)
                    : <><p class="dua-ar" lang="ar" dir="rtl">{d.ar}</p><p class="dua-translit">{d.translit}</p><p class="dua-meaning">{d.meaning}</p></>}
                  <p class="dua-source">{d.source}</p>
                </article>
              ))}
            </div>
          </Section>
        ))}
        <p class="muted small note-line">Quranic duas show the Tanzil Uthmani text with Pickthall's translation. Please confirm wording with a qualified scholar if you are unsure.</p>
      </div>
    </Layout>
  );
}

// ---------------- Site pages ----------------
export function SitePage(p: { site: string; path: string; title: string; heading: string; description: string; updated?: string; children: Child }) {
  const url = `${p.site}${p.path}`;
  return (
    <Layout title={`${p.title} – ${SITE_NAME}`} description={p.description} canonical={url} path={p.path}
      ld={[crumbsLd([['Pakistan', `${p.site}/`], [p.heading, url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], [p.heading, null]]} title={p.heading} sub={p.updated ? `Last updated ${p.updated}` : undefined} />
        <Section><div class="prose legal">{p.children}</div></Section>
      </div>
    </Layout>
  );
}

export { ARROW, Icon };
