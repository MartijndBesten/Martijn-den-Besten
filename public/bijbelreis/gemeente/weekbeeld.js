/* Bijbelreis – Reis met ons mee: het beeld van de week (besluit Martijn, 30-11-2026).
   De startpagina beweegt mee met de week: welke kerkelijke week het is, welke preek ‘van deze week’ is, en wat er op
   deze dag extra aandacht krijgt. Puur rekenwerk (geen DOM), zodat het voor elke dag te testen is
   (tests/gemeente-voorkant.test.ts). Tijdzone: Europe/Amsterdam (via GM.kerkjaar.vandaag).

   Regels
   - De kerkelijke week loopt van zondag tot en met zaterdag en heet naar die zondag (‘Week van de eerste adventszondag’).
   - ‘Deze week’: gepubliceerde preken van die zondag tot en met vandaag. Ook een dienst op een doordeweekse dag
     (Kerst, Biddag, Hemelvaartsdag) hoort erbij; de meest recente dag is de hoofdpreek.
   - Is er deze week nog niets gepubliceerd (bijvoorbeeld zondagochtend of maandag), dan blijft de laatst gepubliceerde
     preek bereikbaar als ‘de laatste preek’. Er wordt nooit iets getoond dat nog niet gepubliceerd is.
   - Zondag (of een andere dag met een dienst): de dienst(en) van vandaag staan voorop.
   - Woensdag: ‘Even stilstaan’ krijgt de hoofdplek, zodra het woensdagmoment zichtbaar is.
   - Zaterdag: voorbereiding op morgen, alleen als er voor morgen al een gepubliceerde preek is.
   - Terugblik: zodra er deze week een preek is, is de centrale preek van de dag daarvoor de terugblik. De startpagina
     toont hem alleen als de uitwerking van deze week er een korte terugbliktekst voor heeft (inhoud.terugblik).
   - Eén preek per zondag is de voorkeur (besluit Martijn 01-12-2026). Zijn er meer, dan staat de centrale preek (in het
     beheer aangewezen, anders de eerste dienst) voorop: die bepaalt het weekthema en het woensdagmoment.
*/
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  var MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
  var ORDE = { ochtend: 0, middag: 1, avond: 2 };
  function opDienst(a, b) { return (ORDE[a.dienst] != null ? ORDE[a.dienst] : 9) - (ORDE[b.dienst] != null ? ORDE[b.dienst] : 9); }
  /** De centrale preek van een dag voorop, daarna de volgorde van de diensten. */
  function opCentraal(a, b) { return (b.centraal ? 1 : 0) - (a.centraal ? 1 : 0) || opDienst(a, b); }
  function nieuwsteEerst(a, b) { return a.datum === b.datum ? opCentraal(a, b) : a.datum < b.datum ? 1 : -1; }
  function dt(datum) { return new Date(datum + "T12:00:00Z"); }
  function weekdag(datum) { return dt(datum).getUTCDay(); }

  /** ‘29 november – 5 december’, ‘6 – 12 december’, over de jaargrens met jaartal. */
  function bereik(van, tot) {
    var a = dt(van), b = dt(tot);
    if (a.getUTCFullYear() !== b.getUTCFullYear()) return a.getUTCDate() + " " + MAANDEN[a.getUTCMonth()] + " " + a.getUTCFullYear() + " – " + b.getUTCDate() + " " + MAANDEN[b.getUTCMonth()] + " " + b.getUTCFullYear();
    if (a.getUTCMonth() === b.getUTCMonth()) return a.getUTCDate() + " – " + b.getUTCDate() + " " + MAANDEN[b.getUTCMonth()];
    return a.getUTCDate() + " " + MAANDEN[a.getUTCMonth()] + " – " + b.getUTCDate() + " " + MAANDEN[b.getUTCMonth()];
  }

  /** De naam van een zondag zoals de gemeente hem noemt: ‘Eerste adventszondag’, ‘3e zondag na Trinitatis’, ‘Pasen’. */
  function zondagTitel(zondag) {
    var n = GM.kerkjaar.zondagNaam(zondag) || "";
    var m = /^(Eerste|Tweede|Derde|Vierde) advent$/.exec(n);
    if (m) return m[1] + " adventszondag";
    if (n === "Kerst") return "Zondag na Kerst";
    if (n === "Hemelvaart") return "Zondag na Hemelvaart";
    return n || "Zondag";
  }
  /** ‘Week van de eerste adventszondag’, ‘Week van Pasen’. */
  function weekNaam(titel) {
    if (/^(\d+e |Eerste|Tweede|Derde|Vierde|Zondag|Laatste)/.test(titel)) return "Week van de " + titel.charAt(0).toLowerCase() + titel.slice(1);
    return "Week van " + titel;
  }

  /**
   * @param preken  zichtbare preken (uit /start): { slug, datum, dienst, titel, schrift, woensdag_vanaf }
   * @param opt     { nu: tijd in ms (standaard nu), eigen: eigen perioden uit het beheer }
   */
  function weekbeeld(preken, opt) {
    opt = opt || {};
    var K = GM.kerkjaar;
    var nu = opt.nu != null ? +opt.nu : Date.now();
    var vandaag = K.vandaag(nu);
    var wd = weekdag(vandaag);
    var zondag = K.plus(vandaag, -wd), eind = K.plus(zondag, 6);
    var lijst = (preken || []).filter(function (p) { return p && /^\d{4}-\d{2}-\d{2}$/.test(p.datum || ""); });

    var deze = lijst.filter(function (p) { return p.datum >= zondag && p.datum <= vandaag; }).sort(nieuwsteEerst);
    var hoofdDatum = deze.length ? deze[0].datum : null;
    var hoofd = deze.filter(function (p) { return p.datum === hoofdDatum; }).sort(opCentraal);
    var vorige = [];
    if (!hoofd.length) {
      var eerder = lijst.filter(function (p) { return p.datum < zondag; }).sort(nieuwsteEerst);
      if (eerder.length) vorige = eerder.filter(function (p) { return p.datum === eerder[0].datum; }).sort(opCentraal);
    }
    // Het woensdagmoment van deze week: één per week, bij de centrale preek van zondag (anders de eerste dienst die er een heeft).
    var ws = deze.filter(function (p) { return p.woensdag_vanaf; }).sort(function (a, b) { return a.datum === b.datum ? opCentraal(a, b) : a.datum < b.datum ? -1 : 1; })[0] || null;
    var wsZichtbaar = !!(ws && Date.parse(ws.woensdag_vanaf) <= nu);
    var morgenDatum = K.plus(vandaag, 1);
    var morgen = wd === 6 ? lijst.filter(function (p) { return p.datum === morgenDatum; }).sort(opCentraal) : [];

    // Terugblik: de centrale preek van de laatste dag met een preek vóór de hoofdpreek van deze week.
    var terugblik = hoofd.length ? lijst.filter(function (p) { return p.datum < hoofd[0].datum; }).sort(nieuwsteEerst)[0] || null : null;

    var vandaagDienst = hoofdDatum === vandaag;
    var modus = vandaagDienst ? "vandaag" : wd === 3 && wsZichtbaar ? "woensdag" : morgen.length ? "zaterdag" : hoofd.length ? "week" : vorige.length ? "laatste" : "leeg";
    var titel = zondagTitel(zondag);
    var hoofdKnop = hoofd.length
      ? { tekst: vandaagDienst ? "Ontdek de preek van vandaag" : "Ontdek de preek van deze week", slug: hoofd[0].slug }
      : vorige.length ? { tekst: "Lees de laatste preek", slug: vorige[0].slug } : null;

    return {
      nu: nu, vandaag: vandaag, weekdag: wd, zondag: zondag, eind: eind, bereik: bereik(zondag, eind),
      // Een zondag zonder naam (gewone tijd): ‘Week van 17 januari’ in plaats van ‘Week van de zondag’.
      zondagTitel: titel, weekNaam: titel === "Zondag" ? "Week van " + dt(zondag).getUTCDate() + " " + MAANDEN[dt(zondag).getUTCMonth()] : weekNaam(titel), periode: K.periodeOp(vandaag, opt.eigen || []),
      modus: modus, deze: deze, hoofd: hoofd, vorige: vorige, vandaagDienst: vandaagDienst,
      woensdag: ws, woensdagZichtbaar: wsZichtbaar, terugblik: terugblik,
      morgen: morgen, morgenDatum: morgenDatum, morgenTitel: wd === 6 ? zondagTitel(morgenDatum) : "",
      knop: hoofdKnop,
    };
  }

  GM.weekbeeld = weekbeeld;
  GM.weekbeeld.bereik = bereik;
  GM.weekbeeld.zondagTitel = zondagTitel;
  GM.weekbeeld.weekNaam = weekNaam;
  GM.weekbeeld.opDienst = opDienst;
  GM.weekbeeld.opCentraal = opCentraal;
})();
