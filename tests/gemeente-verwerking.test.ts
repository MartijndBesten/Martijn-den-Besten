// Automatische preekverwerking, luisterstudio en audio in delen (Range) — met echte SQL en nagebootste AI en opname.
// Synthetische gegevens: een nep-MP3 en vaste modelantwoorden; er wordt niets gepubliceerd.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createD1 } from "./d1-shim";
import { behandelGemeente } from "../worker/gemeente/api";
import { maakSleutelHash } from "../worker/gemeente/basis";
import { id3Lengte, mp3Bps, verwerkWachtrij, voegDeelIn, DELEN } from "../worker/gemeente/verwerking";
import { tegoedDezeMaand } from "../worker/gemeente/ai";

const ORIGIN = "https://bijbelreis.nl";
const SLEUTEL = "test-sleutel-van-voldoende-lengte";
type Env = { GDB: D1Database; HASH_SECRET: string; AI?: { run: (m: string, i: any, o?: any) => Promise<unknown> } };
let env: Env;
let cookie = "";
const nu = 1_796_000_000;

async function vraag(methode: string, pad: string, body?: unknown, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { ...extra };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (pad.startsWith("beheer") && methode !== "GET") headers["X-Bijbelreis"] = "beheer";
  if (cookie) headers.Cookie = cookie;
  const r = await behandelGemeente(new Request(`${ORIGIN}/api/g/sionkerk/${pad}`, { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, "sionkerk", pad, nu);
  const zet = r.headers.get("Set-Cookie");
  if (zet) cookie = zet.split(";")[0];
  const type = r.headers.get("Content-Type") ?? "";
  return { status: r.status, json: type.includes("json") ? ((await r.json()) as Record<string, any>) : null, r };
}
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, ...new Array(3000).fill(0x55), 0xff, 0xd9]);

/** Nep-MP3: ID3-kop zonder inhoud, daarna een MPEG-1 Layer III-kop van 128 kbit/s en verder vulling. */
function nepMp3(grootte: number): Uint8Array {
  const b = new Uint8Array(grootte).fill(0x11);
  b.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0], 0);
  b.set([0xff, 0xfb, 0x90, 0x64], 10);
  return b;
}

/** Vaste antwoorden per onderdeel van de uitwerking. */
const ANTWOORD: Record<string, unknown> = {
  kern: { thema: "Bent U het?", kort: "Johannes twijfelt en gaat met zijn vraag naar de Heere Jezus.", schrift: [{ ref: "Mattheüs 11:2-6", hoofd: true }], kerntekst: { ref: "Mattheüs 11:3", tekst: "" }, samenvatting: { kort: "Johannes zit gevangen en stuurt zijn discipelen met een vraag.", lang: [{ kop: "De vraag", tekst: "Johannes vraagt of Jezus de Christus is." }] }, opbouw: [{ kop: "1. De vraag", punten: ["Johannes twijfelt"] }] },
  jong: { groepen: { kinderen: { jong: { titel: "Johannes heeft een vraag", tekenstijl: "a bearded man in a simple robe", verhaal: [
    { tekst: "Johannes zit in de gevangenis.", plaat: { beschrijving: "Johannes in een donkere cel", prompt: "A man sitting in a stone prison cell", referentie: true, alt: "Johannes in de cel" } },
    { tekst: "Zijn vrienden gaan naar de Heere Jezus.", plaat: { beschrijving: "Twee mannen lopen over een weg", prompt: "Two men walking on a dusty road", alt: "Twee vrienden onderweg" } },
  ], kern: "De Heere Jezus is de beloofde Koning." } } } },
  oud: { groepen: { kinderen: { oud: { titel: "Bent U het?", verhaal: [{ tekst: "Johannes de Doper hoort in de gevangenis over de werken van Christus.", plaat: { beschrijving: "Cel met een klein raam", prompt: "A small window in a prison cell", alt: "Cel" } }], kern: "Breng je vragen bij Hem." } } } },
  ouderen: { groepen: { tieners: { intro: "Twijfel is niet het einde.", kern: "Ga met je vraag naar Christus." }, volwassenen: { punten: ["Johannes brengt zijn twijfel bij Jezus."] }, verdieping: { gespreksvragen: ["Wat doe jij met twijfel?"] } } },
  woensdag: { woensdag: { thema: "Bent U het?", kernvraag: "Waar ga jij heen met je vragen?", groepen: { kinderen: { kern: "Ga met je vraag naar de Heere Jezus.", vraag: "Wat zou jij vragen?" } } }, kleurplaat: { woorden: ["gevangenis", "weg"], scenes: [{ titel: "Op weg", woorden: ["weg"], beschrijving: "Twee mannen op een weg", prompt: "Two men walking on a road" }] } },
};
function onderdeelVan(invoer: string): string {
  if (invoer.includes("ALLEEN de kern")) return "kern";
  if (invoer.includes("ALLEEN alleen groepen.kinderen.jong")) return "jong";
  if (invoer.includes("ALLEEN alleen groepen.kinderen.oud")) return "oud";
  if (invoer.includes("groepen.tieners, groepen.volwassenen")) return "ouderen";
  return "woensdag";
}

