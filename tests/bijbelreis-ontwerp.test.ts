// Beeldmerk-ontwerpen en de tijdelijke ontwerpstudio (ontwerp/, docs/bijbelreis-beeldmerk/README.md):
// - de studio op bijbelreis.nl/ontwerp is alleen met de toegangscode te openen;
// - de vijf ontwerpen leveren geldige, losstaande SVG's;
// - de kameel loopt zoals beschreven: telgang, voeten op de grond en zonder glijden.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { maakBijbelreisWorker, type Bestanden } from "../worker/bijbelreis-app";
// @ts-expect-error gewone JavaScript-modules zonder typen
import { beeldmerk, icoon, favicon, LETTERS, RONDE1, RONDE2, ONTWERPEN, baanDoorSter, sterSlank } from "../ontwerp/merk.js";
// @ts-expect-error gewone JavaScript-modules zonder typen
import { houding, kogel, loopCss, LOOP, POSE } from "../ontwerp/kameel.js";
// @ts-expect-error gewone JavaScript-modules zonder typen
import { bestandenVan, svgReisgenoot } from "../ontwerp/bestanden.js";

const CODE = "TestCodeVoorDeStudio2026";
const HASH = createHash("sha256").update(`ontwerp|${CODE}`).digest("hex");
const FILES: Bestanden = {
  "/bijbelreis.html": ["text/html; charset=utf-8", "a1", btoa("<!doctype html><title>atlas</title>")],
  "/ontwerp/index.html": ["text/html; charset=utf-8", "o1", btoa("<!doctype html><title>studio</title>")],
  "/ontwerp/merk.js": ["text/javascript; charset=utf-8", "o2", btoa("export const merk = 1;")],
};
const REGELS = [{ pattern: "/*", headers: { "Content-Security-Policy": "default-src 'self'" } }];
const worker = maakBijbelreisWorker(FILES, REGELS, {}, {}, [], HASH) as unknown as { fetch: (r: Request, env?: unknown, ctx?: unknown) => Promise<Response> };
const haal = (pad: string, init: RequestInit = {}) => worker.fetch(new Request("https://bijbelreis.nl" + pad, init), {}, { waitUntil() {} });

