// API van ‘Bijbelreis – Reis met ons mee’ voor een gemeente: /api/g/<kerk>/… (docs/gemeente/README.md).
//
// Openbaar (zonder account): start, preek, kleurplaten, prikbord, inzenden/verwijderen/melden van een tekening, agenda.
// Beheer: /api/g/<kerk>/beheer/… alleen met een geldige sessiecookie (HttpOnly, Secure, SameSite=Strict) én de kop
// X-Bijbelreis: beheer bij elke wijziging (geen cross-site verzoeken mogelijk). Alles wordt server-side gecontroleerd.
//
// Zichtbaarheid: een preek is openbaar als er goedgekeurde inhoud is gepubliceerd (gepubliceerd_inhoud) en het
// publicatiemoment voorbij is. Een latere wijziging wacht op goedkeuring; tot dan blijft de vorige versie staan.
// Het woensdagmoment verschijnt pas vanaf zijn eigen tijdstip (woensdag.vanaf). Zolang de kerk niet ‘openbaar’ is,
// ziet alleen de ingelogde beheerder de inhoud (voorvertoning op het echte adres).

import { ACCOUNT_PLAFOND, BEELDWOORDEN, BudgetOp, MODELLEN, beeldOpdracht, genereer, haalJson, tekenKleurplaat, transcribeer, verbruikVandaag } from "./ai";
import { InvoerFout, type Tekenwerk, tekenVoorPreek } from "./teken";
import { personages } from "./prent";
import { type Opname, type OpnameBron, ZOEK_INTERVAL, opnameBron, recenteOpnamen, zoekOpnamen } from "./opnamen";
import { hervatNaInvoer, startVerwerking, stopVerwerking, verwerkingVan, werkAf } from "./verwerking";
import { FRAGMENT, KANDIDATEN, OMVANG, kostenVan, luisterTerug, spreek, stemFout } from "./stem";
import { tegoedDezeMaand, TEKSTMODELLEN } from "./ai";
import {
  begrens, bezoeker, controleerSleutel, fout, haalKerk, hmacHex, json, leesCookie, leesJson, log, maakSleutelHash, sha256Hex, STANDAARD,
  vanB64, willekeurig, blobBytes, type GmEnv, type Instellingen, type Kerk,
} from "./basis";
import { beeldMaat, schoonJpeg } from "./beeld";
import { CONTROLEPUNTEN, controleerInhoud, normaliseerInhoud, zuiverTaal } from "./inhoud";
import { OPDRACHT, opdrachtVoorPreek } from "./opdracht";
import { isTest, publiceerKlaar, testIds, weekOverzicht, zetTestMarkering } from "./week";
import { zuiverCitaten } from "./hsv";
import { BREEDTES, CACHE_OPENBAAR, beeldenVoorBezoeker, bronVan, controleerPlaten, controleerVariant, gebruikteBeelden, isGepubliceerdBeeld, ruimVariantenOp, variantSleutel, variantenVanPreek } from "./platen";

const SESSIE_GELDIG = 14 * 86400;
const COOKIE = "gm_sessie";
export const STATUSSEN = ["concept", "gegenereerd", "gecontroleerd", "goedgekeurd", "ingepland", "gepubliceerd", "ingetrokken"] as const;
type Status = (typeof STATUSSEN)[number];

type PreekRij = {
  id: number; slug: string; datum: string; dienst: string; titel: string; schrift: string; predikant: string; serie_id: number | null;
  status: Status; publiceer_op: number | null; inhoud: string; bron: string; gepubliceerd_inhoud: string | null; gepubliceerd_op: number | null; versie: number; gewijzigd: number;
};

