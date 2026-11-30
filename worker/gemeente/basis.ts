// Bijbelreis voor gemeenten — gedeelde bouwstenen van de Worker (docs/gemeente/README.md).
// Eén eigen D1-database (binding GDB), los van de webshopgegevens; elke query filtert op `kerk`.

export type GmEnv = {
  GDB?: D1Database;
  AI?: { run: (model: string, input: unknown, options?: unknown) => Promise<unknown> };
  HASH_SECRET?: string;
};

export type Kerk = {
  slug: string;
  naam: string;
  plaats: string;
  instellingen: Instellingen;
  beheer_hash: string;
};

export type Instellingen = {
  openbaar: boolean; // false = afgeschermde voorvertoning: alleen de beheerder ziet de inhoud
  prikbord_open: boolean; // false = het prikbord is (nog) niet openbaar; inzenden en modereren werken wel
  inzenden_open: boolean; // ouders kunnen inzenden (ook als het prikbord zelf nog dicht is)
  ai_kleurplaat: boolean; // kleurplaat laten tekenen door Workers AI (anders alleen de eigen tekenset)
  ai_dagbudget: number; // maximaal geschatte neurons per UTC-dag voor deze kerk (gratis 10.000 per account; daarboven $0,011 per 1.000)
  ai_kleurplaat_per_dag: number; // maximaal aantal nieuwe AI-kleurplaten per dag (alle bezoekers samen)
  bewaar_dagen: number; // goedgekeurde inzendingen blijven zo lang staan
  voorbeeld_hash?: string; // SHA-256 van de voorvertoningscode (lezen zonder beheerrechten); nooit openbaar
  // Diensten die met tegoed van AI Gateway worden betaald (voorleesstem, eventueel een externe schrijver): hoogstens
  // zoveel dollar per kalendermaand (alle onderdelen samen). Besluit Martijn 30-11-2026: starttegoed 10 dollar.
  tegoed_maandbudget: number;
  // De gekozen voorleesstem (beheer → Luisterstudio). Zonder keuze: de stem van het apparaat.
  voorleesstem?: { sleutel: string; naam: string; voice_id: string; model: string } | null;
  // Uitspraakwoordenboek voor de voorleesstem: woorden die anders moeten klinken (‘van’ → ‘naar’).
  uitspraak?: { van: string; naar: string }[];
  // Wie schrijft de uitwerking in de automatische verwerking (docs/gemeente/automatisering.md):
  // - "handmatig" (standaard): de verwerking pauzeert na het uitschrijven; de redactie kopieert de opdracht naar haar
  //   eigen Claude-abonnement en plakt het antwoord terug, daarna gaat alles vanzelf verder. Geen extra kosten.
  // - "claude": Claude via AI Gateway (tegoed, ±$0,30 per preek) — alleen na kostenakkoord van Martijn.
  // - "workers-ai": gratis binnen het dagbudget, maar in de test van 30-11-2026 inhoudelijk onvoldoende.
  schrijver?: "handmatig" | "workers-ai" | "claude";
  // Welk Workers AI-model de uitwerking schrijft (alleen modellen die in neurons rekenen; zie ai.ts → TEKSTMODELLEN).
  schrijfmodel?: string;
};

export const STANDAARD: Instellingen = {
  openbaar: false,
  prikbord_open: false,
  inzenden_open: true,
  ai_kleurplaat: false,
  ai_dagbudget: 15000,
  tegoed_maandbudget: 3,
  schrijver: "handmatig",
  ai_kleurplaat_per_dag: 25,
  bewaar_dagen: 365,
};

