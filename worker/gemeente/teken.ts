// Tekenen voor één preek: een plaat van het prentenboek (of de personageplaat) en een kleurplaatscène. Gedeeld door het
// beheer (één plaat op verzoek) en de automatische verwerking (alle platen achter elkaar). Elke tekening wordt bewaard
// als kandidaat; kiezen is een aparte stap (kies()).

import { tekenPrent } from "./ai";
import { blobBytes } from "./basis";
import { heldOpdracht, kleurplaatOpdracht, personages, personagesOpPlaat, prentOpdracht, referentieOpdracht } from "./prent";

/** Een fout in de vraag (verkeerde bladzijde, leeg storyboard): de beheerder moet eerst iets aanvullen. */
export class InvoerFout extends Error {}

export type Tekenwerk = { soort: "plaat"; niveau: "jong" | "oud"; n: number | "ref"; naam?: string } | { soort: "kleurplaat"; n: number } | { soort: "held" };

/** Tekent één plaat of kleurplaat voor deze preek en bewaart die als kandidaat. */
export async function tekenVoorPreek(
  env: Parameters<typeof tekenPrent>[0], db: D1Database, kerk: string, dagbudget: number, preekId: number, inhoud: any, werk: Tekenwerk, nu: number,
  opt: { extra?: string; seed?: number } = {},
): Promise<{ id: number; neurons: number; opdracht: string; titel: string }> {
  let opdracht = "", W = 1024, H = 768, titel = "", sleutel = "", soort = "prent";
  let refs: Uint8Array[] = [];
  if (werk.soort === "held") {
    if (!inhoud?.held?.prompt) throw new InvoerFout("Beschrijf eerst wat er op de omslagafbeelding moet staan.");
    opdracht = heldOpdracht(inhoud.held);
    titel = "omslagafbeelding";
    sleutel = `held|${nu}`;
  } else if (werk.soort === "kleurplaat") {
    const sc = Number.isInteger(werk.n) ? inhoud?.kleurplaat?.scenes?.[werk.n] : null;
    if (!sc) throw new InvoerFout("Onbekende kleurplaatscène.");
    if (!sc.prompt && !sc.beschrijving && !(sc.woorden || []).length) throw new InvoerFout("Beschrijf eerst wat er op de kleurplaat moet staan.");
    opdracht = kleurplaatOpdracht(sc);
    W = 864; H = 1088; soort = "kleurplaat";
    titel = `kleurplaat: ${String(sc.titel || `scène ${werk.n + 1}`).slice(0, 80)}`;
    sleutel = `kp|${werk.n}|${nu}`;
  } else {
    const kind = inhoud?.groepen?.kinderen?.[werk.niveau];
    if (!kind || !Array.isArray(kind.verhaal) || !kind.verhaal.length) throw new InvoerFout("Er is nog geen kinderverhaal voor deze leeftijd.");
    if (werk.n === "ref") {
      if (!kind.tekenstijl) throw new InvoerFout("Beschrijf eerst de vaste personages (tekenstijl) van dit verhaal.");
      const p = werk.naam ? personages(kind.tekenstijl).find((x) => x.naam === werk.naam) : undefined;
      if (werk.naam && !p) throw new InvoerFout(`Het personage ${werk.naam} staat niet in de tekenstijl.`);
      opdracht = referentieOpdracht(p ? `${p.naam}: ${p.beschrijving}` : kind.tekenstijl);
      W = 496; H = 368; titel = p ? `${werk.niveau}: personage ${p.naam}` : `${werk.niveau}: personages`;
    } else {
      const blad = Number.isInteger(werk.n) ? kind.verhaal[werk.n] : null;
      if (!blad) throw new InvoerFout("Onbekende bladzijde.");
      if (!blad.plaat?.prompt && !blad.plaat?.beschrijving) throw new InvoerFout("Vul eerst het storyboard van deze bladzijde in.");
      // Voorbeelden alleen voor de vaste personages die op deze bladzijde staan: per personage een eigen plaat (hoogstens
      // twee), of anders de gezamenlijke personageplaat (oudere preken).
      const op = blad.plaat?.referentie ? personagesOpPlaat(blad.plaat, kind.tekenstijl || "") : [];
      const eigen = op.map((p) => kind.referenties?.[p.naam]).filter((x: unknown): x is number => Number.isInteger(x));
      // Hoogstens twee voorbeeldplaten per tekening. Staan er drie of meer vaste personages op, dan krijgen de eerste twee
      // hun eigen voorbeeld en de rest alleen de beschrijving; nooit terugvallen op de oude gezamenlijke plaat als er
      // eigen voorbeelden zijn (fout gevonden 02-12-2026: Johannes kwam dan terug met zijn oude, lange haar).
      const perPersonage = eigen.length > 0 && eigen.length >= Math.min(op.length, 2);
      const ids: number[] = perPersonage ? eigen.slice(0, 2) : op.length && kind.referentie_id ? [kind.referentie_id] : [];
      for (const id of ids) {
        const ref = await db.prepare("SELECT beeld FROM gm_kleurplaat WHERE kerk = ?1 AND id = ?2 AND preek_id = ?3").bind(kerk, id, preekId).first<{ beeld: ArrayBuffer }>();
        if (ref?.beeld) refs.push(blobBytes(ref.beeld));
      }
      opdracht = prentOpdracht(blad.plaat, kind.tekenstijl || "", { perPersonage: perPersonage && refs.length === ids.length });
      titel = `${werk.niveau}: bladzijde ${werk.n + 1}`;
    }
    sleutel = `prent|${werk.niveau}|${werk.n === "ref" ? (werk.naam ? `ref-${werk.naam}` : "ref") : String(werk.n)}|${nu}`;
  }
  if (opt.extra && opt.extra.trim()) opdracht = `${opt.extra.trim().slice(0, 600)}. ${opdracht}`;
  const r = await tekenPrent(env, db, kerk, dagbudget, opdracht, nu, { breedte: W, hoogte: H, referenties: refs, seed: opt.seed, soort });
  if (r.beeld.length > 1_900_000) throw new Error("De tekening is te groot om op te slaan. Probeer het opnieuw.");
  const rij = await db
    .prepare("INSERT INTO gm_kleurplaat (kerk, preek_id, sleutel, soort, status, titel, mime, beeld) VALUES (?1, ?2, ?3, 'prent', 'kandidaat', ?4, ?5, ?6) RETURNING id")
    .bind(kerk, preekId, sleutel, titel, r.mime, r.beeld)
    .first<{ id: number }>();
  return { id: rij?.id ?? 0, neurons: r.neurons, opdracht, titel };
}

