// The site's own reference library: every hadith and Quran passage cited anywhere on Alif Meem has a page
// here (/hadith/<id>, /ayat/<id>), so citations link inside the site instead of to other websites.
// Hadith: the Arabic text (public-domain classical text, as printed by sunnah.com) is loaded from
// data/hadith.json; the English is Alif Meem's own rendering of the meaning, not a published translation.
// Quran: Arabic (Tanzil Uthmani) and English (Pickthall, public domain) come from the database.
import { readFileSync } from 'node:fs';

export type Collection = 'bukhari' | 'muslim' | 'abudawud' | 'tirmidhi' | 'ibnmajah';
export const COLLECTIONS: Record<Collection, string> = {
  bukhari: 'Sahih al-Bukhari', muslim: 'Sahih Muslim', abudawud: 'Sunan Abi Dawud', tirmidhi: "Jami' at-Tirmidhi", ibnmajah: 'Sunan Ibn Majah',
};

export type Hadith = {
  id: string; collection: Collection; number: string;
  title: string; category: string; narrator: string;
  en: string; lesson: string; grade: string; part?: 'part' | 'summary';
};
export type HadithSource = { key: string; label: string; in_book: string; book_en: string; chapter_en: string; narrator_en: string; arabic: string; grade: string };
export type Ayat = { id: string; surah: number; from: number; to: number; title: string; category: string; about: string };

export const HADITH_CATEGORIES: [string, string][] = [
  ['ramadan', 'Ramadan, Laylat al-Qadr and Eid ul-Fitr'],
  ['fasting', 'Voluntary fasting: Ashura, Arafah and Sha\'ban'],
  ['hajj', 'Dhu al-Hijjah, Hajj and Eid ul-Adha'],
  ['calendar', 'Sacred months and the Hijri calendar'],
  ['prayer', 'Prayer, the mosque and the Mi\'raj'],
  ['prophet', 'The Prophet ﷺ'],
  ['duas', 'Daily duas'],
];
export const AYAT_CATEGORIES: [string, string][] = [
  ['ramadan', 'Ramadan and Laylat al-Qadr'],
  ['hajj', 'Hajj, Arafah and the sacrifice'],
  ['calendar', 'The sacred months'],
  ['miraj', "Isra and Mi'raj"],
  ['prophet', 'The Prophet ﷺ'],
  ['duas', 'Duas from the Quran'],
];

const H = (collection: Collection, number: string, category: string, title: string, narrator: string, grade: string, en: string, lesson: string, part?: Hadith['part']): Hadith =>
  ({ id: `${collection}-${number}`, collection, number, category, title, narrator, grade, en, lesson, part });

