// Bijbelreis – beeldmerk: de ster, de reisgenoot en de ontwerpen als schaalbare SVG: ronde 1 (A–E) en ronde 2 (F–J,
// de ster van A met de uitgespaarde kameel van B).
//
// Alles wordt uit code getekend op een vlak van 512 × 512: het losse beeldmerk, het app-icoon, de favicon en de
// beeldmerken met woordmerk gebruiken dezelfde vormen. Zo blijven ze onderling exact gelijk.
// Werkt in de browser (ontwerpstudio) en in Node (scripts/ontwerp-export.mjs). Geen afhankelijkheden.
import { kameel, POSE, GROND, MIDDEN } from "./kameel.js";

const n = (v) => +v.toFixed(2);

export const K = {
  nacht: "#241638", nacht2: "#3b2357", nacht0: "#190e29", paars: "#5e3a86",
  goud: "#d4a94b", goudLicht: "#ecd189", goudDiep: "#b98c33", goudDonker: "#8a6413",
  papier: "#f8f4ec", papier2: "#efe8db", inkt: "#1e1b2b",
};

// Kleuren per achtergrond. `ster` is de hoofdkleur, `kameel` de kleur van de reisgenoot als hij vóór de ster loopt,
// `grond` de achtergrond (voor uitsparingen en de rand om de kameel), `venster` het vlak binnen een open ster.
export const THEMA = {
  donker: { sleutel: "donker", grond: K.nacht, ster: K.goud, sterLicht: K.goudLicht, sterDiep: "#be9137", kameel: K.goud, ver: K.goudDiep, venster: "#35204f" },
  licht: { sleutel: "licht", grond: K.papier, ster: "#b3852a", sterLicht: "#c79a3a", sterDiep: "#96701e", kameel: K.nacht, ver: "#4b3668", venster: K.papier2 },
  // Eén kleur (stempel, borduursel, gravure): alles in dezelfde tint.
  inkt: { sleutel: "inkt", grond: K.papier, ster: K.nacht, sterLicht: K.nacht, sterDiep: K.nacht, kameel: K.nacht, ver: K.nacht, venster: K.papier, eenkleur: true },
};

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

const verloop = (t, id, anim) =>
  `<linearGradient id="${id}-g" x1="0.2" y1="0.05" x2="0.8" y2="0.95"><stop offset="0" stop-color="${t.sterLicht}"/><stop offset="0.55" stop-color="${t.ster}"/><stop offset="1" stop-color="${t.sterDiep}"/></linearGradient>` +
  (anim ? `<radialGradient id="${id}-gl"><stop offset="0" stop-color="${t.sterLicht}" stop-opacity="0.55"/><stop offset="0.45" stop-color="${t.ster}" stop-opacity="0.16"/><stop offset="1" stop-color="${t.ster}" stop-opacity="0"/></radialGradient>` : "");

/** De kameel op zijn plek: voeten op y = `grond`, het midden van het silhouet op x = `midden`. */
function reisgenoot(midden, grond, schaal, opt) {
  const tx = n(midden - MIDDEN * schaal), ty = n(grond - GROND * schaal);
  return `<g class="m-kameel" data-x="${tx}" data-y="${ty}" data-s="${schaal}" transform="translate(${tx} ${ty}) scale(${schaal})">${opt.map((o) => kameel(o)).join("")}</g>`;
}

/**
 * Ster met lange, slanke punten en een voller hart: per kwart één kromme die bij de punt bijna langs de as loopt en pas
 * dicht bij het hart naar buiten buigt. `u` = hoe scherp de punt is (klein = naald), `v` = hoe ver de punt slank blijft.
 * Geeft het pad en de acht facetten (zoals sterFacetten).
 */
export function sterSlank(cx, cy, rh, rv, u, v) {
  const p = (q) => `${n(q[0])},${n(q[1])}`, half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const kwadranten = [[0, -1, 1, 0], [1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1]];
  let pad = `M${cx},${n(cy - rv)}`;
  const facetten = [];
  for (const [ax, ay, bx, by] of kwadranten) {
    const A = [cx + ax * rh, cy + ay * rv], B = [cx + bx * rh, cy + by * rv];
    const P1 = [cx + ax * rh * v + bx * rh * u, cy + ay * rv * v + by * rv * u], P2 = [cx + bx * rh * v + ax * rh * u, cy + by * rv * v + ay * rv * u];
    pad += ` C${p(P1)} ${p(P2)} ${p(B)}`;
    // De kromme in tweeën (De Casteljau): elk kwart levert een facet voor de ene en een voor de andere punt.
    const a1 = half(A, P1), m1 = half(P1, P2), b1 = half(P2, B), a2 = half(a1, m1), b2 = half(m1, b1), M = half(a2, b2);
    facetten.push({ d: `M${cx},${cy} L${p(A)} C${p(a1)} ${p(a2)} ${p(M)} Z`, licht: false });
    facetten.push({ d: `M${cx},${cy} L${p(M)} C${p(b2)} ${p(b1)} ${p(B)} Z`, licht: true });
  }
  return { pad: pad + " Z", facetten };
}

