// Written content for each Islamic event page: what it is, why Muslims observe it, how it is observed
// in Pakistan, scholarly notes, references and FAQs. Facts with a religious claim carry a reference key;
// every reference is listed on the page. Dates are never written here: they come from islamic.ts.

export type Ref = { label: string; url: string; grade?: string };
export type EventFacts = {
  name: string;
  year: number;          // Gregorian year of the expected date
  hijriYear: number;
  when: string;          // e.g. "the night of Saturday, 23 January 2027" or "Monday, 17 May 2027"
  alt: string | null;    // the other possible date, same wording
  announced: boolean;
  extra: Record<string, string>; // event-specific dates, e.g. ninth of Muharram, odd nights
};
export type EventContent = {
  id: string;            // matches islamic.ts
  slug: string;          // /islamic-events/<slug>
  name: string;          // display name
  search: string;        // the words people type, used in the title
  aka: string;           // other names
  titleTail: string;
  label: string;         // countdown label before it starts
  live: string;          // while it is happening
  passed: string;        // after it ends, until the page rolls to next year
  holiday: string;       // public holiday status in Pakistan
  intro: string[];
  importance: { text: string; ref?: string }[];
  practices: string[];
  note?: { title: string; text: string };
  refs: string[];        // keys into REFS, in display order
  faq: (f: EventFacts) => { q: string; a: string }[];
};

// Every reference opens on this site: /hadith/<id> and /ayat/<id> (see references.ts).
const S = (c: string, n: string) => `/hadith/${c}-${n}`;
const Q = (r: string) => `/ayat/${r}`;

export const REFS: Record<string, Ref> = {
  // Quran
  'q2:185': { label: 'Quran 2:185 (al-Baqarah)', url: Q('2-185') },
  'q5:3': { label: 'Quran 5:3 (al-Ma\'idah)', url: Q('5-3') },
  'q9:36': { label: 'Quran 9:36 (al-Tawbah)', url: Q('9-36') },
  'q17:1': { label: 'Quran 17:1 (al-Isra)', url: Q('17-1') },
  'q53:13': { label: 'Quran 53:13–18 (al-Najm)', url: Q('53-13-18') },
  'q97': { label: 'Quran 97:1–5 (al-Qadr)', url: Q('97-1-5') },
  'q44:3': { label: 'Quran 44:3–4 (al-Dukhan)', url: Q('44-3-4') },
  'q22:27': { label: 'Quran 22:27–28 (al-Hajj)', url: Q('22-27-28') },
  'q22:36': { label: 'Quran 22:36–37 (al-Hajj)', url: Q('22-36-37') },
  'q37:102': { label: 'Quran 37:102–107 (al-Saffat)', url: Q('37-102-107') },
  'q21:107': { label: 'Quran 21:107 (al-Anbiya)', url: Q('21-107') },
  'q33:56': { label: 'Quran 33:56 (al-Ahzab)', url: Q('33-56') },
  // Hadith (sunnah.com)
  'b2004': { label: 'Sahih al-Bukhari 2004', url: S('bukhari', '2004'), grade: 'Sahih' },
  'm1162a': { label: 'Sahih Muslim 1162a', url: S('muslim', '1162a'), grade: 'Sahih' },
  'm1162b': { label: 'Sahih Muslim 1162b', url: S('muslim', '1162b'), grade: 'Sahih' },
  'm1134': { label: 'Sahih Muslim 1134b', url: S('muslim', '1134b'), grade: 'Sahih' },
  'm1163': { label: 'Sahih Muslim 1163a', url: S('muslim', '1163a'), grade: 'Sahih' },
  'b3197': { label: 'Sahih al-Bukhari 3197', url: S('bukhari', '3197'), grade: 'Sahih' },
  'b3934': { label: 'Sahih al-Bukhari 3934', url: S('bukhari', '3934'), grade: 'Sahih' },
  'b349': { label: 'Sahih al-Bukhari 349', url: S('bukhari', '349'), grade: 'Sahih' },
  'b1969': { label: 'Sahih al-Bukhari 1969', url: S('bukhari', '1969'), grade: 'Sahih' },
  'ij1390': { label: 'Sunan Ibn Majah 1390', url: S('ibnmajah', '1390'), grade: "Da'if (Darussalam); some scholars accept the hadith through its several chains" },
  'ij1388': { label: 'Sunan Ibn Majah 1388', url: S('ibnmajah', '1388'), grade: "Maudu', fabricated (Darussalam)" },
  'b2017': { label: 'Sahih al-Bukhari 2017', url: S('bukhari', '2017'), grade: 'Sahih' },
  'b1901': { label: 'Sahih al-Bukhari 1901', url: S('bukhari', '1901'), grade: 'Sahih' },
  'ij3850': { label: 'Sunan Ibn Majah 3850', url: S('ibnmajah', '3850'), grade: 'Sahih (Darussalam)' },
  't3513': { label: "Jami' at-Tirmidhi 3513", url: S('tirmidhi', '3513'), grade: 'Sahih (Darussalam); this wording adds karimun' },
  'm1348': { label: 'Sahih Muslim 1348', url: S('muslim', '1348'), grade: 'Sahih' },
  'b45': { label: 'Sahih al-Bukhari 45', url: S('bukhari', '45'), grade: 'Sahih' },
  'b969': { label: 'Sahih al-Bukhari 969', url: S('bukhari', '969'), grade: 'Sahih' },
  'b5565': { label: 'Sahih al-Bukhari 5565', url: S('bukhari', '5565'), grade: 'Sahih' },
  'b1503': { label: 'Sahih al-Bukhari 1503', url: S('bukhari', '1503'), grade: 'Sahih' },
  'b953': { label: 'Sahih al-Bukhari 953', url: S('bukhari', '953'), grade: 'Sahih' },
  'ad1134': { label: 'Sunan Abi Dawud 1134', url: S('abudawud', '1134'), grade: 'Sahih (al-Albani)' },
  // Official Pakistan sources
  'ruet': { label: 'Central Ruet-e-Hilal Committee, Ministry of Religious Affairs and Interfaith Harmony, Government of Pakistan (moon sighting announcements)', url: '' },
  'holidays': { label: 'Public and optional holidays 2026, Cabinet Division, Government of Pakistan, circular F.No.10-1/2025-Min-II (19 January 2026)', url: '' },
};

