// Gemeenteomgeving (bijbelreis.nl/sionkerk): de belangrijkste risico's met echte SQL.
// Workflow en zichtbaarheid, beheer alleen met sessie, woensdagmoment pas op tijd, foto's zonder EXIF en pas na
// goedkeuring zichtbaar, verwijderen met code, AI-dagbudget.
import { describe, expect, it, beforeEach } from "vitest";
import { createD1 } from "./d1-shim";
import { behandelGemeente } from "../worker/gemeente/api";
import { maakSleutelHash } from "../worker/gemeente/basis";
import { schoonJpeg, heeftMetadata, beeldMaat } from "../worker/gemeente/beeld";
import { controleerVariant, heelBeeld, webpMaat } from "../worker/gemeente/platen";
import { reserveer, boek, BudgetOp, ACCOUNT_PLAFOND, schat } from "../worker/gemeente/ai";
import { normaliseerInhoud, controleerInhoud, geldigeVerwijzing, zuiverTaal } from "../worker/gemeente/inhoud";
import { OPDRACHT } from "../worker/gemeente/opdracht";

const ORIGIN = "https://bijbelreis.nl";
const SLEUTEL = "test-sleutel-van-voldoende-lengte";
type Env = { GDB: D1Database; HASH_SECRET: string; AI?: { run: (m: string, i: unknown) => Promise<unknown> } };
let env: Env;
let nu = 1_796_000_000; // eind november 2026
let cookie = "";

async function vraag(methode: string, pad: string, body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (pad.startsWith("beheer") && methode !== "GET" && !("X-Bijbelreis" in extra)) headers["X-Bijbelreis"] = "beheer";
  if (cookie) headers.Cookie = cookie;
  const r = await behandelGemeente(new Request(`${ORIGIN}/api/g/sionkerk/${pad}`, { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, "sionkerk", pad, nu);
  const zet = r.headers.get("Set-Cookie");
  if (zet) cookie = zet.split(";")[0];
  const type = r.headers.get("Content-Type") ?? "";
  return { status: r.status, json: type.includes("json") ? ((await r.json()) as Record<string, any>) : null, r };
}

function jpegMetExif(): Uint8Array {
  const seg = (m: number, inhoud: number[]) => [0xff, m, ((inhoud.length + 2) >> 8) & 255, (inhoud.length + 2) & 255, ...inhoud];
  const jfif = seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  const exif = seg(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, ...Array.from("GPS 52.03N 5.17E", (c) => c.charCodeAt(0)), ...new Array(40).fill(7)]);
  const dqt = seg(0xdb, [0, ...new Array(64).fill(1)]);
  const sof = seg(0xc0, [8, 0x01, 0x2c, 0x01, 0x90, 1, 1, 0x11, 0]); // 300 hoog, 400 breed
  const sos = seg(0xda, [1, 1, 0, 0, 0x3f, 0]);
  return new Uint8Array([0xff, 0xd8, ...jfif, ...exif, ...dqt, ...sof, ...sos, ...new Array(120).fill(0x55), 0xff, 0xd9]);
}
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

beforeEach(async () => {
  env = { GDB: createD1(["migrations-gemeente/0001_gemeente.sql", "migrations-gemeente/0002_verwerking.sql", "migrations-gemeente/0003_bezoek.sql"]) as unknown as D1Database, HASH_SECRET: "test" };
  await env.GDB.prepare("UPDATE gm_kerk SET beheer_hash = ?1 WHERE slug = 'sionkerk'").bind(await maakSleutelHash(SLEUTEL)).run();
  cookie = "";
  nu = 1_796_000_000;
});

async function inloggen() {
  const r = await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL });
  expect(r.status).toBe(200);
}
async function preekKlaar(inhoud: Record<string, unknown>) {
  const p = await vraag("POST", "beheer/preek", { datum: "2026-11-29", dienst: "ochtend", titel: "Proef", schrift: "2 Petrus 3:3-13", bron: "De predikant zei: God stelt Zijn toorn uit, maar Hij stelt die niet af." });
  expect(p.status).toBe(200);
  const id = p.json!.id as number;
  expect((await vraag("PUT", `beheer/preek/${id}`, { inhoud })).status).toBe(200);
  return id;
}

describe("gemeente: beheer en workflow", () => {
  it("is afgeschermd zolang de omgeving niet openbaar is", async () => {
    const r = await vraag("GET", "start");
    expect(r.json!.binnenkort).toBe(true);
    expect((await vraag("GET", "preek/2026-11-29-ochtend")).status).toBe(404);
  });

  it("weigert beheer zonder sessie, zonder kop of van een andere site", async () => {
    expect((await vraag("GET", "beheer/overzicht")).status).toBe(401);
    expect((await vraag("POST", "beheer/inloggen", { sleutel: "fout-fout-fout-fout" })).status).toBe(401);
    expect((await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL }, { "X-Bijbelreis": "" })).status).toBe(403);
    expect((await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL }, { Origin: "https://kwaadwillend.example" })).status).toBe(403);
    await inloggen();
    expect((await vraag("GET", "beheer/overzicht")).status).toBe(200);
  });

  it("volgt de workflow en toont pas na publicatie; wijziging wacht op goedkeuring", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "Versie één", kort: "Eerste", woensdag: { thema: "Woensdag", vanaf: "2026-12-02T07:00:00+01:00", groepen: { kinderen: { kern: "Kern" } } } });
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" })).status).toBe(409); // eerst controleren
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(409);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" })).status).toBe(200);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" })).status).toBe(200);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    await vraag("POST", "beheer/uitloggen");
    cookie = "";
    // bezoeker: zichtbaar, woensdag nog niet
    const start = await vraag("GET", "start");
    expect(start.json!.preken.map((p: { titel: string }) => p.titel)).toEqual(["Versie één"]);
    let p = await vraag("GET", "preek/2026-11-29-ochtend");
    expect(p.json!.preek.inhoud.woensdag.thema).toBeUndefined();
    expect(p.json!.preek.inhoud.woensdag.verschijnt).toBe("2026-12-02T07:00:00+01:00");
    nu = Math.floor(Date.parse("2026-12-02T06:01:00Z") / 1000);
    p = await vraag("GET", "preek/2026-11-29-ochtend");
    expect(p.json!.preek.inhoud.woensdag.thema).toBe("Woensdag");
    // wijziging door beheerder: status terug naar gecontroleerd, bezoeker ziet nog versie één
    await inloggen();
    const w = await vraag("PUT", `beheer/preek/${id}`, { inhoud: { thema: "Versie twee" } });
    expect(w.json!.status).toBe("gecontroleerd");
    cookie = "";
    p = await vraag("GET", "preek/2026-11-29-ochtend");
    expect(p.json!.preek.titel).toBe("Versie één");
    // intrekken
    await inloggen();
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "ingetrokken" })).status).toBe(200);
    cookie = "";
    expect((await vraag("GET", "preek/2026-11-29-ochtend")).status).toBe(404);
  });

  it("plant in en herstelt een eerdere versie", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "A" });
    await vraag("PUT", `beheer/preek/${id}`, { inhoud: { thema: "B" } });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "ingepland", publiceer_op: nu + 3600 })).status).toBe(200);
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const anon = async () => { const c = cookie; cookie = ""; const r = await vraag("GET", "preek/2026-11-29-ochtend"); cookie = c; return r.status; };
    expect(await anon()).toBe(404);
    nu += 3601;
    expect(await anon()).toBe(200);
    const herstel = await vraag("POST", `beheer/preek/${id}/herstel`, { versie: 2 });
    expect(herstel.status).toBe(200);
    const d = await vraag("GET", `beheer/preek/${id}`);
    expect(d.json!.preek.inhoud.thema).toBe("A");
    expect(d.json!.preek.status).toBe("gecontroleerd");
  });
});

