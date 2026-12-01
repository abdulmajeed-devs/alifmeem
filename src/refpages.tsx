// The reference library: Hadith and Ayats hubs, one page per hadith and per Quran passage, and Quran search.
import type { Child } from 'hono/jsx';
import { ARROW, ArchTop, Crumbs, crumbsLd, Faq, faqLd, Icon, Layout, Section } from './views.tsx';
import {
  AYAT_CATEGORIES, COLLECTIONS, HADITH_CATEGORIES, ayatLabel, hadithLabel,
  type Ayat, type Hadith, type HadithSource,
} from './lib/references.ts';
import type { QuranHit, QuranResults } from './lib/quran-search.ts';
import type { Ayah, Surah } from './lib/repo.ts';

export type CitedOn = { title: string; href: string }[];

const SEARCH = 'M10.8 18.1a7.3 7.3 0 1 0 0-14.6 7.3 7.3 0 0 0 0 14.6zM16.2 16.2 21 21';
const toArabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
const words = (s: string, n: number) => { const w = s.split(/\s+/); return w.length > n ? `${w.slice(0, n).join(' ')}…` : s; };

function Head(p: { crumbs: [string, string | null][]; title: string; sub?: Child }) {
  return (
    <>
      <Crumbs items={p.crumbs} />
      <header class="page-head"><h1>{p.title}</h1>{p.sub && <p class="page-sub">{p.sub}</p>}</header>
    </>
  );
}

