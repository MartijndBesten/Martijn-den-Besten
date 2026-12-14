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
  it("één centrale preek per zondag: voorop op de startpagina, en het woensdagmoment hoort erbij (besluit 01-12-2026)", () => {
    // Zonder aanwijzing: de eerste dienst. Met de middag als centrale preek (en een eigen woensdagmoment): de middag.
    const mWs = { ...middag, centraal: true, woensdag_vanaf: "2026-12-02T07:00:00+01:00" };
    const b = op("2026-12-01T10:00:00+01:00", [mWs, ochtend]);
    expect(b.hoofd.map((p: any) => p.dienst)).toEqual(["middag", "ochtend"]);
    expect(b.knop.slug).toBe("2026-11-29-middag");
    expect(b.woensdag.slug).toBe("2026-11-29-middag");
    // Centrale preek zonder woensdagmoment: het woensdagmoment van de andere dienst blijft zichtbaar.
    const c = op("2026-12-02T07:30:00+01:00", [{ ...middag, centraal: true }, ochtend]);
    expect(c.woensdag.slug).toBe("2026-11-29-ochtend");
    // Eén preek: gewoon die preek.
    const een = op("2026-12-01T10:00:00+01:00", [ochtend]);
    expect(een.hoofd.length).toBe(1);
    expect(een.woensdag.slug).toBe("2026-11-29-ochtend");
  });
  it("terugblik: de centrale preek van de vorige zondag, alleen zodra er deze week een preek is (06-12-2026)", () => {
    const tweede = { slug: "2026-12-06-ochtend", datum: "2026-12-06", dienst: "ochtend", titel: "Echte troost", schrift: "Jesaja 40:1-11", woensdag_vanaf: null };
    // Deze week nog niets gepubliceerd: geen terugblik (de vorige preek is dan zelf ‘de laatste preek’).
    expect(op("2026-12-06T09:00:00+01:00").terugblik).toBe(null);
    // Wel een preek deze week: de centrale preek van 29-11 (hier de middag), anders de eerste dienst.
    expect(op("2026-12-06T12:00:00+01:00", [tweede, middag, ochtend]).terugblik.slug).toBe("2026-11-29-ochtend");
    expect(op("2026-12-08T12:00:00+01:00", [tweede, { ...middag, centraal: true }, ochtend]).terugblik.slug).toBe("2026-11-29-middag");
    // De allereerste preek heeft geen terugblik.
    expect(op("2026-11-30T12:00:00+01:00").terugblik).toBe(null);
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

// Platen van het prentenboek (platen.js): een plaat komt alleen in beeld als het hele bestand binnen is. Dit bewaakt de
// fout van 29–30 november 2026 (alleen de bovenste strook te zien na een trage of afgebroken verbinding).
describe("platen laden: nooit een halve plaat (platen.js)", () => {
  const jpeg = (n = 3000) => { const b = new Uint8Array(n).fill(0x55); b.set([0xff, 0xd8, 0xff, 0xe0]); b.set([0xff, 0xd9], n - 2); return b; };
  const webp = (n = 3000) => { const b = new Uint8Array(n).fill(7); b.set([0x52, 0x49, 0x46, 0x46, (n - 8) & 255, ((n - 8) >> 8) & 255, 0, 0, 0x57, 0x45, 0x42, 0x50]); return b; };
  const adres = (pad: string) => "https://bijbelreis.nl/api/g/sionkerk" + pad;
  const varianten = [{ id: 102, b: 1024, f: "webp", g: 120000 }, { id: 101, b: 768, f: "webp", g: 80000 }, { id: 103, b: 768, f: "jpeg", g: 95000 }];

  /** Een pagina met platen.js en een nagebootst netwerk: `antwoord(url, n)` geeft per aanvraag { status?, bytes, lengte? }. */
  function pagina(antwoord: (url: string, n: number) => { status?: number; bytes?: Uint8Array; lengte?: number } | "weg", kanWebp = true) {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", { runScripts: "outside-only", url: "https://bijbelreis.nl/sionkerk" });
    const w = dom.window as any;
    const vragen: string[] = [];
    w.fetch = (url: string) => {
      vragen.push(url);
      const a = antwoord(url, vragen.filter((x) => x === url).length);
      if (a === "weg") return Promise.reject(new TypeError("Failed to fetch"));
      const status = a.status ?? 200, bytes = a.bytes ?? new Uint8Array(0);
      return Promise.resolve({
        ok: status >= 200 && status < 300, status,
        headers: { get: (k: string) => (k === "Content-Length" ? String(a.lengte ?? bytes.length) : k === "Content-Type" ? (bytes[0] === 0x52 ? "image/webp" : "image/jpeg") : null) },
        arrayBuffer: () => Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
      });
    };
    // Een <img> die ‘laadt’ zoals een browser: het WebP-proefbeeld naar keuze, een blob altijd (de bytes zijn dan al gecontroleerd).
    w.Image = class { onload: null | (() => void) = null; onerror: null | (() => void) = null; width = 0; naturalWidth = 0; _s = "";
      set src(v: string) { this._s = v; const goed = v.startsWith("blob:") || kanWebp; setTimeout(() => { if (goed) { this.width = v.startsWith("data:") ? 1 : 1024; this.naturalWidth = this.width; this.onload && this.onload(); } else this.onerror && this.onerror(); }, 0); }
      get src() { return this._s; }
    };
    let blobs = 0;
    w.URL.createObjectURL = () => `blob:https://bijbelreis.nl/${++blobs}`;
    w.URL.revokeObjectURL = () => {};
    w.eval(readFileSync("public/bijbelreis/gemeente/platen.js", "utf8"));
    Object.assign(w.GM.platen.instellingen, { pauzes: [0, 1, 1, 1], wachttijd: 2000 });
    const laad = (extra: Record<string, unknown> = {}) => w.GM.platen.laad({ id: 55, varianten, alt: "Johannes bij de Jordaan", nodig: 700, voorrang: true, adres, app: false, ...extra });
    return { P: w.GM.platen, vragen, laad };
  }
  const kort = (u: string) => u.replace(/.*\/kleurplaat\//, "");

  it("herkent een volledig bestand en een afgekapt bestand (JPEG, WebP, PNG; ook als de lengte niet klopt)", () => {
    const { P } = pagina(() => ({ bytes: jpeg() }));
    expect(P.heel(jpeg(), 3000)).toBe(true);
    expect(P.heel(jpeg(), 0)).toBe(true);
    expect(P.heel(jpeg().subarray(0, 1200), 0)).toBe(false); // het einde ontbreekt: de strook die bleef staan
    expect(P.heel(jpeg(), 5000)).toBe(false); // minder bytes ontvangen dan de server aankondigde
    expect(P.heel(webp(), 3000)).toBe(true);
    expect(P.heel(webp().subarray(0, 1200), 0)).toBe(false);
    expect(P.heel(new Uint8Array(3000), 3000)).toBe(false);
  });

  it("kiest de snelle versie die bij het scherm past, WebP als dat kan, en houdt het origineel als terugval", () => {
    const { P } = pagina(() => ({ bytes: jpeg() }));
    const urls = (nodig: number, w: boolean, v = varianten) => P.bronnen(55, v, nodig, w, adres).map((x: { url: string }) => kort(x.url));
    expect(urls(700, true)).toEqual(["101.webp", "55.jpg"]); // telefoon
    expect(urls(1500, true)).toEqual(["102.webp", "55.jpg"]); // tablet, desktop
    expect(urls(700, false)).toEqual(["103.jpg", "55.jpg"]); // browser zonder WebP
    expect(urls(700, true, [])).toEqual(["55.jpg"]); // nog geen snelle versies
  });

  it("probeert het opnieuw na een afgebroken download en toont pas een volledige plaat", async () => {
    const p = pagina((_url, n) => (n <= 2 ? { bytes: webp().subarray(0, 1200), lengte: 3000 } : { bytes: webp() }));
    const r = await p.laad();
    expect(r.url).toMatch(/^blob:/);
    expect(r.img.alt).toBe("Johannes bij de Jordaan");
    expect(p.vragen.map(kort)).toEqual(["101.webp", "101.webp", "101.webp"]);
  });

  it("geeft na vier mislukte pogingen een fout (de laatste poging met het origineel), nooit een half beeld", async () => {
    const p = pagina(() => ({ bytes: jpeg().subarray(0, 1200), lengte: 3000 }));
    await expect(p.laad()).rejects.toThrow("onvolledig");
    expect(p.vragen.map(kort)).toEqual(["101.webp", "101.webp", "101.webp", "55.jpg"]);
    const zonderNet = pagina(() => "weg");
    await expect(zonderNet.laad()).rejects.toThrow();
    expect(zonderNet.vragen).toHaveLength(4);
  });

  it("valt meteen terug op het origineel als de snelle versie niet bestaat of niet te tonen is", async () => {
    const weg = pagina((url) => (/101\.webp/.test(url) ? { status: 404 } : { bytes: jpeg() }));
    await weg.laad();
    expect(weg.vragen.map(kort)).toEqual(["101.webp", "55.jpg"]);
    // Een toestel zonder WebP krijgt de JPEG-variant.
    const oud = pagina(() => ({ bytes: jpeg() }), false);
    await oud.laad();
    expect(oud.vragen.map(kort)).toEqual(["103.jpg"]);
  });

  it("het prentenboek zet geen <img> met een netwerkadres in de pagina en wacht met voorlezen op de plaat", () => {
    const app = readFileSync("public/bijbelreis/gemeente/app.js", "utf8");
    const boek = app.slice(app.indexOf("function prentenboek("), app.indexOf("function kinderen("));
    expect(boek.length).toBeGreaterThan(2000);
    expect(boek).toContain("GM.platen.laad(");
    expect(boek).not.toMatch(/el\("img"/); // platen komen alleen via platen.js (volledig en gedecodeerd) in beeld
    expect(boek).not.toContain("data-src");
    expect(boek).toMatch(/plaatKlaar\(n\)\.then\(naTekenen\)\.then\(begin/); // voorlezen begint na de plaat
    expect(boek).toMatch(/plaatKlaar\(n \+ 1\)\.then/); // doorbladeren pas als de volgende plaat klaarstaat
    const html = readFileSync("public/bijbelreis/gemeente/index.html", "utf8");
    expect(html.indexOf("gemeente/platen.js")).toBeGreaterThan(0);
    expect(html.indexOf("gemeente/platen.js")).toBeLessThan(html.indexOf("gemeente/app.js"));
  });

  it("stopt met proberen als het boek gesloten is", async () => {
    let dicht = false;
    const p = pagina(() => { dicht = true; return { bytes: jpeg().subarray(0, 1200), lengte: 3000 }; });
    await expect(p.laad({ gestopt: () => dicht })).rejects.toThrow();
    expect(p.vragen).toHaveLength(1);
  });
});

// Lichtbeeld Derde Advent 2026: een wereld met een scheur waardoor Gods licht valt, in stappen.
describe("lichtbeeld (lichtbeeld.js)", () => {
  const w = laad("activiteiten.js", "lichtbeeld.js") as any;
  const fasen = ["donker", "gebed", "opening", "komst", "kruis", "wederkomst"];
  const lb = { titel: "Licht door de scheur", intro: "i", slot: "Slot", stappen: fasen.map((f, i) => ({ fase: f, kop: "Kop " + (i + 1), tekst: "Tekst " + f, jong: "Jong " + f, ref: "Jesaja 64:1" })) };
  it("legt zes beelden zonder tekst op elkaar en stapt vooruit en terug", () => {
    const s = w.GM.lichtbeeld(lb, { adventsweek: 3 });
    w.document.body.append(s);
    const platen = [...s.querySelectorAll(".lb-beeld img.lb-plaat")] as any[];
    expect(platen.map((i) => i.getAttribute("data-fase"))).toEqual(fasen);
    expect(platen.every((i) => i.getAttribute("alt") === "" && /^\/bijbelreis\/gemeente\/lichtbeeld\/[a-z]+\.webp$/.test(i.getAttribute("src")))).toBe(true);
    expect(platen.filter((i) => i.classList.contains("aan")).length).toBe(1);
    expect(s.querySelector(".lb-beeld").getAttribute("aria-label")).toMatch(/gesloten wolkendek/);
    expect(s.getElementsByTagName("text").length).toBe(0);
    expect(s.textContent).toMatch(/Stap 1 van 6/);
    expect(s.textContent).toMatch(/Kop 1/);
    const knoppen = [...s.querySelectorAll("button")] as any[];
    const volgende = knoppen.find((b) => /Volgende/.test(b.textContent));
    for (let i = 0; i < 5; i++) volgende.click();
    expect(s.textContent).toMatch(/Stap 6 van 6/);
    expect(s.textContent).toMatch(/Slot/);
    expect(platen.every((i) => i.classList.contains("aan"))).toBe(true);
    const vorige = knoppen.find((b) => /Vorige/.test(b.textContent));
    vorige.click();
    expect(s.textContent).toMatch(/Stap 5 van 6/);
    expect(platen.filter((i) => i.classList.contains("aan")).length).toBe(5);
    const stip = s.querySelector('[aria-current="step"]');
    expect(stip).toBeTruthy();
    s.remove();
  });
  it("biedt de korte film (alleen op verzoek, niet in de app) aan zonder autoplay, met download", () => {
    expect(w.GM.lichtbeeld(lb, { adventsweek: 3 }).querySelector(".lb-film")).toBeNull();
    const s = w.GM.lichtbeeld(lb, { adventsweek: 3, film: true });
    const v = s.querySelector(".lb-film video");
    expect(v).toBeTruthy();
    expect(v.hasAttribute("autoplay")).toBe(false);
    expect(v.getAttribute("preload")).toBe("none");
    expect(v.hasAttribute("playsinline")).toBe(true);
    expect(v.querySelector("source").getAttribute("src")).toBe("/bijbelreis/gemeente/lichtbeeld/scheur-de-hemel-open.mp4");
    const dl = s.querySelector(".lb-film-download");
    expect(dl.getAttribute("download")).toMatch(/\.mp4$/);
    expect(dl.textContent).toMatch(/Download \(1,5 MB\)/);
    // de knoppen staan bovenaan, direct onder de kop en vóór de uitleg
    const info = [...s.querySelector(".lb-film-info").children].map((c: any) => c.className);
    expect(info).toEqual(["lb-film-kop", "lb-film-knoppen", "lb-film-tekst"]);
  });
  it("toont bij jonge kinderen de eenvoudige tekst en markeert drie adventskaarsen", () => {
    const s = w.GM.lichtbeeld(lb, { jong: true, adventsweek: 3 });
    expect(s.textContent).toMatch(/Jong donker/);
    expect(s.querySelectorAll(".lb-vlam").length).toBe(3);
  });
});
