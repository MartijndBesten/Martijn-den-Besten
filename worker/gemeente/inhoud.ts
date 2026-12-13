// De uitwerking van één preek (kolom gm_preek.inhoud): schema, normalisatie en inhoudelijke controles.
// Alles wat van buiten komt (AI, geplakte JSON, het beheerscherm) gaat door normaliseerInhoud(): onbekende velden
// vallen weg, teksten worden begrensd, activiteiten worden technisch gecontroleerd. De voorkant zet alles als tekst
// (textContent), nooit als HTML.

import { bijbelsTafereel } from "./prent";

export const BIJBELBOEKEN = [
  "Genesis", "Exodus", "Leviticus", "Numeri", "Deuteronomium", "Jozua", "Richteren", "Ruth", "1 Samuël", "2 Samuël",
  "1 Koningen", "2 Koningen", "1 Kronieken", "2 Kronieken", "Ezra", "Nehemia", "Esther", "Job", "Psalm", "Psalmen",
  "Spreuken", "Prediker", "Hooglied", "Jesaja", "Jeremia", "Klaagliederen", "Ezechiël", "Daniël", "Hosea", "Joël",
  "Amos", "Obadja", "Jona", "Micha", "Nahum", "Habakuk", "Sefanja", "Haggai", "Zacharia", "Maleachi",
  "Mattheüs", "Markus", "Lukas", "Johannes", "Handelingen", "Romeinen", "1 Korinthe", "2 Korinthe", "Galaten",
  "Efeze", "Filippenzen", "Kolossenzen", "1 Thessalonicenzen", "2 Thessalonicenzen", "1 Timotheüs", "2 Timotheüs",
  "Titus", "Filemon", "Hebreeën", "Jakobus", "1 Petrus", "2 Petrus", "1 Johannes", "2 Johannes", "3 Johannes", "Judas",
  "Openbaring",
];
const BOEK_RE = new RegExp(`^(${BIJBELBOEKEN.map((b) => b.replace(/ /g, "\\s")).sort((a, b) => b.length - a.length).join("|")})\\s+\\d+(?::\\d+(?:[–-]\\d+)?(?:,\\s*\\d+(?:[–-]\\d+)?)*)?(?:\\s*[–-]\\s*\\d+(?::\\d+)?)?$`);
export const geldigeVerwijzing = (ref: string) => BOEK_RE.test(ref.trim());

/** Stappen van de beeldreis ‘licht door de scheur’ (lichtbeeld.js), in de volgorde waarin het licht doorbreekt. */
export const LICHT_FASEN = ["donker", "gebed", "opening", "komst", "kruis", "wederkomst"] as const;

export type Activiteit =
  | { type: "woordzoeker"; titel: string; woorden: string[]; grootte?: number }
  | { type: "memory"; titel: string; paren: [string, string][]; plaatjes?: boolean }
  | { type: "quiz"; titel: string; vragen: { vraag: string; opties: string[]; goed: number; uitleg: string; ref: string }[] }
  | { type: "volgorde"; titel: string; items: string[]; uitleg: string }
  | { type: "aanvullen"; titel: string; ref: string; tekst: string; extra: string[] }
  | { type: "sleep"; titel: string; uitleg: string; groepen: { naam: string; items: string[] }[] }
  | { type: "puzzel"; titel: string; plaat: string; stukken: number }
  | { type: "ontdekplaat"; titel: string; plaat: string; zoek: { id: string; label: string; uitleg: string }[] }
  | { type: "reflectie"; titel: string; kaarten: { vraag: string; tekst: string }[] };

