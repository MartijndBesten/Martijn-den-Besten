// Rendert de film ‘licht door de scheur’ (film.html) beeld voor beeld met de ingebouwde Chromium van Playwright.
//   node scripts/lichtbeeld/render.cjs <uitmap> <deel> <aantalDelen> [van] [tot] [fps]
// Voorbeeld, vier processen naast elkaar (± 15 minuten voor 42 s op 4 kernen, zonder grafische kaart):
//   for k in 0 1 2 3; do node scripts/lichtbeeld/render.cjs /tmp/frames $k 4 & done; wait
//   ffmpeg -framerate 30 -i /tmp/frames/f%05d.png -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -movflags +faststart uit.mp4
// Bestaande beelden worden overgeslagen, dus een onderbroken run kan gewoon opnieuw worden gestart.
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const uit = process.argv[2], deel = +process.argv[3] || 0, delen = +process.argv[4] || 1;
  const van = +(process.argv[5] || 0), tot = +(process.argv[6] || 42), fps = +(process.argv[7] || 30);
  if (!uit) { console.error("Gebruik: node render.cjs <uitmap> <deel> <aantalDelen> [van] [tot] [fps]"); process.exit(2); }
  fs.mkdirSync(uit, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const fouten = []; pg.on("pageerror", (e) => fouten.push(String(e)));
  await pg.goto("file://" + __dirname + "/film.html#vorm=video"); await pg.evaluate(() => window.klaar);
  if (fouten.length) { console.error("Fouten in de pagina:", fouten); process.exit(1); }
  const n0 = Math.round(van * fps), n1 = Math.round(tot * fps); let k = 0; const t0 = Date.now();
  for (let i = n0; i < n1; i++) {
    if (i % delen !== deel) continue;
    const pad = `${uit}/f${String(i).padStart(5, "0")}.png`;
    if (fs.existsSync(pad) && fs.statSync(pad).size > 1000) continue;
    await pg.evaluate((x) => window.frame(x), i / fps);
    await pg.screenshot({ path: pad + ".tmp", type: "png" }); fs.renameSync(pad + ".tmp", pad); k++;
  }
  console.log(`deel ${deel}: ${k} beelden, ${Math.round((Date.now() - t0) / Math.max(k, 1))} ms per beeld`);
  await b.close();
})();
