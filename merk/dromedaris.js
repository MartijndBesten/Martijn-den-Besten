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
// Centrale bron: het beeldmerk (beeldmerk.js), de reisgenoot op de kaart en in de tijdlijn (reisgenoot.js) en het
// ontwerparchief (archief/) tekenen allemaal deze ene dromedaris. Werkt in de browser en in Node. Geen afhankelijkheden.
// (In de code heet hij nog ‘kameel’: de klassen .kameel en .k-… zijn de haakjes voor CSS en animatie.)

export const KAMEEL_VAK = { x: 14, y: 4, b: 200, h: 172 }; // viewBox waar de staande kameel in past
export const GROND = 172;
export const MIDDEN = 115; // het midden van het silhouet (van staart tot neus), voor het uitlijnen in een beeldmerk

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
  "M43,66 C45.5,60.5 52,57.4 60.4,56.2 C65.4,55.4 69.4,51.4 72.8,46.2 C77,39.6 83.2,32 90.5,32 C97.8,32 102.8,38.6 107.2,46.2 " +
  "C110.6,52 115.5,57.6 122,60 C127,61.8 132,62.6 136,64.4 C146,69.5 152,84 150.4,96.4 C149.6,100.8 147.6,103.6 143.6,104.8 " +
  "C137,106.2 129,104.6 121,103.4 C107,101.2 93,98 81,93.8 C75,91.8 70,91 65,91 C56.5,91 48.6,89 45,83 C42.8,78.4 42,72 43,66 Z";

// Hals en kop als één vorm; de voet van de hals steekt ruim in de romp, zodat hij licht kan knikken zonder naad.
// De hals komt laag uit de borst, buigt naar voren en draagt de kop hoog; de onderkant is licht bol, de bovenkant hol.
const HALS =
  "M124,68 C132,65.6 141,65.4 147.4,63 C152.4,61 155.6,54.6 157.6,47.6 C159.4,41 161.8,32 166.6,22.4 " +
  "C166,20 166.4,17 167.8,15.2 C169.5,16.2 170.4,18.6 170.5,21 C172.4,20.4 175,20.7 177.2,21.8 C181,23.7 185.2,25.2 189,27.2 " +
  "C191.4,28.5 193.6,30.2 193.9,32.4 C194.1,34.1 193.1,35.4 191.5,35.9 C190.4,36.2 189.6,37.2 188.2,37.4 C186.4,37.7 184.6,37.1 182.8,36.4 " +
  "C180.2,34.7 177.4,34 175.2,34.7 C173.4,35.6 172.2,38.6 171.4,42 C169.6,47 168.4,52.6 167.4,58 C166,65.6 164.4,73 160.6,80.6 " +
  "C157.4,87 153.6,94 149.6,101.6 C141,103 128,92 124,68 Z";
const HALS_DRAAI = { x: 142, y: 82 };

const STAART = "M43.6,64.6 C40.2,66.8 38.4,73 38.2,84 C38.1,89 37.6,93.6 36.2,98.4 C36,99.6 36.6,100.2 37.6,99.6 C39.8,97.6 40.9,94 41,89.6 C41.2,80 42,72.6 45.2,68 Z";
const STAART_DRAAI = { x: 43.8, y: 65.6 };

function pootVormen(g) {
  const w = g;
  // Voetzool ten opzichte van de kogel (0,0); de grond ligt op y = 6. Hiel achter, tenen naar voren.
  const zool =
    `M${n(-2.4 * w)},-1.4 C${n(-3.4 * w)},0.4 ${n(-4 * w)},2.6 ${n(-4 * w)},4.2 C${n(-4 * w)},5.4 ${n(-3.3 * w)},6 ${n(-2.4 * w)},6 ` +
    `L${n(4.2 + w)},6 C${n(5.9 + w)},6 ${n(6.3 + w)},4.7 ${n(5.3 + w)},3.6 C${n(3.9 + w)},2 ${n(2.5 + w)},0.4 ${n(2.4 * w)},-1.4 Z`;
  return {
    // Onderarm: achter een lichte spierbolling, voor bijna recht.
    voorBoven: `M${n(-6.2 * w)},-12 C${n(-6.6 * w)},2 ${n(-4.6 * w)},20 ${n(-3 * w)},36 L${n(3 * w)},36 C${n(3.4 * w)},24 ${n(4.5 * w)},10 ${n(5.2 * w)},-12 Z`,
    voorKnie: n(3.5 * w),
    voorOnder: `M${n(-2.9 * w)},0 C${n(-2.5 * w)},9 ${n(-2.2 * w)},18 ${n(-2.15 * w)},${VOOR.b} L${n(2.15 * w)},${VOOR.b} C${n(2.2 * w)},18 ${n(2.5 * w)},9 ${n(2.9 * w)},0 Z`,
    achterBoven:
      `M-11.4,-14 L9,-12 C8.2,-3 ${n(4.4 + w)},6 ${n(1.2 + w)},14 C${n(-1.4 + w)},20 ${n(-4.2 + w)},27 ${n(HAK.x + 2.9 * w)},${HAK.y - 1} ` +
      `L${n(HAK.x - 3.8 * w)},${HAK.y + 1.6} C${n(-11.6 - 0.6 * w)},28 ${n(-11.5 - 0.6 * w)},20 ${n(-11.7 - 0.5 * w)},12 C-12.3,4 -12.2,-5 -11.4,-14 Z`,
    achterHak: n(3.6 * w),
    achterOnder: `M${n(-2.9 * w)},0 C${n(-2.5 * w)},12 ${n(-2.2 * w)},24 ${n(-2.15 * w)},${ACHTER.b} L${n(2.15 * w)},${ACHTER.b} C${n(2.2 * w)},24 ${n(2.5 * w)},12 ${n(2.9 * w)},0 Z`,
    zool,
    kogel: n(2.5 * w),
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
    ? `<path class="k-dek" fill="${opt.dek}" stroke="none" d="M72.8,46.2 C77,39.6 83.2,32 90.5,32 C97.8,32 102.8,38.6 107.2,46.2 C108.9,49.2 110.6,52.2 112.6,54.6 C113.6,62.6 113,71 111,79 C99,83 84,82 73,77.5 C71.2,67 71.2,56 73,46.5 Z"/>` +
      (opt.dekRand ? `<path class="k-dekrand" fill="none" stroke="${opt.dekRand}" stroke-width="1.6" stroke-linecap="round" d="M73.4,72.4 C85,76.6 99,77.4 111.8,74"/>` : "")
    : "";
  const oog = opt.oog ? `<circle class="k-oog" cx="178.6" cy="26" r="1.2" fill="${opt.oog}"/>` : "";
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

/** De dromedaris: dezelfde functie onder zijn eigen naam. */
export const dromedaris = kameel;
