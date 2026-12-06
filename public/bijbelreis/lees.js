// ‘Wat lees je vandaag?’ Zoekt bij een Bijbelgedeelte, een persoon, een plaats of een gebeurtenis wat de Bijbelreis
// erover heeft. Er is geen eigen index: alles komt uit de bestaande inhoud (de geschiedenissen, de reisstappen, de
// personen en de plaatsen) en uit de verwijzingen die daar al bij staan. BR.parseRef (verwijzing.js) leest de bereiken.
//
//   BR.lees.ontleed("gen 12:1-9")  → { slug, naam, ranges, label } of { fout } of null (geen verwijzing)
//   BR.lees.zoek("gen 12")         → { verwijzing, verhalen, stappen, personen, plaatsen, verbanden, buurt, leeg }
//   BR.lees.suggesties("pet")      → [{ soort, tekst, vul }]
//
// Regel: wat er niet is, wordt niet bedacht. Geen treffer betekent een lege uitkomst met `leeg: true`.
window.BR = window.BR || { boeken: [], plaatsen: {}, W: {}, personen: {} };
(function () {
  // slug (zoals in BR.SLUGS), naam (Herziene Statenvertaling), aantal hoofdstukken, afkortingen.
  const BOEKEN = [
    ["genesis", "Genesis", 50, "gen gn"], ["exodus", "Exodus", 40, "ex exo exod"], ["leviticus", "Leviticus", 27, "lev lv"], ["numeri", "Numeri", 36, "num nm"],
    ["deuteronomium", "Deuteronomium", 34, "deut dt"], ["jozua", "Jozua", 24, "joz"], ["richteren", "Richteren", 21, "richt ri rechters"], ["ruth", "Ruth", 4, "rt"],
    ["1samuel", "1 Samuël", 31, "1sam 1sa"], ["2samuel", "2 Samuël", 24, "2sam 2sa"], ["1koningen", "1 Koningen", 22, "1kon 1ko"], ["2koningen", "2 Koningen", 25, "2kon 2ko"],
    ["1kronieken", "1 Kronieken", 29, "1kron 1kr"], ["2kronieken", "2 Kronieken", 36, "2kron 2kr"], ["ezra", "Ezra", 10, "ezr"], ["nehemia", "Nehemia", 13, "neh"],
    ["esther", "Esther", 10, "est ester"], ["job", "Job", 42, ""], ["psalmen", "Psalmen", 150, "ps psalm"], ["spreuken", "Spreuken", 31, "spr"], ["prediker", "Prediker", 12, "pred"],
    ["hooglied", "Hooglied", 8, "hoogl hl"], ["jesaja", "Jesaja", 66, "jes"], ["jeremia", "Jeremia", 52, "jer"], ["klaagliederen", "Klaagliederen", 5, "klaagl kl"],
    ["ezechiel", "Ezechiël", 48, "ez ezech"], ["daniel", "Daniël", 12, "dan"], ["hosea", "Hosea", 14, "hos"], ["joel", "Joël", 3, ""], ["amos", "Amos", 9, "am"],
    ["obadja", "Obadja", 1, "ob"], ["jona", "Jona", 4, ""], ["micha", "Micha", 7, "mi"], ["nahum", "Nahum", 3, "nah"], ["habakuk", "Habakuk", 3, "hab"],
    ["sefanja", "Zefanja", 3, "zef sef zefanja"], ["haggai", "Haggaï", 2, "hag"], ["zacharia", "Zacharia", 14, "zach"], ["maleachi", "Maleachi", 4, "mal"],
    ["mattheus", "Mattheüs", 28, "matt mat mt matteus"], ["markus", "Markus", 16, "mark mar mk marcus"], ["lukas", "Lukas", 24, "luk lk lucas"], ["johannes", "Johannes", 21, "joh"],
    ["handelingen", "Handelingen", 28, "hand hnd"], ["romeinen", "Romeinen", 16, "rom"], ["1korinthe", "1 Korinthe", 16, "1kor 1korintiers 1korinthiers"],
    ["2korinthe", "2 Korinthe", 13, "2kor 2korintiers 2korinthiers"], ["galaten", "Galaten", 6, "gal"], ["efeze", "Efeze", 6, "ef efeziers"], ["filippenzen", "Filippenzen", 4, "fil filipp"],
    ["kolossenzen", "Kolossenzen", 4, "kol"], ["1thessalonicenzen", "1 Thessalonicenzen", 5, "1thess 1tess 1tessalonicenzen"], ["2thessalonicenzen", "2 Thessalonicenzen", 3, "2thess 2tess 2tessalonicenzen"],
    ["1timotheus", "1 Timotheüs", 6, "1tim"], ["2timotheus", "2 Timotheüs", 4, "2tim"], ["titus", "Titus", 3, "tit"], ["filemon", "Filemon", 1, "filem"], ["hebreeen", "Hebreeën", 13, "hebr heb"],
    ["jakobus", "Jakobus", 5, "jak"], ["1petrus", "1 Petrus", 5, "1petr 1pet"], ["2petrus", "2 Petrus", 3, "2petr 2pet"], ["1johannes", "1 Johannes", 5, "1joh"], ["2johannes", "2 Johannes", 1, "2joh"],
    ["3johannes", "3 Johannes", 1, "3joh"], ["judas", "Judas", 1, "jud"], ["openbaring", "Openbaring", 22, "openb op"],
  ].map(([slug, naam, hoofdstukken, afk], i) => ({ slug, naam, hoofdstukken, afk: afk ? afk.split(" ") : [], nt: i >= 39 }));
  const PER_SLUG = new Map(BOEKEN.map((b) => [b.slug, b]));

  // Zonder hoofdletters, accenten, punten en spaties; ‘I Samuël’ en ‘eerste Samuël’ worden ‘1samuel’.
  const kaal = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const boekSleutel = (t) => kaal(t).replace(/^\s*(eerste|een|i)\s+(?=[a-z])/, "1").replace(/^\s*(tweede|twee|ii)\s+(?=[a-z])/, "2").replace(/^\s*(derde|drie|iii)\s+(?=[a-z])/, "3").replace(/[^a-z0-9]/g, "");
  const EXACT = new Map();
  for (const b of BOEKEN) for (const s of [b.slug, boekSleutel(b.naam), ...b.afk]) EXACT.set(s, b);

  // Welke Bijbelboeken kan dit (begin van een) woord zijn? Eerst precies (naam of afkorting), anders het begin van de naam.
  function boeken(tekst) {
    const s = boekSleutel(tekst);
    if (!s) return [];
    if (EXACT.has(s)) return [EXACT.get(s)];
    if (s.replace(/^\d/, "").length < 2) return [];
    return BOEKEN.filter((b) => boekSleutel(b.naam).startsWith(s) || b.slug.startsWith(s));
  }

  const pos = (c, v) => c * 1000 + Math.min(v, 999);
  const overlapt = (a, b) => a.slug === b.slug && pos(a.c1, a.v1) <= pos(b.c2, b.v2) && pos(b.c1, b.v1) <= pos(a.c2, a.v2);
  const raakt = (as, bs) => as.some((a) => bs.some((b) => overlapt(a, b)));

  function label(b, r) {
    const heel = r.c1 === 1 && r.v1 === 1 && r.c2 === 999;
    if (heel) return b.naam;
    const v = (c, v1, v2) => (v1 === 1 && v2 === 999 ? String(c) : v1 === v2 ? `${c}:${v1}` : `${c}:${v1}–${v2}`);
    if (b.hoofdstukken === 1) return `${b.naam} ${r.v1 === 1 && r.v2 === 999 ? "" : r.v1 === r.v2 ? r.v1 : `${r.v1}–${r.v2}`}`.trim();
    if (r.c1 === r.c2) return `${b.naam} ${v(r.c1, r.v1, r.v2)}`;
    if (r.v1 === 1 && r.v2 === 999) return `${b.naam} ${r.c1}–${r.c2}`;
    return `${b.naam} ${r.c1}:${r.v1}–${r.c2}:${r.v2}`;
  }

  // Leest wat iemand typt als Bijbelgedeelte. null = dit is geen verwijzing (dan zoeken we op naam).
  function ontleed(invoer) {
    const t = String(invoer || "").trim().replace(/\s+/g, " ");
    const m = /^((?:[1-3]|i{1,3}|eerste|tweede|derde)?\s*[a-zA-ZÀ-ÿ]+\.?)\s*(.*)$/i.exec(t);
    if (!m) return null;
    const rest0 = m[2].trim();
    // Alleen een woord: een Bijbelboek als het precies klopt (‘Ruth’, ‘gen’); anders is het een naam om te zoeken.
    if (!rest0) { const b = EXACT.get(boekSleutel(m[1])); return b ? klaar(b, [{ slug: b.slug, c1: 1, v1: 1, c2: 999, v2: 999 }]) : null; }
    if (!/^\d|^(hoofdstuk|h\.?|vers)\s*\d/i.test(rest0)) return null;
    const kandidaten = boeken(m[1]);
    if (!kandidaten.length) return null;
    if (kandidaten.length > 1) return { fout: "meerdere", kandidaten };
    const b = kandidaten[0];
    let rest = kaal(rest0)
      .replace(/hoofdstuk|\bh\.?\s*(?=\d)/g, "")
      .replace(/\s*(tot en met|t\/m|tm|tot)\s*/g, "-").replace(/[–—]/g, "-")
      .replace(/\s*(verzen|vers|vs\.?|v\.)\s*/g, ":")
      .replace(/\s*([:,\-;])\s*/g, "$1").replace(/\.(?=\d)/g, ":").trim()
      .replace(/^(\d+) (\d)/, "$1:$2").replace(/[.;,]+$/, "");
    if (!/^[\d:,\-]+$/.test(rest)) return { fout: "onleesbaar", boek: b };
    // Een boek met één hoofdstuk: ‘Judas 5’ is vers 5.
    if (b.hoofdstukken === 1 && !rest.includes(":")) rest = "1:" + rest;
    const p = BR.parseRef ? BR.parseRef(`${b.slug} ${rest}`) : null;
    if (!p) return { fout: "onleesbaar", boek: b };
    for (const r of p.ranges) {
      if (r.c1 < 1 || r.c1 > b.hoofdstukken || (r.c2 !== 999 && (r.c2 > b.hoofdstukken || r.c2 < r.c1))) return { fout: "hoofdstuk", boek: b };
      if (r.c1 === r.c2 && r.v2 < r.v1) return { fout: "onleesbaar", boek: b };
    }
    return klaar(b, p.ranges);
  }
  const klaar = (b, ranges) => ({ slug: b.slug, naam: b.naam, boek: b, ranges, label: ranges.map((r) => label(b, r)).join("; ") });

  // ---------- de bestaande inhoud, één keer gelezen ----------
  let bron = null;
  function inhoud() {
    if (bron) return bron;
    const bereik = (ref) => { const p = ref && BR.parseRef ? BR.parseRef(ref) : null; return p ? p.ranges : []; };
    const verhalen = (BR.geschiedenissen || []).map((g) => ({ g, ranges: bereik(g.ref) }));
    const stappen = [];
    const verbanden = [];
    for (const b of BR.boeken || []) {
      for (const [ref, tekst] of b.elders || []) verbanden.push({ ranges: bereik(ref), ref, tekst, bij: b.n, boek: b.id });
      for (const d of b.delen || []) {
        (d.steps || []).forEach((s, i) => stappen.push({ s, i, deel: d, boek: b, key: `${b.id}:${d.id}:${i}`, ranges: bereik(s.ref) }));
      }
    }
    const mensen = Object.entries(BR.mensen || {}).map(([id, m]) => ({ id, m, namen: [m.n, ...(m.alias || [])].filter(Boolean) }));
    for (const { id, m } of mensen) for (const [ref, tekst] of m.elders || []) verbanden.push({ ranges: bereik(ref), ref, tekst, bij: m.n, mens: id });
    const plaatsen = Object.entries(BR.plaatsen || {}).filter(([, p]) => p && p.n).map(([id, p]) => ({ id, p }));
    return (bron = { verhalen, stappen, mensen, plaatsen, verbanden });
  }
  const begin = (ranges) => (ranges.length ? pos(ranges[0].c1, ranges[0].v1) : 0);

  // Personen en plaatsen die in de gevonden verhalen en stappen voorkomen (namen zoals ze daar staan).
  function wieEnWaar(verhalen, stappen) {
    const B = inhoud(), namen = new Set(), plekken = new Set();
    for (const { g } of verhalen) (g.wie || []).forEach((n) => namen.add(n));
    for (const { s } of stappen) { (s.who || []).forEach((w) => namen.add(Array.isArray(w) ? w[w.length - 1] : w)); (s.at || []).forEach((p) => plekken.add(p)); }
    const boekIds = new Set(stappen.map((x) => x.boek.id));
    const personen = B.mensen.filter(({ m, namen: ns }) => ns.some((n) => namen.has(n)) && (!boekIds.size || !(m.boek || []).length || m.boek.some((b) => boekIds.has(b))));
    const plaatsen = B.plaatsen.filter(({ id, p }) => plekken.has(id) && p.t !== "tussenpunt" && !p.hulp);
    return { personen, plaatsen };
  }

  function zoekVerwijzing(v) {
    const B = inhoud();
    const verhalen = B.verhalen.filter((x) => raakt(x.ranges, v.ranges)).sort((a, b) => begin(a.ranges) - begin(b.ranges));
    const stappen = B.stappen.filter((x) => raakt(x.ranges, v.ranges));
    const verbanden = B.verbanden.filter((x) => raakt(x.ranges, v.ranges));
    const { personen, plaatsen } = wieEnWaar(verhalen, stappen);
    // Niets rechtstreeks: de dichtstbijzijnde verhalen uit hetzelfde Bijbelboek, duidelijk apart (‘in de buurt’).
    let buurt = [];
    if (!verhalen.length && !stappen.length) {
      const p = begin(v.ranges);
      const zelfde = B.verhalen.filter((x) => x.ranges.some((r) => r.slug === v.slug)).map((x) => ({ x, r: x.ranges.find((r) => r.slug === v.slug) }));
      const voor = zelfde.filter((y) => pos(y.r.c2, y.r.v2) < p).sort((a, b) => pos(b.r.c2, b.r.v2) - pos(a.r.c2, a.r.v2))[0];
      const na = zelfde.filter((y) => pos(y.r.c1, y.r.v1) > p).sort((a, b) => pos(a.r.c1, a.r.v1) - pos(b.r.c1, b.r.v1))[0];
      buurt = [voor, na].filter(Boolean).map((y) => y.x);
    }
    return { verwijzing: v, verhalen, stappen, personen, plaatsen, verbanden, buurt, leeg: !verhalen.length && !stappen.length && !verbanden.length };
  }

  function zoekNaam(q) {
    const B = inhoud(), woorden = kaal(q).split(/\s+/).filter((w) => w.length > 1);
    if (!woorden.length) return { verwijzing: null, verhalen: [], stappen: [], personen: [], plaatsen: [], verbanden: [], buurt: [], leeg: true };
    const heeft = (t) => { const k = kaal(t); return woorden.every((w) => k.includes(w)); };
    const eerst = (t) => (kaal(t).startsWith(woorden[0]) ? 0 : 1);
    const personen = B.mensen.filter(({ m, namen }) => (m.boek || []).length && namen.some(heeft)).sort((a, b) => eerst(a.m.n) - eerst(b.m.n));
    const plaatsen = B.plaatsen.filter(({ p }) => heeft(p.n) && p.t !== "tussenpunt" && !p.hulp).sort((a, b) => eerst(a.p.n) - eerst(b.p.n));
    const kw = BR.kernwoorden || {};
    const verhalen = B.verhalen.filter(({ g }) => heeft([g.t, (g.wie || []).join(" "), g.kw && kw[g.kw] ? kw[g.kw].n : ""].join(" "))).sort((a, b) => eerst(a.g.t) - eerst(b.g.t) || a.g.nr - b.g.nr);
    const stappen = B.stappen.filter(({ s }) => heeft(s.t || ""));
    return { verwijzing: null, verhalen, stappen, personen, plaatsen, verbanden: [], buurt: [], leeg: !personen.length && !plaatsen.length && !verhalen.length && !stappen.length };
  }

  function zoek(invoer) {
    const v = ontleed(invoer);
    if (v && v.fout) return { fout: v.fout, kandidaten: v.kandidaten || [], boek: v.boek || null, verwijzing: null, verhalen: [], stappen: [], personen: [], plaatsen: [], verbanden: [], buurt: [], leeg: true };
    return v ? zoekVerwijzing(v) : zoekNaam(invoer);
  }

  // Suggesties tijdens het typen: Bijbelboeken, personen, plaatsen en verhalen. `vul` is wat in het zoekveld komt.
  function suggesties(invoer, max = 6) {
    const q = String(invoer || "").trim();
    if (kaal(q).replace(/[^a-z0-9]/g, "").length < 2) return [];
    const uit = [], B = inhoud(), k = kaal(q);
    const m = /^((?:[1-3]\s*)?[a-zA-ZÀ-ÿ]+\.?)\s*(\d.*)?$/.exec(q);
    if (m && !m[2]) for (const b of boeken(m[1]).slice(0, 3)) uit.push({ soort: "boek", tekst: b.naam, vul: b.naam + (b.hoofdstukken > 1 ? " " : "") });
    const begint = (t) => kaal(t).startsWith(k);
    for (const { m: mens } of B.mensen) if (uit.length < max && (mens.boek || []).length && begint(mens.n) && !uit.some((u) => u.tekst === mens.n)) uit.push({ soort: "persoon", tekst: mens.n, vul: mens.n });
    for (const { p } of B.plaatsen) if (uit.length < max && begint(p.n) && p.t !== "tussenpunt" && !p.hulp && !uit.some((u) => u.tekst === p.n)) uit.push({ soort: "plaats", tekst: p.n, vul: p.n });
    for (const { g } of B.verhalen) if (uit.length < max && kaal(g.t).includes(k)) uit.push({ soort: "verhaal", tekst: g.t, vul: g.t, nr: g.nr });
    return uit.slice(0, max);
  }

  BR.lees = { BOEKEN, boeken, ontleed, zoek, suggesties, overlapt, wis: () => { bron = null; } };
})();
