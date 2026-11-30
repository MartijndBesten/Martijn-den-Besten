// Bijbelreis – beeldmerk: de losse bestanden per ontwerp, als tekst (SVG). Gebruikt door de ontwerpstudio (downloaden)
// en door scripts/ontwerp-export.mjs (wegschrijven). PNG's maakt de studio in de browser uit dezelfde SVG.
import { beeldmerk, icoon, favicon, ONTWERPEN, K, SLOT, baanDoorSter } from "./merk.js";
import { kameel, loopCss, POSE, LOOP } from "../dromedaris.js";

const KOP = `<?xml version="1.0" encoding="UTF-8"?>\n`;
const metMaat = (px) => ({ maat: px });

/** Los beeldmerk. thema: donker (goud, voor op paars), licht (voor op papier) of inkt (één kleur). */
export const svgBeeldmerk = (letter, thema = "donker") => KOP + beeldmerk(letter, { thema, id: `bm-${letter}-${thema}`, ...metMaat(512) });
/** App-icoon: volle vierkante tegel van 1024 × 1024 (de winkel rondt zelf af). */
export const svgIcoon = (letter) => KOP + icoon(letter, { id: `ic-${letter}`, ...metMaat(1024) });
/** Favicon: afgeronde tegel met de versie voor kleine formaten. */
export const svgFavicon = (letter) => KOP + favicon(letter, { id: `fv-${letter}`, ...metMaat(64) });

/** De ster zonder dromedaris, voor de kleinste toepassingen (slotronde). */
export const svgSter = (letter, thema = "donker") => KOP + beeldmerk(letter, { thema, alleenSter: true, id: `st-${letter}-${thema}`, ...metMaat(512) });
/** Afgeronde tegel met de dromedaris met iets dikkere poten: voor 48 tot 64 pixels. */
export const svgIcoonKlein = (letter) => KOP + icoon(letter, { klein: true, rond: true, id: `ik-${letter}`, ...metMaat(128) });
/** Volle tegel met de versie voor kleine maten (apple-touch-icon, 180 pixels). */
export const svgAppleTouch = (letter) => KOP + icoon(letter, { klein: true, id: `at-${letter}`, ...metMaat(180) });
/** Volle tegel met het beeldmerk binnen de veilige zone (80 %), voor ‘maskable’ iconen op Android. */
export const svgMaskable = (letter) => KOP + icoon(letter, { klein: true, schaal: 0.74, id: `mk-${letter}`, ...metMaat(512) });

/** De wandelende reisgenoot als los SVG-bestand met CSS-animatie (geen JavaScript). Staat stil bij ‘verminder beweging’. */
export function svgReisgenoot(thema = "donker", duur = 1.75) {
  const kleur = thema === "donker" ? K.goud : K.nacht, ver = thema === "donker" ? K.goudDiep : "#4b3668";
  return (
    KOP +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 0 196 178" width="392" height="356" role="img" aria-label="Wandelende kameel">` +
    `<style>${loopCss(".reisgenoot", duur)}</style><g class="reisgenoot">${kameel({ kleur, ver, fase: POSE })}</g></svg>`
  );
}

/**
 * Het beeldmerk met een kameel die blijft wandelen (voor de kop van de website), als los SVG-bestand met CSS-animatie.
 * Alleen zinvol voor de ontwerpen met een kameel (B–E).
 */
export function svgLevend(letter, thema = "donker", duur = 1.65) {
  const id = `lv-${letter}-${thema}`;
  let css = loopCss(`#${id}`, duur);
  const baan = baanDoorSter(letter);
  if (letter === "e") {
    // De keien schuiven mee met de voeten: per pas één schrede naar links, na 300 eenheden weer vooraan.
    const s = 1.25, afstand = 300, tijd = (afstand / (LOOP.schrede * s)) * duur;
    css += `@keyframes lv-keien{from{transform:translateX(110px)}to{transform:translateX(-190px)}}#${id} .m-keien{animation:lv-keien ${tijd.toFixed(2)}s linear infinite}`;
  }
  if (baan) {
    // Ronde 2: de kameel loopt van de ene punt van de ster naar de andere, precies zo snel als zijn pas. Aan het begin
    // en het eind van de baan is hij onzichtbaar; daar begint de animatie opnieuw. Hij start op zijn rustplek.
    const s = baan.schaal, tijd = (baan.lang / (LOOP.schrede * s)) * duur, x = (m) => (m - baan.midden * s).toFixed(2);
    css +=
      `@keyframes lv-door{from{transform:translate(${x(baan.start)}px,${baan.y.toFixed(2)}px) scale(${s})}to{transform:translate(${x(baan.eind)}px,${baan.y.toFixed(2)}px) scale(${s})}}` +
      `@keyframes lv-zicht{0%{opacity:0}30%{opacity:1}70%{opacity:1}100%{opacity:0}}` +
      `#${id} .m-kameel{animation:lv-door ${tijd.toFixed(2)}s linear infinite,lv-zicht ${tijd.toFixed(2)}s linear infinite;animation-delay:-${(tijd / 2).toFixed(2)}s}` +
      `@media (prefers-reduced-motion:reduce){#${id} .m-kameel{animation:none!important}}`;
  }
  // Voor ronde 2 is de kameel hier een vorm in de kleur van de achtergrond (zie merk.js): het bestand hoort op een
  // vlak in die kleur (paars voor ‘goud’, papier voor ‘licht’).
  return KOP + beeldmerk(letter, { thema, id, anim: !!baan, ...metMaat(512) }).replace("<defs>", `<style>${css}</style><defs>`).replace("<svg ", `<svg id="${id}" `);
}

/** Alle tekstbestanden van één ontwerp: { bestandsnaam: inhoud }. */
export function bestandenVan(letter) {
  const uit = {
    [`beeldmerk-${letter}-goud.svg`]: svgBeeldmerk(letter, "donker"),
    [`beeldmerk-${letter}-licht.svg`]: svgBeeldmerk(letter, "licht"),
    [`beeldmerk-${letter}-eenkleur.svg`]: svgBeeldmerk(letter, "inkt"),
    [`app-icoon-${letter}.svg`]: svgIcoon(letter),
    [`favicon-${letter}.svg`]: svgFavicon(letter),
  };
  if (letter !== "a") uit[`beeldmerk-${letter}-wandelend.svg`] = svgLevend(letter, "donker");
  if (SLOT.includes(letter)) {
    uit[`ster-${letter}-goud.svg`] = svgSter(letter, "donker");
    uit[`ster-${letter}-licht.svg`] = svgSter(letter, "licht");
    uit[`ster-${letter}-eenkleur.svg`] = svgSter(letter, "inkt");
  }
  return uit;
}

export const NAAM = (letter) => `${letter.toUpperCase()} · ${ONTWERPEN[letter].naam}`;
