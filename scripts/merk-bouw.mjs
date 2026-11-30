// Maakt alle uitingen van het beeldmerk uit de centrale bron in merk/ (beeldmerk H3, dromedaris, kleuren, animaties):
//   - public/bijbelreis/merk.js    het beeldmerk in de browser (window.BRMerk), gebundeld uit merk/pagina.js
//   - public/bijbelreis/merk.css   merkkleuren als CSS-variabelen, de pas van de dromedaris, merk/merk.css
//   - de beeldmerken in de pagina's: alles tussen <!-- merk:naam --> en <!-- /merk:naam -->
//   - favicon, iconen en apple-touch-icon van de website, het app-icoon en het openingsscherm van de iOS-app
// Wijzig het beeldmerk alleen in merk/ en draai daarna:  node scripts/merk-bouw.mjs
// Met --controleer verandert er niets: het script meldt dan wat niet meer klopt met de bron (tests/bijbelreis-merk.test.ts).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { build } from "esbuild";
import { beeldmerk, beeldmerkLevend, icoon, favicon, H3 } from "../merk/beeldmerk.js";
import { K, THEMA, cssKleuren } from "../merk/kleuren.js";
import { loopRegels } from "../merk/reisgenoot.js";

const controleer = process.argv.includes("--controleer");
const afwijkingen = [];
let geschreven = 0;

function tekst(pad, inhoud) {
  const nu = existsSync(pad) ? readFileSync(pad, "utf8") : null;
  if (nu === inhoud) return;
  if (controleer) { afwijkingen.push(pad); return; }
  writeFileSync(pad, inhoud); geschreven++;
}

// ---- 1. de bundel voor de browser -------------------------------------------------------------------------------------
const bundel = await build({ entryPoints: ["merk/pagina.js"], bundle: true, format: "iife", globalName: "BRMerk", minify: true, target: "es2019", write: false, legalComments: "none" });
tekst("public/bijbelreis/merk.js", `/* Bijbelreis – beeldmerk (window.BRMerk). Gemaakt door scripts/merk-bouw.mjs uit merk/; niet hier wijzigen. */\n${bundel.outputFiles[0].text}`);

// ---- 2. de opmaak -----------------------------------------------------------------------------------------------------
tekst(
  "public/bijbelreis/merk.css",
  `/* Gemaakt door scripts/merk-bouw.mjs uit merk/; niet hier wijzigen. */\n:root{${cssKleuren()}}\n` +
    `/* De pas van de dromedaris op de kaart: loopt zolang .camel.walk geldt. */\n${loopRegels(".camel.walk", 1.05)}\n` +
    readFileSync("merk/merk.css", "utf8"),
);

// ---- 3. de beeldmerken in de pagina's -----------------------------------------------------------------------------------
// Elk beeldmerk krijgt een vast, uniek id (de verlopen en maskers in de SVG verwijzen ernaar).
const DEEL = {
  // Tegel (dieppaars) met het beeldmerk: voor op een lichte ondergrond. Volledig vanaf 48 pixels, anders alleen de ster.
  tegel: () => icoon({ klein: true, rond: true, decoratief: true, id: "bm-tv", klas: "merk-vol" }) + favicon({ decoratief: true, id: "bm-ts", klas: "merk-ster" }),
  // Los beeldmerk in goud: voor op een donkere ondergrond.
  los: () => beeldmerk({ klein: true, decoratief: true, id: "bm-lv", klas: "merk-vol" }) + beeldmerk({ alleenSter: true, decoratief: true, id: "bm-ls", klas: "merk-ster" }),
  // Alleen de ster, in goud: voor kleine plekken op een donkere ondergrond.
  ster: () => beeldmerk({ alleenSter: true, decoratief: true, id: "bm-s" }),
  // Laden: de dromedaris loopt door de ster (CSS-animatie, geen script nodig).
  // Staat op de lichte pagina: het goud voor op papier, de dromedaris in de kleur van de pagina (--merk-gat).
  laden: () => beeldmerkLevend({ thema: "licht", decoratief: true, id: "bm-laad", gat: `var(--merk-gat, ${K.papier})`, stappen: 16 }),
};
const PAGINAS = [
  "public/bijbelreis.html", "public/bijbelreis/lessen.html", "public/bijbelreis/boekje.html", "public/bijbelreis/hulp.html", "public/bijbelreis/privacy.html",
  "public/bijbelreis/gemeente/index.html", "public/bijbelreis/gemeente/beheer.html",
];
let plekken = 0;
for (const pad of PAGINAS) {
  const html = readFileSync(pad, "utf8");
  const uit = html.replace(/<!-- merk:([a-z]+) -->[\s\S]*?<!-- \/merk:\1 -->/g, (_, naam) => {
    if (!DEEL[naam]) throw new Error(`${pad}: onbekend beeldmerk ‘${naam}’`);
    plekken++;
    return `<!-- merk:${naam} -->${DEEL[naam]()}<!-- /merk:${naam} -->`;
  });
  tekst(pad, uit);
}

