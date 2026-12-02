// Geverifieerde verzen uit de Herziene Statenvertaling (© Stichting HSV en Royal Jongbloed 2010–2017), letterlijk
// overgenomen van bible.com/bible/1990 op 29-11-2026. Alleen verzen die teken voor teken zijn gecontroleerd.
//
// Waarom: een taalmodel citeert de HSV niet betrouwbaar (live-test 29-11-2026: 2 Petrus 3:13 verkeerd; ook bij schrijven
// uit het geheugen weken alle elf gecontroleerde verzen af, werkwijze/LESSEN.md L-245). Daarom neemt de server nooit een
// Bijbelcitaat van een AI over: staat het vers hier, dan wordt deze tekst gebruikt; anders wordt het citaat leeggemaakt
// en krijgt de redactie een waarschuwing. Een vers toevoegen: alleen na letterlijke controle, met datum in de commit.

export const HSV: Record<string, string> = {
  "2 Petrus 3:8": "Maar laat vooral dit u niet ontgaan, geliefden, dat één dag bij de Heere is als duizend jaar en duizend jaar als één dag.",
  "2 Petrus 3:13": "Maar wij verwachten, overeenkomstig Zijn belofte, nieuwe hemelen en een nieuwe aarde, waar gerechtigheid woont.",
  "Psalm 90:4": "Want duizend jaren zijn in Uw ogen als de dag van gisteren, wanneer die voorbijgegaan is, of als een wake in de nacht.",
  "Psalm 90:12": "Leer ons zó onze dagen tellen, dat wij een wijs hart verkrijgen.",
  "Psalm 90:14": "Verzadig ons in de morgen met Uw goedertierenheid, dan zullen wij juichen en verblijd zijn, tijdens al onze dagen.",
  "2 Korinthe 5:17": "Daarom, als iemand in Christus is, is hij een nieuwe schepping: het oude is voorbijgegaan, zie, alles is nieuw geworden.",
  // Toegevoegd 30-11-2026, letterlijk van bible.com/bible/1990/MAT.11.HSV (het vers begint in de HSV met ‘en’).
  // 11:2, 11:4 en 11:5 toegevoegd 30-11-2026 (zelfde bron, in de browser gecontroleerd): samen het gedeelte 11:2-6.
  "Mattheüs 11:2": "Toen Johannes in de gevangenis over de werken van Christus gehoord had, stuurde hij twee van zijn discipelen,",
  "Mattheüs 11:3": "en zei tegen Hem: Bent U het Die komen zou, of verwachten wij een ander?",
  "Mattheüs 11:4": "En Jezus antwoordde en zei tegen hen: Ga heen en bericht Johannes wat u hoort en ziet:",
  "Mattheüs 11:5": "blinden worden ziende en kreupelen kunnen lopen; melaatsen worden gereinigd en doven kunnen horen; doden worden opgewekt en aan armen wordt het Evangelie verkondigd;",
  "Mattheüs 11:6": "en zalig is hij die aan Mij geen aanstoot neemt.",
  "Mattheüs 6:9": "Bidt u dan zo: Onze Vader, Die in de hemelen zijt. Uw Naam worde geheiligd.",
  "Mattheüs 6:10": "Uw Koninkrijk kome. Uw wil geschiede, zoals in de hemel zo ook op de aarde.",
  "Genesis 9:13": "Mijn boog heb Ik in de wolken gegeven; die zal dienen als teken van het verbond tussen Mij en de aarde.",
  "Openbaring 22:20": "Hij Die van deze dingen getuigt, zegt: Ja, Ik kom spoedig. Amen. Ja, kom, Heere Jezus!",
  "Efeze 4:25": "Leg daarom de leugen af en spreek de waarheid, ieder tegen zijn naaste; wij zijn immers leden van elkaar.",
  "Spreuken 12:22": "Valse lippen zijn voor de HEERE een gruwel, maar wie betrouwbaar handelen, zijn Hem welgevallig.",
};

