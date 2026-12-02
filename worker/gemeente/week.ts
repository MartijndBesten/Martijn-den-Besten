// Vereenvoudigd beheer: het weekoverzicht (besluit Martijn, 2 december 2026).
//
// Uitgangspunt: automatisering neemt werk uit handen. Het standaardscherm toont per zondag de diensten, de status van de
// verwerking en alleen wat aandacht nodig heeft. Alle automatiseerbare controles (inhoud, illustraties, snelle versies)
// draaien hier zelf; Martijn beoordeelt het resultaat en keurt goed en publiceert in één handeling, ook voor meerdere
// preken tegelijk. Wijzigingen aan een al goedgekeurde preek worden vergeleken met de gepubliceerde versie: alleen wat
// werkelijk veranderd is komt in beeld; eerdere goedkeuringen voor ongewijzigde onderdelen blijven staan.
//
// Dit bestand bevat geen nieuwe veiligheidsregels: publiceren gaat langs dezelfde controles als de handmatige route
// (technische controle van alle illustraties, geen rechtstreekse sprong van concept naar publicatie zonder controle).

import { controleerInhoud } from "./inhoud";
import { type PlatenControle, controleerPlaten, gebruikteBeelden, ruimVariantenOp } from "./platen";
import { verwerkingVan } from "./verwerking";

type Inhoud = Record<string, any>;

export type WeekPreekRij = {
  id: number; slug: string; datum: string; dienst: string; titel: string; schrift: string; predikant: string;
  status: string; publiceer_op: number | null; gepubliceerd_op: number | null; versie: number; gewijzigd: number;
  inhoud: string; bron: string; gepubliceerd_inhoud: string | null;
};

const lees = (t: string | null | undefined): Inhoud => { try { const x = t ? JSON.parse(t) : {}; return x && typeof x === "object" ? x : {}; } catch { return {}; } };

/** Test- en QA-preken staan in een eigen overzicht: de titel begint met TEST, TESTPREEK, QA of PROEFPREEK (hoofdletters maken niet uit; ‘Testament’ en ‘Proeft en ziet’ tellen niet). */
export function isTestPreek(titel: string | null | undefined): boolean {
  return /^\s*[\[(]?\s*(testpreek|test|qa|proefpreek)\b/i.test(titel ?? "");
}

// ---- vergelijken met de gepubliceerde versie -------------------------------------------------------------------------

const MEDIA_SLEUTELS = new Set(["beeld_id", "audio_id", "referentie_id"]);
const DEEL_NAAM: Record<string, string> = {
  kern: "Thema, samenvatting en verbanden",
  "groepen.kinderen.jong": "Kinderen 4–7 (tekst)",
  "groepen.kinderen.oud": "Kinderen 8–11 (tekst)",
  "groepen.tieners": "Tieners",
  "groepen.volwassenen": "Volwassenen",
  "groepen.verdieping": "Verdieping",
  woensdag: "Woensdagmoment",
  kleurplaat: "Kleurplaat (tekst)",
};

/** Kopie zonder verwijzingen naar beeld en geluid, zodat een vervangen illustratie geen tekstwijziging lijkt. */
function zonderMedia(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(zonderMedia);
  if (x && typeof x === "object") {
    const uit: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) if (!MEDIA_SLEUTELS.has(k)) uit[k] = zonderMedia(v);
    return uit;
  }
  return x;
}

/** De tekstonderdelen van een uitwerking als vergelijkbare tekenreeksen (sleutels gesorteerd). */
export function tekstDelen(inhoud: Inhoud): Record<string, string> {
  const schoon = zonderMedia(inhoud) as Inhoud;
  const stabiel = (x: unknown): string => JSON.stringify(x, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v));
  const delen: Record<string, string> = {};
  const kern: Inhoud = {};
  for (const [k, v] of Object.entries(schoon)) if (!["groepen", "woensdag", "kleurplaat"].includes(k)) kern[k] = v;
  delen.kern = stabiel(kern);
  const g = (schoon.groepen ?? {}) as Inhoud;
  const kinderen = (g.kinderen ?? {}) as Inhoud;
  delen["groepen.kinderen.jong"] = stabiel(kinderen.jong ?? null);
  delen["groepen.kinderen.oud"] = stabiel(kinderen.oud ?? null);
  for (const [k, v] of Object.entries(kinderen)) if (k !== "jong" && k !== "oud") delen["groepen.kinderen." + k] = stabiel(v);
  for (const k of ["tieners", "volwassenen", "verdieping"]) delen["groepen." + k] = stabiel(g[k] ?? null);
  delen.woensdag = stabiel(schoon.woensdag ?? null);
  delen.kleurplaat = stabiel(schoon.kleurplaat ?? null);
  return delen;
}