let aanroepen: { model: string; opties?: any }[];
let mp3: Uint8Array;

beforeEach(async () => {
  env = { GDB: createD1(["migrations-gemeente/0001_gemeente.sql", "migrations-gemeente/0002_verwerking.sql"]) as unknown as D1Database, HASH_SECRET: "test" };
  await env.GDB.prepare("UPDATE gm_kerk SET beheer_hash = ?1 WHERE slug = 'sionkerk'").bind(await maakSleutelHash(SLEUTEL)).run();
  cookie = "";
  aanroepen = [];
  mp3 = nepMp3(3 * 960 * 1024 + 5000); // drie brokken en een restje: ±3 minuten
  env.AI = {
    run: async (model: string, input: any, opties?: any) => {
      aanroepen.push({ model, opties });
      if (model.includes("whisper")) return { text: "Johannes de Doper zat in de gevangenis en hoorde over de werken van Christus. Toen stuurde hij twee van zijn discipelen met de vraag: bent U het die komen zou? De Heere Jezus antwoordde met wat zij hoorden en zagen. ".repeat(2) };
      if (model.includes("flux")) return { image: b64(jpeg()) };
      if (model.startsWith("elevenlabs/")) return { audio: b64(new Uint8Array(6000).fill(7)) };
      if (model.includes("gpt-oss")) return { output_text: JSON.stringify(ANTWOORD[onderdeelVan(String(input.input))]), usage: { input_tokens: 9000, output_tokens: 2000 } };
      throw new Error("onbekend model " + model);
    },
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const range = new Headers(init?.headers).get("Range") ?? "";
    const m = /bytes=(\d+)-(\d+)/.exec(range);
    if (!String(url).startsWith("https://www.example.org/")) return new Response("nee", { status: 404 });
    if (!m) return new Response(mp3, { status: 200 });
    const a = +m[1], b = Math.min(+m[2], mp3.length - 1);
    return new Response(mp3.slice(a, b + 1), { status: 206, headers: { "Content-Range": `bytes ${a}-${b}/${mp3.length}` } });
  });
  expect((await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL })).status).toBe(200);
  // De meeste tests laten het model schrijven; ‘handmatig’ (de standaard) heeft een eigen test.
  expect((await vraag("PUT", "beheer/instellingen", { schrijver: "workers-ai" })).status).toBe(200);
});
afterEach(() => vi.unstubAllGlobals());

async function nieuwePreek(bron = "") {
  const p = await vraag("POST", "beheer/preek", { datum: "2026-11-29", dienst: "middag", titel: "Bent U het?", schrift: "Mattheüs 11:2-6", bron });
  expect(p.status).toBe(200);
  return p.json!.id as number;
}
async function draaiTotKlaar(id: number, max = 12) {
  for (let i = 0; i < max; i++) {
    await verwerkWachtrij(env as any, () => nu + i * 130);
    await env.GDB.prepare("UPDATE gm_verwerking SET wacht_tot = 0").run();
    const v = (await vraag("GET", `beheer/preek/${id}/verwerking`)).json!.verwerking;
    if (v.status !== "bezig" && v.status !== "wacht") return v;
  }
  return (await vraag("GET", `beheer/preek/${id}/verwerking`)).json!.verwerking;
}

