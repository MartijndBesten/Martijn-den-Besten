// Nieuwe kerkdienstopnamen herkennen (voorbereiding automatische verwerking, besluit Martijn 01-12-2026).
//
// Werkwijze: staat de bron aan, dan kijkt de Worker hoogstens eens per zes uur bij de bron van de kerk of er een nieuwe
// opname is (alleen de lijst, geen audio). Gevonden opnamen staan in het beheer onder Preken met de knop ‘Verwerk deze
// preek’. Er wordt NIETS vanzelf verwerkt of gepubliceerd: Martijn kiest welke preek (voorkeur: één per zondag, bij
// voorkeur van de eigen predikant) en houdt de redactionele eindcontrole.
//
// Bronnen (onderzoek docs/gemeente/bronnen-opnamen.md):
// - ‘kerkwebsite’: de pagina Beluister diensten van de kerk met de lijst window.listOfServices (velden o.a. datum,
//   start_time, speaker, service_reading, service_recording_short = alleen de preek). robots.txt van die site sluit
//   automatische bezoekers uit: alleen aanzetten met schriftelijke toestemming van de kerk.
// - ‘rss’: een podcastfeed (bijvoorbeeld Kerkdienstgemist, ‘Delen uitzendingen → RSS’, ?media=audio), aangeleverd door de
//   kerk. Een privéfeed bevat een sleutel in het adres: dat adres staat alleen in het beheer, nooit openbaar.
// Standaard staat de bron UIT. Het formaat van de kerkwebsite is op 30-11-2026 bekeken; de lezer is ruim opgezet en wordt
// bij het eerste gebruik (na toestemming) gecontroleerd.

export type Dienst = "ochtend" | "middag" | "avond" | "extra";
export type Opname = {
  id: string; // vaste sleutel: datum + tijd (+ bron)
  datum: string; // JJJJ-MM-DD
  tijd: string; // UU:MM of leeg
  dienst: Dienst;
  spreker: string;
  schrift: string;
  mp3: string; // alleen de preek als die er is, anders de hele dienst
  alleenPreek: boolean;
  youtube: string;
};
export type OpnameBron = { soort: "uit" | "kerkwebsite" | "rss"; adres: string; actief: boolean; eigen_predikant: string };
export const GEEN_BRON: OpnameBron = { soort: "uit", adres: "", actief: false, eigen_predikant: "" };
export const ZOEK_INTERVAL = 6 * 3600; // seconden tussen twee keer kijken
const AGENT = "Bijbelreis/1.0 (+https://bijbelreis.nl; opnamen van de eigen gemeente, met toestemming)";

export function dienstVan(tijd: string): Dienst {
  const m = /^(\d{1,2})[:.]?(\d{2})?/.exec(tijd.trim());
  if (!m) return "extra";
  const u = Number(m[1]);
  return u < 12 ? "ochtend" : u < 17 ? "middag" : u < 23 ? "avond" : "extra";
}

