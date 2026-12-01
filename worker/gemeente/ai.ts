// Workers AI met een hard dagbudget. Workers AI rekent in ‘neurons’; elk Cloudflare-account heeft 10.000 gratis
// neurons per UTC-dag; daarboven $0,011 per 1.000 neurons (Workers Paid). Deze module schat het verbruik vóór elke
// aanroep en weigert als het dagbudget van de kerk of het account-plafond (alle kerken samen) zou worden overschreden.
// Besluit Martijn 01-12-2026: voorlopig maximaal 10.000 neurons per dag (het gratis deel van het account). Eerder
// gepland: dagbudget 15.000 en plafond 16.000; dat gaat pas door na een nieuw besluit. Let op: het plafond telt alleen het
// verbruik van de gemeenteomgeving; het gratis deel geldt voor het hele account (zie docs/gemeente/automatisering.md).
// Tarieven: developers.cloudflare.com/workers-ai/platform/pricing (geraadpleegd 30-11-2026).

import type { GmEnv } from "./basis";

export const MODELLEN = {
  transcriptie: "@cf/openai/whisper-large-v3-turbo", // 46,63 neurons per audiominuut
  generatie: "@cf/openai/gpt-oss-120b", // 31.818 per M invoer-tokens, 68.182 per M uitvoer-tokens
  kleurplaat: "@cf/black-forest-labs/flux-1-schnell", // 4,8 per 512×512-tegel + 9,6 per stap
  // Prentenboekplaten en (beheer-)kleurplaten: FLUX.2 [klein] 4B. Gemeten 01-12-2026 (per aanroep, GraphQL aiInferenceAdaptive):
  // altijd minstens vier uitvoertegels (104,2 neurons), ook bij een klein beeld, plus ±3,7 per referentiebeeld. Zie schat.prent.
  prent: "@cf/black-forest-labs/flux-2-klein-4b",
} as const;

// Besluit Martijn 01-12-2026: 10.000 neurons per dag (het gratis deel van het account) is een HARDE grens. Intern stoppen we
// bij 9.500: ruimte voor de onzekerheid in de schattingen en voor verbruik buiten deze administratie (kwaliteitscontrole
// 01-12-2026). Elke aanroep reserveert vooraf zijn schatting (ook parallelle en herhaalde aanroepen; zie reserveer).
export const HARDE_GRENS = 10000;
export const ACCOUNT_PLAFOND = 9500;
/** Reserve op de (gemeten) kosten van het tekenmodel, zie schat.prent. */
export const FLUX_MARGE = 1.05;
export const tokensVan = (tekst: string) => Math.ceil(tekst.length / 3.4);
export const schat = {
  // Whisper: Cloudflare telde op 01-12 3% meer dan deze formule; 5% marge.
  transcriptie: (seconden: number) => (Math.max(1, seconden) / 60) * 46.63 * 1.05,
  generatie: (invoerTokens: number, uitvoerTokens: number) => (invoerTokens * 31818 + uitvoerTokens * 68182) / 1e6,
  kleurplaat: (stappen = 4) => (4 * 4.8 + stappen * 9.6) * 1.5, // FLUX.1 (oud): niet gemeten, ruime marge
  // FLUX.2 [klein]: tarief 26,05 per uitvoertegel van 512×512 en 5,37 per invoerbeeld. Per aanroep gemeten (01-12-2026,
  // 71 aanroepen): Cloudflare rekent altijd minstens vier uitvoertegels (104,2), ook bij 496×368 (eerder geschat op 26 en
  // daardoor 3× te laag geboekt), plus ±3,74 per referentiebeeld. Een mislukte aanroep kost soms niets en soms een volle
  // aanroep; die boeken we daarom voluit. Met deze formule en 5% reserve ligt de boeking 5–7% boven het werkelijke verbruik
  // (in plaats van de eerdere vaste marge van 1,5, die bij kleine beelden juist te laag uitkwam).
  prent: (breedte: number, hoogte: number, referenties = 0) =>
    (Math.max(4, Math.ceil((breedte * hoogte) / (512 * 512))) * 26.05 + referenties * 5.37) * FLUX_MARGE,
};

const dag = (nuSec: number) => new Date(nuSec * 1000).toISOString().slice(0, 10);

