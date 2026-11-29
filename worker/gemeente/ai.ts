// Workers AI met een hard dagbudget. Workers AI rekent in ‘neurons’; elk Cloudflare-account heeft 10.000 gratis
// neurons per UTC-dag (daarboven betaald op het Paid-plan). Deze module schat het verbruik vóór elke aanroep en
// weigert als het dagbudget van de kerk (standaard 8.000) of het account-plafond (9.000, alle kerken samen) zou worden
// overschreden. Daarmee blijft het gebruik binnen het gratis tegoed. Tarieven: developers.cloudflare.com/workers-ai/platform/pricing
// (geraadpleegd 29-11-2026).

import type { GmEnv } from "./basis";

export const MODELLEN = {
  transcriptie: "@cf/openai/whisper-large-v3-turbo", // 46,63 neurons per audiominuut
  generatie: "@cf/openai/gpt-oss-120b", // 31.818 per M invoer-tokens, 68.182 per M uitvoer-tokens
  kleurplaat: "@cf/black-forest-labs/flux-1-schnell", // 4,8 per 512×512-tegel + 9,6 per stap
  // Prentenboekplaten en (beheer-)kleurplaten: FLUX.2 [klein] 4B. 26,05 neurons per uitvoer-tegel van 512×512 en 5,37 per
  // invoer-tegel (referentiebeeld). Een plaat van 1024×768 ≈ 3 tegels ≈ 80 neurons; met referentie ≈ 85.
  prent: "@cf/black-forest-labs/flux-2-klein-4b",
} as const;

export const ACCOUNT_PLAFOND = 9000;
export const tokensVan = (tekst: string) => Math.ceil(tekst.length / 3.4);
export const schat = {
  transcriptie: (seconden: number) => (Math.max(1, seconden) / 60) * 46.63,
  generatie: (invoerTokens: number, uitvoerTokens: number) => (invoerTokens * 31818 + uitvoerTokens * 68182) / 1e6,
  kleurplaat: (stappen = 4) => 4 * 4.8 + stappen * 9.6, // 1024×1024 = vier tegels
  prent: (breedte: number, hoogte: number, referenties = 0) => Math.ceil((breedte * hoogte) / (512 * 512)) * 26.05 + referenties * 5.37,
};

const dag = (nuSec: number) => new Date(nuSec * 1000).toISOString().slice(0, 10);

export async function verbruikVandaag(db: D1Database, kerk: string | null, nuSec: number): Promise<number> {
  const r = kerk
    ? await db.prepare("SELECT COALESCE(SUM(neurons), 0) AS n FROM gm_ai_log WHERE dag = ?1 AND kerk = ?2").bind(dag(nuSec), kerk).first<{ n: number }>()
    : await db.prepare("SELECT COALESCE(SUM(neurons), 0) AS n FROM gm_ai_log WHERE dag = ?1").bind(dag(nuSec)).first<{ n: number }>();
  return r?.n ?? 0;
}

export class BudgetOp extends Error {}

/** Mag een aanroep met deze geschatte kosten nog? Gooit BudgetOp met een begrijpelijke melding. */
export async function reserveer(db: D1Database, kerk: string, dagbudget: number, geschat: number, nuSec: number): Promise<void> {
  const [eigen, totaal] = await Promise.all([verbruikVandaag(db, kerk, nuSec), verbruikVandaag(db, null, nuSec)]);
  if (eigen + geschat > dagbudget) throw new BudgetOp(`Het AI-dagbudget van ${dagbudget} neurons is bereikt (vandaag ${Math.round(eigen)}). Morgen (na 01:00 uur) kan het weer.`);
  if (totaal + geschat > ACCOUNT_PLAFOND) throw new BudgetOp("Het gratis AI-tegoed van vandaag is op. Morgen (na 01:00 uur) kan het weer.");
}

