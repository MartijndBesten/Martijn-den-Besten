// Bijbelreis – het beeldmerk in beweging: de dromedaris loopt door de ster.
//
// Centrale bron voor de animatie van het beeldmerk. Stuurt een beeldmerk aan dat met { anim: true } is getekend
// (beeldmerk.js): de dromedaris loopt met zijn echte pas (dromedaris.js) en beweegt precies zo snel als zijn voeten.
// De animatie eindigt exact in het stilstaande beeldmerk.
//
// Rust: de animatie speelt alleen waar erom gevraagd wordt (openingsscherm, laden) en nooit vanzelf doorlopend in de
// kop van een pagina. Staat ‘verminder beweging’ aan, dan speelt niets: het beeldmerk staat meteen in zijn eindstand.
import { houding, zetHouding, LOOP, POSE, MIDDEN } from "./dromedaris.js";

export const SCHREDE_DUUR = 1.65; // seconden per volledige pas: rustig wandelen
export const klem = (v) => Math.max(0, Math.min(1, v));
export const zacht = (v) => { v = klem(v); return v * v * (3 - 2 * v); };
export const uit = (v) => 1 - Math.pow(1 - klem(v), 3);
export const bel = (v) => { v = klem(v); return Math.sin(Math.PI * v); };
export const deel = (t, van, tot) => klem((t - van) / (tot - van));

export const wilRust = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function onderdelen(svg) {
  const q = (s) => svg.querySelector(s);
  return {
    svg, kameel: q(".m-kameel"), ster: q(".m-ster"), gloed: q(".m-gloed"), flits: q(".m-flits"), facetten: [...svg.querySelectorAll(".m-facet")],
    // Alleen in het ontwerparchief (ontwerpen D en E):
    weg: q(".m-weg"), rand: q(".m-rand"), duin: q(".m-duin"), keien: q(".m-keien"), sterren: q(".m-sterren"), venster: q(".m-venster"),
  };
}

export function zetKameel(d, fase, dx = 0, dy = 0, dekking = 1) {
  if (!d.kameel) return;
  const k = d.kameel.dataset;
  d.kameel.setAttribute("transform", `translate(${(+k.x + dx).toFixed(2)} ${(+k.y + dy).toFixed(2)}) scale(${k.s})`);
  d.kameel.setAttribute("opacity", dekking.toFixed(3));
  zetHouding(d.kameel, houding(fase));
}
export function zetSter(d, schaal = 1, draai = 0, dekking = 1) {
  if (!d.ster) return;
  const { cx, cy } = d.ster.dataset;
  d.ster.setAttribute("transform", schaal === 1 && !draai ? "" : `translate(${cx} ${cy}) rotate(${draai.toFixed(2)}) scale(${schaal.toFixed(4)}) translate(${-cx} ${-cy})`);
  d.ster.setAttribute("opacity", dekking.toFixed(3));
}
export const zetDekking = (el, v) => el && el.setAttribute("opacity", klem(v).toFixed(3));

/**
 * Aanlopen en tot stilstand komen: geeft het aantal schreden dat de dromedaris nog van zijn eindpunt af is.
 * Eerst een vast tempo, vanaf `rem` vloeiend uitlopen. Positie en pas hangen aan elkaar: de voeten glijden niet.
 */
export function nogTeGaan(u, schreden, rem = 0.55) {
  u = klem(u);
  const v0 = schreden / (rem + (1 - rem) / 2);
  const gedaan = u < rem ? v0 * u : v0 * rem + v0 * (u - rem - (u - rem) ** 2 / (2 * (1 - rem)));
  return Math.max(0, schreden - gedaan);
}
export const loopDuur = (schreden, rem = 0.55) => (schreden / (rem + (1 - rem) / 2)) * SCHREDE_DUUR;
export const stap = (d) => LOOP.schrede * +d.kameel.dataset.s;

