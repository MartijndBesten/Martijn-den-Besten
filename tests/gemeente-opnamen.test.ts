// Nieuwe kerkdienstopnamen herkennen (voorbereiding automatische verwerking, besluit Martijn 01-12-2026).
// Alleen fictieve gegevens; er wordt geen echte website benaderd (fetch is nagebootst).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createD1 } from "./d1-shim";
import { behandelGemeente } from "../worker/gemeente/api";
import { maakSleutelHash } from "../worker/gemeente/basis";
import { datumVan, dienstVan, leesKerkwebsite, leesRss, recenteOpnamen, zoekAlleOpnamen } from "../worker/gemeente/opnamen";

const ORIGIN = "https://bijbelreis.nl";
const SLEUTEL = "test-sleutel-van-voldoende-lengte";
const nu = Math.floor(Date.parse("2026-12-01T10:00:00Z") / 1000);
let env: { GDB: D1Database; HASH_SECRET: string };
let cookie = "";
async function vraag(methode: string, pad: string, body?: unknown, tijd = nu) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (pad.startsWith("beheer") && methode !== "GET") headers["X-Bijbelreis"] = "beheer";
  if (cookie) headers.Cookie = cookie;
  const r = await behandelGemeente(new Request(`${ORIGIN}/api/g/sionkerk/${pad}`, { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, "sionkerk", pad, tijd);
  const zet = r.headers.get("Set-Cookie");
  if (zet) cookie = zet.split(";")[0];
  return { status: r.status, json: (r.headers.get("Content-Type") ?? "").includes("json") ? ((await r.json()) as Record<string, any>) : null };
}

// Fictieve pagina in de opbouw van de kerkwebsite (window.listOfServices); namen en adressen verzonnen.
const DIENSTEN = [
  { datum: "2026-11-29", start_time: "09:30", speaker: "ds. A. Voorbeeld", service_reading: "2 Petrus 3:3-13", service_recording: "/wp-content/uploads/kerkdienst/2026/11/2026-11-29-0925.mp3", service_recording_short: "/wp-content/uploads/preek/2026/11/2026-11-29-0925 (alleen preek).mp3", youtube_video: "https://www.youtube.com/watch?v=abc" },
  { datum: "2026-11-29", start_time: "15:00", speaker: "ds. B. Gastpredikant", service_reading: "Mattheüs 11:2-6", service_recording: "/wp-content/uploads/kerkdienst/2026/11/2026-11-29-1500.mp3", service_recording_short: "" },
  { datum: "2026-11-22", start_time: "09:30", speaker: "ds. A. Voorbeeld", service_reading: "Psalm 90", service_recording_short: "https://voorbeeldkerk.example/preek/2026-11-22.mp3" },
  { datum: "2026-11-15", start_time: "18:30", speaker: "ds. C. Ander", service_reading: "", service_recording: "", service_recording_short: "" },
  { datum: "2025-01-05", start_time: "09:30", speaker: "x", service_recording_short: "/oud.mp3" },
];
const HTML = `<html><body><script>window.listOfServices = ${JSON.stringify(DIENSTEN)};window.anders = [1,2];</script></body></html>`;
const RSS = `<?xml version="1.0"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel><title>Voorbeeld</title>
<item><title><![CDATA[Dienst 29-11-2026 09:30]]></title><pubDate>Sun, 29 Nov 2026 08:30:00 GMT</pubDate><itunes:author>ds. A. Voorbeeld</itunes:author><enclosure url="https://media.example/1.mp3?media=audio&amp;x=1" type="audio/mpeg" length="1"/></item>
<item><title>Middagdienst</title><pubDate>Sun, 29 Nov 2026 14:00:00 GMT</pubDate><enclosure url="https://media.example/2.mp3" type="audio/mpeg"/></item>
<item><title>Zonder audio</title><pubDate>Sun, 22 Nov 2026 08:30:00 GMT</pubDate></item>
</channel></rss>`;

describe("opnamen herkennen: lezen van de bron", () => {
  it("leest de diensten van de kerkwebsite; alleen-preek gaat voor de hele dienst; zonder opname overgeslagen", () => {
    const l = leesKerkwebsite(HTML, "https://voorbeeldkerk.example/beluister-diensten/");
    expect(l.map((o) => o.id)).toEqual(["2026-11-29-0930", "2026-11-29-1500", "2026-11-22-0930", "2025-01-05-0930"]);
    expect(l[0]).toMatchObject({ dienst: "ochtend", spreker: "ds. A. Voorbeeld", schrift: "2 Petrus 3:3-13", alleenPreek: true, youtube: "https://www.youtube.com/watch?v=abc" });
    expect(l[0].mp3).toBe("https://voorbeeldkerk.example/wp-content/uploads/preek/2026/11/2026-11-29-0925%20(alleen%20preek).mp3");
    expect(l[1]).toMatchObject({ dienst: "middag", alleenPreek: false });
    expect(leesKerkwebsite("<html>geen lijst</html>", "https://x.example/")).toEqual([]);
  });
  it("leest een podcastfeed (RSS) met datum en tijd uit de titel of uit pubDate (Nederlandse tijd)", () => {
    const l = leesRss(RSS);
    expect(l.length).toBe(2);
    expect(l[0]).toMatchObject({ datum: "2026-11-29", tijd: "09:30", dienst: "ochtend", spreker: "ds. A. Voorbeeld", mp3: "https://media.example/1.mp3?media=audio&x=1" });
    expect(l[1]).toMatchObject({ datum: "2026-11-29", tijd: "15:00", dienst: "middag" });
  });
  it("hulpjes: dienst en datum", () => {
    expect([dienstVan("09:30"), dienstVan("15.00"), dienstVan("18:30"), dienstVan("")]).toEqual(["ochtend", "middag", "avond", "extra"]);
    expect([datumVan("2026-11-29T09:30"), datumVan("29-11-2026"), datumVan("9/1/2027"), datumVan("onzin")]).toEqual(["2026-11-29", "2026-11-29", "2027-01-09", ""]);
  });
  it("voorstel per zondag: de eigen predikant, anders de eerste dienst; alleen de laatste twee weken", () => {
    const l = leesKerkwebsite(HTML, "https://voorbeeldkerk.example/");
    const met = recenteOpnamen(l, "2026-12-01", "ds. A. Voorbeeld");
    expect(met.map((o) => [o.id, o.voorstel])).toEqual([["2026-11-29-0930", true], ["2026-11-29-1500", false], ["2026-11-22-0930", true]]);
    // De eigen predikant preekt alleen 's middags: dan is de middag het voorstel.
    const middag = recenteOpnamen(l, "2026-12-01", "Gastpredikant");
    expect(middag.find((o) => o.voorstel && o.datum === "2026-11-29")!.dienst).toBe("middag");
  });
});

describe("opnamen herkennen: beheer en cron (standaard uit)", () => {
  beforeEach(async () => {
    env = { GDB: createD1(["migrations-gemeente/0001_gemeente.sql", "migrations-gemeente/0002_verwerking.sql"]) as unknown as D1Database, HASH_SECRET: "test" };
    await env.GDB.prepare("UPDATE gm_kerk SET beheer_hash = ?1 WHERE slug = 'sionkerk'").bind(await maakSleutelHash(SLEUTEL)).run();
    cookie = "";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("zonder aangezette bron wordt er nooit iets opgehaald", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await zoekAlleOpnamen(env.GDB, nu);
    expect((await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL })).status).toBe(200);
    expect((await vraag("POST", "beheer/opnamen/zoek")).status).toBe(409);
    // Ingesteld maar niet aangezet: nog steeds niets.
    expect((await vraag("PUT", "beheer/opnamebron", { soort: "kerkwebsite", adres: "https://voorbeeldkerk.example/beluister-diensten/", actief: false })).status).toBe(200);
    await zoekAlleOpnamen(env.GDB, nu);
    expect(f).not.toHaveBeenCalled();
    expect((await vraag("PUT", "beheer/opnamebron", { soort: "rss", adres: "http://onveilig.example/feed" })).status).toBe(422);
  });

  it("een pagina van Kerkdienst Gemist als ‘kerkwebsite’ of ‘podcastfeed’ wordt met uitleg geweigerd (instelling 02-12-2026)", async () => {
    await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL });
    const a = await vraag("PUT", "beheer/opnamebron", { soort: "kerkwebsite", adres: "https://kerkdienstgemist.nl/stations/123/events/456", actief: true });
    expect(a.status).toBe(422);
    expect(a.json!.melding).toMatch(/Kerkdienst Gemist/);
    const b = await vraag("PUT", "beheer/opnamebron", { soort: "rss", adres: "https://kerkdienstgemist.nl/stations/123/events/456", actief: true });
    expect(b.status).toBe(422);
    // Er is niets opgeslagen: de bron blijft leeg.
    expect((await vraag("GET", "beheer/opnamen")).json!.bron).toMatchObject({ soort: "uit", adres: "", actief: false });
  });

  it("aangezet: kijkt hoogstens eens per zes uur, toont de opnamen met voorstel en verwerkt niets vanzelf", async () => {
    const f = vi.fn(async () => new Response(HTML, { status: 200, headers: { "Content-Type": "text/html" } }));
    vi.stubGlobal("fetch", f);
    await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL });
    await vraag("PUT", "beheer/opnamebron", { soort: "kerkwebsite", adres: "https://voorbeeldkerk.example/beluister-diensten/", actief: true, eigen_predikant: "ds. A. Voorbeeld" });
    await zoekAlleOpnamen(env.GDB, nu);
    await zoekAlleOpnamen(env.GDB, nu + 3600); // binnen zes uur: niet opnieuw
    expect(f).toHaveBeenCalledTimes(1);
    expect(String((f.mock.calls[0] as unknown[])[0])).toBe("https://voorbeeldkerk.example/beluister-diensten/");
    await zoekAlleOpnamen(env.GDB, nu + 7 * 3600);
    expect(f).toHaveBeenCalledTimes(2);
    const o = (await vraag("GET", "beheer/opnamen")).json!;
    expect(o.bron).toMatchObject({ soort: "kerkwebsite", actief: true });
    expect(o.opnamen.map((x: any) => [x.datum, x.dienst, x.voorstel, x.preek_id])).toEqual([["2026-11-29", "ochtend", true, 0], ["2026-11-29", "middag", false, 0], ["2026-11-22", "ochtend", true, 0]]);
    // Geen preek of verwerking vanzelf aangemaakt.
    expect((await env.GDB.prepare("SELECT COUNT(*) AS n FROM gm_preek WHERE datum >= '2026-11-22'").first<{ n: number }>())!.n).toBe(0);
    expect((await env.GDB.prepare("SELECT COUNT(*) AS n FROM gm_verwerking").first<{ n: number }>())!.n).toBe(0);
    // Een bestaande preek voor die dienst wordt herkend.
    const p = await vraag("POST", "beheer/preek", { datum: "2026-11-29", dienst: "ochtend", titel: "Proef" });
    const o2 = (await vraag("GET", "beheer/opnamen")).json!;
    expect(o2.opnamen[0].preek_id).toBe(p.json!.id);
  });

  it("een bron die niet antwoordt geeft een duidelijke melding en geen lege lijst over een goede heen", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(RSS, { status: 200 })));
    await vraag("POST", "beheer/inloggen", { sleutel: SLEUTEL });
    await vraag("PUT", "beheer/opnamebron", { soort: "rss", adres: "https://media.example/feed.rss", actief: true });
    expect((await vraag("POST", "beheer/opnamen/zoek")).json!.aantal).toBe(2);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("weg", { status: 503 })));
    const r = (await vraag("POST", "beheer/opnamen/zoek")).json!;
    expect(r.fout).toMatch(/lukte niet: de bron gaf 503/);
    const o = (await vraag("GET", "beheer/opnamen")).json!;
    expect(o.fout).toMatch(/503/);
    expect(o.opnamen.length).toBe(2);
  });
});