// ---- 4. iconen en openingsscherm ----------------------------------------------------------------------------------------
tekst("public/bijbelreis/favicon.svg", `<?xml version="1.0" encoding="UTF-8"?>\n${favicon({ id: "fv", maat: 64 })}\n`);

// Openingsscherm van de iOS-app: het beeldmerk in het midden van een dieppaars vlak. Het scherm vult elk toestel
// (aspect fill): op een telefoon is alleen de middelste strook te zien, dus het beeldmerk blijft daar ruim binnen.
const SPLASH = 2732, MERK_H = 620;
const [vx, vy, vb, vh] = H3.vak, schaal = MERK_H / vh;
const r = H3.teken(THEMA.donker, "sp", {});
const splash =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPLASH} ${SPLASH}" width="${SPLASH}" height="${SPLASH}"><defs>${r.defs}</defs><rect width="${SPLASH}" height="${SPLASH}" fill="${K.nacht}"/>` +
  `<g transform="translate(${SPLASH / 2} ${SPLASH / 2}) scale(${schaal.toFixed(4)}) translate(${-(vx + vb / 2)} ${-(vy + vh / 2)})">${r.inhoud}</g></svg>`;

const IOS = "apps/ios/ios/App/App/Assets.xcassets";
// [bestand, svg, maat van de svg-bron, pixels, vlak (dekkend op dieppaars: geen doorzichtige hoeken)]
const BEELDEN = [
  ["public/bijbelreis/favicon-32.png", favicon({ id: "f32", maat: 64 }), 64, 32, false],
  ["public/bijbelreis/apple-touch-icon.png", icoon({ klein: true, id: "at", maat: 180 }), 180, 180, true],
  ["public/bijbelreis/icoon-192.png", icoon({ klein: true, rond: true, id: "i192", maat: 192 }), 192, 192, false],
  ["public/bijbelreis/icoon-512.png", icoon({ rond: true, id: "i512", maat: 512 }), 512, 512, false],
  ["public/bijbelreis/icoon-maskable-192.png", icoon({ klein: true, schaal: 0.74, id: "m192", maat: 192 }), 192, 192, true],
  ["public/bijbelreis/icoon-maskable-512.png", icoon({ schaal: 0.74, id: "m512", maat: 512 }), 512, 512, true],
  [`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, icoon({ id: "app", maat: 1024 }), 1024, 1024, true],
  ...["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"].map((n) => [`${IOS}/Splash.imageset/${n}`, splash, SPLASH, SPLASH, true]),
];
// De SVG-bron van elk beeld staat ernaast in één bestand met vingerafdrukken: zo is te controleren of de beelden bij
// de bron horen zonder de PNG's byte voor byte te vergelijken (dat verschilt per versie van de beeldbibliotheek).
const { createHash } = await import("node:crypto");
const afdruk = (s) => createHash("sha256").update(s).digest("hex").slice(0, 16);
const STAAT = "merk/beelden.json";
const vorig = existsSync(STAAT) ? JSON.parse(readFileSync(STAAT, "utf8")) : {};
const nieuw = {};
for (const [pad, svg, , px] of BEELDEN) nieuw[pad] = `${px}:${afdruk(svg)}`;
const verouderd = BEELDEN.filter(([pad]) => vorig[pad] !== nieuw[pad] || !existsSync(pad));
if (controleer) afwijkingen.push(...verouderd.map(([pad]) => pad));
else if (verouderd.length || process.argv.includes("--alles")) {
  const sharp = (await import("sharp")).default;
  for (const [pad, svg, bron, px, vlak] of process.argv.includes("--alles") ? BEELDEN : verouderd) {
    let beeld = sharp(Buffer.from(svg), { density: Math.max(72, Math.ceil((72 * px) / bron) * 2) }).resize(px, px);
    if (vlak) beeld = beeld.flatten({ background: K.nacht }).removeAlpha();
    await beeld.png({ compressionLevel: 9 }).toFile(pad);
    geschreven++;
  }
  writeFileSync(STAAT, JSON.stringify(nieuw, null, 2) + "\n");
}

if (controleer) {
  if (afwijkingen.length) { console.error(`merk-bouw: niet in lijn met merk/ (draai node scripts/merk-bouw.mjs):\n  ${afwijkingen.join("\n  ")}`); process.exit(1); }
  console.log(`merk-bouw: alles in lijn met merk/ (${plekken} beeldmerken in ${PAGINAS.length} pagina's, ${BEELDEN.length} beelden)`);
} else console.log(`merk-bouw: ${geschreven} bestanden bijgewerkt (${plekken} beeldmerken in ${PAGINAS.length} pagina's, ${BEELDEN.length} beelden)`);