/** Zet het beeldmerk in rust: precies het stilstaande beeldmerk. */
export function rust(d) {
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

// ---- de dromedaris loopt door de ster ---------------------------------------------------------------------------------
// De baan loopt van de ene punt van de ster naar de andere. Bij de punten is de ster te smal om een dromedaris te
// tonen: daar is hij nog niet (of niet meer) te zien en wordt hij al lopend zichtbaar. Zo verschijnt hij vloeiend aan
// de ene zijde en verdwijnt hij aan de andere; de herhaling valt in het onzichtbare deel en is dus nergens te zien.
function baan(d) {
  const k = d.kameel.dataset, st = d.ster.dataset;
  const rust = +k.x + MIDDEN * +k.s, rh = +st.rh;
  const start = +st.cx - 0.74 * rh, eind = +st.cx + 0.74 * rh + (rust - +st.cx) * 2; // even ver voor als na de rustplek
  return { rust, start, eind, lang: eind - start, rand: 0.3 * (eind - start) };
}
const zichtbaar = (b, x) => zacht((x - b.start) / b.rand) * zacht((b.eind - x) / b.rand);

/** Een animatie ‘door de ster’ voor een beeldmerk met uitgespaarde dromedaris. */
export const doorDeSter = (naam, uitleg) => ({
  naam, uitleg,
  get duur() { return 0.5 + this.loopTijd + 0.6; },
  loopTijd: 5.2,
  // Opening: de dromedaris komt van links de ster in en komt op zijn plek tot stilstand.
  teken(d, t) {
    const b = baan(d), schreden = (b.rust - b.start) / stap(d);
    this.loopTijd = loopDuur(schreden);
    const rest = nogTeGaan(deel(t, 0.5, 0.5 + this.loopTijd), schreden), x = b.rust - rest * stap(d);
    zetSter(d, 0.94 + 0.06 * uit(deel(t, 0, 0.8)), 0, zacht(deel(t, 0, 0.5)));
    zetKameel(d, POSE - rest, x - b.rust, 0, zacht((x - b.start) / b.rand));
    zetDekking(d.flits, 0.16 * bel(deel(t, 0.5 + this.loopTijd - 0.2, this.duur)));
  },
  // Doorlopend: vanaf zijn plek loopt de dromedaris rechts de ster uit, komt links weer op en loopt door.
  loop(d, t) {
    const b = baan(d), pas = t / SCHREDE_DUUR;
    const x = b.start + ((((b.rust - b.start + pas * stap(d)) % b.lang) + b.lang) % b.lang);
    zetKameel(d, POSE + pas, x - b.rust, 0, zichtbaar(b, x));
    // De ster licht heel zacht op terwijl hij door het hart loopt.
    zetDekking(d.flits, 0.09 * Math.pow(zichtbaar(b, x), 2) * (1 - Math.min(1, Math.abs(x - b.rust) / (0.32 * b.lang))));
  },
});

/** De animatie van het beeldmerk (H3). */
export const ANIMATIE = doorDeSter(
  "De dromedaris loopt door de ster",
  "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op.",
);

// Doorlopend wandelen op de plaats voor animaties zonder eigen loop: de pas loopt door, de ster ademt heel licht.
function gewoneLoop(d, t) {
  if (d.kameel) zetKameel(d, POSE + t / SCHREDE_DUUR);
  zetDekking(d.flits, 0.1 * (0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 5)));
}

/**
 * Speelt een animatie af op een beeldmerk in de pagina.
 * @param opt.doorlopend  na de opening blijft de dromedaris wandelen (alleen voor een laadscherm)
 * @param opt.alleenLoop  sla de opening over
 * @param opt.toch        ook afspelen als ‘verminder beweging’ aanstaat (bewuste tik van de gebruiker)
 * @param opt.klaar       wordt aangeroepen als de opening af is
 * @returns { stop() }    stopt en zet het beeldmerk in rust
 */
export function speelAnimatie(svg, a, opt = {}) {
  const d = onderdelen(svg);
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
      // Rustig op gang komen vanuit stilstand (tenzij de loop de opening voortzet: a.aaneen).
      const tijd = a.aaneen && !opt.alleenLoop ? t : tl < 1 ? (tl * tl) / 2 : tl - 0.5;
      (a.loop ? a.loop.bind(a) : gewoneLoop)(d, tijd);
    } else { rust(d); klaar(); bezig = false; return; }
    id = requestAnimationFrame(beeld);
  };
  id = requestAnimationFrame(beeld);
  return { stop() { bezig = false; cancelAnimationFrame(id); rust(d); } };
}

/** Zet een beeldmerk op één moment van de opening van een animatie (voor stilstaande voorbeelden en tests). */
export function zetMomentVan(svg, a, t) {
  const d = onderdelen(svg);
  if (t >= a.duur) rust(d); else a.teken(d, t);
}

/** Zet een beeldmerk op één moment van het doorlopend wandelen (voor stilstaande voorbeelden en tests). */
export function zetLoopVan(svg, a, t) {
  const d = onderdelen(svg);
  rust(d);
  (a.loop ? a.loop.bind(a) : gewoneLoop)(d, t);
}

/** Speelt de animatie van het beeldmerk af. Zie speelAnimatie voor de opties. */
export const speel = (svg, opt = {}) => speelAnimatie(svg, ANIMATIE, opt);
export const zetMoment = (svg, t) => zetMomentVan(svg, ANIMATIE, t);
export const zetLoop = (svg, t) => zetLoopVan(svg, ANIMATIE, t);
