// Controle van een ingezonden foto (prikbord). De browser maakt er al een nieuwe JPEG van (canvas), maar de server
// vertrouwt dat niet: alleen een geldige baseline/progressive JPEG, binnen de maten, en alle APPn-segmenten behalve
// JFIF (APP0) en alle commentaar (COM) eruit. Daarmee verdwijnen EXIF (APP1, met GPS-locatie en toestel), XMP,
// ICC-profielen en IPTC (APP13). Er wordt niets aan de beeldpunten veranderd.

export type JpegUitkomst = { ok: true; bytes: Uint8Array; breedte: number; hoogte: number; verwijderd: number } | { ok: false; reden: string };

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

export function schoonJpeg(invoer: Uint8Array, maxZijde = 4096): JpegUitkomst {
  const b = invoer;
  if (b.length < 200 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return { ok: false, reden: "Dit is geen JPEG-foto." };
  const delen: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2;
  let breedte = 0;
  let hoogte = 0;
  let verwijderd = 0;
  while (i < b.length) {
    if (b[i] !== 0xff) return { ok: false, reden: "De foto is beschadigd." };
    let m = b[i + 1];
    // opvulbytes 0xFF overslaan
    while (m === 0xff && i + 2 < b.length) {
      i++;
      m = b[i + 1];
    }
    if (m === 0xd9) return { ok: false, reden: "De foto is onvolledig." }; // EOI vóór SOS
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
      delen.push(b.subarray(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 4 > b.length) return { ok: false, reden: "De foto is onvolledig." };
    const len = (b[i + 2] << 8) | b[i + 3];
    if (len < 2 || i + 2 + len > b.length) return { ok: false, reden: "De foto is beschadigd." };
    const segment = b.subarray(i, i + 2 + len);
    if (SOF.has(m)) {
      hoogte = (b[i + 5] << 8) | b[i + 6];
      breedte = (b[i + 7] << 8) | b[i + 8];
    }
    if (m === 0xda) {
      // Start of scan: de rest is beelddata (inclusief eventuele volgende scans) tot en met EOI.
      if (!breedte || !hoogte) return { ok: false, reden: "De foto mist zijn afmetingen." };
      let eind = b.length;
      while (eind > i && !(b[eind - 2] === 0xff && b[eind - 1] === 0xd9)) eind--;
      if (eind <= i + 2 + len) return { ok: false, reden: "De foto is onvolledig." };
      delen.push(b.subarray(i, eind));
      break;
    }
    const weg = (m >= 0xe1 && m <= 0xef) || m === 0xfe || (m === 0xe0 && !isJfif(segment));
    if (weg) verwijderd++;
    else delen.push(segment);
    i += 2 + len;
  }
  if (!breedte || !hoogte) return { ok: false, reden: "De foto mist zijn afmetingen." };
  if (breedte > maxZijde || hoogte > maxZijde) return { ok: false, reden: `De foto is te groot (meer dan ${maxZijde} beeldpunten).` };
  if (breedte < 200 || hoogte < 200) return { ok: false, reden: "De foto is te klein om de tekening te zien." };
  const totaal = delen.reduce((s, d) => s + d.length, 0);
  const uit = new Uint8Array(totaal);
  let p = 0;
  for (const d of delen) {
    uit.set(d, p);
    p += d.length;
  }
  return { ok: true, bytes: uit, breedte, hoogte, verwijderd };
}

function isJfif(seg: Uint8Array): boolean {
  return seg.length >= 9 && seg[4] === 0x4a && seg[5] === 0x46 && seg[6] === 0x49 && seg[7] === 0x46 && seg[8] === 0;
}

/** Bevat de JPEG nog een EXIF- of XMP-blok? (voor tests en de beheercontrole) */
export function heeftMetadata(b: Uint8Array): boolean {
  let i = 2;
  while (i + 4 < b.length && b[i] === 0xff) {
    const m = b[i + 1];
    if (m === 0xda) return false;
    const len = (b[i + 2] << 8) | b[i + 3];
    if ((m >= 0xe1 && m <= 0xef) || m === 0xfe) return true;
    i += 2 + len;
  }
  return false;
}

/** Afmetingen van een JPEG of PNG (zonder het beeld te decoderen), of null bij een ander of beschadigd bestand. */
export function beeldMaat(b: Uint8Array): { breedte: number; hoogte: number } | null {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { breedte: dv.getUint32(16), hoogte: dv.getUint32(20) };
  }
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length && b[i] === 0xff) {
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (SOF.has(m)) return { hoogte: (b[i + 5] << 8) | b[i + 6], breedte: (b[i + 7] << 8) | b[i + 8] };
    if (m === 0xda || len < 2) return null;
    i += 2 + len;
  }
  return null;
}
