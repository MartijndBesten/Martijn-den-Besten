// Maakt van een schermbeeld van de app een App Store-beeld met een korte kop erboven: papieren achtergrond, de kop in
// het donkerblauw van de Bijbelreis, het echte scherm daaronder (verkleind, met ronde hoeken). Het scherm zelf blijft
// onbewerkt: wat de App Store toont, is wat de app toont. Gebruikt door simulator-test.mjs (echte iOS-beelden) en
// screenshots.mjs (browserbeelden, alleen ter vergelijking).
export const KOPPEN = {
  "0-wat-lees-je-vandaag": "Naast je open Bijbel",
  "1-verhaal": "Lees het Bijbelverhaal",
  "2-reis-tafereel": "Volg de reis op de kaart",
  "3-wie-is-wie": "Ontmoet de mensen uit de Bijbel",
  "4-speurtocht": "Ontdek het in de Bijbel",
  "5-paspoort": "Jouw persoonlijke Bijbelreis",
};
const xml = (t) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

export async function metKop(sharp, bron, doel, kop) {
  const m = await sharp(bron).metadata(), W = m.width, H = m.height;
  const liggendScherm = W / H > 0.6; // iPad: minder hoog, dus een lagere kop
  const kopH = Math.round(H * (liggendScherm ? 0.13 : 0.15)), rand = Math.round(W * 0.06);
  const schaal = Math.min((W - 2 * rand) / W, (H - kopH - rand) / H);
  const w = Math.round(W * schaal), h = Math.round(H * schaal), r = Math.round(w * 0.05);
  const masker = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" ry="${r}"/></svg>`);
  const scherm = await sharp(bron).flatten({ background: "#f5f0e5" }).resize(w, h).composite([{ input: masker, blend: "dest-in" }]).png().toBuffer();
  // De kop past altijd op één regel: de lettergrootte volgt de lengte.
  const fs = Math.round(Math.min(kopH * 0.42, (W - 2 * rand) / (kop.length * 0.5)));
  const x = Math.round((W - w) / 2), y = kopH;
  const lijst = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#f5f0e5"/>
    <text x="${W / 2}" y="${Math.round(kopH * 0.62)}" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="${fs}" fill="#243d70">${xml(kop)}</text>
    <rect x="${x - 3}" y="${y - 3}" width="${w + 6}" height="${h + 6}" rx="${r + 3}" ry="${r + 3}" fill="#243d70" fill-opacity="0.16"/>
  </svg>`);
  await sharp(lijst).composite([{ input: scherm, left: x, top: y }]).flatten({ background: "#f5f0e5" }).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toFile(doel);
}
