// Authored articles contain calendar examples from the year they were written.
// Replace those examples at request time with the same facts used by the tables.
// Keep evergreen sentences and local guidance; never substitute a new year into
// an old clock time, weekday, weather claim or city-to-city comparison.
import { dur, fmtDate, type Facts } from './content.ts';
import { h12, type YMD } from './date.ts';
import { ramadanPreview } from './cityfacts.ts';
import type { Day } from './engine.ts';
import type { RamadanPeriod } from './ramadan.ts';

type ArticleContext =
  | { kind: 'city'; name: string; facts: Facts }
  | { kind: 'province'; name: string; period: RamadanPeriod | null }
  | { kind: 'ramadan'; name: string; period: RamadanPeriod; rows: { date: YMD; day: Day }[] };

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const longDate = (d: YMD) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fixedDate = /\b(?:19|20)\d{2}\b|\b\d{1,2}:\d{2}\s*[ap]m\b|\b(?:January|February|March|April|June|July|August|September|October|November|December)\b|\b(?:\d{1,2}\s+May|May\s+\d{1,2}|in May)\b/i;
const fixedDuration = /\b\d+\s+hours?\b/i;
const fixedRamadanDays = /\b(?:29|30)[ -]days?\b/i;
const seasonalClaim = /\b(?:winter|summer|spring|autumn|lengthen\w*|shorten\w*)\b|\b(?:fasts?|days?|Sehri|Iftar|sunset)\b[^.!?]*\b(?:longer|shorter|earlier|later|longest|shortest)\b|\b(?:longer|shorter|longest|shortest)\s+(?:fasts?|days?)\b|\b(?:fasts?|days?)\s+(?:are|stay|remain)\s+(?:still\s+)?(?:short|long)\b/i;

function periodText(period: RamadanPeriod | null): string {
  if (!period) return 'See the Ramadan calendar for the next available dates. Pakistan’s Central Ruet-e-Hilal Committee confirms the start and end after moon sighting.';
  const start = period.announced
    ? `The first fast is on ${longDate(period.start)}, as announced by Pakistan’s Central Ruet-e-Hilal Committee.`
    : `The first fast is expected on ${longDate(period.start)}${period.alternative ? `, with ${longDate(period.alternative)} as the alternative` : ''}, subject to Pakistan’s moon-sighting announcement.`;
  const eid = `Eid ul-Fitr is ${period.eidAnnounced ? '' : 'expected '}on ${longDate(period.eid)}${period.eidAnnounced ? ' (announced)' : ', subject to moon sighting'}.`;
  return `${start} The timetable beginning in ${period.start.y} contains ${period.days} ${period.eidAnnounced ? '' : 'provisional '}fasts. ${eid}`;
}

function currentExample(context: ArticleContext): string {
  if (context.kind === 'province') return periodText(context.period);
  if (context.kind === 'ramadan') {
    const preview = ramadanPreview(context.period, context.rows);
    if (!preview) return periodText(context.period);
    const first = preview.first;
    const last = context.rows[context.rows.length - 1];
    return `${periodText(context.period)} On the first fast in ${context.name}, Hanafi Sehri ends at ${h12(first.sehriEnd)} and Iftar is at ${h12(first.iftar)}; Fiqh Jafria Sehri ends at ${h12(first.jafria.sehriEnd)} and Iftar is at ${h12(first.jafria.iftar)}. ` +
      `The first fast lasts ${dur(first.iftar - first.sehriEnd)} and the last, on ${fmtDate(last.date)}, lasts ${dur(last.day.iftar - last.day.sehriEnd)}. ` +
      `The longest fast in this timetable is ${dur(preview.longest.min)} on ${fmtDate(preview.longest.date)}; the shortest is ${dur(preview.shortest.min)} on ${fmtDate(preview.shortest.date)}. Use each day’s row when setting a Sehri alarm or arranging Iftar.`;
  }
  const { date, day, year, near, nearDay } = context.facts;
  let text = `On ${longDate(date)} in ${context.name}, Fajr is at ${h12(day.fajr)}, sunrise at ${h12(day.sunrise)}, Dhuhr at ${h12(day.dhuhr)}, Hanafi Asr at ${h12(day.asrHanafi)}, Maghrib at ${h12(day.maghrib)} and Isha at ${h12(day.isha)}. ` +
    `In the next twelve months, the earliest Fajr is ${h12(year.earliestFajr.min)} on ${fmtDate(year.earliestFajr.date)} and the latest is ${h12(year.latestFajr.min)} on ${fmtDate(year.latestFajr.date)}. Maghrib ranges from ${h12(year.earliestMaghrib.min)} on ${fmtDate(year.earliestMaghrib.date)} to ${h12(year.latestMaghrib.min)} on ${fmtDate(year.latestMaghrib.date)}.`;
  if (near && nearDay) text += ` On ${fmtDate(date)}, nearby ${near.name} has Fajr at ${h12(nearDay.fajr)} and Maghrib at ${h12(nearDay.maghrib)}; use the timetable for the place where you will pray.`;
  return text;
}

