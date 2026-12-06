import type { CalendarYear } from './calendars.ts';
import { addDays, parseYmd, ymdKey, type YMD } from './date.ts';
import { eventContentById } from './event-content.ts';
import { EVENT_HIJRI, type IslamicEvent } from './islamic.ts';

const descriptions = {
  'shab-e-miraj': 'This night commemorates the Isra and Mi’raj, the journey to al-Aqsa and the Prophet Muhammad’s ﷺ ascent.',
  'shab-e-barat': 'Many Muslims in Pakistan spend the night of 15 Sha’ban in prayer and remembrance and ask for forgiveness.',
  ramadan: 'The first roza opens the month of fasting from dawn to sunset. The evening before is the first night of Ramadan.',
  'laylat-al-qadr': 'The 27th night is widely observed in Pakistan. Muslims seek Laylat al-Qadr throughout the odd nights of the last ten nights.',
  'eid-ul-fitr': 'The first day of Shawwal marks the end of fasting. Eid prayers and fitrana are part of the observance.',
  'day-of-arafah': 'This is 9 Dhu al-Hijjah in Pakistan. The day pilgrims gather at Arafat follows Saudi Arabia’s lunar date.',
  'eid-ul-adha': 'Eid ul-Adha falls on 10 Dhu al-Hijjah and is marked by Eid prayer and qurbani.',
  'islamic-new-year': 'The Hijri year begins on 1 Muharram, the first month of the Islamic calendar.',
  ashura: 'The 10th of Muharram is a day of fasting for many Muslims and of mourning for Imam Hussain and those killed at Karbala.',
  'eid-milad-un-nabi': 'Pakistan observes 12 Rabi ul Awal with gatherings, naat recitations and processions in many cities.',
};

type CalendarEventId = keyof typeof descriptions;
type RecordedDate = readonly [monthDay: string, source: string];
type CalendarHistory = {
  ramadanYear: number;
  intro: string;
  contextSource?: string;
  ramadan: RecordedDate;
  'eid-ul-fitr': RecordedDate;
  'eid-ul-adha': RecordedDate;
  ashura: RecordedDate;
  'eid-milad-un-nabi': RecordedDate;
};

const CABINET_HOLIDAYS = 'https://www.cabinet.gov.pk/Detail/OTE2ODBiYmItZmI0MS00NDAwLWE5NGUtYmE1MGVjYzllMzAz';

