-- Automatische verwerking van een preek (worker/gemeente/verwerking.ts) en kosten in dollars voor diensten die met
-- tegoed worden betaald (voorleesstem via AI Gateway). Zie docs/gemeente/automatisering.md.

-- Eén verwerking per preek: van bron tot ‘klaar voor eindcontrole’. De cron van de Worker voert de stappen uit.
CREATE TABLE IF NOT EXISTS gm_verwerking (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  preek_id INTEGER NOT NULL REFERENCES gm_preek(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'wacht',     -- wacht | bezig | klaar | fout | gestopt
  stap TEXT NOT NULL DEFAULT 'uitwerking',  -- de eerstvolgende stap
  staat TEXT NOT NULL DEFAULT '{}',          -- JSON: tussenresultaten, meldingen en tijden per stap
  slot_tot INTEGER NOT NULL DEFAULT 0,       -- vergrendeld tot (tegen dubbel werk door overlappende cronruns)
  wacht_tot INTEGER NOT NULL DEFAULT 0,      -- niet eerder verder (bijvoorbeeld: dagbudget op)
  gestart INTEGER NOT NULL DEFAULT (unixepoch()),
  bijgewerkt INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS gm_verwerking_open ON gm_verwerking (status, wacht_tot);
CREATE INDEX IF NOT EXISTS gm_verwerking_preek ON gm_verwerking (preek_id);

-- Kleine vrije waarden per kerk (bijvoorbeeld de uitkomsten van de luisterstudio).
CREATE TABLE IF NOT EXISTS gm_waarde (
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  sleutel TEXT NOT NULL,
  waarde TEXT NOT NULL DEFAULT '{}',
  tijd INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (kerk, sleutel)
);

-- Kosten in dollars (tegoed van AI Gateway); neurons blijven apart.
ALTER TABLE gm_ai_log ADD COLUMN dollar REAL NOT NULL DEFAULT 0;
