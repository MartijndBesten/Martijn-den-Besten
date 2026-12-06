// Illustraties bij een preek (prentenboek en kleurplaten): beschikbaarheid, geoptimaliseerde varianten en de technische
// controle vóór publicatie. Zie docs/gemeente/README.md §Illustraties.
//
// Regels (besluit Martijn, 30 november 2026):
// - Een illustratie is openbaar als ze in de gepubliceerde inhoud van een zichtbare preek staat. Er is geen aparte
//   zichtbaarheid per illustratie. Kandidaten en illustraties van concepten blijven afgeschermd (alleen beheer).
// - Het origineel (zoals het beeldmodel het leverde) blijft bewaard en wordt nooit overschreven. Bezoekers krijgen een
//   geoptimaliseerde variant: WebP of JPEG, in een vaste breedte. Elke variant is een eigen rij met een eigen id: het
//   adres /kleurplaat/<id>.<ext> verandert dus nooit van inhoud en mag een jaar in de cache.
// - Publiceren kan pas als elke illustratie aanwezig, heel en van varianten voorzien is.
//
// Varianten staan in gm_kleurplaat (soort 'variant', sleutel 'variant|<bron-id>|<breedte>|<formaat>'), zodat er geen
// nieuwe tabel of opslagdienst nodig is. De beheerpagina maakt ze in de browser (een Worker kan geen beeld coderen).

import { beeldMaat } from "./beeld";

export type Variant = { id: number; b: number; f: "webp" | "jpeg"; g: number };
export type BeeldGebruik = { id: number; soort: "plaat" | "kleurplaat"; waar: string };

/** Breedtes per soort illustratie. Platen: telefoon (768) en tablet/desktop (1024). Kleurplaten: een klein voorbeeld
 *  voor de keuzelijst (afdrukken gebeurt met het origineel). */
export const BREEDTES: Record<BeeldGebruik["soort"], number[]> = { plaat: [768, 1024], kleurplaat: [432] };
const MAX_GROOTTE: Record<number, number> = { 432: 200_000, 768: 400_000, 1024: 640_000 };

/** Cache voor een openbaar beeld: het adres is versiegebonden (een id krijgt nooit andere bytes). Browser: een jaar;
 *  de Cloudflare-cache een week, zodat een ingetrokken preek daar niet eindeloos blijft staan. */
export const CACHE_OPENBAAR = "public, max-age=31536000, s-maxage=604800, immutable";

type Inhoud = Record<string, any>;

/** Alle illustraties die de inhoud gebruikt: platen van het prentenboek (4–7 en 8–11) en de kleurplaatscènes. */
export function gebruikteBeelden(inhoud: Inhoud | null | undefined): BeeldGebruik[] {
  const uit: BeeldGebruik[] = [];
  const kinderen = inhoud?.groepen?.kinderen ?? {};
  for (const [niveau, naam] of [["jong", "4–7 jaar"], ["oud", "8–11 jaar"]] as const) {
    const verhaal = kinderen?.[niveau]?.verhaal;
    if (!Array.isArray(verhaal)) continue;
    verhaal.forEach((blad: any, n: number) => {
      const id = Number(blad?.plaat?.beeld_id);
      if (Number.isInteger(id) && id > 0) uit.push({ id, soort: "plaat", waar: `prentenboek ${naam}, bladzijde ${n + 1}` });
    });
  }
  // De headerafbeelding van de week (startpagina) krijgt dezelfde snelle versies als een plaat.
  const held = Number(inhoud?.held?.beeld_id);
  if (Number.isInteger(held) && held > 0) uit.push({ id: held, soort: "plaat", waar: "omslagafbeelding" });
  const scenes = inhoud?.kleurplaat?.scenes;
  if (Array.isArray(scenes)) {
    scenes.forEach((sc: any, n: number) => {
      const id = Number(sc?.beeld_id);
      if (Number.isInteger(id) && id > 0) uit.push({ id, soort: "kleurplaat", waar: `kleurplaat ${n + 1}` });
    });
  }
  return uit;
}

