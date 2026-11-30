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

describe("voorlezen: uitspraak en alleen aangeleverde tekst", () => {
  it("spreekt Bijbelverwijzingen, HEERE en afkortingen uit zoals een voorlezer", () => {
    const w = laad("voorlezen.js");
    const u = w.GM.voorlees.uitspraak;
    expect(u("Lees 2 Petrus 3:3-13 samen.")).toBe("Lees tweede Petrus, hoofdstuk drie, vers drie tot dertien samen.");
    expect(u("Psalm 90:12")).toBe("Psalm negentig, vers twaalf");
    expect(u("Genesis 6-9")).toBe("Genesis, hoofdstuk zes tot negen");
    expect(u("de HEERE en de Heere Jezus")).toBe("de Here en de Here Jezus");
    expect(u("‘Uw Koninkrijk kome.’ (Mattheüs 6:10)")).toBe("Uw Koninkrijk kome., Matteüs, hoofdstuk zes, vers tien,");
    expect(w.GM.voorlees.zinnen("Het is advent. Hij komt! Wacht maar")).toEqual(["Het is advent.", "Hij komt!", "Wacht maar"]);
  });
  it("een periode kan in het beheer verborgen worden: die zondagen hebben geen naam", () => {
    const w = laad("kerkjaar.js");
    const p = w.GM.kerkjaar.periodeOp("2027-01-17", [{ sleutel: "verborgen", naam: "", van: "2027-01-06", tot: "2027-02-14" }]);
    expect(p.naam).toBe("");
    expect(p.verborgen).toBe(true);
  });
});

describe("startpagina: het beeld van de week (Europe/Amsterdam)", () => {
  const { GM } = laad("kerkjaar.js", "weekbeeld.js");
  const wb = GM.weekbeeld;
  // Fictieve gepubliceerde preken: zondag 29-11 ochtend en middag; het woensdagmoment hoort bij de ochtend.
  const ochtend = { slug: "2026-11-29-ochtend", datum: "2026-11-29", dienst: "ochtend", titel: "Ochtendthema", schrift: "2 Petrus 3:3-13", woensdag_vanaf: "2026-12-02T07:00:00+01:00" };
  const middag = { slug: "2026-11-29-middag", datum: "2026-11-29", dienst: "middag", titel: "Middagthema", schrift: "Mattheüs 11:2-6", woensdag_vanaf: null };
  const preken = [middag, ochtend];
  const op = (iso: string, lijst = preken) => wb(lijst, { nu: Date.parse(iso) });

  it("zondag: de diensten van vandaag staan voorop, ochtend vóór middag", () => {
    const b = op("2026-11-29T15:00:00+01:00");
    expect(b.modus).toBe("vandaag");
    expect(b.hoofd.map((p: any) => p.dienst)).toEqual(["ochtend", "middag"]);
    expect(b.knop.tekst).toBe("Ontdek de preek van vandaag");
    expect(b.weekNaam).toBe("Week van de eerste adventszondag");
    expect(b.bereik).toBe("29 november – 5 december");
  });
  it("maandag, dinsdag, donderdag, vrijdag: de preek van deze week", () => {
    for (const d of ["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04"]) {
      const b = op(`${d}T10:00:00+01:00`);
      expect(b.modus).toBe("week");
      expect(b.knop.tekst).toBe("Ontdek de preek van deze week");
      expect(b.knop.slug).toBe("2026-11-29-ochtend");
      expect(b.zondag).toBe("2026-11-29");
    }
  });
  it("woensdag: Even stilstaan zodra het zichtbaar is (07:00), daarvoor gewoon de week", () => {
    expect(op("2026-12-02T06:30:00+01:00").modus).toBe("week");
    const b = op("2026-12-02T07:30:00+01:00");
    expect(b.modus).toBe("woensdag");
    expect(b.woensdag.slug).toBe("2026-11-29-ochtend");
    expect(b.woensdagZichtbaar).toBe(true);
  });
  it("zaterdag: voorbereiding alleen als er voor morgen al een gepubliceerde preek is", () => {
    const zonder = op("2026-12-05T10:00:00+01:00");
    expect(zonder.modus).toBe("week");
    expect(zonder.morgen).toEqual([]);
    const morgen = { slug: "2026-12-06-ochtend", datum: "2026-12-06", dienst: "ochtend", titel: "Tweede advent", schrift: "Jesaja 40:1-11" };
    const met = op("2026-12-05T10:00:00+01:00", [morgen, ...preken]);
    expect(met.modus).toBe("zaterdag");
    expect(met.morgenTitel).toBe("Tweede adventszondag");
    expect(met.knop.slug).toBe("2026-11-29-ochtend"); // de preek van deze week blijft de hoofdknop
  });
  it("nieuwe zondag, nieuwe preek nog niet gepubliceerd: de laatste preek blijft bereikbaar", () => {
    const b = op("2026-12-06T10:00:00+01:00");
    expect(b.zondag).toBe("2026-12-06");
    expect(b.weekNaam).toBe("Week van de tweede adventszondag");
    expect(b.hoofd).toEqual([]);
    expect(b.modus).toBe("laatste");
    expect(b.vorige.map((p: any) => p.slug)).toEqual(["2026-11-29-ochtend", "2026-11-29-middag"]);
    expect(b.knop.tekst).toBe("Lees de laatste preek");
    expect(b.woensdagZichtbaar).toBe(false); // geen woensdagmoment van vorige week op de voorgrond
    // maandag erna nog steeds niets nieuws
    expect(op("2026-12-07T09:00:00+01:00").modus).toBe("laatste");
  });
  it("Amsterdamse tijd: 23:30 UTC op zondag is al maandag", () => {
    const b = op("2026-11-29T23:30:00Z");
    expect(b.vandaag).toBe("2026-11-30");
    expect(b.weekdag).toBe(1);
    // zomertijd: 22:30 UTC op zondag 27 juni 2027 is maandag 00:30
    expect(wb([], { nu: Date.parse("2027-06-27T22:30:00Z") }).weekdag).toBe(1);
  });
  it("een dienst op een doordeweekse dag (Kerst) wordt de preek van vandaag", () => {
    const kerst = { slug: "2026-12-25-ochtend", datum: "2026-12-25", dienst: "ochtend", titel: "Kerst", schrift: "Lukas 2:1-20" };
    const zondag = { slug: "2026-12-20-ochtend", datum: "2026-12-20", dienst: "ochtend", titel: "Vierde advent", schrift: "Lukas 1" };
    const b = op("2026-12-25T12:00:00+01:00", [kerst, zondag]);
    expect(b.modus).toBe("vandaag");
    expect(b.hoofd[0].slug).toBe("2026-12-25-ochtend");
    expect(b.deze.map((p: any) => p.slug)).toEqual(["2026-12-25-ochtend", "2026-12-20-ochtend"]);
    expect(op("2026-12-26T12:00:00+01:00", [kerst, zondag]).knop.tekst).toBe("Ontdek de preek van deze week");
  });
  it("weeknamen door het hele kerkelijk jaar", () => {
    const naam = (iso: string) => wb([], { nu: Date.parse(iso + "T12:00:00+02:00") }).weekNaam;
    expect(naam("2027-03-28")).toBe("Week van Pasen");
    expect(naam("2027-05-23")).toBe("Week van Trinitatis");
    expect(naam("2027-05-30")).toBe("Week van de 1e zondag na Trinitatis");
    expect(naam("2027-05-09")).toBe("Week van de zondag na Hemelvaart");
    expect(naam("2026-12-27")).toBe("Week van de zondag na Kerst");
    expect(naam("2027-01-19")).toBe("Week van 17 januari"); // gewone tijd zonder naam (geen Epifanie)
    expect(naam("2027-11-21")).toBe("Week van de laatste zondag van het kerkelijk jaar");
    expect(wb.bereik("2026-12-27", "2027-01-02")).toBe("27 december 2026 – 2 januari 2027");
    expect(wb.bereik("2026-12-06", "2026-12-12")).toBe("6 – 12 december");
  });
  it("zonder preken: geen knop en geen lege onderdelen", () => {
    const b = op("2026-11-30T10:00:00+01:00", []);
    expect(b.modus).toBe("leeg");
    expect(b.knop).toBe(null);
  });
});

