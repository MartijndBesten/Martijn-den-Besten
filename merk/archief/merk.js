// Bijbelreis – ontwerparchief van het beeldmerk: alle ontwerpen uit de drie ontwerprondes (A–E, F–J en de slotronde
// H, H1, H2, H3). Alleen voor de ontwerpstudio (/ontwerp) en als naslag.
//
// H3 is gekozen als het definitieve beeldmerk. Dat staat – met de ster, de uitsparing, de kleuren en de dromedaris – in
// de centrale bron één map hoger (../beeldmerk.js, ../kleuren.js, ../dromedaris.js); dit archief tekent H3 dáármee, zodat
// het archief altijd het echte beeldmerk laat zien. De overige ontwerpen zijn niet in gebruik.
import { POSE } from "../dromedaris.js";
import { K, THEMA } from "../kleuren.js";
import { n, verloop, reisgenoot, sterSlank, uitgespaard, baanVan, tekenBeeldmerk, tekenIcoon, H3, DROMEDARIS_VANAF } from "../beeldmerk.js";

export { K, THEMA, sterSlank, DROMEDARIS_VANAF };

// ---- de ster ------------------------------------------------------------------------------------------------------

/** Vierpuntige ster met licht holle zijden. `taille`: 0 = slank (zoals de ster in de kop van de site), 0,46 = vol. */
export function sterPad(cx, cy, rh, rv, taille = 0) {
  const q = (sx, sy) => `${n(cx + sx * taille * rh)},${n(cy + sy * taille * rv)}`;
  return `M${cx},${n(cy - rv)} Q${q(1, -1)} ${n(cx + rh)},${cy} Q${q(1, 1)} ${cx},${n(cy + rv)} Q${q(-1, 1)} ${n(cx - rh)},${cy} Q${q(-1, -1)} ${cx},${n(cy - rv)} Z`;
}

/** Dezelfde ster in acht facetten (als een kompasroos): om en om licht en diep. Geeft [{d, licht}]. */
export function sterFacetten(cx, cy, rh, rv, taille = 0) {
  const uit = [];
  const kwadranten = [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]]; // van punt naar punt, met de klok mee
  for (const [ax, ay, bx, by] of kwadranten) {
    const p0 = [cx + ax * rh, cy + ay * rv], p2 = [cx + bx * rh, cy + by * rv];
    const c = [cx + (ax + bx) * taille * rh, cy + (ay + by) * taille * rv];
    const m = [0.25 * p0[0] + 0.5 * c[0] + 0.25 * p2[0], 0.25 * p0[1] + 0.5 * c[1] + 0.25 * p2[1]];
    const h1 = [(p0[0] + c[0]) / 2, (p0[1] + c[1]) / 2], h2 = [(c[0] + p2[0]) / 2, (c[1] + p2[1]) / 2];
    const p = (v) => `${n(v[0])},${n(v[1])}`;
    uit.push({ d: `M${cx},${cy} L${p(p0)} Q${p(h1)} ${p(m)} Z`, licht: false });
    uit.push({ d: `M${cx},${cy} L${p(m)} Q${p(h2)} ${p(p2)} Z`, licht: true });
  }
  return uit;
}

