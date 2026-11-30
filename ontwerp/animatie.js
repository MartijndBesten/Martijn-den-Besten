// Bijbelreis – beeldmerk in beweging. Elke animatie stuurt een beeldmerk aan dat met { anim: true } is getekend
// (merk.js): de kameel loopt met zijn echte pas (kameel.js) en beweegt precies zo snel als zijn voeten, de ster komt
// op, licht op of groeit. Elke animatie eindigt exact in het stilstaande beeldmerk.
//
// Toegankelijkheid: staat ‘verminder beweging’ aan, dan speelt niets vanzelf; het beeldmerk staat dan meteen in zijn
// eindstand. (Bewust opnieuw afspelen kan wel: speel(…, { toch: true }).)
import { houding, zetHouding, LOOP, POSE, MIDDEN } from "./kameel.js";

export const SCHREDE_DUUR = 1.65; // seconden per volledige pas: rustig wandelen
const klem = (v) => Math.max(0, Math.min(1, v));
const zacht = (v) => { v = klem(v); return v * v * (3 - 2 * v); };
const uit = (v) => 1 - Math.pow(1 - klem(v), 3);
const bel = (v) => { v = klem(v); return Math.sin(Math.PI * v); };
const deel = (t, van, tot) => klem((t - van) / (tot - van));

export const wilRust = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function onderdelen(svg) {
  const q = (s) => svg.querySelector(s);
  return {
    svg, kameel: q(".m-kameel"), ster: q(".m-ster"), gloed: q(".m-gloed"), flits: q(".m-flits"), facetten: [...svg.querySelectorAll(".m-facet")],
    weg: q(".m-weg"), rand: q(".m-rand"), duin: q(".m-duin"), keien: q(".m-keien"), sterren: q(".m-sterren"), venster: q(".m-venster"),
  };
}

function zetKameel(d, fase, dx = 0, dy = 0, dekking = 1) {
  if (!d.kameel) return;
  const k = d.kameel.dataset;
  d.kameel.setAttribute("transform", `translate(${(+k.x + dx).toFixed(2)} ${(+k.y + dy).toFixed(2)}) scale(${k.s})`);
  d.kameel.setAttribute("opacity", dekking.toFixed(3));
  zetHouding(d.kameel, houding(fase));
}
function zetSter(d, schaal = 1, draai = 0, dekking = 1) {
  if (!d.ster) return;
  const { cx, cy } = d.ster.dataset;
  d.ster.setAttribute("transform", schaal === 1 && !draai ? "" : `translate(${cx} ${cy}) rotate(${draai.toFixed(2)}) scale(${schaal.toFixed(4)}) translate(${-cx} ${-cy})`);
  d.ster.setAttribute("opacity", dekking.toFixed(3));
}
const zetDekking = (el, v) => el && el.setAttribute("opacity", klem(v).toFixed(3));

/**
 * Aanlopen en tot stilstand komen: geeft het aantal schreden dat de kameel nog van zijn eindpunt af is.
 * Eerst een vast tempo, vanaf `rem` vloeiend uitlopen. Positie en pas hangen aan elkaar: de voeten glijden niet.
 */
function nogTeGaan(u, schreden, rem = 0.55) {
  u = klem(u);
  const v0 = schreden / (rem + (1 - rem) / 2);
  const gedaan = u < rem ? v0 * u : v0 * rem + v0 * (u - rem - (u - rem) ** 2 / (2 * (1 - rem)));
  return Math.max(0, schreden - gedaan);
}
const loopDuur = (schreden, rem = 0.55) => (schreden / (rem + (1 - rem) / 2)) * SCHREDE_DUUR;
const stap = (d) => LOOP.schrede * +d.kameel.dataset.s;

function rust(d) {
  zetKameel(d, POSE);
  zetSter(d);
  zetDekking(d.gloed, 0); zetDekking(d.flits, 0);
  d.facetten.forEach((f) => f.setAttribute("opacity", "1"));
  if (d.weg) d.weg.removeAttribute("transform");
  if (d.rand) { d.rand.removeAttribute("stroke-dasharray"); d.rand.removeAttribute("stroke-dashoffset"); }
  for (const e of [d.keien, d.sterren]) if (e) e.removeAttribute("transform");
  zetDekking(d.venster, 1);
  if (d.duin) zetDekking(d.duin, 1);
}