export type PlaatVerschil = { waar: string; soort: "plaat" | "kleurplaat"; oud: number | null; nieuw: number | null };
export type Verschil = {
  /** Zonder gepubliceerde versie: alles is nieuw. */
  nieuw: boolean;
  tekst: string[];
  platen: PlaatVerschil[];
  voorlezen: boolean;
};

/** Wat is er veranderd ten opzichte van de gepubliceerde versie (null = nog nooit gepubliceerd)? */
export function verschil(inhoud: Inhoud, gepubliceerd: Inhoud | null): Verschil {
  if (!gepubliceerd || !Object.keys(gepubliceerd).length) return { nieuw: true, tekst: [], platen: [], voorlezen: false };
  const nu = tekstDelen(inhoud), oud = tekstDelen(gepubliceerd);
  const tekst = [...new Set([...Object.keys(nu), ...Object.keys(oud)])].filter((k) => nu[k] !== oud[k]).map((k) => DEEL_NAAM[k] ?? k);
  const oudeBeelden = new Map(gebruikteBeelden(gepubliceerd).map((b) => [b.waar, b]));
  const nieuweBeelden = new Map(gebruikteBeelden(inhoud).map((b) => [b.waar, b]));
  const platen: PlaatVerschil[] = [];
  for (const waar of new Set([...oudeBeelden.keys(), ...nieuweBeelden.keys()])) {
    const a = oudeBeelden.get(waar), b = nieuweBeelden.get(waar);
    if ((a?.id ?? null) !== (b?.id ?? null)) platen.push({ waar, soort: (b ?? a)!.soort, oud: a?.id ?? null, nieuw: b?.id ?? null });
  }
  const audio = (x: Inhoud): string => JSON.stringify([...JSON.stringify(x).matchAll(/"audio_id":(\d+)/g)].map((m) => m[1]));
  return { nieuw: false, tekst, platen, voorlezen: audio(inhoud) !== audio(gepubliceerd) };
}

// ---- beoordeling ----------------------------------------------------------------------------------------------------

export type Aandacht = { soort: "actie" | "fout" | "let"; tekst: string };
export type WeekPreek = {
  id: number; slug: string; datum: string; dienst: string; titel: string; schrift: string; predikant: string;
  centraal: boolean; status: string; test: boolean;
  /** verwerken | wacht | gestopt | klaar | wijziging | gepubliceerd | ingepland | leeg */
  fase: "verwerken" | "wacht" | "gestopt" | "klaar" | "wijziging" | "gepubliceerd" | "ingepland" | "leeg";
  fase_tekst: string;
  /** nieuw = nooit gepubliceerd; wijziging = veranderd na publicatie; ongewijzigd */
  soort: "nieuw" | "wijziging" | "ongewijzigd";
  verwerking: { stap: string; status: string; sinds: number } | null;
  aandacht: Aandacht[];
  verschil: Verschil | null;
  /** Kan met één handeling goedgekeurd en gepubliceerd worden (geen blokkerende punten, niet in verwerking). */
  klaar: boolean;
  /** Er zijn alleen aandachtspunten van soort ‘let’: publiceren kan, maar bewust. */
  met_aandacht: boolean;
  zichtbaar: boolean;
  publiceer_op: number | null;
  gepubliceerd_op: number | null;
  /** Aantal illustraties dat nog snelle versies nodig heeft (maakt de beheerpagina zelf klaar vóór publicatie). */
  snelle_versies: number;
};

const STAPNAAM: Record<string, string> = { transcriptie: "opname uitschrijven", uitwerking: "uitwerking schrijven", platen: "platen tekenen", voorlezen: "voorlezen inspreken", klaar: "afronden" };
const MAX_AANDACHT = 6;

/** Technische controle: alleen wat niet vanzelf op te lossen is telt als probleem. Snelle versies maakt de pagina zelf. */
export function harde_platenproblemen(c: PlatenControle): string[] {
  return c.problemen.filter((x) => !/snelle versie/i.test(x));
}

