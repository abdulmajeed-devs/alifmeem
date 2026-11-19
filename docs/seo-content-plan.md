# SEO content plan

Based on [seo-competitor-research.md](seo-competitor-research.md) (19 Nov 2026).

**Decisions (user, 20 Nov 2026):**
- **Ramadan 1448:** default to Tue 9 Feb 2027 and mention that it may be Mon 8 Feb.
- **Fiqh Jafria:** add Sehri, Iftar and Maghrib times.
- **Urdu:** Urdu translation on dua pages; English everywhere else for now.
- **Writing:** Claude writes the long-form text in-session. This replaces the earlier Codex plan.

## Content rules (every page)

1. **Answer first.** The time, dua or ayahs the visitor searched for stay in the first screen. Content goes below the main answer, never above it.
2. **Page-specific or nothing.** Generated data (times, distances, day lengths) makes each city page unique. Shared explanations (rakats, how to pray) live once on a hub page; city pages show a short summary and link to it. No paragraph is copied across hundreds of pages.
3. **Sources for every religious claim:**
   - Every hadith carries its collection, number, grade (as shown on sunnah.com) and a link.
   - A popular claim that is weak or has no hadith basis is labelled as such, not left out silently.
   - Quran text is the Tanzil Uthmani text, verbatim. English is Pickthall's (public domain).
   - Urdu dua translations are written for this site. An Urdu speaker or scholar should review them before launch.
4. **Freshness:**
   - The year appears in titles where people search with it ("Ramadan 2027").
   - Seasonal blocks only show in season, or count down to the next season.
   - No stale dates anywhere.
5. **Honest accuracy:**
   - State the calculation method.
   - Say plainly where Pakistan's date depends on moon sighting.
   - Say where the mosque may differ.
6. **FAQ:**
   - 5–10 real questions per page type, visible on the page and in FAQPage markup.
   - Google currently shows FAQ rich results only for a few authoritative sites, so the main value is the on-page answers.
   - Don't pad FAQs for markup.

## A. City pages (854)

**New sections under the 30-day timetable, in order:**
1. **Fiqh Jafria times:**
   - Today's Jafria Sehri ends, Iftar/Maghrib and Isha, added to the Sehri & Iftar card and as a column in the Ramadan tables.
   - Method: Jafari / Leva Institute, Qum (Fajr 16°, Maghrib 4°, Isha 14° below the horizon), calculated locally and labelled.
2. **"{City} prayer times through the year":**
   - A 12-row table showing the 1st of each month: Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha.
   - Generated sentences: earliest and latest Fajr (with dates), earliest and latest Maghrib, longest and shortest day.
   - Computed for the current year from the engine.
3. **"{City} compared with nearby cities":** a table of the 5 nearest city pages with distance, direction, and today's Fajr and Maghrib difference, each linking to that city.
4. **"Ramadan 2027 in {City}":**
   - Expected first fast, first-day Sehri and Iftar (Hanafi and Jafria), longest fast and Eid.
   - Links to `/ramadan/{city}` and to the Sehri and Iftar duas.
5. **"Namaz in brief":** a compact rakat table (Fard, Sunnah, Witr) linking to the new `/namaz-guide`. Short, the same on every page by design.
6. **About prayer times in {City}:** the existing data paragraphs, with more wording variants and the new year facts.
7. **City write-up:**
   - Top 50 cities only, 150–250 words written by Claude.
   - Covers prayer life in the city: the well-known mosques and Eidgahs, and the local timing context.
   - Only facts that can be checked.
8. **FAQ:** grows to 8–10 questions, adding:
   - Today's fast length.
   - This month's earliest Fajr.
   - Jafria Maghrib.
   - Jumu'ah time.
   - Rakats.

**Words added:** about 400–700 words of data-driven content per city, plus 150–250 written words for the top 50.

## B. Homepage

- **Today strip:** today's Hijri date, the next Islamic event with days left, and the Ramadan countdown in days. All live and linked.
- **Explore section:** the five content pages as rows carrying live values:
  - next event
  - Ramadan countdown
  - today's Hijri date
  - popular surahs
  - popular duas

  No icon-card grid.
- **Popular surahs and Popular duas:** link lists (Yaseen, Rahman, Mulk, Kahf, Waqiah; Iftar, Sehri, travel, sleeping…).
- **About Alif Meem:** about 200 words on what makes the times accurate, every village covered, the method and the sources.
- **FAQ:** 6–8 questions.