describe("automatische verwerking", () => {
  it("van MP3-link tot een complete uitwerking met platen en voorlezen — niets gepubliceerd", async () => {
    expect((await vraag("POST", "beheer/stem/kies", { sleutel: "ruth" })).status).toBe(200);
    const id = await nieuwePreek();
    const start = await vraag("POST", `beheer/preek/${id}/verwerk`, { link: "https://www.example.org/preek.mp3", youtube: "https://www.youtube.com/watch?v=abc" });
    expect(start.status).toBe(200);
    expect(start.json!.verwerking.stap).toBe("transcriptie");
    // Nog een keer starten levert dezelfde verwerking op.
    expect((await vraag("POST", `beheer/preek/${id}/verwerk`, { link: "https://www.example.org/preek.mp3" })).json!.nieuw).toBe(false);

    const v = await draaiTotKlaar(id);
    expect(v.status).toBe("klaar");
    expect(v.mislukt).toEqual([]);
    expect(Object.keys(v.tijden)).toEqual(expect.arrayContaining(["transcriptie", "uitwerking", "platen", "voorlezen"]));
    const p = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect(p.status).toBe("gegenereerd");
    expect(p.heeft_publicatie).toBe(false);
    expect(p.bron.soort).toBe("opname-link");
    expect(p.bron.youtube).toBe("https://www.youtube.com/watch?v=abc");
    expect(p.bron.tekst).toContain("Johannes de Doper");
    // Alle vijf onderdelen zijn samengevoegd.
    expect(p.inhoud.thema).toBe("Bent U het?");
    expect(p.inhoud.groepen.kinderen.jong.verhaal).toHaveLength(2);
    expect(p.inhoud.groepen.kinderen.oud.verhaal).toHaveLength(1);
    expect(p.inhoud.groepen.tieners.intro).toBe("Twijfel is niet het einde.");
    expect(p.inhoud.woensdag.vanaf).toBe("2026-12-02T07:00:00+01:00");
    // De kerntekst komt uit de geverifieerde HSV, nooit van het model.
    expect(p.inhoud.kerntekst.tekst).toBe("en zei tegen Hem: Bent U het Die komen zou, of verwachten wij een ander?");
    // Platen: personageplaat + 3 bladzijden + 1 kleurplaat, allemaal gekozen; voorlezen op elke bladzijde.
    const jong = p.inhoud.groepen.kinderen.jong;
    expect(jong.referentie_id).toBeGreaterThan(0);
    expect(jong.verhaal.every((b: any) => b.plaat.beeld_id > 0 && b.audio_id > 0)).toBe(true);
    expect(p.inhoud.groepen.kinderen.oud.verhaal[0].audio_id).toBeGreaterThan(0);
    expect(p.inhoud.kleurplaat.scenes[0].beeld_id).toBeGreaterThan(0);
    expect(aanroepen.filter((a) => a.model.includes("flux"))).toHaveLength(5);
    expect(aanroepen.filter((a) => a.model.includes("gpt-oss"))).toHaveLength(5);
    // De stem gaat via AI Gateway (tegoed) en wordt in dollars geboekt.
    const stem = aanroepen.filter((a) => a.model.startsWith("elevenlabs/"));
    expect(stem).toHaveLength(3);
    expect(stem[0].opties).toEqual({ gateway: { id: "default" } });
    expect(await tegoedDezeMaand(env.GDB, "sionkerk", nu)).toBeGreaterThan(0);
    // Niet openbaar: de audio van een concept is niet te downloaden zonder beheer.
    cookie = "";
    expect((await vraag("GET", `media/${jong.verhaal[0].audio_id}`)).status).toBe(404);
  });

  it("weigert YouTube als audiobron en werkt met een geplakte transcriptie zonder voorleesstem", async () => {
    const id = await nieuwePreek("Johannes de Doper zat in de gevangenis. ".repeat(20));
    const yt = await vraag("POST", `beheer/preek/${id}/verwerk`, { link: "https://www.youtube.com/watch?v=abc" });
    expect(yt.status).toBe(422);
    expect(yt.json!.fout ?? yt.json!.melding ?? JSON.stringify(yt.json)).toMatch(/YouTube/);
    expect((await vraag("POST", `beheer/preek/${id}/verwerk`, {})).status).toBe(200);
    const v = await draaiTotKlaar(id);
    expect(v.status).toBe("klaar");
    expect(v.meldingen.map((m: any) => m.tekst).join(" ")).toMatch(/nog geen voorleesstem gekozen/);
    expect(aanroepen.some((a) => a.model.includes("whisper"))).toBe(false);
  });

  it("wacht op het volgende dagbudget in plaats van te stoppen", async () => {
    const id = await nieuwePreek("Johannes de Doper zat in de gevangenis. ".repeat(20));
    await vraag("PUT", "beheer/instellingen", { ai_dagbudget: 100 });
    await vraag("POST", `beheer/preek/${id}/verwerk`, {});
    await verwerkWachtrij(env as any, () => nu);
    const v = (await vraag("GET", `beheer/preek/${id}/verwerking`)).json!.verwerking;
    expect(v.status).toBe("bezig");
    expect(v.wacht_tot).toBeGreaterThan(nu);
    expect(v.meldingen.at(-1).tekst).toMatch(/Wacht op nieuw dagbudget/);
  });

  it("handmatig schrijven (standaard): pauzeert na het uitschrijven en gaat na het inlezen vanzelf verder", async () => {
    await vraag("PUT", "beheer/instellingen", { schrijver: "handmatig" });
    const id = await nieuwePreek();
    await vraag("POST", `beheer/preek/${id}/verwerk`, { link: "https://www.example.org/preek.mp3" });
    let v = await draaiTotKlaar(id, 4);
    expect(v.status).toBe("invoer");
    expect(v.stap).toBe("uitwerking");
    expect(aanroepen.some((a) => a.model.includes("gpt-oss"))).toBe(false);
    expect(await verwerkWachtrij(env as any, () => nu + 999)).toBe(false); // wacht echt op de redactie
    // De redactie plakt het antwoord van Claude (hier: de vaste antwoorden samengevoegd).
    const geheel: any = { ...(ANTWOORD.kern as object), groepen: { kinderen: { ...(ANTWOORD.jong as any).groepen.kinderen, ...(ANTWOORD.oud as any).groepen.kinderen }, ...(ANTWOORD.ouderen as any).groepen }, ...(ANTWOORD.woensdag as object) };
    expect((await vraag("POST", `beheer/preek/${id}/importeer`, { json: JSON.stringify(geheel) })).status).toBe(200);
    v = (await vraag("GET", `beheer/preek/${id}/verwerking`)).json!.verwerking;
    expect([v.status, v.stap]).toEqual(["wacht", "platen"]);
    v = await draaiTotKlaar(id);
    expect(v.status).toBe("klaar");
    const p = (await vraag("GET", `beheer/preek/${id}`)).json!.preek;
    expect(p.inhoud.groepen.kinderen.jong.verhaal.every((b: any) => b.plaat.beeld_id > 0)).toBe(true);
    expect(p.heeft_publicatie).toBe(false);
  });

  it("twee vaste personages: eigen voorbeeldplaat per personage, per bladzijde alleen wie erop staat", async () => {
    const tekeningen: { prompt: string; beelden: number }[] = [];
    env.AI = {
      run: async (model: string, input: any) => {
        if (!model.includes("flux")) return { text: "" };
        const fd = await new Response(input.multipart.body, { headers: { "content-type": input.multipart.contentType } }).formData();
        tekeningen.push({ prompt: String(fd.get("prompt")), beelden: [...fd.keys()].filter((k) => k.startsWith("input_image_")).length });
        return { image: b64(jpeg()) };
      },
    };
    const id = await nieuwePreek();
    const inhoud = { thema: "Proef", groepen: { kinderen: { jong: { titel: "Proef", tekenstijl: "Paul: a man with a short grey beard; Anna: an old woman with white hair", verhaal: [
      { tekst: "Paulus naait een tent.", plaat: { prompt: "Paul sewing a tent in his workshop", personen: "Paulus", referentie: true } },
      { tekst: "Oma zit bij het raam.", plaat: { prompt: "Anna sitting by the window", personen: "oma Anna", referentie: true } },
      { tekst: "Samen bij de bus.", plaat: { prompt: "Paul and Anna at the bus stop", referentie: true } },
      { tekst: "Een huis.", plaat: { prompt: "A sturdy house on a hill", referentie: true } },
    ] } } } };
    expect((await vraag("POST", `beheer/preek/${id}/importeer`, { json: JSON.stringify(inhoud) })).status).toBe(200);
    await vraag("POST", `beheer/preek/${id}/verwerk`, { stap: "platen" });
    expect((await draaiTotKlaar(id)).status).toBe("klaar");
    const jong = (await vraag("GET", `beheer/preek/${id}`)).json!.preek.inhoud.groepen.kinderen.jong;
    expect(Object.keys(jong.referenties).sort()).toEqual(["Anna", "Paul"]);
    expect(jong.verhaal.every((b: any) => b.plaat.beeld_id > 0)).toBe(true);
    const plaat = (begin: string) => tekeningen.find((t) => t.prompt.startsWith(begin))!;
    expect(tekeningen.filter((t) => t.prompt.includes("exactly one person"))).toHaveLength(2);
    expect(plaat("Paul sewing").beelden).toBe(1);
    expect(plaat("Paul sewing").prompt).not.toContain("Anna");
    expect(plaat("Anna sitting").beelden).toBe(1);
    expect(plaat("Paul and Anna").beelden).toBe(2);
    expect(plaat("Paul and Anna").prompt).toContain("reference image 1");
    expect(plaat("A sturdy house").beelden).toBe(0);
  });

  it("kan worden gestopt", async () => {
    const id = await nieuwePreek("Johannes de Doper zat in de gevangenis. ".repeat(20));
    await vraag("POST", `beheer/preek/${id}/verwerk`, {});
    expect((await vraag("POST", `beheer/preek/${id}/stopverwerking`, {})).json!.verwerking.status).toBe("gestopt");
    expect(await verwerkWachtrij(env as any, () => nu)).toBe(false);
  });
});

