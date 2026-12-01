// Prentenboekplaten: opdracht aan het beeldmodel, opgebouwd uit het storyboard van één bladzijde.
// Vaste huisstijl voor alle verhalen, zodat de platen bij elkaar horen. De opdracht is Engels (het beeldmodel volgt
// Engels het best); het storyboard zelf is Nederlands en staat in het beheer ter controle.
// Grenzen (vast, ook voor toekomstige preken): geen afbeelding van God, de Heere Jezus of engelen, geen tekst of letters
// in de plaat, niets angstaanjagends voor jonge kinderen, en bij Bijbelse taferelen kleding en omgeving uit die tijd.

export const PRENT_STIJL =
  "Gentle hand-painted children's picture-book illustration, gouache and soft watercolour texture on paper, warm muted colours " +
  "with deep purple accents, soft light, rounded friendly shapes, simple uncluttered composition with one clear focal point, " +
  "calm, safe and reverent mood, consistent characters with natural proportions, correct hands with five fingers. " +
  "Absolutely no text, no letters, no words, no numbers, no captions, no signs, no writing on paper or scrolls, no logos, no watermark, no border.";

export const PRENT_VERBODEN =
  "Do not show God, Jesus Christ or angels in any form, no halos, no glowing figures in the sky. No frightening, violent, sad or " +
  "dramatic imagery, no drowning or dead people or animals, no monsters, no fire destruction. Modest clothing: women and girls " +
  "in long skirts or dresses.";

export type Storyboard = { beschrijving?: string; personen?: string; omgeving?: string; sfeer?: string; prompt?: string; referentie?: boolean };

/** De opdracht voor één bladzijde. ‘prompt’ (Engels, uit het storyboard) heeft voorrang; anders de Nederlandse velden. */
export function prentOpdracht(plaat: Storyboard, tekenstijl: string, opt: { perPersonage?: boolean } = {}): string {
  const kern = plaat.prompt?.trim() || [plaat.beschrijving, plaat.personen && `People: ${plaat.personen}`, plaat.omgeving && `Setting: ${plaat.omgeving}`, plaat.sfeer && `Mood: ${plaat.sfeer}`].filter(Boolean).join(". ");
  // Alleen de vaste personages die op déze bladzijde horen. Zonder die beperking neemt het beeldmodel iedereen van de
  // personageplaat over (praktijktest 01-12-2026: oma in de werkplaats van Paulus, Paulus bij de bus).
  const op = plaat.referentie ? personagesOpPlaat(plaat, tekenstijl) : [];
  // Eén voorbeeld per personage (reference image 0, 1): elk beeld toont precies één persoon. Anders één gezamenlijk voorbeeld.
  const personages = !op.length ? "" : opt.perPersonage
    ? ` ${op.slice(0, 2).map((p, i) => `Draw ${p.naam} exactly like the person in reference image ${i} (${p.beschrijving})`).join("; ")}.` +
      (op.length > 2 ? ` Also ${op.slice(2).map((p) => `${p.naam}: ${p.beschrijving}`).join("; ")}.` : "")
    : ` Draw ${op.map((p) => p.naam).join(" and ")} exactly as in reference image 0: ${op.map((p) => `${p.naam}: ${p.beschrijving}`).join("; ")}. ` +
      `Of the people in reference image 0, only ${op.map((p) => p.naam).join(" and ")} ${op.length === 1 ? "appears" : "appear"} in this picture; do not copy anyone else from it.`;
  return `${kern.trim()}.${personages} ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}

export type Personage = { naam: string; beschrijving: string };

/** De vaste personages uit de tekenstijl (‘Naam: beschrijving; Naam: beschrijving’). Zonder namen: één personage. */
export function personages(tekenstijl: string): Personage[] {
  return tekenstijl
    .split(/;\s*(?=[A-Z][\p{L}'’ -]{0,30}:)/u)
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => {
      const m = /^([A-Z][\p{L}'’ -]{0,30}):\s*(.+)$/u.exec(d);
      return m ? { naam: m[1].trim(), beschrijving: m[2].trim() } : { naam: "the main character", beschrijving: d };
    });
}

/** Welke vaste personages op deze plaat staan: hun naam komt voor in het Engelse prompt of in ‘personen’. */
export function personagesOpPlaat(plaat: Storyboard, tekenstijl: string): Personage[] {
  const tekst = `${plaat.prompt ?? ""} ${plaat.personen ?? ""}`.toLowerCase();
  const alle = personages(tekenstijl);
  if (alle.length === 1 && alle[0].naam === "the main character") return alle;
  return alle.filter((p) => tekst.includes(p.naam.toLowerCase()));
}

/** Kleurplaat: één samenhangend tafereel als lijntekening (staand, A4-achtig). Vaste regels voor elke preek. */
export const KLEURPLAAT_STIJL =
  "Black and white colouring page for children aged 4 to 10, like a page from a quality printed colouring book. Clean, smooth, " +
  "closed black outlines of even medium-thick weight on a pure white background. No colour, no grey, no shading, no hatching, " +
  "no gradients, no large solid black areas: a night sky stays white with outlined stars and moon. Large simple shapes with open white areas that are easy to colour, with a few small " +
  "details for older children. One coherent scene: every element belongs together naturally in one place, is drawn only once and " +
  "in proportion, and stands on the ground or floor; nothing floating, stacked or pasted on top of each other. Portrait page: the " +
  "scene fills the page with foreground, middle ground and background. Absolutely no text, no letters, no numbers, no frame, no " +
  "border, no signature, no watermark.";

export type KleurplaatScene = { titel?: string; woorden?: string[]; beschrijving?: string; prompt?: string };

export function kleurplaatOpdracht(sc: KleurplaatScene): string {
  const kern = sc.prompt?.trim() || [sc.beschrijving, sc.woorden?.length ? `Include: ${sc.woorden.join(", ")}` : ""].filter(Boolean).join(". ");
  return `${kern.replace(/\.+$/, "")}. ${KLEURPLAAT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}

/** Referentieplaat met de vaste personages (klein, voor gebruik als input_image_0 bij de bladzijden). */
export function referentieOpdracht(tekenstijl: string): string {
  const p = personages(tekenstijl);
  const wie = p.length === 1 ? `exactly one person: ${p[0].naam === "the main character" ? p[0].beschrijving : `${p[0].naam}: ${p[0].beschrijving}`}` : `exactly ${p.length} people standing side by side, from left to right: ${p.map((x) => `${x.naam}: ${x.beschrijving}`).join("; ")}`;
  return `Character reference illustration on a plain warm cream background with ${wie}. Nobody else, no other people, no crowd. Full body, front view, evenly lit. ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}
