import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

// Het beheer van de gemeenteomgeving schrijft een preekopname uit in stukken van een minuut
// (public/bijbelreis/gemeente/uitschrijven.js). Een volledige preek mag het geheugen niet vullen: een MP3 wordt in delen
// gelezen. Een minuut die mislukt, wordt opnieuw geprobeerd; is het dagbudget op, dan gaat het later verder waar het
// stopte. Deze test gebruikt een synthetische toon van vijf minuten en een nagebootste server: er gaat niets naar AI.
const MP3 = readFileSync("e2e/fixtures/toon-5min.mp3"); // de tests draaien vanuit de hoofdmap van de repository

type Uit = { inDelen: boolean; minuten: number; uniek: number; totaal: number; wachtMax: number; pogingen: number; gestopt?: { status: number; minuten: number }; klaar: boolean };

async function schrijfUit(page: import("@playwright/test").Page, scenario: "gewoon" | "storing" | "budget", naam = "preek.mp3", deel = 64 * 1024): Promise<Uit> {
  await page.setInputFiles("#f", { name: naam, mimeType: "", buffer: MP3 });
  return page.evaluate(async ({ scenario, deel }) => {
    const GM = (window as unknown as { GM: { uitschrijven: (f: File, o: object) => { ga: () => Promise<unknown>; teksten: string[]; minuten: number; inDelen: boolean; klaar: boolean } } }).GM;
    const file = (document.getElementById("f") as HTMLInputElement).files![0];
    const sec: number[] = []; let wachtMax = 0, pogingen = 0, n = 0, storingen = 0, budgetOp = scenario === "budget";
    const taak = GM.uitschrijven(file, {
      wacht: 5, deel, voortgang: (s: { wachtend: number }) => { wachtMax = Math.max(wachtMax, s.wachtend); },
      stuur: (_wav: string, s: number) => {
        pogingen++;
        if (scenario === "storing" && sec.length === 1 && storingen < 2) { storingen++; return Promise.reject(Object.assign(new Error("tijdelijke storing"), { status: 502 })); }
        if (budgetOp && sec.length === 2) return Promise.reject(Object.assign(new Error("Het dagbudget is op"), { status: 429 }));
        sec.push(s); return Promise.resolve("minuut " + ++n);
      },
    });
    let gestopt: { status: number; minuten: number } | undefined;
    try { await taak.ga(); } catch (e) { gestopt = { status: (e as { status: number }).status, minuten: taak.minuten }; budgetOp = false; await taak.ga(); }
    return { inDelen: taak.inDelen, minuten: taak.minuten, uniek: new Set(taak.teksten).size, totaal: sec.reduce((a, c) => a + c, 0), wachtMax, pogingen, gestopt, klaar: taak.klaar };
  }, { scenario, deel });
}

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "het beheer wordt op een computer gebruikt; één keer testen volstaat");
  await page.goto("/bijbelreis/gemeente/uitschrijven.js"); // zelfde oorsprong, geen pagina van de site nodig
  await page.setContent('<input type="file" id="f">');
  await page.addScriptTag({ url: "/bijbelreis/gemeente/uitschrijven.js" });
});

test("een lange MP3 wordt in delen gelezen: alle minuten, niets dubbel, het geheugen blijft begrensd", async ({ page }) => {
  const r = await schrijfUit(page, "gewoon");
  expect(r.inDelen).toBe(true);
  expect(r.minuten).toBe(5);
  expect(r.uniek).toBe(5);
  expect(Math.abs(r.totaal - 300), "vrijwel de hele opname is verstuurd").toBeLessThan(2);
  // Er staat nooit meer klaar dan één deel plus een minuut (hier: delen van 64 kB ≈ 64 s); nooit de hele opname.
  expect(r.wachtMax).toBeLessThan(150);
  expect(r.klaar).toBe(true);
});

test("een minuut die mislukt, wordt vanzelf opnieuw geprobeerd", async ({ page }) => {
  const r = await schrijfUit(page, "storing");
  expect(r.minuten).toBe(5);
  expect(r.pogingen).toBe(7);
  expect(r.gestopt).toBeUndefined();
});

test("is het dagbudget op, dan stopt het zonder opnieuw te proberen en gaat het later verder waar het stopte", async ({ page }) => {
  const r = await schrijfUit(page, "budget");
  expect(r.gestopt).toEqual({ status: 429, minuten: 2 });
  expect(r.minuten).toBe(5);
  expect(r.uniek).toBe(5);
  expect(r.pogingen).toBe(6); // vijf minuten plus de ene geweigerde poging
});

test("kan de browser een los deel niet lezen, dan valt hij terug op het hele bestand", async ({ page }) => {
  // Als ‘deel’ veel kleiner is dan een MP3-blokje kan de omzetter er niets mee: dan het hele bestand in één keer.
  const r = await schrijfUit(page, "gewoon", "preek.mp3", 40);
  expect(r.minuten).toBe(5);
  expect(Math.abs(r.totaal - 300)).toBeLessThan(2);
});

test("alleen het gekozen deel van de opname wordt uitgeschreven (de preek uit een hele dienst)", async ({ page }) => {
  await page.setInputFiles("#f", { name: "dienst.mp3", mimeType: "", buffer: MP3 });
  const r = await page.evaluate(async () => {
    const GM = (window as unknown as { GM: { uitschrijven: (f: File, o: object) => { ga: () => Promise<unknown>; minuten: number; seconden: number; inDelen: boolean } } }).GM;
    const file = (document.getElementById("f") as HTMLInputElement).files![0];
    let totaal = 0;
    const taak = GM.uitschrijven(file, { deel: 64 * 1024, van: 60, tot: 180, duur: 300, stuur: (_w: string, s: number) => { totaal += s; return Promise.resolve("x"); } });
    await taak.ga();
    return { inDelen: taak.inDelen, totaal, seconden: taak.seconden };
  });
  expect(r.inDelen).toBe(true);
  // Twee minuten, met aan beide kanten een paar seconden marge (de plek in het bestand volgt uit de tijd).
  expect(r.totaal).toBeGreaterThan(118);
  expect(r.totaal).toBeLessThan(135);
  expect(Math.abs(r.seconden - r.totaal)).toBeLessThan(0.01);
});