describe("luisterstudio", () => {
  it("maakt een fragment per stem, houdt het verborgen en bewaakt het maandbudget", async () => {
    const proef = await vraag("POST", "beheer/stem/proef", { sleutel: "sarah" });
    expect(proef.status).toBe(200);
    expect(proef.json!.proef.id).toBeGreaterThan(0);
    expect(proef.json!.proef.dollar).toBeCloseTo(0.0001 * proef.json!.proef.tekens, 6);
    const studio = (await vraag("GET", "beheer/stem")).json!;
    expect(studio.kandidaten.length).toBeGreaterThanOrEqual(5);
    expect(studio.kandidaten[0]).not.toHaveProperty("voice_id");
    expect(studio.proeven.sarah.id).toBe(proef.json!.proef.id);
    // Beheer kan het fragment beluisteren, een bezoeker niet.
    const id = proef.json!.proef.id;
    expect((await vraag("GET", `media/${id}`)).status).toBe(200);
    const c = cookie; cookie = "";
    expect((await vraag("GET", `media/${id}`)).status).toBe(404);
    cookie = c;
    // Maandbudget op: geen nieuwe aanroep naar de stem.
    await vraag("PUT", "beheer/instellingen", { tegoed_maandbudget: 0.1 });
    const voor = aanroepen.length;
    expect((await vraag("POST", "beheer/stem/proef", { sleutel: "matilda" })).status).toBe(429);
    expect(aanroepen.length).toBe(voor);
  });

  it("meldt een stem die niet beschikbaar is zonder de studio te breken", async () => {
    env.AI = { run: async (m: string) => { if (m.startsWith("elevenlabs/")) throw new Error("AiError: voice_not_found"); return { text: "" }; } };
    const r = await vraag("POST", "beheer/stem/proef", { sleutel: "ruth" });
    expect(r.status).toBe(200);
    expect(r.json!.proef.fout).toMatch(/niet beschikbaar/);
    expect(await tegoedDezeMaand(env.GDB, "sionkerk", nu)).toBe(0);
  });
});

