// Prentenboek op de echte website, in de motor van Safari (Playwright-WebKit, iPhone-maat). Draait in de job ‘webkit’
// van .github/workflows/ios.yml, naast de webmaptest. Controleert wat op een iPhone mis kan gaan:
//  - de eerste plaat staat binnen 15 s volledig in beeld (geen half geladen of leeg beeld);
//  - bladeren door alle bladzijden: elke plaat is geladen voordat hij in beeld komt;
//  - de knop Voorlezen bestaat en geeft geen fouten in de pagina;
//  - ingesproken audio (als een bladzijde die heeft) wordt in delen geleverd (HTTP 206), wat Safari nodig heeft.
// Geen echte iPhone: de echte webview test scripts/simulator-test.mjs op een Mac; een fysiek toestel blijft handwerk.
//
//   BROWSER=webkit node scripts/test-prentenboek.mjs [map-voor-schermafbeeldingen] [adres van een kinderpagina]
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const pw = createRequire(join(repo, "package.json"))("playwright");
const MOTOR = process.env.BROWSER || "webkit";
const SHOTS = process.argv[2] || "";
const ADRES = process.argv[3] || "https://bijbelreis.nl/sionkerk/kinderen/2026-11-29-middag";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const resultaten = [];
let mislukt = 0;
async function stap(naam, fn) {
  try { await fn(); resultaten.push("ok    " + naam); }
  catch (e) { mislukt++; resultaten.push("FOUT  " + naam + "\n      " + String((e && e.message) || e).split("\n")[0]); }
}
const verwacht = (ok, wat) => { if (!ok) throw new Error(wat); };

const browser = await pw[MOTOR].launch();
const ctx = await browser.newContext({ ...pw.devices["iPhone 13"] });
const page = await ctx.newPage();
const fouten = [];
page.on("pageerror", (e) => fouten.push(String(e.message || e)));
const geladen = (sel) => page.evaluate((s) => { const i = document.querySelector(s); return i ? i.tagName !== "IMG" || (i.complete && i.naturalWidth > 0) : null; }, sel);
async function wachtTot(fn, ms) { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return Date.now() - t; await page.waitForTimeout(150); } return -1; }

await stap(`pagina laden (${MOTOR}): ${ADRES}`, async () => {
  const r = await page.goto(ADRES, { waitUntil: "domcontentloaded" });
  verwacht(r && r.ok(), "pagina gaf " + (r && r.status()));
  verwacht((await wachtTot(async () => !!(await page.$(".prentenboek")), 15000)) >= 0, "geen prentenboek op de pagina");
});

let bladen = 0;
await stap("eerste plaat binnen 15 s volledig in beeld", async () => {
  const ms = await wachtTot(async () => (await geladen(".pb-blad.nu img")) === true || (await page.$(".pb-blad.nu svg")) !== null, 15000);
  verwacht(ms >= 0, "de eerste plaat kwam niet (volledig) in beeld");
  bladen = await page.$$eval(".pb-blad", (l) => l.length);
  resultaten.push(`      eerste plaat na ${ms} ms; ${bladen} bladzijden`);
  if (SHOTS) await page.locator(".prentenboek").screenshot({ path: join(SHOTS, "prentenboek-1.png") });
});

await stap("alle bladzijden: plaat geladen voordat hij in beeld is", async () => {
  verwacht(bladen > 1, "te weinig bladzijden");
  for (let n = 1; n < bladen; n++) {
    await page.click(".pb-knop[aria-label='Volgende bladzijde']");
    const ms = await wachtTot(async () => (await page.evaluate((k) => { const b = document.querySelector(`.pb-blad[data-n="${k}"]`); return !!b && b.classList.contains("nu"); }, n)), 12000);
    verwacht(ms >= 0, `bladzijde ${n + 1} kwam niet in beeld`);
    const ok = await geladen(".pb-blad.nu img");
    verwacht(ok !== false, `bladzijde ${n + 1}: plaat in beeld maar niet geladen`);
  }
  if (SHOTS) await page.locator(".prentenboek").screenshot({ path: join(SHOTS, `prentenboek-${bladen}.png`) });
});

await stap("Voorlezen: knop aanwezig, starten en stoppen zonder fouten", async () => {
  const knop = await page.$(".pb-voorlees");
  verwacht(!!knop, "geen knop Voorlezen");
  await knop.click();
  await page.waitForTimeout(1200);
  await knop.click();
  verwacht(!fouten.length, "fout in de pagina: " + fouten[0]);
});

await stap("ontdekplaat (4–7): elk voorwerp reageert op een tik in het midden", async () => {
  await page.getByRole("button", { name: "4–7 jaar" }).first().click().catch(() => {});
  const knop = page.locator(".spelknop", { hasText: "Wat zie je" });
  if (!(await knop.count())) { resultaten.push("      (geen ontdekplaat bij deze preek: overgeslagen)"); return; }
  await knop.first().click();
  const s = page.locator(".spelvak section.act-ontdek");
  await s.scrollIntoViewIfNeeded();
  const ids = await s.locator("li[data-id]").evaluateAll((l) => l.map((x) => x.getAttribute("data-id")));
  for (const id of ids) {
    const r = await s.locator(`[data-id="${id}"]:not(li)`).first().boundingBox();
    verwacht(r, `voorwerp ${id} staat niet op de plaat`);
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await page.waitForTimeout(120);
  }
  const gevonden = await s.locator("li.gevonden").count();
  verwacht(gevonden === ids.length, `${gevonden} van de ${ids.length} voorwerpen reageerden`);
});

await stap("ingesproken audio (indien aanwezig) in delen geleverd (206)", async () => {
  const ids = await page.evaluate(async (adres) => {
    const slug = adres.split("/").pop();
    const r = await fetch(`/api/g/sionkerk/preek/${slug}`);
    const j = await r.json();
    const k = j?.preek?.inhoud?.groepen?.kinderen ?? {};
    return [...(k.jong?.verhaal ?? []), ...(k.oud?.verhaal ?? [])].map((b) => b.audio_id).filter(Boolean);
  }, ADRES);
  if (!ids.length) { resultaten.push("      (nog geen ingesproken audio bij deze preek: overgeslagen)"); return; }
  const st = await page.evaluate(async (id) => { const r = await fetch(`/api/g/sionkerk/media/${id}`, { headers: { Range: "bytes=0-1" } }); return [r.status, r.headers.get("content-range")]; }, ids[0]);
  verwacht(st[0] === 206 && /^bytes 0-1\//.test(st[1] || ""), "audio niet in delen: " + st.join(" "));
});

await browser.close();
console.log(resultaten.join("\n"));
console.log(mislukt ? `\n${mislukt} controle(s) mislukt` : "\nPrentenboek in " + MOTOR + ": alles in orde");
process.exit(mislukt ? 1 : 0);
