// Data-driven page text: every sentence is built from the place's own facts,
// so each page says something specific (no AI text needed for this part).
import { h12, type YMD } from './date.ts';
import type { Day } from './engine.ts';
import { compass, qibla } from './geo.ts';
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
  ramadan: { start: YMD; eid: YMD; announced: boolean; sehri: number; iftar: number } | null;
};

export const fmtDate = (d: YMD, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Date(Date.UTC(d.y, d.m - 1, d.d)).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });

const dur = (min: number) => `${Math.floor(min / 60)} hours ${min % 60} minutes`;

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
    { q: `When is Jumu'ah prayer time in ${p.name}?`, a: `Jumu'ah replaces Dhuhr on Fridays. On ${fmtDate(f.friday.date, { weekday: 'long', day: 'numeric', month: 'long' })} Dhuhr time begins at ${h12(f.friday.dhuhr)}; the khutbah and jamaat time are set by each mosque.` },
    { q: `Which direction is the Qibla in ${p.name}?`, a: `Face ${f.qibla.bearing}° from true north (${f.qibla.compass}). The Kaaba is about ${f.qibla.km.toLocaleString('en-US')} km from ${p.name}.` },
    { q: `When are the forbidden prayer times in ${p.name} today?`, a: `Avoid prayer from ${h12(day.forbidden.sunrise.start)} to ${h12(day.forbidden.sunrise.end)} (sunrise), ${h12(day.forbidden.zawal.start)} to ${h12(day.forbidden.zawal.end)} (zawal) and ${h12(day.forbidden.sunset.start)} to ${h12(day.forbidden.sunset.end)} (before sunset, except today's Asr). These windows are approximate.` },
  ];
  if (f.ramadan) {
    list.push({
      q: `When does Ramadan start in ${p.name}?`,
      a: f.ramadan.announced
        ? `The first fast of Ramadan in Pakistan is on ${fmtDate(f.ramadan.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, as announced by the Ruet-e-Hilal Committee. On that day Sehri ends at ${h12(f.ramadan.sehri)} and Iftar is at ${h12(f.ramadan.iftar)} in ${p.name}.`
        : `Ramadan is expected to begin with the first fast on ${fmtDate(f.ramadan.start, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} (Umm al-Qura calendar), or one day later depending on moon sighting. Pakistan's Central Ruet-e-Hilal Committee confirms the date on the evening of 29 Sha'ban. On the first day Sehri ends at ${h12(f.ramadan.sehri)} and Iftar is at ${h12(f.ramadan.iftar)} in ${p.name}.`,
    });
  }
  list.push({
    q: `How are these prayer times calculated?`,
    a: `Times use the University of Islamic Sciences, Karachi method (Fajr and Isha at 18°), the standard in Pakistan${p.is_city ? ', with city times from the AlAdhan service' : ''}. They can differ from your local mosque by 1–2 minutes.`,
  });
  return list;
}

export const provinceName = (slug: string) => PROVINCE_NAMES[slug] ?? slug;
