# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Muslims in Pakistan checking today's namaz (prayer) times. They are mostly on a phone and often in a hurry: just before a prayer, before Sehri ends, or waiting for Iftar. The site is in English for now.

## Product Purpose

Alif Meem gives accurate daily namaz timings for every city, town and village in Pakistan. Visitors find their place by search or by their location and see today's times at once, plus the next 30 days. Success means a visitor gets the right time for where they are in a few seconds, and trusts it enough to come back every day.

## Positioning

Completeness and accuracy for every place in Pakistan:
- exact times for any of about 149,000 towns and villages through search or "Use my location"
- both Hanafi and Shafi'i Asr
- nafl windows (Tahajjud, Ishraq, Chasht) and forbidden times
- a Ramadan countdown that switches to daily Sehri and Iftar
- city times cross-checked against AlAdhan

## Operating Context

- Visitors usually arrive from Google searches like "<city> namaz time today", or return daily from a bookmark.
- Times change every day. Pages roll over at midnight Pakistan time (PKT, UTC+5, no daylight saving).
- People compare against their local mosque's timetable; jamaat (congregation) times are set by each mosque and are not shown.

## Capabilities and Constraints

- 854 indexed city pages, 7 province pages with an A–Z city list, and a homepage. Villages have no pages of their own; they open the nearest city page with their own times (marked noindex).
- Calculation: University of Islamic Sciences, Karachi method (Fajr and Isha at 18°). Hanafi Asr is shown first.
- Daily data: AlAdhan for city pages, local calculation (`adhan` library) everywhere else.
- Stack: Node.js, Hono server-rendered pages, SQLite, deployed on an Ubuntu VPS behind nginx.
- Ramadan dates follow the Umm al-Qura calendar until Pakistan's Ruet-e-Hilal Committee announces them.
- Open: Urdu interface (not planned yet); Codex-written articles for city and province pages.

## Brand Commitments

- Name: **Alif Meem**. "Namaz timings Pakistan" describes what it does and is not the brand.
- Required attribution: GeoNames (CC BY 4.0), Wikidata, AlAdhan.
- Standing visual preference (chosen Nov 2026): the category standard, played straight and well. Green gradient, clean white working areas, familiar layout. Quality bar: Muslim Pro and the leading Athan apps.
- Motion: light only. One subtle cursor-follow effect on the homepage is wanted; no heavy animation.

## Evidence on Hand

- Accuracy check (Nov 2026): local times agree with AlAdhan within 0–2 minutes, and match Tribune and ProPakistani to the minute for Lahore, Karachi and Islamabad.
- No testimonials, user counts, press or endorsements exist. Do not invent any.

## Product Principles

1. Today's time first: the answer a visitor came for is visible without scrolling or tapping.
2. Trust through accuracy and plain honesty: say how times are calculated and where they may differ from the mosque.
3. Every place counts: a village gets the same quality of answer as Lahore.
4. Fast on any phone: light pages, no heavy effects.
5. Respectful and calm: a religious utility, not an ad-driven feed.

## Accessibility & Inclusion

- Visitors include older users on low-end phones and slow connections: readable sizes, strong contrast, small pages.
- Times must be readable at a glance, in 12-hour format with AM/PM.