export async function beoordeelPreek(db: D1Database, kerk: string, p: WeekPreekRij, centraal: boolean, nu: number): Promise<WeekPreek> {
  const inhoud = lees(p.inhoud);
  const gepubliceerd = p.gepubliceerd_inhoud ? lees(p.gepubliceerd_inhoud) : null;
  const heeftInhoud = !!inhoud.thema;
  const bron = lees(p.bron) as { tekst?: string };
  const v = await verwerkingVan(db, p.id).catch(() => null);
  const aandacht: Aandacht[] = [];
  const loopt = !!v && ["wacht", "bezig"].includes(v.status);
  const wachtOpMij = !!v && v.status === "invoer";
  const gestopt = !!v && v.status === "gestopt" && !heeftInhoud;

  if (wachtOpMij) aandacht.push({ soort: "actie", tekst: "De uitwerking moet door Claude geschreven en hier ingelezen worden (open de preek, knop ‘Jouw beurt’)." });
  if (gestopt) aandacht.push({ soort: "fout", tekst: `De verwerking is gestopt${v!.mislukt.length ? ` (mislukt: ${v!.mislukt.join(", ")})` : ""}. ${v!.meldingen.length ? "Laatste melding: " + v!.meldingen[v!.meldingen.length - 1].tekst : ""}`.trim() });
  else if (v && v.status === "gestopt" && v.mislukt.length) aandacht.push({ soort: "let", tekst: `De laatste verwerking is gestopt; mislukt: ${v.mislukt.join(", ")}.` });

  let platen: PlatenControle = { problemen: [], ontbreekt: [], aantal: 0 };
  let verschilUit: Verschil | null = null;
  if (heeftInhoud) {
    platen = await controleerPlaten(db, kerk, p.id, inhoud);
    for (const t of harde_platenproblemen(platen)) aandacht.push({ soort: "fout", tekst: t });
    for (const t of controleerInhoud(structuredClone(inhoud), bron.tekst ?? "")) {
      // Wat de platen al als fout meldt, niet dubbel tonen.
      if (/nog geen gekozen plaat/i.test(t) && platen.problemen.length) continue;
      aandacht.push({ soort: "let", tekst: t });
    }
    verschilUit = verschil(inhoud, gepubliceerd);
  }

  const soort: WeekPreek["soort"] = !gepubliceerd ? "nieuw" : verschilUit && (verschilUit.tekst.length || verschilUit.platen.length || verschilUit.voorlezen) ? "wijziging" : "ongewijzigd";
  const ingetrokken = p.status === "ingetrokken";
  const zichtbaar = !ingetrokken && !!gepubliceerd && (!p.publiceer_op || p.publiceer_op <= nu);
  const blokkade = aandacht.some((a) => a.soort === "fout" || a.soort === "actie");
  const klaar = heeftInhoud && !loopt && !blokkade && !ingetrokken && (soort === "nieuw" || soort === "wijziging");

  let fase: WeekPreek["fase"];
  let tekst: string;
  if (loopt) { fase = "verwerken"; tekst = `Wordt verwerkt: ${STAPNAAM[v!.stap] ?? v!.stap}`; }
  else if (wachtOpMij) { fase = "wacht"; tekst = "Wacht op jouw uitwerking"; }
  else if (gestopt) { fase = "gestopt"; tekst = "Verwerking gestopt"; }
  else if (!heeftInhoud) { fase = "leeg"; tekst = "Nog geen uitwerking"; }
  else if (soort === "nieuw") { fase = "klaar"; tekst = blokkade ? "Nieuwe preek, aandacht nodig" : "Nieuwe preek, klaar om te publiceren"; }
  else if (soort === "wijziging") { fase = "wijziging"; tekst = blokkade ? "Wijziging, aandacht nodig" : "Wijziging klaar om te publiceren"; }
  else if (p.status === "ingepland" && !zichtbaar) { fase = "ingepland"; tekst = "Ingepland"; }
  else { fase = "gepubliceerd"; tekst = zichtbaar ? "Gepubliceerd" : "Niet zichtbaar"; }

  return {
    id: p.id, slug: p.slug, datum: p.datum, dienst: p.dienst, titel: p.titel, schrift: p.schrift, predikant: p.predikant,
    centraal, status: p.status, test: isTestPreek(p.titel), fase, fase_tekst: tekst, soort,
    verwerking: v ? { stap: v.stap, status: v.status, sinds: v.bijgewerkt } : null,
    aandacht: aandacht.slice(0, MAX_AANDACHT), verschil: soort === "wijziging" || soort === "nieuw" ? verschilUit : null,
    klaar, met_aandacht: klaar && aandacht.some((a) => a.soort === "let"),
    zichtbaar, publiceer_op: p.publiceer_op, gepubliceerd_op: p.gepubliceerd_op,
    snelle_versies: platen.ontbreekt.length,
  };
}