export const HADITH: Hadith[] = [
  // Ramadan, Laylat al-Qadr and Eid ul-Fitr
  H('bukhari', '1901', 'ramadan', 'Laylat al-Qadr and fasting Ramadan with faith', "Abu Hurayrah", 'Sahih',
    "The Prophet ﷺ said: \"Whoever stands in prayer on Laylat al-Qadr out of faith and hoping for its reward, his past sins are forgiven. And whoever fasts Ramadan out of faith and hoping for its reward, his past sins are forgiven.\"",
    'Worship on Laylat al-Qadr and the fast of Ramadan, done sincerely, wipe away past sins.'),
  H('bukhari', '2017', 'ramadan', 'Seek Laylat al-Qadr in the odd nights', "'A'ishah", 'Sahih',
    'The Messenger of Allah ﷺ said: "Look for Laylat al-Qadr in the odd nights of the last ten nights of Ramadan."',
    'Laylat al-Qadr is sought in the 21st, 23rd, 25th, 27th and 29th nights.'),
  H('ibnmajah', '3850', 'ramadan', 'The dua for Laylat al-Qadr', "'A'ishah", 'Sahih (Darussalam)',
    "I said: \"O Messenger of Allah, if I find Laylat al-Qadr, what should I say?\" He said: \"Say: Allahumma innaka 'afuwwun tuhibbul 'afwa fa'fu 'anni. O Allah, You are the One who pardons and You love to pardon, so pardon me.\"",
    'The dua most associated with Laylat al-Qadr asks Allah for pardon.'),
  H('tirmidhi', '3513', 'ramadan', 'The dua for Laylat al-Qadr (with karimun)', "'A'ishah", 'Sahih (Darussalam)',
    "I said: \"O Messenger of Allah, if I know which night is Laylat al-Qadr, what should I say in it?\" He said: \"Say: Allahumma innaka 'afuwwun karimun tuhibbul 'afwa fa'fu 'anni. O Allah, You are the One who pardons, the Most Generous; You love to pardon, so pardon me.\"",
    "At-Tirmidhi's wording of the Laylat al-Qadr dua adds karimun, the Most Generous."),
  H('abudawud', '2357', 'ramadan', 'The dua at Iftar', "'Abdullah ibn 'Umar", 'Hasan (Al-Albani)',
    "When the Messenger of Allah ﷺ broke his fast he would say: \"Dhahabaz-zama'u wabtallatil-'uruqu wa thabatal-ajru in sha' Allah. The thirst is gone, the veins are moistened, and the reward is confirmed, if Allah wills.\"",
    'The words the Prophet ﷺ said when breaking his fast.'),
  H('bukhari', '1503', 'ramadan', 'Zakat al-Fitr is obligatory', "'Abdullah ibn 'Umar", 'Sahih',
    'The Messenger of Allah ﷺ made Zakat al-Fitr obligatory: one sa\' of dates or one sa\' of barley on every Muslim, slave or free, male or female, young or old. He ordered that it be given before the people go out to the prayer.',
    'Fitrana is due for every member of the family and is paid before the Eid prayer.'),
  H('bukhari', '953', 'ramadan', 'Eating dates before the Eid ul-Fitr prayer', 'Anas ibn Malik', 'Sahih',
    'The Messenger of Allah ﷺ would not go out on the morning of Eid al-Fitr until he had eaten some dates, and he ate an odd number of them.',
    'It is Sunnah to eat something, preferably dates, before leaving for the Eid ul-Fitr prayer.'),
  H('abudawud', '1134', 'ramadan', 'Two days of Eid in place of the old festivals', 'Anas ibn Malik', 'Sahih (Al-Albani)',
    'The Messenger of Allah ﷺ came to Madinah, where the people had two days on which they played. He asked: "What are these two days?" They said: "We used to play on them before Islam." He said: "Allah has given you two better days in their place: the day of al-Adha and the day of al-Fitr."',
    'Eid ul-Adha and Eid ul-Fitr are the two festivals Allah gave the Muslims.'),
  // Voluntary fasting
  H('bukhari', '2004', 'fasting', 'Why the Prophet ﷺ fasted on Ashura', "'Abdullah ibn 'Abbas", 'Sahih',
    'The Prophet ﷺ came to Madinah and saw the Jews fasting on the day of Ashura. He asked: "What is this?" They said: "This is a good day, the day Allah saved the Children of Israel from their enemy, so Musa fasted on it." He said: "I have more right to Musa than you." So he fasted it and told the people to fast it.',
    'Ashura is the day Allah saved Musa (peace be upon him), and fasting it is Sunnah.'),
  H('muslim', '1162a', 'fasting', 'The reward for fasting Arafah and Ashura', 'Abu Qatadah al-Ansari', 'Sahih',
    'The Prophet ﷺ was asked about fasting the Day of Arafah. He said: "I hope from Allah that it expiates the year before it and the year after it." He was asked about fasting the day of Ashura and said: "I hope from Allah that it expiates the year before it."',
    'Fasting the Day of Arafah expiates two years; fasting Ashura expiates one.', 'part'),
  H('muslim', '1134b', 'fasting', 'Fasting the ninth of Muharram', "'Abdullah ibn 'Abbas", 'Sahih',
    'The Messenger of Allah ﷺ said: "If I live until next year, I will certainly fast the ninth."',
    'Muslims fast the 9th of Muharram together with the 10th.'),
  H('muslim', '1163a', 'fasting', 'The best fasting after Ramadan', 'Abu Hurayrah', 'Sahih',
    'The Messenger of Allah ﷺ said: "The best fasting after Ramadan is in Allah\'s month, Muharram. And the best prayer after the obligatory prayer is the prayer at night."',
    'Voluntary fasting in Muharram is the most virtuous after Ramadan.'),
  H('bukhari', '1969', 'fasting', "The Prophet's ﷺ fasting in Sha'ban", "'A'ishah", 'Sahih',
    'The Messenger of Allah ﷺ would fast until we said he would never stop fasting, and leave fasting until we said he would never fast. I never saw him fast a complete month except Ramadan, and I never saw him fast more in any month than in Sha\'ban.',
    "Fasting in Sha'ban is a confirmed Sunnah."),
  H('ibnmajah', '1390', 'fasting', "Forgiveness on the night of mid-Sha'ban", "Abu Musa al-Ash'ari", "Da'if (Darussalam)",
    'The Messenger of Allah ﷺ said: "Allah looks down on the night of the middle of Sha\'ban and forgives all His creation, except one who associates partners with Him and one who harbours enmity."',
    'The main hadith cited for Shab-e-Barat. Darussalam grades this chain weak; other scholars accept the hadith through its several chains.'),
  H('ibnmajah', '1388', 'fasting', "Praying the night and fasting the day of mid-Sha'ban", "'Ali ibn Abi Talib", "Maudu', fabricated (Darussalam)",
    'Attributed to the Prophet ﷺ: "When it is the night of the middle of Sha\'ban, spend its night in prayer and fast its day, for Allah descends to the lowest heaven at sunset and says: Is there anyone asking forgiveness, that I may forgive him? Anyone asking for provision, that I may provide for him? Anyone afflicted, that I may relieve him? Until dawn breaks."',
    'Graded fabricated: it should not be relied on to make the 15th of Sha\'ban a special fast.'),
  // Dhu al-Hijjah, Hajj and Eid ul-Adha
  H('muslim', '1348', 'hajj', 'No day frees more people from the Fire than Arafah', "'A'ishah", 'Sahih',
    'The Messenger of Allah ﷺ said: "There is no day on which Allah sets free more of His servants from the Fire than the Day of Arafah. He draws near, then speaks proudly of them to the angels and says: What do these people want?"',
    'The Day of Arafah is the greatest day for forgiveness.'),
  H('bukhari', '45', 'hajj', '"This day I have perfected your religion" was revealed at Arafah', "'Umar ibn al-Khattab", 'Sahih',
    'A Jewish man said to \'Umar: "O Commander of the Faithful, there is a verse in your Book which, had it been revealed to us Jews, we would have made that day a festival." \'Umar asked which verse. He said: "This day I have perfected your religion for you, completed My favour upon you and chosen Islam as your religion." \'Umar said: "We know that day and the place where it was revealed to the Prophet ﷺ: he was standing at Arafah, on a Friday."',
    'Quran 5:3 came down on the Day of Arafah during the Farewell Hajj.'),
  H('bukhari', '969', 'hajj', 'The best days for good deeds', "'Abdullah ibn 'Abbas", 'Sahih',
    'The Prophet ﷺ said: "No good deeds done on other days are better than those done on these days." They asked: "Not even jihad?" He said: "Not even jihad, except a man who goes out risking his life and his wealth and comes back with nothing."',
    'Scholars explain "these days" as the first ten days of Dhu al-Hijjah.'),
  H('bukhari', '5565', 'hajj', 'The Prophet ﷺ sacrificed two rams', 'Anas ibn Malik', 'Sahih',
    'The Prophet ﷺ sacrificed two horned rams, black and white. I saw him place his foot on their sides; he said Bismillah and Allahu akbar, and slaughtered them with his own hand.',
    'Qurbani is offered after saying Bismillah and the takbir, ideally by one\'s own hand.'),
  // Sacred months and the calendar
  H('bukhari', '3197', 'calendar', 'The four sacred months', 'Abu Bakrah', 'Sahih',
    'The Prophet ﷺ said: "Time has come back round to how it was on the day Allah created the heavens and the earth. The year is twelve months, four of them sacred: three in a row, Dhu al-Qa\'dah, Dhu al-Hijjah and Muharram, and the Rajab of Mudar, which comes between Jumada and Sha\'ban."',
    'Dhu al-Qa\'dah, Dhu al-Hijjah, Muharram and Rajab are the sacred months.', 'part'),
  H('bukhari', '3934', 'calendar', 'Why the Hijri calendar starts with the Hijrah', "Sahl ibn Sa'd", 'Sahih',
    'They did not count the years from the Prophet\'s ﷺ mission, nor from his death. They counted them from his arrival in Madinah.',
    'The Companions dated the Islamic calendar from the Hijrah to Madinah.'),
  // Prayer, the mosque and the Mi'raj
  H('bukhari', '349', 'prayer', "The Mi'raj and the gift of five prayers", 'Abu Dharr al-Ghifari', 'Sahih',
    'In a long narration of the Mi\'raj, the Prophet ﷺ described how his chest was opened and filled with wisdom and faith, and how he was taken up through the heavens, meeting the prophets. Allah ordained fifty prayers for his community. On Musa\'s advice he went back again and again to ask for less, until they were made five, and Allah said: "They are five, and they are fifty. My word does not change."',
    'The five daily prayers were given on the night of the Mi\'raj and carry the reward of fifty.', 'summary'),
  H('muslim', '713a', 'prayer', 'The duas for entering and leaving the mosque', "Abu Humayd or Abu Usayd", 'Sahih',
    'The Messenger of Allah ﷺ said: "When one of you enters the mosque, let him say: Allahummaftah li abwaba rahmatik, O Allah, open for me the gates of Your mercy. And when he leaves, let him say: Allahumma inni as\'aluka min fadlik, O Allah, I ask You of Your bounty."',
    'The duas taught for entering and leaving the mosque.'),
  H('bukhari', '614', 'prayer', 'The dua after the adhan', "Jabir ibn 'Abdullah", 'Sahih',
    'The Messenger of Allah ﷺ said: "Whoever says on hearing the call to prayer: Allahumma rabba hadhihid-da\'watit-tammah, was-salatil-qa\'imah, ati Muhammadanil-wasilata wal-fadilah, wab\'athhu maqamam mahmudanil-ladhi wa\'adtah, O Allah, Lord of this perfect call and of the prayer about to begin, grant Muhammad the wasilah and the excellence, and raise him to the praised station You promised him, my intercession is his on the Day of Resurrection."',
    'Saying this dua after the adhan earns the Prophet\'s ﷺ intercession.'),
  // The Prophet ﷺ
  H('muslim', '1162b', 'prophet', 'Monday, the day the Prophet ﷺ was born', 'Abu Qatadah al-Ansari', 'Sahih',
    'The Messenger of Allah ﷺ was asked about fasting on Monday. He said: "That is the day I was born, and the day revelation came to me." He also said that fasting the Day of Arafah expiates the year before and the year after, and fasting Ashura expiates the year before.',
    'The Prophet ﷺ was born on a Monday, and fasting on Mondays is Sunnah.', 'part'),
  // Daily duas
  H('abudawud', '3767', 'duas', 'Saying Bismillah before eating', "'A'ishah", 'Sahih (Al-Albani)',
    'The Messenger of Allah ﷺ said: "When one of you eats, let him mention the name of Allah. If he forgets to mention it at the start, let him say: Bismillahi awwalahu wa akhirahu, In the name of Allah, at its beginning and its end."',
    'If Bismillah is forgotten at the start of a meal, it can be said in the middle.'),
  H('tirmidhi', '1858', 'duas', 'If you forget Bismillah at the start of a meal', "'A'ishah", 'Sahih (Darussalam)',
    'The Messenger of Allah ﷺ said: "When one of you eats, let him mention the name of Allah. If he forgets to mention it at the start, let him say: Bismillahi fi awwalihi wa akhirihi, In the name of Allah, at its beginning and at its end."',
    "At-Tirmidhi's wording of the dua for a forgotten Bismillah: Bismillahi fi awwalihi wa akhirihi."),
  H('abudawud', '4023', 'duas', 'Praising Allah after eating', "Mu'adh ibn Anas", 'Hasan, except the addition about later sins (Al-Albani)',
    'The Messenger of Allah ﷺ said: "Whoever eats food and then says: Alhamdu lillahil-ladhi at\'amani hadhat-ta\'ama wa razaqanihi min ghayri hawlin minni wa la quwwah, Praise be to Allah who fed me this food and provided it for me without any power or strength on my part, his past sins are forgiven." The same narration teaches a similar dua for putting on new clothes.',
    "Thanking Allah after a meal brings forgiveness. Al-Albani graded it hasan, except for a phrase in Abu Dawud's wording that adds later sins.", 'part'),
  H('tirmidhi', '3458', 'duas', 'The dua after eating', "Mu'adh ibn Anas", 'Hasan (Darussalam)',
    'The Messenger of Allah ﷺ said: "Whoever eats food and then says: Alhamdu lillahil-ladhi at\'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah, Praise be to Allah who fed me this and provided it for me without any power or strength on my part, his past sins are forgiven."',
    "At-Tirmidhi's narration of the dua after eating."),
  H('abudawud', '5095', 'duas', 'The dua for leaving home', 'Anas ibn Malik', 'Sahih (Al-Albani)',
    'The Prophet ﷺ said: "When a man leaves his house and says: Bismillahi tawakkaltu \'alallah, la hawla wa la quwwata illa billah, In the name of Allah, I place my trust in Allah, there is no power and no strength except with Allah, it is said to him: You are guided, you are taken care of, and you are protected. And the devil turns away from him."',
    'This dua on leaving home brings guidance and protection.'),
  H('tirmidhi', '3426', 'duas', 'Protection when leaving the house', 'Anas ibn Malik', "Da'if (Darussalam)",
    'The Messenger of Allah ﷺ said: "Whoever says when he leaves his house: Bismillahi tawakkaltu \'alallah, la hawla wa la quwwata illa billah, it is said to him: You are taken care of and you are protected, and the devil moves away from him."',
    "At-Tirmidhi's chain for this dua is graded weak; the same dua is soundly narrated in Sunan Abi Dawud 5095."),
  H('bukhari', '6312', 'duas', 'The duas before sleeping and on waking', 'Hudhayfah ibn al-Yaman', 'Sahih',
    'When the Prophet ﷺ went to bed he would say: "Bismika amutu wa ahya, In Your name I die and I live." And when he woke he would say: "Alhamdu lillahil-ladhi ahyana ba\'da ma amatana wa ilayhin-nushur, Praise be to Allah who gave us life after He caused us to die, and to Him is the return."',
    'The words the Prophet ﷺ said when lying down to sleep and when he woke.'),
  H('bukhari', '6324', 'duas', 'Before sleeping and after waking', 'Hudhayfah ibn al-Yaman', 'Sahih',
    'When the Prophet ﷺ lay down to sleep he would say: "Bismika Allahumma amutu wa ahya, In Your name, O Allah, I die and I live." And when he got up he would say: "Alhamdu lillahil-ladhi ahyana ba\'da ma amatana wa ilayhin-nushur, Praise be to Allah who gave us life after He caused us to die, and to Him is the return."',
    'The narration with the wording Bismika Allahumma amutu wa ahya.'),
  H('muslim', '1342', 'duas', 'The dua for travelling', "'Abdullah ibn 'Umar", 'Sahih',
    'When the Messenger of Allah ﷺ mounted his camel to set out on a journey, he said Allahu akbar three times, then: "Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun. Glory be to the One who has made this subservient to us, for we could never have done it ourselves, and to our Lord we will surely return." He then asked Allah for righteousness, piety and ease on the journey.',
    'The dua for setting out on a journey, from Quran 43:13–14 and the Sunnah.', 'part'),
  H('bukhari', '6306', 'duas', 'Sayyid al-Istighfar, the best way to ask forgiveness', "Shaddad ibn Aws", 'Sahih',
    'The Prophet ﷺ said the best way of asking forgiveness is to say: "Allahumma anta rabbi, la ilaha illa ant, khalaqtani wa ana \'abduk, wa ana \'ala \'ahdika wa wa\'dika mastata\'t, a\'udhu bika min sharri ma sana\'t, abu\'u laka bini\'matika \'alayya, wa abu\'u bidhanbi, faghfir li, fa innahu la yaghfirudh-dhunuba illa ant. O Allah, You are my Lord, there is no god but You. You created me and I am Your servant, and I keep my covenant and promise to You as far as I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins but You." Whoever says it during the day with firm belief and dies before evening will be among the people of Paradise, and whoever says it at night with firm belief and dies before morning will be among the people of Paradise.',
    'The most complete dua for asking Allah\'s forgiveness, for morning and evening.'),
];