function ster(t, id, cx, cy, rh, rv, taille, facet, anim) {
  const pad = sterPad(cx, cy, rh, rv, taille);
  // Hulplagen voor de animaties (een zachte gloed achter de ster en een lichtflits erover); in rust onzichtbaar en
  // alleen aanwezig als erom gevraagd is, zodat de losse bestanden schoon blijven.
  const gloed = anim ? `<circle class="m-gloed" cx="${cx}" cy="${cy}" r="${n(Math.max(rh, rv) * 1.25)}" fill="url(#${id}-gl)" opacity="0"/>` : "";
  const flits = anim ? `<path class="m-flits" d="${pad}" fill="#fff6d8" opacity="0"/>` : "";
  let vorm;
  if (!facet || t.eenkleur) vorm = `<path class="m-stervorm" d="${pad}" fill="${t.eenkleur ? t.ster : `url(#${id}-g)`}"/>`;
  // Onder de facetten ligt de hele ster: zo is er nooit een haarlijn tussen twee vlakken te zien.
  else vorm = `<path class="m-stervorm" d="${pad}" fill="${t.ster}"/>` + sterFacetten(cx, cy, rh, rv, taille).map((f) => `<path class="m-facet" d="${f.d}" fill="${f.licht ? t.sterLicht : t.sterDiep}"/>`).join("");
  return `${gloed}<g class="m-ster" data-cx="${cx}" data-cy="${cy}">${vorm}${flits}</g>`;
}

// De vijf vormen van ronde 2. De plek en grootte van de kameel zijn uitgerekend (zie docs/bijbelreis-beeldmerk).
const VORM = {
  f: { ...{ pad: sterPad(256, 256, 152, 184, 0.04), facetten: sterFacetten(256, 256, 152, 184, 0.04) }, cx: 256, cy: 256, rh: 152, s: 0.515, ox: -10, oy: -16 },
  g: { ...sterSlank(256, 256, 210, 246, 0.07, 0.56), cx: 256, cy: 256, rh: 210, s: 0.995, ox: -2, oy: -16 },
  h: { ...sterSlank(256, 256, 240, 240, 0.08, 0.5), cx: 256, cy: 256, rh: 240, s: 1.005, ox: -4, oy: -16 },
  i: { ...{ pad: sterPad(256, 256, 204, 244, 0.17), facetten: sterFacetten(256, 256, 204, 244, 0.17) }, cx: 256, cy: 256, rh: 204, s: 0.905, ox: -4, oy: -16 },
  j: { ...sterSlank(256, 256, 250, 205, 0.08, 0.55), cx: 256, cy: 256, rh: 250, s: 1.005, ox: -4, oy: -16 },
  // Slotronde: verfijningen van H. H1 en H3: boven- en onderpunt 10 % langer (240 → 264). H2 en H3: dromedaris 5 %
  // groter. In de langere ster houdt hij rondom 10 eenheden goud; in de oorspronkelijke ster van H nog 4,5 (was 8).
  h1: { ...sterSlank(256, 256, 240, 264, 0.08, 0.5), cx: 256, cy: 256, rh: 240, s: 1.005, ox: -4, oy: -16 },
  h2: { ...sterSlank(256, 256, 240, 240, 0.08, 0.5), cx: 256, cy: 256, rh: 240, s: 1.055, ox: -2, oy: -16 },
  h3: H3.vorm, // het definitieve beeldmerk: uit de centrale bron
};

const VOL = 0.34; // de volle ster van B en E: breed genoeg voor de kameel, nog duidelijk een ster

// ---- de vijf ontwerpen ----------------------------------------------------------------------------------------------
// Elk ontwerp tekent in het vlak 0–512. `vak` is de uitsnede van het losse beeldmerk, `icoon` de schaal in de tegel.

export const ONTWERPEN = {
  a: {
    naam: "De leidende ster",
    kort: "Alleen de ster, in facetten als een kompasroos. De referentie.",
    vak: [92, 60, 328, 392],
    icoon: 0.84,
    teken(t, id, opt = {}) {
      return { defs: verloop(t, id, opt.anim), inhoud: ster(t, id, 256, 256, 152, 184, 0.04, true, opt.anim) };
    },
  },
  b: {
    naam: "De kameel in de ster",
    kort: "Een volle ster; de kameel is uitgespaard in het goud.",
    vak: [14, 14, 484, 484],
    icoon: 0.9,
    teken(t, id, opt = {}) {
      const s = opt.klein ? 1.3 : 1.2;
      return {
        defs: verloop(t, id, opt.anim),
        inhoud:
          ster(t, id, 256, 256, 236, 236, VOL, false, opt.anim) +
          `<clipPath id="${id}-in"><path d="${sterPad(256, 256, 236, 236, VOL)}"/></clipPath>` +
          `<g clip-path="url(#${id}-in)">${reisgenoot(254, 256 + 80 * s, s, [{ kleur: t.grond, gewicht: opt.klein ? 1.45 : 1.08, fase: opt.fase, stil: opt.stil }])}</g>`,
      };
    },
  },
  c: {
    naam: "De wandelende kameel",
    kort: "De ster blijft het beeldmerk; de kameel loopt door haar onderste straal.",
    vak: [62, -2, 388, 460],
    icoon: 0.84,
    teken(t, id, opt = {}) {
      const s = opt.klein ? 1.42 : 1.2;
      const g = opt.klein ? 1.4 : 1.05;
      return {
        defs: verloop(t, id, opt.anim),
        inhoud:
          ster(t, id, 256, 220, 176, 214, 0.03, true, opt.anim) +
          reisgenoot(256, opt.klein ? 452 : 446, s, [{ kleur: t.grond, omlijning: opt.klein ? 15 : 13, gewicht: g, fase: opt.fase, stil: opt.stil }, { kleur: t.kameel, ver: t.eenkleur ? t.kameel : t.ver, gewicht: g, fase: opt.fase, stil: opt.stil }]),
      };
    },
  },
  d: {
    naam: "De reis naar het licht",
    kort: "Ster, kameel en een dunne horizon: onderweg naar het licht.",
    vak: [16, 12, 480, 436],
    icoon: 0.88,
    teken(t, id, opt = {}) {
      const s = opt.klein ? 1.36 : 1.16;
      const g = opt.klein ? 1.4 : 1.05;
      return {
        defs: verloop(t, id, opt.anim),
        inhoud:
          (opt.klein ? "" : `<path class="m-weg" d="M22,440 Q256,384 490,440 Q256,398 22,440 Z" fill="${t.ster}"/>`) +
          ster(t, id, 366, 150, opt.klein ? 122 : 108, opt.klein ? 148 : 132, 0.04, true, opt.anim) +
          reisgenoot(opt.klein ? 186 : 190, opt.klein ? 446 : 413, s, [{ kleur: t.grond, omlijning: 11, gewicht: g, fase: opt.fase, stil: opt.stil }, { kleur: t.kameel, ver: t.eenkleur ? t.kameel : t.ver, gewicht: g, fase: opt.fase, stil: opt.stil }]),
      };
    },
  },
  e: {
    naam: "Het levende beeldmerk",
    kort: "De ster met een rond venster in het hart: daarin loopt de kameel, op het goud van de horizon.",
    vak: [2, 2, 508, 508],
    icoon: 0.86,
    teken(t, id, opt = {}) {
      const r = opt.klein ? 164 : 152, rand = opt.klein ? 20 : 13;
      const s = opt.klein ? 1.36 : 1.25, horizon = 346;
      const goud = t.eenkleur ? t.ster : `url(#${id}-g)`;
      const kleur = t.kameel;
      return {
        defs: verloop(t, id, opt.anim) + `<clipPath id="${id}-in"><circle cx="256" cy="256" r="${r - rand / 2 + 0.5}"/></clipPath>`,
        inhoud:
          ster(t, id, 256, 256, 250, 250, 0.07, true, opt.anim) +
          `<circle class="m-venster" cx="256" cy="256" r="${r}" fill="${t.venster}"/>` +
          `<g clip-path="url(#${id}-in)">` +
          (opt.klein ? "" : `<g class="m-sterren" fill="${t.ster}" opacity="0.6"><circle cx="166" cy="232" r="2.6"/><circle cx="214" cy="150" r="2"/><circle cx="292" cy="128" r="2.4"/><circle cx="372" cy="262" r="2.2"/><circle cx="140" cy="292" r="1.8"/></g>`) +
          reisgenoot(254, horizon + 1, s, [{ kleur, ver: t.eenkleur ? kleur : t.ver, gewicht: opt.klein ? 1.4 : 1.06, fase: opt.fase, stil: opt.stil }]) +
          `<path class="m-duin" d="M60,${horizon} Q256,${horizon - 9} 452,${horizon} L452,460 L60,460 Z" fill="${goud}"/>` +
          (opt.klein ? "" : `<g class="m-keien" fill="${t.grond}" opacity="0.26"><ellipse cx="196" cy="${horizon + 16}" rx="9" ry="2.4"/><ellipse cx="312" cy="${horizon + 27}" rx="12" ry="2.8"/><ellipse cx="250" cy="${horizon + 44}" rx="8" ry="2.2"/></g>`) +
          `</g>` +
          `<circle class="m-rand" cx="256" cy="256" r="${r}" fill="none" stroke="${goud}" stroke-width="${rand}" transform="rotate(-90 256 256)"/>`,
      };
    },
  },
};

// ---- ronde 2: de ster van A met de uitgespaarde kameel van B ----------------------------------------------------------
Object.assign(ONTWERPEN, {
  f: {
    naam: "De ster van A, met kameel",
    kort: "Precies de slanke ster van A, in facetten. De kameel is uitgespaard in het hart.",
    vak: [92, 60, 328, 392], icoon: 0.84,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.f, { soort: "facet", sterkte: 1 }),
  },
  g: {
    naam: "De sierlijke ster",
    kort: "Iets breder in het hart, met lange slanke punten. Goud in één verloop.",
    vak: [38, 2, 436, 508], icoon: 0.9,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.g, { soort: "verloop" }),
  },
  h: {
    naam: "De ster in facetten",
    kort: "Gelijke punten, met zachte goudfacetten waar de kameel in is opgenomen.",
    vak: [8, 8, 496, 496], icoon: 0.9,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.h, { soort: "facet", sterkte: 0.42 }),
  },
  i: {
    naam: "De stille ster",
    kort: "Zo eenvoudig als kan: één vlak goud, geen facetten, geen verloop.",
    vak: [44, 4, 424, 504], icoon: 0.9,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.i, { soort: "vlak" }),
  },
  j: {
    naam: "De ster waarin hij loopt",
    kort: "Een ster die in de breedte reikt: de kameel komt aan de ene punt op en gaat aan de andere weg.",
    vak: [-2, 43, 516, 426], icoon: 0.92,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.j, { soort: "verloop" }),
  },
});

