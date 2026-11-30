// Bijbelreis – merkkleuren. De enige plek waar de kleuren van het beeldmerk staan: dieppaars en warm goud.
// De website krijgt ze als CSS-variabelen (--merk-…) via scripts/merk-bouw.mjs → public/bijbelreis/merk.css.
// Werkt in de browser en in Node. Geen afhankelijkheden.

export const K = {
  nacht: "#241638", nacht2: "#3b2357", nacht0: "#190e29", paars: "#5e3a86",
  goud: "#d4a94b", goudLicht: "#ecd189", goudDiep: "#b98c33", goudDonker: "#8a6413",
  papier: "#f8f4ec", papier2: "#efe8db", inkt: "#1e1b2b",
  // De reisgenoot op de kaart: een donker silhouet, de poten aan de andere kant een tint lichter.
  verPaars: "#4b3668",
};

// Kleuren per achtergrond. `ster` is de hoofdkleur, `kameel` de kleur van de reisgenoot als hij los van de ster loopt,
// `grond` de achtergrond (voor uitsparingen), `venster` het vlak binnen een open ster (alleen het ontwerparchief).
export const THEMA = {
  donker: { sleutel: "donker", grond: K.nacht, ster: K.goud, sterLicht: K.goudLicht, sterDiep: "#be9137", kameel: K.goud, ver: K.goudDiep, venster: "#35204f" },
  licht: { sleutel: "licht", grond: K.papier, ster: "#b3852a", sterLicht: "#c79a3a", sterDiep: "#96701e", kameel: K.nacht, ver: K.verPaars, venster: K.papier2 },
  // Eén kleur (stempel, borduursel, gravure): alles in dezelfde tint.
  inkt: { sleutel: "inkt", grond: K.papier, ster: K.nacht, sterLicht: K.nacht, sterDiep: K.nacht, kameel: K.nacht, ver: K.nacht, venster: K.papier, eenkleur: true },
};

/** De merkkleuren als CSS-variabelen, voor in een :root-regel. */
export const cssKleuren = () =>
  Object.entries({
    nacht: K.nacht, "nacht-diep": K.nacht0, "nacht-licht": K.nacht2, paars: K.paars,
    goud: K.goud, "goud-licht": K.goudLicht, "goud-diep": K.goudDiep, "goud-donker": K.goudDonker,
    "goud-op-licht": THEMA.licht.ster, papier: K.papier,
  }).map(([naam, kleur]) => `--merk-${naam}:${kleur}`).join(";");
