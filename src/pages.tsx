// Templates for the content pages: events, Islamic date, Ramadan, Quran, duas, and site pages.
import type { Child } from 'hono/jsx';
import { fmtDate } from './lib/content.ts';
import { h12, hijri, ymdKey, type YMD } from './lib/date.ts';
import type { Day } from './lib/engine.ts';
import { HIJRI_MONTHS, type IslamicEvent } from './lib/islamic.ts';
import type { RamadanPeriod } from './lib/ramadan.ts';
import type { Ayah, Place, Surah } from './lib/repo.ts';
import type { Dua, DuaGroup } from './lib/duas.ts';
import type { SurahContent } from './lib/surah-content.ts';
import { RAKATS } from './lib/cityfacts.ts';
import { ArchTop, ARROW, Crumbs, crumbsLd, Faq, faqLd, Icon, Layout, RamadanTimer, Section, SITE_NAME, type RamadanCountdown } from './views.tsx';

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
  conv: { kind: 'g2h'; from: YMD; to: ReturnType<typeof hijri> } | { kind: 'h2g'; from: string; input: { d: number; m: number; y: number }; to: YMD | null } | null;
}) {
  const url = `${p.site}/islamic-date`;
  const h = hijri(p.today, p.offset);
  const h2g = p.conv?.kind === 'h2g';
  const hIn = p.conv?.kind === 'h2g' ? p.conv.input : h;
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
        <section class="date-hero card arch arch-xl">
          <ArchTop />
          <p class="date-hero-hijri">{h.d} {HIJRI_MONTHS[h.m - 1]} {h.y} <abbr title="Anno Hegirae">AH</abbr></p>
          <p class="date-hero-greg">{longDate(p.today)}</p>
          <p class="muted small">Umm al-Qura calendar. The Hijri date changes at Maghrib, and Pakistan's date can be one day behind after moon sighting.</p>
        </section>

        <Section title="Date converter" id="convert">
          <form class="card convert" method="get" action="/islamic-date#convert">
            <div class="convert-switch" role="radiogroup" aria-label="Convert from">
              <label><input type="radio" name="dir" value="g2h" checked={!h2g} /><span>Gregorian to Hijri</span></label>
              <label><input type="radio" name="dir" value="h2g" checked={h2g} /><span>Hijri to Gregorian</span></label>
            </div>
            <div class="convert-row">
              <fieldset class="convert-fields" data-dir="g2h">
                <legend class="sr-only">Gregorian date</legend>
                <input name="date" type="date" value={p.conv?.kind === 'g2h' ? ymdKey(p.conv.from) : ymdKey(p.today)} aria-label="Gregorian date" required />
              </fieldset>
              <fieldset class="convert-fields" data-dir="h2g">
                <legend class="sr-only">Hijri date</legend>
                <input name="hd" type="number" min="1" max="30" value={String(hIn.d)} aria-label="Hijri day" required />
                <select name="hm" aria-label="Hijri month">
                  {HIJRI_MONTHS.map((m, i) => <option value={String(i + 1)} selected={i + 1 === hIn.m}>{m}</option>)}
                </select>
                <input name="hy" type="number" min="1300" max="1600" value={String(hIn.y)} aria-label="Hijri year" required />
              </fieldset>
              <button class="btn" type="submit">Convert</button>
            </div>
            {p.conv?.kind === 'g2h' && <p class="convert-result" role="status">{longDate(p.conv.from)} = <strong>{p.conv.to.text}</strong></p>}
            {p.conv?.kind === 'h2g' && (
              <p class="convert-result" role="status">{p.conv.to ? <>{p.conv.from} = <strong>{longDate(p.conv.to)}</strong></> : <>That Hijri date does not exist (the month has 29 days). Try the 29th.</>}</p>
            )}
          </form>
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
const durHM = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
const fastLen = (d: Day) => d.iftar - d.sehriEnd;
const ODD_NIGHTS = new Set([21, 23, 25, 27, 29]);

function expectedLine(period: RamadanPeriod) {
  return period.announced
    ? <>First fast: {longDate(period.start)} (announced) · Eid ul-Fitr: {longDate(period.eid)}</>
    : <>Expected first fast: {longDate(period.start)}{period.alternative ? <> (or {fmtDate(period.alternative, { weekday: 'short', day: 'numeric', month: 'short' })} after moon sighting)</> : ''} · Eid ul-Fitr: {longDate(period.eid)}</>;
}

export type CityFirstDay = { city: Place; first: Day; longest: number };

export function RamadanPage(p: {
  site: string; today: YMD; period: RamadanPeriod; countdown: RamadanCountdown; cities: CityFirstDay[]; allCities: Place[];
}) {
  const url = `${p.site}/ramadan`;
  const yr = p.period.start.y;
  const longest = p.cities.reduce((m, c) => (c.longest > m.longest ? c : m), p.cities[0]);
  const shortest = p.cities.reduce((m, c) => (c.longest < m.longest ? c : m), p.cities[0]);
  const qadr = new Date(Date.UTC(p.period.start.y, p.period.start.m - 1, p.period.start.d + 26));
  const qadrYmd: YMD = { y: qadr.getUTCFullYear(), m: qadr.getUTCMonth() + 1, d: qadr.getUTCDate() };
  const faq = [
    { q: `When will Ramadan ${yr} start in Pakistan?`, a: p.period.announced
      ? `The first fast is on ${longDate(p.period.start)}, as announced by the Ruet-e-Hilal Committee.`
      : `The first fast in Pakistan is expected on ${longDate(p.period.start)}${p.period.alternative ? `. It could be ${longDate(p.period.alternative)} if the crescent is sighted a day earlier` : ''}. Pakistan's Central Ruet-e-Hilal Committee decides after moon sighting on the evening of 29 Sha'ban.` },
    { q: `When is Eid ul-Fitr ${yr} in Pakistan?`, a: `Eid ul-Fitr is expected on ${longDate(p.period.eid)}, subject to moon sighting.` },
    { q: `Which Pakistani city has the longest fast in Ramadan ${yr}?`, a: `Among the major cities, ${longest.city.name} has the longest fast at about ${durHM(longest.longest)}, and ${shortest.city.name} the shortest at about ${durHM(shortest.longest)}, on the longest day of the month.` },
    { q: 'What is the difference between Hanafi and Fiqh Jafria Sehri and Iftar times?', a: 'Fiqh Jafria timetables in Pakistan end Sehri about 10 minutes before Fajr as a precaution and open the fast about 15–17 minutes after sunset, when the reddish glow has passed. Each city timetable shows both.' },
    { q: 'When is Laylat al-Qadr?', a: `It is sought in the odd nights of the last ten days. The 27th night, most widely observed in Pakistan, is expected on the evening of ${longDate(prevDay(qadrYmd))}.` },
  ];
  return (
    <Layout title={`Ramadan ${yr} in Pakistan – Countdown, Expected Date, Sehri and Iftar Timetables`}
      description={`Ramadan ${yr} countdown for Pakistan. Expected first fast ${longDate(p.period.start)}, Eid ul-Fitr ${longDate(p.period.eid)}, and Sehri and Iftar timetables (Hanafi and Fiqh Jafria) for every city.`}
      canonical={url} path="/ramadan" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Ramadan countdown', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Ramadan countdown', null]]} title={`Ramadan ${yr} countdown`} sub={expectedLine(p.period)} />
        <section class="card arch arch-xl ramadan-hero"><ArchTop /><RamadanTimer r={p.countdown} /></section>

        <Section title={`Ramadan ${yr} at a glance`}>
          <dl class="facts">
            <div><dt>Moon sighting</dt><dd>Evening of {longDate(prevDay(p.period.start))} (29 Sha'ban)</dd></div>
            <div><dt>{p.period.announced ? 'First fast' : 'Expected first fast'}</dt><dd>{longDate(p.period.start)}</dd></div>
            <div><dt>Laylat al-Qadr (27th night)</dt><dd>Evening of {longDate(prevDay(qadrYmd))}</dd></div>
            <div><dt>Eid ul-Fitr</dt><dd>{longDate(p.period.eid)}</dd></div>
            <div><dt>Longest fast (major cities)</dt><dd>{longest.city.name}, about {durHM(longest.longest)}</dd></div>
            <div><dt>Shortest fast (major cities)</dt><dd>{shortest.city.name}, about {durHM(shortest.longest)}</dd></div>
          </dl>
        </Section>

        <Section title="First-day Sehri and Iftar in major cities" lead="Open a city for its full 30-day Ramadan timetable with Hanafi and Fiqh Jafria times.">
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>City</th><th>Sehri ends</th><th>Iftar</th><th>Sehri (Jafria)</th><th>Iftar (Jafria)</th></tr></thead>
              <tbody>
                {p.cities.map((c) => (
                  <tr><td><a href={`/ramadan/${c.city.slug}`}>{c.city.name}</a></td><td>{h12(c.first.sehriEnd)}</td><td>{h12(c.first.iftar)}</td><td>{h12(c.first.jafria.sehriEnd)}</td><td>{h12(c.first.jafria.iftar)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Ramadan timetables for every city">
          <ul class="name-list">{p.allCities.map((c) => <li><a href={`/ramadan/${c.slug}`}>{c.name}</a></li>)}</ul>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

export function RamadanCityPage(p: {
  site: string; today: YMD; period: RamadanPeriod; city: Place; countdown: RamadanCountdown;
  rows: { date: YMD; day: Day }[]; nearby: Place[]; indexable: boolean; hijriOffset: number;
}) {
  const c = p.city;
  const url = `${p.site}/ramadan/${c.slug}`;
  const yr = p.period.start.y;
  const first = p.rows[0].day;
  const longest = p.rows.reduce((m, r) => (fastLen(r.day) > fastLen(m.day) ? r : m), p.rows[0]);
  const shortest = p.rows.reduce((m, r) => (fastLen(r.day) < fastLen(m.day) ? r : m), p.rows[0]);
  const faq = [
    { q: `When will Ramadan ${yr} start in ${c.name}?`, a: p.period.announced
      ? `The first fast in ${c.name} is on ${longDate(p.period.start)}, as announced by the Ruet-e-Hilal Committee.`
      : `The first fast is expected on ${longDate(p.period.start)}${p.period.alternative ? `, or ${longDate(p.period.alternative)} if the moon is sighted a day earlier` : ''}. The date is the same across Pakistan and is confirmed by the Ruet-e-Hilal Committee.` },
    { q: `What is the Sehri and Iftar time on the first roza in ${c.name}?`, a: `Sehri ends at ${h12(first.sehriEnd)} and Iftar is at ${h12(first.iftar)} (Hanafi). By Fiqh Jafria, Sehri ends at ${h12(first.jafria.sehriEnd)} and Iftar is at ${h12(first.jafria.iftar)}.` },
    { q: `How long is the longest fast in ${c.name} this Ramadan?`, a: `About ${durHM(fastLen(longest.day))} on ${longDate(longest.date)}; the shortest is about ${durHM(fastLen(shortest.day))} on ${longDate(shortest.date)}.` },
    { q: `When is Eid ul-Fitr ${yr} in ${c.name}?`, a: `Eid ul-Fitr is expected on ${longDate(p.period.eid)}, subject to moon sighting.` },
    { q: 'How are these Sehri and Iftar times calculated?', a: 'Hanafi times use the University of Islamic Sciences, Karachi method: Sehri ends at Fajr (sun 18° below the horizon) and Iftar is at sunset. Fiqh Jafria times end Sehri 10 minutes before Fajr and open the fast when the sun is 4.5° below the horizon. Follow your local mosque if it announces different times.' },
  ];
  return (
    <Layout title={`${c.name} Ramadan Calendar ${yr} – Sehri and Iftar Time Table`}
      description={`${c.name} Ramadan ${yr} timetable: Sehri and Iftar for all ${p.rows.length} fasts, Hanafi and Fiqh Jafria. First roza expected ${longDate(p.period.start)}: Sehri ${h12(first.sehriEnd)}, Iftar ${h12(first.iftar)}.`}
      canonical={url} noindex={!p.indexable} path="/ramadan" ld={[
        crumbsLd([['Pakistan', `${p.site}/`], ['Ramadan', `${p.site}/ramadan`], [`${c.name} Ramadan calendar`, url]]),
        faqLd(faq),
      ]}>
      <div class="container">
        <Crumbs items={[['Home', '/'], ['Ramadan', '/ramadan'], [c.name, null]]} />
        <header class="page-head">
          <h1>{c.name} Ramadan calendar {yr}</h1>
          <p class="page-sub">{expectedLine(p.period)}</p>
          <div class="page-actions no-print"><button class="btn" type="button" data-print>Print timetable</button></div>
        </header>
        <div class="today-grid ramadan-pair no-print">
          <section class="card arch">
            <ArchTop />
            <h2 class="card-title">Ramadan countdown</h2>
            <RamadanTimer r={p.countdown} />
          </section>
          <section class="card arch">
            <ArchTop />
            <h2 class="card-title">First roza in {c.name}</h2>
            <table class="times compact"><tbody>
              <tr><th scope="row">Sehri ends</th><td>{h12(first.sehriEnd)}</td></tr>
              <tr><th scope="row">Iftar</th><td>{h12(first.iftar)}</td></tr>
              <tr class="sub"><th scope="row">Sehri ends (Jafria)</th><td>{h12(first.jafria.sehriEnd)}</td></tr>
              <tr class="sub"><th scope="row">Iftar (Jafria)</th><td>{h12(first.jafria.iftar)}</td></tr>
              <tr><th scope="row">Fast length</th><td>{durHM(fastLen(first))}</td></tr>
            </tbody></table>
          </section>
        </div>

        <Section title={`Sehri and Iftar timetable – ${c.name}`} id="timetable">
          <div class="table-scroll">
            <table class="month ramadan-table">
              <thead><tr><th>Roza</th><th>Date</th><th>Sehri</th><th>Iftar</th><th>Sehri (Jafria)</th><th>Iftar (Jafria)</th><th>Fast</th></tr></thead>
              <tbody>
                {p.rows.map((r, i) => (
                  <>
                    {(i === 0 || i === 10 || i === 20) && <tr class="ashra-row"><td colspan={7}>{i === 0 ? 'First ten days' : i === 10 ? 'Second ten days' : 'Last ten days (odd nights marked •)'}</td></tr>}
                    <tr class={ymdKey(r.date) === ymdKey(p.today) ? 'is-today' : ''}>
                      <td>{i + 1}{ODD_NIGHTS.has(i + 1) ? ' •' : ''}</td><td>{shortDate(r.date)}</td>
                      <td>{h12(r.day.sehriEnd)}</td><td>{h12(r.day.iftar)}</td>
                      <td>{h12(r.day.jafria.sehriEnd)}</td><td>{h12(r.day.jafria.iftar)}</td>
                      <td>{durHM(fastLen(r.day))}</td>
                    </tr>
                  </>
                ))}
              </tbody>
            </table>
          </div>
          <p class="muted small note-line">• Odd nights of the last ten days begin at Maghrib on the evening before the marked fast. {p.period.announced ? '' : 'Dates move by a day if Ramadan starts on the alternative date.'} Hanafi: Karachi method; Fiqh Jafria: Sehri 10 min before Fajr, Iftar at 4.5°.</p>
        </Section>

        <div class="split no-print">
          <Section title="Ramadan duas">
            <ul class="link-list">
              <li><a href="/duas/iftar">Roza Kholne Ki Dua (Iftar)</a></li>
              <li><a href="/duas/laylat-al-qadr">Shab-e-Qadr Ki Dua</a></li>
              <li><a href="/duas">All duas</a></li>
            </ul>
          </Section>
          <Section title="Nearby cities">
            <ul class="link-list">{p.nearby.map((x) => <li><a href={`/ramadan/${x.slug}`}>{x.name} Ramadan calendar</a></li>)}</ul>
          </Section>
        </div>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
        <p class="note-line no-print"><a href={`/${c.slug}`}>{c.name} prayer times today</a> · <a href="/ramadan">Ramadan countdown for Pakistan</a></p>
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

const PANJ = ['yaseen', 'rahman', 'waqia', 'mulk', 'muzzammil'];
const WPM = 70; // words per minute at a steady recitation pace (approximate)
const juzLabel = (s: Surah) => (s.juz_from === s.juz_to ? `${s.juz_from}` : `${s.juz_from}–${s.juz_to}`);

/** Data-driven FAQ every surah page gets; written FAQs from the content file are added before these. */
function surahFaq(s: Surah): { q: string; a: string }[] {
  const mins = Math.max(1, Math.round(s.words / WPM));
  const sajda = s.sajda ? s.sajda.split(',') : [];
  const list = [
    { q: `How many ayahs are in Surah ${s.name}?`, a: `Surah ${s.name} has ${s.ayah_count} ayahs and ${s.rukus} ruku${s.rukus === 1 ? '' : 's'}. It is surah number ${s.n} of the Quran.` },
    { q: `In which para is Surah ${s.name}?`, a: s.juz_from === s.juz_to ? `Surah ${s.name} is in para (juz) ${s.juz_from}.` : `Surah ${s.name} starts in para (juz) ${s.juz_from} and ends in para ${s.juz_to}.` },
    { q: `Is Surah ${s.name} Meccan or Medinan?`, a: `Surah ${s.name} is classed as ${s.type} in the Tanzil metadata used here; it is number ${s.rev_order} in the commonly cited order of revelation. Scholars differ on the classification of some surahs.` },
    { q: `How long does it take to recite Surah ${s.name}?`, a: `About ${mins} minute${mins === 1 ? '' : 's'} at a steady pace (${s.words.toLocaleString('en-US')} Arabic words). Slow, melodic recitation takes longer.` },
  ];
  if (sajda.length) list.push({ q: `Is there a sajda (prostration) in Surah ${s.name}?`, a: `Yes. A prostration of recitation (sajda tilawat) is performed at ayah ${sajda.join(' and ')}.` });
  return list;
}

export function SurahPage(p: {
  site: string; surah: Surah; ayahs: Ayah[]; prev: Surah | null; next: Surah | null; bismillah: string;
  content: SurahContent | null; panj: Surah[]; sameJuz: Surah[];
}) {
  const s = p.surah;
  const c = p.content;
  const url = `${p.site}/surah/${s.slug}`;
  const mins = Math.max(1, Math.round(s.words / WPM));
  const sajda = new Set((s.sajda ? s.sajda.split(',') : []).map(Number));
  const faq = [...(c?.faq ?? []), ...surahFaq(s)];
  const ayahLink = (n: number) => <a href={`#ayah-${n}`}>{s.n}:{n}</a>;
  return (
    <Layout title={`Surah ${s.name} (${s.meaning}) – Read in Arabic with English Translation`}
      description={`Read Surah ${s.name} (${s.meaning}), surah ${s.n} of the Quran: ${s.ayah_count} ayahs, para ${juzLabel(s)}, ${s.type}. Full Arabic text in Uthmani script with English translation${c ? ', themes and virtues with sources' : ''}.`}
      canonical={url} path="/surah" ld={[
        crumbsLd([['Pakistan', `${p.site}/`], ['Read Surah', `${p.site}/surah`], [`Surah ${s.name}`, url]]),
        faqLd(faq),
      ]}>
      <div class="container">
        <Crumbs items={[['Home', '/'], ['Read Surah', '/surah'], [`Surah ${s.name}`, null]]} />
        <header class="page-head surah-head">
          <p class="surah-head-ar" lang="ar" dir="rtl">{s.ar_name}</p>
          <h1>Surah {s.name}</h1>
          <p class="page-sub">{s.meaning}</p>
        </header>
        <dl class="surah-facts">
          <div><dt>Surah</dt><dd>{s.n} of 114</dd></div>
          <div><dt>Ayahs</dt><dd>{s.ayah_count}</dd></div>
          <div><dt>Para (juz)</dt><dd>{juzLabel(s)}</dd></div>
          <div><dt>Rukus</dt><dd>{s.rukus}</dd></div>
          <div><dt>Revelation</dt><dd>{s.type}</dd></div>
          <div><dt>Revelation order</dt><dd>{s.rev_order}</dd></div>
          {sajda.size > 0 && <div><dt>Sajda</dt><dd>Ayah {[...sajda].join(', ')}</dd></div>}
          <div><dt>Recitation</dt><dd>About {mins} min</dd></div>
        </dl>
        {c && <div class="prose surah-intro"><p>{c.intro}</p></div>}

        <article class="quran">
          {s.n !== 1 && s.n !== 9 && <p class="bismillah" lang="ar" dir="rtl">{p.bismillah}</p>}
          {p.ayahs.map((a) => (
            <div class="ayah" id={`ayah-${a.n}`}>
              <p class="ayah-ar" lang="ar" dir="rtl">{a.ar} <span class="ayah-end" aria-label={`Ayah ${a.n}`}>{'\uFD3F'}{toArabicDigits(a.n)}{'\uFD3E'}</span></p>
              <p class="ayah-en"><span class="ayah-num">{s.n}:{a.n}</span> {a.en}{sajda.has(a.n) && <span class="sajda-mark"> · Sajda (prostration) here</span>}</p>
            </div>
          ))}
        </article>
        <nav class="surah-nav" aria-label="Surahs">
          {p.prev ? <a class="surah-nav-link" href={`/surah/${p.prev.slug}`}><span class="flip"><Icon d={ARROW} size={18} /></span>{p.prev.n}. {p.prev.name}</a> : <span />}
          <a href="/surah">All surahs</a>
          {p.next ? <a class="surah-nav-link" href={`/surah/${p.next.slug}`}>{p.next.n}. {p.next.name}<Icon d={ARROW} size={18} /></a> : <span />}
        </nav>

        {c && c.themes.length > 0 && (
          <Section title={`Themes of Surah ${s.name}`}>
            <div class="theme-list">
              {c.themes.map((t) => (
                <div class="theme"><h3>{t.title} <span class="muted small">({ayahLink(t.ayahs[0])}{t.ayahs[1] !== t.ayahs[0] ? <>–{ayahLink(t.ayahs[1])}</> : ''})</span></h3><p>{t.text}</p></div>
              ))}
            </div>
          </Section>
        )}
        {c?.context && <Section title="When and why it was revealed"><div class="prose"><p>{c.context}</p></div></Section>}
        {c && (c.virtues.length > 0 || (c.weak?.length ?? 0) > 0) && (
          <Section title={`Virtues of Surah ${s.name}`}>
            {c.virtues.length > 0 && (
              <ul class="source-list">
                {c.virtues.map((v) => <li><p>{v.text}</p><p class="source-line"><a href={v.url} rel="nofollow noopener">{v.source}</a> · {v.grade}</p></li>)}
              </ul>
            )}
            {(c.weak?.length ?? 0) > 0 && (
              <div class="card weak-note">
                <h3>Often shared, but weak</h3>
                <ul>{c.weak!.map((w) => <li><strong>{w.claim}</strong> {w.note}{w.source ? <span class="muted"> ({w.source})</span> : ''}</li>)}</ul>
              </div>
            )}
          </Section>
        )}
        {c?.whenToRecite && c.whenToRecite.length > 0 && (
          <Section title="When to recite">
            <ul class="source-list">{c.whenToRecite.map((w) => <li><p>{w.text}</p><p class="source-line">{w.source}</p></li>)}</ul>
          </Section>
        )}
        {c?.keyAyahs && c.keyAyahs.length > 0 && (
          <Section title="Key ayahs">
            <ul class="source-list">{c.keyAyahs.map((k) => <li><p><strong>{ayahLink(k.n)}</strong> {k.note}</p></li>)}</ul>
          </Section>
        )}

        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
        <div class="split">
          <Section title="Panj Surah">
            <ul class="link-list">{p.panj.map((x) => <li><a href={`/surah/${x.slug}`}>Surah {x.name}</a><span class="muted"> · {x.ayah_count} ayahs</span></li>)}</ul>
          </Section>
          {p.sameJuz.length > 0 && (
            <Section title={`Also in para ${juzLabel(s)}`}>
              <ul class="link-list">{p.sameJuz.slice(0, 8).map((x) => <li><a href={`/surah/${x.slug}`}>{x.n}. Surah {x.name}</a><span class="muted"> · {x.meaning}</span></li>)}</ul>
            </Section>
          )}
        </div>
        <p class="muted small note-line">Arabic text: Tanzil Quran Text (Uthmani), <a href="https://tanzil.net/">tanzil.net</a>, used verbatim under its terms. English translation: Mohammed Marmaduke Pickthall (1930). Surah details from the Tanzil metadata.{c?.references ? ` Sources consulted: ${c.references.join('; ')}.` : ''}</p>
      </div>
    </Layout>
  );
}

export { PANJ };

// ---------------- Duas ----------------
export type ResolvedDua = Dua & { verses?: Ayah[]; surah?: Surah | null };
type ResolvedGroup = Omit<DuaGroup, 'duas'> & { duas: ResolvedDua[] };

const duaName = (d: Dua) => (d.roman ? `${d.roman} (${d.title})` : d.title);

/** Data-driven FAQ every dua page gets; written FAQs from the dua file come first. */
function duaFaq(d: ResolvedDua): { q: string; a: string }[] {
  const name = d.roman ?? d.title;
  const list = [{ q: `When should I recite ${name}?`, a: `${d.when}.` }];
  if (d.verses && d.surah) {
    list.push({ q: `Where is this dua in the Quran?`, a: `It is in Surah ${d.surah.name} (${d.quran!.surah}:${d.quran!.ayahs.join('–')}). The Arabic shown is the Tanzil Uthmani text, word for word.` });
  } else {
    list.push({ q: `What is the source of ${name}?`, a: `${d.source}${d.grade ? `, graded ${d.grade} on sunnah.com` : ''}.` });
  }
  return [...(d.faq ?? []), ...list];
}

export function DuasHubPage(p: { site: string; groups: ResolvedGroup[] }) {
  const url = `${p.site}/duas`;
  const count = p.groups.reduce((n, g) => n + g.duas.length, 0);
  return (
    <Layout title="Duas in Arabic, Urdu and English – Daily Masnoon Duas"
      description={`${count} authentic daily duas with Arabic, transliteration and meaning: Iftar, Sehri, safar, sleeping, eating, mosque, Laylat al-Qadr and duas from the Quran, each with its source.`}
      canonical={url} path="/duas" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Duas', url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Duas', null]]} title="Duas" sub={`${count} daily duas from the Quran and Sunnah, each with its source`} />
        <nav class="chip-row" aria-label="Dua topics">{p.groups.map((g) => <a class="chip" href={`#${g.id}`}>{g.title}</a>)}</nav>
        {p.groups.map((g) => (
          <Section title={g.title} id={g.id}>
            <ul class="dua-index">
              {g.duas.map((d) => (
                <li id={d.id}>
                  <a class="dua-index-row" href={`/duas/${d.id}`}>
                    <span class="dua-index-name">{d.roman ?? d.title}</span>
                    <span class="muted small">{d.roman ? `${d.title} · ` : ''}{d.when}</span>
                    <Icon d={ARROW} size={18} />
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ))}
        <p class="muted small note-line">Quranic duas use the Tanzil Uthmani text with Pickthall's translation. Please confirm wording with a qualified scholar if you are unsure.</p>
      </div>
    </Layout>
  );
}

export function DuaPage(p: { site: string; dua: ResolvedDua; group: ResolvedGroup; links: [string, string][] }) {
  const d = p.dua;
  const url = `${p.site}/duas/${d.id}`;
  const faq = duaFaq(d);
  const related = p.group.duas.filter((x) => x.id !== d.id);
  return (
    <Layout title={`${duaName(d)} – Arabic, Urdu and English`}
      description={`${d.roman ?? d.title}: ${d.when.toLowerCase()}. Arabic text, transliteration${d.urdu ? ', Urdu translation' : ''} and English meaning, with its source (${d.source}).`}
      canonical={url} path="/duas" ld={[
        crumbsLd([['Pakistan', `${p.site}/`], ['Duas', `${p.site}/duas`], [d.roman ?? d.title, url]]),
        faqLd(faq),
      ]}>
      <div class="container">
        <Crumbs items={[['Home', '/'], ['Duas', '/duas'], [d.roman ?? d.title, null]]} />
        <header class="page-head">
          <h1>{d.roman ?? d.title}</h1>
          <p class="page-sub">{d.roman ? `${d.title} · ` : ''}{d.when}</p>
        </header>
        <article class="card arch dua dua-single">
          <ArchTop />
          {d.verses
            ? d.verses.map((v) => <><p class="dua-ar" lang="ar" dir="rtl">{v.ar}</p><p class="dua-meaning"><strong>Meaning:</strong> {v.en}</p></>)
            : <>
                <p class="dua-ar" lang="ar" dir="rtl">{d.ar}</p>
                {d.translit && <p class="dua-translit"><strong>Transliteration:</strong> {d.translit}</p>}
                {d.urdu && <p class="dua-urdu" lang="ur" dir="rtl">{d.urdu}</p>}
                {d.meaning && <p class="dua-meaning"><strong>Meaning:</strong> {d.meaning}</p>}
              </>}
          <p class="dua-source">
            {d.verses && d.surah
              ? <>Quran, <a href={`/surah/${d.surah.slug}#ayah-${d.quran!.ayahs[0]}`}>Surah {d.surah.name} {d.quran!.surah}:{d.quran!.ayahs.join('–')}</a></>
              : d.url ? <><a href={d.url} rel="nofollow noopener">{d.source}</a>{d.grade ? ` · ${d.grade}` : ''}</> : d.source}
          </p>
        </article>
        {d.notes && <div class="card weak-note"><h3>Note</h3><p>{d.notes}</p></div>}
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
        <div class="split">
          {related.length > 0 && (
            <Section title={`More ${/^(Ramadan|Quran)/.test(p.group.title) ? p.group.title : p.group.title.toLowerCase()} duas`}>
              <ul class="link-list">{related.map((x) => <li><a href={`/duas/${x.id}`}>{x.roman ?? x.title}</a><span class="muted"> · {x.title}</span></li>)}</ul>
            </Section>
          )}
          {p.links.length > 0 && (
            <Section title="Useful next">
              <ul class="link-list">{p.links.map(([label, href]) => <li><a href={href}>{label}</a></li>)}</ul>
            </Section>
          )}
        </div>
      </div>
    </Layout>
  );
}

// ---------------- Namaz guide ----------------
export function NamazGuidePage(p: { site: string; example: { city: Place; day: Day } }) {
  const url = `${p.site}/namaz-guide`;
  const { city, day } = p.example;
  const faq = [
    { q: 'How many rakats are in the five daily prayers?', a: 'The Fard rakats are 17: Fajr 2, Dhuhr 4, Asr 4, Maghrib 3 and Isha 4. In the Hanafi practice common in Pakistan, 3 Witr after Isha are wajib, and the emphasised Sunnah add 12 more (2 before Fajr, 4 before and 2 after Dhuhr, 2 after Maghrib, 2 after Isha).' },
    { q: 'When does each prayer time end?', a: "Fajr ends at sunrise. Dhuhr ends when Asr begins. Asr ends at sunset, though delaying it until the sun turns pale is disliked. Maghrib ends when the twilight disappears (the start of Isha). Isha lasts until dawn, but praying it before midnight is better." },
    { q: 'What is the difference between Hanafi and Shafi\'i Asr?', a: "Hanafi Asr begins when an object's shadow is twice its length (plus its shadow at noon); Shafi'i, Maliki and Hanbali Asr begins when the shadow equals its length. In Pakistan most mosques follow the Hanafi time, which is later." },
    { q: 'When is it forbidden to pray?', a: 'Prayer is not offered from sunrise until the sun has risen a little (about 15 minutes), at the zenith just before Dhuhr, and while the sun is setting. Every city page shows these windows for the day.' },
  ];
  return (
    <Layout title="Namaz Guide – Prayer Times, Rakats and Nafl Prayers Explained"
      description="How the five daily prayer times work, how many rakats each prayer has (Fard, Sunnah, Witr), Jumu'ah, nafl prayers like Tahajjud, Ishraq and Chasht, and the forbidden times."
      canonical={url} path="/namaz-guide" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Namaz guide', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Namaz guide', null]]} title="Namaz guide" sub="Prayer times, rakats and nafl prayers, as commonly practised in Pakistan (Hanafi)" />
        <Section title="The five daily prayers and their times" lead={`Example: today in ${city.name}. Open your city for its own times.`}>
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Prayer</th><th>Begins</th><th>Ends</th><th>Today in {city.name}</th></tr></thead>
              <tbody>
                <tr><td>Fajr</td><td>True dawn, when the sun is 18° below the horizon</td><td>Sunrise</td><td>{h12(day.fajr)} – {h12(day.sunrise)}</td></tr>
                <tr><td>Dhuhr</td><td>Just after the sun passes its highest point</td><td>Start of Asr</td><td>{h12(day.dhuhr)} – {h12(day.asrHanafi)}</td></tr>
                <tr><td>Asr</td><td>Shadow twice an object's length (Hanafi)</td><td>Sunset</td><td>{h12(day.asrHanafi)} – {h12(day.sunset)}</td></tr>
                <tr><td>Maghrib</td><td>Sunset</td><td>Twilight disappears</td><td>{h12(day.maghrib)} – {h12(day.isha)}</td></tr>
                <tr><td>Isha</td><td>Twilight gone, sun 18° below the horizon</td><td>Dawn (better before midnight)</td><td>from {h12(day.isha)}</td></tr>
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Rakats in each prayer" lead="Hanafi practice common in Pakistan.">
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Prayer</th><th>Sunnah before</th><th>Fard</th><th>Sunnah after</th><th>Witr</th></tr></thead>
              <tbody>{RAKATS.map((r) => <tr><td>{r.prayer}</td><td>{r.before}</td><td>{r.fard}</td><td>{r.after}</td><td>{r.witr}</td></tr>)}</tbody>
            </table>
          </div>
          <p class="muted small note-line">* Sunnah ghair mu'akkadah (recommended, not emphasised). Many also pray 2 nafl after Dhuhr, Maghrib and Isha, and 2 nafl after Witr.</p>
        </Section>
        <Section title="Nafl prayers and forbidden times">
          <dl class="facts">
            <div><dt>Tahajjud</dt><dd>Night prayer, best in the last third of the night, from about {h12(day.tahajjud.start)} until Fajr in {city.name} tonight.</dd></div>
            <div><dt>Ishraq</dt><dd>About 20 minutes after sunrise ({h12(day.ishraq.start)} today), once the sun has risen.</dd></div>
            <div><dt>Chasht (Duha)</dt><dd>Mid-morning, from about {h12(day.chasht.start)} until shortly before Dhuhr.</dd></div>
            <div><dt>Forbidden times</dt><dd>Sunrise, the zenith just before Dhuhr, and sunset. Today in {city.name}: {h12(day.forbidden.sunrise.start)}–{h12(day.forbidden.sunrise.end)}, {h12(day.forbidden.zawal.start)}–{h12(day.forbidden.zawal.end)} and {h12(day.forbidden.sunset.start)}–{h12(day.forbidden.sunset.end)}.</dd></div>
          </dl>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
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