/**
 * De baan van de kameel door de ster (ronde 2), in eenheden van het vlak: waar hij onzichtbaar begint en eindigt en
 * waar hij in rust staat. Voor de animatie (animatie.js rekent hetzelfde uit) en voor het losse bestand met CSS-animatie.
 */
export function baanDoorSter(letter) {
  return VORM[letter] ? baanVan(VORM[letter]) : null;
}

// ---- slotronde: drie verfijningen van H ---------------------------------------------------------------------------------
Object.assign(ONTWERPEN, {
  h1: {
    naam: "H1 · langere punten",
    kort: "De bovenste en onderste punt 10 % langer; de facetten zachter.",
    vak: [8, -16, 496, 544], icoon: 0.95,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.h1, { soort: "facet", sterkte: 0.28 }),
  },
  h2: {
    naam: "H2 · grotere dromedaris",
    kort: "De ster van H; de dromedaris 5 % groter.",
    vak: [8, 8, 496, 496], icoon: 0.9,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.h2, { soort: "facet", sterkte: 0.42 }),
  },
  h3: {
    naam: "H3 · beide, met licht uit het hart",
    kort: "Langere punten, zachtere facetten, grotere dromedaris en een zeer zacht licht vanuit het midden.",
    // Gekozen als het definitieve beeldmerk: vorm, uitsnede en afwerking komen uit de centrale bron.
    vak: H3.vak, icoon: H3.icoon, teken: H3.teken,
  },
});

