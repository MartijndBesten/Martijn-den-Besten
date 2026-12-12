// Het beeldmerk van Bijbelreis (H3) en zijn doorvoering. De centrale bron staat in merk/ (beeldmerk, dromedaris,
// kleuren, animaties); scripts/merk-bouw.mjs maakt daaruit alles wat het beeldmerk toont. Deze tests bewaken dat
// - alles wat gemaakt is nog bij de bron hoort (niemand wijzigde een kopie met de hand);
// - het vorige beeldmerk (de oude kameel, de ster in een ring) nergens is achtergebleven;
// - de regels van het beeldmerk gelden: uitgespaarde dromedaris, onder de 48 pixels alleen de ster.
import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { beeldmerk, beeldmerkVoorMaat, beeldmerkLevend, icoon, favicon, H3, DROMEDARIS_VANAF, VERHOUDING } from "../merk/beeldmerk.js";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { K, THEMA, cssKleuren } from "../merk/kleuren.js";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { reisgenootSvg } from "../merk/reisgenoot.js";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { beeldmerk as archief, icoon as archiefIcoon } from "../merk/archief/merk.js";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { ANIMATIE } from "../merk/animatie.js";
// @ts-expect-error – gewone JavaScript-modules zonder typen
import { ANIMATIES } from "../merk/archief/animatie.js";

const lees = (p: string) => readFileSync(p, "utf8");

describe("beeldmerk: één centrale bron", () => {
  it("alles wat uit merk/ is gemaakt, hoort nog bij de bron (node scripts/merk-bouw.mjs --controleer)", () => {
    const uit = execFileSync("node", ["scripts/merk-bouw.mjs", "--controleer"], { encoding: "utf8" });
    expect(uit).toContain("alles in lijn met merk/");
  });

  it("het ontwerparchief tekent H3 met de centrale bron: precies hetzelfde beeldmerk", () => {
    for (const thema of ["donker", "licht", "inkt"]) expect(archief("h3", { thema, id: "x" })).toBe(beeldmerk({ thema, id: "x" }));
    expect(archiefIcoon("h3", { id: "x" })).toBe(icoon({ id: "x" }));
    expect(ANIMATIES.h3).toBe(ANIMATIE);
  });

  it("de pagina's nemen het beeldmerk, de kleuren en de dromedaris over uit merk/ en tekenen niets zelf", () => {
    const paginas: Record<string, string[]> = {
      "public/bijbelreis.html": ["tegel"],
      "public/bijbelreis/lessen.html": ["ster"], "public/bijbelreis/boekje.html": ["ster"], "public/bijbelreis/hulp.html": ["ster"], "public/bijbelreis/privacy.html": ["ster"],
      "public/bijbelreis/gemeente/index.html": ["los", "laden"], "public/bijbelreis/gemeente/beheer.html": ["los"],
    };
    for (const [pad, delen] of Object.entries(paginas)) {
      const html = lees(pad);
      expect([...html.matchAll(/<!-- merk:([a-z]+) -->/g)].map((m) => m[1]), pad).toEqual(delen);
      for (const d of delen) expect(html, `${pad}: ${d}`).toMatch(new RegExp(`<!-- merk:${d} --><svg [\\s\\S]+?</svg><!-- /merk:${d} -->`));
      // De nieuwe iconen, met een versie in het adres (browsers bewaren een favicon lang).
      expect(html, pad).toContain('href="/bijbelreis/favicon.svg?v=h3"');
      // Op het beginscherm van een iPhone het beeldmerk, geen letter.
      expect(html, pad).toContain('<link rel="apple-touch-icon" href="/bijbelreis/apple-touch-icon.png?v=h3" />');
    }
    // De reiziger op de kaart en het welkomstscherm vragen hun tekening aan de bundel.
    const app = lees("public/bijbelreis/app.js");
    expect(app).toContain("BRMerk.reisgenootSvg(");
    expect(app).toContain("BRMerk.icoon(");
    expect(app).toContain("BRMerk.reisband(");
    expect(lees("public/bijbelreis/gemeente/app.js")).toContain("BRMerk.reisband(");
    // De bundel en de opmaak staan vóór de code die ze gebruikt.
    for (const pad of ["public/bijbelreis.html", "public/bijbelreis/gemeente/index.html"]) {
      const html = lees(pad);
      expect(html.indexOf('src="/bijbelreis/merk.js"'), pad).toBeGreaterThan(0);
      expect(html.indexOf('src="/bijbelreis/merk.js"'), pad).toBeLessThan(html.lastIndexOf("app.js"));
      expect(html, pad).toContain('href="/bijbelreis/merk.css"');
    }
    const css = lees("public/bijbelreis/merk.css");
    expect(css).toContain(`:root{${cssKleuren()}}`);
    expect(css).toContain(".camel.walk .k-lijf{animation:");
    expect(css).toContain("prefers-reduced-motion");
  });
});