export async function verbruikVandaag(db: D1Database, kerk: string | null, nuSec: number): Promise<number> {
  const r = kerk
    ? await db.prepare("SELECT COALESCE(SUM(neurons), 0) AS n FROM gm_ai_log WHERE dag = ?1 AND kerk = ?2").bind(dag(nuSec), kerk).first<{ n: number }>()
    : await db.prepare("SELECT COALESCE(SUM(neurons), 0) AS n FROM gm_ai_log WHERE dag = ?1").bind(dag(nuSec)).first<{ n: number }>();
  return r?.n ?? 0;
}

export class BudgetOp extends Error {}

/**
 * Reserveert vooraf de geschatte neurons, in één databasestap: de regel wordt alleen toegevoegd als het dagbudget van de
 * kerk én het plafond van het account het toelaten. Zo kunnen gelijktijdige aanroepen (drie tekeningen tegelijk, de cron
 * en het beheer) de grens samen niet overschrijden. De regel (ok = 2, ‘bezig’) telt meteen mee; boek() werkt hem bij met
 * het werkelijke verbruik. Blijft een reservering hangen (afgebroken aanroep), dan blijft ze meetellen: voorzichtig.
 * Gooit BudgetOp met een begrijpelijke melding. Geeft het id van de reservering.
 */
export async function reserveer(db: D1Database, kerk: string, dagbudget: number, geschat: number, nuSec: number, soort = "", model = ""): Promise<number> {
  const d = dag(nuSec), n = Math.round(geschat * 100) / 100, grens = Math.min(dagbudget, ACCOUNT_PLAFOND);
  const r = await db
    .prepare(
      "INSERT INTO gm_ai_log (kerk, dag, soort, model, neurons, ok, detail, tijd, dollar) " +
        "SELECT ?1, ?2, ?3, ?4, ?5, 2, 'gereserveerd', ?6, 0 " +
        "WHERE (SELECT COALESCE(SUM(neurons), 0) FROM gm_ai_log WHERE dag = ?2 AND kerk = ?1) + ?5 <= ?7 " +
        "AND (SELECT COALESCE(SUM(neurons), 0) FROM gm_ai_log WHERE dag = ?2) + ?5 <= ?8 RETURNING id",
    )
    .bind(kerk, d, soort || "reservering", model, n, nuSec, dagbudget, ACCOUNT_PLAFOND)
    .first<{ id: number }>();
  if (r?.id) return r.id;
  const [eigen, totaal] = await Promise.all([verbruikVandaag(db, kerk, nuSec), verbruikVandaag(db, null, nuSec)]);
  if (eigen + n > dagbudget) throw new BudgetOp(`Het AI-dagbudget van ${dagbudget} neurons is bereikt (vandaag ${Math.round(eigen)}). Morgen (na 01:00 uur) kan het weer.`);
  throw new BudgetOp(`Het AI-plafond van vandaag (${grens} neurons, alle kerken samen; harde grens ${HARDE_GRENS}) is bereikt (vandaag ${Math.round(totaal)}). Morgen (na 01:00 uur) kan het weer.`);
}

/**
 * Boekt een aanroep. Met `reservering` (het id uit reserveer/reserveerTegoed) wordt die regel bijgewerkt met het werkelijke
 * verbruik; zonder een nieuwe regel.
 */
export async function boek(db: D1Database, kerk: string, soort: string, model: string, neurons: number, ok: boolean, detail: string, nuSec: number, dollar = 0, reservering = 0): Promise<void> {
  const n = Math.round(neurons * 100) / 100, $ = Math.round(dollar * 1e6) / 1e6;
  if (reservering) {
    await db.prepare("UPDATE gm_ai_log SET soort = ?1, model = ?2, neurons = ?3, ok = ?4, detail = ?5, dollar = ?6 WHERE id = ?7 AND kerk = ?8")
      .bind(soort, model, n, ok ? 1 : 0, detail.slice(0, 300), $, reservering, kerk).run();
    return;
  }
  await db
    .prepare("INSERT INTO gm_ai_log (kerk, dag, soort, model, neurons, ok, detail, tijd, dollar) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)")
    .bind(kerk, dag(nuSec), soort, model, n, ok ? 1 : 0, detail.slice(0, 300), nuSec, $)
    .run();
}

/** Uitgegeven tegoed (dollar) in de kalendermaand (UTC) van nuSec. */
export async function tegoedDezeMaand(db: D1Database, kerk: string, nuSec: number): Promise<number> {
  const maand = dag(nuSec).slice(0, 7);
  const r = await db.prepare("SELECT COALESCE(SUM(dollar), 0) AS d FROM gm_ai_log WHERE kerk = ?1 AND dag LIKE ?2").bind(kerk, maand + "-%").first<{ d: number }>();
  return r?.d ?? 0;
}

