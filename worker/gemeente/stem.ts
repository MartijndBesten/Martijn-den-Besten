// Bijbelreis – voorlezen met een vaste, professionele stem (docs/gemeente/voorleesstem.md).
//
// Route: ElevenLabs via de bestaande Workers AI-koppeling (env.AI) en AI Gateway, betaald uit tegoed (‘Unified
// Billing’): geen eigen sleutel, geen apart account. Besluit Martijn 30-11-2026: ElevenLabs, starttegoed 10 dollar.
// De audio wordt vooraf gemaakt en bewaard (één bestand per bladzijde): niets wordt gemaakt als een bezoeker op
// Voorlezen tikt. Elk fragment wordt na het maken teruggeluisterd met spraakherkenning (Workers AI, whisper): namen
// en lange woorden die niet terugkomen, staan in het beheer als ‘luister dit na’.

import type { GmEnv } from "./basis";
import { b64 } from "./basis";
import { BudgetOp, MODELLEN, boek, reserveer, reserveerTegoed, schat } from "./ai";
import { type Uitspraakregel, vergelijkUitspraak, voorUitspraak } from "./uitspraak";

export const GATEWAY = "default";

/** Prijs per teken in dollar (developers.cloudflare.com/ai/models/elevenlabs/…, geraadpleegd 30-11-2026). */
export const PRIJS_PER_TEKEN: Record<string, number> = {
  "elevenlabs/eleven-multilingual-v2": 0.0001,
  "elevenlabs/eleven-v3": 0.0001,
  "elevenlabs/eleven-flash-v2-5": 0.00005,
};
export const kostenVan = (model: string, tekens: number) => (PRIJS_PER_TEKEN[model] ?? 0.0001) * tekens;

/** Omvang om kosten mee te ramen (gemeten op de live inhoud van 29-11-2026). */
export const OMVANG = { prentenboek: 1100, maand: 19350 };

export type Stem = { sleutel: string; naam: string; voice_id: string; model: string };
export type Kandidaat = Stem & { omschrijving: string; soort: "bibliotheek" | "standaard" };

/**
 * Kandidaten voor de luisterstudio, in volgorde van voorkeur: eerst zeven Nederlandse stemmen, daarna standaardstemmen
 * als terugval. De studio maakt fragmenten tot er vijf werkende stemmen zijn. Nederlandse stemmen uit de bibliotheek van ElevenLabs (stem-ID's uit een openbare catalogus, niet door ons
 * geverifieerd) werken alleen als AI Gateway ze kent; de standaardstemmen van ElevenLabs werken altijd en spreken
 * Nederlands via de meertalige modellen. Wat niet werkt, valt vanzelf af.
 */
