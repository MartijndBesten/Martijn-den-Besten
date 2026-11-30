// Bijbelreis – de reisgenoot: een dromedaris als schaalbare SVG met een echte loop.
//
// Uitgangspunt is de bestaande kameel van de atlas (kijkt naar rechts, warm en vriendelijk), maar met natuurlijke
// verhoudingen: lange poten, één bult, een lange hals die laag uit de borst komt, een kleine kop met een rechte neus.
//
// De loop is een telgang, zoals bij een echte kameel: de twee poten aan dezelfde kant gaan samen naar voren, de
// achterpoot een fractie eerder dan de voorpoot. Elke poot heeft drie delen (boven, onder, voetzool). De hoeken komen
// uit het pad van de voet (omgekeerde kinematica): een voet die staat, blijft op zijn plek op de grond; de romp deint
// licht mee. De voorknie buigt naar voren, de hak van de achterpoot naar achteren.
//
// Dit bestand werkt in de browser en in Node (scripts/ontwerp-export.mjs). Geen afhankelijkheden.

export const KAMEEL_VAK = { x: 14, y: 4, b: 196, h: 172 }; // viewBox waar de staande kameel in past
export const GROND = 172;

const VP = { x: 137, y: 104 }; // voorpoot: draaipunt bij de elleboog
const AP = { x: 58, y: 97 }; // achterpoot: draaipunt in de flank
const VOOR = { a: 36, b: 26, voet: 6 }; // bovenbeen, onderbeen, hoogte van de voetzool
const HAK = { x: -8, y: 35 }; // hak ten opzichte van het draaipunt (de achterpoot staat in rust licht naar achteren)
const ACHTER = { a: Math.hypot(HAK.x, HAK.y), b: 34, voet: 6, rust: Math.atan2(-HAK.x, HAK.y) };
const VER = { dx: 6, dy: -1.2 }; // de poten aan de andere kant staan iets verder naar voren (diepte)

const rad = (g) => (g * Math.PI) / 180;
const gr = (r) => (r * 180) / Math.PI;
const klem = (v, a, b) => Math.max(a, Math.min(b, v));
const frac = (v) => v - Math.floor(v);
const n = (v) => +v.toFixed(2);