describe("ontwerpstudio: afgeschermd achter een toegangscode", () => {
  it("zonder code: een codevraag op /ontwerp en niets op de bestanden", async () => {
    const r = await haal("/ontwerp");
    expect(r.status).toBe(401);
    const html = await r.text();
    expect(html).toContain("Toegangscode");
    expect(html).not.toContain("studio");
    expect(r.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(r.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await haal("/ontwerp/merk.js")).status).toBe(404);
    expect((await haal("/ontwerp/index.html")).status).toBe(404);
  });

  it("een verkeerde code of een verzonnen koekje geeft geen toegang", async () => {
    expect((await haal("/ontwerp?code=FouteCodeFouteCode123")).status).toBe(401);
    expect((await haal("/ontwerp?code=kort")).status).toBe(401);
    expect((await haal("/ontwerp", { headers: { Cookie: "br_ontwerp=FouteCodeFouteCode123" } })).status).toBe(401);
    expect((await haal("/ontwerp/merk.js", { headers: { Cookie: "br_ontwerp=FouteCodeFouteCode123" } })).status).toBe(404);
  });

  it("de juiste code zet een koekje en haalt de code uit het adres; daarna zijn pagina en bestanden bereikbaar", async () => {
    const r = await haal(`/ontwerp?code=${CODE}`);
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/ontwerp");
    const koek = r.headers.get("Set-Cookie") ?? "";
    expect(koek).toMatch(/^br_ontwerp=TestCodeVoorDeStudio2026; Path=\/ontwerp; HttpOnly; Secure; SameSite=Lax; Max-Age=\d+$/);
    const met = { headers: { Cookie: koek.split(";")[0] } };
    const pagina = await haal("/ontwerp", met);
    expect(pagina.status).toBe(200);
    expect(await pagina.text()).toContain("studio");
    expect(pagina.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(pagina.headers.get("Cache-Control")).toBe("private, no-store");
    expect(pagina.headers.get("Content-Security-Policy")).toBe("default-src 'self'");
    const js = await haal("/ontwerp/merk.js", met);
    expect(js.status).toBe(200);
    expect(js.headers.get("Content-Type")).toContain("javascript");
    expect((await haal("/ontwerp/bestaat-niet.js", met)).status).toBe(404);
    expect((await haal("/ontwerp", { ...met, method: "POST" })).status).toBe(405);
  });

  it("de rest van de site merkt er niets van, en de code staat nergens in de broncode", async () => {
    expect((await haal("/")).status).toBe(200);
    const bron = readFileSync("worker/bijbelreis-app.ts", "utf8");
    expect(bron).toMatch(/const ONTWERP_HASH = "[0-9a-f]{64}"/);
    // De studio staat buiten public/: niet op de hoofdsite, niet in de app en niet in de offline-lijst van de atlas.
    expect(existsSync("public/ontwerp")).toBe(false);
    expect(existsSync("public/bijbelreis/ontwerp")).toBe(false);
    expect(readFileSync("ontwerp/index.html", "utf8")).toContain('name="robots" content="noindex, nofollow"');
  });
});

describe("de ontwerpen (ronde 1: A–E, ronde 2: F–J): geldige, losstaande SVG's", () => {
  const goed = (svg: string) => {
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="/);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).not.toMatch(/NaN|undefined|null/);
    expect(svg).not.toMatch(/<(script|image|foreignObject|text)\b|href=/); // geen tekst, script of verwijzing naar buiten
    // Elke verwijzing naar een verloop of uitsnede bestaat ook in het bestand zelf.
    const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids.has(m[1])).toBe(true);
    for (const tag of ["g", "svg", "defs", "clipPath", "mask", "linearGradient", "radialGradient"]) {
      expect((svg.match(new RegExp(`<${tag}[ >]`, "g")) ?? []).length).toBe((svg.match(new RegExp(`</${tag}>`, "g")) ?? []).length);
    }
  };
  it("zijn er tien: A tot en met E en F tot en met J", () => {
    expect(LETTERS).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]);
    expect(RONDE1).toEqual(["a", "b", "c", "d", "e"]);
    expect(RONDE2).toEqual(["f", "g", "h", "i", "j"]);
    for (const l of LETTERS) expect(ONTWERPEN[l].naam.length).toBeGreaterThan(5);
  });
  it.each(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"])("ontwerp %s: beeldmerk in drie kleurstellingen, app-icoon en favicon", (l) => {
    for (const thema of ["donker", "licht", "inkt"]) goed(beeldmerk(l, { thema }));
    goed(beeldmerk(l, { klein: true }));
    goed(beeldmerk(l, { anim: true }));
    const tegel = icoon(l);
    goed(tegel);
    // Het app-icoon is een volle vierkante tegel zonder afgeronde hoeken (de winkel rondt zelf af) en zonder tekst.
    expect(tegel).toContain('viewBox="0 0 512 512"');
    expect(tegel).toMatch(/<rect width="512" height="512" rx="0"/);
    goed(favicon(l));
    expect(favicon(l)).toMatch(/<rect width="512" height="512" rx="1\d\d/);
  });
  it("twee beeldmerken op één pagina delen geen id's", () => {
    const ids = (s: string) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    const a = ids(beeldmerk("c")), b = ids(beeldmerk("c"));
    expect(a.length).toBeGreaterThan(0);
    for (const id of a) expect(b).not.toContain(id);
  });
  it("in één kleur gebruikt een ontwerp ook echt maar één kleur (plus de achtergrond voor uitsparingen)", () => {
    for (const l of LETTERS) {
      const kleuren = new Set([...beeldmerk(l, { thema: "inkt" }).matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((m) => m[1]));
      kleuren.delete("#f8f4ec");
      expect([...kleuren]).toEqual(["#241638"]);
    }
  });
  it("de losse bestanden per ontwerp, met de wandelende versie voor de ontwerpen met een kameel", () => {
    expect(Object.keys(bestandenVan("a"))).toEqual(["beeldmerk-a-goud.svg", "beeldmerk-a-licht.svg", "beeldmerk-a-eenkleur.svg", "app-icoon-a.svg", "favicon-a.svg"]);
    for (const l of ["b", "c", "d", "e", "f", "g", "h", "i", "j"]) {
      const b = bestandenVan(l);
      expect(Object.keys(b)).toContain(`beeldmerk-${l}-wandelend.svg`);
      expect(b[`beeldmerk-${l}-wandelend.svg`]).toContain("@media (prefers-reduced-motion:reduce)");
      for (const inhoud of Object.values(b) as string[]) expect(inhoud.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<svg ')).toBe(true);
    }
  });
});