describe("gemeente: inhoud", () => {
  it("taalregel: geen ‘etappe’ in gegenereerde tekst; opdracht noemt de regel", () => {
    expect(OPDRACHT).toMatch(/NOOIT het woord ‘etappe’/);
    const inhoud: Record<string, unknown> = { kort: "Elke zondag is een etappe.", groepen: { tieners: { vragen: [{ vraag: "Welke etappes?", antwoord: "Etappe na etappe." }] } } };
    expect(controleerInhoud(structuredClone(inhoud)).some((w) => w.includes("bewust niet gebruiken"))).toBe(true);
    const meld = zuiverTaal(inhoud);
    expect(meld.length).toBe(1);
    expect(JSON.stringify(inhoud)).not.toMatch(/etappe/i);
    expect((inhoud as any).kort).toBe("Elke zondag is een stap.");
    expect((inhoud as any).groepen.tieners.vragen[0].antwoord).toBe("Stap na stap.");
    expect(zuiverTaal({ kort: "Gewone tekst" })).toEqual([]);
  });

  it("taalregel: altijd ‘Heere’, nooit ‘Here’, behalve in de Engelse opdrachten aan het beeldmodel", () => {
    const inhoud: Record<string, any> = { gebed: "Here, dank U. Here Jezus, kom.", groepen: { kinderen: { jong: { tekenstijl: "Here is the family", verhaal: [{ tekst: "Zij bidden: Here, help ons.", plaat: { prompt: "Here we see a river", beschrijving: "Een rivier" } }] } } } };
    const meld = zuiverTaal(inhoud);
    expect(meld).toEqual(["Taal: 3 keer ‘Here’ vervangen door ‘Heere’."]);
    expect(inhoud.gebed).toBe("Heere, dank U. Heere Jezus, kom.");
    expect(inhoud.groepen.kinderen.jong.verhaal[0].tekst).toBe("Zij bidden: Heere, help ons.");
    expect(inhoud.groepen.kinderen.jong.verhaal[0].plaat.prompt).toBe("Here we see a river");
    expect(inhoud.groepen.kinderen.jong.tekenstijl).toBe("Here is the family");
    expect(zuiverTaal({ kort: "De Heere is goed. Hier is het." })).toEqual([]);
    // Handmatig ingevoerd: het beheer waarschuwt.
    expect(controleerInhoud({ gebed: "Here, wij danken U." }).some((x) => x.includes("Schrijf altijd ‘Heere’"))).toBe(true);
    expect(controleerInhoud({ gebed: "Heere, wij danken U.", plaat: { prompt: "Here we go" } }).some((x) => x.includes("‘Here’"))).toBe(false);
  });

  it("normaliseert, weigert ongeldige activiteiten en signaleert toeschrijving", () => {
    const n = normaliseerInhoud({
      thema: "T", onbekend: "weg", uitspraken: [{ tekst: "Dit heeft niemand gezegd hoor", herkomst: "predikant" }],
      groepen: { kinderen: { jong: { activiteiten: [{ type: "woordzoeker", titel: "W", woorden: ["ab", "advent", "geduld", "belofte", "noach"] }, { type: "quiz", titel: "Q", vragen: [{ vraag: "?", opties: ["a"], goed: 3 }] }, { type: "script" }] } } },
    });
    expect((n.inhoud as Record<string, unknown>).onbekend).toBeUndefined();
    const acts = (n.inhoud as any).groepen.kinderen.jong.activiteiten;
    expect(acts).toHaveLength(1);
    expect(acts[0].woorden).toEqual(["ADVENT", "GEDULD", "BELOFTE", "NOACH"]);
    expect(n.fouten.length).toBe(2);
    const w = controleerInhoud(n.inhoud, "De predikant sprak over geduld.");
    expect(w.some((x) => x.includes("niet in de bron teruggevonden"))).toBe(true);
    expect(geldigeVerwijzing("2 Petrus 3:3-13")).toBe(true);
    expect(geldigeVerwijzing("Openbaring 21")).toBe(true);
    expect(geldigeVerwijzing("Petrus 3")).toBe(false);
  });

  it("lichtbeeld en gezinsmoment: geldige fasen blijven, ongeldige vallen weg", () => {
    const n = normaliseerInhoud({
      lichtbeeld: { titel: "Licht", intro: "i", stappen: [
        { fase: "donker", kop: "Donker", tekst: "t", jong: "j", ref: "Jesaja 63:15" },
        { fase: "onzin", kop: "X", tekst: "weg" },
        { fase: "wederkomst", kop: "Kom", tekst: "t", ref: "Openbaring 22:20" },
      ], slot: "s" },
      gezinsmoment: { titel: "Licht door een kier", duur: "5–10 minuten", stappen: ["a", "b"], vraag_jong: "?", doen: "d", gebed: "g" },
    });
    const lb = (n.inhoud as any).lichtbeeld;
    expect(lb.stappen.map((s: any) => s.fase)).toEqual(["donker", "wederkomst"]);
    expect(lb.slot).toBe("s");
    expect((n.inhoud as any).gezinsmoment.stappen).toEqual(["a", "b"]);
    const leeg = normaliseerInhoud({ lichtbeeld: { stappen: [{ fase: "donker", kop: "a", tekst: "b" }] }, gezinsmoment: { titel: "" } });
    expect((leeg.inhoud as any).lichtbeeld).toBeUndefined();
    expect((leeg.inhoud as any).gezinsmoment).toBeUndefined();
  });
});