export const KERK_SLUGS = /^[a-z][a-z0-9-]{1,30}$/;

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...extra },
  });
}
export const fout = (melding: string, status = 400, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  json({ ok: false, melding, ...extra }, status, headers);

export async function leesJson(request: Request, max: number): Promise<Record<string, unknown> | Response> {
  const lengte = Number(request.headers.get("Content-Length") ?? "0");
  if (lengte > max) return fout("Het verzoek is te groot.", 413);
  const tekst = await request.text();
  if (tekst.length > max) return fout("Het verzoek is te groot.", 413);
  try {
    const v = JSON.parse(tekst);
    if (!v || typeof v !== "object" || Array.isArray(v)) return fout("Ongeldig verzoek.", 400);
    return v as Record<string, unknown>;
  } catch {
    return fout("Ongeldig verzoek.", 400);
  }
}

const enc = new TextEncoder();
export function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function vanB64(tekst: string): Uint8Array | null {
  try {
    const bin = atob(tekst.replace(/^data:[^,]*,/, "").replace(/\s+/g, ""));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}
export const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function hmacHex(sleutel: string, waarde: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(sleutel), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(waarde)));
}
export async function sha256Hex(waarde: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(waarde)));
}
/** Vergelijking in constante tijd (voor hashes van gelijke lengte). */
export function gelijk(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let v = 0;
  for (let i = 0; i < a.length; i++) v |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return v === 0;
}
export function willekeurig(bytes = 32): string {
  return b64(crypto.getRandomValues(new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// --- Beheersleutel: PBKDF2-SHA256 (Workers staat hoogstens 100.000 iteraties toe) ---
export const PBKDF2_ITERATIES = 100_000;
export async function pbkdf2(sleutel: string, zout: Uint8Array, iteraties = PBKDF2_ITERATIES): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(sleutel), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: zout, iterations: iteraties }, k, 256);
  return b64(new Uint8Array(bits));
}
export async function maakSleutelHash(sleutel: string): Promise<string> {
  const zout = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIES}$${b64(zout)}$${await pbkdf2(sleutel, zout)}`;
}
export async function controleerSleutel(sleutel: string, opgeslagen: string): Promise<boolean> {
  const [soort, it, zout, hash] = opgeslagen.split("$");
  if (soort !== "pbkdf2" || !zout || !hash) return false;
  const z = vanB64(zout);
  if (!z) return false;
  return gelijk(await pbkdf2(sleutel, z, Math.min(Number(it) || PBKDF2_ITERATIES, PBKDF2_ITERATIES)), hash);
}

// --- Begrenzing (vast venster) in de eigen database ---
export async function begrens(db: D1Database, emmer: string, wie: string, max: number, venster: number, nu: number): Promise<boolean> {
  const start = Math.floor(nu / venster) * venster;
  const rij = await db
    .prepare("INSERT INTO gm_begrenzing (key, count, window_start) VALUES (?1, 1, ?2) ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count")
    .bind(`${emmer}:${wie}:${start}`, start)
    .first<{ count: number }>();
  return (rij?.count ?? 1) <= max;
}

/** Naamloze bezoekerssleutel: HMAC van IP en dag; het IP-adres zelf wordt nergens bewaard. */
export async function bezoeker(request: Request, env: GmEnv, nu: number): Promise<string> {
  const dag = Math.floor(nu / 86400);
  return (await hmacHex(env.HASH_SECRET || "bijbelreis-gemeente", `gm|${request.headers.get("CF-Connecting-IP") ?? "lokaal"}|${dag}`)).slice(0, 32);
}

export function leesCookie(request: Request, naam: string): string {
  const c = request.headers.get("Cookie") ?? "";
  for (const deel of c.split(/;\s*/)) {
    const i = deel.indexOf("=");
    if (i > 0 && deel.slice(0, i) === naam) return deel.slice(i + 1);
  }
  return "";
}

export function instellingenVan(ruw: string): Instellingen {
  let v: Partial<Instellingen> = {};
  try {
    v = JSON.parse(ruw || "{}");
  } catch {
    /* standaard */
  }
  return { ...STANDAARD, ...v };
}

export async function haalKerk(db: D1Database, slug: string): Promise<Kerk | null> {
  if (!KERK_SLUGS.test(slug)) return null;
  const r = await db.prepare("SELECT slug, naam, plaats, instellingen, beheer_hash FROM gm_kerk WHERE slug = ?1").bind(slug).first<{ slug: string; naam: string; plaats: string; instellingen: string; beheer_hash: string }>();
  if (!r) return null;
  return { ...r, instellingen: instellingenVan(r.instellingen) };
}

export async function log(db: D1Database, kerk: string, actie: string, detail = ""): Promise<void> {
  await db.prepare("INSERT INTO gm_logboek (kerk, actie, detail) VALUES (?1, ?2, ?3)").bind(kerk, actie, detail.slice(0, 500)).run();
}

/** Een BLOB uit D1 als bytes. Afhankelijk van de runtime komt een BLOB terug als ArrayBuffer, Uint8Array of number[]. */
export function blobBytes(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (ArrayBuffer.isView(v)) return new Uint8Array((v as ArrayBufferView).buffer, (v as ArrayBufferView).byteOffset, (v as ArrayBufferView).byteLength);
  if (Array.isArray(v)) return Uint8Array.from(v as number[]);
  return new Uint8Array(0);
}