// Use the first day of the observance, which can differ from the start of a public holiday break.
const HISTORY: Partial<Record<number, CalendarHistory>> = {
  2020: {
    ramadanYear: 1441,
    intro: 'Pakistan began Ramadan in late April during the first months of the COVID-19 pandemic. Mosques had special rules for congregational and Taraweeh prayers. Eid ul-Fitr followed 29 fasts in May, while Eid ul-Adha fell on the first day of August.',
    contextSource: 'https://www.dawn.com/news/1550972',
    ramadan: ['04-25', 'https://dunyanews.tv/en/Pakistan/542503-Moon-not-sighted-Ramazan-to-begin-from-Saturday'],
    'eid-ul-fitr': ['05-24', 'https://www.dawn.com/news/1559159/eid-to-be-celebrated-across-pakistan-on-sunday-as-shawwal-moon-sighted'],
    'eid-ul-adha': ['08-01', 'https://www.dawn.com/news/1570430/eidul-azha-on-aug-1-says-ministry'],
    ashura: ['08-30', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-39-of-2020'],
    'eid-milad-un-nabi': ['10-30', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-46-of-2020'],
  },
  2021: {
    ramadanYear: 1442,
    intro: 'Ramadan 1442 opened in mid-April. Pakistan celebrated Eid ul-Fitr on 13 May during a holiday break with COVID-19 travel restrictions in provinces including Punjab. Eid ul-Adha was observed in July, and the Hijri new year and Ashura both fell in August.',
    contextSource: 'https://www.dawn.com/news/1622266',
    ramadan: ['04-14', 'https://www.geo.tv/latest/345100-ramadan-moon-sighted-in-pakistan'],
    'eid-ul-fitr': ['05-13', 'https://www.radio.gov.pk/13-05-2021/nation-celebrates-eid-ul-fitr-with-religious-zeal-fervour-amid-covid19-measures'],
    'eid-ul-adha': ['07-21', 'https://www.radio.gov.pk/10-07-2021/eid-ul-adha-to-be-celebrated-on-21st-july'],
    ashura: ['08-19', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-27-of-2021'],
    'eid-milad-un-nabi': ['10-19', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-31-of-2021'],
  },
  2022: {
    ramadanYear: 1443,
    intro: 'The first fast fell on Sunday, 3 April, ahead of the Monday bank holiday. Ramadan ran for 30 days before Eid ul-Fitr in early May. The Zilhaj crescent was also not sighted on the first evening of the search, putting Eid ul-Adha on Sunday, 10 July.',
    ramadan: ['04-03', 'https://www.radio.gov.pk/02-04-2022/moon-sighted-first-ramadan-on-sunday'],
    'eid-ul-fitr': ['05-03', 'https://www.radio.gov.pk/01-05-2022/shawwal-moon-not-sighted-eid-ul-fitr-to-be-celebrated-on-tuesday'],
    'eid-ul-adha': ['07-10', 'https://www.dawn.com/news/1697335'],
    ashura: ['08-09', 'https://www.sbp.org.pk/bprd/2022/CL24.htm'],
    'eid-milad-un-nabi': ['10-09', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-28-of-2022'],
  },
  2023: {
    ramadanYear: 1444,
    intro: 'The first fast of Ramadan 1444 coincided with Pakistan Day on 23 March. The Shawwal crescent was not sighted on the evening of 20 April, so the country completed 30 fasts and observed Eid ul-Fitr on Saturday. Eid ul-Adha came in late June, followed by Ashura a month later.',
    contextSource: 'https://www.dawn.com/news/1743702/ramazan-begins-today',
    ramadan: ['03-23', 'https://www.dawn.com/news/1743702/ramazan-begins-today'],
    'eid-ul-fitr': ['04-22', 'https://www.dawn.com/news/1748734'],
    'eid-ul-adha': ['06-29', 'https://www.radio.gov.pk/19-06-2023/zil-hajj-moon-sighted-eid-ul-adha-to-fall-on-june-29'],
    ashura: ['07-29', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-14-of-2023'],
    'eid-milad-un-nabi': ['09-29', 'https://www.sbp.org.pk/bprd/2023/CL18.htm'],
  },
  2024: {
    ramadanYear: 1445,
    intro: 'Pakistan began Ramadan on 12 March, a day after Saudi Arabia, and observed 29 fasts before Eid ul-Fitr in April. By mid-June the calendar had reached Eid ul-Adha. Ashura followed in July and Eid Milad-un-Nabi in September.',
    ramadan: ['03-12', 'https://apnews.com/article/c14b95797fe1a55bb8ec626063c18714'],
    'eid-ul-fitr': ['04-10', 'https://www.sbp.org.pk/circulars/bprd-circular-letter-no-08-of-2024'],
    'eid-ul-adha': ['06-17', 'https://www.app.com.pk/domestic/dhul-hijjah-crescent-sighted-eid-ul-adha-to-be-celebrated-on-june-17/'],
    ashura: ['07-17', 'https://www.sbp.org.pk/bprd/2024/CL14.htm'],
    'eid-milad-un-nabi': ['09-17', 'https://www.timeanddate.com/holidays/pakistan/eid-milad-un-nabi'],
  },
  2025: {
    ramadanYear: 1446,
    intro: 'The fasting dates for Ramadan 1446 all fell within March in Pakistan. After 29 fasts, the month ended with Eid ul-Fitr on the last day of March. Eid ul-Adha and Eid Milad-un-Nabi both fell on Saturdays, in June and September respectively.',
    ramadan: ['03-02', 'https://radio.gov.pk/28-02-2025/ramadan-moon-not-sighted-1st-roza-on-sunday'],
    'eid-ul-fitr': ['03-31', 'https://www.radio.gov.pk/30-03-2025/shawwal-moon-sighted-eid-to-be-celebrated-tomorrow'],
    'eid-ul-adha': ['06-07', 'https://www.dawn.com/news/1913794/eidul-azha-on-june-7'],
    ashura: ['07-06', 'https://cabinet.gov.pk/SiteImage/Misc/files/Press%20Release/Ashura-Holidays-2025.pdf'],
    'eid-milad-un-nabi': ['09-06', CABINET_HOLIDAYS],
  },
  2026: {
    ramadanYear: 1447,
    intro: 'Ramadan 1447 moved into February, with 30 fasts taking Pakistan into March. Eid ul-Fitr fell on Saturday, two days before Pakistan Day. The first day of Muharram 1448 followed in June, and Eid Milad-un-Nabi fell in August.',
    ramadan: ['02-19', 'https://www.app.com.pk/national/ramazan-moon-sighted-ist-fast-on-february-19-in-pakistan-khabeer-azad/'],
    'eid-ul-fitr': ['03-21', 'https://www.app.com.pk/national/eid-ul-fitr-on-saturday-as-shawwal-moon-not-sighted/'],
    'eid-ul-adha': ['05-27', 'https://www.dawn.com/news/2000923/zilhaj-moon-sighted-eidul-azha-to-fall-on-may-27'],
    ashura: ['06-26', 'https://cabinet.gov.pk/SiteImage/Misc/files/Press%20Release/Notification_Ashura%20Public%20Holiday%2C%202026.pdf'],
    'eid-milad-un-nabi': ['08-26', CABINET_HOLIDAYS],
  },
};

type CalendarEvent = {
  id: CalendarEventId;
  name: string;
  date: YMD;
  alternative: YMD | null;
  hijriYear: number;
  hijriMonth: number;
  hijriDay: number;
  night: boolean;
  status: 'Recorded' | 'From local month dates' | 'Calendar estimate' | 'Expected' | 'Announced';
  about: string;
  source?: string;
};

function details(id: CalendarEventId) {
  const def = id === 'ramadan' ? { m: 9, d: 1, night: false } : EVENT_HIJRI[id];
  const name = id === 'ramadan' ? 'Ramadan begins (first fast)'
    : id === 'eid-milad-un-nabi' ? 'Eid Milad-un-Nabi (12 Rabi ul Awal)' : eventContentById.get(id)!.name;
  return { id, name, hijriMonth: def.m, hijriDay: def.d, night: def.night, about: descriptions[id] };
}

const eveningDate = (date: YMD, night: boolean) => night ? addDays(date, -1) : date;
const dateOrder = (a: CalendarEvent, b: CalendarEvent) => ymdKey(a.date).localeCompare(ymdKey(b.date));

export function calendarEventGuide(calendar: CalendarYear, projected: IslamicEvent[]) {
  const history = HISTORY[calendar.year];
  if (!history) {
    // Two 27 Rajab observances can occur within one Gregorian year. Deduplicate the overlapping projections by Hijri year.
    const unique = new Map<string, CalendarEvent>();
    for (const event of projected) {
      if (!Object.hasOwn(descriptions, event.id)) continue;
      const date = eveningDate(event.date, event.night);
      if (date.y !== calendar.year) continue;
      unique.set(`${event.id}/${event.hijriYear}`, {
        ...details(event.id as CalendarEventId), date, hijriYear: event.hijriYear,
        alternative: event.alternative && eveningDate(event.alternative, event.night),
        status: event.announced ? 'Announced' : 'Expected',
      });
    }
    return {
      intro: 'Ramadan 1448 falls in February and March in Pakistan’s calendar. Rajab 1448 and Rajab 1449 each reach their 27th night in 2027, so Shab-e-Miraj appears near both ends of the Gregorian year. The event dates below follow the site’s Pakistan estimates until local moon-sighting dates are announced.',
      contextSource: undefined,
      events: [...unique.values()].sort(dateOrder),
    };
  }

  const events: CalendarEvent[] = [];
  for (const id of ['ramadan', 'eid-ul-fitr', 'eid-ul-adha', 'ashura', 'eid-milad-un-nabi'] as const) {
    const [monthDay, source] = history[id];
    const date = parseYmd(`${calendar.year}-${monthDay}`)!;
    const hijriYear = history.ramadanYear + (id === 'ashura' || id === 'eid-milad-un-nabi' ? 1 : 0);
    events.push({ ...details(id), date, hijriYear, source, alternative: null, status: 'Recorded' });
  }

  for (const [id, baseId, offset] of [
    ['laylat-al-qadr', 'ramadan', 25], ['day-of-arafah', 'eid-ul-adha', -1], ['islamic-new-year', 'ashura', -9],
  ] as const) {
    const base = events.find((event) => event.id === baseId)!;
    events.push({ ...details(id), date: addDays(base.date, offset), hijriYear: base.hijriYear,
      source: base.source, alternative: null, status: 'From local month dates' });
  }

  for (const id of ['shab-e-miraj', 'shab-e-barat'] as const) {
    const info = details(id);
    for (const month of calendar.months) {
      if (month.month !== info.hijriMonth) continue;
      const day = month.days.find((row) => row.hijriDay === info.hijriDay);
      if (!day) continue;
      const date = eveningDate(day.date, info.night);
      if (date.y === calendar.year) events.push({ ...info, date, hijriYear: month.year, alternative: null, status: 'Calendar estimate' });
    }
  }
  return { intro: history.intro, contextSource: history.contextSource, events: events.sort(dateOrder) };
}