// De horizon van ontwerp D (merk.js: M22,440 Q256,384 490,440): hoogte van de grond op x.
const horizon = (x) => { const u = klem((x - 22) / 468); return 440 - 112 * u * (1 - u); };

/**
 * De animaties per ontwerp. `duur` in seconden, `teken(d, t)` zet het beeld op tijdstip t.
 * Daarna (als `doorlopend` is gevraagd) blijft de kameel op zijn plek wandelen: `loop(d, t)`.
 */
export const ANIMATIES = {
  a: {
    naam: "De ster komt op",
    uitleg: "De ster draait en groeit rustig in beeld; de facetten lichten één voor één op.",
    duur: 2.4,
    teken(d, t) {
      const op = uit(deel(t, 0, 1.3));
      zetSter(d, 0.6 + 0.4 * op, -32 * (1 - op), zacht(deel(t, 0, 0.5)));
      d.facetten.forEach((f, i) => f.setAttribute("opacity", zacht(deel(t, 0.35 + i * 0.1, 0.8 + i * 0.1)).toFixed(3)));
      zetDekking(d.gloed, 0.9 * bel(deel(t, 0.9, 2.4)));
      zetDekking(d.flits, 0.42 * bel(deel(t, 1.2, 2.0)));
    },
  },
  b: {
    naam: "De kameel loopt de ster binnen",
    uitleg: "De kameel komt van links de ster in en komt in het hart tot stilstand.",
    schreden: 2.0,
    get duur() { return 0.4 + loopDuur(this.schreden) + 0.5; },
    teken(d, t) {
      const lang = loopDuur(this.schreden), rest = nogTeGaan(deel(t, 0.4, 0.4 + lang), this.schreden);
      zetSter(d, 0.94 + 0.06 * uit(deel(t, 0, 0.7)), 0, zacht(deel(t, 0, 0.45)));
      zetKameel(d, POSE - rest, -rest * stap(d));
      zetDekking(d.flits, 0.3 * bel(deel(t, 0.4 + lang - 0.2, this.duur)));
    },
  },
  c: {
    naam: "De kameel loopt door de ster",
    uitleg: "De kameel wandelt van links door de onderste straal; de ster licht op als hij er is.",
    schreden: 2.35,
    get duur() { return 0.3 + loopDuur(this.schreden) + 0.9; },
    teken(d, t) {
      const lang = loopDuur(this.schreden), u = deel(t, 0.3, 0.3 + lang), rest = nogTeGaan(u, this.schreden);
      zetSter(d, 1, 0, 1);
      zetKameel(d, POSE - rest, -rest * stap(d), zacht(deel(t, 0.3, 0.9)));
      // Het licht komt op terwijl de kameel de straal nadert en zakt daarna terug naar rust.
      const licht = zacht(deel(u, 0.45, 0.95)) * (1 - zacht(deel(t, 0.3 + lang + 0.15, this.duur)));
      zetDekking(d.gloed, licht);
      zetDekking(d.flits, 0.4 * licht);
    },
  },
  d: {
    naam: "De ster ontstaat onderweg",
    uitleg: "De kameel vervolgt zijn weg langs de horizon; intussen groeit de ster aan de hemel.",
    schreden: 2.35,
    get duur() { return 0.3 + loopDuur(this.schreden) + 0.9; },
    teken(d, t) {
      const lang = loopDuur(this.schreden), rest = nogTeGaan(deel(t, 0.3, 0.3 + lang), this.schreden);
      const k = d.kameel.dataset, dx = -rest * stap(d);
      const midden = +k.x + MIDDEN * +k.s;
      zetKameel(d, POSE - rest, dx, horizon(midden + dx) - horizon(midden), zacht(deel(t, 0.3, 0.9)));
      if (d.weg) d.weg.setAttribute("transform", `translate(22 0) scale(${uit(deel(t, 0, 1.6)).toFixed(4)} 1) translate(-22 0)`);
      const groei = zacht(deel(t, 0.9, 0.3 + lang));
      zetSter(d, 0.12 + 0.88 * groei, -45 * (1 - groei), zacht(deel(t, 0.9, 1.8)));
      d.facetten.forEach((f) => f.setAttribute("opacity", zacht(deel(groei, 0.5, 1)).toFixed(3)));
      zetDekking(d.gloed, 0.3 * groei + 0.6 * bel(deel(t, 0.3 + lang - 0.4, this.duur)) - 0.3 * zacht(deel(t, 0.3 + lang, this.duur)));
      zetDekking(d.flits, 0.35 * bel(deel(t, 0.3 + lang - 0.3, this.duur)));
    },
  },
  e: {
    naam: "Het venster gaat open",
    uitleg: "De stralen groeien, de ring sluit zich en in het venster wandelt de kameel door.",
    duur: 3.2,
    teken(d, t) {
      const op = uit(deel(t, 0, 1.3));
      zetSter(d, 0.35 + 0.65 * op, -20 * (1 - op), zacht(deel(t, 0, 0.5)));
      if (d.rand) {
        const omtrek = 2 * Math.PI * +d.rand.getAttribute("r");
        d.rand.setAttribute("stroke-dasharray", omtrek.toFixed(1));
        d.rand.setAttribute("stroke-dashoffset", (omtrek * (1 - zacht(deel(t, 0.3, 1.7)))).toFixed(1));
      }
      const zicht = zacht(deel(t, 0.9, 2.1));
      zetDekking(d.venster, zacht(deel(t, 0.2, 1.1)));
      zetDekking(d.duin, zicht);
      this.loop(d, t, zicht);
      zetDekking(d.flits, 0.3 * bel(deel(t, 1.5, 2.6)));
    },
    // In het venster loopt de kameel op zijn plek; de keien op de grond schuiven mee met zijn voeten.
    loop(d, t, dekking = 1) {
      const pas = t / SCHREDE_DUUR;
      zetKameel(d, POSE + pas, 0, 0, dekking);
      const weg = pas * stap(d);
      if (d.keien) d.keien.setAttribute("transform", `translate(${(-(weg % 300) + (weg % 300 > 190 ? 300 : 0)).toFixed(2)} 0)`);
      if (d.sterren) d.sterren.setAttribute("transform", `translate(${(-((weg * 0.06) % 40)).toFixed(2)} 0)`);
    },
  },
};