const parse = (t: string | null | undefined): Record<string, unknown> => {
  try {
    return t ? (JSON.parse(t) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
/** Per zondag (datum) de centrale preek, als de redactie er een heeft aangewezen (gm_waarde ‘centraal:JJJJ-MM-DD’).
 *  Voorkeurswerkwijze (besluit Martijn 01-12-2026): één preek per zondag; zijn er meer, dan bepaalt de centrale preek
 *  het weekthema op de startpagina en het woensdagmoment. Zonder aanwijzing: de eerste dienst van die dag. */
async function centralePreken(db: D1Database, kerk: string): Promise<Map<string, number>> {
  const { results } = await db.prepare("SELECT sleutel, waarde FROM gm_waarde WHERE kerk = ?1 AND sleutel LIKE 'centraal:%'").bind(kerk).all<{ sleutel: string; waarde: string }>();
  return new Map(results.map((r) => [r.sleutel.slice(9), Number(r.waarde)]));
}
const zichtbaar = (p: PreekRij, nu: number, test: Set<number>) => p.status !== "ingetrokken" && !isTest(p, test) && !!p.gepubliceerd_inhoud && (!p.publiceer_op || p.publiceer_op <= nu);

/** Het woensdagmoment weglaten tot het verschijnt (anders kan iemand het vooraf in de API lezen). */
function openbareInhoud(inhoud: Record<string, unknown>, nu: number, voorbeeld: boolean): Record<string, unknown> {
  const w = (inhoud.woensdag ?? {}) as { vanaf?: string };
  const vanaf = w.vanaf ? Date.parse(w.vanaf) / 1000 : NaN;
  if (!voorbeeld && (!w.vanaf || !(vanaf <= nu))) return { ...inhoud, woensdag: { verschijnt: Number.isFinite(vanaf) ? w.vanaf : null } };
  return inhoud;
}

function kaart(p: PreekRij, inhoud: Record<string, unknown>) {
  const w = (inhoud.woensdag ?? {}) as { thema?: string; vanaf?: string };
  return {
    slug: p.slug, datum: p.datum, dienst: p.dienst, titel: (inhoud.thema as string) || p.titel, schrift: p.schrift, serie_id: p.serie_id,
    periode: inhoud.periode ?? "", kort: inhoud.kort ?? "", tijdlijn: inhoud.tijdlijn ?? null, woensdag_vanaf: w.vanaf ?? null,
  };
}

async function isBeheerder(request: Request, env: GmEnv, kerk: string, nu: number): Promise<boolean> {
  const token = leesCookie(request, COOKIE);
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token) || !env.GDB) return false;
  const rij = await env.GDB.prepare("SELECT kerk FROM gm_sessie WHERE token_hash = ?1 AND verloopt > ?2").bind(await hmacHex(env.HASH_SECRET || "bijbelreis-gemeente", `sessie|${token}`), nu).first<{ kerk: string }>();
  return rij?.kerk === kerk;
}

/** Verzoeken die iets wijzigen: alleen vanaf dezelfde oorsprong. */
/** Inhoud opslaan als nieuwe versie. Een wijziging aan goedgekeurde of gepubliceerde inhoud moet opnieuw worden
 *  goedgekeurd (status ‘gecontroleerd’); de gepubliceerde versie blijft tot dan zichtbaar. */
async function bewaarInhoud(db: D1Database, p: PreekRij, inhoud: unknown, notitie: string, nu: number): Promise<Status> {
  const n = normaliseerInhoud(inhoud);
  const status: Status = ["goedgekeurd", "ingepland", "gepubliceerd"].includes(p.status) ? "gecontroleerd" : p.status;
  await db.prepare("UPDATE gm_preek SET inhoud = ?1, versie = versie + 1, status = ?2, gewijzigd = ?3 WHERE id = ?4").bind(JSON.stringify(n.inhoud), status, nu, p.id).run();
  await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind(notitie.slice(0, 200), nu, p.id).run();
  return status;
}

function zelfdeOorsprong(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin || origin === "capacitor://localhost";
}

const ICS = (kerk: Kerk, basis: string) =>
  [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Bijbelreis//Reis met ons mee//NL", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:even-stilstaan-${kerk.slug}@bijbelreis.nl`, "DTSTAMP:20261129T090000Z",
    "DTSTART;TZID=Europe/Amsterdam:20261202T190000", "DTEND;TZID=Europe/Amsterdam:20261202T191500", "RRULE:FREQ=WEEKLY;BYDAY=WE",
    `SUMMARY:Even stilstaan – ${kerk.naam}`,
    `DESCRIPTION:Midden in de week even terug naar de preek van zondag. ${basis}/${kerk.slug}/woensdag`,
    `URL:${basis}/${kerk.slug}/woensdag`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Even stilstaan", "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");

export async function behandelGemeente(request: Request, env: GmEnv, slug: string, rest: string, nu: number): Promise<Response> {
  const db = env.GDB;
  if (!db) return fout("De gemeenteomgeving is nog niet ingericht.", 503);
  const kerk = await haalKerk(db, slug);
  if (!kerk) return fout("Onbekende gemeente.", 404);
  const methode = request.method;
  const schrijft = methode !== "GET" && methode !== "HEAD";
  if (schrijft && !zelfdeOorsprong(request)) return fout("Niet toegestaan.", 403);

  if (rest.startsWith("beheer/") || rest === "beheer") return beheer(request, env, db, kerk, rest.replace(/^beheer\/?/, ""), nu);

  const beheerder = await isBeheerder(request, env, kerk.slug, nu);
  const inst = kerk.instellingen;
  // Voorvertoningscode: lezen (ook concepten en het woensdagmoment vooraf) zonder beheerrechten, bijvoorbeeld in de
  // iOS-app of voor de predikant. Via de kop X-Voorbeeld (fetch) of ?v= (afbeeldingen).
  const code = request.headers.get("X-Voorbeeld") || new URL(request.url).searchParams.get("v") || "";
  const codeGoed = !!inst.voorbeeld_hash && code.length >= 12 && code.length <= 80 && (await sha256Hex(`voorbeeld|${kerk.slug}|${code}`)) === inst.voorbeeld_hash;
  const lezer = beheerder || codeGoed;
  const voorbeeld = lezer; // ziet ook concepten en het woensdagmoment vooraf
  const open = inst.openbaar || lezer;

  // ---- openbaar ----
  if (rest === "start" && methode === "GET") {
    const basisKerk = { slug: kerk.slug, naam: kerk.naam, plaats: kerk.plaats, prikbord_open: inst.prikbord_open || lezer, inzenden_open: inst.inzenden_open, ai_kleurplaat: inst.ai_kleurplaat };
    if (!open) return json({ ok: true, binnenkort: true, kerk: basisKerk });
    const { results } = await db.prepare("SELECT * FROM gm_preek WHERE kerk = ?1 ORDER BY datum DESC, dienst ASC LIMIT 200").bind(kerk.slug).all<PreekRij>();
    const centraal = await centralePreken(db, kerk.slug);
    // De gewone navigatie toont voor iedereen, ook voor de beheerder en met voorvertoningscode, alleen echte diensten die
    // gepubliceerd en zichtbaar zijn (besluit Martijn, 2-12-2026). Concepten en test-/QA-preken zijn alleen te openen via
    // het geavanceerde beheer (directe link naar de preek); ze verschijnen hier nooit als dienstkeuze.
    const test = await testIds(db, kerk.slug);
    const preken = results
      .filter((p) => zichtbaar(p, nu, test))
      .map((p) => ({ ...kaart(p, parse(p.gepubliceerd_inhoud)), ...(centraal.get(p.datum) === p.id ? { centraal: true } : {}) }));
    const series = (await db.prepare("SELECT id, naam, omschrijving, kleur FROM gm_serie WHERE kerk = ?1 ORDER BY volgorde, id").bind(kerk.slug).all()).results;
    const periodes = (await db.prepare("SELECT sleutel, naam, van, tot, kleur, omschrijving FROM gm_periode WHERE kerk = ?1 ORDER BY van").bind(kerk.slug).all()).results;
    return json({ ok: true, voorbeeld, beheerder, openbaar: inst.openbaar, kerk: basisKerk, preken, series, periodes, nu });
  }

  const pm = /^preek\/([a-z0-9-]{4,60})$/.exec(rest);
  if (pm && methode === "GET") {
    if (!open) return fout("Nog niet openbaar.", 404);
    const p = await db.prepare("SELECT * FROM gm_preek WHERE kerk = ?1 AND slug = ?2").bind(kerk.slug, pm[1]).first<PreekRij>();
    if (!p || (!voorbeeld && !zichtbaar(p, nu, await testIds(db, kerk.slug)))) return fout("Deze preek is niet (meer) beschikbaar.", 404);
    const inhoud = openbareInhoud(parse(voorbeeld ? p.inhoud : p.gepubliceerd_inhoud), nu, voorbeeld);
    // De snelle versies van de illustraties (WebP/JPEG per breedte): de pagina kiest de passende (zie worker/gemeente/platen.ts).
    const beelden = await beeldenVoorBezoeker(db, kerk.slug, p.id, inhoud).catch(() => ({}));
    return json({ ok: true, voorbeeld, preek: { ...kaart(p, inhoud), status: voorbeeld ? p.status : undefined, predikant: p.predikant, inhoud, beelden } });
  }

  if (rest === "kleurplaten" && methode === "GET") {
    if (!open) return json({ ok: true, kleurplaten: [] });
    const { results } = await db.prepare("SELECT k.id, k.titel, p.slug AS preek FROM gm_kleurplaat k LEFT JOIN gm_preek p ON p.id = k.preek_id WHERE k.kerk = ?1 AND k.soort = 'vooraf' AND k.status = 'actief' ORDER BY k.id DESC LIMIT 60").bind(kerk.slug).all();
    return json({ ok: true, kleurplaten: results });
  }

  // Beelden en ingesproken voorleesaudio (zelfde tabel): /kleurplaat/<id>.jpg|png|webp en /media/<id>.
  // Openbaar is: een illustratie (of een variant ervan, of een opname) die in de gepubliceerde inhoud van een zichtbare
  // preek staat, en een vooraf goedgekeurde of door een bezoeker gemaakte kleurplaat (status actief). Al het andere
  // (kandidaten, illustraties van concepten) ziet alleen het beheer. Er is geen zichtbaarheid per illustratie.
  // Een illustratie van een preek verandert nooit van inhoud (elk beeld en elke snelle versie heeft een eigen id) en mag
  // dus een jaar in de cache; een losse kleurplaat kan in het beheer verborgen worden en krijgt daarom een dag.
  const km = /^(?:kleurplaat\/(\d+)\.(?:jpg|png|webp)|media\/(\d+))$/.exec(rest);
  if (km && methode === "GET") {
    const id = +(km[1] ?? km[2]);
    const nee = () => new Response("Niet gevonden", { status: 404, headers: { "Cache-Control": "no-store" } });
    const r = await db.prepare("SELECT mime, beeld, soort, status, sleutel, preek_id, titel FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, id).first<{ titel: string; mime: string; beeld: ArrayBuffer; soort: string; status: string; sleutel: string; preek_id: number | null }>();
    if (!r || !open) return nee();
    const vanPreek = r.soort === "prent" || r.soort === "variant" || r.soort === "stem" || r.soort === "bijlage";
    const openbaar = vanPreek ? await isGepubliceerdBeeld(db, kerk.slug, r.preek_id, bronVan(id, r.soort, r.sleutel), nu) : r.status === "actief";
    if (!openbaar && !lezer) return nee();
    const bytes = blobBytes(r.beeld);
    const koppen: Record<string, string> = { "Content-Type": r.mime, "Accept-Ranges": "bytes", "Cache-Control": !openbaar ? "private, no-store" : vanPreek ? CACHE_OPENBAAR : "public, max-age=86400", "X-Content-Type-Options": "nosniff", ...(openbaar ? { "Access-Control-Allow-Origin": "*" } : {}) };
    // Een download (preekschrijfkaart) opent in de browser en krijgt bij bewaren een leesbare naam.
    if (r.soort === "bijlage") koppen["Content-Disposition"] = `inline; filename="${(String(r.titel ?? "").normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `bijbelreis-${id}`)}${r.mime === "application/pdf" ? ".pdf" : r.mime === "image/png" ? ".png" : ".jpg"}"`;
    // Safari (iPhone) speelt audio alleen af als de server stukjes kan leveren (HTTP 206 op een Range-verzoek).
    const bereik = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
    if (bereik && (bereik[1] || bereik[2])) {
      const totaal = bytes.length;
      let a = bereik[1] ? +bereik[1] : Math.max(0, totaal - +bereik[2]);
      let b = bereik[1] && bereik[2] ? Math.min(+bereik[2], totaal - 1) : totaal - 1;
      if (a >= totaal || a > b) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${totaal}`, ...koppen } });
      return new Response(bytes.subarray(a, b + 1), { status: 206, headers: { ...koppen, "Content-Range": `bytes ${a}-${b}/${totaal}`, "Content-Length": String(b - a + 1) } });
    }
    return new Response(bytes, { headers: { ...koppen, "Content-Length": String(bytes.length) } });
  }

  if (rest === "kleurplaat/maak" && methode === "POST") {
    if (!open) return fout("Nog niet openbaar.", 404);
    if (!inst.ai_kleurplaat) return fout("Tekenen met AI staat uit. Gebruik de tekenset hieronder.", 403);
    const body = await leesJson(request, 2000);
    if (body instanceof Response) return body;
    const woorden = Array.isArray(body.woorden) ? body.woorden.map((w) => String(w).toLowerCase().trim()).filter((w) => BEELDWOORDEN[w]).slice(0, 4) : [];
    const opdracht = beeldOpdracht(woorden);
    if (!opdracht) return fout("Kies minstens één woord uit de lijst.", 422);
    const sleutel = `ai|${MODELLEN.kleurplaat}|${[...woorden].sort().join("+")}`;
    const bestaand = await db.prepare("SELECT id FROM gm_kleurplaat WHERE kerk = ?1 AND sleutel = ?2 AND status = 'actief' ORDER BY id DESC LIMIT 1").bind(kerk.slug, sleutel).first<{ id: number }>();
    if (bestaand) return json({ ok: true, id: bestaand.id, uit_cache: true });
    const wie = await bezoeker(request, env, nu);
    if (!beheerder && !(await begrens(db, "kp-wie", wie, 3, 86400, nu))) return fout("Je hebt vandaag al drie kleurplaten laten maken. Morgen kan het weer; de tekenset werkt altijd.", 429);
    if (!(await begrens(db, `kp-dag-${kerk.slug}`, "alle", Math.max(1, inst.ai_kleurplaat_per_dag), 86400, nu))) return fout("Er zijn vandaag al veel kleurplaten gemaakt. Morgen kan het weer; de tekenset werkt altijd.", 429);
    try {
      const beeld = await tekenKleurplaat(env, db, kerk.slug, inst.ai_dagbudget, opdracht, nu);
      const r = await db.prepare("INSERT INTO gm_kleurplaat (kerk, sleutel, soort, titel, mime, beeld) VALUES (?1, ?2, 'ai', ?3, 'image/jpeg', ?4) RETURNING id").bind(kerk.slug, sleutel, woorden.join(", "), beeld).first<{ id: number }>();
      return json({ ok: true, id: r?.id });
    } catch (e) {
      if (e instanceof BudgetOp) return fout(e.message, 429);
      return fout("Het tekenen lukte nu niet. Gebruik de tekenset; die werkt altijd.", 502);
    }
  }

  if (rest === "prikbord" && methode === "GET") {
    if (!open || !(inst.prikbord_open || lezer)) return json({ ok: true, open: false, tekeningen: [] });
    const { results } = await db
      .prepare("SELECT i.id, i.breedte, i.hoogte, i.beoordeeld, p.slug AS preek, p.datum, p.titel FROM gm_inzending i LEFT JOIN gm_preek p ON p.id = i.preek_id WHERE i.kerk = ?1 AND i.status = 'goedgekeurd' ORDER BY i.beoordeeld DESC LIMIT 120")
      .bind(kerk.slug)
      .all();
    return json({ ok: true, open: true, tekeningen: results });
  }

  const im = /^prikbord\/(\d+)\.jpg$/.exec(rest);
  if (im && methode === "GET") {
    const r = await db.prepare("SELECT status, beeld FROM gm_inzending WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +im[1]).first<{ status: string; beeld: ArrayBuffer | null }>();
    const mag = r?.beeld && (beheerder || (r.status === "goedgekeurd" && ((inst.prikbord_open && inst.openbaar) || codeGoed)));
    if (!mag) return new Response("Niet gevonden", { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(blobBytes(r!.beeld), { headers: { "Content-Type": "image/jpeg", "Cache-Control": beheerder ? "private, no-store" : "public, max-age=3600", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } });
  }

  if (rest === "inzending" && methode === "POST") {
    if (!open || !(inst.inzenden_open || beheerder)) return fout("Inzenden is nu niet mogelijk.", 403);
    const body = await leesJson(request, 2_400_000);
    if (body instanceof Response) return body;
    if (body.bevestigd !== true) return fout("Bevestig dat op de foto alleen de tekening staat.", 422, { veld: "bevestigd" });
    const ruw = typeof body.beeld === "string" ? vanB64(body.beeld) : null;
    if (!ruw) return fout("Er is geen foto meegestuurd.", 422);
    if (ruw.length > 1_700_000) return fout("De foto is te groot (meer dan 1,7 MB). Probeer het opnieuw; de site verkleint hem vanzelf.", 413);
    const schoon = schoonJpeg(ruw);
    if (!schoon.ok) return fout(schoon.reden, 422);
    const wie = await bezoeker(request, env, nu);
    if (!beheerder && !(await begrens(db, "inz-uur", wie, 5, 3600, nu))) return fout("Je hebt al een paar tekeningen ingestuurd. Probeer het over een uur opnieuw.", 429);
    if (!beheerder && !(await begrens(db, "inz-dag", wie, 12, 86400, nu))) return fout("Voor vandaag zijn er genoeg tekeningen van dit adres. Morgen kan het weer.", 429);
    if (!(await begrens(db, `inz-alle-${kerk.slug}`, "alle", 300, 86400, nu))) return fout("Er zijn vandaag veel tekeningen binnengekomen. Probeer het morgen opnieuw.", 429);
    let preekId: number | null = null;
    if (typeof body.preek === "string" && /^[a-z0-9-]{4,60}$/.test(body.preek)) {
      const p = await db.prepare("SELECT id FROM gm_preek WHERE kerk = ?1 AND slug = ?2").bind(kerk.slug, body.preek).first<{ id: number }>();
      preekId = p?.id ?? null;
    }
    const code = willekeurig(12);
    const r = await db
      .prepare("INSERT INTO gm_inzending (kerk, preek_id, status, beeld, breedte, hoogte, bytes, verwijder_hash, melding, ingezonden) VALUES (?1, ?2, 'wacht', ?3, ?4, ?5, ?6, ?7, ?8, ?9) RETURNING id")
      .bind(kerk.slug, preekId, schoon.bytes, schoon.breedte, schoon.hoogte, schoon.bytes.length, await sha256Hex(`inz|${code}`), schoon.verwijderd ? `metadata verwijderd (${schoon.verwijderd} blok)` : "", nu)
      .first<{ id: number }>();
    return json({ ok: true, id: r?.id, code, melding: "Dank je wel! De tekening wordt eerst bekeken. Pas daarna komt hij op het prikbord." });
  }

  if (rest === "inzending/verwijder" && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    const id = Number(body.id);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!(await begrens(db, "inz-weg", await bezoeker(request, env, nu), 30, 3600, nu))) return fout("Te veel pogingen. Probeer het later opnieuw.", 429);
    if (!Number.isInteger(id) || code.length < 8) return fout("Vul het nummer en de code in.", 422);
    const r = await db.prepare("DELETE FROM gm_inzending WHERE kerk = ?1 AND id = ?2 AND verwijder_hash = ?3").bind(kerk.slug, id, await sha256Hex(`inz|${code}`)).run();
    if (!r.meta.changes) return fout("Dit nummer en deze code horen niet bij elkaar, of de tekening is al verwijderd.", 404);
    await log(db, kerk.slug, "inzending verwijderd door inzender", `#${id}`);
    return json({ ok: true, melding: "De tekening is verwijderd." });
  }

  if (rest === "inzending/meld" && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    const id = Number(body.id);
    if (!(await begrens(db, "inz-meld", await bezoeker(request, env, nu), 10, 3600, nu))) return fout("Te veel meldingen. Probeer het later opnieuw.", 429);
    if (!Number.isInteger(id)) return fout("Ongeldig nummer.", 422);
    // Een gemelde tekening verdwijnt meteen van het prikbord en komt terug in de wachtrij van de beheerder.
    await db.prepare("UPDATE gm_inzending SET status = 'wacht', melding = TRIM(melding || ' · gemeld door bezoeker') WHERE kerk = ?1 AND id = ?2 AND status = 'goedgekeurd'").bind(kerk.slug, id).run();
    await log(db, kerk.slug, "inzending gemeld", `#${id}`);
    return json({ ok: true, melding: "Dank je wel. De tekening is weggehaald en wordt opnieuw bekeken." });
  }

  if (rest === "even-stilstaan.ics" && methode === "GET") {
    return new Response(ICS(kerk, new URL(request.url).origin), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="even-stilstaan-${kerk.slug}.ics"`, "Cache-Control": "public, max-age=86400" } });
  }

  return fout("Niet gevonden.", 404);
}

// ================= beheer =================

async function beheer(request: Request, env: GmEnv, db: D1Database, kerk: Kerk, rest: string, nu: number): Promise<Response> {
  const methode = request.method;
  const geheim = env.HASH_SECRET || "bijbelreis-gemeente";
  if (methode !== "GET" && request.headers.get("X-Bijbelreis") !== "beheer") return fout("Niet toegestaan.", 403);

  if (rest === "inloggen" && methode === "POST") {
    const wie = await bezoeker(request, env, nu);
    if (!(await begrens(db, "inlog", wie, 8, 3600, nu))) return fout("Te veel pogingen. Probeer het over een uur opnieuw.", 429, {}, { "Retry-After": "3600" });
    const body = await leesJson(request, 2000);
    if (body instanceof Response) return body;
    const sleutel = typeof body.sleutel === "string" ? body.sleutel : "";
    if (!kerk.beheer_hash || !sleutel || !(await controleerSleutel(sleutel, kerk.beheer_hash))) {
      await log(db, kerk.slug, "mislukte inlogpoging");
      return fout("Deze beheersleutel klopt niet.", 401);
    }
    const token = willekeurig(36);
    await db.batch([
      db.prepare("DELETE FROM gm_sessie WHERE verloopt < ?1").bind(nu),
      db.prepare("INSERT INTO gm_sessie (token_hash, kerk, aangemaakt, verloopt) VALUES (?1, ?2, ?3, ?4)").bind(await hmacHex(geheim, `sessie|${token}`), kerk.slug, nu, nu + SESSIE_GELDIG),
    ]);
    await log(db, kerk.slug, "ingelogd");
    const lokaal = new URL(request.url).protocol === "http:";
    return json({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSIE_GELDIG}${lokaal ? "" : "; Secure"}` });
  }

  const token = leesCookie(request, COOKIE);
  if (!(await isBeheerder(request, env, kerk.slug, nu))) return fout("Log eerst in.", 401);

  if (rest === "uitloggen" && methode === "POST") {
    await db.prepare("DELETE FROM gm_sessie WHERE token_hash = ?1").bind(await hmacHex(geheim, `sessie|${token}`)).run();
    return json({ ok: true }, 200, { "Set-Cookie": `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
  }

  if (rest === "overzicht" && methode === "GET") {
    const markering0 = await testIds(db, kerk.slug);
    const preken = (await db.prepare("SELECT id, slug, datum, dienst, titel, schrift, status, publiceer_op, gepubliceerd_op, versie, gewijzigd, serie_id, (gepubliceerd_inhoud IS NOT NULL) AS heeft_publicatie FROM gm_preek WHERE kerk = ?1 ORDER BY datum DESC, dienst").bind(kerk.slug).all<PreekRij & { heeft_publicatie: number }>()).results.map((p) => ({ ...p, test: isTest(p, markering0), zichtbaar: !!p.heeft_publicatie && p.status !== "ingetrokken" && !isTest(p, markering0) && (!p.publiceer_op || p.publiceer_op <= nu) }));
    const centraal = await centralePreken(db, kerk.slug);
    for (const p of preken as (typeof preken[number] & { centraal?: boolean })[]) if (centraal.get(p.datum) === p.id) p.centraal = true;
    const wachtrij = await db.prepare("SELECT COUNT(*) AS n FROM gm_inzending WHERE kerk = ?1 AND status = 'wacht'").bind(kerk.slug).first<{ n: number }>();
    const series = (await db.prepare("SELECT * FROM gm_serie WHERE kerk = ?1 ORDER BY volgorde, id").bind(kerk.slug).all()).results;
    const periodes = (await db.prepare("SELECT * FROM gm_periode WHERE kerk = ?1 ORDER BY van").bind(kerk.slug).all()).results;
    return json({
      ok: true, kerk: { slug: kerk.slug, naam: kerk.naam, plaats: kerk.plaats }, instellingen: { ...kerk.instellingen, voorbeeld_hash: undefined, voorbeeldcode_actief: !!kerk.instellingen.voorbeeld_hash }, preken, series, periodes, wachtrij: wachtrij?.n ?? 0,
      ai: { vandaag: Math.round(await verbruikVandaag(db, kerk.slug, nu)), account_vandaag: Math.round(await verbruikVandaag(db, null, nu)), dagbudget: kerk.instellingen.ai_dagbudget, plafond: ACCOUNT_PLAFOND, gekoppeld: !!env.AI },
    });
  }

  // Vereenvoudigd beheer (2-12-2026): het weekoverzicht en gezamenlijk goedkeuren en publiceren.
  if (rest === "week" && methode === "GET") return json({ ok: true, ...(await weekOverzicht(db, kerk.slug, await centralePreken(db, kerk.slug), nu)) });
  if (rest === "week/publiceer" && methode === "POST") {
    const body = await leesJson(request, 4000);
    if (body instanceof Response) return body;
    const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
    if (!ids.length) return fout("Kies minstens één preek.", 422);
    const uitkomsten = await publiceerKlaar(db, kerk.slug, ids, body.bewust === true, nu, (actie, detail) => log(db, kerk.slug, actie, detail), await centralePreken(db, kerk.slug), await testIds(db, kerk.slug));
    return json({ ok: uitkomsten.every((x) => x.ok), uitkomsten });
  }

  if (rest === "instellingen" && methode === "PUT") {
    const body = await leesJson(request, 4000);
    if (body instanceof Response) return body;
    const nieuw: Instellingen = { ...kerk.instellingen };
    for (const k of ["openbaar", "prikbord_open", "inzenden_open", "ai_kleurplaat"] as const) if (typeof body[k] === "boolean") nieuw[k] = body[k] as boolean;
    if (Number.isFinite(Number(body.ai_dagbudget))) nieuw.ai_dagbudget = Math.max(0, Math.min(ACCOUNT_PLAFOND, Math.round(Number(body.ai_dagbudget))));
    if (Number.isFinite(Number(body.ai_kleurplaat_per_dag))) nieuw.ai_kleurplaat_per_dag = Math.max(0, Math.min(100, Math.round(Number(body.ai_kleurplaat_per_dag))));
    if (Number.isFinite(Number(body.bewaar_dagen))) nieuw.bewaar_dagen = Math.max(7, Math.min(730, Math.round(Number(body.bewaar_dagen))));
    if (Number.isFinite(Number(body.tegoed_maandbudget))) nieuw.tegoed_maandbudget = Math.max(0, Math.min(25, Math.round(Number(body.tegoed_maandbudget) * 100) / 100));
    if (body.schrijver === "handmatig" || body.schrijver === "workers-ai" || body.schrijver === "claude") nieuw.schrijver = body.schrijver;
    if (typeof body.schrijfmodel === "string" && TEKSTMODELLEN[body.schrijfmodel]?.soort === "neurons") nieuw.schrijfmodel = body.schrijfmodel;
    await db.prepare("UPDATE gm_kerk SET instellingen = ?1 WHERE slug = ?2").bind(JSON.stringify(nieuw), kerk.slug).run();
    await log(db, kerk.slug, "instellingen gewijzigd", JSON.stringify(nieuw));
    return json({ ok: true, instellingen: { ...nieuw, voorbeeld_hash: undefined, voorbeeldcode_actief: !!nieuw.voorbeeld_hash } });
  }

  // ---- nieuwe kerkdienstopnamen (voorbereiding automatische verwerking; standaard uit, zie opnamen.ts) ----
  if (rest === "opnamen" && methode === "GET") {
    const bron = await opnameBron(db, kerk.slug);
    const w = await db.prepare("SELECT waarde, tijd FROM gm_waarde WHERE kerk = ?1 AND sleutel = 'opnamen'").bind(kerk.slug).first<{ waarde: string; tijd: number }>();
    const opgeslagen = (() => { try { return JSON.parse(w?.waarde ?? "{}") as { lijst?: Opname[]; fout?: string }; } catch { return {}; } })();
    const vandaag = new Date(nu * 1000).toISOString().slice(0, 10);
    // Welke opname al een preek heeft (zelfde datum en dienst).
    const preken = (await db.prepare("SELECT id, slug FROM gm_preek WHERE kerk = ?1 AND datum >= ?2").bind(kerk.slug, new Date((nu - 30 * 86400) * 1000).toISOString().slice(0, 10)).all<{ id: number; slug: string }>()).results;
    const opnamen = recenteOpnamen(opgeslagen.lijst ?? [], vandaag, bron.eigen_predikant).map((o) => ({ ...o, preek_id: preken.find((x) => x.slug === `${o.datum}-${o.dienst}`)?.id ?? 0 }));
    return json({ ok: true, bron, laatst: w?.tijd ?? 0, fout: opgeslagen.fout ?? "", opnamen, interval: ZOEK_INTERVAL });
  }
  if (rest === "opnamebron" && methode === "PUT") {
    const body = await leesJson(request, 2000);
    if (body instanceof Response) return body;
    const soort = body.soort === "kerkwebsite" || body.soort === "rss" ? body.soort : "uit";
    const adres = typeof body.adres === "string" ? body.adres.trim().slice(0, 500) : "";
    if (soort !== "uit" && !/^https:\/\/[^\s]+$/.test(adres)) return fout("Geef het volledige https-adres van de bron.", 422);
    // Veelgemaakte vergissing (gezien 02-12-2026): een pagina van Kerkdienst Gemist bij ‘Kerkwebsite’. Die pagina heeft geen
    // lijst van diensten (window.listOfServices); Kerkdienst Gemist werkt alleen via een RSS-link bij ‘Podcastfeed’.
    if (soort === "kerkwebsite" && /^https:\/\/([a-z0-9-]+\.)?kerkdienstgemist\.nl\//i.test(adres))
      return fout("Dit is een pagina van Kerkdienst Gemist, niet de kerkwebsite. Kies ‘Podcastfeed (RSS)’ met de RSS-link van het station (de beheerder van het station kan die geven; hij eindigt op .rss), of vul bij ‘Kerkwebsite’ de pagina met alle diensten van de kerk in.", 422);
    if (soort === "rss" && /kerkdienstgemist\.nl\/stations\//i.test(adres))
      return fout("Dit is een pagina van Kerkdienst Gemist, niet de RSS-link. De RSS-link eindigt op .rss; de beheerder van het station kan die geven.", 422);
    const bron: OpnameBron = { soort, adres: soort === "uit" ? "" : adres, actief: soort !== "uit" && body.actief === true, eigen_predikant: typeof body.eigen_predikant === "string" ? body.eigen_predikant.trim().slice(0, 80) : "" };
    await db.prepare("INSERT INTO gm_waarde (kerk, sleutel, waarde, tijd) VALUES (?1, 'opnamebron', ?2, ?3) ON CONFLICT (kerk, sleutel) DO UPDATE SET waarde = excluded.waarde, tijd = excluded.tijd").bind(kerk.slug, JSON.stringify(bron), nu).run();
    await log(db, kerk.slug, "opnamebron gewijzigd", `${bron.soort}${bron.actief ? " (aan)" : " (uit)"}`);
    return json({ ok: true, bron });
  }
  if (rest === "opnamen/zoek" && methode === "POST") {
    const bron = await opnameBron(db, kerk.slug);
    if (!bron.actief) return fout("Zet de bron eerst aan (alleen na toestemming van de kerk).", 409);
    const r = await zoekOpnamen(db, kerk.slug, bron, nu, { forceer: true });
    await log(db, kerk.slug, "opnamen gezocht", r.fout ?? `${r.aantal ?? 0} gevonden`);
    return json({ ok: true, ...r });
  }

  if (rest === "sleutel" && methode === "POST") {
    const body = await leesJson(request, 2000);
    if (body instanceof Response) return body;
    const huidig = typeof body.huidig === "string" ? body.huidig : "";
    const nieuw = typeof body.nieuw === "string" ? body.nieuw : "";
    if (!(await controleerSleutel(huidig, kerk.beheer_hash))) return fout("De huidige sleutel klopt niet.", 401);
    if (nieuw.length < 16) return fout("Kies een nieuwe sleutel van minstens 16 tekens (bijvoorbeeld vier losse woorden).", 422);
    await db.batch([
      db.prepare("UPDATE gm_kerk SET beheer_hash = ?1 WHERE slug = ?2").bind(await maakSleutelHash(nieuw), kerk.slug),
      db.prepare("DELETE FROM gm_sessie WHERE kerk = ?1 AND token_hash != ?2").bind(kerk.slug, await hmacHex(geheim, `sessie|${token}`)),
    ]);
    await log(db, kerk.slug, "beheersleutel gewijzigd");
    return json({ ok: true, melding: "De sleutel is gewijzigd. Andere apparaten zijn uitgelogd." });
  }

  if (rest === "opdracht" && methode === "GET") return json({ ok: true, opdracht: OPDRACHT });

  // Voorvertoningscode: één code tegelijk; alleen de hash wordt bewaard, de code wordt één keer getoond.
  if (rest === "voorbeeldcode" && methode === "POST") {
    const body = await leesJson(request, 500);
    if (body instanceof Response) return body;
    const nieuw = { ...kerk.instellingen };
    if (body.intrekken === true) {
      delete nieuw.voorbeeld_hash;
      await db.prepare("UPDATE gm_kerk SET instellingen = ?1 WHERE slug = ?2").bind(JSON.stringify(nieuw), kerk.slug).run();
      await log(db, kerk.slug, "voorvertoningscode ingetrokken");
      return json({ ok: true });
    }
    const code = willekeurig(12).replace(/[^A-Za-z0-9]/g, "").slice(0, 14);
    nieuw.voorbeeld_hash = await sha256Hex(`voorbeeld|${kerk.slug}|${code}`);
    await db.prepare("UPDATE gm_kerk SET instellingen = ?1 WHERE slug = ?2").bind(JSON.stringify(nieuw), kerk.slug).run();
    await log(db, kerk.slug, "voorvertoningscode gemaakt");
    return json({ ok: true, code, link: `${new URL(request.url).origin}/${kerk.slug}?voorbeeld=${code}` });
  }

  // ---- preken ----
  if (rest === "preek" && methode === "POST") {
    const body = await leesJson(request, 200_000);
    if (body instanceof Response) return body;
    const datum = typeof body.datum === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.datum) ? body.datum : "";
    const dienst = ["ochtend", "middag", "avond", "extra"].includes(String(body.dienst)) ? String(body.dienst) : "ochtend";
    if (!datum) return fout("Kies de datum van de dienst.", 422, { veld: "datum" });
    const slug = `${datum}-${dienst}`;
    const bestaat = await db.prepare("SELECT id FROM gm_preek WHERE kerk = ?1 AND slug = ?2").bind(kerk.slug, slug).first();
    if (bestaat) return fout("Voor deze dienst bestaat al een preek.", 409);
    const bron = { tekst: typeof body.bron === "string" ? body.bron.slice(0, 200_000) : "", soort: String(body.bron_soort ?? "tekst").slice(0, 30), opname: typeof body.opname === "string" && body.opname.startsWith("https://") ? body.opname.slice(0, 400) : "" };
    const r = await db
      .prepare("INSERT INTO gm_preek (kerk, slug, datum, dienst, titel, schrift, predikant, status, bron, gewijzigd) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'concept', ?8, ?9) RETURNING id")
      .bind(kerk.slug, slug, datum, dienst, String(body.titel ?? "").slice(0, 160), String(body.schrift ?? "").slice(0, 160), String(body.predikant ?? "").slice(0, 120), JSON.stringify(bron), nu)
      .first<{ id: number }>();
    await log(db, kerk.slug, "preek aangemaakt", slug);
    return json({ ok: true, id: r?.id, slug });
  }

  const pr = /^preek\/(\d+)(?:\/([a-z]+)(?:\/(\d+))?)?$/.exec(rest);
  if (pr) {
    const id = +pr[1];
    const actie = pr[2] ?? "";
    const p = await db.prepare("SELECT * FROM gm_preek WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, id).first<PreekRij>();
    if (!p) return fout("Preek niet gevonden.", 404);
    const bron = parse(p.bron) as { tekst?: string; soort?: string; opname?: string };

    if (!actie && methode === "GET") {
      const versies = (await db.prepare("SELECT versie, status, notitie, tijd FROM gm_preek_versie WHERE preek_id = ?1 ORDER BY versie DESC LIMIT 50").bind(id).all()).results;
      const inhoud = parse(p.inhoud);
      // Andere preken op dezelfde dag en welke de centrale is (voorkeur: één preek per zondag).
      const zelfde = (await db.prepare("SELECT id, dienst, titel, status FROM gm_preek WHERE kerk = ?1 AND datum = ?2 AND id != ?3 AND status != 'ingetrokken' ORDER BY dienst").bind(kerk.slug, p.datum, id).all<{ id: number; dienst: string; titel: string; status: string }>()).results;
      const c = (await centralePreken(db, kerk.slug)).get(p.datum) ?? 0;
      const markering = await testIds(db, kerk.slug);
      return json({ ok: true, preek: { ...p, inhoud, bron, gepubliceerd_inhoud: undefined, heeft_publicatie: !!p.gepubliceerd_inhoud, zichtbaar: zichtbaar(p, nu, markering), test: isTest(p, markering), centraal: c === id }, zelfde_dag: zelfde.map((x) => ({ ...x, centraal: c === x.id })), versies, waarschuwingen: controleerInhoud(inhoud, bron.tekst ?? "") });
    }

    if (!actie && methode === "PUT") {
      const body = await leesJson(request, 400_000);
      if (body instanceof Response) return body;
      const sets: string[] = [];
      const waarden: unknown[] = [];
      const zet = (kol: string, v: unknown) => (sets.push(`${kol} = ?${waarden.length + 1}`), waarden.push(v));
      for (const k of ["titel", "schrift", "predikant"] as const) if (typeof body[k] === "string") zet(k, (body[k] as string).slice(0, 160));
      if (body.serie_id === null || Number.isInteger(body.serie_id)) zet("serie_id", body.serie_id);
      if (body.bron && typeof body.bron === "object") {
        const b = body.bron as Record<string, unknown>;
        zet("bron", JSON.stringify({ tekst: String(b.tekst ?? "").slice(0, 200_000), soort: String(b.soort ?? bron.soort ?? "tekst").slice(0, 30), opname: typeof b.opname === "string" && b.opname.startsWith("https://") ? b.opname.slice(0, 400) : "" }));
      }
      let fouten: string[] = [];
      let nieuweStatus: Status = p.status;
      if (body.inhoud !== undefined) {
        const n = normaliseerInhoud(body.inhoud);
        fouten = n.fouten;
        zet("inhoud", JSON.stringify(n.inhoud));
        zet("versie", p.versie + 1);
        // Een wijziging aan goedgekeurde of gepubliceerde inhoud moet opnieuw worden goedgekeurd; de gepubliceerde
        // versie blijft tot dan staan.
        if (["goedgekeurd", "ingepland", "gepubliceerd"].includes(p.status)) nieuweStatus = "gecontroleerd";
        else if (p.status === "concept" || p.status === "gegenereerd") nieuweStatus = body.markeer_gecontroleerd ? "gecontroleerd" : p.status;
        zet("status", nieuweStatus);
      }
      if (!sets.length) return fout("Niets om op te slaan.", 422);
      zet("gewijzigd", nu);
      await db.prepare(`UPDATE gm_preek SET ${sets.join(", ")} WHERE id = ?${waarden.length + 1}`).bind(...waarden, id).run();
      if (body.inhoud !== undefined) {
        const r = await db.prepare("SELECT inhoud, versie FROM gm_preek WHERE id = ?1").bind(id).first<{ inhoud: string; versie: number }>();
        await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(id, r!.versie, nieuweStatus, r!.inhoud, String(body.notitie ?? "handmatig bewerkt").slice(0, 200), nu).run();
      }
      await log(db, kerk.slug, "preek bewerkt", `${p.slug}`);
      return json({ ok: true, status: nieuweStatus, fouten });
    }

    if (actie === "status" && methode === "POST") {
      const body = await leesJson(request, 2000);
      if (body instanceof Response) return body;
      const naar = String(body.status) as Status;
      if (!STATUSSEN.includes(naar)) return fout("Onbekende status.", 422);
      // Bescherming tegen onbedoelde publicatie: een test-/QA-preek wordt niet gepubliceerd of ingepland zolang de markering staat.
      if ((naar === "gepubliceerd" || naar === "ingepland") && isTest(p, await testIds(db, kerk.slug))) return fout("Dit is een test-/QA-preek en wordt niet gepubliceerd. Haal eerst de testmarkering weg (Geavanceerd beheer → preek) als dit een echte preek is.", 409);
      const mag: Record<Status, Status[]> = {
        concept: ["gegenereerd", "gecontroleerd", "goedgekeurd", "ingepland", "gepubliceerd", "ingetrokken"],
        gegenereerd: ["concept", "gecontroleerd", "goedgekeurd", "ingepland", "gepubliceerd", "ingetrokken"],
        gecontroleerd: ["concept", "gegenereerd", "goedgekeurd", "ingetrokken"],
        goedgekeurd: ["gecontroleerd", "ingepland", "gepubliceerd", "ingetrokken"],
        ingepland: ["goedgekeurd", "gepubliceerd", "ingetrokken", "gecontroleerd"],
        gepubliceerd: ["gecontroleerd", "ingetrokken", "ingepland"],
        ingetrokken: ["concept", "gecontroleerd", "goedgekeurd"],
      };
      // Vanaf concept/gegenereerd kan niet rechtstreeks naar goedgekeurd/gepubliceerd: eerst controleren.
      if (["concept", "gegenereerd"].includes(p.status) && ["goedgekeurd", "ingepland", "gepubliceerd"].includes(naar)) return fout("Controleer de inhoud eerst (status Gecontroleerd) voordat je goedkeurt.", 409);
      if (!mag[p.status].includes(naar) && naar !== p.status) return fout(`Van ‘${p.status}’ naar ‘${naar}’ kan niet.`, 409);
      if ((naar === "gepubliceerd" || naar === "ingepland") && !["goedgekeurd", "ingepland", "gepubliceerd"].includes(p.status)) return fout("Keur de inhoud eerst goed.", 409);
      // Publiceren kan pas als elke illustratie aanwezig, heel en van snelle versies voorzien is: een bezoeker mag nooit
      // een lege of halve plaat zien. De beheerpagina maakt de snelle versies zelf en probeert het dan opnieuw.
      if (naar === "gepubliceerd" || naar === "ingepland") {
        const platen = await controleerPlaten(db, kerk.slug, p.id, parse(p.inhoud));
        if (platen.problemen.length) return fout(`Publiceren kan nog niet: ${platen.problemen.length === 1 ? "één illustratie is" : `${platen.problemen.length} illustraties zijn`} niet in orde.`, 409, { platen });
      }
      let publiceerOp: number | null = p.publiceer_op;
      let sql = "UPDATE gm_preek SET status = ?1, gewijzigd = ?2";
      const w: unknown[] = [naar, nu];
      if (naar === "gepubliceerd") {
        publiceerOp = nu;
        sql += ", gepubliceerd_inhoud = inhoud, gepubliceerd_op = ?3, publiceer_op = ?3";
        w.push(nu);
      } else if (naar === "ingepland") {
        const t = Number(body.publiceer_op);
        if (!Number.isFinite(t) || t <= nu) return fout("Kies een moment in de toekomst.", 422, { veld: "publiceer_op" });
        publiceerOp = t;
        sql += ", gepubliceerd_inhoud = inhoud, gepubliceerd_op = ?3, publiceer_op = ?4";
        w.push(nu, t);
      } else if (naar === "ingetrokken") {
        sql += ", gepubliceerd_inhoud = NULL";
      }
      sql += ` WHERE id = ?${w.length + 1}`;
      await db.prepare(sql).bind(...w, id).run();
      await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, ?1, inhoud, ?2, ?3 FROM gm_preek WHERE id = ?4").bind(naar, `status: ${naar}`, nu, id).run();
      await log(db, kerk.slug, `status ${naar}`, p.slug);
      // Snelle versies van illustraties die niet meer gebruikt worden (vervangen platen) ruimen we bij publicatie op.
      if (naar === "gepubliceerd" || naar === "ingepland") await ruimVariantenOp(db, kerk.slug, p.id, [parse(p.inhoud)]).catch(() => 0);
      return json({ ok: true, status: naar, publiceer_op: publiceerOp });
    }

    if (actie === "versie" && pr[3] && methode === "GET") {
      const v = await db.prepare("SELECT versie, status, inhoud, notitie, tijd FROM gm_preek_versie WHERE preek_id = ?1 AND versie = ?2 ORDER BY id DESC LIMIT 1").bind(id, +pr[3]).first<{ inhoud: string }>();
      if (!v) return fout("Versie niet gevonden.", 404);
      return json({ ok: true, versie: { ...v, inhoud: parse(v.inhoud) } });
    }

    if (actie === "herstel" && methode === "POST") {
      const body = await leesJson(request, 1000);
      if (body instanceof Response) return body;
      const v = await db.prepare("SELECT inhoud FROM gm_preek_versie WHERE preek_id = ?1 AND versie = ?2 ORDER BY id DESC LIMIT 1").bind(id, Number(body.versie)).first<{ inhoud: string }>();
      if (!v) return fout("Versie niet gevonden.", 404);
      const status: Status = ["goedgekeurd", "ingepland", "gepubliceerd"].includes(p.status) ? "gecontroleerd" : p.status;
      await db.prepare("UPDATE gm_preek SET inhoud = ?1, versie = versie + 1, status = ?2, gewijzigd = ?3 WHERE id = ?4").bind(v.inhoud, status, nu, id).run();
      await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind(`hersteld uit versie ${Number(body.versie)}`, nu, id).run();
      await log(db, kerk.slug, "versie hersteld", `${p.slug} v${Number(body.versie)}`);
      return json({ ok: true, status });
    }

    if (actie === "opdracht" && methode === "GET") {
      return json({ ok: true, opdracht: `${OPDRACHT}\n\n${opdrachtVoorPreek(p, bron.tekst ?? "")}` });
    }

    if ((actie === "genereer" || actie === "importeer") && methode === "POST") {
      let ruw: unknown;
      let door: string;
      if (actie === "genereer") {
        if (!bron.tekst || bron.tekst.length < 400) return fout("Voeg eerst de transcriptie of aantekeningen toe (minstens een paar alinea's).", 422);
        try {
          ruw = await genereer(env, db, kerk.slug, kerk.instellingen.ai_dagbudget, OPDRACHT, opdrachtVoorPreek(p, bron.tekst), nu);
        } catch (e) {
          if (e instanceof BudgetOp) return fout(e.message, 429);
          return fout(`Het genereren lukte niet: ${String((e as Error).message ?? e).slice(0, 200)}. Je kunt het opnieuw proberen of de opdracht kopiëren naar een eigen AI-assistent.`, 502);
        }
        door = `workers-ai:${MODELLEN.generatie}`;
      } else {
        const body = await leesJson(request, 400_000);
        if (body instanceof Response) return body;
        // Tolerant inlezen: tekst of ```-blokken rond de JSON, een antwoord in twee delen (‘ga verder’), een komma te veel.
        try { ruw = typeof body.json === "string" ? haalJson(body.json) : body.json; } catch (e) { return fout((e as Error).message, 422); }
        if (!ruw || typeof ruw !== "object" || Array.isArray(ruw)) return fout("Dit is geen uitwerking: plak het hele antwoord van Claude, van { tot }.", 422);
        door = "extern (geplakt)";
      }
      // Normaliseren; Bijbelcitaten van een taalmodel worden nooit overgenomen (hsv.ts); het woensdagmoment verschijnt
      // standaard woensdag 07:00 na de zondag (de redactie kan dit aanpassen). Zie verwerking.ts → werkAf.
      const { inhoud, fouten: nFouten, waarschuwingen: zuivering } = werkAf(ruw, p.datum, door, bron.soort ?? "");
      const n = { fouten: nFouten };
      // Status 'gegenereerd'. Was er al een gepubliceerde versie, dan blijft die zichtbaar tot de nieuwe is goedgekeurd.
      await db.prepare("UPDATE gm_preek SET inhoud = ?1, versie = versie + 1, status = 'gegenereerd', gewijzigd = ?2 WHERE id = ?3").bind(JSON.stringify(inhoud), nu, id).run();
      await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind(door, nu, id).run();
      await log(db, kerk.slug, actie === "genereer" ? "inhoud gegenereerd" : "inhoud geïmporteerd", p.slug);
      // Wachtte een automatische verwerking op deze uitwerking? Dan gaat die nu verder met platen en voorlezen.
      if (await hervatNaInvoer(db, p.id, nu)) await log(db, kerk.slug, "automatische verwerking hervat na inlezen", p.slug);
      return json({ ok: true, fouten: n.fouten, waarschuwingen: ["Gemaakt door een taalmodel: controleer de theologische lijn tegen de preek en de Schrift, alle verwijzingen en elke toeschrijving aan de predikant.", ...zuivering, ...controleerInhoud(inhoud, bron.tekst ?? "")] });
    }

    // ---- centrale preek van deze zondag aanwijzen (geen nieuwe versie; geldt direct op de startpagina) ----
    if (actie === "centraal" && methode === "POST") {
      const body = await leesJson(request, 500);
      if (body instanceof Response) return body;
      const sleutel = `centraal:${p.datum}`;
      if (body.aan === false) await db.prepare("DELETE FROM gm_waarde WHERE kerk = ?1 AND sleutel = ?2 AND waarde = ?3").bind(kerk.slug, sleutel, String(id)).run();
      else await db.prepare("INSERT INTO gm_waarde (kerk, sleutel, waarde, tijd) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (kerk, sleutel) DO UPDATE SET waarde = excluded.waarde, tijd = excluded.tijd").bind(kerk.slug, sleutel, String(id), nu).run();
      await log(db, kerk.slug, body.aan === false ? "centrale preek losgelaten" : "centrale preek gekozen", `${p.slug}`);
      return json({ ok: true, centraal: body.aan !== false });
    }

    // ---- expliciete markering als test-/QA-preek (nooit in de navigatie, nooit mee in het gezamenlijk publiceren) ----
    if (actie === "test" && methode === "POST") {
      const body = await leesJson(request, 500);
      if (body instanceof Response) return body;
      const aan = body.aan !== false;
      if (aan && p.gepubliceerd_inhoud && p.status !== "ingetrokken" && body.bevestig !== true) return fout("Deze preek is gepubliceerd. Markeren als test haalt hem uit de navigatie voor bezoekers; bevestig dit bewust.", 409, { bevestig: true });
      await zetTestMarkering(db, kerk.slug, id, aan, nu);
      await log(db, kerk.slug, aan ? "preek gemarkeerd als test" : "testmarkering weggehaald", p.slug);
      return json({ ok: true, test: aan });
    }

    // ---- controlelijst: een punt afvinken (geen nieuwe versie, status blijft) ----
    if (actie === "controle" && methode === "POST") {
      const body = await leesJson(request, 1000);
      if (body instanceof Response) return body;
      const punt = String(body.punt ?? "");
      if (!(CONTROLEPUNTEN as readonly string[]).includes(punt)) return fout("Onbekend controlepunt.", 422);
      const inhoud = parse(p.inhoud) as any;
      inhoud.controle = { ...(inhoud.controle || {}), [punt]: { ok: body.ok === true, versie: p.versie, tijd: nu } };
      await db.prepare("UPDATE gm_preek SET inhoud = ?1 WHERE id = ?2").bind(JSON.stringify(inhoud), id).run();
      await log(db, kerk.slug, body.ok === true ? "gecontroleerd" : "controle teruggezet", `${p.slug} ${punt}`);
      return json({ ok: true, controle: inhoud.controle });
    }

    // ---- één onderdeel opnieuw laten schrijven door het taalmodel (met aanwijzing van de redactie) ----
    if (actie === "herschrijf" && methode === "POST") {
      const body = await leesJson(request, 4000);
      if (body instanceof Response) return body;
      const DELEN: Record<string, string> = {
        samenvatting: "kort en samenvatting", "groepen.kinderen.jong": "kinderen 4–7 (verhaal met storyboard, activiteiten)", "groepen.kinderen.oud": "kinderen 8–11 (verhaal met storyboard, activiteiten)",
        "groepen.tieners": "tieners", "groepen.volwassenen": "volwassenen", "groepen.verdieping": "verdieping", woensdag: "het woensdagmoment ‘Even stilstaan’", kleurplaat: "de kleurplaat (kernwoorden en scènes)",
      };
      const deel = String(body.deel ?? "");
      if (!DELEN[deel]) return fout("Kies een onderdeel.", 422);
      if (!bron.tekst || bron.tekst.length < 400) return fout("Voeg eerst de transcriptie of aantekeningen toe.", 422);
      const huidig = parse(p.inhoud) as any;
      const pad = deel === "samenvatting" ? ["samenvatting"] : deel.split(".");
      const lees = (o: any, ps: string[]) => ps.reduce((x, k) => (x && typeof x === "object" ? x[k] : undefined), o);
      const aanwijzing = typeof body.aanwijzing === "string" ? body.aanwijzing.trim().slice(0, 800) : "";
      const context = { thema: huidig.thema, kort: huidig.kort, kerntekst: huidig.kerntekst, schrift: huidig.schrift, samenvatting: huidig.samenvatting, huidig_onderdeel: lees(huidig, pad) };
      const invoer = `${opdrachtVoorPreek(p, bron.tekst)}\n\nHUIDIGE UITWERKING (ter context)\n${JSON.stringify(context).slice(0, 30000)}\n\nOPDRACHT\nSchrijf ALLEEN het onderdeel ‘${DELEN[deel]}’ opnieuw, volgens alle regels. Antwoord met JSON in de vorm van het volledige schema, met alleen dit onderdeel ingevuld${deel === "samenvatting" ? " (kort en samenvatting)" : ""}.${aanwijzing ? `\nAanwijzing van de redactie: ${aanwijzing}` : ""}`;
      let ruw: any;
      try {
        ruw = await genereer(env, db, kerk.slug, kerk.instellingen.ai_dagbudget, OPDRACHT, invoer, nu);
      } catch (e) {
        if (e instanceof BudgetOp) return fout(e.message, 429);
        return fout(`Opnieuw schrijven lukte niet: ${String((e as Error).message ?? e).slice(0, 200)}`, 502);
      }
      // Het model geeft het volledige schema of alleen het onderdeel terug.
      const nieuwDeel = lees(ruw, pad) ?? (deel.startsWith("groepen.") ? lees(ruw, [pad[pad.length - 1]]) : undefined) ?? ruw;
      if (!nieuwDeel || typeof nieuwDeel !== "object") return fout("Het antwoord bevatte dit onderdeel niet. Probeer het opnieuw.", 502);
      const werk = JSON.parse(JSON.stringify(huidig));
      if (deel === "samenvatting") { if (ruw.kort) werk.kort = ruw.kort; werk.samenvatting = nieuwDeel; }
      else { let o = werk; for (const k of pad.slice(0, -1)) o = o[k] ??= {}; o[pad[pad.length - 1]] = nieuwDeel; }
      const n = normaliseerInhoud(werk);
      const inhoud = { ...n.inhoud, meta: huidig.meta } as Record<string, any>;
      const citaten = zuiverCitaten(inhoud);
      const taal = zuiverTaal(inhoud);
      await db.prepare("UPDATE gm_preek SET inhoud = ?1, versie = versie + 1, status = 'gegenereerd', gewijzigd = ?2 WHERE id = ?3").bind(JSON.stringify(inhoud), nu, id).run();
      await db.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud, notitie, tijd) SELECT id, versie, status, inhoud, ?1, ?2 FROM gm_preek WHERE id = ?3").bind(`opnieuw geschreven: ${DELEN[deel]} (workers-ai:${MODELLEN.generatie})`, nu, id).run();
      await log(db, kerk.slug, "onderdeel opnieuw geschreven", `${p.slug} ${deel}`);
      return json({ ok: true, fouten: n.fouten, waarschuwingen: ["Opnieuw geschreven door een taalmodel: controleer dit onderdeel opnieuw.", ...citaten, ...taal, ...controleerInhoud(inhoud, bron.tekst ?? "")] });
    }

    // ---- prentenboek: één plaat per bladzijde (opnieuw) laten tekenen, kandidaten bekijken en er één kiezen ----
    if ((actie === "plaat" || actie === "kleurplaat") && methode === "POST") {
      const body = await leesJson(request, 4000);
      if (body instanceof Response) return body;
      const inhoud = parse(p.inhoud) as any;
      // Een voorbeeldplaat kan voor één vast personage zijn (naam uit de tekenstijl) of voor allemaal samen (oudere preken).
      const naam = body.referentie === true && typeof body.naam === "string" && body.naam.trim() ? body.naam.trim().slice(0, 40) : undefined;
      const werk: Tekenwerk = body.held === true ? { soort: "held" } : actie === "kleurplaat" ? { soort: "kleurplaat", n: Number(body.n) } : { soort: "plaat", niveau: body.niveau === "jong" ? "jong" : "oud", n: body.referentie === true ? "ref" : Number(body.n), ...(naam ? { naam } : {}) };
      try {
        const r = await tekenVoorPreek(env, db, kerk.slug, kerk.instellingen.ai_dagbudget, p.id, inhoud, werk, nu, { extra: typeof body.extra === "string" ? body.extra : "", seed: Number.isInteger(body.seed) ? (body.seed as number) : undefined });
        await log(db, kerk.slug, actie === "kleurplaat" ? "kleurplaat getekend" : "plaat getekend", `${p.slug} ${r.titel} #${r.id}`);
        return json({ ok: true, id: r.id, neurons: Math.round(r.neurons), opdracht: r.opdracht });
      } catch (e) {
        if (e instanceof InvoerFout) return fout(e.message, 422);
        if (e instanceof BudgetOp) return fout(e.message, 429);
        return fout(`Tekenen lukte niet: ${String((e as Error).message ?? e).slice(0, 200)}`, 502);
      }
    }

    // Ingesproken voorleestekst per bladzijde (bijv. door Martijn of een gemeentelid opgenomen in het beheer).
    if (actie === "stem" && methode === "POST") {
      const body = await leesJson(request, 3_000_000);
      if (body instanceof Response) return body;
      const niveau = body.niveau === "jong" ? "jong" : "oud";
      const inhoud = parse(p.inhoud) as any;
      const blad = inhoud?.groepen?.kinderen?.[niveau]?.verhaal?.[Number(body.n)];
      if (!blad) return fout("Onbekende bladzijde.", 422);
      if (body.verwijder === true) {
        delete blad.audio_id;
        const status = await bewaarInhoud(db, p, inhoud, `opname verwijderd: ${niveau} bladzijde ${Number(body.n) + 1}`, nu);
        return json({ ok: true, status });
      }
      const mime = String(body.mime ?? "").split(";")[0];
      if (!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$/.test(mime)) return fout("Onbekend audioformaat.", 422);
      const bytes = vanB64(String(body.audio ?? ""));
      if (!bytes || bytes.length < 2000) return fout("Geen opname ontvangen.", 422);
      if (bytes.length > 1_900_000) return fout("De opname is te lang (maximaal ongeveer twee minuten per bladzijde).", 413);
      const rij = await db.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, ?2, ?3, 'stem', 'actief', ?4, ?5, ?6) RETURNING id")
        .bind(kerk.slug, p.id, `stem|${niveau}|${Number(body.n)}|${nu}`, `${niveau}: bladzijde ${Number(body.n) + 1}`, mime, bytes).first<{ id: number }>();
      blad.audio_id = rij?.id;
      const status = await bewaarInhoud(db, p, inhoud, `opname: ${niveau} bladzijde ${Number(body.n) + 1}`, nu);
      await log(db, kerk.slug, "voorleesopname opgeslagen", `${p.slug} ${niveau} ${Number(body.n) + 1}`);
      return json({ ok: true, id: rij?.id, status });
    }

    // ---- downloads bij de preek (bijvoorbeeld de preekschrijfkaarten): PDF of afbeelding, openbaar met de preek ----
    if (actie === "bijlage" && methode === "POST") {
      const body = await leesJson(request, 2_800_000);
      if (body instanceof Response) return body;
      const inhoud = parse(p.inhoud) as any;
      inhoud.bijlagen = Array.isArray(inhoud.bijlagen) ? inhoud.bijlagen : [];
      if (Number.isInteger(body.verwijder)) {
        const voor = inhoud.bijlagen.length;
        inhoud.bijlagen = inhoud.bijlagen.filter((b: any) => b.bijlage_id !== body.verwijder);
        if (inhoud.bijlagen.length === voor) return fout("Deze download hoort niet bij deze preek.", 422);
        const status = await bewaarInhoud(db, p, inhoud, `download verwijderd #${body.verwijder}`, nu);
        await log(db, kerk.slug, "download verwijderd", `${p.slug} #${body.verwijder}`);
        return json({ ok: true, status, bijlagen: inhoud.bijlagen });
      }
      const mime = String(body.mime ?? "");
      if (!["application/pdf", "image/jpeg", "image/png"].includes(mime)) return fout("Alleen PDF, JPEG of PNG.", 422);
      const bytes = vanB64(String(body.data ?? ""));
      if (!bytes || bytes.length < 500) return fout("Geen bestand ontvangen.", 422);
      if (bytes.length > 1_900_000) return fout("Het bestand is te groot (hoogstens 1,9 MB). Verklein het of maak er een JPEG van.", 413);
      const klopt = mime === "application/pdf" ? bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 : mime === "image/png" ? bytes[0] === 0x89 && bytes[1] === 0x50 : bytes[0] === 0xff && bytes[1] === 0xd8;
      if (!klopt) return fout("Het bestand is geen echte " + (mime === "application/pdf" ? "PDF" : mime === "image/png" ? "PNG" : "JPEG") + ".", 422);
      if (mime !== "application/pdf" && !beeldMaat(bytes)) return fout("De afbeelding kan niet worden gelezen.", 422);
      const titel = String(body.titel ?? "").trim().slice(0, 120);
      if (!titel) return fout("Geef de download een titel.", 422);
      const rij = await db.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, ?2, ?3, 'bijlage', 'actief', ?4, ?5, ?6) RETURNING id")
        .bind(kerk.slug, p.id, `bijlage|${nu}`, titel, mime, bytes).first<{ id: number }>();
      inhoud.bijlagen.push({ titel, voor: body.voor, leeftijd: body.leeftijd, naam: body.naam, mime, grootte: bytes.length, bijlage_id: rij?.id });
      const { inhoud: schoon } = normaliseerInhoud(inhoud);
      const status = await bewaarInhoud(db, p, schoon, `download toegevoegd: ${titel} #${rij?.id}`, nu);
      await log(db, kerk.slug, "download toegevoegd", `${p.slug} ${titel} #${rij?.id}`);
      return json({ ok: true, id: rij?.id, status, bijlagen: (schoon as any).bijlagen });
    }

    if (actie === "platen" && methode === "GET") {
      const { results } = await db.prepare("SELECT id, titel, status, sleutel, aangemaakt, length(beeld) AS grootte FROM gm_kleurplaat WHERE kerk = ?1 AND preek_id = ?2 AND soort = 'prent' ORDER BY id DESC LIMIT 200").bind(kerk.slug, p.id).all();
      // Technische controle van de gekozen illustraties en de varianten die er al zijn (zie platen.ts).
      const inhoud = parse(p.inhoud);
      const varianten = Object.fromEntries(await variantenVanPreek(db, kerk.slug, p.id));
      return json({ ok: true, platen: results, varianten, gebruikt: gebruikteBeelden(inhoud), controle: await controleerPlaten(db, kerk.slug, p.id, inhoud), breedtes: BREEDTES });
    }

    if (actie === "plaatkies" && methode === "POST") {
      const body = await leesJson(request, 2000);
      if (body instanceof Response) return body;
      const niveau = body.niveau === "jong" ? "jong" : "oud";
      const beeldId = Number(body.id);
      const rij = await db.prepare("SELECT id FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2 AND preek_id = ?3 AND soort = 'prent'").bind(kerk.slug, beeldId, p.id).first();
      if (!rij) return fout("Deze plaat hoort niet bij deze preek.", 422);
      const inhoud = parse(p.inhoud) as any;
      if (body.held === true) {
        inhoud.held = { ...(inhoud.held || {}), beeld_id: beeldId };
        await db.prepare("UPDATE gm_kleurplaat SET status = 'actief' WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, beeldId).run();
        const status = await bewaarInhoud(db, p, inhoud, `headerafbeelding gekozen #${beeldId}`, nu);
        await log(db, kerk.slug, "headerafbeelding gekozen", `${p.slug} #${beeldId}`);
        return json({ ok: true, status });
      }
      if (body.kleurplaat === true) {
        const sc = inhoud?.kleurplaat?.scenes?.[Number(body.n)];
        if (!sc) return fout("Onbekende kleurplaatscène.", 422);
        sc.beeld_id = beeldId;
        await db.prepare("UPDATE gm_kleurplaat SET status = 'actief' WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, beeldId).run();
        const status = await bewaarInhoud(db, p, inhoud, `kleurplaat gekozen: scène ${Number(body.n) + 1} #${beeldId}`, nu);
        await log(db, kerk.slug, "kleurplaat gekozen", `${p.slug} scène ${Number(body.n) + 1} #${beeldId}`);
        return json({ ok: true, status });
      }
      const kind = inhoud?.groepen?.kinderen?.[niveau];
      if (!kind) return fout("Er is nog geen kinderverhaal voor deze leeftijd.", 422);
      if (body.referentie === true && typeof body.naam === "string" && body.naam) {
        if (!personages(kind.tekenstijl || "").some((x) => x.naam === body.naam)) return fout(`Het personage ${String(body.naam).slice(0, 40)} staat niet in de tekenstijl.`, 422);
        (kind.referenties ??= {})[body.naam as string] = beeldId;
      } else if (body.referentie === true) kind.referentie_id = beeldId;
      else {
        const blad = kind.verhaal?.[Number(body.n)];
        if (!blad) return fout("Onbekende bladzijde.", 422);
        blad.plaat = { ...(blad.plaat || {}), beeld_id: beeldId };
      }
      await db.prepare("UPDATE gm_kleurplaat SET status = 'actief' WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, beeldId).run();
      const status = await bewaarInhoud(db, p, inhoud, `plaat gekozen: ${niveau} ${body.referentie === true ? (body.naam ? `personage ${String(body.naam).slice(0, 40)}` : "personages") : `bladzijde ${Number(body.n) + 1}`} #${beeldId}`, nu);
      await log(db, kerk.slug, "plaat gekozen", `${p.slug} ${niveau} #${beeldId}`);
      return json({ ok: true, status });
    }

    // Een snelle versie (variant) van een gekozen illustratie opslaan: WebP of JPEG in een vaste breedte, gemaakt door
    // de beheerpagina in de browser. Het origineel blijft ongewijzigd bewaard. Een variant is een eigen rij met een eigen
    // id (het adres verandert nooit van inhoud); een nieuwe variant van dezelfde breedte en soort vervangt de vorige.
    // Geen nieuwe inhoudsversie: het beeld zelf verandert niet.
    if (actie === "variant" && methode === "POST") {
      const body = await leesJson(request, 1_000_000);
      if (body instanceof Response) return body;
      const bronId = Number(body.id), breedte = Number(body.breedte);
      const gebruik = gebruikteBeelden(parse(p.inhoud)).find((x) => x.id === bronId);
      if (!gebruik) return fout("Deze illustratie wordt niet gebruikt in de uitwerking.", 422);
      if (!BREEDTES[gebruik.soort].includes(breedte)) return fout("Deze breedte wordt niet gebruikt.", 422);
      const bron = await db.prepare("SELECT id, beeld FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2 AND preek_id = ?3 AND soort = 'prent'").bind(kerk.slug, bronId, p.id).first<{ id: number; beeld: ArrayBuffer }>();
      if (!bron) return fout("Deze illustratie hoort niet bij deze preek.", 422);
      const maat = beeldMaat(blobBytes(bron.beeld));
      if (!maat) return fout("Het origineel heeft een onbekend formaat.", 422);
      const ruw = typeof body.beeld === "string" ? vanB64(body.beeld) : null;
      if (!ruw) return fout("Geen geldige afbeelding ontvangen.", 422);
      const v = controleerVariant(ruw, breedte, maat);
      if (!v.ok) return fout(v.reden, 422);
      const sleutel = variantSleutel(bronId, breedte, v.formaat);
      await db.prepare("DELETE FROM gm_kleurplaat WHERE kerk = ?1 AND preek_id = ?2 AND soort = 'variant' AND sleutel = ?3").bind(kerk.slug, p.id, sleutel).run();
      const rij = await db
        .prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, ?2, ?3, 'variant', 'actief', ?4, ?5, ?6) RETURNING id")
        .bind(kerk.slug, p.id, sleutel, `variant ${v.breedte} × ${v.hoogte} ${v.formaat} van #${bronId}`, v.mime, ruw)
        .first<{ id: number }>();
      return json({ ok: true, id: rij?.id, formaat: v.formaat, breedte: v.breedte, hoogte: v.hoogte, grootte: ruw.length });
    }

    // ---- automatische verwerking: opname (link) of transcriptie → uitwerking → platen → voorlezen (docs/gemeente/automatisering.md) ----
    if (actie === "verwerk" && methode === "POST") {
      const body = await leesJson(request, 4000);
      if (body instanceof Response) return body;
      const link = typeof body.link === "string" ? body.link.trim() : "";
      if (link && !/^https:\/\/[^\s]+$/i.test(link)) return fout("Geef een volledige https-link naar het audiobestand (MP3).", 422);
      if (link && /(^|\.)(youtube\.com|youtu\.be)\//i.test(link.replace(/^https:\/\//, "").replace(/\/.*$/, "") + "/")) return fout("Een YouTube-link kan niet worden uitgeschreven (de voorwaarden van YouTube verbieden het downloaden van audio). Gebruik de MP3 van de kerkwebsite, upload het bestand of plak de transcriptie. De YouTube-link kun je wel bij ‘YouTube’ invullen.", 422);
      const minuten = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v) * 60) : undefined);
      const youtube = typeof body.youtube === "string" && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(body.youtube.trim()) ? body.youtube.trim().slice(0, 300) : undefined;
      const stap = body.stap === "platen" || body.stap === "voorlezen" ? body.stap : undefined;
      try {
        const r = await startVerwerking(db, kerk.slug, p.id, link ? { url: link, van: minuten(body.van), tot: minuten(body.tot), youtube } : { youtube }, !!bron.tekst && bron.tekst.length >= 400, nu, stap);
        await log(db, kerk.slug, r.nieuw ? "automatische verwerking gestart" : "automatische verwerking loopt al", `${p.slug}${link ? " (link)" : ""}${stap ? ` vanaf ${stap}` : ""}`);
        return json({ ok: true, id: r.id, nieuw: r.nieuw, verwerking: await verwerkingVan(db, p.id) });
      } catch (e) {
        if (e instanceof InvoerFout) return fout(e.message, 422);
        throw e;
      }
    }
    if (actie === "verwerking" && methode === "GET") return json({ ok: true, verwerking: await verwerkingVan(db, p.id) });
    if (actie === "stopverwerking" && methode === "POST") {
      await stopVerwerking(db, p.id, nu);
      await log(db, kerk.slug, "automatische verwerking gestopt", p.slug);
      return json({ ok: true, verwerking: await verwerkingVan(db, p.id) });
    }

    if (actie === "verwijder" && methode === "POST") {
      if (p.gepubliceerd_inhoud) return fout("Trek de preek eerst in voordat je hem verwijdert.", 409);
      await db.prepare("DELETE FROM gm_preek WHERE id = ?1").bind(id).run();
      await log(db, kerk.slug, "preek verwijderd", p.slug);
      return json({ ok: true });
    }
  }

  if (rest === "transcribeer" && methode === "POST") {
    const body = await leesJson(request, 4_000_000);
    if (body instanceof Response) return body;
    const audio = typeof body.audio === "string" ? body.audio.replace(/^data:[^,]*,/, "") : "";
    const seconden = Math.max(1, Math.min(120, Number(body.seconden) || 60));
    if (audio.length < 1000) return fout("Geen geluid ontvangen.", 422);
    try {
      return json({ ok: true, tekst: await transcribeer(env, db, kerk.slug, kerk.instellingen.ai_dagbudget, audio, seconden, nu) });
    } catch (e) {
      if (e instanceof BudgetOp) return fout(e.message, 429);
      return fout(`Uitschrijven lukte niet: ${String((e as Error).message ?? e).slice(0, 160)}`, 502);
    }
  }

  // ---- inzendingen (moderatie) ----
  if (rest === "inzendingen" && methode === "GET") {
    const status = new URL(request.url).searchParams.get("status") ?? "wacht";
    const { results } = await db
      .prepare("SELECT i.id, i.status, i.breedte, i.hoogte, i.bytes, i.melding, i.ingezonden, i.beoordeeld, i.bewaar_tot, p.slug AS preek, p.titel FROM gm_inzending i LEFT JOIN gm_preek p ON p.id = i.preek_id WHERE i.kerk = ?1 AND i.status = ?2 ORDER BY i.id DESC LIMIT 200")
      .bind(kerk.slug, ["wacht", "goedgekeurd", "afgewezen"].includes(status) ? status : "wacht")
      .all();
    return json({ ok: true, inzendingen: results });
  }
  const iz = /^inzending\/(\d+)$/.exec(rest);
  if (iz && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    const id = +iz[1];
    const actie = String(body.actie);
    if (actie === "goedkeuren") {
      await db.prepare("UPDATE gm_inzending SET status = 'goedgekeurd', beoordeeld = ?1, bewaar_tot = ?2, melding = '' WHERE kerk = ?3 AND id = ?4 AND beeld IS NOT NULL").bind(nu, nu + kerk.instellingen.bewaar_dagen * 86400, kerk.slug, id).run();
    } else if (actie === "afwijzen") {
      // Het beeld wordt meteen gewist; alleen een kale regel blijft (voor het overzicht), die na 30 dagen verdwijnt.
      await db.prepare("UPDATE gm_inzending SET status = 'afgewezen', beeld = NULL, beoordeeld = ?1, bewaar_tot = ?2 WHERE kerk = ?3 AND id = ?4").bind(nu, nu + 30 * 86400, kerk.slug, id).run();
    } else if (actie === "verwijderen") {
      await db.prepare("DELETE FROM gm_inzending WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, id).run();
    } else return fout("Onbekende actie.", 422);
    await log(db, kerk.slug, `inzending ${actie}`, `#${id}`);
    return json({ ok: true });
  }

  // ---- kleurplaten (vooraf goedgekeurd) ----
  if (rest === "kleurplaten" && methode === "GET") {
    const { results } = await db.prepare("SELECT k.id, k.titel, k.soort, k.status, k.aangemaakt, p.slug AS preek FROM gm_kleurplaat k LEFT JOIN gm_preek p ON p.id = k.preek_id WHERE k.kerk = ?1 AND k.soort IN ('ai', 'vooraf') ORDER BY k.id DESC LIMIT 200").bind(kerk.slug).all();
    return json({ ok: true, kleurplaten: results });
  }
  if (rest === "kleurplaat" && methode === "POST") {
    const body = await leesJson(request, 3_000_000);
    if (body instanceof Response) return body;
    const beeld = typeof body.beeld === "string" ? vanB64(body.beeld) : null;
    const mime = String(body.beeld).startsWith("data:image/png") ? "image/png" : "image/jpeg";
    if (!beeld || beeld.length < 500) return fout("Geen afbeelding ontvangen.", 422);
    const png = beeld[0] === 0x89 && beeld[1] === 0x50;
    const jpg = beeld[0] === 0xff && beeld[1] === 0xd8;
    if (!png && !jpg) return fout("Alleen PNG of JPEG.", 422);
    let preekId: number | null = null;
    if (typeof body.preek === "string") preekId = (await db.prepare("SELECT id FROM gm_preek WHERE kerk = ?1 AND slug = ?2").bind(kerk.slug, body.preek).first<{ id: number }>())?.id ?? null;
    const r = await db.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, titel, mime, beeld) VALUES (?1, ?2, ?3, 'vooraf', ?4, ?5, ?6) RETURNING id").bind(kerk.slug, preekId, `vooraf|${Date.now()}`, String(body.titel ?? "Kleurplaat").slice(0, 120), png ? "image/png" : mime, beeld).first<{ id: number }>();
    await log(db, kerk.slug, "kleurplaat toegevoegd", String(r?.id));
    return json({ ok: true, id: r?.id });
  }
  const kz = /^kleurplaat\/(\d+)$/.exec(rest);
  if (kz && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    // Alleen losse kleurplaten (vooraf goedgekeurd of door een bezoeker gemaakt). De illustraties van een preek hebben
    // geen eigen zichtbaarheid: die volgen de publicatie van de preek en zijn hier niet te verbergen of te verwijderen.
    const los = await db.prepare("SELECT soort FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +kz[1]).first<{ soort: string }>();
    if (!los) return fout("Onbekende kleurplaat.", 404);
    if (los.soort !== "ai" && los.soort !== "vooraf") return fout("Dit is een illustratie bij een preek. Die is zichtbaar zodra de preek is gepubliceerd; wijzig haar bij de preek zelf.", 409);
    if (body.actie === "verwijderen") await db.prepare("DELETE FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +kz[1]).run();
    else if (body.actie === "verbergen" || body.actie === "tonen") await db.prepare("UPDATE gm_kleurplaat SET status = ?1 WHERE kerk = ?2 AND id = ?3").bind(body.actie === "tonen" ? "actief" : "verborgen", kerk.slug, +kz[1]).run();
    else if (body.actie === "vooraf") await db.prepare("UPDATE gm_kleurplaat SET soort = 'vooraf', status = 'actief' WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +kz[1]).run();
    else return fout("Onbekende actie.", 422);
    return json({ ok: true });
  }

  // ---- series en perioden ----
  if (rest === "serie" && methode === "POST") {
    const body = await leesJson(request, 4000);
    if (body instanceof Response) return body;
    const naam = String(body.naam ?? "").trim().slice(0, 120);
    if (!naam) return fout("Geef de serie een naam.", 422);
    if (Number.isInteger(body.id)) await db.prepare("UPDATE gm_serie SET naam = ?1, omschrijving = ?2, kleur = ?3, volgorde = ?4 WHERE kerk = ?5 AND id = ?6").bind(naam, String(body.omschrijving ?? "").slice(0, 600), String(body.kleur ?? "").slice(0, 20), Number(body.volgorde) || 0, kerk.slug, body.id).run();
    else await db.prepare("INSERT INTO gm_serie (kerk, naam, omschrijving, kleur, volgorde) VALUES (?1, ?2, ?3, ?4, ?5)").bind(kerk.slug, naam, String(body.omschrijving ?? "").slice(0, 600), String(body.kleur ?? "").slice(0, 20), Number(body.volgorde) || 0).run();
    return json({ ok: true });
  }
  const sz = /^serie\/(\d+)\/verwijder$/.exec(rest);
  if (sz && methode === "POST") {
    await db.batch([db.prepare("UPDATE gm_preek SET serie_id = NULL WHERE kerk = ?1 AND serie_id = ?2").bind(kerk.slug, +sz[1]), db.prepare("DELETE FROM gm_serie WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +sz[1])]);
    return json({ ok: true });
  }
  if (rest === "periode" && methode === "POST") {
    const body = await leesJson(request, 4000);
    if (body instanceof Response) return body;
    const d = /^\d{4}-\d{2}-\d{2}$/;
    const van = String(body.van ?? "");
    const tot = String(body.tot ?? "");
    const naam = String(body.naam ?? "").trim().slice(0, 120);
    const sleutel = String(body.sleutel ?? "").replace(/[^a-z0-9-]/g, "").slice(0, 40) || "eigen";
    // sleutel ‘verborgen’: een berekende periode niet tonen (die zondagen worden gewone tijd, zonder naam).
    if ((!naam && sleutel !== "verborgen") || !d.test(van) || !d.test(tot) || tot < van) return fout("Vul naam, begin- en einddatum goed in.", 422);
    if (Number.isInteger(body.id)) await db.prepare("UPDATE gm_periode SET sleutel = ?1, naam = ?2, van = ?3, tot = ?4, kleur = ?5, omschrijving = ?6 WHERE kerk = ?7 AND id = ?8").bind(sleutel, naam, van, tot, String(body.kleur ?? "").slice(0, 20), String(body.omschrijving ?? "").slice(0, 600), kerk.slug, body.id).run();
    else await db.prepare("INSERT INTO gm_periode (kerk, sleutel, naam, van, tot, kleur, omschrijving) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)").bind(kerk.slug, sleutel, naam, van, tot, String(body.kleur ?? "").slice(0, 20), String(body.omschrijving ?? "").slice(0, 600)).run();
    return json({ ok: true });
  }
  const pz = /^periode\/(\d+)\/verwijder$/.exec(rest);
  if (pz && methode === "POST") {
    await db.prepare("DELETE FROM gm_periode WHERE kerk = ?1 AND id = ?2").bind(kerk.slug, +pz[1]).run();
    return json({ ok: true });
  }

  // ---- Luisterstudio: proeffragmenten van de kandidaat-stemmen maken, beluisteren en één stem kiezen ----
  if (rest === "stem" && methode === "GET") {
    const w = await db.prepare("SELECT waarde FROM gm_waarde WHERE kerk = ?1 AND sleutel = 'luisterstudio'").bind(kerk.slug).first<{ waarde: string }>();
    const studio = parse(w?.waarde) as { proeven?: Record<string, unknown> };
    const inst = kerk.instellingen;
    return json({
      ok: true, kandidaten: KANDIDATEN.map(({ sleutel, naam, model, omschrijving, soort }) => ({ sleutel, naam, model, omschrijving, soort })), proeven: studio.proeven ?? {}, fragment: FRAGMENT,
      gekozen: inst.voorleesstem ?? null, uitspraak: inst.uitspraak ?? [], tegoed: { deze_maand: await tegoedDezeMaand(db, kerk.slug, nu), maandbudget: inst.tegoed_maandbudget },
      kosten: Object.fromEntries(KANDIDATEN.map((k) => [k.model, { prentenboek: kostenVan(k.model, OMVANG.prentenboek), maand: kostenVan(k.model, OMVANG.maand), fragment: kostenVan(k.model, FRAGMENT.length) }])),
    });
  }
  if (rest === "stem/proef" && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    const k = KANDIDATEN.find((x) => x.sleutel === body.sleutel);
    if (!k) return fout("Onbekende stem.", 422);
    const w = await db.prepare("SELECT waarde FROM gm_waarde WHERE kerk = ?1 AND sleutel = 'luisterstudio'").bind(kerk.slug).first<{ waarde: string }>();
    const studio = parse(w?.waarde) as { proeven?: Record<string, any> };
    studio.proeven ??= {};
    let uitkomst: Record<string, unknown>;
    try {
      const r = await spreek(env, db, kerk.slug, kerk.instellingen.tegoed_maandbudget, k, FRAGMENT, nu, { woordenboek: kerk.instellingen.uitspraak, soort: "stemproef" });
      const rij = await db.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, NULL, ?2, 'stemproef', 'verborgen', ?3, 'audio/mpeg', ?4) RETURNING id")
        .bind(kerk.slug, `stemproef|${k.sleutel}|${nu}`, `luisterfragment ${k.naam}`, r.audio).first<{ id: number }>();
      const terug = await luisterTerug(env, db, kerk.slug, kerk.instellingen.ai_dagbudget, r.audio, r.uitgesproken, nu);
      uitkomst = { id: rij?.id, tekens: r.tekens, dollar: r.dollar, herkend: terug?.herkend ?? null, gemist: terug?.gemist ?? [], tijd: nu, seconden: Math.round(r.audio.length / 16000) };
      if (studio.proeven[k.sleutel]?.id) await db.prepare("DELETE FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2 AND soort = 'stemproef'").bind(kerk.slug, studio.proeven[k.sleutel].id).run();
    } catch (e) {
      if (e instanceof BudgetOp) return fout(e.message, 429);
      uitkomst = { fout: stemFout(e), tijd: nu };
    }
    studio.proeven[k.sleutel] = uitkomst;
    await db.prepare("INSERT INTO gm_waarde (kerk, sleutel, waarde, tijd) VALUES (?1, 'luisterstudio', ?2, ?3) ON CONFLICT (kerk, sleutel) DO UPDATE SET waarde = excluded.waarde, tijd = excluded.tijd").bind(kerk.slug, JSON.stringify(studio), nu).run();
    await log(db, kerk.slug, "luisterfragment gemaakt", `${k.naam}${uitkomst.fout ? ` (mislukt: ${String(uitkomst.fout).slice(0, 120)})` : ""}`);
    return json({ ok: true, sleutel: k.sleutel, proef: uitkomst });
  }
  if (rest === "stem/kies" && methode === "POST") {
    const body = await leesJson(request, 1000);
    if (body instanceof Response) return body;
    const k = body.sleutel === null ? null : KANDIDATEN.find((x) => x.sleutel === body.sleutel);
    if (k === undefined) return fout("Onbekende stem.", 422);
    const nieuw: Instellingen = { ...kerk.instellingen, voorleesstem: k ? { sleutel: k.sleutel, naam: k.naam, voice_id: k.voice_id, model: k.model } : null };
    await db.prepare("UPDATE gm_kerk SET instellingen = ?1 WHERE slug = ?2").bind(JSON.stringify(nieuw), kerk.slug).run();
    await log(db, kerk.slug, "voorleesstem gekozen", k ? `${k.naam} (${k.model})` : "geen (stem van het apparaat)");
    return json({ ok: true, gekozen: nieuw.voorleesstem });
  }
  if (rest === "stem/uitspraak" && methode === "POST") {
    const body = await leesJson(request, 20000);
    if (body instanceof Response) return body;
    const regels = (Array.isArray(body.regels) ? body.regels : []).slice(0, 200)
      .map((r: any) => ({ van: String(r?.van ?? "").trim().slice(0, 60), naar: String(r?.naar ?? "").trim().slice(0, 80) }))
      .filter((r: { van: string; naar: string }) => r.van && r.naar);
    const nieuw: Instellingen = { ...kerk.instellingen, uitspraak: regels };
    await db.prepare("UPDATE gm_kerk SET instellingen = ?1 WHERE slug = ?2").bind(JSON.stringify(nieuw), kerk.slug).run();
    await log(db, kerk.slug, "uitspraakwoordenboek bijgewerkt", `${regels.length} regels`);
    return json({ ok: true, uitspraak: regels });
  }

  if (rest === "ai" && methode === "GET") {
    const { results } = await db.prepare("SELECT dag, soort, COUNT(*) AS aantal, ROUND(SUM(neurons)) AS neurons, ROUND(SUM(dollar), 4) AS dollar, SUM(ok = 0) AS mislukt FROM gm_ai_log WHERE kerk = ?1 AND dag >= ?2 GROUP BY dag, soort ORDER BY dag DESC").bind(kerk.slug, new Date((nu - 31 * 86400) * 1000).toISOString().slice(0, 10)).all();
    return json({ ok: true, verbruik: results, plafond: ACCOUNT_PLAFOND, dagbudget: kerk.instellingen.ai_dagbudget, tarief: "$0,011 per 1.000 neurons boven 10.000 per dag (account)", tegoed: { deze_maand: await tegoedDezeMaand(db, kerk.slug, nu), maandbudget: kerk.instellingen.tegoed_maandbudget } });
  }

  if (rest === "logboek" && methode === "GET") {
    const { results } = await db.prepare("SELECT tijd, actie, detail FROM gm_logboek WHERE kerk = ?1 ORDER BY id DESC LIMIT 100").bind(kerk.slug).all();
    return json({ ok: true, logboek: results });
  }

  return fout("Niet gevonden.", 404);
}

/** Dagelijks opruimen (cron): verlopen inzendingen en sessies, oude tellers en logregels. */
export async function ruimGemeenteOp(env: GmEnv, nu: number): Promise<void> {
  const db = env.GDB;
  if (!db) return;
  await db.batch([
    db.prepare("DELETE FROM gm_inzending WHERE bewaar_tot IS NOT NULL AND bewaar_tot < ?1").bind(nu),
    db.prepare("DELETE FROM gm_inzending WHERE status = 'wacht' AND ingezonden < ?1").bind(nu - 30 * 86400),
    db.prepare("DELETE FROM gm_sessie WHERE verloopt < ?1").bind(nu),
    db.prepare("DELETE FROM gm_begrenzing WHERE window_start < ?1").bind(nu - 2 * 86400),
    db.prepare("DELETE FROM gm_ai_log WHERE tijd < ?1").bind(nu - 400 * 86400),
    db.prepare("DELETE FROM gm_logboek WHERE tijd < ?1").bind(nu - 400 * 86400),
    db.prepare("DELETE FROM gm_kleurplaat WHERE soort = 'ai' AND aangemaakt < ?1").bind(nu - 120 * 86400),
    db.prepare("DELETE FROM gm_kleurplaat WHERE soort = 'prent' AND status = 'kandidaat' AND aangemaakt < ?1").bind(nu - 45 * 86400),
  ]);
  // Bezoekmeting (migrations-gemeente/0003_bezoek.sql): na 400 dagen weg. Apart, zodat een ontbrekende tabel de rest niet raakt.
  const grens = new Date((nu - 400 * 86400) * 1000).toISOString().slice(0, 10);
  await db.prepare("DELETE FROM gm_bezoek WHERE dag < ?1").bind(grens).run().catch((e) => console.error("gm_bezoek opruimen", e));
}

export { STANDAARD };
