// Bijbelreis – het beeldmerk (H3): een vierpuntige ster met lange, slanke punten, waarin de dromedaris is uitgespaard.
//
// Dit is de enige plek waar de vorm van het beeldmerk staat. Alles wat het beeldmerk toont – de website, de
// Sionkerk-omgeving, de favicon, de iconen, het app-icoon en het openingsscherm van de iOS-app, de deelafbeelding –
// wordt hieruit gemaakt door scripts/merk-bouw.mjs. Wijzig hier, draai dat script, en alles verandert mee.
//
// Getekend op een vlak van 512 × 512. Werkt in de browser en in Node. Geen afhankelijkheden.
import { kameel, loopCss, LOOP, GROND, MIDDEN } from "./dromedaris.js";
import { K, THEMA } from "./kleuren.js";

export const n = (v) => +v.toFixed(2);

// ---- bouwstenen ------------------------------------------------------------------------------------------------------

/** Het goud van de ster als verloop; met `anim` ook de zachte gloed achter de ster. */
export const verloop = (t, id, anim) =>
  `<linearGradient id="${id}-g" x1="0.2" y1="0.05" x2="0.8" y2="0.95"><stop offset="0" stop-color="${t.sterLicht}"/><stop offset="0.55" stop-color="${t.ster}"/><stop offset="1" stop-color="${t.sterDiep}"/></linearGradient>` +
  (anim ? `<radialGradient id="${id}-gl"><stop offset="0" stop-color="${t.sterLicht}" stop-opacity="0.55"/><stop offset="0.45" stop-color="${t.ster}" stop-opacity="0.16"/><stop offset="1" stop-color="${t.ster}" stop-opacity="0"/></radialGradient>` : "");

/** De dromedaris op zijn plek: voeten op y = `grond`, het midden van het silhouet op x = `midden`. */
export function reisgenoot(midden, grond, schaal, opt) {
  const tx = n(midden - MIDDEN * schaal), ty = n(grond - GROND * schaal);
  return `<g class="m-kameel" data-x="${tx}" data-y="${ty}" data-s="${schaal}" transform="translate(${tx} ${ty}) scale(${schaal})">${opt.map((o) => kameel(o)).join("")}</g>`;
}

/**
 * Ster met lange, slanke punten en een voller hart: per kwart één kromme die bij de punt bijna langs de as loopt en pas
 * dicht bij het hart naar buiten buigt. `u` = hoe scherp de punt is (klein = naald), `v` = hoe ver de punt slank blijft.
 * Geeft het pad en de acht facetten (om en om licht en diep, als een kompasroos).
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
 * Ster en dromedaris als één beeldmerk: de dromedaris is een echte uitsparing in de ster (een masker, dus doorzichtig
 * op elke achtergrond). `vorm`: { pad, facetten, cx, cy, rh, s, ox, oy } – s, ox, oy: grootte en plek van de
 * dromedaris. `afw` (afwerking): { soort: facet | verloop | vlak, sterkte, licht }.
 * opt.alleenSter: zonder dromedaris (kleinste maten). opt.klein: iets dikkere poten (48–64 pixels).
 * opt.anim: de versie die kan bewegen (zie animatie.js); opt.gat is dan de kleur van de achtergrond.
 */
