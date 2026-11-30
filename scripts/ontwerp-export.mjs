// Schrijft de losse bestanden van de beeldmerk-ontwerpen (ontwerp/merk.js) naar een map: per ontwerp het beeldmerk
// (goud, licht, één kleur), het app-icoon, de favicon en het beeldmerk met wandelende kameel, plus de reisgenoot los.
// Alles als SVG; de PNG's (app-icoon 1024, favicon) maakt de ontwerpstudio in de browser uit dezelfde SVG, of dit
// script met --png (via sharp).
//   node scripts/ontwerp-export.mjs [map] [--png] [letters, bijvoorbeeld a,c]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bestandenVan, svgReisgenoot, svgIcoon, svgFavicon } from "../ontwerp/bestanden.js";
import { LETTERS } from "../ontwerp/merk.js";

const args = process.argv.slice(2);
const png = args.includes("--png");
const rest = args.filter((a) => a !== "--png");
const map = rest[0] || "ontwerp-export";
const letters = rest[1] ? rest[1].split(",").filter((l) => LETTERS.includes(l)) : LETTERS;
mkdirSync(map, { recursive: true });
let n = 0;
for (const l of letters) {
  for (const [naam, inhoud] of Object.entries(bestandenVan(l))) { writeFileSync(join(map, `bijbelreis-${naam}`), inhoud); n++; }
  if (png) {
    const { default: sharp } = await import("sharp");
    await sharp(Buffer.from(svgIcoon(l))).resize(1024, 1024).flatten({ background: "#241638" }).png({ compressionLevel: 9 }).toFile(join(map, `bijbelreis-app-icoon-${l}-1024.png`));
    for (const px of [32, 180]) await sharp(Buffer.from(svgFavicon(l)), { density: (72 * px) / 64 * 4 }).resize(px, px).png({ compressionLevel: 9 }).toFile(join(map, `bijbelreis-favicon-${l}-${px}.png`));
    n += 3;
  }
}
writeFileSync(join(map, "bijbelreis-reisgenoot-goud.svg"), svgReisgenoot("donker"));
writeFileSync(join(map, "bijbelreis-reisgenoot-paars.svg"), svgReisgenoot("licht"));
console.log(`ontwerp-export: ${n + 2} bestanden in ${map}/`);