describe("gemeente: prikbord", () => {
  it("haalt EXIF weg, toont pas na goedkeuring en verwijdert met code", async () => {
    const ruw = jpegMetExif();
    expect(heeftMetadata(ruw)).toBe(true);
    const s = schoonJpeg(ruw);
    expect(s.ok).toBe(true);
    if (s.ok) {
      expect(heeftMetadata(s.bytes)).toBe(false);
      expect([s.breedte, s.hoogte]).toEqual([400, 300]);
      expect(Buffer.from(s.bytes).includes(Buffer.from("GPS"))).toBe(false);
    }
    expect(schoonJpeg(new Uint8Array(500).fill(1)).ok).toBe(false);

    await inloggen();
    await vraag("PUT", "beheer/instellingen", { openbaar: true, prikbord_open: true });
    cookie = "";
    expect((await vraag("POST", "inzending", { beeld: b64(ruw) })).status).toBe(422); // zonder bevestiging
    const inz = await vraag("POST", "inzending", { beeld: b64(ruw), bevestigd: true });
    expect(inz.status).toBe(200);
    const { id, code } = inz.json!;
    expect((await vraag("GET", "prikbord")).json!.tekeningen).toHaveLength(0);
    expect((await vraag("GET", `prikbord/${id}.jpg`)).status).toBe(404);
    const opgeslagen = await env.GDB.prepare("SELECT beeld FROM gm_inzending WHERE id = ?1").bind(id).first<{ beeld: ArrayBuffer }>();
    expect(heeftMetadata(new Uint8Array(opgeslagen!.beeld))).toBe(false);
    await inloggen();
    expect((await vraag("POST", `beheer/inzending/${id}`, { actie: "goedkeuren" })).status).toBe(200);
    cookie = "";
    expect((await vraag("GET", "prikbord")).json!.tekeningen).toHaveLength(1);
    expect((await vraag("GET", `prikbord/${id}.jpg`)).status).toBe(200);
    // melden haalt hem direct weg
    await vraag("POST", "inzending/meld", { id });
    expect((await vraag("GET", "prikbord")).json!.tekeningen).toHaveLength(0);
    expect((await vraag("POST", "inzending/verwijder", { id, code: "verkeerde-code" })).status).toBe(404);
    expect((await vraag("POST", "inzending/verwijder", { id, code })).status).toBe(200);
    expect(await env.GDB.prepare("SELECT COUNT(*) AS n FROM gm_inzending").first<{ n: number }>()).toEqual({ n: 0 });
  });

  it("afwijzen wist het beeld meteen", async () => {
    await inloggen();
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const inz = await vraag("POST", "inzending", { beeld: b64(jpegMetExif()), bevestigd: true });
    await vraag("POST", `beheer/inzending/${inz.json!.id}`, { actie: "afwijzen" });
    const r = await env.GDB.prepare("SELECT status, beeld FROM gm_inzending WHERE id = ?1").bind(inz.json!.id).first<{ status: string; beeld: unknown }>();
    expect(r).toEqual({ status: "afgewezen", beeld: null });
  });
});

describe("gemeente: AI-dagbudget", () => {
  it("weigert boven het budget van de kerk en boven het accountplafond", async () => {
    await reserveer(env.GDB, "sionkerk", 1000, 900, nu);
    await boek(env.GDB, "sionkerk", "generatie", "m", 900, true, "", nu);
    await expect(reserveer(env.GDB, "sionkerk", 1000, 200, nu)).rejects.toBeInstanceOf(BudgetOp);
    // Accountplafond (besluit 01-12-2026: voorlopig 10.000, het gratis deel): alle kerken samen.
    await boek(env.GDB, "andere", "generatie", "m", ACCOUNT_PLAFOND - 1000, true, "", nu);
    await expect(reserveer(env.GDB, "derde", 10000, 200, nu)).rejects.toBeInstanceOf(BudgetOp);
    expect(ACCOUNT_PLAFOND).toBe(9500); // intern, onder de harde grens van 10.000 (besluit 01-12)
  });

  it("schat een tekening nooit lager dan Cloudflare rekent (meting per aanroep 01-12-2026)", () => {
    // Gemeten: 104,2 zonder referentie, 107,9 met één, 111,7 met twee; ook bij een klein beeld (496×368).
    const gemeten: [number, number, number, number][] = [[1024, 768, 0, 104.2], [1024, 768, 1, 107.9], [1024, 768, 2, 111.7], [496, 368, 0, 104.2], [864, 1088, 0, 104.2]];
    for (const [w, h, r, echt] of gemeten) {
      const s = schat.prent(w, h, r);
      expect(s, `${w}×${h} +${r}`).toBeGreaterThanOrEqual(echt);
      expect(s, `${w}×${h} +${r}`).toBeLessThan(echt * 1.15); // niet nodeloos ruim: het gratis deel moet benut worden
    }
  });

  it("reserveert in één stap: gelijktijdige aanroepen overschrijden samen het budget niet; de reservering telt meteen mee", async () => {
    // 20 gelijktijdige aanroepen van 100 neurons tegen een budget van 1.000: precies 10 mogen.
    const uitkomst = await Promise.allSettled(Array.from({ length: 20 }, () => reserveer(env.GDB, "sionkerk", 1000, 100, nu, "prent", "m")));
    expect(uitkomst.filter((u) => u.status === "fulfilled")).toHaveLength(10);
    expect(uitkomst.filter((u) => u.status === "rejected" && (u as PromiseRejectedResult).reason instanceof BudgetOp)).toHaveLength(10);
    const som = await env.GDB.prepare("SELECT SUM(neurons) AS n, COUNT(*) AS c FROM gm_ai_log WHERE kerk = 'sionkerk'").first<{ n: number; c: number }>();
    expect([som!.n, som!.c]).toEqual([1000, 10]);
    // boek() werkt de reservering bij in plaats van een tweede regel te maken.
    const id = (uitkomst[0] as PromiseFulfilledResult<number>).value;
    await boek(env.GDB, "sionkerk", "prent", "m", 80, true, "klaar", nu, 0, id);
    const na = await env.GDB.prepare("SELECT SUM(neurons) AS n, COUNT(*) AS c FROM gm_ai_log WHERE kerk = 'sionkerk'").first<{ n: number; c: number }>();
    expect([na!.n, na!.c]).toEqual([980, 10]);
  });

  it("kleurplaat met AI staat standaard uit", async () => {
    await inloggen();
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    expect((await vraag("POST", "kleurplaat/maak", { woorden: ["licht"] })).status).toBe(403);
  });
});

describe("gemeente: Bijbelcitaten van een taalmodel", () => {
  it("vervangt een afwijkend geverifieerd vers en haalt onbekende citaten en aanvulopdrachten weg", async () => {
    await inloggen();
    const p = await vraag("POST", "beheer/preek", { datum: "2026-11-29", dienst: "ochtend", bron: "x".repeat(10) });
    const ai = {
      thema: "T",
      kerntekst: { ref: "2 Petrus 3:13", tekst: "Maar wij, naar haar belofte, verwachten nieuwe hemelen en een nieuwe aarde, waarin gerechtigheid woont." },
      groepen: { kinderen: { oud: { onthoudtekst: { ref: "1 Johannes 1:9", tekst: "Verzonnen tekst." }, activiteiten: [{ type: "aanvullen", titel: "A", ref: "2 Petrus 3:13", tekst: "Maar wij [verwachten], naar Zijn belofte" }] } } },
      woensdag: { thema: "W", groepen: { kinderen: { kern: "k", tekst: { ref: "Efeze 4:25", tekst: "Fout" } } } },
    };
    const r = await vraag("POST", `beheer/preek/${p.json!.id}/importeer`, { json: JSON.stringify(ai) });
    expect(r.status).toBe(200);
    expect(r.json!.waarschuwingen.join(" ")).toMatch(/vervangen door de geverifieerde tekst/);
    const d = (await vraag("GET", `beheer/preek/${p.json!.id}`)).json!.preek.inhoud;
    expect(d.kerntekst.tekst).toBe("Maar wij verwachten, overeenkomstig Zijn belofte, nieuwe hemelen en een nieuwe aarde, waar gerechtigheid woont.");
    expect(d.groepen.kinderen.oud.onthoudtekst.tekst).toBe("");
    expect(d.groepen.kinderen.oud.activiteiten).toHaveLength(0);
    expect(d.woensdag.groepen.kinderen.tekst.tekst).toMatch(/^Leg daarom de leugen af/);
    expect(d.woensdag.vanaf).toBe("2026-12-02T07:00:00+01:00");
  });
});