/**
 * Ster en kameel als één beeldmerk (ronde 2): de kameel is een echte uitsparing in de ster (een masker, dus doorzichtig
 * op elke achtergrond). Tijdens een animatie beweegt de kameel binnen het masker: buiten de ster is hij niet te zien.
 * `vorm`: { pad, facetten, cx, cy, rh, s, ox, oy } – s, ox, oy: grootte en plek van de kameel (uitgerekend: zo groot
 * als past met een rand van 8 eenheden goud eromheen). `afwerking`: facet | subtiel | verloop | vlak.
 */
function uitgespaard(t, id, opt, vorm, afw) {
  const s = vorm.s, goud = t.eenkleur || afw.soort === "vlak" ? t.ster : `url(#${id}-g)`;
  let vlakken = `<path class="m-stervorm" d="${vorm.pad}" fill="${afw.soort === "verloop" ? goud : t.ster}"/>`;
  if (!t.eenkleur && afw.soort === "facet") {
    vlakken += vorm.facetten.map((f) => `<path class="m-facet" d="${f.d}" fill="${f.licht ? t.sterLicht : t.sterDiep}"${afw.sterkte < 1 ? ` fill-opacity="${afw.sterkte}"` : ""}/>`).join("");
  }
  // Zeer zacht licht vanuit het hart van de ster (H3): een verloop over de ster heen, zonder iets toe te voegen buiten de vorm.
  const licht = afw.licht && !t.eenkleur;
  if (licht) vlakken += `<path class="m-licht" d="${vorm.pad}" fill="url(#${id}-l)"/>`;
  const lichtDef = licht
    ? `<radialGradient id="${id}-l" gradientUnits="userSpaceOnUse" cx="${vorm.cx}" cy="${vorm.cy + vorm.oy / 2}" r="${n(vorm.rh * 0.8)}"><stop offset="0" stop-color="#fff6d6" stop-opacity="${t.sleutel === "licht" ? 0.24 : 0.36}"/><stop offset="0.5" stop-color="#fff0c2" stop-opacity="${t.sleutel === "licht" ? 0.08 : 0.13}"/><stop offset="1" stop-color="#fff0c2" stop-opacity="0"/></radialGradient>`
    : "";
  const sterGroep = (extra = "") => `<g class="m-ster" data-cx="${vorm.cx}" data-cy="${vorm.cy}" data-rh="${vorm.rh}">${vlakken}${extra}</g>`;
  const dier = (kleur) => reisgenoot(vorm.cx + vorm.ox, vorm.cy + vorm.oy + (GROND - 93) * s, s, [{ kleur, gewicht: opt.klein ? 1.5 : 1.18, fase: opt.fase, stil: opt.stil }]);
  // Voor de kleinste maten: alleen de ster, zonder dromedaris (die is daar niet meer te herkennen).
  if (opt.alleenSter) return { defs: verloop(t, id) + lichtDef, inhoud: sterGroep() };
  if (opt.anim) {
    // In beweging: de kameel is een vorm in de kleur van de achtergrond (opt.gat), afgesneden op de ster. Dat ziet er
    // precies zo uit als de uitsparing, maar beweegt in elke browser betrouwbaar (een masker dat elke beeldtik
    // verandert, doet dat niet overal).
    return {
      defs: verloop(t, id, true) + lichtDef + `<clipPath id="${id}-in"><path d="${vorm.pad}"/></clipPath>`,
      inhoud:
        `<circle class="m-gloed" cx="${vorm.cx}" cy="${vorm.cy}" r="${n(vorm.rh * 1.25)}" fill="url(#${id}-gl)" opacity="0"/>` +
        sterGroep(`<path class="m-flits" d="${vorm.pad}" fill="#fff6d8" opacity="0"/>`) +
        `<g clip-path="url(#${id}-in)">${dier(opt.gat || t.grond)}</g>`,
    };
  }
  return {
    defs: verloop(t, id) + lichtDef + `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="-64" y="-64" width="640" height="640"><rect x="-64" y="-64" width="640" height="640" fill="#fff"/>${dier("#000")}</mask>`,
    inhoud: `<g mask="url(#${id}-m)">${sterGroep()}</g>`,
  };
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
  h3: { ...sterSlank(256, 256, 240, 264, 0.08, 0.5), cx: 256, cy: 256, rh: 240, s: 1.055, ox: -4, oy: -18 },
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
  const v = VORM[letter];
  if (!v) return null;
  const rust = v.cx + v.ox, start = v.cx - 0.74 * v.rh, eind = 2 * rust - start;
  return { rust, start, eind, lang: eind - start, schaal: v.s, y: v.cy + v.oy + (GROND - 93) * v.s - GROND * v.s, midden: MIDDEN };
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
    vak: [8, -16, 496, 544], icoon: 0.95,
    teken: (t, id, opt = {}) => uitgespaard(t, id, opt, VORM.h3, { soort: "facet", sterkte: 0.28, licht: true }),
  },
});