// ---- ronde 2 (F–J): de kameel is een uitsparing in de ster en alleen daarbinnen te zien ---------------------------------
// De baan loopt van de ene punt van de ster naar de andere. Bij de punten is de ster te smal om een kameel te tonen:
// daar is hij nog niet (of niet meer) te zien en wordt hij al lopend zichtbaar. Zo verschijnt hij vloeiend aan de ene
// zijde en verdwijnt hij aan de andere; de herhaling valt in het onzichtbare deel en is dus nergens te zien.
function baan(d) {
  const k = d.kameel.dataset, st = d.ster.dataset;
  const rust = +k.x + MIDDEN * +k.s, rh = +st.rh;
  const start = +st.cx - 0.74 * rh, eind = +st.cx + 0.74 * rh + (rust - +st.cx) * 2; // even ver voor als na de rustplek
  return { rust, start, eind, lang: eind - start, rand: 0.3 * (eind - start) };
}
const zichtbaar = (b, x) => zacht((x - b.start) / b.rand) * zacht((b.eind - x) / b.rand);
const uitgespaard = (naam, uitleg) => ({
  naam, uitleg,
  get duur() { return 0.5 + this.loopTijd + 0.6; },
  loopTijd: 5.2,
  // Opening: de kameel komt van links de ster in en komt op zijn plek tot stilstand.
  teken(d, t) {
    const b = baan(d), schreden = (b.rust - b.start) / stap(d);
    this.loopTijd = loopDuur(schreden);
    const rest = nogTeGaan(deel(t, 0.5, 0.5 + this.loopTijd), schreden), x = b.rust - rest * stap(d);
    zetSter(d, 0.94 + 0.06 * uit(deel(t, 0, 0.8)), 0, zacht(deel(t, 0, 0.5)));
    zetKameel(d, POSE - rest, x - b.rust, 0, zacht((x - b.start) / b.rand));
    zetDekking(d.flits, 0.16 * bel(deel(t, 0.5 + this.loopTijd - 0.2, this.duur)));
  },
  // Doorlopend: vanaf zijn plek loopt de kameel rechts de ster uit, komt links weer op en loopt door.
  loop(d, t) {
    const b = baan(d), pas = t / SCHREDE_DUUR;
    const x = b.start + ((((b.rust - b.start + pas * stap(d)) % b.lang) + b.lang) % b.lang);
    zetKameel(d, POSE + pas, x - b.rust, 0, zichtbaar(b, x));
    // De ster licht heel zacht op terwijl hij door het hart loopt.
    zetDekking(d.flits, 0.09 * Math.pow(zichtbaar(b, x), 2) * (1 - Math.min(1, Math.abs(x - b.rust) / (0.32 * b.lang))));
  },
});
Object.assign(ANIMATIES, {
  f: uitgespaard("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  g: uitgespaard("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  h: uitgespaard("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  i: uitgespaard("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  h1: uitgespaard("De dromedaris loopt door de ster", "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op."),
  h2: uitgespaard("De dromedaris loopt door de ster", "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op."),
  h3: uitgespaard("De dromedaris loopt door de ster", "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op."),
  j: uitgespaard("De kameel blijft door de ster wandelen", "De ster is de weg: de kameel komt aan de ene punt op, loopt door het hart en gaat aan de andere punt weg. Dan begint hij opnieuw."),
});

// Doorlopend wandelen op de plaats voor de ontwerpen zonder eigen loop: de pas loopt door, de ster ademt heel licht.
function gewoneLoop(d, t) {
  if (d.kameel) zetKameel(d, POSE + t / SCHREDE_DUUR);
  zetDekking(d.flits, 0.1 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 5)));
}