**Total prose:** about 450–650 words; the page stays scannable.

## C. Surah pages (114)

**Facts box above the ayahs:**
- surah number and ayah count
- Meccan or Medinan
- para (juz) and rukus
- revelation order
- sajda ayahs
- reading time

Then a 100–200 word introduction.

**Below the ayahs:**
1. **Themes:** 3–7 themes, each with its ayah range, linking to the ayah anchors.
2. **Revelation context (shan-e-nuzool):** where and when, with the reports named.
3. **Virtues (fazilat):** each with collection, number, grade and a sunnah.com link. A separate "Often shared, but weak" note where it applies (for example Yaseen as "heart of the Quran", the Waqiah poverty hadith, Ar-Rahman as "bride of the Quran").
4. **When to recite:** only sourced practices (Mulk at night, Kahf on Friday, and so on).
5. **Key ayahs:** 2–4 ayahs with a one-line note each, linking to their anchors.
6. **FAQ:** 6–10 questions (ayahs, para, Meccan/Medinan, benefits, best time, authenticity of a named hadith).
7. **Related:** the Panj Surah block (Yaseen, Rahman, Waqiah, Mulk, Muzzammil), the previous and next surahs, and the same-juz surahs.

**Data:**
- Juz, ruku, page and sajda for each ayah: re-import the alquran.cloud fields we dropped.
- Revelation order: from Tanzil's metadata.
- Reading time: calculated from the ayah lengths.

**Content files:** `content/surahs/<slug>.json`, with fields for intro, themes, context, virtues, weak claims, when to recite, key ayahs and FAQ. The JSON structure means a virtue can't be saved without its source and grade.

**Order:**
- **Batch 1 (20 surahs):** Fatiha, Yaseen, Rahman, Mulk, Kahf, Waqiah, Muzzammil, Ikhlas, Falaq, Nas, Baqarah, Kawthar, Asr, Nasr, Kafirun, Duha, Sharh, Qadr, Fil, Quraish.
- **Later batches:** the remaining 94 surahs, in batches of about 10.

**Length:** 800–1,500 words of prose per surah (the long surahs at the top of that range).

**Later:** an Urdu Quran translation, only after the licence is checked (e.g. Jalandhari via Tanzil).

## D. Duas

**Structure:**
- `/duas` becomes a hub: categories, every dua listed with a one-line description.
- Each dua gets its own page at `/duas/<slug>`.
- Old `#anchor` links keep working by pointing to the new pages.

**Target:** about 40 duas: the current 19 plus around 20 frequently searched, each verified before it is added. Candidates:
- Dua-e-Qunoot
- Ayat al-Kursi (Quran 2:255)
- entering and leaving the toilet
- wearing new clothes
- for anxiety and grief
- for the sick
- for rain
- for a newly married couple
- seeking forgiveness (Astaghfirullah forms)
- Istikhara
- after the tashahhud
- for knowledge
- protection (morning and evening)
- the Sehri niyyah, with the honest note that this wording has no hadith basis
- the three Ashra duas, with an honest note on their source

**Each dua page has:**
1. Title and H1 with the English and Roman Urdu names, e.g. "Roza Kholne Ki Dua (Iftar Dua) – Arabic, Urdu and English".
2. Arabic, transliteration, Urdu translation (اردو ترجمہ), English meaning.
3. When to recite.
4. Source: collection and number, grade and sunnah.com link (or the Quran reference).
5. Short sourced context or virtue. A notes box where wording varies or a popular version is weak.
6. FAQ: 3–5 questions.
7. Related duas, and links to Sehri/Iftar times or the prayer times page where relevant.

**Urdu font:** a Nastaliq face loaded only on dua pages (Noto Nastaliq Urdu, Arabic subset). Check its size against the speed budget, and fall back to Naskh if it is too heavy.

**Length:** 250–500 words per dua page.

## E. Ramadan

**Date:**
- Ramadan 1448 defaults to Tue 9 Feb 2027 ("expected"), with "may begin Mon 8 Feb after moon sighting" in the text.
- Eid follows.
- The `RAMADAN_START` and `RAMADAN_EID` settings still override once Ruet-e-Hilal announces.