export const LETTERS = Object.keys(ONTWERPEN);
export const RONDE1 = ["a", "b", "c", "d", "e"];
export const RONDE2 = ["f", "g", "h", "i", "j"];
export const SLOT = ["h", "h1", "h2", "h3"]; // de oorspronkelijke H met haar drie verfijningen

let teller = 0;
const nieuwId = (voor) => `${voor}${(++teller).toString(36)}`;

/** Vanaf welke maat (in pixels) de dromedaris in het beeldmerk staat; daaronder alleen de ster. */
export const DROMEDARIS_VANAF = 48;

const svg = (vb, inhoud, opt = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}"${opt.maat ? ` width="${opt.maat}" height="${opt.maat}"` : ""}${opt.klas ? ` class="${opt.klas}"` : ""} role="img" aria-label="${opt.label || "Beeldmerk Bijbelreis"}">${inhoud}</svg>`;

/** Het losse beeldmerk (zonder achtergrond). opt.thema: donker | licht | inkt. */
export function beeldmerk(letter, opt = {}) {
  const o = ONTWERPEN[letter], t = THEMA[opt.thema || "donker"], id = opt.id || nieuwId("m");
  const r = o.teken(t, id, opt);
  return svg(opt.vak || o.vak, `<defs>${r.defs}</defs>${r.inhoud}`, opt);
}

const tegelVerloop = (id) =>
  `<radialGradient id="${id}-bg" cx="0.5" cy="0.36" r="0.75"><stop offset="0" stop-color="#43296a"/><stop offset="0.55" stop-color="${K.nacht}"/><stop offset="1" stop-color="${K.nacht0}"/></radialGradient>`;

/**
 * Het app-icoon: een volle vierkante tegel (de winkel en het toestel ronden zelf af). opt.rond rondt de hoeken af voor
 * een voorbeeld; opt.klein gebruikt de versie voor kleine formaten.
 */
export function icoon(letter, opt = {}) {
  const o = ONTWERPEN[letter], t = THEMA.donker, id = opt.id || nieuwId("i");
  const r = o.teken({ ...t, grond: opt.klein ? K.nacht : "#2a1a43" }, id, opt);
  // opt.schaal: het beeldmerk kleiner in de tegel (voor ‘maskable’ iconen, die het toestel zelf in een vorm uitsnijdt).
  const s = o.icoon * (opt.klein ? 1.06 : 1) * (opt.schaal || 1), [vx, vy, vb, vh] = o.vak;
  const mx = vx + vb / 2, my = vy + vh / 2, k = (s * 512) / Math.max(vb, vh);
  const rx = opt.rond ? 512 * 0.2237 : 0;
  return svg(
    [0, 0, 512, 512],
    `<defs>${tegelVerloop(id)}${r.defs}</defs><rect width="512" height="512" rx="${n(rx)}" fill="url(#${id}-bg)"/>` +
      `<g transform="translate(256 256) scale(${n(k)}) translate(${n(-mx)} ${n(-my)})">${r.inhoud}</g>`,
    { ...opt, label: "App-icoon Bijbelreis" },
  );
}

/**
 * Favicon: de tegel met afgeronde hoeken en de versie voor kleine formaten. Voor de slotronde (H en verfijningen) is
 * dat alleen de ster: onder de 48 pixels is de dromedaris niet meer te herkennen (zie docs/bijbelreis-beeldmerk).
 */
export const favicon = (letter, opt = {}) => icoon(letter, { klein: true, rond: true, alleenSter: SLOT.includes(letter), ...opt });

/** Het bestaande beeldmerk, ter vergelijking: de kameel van de atlas en de ster uit de kop van de Sionkerk-pagina. */
export const BESTAAND = {
  kameel:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Het huidige app-icoon"><rect width="48" height="48" fill="#f4ecda"/><g transform="translate(24 24) scale(0.8) translate(-27 -26.2)"><g transform="translate(0 3)"><path d="M6 25c0-6 4-10 9-9 2-6 9-7 11 0 1-3 6-3 7 1 1 2 2 3 2 6l3-12c1-3 4-4 7-3l3 1-1 3h-4l-4 16c-1 2-2 3-4 3H9c-2 0-3-2-3-6z" fill="#b27a3d" stroke="#6e4520" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 30v8M17 30v8M29 30v8M34 30v8" stroke="#6e4520" stroke-width="3" stroke-linecap="round"/><path d="M15 17c4-2 10-2 15 1l-2 6H16z" fill="#a3593a"/></g></g></svg>`,
  ster: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img" aria-label="De huidige ster"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" stroke-opacity=".35"/><path d="M16 4l2.6 8.6L27 16l-8.4 3.4L16 28l-2.6-8.6L5 16l8.4-3.4z" fill="#d4a94b"/></svg>`,
};

export { POSE };
