// Templates for the content pages: events, Islamic date, Ramadan, Quran, duas, and site pages.
import type { Child } from 'hono/jsx';
import { fmtDate } from './lib/content.ts';
import { addDays, h12, hijri, ymdKey, type YMD } from './lib/date.ts';
import { CALENDARS_PATH, CALENDAR_YEARS, RAMADAN_CALENDAR_PATH, RAMADAN_CALENDAR_YEAR, calendarYearPath, type CalendarYear } from './lib/calendars.ts';
import type { calendarEventGuide } from './lib/calendar-events.ts';
import type { Day } from './lib/engine.ts';
import { HIJRI_MONTHS, type IslamicEvent } from './lib/islamic.ts';
import { eventContentById, REFS, type EventContent, type EventFacts } from './lib/event-content.ts';
import { AYAT, ayatLabel } from './lib/references.ts';
import { QuranSearchBox } from './refpages.tsx';
import type { RamadanPeriod } from './lib/ramadan.ts';
import type { Ayah, Place, Surah } from './lib/repo.ts';
import type { Dua, DuaGroup } from './lib/duas.ts';
import type { SurahContent } from './lib/surah-content.ts';
import { RAKATS } from './lib/cityfacts.ts';
import { ArchTop, ARROW, Crumbs, RefText, crumbsLd, Faq, faqLd, Icon, Layout, RamadanTimer, Section, SITE_NAME, type RamadanCountdown } from './views.tsx';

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
/** Page for an event: its own page, or the Ramadan page for the start of Ramadan. */
export const eventHref = (id: string) => (id === 'ramadan' ? '/ramadan' : eventContentById.has(id) ? `/islamic-events/${eventContentById.get(id)!.slug}` : null);
const eventDate = (e: IslamicEvent) => e.night ? prevDay(e.date) : e.date;

export function EventsPage(p: { site: string; today: YMD; offset: number; events: IslamicEvent[] }) {
  const url = `${p.site}/islamic-events`;
  const next = p.events[0];
  const faq = [
    { q: 'Are these dates final for Pakistan?', a: "No. They follow the Umm al-Qura calendar. Pakistan's Central Ruet-e-Hilal Committee announces each month after moon sighting, so an event can fall one day later than shown." },
    { q: 'Why are some events shown on the evening before?', a: 'In the Islamic calendar the day begins at sunset, so night observances such as Shab-e-Barat and Laylat al-Qadr start on the evening before their Hijri date.' },
  ];
  return (
    <Layout title={`Upcoming Islamic Events ${p.today.y}–${p.today.y + 1} in Pakistan – Dates and Countdown`}
      description={`Expected dates of upcoming Islamic events in Pakistan${next ? `, starting with ${next.name} on ${longDate(eventDate(next))}` : ''}: Ramadan, Eid ul-Fitr, Eid ul-Adha, Ashura, Shab-e-Barat and more.`}
      canonical={url} path="/islamic-events" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Upcoming events', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Upcoming events', null]]} title="Upcoming Islamic events"
          sub={<>Expected dates for Pakistan over the next twelve months · today is {hijri(p.today, p.offset).text}</>} />
        <Section>
          <ol class="event-list">
            {p.events.map((e) => {
              const date = eventDate(e);
              const name = e.id === 'ramadan' ? `Ramadan ${date.y} (first fast)`
                : e.id === 'laylat-al-qadr' ? `Laylat al-Qadr ${date.y} (27th night)` : `${e.name} ${date.y}`;
              const href = eventHref(e.id);
              const days = e.daysUntil - Number(e.night);
              return <li class={e === next ? 'event is-next' : 'event'}>
                <div class="event-when">
                  <span class="event-day">{date.d}</span>
                  <span class="event-month">{fmtDate(date, { month: 'short', year: 'numeric' })}</span>
                </div>
                <div class="event-body">
                  <h2 class="event-name">{href ? <a href={href}>{name}</a> : name}</h2>
                  <p class="event-meta">
                    {e.night && 'Evening of '}<time datetime={ymdKey(date)}>{longDate(date)}</time>
                    <span aria-hidden="true"> · </span>{e.hijri.d} {HIJRI_MONTHS[e.hijri.m - 1]} {e.hijriYear} AH
                  </p>
                  <p class="event-about">{e.about}</p>
                </div>
                <span class="event-count">{days < 0 ? 'Last night' : days === 0 && e.night ? 'Tonight' : inDays(days)}</span>
              </li>;
            })}
          </ol>
          <p class="muted small note-line">Dates follow the Umm al-Qura calendar and may move by a day in Pakistan after moon sighting.</p>
          <p class="note-line"><a href={RAMADAN_CALENDAR_PATH}>Ramadan 2027 calendar</a> · <a href={CALENDARS_PATH}>Islamic calendars 2020–2027</a></p>
        </Section>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

