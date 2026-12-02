// Een preekopname uitschrijven in het beheer (public/bijbelreis/gemeente/uitschrijven.js, docs/gemeente/README.md):
// de pagina's en koppen eromheen. Het omzetten zelf (lange MP3 in delen, opnieuw proberen, hervatten) heeft een
// browser nodig en staat in e2e/bijbelreis-uitschrijven.spec.ts.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { maakBijbelreisWorker, type Bestanden } from "../worker/bijbelreis-app";
// @ts-expect-error gewone JavaScript-module zonder typen
import { NIET_MEE } from "../apps/ios/scripts/maak-webmap.mjs";

const CSP = "default-src 'self'; img-src 'self' data: blob:; media-src 'self'; object-src 'none'";
const FILES: Bestanden = {
  "/bijbelreis.html": ["text/html; charset=utf-8", "a1", btoa("<!doctype html><title>atlas</title>")],
  "/bijbelreis/gemeente/index.html": ["text/html; charset=utf-8", "g1", btoa("<!doctype html><title>gemeente</title>")],
  "/bijbelreis/gemeente/beheer.html": ["text/html; charset=utf-8", "g2", btoa("<!doctype html><title>beheer</title>")],
};
const worker = maakBijbelreisWorker(FILES, [{ pattern: "/*", headers: { "Content-Security-Policy": CSP } }], {}, {}, ["sionkerk"]) as unknown as { fetch: (r: Request, env?: unknown, ctx?: unknown) => Promise<Response> };
const haal = (pad: string) => worker.fetch(new Request("https://bijbelreis.nl" + pad), {}, { waitUntil() {} });

describe("beheer: een opname afspelen om het preekgedeelte te kiezen", () => {
  it("alleen het beheer mag een eigen bestand afspelen (blob-adres) en de microfoon gebruiken; de rest van de site niet", async () => {
    const beheer = await haal("/sionkerk/beheer");
    expect(beheer.status).toBe(200);
    expect(beheer.headers.get("Content-Security-Policy")).toBe(CSP.replace("media-src 'self'", "media-src 'self' blob:"));
    expect(beheer.headers.get("Permissions-Policy")).toContain("microphone=(self)");
    const site = await haal("/sionkerk");
    expect(site.status).toBe(200);
    expect(site.headers.get("Content-Security-Policy")).toBe(CSP);
    expect(site.headers.get("Permissions-Policy") ?? "").not.toContain("microphone=(self)");
  });

  it("het beheer laadt het uitschrijven vóór zijn eigen programma en kiest eerst het preekgedeelte", () => {
    const html = readFileSync("public/bijbelreis/gemeente/beheer.html", "utf8");
    expect(html.indexOf("/bijbelreis/gemeente/uitschrijven.js")).toBeGreaterThan(0);
    expect(html.indexOf("/bijbelreis/gemeente/uitschrijven.js")).toBeLessThan(html.indexOf("/bijbelreis/gemeente/beheer.js"));
    const js = readFileSync("public/bijbelreis/gemeente/beheer.js", "utf8");
    expect(js).toContain("GM.uitschrijven(");
    expect(js).toContain("Welk deel is de preek?");
    expect(js).not.toContain("decodeAudioData"); // het omzetten staat op één plek
    // De openbare pagina heeft het niet nodig.
    expect(readFileSync("public/bijbelreis/gemeente/index.html", "utf8")).not.toContain("uitschrijven.js");
  });

  it("het beheer en het uitschrijven gaan niet mee in de iOS-app", () => {
    for (const f of ["gemeente/beheer.html", "gemeente/beheer.js", "gemeente/beheer.css", "gemeente/uitschrijven.js"]) expect(NIET_MEE.has(f), f).toBe(true);
  });
});