describe("ronde 2: ster en kameel als één beeldmerk", () => {
  it("de kameel is een echte uitsparing (masker), zonder cirkel, horizon of kader", () => {
    for (const l of RONDE2) {
      const svg = beeldmerk(l);
      expect(svg).toMatch(/<mask id="[^"]+-m"/);
      expect(svg).toMatch(/<g mask="url\(#[^)]+-m\)"><g class="m-ster"/);
      expect(svg).not.toMatch(/<circle class="m-(rand|venster)"|class="m-(weg|duin|keien)"/);
      // De uitsparing is zwart in het masker; de ster zelf bevat geen kameel in een kleur.
      expect(svg).toMatch(/<mask [^>]*>.*<g class="kameel" fill="#000"/s);
    }
  });

  it("in beweging is de kameel een vorm in de kleur van de achtergrond, afgesneden op de ster (werkt in elke browser)", () => {
    for (const l of RONDE2) {
      const svg = beeldmerk(l, { anim: true });
      expect(svg).not.toContain("<mask");
      expect(svg).toMatch(/<g clip-path="url\(#[^)]+-in\)"><g class="m-kameel"/);
      expect(svg).toContain('<g class="kameel" fill="#241638"');
      expect(beeldmerk(l, { anim: true, gat: "#101010" })).toContain('<g class="kameel" fill="#101010"');
    }
  });

  it("de ster blijft een ster: de zijden zijn duidelijk hol, de punten slank", () => {
    // Het punt halverwege een zijde (op de diagonaal) ligt bij een ruit op 0,50 van de punt; bij deze sterren ruim daarbinnen.
    const hol = (pad: string, rh: number, rv: number) => {
      const c = /M256,[\d.]+ (?:C|Q)([\d., -]+?) (\d[\d.]*),256/.exec(pad)!;
      const g = c[1].trim().split(/[ ,]+/).map(Number), eind = [+c[2], 256], begin = [256, 256 - rv];
      const m = g.length === 4
        ? [(begin[0] + 3 * g[0] + 3 * g[2] + eind[0]) / 8, (begin[1] + 3 * g[1] + 3 * g[3] + eind[1]) / 8]
        : [(begin[0] + 2 * g[0] + eind[0]) / 4, (begin[1] + 2 * g[1] + eind[1]) / 4];
      return Math.max((m[0] - 256) / rh, (256 - m[1]) / rv);
    };
    const vormen: Record<string, [number, number]> = { f: [152, 184], g: [210, 246], h: [240, 240], i: [204, 244], j: [250, 205] };
    for (const l of RONDE2) {
      const pad = /class="m-stervorm" d="([^"]+)"/.exec(beeldmerk(l))![1];
      expect(hol(pad, ...vormen[l])).toBeLessThan(0.37);
    }
    // Ter vergelijking: de volle ster van B (die als ruit werd ervaren) komt op 0,42.
    expect(hol(/class="m-stervorm" d="([^"]+)"/.exec(beeldmerk("b"))![1], 236, 236)).toBeGreaterThan(0.4);
    expect(sterSlank(256, 256, 200, 200, 0.08, 0.5).facetten).toHaveLength(8);
  });

  it("de baan door de ster: onzichtbaar begin en eind even ver van de rustplek, binnen de punten van de ster", () => {
    expect(baanDoorSter("a")).toBeNull();
    for (const l of RONDE2) {
      const b = baanDoorSter(l);
      expect(b.start).toBeLessThan(b.rust);
      expect(b.rust - b.start).toBeCloseTo(b.eind - b.rust, 6);
      expect(b.lang).toBeGreaterThan(200);
      const wandelend = bestandenVan(l)[`beeldmerk-${l}-wandelend.svg`] as string;
      expect(wandelend).toContain("@keyframes lv-door");
      expect(wandelend).toContain("@keyframes lv-zicht{0%{opacity:0}30%{opacity:1}70%{opacity:1}100%{opacity:0}}");
    }
  });
});