describe("beeldmerk: het vorige beeldmerk is nergens achtergebleven", () => {
  // De oude kameel van de atlas, de oude ster in een ring (Sionkerk) en hun haakjes in de opmaak.
  const OUD: [string, RegExp][] = [
    ["de oude kameel", /M6 25c0-6 4-10 9-9/],
    ["de oude ster in een ring", /M16 4l2\.6 8\.6L27 16/],
    ["de klasse van de oude kameel in de kop", /kop-kameel/],
    ["de poten van de oude kameel", /class="leg [ab]"|\.camel \.leg|\.camel \.body/],
  ];
  const overslaan = (p: string) => /(^|\/)(node_modules|dist|\.git|\.wrangler|www|generated|test-results)(\/|$)/.test(p) || p.startsWith("merk/archief") || p.startsWith("docs/") || p.startsWith("tests/bijbelreis-merk");
  function bestanden(map: string, uit: string[] = []): string[] {
    for (const naam of readdirSync(map)) {
      const p = join(map, naam);
      if (overslaan(p)) continue;
      if (statSync(p).isDirectory()) bestanden(p, uit);
      else if (/\.(html|js|mjs|cjs|ts|tsx|css|svg|json|webmanifest|storyboard|plist|md)$/.test(naam)) uit.push(p);
    }
    return uit;
  }
  it("geen spoor in de website, de Sionkerk-omgeving, de app, de scripts en de Worker", () => {
    const lijst = ["public", "apps/ios", "scripts", "worker", "src", "merk", "e2e"].filter(existsSync).flatMap((m) => bestanden(m));
    expect(lijst.length).toBeGreaterThan(200);
    const gevonden: string[] = [];
    for (const p of lijst) { const t = lees(p); for (const [wat, re] of OUD) if (re.test(t)) gevonden.push(`${p}: ${wat}`); }
    expect(gevonden).toEqual([]);
  });

  it("alleen het ontwerparchief bewaart het vorige beeldmerk, ter vergelijking", () => {
    expect(lees("merk/archief/merk.js")).toMatch(/M6 25c0-6 4-10 9-9/);
  });

  it("de favicon en de iconen zijn het nieuwe beeldmerk: dieppaars met goud", () => {
    const fav = lees("public/bijbelreis/favicon.svg");
    expect(fav).toContain(K.nacht);
    expect(fav).toContain(K.goud);
    expect(fav).not.toContain('class="kameel"'); // 64 pixels en kleiner in de tab: alleen de ster
    const staat = JSON.parse(lees("merk/beelden.json"));
    for (const p of ["public/bijbelreis/apple-touch-icon.png", "public/bijbelreis/icoon-192.png", "public/bijbelreis/icoon-512.png", "public/bijbelreis/icoon-maskable-192.png", "public/bijbelreis/icoon-maskable-512.png", "public/bijbelreis/favicon-32.png",
      "apps/ios/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", "apps/ios/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732.png"]) {
      expect(staat[p], p).toMatch(/^\d+:[0-9a-f]{16}$/);
      expect(existsSync(p), p).toBe(true);
    }
    const manifest = JSON.parse(lees("public/bijbelreis/manifest.webmanifest"));
    expect(manifest.background_color).toBe(K.nacht);
  });
});