/** Reserveert tegoed (dollar) binnen het maandbudget, net als reserveer(): in één stap, telt meteen mee. Geeft het id. */
export async function reserveerTegoed(db: D1Database, kerk: string, maandbudget: number, geschat: number, nuSec: number, soort = "", model = ""): Promise<number> {
  const maand = dag(nuSec).slice(0, 7), d = Math.round(geschat * 1e6) / 1e6;
  const r = await db
    .prepare(
      "INSERT INTO gm_ai_log (kerk, dag, soort, model, neurons, ok, detail, tijd, dollar) " +
        "SELECT ?1, ?2, ?3, ?4, 0, 2, 'gereserveerd', ?5, ?6 " +
        "WHERE (SELECT COALESCE(SUM(dollar), 0) FROM gm_ai_log WHERE kerk = ?1 AND dag LIKE ?7) + ?6 <= ?8 RETURNING id",
    )
    .bind(kerk, dag(nuSec), soort || "reservering", model, nuSec, d, maand + "-%", maandbudget)
    .first<{ id: number }>();
  if (r?.id) return r.id;
  const al = await tegoedDezeMaand(db, kerk, nuSec);
  throw new BudgetOp("Het maandbudget voor tegoed (" + maandbudget.toFixed(2).replace(".", ",") + " dollar) is bereikt (deze maand " + al.toFixed(2).replace(".", ",") + " dollar). Verhoog het in Beheer → Instellingen, of wacht tot volgende maand.");
}

/** Tekst uit het antwoord van een tekstmodel halen (Workers AI geeft per model een andere vorm). */
export function antwoordTekst(r: unknown): string {
  if (typeof r === "string") return r;
  const o = (r ?? {}) as Record<string, unknown>;
  if (typeof o.response === "string") return o.response;
  if (o.response && typeof o.response === "object") return JSON.stringify(o.response);
  if (typeof o.output_text === "string") return o.output_text;
  if (Array.isArray(o.content)) return (o.content as { type?: string; text?: string }[]).filter((c) => c?.type === "text" || typeof c?.text === "string").map((c) => c.text ?? "").join("");
  if (o.result && typeof o.result === "object") return antwoordTekst(o.result);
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

/** JSON uit een modelantwoord halen, ook als er tekst of ```-blokken omheen staan, als het antwoord in twee delen is
 *  geplakt (‘ga verder’ in Claude) of als er een komma te veel voor een } of ] staat. Bij een fout zegt de melding wat
 *  er mis is en wat Martijn kan doen. */
export function haalJson(tekst: string): unknown {
  const t = tekst.replace(/^\uFEFF/, "").trim();
  const blokken = codeblokken(t);
  const kandidaten: string[] = [];
  const voegToe = (x: string) => {
    if (!x) return;
    kandidaten.push(x);
    const a = x.indexOf("{"), b = x.lastIndexOf("}");
    if (a >= 0 && b > a) kandidaten.push(x.slice(a, b + 1));
  };
  if (blokken.length) voegToe(blokken.join(blokken.length > 1 ? "" : "\n"));
  voegToe(t.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, ""));
  for (const x of [...kandidaten]) kandidaten.push(x.replace(/,\s*([}\]])/g, "$1"));
  let fout: unknown = null;
  for (const x of kandidaten) {
    try { return JSON.parse(x); } catch (e) { fout ??= e; }
  }
  throw new Error(uitlegJsonFout(blokken.length ? blokken.join("") : t, fout));
}

/** De inhoud van de codeblokken (```json … ```), in volgorde. Een nieuw blok met taal (```json) opent altijd, ook als het
 *  vorige niet gesloten was: zo levert een afgebroken antwoord plus ‘ga verder’ twee delen op die precies aansluiten. */
function codeblokken(t: string): string[] {
  const delen = t.split(/(```[a-zA-Z]*)/);
  const uit: string[] = [];
  let binnen = false;
  for (const d of delen) {
    if (/^```/.test(d)) { binnen = d.length > 3 ? true : !binnen; continue; }
    if (binnen) uit.push(d.replace(/^([ \t]*\r?\n)+/, "").replace(/(\r?\n[ \t]*)+$/, ""));
  }
  return uit.filter((x) => x.includes("{") || x.includes("}") || x.includes('"'));
}

