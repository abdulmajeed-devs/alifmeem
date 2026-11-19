// Duas shown on /duas. Quranic duas are read from the Quran tables (exact Tanzil text and
// Pickthall's translation). Hadith duas carry their Arabic, a transliteration, a plain
// English meaning written for this site, and the hadith reference.
export type Dua = {
  id: string;            // also the URL slug: /duas/<id>
  title: string;
  roman?: string;        // the Roman Urdu name people search for
  when: string;
  quran?: { surah: number; ayahs: number[] };
  ar?: string;
  translit?: string;
  meaning?: string;
  urdu?: string;         // Urdu translation (added in the writing phase, reviewed)
  url?: string;          // sunnah.com link for hadith duas (added when the grade is verified)
  grade?: string;        // grade as shown on sunnah.com
  notes?: string;        // wording differences, weak versions, practical notes
  faq?: { q: string; a: string }[];
  source: string;
};

export type DuaGroup = { id: string; title: string; duas: Dua[] };

export const DUA_GROUPS: DuaGroup[] = [
  {
    id: 'daily', title: 'Daily life',
    duas: [
      { id: 'before-eating', roman: 'Khana Khane Se Pehle Ki Dua', title: 'Before eating', when: 'Before starting a meal',
        ar: 'بِسْمِ اللَّهِ', translit: 'Bismillah', meaning: 'In the name of Allah.',
        source: 'Abu Dawud 3767; Tirmidhi 1858' },
      { id: 'after-eating', roman: 'Khana Khane Ke Baad Ki Dua', title: 'After eating', when: 'After finishing a meal',
        ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
        translit: "Alhamdu lillahil-ladhi at'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah",
        meaning: 'Praise be to Allah who fed me this and provided it for me without any power or strength of my own.',
        source: 'Abu Dawud 4023; Tirmidhi 3458' },
      { id: 'leaving-home', roman: 'Ghar Se Nikalne Ki Dua', title: 'Leaving home', when: 'When stepping out of the house',
        ar: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
        translit: "Bismillah, tawakkaltu 'alallah, wa la hawla wa la quwwata illa billah",
        meaning: 'In the name of Allah, I place my trust in Allah, and there is no power or strength except with Allah.',
        source: 'Abu Dawud 5095; Tirmidhi 3426' },
      { id: 'before-sleeping', roman: 'Sone Ki Dua', title: 'Before sleeping', when: 'When lying down to sleep',
        ar: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', translit: 'Bismika Allahumma amutu wa ahya',
        meaning: 'In Your name, O Allah, I die and I live.', source: 'Sahih al-Bukhari 6324' },
      { id: 'waking-up', roman: 'Neend Se Uthne Ki Dua', title: 'Waking up', when: 'On waking from sleep',
        ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
        translit: "Alhamdu lillahil-ladhi ahyana ba'da ma amatana wa ilayhin-nushur",
        meaning: 'Praise be to Allah who gave us life after He caused us to die, and to Him is the return.',
        source: 'Sahih al-Bukhari 6312' },
      { id: 'travelling', roman: 'Safar Ki Dua', title: 'Travelling', when: 'When setting off in a vehicle or on a journey',
        quran: { surah: 43, ayahs: [13, 14] }, source: 'Quran 43:13–14; Sahih Muslim 1342' },
    ],
  },
  {
    id: 'prayer', title: 'Mosque and prayer',
    duas: [
      { id: 'entering-mosque', roman: 'Masjid Mein Dakhil Hone Ki Dua', title: 'Entering the mosque', when: 'When entering the mosque',
        ar: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ', translit: 'Allahummaf-tah li abwaba rahmatik',
        meaning: 'O Allah, open for me the doors of Your mercy.', source: 'Sahih Muslim 713' },
      { id: 'leaving-mosque', roman: 'Masjid Se Nikalne Ki Dua', title: 'Leaving the mosque', when: 'When leaving the mosque',
        ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ', translit: 'Allahumma inni as-aluka min fadlik',
        meaning: 'O Allah, I ask You of Your bounty.', source: 'Sahih Muslim 713' },
      { id: 'after-adhan', roman: 'Azan Ke Baad Ki Dua', title: 'After the adhan', when: 'After hearing the call to prayer',
        ar: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
        translit: "Allahumma rabba hadhihid-da'watit-tammah, was-salatil-qa'imah, ati Muhammadanil-wasilata wal-fadilah, wab'athhu maqaman mahmudanil-ladhi wa'adtah",
        meaning: 'O Allah, Lord of this perfect call and of the prayer about to be established, grant Muhammad the station of intercession and excellence, and raise him to the praised position You promised him.',
        source: 'Sahih al-Bukhari 614' },
      { id: 'sayyid-al-istighfar', roman: 'Sayyidul Istighfar', title: 'Sayyid al-Istighfar (seeking forgiveness)', when: 'Morning and evening',
        ar: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
        translit: "Allahumma anta rabbi la ilaha illa ant, khalaqtani wa ana 'abduk, wa ana 'ala 'ahdika wa wa'dika mastata't, a'udhu bika min sharri ma sana't, abu'u laka bi ni'matika 'alayya, wa abu'u laka bi dhanbi faghfir li, fa innahu la yaghfirudh-dhunuba illa ant",
        meaning: 'O Allah, You are my Lord; there is no god but You. You created me and I am Your servant, and I keep Your covenant and promise as far as I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins but You.',
        source: 'Sahih al-Bukhari 6306' },
    ],
  },
  {
    id: 'ramadan', title: 'Ramadan',
    duas: [
      { id: 'iftar', roman: 'Roza Kholne Ki Dua', title: 'At Iftar', when: 'When breaking the fast',
        ar: 'ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ',
        translit: "Dhahabaz-zama'u wabtallatil-'uruqu wa thabatal-ajru in sha' Allah",
        meaning: 'The thirst is gone, the veins are moistened, and the reward is confirmed, if Allah wills.',
        source: 'Abu Dawud 2357' },
      { id: 'laylat-al-qadr', roman: 'Shab-e-Qadr Ki Dua', title: 'Laylat al-Qadr', when: 'In the last ten nights of Ramadan',
        ar: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', translit: "Allahumma innaka 'afuwwun tuhibbul-'afwa fa'fu 'anni",
        meaning: 'O Allah, You are Most Forgiving and You love to forgive, so forgive me.', source: 'Tirmidhi 3513; Ibn Majah 3850' },
    ],
  },
  {
    id: 'quran', title: 'Duas from the Quran',
    duas: [
      { id: 'rabbana-atina', roman: 'Rabbana Atina', title: 'Good in this world and the next', when: 'Any time; often in prayer', quran: { surah: 2, ayahs: [201] }, source: 'Quran 2:201' },
      { id: 'for-parents', roman: 'Walidain Ke Liye Dua (Rabbir Hamhuma)', title: 'For parents', when: 'Any time', quran: { surah: 17, ayahs: [24] }, source: 'Quran 17:24' },
      { id: 'for-knowledge', roman: 'Ilm Ki Dua (Rabbi Zidni Ilma)', title: 'For knowledge', when: 'Before study', quran: { surah: 20, ayahs: [114] }, source: 'Quran 20:114 (the dua is the closing words)' },
      { id: 'steadfast-heart', roman: 'Rabbana La Tuzigh Qulubana', title: 'A steadfast heart', when: 'Any time', quran: { surah: 3, ayahs: [8] }, source: 'Quran 3:8' },
      { id: 'family', roman: 'Rabbana Hab Lana', title: 'For spouse and children', when: 'Any time', quran: { surah: 25, ayahs: [74] }, source: 'Quran 25:74' },
      { id: 'repentance', roman: 'Rabbana Zalamna Anfusana', title: 'Repentance (Adam and Hawwa)', when: 'When seeking forgiveness', quran: { surah: 7, ayahs: [23] }, source: 'Quran 7:23' },
      { id: 'yunus', roman: 'Ayat-e-Karima (Dua-e-Yunus)', title: 'In distress (Prophet Yunus)', when: 'In hardship', quran: { surah: 21, ayahs: [87] }, source: 'Quran 21:87 (the dua is the closing words)' },
    ],
  },
];
