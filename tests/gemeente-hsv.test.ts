// Geverifieerde HSV-teksten (worker/gemeente/hsv.ts): losse verzen, gedeelten binnen één hoofdstuk en het centrale vers
// van de kerntekst. Een gedeelte wordt alleen samengesteld als elk vers letterlijk is gecontroleerd.
import { describe, expect, it } from "vitest";
import { geverifieerd, zuiverCitaten } from "../worker/gemeente/hsv";
import { normaliseerInhoud } from "../worker/gemeente/inhoud";

describe("HSV: gedeelten en het centrale vers", () => {
  it("een gedeelte (Mattheüs 11:2-6) met versnummers, alleen als elk vers geverifieerd is", () => {
    const t = geverifieerd("Mattheüs 11:2-6")!;
    expect(t.startsWith("² Toen Johannes in de gevangenis")).toBe(true);
    expect(t).toContain("³ en zei tegen Hem: Bent U het Die komen zou, of verwachten wij een ander?");
    expect(t.endsWith("⁶ en zalig is hij die aan Mij geen aanstoot neemt.")).toBe(true);
    expect(geverifieerd("Matteüs 11 : 2–6")).toBe(t); // spelling en streepje maken niet uit
    expect(geverifieerd("Mattheüs 11:2-7")).toBeNull(); // vers 7 is niet gecontroleerd
    expect(geverifieerd("Mattheüs 11:6-2")).toBeNull();
  });

  it("de kerntekst houdt een gedeelte en een centraal vers; beide worden door de geverifieerde tekst vervangen", () => {
    const { inhoud } = normaliseerInhoud({ thema: "x", kerntekst: { ref: "Mattheüs 11:2-6", tekst: "verzonnen", nadruk: { ref: "Mattheüs 11:3", tekst: "ook verzonnen" } } });
    const w = zuiverCitaten(inhoud as Record<string, any>);
    const k = (inhoud as any).kerntekst;
    expect(k.tekst).toBe(geverifieerd("Mattheüs 11:2-6"));
    expect(k.nadruk.tekst).toBe("en zei tegen Hem: Bent U het Die komen zou, of verwachten wij een ander?");
    expect(w.length).toBe(2);
  });
});
