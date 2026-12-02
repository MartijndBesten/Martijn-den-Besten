// Automatische verwerking van een preek: van opname (link) of transcriptie tot een volledige uitwerking die klaarstaat
// voor de eindcontrole van de redactie (docs/gemeente/automatisering.md).
//
// Stappen: transcriptie → uitwerking → platen → voorlezen → klaar. De cron van de Worker (elke twee minuten) neemt één
// verwerking tegelijk en werkt zo lang door als verantwoord is (een cronrun mag 15 minuten duren); de tussenstand staat in
// D1, zodat een volgende run verdergaat waar de vorige stopte. Is het dagbudget op, dan wacht de verwerking tot de
// volgende dag (UTC). Er wordt NIETS gepubliceerd: de uitkomst krijgt status ‘gegenereerd’ en wacht op Martijn.
// Schrijft de redactie de uitwerking zelf (instelling schrijver = "handmatig"), dan staat de verwerking na het
// uitschrijven op status ‘invoer’ en gaat ze verder zodra het antwoord is ingelezen (hervatNaInvoer).

import { BudgetOp, MODELLEN, TEKSTMODELLEN, genereerMet, transcribeer } from "./ai";
import { b64, instellingenVan, log, type GmEnv, type Instellingen } from "./basis";
import { zuiverCitaten } from "./hsv";
import { controleerInhoud, normaliseerInhoud, zuiverTaal } from "./inhoud";
import { OPDRACHT, opdrachtVoorPreek } from "./opdracht";
import { luisterTerug, spreek, stemFout } from "./stem";
import { InvoerFout, kies, tekenlijst, tekenVoorPreek, werkNaam } from "./teken";

export const STAPPEN = ["transcriptie", "uitwerking", "platen", "voorlezen", "klaar"] as const;
type Stap = (typeof STAPPEN)[number];

export type Staat = {
  bron?: { url?: string; van?: number; tot?: number; youtube?: string };
  audio?: { grootte: number; begin: number; einde: number; positie: number; bps: number };
  teksten?: string[];
  delen?: Record<string, unknown>;
  pogingen?: Record<string, number>;
  mislukt?: string[];
  stemcontrole?: Record<string, string[]>;
  meldingen: { tijd: number; tekst: string }[];
  tijden: Record<string, { van: number; tot?: number }>;
  model?: string;
  waarschuwingen?: string[];
};

type Rij = { id: number; kerk: string; preek_id: number; status: string; stap: Stap; staat: string; gestart: number };

const LOOPTIJD = 11 * 60; // seconden werk per cronrun (ruim onder de 15 minuten van Cloudflare)
const SLOT = 14 * 60;
const BROK = 960 * 1024; // ±1 minuut MP3 bij 128 kbit/s
const PARALLEL = 3; // platen tegelijk tekenen
const MAX_POGINGEN = 3;

/** Onderdelen van de uitwerking. ‘kern’ eerst (de rest bouwt erop voort), daarna de andere vier tegelijk. */
export const DELEN: { sleutel: string; wat: string; pad?: string[] }[] = [
  { sleutel: "kern", wat: "de kern: thema, kort, periode, schrift, kerntekst, uitspraken, samenvatting (kort én lang), opbouw, verbanden, begrippen, achtergrond en tijdlijn" },
  { sleutel: "jong", wat: "alleen groepen.kinderen.jong (kinderen 4–7: titel, tekenstijl, het volledige prentenboekverhaal met storyboard per bladzijde, kern, onthoudtekst en activiteiten)", pad: ["groepen", "kinderen", "jong"] },
  { sleutel: "oud", wat: "alleen groepen.kinderen.oud (kinderen 8–11: titel, tekenstijl, het volledige prentenboekverhaal met storyboard per bladzijde, kern, onthoudtekst en activiteiten)", pad: ["groepen", "kinderen", "oud"] },
  { sleutel: "ouderen", wat: "alleen groepen.tieners, groepen.volwassenen en groepen.verdieping", pad: ["groepen"] },
  { sleutel: "woensdag", wat: "alleen woensdag (met alle vier de groepen) en kleurplaat (woorden, onderschrift en scènes)" },
];

