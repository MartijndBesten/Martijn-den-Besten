// Gemeenteomgeving, voorkant zonder browser: kerkelijk jaar en woordzoeker (altijd oplosbaar).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";

function laad(...bestanden: string[]) {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only" });
  for (const b of bestanden) dom.window.eval(readFileSync(`public/bijbelreis/gemeente/${b}`, "utf8"));
  return dom.window as unknown as { GM: any };
}

describe("kerkelijk jaar", () => {
  const { GM } = laad("kerkjaar.js");
  const K = GM.kerkjaar;
  it("berekent advent en Pasen", () => {
    expect(K.advent1(2026)).toBe("2026-11-29");
    expect(K.advent1(2027)).toBe("2027-11-28");
    expect(K.pasen(2027)).toBe("2027-03-28");
    expect(K.pasen(2026)).toBe("2026-04-05");
    expect(K.periodeOp("2026-11-29").sleutel).toBe("advent");
    expect(K.periodeOp("2026-12-25").sleutel).toBe("kerst");
    expect(K.periodeOp("2027-03-26").sleutel).toBe("goede-vrijdag");
    expect(K.zondagNaam("2027-05-30")).toBe("1e zondag na Trinitatis");
    expect(K.zondagen(2026).length).toBe(52);
  });
  it("eigen perioden gaan voor", () => {
    expect(K.periodeOp("2027-07-04", [{ sleutel: "serie-psalmen", naam: "Zomer: Psalmen", van: "2027-06-27", tot: "2027-08-29" }]).naam).toBe("Zomer: Psalmen");
  });
});

describe("woordzoeker", () => {
  const { GM } = laad("activiteiten.js");
  const sets = [
    ["ADVENT", "GEDULD", "BELOFTE", "NOACH", "BEKERING", "AARDE", "HEMEL", "PETRUS", "WACHTEN", "LICHT"],
    ["ark", "duif", "regenboog", "Noach", "zee"],
    ["Mattheüs", "Ezechiël", "Daniël", "Hebreeën"],
  ];
  for (const woorden of sets)
    for (const jong of [true, false])
      it(`plaatst elk woord echt in het rooster (${woorden.length} woorden, ${jong ? "jong" : "oud"})`, () => {
        const r = GM.act.woordzoekerRooster(woorden, { jong });
        expect(r.plaatsing).toHaveLength(woorden.length);
        for (const p of r.plaatsing) {
          expect(p.cellen.map(([a, b]: number[]) => r.rooster[a][b]).join("")).toBe(p.woord);
          if (jong) {
            const [a0, b0] = p.cellen[0], [a1, b1] = p.cellen[1];
            expect(a1 - a0 >= 0 && b1 - b0 >= 0 && (a1 - a0 === 0 || b1 - b0 === 0)).toBe(true);
          }
        }
        expect(r.rooster.flat().every((c: string) => /^[A-Z]$/.test(c))).toBe(true);
      });
});

describe("taalregel (besluit Martijn 29-11-2026)", () => {
  it("de woorden ‘etappe’ en ‘etappes’ komen nergens in de Bijbelreis-voorkant of het beheer voor", async () => {
    const { readdirSync } = await import("node:fs");
    const map = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? map(`${d}/${e.name}`) : /\.(js|html|css|json)$/.test(e.name) ? [`${d}/${e.name}`] : []));
    const fout = map("public/bijbelreis").filter((f) => /etappe/i.test(readFileSync(f, "utf8")));
    expect(fout).toEqual([]);
  });
});
