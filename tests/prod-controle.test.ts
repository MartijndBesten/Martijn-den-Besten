// Alleen-lezen controle op een KOPIE van de echte gemeentedatabase (wordt door de uitrol-workflow gemaakt met
// `wrangler d1 export --remote`; er wordt niets naar productie geschreven). Zonder PROD_DB_SQL wordt dit overgeslagen.
// Uitvoer: alleen id, slug en categorieën, nooit titels of inhoud (de logboeken van deze repository zijn openbaar).
import { describe, expect, it } from "vitest";
import { createD1 } from "./d1-shim";
import { testIds, isTest, weekOverzicht } from "../worker/gemeente/week";

const dump = process.env.PROD_DB_SQL;
describe.skipIf(!dump)("echte database (kopie, alleen lezen)", () => {
  it("toont alleen de bedoelde echte preken en biedt alleen echte wijzigingen aan", async () => {
    const db = createD1([dump!], { zonderFk: true }) as unknown as D1Database;
    const nu = Math.floor(Date.now() / 1000);
    const markering = await testIds(db, "sionkerk");
    const rijen = (await db.prepare("SELECT id, slug, datum, dienst, titel, status, (gepubliceerd_inhoud IS NOT NULL) AS pub FROM gm_preek WHERE kerk = 'sionkerk' ORDER BY datum, dienst").all<{ id: number; slug: string; datum: string; dienst: string; titel: string; status: string; pub: number }>()).results;
    const centraal = new Map<string, number>();
    for (const r of (await db.prepare("SELECT sleutel, waarde FROM gm_waarde WHERE kerk = 'sionkerk' AND sleutel LIKE 'centraal:%'").all<{ sleutel: string; waarde: string }>()).results) centraal.set(r.sleutel.slice(9), Number(r.waarde));
    const w = await weekOverzicht(db, "sionkerk", centraal, nu, 520);
    const regels: string[] = [];
    for (const r of rijen) {
      const test = isTest(r, markering);
      regels.push(`#${r.id} ${r.slug} status=${r.status} gepubliceerd=${r.pub ? "ja" : "nee"} ${test ? (markering.has(r.id) ? "TEST(markering)" : "TEST(titel)") : "echt"}`);
    }
    const echtGepubliceerd = rijen.filter((r) => r.pub && r.status !== "ingetrokken" && !isTest(r, markering));
    const kaarten = (w.zondagen as any[]).flatMap((z) => z.preken);
    regels.push("— bezoekersnavigatie na uitrol: " + (echtGepubliceerd.map((r) => r.slug).join(", ") || "(leeg)"));
    regels.push("— weekoverzicht: " + kaarten.map((p) => `#${p.id} fase=${p.fase} soort=${p.soort} klaar=${p.klaar} aandacht=${p.aandacht.map((a: any) => a.soort).join("/") || "geen"} tekstdelen=${p.verschil?.tekst?.length ?? 0} platen=${p.verschil?.platen?.length ?? 0}`).join(" | "));
    regels.push("— test-/QA-overzicht: " + ((w.test as any[]).map((p) => `#${p.id}`).join(", ") || "(leeg)"));
    regels.push("— aangeboden voor publicatie: " + ((w.klaar as number[]).map((id) => `#${id}`).join(", ") || "(niets)"));
    console.log(regels.join("\n"));
    // Invarianten: niets uit het test-overzicht wordt aangeboden of getoond; alleen preken met werkelijke wijzigingen of nieuwe inhoud.
    const testIdSet = new Set((w.test as any[]).map((p) => p.id));
    for (const id of w.klaar as number[]) expect(testIdSet.has(id)).toBe(false);
    for (const p of kaarten) { expect(p.test).toBe(false); if (p.klaar) expect(["nieuw", "wijziging"]).toContain(p.soort); if (p.soort === "wijziging") expect(p.verschil.tekst.length + p.verschil.platen.length + (p.verschil.voorlezen ? 1 : 0)).toBeGreaterThan(0); }
    // Een gepubliceerde preek zonder wijziging wordt nooit aangeboden.
    for (const p of kaarten.filter((x) => x.soort === "ongewijzigd")) expect(p.klaar).toBe(false);
    // Poort: een nu zichtbare dienst die alleen op TITEL als test geldt (geen markering) verdwijnt na de uitrol uit de navigatie.
    // Dat gebeurt alleen als dit bewust is opgegeven (LIVE_TEST_SLUGS); anders stopt de uitrol hier.
    const bewust = new Set((process.env.LIVE_TEST_SLUGS || "").split(",").filter(Boolean));
    const zichtbaarNu = rijen.filter((r) => r.pub && r.status !== "ingetrokken");
    const alleenTitel = zichtbaarNu.filter((r) => isTest(r, markering) && !markering.has(r.id)).map((r) => r.slug);
    console.log("— nu zichtbaar en alleen op titel als test herkend: " + (alleenTitel.join(", ") || "(geen)"));
    for (const slug of alleenTitel) expect(bewust.has(slug), `${slug} is nu zichtbaar voor bezoekers en wordt als test herkend; geef hem bewust op (test_slugs) of markeer/hernoem hem eerst`).toBe(true);
    // Na de uitrol moet er voor bezoekers minstens één echte dienst overblijven, tenzij er nu ook geen is.
    expect(echtGepubliceerd.length > 0 || zichtbaarNu.length === 0).toBe(true);
  });
});
