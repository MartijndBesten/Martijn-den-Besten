// Bijbelreis – tekst voorbereiden om voor te lezen (voor een computerstem): Bijbelverwijzingen voluit, afkortingen en
// woorden die een stem anders verkeerd uitspreekt. Dezelfde regels als public/bijbelreis/gemeente/voorlezen.js, plus
// een uitspraakwoordenboek per kerk (beheer → Luisterstudio). Zie docs/gemeente/voorleesstem.md.

const GETAL = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf", "dertien", "veertien", "vijftien", "zestien", "zeventien", "achttien", "negentien"];
const TIENTAL = ["", "", "twintig", "dertig", "veertig", "vijftig", "zestig", "zeventig", "tachtig", "negentig"];
export function getal(n: number): string {
  if (!(n >= 0) || n > 199) return String(n);
  if (n < 20) return GETAL[n];
  if (n < 100) { const e = n % 10, t = TIENTAL[Math.floor(n / 10)]; return e ? GETAL[e] + (e === 2 || e === 3 ? "ën" : "en") + t : t; }
  return "honderd" + (n % 100 ? getal(n % 100) : "");
}
const RANG: Record<string, string> = { 1: "eerste", 2: "tweede", 3: "derde" };
const BOEKEN = "Genesis|Exodus|Leviticus|Numeri|Deuteronomium|Jozua|Richteren|Ruth|Samuël|Koningen|Kronieken|Ezra|Nehemia|Esther|Job|Psalmen|Psalm|Spreuken|Prediker|Hooglied|Jesaja|Jeremia|Klaagliederen|Ezechiël|Daniël|Hosea|Joël|Amos|Obadja|Jona|Micha|Nahum|Habakuk|Sefanja|Haggai|Zacharia|Maleachi|Mattheüs|Matteüs|Markus|Lukas|Johannes|Handelingen|Romeinen|Korinthe|Galaten|Efeze|Filippenzen|Kolossenzen|Thessalonicenzen|Timotheüs|Titus|Filemon|Hebreeën|Jakobus|Petrus|Judas|Openbaring";
const VERWIJZING = new RegExp(`(?:\\b([123])\\s+)?\\b(${BOEKEN})\\s+(\\d{1,3})(?::(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?(?:\\s*[-–]\\s*(\\d{1,3})(?![:\\d]))?`, "g");

/** Vaste regels (afkortingen, schrijfwijzen). Het woordenboek van de kerk komt daar nog bij. */
export const VASTE_REGELS: [RegExp, string][] = [
  [/\bHEERE\b/g, "Heere"], [/\bds\./gi, "dominee"], [/\bdr\./gi, "dokter"], [/\be\.a\./g, "en anderen"], [/\bo\.a\./g, "onder andere"],
  [/\bv\.\s?Chr\./g, "voor Christus"], [/\bn\.\s?Chr\./g, "na Christus"], [/\bHSV\b/g, "Herziene Statenvertaling"], [/\bt\/m\b/g, "tot en met"],
  [/\bblz\./g, "bladzijde"], [/\bvs\.\s?(\d)/g, "vers $1"],
];

export type Uitspraakregel = { van: string; naar: string };

/** Een regel uit het woordenboek: hele woorden, hoofdlettergevoelig (‘Job’ is iets anders dan ‘job’). */
const regelVan = (r: Uitspraakregel): [RegExp, string] => [new RegExp(`(?<![\\p{L}])${r.van.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "gu"), r.naar];

/** De tekst zoals de stem hem moet uitspreken. */
export function voorUitspraak(tekst: string, woordenboek: Uitspraakregel[] = []): string {
  let t = String(tekst || "").replace(VERWIJZING, (_m, nr: string, boek: string, h: string, v1?: string, v2?: string, htot?: string) => {
    let uit = (nr ? RANG[nr] + " " : "") + boek;
    uit += boek === "Psalm" || boek === "Psalmen" ? " " + getal(+h) : ", hoofdstuk " + getal(+h);
    if (htot) uit += " tot " + getal(+htot);
    if (v1) uit += ", vers " + getal(+v1) + (v2 ? " tot " + getal(+v2) : "");
    return uit;
  });
  for (const [re, naar] of VASTE_REGELS) t = t.replace(re, naar);
  for (const r of woordenboek) if (r.van && r.naar) { const [re, naar] = regelVan(r); t = t.replace(re, naar); }
  return t
    .replace(/[*_#>`[\]{}|~^]/g, "")
    .replace(/\(([^)]*)\)/g, ", $1, ")
    .replace(/\s*,\s*,/g, ",").replace(/\s+([,.!?;:])/g, "$1")
    .replace(/\s+/g, " ").trim();
}

/** Woorden in een tekst, voor de controle van wat de stem werkelijk zei (zonder leestekens, kleine letters, ë → e). */
export function woorden(tekst: string): string[] {
  return String(tekst || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter(Boolean);
}

/**
 * Vergelijkt de verwachte tekst met wat er werd teruggehoord (spraakherkenning op de gemaakte audio). Geeft het deel
 * van de woorden dat terugkwam en de namen en lange woorden die ontbraken: die verdienen een luistercontrole.
 */
export function vergelijkUitspraak(verwacht: string, gehoord: string): { herkend: number; gemist: string[] } {
  const v = woorden(verwacht), h = new Set(woorden(gehoord));
  if (!v.length) return { herkend: 1, gemist: [] };
  const raak = v.filter((w) => h.has(w)).length;
  const bijzonder = new Set<string>();
  // Namen (hoofdletter midden in een zin) en lange woorden: als die ontbreken, is de uitspraak de moeite van het nakijken waard.
  for (const m of String(verwacht).matchAll(/(?<=[\p{L},;:] )(\p{Lu}\p{L}+)|(\p{L}{10,})/gu)) {
    const w = woorden(m[0])[0];
    if (w && !h.has(w)) bijzonder.add(m[0]);
  }
  return { herkend: Math.round((raak / v.length) * 1000) / 1000, gemist: [...bijzonder].slice(0, 12) };
}
