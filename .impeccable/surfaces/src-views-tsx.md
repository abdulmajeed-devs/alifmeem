---
version: 1
slug: "src-views-tsx"
primary_target: "src/views.tsx"
related_targets: ["public/style.css","src/pages.tsx","public/app.js"]
---

# Homepage, city page and shared shell

Scope: homepage `/`, city pages `/<province>/<city>`, the Ramadan, Islamic date and dua hero cards, plus the shared header, footer, FAQ and tokens every page uses. Mode: Operate (visitors come to find today's times for their place). Build path: code-led, no image generation.

Audience and job: Pakistani Muslims on phones, checking today's namaz time quickly; find a city or use location. Proof: real times for major cities on the page. Constraints: light pages for low-end phones; motion is CSS-first, short, and off under reduced motion; Ramadan countdown and city pages unchanged in function.

System change approved by the user (21 Nov 2026): keep the green gradient world and push it further: "add motion effects add animation add unique card looks ... fix the alignments between the cards ... fix the alignments of the faqs in center ... add some elements". Chosen elements: day progress arc, Islamic geometric ornament, arched prayer cards, animated numbers; motion "lively but light".

## Direction contract

THESIS: The category standard at Muslim Pro's finish, given its own architecture: prayer and countdown cards stand under a pointed Mughal arch like a mihrab niche, and the day is drawn as the sun's path from Fajr to Isha. It refuses the AI tells: emoji icons, eyebrow labels, glass, gradient text, icon-tile card rows.

OWN-WORLD: Deep green to emerald gradient (#064e3b → #047857 → #10b981) owning the header, with a faint jali lattice of eight-point stars where the glow sits; white (or deep green-black) working surfaces with hairline borders; pointed four-centred arch caps with an eight-point star finial on prayer, countdown, date and dua cards; one emerald accent; Manrope with tabular figures; drawn SVG icons; a star frieze along the footer edge.

STORY: The visitor sees today's date and a search box, finds their city or taps "Use my location". The homepage shows major cities as an arcade of arches, each with the next prayer marked and a star moving along a day track. A city page opens on the arched Today card: the sun's arc with now and the next prayer, then the times; Sehri and Iftar sit beside it at equal height, nafl and forbidden times below. FAQs close every page in one centred column.

FIRST VIEWPORT: Homepage: gradient header (wordmark, centred nav) with the jali lattice on the right, flowing into a centred hero: H1, one-line lead, Gregorian and Hijri date, search and location side by side at 56px, live Pakistan time; the first row of arched city cards rises below. City page: crumbs, H1, date, location button, then two arched cards of equal height (Today with the day arc, Sehri and Iftar with the Ramadan countdown).

SIGNATURE INTERACTION AND MOTION: On a city page the day arc draws from Fajr to now and the sun settles there with a slow glow; hovering a time lights its point on the arc. Countdown digits roll as they change; the day count counts up once. Hero items and arched cards rise in once on load; city cards, surah cards, dua rows and events rise as they scroll in (scroll-driven CSS); the Qibla needle swings to its bearing. Hover keeps the link still and lifts the arch; the finial turns. Reduced motion: no movement, numbers fade.

FORM: Category standard (canon), chosen by the user from round 2's standing door; seed: seed:843731c2376daf75. Extended by the user-approved system change above (seed: none (pinned) "Keep green, push further").

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