/** Een begrijpelijke melding bij een antwoord dat geen geldige JSON is. */
function uitlegJsonFout(t: string, fout: unknown): string {
  if (!t.includes("{")) return "Dit lijkt geen uitwerking: er staat geen JSON in. Plak het hele antwoord van Claude (gebruik de kopieerknop onder het antwoord).";
  // Tel accolades buiten teksten: meer open dan dicht = het antwoord is afgebroken.
  let diepte = 0, inTekst = false, escape = false;
  for (const c of t.slice(t.indexOf("{"))) {
    if (inTekst) { if (escape) escape = false; else if (c === "\\") escape = true; else if (c === '"') inTekst = false; continue; }
    if (c === '"') inTekst = true; else if (c === "{" || c === "[") diepte++; else if (c === "}" || c === "]") diepte--;
  }
  if (diepte > 0 || inTekst)
    return "Het antwoord is niet compleet: het einde ontbreekt (Claude stopte halverwege). Typ in Claude ‘ga verder’, kopieer ook dat antwoord en plak het direct achter het eerste deel. Lees daarna opnieuw in.";
  const m = /position (\d+)/.exec(String((fout as Error)?.message ?? ""));
  if (m) {
    const pos = Number(m[1]), regel = t.slice(0, pos).split("\n").length;
    return `Het antwoord is bijna goed, maar er staat een fout in rond regel ${regel}: ‘…${t.slice(Math.max(0, pos - 40), pos + 20).replace(/\s+/g, " ")}…’. Vraag Claude: ‘Geef dezelfde JSON nog eens, zonder fouten’, of herstel het hier.`;
  }
  return "Het antwoord bevat geen geldige JSON. Plak het hele antwoord van Claude, van { tot }.";
}

export async function transcribeer(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, audio: string, seconden: number, nuSec: number): Promise<string> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const geschat = schat.transcriptie(seconden);
  const res = await reserveer(db, kerk, dagbudget, geschat, nuSec, "transcriptie", MODELLEN.transcriptie);
  try {
    const r = (await env.AI.run(MODELLEN.transcriptie, { audio, language: "nl", task: "transcribe", vad_filter: true })) as { text?: string };
    await boek(db, kerk, "transcriptie", MODELLEN.transcriptie, geschat, true, `${Math.round(seconden)} s`, nuSec, 0, res);
    return (r?.text ?? "").trim();
  } catch (e) {
    // Voorzichtig: ook een mislukte aanroep kan worden geteld.
    await boek(db, kerk, "transcriptie", MODELLEN.transcriptie, geschat, false, String(e), nuSec, 0, res);
    throw e;
  }
}

export const MAX_UITVOER = 14000;

/**
 * Tekstmodellen voor de uitwerking. Workers AI rekent in neurons (per miljoen tokens in/uit); de Claude-modellen
 * lopen via AI Gateway en worden betaald uit tegoed (dollar per miljoen tokens). Bron: developers.cloudflare.com
 * (workers-ai/models en ai/models), geraadpleegd 30-11-2026.
 */
export const TEKSTMODELLEN: Record<string, { soort: "neurons" | "tegoed"; in: number; uit: number; vorm: "responses" | "chat" | "anthropic"; naam: string }> = {
  "@cf/openai/gpt-oss-120b": { soort: "neurons", in: 31818, uit: 68182, vorm: "responses", naam: "GPT-OSS 120B (Workers AI)" },
  "@cf/deepseek-ai/deepseek-v4.1-flash-1017": { soort: "neurons", in: 27273, uit: 109091, vorm: "chat", naam: "DeepSeek V4.1 Flash (Workers AI)" },
  "anthropic/claude-sonnet-5.5": { soort: "tegoed", in: 2, uit: 10, vorm: "anthropic", naam: "Claude Sonnet 5.5 (tegoed)" },
  "anthropic/claude-haiku-5.5": { soort: "tegoed", in: 0.1, uit: 0.5, vorm: "anthropic", naam: "Claude Haiku 5.5 (tegoed)" },
};

export async function genereer(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, instructies: string, invoer: string, nuSec: number): Promise<unknown> {
  return (await genereerMet(env, db, kerk, { dagbudget, maandbudget: 0 }, MODELLEN.generatie, instructies, invoer, nuSec)).json;
}

