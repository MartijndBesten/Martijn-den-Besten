// De eigen voorkant van de iOS-app: het hulpmiddel naast je open Bijbel. Vier hoofdonderdelen (Start, Ontdekken,
// Gemeente, Bewaard) en op Start één vraag: ‘Wat lees je vandaag?’. Productstrategie: docs/bijbelreis-ios/STRATEGIE.md.
//
// Dit bestand staat alleen in de app (apps/ios/app-laag → www/app). Het bouwt niets na: zoeken doet BR.lees
// (public/bijbelreis/lees.js) op de bestaande inhoud, en een treffer opent het bestaande verhaal, de bestaande reisstap,
// persoon of plaats in de atlas (data-v, data-go, data-mens, data-place: dezelfde haken als de website).
// De atlas roept BR.appStart.vul aan wanneer het startscherm opengaat (public/bijbelreis/app.js, toonVoorscherm).
(function (W) {
  "use strict";
  var D = W.document;
  W.BR = W.BR || { boeken: [], plaatsen: {}, W: {}, personen: {} };
  var BR = W.BR;
  var ATLAS = /^\/(index\.html)?$/.test(W.location.pathname);
  var GEMEENTEN = [{ id: "sionkerk", n: "Sionkerk", plaats: "Houten", pad: "/bijbelreis/gemeente/index.html#/" }];
  var IC = {
    start: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    ontdekken: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
    gemeente: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v4M10.5 4.5h3M6 21V11l6-4 6 4v10M3 21h18M10 21v-4a2 2 0 0 1 4 0v4"/></svg>',
    bewaard: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1z"/></svg>',
  };
  var NAMEN = { start: "Start", ontdekken: "Ontdekken", gemeente: "Gemeente", bewaard: "Bewaard" };
  // Korte, gewone namen voor de onderdelen van de atlas (in de app; de website houdt haar eigen tabs).
  var DEEL = { verhalen: ["Bijbelverhalen", "lezen, van Genesis tot Openbaring"], reis: ["Reizen", "volg de route op de kaart"], wie: ["Personen", "wie is wie, en van wie familie"], tijd: ["Tijdlijn", "wanneer het gebeurde"], quiz: ["Speurtocht", "ontdek het in de Bijbel"] };

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lees(k, d) { try { var v = W.localStorage.getItem("bijbelreis:" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function schrijf(k, v) { try { W.localStorage.setItem("bijbelreis:" + k, JSON.stringify(v)); } catch (e) { /* geen opslag: dan alleen voor nu */ } }
  function wis(k) { try { W.localStorage.removeItem("bijbelreis:" + k); } catch (e) { /* niets te wissen */ } }
  function gemeente() { var id = lees("gemeente", null); return GEMEENTEN.filter(function (g) { return g.id === id; })[0] || null; }

  // ---------- de balk met de vier hoofdonderdelen ----------
  var nav = null, actief = "start", gegevens = null, doos = null, zoekterm = "", keuzeBoek = null;
  function maakNav() {
    nav = D.createElement("nav");
    nav.className = "app-nav";
    nav.setAttribute("aria-label", "Hoofdonderdelen");
    nav.innerHTML = Object.keys(NAMEN).map(function (k) { return '<button type="button" data-app-tab="' + k + '">' + IC[k] + "<span>" + NAMEN[k] + "</span></button>"; }).join("");
    nav.addEventListener("click", function (e) { var b = e.target.closest("[data-app-tab]"); if (b) naar(b.getAttribute("data-app-tab")); });
    D.body.appendChild(nav);
    D.documentElement.setAttribute("data-app-nav", "");
  }
  // Markeert alleen de balk; welk scherm het startscherm toont, bepaalt `actief` (gezet door naar()).
  function markeer(k) {
    if (!nav) return;
    [].forEach.call(nav.children, function (b) { if (b.getAttribute("data-app-tab") === k) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  }
  function naar(k) {
    if (k === "gemeente") { var g = gemeente(); if (g) { W.location.assign(g.pad); return; } }
    if (!ATLAS) { try { W.sessionStorage.setItem("bijbelreis:app-tab", k); } catch (e) { /* dan opent Start */ } W.location.assign("/"); return; }
    actief = k;
    if (k === "start") { zoekterm = ""; keuzeBoek = null; }
    if (BR.scherm) BR.scherm.start(); // roept vul() aan
  }

  // ---------- de schermen ----------
  function vul(el, g) {
    gegevens = g; doos = el;
    el.classList.add("app-scherm");
    teken();
    if (!el.getAttribute("data-app-klaar")) { el.setAttribute("data-app-klaar", "1"); el.addEventListener("click", klik); el.addEventListener("input", typ); el.addEventListener("submit", verstuur); el.addEventListener("keydown", toets); }
  }
  // Eigen beeld van de Bijbelreis: de tekeningen (BR.taferelen) en de reliëfkaart. Stilstaand: de app beweegt niet uit zichzelf.
  var BEELD = { verhalen: "ararat-ark", wie: "tent", tijd: "babel", quiz: "put" };
  function beeld(t) {
    if (t === "reis") return '<span class="as-beeld as-beeld--kaart" aria-hidden="true"></span>';
    var tf = BR.taferelen && BR.taferelen[BEELD[t]];
    return tf ? '<span class="as-beeld tafereel" aria-hidden="true"><svg class="tf-svg" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" focusable="false">' + tf.svg + "</svg></span>" : '<span class="as-beeld" aria-hidden="true"></span>';
  }
  function tegel(t) { return '<li><button type="button" class="as-tegel" data-app-deel="' + t + '">' + beeld(t) + "<span><b>" + DEEL[t][0] + "</b><small>" + DEEL[t][1] + "</small></span></button></li>"; }
  function merk() {
    var dag = "";
    try { dag = new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" }); dag = dag.charAt(0).toUpperCase() + dag.slice(1); } catch (e) { /* dan zonder datum */ }
    return '<div class="as-merk">' + (W.BRMerk ? W.BRMerk.icoon({ klein: true, rond: true, decoratief: true, klas: "as-merkbeeld", id: "bm-as" }) : "") + "<span><b>Bijbelreis</b>" + (dag ? "<small>" + esc(dag) + "</small>" : "") + "</span></div>";
  }
  function kop(titel, sub) { return '<header class="as-kop"><h2 class="as-titel" id="vsTitel">' + esc(titel) + "</h2>" + (sub ? '<p class="as-sub">' + esc(sub) + "</p>" : "") + "</header>"; }
  function teken() {
    if (!doos) return;
    markeer(actief);
    var html = actief === "ontdekken" ? ontdekken() : actief === "gemeente" ? kiesGemeente() : actief === "bewaard" ? bewaard() : start();
    doos.innerHTML = '<div class="vs-in as-in" tabindex="-1">' + html + "</div>";
    doos.scrollTop = 0;
  }

  function start() {
    var g = gegevens, gm = gemeente();
    var onder = "";
    if (zoekterm.trim()) onder = uitkomst(zoekterm);
    else if (keuzeBoek) onder = hoofdstukken(keuzeBoek);
    else {
      onder = '<div class="as-rij">';
      if (g.verder) onder += '<button type="button" class="as-kaart" ' + g.verder.attr + '><small>Ga verder waar je was</small><b>' + esc(g.verder.wat) + "</b></button>";
      if (g.seizoen) onder += '<button type="button" class="as-held" data-go="' + esc(g.seizoen.go) + '"><span class="as-held-beeld" aria-hidden="true"></span><span class="as-held-tekst"><small>Advent en Kerst · deze week</small><b>' + esc(g.seizoen.kop.replace(/^Lees /, "").replace(/^./, function (c) { return c.toUpperCase(); })) + '</b><span class="as-held-knop">Lees verder</span></span></button>';
      if (gm) onder += '<a class="as-kaart" href="' + gm.pad + '"><small>' + esc(gm.n) + " " + esc(gm.plaats) + "</small><b>De preek van deze week</b></a>";
      if (!g.verder) onder += '<button type="button" class="as-kaart" data-go="' + esc(g.begin.go) + '"><small>Nog niets gelezen?</small><b>Begin bij ' + esc(g.begin.n) + "</b></button>";
      onder += '</div><h3 class="as-tussenkop">Ontdek de Bijbel</h3><ul class="as-tegels">' + tegel("verhalen") + tegel("reis") + "</ul>";
    }
    return merk() + kop("Wat lees je vandaag?") +
      '<form class="as-zoek" role="search"><label class="as-verborgen" for="asZoek">Bijbelgedeelte, persoon of plaats</label>' +
      '<input type="search" id="asZoek" name="q" placeholder="Genesis 12, Ruth of Petrus" value="' + esc(zoekterm) + '" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="search">' +
      '<button type="button" class="as-zoekknop" data-as-ga aria-label="Zoek">' + IC.start + "</button></form>" +
      '<ul class="as-sugg" id="asSugg" hidden></ul>' +
      (zoekterm.trim() || keuzeBoek ? "" : '<button type="button" class="as-boekknop" data-as-boeken>Kies een Bijbelboek</button>') +
      '<div id="asOnder">' + onder + "</div>";
  }

  function boekenlijst() {
    var L = BR.lees, met = {};
    (BR.geschiedenissen || []).forEach(function (x) { var p = BR.parseRef(x.ref); if (p) p.ranges.forEach(function (r) { met[r.slug] = 1; }); });
    function groep(naam, nt) {
      return '<h3 class="as-tussenkop">' + naam + '</h3><ul class="as-boeken">' + L.BOEKEN.filter(function (b) { return b.nt === nt; }).map(function (b) {
        return '<li><button type="button" data-as-boek="' + b.slug + '"' + (met[b.slug] ? "" : ' class="stil"') + ">" + esc(b.naam) + "</button></li>";
      }).join("") + "</ul>";
    }
    return '<p class="as-terug"><button type="button" data-as-wis>← Terug</button></p>' + groep("Oude Testament", false) + groep("Nieuwe Testament", true);
  }
  function hoofdstukken(slug) {
    if (slug === "*") return boekenlijst();
    var b = BR.lees.BOEKEN.filter(function (x) { return x.slug === slug; })[0], uit = "";
    for (var i = 1; i <= b.hoofdstukken; i++) uit += '<li><button type="button" data-as-zoek="' + esc(b.naam + " " + i) + '">' + i + "</button></li>";
    return '<p class="as-terug"><button type="button" data-as-boeken>← Bijbelboeken</button></p><h3 class="as-tussenkop">' + esc(b.naam) + '</h3>' +
      '<p><button type="button" class="as-link" data-as-zoek="' + esc(b.naam) + '">Alles bij ' + esc(b.naam) + '</button></p><ul class="as-hoofdstukken">' + uit + "</ul>";
  }

  function lijstVerhalen(lijst) {
    return '<ul class="as-lijst">' + lijst.map(function (x) { return '<li><button type="button" class="as-item" data-v="' + x.g.nr + '"><b>' + esc(x.g.t) + "</b><small>" + esc(x.g.ref) + "</small></button></li>"; }).join("") + "</ul>";
  }
  function uitkomst(q) {
    var u = BR.lees.zoek(q), v = u.verwijzing, uit = "";
    if (u.fout === "meerdere") return '<p class="as-melding">Welk Bijbelboek bedoel je?</p><ul class="as-chips">' + u.kandidaten.map(function (b) { return '<li><button type="button" data-as-zoek="' + esc(q.replace(/^\s*(?:[1-3]\s*)?[a-zA-ZÀ-ÿ]+\.?/, b.naam)) + '">' + esc(b.naam) + "</button></li>"; }).join("") + "</ul>";
    if (u.fout === "hoofdstuk") return '<p class="as-melding">' + esc(u.boek.naam) + " heeft " + (u.boek.hoofdstukken === 1 ? "één hoofdstuk" : u.boek.hoofdstukken + " hoofdstukken") + ".</p>";
    if (u.fout) return '<p class="as-melding">Dit Bijbelgedeelte kan ik niet lezen. Probeer bijvoorbeeld ‘' + esc(u.boek ? u.boek.naam : "Genesis") + " 3:1–7’.</p>";
    var titel = v ? v.label : "‘" + q.trim() + "’";
    uit += '<div class="as-uitkop"><h3>' + esc(titel) + "</h3>" + (v ? bewaarKnop(v.label) : "") + "</div>";
    if (u.leeg && !u.buurt.length) return uit + '<p class="as-melding">' + (v ? "Bij dit Bijbelgedeelte heeft Bijbelreis nog geen verhaal of reis." : "Niets gevonden. Probeer een Bijbelboek, een naam of een plaats.") + "</p>";
    if (v && !u.verhalen.length && !u.stappen.length) uit += '<p class="as-melding">Bij dit Bijbelgedeelte heeft Bijbelreis nog geen verhaal of reis.</p>';
    if (u.verhalen.length) uit += '<h4 class="as-tussenkop">' + (v ? "Bij dit gedeelte" : "Bijbelverhalen") + "</h4>" + lijstVerhalen(u.verhalen.slice(0, 8));
    // Reisstappen: per reis de eerste stap die bij het gedeelte hoort.
    var perReis = [], gezien = {};
    u.stappen.forEach(function (x) { var k = x.boek.id + ":" + x.deel.id; if (!gezien[k]) { gezien[k] = 1; perReis.push(x); } });
    if (perReis.length) uit += '<h4 class="as-tussenkop">Op de kaart</h4><ul class="as-lijst">' + perReis.slice(0, 4).map(function (x) {
      return '<li><button type="button" class="as-item as-item--kaart" data-go="' + esc(x.key) + '"><b>' + esc(x.s.t) + "</b><small>" + esc(x.deel.n) + " · stap " + (x.i + 1) + " van " + x.deel.steps.length + "</small></button></li>";
    }).join("") + "</ul>";
    if (u.personen.length) uit += '<h4 class="as-tussenkop">Personen</h4><ul class="as-chips">' + u.personen.slice(0, 10).map(function (p) { return '<li><button type="button" data-mens="' + esc(p.id) + '">' + esc(p.m.n) + "</button></li>"; }).join("") + "</ul>";
    if (u.plaatsen.length) uit += '<h4 class="as-tussenkop">Plaatsen</h4><ul class="as-chips">' + u.plaatsen.slice(0, 10).map(function (p) { return '<li><button type="button" data-place="' + esc(p.id) + '">' + esc(p.p.n) + "</button></li>"; }).join("") + "</ul>";
    if (u.verbanden.length) uit += '<h4 class="as-tussenkop">Verbanden in de Bijbel</h4><ul class="as-verbanden">' + u.verbanden.slice(0, 5).map(function (x) { return "<li><b>" + esc(x.ref) + "</b> " + esc(x.tekst) + "</li>"; }).join("") + "</ul>";
    if (u.buurt.length) uit += '<h4 class="as-tussenkop">Dichtbij in ' + esc(v.naam) + "</h4>" + lijstVerhalen(u.buurt);
    return uit;
  }

  function bewaardeLijst() { var l = lees("bewaard", []); return Array.isArray(l) ? l.filter(function (x) { return typeof x === "string"; }) : []; }
  function bewaarKnop(label) {
    var aan = bewaardeLijst().indexOf(label) >= 0;
    return '<button type="button" class="as-bewaar" data-as-bewaar="' + esc(label) + '" aria-pressed="' + aan + '">' + IC.bewaard + "<span>" + (aan ? "Bewaard" : "Bewaar") + "</span></button>";
  }

  function ontdekken() {
    return kop("Ontdekken") + '<ul class="as-tegels">' + gegevens.delen.filter(function (d) { return DEEL[d.t]; }).map(function (d) { return tegel(d.t); }).join("") + "</ul>";
  }
  function kiesGemeente() {
    return kop("Gemeente", "Volg de Bijbelgedeelten en de preek van je eigen gemeente. Bijbelreis werkt ook zonder.") +
      '<ul class="as-lijst">' + GEMEENTEN.map(function (g) { return '<li><button type="button" class="as-item" data-as-gemeente="' + g.id + '"><b>' + esc(g.n) + "</b><small>" + esc(g.plaats) + "</small></button></li>"; }).join("") + "</ul>";
  }
  function bewaard() {
    var l = bewaardeLijst(), g = gegevens, gm = gemeente(), uit = kop("Bewaard");
    uit += l.length
      ? '<ul class="as-lijst">' + l.map(function (x) { return '<li class="as-bewaard"><button type="button" class="as-item" data-as-zoek="' + esc(x) + '"><b>' + esc(x) + '</b></button><button type="button" class="as-weg" data-as-weg="' + esc(x) + '" aria-label="Verwijder ' + esc(x) + '">✕</button></li>'; }).join("") + "</ul>"
      : '<p class="as-melding">Nog niets bewaard. Zoek een Bijbelgedeelte en tik op ‘Bewaar’ om het later terug te lezen.</p>';
    uit += '<div class="as-rij">';
    if (g.verder) uit += '<button type="button" class="as-kaart" ' + g.verder.attr + '><small>Ga verder waar je was</small><b>' + esc(g.verder.wat) + "</b></button>";
    uit += '<button type="button" class="as-kaart" data-app-deel="pas"><small>Je voortgang</small><b>Reispaspoort</b></button></div>';
    uit += '<ul class="as-meer"><li><a href="/bijbelreis/hulp">Hulp en veelgestelde vragen</a></li><li><a href="/bijbelreis/privacy">Privacy</a></li>' +
      (gm ? '<li><button type="button" data-as-gemeente="">' + esc(gm.n) + " " + esc(gm.plaats) + " niet meer volgen</button></li>" : "") + "</ul>";
    return uit;
  }

  // ---------- bediening ----------
  function zoek(q) { zoekterm = q; keuzeBoek = null; actief = "start"; teken(); }
  function klik(e) {
    var t = e.target, b;
    if ((b = t.closest("[data-app-deel]"))) { if (BR.scherm) BR.scherm.naar(b.getAttribute("data-app-deel")); markeer(b.getAttribute("data-app-deel") === "pas" ? "bewaard" : "ontdekken"); return; }
    if (t.closest("[data-as-ga]")) { zoekNu(); return; }
    if (t.closest("[data-as-boeken]")) { keuzeBoek = "*"; zoekterm = ""; teken(); return; }
    if ((b = t.closest("[data-as-boek]"))) { keuzeBoek = b.getAttribute("data-as-boek"); teken(); return; }
    if (t.closest("[data-as-wis]")) { keuzeBoek = null; zoekterm = ""; teken(); return; }
    if ((b = t.closest("[data-as-zoek]"))) { zoek(b.getAttribute("data-as-zoek")); return; }
    if ((b = t.closest("[data-as-vul]"))) { var vulTekst = b.getAttribute("data-as-vul"); if (/ $/.test(vulTekst)) { var veld = D.getElementById("asZoek"); veld.value = vulTekst; veld.focus(); toonSuggesties(vulTekst); } else zoek(vulTekst); return; }
    if ((b = t.closest("[data-as-bewaar]"))) {
      var label = b.getAttribute("data-as-bewaar"), l = bewaardeLijst(), i = l.indexOf(label);
      if (i >= 0) l.splice(i, 1); else l.unshift(label);
      schrijf("bewaard", l.slice(0, 60));
      b.setAttribute("aria-pressed", String(i < 0)); b.querySelector("span").textContent = i < 0 ? "Bewaard" : "Bewaar";
      return;
    }
    if ((b = t.closest("[data-as-weg]"))) { schrijf("bewaard", bewaardeLijst().filter(function (x) { return x !== b.getAttribute("data-as-weg"); })); teken(); return; }
    if ((b = t.closest("[data-as-gemeente]"))) {
      var id = b.getAttribute("data-as-gemeente");
      if (!id) { wis("gemeente"); teken(); return; }
      schrijf("gemeente", id); naar("gemeente"); return;
    }
    // Een treffer (verhaal, reisstap, persoon, plaats) opent de atlas: dan is Ontdekken het actieve onderdeel.
    if (t.closest("[data-v], [data-go], [data-mens], [data-place]")) markeer("ontdekken");
  }
  function toonSuggesties(q) {
    var lijst = D.getElementById("asSugg"); if (!lijst) return;
    var s = BR.lees.suggesties(q);
    lijst.hidden = !s.length;
    lijst.innerHTML = s.map(function (x) { return '<li><button type="button" data-as-vul="' + esc(x.vul) + '"><span>' + esc(x.tekst) + "</span><small>" + { boek: "Bijbelboek", persoon: "persoon", plaats: "plaats", verhaal: "verhaal" }[x.soort] + "</small></button></li>"; }).join("");
  }
  function typ(e) { if (e.target.id === "asZoek") toonSuggesties(e.target.value); }
  // Het beleid van de app staat geen formulierverzending toe (CSP form-action 'none'): Enter en de knop zoeken daarom zelf.
  function zoekNu() { var veld = D.getElementById("asZoek"); if (veld && veld.value.trim()) { veld.blur(); zoek(veld.value); } }
  function verstuur(e) { e.preventDefault(); zoekNu(); }
  function toets(e) { if (e.key === "Enter" && e.target.id === "asZoek") { e.preventDefault(); zoekNu(); } }

  BR.appStart = { vul: vul };

  function begin() {
    maakNav();
    if (!ATLAS) { markeer(/\/gemeente\//.test(W.location.pathname) ? "gemeente" : "bewaard"); return; }
    // Het actieve onderdeel volgt wat er in beeld staat, ook als de atlas zelf van plek wisselt (een link, terug, een
    // treffer): staat het startscherm dicht, dan is het Ontdekken, of Bewaard bij het reispaspoort.
    var vs = D.getElementById("voorscherm");
    var volg = function () { if (vs && vs.hidden) actief = "start"; if (vs && vs.hidden) markeer(D.body.getAttribute("data-modus") === "pas" ? "bewaard" : "ontdekken"); };
    if (vs && W.MutationObserver) { var mo = new W.MutationObserver(volg); mo.observe(vs, { attributes: true, attributeFilter: ["hidden"] }); mo.observe(D.body, { attributes: true, attributeFilter: ["data-modus"] }); }
    var tab = null;
    try { tab = W.sessionStorage.getItem("bijbelreis:app-tab"); W.sessionStorage.removeItem("bijbelreis:app-tab"); } catch (e) { /* dan Start */ }
    // Opent de app op een verhaal of stap (een link), dan staat de atlas voor: Ontdekken is actief.
    if (tab && NAMEN[tab]) W.setTimeout(function () { naar(tab); }, 0);
    else W.setTimeout(function () { markeer(BR.scherm && BR.scherm.open() ? "start" : "ontdekken"); }, 0);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", begin); else begin();
})(window);
