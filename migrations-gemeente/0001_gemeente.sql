-- Bijbelreis voor gemeenten (eerst: Sionkerk Houten, bijbelreis.nl/sionkerk). Eigen D1-database
-- `bijbelreis-gemeente` (binding GDB), los van de database met de webshopgegevens: gegevensscheiding.
-- Elke tabel heeft een kolom `kerk` (slug); alle query's filteren daarop. Idempotent (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS gm_kerk (
  slug TEXT PRIMARY KEY,
  naam TEXT NOT NULL,
  plaats TEXT NOT NULL DEFAULT '',
  -- JSON: { openbaar, prikbord_open, ai_kleurplaat, ai_dagbudget, thema, ... }
  instellingen TEXT NOT NULL DEFAULT '{}',
  -- PBKDF2-SHA256 van de beheersleutel: "pbkdf2$<iteraties>$<zout b64>$<hash b64>"
  beheer_hash TEXT NOT NULL DEFAULT '',
  aangemaakt INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS gm_serie (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  naam TEXT NOT NULL,
  omschrijving TEXT NOT NULL DEFAULT '',
  kleur TEXT NOT NULL DEFAULT '',
  volgorde INTEGER NOT NULL DEFAULT 0
);

-- Eigen perioden en aanpassingen van het kerkelijk jaar (de vaste perioden worden berekend).
CREATE TABLE IF NOT EXISTS gm_periode (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  sleutel TEXT NOT NULL,           -- bijv. 'advent', 'lijdenstijd' of eigen 'serie-...'
  naam TEXT NOT NULL,
  van TEXT NOT NULL,               -- YYYY-MM-DD
  tot TEXT NOT NULL,               -- YYYY-MM-DD (inclusief)
  kleur TEXT NOT NULL DEFAULT '',
  omschrijving TEXT NOT NULL DEFAULT ''
);

-- Eén preek (één dienst). Twee diensten op één zondag = twee rijen met dezelfde datum.
CREATE TABLE IF NOT EXISTS gm_preek (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  slug TEXT NOT NULL,              -- bijv. 2026-11-29-ochtend (deeplinks)
  datum TEXT NOT NULL,             -- YYYY-MM-DD (de zondag)
  dienst TEXT NOT NULL DEFAULT 'ochtend',
  titel TEXT NOT NULL DEFAULT '',
  schrift TEXT NOT NULL DEFAULT '',
  predikant TEXT NOT NULL DEFAULT '',
  serie_id INTEGER REFERENCES gm_serie(id),
  -- concept | gegenereerd | gecontroleerd | goedgekeurd | ingepland | gepubliceerd | ingetrokken
  status TEXT NOT NULL DEFAULT 'concept',
  publiceer_op INTEGER,            -- unix; bij 'ingepland' (of 'goedgekeurd' met datum) zichtbaar vanaf dit moment
  inhoud TEXT NOT NULL DEFAULT '{}',   -- de publiceerbare uitwerking (JSON)
  bron TEXT NOT NULL DEFAULT '{}',     -- NOOIT openbaar: transcriptie, aantekeningen, opname-link (JSON)
  -- Laatst goedgekeurde (gepubliceerde) inhoud: blijft zichtbaar terwijl een nieuwe wijziging wacht op goedkeuring.
  gepubliceerd_inhoud TEXT,
  gepubliceerd_op INTEGER,
  versie INTEGER NOT NULL DEFAULT 1,
  gewijzigd INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (kerk, slug)
);
CREATE INDEX IF NOT EXISTS gm_preek_datum ON gm_preek (kerk, datum);

CREATE TABLE IF NOT EXISTS gm_preek_versie (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  preek_id INTEGER NOT NULL REFERENCES gm_preek(id) ON DELETE CASCADE,
  versie INTEGER NOT NULL,
  status TEXT NOT NULL,
  inhoud TEXT NOT NULL,
  notitie TEXT NOT NULL DEFAULT '',
  tijd INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS gm_versie_preek ON gm_preek_versie (preek_id, versie);

-- Ingezonden kleurplaten (prikbord). Alleen de tekening; geen naam, leeftijd of andere gegevens.
CREATE TABLE IF NOT EXISTS gm_inzending (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  preek_id INTEGER REFERENCES gm_preek(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'wacht',   -- wacht | goedgekeurd | afgewezen
  beeld BLOB,                              -- JPEG zonder EXIF (weg na afwijzen of verwijderen)
  breedte INTEGER NOT NULL DEFAULT 0,
  hoogte INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0,
  verwijder_hash TEXT NOT NULL,            -- hash van de verwijdercode die alleen de inzender heeft
  melding TEXT NOT NULL DEFAULT '',        -- signaal voor de moderator (automatische controle, melding van bezoeker)
  ingezonden INTEGER NOT NULL DEFAULT (unixepoch()),
  beoordeeld INTEGER,
  bewaar_tot INTEGER
);
CREATE INDEX IF NOT EXISTS gm_inzending_status ON gm_inzending (kerk, status);

-- Kleurplaten: vooraf goedgekeurd (beheer) en de cache van gemaakte tekeningen.
CREATE TABLE IF NOT EXISTS gm_kleurplaat (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL REFERENCES gm_kerk(slug),
  preek_id INTEGER REFERENCES gm_preek(id) ON DELETE CASCADE,
  sleutel TEXT NOT NULL,                   -- gesorteerde woorden + model; cache-sleutel
  soort TEXT NOT NULL DEFAULT 'ai',        -- ai | vooraf
  status TEXT NOT NULL DEFAULT 'actief',   -- actief | verborgen
  titel TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT 'image/jpeg',
  beeld BLOB NOT NULL,
  aangemaakt INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS gm_kleurplaat_sleutel ON gm_kleurplaat (kerk, sleutel);

-- AI-verbruik: geschatte neurons per aanroep (Workers AI). Dagbudget wordt hierop afgedwongen.
CREATE TABLE IF NOT EXISTS gm_ai_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL,
  dag TEXT NOT NULL,                       -- YYYY-MM-DD (UTC; Workers AI telt per UTC-dag)
  soort TEXT NOT NULL,                     -- transcriptie | generatie | kleurplaat | controle
  model TEXT NOT NULL,
  neurons REAL NOT NULL DEFAULT 0,
  ok INTEGER NOT NULL DEFAULT 1,
  detail TEXT NOT NULL DEFAULT '',
  tijd INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS gm_ai_dag ON gm_ai_log (dag);

CREATE TABLE IF NOT EXISTS gm_sessie (
  token_hash TEXT PRIMARY KEY,
  kerk TEXT NOT NULL,
  aangemaakt INTEGER NOT NULL,
  verloopt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gm_begrenzing (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gm_logboek (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kerk TEXT NOT NULL,
  tijd INTEGER NOT NULL DEFAULT (unixepoch()),
  actie TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);

INSERT OR IGNORE INTO gm_kerk (slug, naam, plaats, instellingen)
VALUES ('sionkerk', 'Sionkerk', 'Houten', '{"openbaar":false,"prikbord_open":false,"ai_kleurplaat":false,"ai_dagbudget":8000}');