/** Only consumes the small, escaped HTML subset produced by markdownToHtml. */
export function seasonalArticle(html: string | null | undefined, context: ArticleContext): string | null {
  if (!html) return null;
  const year = context.kind === 'city' ? context.facts.ramadan?.start.y : context.period?.start.y;
  const updateRamadanYear = (text: string) => year
    ? text.replace(/\bRamadan\s+(?:19|20)\d{2}\b/g, `Ramadan ${year}`)
    : text;
  // A year attached to the name of Ramadan can be updated without discarding
  // evergreen guidance in that sentence. Calendar/clock examples still need
  // recalculation, even if they also mention the Ramadan year.
  const dated = (text: string) => fixedDate.test(year ? text.replace(/\bRamadan\s+(?:19|20)\d{2}\b/g, 'Ramadan') : text);
  let inRamadan = context.kind === 'ramadan';
  let inserted = false;
  return html.replace(/<(h2|h3|p|li)>([\s\S]*?)<\/\1>/g, (block, tag: string, body: string) => {
    const plain = body.replace(/<\/?strong>/g, '');
    if (tag === 'h2' || tag === 'h3') {
      if (context.kind === 'province') inRamadan = /\bRamadan\b/i.test(plain);
      if (context.kind === 'province' && !inRamadan) return block;
      const headingWithoutYear = inRamadan && year ? plain.replace(/\b(?:19|20)\d{2}\b/g, '') : plain;
      if (!fixedDate.test(headingWithoutYear) && !fixedDuration.test(plain) && !(inRamadan && (seasonalClaim.test(plain) || fixedRamadanDays.test(plain)))) {
        return inRamadan && year ? block.replace(/\b(?:19|20)\d{2}\b/g, String(year)) : updateRamadanYear(block);
      }
      const heading = context.kind === 'city'
        ? `Prayer times in ${context.name}`
        : `Ramadan${context.period ? ` ${context.period.start.y}` : ''} in ${context.name}: dates and fasting times`;
      return `<${tag}>${escape(heading)}</${tag}>`;
    }
    if (context.kind === 'province' && !inRamadan) return block;
    // Splitting only after punctuation followed by whitespace preserves decimal
    // distances and coordinates. A changed paragraph is emitted as plain text so
    // emphasis spanning sentence boundaries cannot leave an unmatched HTML tag.
    const sentences = plain.split(/(?<=[.!?])\s+/);
    const kept = sentences.filter((s) => !dated(s) && !fixedDuration.test(s) && !(inRamadan && (seasonalClaim.test(s) || fixedRamadanDays.test(s))));
    if (kept.length === sentences.length) return updateRamadanYear(block);
    let replacement = '';
    if (!inserted) {
      replacement = escape(currentExample(context));
      inserted = true;
    }
    const text = [replacement, ...kept.map(updateRamadanYear)].filter(Boolean).join(' ');
    return text ? `<${tag}>${text}</${tag}>` : '';
  });
}
