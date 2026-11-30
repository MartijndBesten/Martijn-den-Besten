// Controleert alle illustraties (prentenboekplaten en kleurplaten) van een gemeente en maakt de ontbrekende snelle
// versies voor de website (WebP in vaste breedtes), via de beheer-API. Zie docs/gemeente/README.md §Illustraties.
//
// Normaal doet de beheerpagina dit zelf (bij het openen van een preek en vlak voor het publiceren). Dit script is voor
// het in één keer bijwerken van bestaande preken, en als controle achteraf. Het is idempotent: wat er al is, blijft.
//
//   GM_SLEUTEL=… node scripts/gemeente-platen.mjs <basis-url> <kerk>              proefdraai: alleen melden
//   GM_SLEUTEL=… node scripts/gemeente-platen.mjs <basis-url> <kerk> --uitvoeren  de ontbrekende versies opslaan
//   … --preek=<slug>                                                               alleen deze preek
//
// Het origineel wordt nooit gewijzigd. Een variant is geen inhoudswijziging: geen nieuwe versie, geen nieuwe goedkeuring.
import sharp from "sharp";

const args = process.argv.slice(2);
const uitvoeren = args.includes("--uitvoeren");
const [basis, kerk] = args.filter((a) => !a.startsWith("--"));
const alleen = (args.find((a) => a.startsWith("--preek=")) ?? "").slice(8);
const sleutel = process.env.GM_SLEUTEL;
if (!basis || !kerk || !sleutel) {
  console.error("Gebruik: GM_SLEUTEL=… node scripts/gemeente-platen.mjs <basis-url> <kerk> [--uitvoeren]");
  process.exit(1);
}
const KWALITEIT = { 432: 80, 768: 84, 1024: 82 };
const kB = (n) => `${Math.round(n / 1024)} kB`;

let cookie = "";
const kop = () => ({ "Content-Type": "application/json", "X-Bijbelreis": "beheer", Origin: basis, Cookie: cookie });
async function api(methode, pad, body) {
  const r = await fetch(`${basis}/api/g/${kerk}/beheer${pad}`, { method: methode, headers: kop(), body: body ? JSON.stringify(body) : undefined });
  const zet = r.headers.get("set-cookie");
  if (zet) cookie = zet.split(";")[0];
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${methode} ${pad}: ${r.status} ${j.melding ?? ""}`);
  return j;
}
/** Het origineel, volledig opgehaald (lengte gecontroleerd) en helemaal gedecodeerd (een afgekapt bestand geeft een fout). */
async function origineel(id) {
  const r = await fetch(`${basis}/api/g/${kerk}/kleurplaat/${id}.jpg`, { headers: { Cookie: cookie } });
  if (!r.ok) throw new Error(`illustratie #${id}: ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const lengte = Number(r.headers.get("content-length"));
  if (lengte && lengte !== buf.length) throw new Error(`illustratie #${id}: ${buf.length} van ${lengte} bytes ontvangen`);
  const meta = await sharp(buf, { failOn: "truncated" }).metadata();
  await sharp(buf, { failOn: "truncated" }).stats();
  return { buf, breedte: meta.width, hoogte: meta.height };
}

await api("POST", "/inloggen", { sleutel });
const overzicht = await api("GET", "/overzicht");
let gemaakt = 0, problemen = 0;
const totaal = { origineel: 0 };
for (const p of overzicht.preken) {
  if (alleen && p.slug !== alleen) continue;
  const j = await api("GET", `/preek/${p.id}/platen`);
  const c = j.controle ?? { problemen: [], ontbreekt: [], aantal: 0 };
  console.log(`\n${p.slug} (${p.status}): ${c.aantal} illustraties, ${c.ontbreekt.length} breedtes zonder snelle versie`);
  // Te maken: elke breedte waarvan nog geen WebP-versie bestaat (ook als er al een JPEG-versie is uit een browser die
  // geen WebP kan maken).
  const perBeeld = new Map();
  for (const g of j.gebruikt ?? []) {
    if (perBeeld.has(g.id)) continue;
    const er = (j.varianten ?? {})[g.id] ?? [];
    const mist = ((j.breedtes ?? {})[g.soort] ?? []).filter((b) => !er.some((v) => v.b === b && v.f === "webp"));
    perBeeld.set(g.id, mist);
  }
  for (const [id, mist] of [...perBeeld]) if (!mist.length) perBeeld.delete(id);
  for (const [id, breedtes] of perBeeld) {
    let o;
    try { o = await origineel(id); } catch (e) { console.log(`  FOUT ${e.message}`); problemen++; continue; }
    totaal.origineel += o.buf.length;
    const regel = [`  #${id} origineel ${o.breedte}×${o.hoogte} ${kB(o.buf.length)}`];
    for (const breedte of breedtes) {
      const doel = Math.min(breedte, o.breedte);
      const webp = await sharp(o.buf).resize(doel, Math.round((doel * o.hoogte) / o.breedte), { kernel: "lanczos3" }).webp({ quality: KWALITEIT[breedte] ?? 82, effort: 5 }).toBuffer();
      regel.push(`→ ${breedte}: ${kB(webp.length)}`);
      totaal[breedte] = (totaal[breedte] ?? 0) + webp.length;
      if (uitvoeren) { await api("POST", `/preek/${p.id}/variant`, { id, breedte, beeld: `data:image/webp;base64,${webp.toString("base64")}` }); gemaakt++; }
    }
    console.log(regel.join(" "));
  }
  // Na afloop: wat zegt de server?
  const na = uitvoeren ? (await api("GET", `/preek/${p.id}/platen`)).controle : c;
  const rest = uitvoeren ? na.problemen : c.problemen.filter((x) => !/snelle versie/.test(x));
  for (const x of rest) { console.log(`  LET OP ${x}`); problemen++; }
  if (uitvoeren && !na.problemen.length && na.aantal) console.log(`  in orde: alle ${na.aantal} illustraties aanwezig, heel en van snelle versies voorzien`);
}
console.log(`\nTotaal: ${Object.entries(totaal).map(([k, v]) => `${k} ${kB(v)}`).join(", ")}`);
console.log(`${uitvoeren ? `${gemaakt} snelle versies opgeslagen` : "proefdraai: niets opgeslagen (voeg --uitvoeren toe)"}; ${problemen} problemen.`);
process.exit(problemen ? 2 : 0);
