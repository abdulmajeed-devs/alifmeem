import type { Child } from 'hono/jsx';
import { raw } from 'hono/html';
import { h12, hijri, ymKey, ymdKey, type YMD } from './lib/date.ts';
import type { Day, Window } from './lib/engine.ts';
import { PROVINCE_NAMES, type Place } from './lib/repo.ts';

const SITE = 'Namaz Timings Pakistan';

export function Layout(props: { title: string; description: string; children: Child }) {
  return (
    <>
      {raw('<!doctype html>')}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{props.title}</title>
          <meta name="description" content={props.description} />
          <link rel="stylesheet" href="/style.css" />
          <script src="/app.js" defer></script>
        </head>
        <body>
          <header class="top">
            <a class="brand" href="/">{SITE}</a>
            <form class="search" action="/search" method="get" role="search">
              <input id="q" name="q" type="search" placeholder="Search any city, town or village…" autocomplete="off" aria-label="Search places" />
              <ul id="suggest" class="suggest" hidden></ul>
            </form>
            <button id="locate" class="locate" type="button">Use my location</button>
          </header>
          <main>{props.children}</main>
          <footer class="foot">
            <p>Times are calculated (University of Islamic Sciences, Karachi method). They can differ from your local mosque by 1–2 minutes; follow your mosque for jamaat times. Forbidden-time windows are approximate.</p>
            <p>
              Place data © <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0). Reference timings from{' '}
              <a href="https://aladhan.com/">AlAdhan</a>.
            </p>
          </footer>
        </body>
      </html>
    </>
  );
}

const win = (w: Window) => `${h12(w.start)} – ${h12(w.end)}`;

export function PlacePage(props: { place: Place; date: YMD; day: Day; hijriOffset: number }) {
  const { place, date, day } = props;
  const prov = PROVINCE_NAMES[place.province] ?? place.province;
  const dateText = new Date(Date.UTC(date.y, date.m - 1, date.d)).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const prayers: [string, number][] = [
    ['Fajr', day.fajr], ['Sunrise', day.sunrise], ['Dhuhr', day.dhuhr], ['Asr', day.asrHanafi],
    ['Maghrib', day.maghrib], ['Isha', day.isha],
  ];
  return (
    <Layout
      title={`${place.name} Namaz Time Today – Prayer Times ${prov}`}
      description={`Today's namaz timings for ${place.name}, ${prov}: Fajr ${h12(day.fajr)}, Dhuhr ${h12(day.dhuhr)}, Asr ${h12(day.asrHanafi)}, Maghrib ${h12(day.maghrib)}, Isha ${h12(day.isha)}.`}
    >
      <nav class="crumbs"><a href="/">Pakistan</a> › <a href={`/${place.province}`}>{prov}</a> › {place.name}</nav>
      <h1>{place.name} Namaz Timings</h1>
      <p class="date">{dateText} · {hijri(date, props.hijriOffset).text}</p>

      <section class="card" id="today" data-date={ymdKey(date)}
        data-times={JSON.stringify(prayers.map(([n, t]) => [n, t]))}>
        <p class="next" id="next" hidden></p>
        <table class="times">
          <tbody>
            {prayers.map(([name, t]) => (
              <tr data-name={name}><th>{name}</th><td>{h12(t)}</td></tr>
            ))}
            <tr class="sub"><th>Asr (Shafi)</th><td>{h12(day.asrShafi)}</td></tr>
          </tbody>
        </table>
      </section>

      <div class="grid">
        <section class="card">
          <h2>Sehri &amp; Iftar</h2>
          <table class="times"><tbody>
            <tr><th>Sehri ends</th><td>{h12(day.sehriEnd)}</td></tr>
            <tr><th>Iftar</th><td>{h12(day.iftar)}</td></tr>
          </tbody></table>
        </section>
        <section class="card">
          <h2>Nafl prayers</h2>
          <table class="times"><tbody>
            <tr><th>Tahajjud</th><td>{win(day.tahajjud)}</td></tr>
            <tr><th>Ishraq</th><td>{win(day.ishraq)}</td></tr>
            <tr><th>Chasht (Duha)</th><td>{win(day.chasht)}</td></tr>
          </tbody></table>
        </section>
        <section class="card warn">
          <h2>Forbidden times</h2>
          <table class="times"><tbody>
            <tr><th>After sunrise</th><td>{win(day.forbidden.sunrise)}</td></tr>
            <tr><th>Zawal</th><td>{win(day.forbidden.zawal)}</td></tr>
            <tr><th>Before sunset</th><td>{win(day.forbidden.sunset)}</td></tr>
          </tbody></table>
          <p class="note">Today's Asr may still be prayed before sunset.</p>
        </section>
      </div>

      <p class="meta">
        {day.source === 'aladhan' ? 'Source: AlAdhan, Karachi method.' : 'Calculated locally, Karachi method.'}{' '}
        Asr shown is Hanafi; Shafi Asr listed separately. <a href={`/${place.slug}?month=${ymKey(date)}`}>Full month timetable →</a>
      </p>
    </Layout>
  );
}

export function MonthPage(props: { place: Place; ym: { y: number; m: number }; rows: { date: YMD; day: Day }[]; hijriOffset: number }) {
  const { place, ym, rows } = props;
  const prov = PROVINCE_NAMES[place.province] ?? place.province;
  const monthName = new Date(Date.UTC(ym.y, ym.m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <Layout title={`${place.name} Prayer Times ${monthName}`} description={`Monthly namaz timetable for ${place.name}, ${prov} – ${monthName}.`}>
      <nav class="crumbs"><a href="/">Pakistan</a> › <a href={`/${place.province}`}>{prov}</a> › <a href={`/${place.slug}`}>{place.name}</a> › {monthName}</nav>
      <h1>{place.name} – {monthName}</h1>
      <div class="scroll">
        <table class="month">
          <thead><tr><th>Date</th><th>Hijri</th><th>Fajr</th><th>Sunrise</th><th>Dhuhr</th><th>Asr (H)</th><th>Asr (S)</th><th>Maghrib</th><th>Isha</th></tr></thead>
          <tbody>
            {rows.map(({ date, day }) => (
              <tr>
                <td>{date.d}</td><td>{hijri(date, props.hijriOffset).d}</td><td>{h12(day.fajr)}</td><td>{h12(day.sunrise)}</td>
                <td>{h12(day.dhuhr)}</td><td>{h12(day.asrHanafi)}</td><td>{h12(day.asrShafi)}</td>
                <td>{h12(day.maghrib)}</td><td>{h12(day.isha)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}

export function ListPage(props: { title: string; heading: string; places: Place[]; provinces?: boolean }) {
  return (
    <Layout title={props.title} description={`${props.heading}: namaz timings for every city, town and village.`}>
      <h1>{props.heading}</h1>
      {props.provinces && (
        <ul class="chips">
          {Object.entries(PROVINCE_NAMES).map(([slug, name]) => <li><a href={`/${slug}`}>{name}</a></li>)}
        </ul>
      )}
      <ul class="places">
        {props.places.map((p) => (
          <li><a href={`/${p.slug}`}>{p.name}</a> <span>{PROVINCE_NAMES[p.province]}</span></li>
        ))}
      </ul>
      <p class="meta">Can't find your village? Use the search box — all ~149,000 places in Pakistan are covered.</p>
    </Layout>
  );
}

export function NotFound() {
  return (
    <Layout title={`Not found – ${SITE}`} description="Page not found">
      <h1>Place not found</h1>
      <p>Try the search box above.</p>
    </Layout>
  );
}