export function uitgespaard(t, id, opt, vorm, afw) {
  const s = vorm.s, goud = t.eenkleur || afw.soort === "vlak" ? t.ster : `url(#${id}-g)`;
  let vlakken = `<path class="m-stervorm" d="${vorm.pad}" fill="${afw.soort === "verloop" ? goud : t.ster}"/>`;
  if (!t.eenkleur && afw.soort === "facet") {
    vlakken += vorm.facetten.map((f) => `<path class="m-facet" d="${f.d}" fill="${f.licht ? t.sterLicht : t.sterDiep}"${afw.sterkte < 1 ? ` fill-opacity="${afw.sterkte}"` : ""}/>`).join("");
  }
  // Zeer zacht licht vanuit het hart van de ster: een verloop over de ster heen, zonder iets toe te voegen buiten de vorm.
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
    // In beweging: de dromedaris is een vorm in de kleur van de achtergrond (opt.gat), afgesneden op de ster. Dat ziet
    // er precies zo uit als de uitsparing, maar beweegt in elke browser betrouwbaar (een masker dat elke beeldtik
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

/** De baan van de dromedaris door de ster: waar hij onzichtbaar begint en eindigt en waar hij in rust staat. */
export function baanVan(v) {
  const rust = v.cx + v.ox, start = v.cx - 0.74 * v.rh, eind = 2 * rust - start;
  return { rust, start, eind, lang: eind - start, schaal: v.s, y: v.cy + v.oy + (GROND - 93) * v.s - GROND * v.s, midden: MIDDEN };
}

let teller = 0;
const nieuwId = (voor) => `${voor}${(++teller).toString(36)}`;

const svg = (vb, inhoud, opt = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(" ")}"${opt.maat ? ` width="${opt.maat}" height="${opt.maat}"` : ""}${opt.klas ? ` class="${opt.klas}"` : ""}` +
  (opt.decoratief ? ` aria-hidden="true" focusable="false"` : ` role="img" aria-label="${opt.label || "Beeldmerk Bijbelreis"}"`) + `>${inhoud}</svg>`;

const tegelVerloop = (id) =>
  `<radialGradient id="${id}-bg" cx="0.5" cy="0.36" r="0.75"><stop offset="0" stop-color="#43296a"/><stop offset="0.55" stop-color="${K.nacht}"/><stop offset="1" stop-color="${K.nacht0}"/></radialGradient>`;

/**
 * Tekent een ontwerp ({ vak, icoon, teken }) als los beeldmerk, zonder achtergrond. opt.thema: donker | licht | inkt.
 * opt.decoratief: zonder naam voor voorleessoftware (het beeldmerk staat dan naast het woord ‘Bijbelreis’).
 */
export function tekenBeeldmerk(o, opt = {}) {
  const t = THEMA[opt.thema || "donker"], id = opt.id || nieuwId("m");
  const r = o.teken(t, id, opt);
  return svg(opt.vak || o.vak, `<defs>${r.defs}</defs>${r.inhoud}`, opt);
}

/**
 * Tekent een ontwerp als app-icoon: een volle vierkante tegel (de winkel en het toestel ronden zelf af). opt.rond rondt
 * de hoeken af; opt.klein gebruikt de versie voor kleine formaten; opt.schaal maakt het beeldmerk kleiner in de tegel
 * (voor ‘maskable’ iconen, die het toestel zelf in een vorm uitsnijdt).
 */
export function tekenIcoon(o, opt = {}) {
  const t = THEMA.donker, id = opt.id || nieuwId("i");
  const r = o.teken({ ...t, grond: opt.klein ? K.nacht : "#2a1a43" }, id, opt);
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

// ---- H3: het definitieve beeldmerk -------------------------------------------------------------------------------------
// Gekozen door Martijn op 30 november 2026 (docs/bijbelreis-beeldmerk/README.md). De ster van H met de bovenste en
// onderste punt 10 % langer (240 → 264), zachte facetten, de dromedaris 5 % groter (rondom houdt hij 10 eenheden goud)
// en een zeer zacht licht vanuit het hart. Niet zomaar wijzigen: dit is de merkidentiteit.

const H3_VORM = { ...sterSlank(256, 256, 240, 264, 0.08, 0.5), cx: 256, cy: 256, rh: 240, rv: 264, s: 1.055, ox: -4, oy: -18 };

export const H3 = {
  naam: "Bijbelreis",
  vorm: H3_VORM,
  afwerking: { soort: "facet", sterkte: 0.28, licht: true },
  vak: [8, -16, 496, 544], // de uitsnede van het losse beeldmerk: iets hoger dan breed
  icoon: 0.95, // schaal van het beeldmerk in de tegel van het app-icoon
  teken: (t, id, opt = {}) => uitgespaard(t, id, opt, H3_VORM, H3.afwerking),
};

/** Vanaf welke maat (in pixels) de dromedaris in het beeldmerk staat; daaronder alleen de ster. */
export const DROMEDARIS_VANAF = 48;

/** Verhouding breedte : hoogte van het losse beeldmerk. */
export const VERHOUDING = H3.vak[2] / H3.vak[3];

/**
 * Het beeldmerk, los (zonder achtergrond). opt.thema: donker (goud, voor op een donker vlak), licht (voor op papier) of
 * inkt (één kleur). opt.alleenSter: zonder dromedaris, voor maten onder de DROMEDARIS_VANAF pixels.
 * opt.klein: dikkere poten, voor 48–64 pixels. opt.anim: de versie die kan bewegen (zie animatie.js).
 */
export const beeldmerk = (opt = {}) => tekenBeeldmerk(H3, opt);

/** Het beeldmerk voor een gegeven hoogte in pixels: kiest zelf de juiste versie (alleen ster, dikkere poten of volledig). */
export const beeldmerkVoorMaat = (px, opt = {}) => beeldmerk({ alleenSter: px < DROMEDARIS_VANAF, klein: px >= DROMEDARIS_VANAF && px <= 64, ...opt });

/** Het app-icoon: volle paarse tegel met het beeldmerk. Zie tekenIcoon voor de opties. */
export const icoon = (opt = {}) => tekenIcoon(H3, opt);

/** Favicon: afgeronde tegel met alleen de ster (onder de 48 pixels is de dromedaris niet te herkennen). */
export const favicon = (opt = {}) => icoon({ klein: true, rond: true, alleenSter: true, ...opt });

/** De baan van de dromedaris door de ster van het beeldmerk. */
export const baan = () => baanVan(H3_VORM);

/**
 * Het beeldmerk met een dromedaris die door de ster blijft lopen, als één SVG met CSS-animatie (geen JavaScript):
 * voor een laadscherm. Hij loopt van de ene punt van de ster naar de andere, precies zo snel als zijn pas; aan het
 * begin en het eind van de baan is hij onzichtbaar, daar begint de animatie opnieuw. Bij ‘verminder beweging’ staat
 * het beeldmerk stil. opt.gat: de kleur van de achtergrond waarop het staat (standaard dieppaars); opt.id is verplicht
 * uniek per pagina.
 */
export function beeldmerkLevend(opt = {}) {
  const id = opt.id || nieuwId("lv"), duur = opt.duur || 1.65, b = baan(), s = b.schaal;
  const tijd = ((b.lang / (LOOP.schrede * s)) * duur).toFixed(2), x = (m) => (m - b.midden * s).toFixed(2), y = b.y.toFixed(2);
  const css =
    loopCss(`#${id}`, duur, opt.stappen || 28) +
    `@keyframes ${id}-door{from{transform:translate(${x(b.start)}px,${y}px) scale(${s})}to{transform:translate(${x(b.eind)}px,${y}px) scale(${s})}}` +
    `@keyframes ${id}-zicht{0%{opacity:0}30%{opacity:1}70%{opacity:1}100%{opacity:0}}` +
    `#${id} .m-kameel{animation:${id}-door ${tijd}s linear infinite,${id}-zicht ${tijd}s linear infinite;animation-delay:-${(tijd / 2).toFixed(2)}s}` +
    `@media (prefers-reduced-motion:reduce){#${id} .m-kameel{animation:none!important}}`;
  return beeldmerk({ ...opt, id, anim: true }).replace("<defs>", `<style>${css}</style><defs>`).replace("<svg ", `<svg id="${id}" `);
}
