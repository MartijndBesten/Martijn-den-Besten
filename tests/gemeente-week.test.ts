// Vereenvoudigd beheer (2 december 2026): weekoverzicht, onderscheid nieuw/wijziging, vergelijken van alleen gewijzigde
// illustraties, gezamenlijk goedkeuren en publiceren, test-/QA-preken apart en geen foutpositieven.
import { describe, expect, it, beforeEach } from "vitest";
import { createD1 } from "./d1-shim";
import { behandelGemeente } from "../worker/gemeente/api";
import { maakSleutelHash } from "../worker/gemeente/basis";
import { controleerInhoud } from "../worker/gemeente/inhoud";
import { isTestPreek, tekstDelen, verschil } from "../worker/gemeente/week";

const ORIGIN = "https://bijbelreis.nl";
const SLEUTEL = "test-sleutel-van-voldoende-lengte";
let env: { GDB: D1Database; HASH_SECRET: string };
let cookie = "";
let nu = 1_796_000_000;

async function vraag(methode: string, pad: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (methode !== "GET") headers["X-Bijbelreis"] = "beheer";
  if (cookie) headers.Cookie = cookie;
  const r = await behandelGemeente(new Request(`${ORIGIN}/api/g/sionkerk/${pad}`, { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env as never, "sionkerk", pad, nu);
  const zet = r.headers.get("Set-Cookie");
  if (zet) cookie = zet.split(";")[0];
  return { status: r.status, json: (await r.json().catch(() => null)) as Record<string, any> | null };
}

beforeEach(async () => {
  env = { GDB: createD1(["migrations-gemeente/0001_gemeente.sql", "migrations-gemeente/0002_verwerking.sql"]) as unknown as D1Database, HASH_SECRET: "test" };
  await env.GDB.prepare("UPDATE gm_kerk SET beheer_hash = ?1 WHERE slug = 'sionkerk'").bind(await maakSleutelHash(SLEUTEL)).run();
  cookie = "";
  nu = 1_796_000_000;
  expect((await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL })).status).toBe(200);
});

const KERNTEKST = { tekst: "De Heere is mijn Herder.", ref: "Psalmen 23:1" };
const basis = (thema: string) => ({ thema, kort: "Kort", kerntekst: KERNTEKST, woensdag: { thema: "Woensdag", vanaf: "2026-12-02T07:00:00+01:00", groepen: { kinderen: { kern: "Kern" } } } });

async function maakPreek(titel: string, inhoud: Record<string, unknown>, datum = "2026-11-29", dienst = "ochtend") {
  const p = await vraag("POST", "beheer/preek", { datum, dienst, titel, schrift: "Psalmen 23", bron: "x" });
  expect(p.status).toBe(200);
  const id = p.json!.id as number;
  expect((await vraag("PUT", `beheer/preek/${id}`, { inhoud })).status).toBe(200);
  return id;
}
const week = async () => (await vraag("GET", "beheer/week")).json!;
const alleen = (w: Record<string, any>, id: number) => (w.zondagen as any[]).flatMap((z) => z.preken).find((p) => p.id === id);

/** Een echte (kleine) illustratie met de twee snelle versies, zodat de technische controle slaagt. */
async function plaatMetVarianten(preekId: number, metVarianten = true): Promise<number> {
  // geldig JPEG-kop en -staart, ruim boven de minimale grootte
  const jpeg = new Uint8Array(2600).fill(0x55); jpeg[0] = 0xff; jpeg[1] = 0xd8; jpeg[2598] = 0xff; jpeg[2599] = 0xd9;
  const r = await env.GDB.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, titel, mime, beeld) VALUES ('sionkerk', ?1, ?2, 'prent', 'plaat', 'image/jpeg', ?3) RETURNING id").bind(preekId, "p" + Math.random(), jpeg).first<{ id: number }>();
  const id = r!.id;
  if (metVarianten) for (const b of [768, 1024]) await env.GDB.prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, titel, mime, beeld) VALUES ('sionkerk', ?1, ?2, 'variant', 'v', 'image/webp', ?3)").bind(preekId, `variant|${id}|${b}|webp`, new Uint8Array(900).fill(1)).run();
  return id;
}
const metPlaat = (thema: string, beeldId: number) => ({ ...basis(thema), groepen: { kinderen: { jong: { verhaal: [{ tekst: "Mozes liep met David.", plaat: { prompt: "A shepherd on a hill", beeld_id: beeldId } }] } } } });