/** Het weekoverzicht: recente en nog niet afgeronde preken, per zondag; test- en QA-preken apart. */
export async function weekOverzicht(db: D1Database, kerk: string, centraal: Map<string, number>, nu: number, weken = 10) {
  const vanaf = new Date((nu - weken * 7 * 86400) * 1000).toISOString().slice(0, 10);
  const rijen = (await db.prepare("SELECT id, slug, datum, dienst, titel, schrift, predikant, status, publiceer_op, gepubliceerd_op, versie, gewijzigd, inhoud, bron, gepubliceerd_inhoud FROM gm_preek WHERE kerk = ?1 AND (datum >= ?2 OR status NOT IN ('gepubliceerd','ingetrokken')) ORDER BY datum DESC, dienst").bind(kerk, vanaf).all<WeekPreekRij>()).results;
  const alle: WeekPreek[] = [];
  for (const p of rijen) alle.push(await beoordeelPreek(db, kerk, p, centraal.get(p.datum) === p.id, nu));
  const echt = alle.filter((p) => !p.test && p.status !== "ingetrokken");
  const zondagen: { datum: string; preken: WeekPreek[] }[] = [];
  for (const p of echt) {
    let z = zondagen.find((x) => x.datum === p.datum);
    if (!z) zondagen.push((z = { datum: p.datum, preken: [] }));
    z.preken.push(p);
  }
  const aandachtNodig = echt.filter((p) => ["wacht", "gestopt"].includes(p.fase) || (p.aandacht.length > 0 && p.fase !== "gepubliceerd")).length;
  return {
    zondagen,
    test: alle.filter((p) => p.test),
    klaar: echt.filter((p) => p.klaar).map((p) => p.id),
    aandacht_nodig: aandachtNodig,
  };
}

// ---- gezamenlijk goedkeuren en publiceren ---------------------------------------------------------------------------

export type PubliceerUitkomst = { id: number; ok: boolean; titel: string; melding: string };

/**
 * Keurt goed en publiceert een preek in één handeling: de automatische controles zijn de controle (markering
 * ‘gecontroleerd’ volgt uit geslaagde controles), daarna goedgekeurd en gepubliceerd. Dezelfde technische controle van
 * illustraties als de handmatige route; er wordt niets gepubliceerd waar een blokkerend punt openstaat.
 * `bewust`: de preek heeft alleen aandachtspunten van soort ‘let’ en Martijn publiceert die tóch.
 */
export async function publiceerKlaar(db: D1Database, kerk: string, ids: number[], bewust: boolean, nu: number, log: (actie: string, detail: string) => Promise<void>, centraal: Map<string, number>): Promise<PubliceerUitkomst[]> {
  const uit: PubliceerUitkomst[] = [];
  for (const id of [...new Set(ids)].slice(0, 20)) {
    const p = await db.prepare("SELECT id, slug, datum, dienst, titel, schrift, predikant, status, publiceer_op, gepubliceerd_op, versie, gewijzigd, inhoud, bron, gepubliceerd_inhoud FROM gm_preek WHERE kerk = ?1 AND id = ?2").bind(kerk, id).first<WeekPreekRij>();
    if (!p) { uit.push({ id, ok: false, titel: "", melding: "Preek niet gevonden." }); continue; }
    const b = await beoordeelPreek(db, kerk, p, centraal.get(p.datum) === p.id, nu);
    if (!b.klaar) { uit.push({ id, ok: false, titel: p.titel, melding: b.aandacht.find((a) => a.soort !== "let")?.tekst ?? "Deze preek is niet klaar om te publiceren." }); continue; }
    if (b.met_aandacht && !bewust) { uit.push({ id, ok: false, titel: p.titel, melding: "Er zijn aandachtspunten; bevestig bewust om toch te publiceren." }); continue; }
    if (b.snelle_versies) { uit.push({ id, ok: false, titel: p.titel, melding: "De snelle versies van de illustraties zijn nog niet gemaakt; open het weekoverzicht in de browser en probeer opnieuw." }); continue; }
    const inhoud = lees(p.inhoud);
    // Dezelfde harde controle als de handmatige route.
    const platen = await controleerPlaten(db, kerk, p.id, inhoud);
    if (platen.problemen.length) { uit.push({ id, ok: false, titel: p.titel, melding: `${platen.problemen.length} illustratie(s) niet in orde.` }); continue; }
    // gecontroleerd → goedgekeurd → gepubliceerd, met een versieregel per stap (herstel blijft mogelijk).
    for (const stap of ["gecontroleerd", "goedgekeurd", "gepubliceerd"] as const) {
      if (stap === "gepubliceerd") {
        await db.prepare("UPDATE gm_preek SET status = 'gepubliceerd', gewijzigd = ?1, gepubliceerd_inhoud = inhoud, gepubliceerd_op = ?1, publiceer_op = ?1 WHERE id = ?2").bind(nu, id).run();
      } else {
        await db.prepare("UPDATE gm_preek SET status = ?1, gewijzigd = ?2 WHERE id = ?3").bind(stap, nu, id).run();
      }
      await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, ?1, inhoud, ?2, ?3 FROM gm_preek WHERE id = ?4").bind(stap, `status: ${stap} (weekoverzicht)`, nu, id).run();
    }
    await log("status gepubliceerd", `${p.slug} (weekoverzicht${b.soort === "wijziging" ? ", wijziging" : ""})`);
    await ruimVariantenOp(db, kerk, id, [inhoud]).catch(() => 0);
    uit.push({ id, ok: true, titel: p.titel, melding: b.soort === "wijziging" ? "Wijziging gepubliceerd." : "Gepubliceerd." });
  }
  return uit;
}