export const AYAT: Ayat[] = [
  { id: '2-185', surah: 2, from: 185, to: 185, category: 'ramadan', title: 'Ramadan, the month of the Quran',
    about: 'The verse that makes fasting in Ramadan obligatory: it names Ramadan as the month the Quran was revealed, allows the sick and travellers to make up the days later, and ends by asking Muslims to complete the count and glorify Allah, which is the root of the Eid takbir.' },
  { id: '97-1-5', surah: 97, from: 1, to: 5, category: 'ramadan', title: 'Surah al-Qadr: the Night of Decree',
    about: 'The whole of Surah al-Qadr describes the night the Quran was sent down: better than a thousand months, with angels and the Spirit descending, and peace until dawn. Muslims seek it in the odd nights of the last ten of Ramadan.' },
  { id: '44-3-4', surah: 44, from: 3, to: 4, category: 'ramadan', title: 'A blessed night in which every matter is decided',
    about: 'Surah al-Dukhan speaks of a blessed night in which the Quran was revealed and every matter of wisdom is made distinct. Most commentators say this is Laylat al-Qadr in Ramadan; some have linked it to the night of mid-Sha\'ban.' },
  { id: '5-3', surah: 5, from: 3, to: 3, category: 'hajj', title: '"This day I have perfected your religion"',
    about: 'Part of a long verse on lawful and unlawful food, this passage was revealed on the Day of Arafah during the Farewell Hajj: Allah declares the religion perfected and Islam chosen for the believers.' },
  { id: '22-27-28', surah: 22, from: 27, to: 28, category: 'hajj', title: 'The call to Hajj and the appointed days',
    about: 'Ibrahim (peace be upon him) is told to proclaim the Hajj; people come on foot and on every lean camel, mention Allah\'s name on the appointed days over the livestock He provided, eat from it and feed the poor.' },
  { id: '22-36-37', surah: 22, from: 36, to: 37, category: 'hajj', title: 'What reaches Allah is your piety',
    about: 'The sacrificial animals are among the symbols of Allah. Their meat and blood do not reach Him; what reaches Him is the piety of those who offer them. These verses explain the spirit of qurbani on Eid ul-Adha.' },
  { id: '37-102-107', surah: 37, from: 102, to: 107, category: 'hajj', title: 'Ibrahim\'s dream and the great sacrifice',
    about: 'Ibrahim (peace be upon him) sees in a dream that he is sacrificing his son. The son accepts Allah\'s command, both submit, and Allah ransoms him with a great sacrifice. Eid ul-Adha commemorates this obedience.' },
  { id: '9-36', surah: 9, from: 36, to: 36, category: 'calendar', title: 'Twelve months, four of them sacred',
    about: 'With Allah the number of months is twelve, as ordained the day He created the heavens and the earth, and four of them are sacred. The Prophet ﷺ named them: Dhu al-Qa\'dah, Dhu al-Hijjah, Muharram and Rajab.' },
  { id: '17-1', surah: 17, from: 1, to: 1, category: 'miraj', title: 'The Night Journey to al-Masjid al-Aqsa',
    about: 'Surah al-Isra opens with the Night Journey: Allah took His servant by night from al-Masjid al-Haram in Makkah to al-Masjid al-Aqsa in Jerusalem, to show him some of His signs. Shab-e-Miraj commemorates this night.' },
  { id: '53-13-18', surah: 53, from: 13, to: 18, category: 'miraj', title: 'At the Lote Tree of the Utmost Boundary',
    about: 'Surah al-Najm describes what the Prophet ﷺ saw on the Mi\'raj at the Sidrat al-Muntaha, the Lote Tree of the Utmost Boundary, near the Garden of Abode; the commentators explain that he saw Jibril there in his true form.' },
  { id: '21-107', surah: 21, from: 107, to: 107, category: 'prophet', title: 'A mercy to all the worlds',
    about: 'Allah tells the Prophet ﷺ that He sent him only as a mercy for all the worlds. The verse is often recited on 12 Rabi\' al-Awwal and in gatherings about the seerah.' },
  { id: '33-56', surah: 33, from: 56, to: 56, category: 'prophet', title: 'Sending blessings on the Prophet ﷺ',
    about: 'Allah and His angels send blessings on the Prophet, and the believers are told to send blessings and peace on him too. This is the command behind durood and salam.' },
  { id: '43-13-14', surah: 43, from: 13, to: 14, category: 'duas', title: 'The dua for travelling',
    about: 'The words for mounting a ride: glory be to the One who made this subservient to us, for we could not have done it ourselves, and to our Lord we will return. The Prophet ﷺ said them at the start of every journey.' },
  { id: '2-201', surah: 2, from: 201, to: 201, category: 'duas', title: 'Rabbana atina fid-dunya hasanah',
    about: 'The dua for good in this world and the next, and protection from the Fire. It was among the duas the Prophet ﷺ made most often.' },
  { id: '3-8', surah: 3, from: 8, to: 8, category: 'duas', title: 'Do not let our hearts deviate',
    about: 'A dua of those firm in knowledge: do not let our hearts swerve after You have guided us, and grant us mercy from Yourself.' },
  { id: '7-23', surah: 7, from: 23, to: 23, category: 'duas', title: 'The dua of Adam and Hawwa',
    about: 'The words of repentance said by Adam and Hawwa (peace be upon them): our Lord, we have wronged ourselves; if You do not forgive us and have mercy on us, we will surely be among the losers.' },
  { id: '17-24', surah: 17, from: 24, to: 24, category: 'duas', title: 'The dua for parents',
    about: 'Lower to your parents the wing of humility out of mercy, and say: my Lord, have mercy on them as they raised me when I was small.' },
  { id: '20-114', surah: 20, from: 114, to: 114, category: 'duas', title: 'Rabbi zidni \'ilma: my Lord, increase me in knowledge',
    about: 'The verse closes with the dua the Prophet ﷺ was told to make: my Lord, increase me in knowledge.' },
  { id: '21-87', surah: 21, from: 87, to: 87, category: 'duas', title: 'Ayat-e-Karima: the dua of Yunus',
    about: 'Yunus (peace be upon him) called out from the darkness: there is no god but You, glory be to You, I have been among the wrongdoers. In Pakistan this is known as Ayat-e-Karima.' },
  { id: '25-74', surah: 25, from: 74, to: 74, category: 'duas', title: 'The dua for spouses and children',
    about: 'Our Lord, grant us in our spouses and children the comfort of our eyes, and make us leaders of the God-fearing.' },
];

