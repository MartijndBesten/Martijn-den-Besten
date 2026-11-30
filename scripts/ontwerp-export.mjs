// Schrijft de losse bestanden van de beeldmerk-ontwerpen (merk/archief/merk.js; het gekozen beeldmerk H3 staat in merk/ en wordt doorgevoerd met scripts/merk-bouw.mjs) naar een map: per ontwerp het beeldmerk
// (goud, licht, één kleur), het app-icoon, de favicon en het beeldmerk met wandelende kameel, plus de reisgenoot los.
// Met --png ook de PNG's (via sharp). Voor de slotronde (H, H1, H2, H3) is dat de volledige set voor website en app:
// app-icoon 1024, apple-touch-icon 180, iconen 192/512 (gewoon en ‘maskable’) en favicons van 16 tot 64 pixels
// (16–32: alleen de ster; 48–64: met de dromedaris).
//   node scripts/ontwerp-export.mjs [map] [--png] [letters, bijvoorbeeld h1,h3]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bestandenVan, svgReisgenoot, svgIcoon, svgFavicon, svgIcoonKlein, svgAppleTouch, svgMaskable } from "../merk/archief/bestanden.js";
import { LETTERS, SLOT, DROMEDARIS_VANAF } from "../merk/archief/merk.js";

const args = process.argv.slice(2);
const png = args.includes("--png");
const rest = args.filter((a) => a !== "--png");
const map = rest[0] || "ontwerp-export";
const letters = rest[1] ? rest[1].split(",").filter((l) => LETTERS.includes(l)) : LETTERS;
mkdirSync(map, { recursive: true });
let n = 0;
const sharp = png ? (await import("sharp")).default : null;
// density: de SVG scherp genoeg inlezen voor de gevraagde maat (de tekening meldt zelf een maat van `bron` pixels).
const naarPng = (svg, bron, px, naam, vlak) => {
  let beeld = sharp(Buffer.from(svg), { density: Math.max(72, Math.ceil((72 * px) / bron) * 2) }).resize(px, px);
  if (vlak) beeld = beeld.flatten({ background: "#241638" });
  n++;
  return beeld.png({ compressionLevel: 9 }).toFile(join(map, naam));
};
for (const l of letters) {
  for (const [naam, inhoud] of Object.entries(bestandenVan(l))) { writeFileSync(join(map, `bijbelreis-${naam}`), inhoud); n++; }
  if (!png) continue;
  await naarPng(svgIcoon(l), 1024, 1024, `bijbelreis-app-icoon-${l}-1024.png`, true);
  if (SLOT.includes(l)) {
    await naarPng(svgAppleTouch(l), 180, 180, `bijbelreis-apple-touch-icon-${l}-180.png`, true);
    for (const px of [192, 512]) {
      await naarPng(svgIcoonKlein(l), 128, px, `bijbelreis-icoon-${l}-${px}.png`);
      await naarPng(svgMaskable(l), 512, px, `bijbelreis-icoon-maskable-${l}-${px}.png`, true);
    }
    for (const px of [16, 24, 32, 48, 64]) await naarPng(px < DROMEDARIS_VANAF ? svgFavicon(l) : svgIcoonKlein(l), px < DROMEDARIS_VANAF ? 64 : 128, px, `bijbelreis-favicon-${l}-${px}.png`);
  } else {
    for (const px of [32, 180]) await naarPng(svgFavicon(l), 64, px, `bijbelreis-favicon-${l}-${px}.png`);
  }
}
writeFileSync(join(map, "bijbelreis-reisgenoot-goud.svg"), svgReisgenoot("donker"));
writeFileSync(join(map, "bijbelreis-reisgenoot-paars.svg"), svgReisgenoot("licht"));
console.log(`ontwerp-export: ${n + 2} bestanden in ${map}/`);