describe("weekoverzicht: pure vergelijking", () => {
  it("herkent test- en QA-preken aan de titel", () => {
    expect(isTestPreek("TEST automatische uitwerking")).toBe(true);
    expect(isTestPreek("QA-middagpreek")).toBe(true);
    expect(isTestPreek("Proefpreek")).toBe(true);
    expect(isTestPreek("Proeft en ziet dat de Heere goed is")).toBe(false);
    expect(isTestPreek("Proef")).toBe(false);
    expect(isTestPreek("Het testament van Mozes")).toBe(false);
    expect(isTestPreek("Quaker en de Heere")).toBe(false);
    expect(isTestPreek("")).toBe(false);
  });

  it("een vervangen illustratie is geen tekstwijziging", () => {
    const a = metPlaat("Thema", 5), b = metPlaat("Thema", 9);
    expect(tekstDelen(a)).toEqual(tekstDelen(b));
    const v = verschil(b, a);
    expect(v.tekst).toEqual([]);
    expect(v.platen).toEqual([{ waar: "prentenboek 4–7 jaar, bladzijde 1", soort: "plaat", oud: 5, nieuw: 9 }]);
  });

  it("noemt alleen de onderdelen die echt veranderden", () => {
    const a = metPlaat("Thema", 5);
    const b = structuredClone(a) as any;
    b.groepen.kinderen.jong.verhaal[0].tekst = "Een andere zin.";
    b.woensdag.thema = "Nieuw woensdagthema";
    expect(verschil(b, a).tekst.sort()).toEqual(["Kinderen 4–7 (tekst)", "Woensdagmoment"].sort());
    expect(verschil(a, a)).toMatchObject({ nieuw: false, tekst: [], platen: [], voorlezen: false });
    expect(verschil(a, null).nieuw).toBe(true);
  });

  it("startpagina en downloads (06-12-2026): eigen onderdelen; een oudere uitwerking zonder deze velden blijft ongewijzigd", async () => {
    const { normaliseerInhoud } = await import("../worker/gemeente/inhoud");
    const a = normaliseerInhoud(metPlaat("Thema", 5)).inhoud as any;
    // Opnieuw opslaan zonder nieuwe velden voegt geen lege velden toe (geen loze ‘wijziging’).
    expect("terugblik" in a || "held" in a || "bijlagen" in a).toBe(false);
    expect(verschil(normaliseerInhoud(structuredClone(a)).inhoud, a).tekst).toEqual([]);
    const b = structuredClone(a);
    b.terugblik = "Vorige week ging het over de verwachting.";
    b.held = { prompt: "A road through the desert at dawn", alt: "Een weg door de woestijn.", beeld_id: 12 };
    b.bijlagen = [{ titel: "Preekschrijfkaart", voor: "jong", leeftijd: "4–8 jaar", naam: "k.pdf", mime: "application/pdf", grootte: 900, bijlage_id: 7 }];
    const v = verschil(normaliseerInhoud(b).inhoud, a);
    expect(v.tekst.sort()).toEqual(["Downloads", "Startpagina (terugblik, headerafbeelding)"].sort());
    expect(v.platen).toEqual([{ waar: "headerafbeelding", soort: "plaat", oud: null, nieuw: 12 }]);
  });

  it("signaleert een nieuw voorleesbestand", () => {
    const a: any = metPlaat("Thema", 5), b = structuredClone(a);
    a.groepen.kinderen.jong.verhaal[0].audio_id = 1; b.groepen.kinderen.jong.verhaal[0].audio_id = 2;
    expect(verschil(b, a).voorlezen).toBe(true);
  });
});