/**
 * Laat een tekstmodel een JSON-antwoord schrijven. Vooraf wordt het maximum gereserveerd (dagbudget in neurons, of
 * het maandbudget in dollar voor tegoed), achteraf het werkelijke verbruik geboekt.
 */
export async function genereerMet(
  env: GmEnv, db: D1Database, kerk: string, budget: { dagbudget: number; maandbudget: number }, model: string, instructies: string, invoer: string, nuSec: number,
  opt: { maxUit?: number; soort?: string } = {},
): Promise<{ json: unknown; tekst: string; kosten: number }> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const m = TEKSTMODELLEN[model] ?? TEKSTMODELLEN[MODELLEN.generatie];
  const maxUit = opt.maxUit ?? MAX_UITVOER;
  const inTokens = tokensVan(instructies + invoer);
  const prijs = (i: number, u: number) => (i * m.in + u * m.uit) / 1e6; // neurons of dollar, afhankelijk van het model
  const soort = opt.soort ?? "generatie";
  const res = m.soort === "neurons"
    ? await reserveer(db, kerk, budget.dagbudget, prijs(inTokens, maxUit), nuSec, soort, model)
    : await reserveerTegoed(db, kerk, budget.maandbudget, prijs(inTokens, maxUit), nuSec, soort, model);
  const invoerVoor =
    m.vorm === "responses" ? { instructions: instructies, input: invoer, reasoning: { effort: "medium" }, max_output_tokens: maxUit }
    : m.vorm === "chat" ? { messages: [{ role: "system", content: instructies }, { role: "user", content: invoer }], max_tokens: maxUit, temperature: 0.4 }
    : { max_tokens: maxUit, system: instructies, messages: [{ role: "user", content: invoer }] };
  let r: unknown;
  try {
    r = await env.AI.run(model, invoerVoor, m.soort === "tegoed" ? { gateway: { id: "default" } } : undefined);
  } catch (e) {
    // Mislukt: neurons voorzichtig laten staan (gereserveerd maximum); tegoed wordt alleen bij succes gerekend.
    await boek(db, kerk, soort, model, m.soort === "neurons" ? prijs(inTokens, maxUit) : 0, false, String(e), nuSec, 0, res);
    throw e;
  }
  const tekst = antwoordTekst(r);
  const ru = (r ?? {}) as { usage?: Record<string, number>; result?: { usage?: Record<string, number> } };
  const u = ru.usage ?? ru.result?.usage;
  const inW = u?.input_tokens ?? u?.prompt_tokens ?? inTokens;
  const uitW = u?.output_tokens ?? u?.completion_tokens ?? tokensVan(tekst) * 2; // zonder telling: denkstappen meetellen
  const kosten = prijs(inW, uitW);
  await boek(db, kerk, soort, model, m.soort === "neurons" ? kosten : 0, !!tekst, `${inW} in, ${uitW} uit`, nuSec, m.soort === "tegoed" ? kosten : 0, res);
  if (!tekst) throw new Error("Het model gaf geen antwoord.");
  return { json: haalJson(tekst), tekst, kosten };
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
  const res = await reserveer(db, kerk, dagbudget, geschat, nuSec, "kleurplaat", MODELLEN.kleurplaat);
  try {
    const r = (await env.AI.run(MODELLEN.kleurplaat, { prompt: opdracht, steps: 4 })) as { image?: string };
    if (!r?.image) throw new Error("Geen afbeelding ontvangen.");
    await boek(db, kerk, "kleurplaat", MODELLEN.kleurplaat, geschat, true, "", nuSec, 0, res);
    const bin = atob(r.image);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch (e) {
    await boek(db, kerk, "kleurplaat", MODELLEN.kleurplaat, geschat, false, String(e), nuSec, 0, res);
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
  const res = await reserveer(db, kerk, dagbudget, geschat, nuSec, opt.soort ?? "prent", MODELLEN.prent);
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
    await boek(db, kerk, opt.soort ?? "prent", MODELLEN.prent, geschat, true, `${W}×${H}${refs.length ? ` +${refs.length} ref` : ""}`, nuSec, 0, res);
    return { beeld, mime: beeldMime(beeld), neurons: geschat };
  } catch (e) {
    // Ook een mislukte aanroep kan in rekening worden gebracht: voorzichtig boeken met de schatting.
    await boek(db, kerk, opt.soort ?? "prent", MODELLEN.prent, geschat, false, String(e), nuSec, 0, res);
    throw e;
  }
}
