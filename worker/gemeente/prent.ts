// Prentenboekplaten: opdracht aan het beeldmodel, opgebouwd uit het storyboard van één bladzijde.
// Vaste huisstijl voor alle verhalen, zodat de platen bij elkaar horen. De opdracht is Engels (het beeldmodel volgt
// Engels het best); het storyboard zelf is Nederlands en staat in het beheer ter controle.
// Grenzen (vast, ook voor toekomstige preken): geen afbeelding van God, de Heere Jezus of engelen, geen tekst of letters
// in de plaat, niets angstaanjagends voor jonge kinderen, bij Bijbelse taferelen kleding en omgeving uit die tijd (geen moderne
// voorwerpen), Johannes de Doper altijd met hetzelfde eigen uiterlijk, en de plaat toont wat de bladzijde vertelt.

export const PRENT_STIJL =
  "Gentle hand-painted children's picture-book illustration, gouache and soft watercolour texture on paper, warm muted colours " +
  "with deep purple accents, soft light, rounded friendly shapes, simple uncluttered composition with one clear focal point, " +
  "calm, safe and reverent mood, consistent characters with natural proportions, correct hands with five fingers. " +
  "Absolutely no text, no letters, no words, no numbers, no captions, no signs, no writing on paper or scrolls, no logos, no watermark, no border.";

export const PRENT_VERBODEN =
  "Do not show God, Jesus Christ or angels in any form, no halos, no glowing figures in the sky. No frightening, violent, sad or " +
  "dramatic imagery, no drowning or dead people or animals, no monsters, no fire destruction. Modest clothing: women and girls " +
  "in long skirts or dresses.";

// Bijbelse taferelen: alleen wat er in die tijd bestond (besluit Martijn 01-12-2026, na een stopcontact en een moderne
// lamp in de middagpreek van 29-11). Positief beschreven, omdat een beeldmodel losse verboden slecht volgt. Niet als
// opsomming van voorwerpen: dan zet het model huizen, kruiken, manden, tafels en wandlampen in ieder landschap, ook in een
// woestijn of een weide zonder mensen (gezien bij Tweede Advent, 06-12-2026). Daarom ‘als ze er staan’.
export const BIJBELTIJD =
  "Set in Bible times in the ancient Near East. Show only the places, people and things the scene describes; do not add extra " +
  "houses, furniture, jars, baskets or lamps to an outdoor landscape. Where buildings or objects do appear, they are of that time: " +
  "plain stone or mud-brick houses with flat roofs and wooden doors, light only from the sun, a fire or a small clay oil lamp, " +
  "people in robes, tunics and head cloths. " +
  "Nothing modern anywhere in the picture: no electric lights, no lamps with lampshades, no light bulbs, no wall sockets or switches, " +
  "no cables, no clocks, no framed glass windows, no printed books, no glasses, no modern clothes or furniture.";

// Vaste karakteruitwerking van Bijbelse personen die vaker terugkomen (besluit Martijn 01-12-2026). Johannes de Doper werd
// met lang golvend haar en een korte baard getekend en leek daardoor op gangbare afbeeldingen van de Heere Jezus. Hij krijgt
// daarom één eigen, herkenbaar uiterlijk dat in elke preek gelijk blijft en die verwarring uitsluit.
export const JOHANNES_DE_DOPER =
  "a lean, strong man of about thirty with a sun-tanned, weathered face, thick short untidy dark-brown curly hair that stays above " +
  "his ears, a full bushy dark-brown beard and bushy eyebrows, wearing only a shaggy knee-length tunic of coarse light-brown camel " +
  "hair with visible tufts and a wide plain dark leather belt, bare arms and simple leather sandals, no cloak or mantle";
const IS_JOHANNES = /\b(john the baptist|johannes de doper|the baptist|de doper)\b/i;
const JOHANNES_KENMERK = /camel|kameel|baptis|doper|wilderness|woestijn|jordan|jordaan/i;
/** Is dit personage Johannes de Doper? Expliciet genoemd, of ‘John’/‘Johannes’ met een kenmerk uit zijn verhaal. */
export function isJohannesDeDoper(naam: string, beschrijving = ""): boolean {
  return IS_JOHANNES.test(`${naam} ${beschrijving}`) || (/^(john|johannes)$/i.test(naam.trim()) && JOHANNES_KENMERK.test(beschrijving));
}