describe("foutpositieven in de inhoudscontrole", () => {
  it("vraagt niet dat iedere genoemde persoon op de plaat staat", () => {
    const w = controleerInhoud(structuredClone(metPlaat("Thema", 5)) as Record<string, unknown>);
    expect(w.join(" ")).not.toMatch(/storyboard/i);
    expect(w.join(" ")).not.toMatch(/noemt/i);
  });

  it("waarschuwt nog wel bij iets moderns in een Bijbels tafereel", () => {
    const i: any = metPlaat("Thema", 5);
    i.groepen.kinderen.jong.verhaal[0].plaat = { prompt: "A shepherd with a modern car and a phone", tijd: "bijbel", beeld_id: 5 };
    const w = controleerInhoud(i).join(" ");
    expect(w).toMatch(/modern|Bijbels tafereel/i);
  });
});

describe("navigatie: alleen echte, gepubliceerde diensten (beheerder en bezoeker)", () => {
  const dagen = (j: any) => j.preken.filter((p: any) => p.datum === "2026-11-29").map((p: any) => `${p.dienst}:${p.titel}`);

  it("toont geen concepten en geen test-/QA-preken, ook niet als beheerder; die blijven wel te openen via een directe link", async () => {
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const echt = await maakPreek("Psalm 23", basis("Herder"), "2026-11-29", "ochtend");
    const qa = await maakPreek("QA-middagpreek", basis("QA-thema"), "2026-11-29", "middag");
    await maakPreek("Nog een concept", basis("Concept"), "2026-11-29", "avond");
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [echt] })).json!.uitkomsten[0].ok).toBe(true);
    await env.GDB.prepare("UPDATE gm_preek SET status = 'gepubliceerd', gepubliceerd_inhoud = inhoud, gepubliceerd_op = ?1 WHERE id = ?2").bind(nu, qa).run(); // ook een gepubliceerde QA-preek mag niet verschijnen
    // beheerder
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["ochtend:Herder"]);
    expect((await vraag("GET", "preek/2026-11-29-middag")).status).toBe(200); // directe link voor het beheer
    // gewone bezoeker
    cookie = "";
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["ochtend:Herder"]);
    expect((await vraag("GET", "preek/2026-11-29-middag")).status).toBe(404);
    expect((await vraag("GET", "preek/2026-11-29-avond")).status).toBe(404);
    expect((await vraag("GET", "preek/2026-11-29-ochtend")).status).toBe(200);
  });

  it("toont twee echte diensten met de juiste aanduiding (ochtend, middag) en in de juiste volgorde", async () => {
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const m = await maakPreek("Middag", basis("Middagthema"), "2026-11-29", "middag");
    const o = await maakPreek("Ochtend", basis("Ochtendthema"), "2026-11-29", "ochtend");
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [m, o] })).json!.ok).toBe(true);
    for (const wie of ["beheerder", "bezoeker"]) {
      if (wie === "bezoeker") cookie = "";
      const j = (await vraag("GET", "start")).json!;
      expect(j.preken.map((p: any) => [p.dienst, p.slug]).sort()).toEqual([["middag", "2026-11-29-middag"], ["ochtend", "2026-11-29-ochtend"]]);
      expect(j.preken.every((p: any) => p.status === undefined && p.openbaar === undefined)).toBe(true);
    }
  });
});