describe("gemeente: voorvertoningscode", () => {
  it("geeft leestoegang tot de voorvertoning zonder beheerrechten; intrekken werkt", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "Concept-thema" });
    const c = await vraag("POST", "beheer/voorbeeldcode", {});
    expect(c.status).toBe(200);
    const code = c.json!.code as string;
    expect(code.length).toBeGreaterThanOrEqual(12);
    const overzicht = (await vraag("GET", "beheer/overzicht")).json!;
    expect(overzicht.instellingen.voorbeeld_hash).toBeUndefined();
    cookie = "";
    expect((await vraag("GET", "start")).json!.binnenkort).toBe(true);
    const s = await vraag("GET", "start", undefined, { "X-Voorbeeld": code });
    expect(s.json!.voorbeeld).toBe(true);
    expect(s.json!.beheerder).toBe(false);
    expect((await vraag("GET", "preek/2026-11-29-ochtend", undefined, { "X-Voorbeeld": code })).json!.preek.titel).toBe("Concept-thema");
    expect((await vraag("GET", "start", undefined, { "X-Voorbeeld": "verkeerdeverkeerde" })).json!.binnenkort).toBe(true);
    expect((await vraag("GET", "beheer/overzicht", undefined, { "X-Voorbeeld": code })).status).toBe(401);
    void id;
    await inloggen();
    await vraag("POST", "beheer/voorbeeldcode", { intrekken: true });
    cookie = "";
    expect((await vraag("GET", "start", undefined, { "X-Voorbeeld": code })).json!.binnenkort).toBe(true);
  });
});