// Herkenning van de tijd van een tafereel. Het storyboard kan het zelf zeggen (plaat.tijd ‘bijbel’ of ‘nu’); anders kijken we
// naar duidelijke woorden. Modern gaat voor: een kind dat thuis over Noach leest, is een tafereel van nu.
const NU = /\b(today|modern|present[- ]day|nowadays|contemporary|dutch|netherlands|school|classroom|bus|car|bicycle|bike|sofa|couch|pew|church benches?|advent wreath|christmas tree|television|phone|jumper|cardigan|sweater|tights|vandaag|tegenwoordig|nederland|nederlandse|fiets|auto|kerkbank|adventskrans)\b/i;
const BIJBEL = /\b(bible times|bible-time|biblical|flat-roofed|clay houses|manger|galilea|kribbe|ancient|first[- ]century|old testament|judea|judaea|galilee|jerusalem|bethlehem|nazareth|jordan|jericho|egypt|babylon|nineveh|wilderness|prophets?|john the baptist|disciples?|apostles?|noah|moses|pharaoh|israelites?|herod|roman soldiers?|temple|prison cell|bijbelse tijd|israël|jeruzalem|woestijn|jordaan|profeet|discipelen?|farao|tempel|herodes|kerker)\b/i;
export function bijbelsTafereel(tekst: string, tijd?: string): boolean {
  if (tijd === "bijbel") return true;
  if (tijd === "nu") return false;
  const t = tekst.replace(/\b(no|not|without|nothing|geen|zonder|niets)\s+(modern|electric|elektrisch)\w*/gi, " ");
  return !NU.test(t) && BIJBEL.test(t);
}

/** Haalt een afwijkende beschrijving van Johannes uit de zin waarin hij staat (lang haar, korte baard), zodat alleen zijn
 *  vaste uiterlijk overblijft. Andere personen in andere zinnen blijven ongemoeid. */
export function zuiverJohannes(tekst: string): string {
  return tekst.replace(/[^.;]*\b(John|Johannes)\b[^.;]*/g, (zin) =>
    zin
      .replace(/\blong(?:[ ,-]+(?:wild|wavy|flowing|dark|brown|dark-brown|black|untamed|messy|straight|thick|curly))*[ ,-]+hair\b/gi, "short untidy curly hair")
      .replace(/\b(?:a )?short (?:(?:dark|neat|brown|black|trimmed) )*beard\b/gi, "a full bushy beard")
      .replace(/\s*\(no hood\)/gi, ""));
}

export type Storyboard = { beschrijving?: string; personen?: string; omgeving?: string; sfeer?: string; prompt?: string; referentie?: boolean; tijd?: string };