describe("expliciete test-/QA-markering", () => {
  const dagen = (j: any) => j.preken.map((p: any) => p.slug);
  it("een gemarkeerde preek verdwijnt uit navigatie en weekoverzicht en wordt nooit gepubliceerd, ook niet met een gewone titel", async () => {
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const echt = await maakPreek("Psalm 23", basis("Herder"), "2026-11-29", "ochtend");
    const qa = await maakPreek("Gewone titel", basis("QA-inhoud"), "2026-11-29", "middag");
    expect((await vraag("POST", `beheer/preek/${qa}/test`, { aan: true })).json).toMatchObject({ ok: true, test: true });
    const w = await week();
    expect((w.zondagen as any[]).flatMap((z) => z.preken).map((p) => p.id)).toEqual([echt]);
    expect((w.test as any[]).map((p) => p.id)).toEqual([qa]);
    expect(w.klaar).toEqual([echt]);
    // gezamenlijk publiceren weigert de testpreek, de echte gaat door
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [echt, qa] });
    expect(r.json!.uitkomsten.map((u: any) => u.ok)).toEqual([true, false]);
    expect(r.json!.uitkomsten[1].melding).toMatch(/Test- of QA-preek/);
    // ook de handmatige route weigert
    await vraag("POST", `beheer/preek/${qa}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${qa}/status`, { status: "goedgekeurd" });
    expect((await vraag("POST", `beheer/preek/${qa}/status`, { status: "gepubliceerd" })).status).toBe(409);
    expect((await vraag("POST", `beheer/preek/${qa}/status`, { status: "ingepland", publiceer_op: nu + 99999 })).status).toBe(409);
    // zelfs als de preek toch gepubliceerd in de database staat (bijvoorbeeld van vóór de markering): niet in de navigatie
    await env.GDB.prepare("UPDATE gm_preek SET status = 'gepubliceerd', gepubliceerd_inhoud = inhoud, gepubliceerd_op = ?1 WHERE id = ?2").bind(nu, qa).run();
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["2026-11-29-ochtend"]);
    cookie = "";
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["2026-11-29-ochtend"]);
    expect((await vraag("GET", "preek/2026-11-29-middag")).status).toBe(404);
  });

  it("markering weghalen maakt de preek weer gewoon; een gepubliceerde preek markeren vraagt bevestiging", async () => {
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const id = await maakPreek("Psalm 23", basis("Herder"));
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.ok).toBe(true);
    const zonder = await vraag("POST", `beheer/preek/${id}/test`, { aan: true });
    expect(zonder.status).toBe(409);
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["2026-11-29-ochtend"]);
    expect((await vraag("POST", `beheer/preek/${id}/test`, { aan: true, bevestig: true })).status).toBe(200);
    expect(dagen((await vraag("GET", "start")).json!)).toEqual([]);
    expect((await vraag("POST", `beheer/preek/${id}/test`, { aan: false })).status).toBe(200);
    expect(dagen((await vraag("GET", "start")).json!)).toEqual(["2026-11-29-ochtend"]);
    expect((await vraag("GET", `beheer/preek/${id}`)).json!.preek.test).toBe(false);
  });
});

