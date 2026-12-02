// Livecontrole van bijbelreis.nl/sionkerk als gewone bezoeker. Gebruik:
//   node scripts/bijbelreis-livecontrole.mjs voor  > voor.json     (vóór de uitrol: basislijn)
//   node scripts/bijbelreis-livecontrole.mjs na voor.json          (na de uitrol: vergelijken)
// Alleen openbare gegevens; exitcode 1 bij een afwijking. Regels: wat gepubliceerd was blijft (titel, schrift, woensdagmoment),
// er verschijnt niets nieuws, hoogstens verdwijnen test-/QA-diensten (die staan op ‘test’ in LIVE_TEST_SLUGS).
import { readFileSync } from "node:fs";
const BASIS = process.env.LIVE_BASIS || "https://bijbelreis.nl";
const j = async (pad) => { const r = await fetch(BASIS + pad, { headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(`${pad}: ${r.status}`); return r.json(); };
const stand = async () => {
  const s = await j("/api/g/sionkerk/start");
  const preken = (s.preken || []).map((p) => ({ slug: p.slug, dienst: p.dienst, datum: p.datum, titel: p.titel, schrift: p.schrift, woensdag_vanaf: p.woensdag_vanaf ?? null, centraal: !!p.centraal }));
  return { openbaar: s.openbaar, preken };
};
const [modus, bestand] = process.argv.slice(2);
if (modus === "voor") { console.log(JSON.stringify(await stand())); process.exit(0); }
const voor = JSON.parse(readFileSync(bestand, "utf8"));
const na = await stand();
const fouten = [];
const test = new Set((process.env.LIVE_TEST_SLUGS || "").split(",").filter(Boolean));
const voorMap = new Map(voor.preken.map((p) => [p.slug, p]));
for (const p of na.preken) if (!voorMap.has(p.slug)) fouten.push(`nieuw verschenen: ${p.slug}`);
for (const p of voor.preken) {
  const n = na.preken.find((x) => x.slug === p.slug);
  if (!n) { if (!test.has(p.slug)) fouten.push(`verdwenen (niet als test bedoeld): ${p.slug}`); continue; }
  for (const k of ["titel", "schrift", "woensdag_vanaf", "dienst", "datum"]) if (JSON.stringify(n[k]) !== JSON.stringify(p[k])) fouten.push(`gewijzigd: ${p.slug} ${k}`);
}
for (const pad of ["/", "/sionkerk", "/sionkerk/beheer", "/bijbelreis/gemeente/week.js"]) { const r = await fetch(BASIS + pad); if (!r.ok) fouten.push(`${pad}: ${r.status}`); }
const week = await fetch(BASIS + "/api/g/sionkerk/beheer/week");
if (week.status !== 401) fouten.push(`beheer/week zonder sessie geeft ${week.status} in plaats van 401`);
console.log(`voor: ${voor.preken.map((p) => p.slug).join(", ") || "(leeg)"}\nna:   ${na.preken.map((p) => p.slug).join(", ") || "(leeg)"}`);
if (fouten.length) { console.error("AFWIJKINGEN:\n" + fouten.join("\n")); process.exit(1); }
console.log("Livecontrole in orde.");