export async function boek(db: D1Database, kerk: string, soort: string, model: string, neurons: number, ok: boolean, detail: string, nuSec: number): Promise<void> {
  await db
    .prepare("INSERT INTO gm_ai_log (kerk, dag, soort, model, neurons, ok, detail, tijd) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
    .bind(kerk, dag(nuSec), soort, model, Math.round(neurons * 100) / 100, ok ? 1 : 0, detail.slice(0, 300), nuSec)
    .run();
}

/** Tekst uit het antwoord van een tekstmodel halen (Workers AI geeft per model een andere vorm). */
export function antwoordTekst(r: unknown): string {
  if (typeof r === "string") return r;
  const o = (r ?? {}) as Record<string, unknown>;
  if (typeof o.response === "string") return o.response;
  if (o.response && typeof o.response === "object") return JSON.stringify(o.response);
  if (typeof o.output_text === "string") return o.output_text;
  const choices = o.choices as { message?: { content?: string } }[] | undefined;
  if (choices?.[0]?.message?.content) return choices[0].message.content;
  const output = o.output as { type?: string; content?: { type?: string; text?: string }[] }[] | undefined;
  if (Array.isArray(output)) {
    const delen: string[] = [];
    for (const item of output) if (item.type === "message" || !item.type) for (const c of item.content ?? []) if (typeof c.text === "string" && c.type !== "reasoning_text") delen.push(c.text);
    if (delen.length) return delen.join("");
  }
  return "";
}

/** JSON uit een modelantwoord halen, ook als het model er tekst of ```-blokken omheen zet. */
export function haalJson(tekst: string): unknown {
  const t = tekst.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("Het antwoord bevat geen geldige JSON.");
  }
}

export async function transcribeer(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, audio: string, seconden: number, nuSec: number): Promise<string> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const geschat = schat.transcriptie(seconden);
  await reserveer(db, kerk, dagbudget, geschat, nuSec);
  try {
    const r = (await env.AI.run(MODELLEN.transcriptie, { audio, language: "nl", task: "transcribe", vad_filter: true })) as { text?: string };
    await boek(db, kerk, "transcriptie", MODELLEN.transcriptie, geschat, true, `${Math.round(seconden)} s`, nuSec);
    return (r?.text ?? "").trim();
  } catch (e) {
    await boek(db, kerk, "transcriptie", MODELLEN.transcriptie, 0, false, String(e), nuSec);
    throw e;
  }
}

export const MAX_UITVOER = 14000;

export async function genereer(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, instructies: string, invoer: string, nuSec: number): Promise<unknown> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const inTokens = tokensVan(instructies + invoer);
  const geschat = schat.generatie(inTokens, MAX_UITVOER);
  await reserveer(db, kerk, dagbudget, geschat, nuSec);
  let r: unknown;
  try {
    r = await env.AI.run(MODELLEN.generatie, { instructions: instructies, input: invoer, reasoning: { effort: "medium" }, max_output_tokens: MAX_UITVOER });
  } catch (e) {
    await boek(db, kerk, "generatie", MODELLEN.generatie, 0, false, String(e), nuSec);
    throw e;
  }
  const tekst = antwoordTekst(r);
  const usage = ((r ?? {}) as { usage?: { input_tokens?: number; output_tokens?: number; prompt_tokens?: number; completion_tokens?: number } }).usage;
  const werkelijk = usage
    ? schat.generatie(usage.input_tokens ?? usage.prompt_tokens ?? inTokens, usage.output_tokens ?? usage.completion_tokens ?? tokensVan(tekst))
    : schat.generatie(inTokens, tokensVan(tekst) * 2); // zonder telling: denkstappen meetellen
  await boek(db, kerk, "generatie", MODELLEN.generatie, werkelijk, !!tekst, `${inTokens} tokens in`, nuSec);
  if (!tekst) throw new Error("Het model gaf geen antwoord.");
  return haalJson(tekst);
}

/** Vaste woorden die naar een beeld mogen (geen vrije tekst in de opdracht aan het beeldmodel). */
export const BEELDWOORDEN: Record<string, string> = {
  licht: "rays of light", sterren: "stars", ster: "a large star", maan: "a crescent moon", zon: "a rising sun",
  "nieuwe aarde": "a peaceful new earth with hills, trees and a river", aarde: "the globe of the earth", kerk: "a small village church with a tower",
  regenboog: "a rainbow over hills", familie: "a family of four seen from behind, walking hand in hand", hoop: "a lantern glowing in the night",
  kaars: "four advent candles", kaarsen: "four advent candles", ark: "a wooden ark on calm water", duif: "a dove with an olive branch",
  boom: "a large tree", bloemen: "simple flowers", bloem: "a flower", bergen: "mountains", berg: "a mountain", zee: "gentle sea waves",
  huis: "a cosy house", tafel: "a family table with a bible and a candle", bijbel: "an open bible", kroon: "a royal crown", stad: "a city with a wall and gates",
  schapen: "sheep in a meadow", herder: "a shepherd's staff and sheep", lamp: "an oil lamp", weg: "a winding path", poort: "an open gate",
  rivier: "a river", vogels: "birds in the sky", wolken: "clouds", engel: "", jezus: "", god: "", // bewust leeg: geen afbeelding van God, Christus of engelen
  gerechtigheid: "a balance scale", waarheid: "an open bible with light", geduld: "a seed sprouting into a plant", vrede: "a dove",
  zaad: "a seed sprouting", oogst: "a wheat field", tuin: "a garden", kribbe: "an empty wooden manger with straw", stal: "a stable at night",
};