**Hub `/ramadan`, in order:**
1. Countdown.
2. "Ramadan 2027 at a glance": expected first fast, Eid, and the longest and shortest fast across the major cities.
3. Links to the city pages.
4. The Ashras: their dates, with an honest note on the source of the Ashra hadith and duas.
5. Laylat al-Qadr: the odd nights, that each night starts at Maghrib, and its dua.
6. Short sourced fasting guide: what breaks the fast, who is exempt, fidya and kaffarah basics (Hanafi, cited).
7. Taraweeh: a brief note.
8. Eid ul-Fitr and Fitrana: amounts only after the official announcement, citing the announcing body. Until then, explain who announces them.
9. FAQ: about 8 questions.

**City pages `/ramadan/<city>`:**
- **How many:** the top 100 cities first; all 854 later if Search Console shows demand.
- **Title:** "{City} Ramadan Calendar 2027 – Sehri & Iftar Time Table".
- **Table columns:** Roza number, date, Hijri, Sehri and Iftar (Hanafi), Sehri and Iftar (Jafria), fast length.
- **Table markings:** the Ashras marked, odd nights highlighted.
- **Also on the page:**
  - the countdown and first-day card
  - a print button with a print stylesheet (a clean A4 timetable)
  - 5–6 city FAQs
  - nearby cities' Ramadan links
  - links to the Sehri and Iftar duas
- **All year round:** the page shows next Ramadan's timetable and countdown. After Eid it rolls to the following year.

## F. New supporting page

- **`/namaz-guide`:** "How to pray namaz: times, rakats and steps". Covers:
  - each prayer's time window
  - a rakat table (Fard, Sunnah Mu'akkadah, Nafl, Witr)
  - Jumu'ah
  - nafl prayers (Tahajjud, Ishraq, Chasht)
  - forbidden times
  - sources

  City pages link here instead of repeating it.

## G. Shared technical work

- **Markup:** FAQPage on every page with a visible FAQ; BreadcrumbList everywhere; Article on surah and dua pages.
- **Sitemap:** add `/duas/*`, `/ramadan/*` and `/namaz-guide`.
- **Internal links:**
  - city ↔ Ramadan city
  - dua ↔ Ramadan
  - surah ↔ related surahs
  - homepage → hubs
- **Speed:**
  - Warm-up covers the new pages.
  - Yearly-table calculations are cached for each city and year.
  - Fonts load only on the pages that need them.

## Status

**Phase 1 is done (20 Nov 2026):**
- Ramadan default changed to 9 Feb 2027.
- Jafria times calibrated against Tribune's Fiqa e Jafri table.
- City pages: month-by-month table, nearby comparison, Ramadan preview, rakat summary, 12 FAQs; about 1,870 words on average.
- Homepage: Explore section, popular surahs and duas, About, 7 FAQs.
- Surah pages: facts box, data FAQ, sajda markers, Panj Surah and same-para links, and a validating content loader.
- Duas: 19 dua pages plus the hub.
- Ramadan: hub plus city pages (top 100 indexed), with a print layout.
- New `/namaz-guide` page.
- Sitemap: 1,104 URLs.

## Phases

| Phase | What | Writing |
|---|---|---|
| **1. Code and data** | Ramadan default date · Jafria engine and display · city data sections and FAQs · homepage hub blocks · surah facts box and content loader · per-dua routes and hub · per-city Ramadan pages and print CSS · markup, sitemap, links | Short templated text only |
| **2. Writing, batch 1** | Ramadan hub guide · namaz guide · 20 priority surahs · the 19 existing duas upgraded (Urdu, verified sources) plus about 20 new duas · homepage About and FAQ | Claude, here |
| **3. Writing, batch 2** | The remaining 94 surahs (about 10 per batch) · write-ups for the top 50 cities | Claude, here |
| **4. Optional** | Audio recitation (e.g. the free Islamic Network CDN, after checking terms) · Urdu Quran translation (after the licence check) · Roman Urdu keyword variants · Ramadan pages for all cities | Later |

## Verification (each phase)

- **Routes:** every new route returns 200; the sitemap lists them; JSON-LD parses.
- **Uniqueness:** a script compares paragraphs across city pages and flags any paragraph repeated on more than 5% of them (excluding the namaz summary block).
- **Hadith checklist:** each cited reference is opened on sunnah.com and its grade recorded in the content file before it is published.
- **Speed:** warm-up time with the new calculations; cached pages stay around 5 ms; first-viewport and design-detector checks pass.
- **Accuracy:** Jafria times spot-checked against a published Pakistani Jafria timetable; Ramadan dates correct in both directions (9 Feb by default, 8 Feb with the override).