describe("gecombineerde publicatie: atomair en herstel bij een fout", () => {
  const stand = async (id: number) => await env.GDB.prepare("SELECT status, versie, gepubliceerd_inhoud AS gi, (SELECT COUNT(*) FROM gm_preek_versie WHERE preek_id = ?1) AS n FROM gm_preek WHERE id = ?1").bind(id).first<{ status: string; versie: number; gi: string | null; n: number }>();

  it("mislukt het wegschrijven, dan is er niets gewijzigd (alles of niets) en lukt een nieuwe poging", async () => {
    const a = await maakPreek("Een", basis("Eén"), "2026-11-29", "ochtend");
    const b = await maakPreek("Twee", basis("Twee"), "2026-11-29", "middag");
    const voorA = await stand(a), voorB = await stand(b);
    const echt = env.GDB.batch.bind(env.GDB);
    (env.GDB as any).batch = async () => { throw new Error("D1 onbereikbaar"); };
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [a, b] });
    expect(r.json!.uitkomsten.map((u: any) => [u.ok, u.melding])).toEqual([[false, expect.stringMatching(/niets gewijzigd/)], [false, expect.stringMatching(/niets gewijzigd/)]]);
    expect(await stand(a)).toEqual(voorA);
    expect(await stand(b)).toEqual(voorB);
    (env.GDB as any).batch = echt;
    const nogmaals = await vraag("POST", "beheer/week/publiceer", { ids: [a, b] });
    expect(nogmaals.json!.ok).toBe(true);
    expect((await stand(a))!.status).toBe("gepubliceerd");
  });

  it("een wijziging in een transactie die halverwege faalt laat ook de eerder gepubliceerde versie ongemoeid", async () => {
    const id = await maakPreek("Een", basis("Eén"));
    await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    await vraag("PUT", `beheer/preek/${id}`, { inhoud: basis("Twee") });
    const voor = await stand(id);
    const echt = env.GDB.batch.bind(env.GDB);
    // de laatste versieregel faalt: de hele transactie (ook de publicatie zelf) wordt teruggedraaid
    (env.GDB as any).batch = async (stmts: any[]) => { stmts[stmts.length - 1] = env.GDB.prepare("INSERT INTO gm_preek_versie (preek_id, versie, status, inhoud) VALUES (-1, 1, 'x', 'x')"); return echt(stmts); };
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    expect(r.json!.uitkomsten[0].ok).toBe(false);
    expect(await stand(id)).toEqual(voor);
    expect(JSON.parse(voor!.gi!).thema).toBe("Eén");
  });

  it("een preek die tussen beoordeling en wegschrijven is bewerkt wordt niet gepubliceerd; de andere wel", async () => {
    const a = await maakPreek("Een", basis("Eén"), "2026-11-29", "ochtend");
    const b = await maakPreek("Twee", basis("Twee"), "2026-11-29", "middag");
    const echt = env.GDB.batch.bind(env.GDB);
    (env.GDB as any).batch = async (stmts: any[]) => { await env.GDB.prepare("UPDATE gm_preek SET versie = versie + 1, gewijzigd = gewijzigd + 1 WHERE id = ?1").bind(a).run(); return echt(stmts); };
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [a, b] });
    (env.GDB as any).batch = echt;
    expect(r.json!.uitkomsten.map((u: any) => u.ok)).toEqual([false, true]);
    expect(r.json!.uitkomsten[0].melding).toMatch(/tussendoor aangepast/);
    expect((await stand(a))!.status).not.toBe("gepubliceerd");
    expect((await stand(a))!.gi).toBeNull();
    expect((await stand(b))!.status).toBe("gepubliceerd");
    // geen losse versieregels van de afgebroken preek
    expect((await env.GDB.prepare("SELECT COUNT(*) AS n FROM gm_preek_versie WHERE preek_id = ?1 AND notitie LIKE '%weekoverzicht%'").bind(a).first<{ n: number }>())!.n).toBe(0);
  });
});