export function beeldOpdracht(woorden: string[]): string | null {
  const delen = woorden.map((w) => BEELDWOORDEN[w.toLowerCase()]).filter((x) => x);
  if (!delen.length) return null;
  return (
    `A children's colouring page, pure black outlines on a pure white background, thick clean lines, no shading, no grey, no fill, no text, no letters. ` +
    `Simple friendly composition for a child aged 6 to 10 showing: ${delen.join(", ")}. ` +
    `No people's faces in close-up, no religious figures, no depiction of God, Jesus or angels, no symbols other than those listed. Portrait orientation, lots of open white space to colour.`
  );
}

export async function tekenKleurplaat(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, opdracht: string, nuSec: number): Promise<Uint8Array> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const geschat = schat.kleurplaat(4);
  await reserveer(db, kerk, dagbudget, geschat, nuSec);
  try {
    const r = (await env.AI.run(MODELLEN.kleurplaat, { prompt: opdracht, steps: 4 })) as { image?: string };
    if (!r?.image) throw new Error("Geen afbeelding ontvangen.");
    await boek(db, kerk, "kleurplaat", MODELLEN.kleurplaat, geschat, true, "", nuSec);
    const bin = atob(r.image);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch (e) {
    await boek(db, kerk, "kleurplaat", MODELLEN.kleurplaat, 0, false, String(e), nuSec);
    throw e;
  }
}

/** Bytes uit het antwoord van een beeldmodel (base64-veld, stream of bytes). */
export async function beeldBytes(r: unknown): Promise<Uint8Array> {
  if (r instanceof Uint8Array) return r;
  if (r instanceof ArrayBuffer) return new Uint8Array(r);
  if (r && typeof (r as ReadableStream).getReader === "function") return new Uint8Array(await new Response(r as ReadableStream).arrayBuffer());
  const o = (r ?? {}) as Record<string, unknown>;
  const b64 = typeof o.image === "string" ? o.image : typeof (o.result as { image?: string })?.image === "string" ? (o.result as { image: string }).image : "";
  if (!b64) throw new Error("Geen afbeelding ontvangen.");
  const bin = atob(b64.replace(/^data:[^,]*,/, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export const beeldMime = (b: Uint8Array) => (b[0] === 0x89 && b[1] === 0x50 ? "image/png" : b[0] === 0x52 && b[1] === 0x49 ? "image/webp" : "image/jpeg");

/**
 * Prentenboekplaat of kleurplaat met FLUX.2 [klein] 4B (multipart). Optioneel referentiebeelden (≤ 512×512) voor
 * dezelfde personages en stijl op elke bladzijde. Budget wordt vooraf gereserveerd en achteraf geboekt.
 */
export async function tekenPrent(
  env: GmEnv, db: D1Database, kerk: string, dagbudget: number, opdracht: string, nuSec: number,
  opt: { breedte?: number; hoogte?: number; referenties?: Uint8Array[]; seed?: number; soort?: string } = {},
): Promise<{ beeld: Uint8Array; mime: string; neurons: number }> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const W = opt.breedte ?? 1024, H = opt.hoogte ?? 768, refs = (opt.referenties ?? []).slice(0, 2);
  const geschat = schat.prent(W, H, refs.length);
  await reserveer(db, kerk, dagbudget, geschat, nuSec);
  const form = new FormData();
  form.append("prompt", opdracht);
  form.append("width", String(W));
  form.append("height", String(H));
  if (Number.isInteger(opt.seed)) form.append("seed", String(opt.seed));
  refs.forEach((b, i) => form.append(`input_image_${i}`, new Blob([b], { type: beeldMime(b) }), `ref${i}`));
  const vorm = new Response(form);
  try {
    const r = await env.AI.run(MODELLEN.prent, { multipart: { body: vorm.body, contentType: vorm.headers.get("content-type") } });
    const beeld = await beeldBytes(r);
    await boek(db, kerk, opt.soort ?? "prent", MODELLEN.prent, geschat, true, `${W}×${H}${refs.length ? ` +${refs.length} ref` : ""}`, nuSec);
    return { beeld, mime: beeldMime(beeld), neurons: geschat };
  } catch (e) {
    await boek(db, kerk, opt.soort ?? "prent", MODELLEN.prent, 0, false, String(e), nuSec);
    throw e;
  }
}