const melding = (st: Staat, nu: number, tekst: string) => { st.meldingen.push({ tijd: nu, tekst: tekst.slice(0, 300) }); if (st.meldingen.length > 80) st.meldingen.splice(0, st.meldingen.length - 80); };
const lees = (o: any, ps: string[]) => ps.reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
const morgen = (nu: number) => Math.floor(nu / 86400) * 86400 + 86400 + 300;

/** Een verwerking starten (of de lopende teruggeven). */
export async function startVerwerking(db: D1Database, kerk: string, preekId: number, bron: Staat["bron"], heeftTekst: boolean, nu: number, vanaf?: "platen" | "voorlezen"): Promise<{ id: number; nieuw: boolean }> {
  const loopt = await db.prepare("SELECT id FROM gm_verwerking WHERE preek_id = ?1 AND status IN ('wacht','bezig','invoer')").bind(preekId).first<{ id: number }>();
  if (loopt) return { id: loopt.id, nieuw: false };
  const stap: Stap = vanaf ?? (bron?.url ? "transcriptie" : "uitwerking");
  if (stap === "uitwerking" && !heeftTekst) throw new InvoerFout("Voeg een link naar de opname toe, of eerst de transcriptie.");
  const begin = vanaf === "platen" ? "Gestart: alleen de ontbrekende platen en het voorlezen." : vanaf === "voorlezen" ? "Gestart: alleen het voorlezen." : bron?.url ? "Gestart met de opname via een link." : "Gestart met de transcriptie die er al is.";
  const staat: Staat = { bron, meldingen: [{ tijd: nu, tekst: begin }], tijden: {} };
  const r = await db.prepare("INSERT INTO gm_verwerking (kerk, preek_id, status, stap, staat, gestart, bijgewerkt) VALUES (?1, ?2, 'wacht', ?3, ?4, ?5, ?5) RETURNING id").bind(kerk, preekId, stap, JSON.stringify(staat), nu).first<{ id: number }>();
  return { id: r?.id ?? 0, nieuw: true };
}

/** Voor het beheer: de laatste verwerking van een preek. */
export async function verwerkingVan(db: D1Database, preekId: number) {
  const r = await db.prepare("SELECT id, status, stap, staat, gestart, bijgewerkt, wacht_tot FROM gm_verwerking WHERE preek_id = ?1 ORDER BY id DESC LIMIT 1").bind(preekId).first<Rij & { bijgewerkt: number; wacht_tot: number }>();
  if (!r) return null;
  const st = JSON.parse(r.staat || "{}") as Staat;
  return {
    id: r.id, status: r.status, stap: r.stap, gestart: r.gestart, bijgewerkt: r.bijgewerkt, wacht_tot: r.wacht_tot || null,
    audio: st.audio ? { klaar: Math.round(((st.audio.positie - st.audio.begin) / Math.max(1, st.audio.einde - st.audio.begin)) * 100), minuten: (st.teksten ?? []).length } : null,
    delen: Object.keys(st.delen ?? {}), mislukt: st.mislukt ?? [], meldingen: st.meldingen.slice(-25), tijden: st.tijden, model: st.model ?? null,
    stemcontrole: st.stemcontrole ?? {}, waarschuwingen: st.waarschuwingen ?? [],
  };
}

export async function stopVerwerking(db: D1Database, preekId: number, nu: number): Promise<void> {
  await db.prepare("UPDATE gm_verwerking SET status = 'gestopt', bijgewerkt = ?2 WHERE preek_id = ?1 AND status IN ('wacht','bezig','invoer')").bind(preekId, nu).run();
}

/** Na het inlezen van een uitwerking door de redactie: de wachtende verwerking gaat verder met platen en voorlezen. */
export async function hervatNaInvoer(db: D1Database, preekId: number, nu: number): Promise<boolean> {
  const r = await db.prepare("SELECT id, staat FROM gm_verwerking WHERE preek_id = ?1 AND status = 'invoer' ORDER BY id DESC LIMIT 1").bind(preekId).first<{ id: number; staat: string }>();
  if (!r) return false;
  const st = JSON.parse(r.staat || "{}") as Staat;
  st.meldingen ??= []; st.tijden ??= {};
  if (st.tijden.uitwerking) st.tijden.uitwerking.tot = nu;
  melding(st, nu, "Uitwerking ingelezen door de redactie; verder met de platen en het voorlezen.");
  await db.prepare("UPDATE gm_verwerking SET status = 'wacht', stap = 'platen', staat = ?1, wacht_tot = 0, bijgewerkt = ?2 WHERE id = ?3").bind(JSON.stringify(st), nu, r.id).run();
  return true;
}