describe("geen Epifanie (de Sionkerk kent die periode niet)", () => {
  const w = laad("kerkjaar.js", "weekbeeld.js") as any;
  const K = w.GM.kerkjaar;
  it("de weken tussen Kerst en de lijdenstijd zijn gewone tijd zonder naam", () => {
    const p = K.periodeOp("2027-01-17");
    expect(p.sleutel).toBe("gewoon");
    expect(p.naam).toBe("");
    expect(K.zondagNaam("2027-01-17")).toBe("");
    expect(K.jaar(2026).some((x: any) => /pifanie/i.test(x.sleutel + x.naam))).toBe(false);
    expect(K.zondagen(2026).some((z: any) => /pifanie/i.test(z.naam + z.periode))).toBe(false);
  });
  it("Kerst en de lijdenstijd zelf blijven", () => {
    expect(K.periodeOp("2027-01-03").sleutel).toBe("kerst");
    expect(K.periodeOp("2027-02-14").sleutel).toBe("lijdenstijd");
  });
});

describe("sfeerbeeld bovenaan de startpagina (heldbeeld.js)", () => {
  const w = laad("kerkjaar.js", "heldbeeld.js") as any;
  const perioden = ["advent", "kerst", "winter", "lijdenstijd", "goede-vrijdag", "pasen", "hemelvaart", "pinksteren", "trinitatis", "eeuwigheid", "eigen-periode"];
  it("geeft voor elke periode geldige SVG zonder tekst, met unieke verloop-id's per tekening", () => {
    for (const p of perioden) {
      const a = w.GM.heldbeeld(p, 2), b = w.GM.heldbeeld(p, 2);
      const doc = new w.DOMParser().parseFromString(a, "image/svg+xml");
      expect(doc.getElementsByTagName("parsererror").length, p).toBe(0);
      expect(doc.documentElement.getAttribute("viewBox"), p).toBe("0 0 800 600");
      expect(doc.getElementsByTagName("text").length, p).toBe(0);
      const ids = (s: string) => [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      expect(ids(a).filter((x) => ids(b).includes(x)), p).toEqual([]); // twee tekeningen op één pagina botsen niet
    }
  });
  it("respecteert ‘minder beweging’", () => {
    expect(w.GM.heldbeeld("advent", 1)).toMatch(/prefers-reduced-motion:reduce\)\{\.hb-tw\{animation:none\}/);
  });
});
