-- Every populated place in Pakistan (GeoNames, CC BY 4.0).
CREATE TABLE places (
  id         INTEGER PRIMARY KEY,   -- GeoNames geonameid
  name       TEXT    NOT NULL,
  province   TEXT    NOT NULL,      -- slug: punjab, sindh, khyber-pakhtunkhwa, ...
  lat        REAL    NOT NULL,
  lon        REAL    NOT NULL,
  population INTEGER NOT NULL DEFAULT 0,
  feature    TEXT    NOT NULL,      -- GeoNames feature code (PPL, PPLA2, PPLX, ...)
  slug       TEXT    NOT NULL UNIQUE, -- URL path, e.g. "punjab/lahore"
  search     TEXT    NOT NULL,      -- lowercase ascii name for prefix search
  tier       INTEGER NOT NULL       -- 1 = AlAdhan reference data, 2 = computed locally
);
CREATE INDEX idx_places_tier_search ON places (tier, search);
CREATE INDEX idx_places_lat ON places (lat);

-- AlAdhan monthly calendars for Tier A places, refreshed by the cron trigger.
CREATE TABLE aladhan_months (
  place_id   INTEGER NOT NULL,
  ym         TEXT    NOT NULL,      -- "2026-11"
  data       TEXT    NOT NULL,      -- compact JSON, see src/lib/aladhan.ts
  fetched_at TEXT    NOT NULL,
  PRIMARY KEY (place_id, ym)
);