/** Cron: één verwerking een stuk verder brengen. Geeft terug of er iets is gedaan. */
export async function verwerkWachtrij(env: GmEnv, nu: () => number): Promise<boolean> {
  const db = env.GDB;
  if (!db) return false;
  const start = nu();
  const rij = await db.prepare("SELECT * FROM gm_verwerking WHERE status IN ('wacht','bezig') AND wacht_tot <= ?1 AND slot_tot < ?1 ORDER BY id LIMIT 1").bind(start).first<Rij>();
  if (!rij) return false;
  const slot = await db.prepare("UPDATE gm_verwerking SET slot_tot = ?1, status = 'bezig' WHERE id = ?2 AND slot_tot < ?3").bind(start + SLOT, rij.id, start).run();
  if (!slot.meta?.changes) return false;
  const kerkRij = await db.prepare("SELECT instellingen FROM gm_kerk WHERE slug = ?1").bind(rij.kerk).first<{ instellingen: string }>();
  const inst = instellingenVan(kerkRij?.instellingen ?? "{}");
  const st = JSON.parse(rij.staat || "{}") as Staat;
  st.meldingen ??= []; st.tijden ??= {};
  let stap: Stap = rij.stap;
  let status = "bezig", wachtTot = 0;
  const bewaar = async () => {
    await db.prepare("UPDATE gm_verwerking SET staat = ?1, stap = ?2, status = ?3, wacht_tot = ?4, bijgewerkt = ?5 WHERE id = ?6").bind(JSON.stringify(st), stap, status, wachtTot, nu(), rij.id).run();
  };
  try {
    while (nu() - start < LOOPTIJD && status === "bezig") {
      const t = nu();
      st.tijden[stap] ??= { van: t };
      const klaar = await voerUit(env, db, rij, inst, st, stap, () => nu() - start < LOOPTIJD, nu, bewaar);
      if (klaar === "invoer") { status = "invoer"; break; } // wacht op de uitwerking van de redactie
      if (!klaar) break; // tijd op: volgende cronrun
      st.tijden[stap].tot = nu();
      const volgende = STAPPEN[STAPPEN.indexOf(stap) + 1];
      if (!volgende || volgende === "klaar") {
        stap = "klaar"; status = "klaar";
        st.tijden.klaar = { van: nu(), tot: nu() };
        await rondAf(db, rij, st, nu());
      } else stap = volgende;
      await bewaar();
    }
  } catch (e) {
    if (e instanceof BudgetOp) {
      wachtTot = morgen(nu());
      status = "bezig";
      melding(st, nu(), `Wacht op nieuw dagbudget (${new Date(wachtTot * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC): ${e.message}`);
    } else {
      status = "fout";
      melding(st, nu(), `Gestopt bij ‘${stap}’: ${String((e as Error)?.message ?? e)}`);
      await log(db, rij.kerk, "verwerking gestopt door fout", `preek ${rij.preek_id}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    }
  }
  await bewaar();
  await db.prepare("UPDATE gm_verwerking SET slot_tot = 0 WHERE id = ?1").bind(rij.id).run();
  return true;
}

async function preekVan(db: D1Database, id: number) {
  return db.prepare("SELECT * FROM gm_preek WHERE id = ?1").bind(id).first<{ id: number; slug: string; datum: string; dienst: string; titel: string; schrift: string; predikant: string; inhoud: string; bron: string; status: string; versie: number }>();
}
const parse = (t: string | null | undefined): any => { try { return t ? JSON.parse(t) : {}; } catch { return {}; } };

/** Voert (een deel van) een stap uit. true = stap klaar; false = tijd op, later verder. */
async function voerUit(env: GmEnv, db: D1Database, rij: Rij, inst: Instellingen, st: Staat, stap: Stap, tijd: () => boolean, nu: () => number, bewaar: () => Promise<void>): Promise<boolean | "invoer"> {
  if (stap === "transcriptie") return transcriptie(env, db, rij, inst, st, tijd, nu, bewaar);
  if (stap === "uitwerking") return uitwerking(env, db, rij, inst, st, nu);
  if (stap === "platen") return platen(env, db, rij, inst, st, tijd, nu, bewaar);
  if (stap === "voorlezen") return voorlezen(env, db, rij, inst, st, tijd, nu, bewaar);
  return true;
}

// ---------- transcriptie: de opname in brokken van ±1 minuut ophalen (HTTP Range) en uitschrijven ----------

/** Bitrate (bytes per seconde) uit de eerste MPEG-frame-kop; null als die niet te vinden is. */
export function mp3Bps(b: Uint8Array, vanaf = 0): number | null {
  const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  for (let i = vanaf; i + 3 < b.length; i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const versie = (b[i + 1] >> 3) & 3, laag = (b[i + 1] >> 1) & 3, idx = b[i + 2] >> 4;
    if (versie !== 3 || laag !== 1 || idx === 0 || idx === 15) continue; // alleen MPEG-1 Layer III (gangbaar)
    return (KBPS[idx] * 1000) / 8;
  }
  return null;
}

export function id3Lengte(b: Uint8Array): number {
  return b.length >= 10 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + (((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127)) : 0;
}

async function haalDeel(url: string, van: number, tot: number): Promise<{ bytes: Uint8Array; totaal: number }> {
  const r = await fetch(url, { headers: { Range: `bytes=${van}-${tot}`, "User-Agent": "Bijbelreis-preekverwerking/1.0 (+https://bijbelreis.nl/sionkerk)" }, redirect: "follow" });
  if (r.status !== 206) {
    await r.body?.cancel();
    throw new Error(r.status === 200 ? "Deze link ondersteunt geen ophalen in delen. Upload het bestand in het beheer." : `De opname is niet bereikbaar (HTTP ${r.status}).`);
  }
  const totaal = Number((r.headers.get("Content-Range") ?? "").split("/")[1]);
  return { bytes: new Uint8Array(await r.arrayBuffer()), totaal: Number.isFinite(totaal) ? totaal : 0 };
}

async function transcriptie(env: GmEnv, db: D1Database, rij: Rij, inst: Instellingen, st: Staat, tijd: () => boolean, nu: () => number, bewaar: () => Promise<void>): Promise<boolean> {
  const url = st.bron?.url;
  if (!url) return true;
  if (!st.audio) {
    const kop = await haalDeel(url, 0, 65535);
    if (!kop.totaal) throw new Error("De grootte van de opname is onbekend.");
    let id3 = id3Lengte(kop.bytes), bps = mp3Bps(kop.bytes, id3);
    if (bps === null && id3 > kop.bytes.length - 4) bps = mp3Bps((await haalDeel(url, id3, id3 + 4095)).bytes);
    bps ??= 16000;
    const van = Math.max(0, (st.bron?.van ?? 0) - 3), tot = st.bron?.tot ? st.bron.tot + 3 : 0;
    const begin = Math.min(kop.totaal, id3 + Math.floor(van * bps)), einde = tot ? Math.min(kop.totaal, id3 + Math.ceil(tot * bps)) : kop.totaal;
    if (einde - begin < bps * 30) throw new Error("De opname (of het gekozen deel) is korter dan een halve minuut.");
    st.audio = { grootte: kop.totaal, begin, einde, positie: begin, bps };
    st.teksten = [];
    melding(st, nu(), `Opname: ${(kop.totaal / 1048576).toFixed(1)} MB, ongeveer ${Math.round((einde - begin) / bps / 60)} minuten uit te schrijven (${Math.round(bps / 125)} kbit/s).`);
    await bewaar();
  }
  const a = st.audio;
  while (a.positie < a.einde) {
    if (!tijd()) return false;
    const tot = Math.min(a.einde, a.positie + BROK) - 1;
    const { bytes } = await haalDeel(url, a.positie, tot);
    const tekst = await transcribeer(env, db, rij.kerk, inst.ai_dagbudget, b64(bytes), bytes.length / a.bps, nu());
    st.teksten!.push(tekst);
    a.positie = tot + 1;
    await bewaar();
  }
  const tekst = st.teksten!.filter(Boolean).join("\n\n").trim();
  if (tekst.length < 400) throw new Error("De transcriptie is te kort. Controleer de opname of het gekozen deel.");
  const p = await preekVan(db, rij.preek_id);
  const bron = { ...parse(p?.bron), tekst, soort: "opname-link", opname: st.bron?.url ? new URL(st.bron.url).hostname : "", youtube: st.bron?.youtube || undefined };
  await db.prepare("UPDATE gm_preek SET bron = ?1 WHERE id = ?2").bind(JSON.stringify(bron), rij.preek_id).run();
  melding(st, nu(), `Uitgeschreven: ${st.teksten!.length} minuten, ${tekst.split(/\s+/).length} woorden.`);
  delete st.teksten; // de tekst staat nu bij de preek
  return true;
}

// ---------- uitwerking: in vijf delen, met de kern als vertrekpunt voor de rest ----------

/** Het antwoord van het model voor één onderdeel in de volledige inhoud zetten (het model geeft soms het hele schema). */
export function voegDeelIn(werk: any, deel: (typeof DELEN)[number], ruw: any): boolean {
  if (!ruw || typeof ruw !== "object") return false;
  if (deel.sleutel === "kern") {
    for (const k of ["thema", "kort", "periode", "schrift", "kerntekst", "uitspraken", "samenvatting", "opbouw", "verbanden", "begrippen", "achtergrond", "tijdlijn"]) if (ruw[k] !== undefined) werk[k] = ruw[k];
    return !!(werk.thema || werk.samenvatting);
  }
  if (deel.sleutel === "jong" || deel.sleutel === "oud") {
    const v = lees(ruw, ["groepen", "kinderen", deel.sleutel]) ?? lees(ruw, ["kinderen", deel.sleutel]) ?? ruw[deel.sleutel] ?? (Array.isArray(ruw.verhaal) ? ruw : undefined);
    if (!v || !Array.isArray(v.verhaal) || !v.verhaal.length) return false;
    ((werk.groepen ??= {}).kinderen ??= {})[deel.sleutel] = v;
    return true;
  }
  if (deel.sleutel === "ouderen") {
    let ok = false;
    for (const g of ["tieners", "volwassenen", "verdieping"]) {
      const v = lees(ruw, ["groepen", g]) ?? ruw[g];
      if (v && typeof v === "object") { (werk.groepen ??= {})[g] = v; ok = true; }
    }
    return ok;
  }
  let ok = false;
  if (ruw.woensdag && typeof ruw.woensdag === "object") { werk.woensdag = ruw.woensdag; ok = true; }
  if (ruw.kleurplaat && typeof ruw.kleurplaat === "object") { werk.kleurplaat = ruw.kleurplaat; ok = true; }
  return ok;
}

/** Afwerking van een gegenereerde uitwerking: normaliseren, citaten en taal zuiveren, woensdagtijd zetten. */
export function werkAf(ruw: unknown, datum: string, door: string, bronSoort: string): { inhoud: Record<string, any>; fouten: string[]; waarschuwingen: string[] } {
  const n = normaliseerInhoud(ruw);
  const inhoud = { ...n.inhoud, meta: { ...(n.inhoud.meta as object), gegenereerd_door: door, bron_soort: bronSoort } } as Record<string, any>;
  const waarschuwingen = [...zuiverCitaten(inhoud), ...zuiverTaal(inhoud)];
  if (inhoud.woensdag && !inhoud.woensdag.vanaf) {
    const d = new Date(Date.parse(datum + "T12:00:00Z") + 3 * 86400000).toISOString().slice(0, 10);
    inhoud.woensdag.datum = d;
    inhoud.woensdag.vanaf = `${d}T07:00:00${Number(d.slice(5, 7)) >= 4 && Number(d.slice(5, 7)) <= 10 ? "+02:00" : "+01:00"}`;
  }
  return { inhoud, fouten: n.fouten, waarschuwingen };
}

/** Welk tekstmodel schrijft: Claude alleen als Martijn dat heeft ingesteld (tegoed), anders Workers AI. */
export function schrijfmodel(inst: Instellingen): string | null {
  if (!inst.schrijver || inst.schrijver === "handmatig") return null;
  if (inst.schrijver === "claude") return "anthropic/claude-sonnet-5.5";
  const m = inst.schrijfmodel;
  return m && TEKSTMODELLEN[m]?.soort === "neurons" ? m : MODELLEN.generatie;
}

async function uitwerking(env: GmEnv, db: D1Database, rij: Rij, inst: Instellingen, st: Staat, nu: () => number): Promise<boolean | "invoer"> {
  const p = await preekVan(db, rij.preek_id);
  if (!p) throw new Error("De preek bestaat niet meer.");
  const bron = parse(p.bron);
  if (!bron.tekst || String(bron.tekst).length < 400) throw new Error("Er is geen bruikbare transcriptie.");
  const model = schrijfmodel(inst);
  if (!model) {
    melding(st, nu(), "Transcriptie klaar. Jouw stap: kopieer de opdracht naar Claude, plak het antwoord terug en lees het in. Daarna gaat de verwerking vanzelf verder.");
    return "invoer";
  }
  st.model = model;
  st.delen ??= {}; st.pogingen ??= {};
  const budget = { dagbudget: inst.ai_dagbudget, maandbudget: inst.tegoed_maandbudget };
  const basis = opdrachtVoorPreek(p, bron.tekst);
  const schrijf = async (deel: (typeof DELEN)[number]) => {
    const context = deel.sleutel === "kern" ? "" : `\n\nDE KERN VAN DEZE UITWERKING (al geschreven; bouw hierop voort, herhaal het niet)\n${JSON.stringify({ thema: (st.delen!.kern as any)?.thema, kort: (st.delen!.kern as any)?.kort, kerntekst: (st.delen!.kern as any)?.kerntekst, schrift: (st.delen!.kern as any)?.schrift, samenvatting: (st.delen!.kern as any)?.samenvatting?.kort, opbouw: (st.delen!.kern as any)?.opbouw }).slice(0, 12000)}`;
    const invoer = `${basis}${context}\n\nOPDRACHT\nSchrijf nu ALLEEN ${deel.wat}, volgens alle regels en zo volledig en zorgvuldig als het schema vraagt. Antwoord met één JSON-object in de vorm van het schema, met alleen dit onderdeel ingevuld.`;
    st.pogingen![deel.sleutel] = (st.pogingen![deel.sleutel] ?? 0) + 1;
    const r = await genereerMet(env, db, rij.kerk, budget, model, OPDRACHT, invoer, nu(), { soort: `uitwerking:${deel.sleutel}` });
    const werk: any = {};
    if (!voegDeelIn(werk, deel, r.json)) throw new Error(`Het antwoord voor ‘${deel.sleutel}’ was onvolledig.`);
    st.delen![deel.sleutel] = werk;
  };
  const probeer = async (deel: (typeof DELEN)[number]) => {
    try { await schrijf(deel); }
    catch (e) {
      if (e instanceof BudgetOp) throw e;
      melding(st, nu(), `Onderdeel ‘${deel.sleutel}’ mislukt (poging ${st.pogingen![deel.sleutel]}): ${String((e as Error)?.message ?? e).slice(0, 160)}`);
      if ((st.pogingen![deel.sleutel] ?? 0) >= MAX_POGINGEN) throw new Error(`Onderdeel ‘${deel.sleutel}’ lukte na ${MAX_POGINGEN} pogingen niet.`);
    }
  };
  if (!st.delen.kern) { await probeer(DELEN[0]); if (!st.delen.kern) return false; }
  const rest = DELEN.slice(1).filter((d) => !st.delen![d.sleutel]);
  const uitkomst = await Promise.allSettled(rest.map(probeer));
  const budgetOp = uitkomst.find((u) => u.status === "rejected" && (u as PromiseRejectedResult).reason instanceof BudgetOp) as PromiseRejectedResult | undefined;
  if (budgetOp) throw budgetOp.reason;
  const echteFout = uitkomst.find((u) => u.status === "rejected") as PromiseRejectedResult | undefined;
  if (echteFout) throw echteFout.reason;
  if (DELEN.some((d) => !st.delen![d.sleutel])) return false; // een onderdeel opnieuw in de volgende run
  // Samenvoegen en afwerken.
  const werk: any = {};
  for (const d of DELEN) {
    const deel = st.delen[d.sleutel] as any;
    for (const [k, v] of Object.entries(deel)) {
      if (k === "groepen") { werk.groepen ??= {}; for (const [g, gv] of Object.entries(v as object)) { if (g === "kinderen") werk.groepen.kinderen = { ...(werk.groepen.kinderen ?? {}), ...(gv as object) }; else werk.groepen[g] = gv; } }
      else werk[k] = v;
    }
  }
  const door = `automatisch:${model}`;
  const af = werkAf(werk, p.datum, door, bron.soort ?? "");
  st.waarschuwingen = [...af.fouten, ...af.waarschuwingen, ...controleerInhoud(af.inhoud, bron.tekst)].slice(0, 40);
  await db.prepare("UPDATE gm_preek SET inhoud = ?1, versie = versie + 1, status = 'gegenereerd', gewijzigd = ?2 WHERE id = ?3").bind(JSON.stringify(af.inhoud), nu(), p.id).run();
  await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind(`automatische verwerking: tekst (${TEKSTMODELLEN[model]?.naam ?? model})`, nu(), p.id).run();
  melding(st, nu(), `Uitwerking geschreven door ${TEKSTMODELLEN[model]?.naam ?? model} in ${DELEN.length} delen. ${st.waarschuwingen.length} aandachtspunten voor de controle.`);
  delete st.delen;
  return true;
}

// ---------- platen: alle prentenboekplaten en kleurplaten tekenen en de eerste goede kiezen ----------

async function platen(env: GmEnv, db: D1Database, rij: Rij, inst: Instellingen, st: Staat, tijd: () => boolean, nu: () => number, bewaar: () => Promise<void>): Promise<boolean> {
  st.pogingen ??= {}; st.mislukt ??= [];
  for (;;) {
    const p = await preekVan(db, rij.preek_id);
    if (!p) throw new Error("De preek bestaat niet meer.");
    const inhoud = parse(p.inhoud);
    const lijst = tekenlijst(inhoud).filter((w) => !st.mislukt!.includes(werkNaam(w)));
    if (!lijst.length) {
      melding(st, nu(), st.mislukt.length ? `Platen klaar; niet gelukt: ${st.mislukt.join(", ")} (opnieuw te tekenen in het beheer).` : "Alle platen en kleurplaten zijn getekend en gekozen.");
      return true;
    }
    if (!tijd()) return false;
    // Personageplaten eerst (de bladzijden gebruiken ze als voorbeeld), daarna een paar tegelijk.
    const refs = lijst.filter((w) => w.soort === "plaat" && w.n === "ref");
    const ronde = (refs.length ? refs : lijst).slice(0, PARALLEL);
    const uit = await Promise.allSettled(ronde.map((w) => tekenVoorPreek(env, db, rij.kerk, inst.ai_dagbudget, p.id, inhoud, w, nu(), { seed: 1000 + (st.pogingen![werkNaam(w)] ?? 0) })));
    // Opnieuw lezen en de gelukte tekeningen kiezen (de redactie kan intussen niets kapot maken: alleen platen worden gezet).
    const vers = parse((await preekVan(db, rij.preek_id))?.inhoud);
    let budget: unknown = null;
    for (let i = 0; i < ronde.length; i++) {
      const w = ronde[i], u = uit[i], naam = werkNaam(w);
      if (u.status === "fulfilled") { await kies(db, rij.kerk, vers, w, u.value.id); continue; }
      if (u.reason instanceof BudgetOp) { budget = u.reason; continue; }
      st.pogingen[naam] = (st.pogingen[naam] ?? 0) + 1;
      melding(st, nu(), `${naam}: tekenen mislukt (${String(u.reason?.message ?? u.reason).slice(0, 120)}).`);
      if (u.reason instanceof InvoerFout || st.pogingen[naam] >= MAX_POGINGEN) st.mislukt.push(naam);
    }
    await db.prepare("UPDATE gm_preek SET inhoud = ?1, gewijzigd = ?2 WHERE id = ?3").bind(JSON.stringify(vers), nu(), rij.preek_id).run();
    await bewaar();
    if (budget) throw budget;
  }
}

// ---------- voorlezen: elke bladzijde inspreken met de gekozen stem (tegoed), daarna terugluisteren ----------

async function voorlezen(env: GmEnv, db: D1Database, rij: Rij, inst: Instellingen, st: Staat, tijd: () => boolean, nu: () => number, bewaar: () => Promise<void>): Promise<boolean> {
  const stem = inst.voorleesstem;
  if (!stem) { melding(st, nu(), "Voorlezen overgeslagen: er is nog geen voorleesstem gekozen (Beheer → Luisterstudio). De site gebruikt de stem van het apparaat."); return true; }
  st.stemcontrole ??= {};
  for (const niveau of ["jong", "oud"] as const) {
    for (let n = 0; ; n++) {
      const p = await preekVan(db, rij.preek_id);
      const inhoud = parse(p?.inhoud);
      const verhaal = inhoud?.groepen?.kinderen?.[niveau]?.verhaal;
      if (!Array.isArray(verhaal) || n >= verhaal.length) break;
      const blad = verhaal[n];
      if (blad.audio_id || !(blad.voorlees || blad.tekst)) continue;
      if (!tijd()) return false;
      const tekst = String(blad.voorlees || blad.tekst);
      try {
        const r = await spreek(env, db, rij.kerk, inst.tegoed_maandbudget, stem, tekst, nu(), {
          woordenboek: inst.uitspraak, vorige: n > 0 ? String(verhaal[n - 1].voorlees || verhaal[n - 1].tekst || "") : undefined, volgende: verhaal[n + 1] ? String(verhaal[n + 1].voorlees || verhaal[n + 1].tekst || "") : undefined, soort: "voorlezen",
        });
        const id = await db.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, ?2, ?3, 'stem', 'actief', ?4, 'audio/mpeg', ?5) RETURNING id")
          .bind(rij.kerk, rij.preek_id, `stem|${niveau}|${n}|${nu()}|${stem.sleutel}`, `${niveau}: bladzijde ${n + 1} (${stem.naam})`, r.audio).first<{ id: number }>();
        const vers = parse((await preekVan(db, rij.preek_id))?.inhoud);
        const vb = vers?.groepen?.kinderen?.[niveau]?.verhaal?.[n];
        if (vb && !vb.audio_id) { vb.audio_id = id?.id; await db.prepare("UPDATE gm_preek SET inhoud = ?1, gewijzigd = ?2 WHERE id = ?3").bind(JSON.stringify(vers), nu(), rij.preek_id).run(); }
        const terug = await luisterTerug(env, db, rij.kerk, inst.ai_dagbudget, r.audio, r.uitgesproken, nu());
        if (terug && terug.gemist.length) st.stemcontrole[`${niveau}: bladzijde ${n + 1}`] = terug.gemist;
        await bewaar();
      } catch (e) {
        if (e instanceof BudgetOp) { melding(st, nu(), `Voorlezen gestopt: ${e.message}`); return true; }
        melding(st, nu(), `Voorlezen gestopt: ${stemFout(e)}`);
        return true; // de rest van de uitwerking is bruikbaar; voorlezen kan later opnieuw
      }
    }
  }
  const gemist = Object.keys(st.stemcontrole).length;
  melding(st, nu(), gemist ? `Voorgelezen met ${stem.naam}. Luister na: ${gemist} bladzijde(n) met woorden die de controle niet terughoorde.` : `Voorgelezen met ${stem.naam}; de controle hoorde alle woorden terug.`);
  return true;
}

async function rondAf(db: D1Database, rij: Rij, st: Staat, nu: number): Promise<void> {
  await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind("automatische verwerking klaar: platen en voorlezen", nu, rij.preek_id).run();
  const duur = Math.round((nu - rij.gestart) / 60);
  melding(st, nu, `Klaar voor de eindcontrole (${duur} minuten automatisch werk). Er is niets gepubliceerd.`);
  await log(db, rij.kerk, "automatische verwerking klaar", `preek ${rij.preek_id} in ${duur} min`);
}