const s = (v: unknown, max = 600): string => (typeof v === "string" ? v.replace(/\r/g, "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max) : "");
const arr = <T>(v: unknown, max: number, f: (x: unknown) => T | null): T[] => (Array.isArray(v) ? v.slice(0, max).map(f).filter((x): x is T => x !== null && x !== "") : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const tekstLijst = (v: unknown, max = 12, lengte = 600) => arr(v, max, (x) => s(x, lengte) || null);
const tekstRef = (v: unknown) => {
  const o = obj(v);
  const ref = s(o.ref, 80);
  const tekst = s(o.tekst, 700);
  return ref || tekst ? { ref, tekst, vertaling: s(o.vertaling, 10) || "HSV" } : null;
};
// De kerntekst mag een heel gedeelte zijn (tot 2.400 tekens, zodat een volledige Schriftlezing als Jesaja 40:1-11 niet
// midden in een vers wordt afgekapt) met één vers dat centraal staat (‘nadruk’).
const kernTekst = (v: unknown) => {
  const o = obj(v);
  const basis = tekstRef(o);
  if (!basis) return null;
  const nadruk = tekstRef(o.nadruk);
  return { ...basis, tekst: s(o.tekst, 2400), ...(nadruk ? { nadruk } : {}) };
};
const kopTekst = (v: unknown) => {
  const o = obj(v);
  const kop = s(o.kop, 120);
  const tekst = s(o.tekst, 2400);
  return kop || tekst ? { kop, tekst } : null;
};

/** Letters voor de woordzoeker: hoofdletters A–Z, accenten weg (Ë → E), spaties en streepjes weg. */
export const zoekwoord = (w: string) =>
  w.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]/g, "");

function activiteit(v: unknown, fouten: string[]): Activiteit | null {
  const o = obj(v);
  const titel = s(o.titel, 120);
  switch (o.type) {
    case "woordzoeker": {
      const woorden = [...new Set(tekstLijst(o.woorden, 14, 24).map(zoekwoord).filter((w) => w.length >= 3 && w.length <= 12))];
      if (woorden.length < 4) return fouten.push(`Woordzoeker ‘${titel}’: minstens vier woorden van 3–12 letters.`), null;
      const grootte = Math.max(8, Math.min(14, Number(o.grootte) || 0)) || undefined;
      return { type: "woordzoeker", titel, woorden, grootte };
    }
    case "memory": {
      const paren = arr(o.paren, 10, (p) => (Array.isArray(p) && s(p[0], 60) && s(p[1], 60) ? ([s(p[0], 60), s(p[1], 60)] as [string, string]) : null));
      if (paren.length < 3) return fouten.push(`Memory ‘${titel}’: minstens drie paren.`), null;
      // plaatjes: elk paar is twee keer hetzelfde plaatje uit de tekenset (voor kinderen die nog niet lezen).
      return { type: "memory", titel, paren, ...(o.plaatjes === true ? { plaatjes: true } : {}) };
    }
    case "quiz": {
      const vragen = arr(o.vragen, 12, (x) => {
        const q = obj(x);
        const opties = tekstLijst(q.opties, 5, 160);
        const goed = Number(q.goed);
        if (!s(q.vraag) || opties.length < 2 || !Number.isInteger(goed) || goed < 0 || goed >= opties.length) return null;
        return { vraag: s(q.vraag, 300), opties, goed, uitleg: s(q.uitleg, 500), ref: s(q.ref, 80) };
      });
      if (!vragen.length) return fouten.push(`Quiz ‘${titel}’: geen geldige vragen (opties en het juiste antwoord).`), null;
      return { type: "quiz", titel, vragen };
    }
    case "volgorde": {
      const items = tekstLijst(o.items, 8, 140);
      if (items.length < 3) return fouten.push(`Volgorde ‘${titel}’: minstens drie onderdelen.`), null;
      return { type: "volgorde", titel, items, uitleg: s(o.uitleg, 500) };
    }
    case "aanvullen": {
      const tekst = s(o.tekst, 600);
      if (!/\[[^\]]+\]/.test(tekst)) return fouten.push(`Aanvullen ‘${titel}’: zet de weg te laten woorden tussen [haken].`), null;
      return { type: "aanvullen", titel, ref: s(o.ref, 80), tekst, extra: tekstLijst(o.extra, 6, 40) };
    }
    case "sleep": {
      const groepen = arr(o.groepen, 4, (g) => {
        const x = obj(g);
        const items = tekstLijst(x.items, 6, 80);
        return s(x.naam, 60) && items.length ? { naam: s(x.naam, 60), items } : null;
      });
      if (groepen.length < 2) return fouten.push(`Sleepopdracht ‘${titel}’: minstens twee groepen.`), null;
      return { type: "sleep", titel, uitleg: s(o.uitleg, 400), groepen };
    }
    case "puzzel":
      return { type: "puzzel", titel, plaat: s(o.plaat, 40) || "advent", stukken: [6, 9, 12, 16].includes(Number(o.stukken)) ? Number(o.stukken) : 9 };
    case "ontdekplaat": {
      const zoek = arr(o.zoek, 10, (z) => {
        const x = obj(z);
        return s(x.id, 30) ? { id: s(x.id, 30), label: s(x.label, 60), uitleg: s(x.uitleg, 400) } : null;
      });
      if (!zoek.length) return fouten.push(`Ontdekplaat ‘${titel}’: niets om te zoeken.`), null;
      return { type: "ontdekplaat", titel, plaat: s(o.plaat, 40) || "advent", zoek };
    }
    case "reflectie": {
      const kaarten = arr(o.kaarten, 8, (k) => {
        const x = obj(k);
        return s(x.vraag, 300) ? { vraag: s(x.vraag, 300), tekst: s(x.tekst, 600) } : null;
      });
      if (!kaarten.length) return fouten.push(`Reflectie ‘${titel}’: geen kaarten.`), null;
      return { type: "reflectie", titel, kaarten };
    }
    default:
      if (o.type) fouten.push(`Onbekende activiteit ‘${s(o.type, 30)}’ weggelaten.`);
      return null;
  }
}
const activiteiten = (v: unknown, fouten: string[]) => arr(v, 10, (x) => activiteit(x, fouten));

