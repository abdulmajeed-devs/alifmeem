CREATE INDEX IF NOT EXISTS idx_aladhan_months_ym ON aladhan_months (ym, place_id);

CREATE TABLE IF NOT EXISTS aladhan_refresh_lease (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  owner TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  blocked_until INTEGER NOT NULL DEFAULT 0
);

INSERT INTO aladhan_refresh_lease (id) VALUES (1);

CREATE TABLE IF NOT EXISTS aladhan_refresh_retry (
  place_id INTEGER NOT NULL,
  ym TEXT NOT NULL,
  attempts INTEGER NOT NULL,
  last_attempt INTEGER NOT NULL,
  retry_at INTEGER NOT NULL,
  PRIMARY KEY (place_id, ym)
);

CREATE INDEX IF NOT EXISTS idx_aladhan_retry_due ON aladhan_refresh_retry (ym, retry_at, last_attempt);
