// Data-driven page text: every sentence is built from the place's own facts,
// so each page says something specific (no AI text needed for this part).
import { h12, type YMD } from './date.ts';
import type { Day } from './engine.ts';
import { compass, qibla } from './geo.ts';
import type { YearOverview } from './cityfacts.ts';
import { PROVINCE_NAMES, type Place } from './repo.ts';

export type Facts = {
  place: Place;
  provinceName: string;
  date: YMD;
  day: Day;
  near: Place | null;
  nearDay: Day | null;
  qibla: ReturnType<typeof qibla>;
  dayLength: number;
  hijriText: string;
  friday: { date: YMD; dhuhr: number };
  ramadan: { start: YMD; eid: YMD; announced: boolean; alternative: YMD | null; sehri: number; iftar: number } | null;
  year: YearOverview;
};

export const fmtDate = (d: YMD, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(Date.UTC(d.y, d.m - 1, d.d)).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

export const dur = (min: number) => `${Math.floor(min / 60)} hours ${min % 60} minutes`;
const dm = (d: YMD) => fmtDate(d, { day: 'numeric', month: 'long' });

/** Deterministic variant picker so wording differs between pages but is stable per page. */
const pick = <T,>(id: number, salt: number, list: T[]) => list[(id * 31 + salt * 17) % list.length];

function diffText(mins: number, what: string, city: string) {
  if (mins === 0) return `${what} begins at the same minute as in ${city}`;
  const a = Math.abs(mins);
  return `${what} begins ${a} minute${a === 1 ? '' : 's'} ${mins < 0 ? 'earlier' : 'later'} than in ${city}`;
}

/** Paragraphs for the "About prayer times in X" section. */
export function aboutParagraphs(f: Facts): string[] {
  const { place: p, day, provinceName } = f;
  const id = p.id;
  const out: string[] = [];

  out.push(
    pick(id, 1, [
      `${p.name} is in ${provinceName}, Pakistan, at ${p.lat.toFixed(3)}° N, ${p.lon.toFixed(3)}° E${p.elevation ? `, about ${p.elevation} m above sea level` : ''}. On ${fmtDate(f.date)} Fajr begins at ${h12(day.fajr)} and Isha at ${h12(day.isha)}.`,
      `Located at ${p.lat.toFixed(3)}° N and ${p.lon.toFixed(3)}° E in ${provinceName}${p.elevation ? ` (elevation roughly ${p.elevation} m)` : ''}, ${p.name} has Fajr at ${h12(day.fajr)} and Maghrib at ${h12(day.maghrib)} today, ${fmtDate(f.date)}.`,
      `Today, ${fmtDate(f.date)}, the first prayer of the day in ${p.name} (${provinceName}) is Fajr at ${h12(day.fajr)}, and the day's last obligatory prayer, Isha, starts at ${h12(day.isha)}.`,
    ]),
  );

  out.push(
    `The sun rises at ${h12(day.sunrise)} and sets at ${h12(day.sunset)}, giving ${dur(f.dayLength)} of daylight. ` +
      `Dhuhr starts at ${h12(day.dhuhr)}, when the sun passes its highest point, and Asr follows at ${h12(day.asrHanafi)} by the Hanafi method (${h12(day.asrShafi)} by the Shafi'i method).`,
  );

  if (f.near && f.nearDay && p.near_km != null) {
    const dir = compass(p.near_bearing ?? 0);
    const df = day.fajr - f.nearDay.fajr;
    const dm = day.maghrib - f.nearDay.maghrib;
    const where = `${f.near.name} is about ${Math.round(p.near_km)} km to the ${dir} of ${p.name}.`;
    const cmp = df === 0 && dm === 0
      ? `Both places share the same Fajr and Maghrib times today.`
      : `${diffText(df, 'In ' + p.name + ', Fajr', f.near.name)}, and ${diffText(dm, 'Maghrib', f.near.name)}.`;
    out.push(`${where} ${cmp} Prayer times shift by roughly one minute for every 15–20 km you travel east or west, because the sun reaches western places later.`);
  }

  const y = f.year;
  out.push(
    pick(id, 2, [
      `Over the next 12 months, Fajr in ${p.name} is earliest on ${dm(y.earliestFajr.date)} (${h12(y.earliestFajr.min)}) and latest on ${dm(y.latestFajr.date)} (${h12(y.latestFajr.min)}). Maghrib ranges from ${h12(y.earliestMaghrib.min)} around ${dm(y.earliestMaghrib.date)} to ${h12(y.latestMaghrib.min)} around ${dm(y.latestMaghrib.date)}.`,
      `Prayer times in ${p.name} move a lot through the year: Fajr runs from ${h12(y.earliestFajr.min)} in early summer (${dm(y.earliestFajr.date)}) to ${h12(y.latestFajr.min)} in winter (${dm(y.latestFajr.date)}), and Maghrib from ${h12(y.earliestMaghrib.min)} to ${h12(y.latestMaghrib.min)}.`,
      `In the coming year the longest day in ${p.name} is around ${dm(y.longestDay.date)} with ${dur(y.longestDay.min)} of daylight, and the shortest is around ${dm(y.shortestDay.date)} with ${dur(y.shortestDay.min)}. That is why summer fasts here are much longer than winter ones.`,
    ]),
  );

  out.push(
    `The Qibla from ${p.name} points ${f.qibla.bearing}° from true north (${f.qibla.compass}), towards the Kaaba in Makkah about ${f.qibla.km.toLocaleString('en-US')} km away.`,
  );
  return out;
}

export function faqs(f: Facts): { q: string; a: string }[] {
  const { place: p, day } = f;
  const list = [
    { q: `What time is Fajr in ${p.name} today?`, a: `Fajr in ${p.name} begins at ${h12(day.fajr)} on ${fmtDate(f.date)}. Sehri should be finished before this time.` },
    { q: `What time is Maghrib (Iftar) in ${p.name} today?`, a: `Maghrib and Iftar in ${p.name} are at ${h12(day.maghrib)} today, right after sunset at ${h12(day.sunset)}.` },
    { q: `What is the Asr time in ${p.name} for Hanafi and Shafi'i?`, a: `Today Asr starts at ${h12(day.asrHanafi)} by the Hanafi method (shadow twice an object's length) and at ${h12(day.asrShafi)} by the Shafi'i method (shadow equal to its length).` },
    { q: `When is Jumu'ah prayer time in ${p.name}?`, a: `Jumu'ah replaces Dhuhr on Fridays. In ${p.name}, Dhuhr time on ${fmtDate(f.friday.date, { weekday: 'long', day: 'numeric', month: 'long' })} begins at ${h12(f.friday.dhuhr)}; each mosque in ${p.name} sets its own khutbah and jamaat time.` },
    { q: `Which direction is the Qibla in ${p.name}?`, a: `Face ${f.qibla.bearing}° from true north (${f.qibla.compass}). The Kaaba is about ${f.qibla.km.toLocaleString('en-US')} km from ${p.name}.` },
    { q: `When are the forbidden prayer times in ${p.name} today?`, a: `Avoid prayer from ${h12(day.forbidden.sunrise.start)} to ${h12(day.forbidden.sunrise.end)} (sunrise), ${h12(day.forbidden.zawal.start)} to ${h12(day.forbidden.zawal.end)} (zawal) and ${h12(day.forbidden.sunset.start)} to ${h12(day.forbidden.sunset.end)} (before sunset, except today's Asr). These windows are approximate.` },
  ];
  if (f.ramadan) {
    list.push({
      q: `When does Ramadan start in ${p.name}?`,
      a: f.ramadan.announced
        ? `The first fast of Ramadan in Pakistan is on ${fmtDate(f.ramadan.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, as announced by the Ruet-e-Hilal Committee. On that day Sehri ends at ${h12(f.ramadan.sehri)} and Iftar is at ${h12(f.ramadan.iftar)} in ${p.name}.`
        : `The first fast in Pakistan is expected on ${fmtDate(f.ramadan.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${f.ramadan.alternative ? `, or ${fmtDate(f.ramadan.alternative, { weekday: 'long', day: 'numeric', month: 'long' })} if the moon is sighted a day earlier` : ''}. Pakistan's Central Ruet-e-Hilal Committee confirms the date on the evening of 29 Sha'ban. On the first day Sehri ends at ${h12(f.ramadan.sehri)} and Iftar is at ${h12(f.ramadan.iftar)} in ${p.name}.`,
    });
  }
  const y = f.year;
  list.push(
    { q: `How long is the fast in ${p.name} today?`, a: `From the end of Sehri at ${h12(day.sehriEnd)} to Iftar at ${h12(day.iftar)} is ${dur(day.iftar - day.sehriEnd)} today. By the Fiqh Jafria timings (Sehri ${h12(day.jafria.sehriEnd)}, Iftar ${h12(day.jafria.iftar)}) it is ${dur(day.jafria.iftar - day.jafria.sehriEnd)}.` },
    { q: `What are the Fiqh Jafria Sehri and Iftar times in ${p.name}?`, a: `Today Sehri ends at ${h12(day.jafria.sehriEnd)} and Iftar (Maghrib) is at ${h12(day.jafria.iftar)} by the Fiqh Jafria method: Maghrib when the sun is 4.5° below the horizon, and Sehri ending 10 minutes before Fajr as a precaution.` },
    { q: `When is the earliest and latest Fajr in ${p.name}?`, a: `Over the next 12 months Fajr is earliest around ${dm(y.earliestFajr.date)} at ${h12(y.earliestFajr.min)} and latest around ${dm(y.latestFajr.date)} at ${h12(y.latestFajr.min)}.` },
    { q: `How many rakats are in each prayer?`, a: `In the Hanafi practice common in Pakistan the Fard rakats are Fajr 2, Dhuhr 4, Asr 4, Maghrib 3 and Isha 4, with 3 Witr after Isha. See the table above and the full namaz guide for the Sunnah rakats.` },
  );
  list.push({
    q: `How are these prayer times calculated?`,
    a: `Times use the University of Islamic Sciences, Karachi method (Fajr and Isha at 18°), the standard in Pakistan${p.is_city ? ', with city times from the AlAdhan service' : ''}. They can differ from your local mosque by 1–2 minutes.`,
  });
  return list;
}

export const provinceName = (slug: string) => PROVINCE_NAMES[slug] ?? slug;
