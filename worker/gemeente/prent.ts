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
export function prentOpdracht(plaat: Storyboard, tekenstijl: string): string {
  const kern = plaat.prompt?.trim() || [plaat.beschrijving, plaat.personen && `People: ${plaat.personen}`, plaat.omgeving && `Setting: ${plaat.omgeving}`, plaat.sfeer && `Mood: ${plaat.sfeer}`].filter(Boolean).join(". ");
  const personages = tekenstijl.trim() && plaat.referentie ? ` Keep exactly the same characters as in reference image 0: ${tekenstijl.trim()}` : "";
  return `${kern.trim()}.${personages} ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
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
  return `Character reference illustration on a plain warm cream background, all characters standing side by side, full body, front view, evenly lit: ${tekenstijl.trim()}. ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}