function kind(v: unknown, fouten: string[]) {
  const o = obj(v);
  return {
    titel: s(o.titel, 120),
    // Personages en stijl die op alle platen van dit verhaal gelijk blijven (voor herkenbare, consistente illustraties).
    tekenstijl: s(o.tekenstijl, 600),
    referentie_id: Number.isInteger(o.referentie_id) && (o.referentie_id as number) > 0 ? (o.referentie_id as number) : 0,
    // Eén voorbeeldplaat per vast personage (naam uit de tekenstijl → beeld-id); een bladzijde krijgt alleen die van wie erop staat.
    referenties: (() => {
      const r: Record<string, number> = {};
      for (const [k, v] of Object.entries(obj(o.referenties))) if (/^[\p{L}'’ -]{1,32}$/u.test(k) && Number.isInteger(v) && (v as number) > 0) r[k] = v as number;
      return Object.keys(r).length ? r : undefined;
    })(),
    verhaal: arr(o.verhaal, 8, (x) => {
      const p = obj(x);
      if (!s(p.tekst)) return null;
      // Storyboard per bladzijde: wat er op de plaat moet staan (voor de illustratie en de controle), en de gekozen
      // illustratie (id in gm_kleurplaat, soort 'prent'). ‘voorlees’ is de tekst voor de voorleesstem als die afwijkt
      // van de getoonde tekst (uitspraak); nooit interface-tekst.
      const pl = obj(p.plaat);
      const plaat = {
        beschrijving: s(pl.beschrijving, 600),
        personen: s(pl.personen, 300),
        omgeving: s(pl.omgeving, 300),
        sfeer: s(pl.sfeer, 200),
        verband: s(pl.verband, 300),
        prompt: s(pl.prompt, 1200),
        referentie: pl.referentie === true,
        // ‘bijbel’ (tafereel uit de Bijbelse tijd: geen moderne voorwerpen) of ‘nu’; leeg = herkennen aan de woorden.
        ...(pl.tijd === "bijbel" || pl.tijd === "nu" ? { tijd: pl.tijd as string } : {}),
        beeld_id: Number.isInteger(pl.beeld_id) && (pl.beeld_id as number) > 0 ? (pl.beeld_id as number) : 0,
        alt: s(pl.alt, 200),
      };
      const audio = Number(p.audio_id);
      return { tekst: s(p.tekst, 700), beeld: s(p.beeld, 40), voorlees: s(p.voorlees, 900), plaat, ...(Number.isInteger(audio) && audio > 0 ? { audio_id: audio } : {}) };
    }),
    kern: s(o.kern, 300),
    onthoudtekst: tekstRef(o.onthoudtekst),
    thuis: s(o.thuis, 600),
    gebed: s(o.gebed, 700),
    activiteiten: activiteiten(o.activiteiten, fouten),
  };
}

export function normaliseerInhoud(invoer: unknown): { inhoud: Record<string, unknown>; fouten: string[] } {
  const o = obj(invoer);
  const fouten: string[] = [];
  const g = obj(o.groepen);
  const k = obj(g.kinderen);
  const t = obj(g.tieners);
  const v = obj(g.volwassenen);
  const d = obj(g.verdieping);
  const w = obj(o.woensdag);
  const wg = obj(w.groepen);
  const woensdagGroep = (x: unknown) => {
    const y = obj(x);
    return { kern: s(y.kern, 400), tekst: tekstRef(y.tekst), vraag: s(y.vraag, 300), toepassing: s(y.toepassing, 500), gebed: s(y.gebed, 600) };
  };
  const meta = obj(o.meta);
  const inhoud = {
    schema: 1,
    meta: { gegenereerd_door: s(meta.gegenereerd_door, 80), bron_soort: s(meta.bron_soort, 80), opmerking: s(meta.opmerking, 600) },
    thema: s(o.thema, 140),
    kort: s(o.kort, 400),
    periode: s(o.periode, 30),
    schrift: arr(o.schrift, 6, (x) => {
      const y = obj(x);
      return s(y.ref, 80) ? { ref: s(y.ref, 80), hoofd: !!y.hoofd } : null;
    }),
    kerntekst: kernTekst(o.kerntekst),
    uitspraken: arr(o.uitspraken, 8, (x) => {
      const y = obj(x);
      if (!s(y.tekst, 300)) return null;
      const t = Number(y.t);
      return { tekst: s(y.tekst, 300), herkomst: y.herkomst === "predikant" ? "predikant" : "samenvatting", ...(Number.isFinite(t) && t >= 0 ? { t: Math.round(t) } : {}) };
    }),
    samenvatting: { kort: s(obj(o.samenvatting).kort, 2400), lang: arr(obj(o.samenvatting).lang, 10, kopTekst) },
    opbouw: arr(o.opbouw, 8, (x) => {
      const y = obj(x);
      return s(y.kop, 140) ? { kop: s(y.kop, 140), punten: tekstLijst(y.punten, 8, 400) } : null;
    }),
    verbanden: arr(o.verbanden, 12, (x) => {
      const y = obj(x);
      if (!s(y.ref, 80)) return null;
      return { ref: s(y.ref, 80), titel: s(y.titel, 120), uitleg: s(y.uitleg, 700), herkomst: y.herkomst === "preek" ? "preek" : "aanvulling", testament: y.testament === "NT" ? "NT" : "OT" };
    }),
    begrippen: arr(o.begrippen, 12, (x) => {
      const y = obj(x);
      return s(y.woord, 60) ? { woord: s(y.woord, 60), uitleg: s(y.uitleg, 600) } : null;
    }),
    achtergrond: arr(o.achtergrond, 6, kopTekst),
    groepen: {
      kinderen: { jong: kind(k.jong, fouten), oud: kind(k.oud, fouten) },
      tieners: {
        intro: s(t.intro, 900),
        kern: s(t.kern, 300),
        keuze: (() => {
          const c = obj(t.keuze);
          const opties = arr(c.opties, 5, (x) => {
            const y = obj(x);
            return s(y.tekst, 120) ? { tekst: s(y.tekst, 120), reactie: s(y.reactie, 600) } : null;
          });
          return s(c.vraag) && opties.length >= 2 ? { vraag: s(c.vraag, 200), opties, afsluiting: s(c.afsluiting, 600) } : null;
        })(),
        dilemma: (() => {
          const c = obj(t.dilemma);
          return s(c.situatie) ? { situatie: s(c.situatie, 900), vraag: s(c.vraag, 300), gedachten: tekstLijst(c.gedachten, 5, 500) } : null;
        })(),
        vragen: arr(t.vragen, 8, (x) => {
          const y = obj(x);
          return s(y.vraag) ? { vraag: s(y.vraag, 300), antwoord: s(y.antwoord, 1400), refs: tekstLijst(y.refs, 6, 80) } : null;
        }),
        reflectie: tekstLijst(t.reflectie, 6, 300),
        uitdaging: s(t.uitdaging, 600),
        activiteiten: activiteiten(t.activiteiten, fouten),
      },
      volwassenen: {
        punten: tekstLijst(v.punten, 8, 500),
        toepassing: tekstLijst(v.toepassing, 6, 500),
        bezinning: tekstLijst(v.bezinning, 6, 300),
        gezinsgesprek: tekstLijst(v.gezinsgesprek, 6, 300),
        gebed: s(v.gebed, 900),
        opname: s(v.opname, 300).startsWith("https://") ? s(v.opname, 300) : "",
        // Een bijzonder blok bij deze zondag, bijvoorbeeld de voorbereiding op het Heilig Avondmaal (6-12-2026).
        ...(() => {
          const b = obj(v.bijzonder);
          const x = { titel: s(b.titel, 120), inleiding: s(b.inleiding, 1400), punten: tekstLijst(b.punten, 8, 700), vragen: tekstLijst(b.vragen, 6, 300), gebed: s(b.gebed, 900) };
          return x.titel && (x.inleiding || x.punten.length) ? { bijzonder: x } : {};
        })(),
      },
      verdieping: { gespreksvragen: tekstLijst(d.gespreksvragen, 10, 300), leesrooster: tekstLijst(d.leesrooster, 7, 120) },
    },
    woensdag: {
      datum: /^\d{4}-\d{2}-\d{2}$/.test(s(w.datum, 10)) ? s(w.datum, 10) : "",
      vanaf: s(w.vanaf, 40),
      thema: s(w.thema, 140),
      kernvraag: s(w.kernvraag, 300),
      gezin: s(w.gezin, 700),
      groepen: { kinderen: woensdagGroep(wg.kinderen), tieners: woensdagGroep(wg.tieners), volwassenen: woensdagGroep(wg.volwassenen), verdieping: woensdagGroep(wg.verdieping) },
    },
    kleurplaat: {
      woorden: [...new Set(tekstLijst(obj(o.kleurplaat).woorden, 24, 30))],
      onderschrift: s(obj(o.kleurplaat).onderschrift, 160),
      sets: arr(obj(o.kleurplaat).sets, 6, (x) => { const l = tekstLijst(x, 4, 30); return l.length ? l : null; }),
      // Kleurplaatscènes: één samenhangend tafereel per scène uit kernwoorden van de preek (storyboard + Engelse opdracht
      // voor het beeldmodel). ‘beeld_id’ is de in het beheer gekozen lijntekening (gm_kleurplaat, soort 'prent').
      scenes: arr(obj(o.kleurplaat).scenes, 6, (x) => {
        const sc = obj(x);
        const titel = s(sc.titel, 80), prompt = s(sc.prompt, 900);
        if (!titel && !prompt) return null;
        const id = Number(sc.beeld_id);
        return { titel, woorden: tekstLijst(sc.woorden, 8, 30), beschrijving: s(sc.beschrijving, 400), prompt, ...(sc.tijd === "bijbel" || sc.tijd === "nu" ? { tijd: sc.tijd as string } : {}), ...(Number.isInteger(id) && id > 0 ? { beeld_id: id } : {}) };
      }),
    },
    tijdlijn: { punten: tekstLijst(obj(o.tijdlijn).punten, 12, 40), toelichting: s(obj(o.tijdlijn).toelichting, 600) },
    // Alleen opgenomen als ze inhoud hebben: zo blijft een oudere uitwerking gelijk aan haar gepubliceerde versie
    // (het weekscherm zou anders een lege ‘wijziging’ tonen).
    // Korte terugblik op de vorige zondag (startpagina, onder de preek van deze week).
    ...(s(o.terugblik, 500) ? { terugblik: s(o.terugblik, 500) } : {}),
    // Headerafbeelding van deze week (startpagina): opdracht voor het beeldmodel, beschrijving en de gekozen tekening.
    ...(() => {
      const h = obj(o.held);
      const id = Number(h.beeld_id);
      const held = { prompt: s(h.prompt, 900), alt: s(h.alt, 200), ...(h.tijd === "bijbel" || h.tijd === "nu" ? { tijd: h.tijd as string } : {}), ...(Number.isInteger(id) && id > 0 ? { beeld_id: id } : {}) };
      return held.prompt || held.beeld_id ? { held } : {};
    })(),
    // Downloads bij deze preek (bijvoorbeeld de preekschrijfkaarten van de kerk): PDF of afbeelding in gm_kleurplaat
    // (soort 'bijlage'), openbaar zodra de preek gepubliceerd is. ‘voor’ bepaalt bij welke groep de download staat.
    ...(() => {
      const bijlagen = arr(o.bijlagen, 8, (x) => {
        const b = obj(x);
        const id = Number(b.bijlage_id), voor = ["jong", "oud", "tieners", "volwassenen", "alle"].includes(String(b.voor)) ? String(b.voor) : "alle";
        const mime = ["application/pdf", "image/jpeg", "image/png"].includes(String(b.mime)) ? String(b.mime) : "";
        if (!(Number.isInteger(id) && id > 0) || !mime || !s(b.titel)) return null;
        return { titel: s(b.titel, 120), voor, leeftijd: s(b.leeftijd, 20), naam: s(b.naam, 120).replace(/[^\p{L}\p{N} ._()-]/gu, "") || "download", mime, grootte: Number.isInteger(b.grootte) ? (b.grootte as number) : 0, bijlage_id: id };
      });
      return bijlagen.length ? { bijlagen } : {};
    })(),
    // Beeldreis ‘licht door de scheur’ (Derde Advent, 13-12-2026): een getekende wereld waarin het licht per stap verder
    // doorbreekt (lichtbeeld.js). ‘fase’ kiest wat er bij die stap in beeld komt; ‘jong’ is de tekst voor 4–7 jaar.
    ...(() => {
      const l = obj(o.lichtbeeld);
      const stappen = arr(l.stappen, 8, (x) => {
        const y = obj(x);
        const fase = LICHT_FASEN.includes(String(y.fase) as (typeof LICHT_FASEN)[number]) ? String(y.fase) : "";
        return fase && s(y.kop, 80) ? { fase, kop: s(y.kop, 80), tekst: s(y.tekst, 500), jong: s(y.jong, 300), ref: s(y.ref, 80) } : null;
      });
      return stappen.length >= 2 ? { lichtbeeld: { titel: s(l.titel, 120), intro: s(l.intro, 400), stappen, slot: s(l.slot, 500) } } : {};
    })(),
    // Gezinsmoment voor thuis (5–10 minuten), direct na de zondag zichtbaar (los van het woensdagmoment).
    ...(() => {
      const g = obj(o.gezinsmoment);
      const x = { titel: s(g.titel, 120), duur: s(g.duur, 40), intro: s(g.intro, 500), lezing: tekstRef(g.lezing), stappen: tekstLijst(g.stappen, 8, 400), vraag_jong: s(g.vraag_jong, 300), vraag_oud: s(g.vraag_oud, 400), doen: s(g.doen, 600), gebed: s(g.gebed, 700) };
      return x.titel && (x.stappen.length || x.doen) ? { gezinsmoment: x } : {};
    })(),
    // Controlelijst van de redactie (vaste punten in het beheer): per punt afgevinkt, bij welke versie en wanneer.
    controle: (() => {
      const uit: Record<string, { ok: boolean; versie: number; tijd: number }> = {};
      for (const [k, v] of Object.entries(obj(o.controle)).slice(0, 20)) {
        if (!/^[a-z_]{2,30}$/.test(k)) continue;
        const x = obj(v);
        uit[k] = { ok: x.ok === true, versie: Number.isInteger(x.versie) ? (x.versie as number) : 0, tijd: Number.isInteger(x.tijd) ? (x.tijd as number) : 0 };
      }
      return uit;
    })(),
  };
  return { inhoud, fouten };
}

/** Vaste controlepunten vóór goedkeuren (kwaliteitsronde 29-11-2026). Sleutels moeten gelijk zijn aan die in beheer.js. */
export const CONTROLEPUNTEN = ["theologie", "verwijzingen", "predikant", "herkomst", "taal", "kinderen", "ouderen", "woensdag", "prentenboek", "kleurplaat"] as const;

// Engelse woorden die in Nederlandse kerkelijke tekst niet thuishoren (taalregel); losse leenwoorden als ‘quiz’ mogen.
const ENGELS = /\b(challenge|mindset|feedback|takeaway|reminder|journaling|highlights?|awesome|stuff|nice)\b/i;

// Moderne voorwerpen die in een Bijbels tafereel niet thuishoren (in het storyboard).
const MODERN = /\b(electric\w*|light ?bulbs?|lampshades?|(?:wall )?sockets?|switch(?:es)?|cables?|clocks?|glasses|spectacles|television|phones?|cars?|bus|bicycles?|plastic|stopcontact|lamp(?:en)? met kap|klok|bril|telefoon|auto|fiets)\b/i;

/** Inhoudelijke waarschuwingen voor de redactie (blokkeren niets). */
export function controleerInhoud(inhoud: Record<string, unknown>, bronTekst = ""): string[] {
  const w: string[] = [];
  type Te = { thema?: string; kerntekst?: { tekst?: string; ref?: string } | null; schrift?: { ref: string }[]; verbanden?: { ref: string }[]; uitspraken?: { tekst: string; herkomst: string }[]; woensdag?: { thema?: string; vanaf?: string } };
  const i = inhoud as unknown as Te;
  i.schrift ??= [];
  i.verbanden ??= [];
  i.uitspraken ??= [];
  i.woensdag ??= {};
  if (!i.thema) w.push("Er is nog geen thema.");
  if (!i.kerntekst?.tekst) w.push("De kerntekst ontbreekt.");
  const refs: string[] = [];
  const verzamel = (r?: string) => r && refs.push(r);
  i.schrift.forEach((x) => verzamel(x.ref));
  verzamel(i.kerntekst?.ref);
  i.verbanden.forEach((x) => verzamel(x.ref));
  for (const r of refs) if (!geldigeVerwijzing(r)) w.push(`Bijbelverwijzing niet herkend: ‘${r}’. Controleer boek, hoofdstuk en vers.`);
  // Uitspraken die aan de predikant worden toegeschreven, moeten in de bron (transcriptie/aantekeningen) staan.
  const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const bron = norm(bronTekst);
  for (const u of i.uitspraken) {
    if (u.herkomst !== "predikant") continue;
    const woorden = norm(u.tekst).split(" ").filter((x) => x.length > 3);
    const gevonden = woorden.filter((x) => bron.includes(x)).length;
    if (!bron || gevonden < Math.ceil(woorden.length * 0.7))
      w.push(`Uitspraak ‘${u.tekst.slice(0, 60)}…’ staat als uitspraak van de predikant, maar is niet in de bron teruggevonden. Controleer de toeschrijving of maak er een samenvatting van.`);
  }
  if (i.woensdag.thema && !i.woensdag.vanaf) w.push("Het woensdagmoment heeft geen tijdstip van verschijnen.");
  const vermeden = new Set<string>();
  loopTeksten(inhoud, (t) => { for (const [re, , naam] of VERMEDEN) if (re.test(t)) vermeden.add(naam); re0(); return t; });
  if (vermeden.size) w.push("De tekst bevat een woord dat we binnen Bijbelreis bewust niet gebruiken (zie de taalregels in docs/gemeente/README.md). Kies gewone kerkelijke taal: ‘deze zondag’, ‘deze week’, ‘samen verder’.");
  // ‘Here’ in plaats van ‘Heere’ (bijvoorbeeld na handmatig bewerken)
  let here = 0;
  loopNederlands(structuredClone(inhoud), (t) => { here += (t.match(/\bHere\b/g) || []).length; return t; });
  if (here) w.push(`Er staat ${here} keer ‘Here’ in de tekst. Schrijf altijd ‘Heere’.`);
  // Engelse woorden
  const engels = new Set<string>();
  // (niet in de Engelse opdrachten aan het beeldmodel)
  const engelsIn = (x: unknown, sleutel = ""): void => {
    if (sleutel === "prompt" || sleutel === "tekenstijl") return;
    if (typeof x === "string") { const m = ENGELS.exec(x); if (m) engels.add(m[1].toLowerCase()); }
    else if (Array.isArray(x)) x.forEach((y) => engelsIn(y, sleutel));
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) engelsIn(v, k);
  };
  engelsIn(inhoud);
  if (engels.size) w.push(`Engels woord in de tekst: ${[...engels].map((x) => `‘${x}’`).join(", ")}. Gebruik een Nederlands woord.`);
  // Prentenboek: elke bladzijde een gekozen plaat; voor 4–7 korte bladzijden (voorlezen).
  const kinderen = (obj(obj(inhoud.groepen).kinderen)) as Record<string, { verhaal?: { tekst?: string; plaat?: { beeld_id?: number } }[] }>;
  for (const [niveau, naam] of [["jong", "4–7"], ["oud", "8–11"]] as const) {
    const verhaal = kinderen[niveau]?.verhaal ?? [];
    const zonder = verhaal.map((b, n) => (b.plaat && !b.plaat.beeld_id ? n + 1 : 0)).filter(Boolean);
    if (zonder.length) w.push(`Prentenboek ${naam}: nog geen gekozen plaat bij bladzijde ${zonder.join(", ")} (de site toont dan een eenvoudige tekening).`);
    if (niveau === "jong") {
      const lang = verhaal.map((b, n) => ((b.tekst ?? "").split(/\s+/).filter(Boolean).length > 45 ? n + 1 : 0)).filter(Boolean);
      if (lang.length) w.push(`Prentenboek 4–7: bladzijde ${lang.join(", ")} heeft meer dan 45 woorden. Houd het kort om voor te lezen.`);
    }
  }
  // Illustraties (besluit Martijn 01-12-2026): de plaat laat zien wat de bladzijde vertelt, en in een Bijbels tafereel staat
  // niets moderns. Waarschuwingen op basis van het storyboard; de plaat zelf bekijkt de redactie (controlepunt prentenboek).
  for (const [niveau, naam] of [["jong", "4–7"], ["oud", "8–11"]] as const) {
    const verhaal = (kinderen[niveau]?.verhaal ?? []) as { tekst?: string; plaat?: Record<string, unknown> }[];
    verhaal.forEach((b, n) => {
      const pl = b.plaat ?? {};
      const sb = `${pl.prompt ?? ""} ${pl.personen ?? ""} ${pl.beschrijving ?? ""}`;
      if (!sb.trim()) return;
      // Besluit Martijn 02-12-2026: niet iedere persoon in de verhaaltekst hoeft op de plaat te staan (een plaat toont
      // het beeldmoment, niet elke naam); daarom geen waarschuwing meer op ontbrekende personen in het storyboard.
      // ‘No lamps, no electric light’ is juist goed: ontkenningen tellen niet mee.
      const modern = bijbelsTafereel(sb, pl.tijd as string | undefined) && MODERN.exec(sb.replace(/\b(no|not|without|nothing|geen|zonder|niets)\s+(?:[\w-]+\s+){0,2}?[\w-]+/gi, " "));
      if (modern) w.push(`Prentenboek ${naam}, bladzijde ${n + 1}: Bijbels tafereel met iets moderns in het storyboard (‘${modern[1]}’). Haal het weg.`);
    });
  }
  // Kleurplaatscènes zonder gekozen tekening
  const scenes = (obj(inhoud.kleurplaat).scenes as { titel?: string; beeld_id?: number }[] | undefined) ?? [];
  if (scenes.length && !scenes.some((x) => x.beeld_id)) w.push("Er is nog geen kleurplaat gekozen bij deze preek (Beheer → Kleurplaten bij de preek).");
  // Volwassenen en verdieping mogen geen gelijke teksten hebben.
  const g = obj(inhoud.groepen);
  const tekstenVan = (x: unknown) => { const l: string[] = []; loopTeksten(x, (t) => { if (t.length >= 60) l.push(t.trim()); return t; }); return new Set(l); };
  const vol = tekstenVan(g.volwassenen), ver = tekstenVan(g.verdieping);
  const dubbel = [...vol].filter((t) => ver.has(t));
  if (dubbel.length) w.push(`Volwassenen en Verdieping hebben ${dubbel.length === 1 ? "een gelijke tekst" : `${dubbel.length} gelijke teksten`} (‘${dubbel[0].slice(0, 50)}…’). Maak ze verschillend.`);
  return w;
}

// Taalvoorkeur (besluit Martijn, 29-11-2026): nergens ‘etappe(s)’. Natuurlijke, kerkelijke taal.
// [patroon, vervanging, naam]; de vervanging behoudt de hoofdletter.
const VERMEDEN: [RegExp, string, string][] = [
  [/\b([Ee])tappes\b/g, "stappen", "etappes"],
  [/\b([Ee])tappe\b/g, "stap", "etappe"],
];
function re0() { for (const [re] of VERMEDEN) re.lastIndex = 0; }
function loopTeksten(x: unknown, f: (t: string) => string): unknown {
  if (typeof x === "string") return f(x);
  if (Array.isArray(x)) { for (let n = 0; n < x.length; n++) x[n] = loopTeksten(x[n], f); return x; }
  if (x && typeof x === "object") { for (const k of Object.keys(x)) (x as Record<string, unknown>)[k] = loopTeksten((x as Record<string, unknown>)[k], f); return x; }
  return x;
}
/** Teksten in Nederlandse velden (niet de Engelse opdrachten aan het beeldmodel). */
function loopNederlands(x: unknown, f: (t: string) => string, sleutel = ""): unknown {
  if (sleutel === "prompt" || sleutel === "tekenstijl") return x;
  if (typeof x === "string") return f(x);
  if (Array.isArray(x)) { for (let n = 0; n < x.length; n++) x[n] = loopNederlands(x[n], f, sleutel); return x; }
  if (x && typeof x === "object") { for (const k of Object.keys(x)) (x as Record<string, unknown>)[k] = loopNederlands((x as Record<string, unknown>)[k], f, k); return x; }
  return x;
}
/** Vervangt vermeden woorden in alle teksten van een (gegenereerde) uitwerking; geeft meldingen voor het beheer. */
export function zuiverTaal(inhoud: Record<string, unknown>): string[] {
  let aantal = 0, heere = 0;
  loopTeksten(inhoud, (t) => {
    let u = t;
    for (const [re, door] of VERMEDEN) u = u.replace(re, (_m, h: string) => { aantal++; return (h === "E" ? door[0].toUpperCase() : door[0]) + door.slice(1); });
    return u;
  });
  // Altijd ‘Heere’, nooit ‘Here’ (besluit Martijn 30-11-2026; ook de HSV en de Statenvertaling schrijven ‘Heere’).
  loopNederlands(inhoud, (t) => t.replace(/\bHere\b/g, () => { heere++; return "Heere"; }));
  const uit: string[] = [];
  if (aantal) uit.push(`Taal: ${aantal} woord(en) die we binnen Bijbelreis niet gebruiken zijn vervangen door ‘stap’ of ‘stappen’. Lees die zinnen even na of ze natuurlijk lopen.`);
  if (heere) uit.push(`Taal: ${heere} keer ‘Here’ vervangen door ‘Heere’.`);
  return uit;
}
