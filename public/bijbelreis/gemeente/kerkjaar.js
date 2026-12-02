/* Bijbelreis – Reis met ons mee: het kerkelijk jaar.
   Berekent de perioden van een kerkelijk jaar (advent tot en met de laatste zondag voor advent) met hun kleur en sfeer.
   Pasen volgens de gregoriaanse rekenwijze (anonieme algoritme, Meeus/Jones/Butcher). Eigen perioden en preekseries uit
   het beheer gaan vóór de berekende perioden. Datums zijn kalenderdatums ("YYYY-MM-DD"), zonder tijdzone. */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});

  function d(y, m, dag) { return new Date(Date.UTC(y, m - 1, dag)); }
  function iso(dt) { return dt.toISOString().slice(0, 10); }
  function plus(dt, dagen) { return new Date(dt.getTime() + dagen * 86400000); }
  function vanIso(s) { var p = s.split("-"); return d(+p[0], +p[1], +p[2]); }

  function pasen(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      maand = Math.floor((h + l - 7 * m + 114) / 31), dag = ((h + l - 7 * m + 114) % 31) + 1;
    return d(y, maand, dag);
  }
  /** Eerste adventszondag: de vierde zondag vóór 25 december (27 november – 3 december). */
  function advent1(y) {
    var kerst = d(y, 12, 25);
    var dow = kerst.getUTCDay(); // 0 = zondag
    var laatsteZondagVoorKerst = plus(kerst, -(dow === 0 ? 7 : dow));
    return plus(laatsteZondagVoorKerst, -21);
  }
  function nteWoensdag(y, maand, n) {
    var eerste = d(y, maand, 1);
    var verschil = (3 - eerste.getUTCDay() + 7) % 7;
    return plus(eerste, verschil + 7 * (n - 1));
  }

  // Kleur en sfeer per periode. ‘thema’ is de CSS-sfeer (data-periode op <html>).
  var PERIODES = {
    advent: { naam: "Advent", kleur: "paars", thema: "advent", uitleg: "Verwachten en voorbereiden: uitzien naar de komst van Christus — in Bethlehem en bij Zijn wederkomst." },
    kerst: { naam: "Kerst", kleur: "wit", thema: "kerst", uitleg: "Het Woord is vlees geworden: God komt in Christus naar ons toe." },
    lijdenstijd: { naam: "Lijdenstijd", kleur: "paars", thema: "lijdenstijd", uitleg: "Op weg naar het kruis: stilstaan bij het lijden van Christus voor onze zonden." },
    "goede-vrijdag": { naam: "Goede Vrijdag", kleur: "zwart", thema: "goede-vrijdag", uitleg: "Christus sterft aan het kruis. Het is volbracht." },
    pasen: { naam: "Pasen", kleur: "wit", thema: "pasen", uitleg: "De Heere is waarlijk opgestaan: de dood is overwonnen." },
    hemelvaart: { naam: "Hemelvaart", kleur: "wit", thema: "pasen", uitleg: "Christus is opgevaren naar de hemel en regeert als Koning." },
    pinksteren: { naam: "Pinksteren", kleur: "rood", thema: "pinksteren", uitleg: "De Heilige Geest wordt uitgestort op de gemeente." },
    trinitatis: { naam: "Na Trinitatis", kleur: "groen", thema: "groen", uitleg: "Groeien in geloof: de zondagen na Trinitatis." },
    eeuwigheid: { naam: "Laatste zondag", kleur: "wit", thema: "groen", uitleg: "Uitzien naar de voleinding: Christus komt terug." },
  };

  /** Alle perioden van het kerkelijk jaar dat begint met advent in jaar y. */
  function jaar(y) {
    var a1 = advent1(y), p = pasen(y + 1), volgendAdvent = advent1(y + 1);
    var lijst = [
      { sleutel: "advent", van: a1, tot: d(y, 12, 24) },
      { sleutel: "kerst", van: d(y, 12, 25), tot: d(y + 1, 1, 5) },
      // Geen Epifanie: de Sionkerk kent die periode niet (besluit Martijn, 30-11-2026). De weken tussen Kerst en de
      // lijdenstijd zijn gewone tijd zonder naam (zie periodeOp).
      { sleutel: "lijdenstijd", van: plus(p, -46), tot: plus(p, -3) },
      { sleutel: "goede-vrijdag", van: plus(p, -2), tot: plus(p, -1) },
      { sleutel: "pasen", van: p, tot: plus(p, 38) },
      { sleutel: "hemelvaart", van: plus(p, 39), tot: plus(p, 48) },
      { sleutel: "pinksteren", van: plus(p, 49), tot: plus(p, 55) },
      { sleutel: "trinitatis", van: plus(p, 56), tot: plus(volgendAdvent, -8) },
      { sleutel: "eeuwigheid", van: plus(volgendAdvent, -7), tot: plus(volgendAdvent, -1) },
    ];
    return lijst.map(function (x) {
      var info = PERIODES[x.sleutel];
      return { sleutel: x.sleutel, naam: info.naam, kleur: info.kleur, thema: info.thema, uitleg: info.uitleg, van: iso(x.van), tot: iso(x.tot) };
    });
  }

  /** Bijzondere dagen (voor de reis en de kop). */
  function dagen(y) {
    var a1 = advent1(y), p = pasen(y + 1);
    var r = [];
    for (var i = 0; i < 4; i++) r.push({ datum: iso(plus(a1, 7 * i)), naam: ["Eerste", "Tweede", "Derde", "Vierde"][i] + " advent", periode: "advent" });
    r.push({ datum: iso(d(y, 12, 25)), naam: "Eerste Kerstdag", periode: "kerst" });
    r.push({ datum: iso(d(y, 12, 31)), naam: "Oudejaarsdag", periode: "kerst" });
    r.push({ datum: iso(d(y + 1, 1, 1)), naam: "Nieuwjaarsdag", periode: "kerst" });
    r.push({ datum: iso(nteWoensdag(y + 1, 3, 2)), naam: "Biddag voor gewas en arbeid", periode: "" });
    r.push({ datum: iso(plus(p, -46)), naam: "Aswoensdag (begin lijdenstijd)", periode: "lijdenstijd" });
    r.push({ datum: iso(plus(p, -3)), naam: "Witte Donderdag", periode: "lijdenstijd" });
    r.push({ datum: iso(plus(p, -2)), naam: "Goede Vrijdag", periode: "goede-vrijdag" });
    r.push({ datum: iso(p), naam: "Pasen", periode: "pasen" });
    r.push({ datum: iso(plus(p, 39)), naam: "Hemelvaartsdag", periode: "hemelvaart" });
    r.push({ datum: iso(plus(p, 49)), naam: "Pinksteren", periode: "pinksteren" });
    r.push({ datum: iso(plus(p, 56)), naam: "Trinitatis", periode: "trinitatis" });
    r.push({ datum: iso(nteWoensdag(y + 1, 11, 1)), naam: "Dankdag voor gewas en arbeid", periode: "trinitatis" });
    r.push({ datum: iso(plus(advent1(y + 1), -7)), naam: "Laatste zondag van het kerkelijk jaar", periode: "eeuwigheid" });
    return r.sort(function (a, b) { return a.datum < b.datum ? -1 : 1; });
  }

  /** Het kerkelijk jaar waarin een datum valt (jaartal van de eerste advent). */
  function jaarVan(datum) {
    var dt = vanIso(datum), y = dt.getUTCFullYear();
    return dt >= advent1(y) ? y : y - 1;
  }

  /** De periode op een datum; eigen perioden (beheer) gaan voor. */
  function periodeOp(datum, eigen) {
    var hier = (eigen || []).filter(function (p) { return p.van <= datum && datum <= p.tot; });
    // Een eigen periode gaat voor; ‘verborgen’ (een berekende periode uitgezet in het beheer) alleen als er geen andere is.
    var e = hier.filter(function (p) { return p.sleutel !== "verborgen"; })[0] || hier[0];
    var basis = jaar(jaarVan(datum)).filter(function (p) { return p.van <= datum && datum <= p.tot; })[0];
    if (e && e.sleutel === "verborgen") return { sleutel: "gewoon", naam: "", kleur: "groen", thema: "groen", uitleg: "", van: e.van, tot: e.tot, eigen: true, verborgen: true };
    if (e) {
      var info = PERIODES[e.sleutel] || {};
      return { sleutel: e.sleutel, naam: e.naam, kleur: e.kleur || info.kleur || (basis && basis.kleur), thema: info.thema || (basis && basis.thema) || "groen", uitleg: e.omschrijving || info.uitleg || "", van: e.van, tot: e.tot, eigen: true };
    }
    if (basis) return basis;
    // Buiten de berekende perioden (de weken tussen Kerst en de lijdenstijd): gewone tijd zonder naam.
    var y = jaarVan(datum);
    return { sleutel: "gewoon", naam: "", kleur: "groen", thema: "groen", uitleg: "", van: iso(d(y + 1, 1, 6)), tot: iso(plus(pasen(y + 1), -47)) };
  }

  /** ‘Eerste zondag van advent’, ‘3e zondag na Trinitatis’ enz. voor een zondag. */
  function zondagNaam(datum) {
    var y = jaarVan(datum);
    var dg = dagen(y).filter(function (x) { return x.datum === datum; })[0];
    if (dg) return dg.naam;
    var per = periodeOp(datum);
    if (!per) return "";
    var dagenVerschil = Math.round((vanIso(datum) - vanIso(per.van)) / 86400000);
    // Begint de periode op een zondag (Pasen, Trinitatis), dan is die zondag zelf ‘Pasen’/‘Trinitatis’ en telt de week erna als eerste.
    var n = vanIso(per.van).getUTCDay() === 0 ? Math.round(dagenVerschil / 7) : Math.floor(dagenVerschil / 7) + 1;
    if (per.sleutel === "trinitatis") return n + "e zondag na Trinitatis";
    if (per.sleutel === "lijdenstijd") return n + "e zondag van de lijdenstijd";
    if (per.sleutel === "pasen") return n + "e zondag na Pasen";
    return per.naam;
  }

  /** Alle zondagen van een kerkelijk jaar, met periode. */
  function zondagen(y, eigen) {
    var r = [], z = advent1(y), eind = advent1(y + 1);
    while (z < eind) {
      var s = iso(z);
      var per = periodeOp(s, eigen);
      r.push({ datum: s, naam: zondagNaam(s), periode: per ? per.sleutel : "", thema: per ? per.thema : "groen" });
      z = plus(z, 7);
    }
    return r;
  }

  /** Lokale datum (Europe/Amsterdam) als "YYYY-MM-DD". */
  function vandaag(nu) {
    var t = nu ? new Date(nu) : new Date();
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
    } catch (e) { return iso(t); }
  }

  var MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
  var DAGEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
  function lang(datum, metDag) {
    var dt = vanIso(datum);
    return (metDag ? DAGEN[dt.getUTCDay()] + " " : "") + dt.getUTCDate() + " " + MAANDEN[dt.getUTCMonth()] + " " + dt.getUTCFullYear();
  }
  function kortDatum(datum) { var dt = vanIso(datum); return dt.getUTCDate() + " " + MAANDEN[dt.getUTCMonth()].slice(0, 3); }

  GM.kerkjaar = { pasen: function (y) { return iso(pasen(y)); }, advent1: function (y) { return iso(advent1(y)); }, jaar: jaar, dagen: dagen, jaarVan: jaarVan, periodeOp: periodeOp, zondagNaam: zondagNaam, zondagen: zondagen, vandaag: vandaag, lang: lang, kort: kortDatum, plus: function (s, n) { return iso(plus(vanIso(s), n)); }, PERIODES: PERIODES };
})();