/** De opdracht voor één bladzijde. ‘prompt’ (Engels, uit het storyboard) heeft voorrang; anders de Nederlandse velden. */
export function prentOpdracht(plaat: Storyboard, tekenstijl: string, opt: { perPersonage?: boolean } = {}): string {
  const kern0 = plaat.prompt?.trim() || [plaat.beschrijving, plaat.personen && `People: ${plaat.personen}`, plaat.omgeving && `Setting: ${plaat.omgeving}`, plaat.sfeer && `Mood: ${plaat.sfeer}`].filter(Boolean).join(". ");
  // Alleen de vaste personages die op déze bladzijde horen. Zonder die beperking neemt het beeldmodel iedereen van de
  // personageplaat over (praktijktest 01-12-2026: oma in de werkplaats van Paulus, Paulus bij de bus).
  const op = plaat.referentie ? personagesOpPlaat(plaat, tekenstijl) : [];
  // Eén voorbeeld per personage (reference image 0, 1): elk beeld toont precies één persoon. Anders één gezamenlijk voorbeeld.
  const personageRegel = !op.length ? "" : opt.perPersonage
    ? ` ${op.slice(0, 2).map((p, i) => `Draw ${p.naam} exactly like the person in reference image ${i} (${p.beschrijving})`).join("; ")}.` +
      (op.length > 2 ? ` Also ${op.slice(2).map((p) => `${p.naam}: ${p.beschrijving}`).join("; ")}.` : "")
    : ` Draw ${op.map((p) => p.naam).join(" and ")} exactly as in reference image 0: ${op.map((p) => `${p.naam}: ${p.beschrijving}`).join("; ")}. ` +
      `Of the people in reference image 0, only ${op.map((p) => p.naam).join(" and ")} ${op.length === 1 ? "appears" : "appear"} in this picture; do not copy anyone else from it.`;
  // Johannes de Doper staat erop (in de opdracht zelf; ‘de vrienden van Johannes’ in de Nederlandse velden telt niet) maar
  // niet als vast personage met voorbeeld: dan toch zijn vaste uiterlijk, en nooit de afwijkende beschrijving uit het storyboard.
  const johannesInStijl = personages(tekenstijl).find((p) => p.beschrijving === JOHANNES_DE_DOPER);
  const noemtJohannes = IS_JOHANNES.test(kern0) || (!!johannesInStijl && new RegExp(`\\b(${johannesInStijl.naam === "the main character" ? "john|johannes" : johannesInStijl.naam.replace(/[^\p{L} ]/gu, "")})\\b`, "iu").test(kern0));
  const kern = noemtJohannes || op.some((p) => p.beschrijving === JOHANNES_DE_DOPER) ? zuiverJohannes(kern0) : kern0;
  const johannes = noemtJohannes && !op.some((p) => p.beschrijving === JOHANNES_DE_DOPER) ? ` John the Baptist is ${JOHANNES_DE_DOPER}.` : "";
  const tekst = `${plaat.prompt ?? ""} ${plaat.personen ?? ""} ${plaat.beschrijving ?? ""} ${plaat.omgeving ?? ""}`;
  const tijd = bijbelsTafereel(`${tekst} ${op.map((p) => p.beschrijving).join(" ")}`, plaat.tijd) ? ` ${BIJBELTIJD}` : "";
  // Volgorde: eerst wat er gebeurt (de handeling van deze bladzijde), dan wie, dan stijl en grenzen.
  return `${kern.trim().replace(/\.+$/, "")}.${personageRegel}${johannes}${tijd} ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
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
      const p = m ? { naam: m[1].trim(), beschrijving: m[2].trim() } : { naam: "the main character", beschrijving: d };
      // Johannes de Doper heeft één vast uiterlijk, wat de uitwerking ook beschrijft.
      return isJohannesDeDoper(p.naam, p.beschrijving) ? { ...p, beschrijving: JOHANNES_DE_DOPER } : p;
    });
}

/** Welke vaste personages op deze plaat staan: hun naam komt voor in het Engelse prompt of in ‘personen’. */
export function personagesOpPlaat(plaat: Storyboard, tekenstijl: string): Personage[] {
  const tekst = `${plaat.prompt ?? ""} ${plaat.personen ?? ""}`.toLowerCase();
  const alle = personages(tekenstijl);
  if (alle.length === 1 && alle[0].naam === "the main character") return alle;
  return alle.filter((p) => tekst.includes(p.naam.toLowerCase()));
}

/** Kleurplaat: één samenhangend tafereel als lijntekening (staand, A4-achtig). Vaste regels voor elke preek. Geen maan of
 *  sterren noemen als voorbeeld: dan tekende het model die ook overdag naast de zon (Tweede Advent, 06-12-2026). */
export const KLEURPLAAT_STIJL =
  "Black and white colouring page for children aged 4 to 10, like a page from a quality printed colouring book. Clean, smooth, " +
  "closed black outlines of even medium-thick weight on a pure white background. No colour, no grey, no shading, no hatching, " +
  "no gradients, no large solid black areas (also not in a sky). Draw only what the scene describes; a daytime scene has no moon or stars. Large simple shapes with open white areas that are easy to colour, with a few small " +
  "details for older children. One coherent scene: every element belongs together naturally in one place, is drawn only once and " +
  "in proportion, and stands on the ground or floor; nothing floating, stacked or pasted on top of each other. Portrait page: the " +
  "scene fills the page with foreground, middle ground and background. Absolutely no text, no letters, no numbers, no frame, no " +
  "border, no signature, no watermark.";

export type KleurplaatScene = { titel?: string; woorden?: string[]; beschrijving?: string; prompt?: string; tijd?: string };

export function kleurplaatOpdracht(sc: KleurplaatScene): string {
  const kern = sc.prompt?.trim() || [sc.beschrijving, sc.woorden?.length ? `Include: ${sc.woorden.join(", ")}` : ""].filter(Boolean).join(". ");
  const tekst = `${sc.prompt ?? ""} ${sc.beschrijving ?? ""} ${sc.titel ?? ""}`;
  const metJohannes = IS_JOHANNES.test(kern);
  const johannes = metJohannes ? ` John the Baptist is ${JOHANNES_DE_DOPER}.` : "";
  const tijd = bijbelsTafereel(tekst, sc.tijd) ? ` ${BIJBELTIJD}` : "";
  return `${(metJohannes ? zuiverJohannes(kern) : kern).replace(/\.+$/, "")}.${johannes}${tijd} ${KLEURPLAAT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}

/** Referentieplaat met de vaste personages (klein, voor gebruik als input_image_0 bij de bladzijden). */
export function referentieOpdracht(tekenstijl: string): string {
  const p = personages(tekenstijl);
  const wie = p.length === 1 ? `exactly one person: ${p[0].naam === "the main character" ? p[0].beschrijving : `${p[0].naam}: ${p[0].beschrijving}`}` : `exactly ${p.length} people standing side by side, from left to right: ${p.map((x) => `${x.naam}: ${x.beschrijving}`).join("; ")}`;
  return `Character reference illustration on a plain warm cream background with ${wie}. Nobody else, no other people, no crowd. Full body, front view, evenly lit. ${PRENT_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}

/** Headerafbeelding van de week (startpagina, 4:3): een rustig, breed landschap in de huisstijl van het beeldmerk
 *  (dieppaars en warm goud), passend bij de preek. Geen personen op de voorgrond, geen tekst. */
export const HELD_STIJL =
  "Wide calm landscape illustration for the top of a church website, soft painterly gouache and watercolour, deep purple " +
  "night-to-dawn sky with warm golden light, gentle depth with foreground, middle ground and far horizon, simple and " +
  "uncluttered with one clear focal point, reverent and hopeful. No people in the foreground; at most a few tiny distant " +
  "figures. Absolutely no text, no letters, no words, no numbers, no signs, no logos, no watermark, no border.";
export type HeldOpdracht = { prompt?: string; tijd?: string };
export function heldOpdracht(h: HeldOpdracht): string {
  const kern = (h.prompt || "").trim().replace(/\.+$/, "");
  const tijd = bijbelsTafereel(kern, h.tijd) ? ` ${BIJBELTIJD}` : "";
  return `${kern}.${tijd} ${HELD_STIJL} ${PRENT_VERBODEN}`.replace(/\s+/g, " ").slice(0, 2400);
}