// ---------------- One Islamic event ----------------
const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

export function EventPage(p: {
  site: string; event: IslamicEvent; content: EventContent; startText: string;
  timer: { start: number; end: number };
  future: { hijriYear: number; date: YMD; alternative: YMD }[];
  others: IslamicEvent[];
}) {
  const e = p.event, c = p.content;
  const month = HIJRI_MONTHS[e.hijri.m - 1];
  const nightOf = (d: YMD) => `the night of ${longDate(prevDay(d))}`;
  const when = e.night ? nightOf(e.date) : longDate(e.date);
  const alt = e.alternative ? (e.night ? nightOf(e.alternative) : longDate(e.alternative)) : null;
  const year = eventDate(e).y;
  const countdownLabel = `${c.name} countdown`;
  const daysUntil = e.daysUntil - Number(e.night);
  const extra: Record<string, string> = {};
  if (e.id === 'ashura') extra.ninth = longDate(prevDay(e.date));
  if (e.id === 'eid-ul-fitr') extra.chandRaat = `the evening of ${longDate(prevDay(e.date))}`;
  if (e.id === 'laylat-al-qadr') {
    const first = addDays(e.date, -26); // 1 Ramadan
    extra.oddNights = [21, 23, 25, 27, 29].map((n) => `${ord(n)}: ${nightOf(addDays(first, n - 1)).replace('the night of ', '')}`).join('; ') + '. Each night begins at Maghrib on the evening shown.';
  }
  const facts: EventFacts = { name: c.name, year, hijriYear: e.hijriYear, when, alt, announced: e.announced, extra };
  const faq = c.faq(facts);
  const url = `${p.site}/islamic-events/${c.slug}`;
  const dateShort = (d: YMD) => fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const rows = [{ hijriYear: e.hijriYear, date: e.date, alternative: e.alternative }, ...p.future];
  return (
    <Layout title={`${c.search} ${year} Date in Pakistan with countdown`}
      description={`${c.name} ${year} (${e.hijri.d} ${month} ${e.hijriYear} AH) is ${e.announced ? '' : 'expected '}in Pakistan on ${when}. Live countdown, why Muslims observe it and how it is marked in Pakistan, with Quran and hadith references.`}
      canonical={url} path="/islamic-events" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Upcoming events', `${p.site}/islamic-events`], [c.name, url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Upcoming events', '/islamic-events'], [c.name, null]]} title={`${c.name} ${year} in Pakistan with countdown`}
          sub={<><strong>{e.announced ? 'Announced: ' : 'Expected: '}{when}</strong>{alt && <>, or {alt} if the moon is sighted a day earlier</>}
            <br />{e.hijri.d} {month} {e.hijriYear} AH · also called {c.aka}</>} />
        <section class="card arch arch-xl ramadan-hero event-hero" aria-label={countdownLabel}>
          <ArchTop />
          <div class="event-timer" data-event-timer={JSON.stringify({ start: p.timer.start, end: p.timer.end, label: countdownLabel, live: c.live, passed: c.passed })}>
            <p class="ramadan-label" data-e-label>{countdownLabel}</p>
            <div class="ramadan-clock" aria-hidden="true">
              {(['days', 'hours', 'min', 'sec'] as const).map((u) => (
                <div class="ramadan-unit"><span class="ramadan-num" data-e={u}>--</span><span class="ramadan-unit-label">{u}</span></div>
              ))}
            </div>
            <p class="ramadan-note">{e.night
              ? <>The night begins at Maghrib in Islamabad ({p.startText}) and lasts until Fajr. <a href="/islamabad/islamabad">Times for your city</a>.</>
              : <>Counting down to the start of the day, 12:00 AM Pakistan time.</>} Dates are confirmed by Pakistan's Central Ruet-e-Hilal Committee.</p>
            <p class="sr-only" data-e-status aria-live="polite"></p>
          </div>
          <dl class="event-facts">
            <div><dt>Hijri date</dt><dd>{e.hijri.d} {month} {e.hijriYear}</dd></div>
            <div><dt>{e.night ? 'Night of' : 'Date'}</dt><dd>{dateShort(e.night ? prevDay(e.date) : e.date)}</dd></div>
            <div><dt>Days left</dt><dd>{daysUntil < 0 ? 'Last night' : daysUntil === 0 ? (e.night ? 'Tonight' : 'Today') : daysUntil}</dd></div>
          </dl>
        </section>

        <Section title={`What is ${c.name}?`}>
          <div class="prose">{c.intro.map((t) => <p>{t}</p>)}</div>
        </Section>

        <Section title={`Why Muslims observe ${c.name}`}>
          <ul class="source-list">
            {c.importance.map((i) => (
              <li><p>{i.text}</p>{i.ref && REFS[i.ref] && <p class="source-line"><a href={REFS[i.ref].url}>{REFS[i.ref].label}</a>{REFS[i.ref].grade && REFS[i.ref].grade !== 'Sahih' ? ` · ${REFS[i.ref].grade}` : ''}</p>}</li>
            ))}
          </ul>
        </Section>

        <Section title={`How ${c.name} is observed in Pakistan`}>
          <ul class="event-practices">{c.practices.map((t) => <li><RefText text={t} /></li>)}</ul>
          <p class="event-holiday"><strong>Holiday status:</strong> {c.holiday}</p>
          {c.note && <div class="card event-note"><h3>{c.note.title}</h3><p>{c.note.text}</p></div>}
        </Section>

        <Section title={`${c.name} dates for the next five years`} lead="Expected dates in Pakistan. Each may move by a day after moon sighting.">
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th>Hijri year</th><th>{e.night ? 'Night of (expected)' : 'Expected date'}</th><th>Or (a day earlier)</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr class={i === 0 ? 'is-today' : ''}>
                    <td>{r.hijriYear} AH</td>
                    <td>{dateShort(e.night ? prevDay(r.date) : r.date)}</td>
                    <td>{r.alternative ? dateShort(e.night ? prevDay(r.alternative) : r.alternative) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="References">
          <ol class="ref-list">
            {c.refs.filter((k) => REFS[k]).map((k) => (
              <li>{REFS[k].url ? <a href={REFS[k].url}>{REFS[k].label}</a> : REFS[k].label}{REFS[k].grade ? <span class="muted"> · {REFS[k].grade}</span> : ''}</li>
            ))}
          </ol>
          <p class="muted small note-line">Each hadith and verse opens on its own page with the Arabic text: see all <a href="/hadith">hadith</a> and <a href="/ayat">ayats</a>.</p>
        </Section>

        <Section title="Frequently asked questions"><Faq list={faq} /></Section>

        <Section title="Other Islamic events">
          <ul class="link-list">
            {p.others.map((o) => (
              <li>{eventHref(o.id) ? <a href={eventHref(o.id)!}>{o.name}</a> : <strong>{o.name}</strong>}
                <span class="muted"> · {o.night ? `night of ${fmtDate(prevDay(o.date), { day: 'numeric', month: 'short', year: 'numeric' })}` : fmtDate(o.date, { day: 'numeric', month: 'short', year: 'numeric' })}</span></li>
            ))}
          </ul>
        </Section>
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
          <p class="note-line"><a href={CALENDARS_PATH}>Islamic calendars 2020–2027</a></p>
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
  return <>{period.announced
    ? <>First fast: {longDate(period.start)} (announced)</>
    : <>Expected first fast: {longDate(period.start)}{period.alternative ? <> (or {fmtDate(period.alternative, { weekday: 'short', day: 'numeric', month: 'short' })} after moon sighting)</> : ''}</>}
    {' · '}{period.eidAnnounced ? 'Eid ul-Fitr' : 'Expected Eid ul-Fitr'}: {longDate(period.eid)}</>;
}

