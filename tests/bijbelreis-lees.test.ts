// ‘Wat lees je vandaag?’ (public/bijbelreis/lees.js): de verwijzingslezer, de koppeling op overlappende versbereiken en
// het zoeken op naam. Draait op de echte inhoud van de Bijbelreis, zodat een wijziging daar hier zichtbaar wordt.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

type Range = { slug: string; c1: number; v1: number; c2: number; v2: number };
type Boek = { slug: string; naam: string; hoofdstukken: number; nt: boolean };
type Uit = { fout?: string; kandidaten: Boek[]; verwijzing: { label: string; slug: string; ranges: Range[] } | null; verhalen: { g: { nr: number; t: string; ref: string } }[]; stappen: { key: string; s: { t: string; ref: string } }[]; personen: { id: string; m: { n: string } }[]; plaatsen: { id: string; p: { n: string } }[]; verbanden: { ref: string; tekst: string; bij: string }[]; buurt: { g: { nr: number } }[]; leeg: boolean };
type Lees = { BOEKEN: Boek[]; ontleed: (t: string) => ({ label: string; slug: string; ranges: Range[]; fout?: undefined } | { fout: string; kandidaten?: Boek[] } | null); zoek: (t: string) => Uit; suggesties: (t: string, max?: number) => { soort: string; tekst: string; vul: string }[] };

const PUB = join(__dirname, "..", "public");
const html = readFileSync(join(PUB, "bijbelreis.html"), "utf8");
const ctx: { window: { BR?: { lees: Lees; geschiedenissen: { nr: number; ref: string }[]; parseRef: (r: string) => { ranges: Range[] } | null } } } = { window: {} };
// Dezelfde gegevensbestanden als de atlas laadt, in dezelfde volgorde (zonder Leaflet, het beeldmerk en het programma zelf).
const scripts = [...html.matchAll(/<script src="\/bijbelreis\/([^"]+)"/g)].map((m) => m[1]).filter((s) => /^(plaatsen|personen|verwijzing|lees)\.js$|^inhoud\/|^geschiedenissen\//.test(s));
for (const s of scripts) runInNewContext(readFileSync(join(PUB, "bijbelreis", s), "utf8").replace(/\bBR\./g, "window.BR."), ctx);
const BR = ctx.window.BR!, L = BR.lees;
const ok = (t: string) => { const v = L.ontleed(t); if (!v || v.fout) throw new Error(`niet gelezen: ${t}`); return v as { label: string; slug: string; ranges: Range[] }; };

describe("lees.js staat in de atlas", () => {
  it("wordt geladen na verwijzing.js en vóór het programma", () => {
    const alle = [...html.matchAll(/<script src="\/bijbelreis\/([^"]+)"/g)].map((m) => m[1]);
    expect(alle.indexOf("lees.js")).toBeGreaterThan(alle.indexOf("verwijzing.js"));
    expect(alle.indexOf("lees.js")).toBeLessThan(alle.indexOf("app.js"));
  });
});

describe("Bijbelboeken", () => {
  it("alle 66 boeken, 39 van het Oude en 27 van het Nieuwe Testament", () => {
    expect(L.BOEKEN).toHaveLength(66);
    expect(L.BOEKEN.filter((b) => !b.nt)).toHaveLength(39);
    expect(new Set(L.BOEKEN.map((b) => b.slug)).size).toBe(66);
  });
  it("het aantal hoofdstukken klopt met de controletekst (data/statenvertaling)", () => {
    let gecontroleerd = 0;
    for (const b of L.BOEKEN) {
      const f = join(__dirname, "..", "data", "statenvertaling", b.slug + ".json");
      if (!existsSync(f)) continue;
      expect(Object.keys(JSON.parse(readFileSync(f, "utf8")).hoofdstukken).length, b.naam).toBe(b.hoofdstukken);
      gecontroleerd++;
    }
    expect(gecontroleerd).toBeGreaterThan(20);
  });
  it("elke verwijzing van een geschiedenis hoort bij een bekend boek", () => {
    const slugs = new Set(L.BOEKEN.map((b) => b.slug));
    for (const g of BR.geschiedenissen) for (const r of BR.parseRef(g.ref)!.ranges) expect(slugs.has(r.slug), `${g.nr} ${g.ref}`).toBe(true);
  });
});