describe("beeldmerk H3: de regels", () => {
  const dieren = (svg: string) => (svg.match(/class="kameel"/g) || []).length;

  it("de dromedaris is een echte uitsparing in de ster (een masker), geen vorm erbovenop", () => {
    const svg = beeldmerk({ id: "t" });
    expect(svg).toMatch(/<mask id="t-m"[^>]*>[\s\S]*class="kameel" fill="#000"[\s\S]*<\/mask>/);
    expect(svg).toContain('<g mask="url(#t-m)"><g class="m-ster"');
    expect(dieren(svg)).toBe(1);
    // Geen cirkel, horizon of kader: alleen de ster.
    expect(svg.slice(svg.indexOf("</defs>"))).not.toMatch(/<circle|<rect|<line/);
  });

  it("de ster is hoger dan breed (langere punten boven en onder) en blijft een ster", () => {
    expect(H3.vorm.rv).toBeGreaterThan(H3.vorm.rh);
    expect(VERHOUDING).toBeCloseTo(496 / 544, 5);
    expect(H3.afwerking).toEqual({ soort: "facet", sterkte: 0.28, licht: true });
    expect(beeldmerk({ id: "t" })).toContain('id="t-l"'); // het zachte licht uit het hart
  });

  it(`onder de ${DROMEDARIS_VANAF} pixels alleen de ster; van 48 tot 64 de dromedaris met dikkere poten`, () => {
    expect(DROMEDARIS_VANAF).toBe(48);
    expect(dieren(beeldmerkVoorMaat(16, { id: "a" }))).toBe(0);
    expect(dieren(beeldmerkVoorMaat(47, { id: "a" }))).toBe(0);
    expect(dieren(beeldmerkVoorMaat(48, { id: "a" }))).toBe(1);
    expect(beeldmerkVoorMaat(48, { id: "a" })).not.toBe(beeldmerkVoorMaat(128, { id: "a" })); // dikkere poten
    expect(dieren(favicon({ id: "f" }))).toBe(0);
    expect(dieren(icoon({ id: "i" }))).toBe(1);
  });

  it("drie kleurstellingen; in één kleur ook echt één kleur", () => {
    for (const thema of Object.keys(THEMA)) expect(beeldmerk({ thema, id: "k" })).toMatch(/^<svg xmlns/);
    const kleuren = new Set([...beeldmerk({ thema: "inkt", id: "k" }).matchAll(/fill="(#[0-9a-f]{3,6})"/gi)].map((m) => m[1].toLowerCase()));
    kleuren.delete("#fff"); kleuren.delete("#000"); // het masker
    expect([...kleuren]).toEqual([K.nacht]);
  });

  it("de bewegende versie staat stil bij ‘verminder beweging’ en heeft geen script nodig", () => {
    const svg = beeldmerkLevend({ id: "lv" });
    expect(svg).toContain("@media (prefers-reduced-motion:reduce)");
    expect(svg).toContain('<clipPath id="lv-in">');
    expect(svg).not.toContain("<script");
  });

  it("de reisgenoot is dezelfde dromedaris, met zadeldek; één bult", () => {
    const svg = reisgenootSvg({ stil: true });
    expect(dieren(svg)).toBe(1);
    expect(svg).toContain('class="k-dek"');
    expect(svg).toContain(`fill="${K.nacht}"`);
    // Dezelfde romp als in het beeldmerk.
    const romp = (s: string) => /class="k-romp" d="([^"]+)"/.exec(s)![1];
    expect(romp(svg)).toBe(romp(beeldmerk({ id: "r" })));
  });
});
