-- SQLite schema (node:sqlite). Rebuilt by `npm run db:build`; aladhan_months survives rebuilds.

-- Every populated place in Pakistan (GeoNames, CC BY 4.0).
-- Only rows with is_city = 1 get a public page; the rest power search and "Use my location".
CREATE TABLE IF NOT EXISTS places (
  id           INTEGER PRIMARY KEY,   -- GeoNames geonameid
  name         TEXT    NOT NULL,      -- display name
  province     TEXT    NOT NULL,      -- punjab, sindh, khyber-pakhtunkhwa, ...
  lat          REAL    NOT NULL,
  lon          REAL    NOT NULL,
  population   INTEGER NOT NULL DEFAULT 0,
  elevation    INTEGER,               -- metres (GeoNames elevation or DEM)
  feature      TEXT    NOT NULL,      -- GeoNames feature code
  is_city      INTEGER NOT NULL DEFAULT 0,
  rank         INTEGER,               -- city ordering: curated majors first, then population
  slug         TEXT    UNIQUE,        -- "punjab/lahore" (cities only)
  search       TEXT    NOT NULL,      -- lowercase ascii name for prefix search
  near_id      INTEGER,               -- nearest city (for a city: nearest other city)
  near_km      REAL,
  near_bearing REAL                   -- degrees from this place towards near_id
);
CREATE INDEX IF NOT EXISTS idx_places_city_search ON places (is_city, search);
CREATE INDEX IF NOT EXISTS idx_places_city_rank ON places (is_city, province, rank);
CREATE INDEX IF NOT EXISTS idx_places_lat ON places (lat);

-- AlAdhan monthly calendars for city pages, refreshed daily by `npm run refresh`.
CREATE TABLE IF NOT EXISTS aladhan_months (
  place_id   INTEGER NOT NULL,
  ym         TEXT    NOT NULL,        -- "2026-11"
  data       TEXT    NOT NULL,        -- compact JSON, see src/lib/aladhan.ts
  fetched_at TEXT    NOT NULL,
  PRIMARY KEY (place_id, ym)
);

-- Quran: Arabic (Tanzil Uthmani, verbatim) + English (M. M. Pickthall, 1930, public domain).
CREATE TABLE IF NOT EXISTS quran_surahs (
  n           INTEGER PRIMARY KEY,
  slug        TEXT    NOT NULL UNIQUE,  -- "yaseen"
  name        TEXT    NOT NULL,         -- "Yaseen"
  ar_name     TEXT    NOT NULL,
  meaning     TEXT    NOT NULL,
  type        TEXT    NOT NULL,         -- Meccan / Medinan
  ayah_count  INTEGER NOT NULL,
  rev_order   INTEGER NOT NULL,         -- order of revelation (Tanzil metadata)
  rukus       INTEGER NOT NULL,
  juz_from    INTEGER NOT NULL,
  juz_to      INTEGER NOT NULL,
  sajda       TEXT    NOT NULL,         -- comma-separated ayah numbers with a prostration
  words       INTEGER NOT NULL          -- Arabic word count (for reading time)
);
CREATE TABLE IF NOT EXISTS quran_ayahs (
  surah INTEGER NOT NULL,
  n     INTEGER NOT NULL,
  ar    TEXT    NOT NULL,
  en    TEXT    NOT NULL,
  juz   INTEGER NOT NULL,
  PRIMARY KEY (surah, n)
);