/** Twee-delige poot: hoeken (in radialen, + = voet naar achteren) om de voet op (x, y) onder het draaipunt te zetten. */
function ik(x, y, a, b, knieVoor) {
  let d = Math.hypot(x, y);
  const max = a + b - 0.0005;
  if (d > max) { x *= max / d; y *= max / d; d = max; }
  const beta = Math.atan2(-x, y);
  const fa = Math.acos(klem((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const au = beta + (knieVoor ? -fa : fa);
  const kx = -a * Math.sin(au), ky = a * Math.cos(au);
  return { au, al: Math.atan2(-(x - kx), y - ky) };
}

export const LOOP = {
  steun: 0.62, // deel van de cyclus dat een voet op de grond staat (wandelen: ruim de helft)
  stap: 20, // halve staplengte van een steunfase, in eenheden van de tekening
  deining: 1.9, // de romp zakt bij elke stap een fractie
  // Afstand die de kameel per volledige cyclus aflegt. Hiermee beweegt de kameel precies zo snel als zijn voeten.
  get schrede() { return (2 * this.stap) / this.steun; },
};

/**
 * De houding op een moment in de loop (fase 0–1). Geeft per poot de drie hoeken in graden, plus deining, knik van de
 * hals en zwaai van de staart. `stil: true` geeft de rusthouding (alle vier de poten recht onder de romp).
 */
export function houding(fase, opt = {}) {
  if (opt.stil) {
    const r = { b: 0, o: 0, v: 0 };
    return { vn: r, an: r, vv: r, av: r, zak: 0, hals: 0, staart: 0 };
  }
  const f = frac(fase);
  const zak = LOOP.deining * (1 + Math.cos(4 * Math.PI * (f - (LOOP.steun - 0.5) / 2)));
  const poot = (verschuiving, achter) => {
    const p = frac(f + verschuiving);
    const midden = achter ? 5 : 0;
    let x, til = 0, zool = 0;
    if (p < LOOP.steun) {
      const s = p / LOOP.steun;
      x = midden + LOOP.stap * (1 - 2 * s);
      if (s > 0.88) zool = ((s - 0.88) / 0.12) * 9; // de hiel komt los vlak voor de voet optilt
    } else {
      const s = (p - LOOP.steun) / (1 - LOOP.steun);
      const e = s * s * (3 - 2 * s);
      x = midden - LOOP.stap + 2 * LOOP.stap * e;
      const boog = Math.pow(Math.sin(Math.PI * Math.pow(s, 0.85)), 1.15);
      til = (achter ? 8.5 : 10.5) * boog;
      zool = 9 * (1 - s) * (1 - s) + 30 * Math.sin(Math.PI * s) * (1 - s) - 9 * Math.sin(Math.PI * s) * s;
    }
    if (achter) {
      const r = ik(HAK.x + x, HAK.y + ACHTER.b - zak - til, ACHTER.a, ACHTER.b, false);
      const b = gr(r.au - ACHTER.rust), o = gr(r.al);
      return { b: n(b), o: n(o - b), v: n(zool - o) };
    }
    const r = ik(x, VOOR.a + VOOR.b - zak - til, VOOR.a, VOOR.b, true);
    const b = gr(r.au), o = gr(r.al);
    return { b: n(b), o: n(o - b), v: n(zool - o) };
  };
  return {
    vn: poot(0, false), an: poot(0.06, true), vv: poot(0.5, false), av: poot(0.56, true),
    zak: n(zak),
    hals: n(1.4 * Math.sin(4 * Math.PI * (f - 0.02))),
    staart: n(3.5 * Math.sin(2 * Math.PI * f) + 2),
  };
}

/** De fase waarin de kameel het mooist ‘in de pas’ staat: beide paren gespreid, alle vier de poten los van elkaar. */
export const POSE = 0.555;

/**
 * Waar staat de kogel (het gewricht boven de voetzool) van een poot op een moment in de loop? Rekent de hoeken terug
 * naar een plek (voorwaartse kinematica), los van de berekening hierboven. Voor tests: staat de voet op de grond, blijft
 * hij op zijn plek? `poot`: vn, an (deze kant: voor, achter), vv, av (andere kant). x ten opzichte van de romp.
 */
export function kogel(fase, poot) {
  const h = houding(fase), p = h[poot], achter = poot[0] === "a", ver = poot[1] === "v";
  const draai = achter ? AP : VP;
  const b = rad(p.b), o = rad(p.b + p.o);
  const kx = achter ? HAK.x * Math.cos(b) - HAK.y * Math.sin(b) : -VOOR.a * Math.sin(b);
  const ky = achter ? HAK.x * Math.sin(b) + HAK.y * Math.cos(b) : VOOR.a * Math.cos(b);
  const lang = achter ? ACHTER.b : VOOR.b;
  return {
    x: draai.x + (ver ? VER.dx : 0) + kx - lang * Math.sin(o),
    y: draai.y + (ver ? VER.dy : 0) + h.zak + ky + lang * Math.cos(o),
    zool: p.b + p.o + p.v, // stand van de voetzool: 0 = plat
    steunt: frac(fase + { vn: 0, an: 0.06, vv: 0.5, av: 0.56 }[poot]) < LOOP.steun,
    grond: GROND - (achter ? ACHTER.voet : VOOR.voet) + (ver ? VER.dy : 0),
  };
}

// ---- vormen -----------------------------------------------------------------------------------------------------

const ROMP =
  "M42,68 C45,60 52,56 61,55 C67,54.5 71,49 76,44 C81,38.5 88,35 95,36 C103,37 108,44 112,51 C115,56 120,59.5 127,61.5 " +
  "C133,63 138,65 141,68 C149,76 152,88 150,98 C149,102 147,105 143,106.5 C136,108 128,106 120,105 " +
  "C106,103 92,100.5 80,96.5 C74,94.5 69,93.5 64,93.5 C56,93.5 48,91 44.5,84 C42.5,79 41.5,73 42,68 Z";

// Hals en kop als één vorm; de voet van de hals steekt ruim in de romp, zodat hij licht kan knikken zonder naad.
const HALS =
  "M124,68 C133,64.5 141,63.5 145,59.4 C149,54 151.5,47.5 153.6,42 C155.2,37 156.6,32.5 158,29.2 C158.8,26.6 160,24 161.5,22 " +
  "C161.2,19.6 161.8,16.6 163.2,15.2 C164.9,15.5 165.9,17.7 166.1,20 C169.6,19.7 174,20.8 178.4,22.8 C181.8,24.3 184.8,26 186.6,27.9 " +
  "C188.5,29.7 189.1,32.2 188,34.1 C187.2,35.5 185.8,36.5 184.2,37 C182.2,37.6 180.4,37.2 178.6,36.6 C177,36 175.6,35.8 174.4,36.1 C172.4,36.6 170.6,37.8 169.4,39.6 " +
  "C167.6,42.6 165.8,44.6 164.4,47 C162.2,53 160.6,59 159,64.6 C157,74 154,90 149.5,102 C141,103 128,92 124,68 Z";
const HALS_DRAAI = { x: 142, y: 82 };

const STAART = "M43.4,65 C39.6,68 37.8,76 37.9,90 C37.9,95 37.4,99.5 36,104 C38.6,102.6 40.2,99 40.3,94.6 C40.4,82 41.2,73.4 45,68.6 Z";
const STAART_DRAAI = { x: 43.5, y: 66 };

function pootVormen(g) {
  const w = g;
  // Voetzool ten opzichte van de kogel (0,0); de grond ligt op y = 6. Hiel achter, tenen naar voren.
  const zool =
    `M${n(-2.6 * w)},-1.6 C${n(-3.8 * w)},0.4 ${n(-4.4 * w)},2.8 ${n(-4.4 * w)},4.4 C${n(-4.4 * w)},5.5 ${n(-3.7 * w)},6 ${n(-2.7 * w)},6 ` +
    `L${n(4.6 + w)},6 C${n(6.4 + w)},6 ${n(6.8 + w)},4.5 ${n(5.7 + w)},3.3 C${n(4.2 + w)},1.6 ${n(2.6 + w)},0.2 ${n(2.6 * w)},-1.6 Z`;
  return {
    voorBoven: `M${n(-6.4 * w)},-12 C${n(-6.2 * w)},4 ${n(-4.6 * w)},22 ${n(-3.5 * w)},36 L${n(3.5 * w)},36 C${n(4.2 * w)},24 ${n(6 * w)},8 ${n(6.2 * w)},-12 Z`,
    voorKnie: n(3.9 * w),
    voorOnder: `M${n(-3.3 * w)},0 L${n(-2.6 * w)},${VOOR.b} L${n(2.6 * w)},${VOOR.b} L${n(3.3 * w)},0 Z`,
    achterBoven:
      `M-11.4,-14 L9,-12 C8.8,-3 ${n(6 + w)},6 ${n(2.6 + w)},14 C${n(w)},20 ${n(-3.4 + w)},27 ${n(HAK.x + 3.3 * w)},${HAK.y - 1} ` +
      `L${n(HAK.x - 4.2 * w)},${HAK.y + 1.6} C${n(-11.9 - 0.6 * w)},28 ${n(-11.7 - 0.6 * w)},20 ${n(-11.7 - 0.5 * w)},12 C-12.3,4 -12.2,-5 -11.4,-14 Z`,
    achterHak: n(4 * w),
    achterOnder: `M${n(-3.3 * w)},0 L${n(-2.6 * w)},${ACHTER.b} L${n(2.6 * w)},${ACHTER.b} L${n(3.3 * w)},0 Z`,
    zool,
    kogel: n(2.9 * w),
  };
}

function poot(klas, achter, ver, h, v) {
  const p = achter ? AP : VP;
  const x = p.x + (ver ? VER.dx : 0), y = p.y + (ver ? VER.dy : 0);
  const k = achter ? HAK : { x: 0, y: VOOR.a };
  const lang = achter ? ACHTER.b : VOOR.b;
  return (
    `<g class="k-poot ${klas}" transform="translate(${x} ${y})"><g class="k-b" transform="rotate(${h.b})">` +
    `<path d="${achter ? v.achterBoven : v.voorBoven}"/><circle cx="${k.x}" cy="${k.y}" r="${achter ? v.achterHak : v.voorKnie}"/>` +
    `<g transform="translate(${k.x} ${k.y})"><g class="k-o" transform="rotate(${h.o})"><path d="${achter ? v.achterOnder : v.voorOnder}"/>` +
    `<circle cx="0" cy="${lang}" r="${v.kogel}"/>` +
    `<g transform="translate(0 ${lang})"><g class="k-v" transform="rotate(${h.v})"><path d="${v.zool}"/></g></g>` +
    `</g></g></g></g>`
  );
}

/**
 * De kameel als SVG-groep (zonder <svg>), in het vak KAMEEL_VAK, voeten op y = GROND.
 * @param opt.fase     moment in de loop (standaard de logohouding POSE); opt.stil = staand
 * @param opt.kleur    vulkleur (standaard currentColor)
 * @param opt.ver      kleur van de poten aan de andere kant (standaard gelijk aan kleur: één silhouet)
 * @param opt.gewicht  dikte van de poten (1 = normaal; 1.25–1.5 voor kleine formaten)
 * @param opt.dek      kleur van een zadeldek (weglaten = geen dek)
 * @param opt.oog      kleur van het oog (weglaten = geen oog)
 * @param opt.omlijning dikte van een rand in dezelfde kleur (zie hieronder)
 */
export function kameel(opt = {}) {
  const h = opt.houding || houding(opt.fase ?? POSE, { stil: opt.stil });
  const v = pootVormen(opt.gewicht || 1);
  const kleur = opt.kleur || "currentColor";
  const ver = opt.ver || kleur;
  // Omlijning: dezelfde vormen met een rand eromheen (in de kleur van de achtergrond), om de kameel los te houden van
  // wat erachter staat. Teken eerst de omlijning, daarna de kameel zelf.
  const rand = opt.omlijning ? ` stroke="${kleur}" stroke-width="${opt.omlijning}" stroke-linejoin="round" stroke-linecap="round"` : "";
  const dek = opt.dek
    ? `<path class="k-dek" fill="${opt.dek}" stroke="none" d="M76,44 C81,38.5 88,35 95,36 C103,37 108,44 112,51 C113.4,60 113,70 111,79 C99,83 84,82 73,77.5 C71.5,66 72.5,54 76,44 Z"/>` +
      (opt.dekRand ? `<path class="k-dekrand" fill="none" stroke="${opt.dekRand}" stroke-width="1.6" stroke-linecap="round" d="M73.6,72.4 C85,76.6 99,77.4 111.6,74"/>` : "")
    : "";
  const oog = opt.oog ? `<circle class="k-oog" cx="174.2" cy="26" r="1.3" fill="${opt.oog}"/>` : "";
  return (
    `<g class="kameel" fill="${kleur}"${rand}><g class="k-lijf" transform="translate(0 ${h.zak})">` +
    `<g class="k-ver" fill="${ver}">${poot("k-vv", false, true, h.vv, v)}${poot("k-av", true, true, h.av, v)}</g>` +
    `<g transform="translate(${STAART_DRAAI.x} ${STAART_DRAAI.y})"><g class="k-staart" transform="rotate(${h.staart})"><path transform="translate(${-STAART_DRAAI.x} ${-STAART_DRAAI.y})" d="${STAART}"/></g></g>` +
    `<path class="k-romp" d="${ROMP}"/>` +
    `<g transform="translate(${HALS_DRAAI.x} ${HALS_DRAAI.y})"><g class="k-hals" transform="rotate(${h.hals})"><g transform="translate(${-HALS_DRAAI.x} ${-HALS_DRAAI.y})"><path d="${HALS}"/>${oog}</g></g></g>` +
    `${poot("k-vn", false, false, h.vn, v)}${poot("k-an", true, false, h.an, v)}${dek}` +
    `</g></g>`
  );
}

/** Zet een houding op een kameel die al in de pagina staat (voor animaties met requestAnimationFrame). */
export function zetHouding(el, h) {
  const zet = (sel, t) => { for (const e of el.querySelectorAll(sel)) e.setAttribute("transform", t); };
  zet(".k-lijf", `translate(0 ${h.zak})`);
  zet(".k-hals", `rotate(${h.hals})`);
  zet(".k-staart", `rotate(${h.staart})`);
  for (const p of ["vn", "an", "vv", "av"]) {
    zet(`.k-${p} .k-b`, `rotate(${h[p].b})`);
    zet(`.k-${p} .k-o`, `rotate(${h[p].o})`);
    zet(`.k-${p} .k-v`, `rotate(${h[p].v})`);
  }
}

/**
 * CSS-keyframes voor een doorlopende loop zonder JavaScript (losse SVG-bestanden, de reisgenoot op de website).
 * `duur` in seconden per cyclus. De regels staan achter `voorvoegsel` (bijvoorbeeld een id), zodat twee kamelen op
 * één pagina elkaar niet raken. Bij ‘verminder beweging’ staat de kameel stil in de logohouding.
 */
export function loopCss(voorvoegsel, duur = 1.9, stappen = 28) {
  const delen = { lijf: [], hals: [], staart: [] };
  for (const p of ["vn", "an", "vv", "av"]) for (const d of ["b", "o", "v"]) delen[`${p}-${d}`] = [];
  for (let i = 0; i <= stappen; i++) {
    const h = houding(i / stappen), pct = n((i / stappen) * 100);
    delen.lijf.push(`${pct}%{transform:translate(0,${h.zak}px)}`);
    delen.hals.push(`${pct}%{transform:rotate(${h.hals}deg)}`);
    delen.staart.push(`${pct}%{transform:rotate(${h.staart}deg)}`);
    for (const p of ["vn", "an", "vv", "av"]) for (const d of ["b", "o", "v"]) delen[`${p}-${d}`].push(`${pct}%{transform:rotate(${h[p][d]}deg)}`);
  }
  const naam = (d) => `kl-${voorvoegsel.replace(/[^a-z0-9]/gi, "")}-${d}`;
  let css = "";
  for (const [d, kf] of Object.entries(delen)) css += `@keyframes ${naam(d)}{${kf.join("")}}`;
  const regel = (sel, d) => `${voorvoegsel} ${sel}{animation:${naam(d)} ${duur}s linear infinite}`;
  css += regel(".k-lijf", "lijf") + regel(".k-hals", "hals") + regel(".k-staart", "staart");
  for (const p of ["vn", "an", "vv", "av"]) css += regel(`.k-${p} .k-b`, `${p}-b`) + regel(`.k-${p} .k-o`, `${p}-o`) + regel(`.k-${p} .k-v`, `${p}-v`);
  css += `@media (prefers-reduced-motion:reduce){${voorvoegsel} *{animation:none!important}}`;
  return css;
}
