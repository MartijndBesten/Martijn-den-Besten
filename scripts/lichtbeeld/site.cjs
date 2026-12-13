// Maakt de zes stilstaande beelden voor het lichtbeeld op de site (public/bijbelreis/gemeente/lichtbeeld/*.webp)
// uit dezelfde tekenaar als de film. De wolken staan in alle zes op dezelfde plek, zodat de beelden zuiver overvloeien.
//   node scripts/lichtbeeld/site.cjs [uitmap]
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
(async () => {
  const uit = process.argv[2] || path.join(__dirname, "../../public/bijbelreis/gemeente/lichtbeeld");
  fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const pg = await b.newPage({ viewport: { width: 1600, height: 960 }, deviceScaleFactor: 1 });
  const fouten = []; pg.on("pageerror", (e) => fouten.push(String(e)));
  await pg.goto("file://" + __dirname + "/film.html#vorm=site"); await pg.evaluate(() => window.klaar);
  if (fouten.length) { console.error("Fouten in de pagina:", fouten); process.exit(1); }
  // fase → moment in de film (seconden)
  for (const [fase, t] of [["donker", 3], ["gebed", 10.5], ["opening", 16.5], ["komst", 23.5], ["kruis", 29.8], ["wederkomst", 41]]) {
    await pg.evaluate((x) => window.frame(20, { staat: x }), t);
    // verkleinen naar 1280 × 768 en als WebP opslaan, in de browser zelf (geen extra gereedschap nodig)
    const b64 = await pg.evaluate(async () => {
      const bron = document.getElementById("gl"), c = document.createElement("canvas"); c.width = 1280; c.height = 768;
      const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(bron, 0, 0, 1280, 768);
      return c.toDataURL("image/webp", 0.88).split(",")[1];
    });
    fs.writeFileSync(path.join(uit, fase + ".webp"), Buffer.from(b64, "base64"));
    console.log(fase, Math.round(Buffer.from(b64, "base64").length / 1024) + " kB");
  }
  await b.close();
})();
