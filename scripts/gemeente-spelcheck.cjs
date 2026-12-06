// Controleert of alle spellen van een uitwerking oplosbaar zijn, met de echte code van de site (activiteiten.js, tekenset.js).
// Gebruik: node scripts/gemeente-spelcheck.cjs <inhoud.json>   (vóór het opslaan van een weekuitwerking; zie docs/gemeente/README.md)
const fs = require("fs"), vm = require("vm");
const D = require("path").join(__dirname, "..", "public", "bijbelreis", "gemeente") + "/";
const ctx = { window: {}, document: { createElement: () => ({ setAttribute() {}, appendChild() {}, style: {} }) }, console };
ctx.window.GM = {}; ctx.GM = ctx.window.GM; ctx.self = ctx.window;
vm.createContext(ctx);
for (const f of ["tekenset.js", "activiteiten.js"]) vm.runInContext(fs.readFileSync(D + f, "utf8"), ctx, { filename: f });
const GM = ctx.window.GM;
const inh = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const fout = [];
const lijsten = { jong: inh.groepen.kinderen.jong.activiteiten, oud: inh.groepen.kinderen.oud.activiteiten, tieners: inh.groepen.tieners.activiteiten };
for (const [g, lijst] of Object.entries(lijsten)) for (const a of lijst) {
  const w = `${g}/${a.type} ‘${a.titel}’`;
  if (a.type === "woordzoeker") {
    for (const jong of [false, g === "jong"]) {
      const r = GM.act.woordzoekerRooster(a.woorden, { jong });
      const gevonden = r.plaatsing.map((p) => p.woord);
      for (const x of a.woorden) if (!gevonden.includes(GM.act.zoekwoord(x))) fout.push(`${w}: ${x} niet geplaatst`);
      for (const p of r.plaatsing) if (p.cellen.map((c) => r.rooster[c[0]][c[1]]).join("") !== p.woord) fout.push(`${w}: ${p.woord} klopt niet in rooster`);
      console.log(`${w}: rooster ${r.n}×${r.n}, ${r.plaatsing.length}/${a.woorden.length} woorden geplaatst`);
    }
  } else if (a.type === "quiz") {
    a.vragen.forEach((q, i) => {
      if (!(q.goed >= 0 && q.goed < q.opties.length)) fout.push(`${w} vraag ${i + 1}: index goed ongeldig`);
      if (new Set(q.opties).size !== q.opties.length) fout.push(`${w} vraag ${i + 1}: dubbele opties`);
    });
    console.log(`${w}: ${a.vragen.length} vragen, posities goed ${a.vragen.map((q) => q.goed).join(",")}`);
  } else if (a.type === "memory") {
    for (const [x, y] of a.paren) { if (a.plaatjes && !GM.teken.kent(x)) fout.push(`${w}: geen plaatje voor ‘${x}’`); if (a.plaatjes && x !== y) fout.push(`${w}: plaatjespaar ongelijk`); }
    console.log(`${w}: ${a.paren.length} paren, plaatjes ${a.paren.map((p) => p[0] + (GM.teken.kent(p[0]) ? "✓" : "✗")).join(" ")}`);
  } else if (a.type === "sleep") {
    const alle = a.groepen.flatMap((x) => x.items);
    if (new Set(alle).size !== alle.length) fout.push(`${w}: een item staat in twee groepen`);
    console.log(`${w}: ${a.groepen.length} groepen, ${alle.length} items, uniek`);
  } else if (a.type === "volgorde") {
    if (new Set(a.items).size !== a.items.length) fout.push(`${w}: dubbele stappen`);
    console.log(`${w}: ${a.items.length} stappen`);
  } else if (a.type === "aanvullen") {
    const gaten = [...a.tekst.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
    for (const e of a.extra || []) if (gaten.includes(e)) fout.push(`${w}: afleider ‘${e}’ is ook een goed woord`);
    console.log(`${w}: ${gaten.length} vakjes (${gaten.join(", ")}), afleiders ${(a.extra || []).join(", ")}`);
  } else if (a.type === "ontdekplaat" || a.type === "puzzel") {
    const ok = GM.teken.kent ? GM.teken.kent(a.plaat) : true;
    console.log(`${w}: plaat ‘${a.plaat}’ ${ok ? "bestaat" : "ONBEKEND"}`);
    if (!ok) fout.push(`${w}: plaat ‘${a.plaat}’ onbekend`);
  } else console.log(`${w}: geen automatische controle nodig`);
}
console.log(fout.length ? "FOUTEN:\n" + fout.join("\n") : "Alle spellen oplosbaar.");
process.exit(fout.length ? 1 : 0);