describe("prentenboek: platen per bladzijde, kiezen en ingesproken tekst (kwaliteitsronde 29-11-2026)", () => {
  it("tekent een kandidaat via FLUX.2 klein (multipart, binnen het budget), kiest hem en toont hem pas daarna openbaar", async () => {
    const opdrachten: string[] = [];
    env.AI = {
      run: async (model: string, input: any) => {
        expect(model).toBe("@cf/black-forest-labs/flux-2-klein-4b");
        const tekst = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        opdrachten.push(String(tekst.get("prompt")));
        return { image: b64(jpegMetExif()) };
      },
    };
    await inloggen();
    const blad = { tekst: "Het is advent.", beeld: "kaars", plaat: { beschrijving: "Een gezin aan tafel", prompt: "A family at a table with an advent wreath", referentie: false } };
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", verhaal: [blad] } } } });
    const t = await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "jong", n: 0 });
    expect(t.status).toBe(200);
    expect(opdrachten[0]).toMatch(/advent wreath/);
    expect(opdrachten[0]).toMatch(/no text, no letters/i);
    expect(opdrachten[0]).toMatch(/Do not show God, Jesus Christ or angels/);
    // Kandidaat: alleen voor de beheerder zichtbaar.
    const beeldId = t.json!.id as number;
    const bewaard = cookie; cookie = "";
    expect((await vraag("GET", `kleurplaat/${beeldId}.jpg`)).status).toBe(404);
    cookie = bewaard;
    const k = await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", n: 0, id: beeldId });
    expect(k.status).toBe(200);
    const p = await vraag("GET", `beheer/preek/${id}`);
    expect(p.json!.preek.inhoud.groepen.kinderen.jong.verhaal[0].plaat.beeld_id).toBe(beeldId);
    // Een plaat van een andere preek kan niet gekozen worden.
    expect((await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", n: 0, id: 99999 })).status).toBe(422);
  });

  it("voorbeeldplaat per personage tekenen en kiezen in het beheer; Johannes de Doper met zijn vaste uiterlijk", async () => {
    const opdrachten: string[] = [];
    env.AI = {
      run: async (_m: string, input: any) => {
        const tekst = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        opdrachten.push(String(tekst.get("prompt")));
        return { image: b64(jpegMetExif()) };
      },
    };
    await inloggen();
    const stijl = "John: John the Baptist, a man with long wavy hair; Young disciple: a young man in a blue robe";
    const blad = { tekst: "Johannes zit in de gevangenis.", beeld: "kaars", plaat: { prompt: "John sits in a stone prison room, Young disciple stands in the doorway", referentie: true } };
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", tekenstijl: stijl, verhaal: [blad] } } } });
    const t = await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "jong", referentie: true, naam: "John" });
    expect(t.status).toBe(200);
    expect(opdrachten[0]).toContain("exactly one person");
    expect(opdrachten[0]).toContain("camel hair");
    expect(opdrachten[0]).not.toContain("long wavy hair");
    expect((await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", referentie: true, naam: "Petrus", id: t.json!.id })).status).toBe(422);
    expect((await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", referentie: true, naam: "John", id: t.json!.id })).status).toBe(200);
    const kind = (await vraag("GET", `beheer/preek/${id}`)).json!.preek.inhoud.groepen.kinderen.jong;
    expect(kind.referenties).toEqual({ John: t.json!.id });
  });

  it("drie vaste personages op één plaat: de eigen voorbeelden van de eerste twee, nooit de oude gezamenlijke plaat (02-12-2026)", async () => {
    const aanroepen: { prompt: string; beelden: number }[] = [];
    env.AI = {
      run: async (_m: string, input: any) => {
        const f = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        aanroepen.push({ prompt: String(f.get("prompt")), beelden: [...f.keys()].filter((k) => k.startsWith("input_image_")).length });
        return { image: b64(jpegMetExif()) };
      },
    };
    await inloggen();
    const stijl = "John: John the Baptist; Young disciple: a young man in a blue robe; Elder disciple: an old man in a green robe";
    const blad = { tekst: "De vrienden vertellen het aan Johannes.", beeld: "kaars", plaat: { prompt: "John sits on a bench; Young disciple and Elder disciple sit beside him", referentie: true } };
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", tekenstijl: stijl, verhaal: [blad] } } } });
    const ref = async (naam?: string) => (await vraag("POST", `beheer/preek/${id}/plaat`, naam ? { niveau: "jong", referentie: true, naam } : { niveau: "jong", referentie: true })).json!.id as number;
    const oud = await ref();
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", referentie: true, id: oud }); // oude gezamenlijke plaat
    for (const naam of ["John", "Young disciple", "Elder disciple"]) await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", referentie: true, naam, id: await ref(naam) });
    aanroepen.length = 0;
    expect((await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "jong", n: 0 })).status).toBe(200);
    expect(aanroepen[0].beelden).toBe(2);
    expect(aanroepen[0].prompt).toContain("Draw John exactly like the person in reference image 0");
    expect(aanroepen[0].prompt).toContain("Draw Young disciple exactly like the person in reference image 1");
    expect(aanroepen[0].prompt).toContain("Also Elder disciple:");
    expect(aanroepen[0].prompt).not.toContain("John the Baptist:");
  });

  // ---- illustraties: beschikbaarheid, snelle versies en de controle vóór publicatie (30-11-2026) ----
  // Nagebootste bestanden met echte koppen: een JPEG van 1024 × 768 en WebP's (VP8X) in een opgegeven maat.
  const jpeg = (breedte: number, hoogte: number, vulling = 2400): Uint8Array => {
    const seg = (m: number, inhoud: number[]) => [0xff, m, ((inhoud.length + 2) >> 8) & 255, (inhoud.length + 2) & 255, ...inhoud];
    return new Uint8Array([0xff, 0xd8, ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), ...seg(0xdb, [0, ...new Array(64).fill(1)]),
      ...seg(0xc0, [8, hoogte >> 8, hoogte & 255, breedte >> 8, breedte & 255, 1, 1, 0x11, 0]), ...seg(0xda, [1, 1, 0, 0, 0x3f, 0]), ...new Array(vulling).fill(0x55), 0xff, 0xd9]);
  };
  const webp = (breedte: number, hoogte: number, vulling = 700): Uint8Array => {
    const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >> (8 * i)) & 255);
    const t = (x: string) => Array.from(x, (c) => c.charCodeAt(0));
    const inhoud = [...t("WEBP"), ...t("VP8X"), ...le(10, 4), 0, 0, 0, 0, ...le(breedte - 1, 3), ...le(hoogte - 1, 3), ...t("VP8 "), ...le(vulling, 4), ...new Array(vulling).fill(7)];
    return new Uint8Array([...t("RIFF"), ...le(inhoud.length, 4), ...inhoud]);
  };
  const data = (b: Uint8Array, mime: string) => `data:${mime};base64,` + b64(b);
  const zonder = async <T,>(f: () => Promise<T>) => { const c = cookie; cookie = ""; try { return await f(); } finally { cookie = c; } };

  it("bestandscontrole: WebP-maten, afgekapte bestanden en verkeerde verhoudingen worden herkend", () => {
    expect(webpMaat(webp(768, 576))).toEqual({ breedte: 768, hoogte: 576 });
    expect(webpMaat(webp(768, 576).subarray(0, 300))).toBeNull(); // afgekapt: de lengte past niet meer bij de kop
    expect(heelBeeld(jpeg(1024, 768))).toBe(true);
    expect(heelBeeld(jpeg(1024, 768).subarray(0, 900))).toBe(false);
    const orig = { breedte: 1024, hoogte: 768 };
    expect(controleerVariant(webp(768, 576), 768, orig)).toMatchObject({ ok: true, formaat: "webp", mime: "image/webp" });
    expect(controleerVariant(jpeg(1024, 768), 1024, orig)).toMatchObject({ ok: true, formaat: "jpeg" });
    expect(controleerVariant(webp(700, 525), 768, orig).ok).toBe(false); // verkeerde breedte
    expect(controleerVariant(webp(768, 500), 768, orig).ok).toBe(false); // andere verhouding
    expect(controleerVariant(webp(768, 576).subarray(0, 600), 768, orig).ok).toBe(false); // onvolledig
    expect(controleerVariant(webp(320, 240), 320, orig).ok).toBe(false); // breedte die niet gebruikt wordt
    expect(controleerVariant(webp(768, 576, 500_000), 768, orig).ok).toBe(false); // te groot
  });

  it("illustraties volgen de preek: afgeschermd in concept, publiceren pas met snelle versies, daarna openbaar zonder aparte zichtbaarheid", async () => {
    env.AI = { run: async () => ({ image: b64(jpeg(1024, 768)) }) };
    await inloggen();
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const blad = (t: string) => ({ tekst: t, beeld: "kaars", plaat: { beschrijving: "Een gezin aan tafel", prompt: "A family at a table" } });
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", verhaal: [blad("Eén."), blad("Twee.")] } } } });
    const teken = async (n: number) => (await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "jong", n })).json!.id as number;
    const a = await teken(0), b = await teken(1), kandidaat = await teken(1);
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", n: 0, id: a });
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", n: 1, id: b });
    // Concept: ook een gekozen plaat is voor bezoekers afgeschermd; het beheer ziet hem wel (zonder openbare cache).
    expect((await zonder(() => vraag("GET", `kleurplaat/${a}.jpg`))).status).toBe(404);
    const eigen = await vraag("GET", `kleurplaat/${a}.jpg`);
    expect(eigen.status).toBe(200);
    expect(eigen.r.headers.get("Cache-Control")).toBe("private, no-store");
    // Publiceren kan niet zolang de snelle versies ontbreken; de API zegt precies welke.
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    const geweigerd = await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" });
    expect(geweigerd.status).toBe(409);
    expect(geweigerd.json!.platen.ontbreekt).toEqual([{ id: a, breedte: 768, soort: "plaat" }, { id: a, breedte: 1024, soort: "plaat" }, { id: b, breedte: 768, soort: "plaat" }, { id: b, breedte: 1024, soort: "plaat" }]);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "ingepland", publiceer_op: nu + 3600 })).status).toBe(409);
    // Varianten aanleveren: alleen heel, in de juiste maat, van een gebruikte illustratie en alleen door het beheer.
    const stuur = (bron: number, breedte: number, beeld: Uint8Array, mime = "image/webp") => vraag("POST", `beheer/preek/${id}/variant`, { id: bron, breedte, beeld: data(beeld, mime) });
    expect((await stuur(a, 768, webp(700, 525))).status).toBe(422);
    expect((await stuur(a, 768, webp(768, 576).subarray(0, 600))).status).toBe(422);
    expect((await stuur(kandidaat, 768, webp(768, 576))).status).toBe(422); // niet gekozen: geen variant nodig
    expect((await stuur(a, 320, webp(320, 240))).status).toBe(422);
    expect((await zonder(() => stuur(a, 768, webp(768, 576)))).status).toBe(401);
    const versie = (await vraag("GET", `beheer/preek/${id}`)).json!.preek.versie;
    const v768 = (await stuur(a, 768, webp(768, 576))).json!;
    expect(v768).toMatchObject({ ok: true, formaat: "webp", breedte: 768, hoogte: 576 });
    await stuur(a, 1024, webp(1024, 768));
    await stuur(b, 768, jpeg(768, 576), "image/jpeg"); // een browser die geen WebP kan maken (Safari) levert JPEG
    await stuur(b, 1024, jpeg(1024, 768), "image/jpeg");
    // Een variant is geen inhoudswijziging: geen nieuwe versie en geen nieuwe goedkeuring.
    const na = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect(na.versie).toBe(versie);
    expect(na.status).toBe("goedgekeurd");
    const lijst = (await vraag("GET", `beheer/preek/${id}/platen`)).json!;
    expect(lijst.controle).toMatchObject({ problemen: [], ontbreekt: [], aantal: 2 });
    expect(lijst.varianten[a].map((x: { b: number; f: string }) => `${x.b}${x.f}`)).toEqual(["768webp", "1024webp"]);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);
    // Gepubliceerd: origineel en varianten zijn openbaar, met een cache van een jaar (het adres is versiegebonden).
    const pub = await zonder(() => vraag("GET", `kleurplaat/${a}.jpg`));
    expect(pub.status).toBe(200);
    expect(pub.r.headers.get("Cache-Control")).toBe("public, max-age=31536000, s-maxage=604800, immutable");
    expect(pub.r.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const snel = await zonder(() => vraag("GET", `kleurplaat/${v768.id}.webp`));
    expect(snel.status).toBe(200);
    expect(snel.r.headers.get("Content-Type")).toBe("image/webp");
    expect(Number(snel.r.headers.get("Content-Length"))).toBe(webp(768, 576).length);
    expect(new Uint8Array(await snel.r.arrayBuffer()).length).toBe(webp(768, 576).length);
    expect((await zonder(() => vraag("GET", `kleurplaat/${kandidaat}.jpg`))).status).toBe(404); // kandidaat blijft afgeschermd
    const preek = (await zonder(() => vraag("GET", "preek/2026-11-29-ochtend"))).json!.preek;
    expect(Object.keys(preek.beelden).sort()).toEqual([String(a), String(b)].sort());
    expect(preek.beelden[a]).toEqual([{ id: v768.id, b: 768, f: "webp", g: webp(768, 576).length }, expect.objectContaining({ b: 1024, f: "webp" })]);
    // Geen aparte zichtbaarheid: een illustratie van een preek is niet los te verbergen of te verwijderen.
    expect((await vraag("POST", `beheer/kleurplaat/${a}`, { actie: "verbergen" })).status).toBe(409);
    expect((await vraag("POST", `beheer/kleurplaat/${a}`, { actie: "verwijderen" })).status).toBe(409);
    expect((await zonder(() => vraag("GET", `kleurplaat/${a}.jpg`))).status).toBe(200);
    expect((await vraag("GET", "beheer/kleurplaten")).json!.kleurplaten).toEqual([]);
    // Vervangen: de nieuwe plaat komt met de nieuwe publicatie; tot dan blijft de vorige staan.
    const nieuw = await teken(0);
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "jong", n: 0, id: nieuw });
    expect((await zonder(() => vraag("GET", `kleurplaat/${nieuw}.jpg`))).status).toBe(404);
    expect((await zonder(() => vraag("GET", `kleurplaat/${a}.jpg`))).status).toBe(200);
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(409); // de nieuwe plaat mist nog snelle versies
    const n768 = (await stuur(nieuw, 768, webp(768, 576))).json!.id as number;
    await stuur(nieuw, 1024, webp(1024, 768));
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);
    expect((await zonder(() => vraag("GET", `kleurplaat/${n768}.webp`))).status).toBe(200); // direct beschikbaar, op een nieuw adres
    expect((await zonder(() => vraag("GET", `kleurplaat/${a}.jpg`))).status).toBe(404); // de vervangen plaat is niet meer openbaar
    expect((await zonder(() => vraag("GET", `kleurplaat/${v768.id}.webp`))).status).toBe(404); // en haar snelle versies zijn opgeruimd
    expect((await zonder(() => vraag("GET", "preek/2026-11-29-ochtend"))).json!.preek.beelden[nieuw]).toHaveLength(2);
    // Intrekken: alles weer afgeschermd.
    await vraag("POST", `beheer/preek/${id}/status`, { status: "ingetrokken" });
    expect((await zonder(() => vraag("GET", `kleurplaat/${n768}.webp`))).status).toBe(404);
    expect((await zonder(() => vraag("GET", `kleurplaat/${nieuw}.jpg`))).status).toBe(404);
  });

  it("een prentenboek met een bladzijde zonder plaat of een beschadigde plaat kan niet gepubliceerd worden", async () => {
    env.AI = { run: async () => ({ image: b64(jpeg(1024, 768)) }) };
    await inloggen();
    const blad = (t: string) => ({ tekst: t, beeld: "kaars", plaat: { prompt: "A family at a table" } });
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { oud: { titel: "Proef", verhaal: [blad("Eén."), blad("Twee.")] } } } });
    const a = (await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "oud", n: 0 })).json!.id as number;
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "oud", n: 0, id: a });
    for (const breedte of [768, 1024]) await vraag("POST", `beheer/preek/${id}/variant`, { id: a, breedte, beeld: data(webp(breedte, breedte * 0.75), "image/webp") });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    const r = await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" });
    expect(r.status).toBe(409);
    expect(r.json!.platen.problemen).toEqual(["Prentenboek 8–11 jaar, bladzijde 2: er is nog geen plaat gekozen."]);
    // Een plaat die onvolledig is opgeslagen (hier: het einde ontbreekt) houdt publicatie ook tegen.
    const b = (await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "oud", n: 1 })).json!.id as number;
    await vraag("POST", `beheer/preek/${id}/plaatkies`, { niveau: "oud", n: 1, id: b });
    for (const breedte of [768, 1024]) await vraag("POST", `beheer/preek/${id}/variant`, { id: b, breedte, beeld: data(webp(breedte, breedte * 0.75), "image/webp") });
    await env.GDB.prepare("UPDATE gm_kleurplaat SET beeld = ?1 WHERE id = ?2").bind(jpeg(1024, 768).subarray(0, 1500), b).run();
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    const r2 = await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" });
    expect(r2.status).toBe(409);
    expect(r2.json!.platen.problemen).toEqual([`Prentenboek 8–11 jaar, bladzijde 2: de illustratie (#${b}) is onvolledig opgeslagen. Teken deze opnieuw.`]);
  });

  it("een prentenboek zonder getekende platen (alleen de eigen tekenset) mag gepubliceerd worden", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", verhaal: [{ tekst: "Het is advent.", beeld: "kaars" }] } } } });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);
  });

  it("kleurplaatscène: staande lijntekening met vaste regels, kiezen zet hem in de inhoud (zichtbaar pas na publicatie)", async () => {
    const vormen: string[] = [];
    env.AI = {
      run: async (_model: string, input: any) => {
        const f = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        vormen.push(`${f.get("width")}x${f.get("height")}|${f.get("prompt")}`);
        return { image: b64(jpeg(864, 1088)) };
      },
    };
    await inloggen();
    const id = await preekKlaar({ thema: "Proef", kleurplaat: { woorden: ["ark", "regenboog"], scenes: [{ titel: "De ark", woorden: ["ark", "regenboog"], prompt: "Noah's ark on a mountain under a rainbow" }] } });
    expect((await vraag("POST", `beheer/preek/${id}/kleurplaat`, { n: 5 })).status).toBe(422);
    const t = await vraag("POST", `beheer/preek/${id}/kleurplaat`, { n: 0 });
    expect(t.status).toBe(200);
    const [maat, opdracht] = vormen[0].split("|");
    expect(maat).toBe("864x1088");
    expect(opdracht).toMatch(/^Noah's ark on a mountain under a rainbow\. /);
    expect(opdracht).toMatch(/colouring page/i);
    expect(opdracht).toMatch(/nothing floating, stacked or pasted on top of each other/);
    expect(opdracht).toMatch(/no text, no letters/i);
    expect(opdracht).toMatch(/Do not show God, Jesus Christ or angels/);
    const k = await vraag("POST", `beheer/preek/${id}/plaatkies`, { kleurplaat: true, n: 0, id: t.json!.id });
    expect(k.status).toBe(200);
    const p = await vraag("GET", `beheer/preek/${id}`);
    expect(p.json!.preek.inhoud.kleurplaat.scenes[0].beeld_id).toBe(t.json!.id);
    // Vóór publicatie ziet alleen het beheer de gekozen kleurplaat.
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    expect((await zonder(() => vraag("GET", `kleurplaat/${t.json!.id}.jpg`))).status).toBe(404);
    expect((await vraag("GET", `kleurplaat/${t.json!.id}.jpg`)).status).toBe(200);
    // Publiceren vraagt het kleine voorbeeld voor de keuzelijst (432 breed).
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).json!.platen.ontbreekt).toEqual([{ id: t.json!.id, breedte: 432, soort: "kleurplaat" }]);
    expect((await vraag("POST", `beheer/preek/${id}/variant`, { id: t.json!.id, breedte: 432, beeld: data(webp(432, 544), "image/webp") })).status).toBe(200);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);
    // Een gepubliceerd beeld krijgt CORS (de app zet het in een canvas om naar zuiver zwart-wit).
    const b = await zonder(() => vraag("GET", `kleurplaat/${t.json!.id}.jpg`));
    expect(b.status).toBe(200);
    expect(b.r.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("centrale preek per zondag: aanwijzen in het beheer, zichtbaar in /start, zonder nieuwe versie (besluit 01-12-2026)", async () => {
    await inloggen();
    const a = (await vraag("POST", "beheer/preek", { datum: "2026-12-13", dienst: "ochtend", titel: "A", schrift: "Jesaja 35:1-10" })).json!.id as number;
    const b = (await vraag("POST", "beheer/preek", { datum: "2026-12-13", dienst: "middag", titel: "B", schrift: "Lukas 1:26-38" })).json!.id as number;
    const voor = (await vraag("GET", `beheer/preek/${b}`)).json!;
    expect(voor.zelfde_dag.map((x: any) => x.id)).toEqual([a]);
    expect(voor.preek.centraal).toBe(false);
    expect((await vraag("POST", `beheer/preek/${b}/centraal`, { aan: true })).status).toBe(200);
    const na = (await vraag("GET", `beheer/preek/${b}`)).json!;
    expect(na.preek.centraal).toBe(true);
    expect(na.preek.versie).toBe(voor.preek.versie);
    expect(na.preek.status).toBe(voor.preek.status);
    const dag = (j: any) => j.preken.filter((p: any) => p.datum === "2026-12-13").map((p: any) => [p.dienst, !!p.centraal]);
    // De gewone navigatie (/start) toont alleen gepubliceerde diensten (besluit Martijn, 2-12-2026): eerst publiceren.
    expect((await vraag("GET", "start")).json!.preken.filter((p: any) => p.datum === "2026-12-13")).toEqual([]);
    for (const id of [a, b]) {
      await vraag("PUT", `beheer/preek/${id}`, { inhoud: { thema: "Thema", kerntekst: { tekst: "De Heere is mijn Herder.", ref: "Psalmen 23:1" } } });
      expect((await vraag("POST", "beheer/week/publiceer", { ids: [id] })).json!.uitkomsten[0].ok).toBe(true);
    }
    expect(dag((await vraag("GET", "start")).json!)).toEqual([["middag", true], ["ochtend", false]].sort((x, y) => (x[0] < y[0] ? -1 : 1)));
    // Een andere preek aanwijzen vervangt de vorige; loslaten kan alleen door de centrale zelf.
    await vraag("POST", `beheer/preek/${a}/centraal`, { aan: true });
    expect((await vraag("GET", `beheer/preek/${b}`)).json!.preek.centraal).toBe(false);
    expect((await vraag("GET", "beheer/overzicht")).json!.preken.find((p: any) => p.id === a).centraal).toBe(true);
    await vraag("POST", `beheer/preek/${b}/centraal`, { aan: false });
    expect((await vraag("GET", `beheer/preek/${a}`)).json!.preek.centraal).toBe(true);
    await vraag("POST", `beheer/preek/${a}/centraal`, { aan: false });
    expect((await vraag("GET", `beheer/preek/${a}`)).json!.preek.centraal).toBe(false);
  });

  it("headerafbeelding en downloads (preekschrijfkaarten): afgeschermd in concept, openbaar met de preek (06-12-2026)", async () => {
    const opdrachten: string[] = [];
    env.AI = {
      run: async (_m: string, input: any) => {
        const f = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        opdrachten.push(String(f.get("prompt")));
        return { image: b64(jpeg(1024, 768)) };
      },
    };
    await inloggen();
    await vraag("PUT", "beheer/instellingen", { openbaar: true });
    const id = await preekKlaar({ thema: "Proef", terugblik: "Vorige week ging het over de verwachting.", held: { prompt: "A road through the desert at dawn", alt: "Een weg door de woestijn bij zonsopgang." } });
    // Tekenen: de vaste huisstijl, zonder tekst en zonder God of engelen in beeld.
    const t = await vraag("POST", `beheer/preek/${id}/plaat`, { held: true });
    expect(t.status).toBe(200);
    const h = t.json!.id as number;
    expect(opdrachten[0]).toContain("A road through the desert at dawn");
    expect(opdrachten[0]).toContain("Absolutely no text");
    expect((await vraag("GET", `beheer/preek/${id}/platen`)).json!.platen.find((x: any) => x.id === h).sleutel).toMatch(/^held\|/);
    expect((await vraag("POST", `beheer/preek/${id}/plaatkies`, { held: true, id: 99999 })).status).toBe(422);
    expect((await vraag("POST", `beheer/preek/${id}/plaatkies`, { held: true, id: h })).status).toBe(200);
    expect((await vraag("GET", `beheer/preek/${id}`)).json!.preek.inhoud.held).toMatchObject({ beeld_id: h, alt: "Een weg door de woestijn bij zonsopgang." });

    // Downloads: alleen echte PDF/JPEG/PNG, met titel, niet te groot.
    const pdf = new Uint8Array([...Array.from("%PDF-1.4\n", (c) => c.charCodeAt(0)), ...new Array(900).fill(0x20), ...Array.from("%%EOF", (c) => c.charCodeAt(0))]);
    const stuurB = (body: Record<string, unknown>) => vraag("POST", `beheer/preek/${id}/bijlage`, body);
    expect((await stuurB({ titel: "Nep", mime: "application/pdf", data: b64(jpeg(400, 300)) })).status).toBe(422);
    expect((await stuurB({ titel: "", mime: "application/pdf", data: b64(pdf) })).status).toBe(422);
    expect((await stuurB({ titel: "Exe", mime: "application/x-msdownload", data: b64(pdf) })).status).toBe(422);
    expect((await stuurB({ titel: "Groot", mime: "application/pdf", data: b64(new Uint8Array([...pdf, ...new Array(1_950_000).fill(0x20)])) })).status).toBe(413);
    expect((await zonder(() => stuurB({ titel: "Preekschrijfkaart", mime: "application/pdf", data: b64(pdf) }))).status).toBe(401);
    const b1 = await stuurB({ titel: "Preekschrijfkaart", voor: "jong", leeftijd: "4–8 jaar", naam: "kaart.pdf", mime: "application/pdf", data: b64(pdf) });
    expect(b1.status).toBe(200);
    const bid = b1.json!.id as number;
    expect(b1.json!.bijlagen).toEqual([{ titel: "Preekschrijfkaart", voor: "jong", leeftijd: "4–8 jaar", naam: "kaart.pdf", mime: "application/pdf", grootte: pdf.length, bijlage_id: bid }]);
    const b2 = (await stuurB({ titel: "Preekschrijfkaart 9–13", voor: "oud", leeftijd: "9–13 jaar", mime: "application/pdf", data: b64(pdf) })).json!.id as number;
    expect((await stuurB({ verwijder: b2 })).json!.bijlagen.map((x: any) => x.bijlage_id)).toEqual([bid]);
    expect((await stuurB({ verwijder: 424242 })).status).toBe(422);

    // Concept: niets van dit alles is voor bezoekers zichtbaar.
    expect((await zonder(() => vraag("GET", `media/${bid}`))).status).toBe(404);
    expect((await zonder(() => vraag("GET", `kleurplaat/${h}.jpg`))).status).toBe(404);
    expect((await vraag("GET", `media/${bid}`)).status).toBe(200);

    // Publiceren vraagt ook snelle versies van de headerafbeelding.
    await vraag("POST", `beheer/preek/${id}/status`, { status: "gecontroleerd" });
    await vraag("POST", `beheer/preek/${id}/status`, { status: "goedgekeurd" });
    const geweigerd = await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" });
    expect(geweigerd.status).toBe(409);
    expect(geweigerd.json!.platen.ontbreekt.map((x: any) => [x.id, x.breedte])).toEqual([[h, 768], [h, 1024]]);
    for (const breedte of [768, 1024]) expect((await vraag("POST", `beheer/preek/${id}/variant`, { id: h, breedte, beeld: data(webp(breedte, breedte * 0.75), "image/webp") })).status).toBe(200);
    expect((await vraag("POST", `beheer/preek/${id}/status`, { status: "gepubliceerd" })).status).toBe(200);

    const preek = (await zonder(() => vraag("GET", "preek/2026-11-29-ochtend"))).json!.preek;
    expect(preek.inhoud.held).toMatchObject({ beeld_id: h });
    expect(preek.inhoud.terugblik).toBe("Vorige week ging het over de verwachting.");
    expect(preek.inhoud.bijlagen.map((x: any) => x.bijlage_id)).toEqual([bid]);
    expect(preek.beelden[h].map((x: any) => x.b)).toEqual([768, 1024]);
    const dl = await zonder(() => vraag("GET", `media/${bid}`));
    expect(dl.status).toBe(200);
    expect(dl.r.headers.get("Content-Type")).toBe("application/pdf");
    expect(dl.r.headers.get("Content-Disposition")).toBe('inline; filename="Preekschrijfkaart.pdf"');
    expect((await zonder(() => vraag("GET", `kleurplaat/${h}.jpg`))).status).toBe(200);
    // De verwijderde download blijft afgeschermd.
    expect((await zonder(() => vraag("GET", `media/${b2}`))).status).toBe(404);
  });

  it("controlelijst: afvinken verandert versie en status niet; onbekend punt wordt geweigerd", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "Proef" });
    const voor = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect((await vraag("POST", `beheer/preek/${id}/controle`, { punt: "onzin", ok: true })).status).toBe(422);
    const c = await vraag("POST", `beheer/preek/${id}/controle`, { punt: "theologie", ok: true });
    expect(c.status).toBe(200);
    const na = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect(na.inhoud.controle.theologie).toMatchObject({ ok: true, versie: voor.versie });
    expect(na.versie).toBe(voor.versie);
    expect(na.status).toBe(voor.status);
  });

  it("herschrijft één onderdeel en laat de rest staan (status terug naar gegenereerd)", async () => {
    let invoer = "";
    env.AI = { run: async (_m: string, i: any) => { invoer = String(i.input); return { output_text: JSON.stringify({ groepen: { tieners: { intro: "Nieuwe intro voor tieners.", kern: "Nieuwe kern" } } }) }; } };
    await inloggen();
    const p = await vraag("POST", "beheer/preek", { datum: "2026-12-06", dienst: "ochtend", titel: "Proef", schrift: "Jesaja 40:1-11", bron: "De predikant sprak over troost. ".repeat(30) });
    const id = p.json!.id as number;
    await vraag("PUT", `beheer/preek/${id}`, { inhoud: { thema: "Troost", groepen: { tieners: { intro: "Oude intro", kern: "Oud" }, volwassenen: { punten: ["Blijft staan"] } } } });
    expect((await vraag("POST", `beheer/preek/${id}/herschrijf`, { deel: "groepen.onbekend" })).status).toBe(422);
    const h = await vraag("POST", `beheer/preek/${id}/herschrijf`, { deel: "groepen.tieners", aanwijzing: "Korter" });
    expect(h.status).toBe(200);
    expect(invoer).toMatch(/Schrijf ALLEEN het onderdeel ‘tieners’/);
    expect(invoer).toMatch(/Aanwijzing van de redactie: Korter/);
    const na = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect(na.inhoud.groepen.tieners.intro).toBe("Nieuwe intro voor tieners.");
    expect(na.inhoud.groepen.volwassenen.punten).toEqual(["Blijft staan"]);
    expect(na.inhoud.thema).toBe("Troost");
    expect(na.status).toBe("gegenereerd");
  });

  it("automatische controles: Engels woord, plaat ontbreekt, te lange bladzijde, dubbele tekst volwassenen/verdieping", () => {
    const dubbel = "Dit is een zin die zowel bij de volwassenen als bij de verdieping staat, en dat mag niet.";
    const { inhoud } = normaliseerInhoud({
      thema: "Proef", kerntekst: { tekst: "x", ref: "2 Petrus 3:9" },
      groepen: {
        kinderen: { jong: { titel: "x", verhaal: [{ tekst: "kort", plaat: { prompt: "a nice scene", beschrijving: "x" } }, { tekst: Array(50).fill("woord").join(" "), plaat: { beschrijving: "x", beeld_id: 3 } }] } },
        tieners: { intro: "Een challenge voor deze week." },
        volwassenen: { punten: [dubbel] }, verdieping: { gespreksvragen: [dubbel] },
      },
    });
    const w = controleerInhoud(inhoud).join(" | ");
    expect(w).toMatch(/Engels woord in de tekst: ‘challenge’/);
    expect(w).not.toMatch(/‘nice’/); // Engelse beeldopdracht telt niet mee
    expect(w).toMatch(/Prentenboek 4–7: nog geen gekozen plaat bij bladzijde 1/);
    expect(w).toMatch(/bladzijde 2 heeft meer dan 45 woorden/);
    expect(w).toMatch(/Volwassenen en Verdieping hebben een gelijke tekst/);
  });

  it("bewaart een ingesproken opname per bladzijde en weigert onbekende formaten", async () => {
    await inloggen();
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", verhaal: [{ tekst: "Het is advent.", beeld: "kaars" }] } } } });
    const audio = b64(new Uint8Array(4000).fill(9));
    expect((await vraag("POST", `beheer/preek/${id}/stem`, { niveau: "jong", n: 0, mime: "text/html", audio })).status).toBe(422);
    const s = await vraag("POST", `beheer/preek/${id}/stem`, { niveau: "jong", n: 0, mime: "audio/webm;codecs=opus", audio });
    expect(s.status).toBe(200);
    const m = await vraag("GET", `media/${s.json!.id}`);
    expect(m.status).toBe(200);
    expect(m.r.headers.get("Content-Type")).toBe("audio/webm");
  });

  it("een berekende periode van het kerkelijk jaar kan verborgen worden (zonder naam)", async () => {
    await inloggen();
    expect((await vraag("POST", "beheer/periode", { naam: "", van: "2027-01-06", tot: "2027-02-14", sleutel: "verborgen" })).status).toBe(200);
    expect((await vraag("POST", "beheer/periode", { naam: "", van: "2027-01-06", tot: "2027-02-14", sleutel: "eigen" })).status).toBe(422);
  });
});
