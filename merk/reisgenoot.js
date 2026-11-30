// Bijbelreis – de reisgenoot: de dromedaris uit het beeldmerk als wandelende reisgenoot, met zadeldek.
// Centrale bron voor de reiziger op de kaart van de atlas en voor de reisgenoot boven de Bijbelse tijdlijn.
// Dezelfde vormen en dezelfde pas als in het beeldmerk (dromedaris.js); alleen de aankleding verschilt.
import { kameel, houding, zetHouding, loopCss, LOOP, GROND, MIDDEN, POSE } from "./dromedaris.js";
import { K } from "./kleuren.js";

export const REISGENOOT_VAK = [14, 0, 200, 178]; // viewBox: de dromedaris met wat lucht, voeten op y = 172
export const REISGENOOT_VERHOUDING = REISGENOOT_VAK[2] / REISGENOOT_VAK[3];

const tekening = (opt = {}) =>
  kameel({
    kleur: opt.kleur || K.nacht, ver: opt.ver || K.verPaars, dek: opt.dek || K.paars, dekRand: opt.dekRand || K.goud, oog: opt.oog || K.papier,
    gewicht: opt.gewicht || 1.35, stil: opt.stil, fase: opt.fase,
  });

/**
 * De reisgenoot als losse SVG. opt.dek: kleur van het zadeldek (op de kaart de kleur van de reiziger);
 * opt.stil: staand (alle poten recht); opt.thema "donker": goud silhouet voor op een donker vlak.
 */
export function reisgenootSvg(opt = {}) {
  const donker = opt.thema === "donker";
  const o = donker ? { kleur: K.goud, ver: K.goudDiep, dek: K.paars, dekRand: K.goudLicht, oog: K.nacht, ...opt } : opt;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${REISGENOOT_VAK.join(" ")}" aria-hidden="true" focusable="false"${opt.klas ? ` class="${opt.klas}"` : ""}>${tekening(o)}</svg>`;
}

/** CSS voor het lopen: zolang `kiezer` geldt (bijvoorbeeld ".camel.walk"), loopt de dromedaris in zijn eigen pas. */
export const loopRegels = (kiezer, duur = 1.05) => loopCss(kiezer, duur, 16);

/**
 * De reisgenoot boven een tijdlijn: een dunne gouden lijn waarover de dromedaris één keer komt aanlopen en dan blijft
 * staan. Geen herhaling: de pagina blijft rustig. Bij ‘verminder beweging’ staat hij er meteen.
 * @param houder  element waarin de band komt (wordt leeggemaakt)
 * @param opt.thema  "donker" voor een donkere achtergrond
 * @param opt.plek   waar hij tot stilstand komt, 0–1 over de breedte (standaard 0,3)
 * @param opt.stil   hij staat er meteen (voor als de band opnieuw wordt getekend: niet telkens opnieuw aanlopen)
 * @param opt.begonnen  wordt aangeroepen zodra hij werkelijk begint te lopen (de band is dan in beeld)
 */
export function reisband(houder, opt = {}) {
  if (!houder || typeof document === "undefined") return;
  const B = 360, H = 62, lijnY = 55, schaal = 0.27, duur = 1.15; // duur: seconden per pas
  const donker = opt.thema === "donker";
  const doel = Math.max(40, Math.min(B - 40, (opt.plek ?? 0.3) * B)), schrede = LOOP.schrede * schaal, passen = 3;
  houder.classList.add("merk-reisband");
  houder.innerHTML =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B} ${H}" aria-hidden="true" focusable="false">` +
    `<line x1="4" x2="${B - 4}" y1="${lijnY}" y2="${lijnY}" stroke="${K.goud}" stroke-width="2" stroke-linecap="round" stroke-opacity="${donker ? 0.75 : 0.9}"/>` +
    `<g class="rb-dier">${tekening(donker ? { kleur: K.goud, ver: K.goudDiep, dek: K.paars, dekRand: K.goudLicht, oog: K.nacht } : {})}</g></svg>`;
  const dier = houder.querySelector(".rb-dier");
  const zet = (rest) => {
    const x = doel - rest * schrede;
    dier.setAttribute("transform", `translate(${(x - MIDDEN * schaal).toFixed(2)} ${(lijnY - GROND * schaal).toFixed(2)}) scale(${schaal})`);
    dier.setAttribute("opacity", Math.max(0, Math.min(1, (passen - rest) / 0.8)).toFixed(3));
    zetHouding(dier, rest > 0 ? houding(POSE - rest) : houding(0, { stil: true }));
  };
  const rust = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (rust || opt.stil || typeof requestAnimationFrame !== "function") { zet(0); return; }
  zet(passen);
  let begin = null;
  const totaal = passen * duur * 1.3; // gelijkmatig lopen, het laatste stuk uitlopen
  const beeld = (nu) => {
    if (!dier.isConnected) return;
    if (begin === null) begin = nu;
    const u = Math.min(1, (nu - begin) / 1000 / totaal);
    // Vast tempo tot 55 %, daarna vloeiend uitlopen (zoals in het beeldmerk): de voeten glijden niet.
    const rem = 0.55, v0 = passen / (rem + (1 - rem) / 2);
    const gedaan = u < rem ? v0 * u : v0 * rem + v0 * (u - rem - (u - rem) ** 2 / (2 * (1 - rem)));
    const rest = Math.max(0, passen - gedaan);
    zet(rest < 0.02 ? 0 : rest);
    if (u < 1) requestAnimationFrame(beeld);
  };
  // Pas beginnen als de band in beeld is.
  if (typeof IntersectionObserver === "function") {
    const kijk = new IntersectionObserver((lijst) => { if (lijst.some((l) => l.isIntersecting)) { kijk.disconnect(); if (opt.begonnen) opt.begonnen(); requestAnimationFrame(beeld); } }, { threshold: 0.6 });
    kijk.observe(houder);
  } else { if (opt.begonnen) opt.begonnen(); requestAnimationFrame(beeld); }
}
