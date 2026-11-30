// Bijbelreis – ontwerparchief: de animaties van alle ontwerpen uit de drie ontwerprondes. Alleen voor de ontwerpstudio.
// De animatie van het gekozen beeldmerk (H3) en alle hulpfuncties staan in de centrale bron: ../animatie.js.
import { POSE, MIDDEN } from "../dromedaris.js";
import {
  SCHREDE_DUUR, klem, zacht, uit, bel, deel, wilRust, zetKameel, zetSter, zetDekking, nogTeGaan, loopDuur, stap,
  doorDeSter, ANIMATIE, speelAnimatie, zetMomentVan, zetLoopVan,
} from "../animatie.js";

export { SCHREDE_DUUR, wilRust };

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

// ---- ronde 2 (F–J) en de slotronde: de kameel is een uitsparing in de ster en alleen daarbinnen te zien -----------------
Object.assign(ANIMATIES, {
  f: doorDeSter("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  g: doorDeSter("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  h: doorDeSter("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  i: doorDeSter("De kameel loopt door de ster", "De kameel wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt."),
  h1: doorDeSter("De dromedaris loopt door de ster", "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op."),
  h2: doorDeSter("De dromedaris loopt door de ster", "Hij wordt links in de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere punt. De ster licht daarbij heel zacht op."),
  h3: ANIMATIE, // het definitieve beeldmerk: de animatie uit de centrale bron
  j: doorDeSter("De kameel blijft door de ster wandelen", "De ster is de weg: de kameel komt aan de ene punt op, loopt door het hart en gaat aan de andere punt weg. Dan begint hij opnieuw."),
});

ANIMATIES.e.aaneen = true; // bij E loopt de kameel tijdens de opening al: de loop zet die voort

/** Speelt de animatie van een ontwerp af op een beeldmerk in de pagina. Opties: zie speelAnimatie in ../animatie.js. */
export const speel = (svg, letter, opt = {}) => speelAnimatie(svg, ANIMATIES[letter], opt);
/** Zet een beeldmerk op één moment van zijn animatie (voor stilstaande voorbeelden en tests). */
export const zetMoment = (svg, letter, t) => zetMomentVan(svg, ANIMATIES[letter], t);
/** Zet een beeldmerk op één moment van het doorlopend wandelen (voor stilstaande voorbeelden en tests). */
export const zetLoop = (svg, letter, t) => zetLoopVan(svg, ANIMATIES[letter], t);