/** ‘2026-11-29’, ‘29-11-2026’, ‘29/11/2026’ of een ISO-tijd → ‘2026-11-29’; anders leeg. */
export function datumVan(x: unknown): string {
  const t = String(x ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}
function tijdVan(x: unknown): string {
  const m = /(\d{1,2})[:.]?(\d{2})/.exec(String(x ?? ""));
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
}
function adresVan(x: unknown, basis: string): string {
  const t = String(x ?? "").trim();
  if (!t) return "";
  try {
    const u = new URL(t, basis);
    return u.protocol === "https:" ? u.toString() : "";
  } catch { return ""; }
}
const tekst = (x: unknown, n = 160) => String(x ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

/** De lijst diensten uit de HTML van de kerkwebsite (window.listOfServices = [...]). */
export function leesKerkwebsite(html: string, basis: string): Opname[] {
  const i = html.indexOf("listOfServices");
  if (i < 0) return [];
  const a = html.indexOf("[", i);
  if (a < 0) return [];
  // Het einde van de JSON-lijst: de bijbehorende ] (teksten met haken overslaan).
  let diepte = 0, inTekst = false, escape = false, b = -1;
  for (let n = a; n < html.length; n++) {
    const c = html[n];
    if (inTekst) { if (escape) escape = false; else if (c === "\\") escape = true; else if (c === '"') inTekst = false; continue; }
    if (c === '"') inTekst = true;
    else if (c === "[" || c === "{") diepte++;
    else if (c === "]" || c === "}") { diepte--; if (diepte === 0) { b = n; break; } }
  }
  if (b < 0) return [];
  let lijst: unknown;
  try { lijst = JSON.parse(html.slice(a, b + 1)); } catch { return []; }
  if (!Array.isArray(lijst)) return [];
  const uit: Opname[] = [];
  for (const r of lijst as Record<string, unknown>[]) {
    if (!r || typeof r !== "object") continue;
    const datum = datumVan(r.datum ?? r.date);
    if (!datum) continue;
    const tijd = tijdVan(r.start_time ?? r.tijd ?? "");
    const kort = adresVan(r.service_recording_short, basis), heel = adresVan(r.service_recording, basis);
    const mp3 = kort || heel;
    if (!mp3) continue;
    uit.push({
      id: `${datum}-${tijd.replace(":", "") || "0000"}`, datum, tijd, dienst: dienstVan(tijd),
      spreker: tekst(r.speaker ?? r.voorganger, 120), schrift: tekst(r.service_reading ?? r.lezing, 160),
      mp3, alleenPreek: !!kort, youtube: /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//.test(String(r.youtube_video ?? "")) ? String(r.youtube_video).slice(0, 300) : "",
    });
  }
  return uit;
}

/** De afleveringen uit een podcastfeed (RSS 2.0 met enclosure). */
export function leesRss(xml: string): Opname[] {
  const uit: Opname[] = [];
  const veld = (item: string, naam: string) => {
    const m = new RegExp(`<${naam}[^>]*>([\\s\\S]*?)</${naam}>`, "i").exec(item);
    return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : "";
  };
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const item = m[0];
    const enc = /<enclosure\b[^>]*\burl="([^"]+)"[^>]*>/i.exec(item);
    const mp3 = enc ? adresVan(enc[1].replace(/&amp;/g, "&"), "https://example.invalid/") : "";
    if (!mp3 || mp3.startsWith("https://example.invalid/")) continue;
    const titel = tekst(veld(item, "title"), 200);
    const pub = Date.parse(veld(item, "pubDate"));
    // Datum en tijd: uit de titel (‘29-11-2026 09:30’) of anders uit pubDate (Nederlandse tijd).
    let datum = datumVan(/\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}-\d{2}-\d{2}/.exec(titel)?.[0] ?? "");
    let tijd = tijdVan(/\b\d{1,2}[:.]\d{2}\b/.exec(titel)?.[0] ?? "");
    if ((!datum || !tijd) && Number.isFinite(pub)) {
      const d = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(pub));
      datum ||= d.slice(0, 10);
      tijd ||= d.slice(11, 16);
    }
    if (!datum) continue;
    uit.push({ id: `${datum}-${tijd.replace(":", "") || "0000"}-rss`, datum, tijd, dienst: dienstVan(tijd), spreker: tekst(veld(item, "itunes:author"), 120), schrift: "", mp3, alleenPreek: /alleen preek|preek/i.test(titel) && !/dienst/i.test(titel), youtube: "" });
  }
  return uit;
}

/** De opnamen van de laatste twee weken, nieuwste eerst, met per zondag een voorstel: de eigen predikant (ochtend eerst),
 *  anders de eerste dienst. Een voorstel is alleen een hulp; Martijn kiest. */
export function recenteOpnamen(lijst: Opname[], vandaag: string, eigenPredikant = "", dagen = 14): (Opname & { voorstel: boolean })[] {
  const grens = new Date(Date.parse(`${vandaag}T12:00:00Z`) - dagen * 86400000).toISOString().slice(0, 10);
  const recent = lijst.filter((o) => o.datum >= grens && o.datum <= vandaag).sort((a, b) => (a.datum === b.datum ? a.tijd.localeCompare(b.tijd) : a.datum < b.datum ? 1 : -1));
  // De achternaam van de eigen predikant (zonder ‘ds.’ en voorletters), want de bron schrijft soms ‘ds. De Vries’.
  const eigen = eigenPredikant.toLowerCase().split(/\s+/).filter((w) => w && !/^(ds|dr|prof|drs)\.?$/.test(w) && !/^([a-z]\.)+$/.test(w)).join(" ");
  const voorstel = new Map<string, string>();
  const perDag = new Map<string, Opname[]>();
  for (const o of recent) { const l = perDag.get(o.datum) ?? []; l.push(o); perDag.set(o.datum, l); }
  for (const [d, l] of perDag) {
    const opTijd = [...l].sort((a, b) => a.tijd.localeCompare(b.tijd));
    const vanEigen = eigen ? opTijd.find((o) => o.spreker.toLowerCase().includes(eigen)) : undefined;
    voorstel.set(d, (vanEigen ?? opTijd[0]).id);
  }
  return recent.slice(0, 20).map((o) => ({ ...o, voorstel: voorstel.get(o.datum) === o.id }));
}