const dateFaq = (f: EventFacts, q: string) => ({
  q,
  a: `${f.name} ${f.hijriYear} is ${f.announced ? '' : 'expected '}on ${f.when}${f.alt ? `, or ${f.alt} if the moon is sighted a day earlier` : ''}. ${f.announced ? "The date was announced by Pakistan's Central Ruet-e-Hilal Committee." : "Pakistan's Central Ruet-e-Hilal Committee confirms the date after sighting the new moon."}`,
});

export const EVENT_CONTENT: EventContent[] = [
  {
    id: 'shab-e-barat', slug: 'shab-e-barat', name: 'Shab-e-Barat', search: 'Shab e Barat',
    aka: "Laylat al-Bara'ah, the night of the middle of Sha'ban (Nisf Sha'ban)",
    titleTail: 'Countdown & Importance',
    label: 'Shab-e-Barat begins in', live: 'Shab-e-Barat is tonight', passed: "This year's Shab-e-Barat has passed",
    holiday: "Not a public holiday. It is on the federal list of optional holidays, which Muslim employees may take with their head of office's approval.",
    intro: [
      "Shab-e-Barat is the night of the 15th of Sha'ban, the eighth month of the Islamic calendar. Because the Islamic day begins at sunset, it is observed from Maghrib on the evening of 14 Sha'ban until Fajr. In Arabic it is called Laylat al-Bara'ah, or the night of the middle of Sha'ban.",
      'In Pakistan it is one of the most widely observed nights of the year. Mosques stay open late, families visit graves to pray for those who have died, and many people spend the night in prayer, recitation and dua. It falls about two weeks before Ramadan, so for many it is the start of preparing for the month of fasting.',
    ],
    importance: [
      { text: "The main basis for the night is a hadith reported by Ibn Majah: Allah looks upon His creation on the night of the middle of Sha'ban and forgives all of them, except one who associates partners with Him and one who holds enmity towards others. Scholars differ on its strength: the Darussalam edition grades this chain weak, while other scholars accept the hadith because it is reported through several chains.", ref: 'ij1390' },
      { text: "Sha'ban itself is a month of worship. Aisha (may Allah be pleased with her) said the Prophet ﷺ fasted more in Sha'ban than in any month other than Ramadan.", ref: 'b1969' },
      { text: "Some link the blessed night of Surah al-Dukhan, in which every matter of wisdom is decided, to this night. Most commentators explain that verse as Laylat al-Qadr in Ramadan, when the Quran was revealed.", ref: 'q44:3' },
    ],
    practices: [
      'Nafl prayer, recitation of the Quran, dhikr and dua, at home or in the mosque.',
      'Asking forgiveness and making up with family and friends, since the hadith excludes those who hold grudges.',
      'Visiting graves and praying for the dead, a widespread practice in Pakistan on this night.',
      "Fasting on 15 Sha'ban: some people fast that day. The hadith that tells people to fast it (Ibn Majah 1388) is graded fabricated, so it is not a Sunnah of the 15th itself; fasting in Sha'ban in general is a confirmed Sunnah.",
      'Fireworks and crackers are a local custom with no basis in the hadith, and scholars of every school discourage them for the danger and waste they cause.',
    ],
    note: {
      title: 'Different scholarly views',
      text: 'Deobandi, Barelvi and many other scholars in South Asia regard the night as virtuous and encourage individual worship. Many Ahl-e-Hadith and Salafi scholars hold that no special acts of worship are established for it. All agree that seeking forgiveness and leaving hatred are good on any night.',
    },
    refs: ['ij1390', 'b1969', 'q44:3', 'ij1388', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is Shab-e-Barat ${f.year} in Pakistan?`),
      { q: 'Is Shab-e-Barat a public holiday in Pakistan?', a: "No. It is on the federal government's list of optional holidays: Muslim employees may take it as their one optional day of the year, with their head of office's approval. Offices and schools otherwise work as normal." },
      { q: 'What should I do on Shab-e-Barat?', a: 'Pray nafl, recite the Quran, make dhikr and dua, ask Allah for forgiveness, and make up with anyone you have fallen out with. Many people also visit graves and pray for the dead.' },
      { q: "Should I fast on 15 Sha'ban?", a: "Fasting in Sha'ban is a Sunnah: the Prophet ﷺ fasted more in Sha'ban than in any month other than Ramadan (Sahih al-Bukhari 1969). The hadith that tells people to fast the 15th specifically (Ibn Majah 1388) is graded fabricated, so fast it, if you wish, as part of Sha'ban's general virtue." },
      { q: 'Is Shab-e-Barat mentioned in the Quran?', a: "Not by name. Some link the 'blessed night' of Surah al-Dukhan (44:3) to it, but most commentators say that verse refers to Laylat al-Qadr." },
    ],
  },
  {
    id: 'shab-e-miraj', slug: 'shab-e-miraj', name: 'Shab-e-Miraj', search: 'Shab e Meraj',
    aka: "Isra and Mi'raj, Laylat al-Mi'raj, Shab-e-Meraj",
    titleTail: 'Countdown & Significance',
    label: 'Shab-e-Miraj begins in', live: 'Shab-e-Miraj is tonight', passed: "This year's Shab-e-Miraj has passed",
    holiday: 'Not a public holiday. It is on the federal list of optional holidays, and Sindh has announced a provincial holiday in some years.',
    intro: [
      "Shab-e-Miraj commemorates the Isra and Mi'raj: the night journey of the Prophet Muhammad ﷺ from al-Masjid al-Haram in Makkah to al-Masjid al-Aqsa in Jerusalem, and his ascension through the heavens. In Pakistan it is observed on the night of 27 Rajab, from Maghrib on the evening of the 26th.",
      'The journey took place in Makkah before the Hijrah, during a hard time for the Prophet ﷺ. It is mentioned in the Quran and described in detail in authentic hadith, and it is the night on which the five daily prayers were made obligatory.',
    ],
    importance: [
      { text: 'Surah al-Isra opens with it: glory be to the One who took His servant by night from al-Masjid al-Haram to al-Masjid al-Aqsa.', ref: 'q17:1' },
      { text: 'Surah al-Najm describes what the Prophet ﷺ saw at the Lote Tree of the Utmost Boundary (Sidrat al-Muntaha); the commentators explain that he saw Jibril there in his true form.', ref: 'q53:13' },
      { text: 'In the hadith of the Mi\'raj, Allah first ordained fifty prayers a day and then reduced them to five. The daily namaz is the gift of this night.', ref: 'b349' },
      { text: 'Rajab is one of the four sacred months named by the Prophet ﷺ, alongside Dhu al-Qa\'dah, Dhu al-Hijjah and Muharram.', ref: 'b3197' },
    ],
    practices: [
      "Gatherings in mosques where scholars narrate the journey and its lessons, with naat and durood.",
      'Nafl prayer, recitation and dua at home, with special attention to the five daily prayers.',
      'Some people fast on 27 Rajab; there is no authentic hadith specific to this fast, though fasting in the sacred months is good.',
    ],
    note: {
      title: 'The date of the Mi\'raj',
      text: 'Neither the Quran nor authentic hadith fixes the date of the journey. 27 Rajab is the date most widely followed in Pakistan and much of the Muslim world, but early historians gave other dates, and scholars differ on whether any special worship is tied to this night.',
    },
    refs: ['q17:1', 'q53:13', 'b349', 'b3197', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is Shab-e-Meraj ${f.year} in Pakistan?`),
      { q: 'What happened on Shab-e-Miraj?', a: 'The Prophet ﷺ was taken by night from Makkah to al-Masjid al-Aqsa in Jerusalem (al-Isra), then raised through the heavens (al-Mi\'raj), where the five daily prayers were made obligatory.' },
      { q: 'Is Shab-e-Miraj a public holiday in Pakistan?', a: 'No. It is on the federal list of optional holidays, which Muslim employees may take with their head of office\'s approval. Sindh has declared a provincial holiday in some years, so check provincial notifications closer to the date.' },
      { q: 'What should I do on Shab-e-Miraj?', a: 'Learn about the journey and its lessons, pray nafl, recite the Quran and send durood. Above all, guard the five daily prayers, which were given on this night.' },
    ],
  },
  {
    id: 'laylat-al-qadr', slug: 'shab-e-qadr', name: 'Shab-e-Qadr', search: 'Shab e Qadr',
    aka: 'Laylat al-Qadr, Lailatul Qadr, the Night of Decree',
    titleTail: 'Laylatul Qadr Countdown',
    label: 'The 27th night begins in', live: 'Tonight is the 27th night of Ramadan', passed: "This year's 27th night has passed",
    holiday: 'Not a public or optional holiday. It falls in the last ten days of Ramadan.',
    intro: [
      'Laylat al-Qadr, called Shab-e-Qadr in Urdu, is the night on which the Quran was first revealed. It falls in the last ten nights of Ramadan, and the Quran calls it better than a thousand months. In Pakistan the 27th night is the most widely observed, and many mosques complete the Quran in Taraweeh that night.',
      'Its exact night is hidden. The Prophet ﷺ told Muslims to seek it in the odd nights of the last ten: the 21st, 23rd, 25th, 27th and 29th. Each begins at Maghrib on the evening before that day of Ramadan, so worshippers spread their effort across all of them.',
    ],
    importance: [
      { text: 'Surah al-Qadr: the Quran was sent down on the Night of Decree, which is better than a thousand months; the angels and the Spirit descend in it, and it is peace until dawn.', ref: 'q97' },
      { text: 'Whoever stands in prayer on Laylat al-Qadr with faith and hoping for reward has his past sins forgiven.', ref: 'b1901' },
      { text: 'Seek it in the odd nights of the last ten nights of Ramadan.', ref: 'b2017' },
      { text: "Aisha (may Allah be pleased with her) asked what to say if she found it. He taught her: Allahumma innaka 'afuwwun tuhibbul 'afwa fa'fu 'anni, O Allah, You are forgiving and love to forgive, so forgive me. At-Tirmidhi's wording adds karimun (most generous).", ref: 'ij3850' },
    ],
    practices: [
      'Taraweeh and nafl prayer through the night, with a khatm of the Quran in many mosques on the 27th.',
      "The dua taught to Aisha, repeated often, with dhikr and istighfar.",
      'I\'tikaf in the mosque for the last ten days, for those who can.',
      'Charity, especially paying Zakat and Fitrana before Eid.',
    ],
    refs: ['q97', 'b1901', 'b2017', 'ij3850', 't3513', 'q2:185', 'ruet'],
    faq: (f) => [
      { q: `When is Shab-e-Qadr ${f.year} in Pakistan?`, a: `The 27th night of Ramadan ${f.hijriYear} is ${f.announced ? '' : 'expected on '}${f.when}${f.alt ? ` (or ${f.alt} if Ramadan begins a day earlier)` : ''}. Laylat al-Qadr is sought in all the odd nights of the last ten.` },
      { q: 'Which are the odd nights of Ramadan this year?', a: f.extra.oddNights ?? 'The 21st, 23rd, 25th, 27th and 29th nights, each starting at Maghrib on the evening before that day of Ramadan.' },
      { q: 'Is Shab-e-Qadr always the 27th night?', a: 'No one knows its exact night. The Prophet ﷺ said to seek it in the odd nights of the last ten (Sahih al-Bukhari 2017). The 27th is the night most observed in Pakistan.' },
      { q: 'What is the dua for Shab-e-Qadr?', a: "Allahumma innaka 'afuwwun tuhibbul 'afwa fa'fu 'anni: O Allah, You are forgiving and love to forgive, so forgive me (Ibn Majah 3850; at-Tirmidhi 3513 adds karimun)." },
    ],
  },
  {
    id: 'eid-ul-fitr', slug: 'eid-ul-fitr', name: 'Eid ul-Fitr', search: 'Eid ul Fitr',
    aka: 'Chhoti Eid, Meethi Eid, Eid al-Fitr',
    titleTail: 'Countdown & Holidays',
    label: 'Eid ul-Fitr begins in', live: 'Eid Mubarak! Today is Eid ul-Fitr', passed: "This year's Eid ul-Fitr has passed",
    holiday: 'Federal public holidays, notified by the Cabinet Division after moon sighting: two days in 2026.',
    intro: [
      'Eid ul-Fitr is the festival that ends Ramadan, held on 1 Shawwal once the new moon is sighted. In Pakistan it is also called Chhoti Eid or Meethi Eid, for the sheer khurma and sweets made in every home. The night before is Chand Raat, when the moon is sighted and markets stay open late.',
      'It is a day of thanks for completing the fast. Muslims pay Fitrana (Zakat al-Fitr) before the Eid prayer, pray in congregation in the morning, and then visit family and friends.',
    ],
    importance: [
      { text: 'The Quran ties it to completing Ramadan: complete the number of days and glorify Allah for having guided you, so that you may be grateful.', ref: 'q2:185' },
      { text: 'When the Prophet ﷺ came to Madinah, its people had two days of play; he said Allah had given them two better days instead, al-Adha and al-Fitr.', ref: 'ad1134' },
      { text: 'Zakat al-Fitr was made obligatory on every Muslim, young and old, to be given before people go out to the Eid prayer.', ref: 'b1503' },
      { text: 'The Prophet ﷺ did not go out on the morning of Eid al-Fitr until he had eaten some dates.', ref: 'b953' },
    ],
    practices: [
      'Paying Fitrana for every member of the family before the Eid prayer. The minimum amount for Pakistan is announced each Ramadan.',
      'Ghusl, best clothes, and eating something sweet, such as dates, before leaving for the prayer.',
      'The Eid prayer: two rakats in congregation in the morning, with extra takbirs, followed by the khutbah.',
      'Eidi for children, visiting relatives, and remembering the poor and those who are alone.',
    ],
    refs: ['q2:185', 'ad1134', 'b1503', 'b953', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is Eid ul-Fitr ${f.year} in Pakistan?`),
      { q: 'When is Chand Raat?', a: `Chand Raat is the evening before Eid, when the Shawwal moon is sighted. ${f.extra.chandRaat ? `This year it is expected on ${f.extra.chandRaat}.` : ''}`.trim() },
      { q: 'How many Eid ul-Fitr holidays are there in Pakistan?', a: 'The Cabinet Division notifies the Eid ul-Fitr holidays once the moon is sighted. In 2026 the holiday list planned three days, and the final notification gave two (20 and 21 March).' },
      { q: 'When should Fitrana be paid?', a: 'Before the Eid prayer, so it reaches those in need in time for Eid. Many people pay it during the last days of Ramadan. The minimum amount for Pakistan is announced each year.' },
    ],
  },
  {
    id: 'day-of-arafah', slug: 'day-of-arafah', name: 'Day of Arafah', search: 'Day of Arafah',
    aka: 'Youm-e-Arafah, Arafat day, 9 Dhu al-Hijjah',
    titleTail: 'Youm e Arafah Fasting',
    label: 'The Day of Arafah begins in', live: 'Today is the Day of Arafah', passed: "This year's Day of Arafah has passed",
    holiday: 'Not a public or optional holiday; it is the day before the Eid ul-Adha holidays.',
    intro: [
      'The Day of Arafah, 9 Dhu al-Hijjah, is the most important day of Hajj. Pilgrims gather on the plain of Arafat near Makkah from midday to sunset, and standing there (wuquf) is the one rite without which Hajj is not valid. It is the day before Eid ul-Adha.',
      "For Muslims who are not on Hajj, it is a day of fasting and dua. In Pakistan, 9 Dhu al-Hijjah often falls a day after the Day of Arafah in Saudi Arabia, because Pakistan follows its own moon sighting. Scholars differ on whether to fast on the local date or the day the pilgrims stand at Arafat; most scholars in Pakistan follow the local date.",
    ],
    importance: [
      { text: 'Fasting the Day of Arafah expiates the sins of the previous year and the coming year.', ref: 'm1162a' },
      { text: 'There is no day on which Allah frees more of His servants from the Fire than the Day of Arafah.', ref: 'm1348' },
      { text: '"This day I have perfected your religion for you" was revealed on the Day of Arafah, during the Farewell Hajj.', ref: 'b45' },
      { text: 'It falls in the first ten days of Dhu al-Hijjah, of which the Prophet ﷺ said no good deeds are better than those done in these days.', ref: 'b969' },
    ],
    practices: [
      'Fasting, for those not performing Hajj.',
      'Dua and dhikr through the day, especially in the afternoon before Maghrib.',
      'Takbir-e-Tashreeq begins after Fajr on 9 Dhu al-Hijjah and is said after every fard prayer until Asr on the 13th (the Hanafi practice in Pakistan).',
    ],
    refs: ['m1162a', 'm1348', 'b45', 'q5:3', 'b969', 'q22:27', 'ruet'],
    faq: (f) => [
      dateFaq(f, `When is the Day of Arafah ${f.year} in Pakistan?`),
      { q: 'Why is fasting on the Day of Arafah important?', a: 'The Prophet ﷺ said fasting on the Day of Arafah expiates the sins of the previous year and the coming year (Sahih Muslim 1162). It is recommended for everyone not performing Hajj.' },
      { q: 'Should Pakistanis fast with Saudi Arabia or on Pakistan\'s 9 Dhu al-Hijjah?', a: 'Scholars differ. Most scholars in Pakistan advise fasting on Pakistan\'s own 9 Dhu al-Hijjah, as announced by the Ruet-e-Hilal Committee; others advise the day pilgrims stand at Arafat. Follow the scholar you trust.' },
      { q: 'When does Takbir-e-Tashreeq start?', a: 'In the Hanafi school it starts after Fajr on 9 Dhu al-Hijjah and is said once after each fard prayer until Asr on 13 Dhu al-Hijjah.' },
    ],
  },
  {
    id: 'eid-ul-adha', slug: 'eid-ul-adha', name: 'Eid ul-Adha', search: 'Eid ul Adha',
    aka: 'Bakra Eid, Eid ul-Azha, Barri Eid, Eid al-Adha',
    titleTail: 'Bakra Eid Countdown',
    label: 'Eid ul-Adha begins in', live: 'Eid Mubarak! Today is Eid ul-Adha', passed: "This year's Eid ul-Adha has passed",
    holiday: 'Federal public holidays, notified by the Cabinet Division after moon sighting: three days in 2026.',
    intro: [
      'Eid ul-Adha, the festival of sacrifice, falls on 10 Dhu al-Hijjah, the day after Arafah, while pilgrims complete the Hajj. In Pakistan it is called Bakra Eid, Barri Eid or Eid ul-Azha. After the Eid prayer, families sacrifice a goat, sheep, cow or camel and share the meat with relatives and the poor.',
      'It honours the obedience of Prophet Ibrahim (peace be upon him), who was ready to sacrifice his son at Allah\'s command, and the ransom Allah provided. The days of sacrifice are the 10th, 11th and 12th of Dhu al-Hijjah.',
    ],
    importance: [
      { text: 'Surah al-Saffat tells of Ibrahim\'s dream, his son\'s acceptance, and how Allah ransomed him with a great sacrifice.', ref: 'q37:102' },
      { text: 'Neither the meat nor the blood of the sacrifice reaches Allah; what reaches Him is your piety.', ref: 'q22:36' },
      { text: 'Pilgrims and others mention Allah\'s name over the animals on the appointed days, eat from them and feed the poor.', ref: 'q22:27' },
      { text: 'The Prophet ﷺ sacrificed two horned rams with his own hand, saying Allah\'s name and the takbir.', ref: 'b5565' },
    ],
    practices: [
      'The Eid prayer in congregation in the morning; the sacrifice is made only after the prayer.',
      'Qurbani from the 10th to the sunset of the 12th of Dhu al-Hijjah. In the Hanafi school, followed by most Pakistanis, it is wajib for every adult Muslim who owns the nisab.',
      'The meat is commonly divided into three parts: for the family, for relatives and friends, and for the poor.',
      'Many families give the hides to charities and madrasas, and keep streets clean during the three days.',
    ],
    refs: ['q37:102', 'q22:36', 'q22:27', 'b5565', 'ad1134', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is Eid ul-Adha ${f.year} in Pakistan?`),
      { q: 'How many Bakra Eid holidays are there in Pakistan?', a: 'The Cabinet Division notifies the Eid ul-Adha holidays once the Dhu al-Hijjah moon is sighted. In 2026 there were three days (26 to 28 May).' },
      { q: 'Who has to give qurbani?', a: 'In the Hanafi school, every adult, sane Muslim who owns the nisab (the minimum wealth for zakat) during the days of sacrifice must offer qurbani. Other schools hold it to be a strong Sunnah.' },
      { q: 'Until when can qurbani be done?', a: 'From after the Eid prayer on 10 Dhu al-Hijjah until sunset on the 12th.' },
    ],
  },
  {
    id: 'islamic-new-year', slug: 'islamic-new-year', name: 'Islamic New Year', search: 'Islamic New Year',
    aka: '1 Muharram, the Hijri New Year',
    titleTail: '1 Muharram Countdown',
    label: 'The new Hijri year begins in', live: 'Today is 1 Muharram, the Islamic New Year', passed: 'This Islamic New Year has passed',
    holiday: 'Not a public or optional holiday. The 9th and 10th of Muharram (Ashura) are public holidays.',
    intro: [
      'The Islamic New Year begins on 1 Muharram, the first month of the Hijri calendar. The calendar counts its years from the Hijrah, the Prophet\'s ﷺ migration from Makkah to Madinah in 622 CE, which is why years are written with AH, after the Hijrah.',
      'Muharram is one of the four sacred months. In Pakistan the new year is marked quietly. For many, the first ten days of Muharram are a time of remembrance leading up to Ashura and the martyrdom of Imam Husain (may Allah be pleased with him) at Karbala.',
    ],
    importance: [
      { text: 'There are twelve months with Allah, four of them sacred.', ref: 'q9:36' },
      { text: 'The Prophet ﷺ named the sacred months: Dhu al-Qa\'dah, Dhu al-Hijjah and Muharram in a row, and Rajab.', ref: 'b3197' },
      { text: 'The Companions dated the calendar from the Prophet\'s ﷺ arrival in Madinah, rather than from his birth, his mission or his death.', ref: 'b3934' },
      { text: 'The best fasting after Ramadan is in Allah\'s month, Muharram.', ref: 'm1163' },
    ],
    practices: [
      'There are no special rituals for 1 Muharram. Many people make dua for the year ahead and reflect on the Hijrah.',
      'Voluntary fasting during Muharram, especially on the 9th and 10th.',
      'Shia communities begin majalis, gatherings of mourning for Imam Husain, from the first of the month.',
    ],
    refs: ['q9:36', 'b3197', 'b3934', 'm1163', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is the Islamic New Year ${f.year} in Pakistan?`),
      { q: 'Which Hijri year begins?', a: `1 Muharram ${f.hijriYear} AH begins the year ${f.hijriYear}, counted from the Hijrah in 622 CE.` },
      { q: 'Is 1 Muharram a public holiday in Pakistan?', a: 'No. The public holidays in Muharram are the 9th and 10th (Ashura).' },
      { q: 'Why does the Islamic calendar start with the Hijrah?', a: 'The Companions chose the Prophet\'s ﷺ migration to Madinah as the start of the calendar, the moment the Muslim community was first established (Sahih al-Bukhari 3934).' },
    ],
  },
  {
    id: 'ashura', slug: 'ashura', name: 'Ashura', search: 'Ashura',
    aka: 'Youm-e-Ashur, Ashoora, the 10th of Muharram',
    titleTail: '9th & 10th Muharram Countdown',
    label: 'Ashura (10 Muharram) begins in', live: 'Today is Ashura, the 10th of Muharram', passed: "This year's Ashura has passed",
    holiday: 'The 9th and 10th of Muharram are federal public holidays (two days).',
    intro: [
      'Ashura is the 10th of Muharram. In Pakistan the 9th and 10th of Muharram are public holidays. Shia Muslims hold majalis and processions to mourn the martyrdom of Imam Husain ibn Ali (may Allah be pleased with him), the Prophet\'s ﷺ grandson, who was killed with his family and companions at Karbala in 61 AH. Muslims of every school remember the sacrifice of the Prophet\'s family on this day.',
      'The day was honoured before Karbala too. The Prophet ﷺ fasted on Ashura and encouraged Muslims to fast it, as the day Allah saved Musa (peace be upon him) and the Children of Israel from Pharaoh.',
    ],
    importance: [
      { text: 'When the Prophet ﷺ came to Madinah he found the Jews fasting on Ashura, the day Allah saved Musa. He said Muslims have more right to Musa, fasted it and told the Muslims to fast it.', ref: 'b2004' },
      { text: 'Fasting on Ashura expiates the sins of the previous year.', ref: 'm1162a' },
      { text: 'He said that if he lived to the next year he would also fast the ninth, so Muslims fast the 9th and 10th, or the 10th and 11th.', ref: 'm1134' },
      { text: 'The best fasting after Ramadan is in Allah\'s month, Muharram.', ref: 'm1163' },
    ],
    practices: [
      'Fasting on the 9th and 10th of Muharram.',
      'Remembering Imam Husain and the people of Karbala: Shia majalis and processions, and sermons on their sacrifice in mosques of every school.',
      'Sabeels (free water and sherbet stalls) and food distribution along procession routes.',
      'In major cities, roads along procession routes close and mobile service may be suspended for security on the 9th and 10th.',
    ],
    refs: ['b2004', 'm1162a', 'm1134', 'm1163', 'q9:36', 'ruet', 'holidays'],
    faq: (f) => [
      { q: `When is Ashura ${f.year} in Pakistan?`, a: `Ashura (10 Muharram ${f.hijriYear}) is ${f.announced ? '' : 'expected '}on ${f.when}${f.extra.ninth ? `, with the 9th of Muharram on ${f.extra.ninth}` : ''}${f.alt ? `. If the moon is sighted a day earlier, Ashura falls on ${f.alt}` : ''}. Pakistan's Central Ruet-e-Hilal Committee confirms the dates.` },
      { q: 'Why do Muslims fast on Ashura?', a: 'The Prophet ﷺ fasted it as the day Allah saved Musa and his people from Pharaoh (Sahih al-Bukhari 2004), and said fasting it expiates the sins of the previous year (Sahih Muslim 1162).' },
      { q: 'Which days should I fast in Muharram?', a: 'The 9th and 10th of Muharram, following the Prophet\'s ﷺ wish to fast the ninth as well (Sahih Muslim 1134). Fasting the 10th and 11th is also practised.' },
      { q: 'Why are the 9th and 10th of Muharram holidays in Pakistan?', a: 'They are the days of Ashura observances, including the mourning majalis and processions for Imam Husain, so the federal government gives two public holidays.' },
    ],
  },
  {
    id: 'eid-milad-un-nabi', slug: 'eid-milad-un-nabi', name: 'Eid Milad-un-Nabi', search: '12 Rabi ul Awal',
    aka: "12 Rabi' al-Awwal, Mawlid an-Nabi, Milad Sharif",
    titleTail: 'Eid Milad un Nabi Countdown',
    label: '12 Rabi\' al-Awwal begins in', live: 'Today is 12 Rabi\' al-Awwal, Eid Milad-un-Nabi', passed: "This year's 12 Rabi' al-Awwal has passed",
    holiday: 'A federal public holiday.',
    intro: [
      'Eid Milad-un-Nabi marks the birth of the Prophet Muhammad ﷺ. In Pakistan it is observed on 12 Rabi\' al-Awwal and is a public holiday. Streets and mosques are lit up, naat and durood gatherings are held, and many cities have processions and seerah conferences.',
      'The Prophet ﷺ was born in Makkah in the Year of the Elephant, around 570 CE. He said himself that he was born on a Monday. Historians give different dates in Rabi\' al-Awwal; the 12th is the one most widely followed in Pakistan, and many Shia Muslims mark the 17th.',
    ],
    importance: [
      { text: 'Asked about fasting on Mondays, the Prophet ﷺ said: that is the day I was born, and the day revelation first came to me.', ref: 'm1162b' },
      { text: 'Allah sent him as a mercy to all the worlds.', ref: 'q21:107' },
      { text: 'Allah and His angels send blessings on the Prophet; believers are told to send blessings on him too.', ref: 'q33:56' },
    ],
    practices: [
      'Sending durood and salam, and gatherings of naat and seerah.',
      'Lighting homes, mosques and streets, and processions in many cities.',
      'Distributing food (niaz) and helping the poor.',
      'Fasting on Mondays, the Sunnah the Prophet ﷺ linked to his birth.',
    ],
    note: {
      title: 'Different scholarly views',
      text: 'Barelvi scholars and many Sufi orders encourage celebrating the Mawlid as an expression of love for the Prophet ﷺ. Many Deobandi and Ahl-e-Hadith scholars hold that marking the day with special rituals is not established, while encouraging study of the seerah and durood throughout the year. All agree on loving the Prophet ﷺ and following his Sunnah.',
    },
    refs: ['m1162b', 'q21:107', 'q33:56', 'ruet', 'holidays'],
    faq: (f) => [
      dateFaq(f, `When is 12 Rabi ul Awal ${f.year} in Pakistan?`),
      { q: 'Is 12 Rabi ul Awal a public holiday in Pakistan?', a: 'Yes. Eid Milad-un-Nabi is a federal public holiday, notified by the Cabinet Division once the date is confirmed by moon sighting.' },
      { q: 'On which day was the Prophet ﷺ born?', a: 'On a Monday, as he said himself (Sahih Muslim 1162b). Historians give different dates in Rabi\' al-Awwal; Pakistan observes the 12th.' },
      { q: 'Why is Eid Milad-un-Nabi celebrated?', a: 'To remember the birth of the Prophet Muhammad ﷺ, sent as a mercy to the worlds, through durood, naat, seerah and charity.' },
    ],
  },
];

export const eventContentBySlug = new Map(EVENT_CONTENT.map((e) => [e.slug, e]));
export const eventContentById = new Map(EVENT_CONTENT.map((e) => [e.id, e]));