const sleutel = (ref: string) =>
  ref.replace(/\s+/g, " ").replace(/\s*:\s*/g, ":").replace(/^Matteüs|^Matth?eus/i, "Mattheüs").replace(/^Psalmen /, "Psalm ").replace(/^Efeziërs /, "Efeze ").trim();

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const versnummer = (n: number) => String(n).split("").map((c) => SUP[+c]).join("");

/**
 * De geverifieerde HSV-tekst van één vers (‘Mattheüs 11:3’) of van een gedeelte binnen één hoofdstuk
 * (‘Mattheüs 11:2-6’). Een gedeelte alleen als élk vers geverifieerd is; dan met versnummers (superscript).
 */
export function geverifieerd(ref: string): string | null {
  const k = sleutel(ref);
  if (HSV[k]) return HSV[k];
  const m = /^(.+ \d+):(\d+)\s*[-–]\s*(\d+)$/.exec(k);
  if (!m) return null;
  const [, boekHfd, van, tot] = m;
  if (+tot <= +van || +tot - +van > 40) return null;
  const delen: string[] = [];
  for (let v = +van; v <= +tot; v++) {
    const t = HSV[`${boekHfd}:${v}`];
    if (!t) return null;
    delen.push(`${versnummer(v)} ${t}`);
  }
  return delen.join(" ");
}

type Citaat = { ref?: string; tekst?: string; vertaling?: string; nadruk?: Citaat } | null | undefined;

/**
 * Vervangt in door AI (of extern) gemaakte inhoud elk Bijbelcitaat door de geverifieerde HSV-tekst, of maakt het leeg.
 * Geeft waarschuwingen terug voor de redactie. Muteert het object.
 */
export function zuiverCitaten(inhoud: Record<string, any>): string[] {
  const w: string[] = [];
  const zuiver = (c: Citaat, waar: string) => {
    if (!c || !c.ref) return;
    const goed = geverifieerd(c.ref);
    if (goed) {
      if (c.tekst && c.tekst !== goed) w.push(`${waar}: het citaat van ${c.ref} week af van de HSV en is vervangen door de geverifieerde tekst.`);
      c.tekst = goed;
      c.vertaling = "HSV";
    } else if (c.tekst) {
      c.tekst = "";
      w.push(`${waar}: het citaat van ${c.ref} is weggehaald (niet geverifieerd). Vul de HSV-tekst zelf in vanuit de Bijbel, of laat alleen de verwijzing staan.`);
    }
  };
  zuiver(inhoud.kerntekst, "Kerntekst");
  // Het vers dat binnen de kerntekst centraal staat (bijvoorbeeld de centrale vraag): zelfde regel.
  if (inhoud.kerntekst?.nadruk) zuiver(inhoud.kerntekst.nadruk, "Kerntekst (centraal vers)");
  for (const n of ["jong", "oud"]) zuiver(inhoud.groepen?.kinderen?.[n]?.onthoudtekst, `Kinderen ${n === "jong" ? "4–7" : "8–11"}: onthoudtekst`);
  for (const [g, x] of Object.entries(inhoud.woensdag?.groepen ?? {})) zuiver((x as { tekst?: Citaat })?.tekst, `Woensdag (${g})`);
  // Tekst aanvullen: alleen houden als het een geverifieerd vers is en de tekst (zonder haken) daarmee overeenkomt.
  const lijsten: unknown[][] = [inhoud.groepen?.kinderen?.jong?.activiteiten, inhoud.groepen?.kinderen?.oud?.activiteiten, inhoud.groepen?.tieners?.activiteiten].filter(Array.isArray);
  for (const lijst of lijsten) {
    for (let i = lijst.length - 1; i >= 0; i--) {
      const a = lijst[i] as { type?: string; ref?: string; tekst?: string; titel?: string };
      if (a?.type !== "aanvullen") continue;
      const goed = a.ref ? geverifieerd(a.ref) : null;
      const kaal = String(a.tekst ?? "").replace(/\[([^\]]+)\]/g, "$1");
      if (!goed || kaal !== goed) {
        lijst.splice(i, 1);
        w.push(`Activiteit ‘${a.titel ?? "Tekst aanvullen"}’ is weggehaald: de Bijbeltekst kon niet als letterlijke HSV worden bevestigd.`);
      }
    }
  }
  return w;
}
