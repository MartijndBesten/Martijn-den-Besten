-- Bezoekmeting van de gemeenteomgeving op de website (bijbelreis.nl/<kerk>): één rij per geladen pagina, net als de tabel
-- bezoek van de atlas (migrations/0002_bezoek.sql), plus welke onderdelen er in dat bezoek zijn geopend. Zie
-- docs/bijbelreis-bezoek/README.md. Er staat geen IP-adres, geen user-agent, geen cookie, geen adres van een preek en geen
-- account in. De app telt niet (die verstuurt niets). Wordt na 400 dagen gewist (ruimGemeenteOp).
CREATE TABLE IF NOT EXISTS gm_bezoek (
  id TEXT PRIMARY KEY,               -- willekeurig, per paginalading, alleen in het geheugen van de browser
  kerk TEXT NOT NULL,                -- slug van de gemeente, bv. sionkerk
  dag TEXT NOT NULL,                 -- kalenderdag in Nederland, JJJJ-MM-DD
  begin INTEGER NOT NULL,            -- servertijd van de eerste melding, in seconden
  duur INTEGER NOT NULL DEFAULT 0,   -- seconden dat de pagina zichtbaar was (hooguit vier uur)
  bezoeker TEXT NOT NULL DEFAULT '', -- per dag wisselende HMAC (niet terug te rekenen), alleen om bezoekers per dag te schatten
  apparaat TEXT NOT NULL CHECK (apparaat IN ('telefoon', 'tablet', 'desktop')),
  herkomst TEXT NOT NULL DEFAULT 'direct', -- alleen de hostnaam van de verwijzende site, of 'direct'
  stappen INTEGER NOT NULL DEFAULT 0,      -- aantal verschillende onderdelen dat in dit bezoek is geopend
  onderdelen INTEGER NOT NULL DEFAULT 0    -- welke: bitmasker over ONDERDELEN in worker/bezoek.ts (start, kinderen, …)
);
CREATE INDEX IF NOT EXISTS idx_gm_bezoek_dag ON gm_bezoek (dag, kerk);
