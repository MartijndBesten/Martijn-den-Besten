// Opdracht aan het beeldmodel: alleen de vaste personages die op een bladzijde horen (praktijktest 01-12-2026).
import { describe, expect, it } from "vitest";
import { BIJBELTIJD, JOHANNES_DE_DOPER, bijbelsTafereel, kleurplaatOpdracht, personages, personagesOpPlaat, prentOpdracht, referentieOpdracht } from "../worker/gemeente/prent";
import { controleerInhoud } from "../worker/gemeente/inhoud";

const STIJL = "Paul: a man of about fifty with a short dark grey beard; Anna: an old woman of about eighty with white hair";

describe("prentenboek: personages per plaat", () => {
  it("leest de personages uit de tekenstijl", () => {
    expect(personages(STIJL).map((p) => p.naam)).toEqual(["Paul", "Anna"]);
    expect(personages("a girl of six with brown braids")).toEqual([{ naam: "the main character", beschrijving: "a girl of six with brown braids" }]);
  });
  it("neemt alleen wie op de plaat staat over van het voorbeeld", () => {
    const o = prentOpdracht({ prompt: "Anna sitting in an armchair by a window", referentie: true }, STIJL);
    expect(o).toContain("only Anna appears");
    expect(o).not.toContain("Paul");
    // Nederlandse ‘personen’ (Paulus) vindt de Engelse naam (Paul).
    expect(personagesOpPlaat({ personen: "Paulus", prompt: "A man sewing a tent", referentie: true }, STIJL).map((p) => p.naam)).toEqual(["Paul"]);
  });
  it("geen vast personage op de plaat: geen voorbeeld en geen personageregel", () => {
    expect(personagesOpPlaat({ prompt: "A sturdy house on a hill", referentie: true }, STIJL)).toEqual([]);
    expect(prentOpdracht({ prompt: "A sturdy house on a hill", referentie: true }, STIJL)).not.toContain("reference image");
  });
  it("de personageplaat noemt het exacte aantal en verbiedt anderen", () => {
    expect(referentieOpdracht(STIJL)).toContain("exactly 2 people");
    expect(referentieOpdracht("Paul: a man with a beard")).toContain("exactly one person");
    expect(referentieOpdracht(STIJL)).toContain("Nobody else");
  });
});