/**
 * Speelt de animatie van een ontwerp af op een beeldmerk in de pagina.
 * @param opt.doorlopend  na de animatie blijft de kameel wandelen (voor de website)
 * @param opt.alleenLoop  sla de openingsanimatie over
 * @param opt.toch        ook afspelen als ‘verminder beweging’ aanstaat (bewuste tik van de gebruiker)
 * @param opt.klaar       wordt aangeroepen als de openingsanimatie af is
 * @returns { stop() }    stopt en zet het beeldmerk in rust
 */
export function speel(svg, letter, opt = {}) {
  const a = ANIMATIES[letter], d = onderdelen(svg);
  let bezig = true, id = 0, begin = null;
  const klaar = () => { if (opt.klaar) opt.klaar(); };
  if (wilRust() && !opt.toch) { rust(d); klaar(); return { stop() {} }; }
  const intro = opt.alleenLoop ? 0 : a.duur;
  const beeld = (nu) => {
    if (!bezig) return;
    if (begin === null) begin = nu;
    const t = (nu - begin) / 1000;
    if (t < intro) a.teken(d, t);
    else if (opt.doorlopend) {
      if (!beeld.gemeld) { beeld.gemeld = true; rust(d); klaar(); }
      const tl = t - intro;
      // Rustig op gang komen vanuit stilstand.
      const tijd = letter === "e" && !opt.alleenLoop ? t : tl < 1 ? (tl * tl) / 2 : tl - 0.5;
      (a.loop ? a.loop.bind(a) : gewoneLoop)(d, tijd);
    } else { rust(d); klaar(); bezig = false; return; }
    id = requestAnimationFrame(beeld);
  };
  id = requestAnimationFrame(beeld);
  return { stop() { bezig = false; cancelAnimationFrame(id); rust(d); } };
}

/** Zet een beeldmerk op één moment van zijn animatie (voor stilstaande voorbeelden en tests). */
export function zetMoment(svg, letter, t) {
  const a = ANIMATIES[letter], d = onderdelen(svg);
  if (t >= a.duur) rust(d); else a.teken(d, t);
}

/** Zet een beeldmerk op één moment van het doorlopend wandelen (voor stilstaande voorbeelden en tests). */
export function zetLoop(svg, letter, t) {
  const a = ANIMATIES[letter], d = onderdelen(svg);
  rust(d);
  (a.loop ? a.loop.bind(a) : gewoneLoop)(d, t);
}