export const KANDIDATEN: Kandidaat[] = [
  { sleutel: "ruth", naam: "Ruth", voice_id: "yO6w2xlECAQRFP6pX7Hw", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse stem, ‘vriendelijke kinderverhalenverteller’, middelbare leeftijd." },
  { sleutel: "melanie", naam: "Melanie", voice_id: "SXBL9NbvTrjsJQYay2kT", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse vertelstem, jong en levendig." },
  { sleutel: "jennifer", naam: "Jennifer", voice_id: "D6MRWCKoavI2xUJXmaCb", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse stem, rustig en helder." },
  // Aangevuld 01-12-2026 (kwaliteitscontrole): Nederlandse vrouwenstemmen uit de openbare catalogus van json2video.com
  // (derde partij; de stemmenbibliotheek van ElevenLabs zelf is zonder account niet te lezen). Niet geverifieerd.
  { sleutel: "roos", naam: "Roos", voice_id: "7qdUFMklKPaaAVMsBTBt", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse stem: fris, jong, warm en opgewekt (volgens de catalogus)." },
  { sleutel: "marianne", naam: "Marianne", voice_id: "tfweP7lGJyLeNV9dH1Rm", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse stem: zacht, rustig en warm, wat ouder (volgens de catalogus; naam en ID niet zeker)." },
  { sleutel: "bella", naam: "Bella", voice_id: "XJa38TJgDqYhj5mYbSJA", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse vrouwenstem (omschrijving onbekend)." },
  { sleutel: "noa", naam: "Noa", voice_id: "94W4cf0CMSgymY1uoRiX", model: "elevenlabs/eleven-multilingual-v2", soort: "bibliotheek", omschrijving: "Nederlandse vrouwenstem (omschrijving onbekend)." },
  { sleutel: "sarah", naam: "Sarah", voice_id: "EXAVITQu4vr4xnSDxMaL", model: "elevenlabs/eleven-v3", soort: "standaard", omschrijving: "Standaardstem van ElevenLabs: zacht en warm. Spreekt Nederlands via het nieuwste meertalige model (v3)." },
  { sleutel: "matilda", naam: "Matilda", voice_id: "XrExE9yKIg1WjnnlVkGX", model: "elevenlabs/eleven-v3", soort: "standaard", omschrijving: "Standaardstem van ElevenLabs: vriendelijk en vertellend (v3)." },
  { sleutel: "alice", naam: "Alice", voice_id: "Xb7hH8MSUJpSbSDYk0k2", model: "elevenlabs/eleven-v3", soort: "standaard", omschrijving: "Standaardstem van ElevenLabs: helder en zelfverzekerd (v3)." },
  { sleutel: "laura", naam: "Laura", voice_id: "FGY2WhTYpPnrIDTdsKH5", model: "elevenlabs/eleven-v3", soort: "standaard", omschrijving: "Standaardstem van ElevenLabs: jong en opgewekt (v3)." },
  { sleutel: "lily", naam: "Lily", voice_id: "pFZP5JQG7iQjIQuC4Bku", model: "elevenlabs/eleven-v3", soort: "standaard", omschrijving: "Standaardstem van ElevenLabs: warm, iets lager (v3)." },
  { sleutel: "sarah-v2", naam: "Sarah (stabiel)", voice_id: "EXAVITQu4vr4xnSDxMaL", model: "elevenlabs/eleven-multilingual-v2", soort: "standaard", omschrijving: "Dezelfde stem als Sarah, met het stabielere model (multilingual v2)." },
];

/** Echte tekst uit het prentenboek van 29-11 (middagpreek, 4–7 jaar): een Bijbelse naam, vragen, dialoog, emotie en uitleg. */
export const FRAGMENT =
  "Johannes zit in de gevangenis. Hij hoort wat de Heere Jezus doet. Maar Johannes zit nog steeds gevangen. Hij gaat twijfelen: hij weet het niet meer zeker. Is de Heere Jezus wel de Koning die komen zou?\n\n" +
  "Johannes doet iets goeds. Hij houdt zijn vraag niet voor zichzelf. Hij stuurt twee vrienden naar de Heere Jezus. Zij vragen: Bent U het, de Koning die komen zou?\n\n" +
  "De Heere Jezus wordt niet boos. Hij zegt: kijk maar wat er gebeurt. Wie blind was, kan zien. Wie niet kon lopen, springt van blijdschap. Dat had God lang geleden beloofd.\n\n" +
  "De vrienden vertellen het aan Johannes. Ja, de Heere Jezus is de Koning! Hij doet het anders dan Johannes dacht: stil en zonder te vechten. Jij mag ook met al je vragen naar Hem toe gaan.\n\n" +
  "En dan nog een paar woorden om goed te luisteren: Johannes de Doper, Jesaja, Mattheüs, Petrus, Advent, de wederkomst en gerechtigheid.";

const MAX_TEKENS = 2500;
const SEED = 2911;

/** Instellingen per model: rustig, warm, iets langzamer dan gewoon (voor kinderen), steeds hetzelfde (vaste seed). */
function invoerVoor(stem: Stem, tekst: string, rond?: { vorige?: string; volgende?: string }) {
  const v3 = stem.model === "elevenlabs/eleven-v3";
  return {
    text: tekst,
    voice_id: stem.voice_id,
    language_code: "nl",
    output_format: "mp3_44100_128",
    seed: SEED,
    voice_settings: v3 ? { stability: 0.5 } : { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true, speed: 0.95 },
    ...(!v3 && rond?.vorige ? { previous_text: rond.vorige.slice(-600) } : {}),
    ...(!v3 && rond?.volgende ? { next_text: rond.volgende.slice(0, 600) } : {}),
  };
}

/** Haalt de audio uit het antwoord: een adres, base64 of de bytes zelf. */
async function audioUit(r: unknown): Promise<Uint8Array> {
  if (r instanceof ArrayBuffer) return new Uint8Array(r);
  if (r instanceof Uint8Array) return r;
  if (r && typeof (r as ReadableStream).getReader === "function") return new Uint8Array(await new Response(r as ReadableStream).arrayBuffer());
  const o = (r ?? {}) as Record<string, unknown>;
  const a = (o.audio ?? (o.result as Record<string, unknown> | undefined)?.audio) as unknown;
  if (typeof a === "string" && /^https:\/\//.test(a)) {
    const antw = await fetch(a);
    if (!antw.ok) throw new Error(`Audio ophalen lukte niet (${antw.status}).`);
    return new Uint8Array(await antw.arrayBuffer());
  }
  if (typeof a === "string" && a.length > 100) {
    const s = atob(a.replace(/^data:[^,]*,/, ""));
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  if (a instanceof ArrayBuffer) return new Uint8Array(a);
  throw new Error("Het antwoord bevatte geen audio.");
}

/** Begrijpelijke melding voor de bekende fouten van AI Gateway (tegoed, toegang, onbekende stem). */
export function stemFout(e: unknown): string {
  const t = String((e as Error)?.message ?? e);
  if (/2052|2021|insufficient|balance|402/i.test(t)) return "Er is (nog) geen tegoed voor de voorleesstem. Laad tegoed in Cloudflare: AI → AI Gateway → Credits Available → Manage → Top-up credits.";
  if (/2049|authentication is required|unified billing is not enabled/i.test(t)) return "AI Gateway staat nog niet klaar voor betalen met tegoed (de gateway ‘default’ moet authenticatie aan hebben). Zie docs/gemeente/voorleesstem.md.";
  if (/voice_not_found|voice.*not.*found|404/i.test(t)) return "Deze stem is via AI Gateway niet beschikbaar.";
  return `De stem gaf een fout: ${t.slice(0, 180)}`;
}

/**
 * Laat een tekst inspreken. Reserveert eerst binnen het maandbudget (dollar) en boekt daarna de werkelijke kosten.
 * Geeft de MP3-bytes, het aantal tekens en de kosten.
 */
export async function spreek(
  env: GmEnv, db: D1Database, kerk: string, maandbudget: number, stem: Stem, tekst: string, nuSec: number,
  opt: { woordenboek?: Uitspraakregel[]; vorige?: string; volgende?: string; soort?: string } = {},
): Promise<{ audio: Uint8Array; tekens: number; dollar: number; uitgesproken: string }> {
  if (!env.AI) throw new Error("Workers AI is niet gekoppeld aan deze Worker.");
  const uitgesproken = voorUitspraak(tekst, opt.woordenboek).slice(0, MAX_TEKENS);
  if (!uitgesproken) throw new Error("Er is geen tekst om voor te lezen.");
  const tekens = uitgesproken.length, dollar = kostenVan(stem.model, tekens);
  const res = await reserveerTegoed(db, kerk, maandbudget, dollar, nuSec, opt.soort ?? "stem", stem.model);
  try {
    const r = await env.AI.run(stem.model, invoerVoor(stem, uitgesproken, { vorige: opt.vorige, volgende: opt.volgende }), { gateway: { id: GATEWAY } });
    const audio = await audioUit(r);
    if (audio.length < 2000) throw new Error("De audio is te kort.");
    await boek(db, kerk, opt.soort ?? "stem", stem.model, 0, true, `${stem.naam}: ${tekens} tekens`, nuSec, dollar, res);
    return { audio, tekens, dollar, uitgesproken };
  } catch (e) {
    await boek(db, kerk, opt.soort ?? "stem", stem.model, 0, false, `${stem.naam}: ${String((e as Error)?.message ?? e)}`, nuSec, 0, res);
    throw e;
  }
}

/**
 * Luistert een gemaakt fragment terug met spraakherkenning (whisper) en vergelijkt dat met de tekst. Kost een paar
 * neurons (binnen het dagbudget). Geeft null als het terugluisteren zelf niet lukt (dat blokkeert niets).
 */
export async function luisterTerug(env: GmEnv, db: D1Database, kerk: string, dagbudget: number, audio: Uint8Array, tekst: string, nuSec: number): Promise<{ herkend: number; gemist: string[]; gehoord: string } | null> {
  if (!env.AI) return null;
  const seconden = Math.max(5, audio.length / 16000); // 128 kbit/s ≈ 16 kB per seconde
  const geschat = schat.transcriptie(seconden);
  let res = 0;
  try {
    res = await reserveer(db, kerk, dagbudget, geschat, nuSec, "terugluisteren", MODELLEN.transcriptie);
    const r = (await env.AI.run(MODELLEN.transcriptie, { audio: b64(audio), language: "nl", task: "transcribe" })) as { text?: string };
    await boek(db, kerk, "terugluisteren", MODELLEN.transcriptie, geschat, true, `${Math.round(seconden)} s`, nuSec, 0, res);
    const gehoord = String(r?.text ?? "");
    return { ...vergelijkUitspraak(tekst, gehoord), gehoord: gehoord.slice(0, 1500) };
  } catch (e) {
    if (!(e instanceof BudgetOp)) await boek(db, kerk, "terugluisteren", MODELLEN.transcriptie, geschat, false, String(e), nuSec, 0, res);
    return null;
  }
}