// Besluit Martijn 01-12-2026: Johannes de Doper één eigen, herkenbaar uiterlijk; geen moderne voorwerpen in Bijbelse
// taferelen; de plaat toont wat de bladzijde vertelt.
describe("prentenboek: vaste regels voor Bijbelse taferelen", () => {
  // Zoals de uitwerkingen van 29-11 hem beschreven (lang haar, korte baard: leek op afbeeldingen van de Heere Jezus).
  const OUD_MIDDAG = "John the Baptist as a gentle picture-book character: a lean man of about thirty with long wild dark brown hair and a short dark beard, wearing a rough brown camel-hair tunic with a leather belt.";
  const OUD_QA = "John: John the Baptist, a lean man of about thirty with long wavy dark brown hair and a short dark beard, wearing a rough brown camel-hair robe; Young disciple: a slim young man of about eighteen with short dark curly hair";
  it("Johannes de Doper krijgt altijd hetzelfde eigen uiterlijk, wat de uitwerking ook beschrijft", () => {
    expect(personages(OUD_MIDDAG)[0].beschrijving).toBe(JOHANNES_DE_DOPER);
    const qa = personages(OUD_QA);
    expect(qa.map((p) => p.naam)).toEqual(["John", "Young disciple"]);
    expect(qa[0].beschrijving).toBe(JOHANNES_DE_DOPER);
    expect(qa[1].beschrijving).toContain("slim young man");
    expect(personages("John: John the Baptist")[0].beschrijving).toBe(JOHANNES_DE_DOPER);
    expect(JOHANNES_DE_DOPER).not.toMatch(/long (wild|wavy|flowing)/);
    expect(referentieOpdracht(OUD_QA.split(";")[0])).toContain("short untidy dark-brown curly hair");
    expect(referentieOpdracht(OUD_QA.split(";")[0])).not.toContain("long wavy");
  });
  it("ook zonder voorbeeldplaat krijgt Johannes zijn vaste uiterlijk", () => {
    const o = prentOpdracht({ prompt: "John the Baptist sits in a small stone prison room and thinks", referentie: false }, "");
    expect(o).toContain(JOHANNES_DE_DOPER);
    // Met voorbeeld: het uiterlijk staat er één keer (bij het personage), niet dubbel.
    const m = prentOpdracht({ prompt: "John sits in a small stone prison room", referentie: true }, OUD_QA);
    expect(m.split("shaggy knee-length tunic").length - 1).toBe(1);
    // Een afwijkende beschrijving in het storyboard zelf verdwijnt; anderen in andere zinnen blijven zoals ze zijn.
    const z = prentOpdracht({ prompt: "John the Baptist (a lean man with long wild dark brown hair and a short dark beard) stands by the river. A mother with long brown hair watches", referentie: false }, "");
    expect(z).not.toContain("long wild dark brown hair");
    expect(z).toContain("A mother with long brown hair");
    // Alleen genoemd (‘de vrienden van Johannes’), niet op de plaat: geen Johannes toevoegen.
    expect(prentOpdracht({ prompt: "Two men walk along a dusty road by a lake", personen: "De twee vrienden van Johannes" }, OUD_MIDDAG)).not.toContain("shaggy");
  });
  it("Bijbelse taferelen zonder moderne voorwerpen; taferelen van nu niet", () => {
    expect(prentOpdracht({ prompt: "Two disciples walk along a dusty road in Galilee" }, "")).toContain(BIJBELTIJD);
    expect(prentOpdracht({ prompt: "A Dutch family lights a candle at the kitchen table" }, "")).not.toContain(BIJBELTIJD);
    expect(prentOpdracht({ prompt: "A man is weaving a basket", tijd: "bijbel" }, "")).toContain(BIJBELTIJD);
    expect(prentOpdracht({ prompt: "A girl reads about Noah in a picture Bible on the sofa" }, "")).not.toContain(BIJBELTIJD);
    expect(bijbelsTafereel("John the Baptist in the wilderness by the Jordan")).toBe(true);
    expect(bijbelsTafereel("children in a modern classroom", "bijbel")).toBe(true);
    expect(bijbelsTafereel("A village street in ancient Israel. No modern clothes.")).toBe(true);
    expect(kleurplaatOpdracht({ prompt: "John the Baptist baptizing people in the Jordan river" })).toContain(JOHANNES_DE_DOPER);
    expect(kleurplaatOpdracht({ prompt: "John the Baptist baptizing people in the Jordan river" })).toContain(BIJBELTIJD);
  });
  it("de controle waarschuwt als de plaat niet toont wat de bladzijde vertelt of iets moderns bevat", () => {
    const inhoud = { groepen: { kinderen: { jong: { verhaal: [
      { tekst: "Johannes zit in de gevangenis.", plaat: { prompt: "A dark stone room with a small window", beeld_id: 1 } },
      { tekst: "De vrienden gaan op weg.", plaat: { prompt: "Two disciples in Galilee walking past a lamp with a lampshade", beeld_id: 2 } },
      { tekst: "Johannes hoort het goede nieuws.", plaat: { prompt: "John listens to his two friends in the prison. No lamps, no electric light", beeld_id: 3 } },
    ] } } } };
    const w = controleerInhoud(inhoud as any).join("\n");
    // Besluit Martijn 02-12-2026: niet iedere genoemde persoon hoeft op de plaat te staan (geen foutpositieven).
    expect(w).not.toContain("bladzijde 1");
    expect(w).toContain("bladzijde 2: Bijbels tafereel met iets moderns");
    expect(w).not.toContain("bladzijde 3");
  });
});
