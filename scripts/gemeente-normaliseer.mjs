// Normaliseert een inhoudsbestand van een preek met dezelfde regels als de server (worker/gemeente/inhoud.ts) en toont de
// waarschuwingen. Gebruik: node --experimental-strip-types scripts/gemeente-normaliseer.mjs <inhoud.json> [bron.txt] [uit.json]
import { readFileSync, writeFileSync } from "node:fs";
import { normaliseerInhoud, controleerInhoud } from "../worker/gemeente/inhoud.ts";

const [inPad, bronPad, uitPad] = process.argv.slice(2);
if (!inPad) {
  console.error("Gebruik: node --experimental-strip-types scripts/gemeente-normaliseer.mjs <inhoud.json> [bron.txt] [uit.json]");
  process.exit(1);
}
const n = normaliseerInhoud(JSON.parse(readFileSync(inPad, "utf8")));
const bron = bronPad ? readFileSync(bronPad, "utf8") : "";
console.log("fouten:", n.fouten.length ? n.fouten : "geen");
console.log("waarschuwingen:", controleerInhoud(JSON.parse(JSON.stringify(n.inhoud)), bron));
if (uitPad) writeFileSync(uitPad, JSON.stringify(n.inhoud));