describe("audio in delen (Safari op iPhone)", () => {
  it("geeft 206 met Content-Range op een Range-verzoek", async () => {
    const proef = await vraag("POST", "beheer/stem/proef", { sleutel: "sarah" });
    const id = proef.json!.proef.id;
    const r = await vraag("GET", `media/${id}`, undefined, { Range: "bytes=0-1" });
    expect(r.status).toBe(206);
    expect(r.r.headers.get("Content-Range")).toBe("bytes 0-1/6000");
    expect(r.r.headers.get("Content-Length")).toBe("2");
    const heel = await vraag("GET", `media/${id}`);
    expect(heel.r.headers.get("Accept-Ranges")).toBe("bytes");
    expect((await vraag("GET", `media/${id}`, undefined, { Range: "bytes=7000-" })).status).toBe(416);
  });
});

describe("hulpfuncties", () => {
  it("leest ID3-lengte en bitrate van een MP3", () => {
    const b = nepMp3(100);
    expect(id3Lengte(b)).toBe(10);
    expect(mp3Bps(b, 10)).toBe(16000);
  });
  it("zet een volledig schema of alleen het onderdeel op de goede plek", () => {
    const werk: any = {};
    expect(voegDeelIn(werk, DELEN[1], { verhaal: [{ tekst: "a" }] })).toBe(true);
    expect(werk.groepen.kinderen.jong.verhaal).toHaveLength(1);
    expect(voegDeelIn(werk, DELEN[3], { tieners: { intro: "x" } })).toBe(true);
    expect(werk.groepen.tieners.intro).toBe("x");
    expect(voegDeelIn(werk, DELEN[2], { groepen: { kinderen: { oud: { verhaal: [] } } } })).toBe(false);
  });
});