describe("een Bijbelgedeelte lezen", () => {
  it.each([
    ["Genesis 12", "genesis", [12, 1, 12, 999], "Genesis 12"],
    ["gen 12:1-9", "genesis", [12, 1, 12, 9], "Genesis 12:1–9"],
    ["Gen. 12:1–9", "genesis", [12, 1, 12, 9], "Genesis 12:1–9"],
    ["genesis 12 vers 3", "genesis", [12, 3, 12, 3], "Genesis 12:3"],
    ["Genesis 12 1-9", "genesis", [12, 1, 12, 9], "Genesis 12:1–9"],
    ["gen 12-14", "genesis", [12, 1, 14, 999], "Genesis 12–14"],
    ["Gen 12:1-13:4", "genesis", [12, 1, 13, 4], "Genesis 12:1–13:4"],
    ["1 sam 17", "1samuel", [17, 1, 17, 999], "1 Samuël 17"],
    ["1sam17:4", "1samuel", [17, 4, 17, 4], "1 Samuël 17:4"],
    ["I Samuël 17", "1samuel", [17, 1, 17, 999], "1 Samuël 17"],
    ["2 Kon. 5:1 t/m 14", "2koningen", [5, 1, 5, 14], "2 Koningen 5:1–14"],
    ["ps 23", "psalmen", [23, 1, 23, 999], "Psalmen 23"],
    ["Psalm 119:105", "psalmen", [119, 105, 119, 105], "Psalmen 119:105"],
    ["matt 5:3-12", "mattheus", [5, 3, 5, 12], "Mattheüs 5:3–12"],
    ["Lucas 2", "lukas", [2, 1, 2, 999], "Lukas 2"],
    ["joh 3:16", "johannes", [3, 16, 3, 16], "Johannes 3:16"],
    ["Joh. 3 : 16", "johannes", [3, 16, 3, 16], "Johannes 3:16"],
    ["hand 9:1–19", "handelingen", [9, 1, 9, 19], "Handelingen 9:1–19"],
    ["Openbaring 21", "openbaring", [21, 1, 21, 999], "Openbaring 21"],
    ["Judas 5", "judas", [1, 5, 1, 5], "Judas 5"],
    ["Ruth", "ruth", [1, 1, 999, 999], "Ruth"],
    ["hebr 11:8", "hebreeen", [11, 8, 11, 8], "Hebreeën 11:8"],
  ])("%s", (invoer, slug, [c1, v1, c2, v2], label) => {
    const v = ok(invoer);
    expect(v.slug).toBe(slug);
    expect(v.ranges[0]).toMatchObject({ c1, v1, c2, v2 });
    expect(v.label).toBe(label);
  });
  it("een hoofdstuk dat niet bestaat wordt geweigerd, niet stilletjes aangepast", () => {
    expect(L.ontleed("Genesis 51")).toMatchObject({ fout: "hoofdstuk" });
    expect(L.ontleed("Ruth 9:1")).toMatchObject({ fout: "hoofdstuk" });
    expect(L.ontleed("Genesis 12:9-3")).toMatchObject({ fout: "onleesbaar" });
  });
  it("een begin dat bij meer boeken past, geeft de keuze terug", () => {
    const v = L.ontleed("jo 3") as { fout: string; kandidaten: Boek[] };
    expect(v.fout).toBe("meerdere");
    expect(v.kandidaten.map((b) => b.naam)).toEqual(expect.arrayContaining(["Jozua", "Job", "Joël", "Jona", "Johannes"]));
  });
  it("een naam is geen verwijzing", () => {
    for (const t of ["Petrus", "Jericho", "de verloren zoon", "", "12", "David en Goliath"]) expect(L.ontleed(t), t).toBeNull();
  });
});

describe("koppelen op overlappende versbereiken", () => {
  it("Genesis 12 vindt de roeping van Abram, als verhaal en als reisstappen", () => {
    const u = L.zoek("Genesis 12");
    expect(u.leeg).toBe(false);
    expect(u.verhalen.length).toBeGreaterThan(0);
    for (const { g } of u.verhalen) expect(g.ref).toMatch(/Genesis/);
    expect(u.stappen.length).toBeGreaterThan(0);
    expect(u.personen.map((p) => p.m.n)).toContain("Abraham");
    expect(u.buurt).toHaveLength(0);
  });
  it("één vers vindt alleen wat dat vers bevat", () => {
    const heel = L.zoek("1 Samuël 17"), vers = L.zoek("1 Samuël 17:4");
    expect(vers.verhalen.length).toBeGreaterThan(0);
    expect(vers.verhalen.length).toBeLessThanOrEqual(heel.verhalen.length);
    const p = (c: number, v: number) => c * 1000 + Math.min(v, 999);
    for (const { g } of vers.verhalen) expect(BR.parseRef(g.ref)!.ranges.some((r) => r.slug === "1samuel" && p(r.c1, r.v1) <= p(17, 4) && p(17, 4) <= p(r.c2, r.v2)), g.ref).toBe(true);
  });
  it("elke geschiedenis wordt gevonden met haar eigen verwijzing", () => {
    for (const g of BR.geschiedenissen) {
      const eerste = g.ref.split(/;|\sen\s|\s[–-]\s/)[0].trim();
      const u = L.zoek(eerste);
      expect(u.fout, `${g.nr} ${eerste}`).toBeUndefined();
      expect(u.verhalen.map((x) => x.g.nr), `${g.nr} ${eerste}`).toContain(g.nr);
    }
  });
  it("een gedeelte zonder Bijbelreis zegt dat eerlijk en verzint niets; wat dichtbij ligt staat apart", () => {
    const u = L.zoek("Spreuken 3");
    expect(u.verhalen).toHaveLength(0);
    expect(u.stappen).toHaveLength(0);
    expect(u.personen).toHaveLength(0);
    expect(u.plaatsen).toHaveLength(0);
  });
  it("verbanden komen alleen uit verwijzingen die al in de inhoud staan", () => {
    const u = L.zoek("Romeinen 5:12");
    expect(u.verbanden.some((v) => v.bij === "Adam")).toBe(true);
  });
});

describe("zoeken op naam en suggesties", () => {
  it("een persoon, een plaats en een gebeurtenis", () => {
    expect(L.zoek("Petrus").personen.map((p) => p.m.n)).toContain("Petrus");
    expect(L.zoek("Jericho").plaatsen.map((p) => p.p.n)).toContain("Jericho");
    expect(L.zoek("Goliath").verhalen.length).toBeGreaterThan(0);
    expect(L.zoek("xyzzy").leeg).toBe(true);
  });
  it("suggesties: Bijbelboek eerst, dan personen, plaatsen en verhalen; nooit meer dan gevraagd", () => {
    const s = L.suggesties("gen");
    expect(s[0]).toMatchObject({ soort: "boek", tekst: "Genesis" });
    expect(L.suggesties("pet").map((x) => x.tekst)).toContain("Petrus");
    expect(L.suggesties("jer").some((x) => x.soort === "plaats")).toBe(true);
    expect(L.suggesties("a")).toHaveLength(0);
    expect(L.suggesties("jo", 4).length).toBeLessThanOrEqual(4);
  });
});
