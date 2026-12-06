// Maakt het deelplaatje (1200 × 630) van de gemeenteomgeving: public/bijbelreis/gemeente/og-sionkerk.jpg.
// Verzoek Martijn (06-12-2026): een gedeelde link naar bijbelreis.nl/sionkerk liet het kaartbeeld van de Bijbelreis zien;
// de Sionkerk krijgt een eigen plaatje. Opbouw zoals de startpagina van de Sionkerk: dieppaars vlak, beeldmerk,
// ‘Reis met ons mee’, de kerknaam in goud en het getekende landschap met kerkje uit heldbeeld.js (geen foto, geen
// AI-beeld, geen tekst uit een andere bron). Alles komt uit public/; er gaat niets over het netwerk.
// Gekozen: het avondlandschap (‘eeuwigheid’: kerkje, weg, ondergaande zon) in een gouden boogvenster; het past bij het
// dieppaars en blijft het hele jaar kloppen. De boom aan de rand van dat landschap valt hier weg (paste niet in de boog). Gebruik: node scripts/sionkerk-og.mjs [landschap] [uit.jpg]   (landschap: eeuwigheid | gewoon | winter)
import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";

const PUBLIC = new URL("../public", import.meta.url).pathname;
const landschap = process.argv[2] || "eeuwigheid";
const uit = process.argv[3] || join(PUBLIC, "bijbelreis/gemeente/og-sionkerk.jpg");
const TYPE = { ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<link rel="stylesheet" href="/bijbelreis/merk.css"><link rel="stylesheet" href="/bijbelreis/gemeente/gemeente.css">
<style>
  :root { --schrift: "Instrument Serif", Georgia, serif; --sans: "Geist", system-ui, sans-serif; }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; display: block; min-height: 0; }
  body { position: relative; color: #fbf7ee; font-family: var(--sans);
         background: radial-gradient(ellipse 70% 95% at 76% 50%, #50306f 0%, #33204f 38%, #22143a 68%, #160c27 100%); }
  .sterren { position: absolute; inset: 0; }
  /* Dubbele gouden haarlijn rondom, zoals een uitnodiging. */
  .rand { position: absolute; inset: 22px; border: 1px solid rgba(225, 188, 104, 0.55); border-radius: 6px; }
  .rand::after { content: ""; position: absolute; inset: 7px; border: 1px solid rgba(225, 188, 104, 0.22); border-radius: 3px; }
  .tekst { position: absolute; left: 86px; top: 0; bottom: 0; width: 560px; display: flex; flex-direction: column; justify-content: center; }
  .merkrij { display: flex; align-items: center; gap: 14px; margin-bottom: 30px; }
  .merkrij svg.merk-vol { width: 58px; height: 64px; filter: drop-shadow(0 4px 12px rgba(236, 209, 137, 0.35)); }
  .merkrij span { font-family: var(--schrift); font-size: 36px; letter-spacing: 0.01em; }
  .merkrij span em { font-style: italic; }
  h1 { font-family: var(--schrift); font-weight: 400; font-size: 128px; line-height: 0.9; letter-spacing: -0.015em; margin: 0;
       text-shadow: 0 2px 24px rgba(0, 0, 0, 0.35); }
  .goud { background: linear-gradient(170deg, #f6e3a8 0%, #e2bd66 45%, #b88a35 100%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  h1 em { font-style: italic; }
  .sier { display: flex; align-items: center; gap: 14px; margin: 32px 0 22px; width: 372px; }
  .sier i { flex: 1; height: 1px; background: linear-gradient(90deg, rgba(225,188,104,0), rgba(225,188,104,0.85)); }
  .sier i:last-child { background: linear-gradient(90deg, rgba(225,188,104,0.85), rgba(225,188,104,0)); }
  .sier svg { width: 18px; height: 18px; }
  .kerk { text-transform: uppercase; letter-spacing: 0.32em; font-weight: 600; font-size: 21px; color: #e2bd66; }
  .zin { margin-top: 14px; font-family: var(--schrift); font-style: italic; font-size: 31px; color: rgba(251, 247, 238, 0.88); }
  /* Boogvenster met het avondlandschap: gouden lijst, donkere binnenrand, zachte gloed. */
  .gloed { position: absolute; right: 30px; top: 40px; width: 520px; height: 560px;
           background: radial-gradient(ellipse at 50% 55%, rgba(246, 200, 120, 0.28), rgba(246, 200, 120, 0) 62%); }
  .boog { position: absolute; right: 108px; top: 52px; width: 364px; height: 526px; padding: 3px; border-radius: 182px 182px 14px 14px;
          background: linear-gradient(160deg, #f6e3a8 0%, #d4a94b 40%, #9c7428 70%, #e9c97c 100%);
          box-shadow: 0 30px 70px rgba(0, 0, 0, 0.55); }
  .boog-binnen { width: 100%; height: 100%; box-sizing: border-box; padding: 9px; border-radius: 179px 179px 11px 11px; background: #1b1030; }
  .boog-beeld { width: 100%; height: 100%; box-sizing: border-box; border-radius: 170px 170px 6px 6px; overflow: hidden; border: 1px solid rgba(225, 188, 104, 0.6); }
  .boog-beeld svg { width: 100%; height: 100%; display: block; }
</style></head><body>
<svg class="sterren" viewBox="0 0 1200 630" aria-hidden="true"></svg>
<div class="rand"></div>
<div class="gloed"></div>
<div class="tekst">
  <div class="merkrij"><span id="merk"></span><span>Bijbel<em class="goud">reis</em></span></div>
  <h1>Reis met<br><em class="goud">ons</em> mee</h1>
  <div class="sier"><i></i><svg viewBox="-10 -10 20 20"><path d="M0,-9 C1,-2 2,-1 9,0 C2,1 1,2 0,9 C-1,2 -2,1 -9,0 C-2,-1 -1,-2 0,-9 Z" fill="#e2bd66"/></svg><i></i></div>
  <div class="kerk">Sionkerk Houten</div>
  <div class="zin">De preek van zondag, voor jong en oud</div>
</div>
<div class="boog"><div class="boog-binnen"><div class="boog-beeld"></div></div></div>
<script src="/bijbelreis/gemeente/heldbeeld.js"></script>
<script>
  // Vaste sterren (zelfde zaad = elke keer hetzelfde plaatje): fijne stippen en een paar gouden vierpuntsterren, niet over de boog.
  let s = 7, r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, out = "";
  for (let i = 0; i < 90; i++) { const x = r() * 1200, y = r() * 630, g = r(), o = r(); if (x > 660 && x < 1130 && y > 30 && y < 600) continue;
    if (x < 40 || x > 1160 || y < 40 || y > 590) continue;
    if (g > 0.93) { const a = 4 + o * 4; out += '<path d="M' + x + ' ' + (y - a) + 'Q' + x + ' ' + y + ' ' + (x + a) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + a) + 'Q' + x + ' ' + y + ' ' + (x - a) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - a) + 'Z" fill="#ecd189" opacity="0.75"/>'; }
    else out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (0.5 + g * 1.1).toFixed(2) + '" fill="#fff8e2" opacity="' + (0.2 + o * 0.45).toFixed(2) + '"/>'; }
  document.querySelector(".sterren").innerHTML = out;
  document.querySelector(".boog-beeld").innerHTML = GM.heldbeeld(${JSON.stringify(landschap)}, 1).replace('viewBox="0 0 800 600"', 'viewBox="160 0 500 600"').replace(/<[^>]*fill="#(?:2a2018|263a26|33492f)"[^>]*\\/>/g, "").replace(/class="hb-tw"[^>]*?(?=\\s(?:d|cx)=)/g, "");
  // Het beeldmerk zelf (ster met uitgespaarde kameel) zoals in de kop van de gemeentepagina, zodat het scherp blijft.
  fetch("/bijbelreis/gemeente/index.html").then((x) => x.text()).then((t) => {
    const m = /<svg[^>]*class="merk-vol"[\\s\\S]*?<\\/svg>/.exec(t);
    if (m) document.getElementById("merk").outerHTML = m[0];
    window.klaar = true;
  }).catch(() => { window.klaar = true; });
</script></body></html>`;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
await p.route("http://og.local/**", async (route) => {
  const pad = new URL(route.request().url()).pathname;
  if (pad === "/") return route.fulfill({ contentType: "text/html", body: html });
  try {
    return route.fulfill({ contentType: TYPE[extname(pad)] || "application/octet-stream", body: await readFile(join(PUBLIC, pad)) });
  } catch {
    return route.fulfill({ status: 404, body: "" });
  }
});
p.on("pageerror", (e) => console.error("paginafout:", e.message));
await p.goto("http://og.local/", { waitUntil: "networkidle" });
await p.waitForFunction(() => window.klaar === true);
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
await p.screenshot({ path: uit, type: "jpeg", quality: 86 });
await b.close();
console.log(uit);
