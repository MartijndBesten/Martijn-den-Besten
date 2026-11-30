// Gemeenteomgeving (bijbelreis.nl/sionkerk): de belangrijkste risico's met echte SQL.
// Workflow en zichtbaarheid, beheer alleen met sessie, woensdagmoment pas op tijd, foto's zonder EXIF en pas na
// goedkeuring zichtbaar, verwijderen met code, AI-dagbudget.
import { describe, expect, it, beforeEach } from "vitest";
import { createD1 } from "./d1-shim";
import { behandelGemeente } from "../worker/gemeente/api";
import { maakSleutelHash } from "../worker/gemeente/basis";
import { schoonJpeg, heeftMetadata, beeldMaat } from "../worker/gemeente/beeld";
import { reserveer, boek, BudgetOp } from "../worker/gemeente/ai";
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
  env = { GDB: createD1(["migrations-gemeente/0001_gemeente.sql"]) as unknown as D1Database, HASH_SECRET: "test" };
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
    await boek(env.GDB, "andere", "generatie", "m", 8000, true, "", nu);
    await expect(reserveer(env.GDB, "derde", 9000, 200, nu)).rejects.toBeInstanceOf(BudgetOp);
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

  it("verkleinen: een plaat wordt vervangen door een kleinere JPEG van hetzelfde beeld (zelfde afmetingen, geen nieuwe versie)", async () => {
    // Het beeldmodel levert een grote JPEG; hier nagebootst met veel beelddata.
    const groot = (() => { const j = jpegMetExif(); const extra = new Uint8Array(j.length + 4000); extra.set(j.subarray(0, j.length - 2)); extra.fill(0x55, j.length - 2, extra.length - 2); extra.set([0xff, 0xd9], extra.length - 2); return extra; })();
    env.AI = { run: async () => ({ image: b64(groot) }) };
    await inloggen();
    const blad = { tekst: "Het is advent.", beeld: "kaars", plaat: { prompt: "A family at a table" } };
    const id = await preekKlaar({ thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", verhaal: [blad] } } } });
    const t = await vraag("POST", `beheer/preek/${id}/plaat`, { niveau: "jong", n: 0 });
    const beeldId = t.json!.id as number;
    const versie = (await vraag("GET", `beheer/preek/${id}`)).json!.preek.versie;
    const klein = jpegMetExif();
    expect(beeldMaat(groot)).toEqual({ breedte: 400, hoogte: 300 });
    // Andere afmetingen, geen JPEG, of een plaat van een andere preek: geweigerd.
    const anders = jpegMetExif(); anders[anders.indexOf(0xc0, 100) + 6] = 0x02;
    expect((await vraag("POST", `beheer/preek/${id}/verklein`, { id: beeldId, beeld: "data:image/jpeg;base64," + b64(anders) })).status).toBe(422);
    expect((await vraag("POST", `beheer/preek/${id}/verklein`, { id: beeldId, beeld: b64(new Uint8Array(400).fill(1)) })).status).toBe(422);
    expect((await vraag("POST", `beheer/preek/${id}/verklein`, { id: 99999, beeld: b64(klein) })).status).toBe(422);
    // Zonder beheer: niet toegestaan.
    const bewaard = cookie; cookie = "";
    expect((await vraag("POST", `beheer/preek/${id}/verklein`, { id: beeldId, beeld: b64(klein) })).status).toBe(401);
    cookie = bewaard;
    const v = await vraag("POST", `beheer/preek/${id}/verklein`, { id: beeldId, beeld: "data:image/jpeg;base64," + b64(klein) });
    expect(v.status).toBe(200);
    expect(v.json!.gewijzigd).toBe(true);
    expect(v.json!.grootte).toBeLessThan(groot.length);
    const lijst = (await vraag("GET", `beheer/preek/${id}/platen`)).json!.platen as { id: number; grootte: number }[];
    expect(lijst.find((x) => x.id === beeldId)!.grootte).toBe(v.json!.grootte);
    // Geen nieuwe inhoudsversie: verkleinen verandert het beeld niet en vraagt geen nieuwe goedkeuring.
    expect((await vraag("GET", `beheer/preek/${id}`)).json!.preek.versie).toBe(versie);
    // Nog een keer is niet kleiner genoeg: niets gewijzigd.
    expect((await vraag("POST", `beheer/preek/${id}/verklein`, { id: beeldId, beeld: b64(klein) })).json!.gewijzigd).toBe(false);
  });

  it("kleurplaatscène: staande lijntekening met vaste regels, kiezen zet hem in de inhoud (zichtbaar pas na publicatie)", async () => {
    const vormen: string[] = [];
    env.AI = {
      run: async (_model: string, input: any) => {
        const f = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        vormen.push(`${f.get("width")}x${f.get("height")}|${f.get("prompt")}`);
        return { image: b64(jpegMetExif()) };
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
    // Een gekozen beeld krijgt CORS (de app zet het in een canvas om naar zuiver zwart-wit).
    const b = await vraag("GET", `kleurplaat/${t.json!.id}.jpg`);
    expect(b.status).toBe(200);
    expect(b.r.headers.get("Access-Control-Allow-Origin")).toBe("*");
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