/** Kijk bij de bron (als die aan staat en het interval verstreken is). Bewaart de lijst in gm_waarde ‘opnamen’. */
export async function zoekOpnamen(db: D1Database, kerk: string, bron: OpnameBron, nu: number, opt: { forceer?: boolean; fetcher?: typeof fetch } = {}): Promise<{ gezocht: boolean; aantal?: number; fout?: string }> {
  if (!bron.actief || bron.soort === "uit" || !/^https:\/\//.test(bron.adres)) return { gezocht: false };
  const vorig = await db.prepare("SELECT tijd, waarde FROM gm_waarde WHERE kerk = ?1 AND sleutel = 'opnamen'").bind(kerk).first<{ tijd: number; waarde: string }>();
  if (!opt.forceer && vorig && nu - vorig.tijd < ZOEK_INTERVAL) return { gezocht: false };
  let lijst: Opname[] = [], fout = "";
  try {
    const r = await (opt.fetcher ?? fetch)(bron.adres, { headers: { "User-Agent": AGENT, Accept: bron.soort === "rss" ? "application/rss+xml, application/xml, text/xml" : "text/html" }, redirect: "follow" });
    if (!r.ok) throw new Error(`de bron gaf ${r.status}`);
    const t = (await r.text()).slice(0, 8_000_000);
    lijst = bron.soort === "rss" ? leesRss(t) : leesKerkwebsite(t, bron.adres);
    if (!lijst.length) fout = "Geen opnamen gevonden in de bron. Klopt het adres, of is de opbouw van de pagina veranderd?";
  } catch (e) {
    fout = `Kijken bij de bron lukte niet: ${String((e as Error).message ?? e).slice(0, 160)}`;
  }
  const vandaag = new Date(nu * 1000).toISOString().slice(0, 10);
  const recent = lijst.filter((o) => o.datum >= new Date((nu - 21 * 86400) * 1000).toISOString().slice(0, 10) && o.datum <= vandaag).slice(0, 40);
  await db.prepare("INSERT INTO gm_waarde (kerk, sleutel, waarde, tijd) VALUES (?1, 'opnamen', ?2, ?3) ON CONFLICT (kerk, sleutel) DO UPDATE SET waarde = excluded.waarde, tijd = excluded.tijd")
    // Lukte het kijken niet, dan blijft de vorige lijst staan (met de melding erbij).
    .bind(kerk, JSON.stringify({ lijst: fout && !recent.length ? ((): Opname[] | undefined => { try { return JSON.parse(vorig?.waarde ?? "{}").lijst; } catch { return undefined; } })() : recent, fout }), nu).run();
  return { gezocht: true, aantal: recent.length, fout: fout || undefined };
}

export async function opnameBron(db: D1Database, kerk: string): Promise<OpnameBron> {
  const r = await db.prepare("SELECT waarde FROM gm_waarde WHERE kerk = ?1 AND sleutel = 'opnamebron'").bind(kerk).first<{ waarde: string }>();
  try { return { ...GEEN_BRON, ...(JSON.parse(r?.waarde ?? "{}") as Partial<OpnameBron>) }; } catch { return GEEN_BRON; }
}

/** Voor de cron: alle kerken met een actieve bron (hoogstens eens per zes uur per kerk). */
export async function zoekAlleOpnamen(db: D1Database, nu: number): Promise<void> {
  const { results } = await db.prepare("SELECT kerk, waarde FROM gm_waarde WHERE sleutel = 'opnamebron'").all<{ kerk: string; waarde: string }>();
  for (const r of results) {
    let b: OpnameBron;
    try { b = { ...GEEN_BRON, ...JSON.parse(r.waarde) }; } catch { continue; }
    if (b.actief) await zoekOpnamen(db, r.kerk, b, nu).catch(() => undefined);
  }
}
