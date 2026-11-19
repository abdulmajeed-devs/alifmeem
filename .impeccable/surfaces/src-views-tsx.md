---
version: 1
slug: "src-views-tsx"
primary_target: "src/views.tsx"
related_targets: ["public/style.css"]
---

# Homepage (and shared shell)

Scope: homepage `/` composition, plus the shared header, footer and tokens every page uses. Mode: Operate (visitors come to find today's times for their place). Build path: code-led, no image generation.

Audience and job: Pakistani Muslims on phones, checking today's namaz time quickly; find a city or use location. Proof: real times for major cities on the page. Constraints: light pages for low-end phones, no heavy motion, Ramadan countdown and city pages unchanged in function.

## Direction contract

THESIS: The category standard, played straight at Muslim Pro's finish: a green-gradient prayer-times site whose first screen answers "what time is it here" without decoration. It refuses the AI tells: emoji icons, eyebrow labels, glass, gradient text, icon-tile card rows.

OWN-WORLD: Deep green to emerald gradient (#064e3b → #047857 → #10b981) owning the header and hero; white working surfaces with hairline slate borders; one emerald accent for links, focus and the next prayer; Manrope (self-hosted variable) with tabular figures; drawn SVG icons at one stroke weight.

STORY: The visitor sees today's date and a search box, finds their city or taps "Use my location", and sees each major city's five times with the next prayer already marked. They can browse provinces or popular cities and learn how times are calculated.

FIRST VIEWPORT: Gradient header (wordmark, nav) flowing into a centred hero: H1 "Namaz Timings in Pakistan Today", one-line lead, today's Gregorian and Hijri date under the lead, then the search input and the location button side by side at 56px height, with live Pakistan time beneath. The top of the city-times grid rises into view below the gradient. A soft light follows the cursor across the hero (fine pointers only, off under reduced motion).

FORM: Category standard (canon), chosen by the user from round 2's standing door; seed: seed:843731c2376daf75.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
