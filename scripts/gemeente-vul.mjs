// Zet een preek met uitwerking klaar via de beheer-API van de gemeenteomgeving (docs/gemeente/README.md).
// Gebruik: GM_SLEUTEL=… node scripts/gemeente-vul.mjs <basis-url> <kerk> <inhoud.json> <bron.txt> <datum> <dienst> "<schrift>" [status]
// Voorbeeld: node scripts/gemeente-vul.mjs http://localhost:8790 sionkerk inhoud.json bron.txt 2026-11-29 ochtend "2 Petrus 3:3-13" gecontroleerd
// De status wordt hoogstens ‘gecontroleerd’: goedkeuren en publiceren doet de beheerder zelf in het beheer.
import { readFileSync } from "node:fs";

const [basis, kerk, inhoudPad, bronPad, datum, dienst, schrift, status = "gecontroleerd"] = process.argv.slice(2);
const sleutel = process.env.GM_SLEUTEL;
if (!basis || !kerk || !inhoudPad || !bronPad || !datum || !dienst || !sleutel) {
  console.error("Gebruik: GM_SLEUTEL=… node scripts/gemeente-vul.mjs <basis-url> <kerk> <inhoud.json> <bron.txt> <datum> <dienst> \"<schrift>\" [status]");
  process.exit(1);
}
if (!["concept", "gegenereerd", "gecontroleerd"].includes(status)) throw new Error("Status hoogstens ‘gecontroleerd’.");
const inhoud = JSON.parse(readFileSync(inhoudPad, "utf8"));
const bron = readFileSync(bronPad, "utf8");
let cookie = "";
const api = async (methode, pad, body) => {
  const r = await fetch(`${basis}/api/g/${kerk}/beheer${pad}`, { method: methode, headers: { "Content-Type": "application/json", "X-Bijbelreis": "beheer", Origin: basis, Cookie: cookie }, body: body ? JSON.stringify(body) : undefined });
  const zet = r.headers.get("set-cookie");
  if (zet) cookie = zet.split(";")[0];
  const j = await r.json();
  if (!r.ok) throw new Error(`${methode} ${pad}: ${r.status} ${j.melding}`);
  return j;
};
await api("POST", "/inloggen", { sleutel });
const overzicht = await api("GET", "/overzicht");
let preek = overzicht.preken.find((p) => p.slug === `${datum}-${dienst}`);
if (!preek) {
  const j = await api("POST", "/preek", { datum, dienst, titel: inhoud.thema, schrift, bron, bron_soort: "aantekeningen" });
  preek = { id: j.id };
  console.log("preek aangemaakt", j.slug);
} else console.log("preek bestaat al, wordt bijgewerkt", preek.slug, preek.status);
const r = await api("PUT", `/preek/${preek.id}`, { titel: inhoud.thema, schrift, bron: { tekst: bron, soort: "aantekeningen" }, inhoud, notitie: "klaargezet met scripts/gemeente-vul.mjs", markeer_gecontroleerd: status === "gecontroleerd" });
console.log("inhoud opgeslagen, status", r.status, r.fouten?.length ? r.fouten : "");
const d = await api("GET", `/preek/${preek.id}`);
console.log("waarschuwingen:", d.waarschuwingen);
await api("POST", "/uitloggen");