// ---------------- Calendar archive and national Ramadan calendar ----------------
const archiveDateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function CalendarArchivePage(p: { site: string }) {
  const url = `${p.site}${CALENDARS_PATH}`;
  const title = 'Islamic Calendars 2020–2027';
  return (
    <Layout title={title} description="Look up every Hijri and Gregorian date from 2020 to 2027 in eight yearly calendars grouped by Islamic month."
      canonical={url} path={CALENDARS_PATH} ld={[crumbsLd([['Home', `${p.site}/`], ['Calendars', url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Calendars', null]]} title={title}
          sub="Choose a year to browse Gregorian dates by Hijri month." />
        <p class="note-line"><a href={RAMADAN_CALENDAR_PATH}>Ramadan 2027 calendar for Pakistan</a> · <a href="/islamic-date">Islamic date today and date converter</a></p>
        <Section>
          <ul class="name-list">{CALENDAR_YEARS.map((year) => (
            <li><a href={calendarYearPath(year)}>{year} Islamic Calendar</a></li>
          ))}</ul>
        </Section>
      </div>
    </Layout>
  );
}

export function CalendarYearPage(p: { site: string; calendar: CalendarYear; guide: ReturnType<typeof calendarEventGuide> }) {
  const { year, months } = p.calendar;
  const { intro, events, contextSource } = p.guide;
  const isCurrentCalendar = year === RAMADAN_CALENDAR_YEAR;
  const path = calendarYearPath(year);
  const url = `${p.site}${path}`;
  const title = `Islamic Calendar ${year} in Pakistan`;
  return (
    <Layout title={title} description={`Pakistan’s ${year} Islamic calendar with Ramadan, Eid, Ashura and 12 Rabi ul Awal dates, plus daily Hijri and Gregorian dates from January to December.`}
      canonical={url} path={path} ld={[crumbsLd([['Home', `${p.site}/`], ['Calendars', `${p.site}${CALENDARS_PATH}`], [`${year} Islamic calendar`, url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Calendars', CALENDARS_PATH], [String(year), null]]} title={title}
          sub={<>{intro}{contextSource && <> <a href={contextSource}>Read the contemporary report</a>.</>}</>} />
        <p class="note-line">
          <a href="#hijri-dates">Daily Hijri dates</a> · <a href="#other-calendars">Other calendar years</a>
          {isCurrentCalendar && <> · <a href={RAMADAN_CALENDAR_PATH}>Ramadan 2027 fasting calendar</a></>}
        </p>

        <Section title={`Major Islamic events in ${year}`} id="major-events">
          <ol class="event-list">
            {events.map((event) => {
              const href = isCurrentCalendar ? eventHref(event.id) : null;
              return (
                <li class="event">
                  <div class="event-when" aria-hidden="true">
                    <span class="event-day">{event.date.d}</span>
                    <span class="event-month">{fmtDate(event.date, { month: 'short' })}</span>
                  </div>
                  <div class="event-body">
                    <h3 class="event-name">{href ? <a href={href}>{event.name}</a> : event.name}</h3>
                    <p class="event-meta">
                      {event.night && 'Evening of '}<time datetime={ymdKey(event.date)}>{longDate(event.date)}</time>
                      {' · '}{event.hijriDay} {HIJRI_MONTHS[event.hijriMonth - 1]} {event.hijriYear} AH
                    </p>
                    <p class="event-about">{event.about}</p>
                    <p class="muted small">
                      {event.status}{event.alternative && <> · or {event.night && 'the evening of '}<time datetime={ymdKey(event.alternative)}>{shortDate(event.alternative)}</time></>}
                      {event.source && <> · <a href={event.source} aria-label={`Date source for ${event.name}`}>Date source</a></>}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
          {isCurrentCalendar && <p class="note-line"><a href="/islamic-events">See upcoming Islamic events and countdowns</a></p>}
        </Section>

        <Section title="Other Islamic calendars" id="other-calendars">
          <ul class="name-list">{CALENDAR_YEARS.filter((otherYear) => otherYear !== year).map((otherYear) => (
            <li><a href={calendarYearPath(otherYear)}>{otherYear} Islamic Calendar</a></li>
          ))}</ul>
        </Section>

        <Section title={`Daily Hijri dates for ${year}`} id="hijri-dates"
          lead="The daily tables use Umm al-Qura adjusted for Pakistan. Dates announced after local moon sighting can differ from these calculations.">
          <div class="calendar-months">
            {months.map((month) => (
              <table class="month calendar-month">
                <caption>{HIJRI_MONTHS[month.month - 1]} {month.year} AH</caption>
                <thead><tr><th scope="col">Hijri day</th><th scope="col">Gregorian date</th></tr></thead>
                <tbody>
                  {month.days.map(({ date, hijriDay }) => (
                    <tr><td>{hijriDay}</td><td><time datetime={ymdKey(date)}>
                      {archiveDateFormat.format(Date.UTC(date.y, date.m - 1, date.d))}
                    </time></td></tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </Section>
      </div>
    </Layout>
  );
}

export function RamadanCalendarPage(p: { site: string; period: RamadanPeriod; cities: Place[]; preceding: IslamicEvent[] }) {
  const url = `${p.site}${RAMADAN_CALENDAR_PATH}`;
  const title = 'Ramadan 2027 Calander In pakistan';
  const { period } = p;
  const lastFast = prevDay(period.eid);
  return (
    <Layout title={title} description="Ramadan calendar 2027 for Pakistan with every fasting date, the last ten nights, Chand Raat, Eid ul-Fitr and links to local Sehri and Iftar timetables."
      canonical={url} path={RAMADAN_CALENDAR_PATH} ld={[crumbsLd([['Home', `${p.site}/`], ['Calendars', `${p.site}${CALENDARS_PATH}`], ['Ramadan 2027 calendar', url]])]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Calendars', CALENDARS_PATH], ['Ramadan 2027 calendar', null]]} title={title} sub={expectedLine(period)} />
        <p class="note-line"><a href="/ramadan">Ramadan countdown</a> · <a href={calendarYearPath(RAMADAN_CALENDAR_YEAR)}>2027 Islamic calendar</a></p>
        <Section title="Ramadan 2027 fasting dates">
          <p>Ramadan 1448 AH spans {period.days} days on this calendar. The {period.eidAnnounced ? 'last fast falls' : 'last fast is expected'} on {longDate(lastFast)}. Pakistan’s Central Ruet-e-Hilal Committee confirms the first fast and Eid separately after moon sighting.</p>
          <div class="table-scroll">
            <table class="month">
              <thead><tr><th scope="col">Fast</th><th scope="col">Date in Pakistan</th></tr></thead>
              <tbody>
                {Array.from({ length: period.days }, (_, index) => {
                  const date = addDays(period.start, index);
                  return <tr><td>{index + 1} Ramadan</td><td><time datetime={ymdKey(date)}>{longDate(date)}</time></td></tr>;
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Last ten nights, Chand Raat and Eid">
          <p>Each listed night begins at local Maghrib on the date shown. Laylat al-Qadr is sought on the odd nights of the last ten nights, including the 27th night.</p>
          <dl class="facts">
            {[...ODD_NIGHTS].map((night) => (
              <div><dt>{ord(night)} night of Ramadan</dt><dd>{longDate(addDays(period.start, night - 2))}</dd></div>
            ))}
            <div><dt>{period.eidAnnounced ? 'Chand Raat' : 'Expected Chand Raat'}</dt><dd>Evening of {longDate(lastFast)}</dd></div>
            <div><dt>{period.eidAnnounced ? 'Eid ul-Fitr' : 'Expected Eid ul-Fitr'}</dt><dd>{longDate(period.eid)}</dd></div>
          </dl>
        </Section>

        <Section title="Ramadan from late winter to early spring">
          <p>In Pakistan, Ramadan 2027 begins in February and continues into March. As daylight grows longer, Sehri generally ends earlier and Iftar comes later. Use your city timetable for the daily change. <a href="https://www.ndma.gov.pk/storage/publications/October2024/GyCDL3UasaOBmN4NVkB5.pdf">Pakistan seasonal reference</a>.</p>
          {!!p.preceding.length && <><h3>Winter observances before Ramadan</h3><ul class="link-list">
            {p.preceding.map((event) => (
              <li><a href={eventHref(event.id)!}>{event.name} {eventDate(event).y}</a> · {event.announced ? 'Evening of' : 'Expected evening of'} {longDate(eventDate(event))}</li>
            ))}
          </ul></>}
        </Section>

        <Section title="Sehri and Iftar by city">
          <p>Choose a city for daily Sehri and Iftar times in Pakistan Standard Time, including Hanafi and Fiqh Jafria times.</p>
          <ul class="name-list">{p.cities.map((city) => <li><a href={`/ramadan/${city.slug}`}>{city.name}</a></li>)}</ul>
          <p class="note-line"><a href="/ramadan#city-ramadan-timetables">All city Ramadan timetables</a></p>
        </Section>
      </div>
    </Layout>
  );
}

export type CityFirstDay = { city: Place; first: Day; longest: number; linked: boolean };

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
    { q: `When is Eid ul-Fitr ${p.period.eid.y} in Pakistan?`, a: `Eid ul-Fitr is ${p.period.eidAnnounced ? '' : 'expected '}on ${longDate(p.period.eid)}${p.period.eidAnnounced ? ', as announced by the Ruet-e-Hilal Committee' : ', subject to moon sighting'}.` },
    { q: `Which Pakistani city has the longest fast in Ramadan ${yr}?`, a: `Among the major cities, ${longest.city.name} has the longest fast at about ${durHM(longest.longest)}, and ${shortest.city.name} the shortest at about ${durHM(shortest.longest)}, on the longest day of the month.` },
    { q: 'What is the difference between Hanafi and Fiqh Jafria Sehri and Iftar times?', a: 'Fiqh Jafria timetables in Pakistan end Sehri about 10 minutes before Fajr as a precaution and open the fast about 15–17 minutes after sunset, when the reddish glow has passed. Each city timetable shows both.' },
    { q: 'When is Laylat al-Qadr?', a: `It is sought in the odd nights of the last ten days. The 27th night, most widely observed in Pakistan, ${p.period.announced ? 'begins' : 'is expected to begin'} on the evening of ${longDate(prevDay(qadrYmd))}.` },
  ];
  return (
    <Layout title={`Ramadan ${yr} in Pakistan with countdown`}
      description={`Ramadan ${yr} countdown for Pakistan. ${p.period.announced ? 'First fast' : 'Expected first fast'} ${longDate(p.period.start)}, ${p.period.eidAnnounced ? 'Eid ul-Fitr' : 'expected Eid ul-Fitr'} ${longDate(p.period.eid)}, and Sehri and Iftar timetables (Hanafi and Fiqh Jafria) for every city.`}
      canonical={url} path="/ramadan" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Ramadan countdown', url]]), faqLd(faq)]}>
      <div class="container">
        <PageHead crumbs={[['Home', '/'], ['Ramadan countdown', null]]} title={`Ramadan ${yr} in Pakistan with countdown`} sub={expectedLine(p.period)} />
        <section class="card arch arch-xl ramadan-hero"><ArchTop /><RamadanTimer r={p.countdown} /></section>
        <p class="note-line"><a href={RAMADAN_CALENDAR_PATH}>Ramadan 2027 calendar for Pakistan</a></p>

        <Section title={`Ramadan ${yr} at a glance`}>
          <dl class="facts">
            <div><dt>Moon sighting</dt><dd>Evening of {longDate(prevDay(p.period.start))} (29 Sha'ban)</dd></div>
            <div><dt>{p.period.announced ? 'First fast' : 'Expected first fast'}</dt><dd>{longDate(p.period.start)}</dd></div>
            <div><dt>Laylat al-Qadr (27th night)</dt><dd>Evening of {longDate(prevDay(qadrYmd))}</dd></div>
            <div><dt>{p.period.eidAnnounced ? 'Eid ul-Fitr' : 'Expected Eid ul-Fitr'}</dt><dd>{longDate(p.period.eid)}</dd></div>
            <div><dt>Longest fast (major cities)</dt><dd>{longest.city.name}, about {durHM(longest.longest)}</dd></div>
            <div><dt>Shortest fast (major cities)</dt><dd>{shortest.city.name}, about {durHM(shortest.longest)}</dd></div>
          </dl>
        </Section>

        <Section title="First-day Sehri and Iftar in major cities" lead={`Open a city for its full ${p.period.days}-day Ramadan timetable with Hanafi and Fiqh Jafria times.`}>
          <div class="table-scroll">
            <table class="month numeric-columns">
              <thead><tr><th>City</th><th>Sehri ends</th><th>Iftar</th><th>Sehri (Jafria)</th><th>Iftar (Jafria)</th></tr></thead>
              <tbody>
                {p.cities.map((c) => (
                  <tr><td>{c.linked ? <a href={`/ramadan/${c.city.slug}`}>{c.city.name}</a> : c.city.name}</td><td>{h12(c.first.sehriEnd)}</td><td>{h12(c.first.iftar)}</td><td>{h12(c.first.jafria.sehriEnd)}</td><td>{h12(c.first.jafria.iftar)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {!!p.allCities.length && <Section title="City Ramadan timetables" id="city-ramadan-timetables">
          <ul class="name-list">{p.allCities.map((c) => <li><a href={`/ramadan/${c.slug}`}>{c.name}</a></li>)}</ul>
        </Section>}
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

export function RamadanCityPage(p: {
  site: string; today: YMD; period: RamadanPeriod; city: Place; countdown: RamadanCountdown;
  rows: { date: YMD; day: Day }[]; nearby: Place[]; hijriOffset: number;
  article?: string;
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
    { q: `When is Eid ul-Fitr ${p.period.eid.y} in ${c.name}?`, a: `Eid ul-Fitr is ${p.period.eidAnnounced ? '' : 'expected '}on ${longDate(p.period.eid)}${p.period.eidAnnounced ? ', as announced by the Ruet-e-Hilal Committee' : ', subject to moon sighting'}.` },
    { q: 'How are these Sehri and Iftar times calculated?', a: 'Hanafi times use the University of Islamic Sciences, Karachi method: Sehri ends at Fajr (sun 18° below the horizon) and Iftar is at sunset. Fiqh Jafria times end Sehri 10 minutes before Fajr and open the fast when the sun is 4.5° below the horizon. Follow your local mosque if it announces different times.' },
  ];
  return (
    <Layout title={`${c.name} Ramadan Calendar ${yr} – Sehri and Iftar Time Table`}
      description={`${c.name} Ramadan ${yr} timetable: Sehri and Iftar for all ${p.rows.length} fasts, Hanafi and Fiqh Jafria. First roza ${p.period.announced ? 'on' : 'expected'} ${longDate(p.period.start)}: Sehri ${h12(first.sehriEnd)}, Iftar ${h12(first.iftar)}.`}
      canonical={url} path="/ramadan" ld={[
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
          <p class="muted small note-line">• Odd nights of the last ten days begin at Maghrib on the evening before the marked fast. {p.period.announced ? '' : 'Dates depend on Pakistan’s moon-sighting announcement.'} {p.period.eidAnnounced ? '' : 'The final number of fasts depends on the Shawwal moon sighting.'} Hanafi: Karachi method; Fiqh Jafria: Sehri 10 min before Fajr, Iftar at 4.5°.</p>
        </Section>

        {p.article && <Section><article class="prose" dangerouslySetInnerHTML={{ __html: p.article }} /></Section>}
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
        <QuranSearchBox q="" />
        <p class="muted small note-line">Search any topic, word or reference across the Quran, or browse <a href="/ayat">ayats by topic</a>.</p>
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
      <div class="container reading-page">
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
              {AYAT.filter((x) => x.surah === s.n && x.from === a.n).map((x) => <p class="ayah-about"><a href={`/ayat/${x.id}`}>About {ayatLabel(x)}: {x.title}</a></p>)}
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
      <div class="container reading-page">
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
              : <><RefText text={d.source} />{d.grade ? ` · ${d.grade}` : ''}</>}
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
            <table class="month guide-times">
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
            <table class="month numeric-columns">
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
      <div class="container reading-page">
        <PageHead crumbs={[['Home', '/'], [p.heading, null]]} title={p.heading} sub={p.updated ? `Last updated ${p.updated}` : undefined} />
        <Section><div class="prose legal">{p.children}</div></Section>
      </div>
    </Layout>
  );
}

export { ARROW, Icon };