export const LETTERS = Object.keys(ONTWERPEN);
export const RONDE1 = ["a", "b", "c", "d", "e"];
export const RONDE2 = ["f", "g", "h", "i", "j"];
export const SLOT = ["h", "h1", "h2", "h3"]; // de oorspronkelijke H met haar drie verfijningen

/** Het losse beeldmerk van een ontwerp (zonder achtergrond). opt.thema: donker | licht | inkt. */
export const beeldmerk = (letter, opt = {}) => tekenBeeldmerk(ONTWERPEN[letter], opt);

/** Het app-icoon van een ontwerp: een volle vierkante tegel. opt.rond, opt.klein, opt.schaal: zie ../beeldmerk.js. */
export const icoon = (letter, opt = {}) => tekenIcoon(ONTWERPEN[letter], opt);

/**
 * Favicon: de tegel met afgeronde hoeken en de versie voor kleine formaten. Voor de slotronde (H en verfijningen) is
 * dat alleen de ster: onder de 48 pixels is de dromedaris niet meer te herkennen (zie docs/bijbelreis-beeldmerk).
 */
export const favicon = (letter, opt = {}) => icoon(letter, { klein: true, rond: true, alleenSter: SLOT.includes(letter), ...opt });

/** Het vorige beeldmerk (tot 30 november 2026), ter vergelijking: de kameel van de atlas en de ster uit de kop van de Sionkerk-pagina. */
export const BESTAAND = {
  kameel:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Het huidige app-icoon"><rect width="48" height="48" fill="#f4ecda"/><g transform="translate(24 24) scale(0.8) translate(-27 -26.2)"><g transform="translate(0 3)"><path d="M6 25c0-6 4-10 9-9 2-6 9-7 11 0 1-3 6-3 7 1 1 2 2 3 2 6l3-12c1-3 4-4 7-3l3 1-1 3h-4l-4 16c-1 2-2 3-4 3H9c-2 0-3-2-3-6z" fill="#b27a3d" stroke="#6e4520" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 30v8M17 30v8M29 30v8M34 30v8" stroke="#6e4520" stroke-width="3" stroke-linecap="round"/><path d="M15 17c4-2 10-2 15 1l-2 6H16z" fill="#a3593a"/></g></g></svg>`,
  ster: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="De huidige ster"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" stroke-opacity=".35"/><path d="M16 4l2.6 8.6L27 16l-8.4 3.4L16 28l-2.6-8.6L5 16l8.4-3.4z" fill="#d4a94b"/></svg>`,
};

export { POSE };