describe("weekoverzicht: beheer in één handeling", () => {
  it("nieuwe preek: klaar zonder handmatig afvinken; één knop keurt goed en publiceert", async () => {
    const id = await maakPreek("Psalm 23", basis("Herder"));
    let w = await week();
    const p = alleen(w, id);
    expect(p).toMatchObject({ soort: "nieuw", fase: "klaar", klaar: true, zichtbaar: false });
    expect(p.aandacht.filter((a: any) => a.soort !== "let")).toEqual([]);
    expect(w.klaar).toEqual([id]);
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    expect(r.status).toBe(200);
    expect(r.json!.uitkomsten[0]).toMatchObject({ id, ok: true });
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    w = await week();
    expect(alleen(w, id)).toMatchObject({ soort: "ongewijzigd", fase: "gepubliceerd", zichtbaar: true, klaar: false });
    const hist = await env.GDB.prepare("SELECT status FROM gm_preek_versie WHERE preek_id = ?1 ORDER BY id").bind(id).all<{ status: string }>();
    expect(hist.results.map((x) => x.status)).toEqual(expect.arrayContaining(["gecontroleerd", "goedgekeurd", "gepubliceerd"]));
    expect(w.aandacht_nodig).toBe(0);
  });

  it("wijziging aan een gepubliceerde preek: alleen het gewijzigde onderdeel; de gepubliceerde versie blijft tot goedkeuring", async () => {
    const id = await maakPreek("Psalm 23", basis("Herder"));
    await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const nieuw = basis("Herder en schapen");
    expect((await vraag("PUT", `beheer/preek/${id}`, { inhoud: nieuw })).status).toBe(200);
    const p = alleen(await week(), id);
    expect(p).toMatchObject({ soort: "wijziging", fase: "wijziging", klaar: true, zichtbaar: true });
    expect(p.verschil.tekst).toEqual(["Thema, samenvatting en verbanden"]);
    expect(p.verschil.platen).toEqual([]);
    // bezoeker ziet nog de eerste versie
    const bezoeker = await env.GDB.prepare("SELECT json_extract(gepubliceerd_inhoud, '$.thema') AS t FROM gm_preek WHERE id = ?1").bind(id).first<{ t: string }>();
    expect(bezoeker!.t).toBe("Herder");
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.uitkomsten[0].ok).toBe(true);
    const na = await env.GDB.prepare("SELECT json_extract(gepubliceerd_inhoud, '$.thema') AS t FROM gm_preek WHERE id = ?1").bind(id).first<{ t: string }>();
    expect(na!.t).toBe("Herder en schapen");
    expect(alleen(await week(), id).soort).toBe("ongewijzigd");
  });

  it("alleen gewijzigde illustraties: vergelijken, één handeling, tekst en goedkeuring van de rest ongemoeid", async () => {
    const id = await maakPreek("Psalm 23", basis("Herder"));
    const oud = await plaatMetVarianten(id);
    expect((await vraag("PUT", `beheer/preek/${id}`, { inhoud: metPlaat("Herder", oud) })).status).toBe(200);
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.uitkomsten[0].ok).toBe(true);
    const nw = await plaatMetVarianten(id);
    expect((await vraag("PUT", `beheer/preek/${id}`, { inhoud: metPlaat("Herder", nw) })).status).toBe(200);
    const p = alleen(await week(), id);
    expect(p.soort).toBe("wijziging");
    expect(p.verschil.tekst).toEqual([]);
    expect(p.verschil.platen).toEqual([{ waar: "prentenboek 4–7 jaar, bladzijde 1", soort: "plaat", oud, nieuw: nw }]);
    expect(p.klaar).toBe(true);
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.uitkomsten[0].ok).toBe(true);
    const gep = await env.GDB.prepare("SELECT gepubliceerd_inhoud FROM gm_preek WHERE id = ?1").bind(id).first<{ gepubliceerd_inhoud: string }>();
    expect(JSON.parse(gep!.gepubliceerd_inhoud).groepen.kinderen.jong.verhaal[0].plaat.beeld_id).toBe(nw);
  });

  it("zonder snelle versies weigert publiceren; de pagina maakt ze eerst (dezelfde harde controle)", async () => {
    const id = await maakPreek("Psalm 23", basis("Herder"));
    const b = await plaatMetVarianten(id, false);
    await vraag("PUT", `beheer/preek/${id}`, { inhoud: metPlaat("Herder", b) });
    const p = alleen(await week(), id);
    expect(p.snelle_versies).toBe(2);
    expect(p.klaar).toBe(true); // geen blokkade voor Martijn: de pagina maakt de snelle versies zelf
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    expect(r.json!.uitkomsten[0].ok).toBe(false);
    expect(r.json!.uitkomsten[0].melding).toMatch(/snelle versies/i);
    const nog = await env.GDB.prepare("SELECT status FROM gm_preek WHERE id = ?1").bind(id).first<{ status: string }>();
    expect(nog!.status).not.toBe("gepubliceerd");
  });

  it("een ontbrekende of beschadigde illustratie blokkeert en staat bij de aandachtspunten", async () => {
    const id = await maakPreek("Psalm 23", basis("Herder"));
    await vraag("PUT", `beheer/preek/${id}`, { inhoud: metPlaat("Herder", 9999) });
    const p = alleen(await week(), id);
    expect(p.klaar).toBe(false);
    expect(p.aandacht.some((a: any) => a.soort === "fout" && /bestaat niet meer/.test(a.tekst))).toBe(true);
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.uitkomsten[0].ok).toBe(false);
  });

  it("publiceert meerdere gecontroleerde preken tegelijk en meldt per preek wat er gebeurde", async () => {
    const a = await maakPreek("Ochtend", basis("Eén"), "2026-11-29", "ochtend");
    const b = await maakPreek("Middag", basis("Twee"), "2026-11-29", "middag");
    const c = await maakPreek("Zonder uitwerking", {}, "2026-11-29", "avond");
    const r = await vraag("POST", "beheer/week/publiceer", { ids: [a, b, c] });
    const ok = Object.fromEntries((r.json!.uitkomsten as any[]).map((x) => [x.id, x.ok]));
    expect(ok).toEqual({ [a]: true, [b]: true, [c]: false });
    expect(r.json!.ok).toBe(false);
  });

  it("aandachtspunten vragen een bewuste keuze; geen aandachtspunten = geen vraag", async () => {
    const id = await maakPreek("Psalm 23", { ...basis("Herder"), kerntekst: { tekst: "Tekst", ref: "Nietbestaand 99:99" } });
    const p = alleen(await week(), id);
    expect(p.klaar).toBe(true);
    expect(p.met_aandacht).toBe(true);
    expect(p.aandacht.some((a: any) => a.soort === "let" && /Bijbelverwijzing/.test(a.tekst))).toBe(true);
    const zonder = await vraag("POST", "beheer/week/publiceer", { ids: [id] });
    expect(zonder.json!.uitkomsten[0].ok).toBe(false);
    const bewust = await vraag("POST", "beheer/week/publiceer", { ids: [id], bewust: true });
    expect(bewust.json!.uitkomsten[0].ok).toBe(true);
  });

  it("zet test- en QA-preken in een eigen overzicht, buiten tellingen en gezamenlijke publicatie", async () => {
    const echt = await maakPreek("Psalm 23", basis("Herder"));
    const qa = await maakPreek("QA-middagpreek", { thema: "Test" }, "2026-11-29", "middag");
    const w = await week();
    expect((w.zondagen as any[]).flatMap((z) => z.preken).map((p) => p.id)).toEqual([echt]);
    expect((w.test as any[]).map((p) => p.id)).toEqual([qa]);
    expect(w.klaar).toEqual([echt]);
  });

  it("toont verwerking en wat jouw beurt is; alleen echte aandachtspunten tellen", async () => {
    const id = await maakPreek("Opname", {});
    await env.GDB.prepare("INSERT INTO gm_verwerking (kerk, preek_id, status, stap, staat, gestart, bijgewerkt) VALUES ('sionkerk', ?1, 'bezig', 'platen', '{\"meldingen\":[],\"tijden\":{}}', ?2, ?2)").bind(id, nu).run();
    let w = await week();
    expect(alleen(w, id)).toMatchObject({ fase: "verwerken", klaar: false });
    expect(w.aandacht_nodig).toBe(0);
    await env.GDB.prepare("UPDATE gm_verwerking SET status = 'invoer', stap = 'uitwerking' WHERE preek_id = ?1").bind(id).run();
    w = await week();
    expect(alleen(w, id)).toMatchObject({ fase: "wacht" });
    expect(w.aandacht_nodig).toBe(1);
  });

  it("is alleen met sessie bereikbaar en publiceren vraagt de beheerkop", async () => {
    cookie = "";
    expect((await vraag("GET", "beheer/week")).status).toBe(401);
    expect((await vraag("POST", "beheer/week/publiceer", { ids: [1] })).status).toBe(401);
  });
});