// ---------------- lookups ----------------
export const hadithById = new Map(HADITH.map((h) => [h.id, h]));
export const ayatById = new Map(AYAT.map((a) => [a.id, a]));
export const hadithLabel = (h: Hadith) => `${COLLECTIONS[h.collection]} ${h.number}`;
export const ayatLabel = (a: Ayat) => `${a.surah}:${a.from}${a.to > a.from ? `–${a.to}` : ''}`;

let sources: Map<string, HadithSource> | null = null;
/** Arabic text and book details from data/hadith.json (key "bukhari:2004"). Missing file: pages still render. */
export function hadithSource(h: Hadith): HadithSource | null {
  if (!sources) {
    sources = new Map();
    try {
      const rows = JSON.parse(readFileSync('data/hadith.json', 'utf8')) as HadithSource[];
      for (const r of rows) sources.set(r.key, r);
    } catch { /* not built yet */ }
  }
  return sources.get(`${h.collection}:${h.number}`) ?? null;
}

const COLLECTION_NAMES: [RegExp, Collection][] = [
  [/^(?:sahih\s+)?(?:al-)?bukhari$/i, 'bukhari'], [/^(?:sahih\s+)?muslim$/i, 'muslim'],
  [/^(?:sunan\s+)?(?:abi|abu)\s+dawud$/i, 'abudawud'], [/^(?:jami'?\s+)?(?:at-|al-)?tirmidhi$/i, 'tirmidhi'], [/^(?:sunan\s+)?ibn\s+majah$/i, 'ibnmajah'],
];
/** Internal page for a hadith citation such as "Sahih Muslim 1162" (first variant) or "Tirmidhi 3513". */
export function hadithHref(collectionText: string, number: string): string | null {
  const c = COLLECTION_NAMES.find(([re]) => re.test(collectionText.trim()))?.[1];
  if (!c) return null;
  const exact = hadithById.get(`${c}-${number.toLowerCase()}`);
  if (exact) return `/hadith/${exact.id}`;
  const variant = HADITH.find((h) => h.collection === c && h.number.replace(/[a-z]$/, '') === number);
  return variant ? `/hadith/${variant.id}` : null;
}
/** Internal page for a Quran citation such as "2:185", "53:13–18" or "Quran 97:1". */
export function ayatHref(surah: number, ayah: number): string | null {
  const a = AYAT.find((x) => x.surah === surah && ayah >= x.from && ayah <= x.to);
  return a ? `/ayat/${a.id}` : null;
}

/** Splits text into plain parts and citations that have a page on this site. */
export const CITATION = /(Sahih al-Bukhari|Sahih Muslim|Sunan Abi Dawud|Abu Dawud|Jami' at-Tirmidhi|Tirmidhi|Sunan Ibn Majah|Ibn Majah|Bukhari|Muslim)\s+(\d+[a-z]?)|(?:Quran|Surah [A-Za-z' -]+?)\s+(\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?|\((\d{1,3}):(\d{1,3})(?:[–-](\d{1,3}))?\)/g;
export function splitCitations(text: string): (string | { text: string; href: string })[] {
  const out: (string | { text: string; href: string })[] = [];
  let last = 0;
  for (const m of text.matchAll(CITATION)) {
    const href = m[1] ? hadithHref(m[1], m[2]) : m[3] ? ayatHref(+m[3], +m[4]) : ayatHref(+m[6], +m[7]);
    if (!href) continue;
    out.push(text.slice(last, m.index));
    out.push({ text: m[0], href });
    last = m.index! + m[0].length;
  }
  out.push(text.slice(last));
  return out.filter((x) => x !== '');
}