/** Zet een getekende kandidaat op zijn plek in de inhoud (zonder op te slaan) en markeert hem als gebruikt. */
export async function kies(db: D1Database, kerk: string, inhoud: any, werk: Tekenwerk, beeldId: number): Promise<void> {
  if (werk.soort === "held") {
    inhoud.held = { ...(inhoud.held || {}), beeld_id: beeldId };
  } else if (werk.soort === "kleurplaat") {
    const sc = inhoud?.kleurplaat?.scenes?.[werk.n];
    if (!sc) throw new InvoerFout("Onbekende kleurplaatscène.");
    sc.beeld_id = beeldId;
  } else {
    const kind = inhoud?.groepen?.kinderen?.[werk.niveau];
    if (!kind) throw new InvoerFout("Er is nog geen kinderverhaal voor deze leeftijd.");
    if (werk.n === "ref" && werk.naam) (kind.referenties ??= {})[werk.naam] = beeldId;
    else if (werk.n === "ref") kind.referentie_id = beeldId;
    else {
      const blad = kind.verhaal?.[werk.n];
      if (!blad) throw new InvoerFout("Onbekende bladzijde.");
      blad.plaat = { ...(blad.plaat || {}), beeld_id: beeldId };
    }
  }
  await db.prepare("UPDATE gm_kleurplaat SET status = 'actief' WHERE kerk = ?1 AND id = ?2").bind(kerk, beeldId).run();
}

/** Alles wat voor deze inhoud getekend moet worden, in een zinvolle volgorde (personages vóór de bladzijden). */
export function tekenlijst(inhoud: any, alleenOntbrekend = true): Tekenwerk[] {
  const uit: Tekenwerk[] = [];
  // De headerafbeelding van de week (als de uitwerking er een beschrijft).
  if (inhoud?.held?.prompt && (!alleenOntbrekend || !inhoud.held.beeld_id)) uit.push({ soort: "held" });
  for (const niveau of ["jong", "oud"] as const) {
    const kind = inhoud?.groepen?.kinderen?.[niveau];
    if (!kind || !Array.isArray(kind.verhaal)) continue;
    // Personageplaten: één per vast personage met een naam (die als voorbeeld op een bladzijde voorkomt), anders één gezamenlijke.
    const metRef = kind.tekenstijl && kind.verhaal.some((b: any) => b?.plaat?.referentie);
    const ps = metRef ? personages(kind.tekenstijl).filter((p) => p.naam !== "the main character") : [];
    if (metRef && ps.length) {
      for (const p of ps) {
        const nodig = kind.verhaal.some((b: any) => b?.plaat?.referentie && personagesOpPlaat(b.plaat, kind.tekenstijl).some((x) => x.naam === p.naam));
        if (nodig && (!alleenOntbrekend || !kind.referenties?.[p.naam])) uit.push({ soort: "plaat", niveau, n: "ref", naam: p.naam });
      }
    } else if (metRef && (!alleenOntbrekend || !kind.referentie_id)) uit.push({ soort: "plaat", niveau, n: "ref" });
    kind.verhaal.forEach((b: any, n: number) => {
      if ((b?.plaat?.prompt || b?.plaat?.beschrijving) && (!alleenOntbrekend || !b?.plaat?.beeld_id)) uit.push({ soort: "plaat", niveau, n });
    });
  }
  (inhoud?.kleurplaat?.scenes ?? []).forEach((sc: any, n: number) => {
    if ((sc?.prompt || sc?.beschrijving || (sc?.woorden || []).length) && (!alleenOntbrekend || !sc?.beeld_id)) uit.push({ soort: "kleurplaat", n });
  });
  return uit;
}

export const werkNaam = (w: Tekenwerk) => (w.soort === "held" ? "omslagafbeelding" : w.soort === "kleurplaat" ? `kleurplaat ${w.n + 1}` : w.n === "ref" ? (w.naam ? `${w.niveau}: personage ${w.naam}` : `${w.niveau}: personages`) : `${w.niveau}: bladzijde ${w.n + 1}`);