/** Marks the searched words inside a result line. */
function Marked(p: { text: string; terms: string[]; arabic?: boolean }) {
  if (!p.terms.length || p.arabic) return <>{p.text}</>;
  const re = new RegExp(`(${p.terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return <>{p.text.split(re).map((part, i) => (i % 2 ? <mark>{part}</mark> : part))}</>;
}

function CitedOnList(p: { items: CitedOn }) {
  if (!p.items.length) return null;
  return (
    <Section title="Cited on Alif Meem">
      <ul class="link-list">{p.items.map((c) => <li><a href={c.href}>{c.title}</a></li>)}</ul>
    </Section>
  );
}

// ---------------- Hadith hub ----------------
export function HadithHubPage(p: { site: string; list: Hadith[]; q: string }) {
  const url = `${p.site}/hadith`;
  const q = p.q.trim().toLowerCase();
  const hay = (h: Hadith) => `${hadithLabel(h)} ${h.title} ${h.narrator} ${h.en} ${h.lesson}`.toLowerCase();
  const shown = q ? p.list.filter((h) => q.split(/\s+/).every((t) => hay(h).includes(t))) : p.list;
  const faq = [
    { q: 'Where does the Arabic text come from?', a: 'The Arabic is the classical text of each collection as printed by the major hadith editions. The reference number follows the standard numbering used for Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami\' at-Tirmidhi and Sunan Ibn Majah.' },
    { q: 'Is the English an official translation?', a: 'No. The English is Alif Meem\'s own rendering of the meaning, written to be clear and close to the Arabic. For study, read the Arabic with a teacher or a full translation.' },
    { q: 'What do sahih, hasan, da\'if and maudu\' mean?', a: 'They are grades of authenticity. Sahih is sound and hasan is good: both are accepted as evidence. Da\'if is weak and maudu\' is fabricated. Every hadith in Sahih al-Bukhari and Sahih Muslim is sahih; for other collections the page names the scholar or edition that graded it.' },
  ];
  return (
    <Layout title="Hadith in Arabic and English – Ramadan, Eid, Fasting, Hajj and Daily Duas"
      description={`${p.list.length} hadith cited on Alif Meem, from Sahih al-Bukhari, Sahih Muslim, Abu Dawud, Tirmidhi and Ibn Majah, each with the Arabic text, an English rendering and its grade, grouped by topic.`}
      canonical={url} noindex={!!q} path="/hadith" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Hadith', url]]), faqLd(faq)]}>
      <div class="container">
        <Head crumbs={[['Home', '/'], ['Hadith', null]]} title="Hadith"
          sub={<>{p.list.length} hadith with the Arabic text, an English rendering of the meaning and the grade of each, grouped by topic.</>} />
        <form class="ref-search" action="/hadith" method="get" role="search" data-hadith-filter>
          <label class="sr-only" for="hq">Search hadith</label>
          <Icon d={SEARCH} size={20} />
          <input id="hq" name="q" type="search" value={p.q} placeholder="Search hadith: fasting, Ashura, sleep, Bukhari 2004…" autocomplete="off" />
          <button class="btn" type="submit">Search</button>
        </form>
        <p class="ref-count" data-hadith-count aria-live="polite">{q ? `${shown.length} of ${p.list.length} hadith match “${p.q}”` : ''}</p>
        {HADITH_CATEGORIES.map(([key, name]) => {
          const items = shown.filter((h) => h.category === key);
          if (!items.length) return null;
          return (
            <Section title={name} id={`hadith-${key}`}>
              <ul class="ref-cards">
                {items.map((h) => (
                  <li data-search={hay(h)}>
                    <a class="ref-card" href={`/hadith/${h.id}`}>
                      <span class="ref-card-ref">{hadithLabel(h)}<span class="ref-grade" data-grade={gradeClass(h.grade)}>{gradeWord(h.grade)}</span></span>
                      <span class="ref-card-title">{h.title}</span>
                      <span class="ref-card-text">{words(h.en.replace(/"/g, ''), 22)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          );
        })}
        {q && !shown.length && <p class="notice">No hadith match “{p.q}”. Try a simpler word, such as fasting, Eid or sleep.</p>}
        <p class="muted small note-line">English renderings by Alif Meem. Grades for Sahih al-Bukhari and Sahih Muslim are sahih by the agreement of scholars; other grades name the scholar or edition.</p>
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

const gradeWord = (g: string) => g.split(/[ (,]/)[0];
const gradeClass = (g: string) => (/^sahih|^hasan/i.test(g) ? 'accepted' : /maudu/i.test(g) ? 'fabricated' : 'weak');

// ---------------- One hadith ----------------
export function HadithPage(p: { site: string; h: Hadith; src: HadithSource | null; cited: CitedOn; more: Hadith[] }) {
  const h = p.h;
  const src = p.src;
  const label = hadithLabel(h);
  const url = `${p.site}/hadith/${h.id}`;
  const cat = HADITH_CATEGORIES.find(([k]) => k === h.category)?.[1] ?? '';
  return (
    <Layout title={`${label}: ${h.title} – Hadith in Arabic and English`}
      description={`${label}, narrated by ${h.narrator}: ${words(h.en.replace(/"/g, ''), 24)} Arabic text, English meaning and grade (${h.grade}).`}
      canonical={url} path="/hadith" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Hadith', `${p.site}/hadith`], [label, url]])]}>
      <div class="container reading-page">
        <Head crumbs={[['Home', '/'], ['Hadith', '/hadith'], [label, null]]} title={h.title}
          sub={<>{label} · narrated by {h.narrator}</>} />
        <article class="card arch ref-single">
          <ArchTop />
          {src?.arabic && <p class="ref-ar" lang="ar" dir="rtl">{src.arabic}</p>}
          <p class="ref-en">{h.en}</p>
          {h.part && <p class="ref-part muted small">{h.part === 'summary' ? 'Summary of a long narration.' : 'The relevant part of a longer narration.'}</p>}
          <dl class="ref-facts">
            <div><dt>Collection</dt><dd>{COLLECTIONS[h.collection]}</dd></div>
            <div><dt>Hadith number</dt><dd>{h.number}{src?.in_book ? <span class="muted"> · {src.in_book}</span> : ''}</dd></div>
            {src?.book_en && <div><dt>Book</dt><dd>{src.book_en}{src.chapter_en ? <span class="muted"> · {src.chapter_en}</span> : ''}</dd></div>}
            <div><dt>Narrated by</dt><dd>{h.narrator}</dd></div>
            <div><dt>Grade</dt><dd><span class="ref-grade" data-grade={gradeClass(h.grade)}>{h.grade}</span></dd></div>
          </dl>
        </article>
        <Section title="What this hadith teaches">
          <p class="prose-line">{h.lesson}</p>
          <p class="muted small note-line">English: Alif Meem's rendering of the meaning, not a published translation. Topic: <a href={`/hadith#hadith-${h.category}`}>{cat}</a>.</p>
        </Section>
        <CitedOnList items={p.cited} />
        {p.more.length > 0 && (
          <Section title={`More hadith on ${cat.charAt(0).toLowerCase()}${cat.slice(1)}`}>
            <ul class="link-list">{p.more.map((m) => <li><a href={`/hadith/${m.id}`}>{m.title}</a><span class="muted"> · {hadithLabel(m)}</span></li>)}</ul>
          </Section>
        )}
        <p class="note-line"><a class="back-link" href="/hadith"><Icon d={ARROW} size={16} /> All hadith</a></p>
      </div>
    </Layout>
  );
}

// ---------------- Ayats hub + Quran search ----------------
export function AyatHubPage(p: { site: string; list: { a: Ayat; surah: Surah; first: string }[]; search: QuranResults | null }) {
  const url = `${p.site}/ayat`;
  const s = p.search;
  const faq = [
    { q: 'How do I search the Quran?', a: 'Type a topic in English, such as patience, fasting or parents, or a word in Arabic. You can also type a reference such as 2:255 or 97:1-5 to go straight to those ayahs.' },
    { q: 'Which translation is used?', a: 'The English is the translation by Marmaduke Pickthall (1930), which is in the public domain. The Arabic is the Uthmani text from the Tanzil project.' },
    { q: 'What are the ayats on this page?', a: 'They are the Quran passages cited across Alif Meem, on the Islamic event, Ramadan and dua pages, each with its own page explaining its context.' },
  ];
  return (
    <Layout title={s?.q ? `“${s.q}” in the Quran – Ayat Search` : 'Ayats of the Quran by Topic – Search the Quran in Arabic and English'}
      description="Search the whole Quran in English or Arabic, or browse Quran ayats by topic: Ramadan, Laylat al-Qadr, Hajj and sacrifice, the sacred months, Isra and Mi'raj, the Prophet ﷺ and Quranic duas."
      canonical={url} noindex={!!s?.q} path="/ayat" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Ayats', url]]), faqLd(faq)]}>
      <div class="container">
        <Head crumbs={[['Home', '/'], ['Ayats', null]]} title="Ayats"
          sub={<>Search all 6,236 ayahs of the Quran in English or Arabic, or browse the ayats cited on Alif Meem by topic.</>} />
        <QuranSearchBox q={s?.q ?? ''} />
        <div class="quran-results" data-quran-results aria-live="polite">
          {s && <QuranResultsList r={s} />}
        </div>
        {AYAT_CATEGORIES.map(([key, name]) => {
          const items = p.list.filter((x) => x.a.category === key);
          if (!items.length) return null;
          return (
            <Section title={name} id={`ayat-${key}`}>
              <ul class="ref-cards">
                {items.map(({ a, surah, first }) => (
                  <li>
                    <a class="ref-card" href={`/ayat/${a.id}`}>
                      <span class="ref-card-ref">Quran {ayatLabel(a)} · {surah.name}</span>
                      <span class="ref-card-title">{a.title}</span>
                      <span class="ref-card-text">{words(first, 22)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          );
        })}
        <Section title="Frequently asked questions"><Faq list={faq} /></Section>
      </div>
    </Layout>
  );
}

export function QuranSearchBox(p: { q: string }) {
  return (
    <form class="ref-search" action="/ayat" method="get" role="search" data-quran-search>
      <label class="sr-only" for="qq">Search the Quran</label>
      <Icon d={SEARCH} size={20} />
      <input id="qq" name="q" type="search" value={p.q} placeholder="Search the Quran: patience, parents, fasting, 2:255…" autocomplete="off" />
      <button class="btn" type="submit">Search</button>
    </form>
  );
}

export function QuranResultsList(p: { r: QuranResults }) {
  const r = p.r;
  if (!r.q) return null;
  return (
    <div class="quran-hits">
      <p class="ref-count">{r.total ? `${r.any ? `No ayah has all of “${r.q}”, so here are ${r.total} with any of the words` : `${r.total} ${r.total === 1 ? 'ayah' : 'ayahs'} found for “${r.q}”`}${r.total > r.results.length ? `, showing the best ${r.results.length}` : ''}` : `No ayahs found for “${r.q}”. Try another word or a reference such as 2:255.`}</p>
      <ol class="quran-hit-list">
        {r.results.map((h: QuranHit) => (
          <li class="quran-hit">
            <a class="quran-hit-ref" href={`/surah/${h.slug}#ayah-${h.n}`}>{h.surah}:{h.n} · Surah {h.name}</a>
            <p class="quran-hit-ar" lang="ar" dir="rtl">{h.ar}</p>
            <p class="quran-hit-en"><Marked text={h.en} terms={r.terms} arabic={r.arabic} /></p>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------- One Quran passage ----------------
export function AyatPage(p: { site: string; a: Ayat; surah: Surah; ayahs: Ayah[]; cited: CitedOn; more: Ayat[] }) {
  const { a, surah } = p;
  const label = ayatLabel(a);
  const url = `${p.site}/ayat/${a.id}`;
  const cat = AYAT_CATEGORIES.find(([k]) => k === a.category)?.[1] ?? '';
  return (
    <Layout title={`Quran ${label}: ${a.title} – Surah ${surah.name} in Arabic and English`}
      description={`Surah ${surah.name} ${label} in Arabic with English translation: ${words(a.about, 26)}`}
      canonical={url} path="/ayat" ld={[crumbsLd([['Pakistan', `${p.site}/`], ['Ayats', `${p.site}/ayat`], [`Quran ${label}`, url]])]}>
      <div class="container reading-page">
        <Head crumbs={[['Home', '/'], ['Ayats', '/ayat'], [`Quran ${label}`, null]]} title={a.title}
          sub={<>Surah {surah.name} ({surah.meaning}) · ayah{a.to > a.from ? 's' : ''} {label}</>} />
        <article class="card arch ref-single">
          <ArchTop />
          {p.ayahs.map((x) => (
            <div class="ref-ayah">
              <p class="ref-ar" lang="ar" dir="rtl">{x.ar} <span class="ayah-end" aria-label={`Ayah ${x.n}`}>{'﴿'}{toArabicDigits(x.n)}{'﴾'}</span></p>
              <p class="ref-en"><span class="ayah-num">{surah.n}:{x.n}</span> {x.en}</p>
            </div>
          ))}
          <p class="ref-part muted small">English: Marmaduke Pickthall (1930). Arabic: Uthmani text.</p>
        </article>
        <Section title="About these verses">
          <p class="prose-line">{a.about}</p>
          <p class="note-line"><a href={`/surah/${surah.slug}#ayah-${a.from}`}>Read them in Surah {surah.name}</a> · Topic: <a href={`/ayat#ayat-${a.category}`}>{cat}</a></p>
        </Section>
        <CitedOnList items={p.cited} />
        {p.more.length > 0 && (
          <Section title="More ayats on this topic">
            <ul class="link-list">{p.more.map((m) => <li><a href={`/ayat/${m.id}`}>{m.title}</a><span class="muted"> · Quran {ayatLabel(m)}</span></li>)}</ul>
          </Section>
        )}
        <Section title="Search the Quran"><QuranSearchBox q="" /></Section>
      </div>
    </Layout>
  );
}