/** Bladzijden zonder plaat in een prentenboek dat verder wél getekende platen heeft (dan is het boek niet af). */
export function ontbrekendePlaten(inhoud: Inhoud | null | undefined): string[] {
  const uit: string[] = [];
  const kinderen = inhoud?.groepen?.kinderen ?? {};
  for (const [niveau, naam] of [["jong", "4–7 jaar"], ["oud", "8–11 jaar"]] as const) {
    const verhaal = kinderen?.[niveau]?.verhaal;
    if (!Array.isArray(verhaal) || !verhaal.some((b: any) => Number(b?.plaat?.beeld_id) > 0)) continue;
    verhaal.forEach((b: any, n: number) => { if (!(Number(b?.plaat?.beeld_id) > 0)) uit.push(`Prentenboek ${naam}, bladzijde ${n + 1}: er is nog geen plaat gekozen.`); });
  }
  return uit;
}

// ---- bestandscontrole ------------------------------------------------------------------------------------------------

const u32le = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);

/** Afmetingen van een WebP, of null als het geen volledig WebP-bestand is (de lengte moet bij de RIFF-kop passen). */
export function webpMaat(b: Uint8Array): { breedte: number; hoogte: number } | null {
  if (b.length < 30 || tag(b, 0) !== "RIFF" || tag(b, 8) !== "WEBP") return null;
  const riff = u32le(b, 4) + 8;
  if (riff !== b.length && riff + 1 !== b.length) return null; // afgekapt of met rommel erachter
  const soort = tag(b, 12);
  if (soort === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { breedte: (b[26] | (b[27] << 8)) & 0x3fff, hoogte: (b[28] | (b[29] << 8)) & 0x3fff };
  }
  if (soort === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const bits = u32le(b, 21);
    return { breedte: (bits & 0x3fff) + 1, hoogte: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (soort === "VP8X") return { breedte: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1, hoogte: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1 };
  return null;
}

/** Is dit een volledig JPEG- of PNG-bestand? (begin én eind aanwezig) */
export function heelBeeld(b: Uint8Array): boolean {
  if (b.length < 200) return false;
  if (b[0] === 0xff && b[1] === 0xd8) return b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9;
  if (b[0] === 0x89 && b[1] === 0x50) return b[b.length - 4] === 0xae && b[b.length - 3] === 0x42 && b[b.length - 2] === 0x60 && b[b.length - 1] === 0x82;
  return false;
}

export type VariantUitkomst = { ok: true; formaat: "webp" | "jpeg"; mime: string; breedte: number; hoogte: number } | { ok: false; reden: string };

/**
 * Controleert een aangeleverde variant: een volledig WebP- of JPEG-bestand, precies `breedte` breed (of zo breed als
 * het origineel, als dat smaller is), met dezelfde verhouding als het origineel en binnen de maximale grootte.
 */
export function controleerVariant(bytes: Uint8Array, breedte: number, origineel: { breedte: number; hoogte: number }): VariantUitkomst {
  const max = MAX_GROOTTE[breedte];
  if (!max) return { ok: false, reden: "Deze breedte wordt niet gebruikt." };
  if (bytes.length < 500) return { ok: false, reden: "De variant is leeg." };
  if (bytes.length > max) return { ok: false, reden: `De variant is te groot (${Math.round(bytes.length / 1024)} kB).` };
  let formaat: "webp" | "jpeg", maat: { breedte: number; hoogte: number } | null;
  if (bytes[0] === 0x52 && bytes[1] === 0x49) { formaat = "webp"; maat = webpMaat(bytes); }
  else if (bytes[0] === 0xff && bytes[1] === 0xd8) { formaat = "jpeg"; maat = heelBeeld(bytes) ? beeldMaat(bytes) : null; }
  else return { ok: false, reden: "Alleen WebP of JPEG." };
  if (!maat) return { ok: false, reden: "De variant is onvolledig of beschadigd." };
  const doel = Math.min(breedte, origineel.breedte);
  if (maat.breedte !== doel) return { ok: false, reden: `De variant is ${maat.breedte} breed in plaats van ${doel}.` };
  if (Math.abs(maat.hoogte - (doel * origineel.hoogte) / origineel.breedte) > 1.5) return { ok: false, reden: "De variant heeft een andere verhouding dan het origineel." };
  return { ok: true, formaat, mime: formaat === "webp" ? "image/webp" : "image/jpeg", breedte: maat.breedte, hoogte: maat.hoogte };
}

// ---- varianten in de database ------------------------------------------------------------------------------------------

export const variantSleutel = (bron: number, breedte: number, formaat: string) => `variant|${bron}|${breedte}|${formaat}`;
function leesSleutel(sleutel: string): { bron: number; b: number; f: "webp" | "jpeg" } | null {
  const m = /^variant\|(\d+)\|(\d+)\|(webp|jpeg)$/.exec(sleutel);
  return m ? { bron: +m[1], b: +m[2], f: m[3] as "webp" | "jpeg" } : null;
}
/** Het id van de illustratie waar een rij bij hoort: bij een variant het origineel, anders de rij zelf. */
export const bronVan = (id: number, soort: string, sleutel: string) => (soort === "variant" ? leesSleutel(sleutel)?.bron ?? 0 : id);

/** Alle varianten van een preek, per origineel. */
export async function variantenVanPreek(db: D1Database, kerk: string, preekId: number): Promise<Map<number, Variant[]>> {
  const uit = new Map<number, Variant[]>();
  const { results } = await db
    .prepare("SELECT id, sleutel, length(beeld) AS g FROM gm_kleurplaat WHERE kerk = ?1 AND preek_id = ?2 AND soort = 'variant' ORDER BY id")
    .bind(kerk, preekId)
    .all<{ id: number; sleutel: string; g: number }>();
  for (const r of results) {
    const s = leesSleutel(r.sleutel);
    if (!s || !r.g) continue;
    if (!uit.has(s.bron)) uit.set(s.bron, []);
    uit.get(s.bron)!.push({ id: r.id, b: s.b, f: s.f, g: r.g });
  }
  return uit;
}

/** De varianten bij de illustraties van deze inhoud, voor de bezoeker: { "<beeld_id>": [{ id, b, f, g }] }. */
export async function beeldenVoorBezoeker(db: D1Database, kerk: string, preekId: number, inhoud: Inhoud): Promise<Record<string, Variant[]>> {
  const gebruikt = new Set(gebruikteBeelden(inhoud).map((x) => x.id));
  if (!gebruikt.size) return {};
  const alle = await variantenVanPreek(db, kerk, preekId);
  const uit: Record<string, Variant[]> = {};
  for (const [bron, lijst] of alle) if (gebruikt.has(bron)) uit[String(bron)] = lijst;
  return uit;
}

export type PlatenControle = {
  /** Wat publicatie tegenhoudt, in gewone taal. */
  problemen: string[];
  /** Varianten die de beheerpagina nog moet maken. */
  ontbreekt: { id: number; breedte: number; soort: BeeldGebruik["soort"] }[];
  aantal: number;
};

/**
 * Technische controle van alle illustraties van een uitwerking: elke gekozen illustratie bestaat, hoort bij deze preek,
 * is een volledig beeldbestand en heeft voor elke breedte een variant. Leest geen hele beelden (alleen kop en staart).
 */
export async function controleerPlaten(db: D1Database, kerk: string, preekId: number, inhoud: Inhoud): Promise<PlatenControle> {
  const gebruikt = gebruikteBeelden(inhoud);
  const problemen = ontbrekendePlaten(inhoud);
  const ontbreekt: PlatenControle["ontbreekt"] = [];
  if (!gebruikt.length) return { problemen, ontbreekt, aantal: 0 };
  const { results } = await db
    .prepare("SELECT id, length(beeld) AS g, hex(substr(beeld, 1, 2)) AS kop, hex(substr(beeld, -4)) AS staart FROM gm_kleurplaat WHERE kerk = ?1 AND preek_id = ?2 AND soort = 'prent'")
    .bind(kerk, preekId)
    .all<{ id: number; g: number; kop: string; staart: string }>();
  const rijen = new Map(results.map((r) => [r.id, r]));
  const varianten = await variantenVanPreek(db, kerk, preekId);
  const gezien = new Set<number>();
  for (const x of gebruikt) {
    if (gezien.has(x.id)) continue;
    gezien.add(x.id);
    const r = rijen.get(x.id);
    const naam = x.waar.charAt(0).toUpperCase() + x.waar.slice(1);
    if (!r) { problemen.push(`${naam}: de illustratie (#${x.id}) bestaat niet meer. Kies of teken een nieuwe.`); continue; }
    const heel = (r.kop === "FFD8" && r.staart.endsWith("FFD9")) || (r.kop === "8950" && r.staart === "AE426082");
    if (!heel || r.g < 2000) { problemen.push(`${naam}: de illustratie (#${x.id}) is onvolledig opgeslagen. Teken deze opnieuw.`); continue; }
    const heeft = new Set((varianten.get(x.id) ?? []).map((v) => v.b));
    const mist = BREEDTES[x.soort].filter((b) => !heeft.has(b));
    for (const b of mist) ontbreekt.push({ id: x.id, breedte: b, soort: x.soort });
    if (mist.length) problemen.push(`${naam}: de snelle versie voor de website is nog niet gemaakt (#${x.id}).`);
  }
  return { problemen, ontbreekt, aantal: gezien.size };
}

/**
 * Staat deze illustratie in de gepubliceerde inhoud van een zichtbare preek? (Eén zoekopdracht; de inhoud is JSON
 * zonder spaties, dus "beeld_id":12 gevolgd door , of } is precies die illustratie.)
 */
export async function isGepubliceerdBeeld(db: D1Database, kerk: string, preekId: number | null, bron: number, nu: number): Promise<boolean> {
  if (!preekId || !bron) return false;
  const r = await db
    .prepare(
      "SELECT 1 AS ok FROM gm_preek WHERE id = ?1 AND kerk = ?2 AND status != 'ingetrokken' AND gepubliceerd_inhoud IS NOT NULL AND (publiceer_op IS NULL OR publiceer_op <= ?3) " +
        "AND (instr(gepubliceerd_inhoud, ?4) > 0 OR instr(gepubliceerd_inhoud, ?5) > 0 OR instr(gepubliceerd_inhoud, ?6) > 0 OR instr(gepubliceerd_inhoud, ?7) > 0 " +
        "OR instr(gepubliceerd_inhoud, ?8) > 0 OR instr(gepubliceerd_inhoud, ?9) > 0)",
    )
    .bind(preekId, kerk, nu, `"beeld_id":${bron},`, `"beeld_id":${bron}}`, `"audio_id":${bron},`, `"audio_id":${bron}}`, `"bijlage_id":${bron},`, `"bijlage_id":${bron}}`)
    .first<{ ok: number }>();
  return !!r;
}

/** Varianten opruimen van illustraties die deze preek niet (meer) gebruikt, in concept noch in de gepubliceerde versie. */
export async function ruimVariantenOp(db: D1Database, kerk: string, preekId: number, inhouden: (Inhoud | null)[]): Promise<number> {
  const gebruikt = new Set<number>();
  for (const i of inhouden) for (const x of gebruikteBeelden(i)) gebruikt.add(x.id);
  const alle = await variantenVanPreek(db, kerk, preekId);
  let weg = 0;
  for (const [bron, lijst] of alle) {
    if (gebruikt.has(bron)) continue;
    for (const v of lijst) { await db.prepare("DELETE FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2 AND soort = 'variant'").bind(kerk, v.id).run(); weg++; }
  }
  return weg;
}