describe("de kameel: een echte loop", () => {
  const POTEN = ["vn", "an", "vv", "av"];
  const stappen = Array.from({ length: 200 }, (_, i) => i / 200);

  it("telgang: de poten aan dezelfde kant gaan samen, de andere kant een halve pas later", () => {
    let samen = 0, kruis = 0;
    for (const f of stappen) {
      const los = (p: string) => !kogel(f, p).steunt;
      if (los("vn") && los("an")) samen++;
      if (los("vn") && los("av")) kruis++;
    }
    // Voor- en achterpoot aan dezelfde kant zijn het grootste deel van hun zwaai tegelijk los; kruiselings bijna nooit.
    expect(samen).toBeGreaterThan(60);
    expect(kruis).toBeLessThan(15);
    // De achterpoot komt een fractie eerder neer dan de voorpoot aan dezelfde kant.
    const neer = (p: string) => stappen.find((f, i) => kogel(f, p).steunt && !kogel(stappen[(i + 199) % 200], p).steunt);
    expect(((neer("vn") as number) - (neer("an") as number) + 1) % 1).toBeCloseTo(0.06, 2);
  });

  it("een voet die staat, staat op de grond en ligt plat", () => {
    for (const f of stappen) for (const p of POTEN) {
      const k = kogel(f, p);
      if (!k.steunt) continue;
      expect(Math.abs(k.y - k.grond)).toBeLessThan(0.05);
      expect(Math.abs(k.zool)).toBeLessThanOrEqual(9.01); // plat; alleen vlak voor het optillen komt de hiel los
    }
  });

  it("geen glijdende voeten: loopt de kameel één schrede per cyclus, dan blijft een staande voet op zijn plek", () => {
    for (const p of POTEN) {
      let vorige: number | null = null;
      for (const f of stappen) {
        const k = kogel(f, p);
        const wereld = k.x + f * LOOP.schrede; // plek op de grond
        if (k.steunt && vorige !== null) expect(Math.abs(wereld - vorige)).toBeLessThan(0.05);
        vorige = k.steunt ? wereld : null;
      }
    }
  });

  it("tijdens de zwaai komt de voet los van de grond en buigt de poot (voorknie naar voren, hak naar achteren)", () => {
    for (const p of POTEN) {
      const los = stappen.map((f) => ({ f, k: kogel(f, p), h: houding(f)[p] })).filter((x) => !x.k.steunt);
      const hoogst = Math.max(...los.map((x) => x.k.grond - x.k.y));
      expect(hoogst).toBeGreaterThan(6);
      expect(hoogst).toBeLessThan(14);
      const buiging = los.map((x) => x.h.o);
      // Het onderbeen draait ten opzichte van het bovenbeen: bij de voorpoot naar achteren (+), bij de achterpoot naar voren (−).
      if (p[0] === "v") expect(Math.max(...buiging)).toBeGreaterThan(25);
      else expect(Math.min(...buiging)).toBeLessThan(-15);
    }
  });

  it("de logohouding staat met alle vier de voeten op de grond; de romp deint licht", () => {
    for (const p of POTEN) expect(kogel(POSE, p).steunt).toBe(true);
    const zak = stappen.map((f) => houding(f).zak);
    expect(Math.min(...zak)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...zak)).toBeLessThan(4.5);
  });

  it("de CSS-loop (zonder JavaScript) staat stil bij ‘verminder beweging’ en begint en eindigt in dezelfde houding", () => {
    const css = loopCss(".x");
    expect(css).toContain("@media (prefers-reduced-motion:reduce){.x *{animation:none!important}}");
    const eerste = /@keyframes kl-x-vn-b\{0%\{([^}]+)\}/.exec(css)?.[1], laatste = /100%\{([^}]+)\}\}@keyframes kl-x-vn-o/.exec(css)?.[1];
    expect(eerste).toBeTruthy();
    expect(laatste).toBe(eerste);
    expect(svgReisgenoot("donker")).toContain("<style>");
  });
});
