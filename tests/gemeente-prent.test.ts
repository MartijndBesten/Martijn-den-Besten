// Opdracht aan het beeldmodel: alleen de vaste personages die op een bladzijde horen (praktijktest 01-12-2026).
import { describe, expect, it } from "vitest";
import { personages, personagesOpPlaat, prentOpdracht, referentieOpdracht } from "../worker/gemeente/prent";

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
