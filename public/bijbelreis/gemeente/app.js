/* Bijbelreis – Reis met ons mee: de omgeving van een gemeente (bijbelreis.nl/<kerk>). Gemaakt door Denckh.
   Eén pagina met eigen routering: op de website via het adres (/sionkerk/kinderen), in de iOS-app via het fragment
   (#/kinderen). De inhoud komt uit /api/g/<kerk>/… (één bron voor website en app). Wat eerder geladen is, blijft
   lokaal bewaard, zodat het ook zonder internet te lezen is. Aantekeningen blijven op het eigen apparaat. */
(function () {
  "use strict";
  var GM = window.GM, el = GM.el, K = GM.kerkjaar;
  var html = document.documentElement;
  var APP = html.getAttribute("data-app") === "ios";
  var KERK = html.getAttribute("data-kerk") || "sionkerk";
  var ORIGIN = APP ? "https://bijbelreis.nl" : "";
  var API = ORIGIN + "/api/g/" + KERK;
  var BASIS = "/" + KERK;
  var main = document.getElementById("hoofd");
  var staat = { start: null, preken: {}, niveau: lees("niveau") || "oud" };

  // ---------- opslag (kan ontbreken: privévenster) ----------
  function lees(k) { try { return localStorage.getItem("gm:" + KERK + ":" + k); } catch (e) { return null; } }
  function bewaar(k, v) { try { if (v == null) localStorage.removeItem("gm:" + KERK + ":" + k); else localStorage.setItem("gm:" + KERK + ":" + k, v); } catch (e) { /* geen opslag */ } }
  function leesJson(k) { try { return JSON.parse(lees(k) || "null"); } catch (e) { return null; } }

  // ---------- voorvertoningscode (lezen zonder beheerrechten; ook in de app) ----------
  (function () {
    var m = /[?&]voorbeeld=([A-Za-z0-9]{12,80})/.exec(location.search + "&" + (location.hash.split("?")[1] || ""));
    if (!m) return;
    bewaar("voorbeeld", m[1]);
    if (!APP && history.replaceState) history.replaceState({}, "", location.pathname + location.hash);
  })();
  function code() { return lees("voorbeeld") || ""; }
  function kop() { var h = { Accept: "application/json" }; if (code()) h["X-Voorbeeld"] = code(); return h; }
  /** Afbeelding van de API; met voorvertoningscode erbij (een <img> kan geen kop meesturen). */
  function beeld(pad) { return API + pad + (code() ? "?v=" + encodeURIComponent(code()) : ""); }
  function codeVak(naVerwerking) {
    var inp = el("input", { type: "text", id: "vbCode", autocomplete: "off", autocapitalize: "off", spellcheck: "false", value: code(), style: "min-height:48px;border-radius:12px;border:1.5px solid var(--lijn-sterk);padding:0 14px;font:inherit;width:min(100%,280px)" });
    var meld = el("p", { klas: "klein", role: "status", "aria-live": "polite" });
    return el("div", { klas: "codevak" }, [
      el("label", { for: "vbCode", tekst: "Voorvertoningscode", style: "display:block;font-weight:650;margin-bottom:6px" }),
      el("div", { klas: "held-knoppen" }, [inp, el("button", { type: "button", klas: "knop", tekst: "Gebruiken", onclick: function () { var v = inp.value.trim(); if (!/^[A-Za-z0-9]{12,80}$/.test(v)) { meld.textContent = "Deze code klopt niet."; return; } bewaar("voorbeeld", v); bewaar("cache:start", null); staat.start = null; staat.preken = {}; meld.textContent = "Code opgeslagen."; if (naVerwerking) naVerwerking(); } }),
        code() ? el("button", { type: "button", klas: "knop knop-zacht", tekst: "Code wissen", onclick: function () { bewaar("voorbeeld", null); bewaar("cache:start", null); staat.start = null; staat.preken = {}; if (naVerwerking) naVerwerking(); } }) : null]),
      meld,
    ]);
  }

  // ---------- gegevens ----------
  function haal(pad, cacheSleutel) {
    return fetch(API + pad, { credentials: APP ? "omit" : "same-origin", headers: kop() })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.melding || "Fout"); e.status = r.status; throw e; } return j; }); })
      .then(function (j) { if (cacheSleutel) bewaar("cache:" + cacheSleutel, JSON.stringify(j)); return j; })
      .catch(function (e) {
        var c = cacheSleutel && leesJson("cache:" + cacheSleutel);
        if (c && !e.status) { c._offline = true; return c; }
        throw e;
      });
  }
  function stuur(pad, body) {
    var h = kop(); h["Content-Type"] = "application/json";
    return fetch(API + pad, { method: "POST", credentials: APP ? "omit" : "same-origin", headers: h, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, melding: "Er ging iets mis." }; }).then(function (j) { if (!r.ok) throw new Error(j.melding || "Er ging iets mis."); return j; }); });
  }
  function preek(slug) {
    if (staat.preken[slug]) return Promise.resolve(staat.preken[slug]);
    return haal("/preek/" + slug, "preek:" + slug).then(function (j) { staat.preken[slug] = j.preek; return j.preek; });
  }

  // ---------- routering ----------
  function route() {
    var p = APP ? location.hash.replace(/^#\/?/, "") : location.pathname.replace(new RegExp("^" + BASIS + "/?"), "");
    return p.replace(/\/+$/, "").split("?")[0];
  }
  function link(p) { return APP ? "#/" + (p || "") : BASIS + (p ? "/" + p : ""); }
  function ga(p, vervang) {
    if (APP) { location.hash = "/" + (p || ""); return; }
    history[vervang ? "replaceState" : "pushState"]({}, "", link(p));
    toon();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-nav]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    ga(a.getAttribute("data-nav"));
  });
  window.addEventListener(APP ? "hashchange" : "popstate", function () { toon(); });
  function nav(p, tekst, extra) { return el("a", Object.assign({ href: link(p), "data-nav": p }, extra || {}), [tekst]); }

  // In de app: een weg terug naar de atlas (de app-laag stuurt "/" naar de atlas in de app).
  if (APP) {
    var acties = document.querySelector(".kop-acties");
    if (acties) acties.insertBefore(el("a", { klas: "kop-knop", href: "/", tekst: "← Atlas" }), acties.firstChild);
  }

  // ---------- tekstgrootte ----------
  var tekstKnop = document.getElementById("tekstKnop"), tekstMenu = document.getElementById("tekstMenu");
  function zetTekst(n) {
    html.setAttribute("data-tekst", n);
    [].forEach.call(tekstMenu.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tekst") === String(n))); });
    bewaar("tekst", n);
  }
  zetTekst(lees("tekst") || "1");
  tekstKnop.addEventListener("click", function () { var open = tekstMenu.hidden; tekstMenu.hidden = !open; tekstKnop.setAttribute("aria-expanded", String(open)); if (open) tekstMenu.querySelector('[aria-pressed="true"]').focus(); });
  tekstMenu.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) zetTekst(b.getAttribute("data-tekst")); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !tekstMenu.hidden) { tekstMenu.hidden = true; tekstKnop.setAttribute("aria-expanded", "false"); tekstKnop.focus(); } });
  document.addEventListener("click", function (e) { if (!tekstMenu.hidden && !tekstMenu.contains(e.target) && e.target !== tekstKnop && !tekstKnop.contains(e.target)) { tekstMenu.hidden = true; tekstKnop.setAttribute("aria-expanded", "false"); } });

  // ---------- voorlezen (stem van het apparaat, via voorlezen.js) ----------
  // bron: functie die een lijst teksten teruggeeft (alleen inhoud; nooit innerText van een blok met knoppen en labels).
  var spraak = GM.voorlees && GM.voorlees.kan;
  function voorleesKnop(bron) {
    if (!spraak) return null;
    var b = el("button", { type: "button", klas: "knop knop-zacht knop-klein voorleesknop geen-print", "aria-pressed": "false" }, ["▶ Lees voor"]);
    var lezer = null;
    function zet(st) { b.setAttribute("aria-pressed", String(st === "leest")); b.textContent = st === "leest" ? "❚❚ Pauze" : st === "pauze" ? "▶ Verder" : "▶ Lees voor"; }
    b.addEventListener("click", function () {
      if (lezer && lezer.staat === "leest") return lezer.pauze();
      if (lezer && lezer.staat === "pauze") return lezer.verder();
      var delen = bron().filter(function (x) { return x && String(x).trim(); });
      lezer = GM.voorlees.lezer(delen, { staat: zet, klaar: function () { zet("stil"); } });
      if (lezer) lezer.start();
    });
    return b;
  }

  // ---------- hulp ----------
  var GROEPEN = {
    kinderen: { naam: "Kinderen", sub: "Ontdek het verhaal, speel, kleur en bid.", beeld: "ster", label: "Spelen en ontdekken", tekst: "Het verhaal in plaatjes, spelletjes, een kleurplaat en een gebed." },
    tieners: { naam: "Tieners", sub: "Kort, eerlijk en zonder omwegen.", beeld: "kompas", label: "Kort en eerlijk", tekst: "Korte uitleg, echte vragen, een dilemma en een opdracht voor deze week." },
    volwassenen: { naam: "Volwassenen", sub: "De preek in twee minuten, en verder door de week.", beeld: "bijbel", label: "Lezen en doorpraten", tekst: "De kern in twee minuten, met vragen voor jezelf en voor aan tafel." },
    verdieping: { naam: "Verdieping", sub: "Rustig en uitgebreid lezen, met de Schrift erbij.", beeld: "lantaarn", label: "Rustig verder lezen", tekst: "Opbouw van de preek, Schriftverbanden en uitleg. Grote letters, ook om te printen." },
  };
  var DIENST = { ochtend: "Ochtenddienst", middag: "Middagdienst", avond: "Avonddienst", extra: "Dienst" };
  // Diensten op dezelfde dag in de volgorde van de dag: ochtend, middag, avond, overige.
  var DIENSTORDE = { ochtend: 0, middag: 1, avond: 2 };
  function opDienst(a, b) { return (DIENSTORDE[a.dienst] != null ? DIENSTORDE[a.dienst] : 9) - (DIENSTORDE[b.dienst] != null ? DIENSTORDE[b.dienst] : 9); }
  function herkomst(soort, tekst) { return el("span", { klas: "herkomst " + soort, tekst: tekst }); }
  function bijbeltekst(t, heel) {
    if (!t || (!t.tekst && !t.ref)) return null;
    if (!t.tekst) return el("p", { klas: "schrift", tekst: "Lees: " + t.ref });
    var b = el("blockquote", { klas: "bijbeltekst" }, [t.tekst, el("cite", { tekst: t.ref + " (" + (t.vertaling || "HSV") + ")" })]);
    // Eén vers uit het gedeelte staat centraal (bijvoorbeeld de vraag waar de preek om draait).
    if (!t.nadruk || !t.nadruk.tekst) return b;
    var vers = String(t.nadruk.ref || "").split(":")[1] || "";
    var kv = el("p", { klas: "kernvers" }, [el("span", { klas: "kernvers-label", tekst: "Centraal" + (vers ? " (vers " + vers + ")" : "") }), " ", el("q", { tekst: t.nadruk.tekst.replace(/^en zei tegen Hem: /, "") })]);
    // Een lange Schriftlezing (bijvoorbeeld Jesaja 40:1-11): eerst het centrale vers, het hele gedeelte klapt uit.
    // Bij Verdieping (heel) staat alles open.
    if (!heel && t.tekst.length > 700) return el("div", { klas: "kerntekst-groep lang" }, [kv, el("details", { klas: "vraag uitklap" }, [el("summary", { tekst: "Lees het hele gedeelte: " + t.ref }), el("div", { klas: "antwoord" }, [b])])]);
    return el("div", { klas: "kerntekst-groep" }, [b, kv]);
  }
  function lijst(items, tag) { var l = el(tag || "ul"); (items || []).forEach(function (t) { l.appendChild(el("li", { tekst: t })); }); return l; }
  /** Een uitklapbaar onderdeel (dicht bij het openen van de pagina). */
  function uitklap(titel, kinderen) { return el("details", { klas: "vraag uitklap" }, [el("summary", { tekst: titel }), el("div", { klas: "antwoord" }, kinderen)]); }
  function blok(titel, kinderen, klas, label) { return el("section", { klas: "blok " + (klas || "") }, [label || null, titel ? el("h2", { tekst: titel }) : null].concat(kinderen)); }
  function leeg(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function titel(t) { document.title = (t ? t + " — " : "") + "Reis met ons mee · Bijbelreis " + (staat.start ? staat.start.kerk.naam : ""); }
  function verantwoording(p) {
    var i = p.inhoud || {}, m = i.meta || {};
    var t = [];
    if (m.opmerking) t.push(m.opmerking);
    t.push("De Bijbel is leidend; de preek is het vertrekpunt. Bijbelteksten zijn letterlijk uit de Herziene Statenvertaling. ‘Uit de preek’ staat alleen bij wat de predikant heeft gezegd. De samenvatting en de uitwerking per leeftijd zijn " + (/ai|extern/i.test(m.gegenereerd_door || "") ? "opgesteld met hulp van AI en " : "") + "gecontroleerd door de redactie vóór publicatie; het zijn geen uitspraken van de predikant.");
    return el("div", { klas: "verantwoording" }, t.map(function (x) { return el("p", { tekst: x }); }));
  }

  /** De preken van ‘deze week’: de laatste zondag tot en met vandaag met zichtbare preken (anders de nieuwste). */
  function dezeWeek() {
    var wb = weekNu();
    return wb.hoofd.length ? wb.hoofd : wb.vorige;
  }
  /** Het beeld van de week (weekbeeld.js): kerkelijke week, preek van deze week, modus van vandaag. */
  function weekNu() { return GM.weekbeeld((staat.start && staat.start.preken) || [], { eigen: (staat.start && staat.start.periodes) || [] }); }
  function periodeNu(datum) { return K.periodeOp(datum || K.vandaag(), (staat.start && staat.start.periodes) || []) || { sleutel: "trinitatis", naam: "", thema: "groen", uitleg: "" }; }
  function adventWeek(datum) {
    var y = K.jaarVan(datum), a1 = K.advent1(y);
    if (datum < a1) return 0;
    var n = Math.floor((Date.parse(datum) - Date.parse(a1)) / (7 * 86400000)) + 1;
    return Math.min(n, 4);
  }

  // ---------- navigatie ----------
  var ONDERDELEN = [["", "Start"], ["kinderen", "Kinderen"], ["tieners", "Tieners"], ["volwassenen", "Volwassenen"], ["verdieping", "Verdieping"], ["woensdag", "Even stilstaan"], ["reis", "De reis"], ["kleurplaat", "Kleurplaat"], ["prikbord", "Prikbord"]];
  var menuKnop = document.getElementById("menuKnop"), menuPaneel = document.getElementById("menuPaneel");
  function sluitMenu(focus) {
    if (!menuPaneel || menuPaneel.hidden) return;
    menuPaneel.hidden = true; menuKnop.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("menu-open");
    if (focus) menuKnop.focus();
  }
  if (menuKnop && menuPaneel) {
    menuKnop.addEventListener("click", function () {
      if (!menuPaneel.hidden) return sluitMenu(false);
      menuPaneel.hidden = false; menuKnop.setAttribute("aria-expanded", "true"); document.documentElement.classList.add("menu-open");
      var eerste = menuPaneel.querySelector('[aria-current="page"]') || menuPaneel.querySelector("a"); if (eerste) eerste.focus();
    });
    menuPaneel.addEventListener("click", function (e) { if (e.target.closest("a") || e.target === menuPaneel) sluitMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") sluitMenu(true); });
    window.addEventListener("resize", function () { if (window.innerWidth > 760) sluitMenu(false); });
  }
  function tekenNav(huidig) {
    var n = document.getElementById("nav");
    leeg(n);
    var actief = function (x) { return huidig === x || (x && huidig.indexOf(x + "/") === 0); };
    var zichtbaar = ONDERDELEN.filter(function (x) { return !(x[0] === "prikbord" && staat.start && !staat.start.kerk.prikbord_open && !staat.start.kerk.inzenden_open); });
    zichtbaar.forEach(function (x) {
      var a = nav(x[0], x[1]);
      if (actief(x[0])) a.setAttribute("aria-current", "page");
      n.appendChild(a);
    });
    // Mobiel menu: de vier groepen als tegels, daarna de rest als lijst. Alles in één oogopslag, niets buiten beeld.
    if (!menuPaneel) return;
    leeg(menuPaneel); sluitMenu(false); menuKnop.hidden = false;
    var slug = (huidig.split("/")[1]) || "";
    var binnen = el("div", { klas: "wrap" });
    binnen.appendChild(el("p", { klas: "menu-kop", tekst: "De preek van deze week" }));
    var tegels = el("div", { klas: "menu-groepen" });
    Object.keys(GROEPEN).forEach(function (g) {
      var doel = g + (slug && /^(kinderen|tieners|volwassenen|verdieping|preek)\//.test(huidig) ? "/" + slug : "");
      var med = el("span", { klas: "menu-beeld", "aria-hidden": "true" }); med.innerHTML = GM.teken.motief(GROEPEN[g].beeld, "kleur");
      var a = el("a", { href: link(doel), "data-nav": doel, "data-groep": g }, [med, el("span", { tekst: GROEPEN[g].naam })]);
      if (actief(g)) a.setAttribute("aria-current", "page");
      tegels.appendChild(a);
    });
    binnen.appendChild(tegels);
    binnen.appendChild(el("p", { klas: "menu-kop", tekst: "Samen verder" }));
    var lijstje = el("ul", { klas: "menu-lijst" });
    zichtbaar.forEach(function (x) {
      if (GROEPEN[x[0]]) return;
      var a = nav(x[0], x[1]);
      if (actief(x[0])) a.setAttribute("aria-current", "page");
      lijstje.appendChild(el("li", {}, [a]));
    });
    binnen.appendChild(lijstje);
    menuPaneel.appendChild(binnen);
  }

  // ---------- start ----------
  function laadStart() {
    return haal("/start", "start").then(function (j) {
      // In de iOS-app alleen lezen: geen kleurplaten insturen, geen prikbord en geen AI-kleurplaat. Zo verstuurt de app
      // geen gegevens van gebruikers (privacylabel ‘Geen gegevens verzameld’); dit kan op de website.
      if (APP && j.kerk) { j.kerk.inzenden_open = false; j.kerk.prikbord_open = false; j.kerk.ai_kleurplaat = false; }
      // Alleen echte, gepubliceerde diensten in de navigatie, ook uit een oudere cache van een beheerder.
      if (j.preken) j.preken = j.preken.filter(function (p) { return p.openbaar !== false && !p.test; });
      staat.start = j;
      document.getElementById("kerkNaam").textContent = j.kerk.naam + " " + j.kerk.plaats;
      var balk = document.getElementById("voorbeeldbalk");
      if (j.voorbeeld) {
        balk.hidden = false; leeg(balk);
        if (j.beheerder) {
          balk.appendChild(document.createTextNode(j.openbaar ? "Je bent ingelogd als beheerder. Je ziet hier dezelfde diensten als bezoekers; concepten en testpreken open je via het beheer. " : "Voorvertoning: deze omgeving is nog niet openbaar. Alleen jij (beheerder) ziet dit. "));
          if (!APP) balk.appendChild(el("a", { href: BASIS + "/beheer", tekst: "Naar het beheer" }));
        } else {
          balk.appendChild(document.createTextNode("Voorvertoning met code: je ziet dezelfde diensten als bezoekers; een concept open je via een directe link. "));
          balk.appendChild(el("a", { href: link("over"), "data-nav": "over", tekst: "Code beheren" }));
        }
      }
      if (j._offline) { balk.hidden = false; balk.textContent = "Je bent offline. Je ziet wat eerder is geladen."; }
      return j;
    });
  }

  function thema(datum) {
    var per = periodeNu(datum);
    html.setAttribute("data-periode", per.thema || "groen");
    var tc = getComputedStyle(html).getPropertyValue("--diep").trim();
    var m = document.querySelector('meta[name="theme-color"]');
    if (m && tc) m.setAttribute("content", tc);
    return per;
  }

  function woensdagBand(p, vandaag) {
    var wsDatum = K.plus(p.datum, 3), dag = new Date(Date.parse(wsDatum));
    var s = el("section", { klas: "sectie" + (vandaag ? " woensdag-vandaag" : ""), style: vandaag ? "" : "padding-top:0" }, [el("div", { klas: "wrap" })]);
    s.firstChild.appendChild(el("div", { klas: "woensdag-band" }, [
      el("div", { klas: "wb-dag", "aria-hidden": "true" }, [el("span", {}, [el("small", { tekst: "woensdag" }), el("b", { tekst: String(dag.getUTCDate()) })])]),
      el("div", {}, [el("span", { klas: "boventitel", tekst: vandaag ? "Vandaag" : "Midden in de week" }), el("h3", { tekst: "Even stilstaan" }), el("p", { tekst: "Een korte terugblik op de preek van zondag: één tekst, één vraag, één stap. Voor jezelf of samen aan tafel." })]),
      el("div", { klas: "held-knoppen" }, [el("a", { klas: "knop", href: link("woensdag"), "data-nav": "woensdag", tekst: "Even stilstaan" }), el("a", { klas: "knop knop-zacht", href: API + "/even-stilstaan.ics", download: "even-stilstaan.ics", tekst: "Elke week een herinnering" })]),
    ]));
    return s;
  }

  function heldBeeld(per, week) {
    var woorden = per.sleutel === "advent" ? ["weg", "stad", "sterren", "maan"] : per.sleutel === "kerst" ? ["kribbe", "ster", "sterren"] : per.sleutel === "pasen" || per.sleutel === "hemelvaart" ? ["zon", "weg", "bloemen", "vogels"] : per.sleutel === "pinksteren" ? ["duif", "kerk", "zon"] : per.sleutel === "lijdenstijd" || per.sleutel === "goede-vrijdag" ? ["weg", "stad", "maan"] : ["boom", "weg", "zon", "vogels"];
    var d = el("div", { klas: "held-beeld", "aria-hidden": "true" });
    // Het getekende landschap per periode (heldbeeld.js); de tekenset blijft de terugval.
    var mnd = +K.vandaag().slice(5, 7), sl = per.sleutel === "gewoon" && (mnd === 12 || mnd <= 2) ? "winter" : per.sleutel;
    d.innerHTML = GM.heldbeeld ? GM.heldbeeld(sl, week) : GM.teken.svg(GM.teken.scene({ woorden: woorden, breedte: 800, hoogte: 600, modus: "kleur", kaarsen: week, verte: per.sleutel === "advent" || per.sleutel === "lijdenstijd", horizon: 0.58 }), 800, 600, "kleur");
    var sv = d.querySelector("svg"); if (sv) sv.setAttribute("preserveAspectRatio", "xMidYMid slice");
    return d;
  }

  function sterrenVeld() {
    var s = el("div", { klas: "held-sterren", "aria-hidden": "true" });
    for (var i = 0; i < 40; i++) { var x = el("i"); x.style.left = ((i * 73) % 100) + "%"; x.style.top = ((i * 37) % 70) + "%"; x.style.animationDelay = (i % 7) * 0.8 + "s"; s.appendChild(x); }
    return s;
  }

  function home() {
    titel("");
    // De startpagina beweegt mee met de week (weekbeeld.js): kerkelijke week, preek van deze week en de dag van vandaag.
    var wb = weekNu();
    var week = wb.hoofd.length ? wb.hoofd : wb.vorige;
    var per = thema(wb.vandaag);
    var aw = per.sleutel === "advent" ? adventWeek(wb.vandaag) : 0;
    var f = document.createDocumentFragment();
    var wsPreek = wb.woensdagZichtbaar ? wb.woensdag : null;
    var preekLink = function (p, tekst, klas) { return el("a", { klas: klas, href: link("preek/" + p.slug), "data-nav": "preek/" + p.slug, tekst: tekst }); };

    var held = el("section", { klas: "held" }, [sterrenVeld()]);
    var binnen = el("div", { klas: "wrap held-binnen" });
    var chip = wb.weekNaam + (per.naam && wb.weekNaam.toLowerCase().indexOf(per.naam.toLowerCase().replace(/^na /, "")) < 0 ? " · " + per.naam : "");
    // ‘Nu’: wat er deze week (of vandaag, of morgen) te ontdekken is. Alleen gepubliceerde preken.
    var nu = null;
    var regel = function (p, metDienst) { return el("li", {}, [el("a", { href: link("preek/" + p.slug), "data-nav": "preek/" + p.slug }, [metDienst ? el("span", { klas: "nu-dienst", tekst: DIENST[p.dienst] || "Dienst" }) : null, el("b", { tekst: p.titel }), el("span", { klas: "nu-schrift", tekst: p.schrift })])]); };
    var nuBlok = function (label, lijst) { var meer = lijst.length > 1 || (lijst[0] && lijst[0].dienst !== "ochtend"); return el("div", { klas: "held-nu" }, [el("span", { klas: "held-nu-label", tekst: label }), el("ul", {}, lijst.map(function (p) { return regel(p, meer); }))]); };
    var knoppen = [];
    if (wb.modus === "zaterdag") {
      nu = nuBlok("Morgen: " + wb.morgenTitel, wb.morgen);
      knoppen.push(preekLink(wb.morgen[0], "Bereid je voor op zondag", "knop knop-licht"));
      if (wb.knop) knoppen.push(preekLink({ slug: wb.knop.slug }, wb.knop.tekst, "knop knop-rand"));
    } else if (wb.modus === "woensdag") {
      nu = el("div", { klas: "held-nu" }, [el("span", { klas: "held-nu-label", tekst: "Vandaag: Even stilstaan" }), el("p", { klas: "held-nu-tekst", tekst: "Midden in de week terug naar de preek van zondag: één tekst, één vraag, één stap." }), el("ul", {}, [regel(wsPreek, wb.hoofd.length > 1)])]);
      knoppen.push(el("a", { klas: "knop knop-licht", href: link("woensdag"), "data-nav": "woensdag", tekst: "Even stilstaan" }));
      if (wb.knop) knoppen.push(preekLink({ slug: wb.knop.slug }, wb.knop.tekst, "knop knop-rand"));
    } else if (week.length) {
      var bijzonder = K.dagen(K.jaarVan(wb.vandaag)).filter(function (d) { return d.datum === wb.vandaag; })[0];
      var label = wb.modus === "vandaag" ? (wb.weekdag !== 0 && bijzonder ? "Vandaag: " + bijzonder.naam : "Vandaag in de kerk") : wb.modus === "week" ? "De preek van deze week" : "De laatste preek · " + K.lang(week[0].datum, true);
      // Eén centrale preek en één weekthema (besluit Martijn 01-12-2026). Een tweede preek blijft bereikbaar, kleiner.
      nu = nuBlok(label, week.slice(0, 1));
      if (week.length > 1) nu.appendChild(el("p", { klas: "held-nu-ook" }, [wb.modus === "vandaag" ? "Ook vandaag: " : "Ook deze zondag: "].concat(week.slice(1).map(function (p, i) { return el("span", {}, [i ? ", " : "", preekLink(p, (DIENST[p.dienst] || "Dienst").toLowerCase() + ", " + p.titel, "")]); }))));
      knoppen.push(preekLink({ slug: wb.knop.slug }, wb.knop.tekst, "knop knop-licht"));
      knoppen.push(el("a", { klas: "knop knop-rand", href: link("reis"), "data-nav": "reis", tekst: "Bekijk de reis" }));
    } else {
      knoppen.push(el("a", { klas: "knop knop-licht", href: link("reis"), "data-nav": "reis", tekst: "Bekijk de reis" }));
    }
    var links = el("div", {}, [
      el("span", { klas: "periode-chip" }, [el("b"), chip]),
      el("p", { klas: "held-week", tekst: wb.bereik }),
      el("h1", {}, ["Reis met ", el("em", { tekst: "ons" }), " mee"]),
      nu || el("p", { klas: "ondertitel", tekst: "Samen ontdekken wat God ons door Zijn Woord leert. Op zondag, thuis en onderweg." }),
      el("div", { klas: "held-knoppen" }, knoppen),
    ]);
    var heldVak = heldBeeld(per, aw || 1);
    if (aw) {
      var rij = el("span", { klas: "kaarsrij", "aria-hidden": "true" });
      for (var i = 1; i <= 4; i++) rij.appendChild(el("span", { klas: i <= aw ? "aan" : "" }));
      heldVak.appendChild(el("div", { klas: "held-kaarsen" }, [rij, el("span", { tekst: aw === 4 ? "Vierde advent: bijna Kerst" : ["", "Eerste", "Tweede", "Derde"][aw] + " kaars van advent" })]));
      heldVak.removeAttribute("aria-hidden");
      heldVak.setAttribute("role", "img"); heldVak.setAttribute("aria-label", "Avondlandschap met een weg naar de stad in het licht. " + aw + " van de vier adventskaarsen branden.");
    }
    binnen.appendChild(links); binnen.appendChild(heldVak); held.appendChild(binnen); f.appendChild(held);
    // Een eigen headerafbeelding bij de preek van deze week (inhoud.held): pas tonen als hij helemaal binnen is, over
    // het getekende landschap heen. De adventskaarsen blijven erop staan. Lukt het laden niet, dan blijft het landschap.
    if (week[0]) preek(week[0].slug).then(function (v) {
      var h = v && v.inhoud && v.inhoud.held;
      if (!h || !h.beeld_id || !GM.platen) return;
      return GM.platen.laad({ id: h.beeld_id, varianten: (v.beelden || {})[h.beeld_id], alt: "", nodig: Math.round((heldVak.clientWidth || 560) * Math.min(2, window.devicePixelRatio || 1)), adres: beeld, app: APP }).then(function (r) {
        if (!heldVak.isConnected) { URL.revokeObjectURL(r.url); return; }
        r.img.className = "held-foto"; r.img.alt = "";
        heldVak.insertBefore(r.img, heldVak.firstChild);
        heldVak.classList.add("met-foto");
        heldVak.removeAttribute("aria-hidden");
        heldVak.setAttribute("role", "img");
        heldVak.setAttribute("aria-label", (h.alt || "Illustratie bij de preek van deze week.") + (aw ? " " + aw + " van de vier adventskaarsen branden." : ""));
      });
    }).catch(function () {});

    // Woensdag: ‘Even stilstaan’ direct onder de held (alleen als het woensdagmoment er al staat).
    if (wsPreek && wb.modus === "woensdag") f.appendChild(woensdagBand(wsPreek, true));

    // De preek(en) van deze week, of de laatste preek als er deze week nog niets is. Geen lege sectie.
    var lijstPreken = wb.deze.length ? wb.deze : wb.vorige;
    var zondag = el("section", { klas: "sectie", "aria-labelledby": "kopZondag" }, [el("div", { klas: "wrap" })]);
    var zw = zondag.firstChild;
    var kopTekst = !wb.deze.length ? (lijstPreken.length > 1 ? "De laatste preken" : "De laatste preek") : wb.vandaagDienst && wb.deze.length === wb.hoofd.length ? (lijstPreken.length > 1 ? "De preken van vandaag" : "De preek van vandaag") : lijstPreken.length > 1 ? "De preken van deze week" : "De preek van deze week";
    zw.appendChild(el("div", { klas: "sectie-kop" }, [el("div", {}, [el("span", { klas: "boventitel", tekst: lijstPreken[0] ? K.lang(lijstPreken[0].datum, true) : "" }), el("h2", { id: "kopZondag", tekst: kopTekst })]), el("p", { tekst: per.uitleg || "" })]));
    var pk = el("div", { klas: "preken" });
    lijstPreken.forEach(function (p) {
      var kaart = el("article", { klas: "preekkaart" }, [
        el("div", { klas: "preek-meta" }, [el("span", { tekst: DIENST[p.dienst] || "Dienst" }), el("span", { tekst: K.zondagNaam(p.datum) }), p.status ? el("span", { tekst: "Status: " + p.status + (p.openbaar ? "" : " (niet openbaar)") }) : null]),
        el("h3", {}, [el("a", { href: link("preek/" + p.slug), "data-nav": "preek/" + p.slug, style: "color:inherit;text-decoration:none", tekst: p.titel })]),
        el("p", { klas: "schrift", tekst: p.schrift }),
        p.kort ? el("p", { tekst: p.kort }) : null,
      ]);
      var knoppen = el("div", { klas: "groepsknoppen" });
      Object.keys(GROEPEN).forEach(function (g) { knoppen.appendChild(el("a", { klas: "chip", href: link(g + "/" + p.slug), "data-nav": g + "/" + p.slug, tekst: GROEPEN[g].naam })); });
      kaart.appendChild(knoppen);
      pk.appendChild(kaart);
      // kerntekst laden
      // Is de kerntekst een lange Schriftlezing (bijvoorbeeld Jesaja 40:1-11), dan op de startkaart alleen het centrale
      // vers; het hele gedeelte staat op de preekpagina en bij Verdieping.
      preek(p.slug).then(function (v) {
        var t = v.inhoud.kerntekst;
        if (t && t.tekst && t.tekst.length > 700 && t.nadruk && t.nadruk.tekst) t = { ref: t.nadruk.ref, tekst: t.nadruk.tekst, vertaling: t.nadruk.vertaling || t.vertaling };
        var b = bijbeltekst(t); if (b) kaart.insertBefore(b, knoppen);
      }).catch(function () {});
    });
    zw.appendChild(pk);
    // Terugblik op de vorige zondag: alleen als de uitwerking van deze week er een korte terugblik voor heeft.
    if (wb.terugblik && wb.hoofd.length) preek(wb.hoofd[0].slug).then(function (v) {
      var t = v && v.inhoud && v.inhoud.terugblik, vg = wb.terugblik;
      if (!t || !zondag.isConnected) return;
      zw.appendChild(el("aside", { klas: "terugblik", "aria-label": "Terugblik op de vorige preek" }, [
        el("span", { klas: "boventitel", tekst: "Terugblik · " + GM.weekbeeld.zondagTitel(vg.datum) }),
        el("h3", {}, [preekLink(vg, vg.titel)]),
        el("p", { tekst: t }),
        el("p", { klas: "klein" }, [preekLink(vg, "Lees de preek van " + K.lang(vg.datum, true) + " →")]),
      ]));
    }).catch(function () {});
    if (lijstPreken.length) f.appendChild(zondag);

    // Vier ingangen als reisroute: vier haltes langs één weg, in de sfeer van het hoofdbeeld.
    var ing = el("section", { klas: "route", "aria-labelledby": "kopIngang" });
    var rw = el("div", { klas: "wrap" });
    rw.appendChild(el("div", { klas: "route-kop" }, [el("span", { klas: "boventitel", tekst: "Voor iedereen, op je eigen niveau" }), el("h2", { id: "kopIngang", tekst: "Kies hoe je meereist" }), el("p", { tekst: "Dezelfde preek, vier manieren om hem te ontdekken. Je hebt geen account nodig." })]));
    var weg = el("ol", { klas: "route-weg" });
    weg.innerHTML = '<svg class="route-lijn" viewBox="0 0 1000 220" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 160 C 120 160, 140 60, 250 70 S 400 170, 500 150 S 650 50, 750 70 S 900 170, 1010 120" /></svg>';
    Object.keys(GROEPEN).forEach(function (g, n) {
      var G = GROEPEN[g], doel = g + (week[0] ? "/" + week[0].slug : "");
      var med = el("span", { klas: "route-medaillon", "aria-hidden": "true" }); med.innerHTML = GM.teken.motief(G.beeld, "kleur");
      weg.appendChild(el("li", { klas: "route-stop", "data-groep": g, style: "--i:" + n }, [el("a", { href: link(doel), "data-nav": doel }, [
        med,
        el("span", { klas: "route-nr", tekst: G.label }),
        el("span", { klas: "route-naam", tekst: G.naam }),
        el("span", { klas: "route-tekst", tekst: G.tekst }),
        el("span", { klas: "route-ga", tekst: "Reis mee →" }),
      ])]));
    });
    rw.appendChild(weg);
    ing.appendChild(sterrenVeld());
    ing.appendChild(rw);
    f.appendChild(ing);

    // Woensdag (na woensdag nog de rest van de week; alleen als het woensdagmoment gepubliceerd en zichtbaar is)
    if (wsPreek && wb.modus !== "woensdag") f.appendChild(woensdagBand(wsPreek, false));

    // Reis-voorproef
    var rs = el("section", { klas: "sectie", style: "padding-top:0" }, [el("div", { klas: "wrap" }, [el("div", { klas: "sectie-kop" }, [el("div", {}, [el("span", { klas: "boventitel", tekst: "Door het kerkelijk jaar" }), el("h2", { tekst: "Onze reis" })]), el("a", { href: link("reis"), "data-nav": "reis", tekst: "Bekijk de hele reis →" })])])]);
    rs.firstChild.appendChild(jaarPadKlein());
    f.appendChild(rs);

    // Kleurplaat en prikbord
    var kp = el("section", { klas: "sectie", style: "padding-top:0" }, [el("div", { klas: "wrap" })]);
    var twee = el("div", { klas: "tweeluik" });
    var kb = el("div", { klas: "tegel-beeld", "aria-hidden": "true" }); kb.innerHTML = GM.teken.svg(GM.teken.scene({ woorden: ["licht", "kerk", "familie", "sterren"], breedte: 800, hoogte: 450, modus: "lijn" }), 800, 450, "lijn");
    twee.appendChild(el("a", { klas: "tegel", href: link("kleurplaat"), "data-nav": "kleurplaat" }, [kb, el("div", { klas: "tegel-tekst" }, [el("h3", { tekst: "Kleurplaat bij de preek" }), el("p", { tekst: "Kies een kleurplaat of maak er zelf een, en print hem." })])]));
    if (staat.start.kerk.prikbord_open || staat.start.kerk.inzenden_open) {
      var pb = el("div", { klas: "tegel-beeld prikbord-tegel", "aria-hidden": "true" });
      [["regenboog", "ark", "duif"], ["kaarsen", "sterren"], ["familie", "huis", "zon"]].forEach(function (w, n) {
        var lijst = el("span", { klas: "mini-lijst", style: "--d:" + [-4, 3, -2][n] + "deg" });
        lijst.innerHTML = GM.teken.svg(GM.teken.scene({ woorden: w, breedte: 300, hoogte: 400, modus: "kleur", kaarsen: 2 }), 300, 400, "kleur");
        pb.appendChild(lijst);
      });
      twee.appendChild(el("a", { klas: "tegel", href: link("prikbord"), "data-nav": "prikbord" }, [pb, el("div", { klas: "tegel-tekst" }, [el("h3", { tekst: "Het prikbord" }), el("p", { tekst: staat.start.kerk.prikbord_open ? "Bekijk de ingekleurde platen van de gemeente, of stuur je eigen tekening in." : "Stuur je ingekleurde plaat in. Het prikbord gaat binnenkort open." })])]));
    }
    kp.firstChild.appendChild(twee);
    f.appendChild(kp);

    // Vaste preekschrijfkaarten (om te printen; niet in de app)
    if (!APP) {
      var kv = el("div", { klas: "tegel-beeld kaarten-tegel", "aria-hidden": "true" }, ["4-8-jaar-1-luisterkampioen", "9-13-jaar-1-preeknotities", "4-8-jaar-3-ik-doe-mee"].map(function (b, n) {
        return el("img", { src: KAARTEN_PAD + b + ".webp", alt: "", width: "480", height: "679", decoding: "async", style: "--d:" + [-6, 0, 6][n] + "deg" });
      }));
      f.appendChild(el("section", { klas: "sectie", style: "padding-top:0" }, [el("div", { klas: "wrap" }, [
        el("a", { klas: "tegel tegel-breed", href: link("preekschrijfkaarten"), "data-nav": "preekschrijfkaarten" }, [kv, el("div", { klas: "tegel-tekst" }, [
          el("span", { klas: "boventitel", tekst: "Om te printen" }),
          el("h3", { tekst: "Preekschrijfkaarten voor elke zondag" }),
          el("p", { tekst: "Zes kaarten om mee te luisteren in de kerk: drie voor 4–8 jaar en drie voor 9–13 jaar." }),
        ])]),
      ])]));
    }
    return f;
  }

  // ---------- kerkelijk jaar: pad ----------
  var KLEUR = { paars: "#8b6bb8", wit: "#f4ead0", groen: "#7d9a5b", rood: "#c4574a", zwart: "#6c6672" };
  function jaarPad(volledig, staand, venster) {
    var vandaag = K.vandaag(), y = K.jaarVan(vandaag);
    var eigen = staat.start.periodes || [];
    var zondagen = K.zondagen(y, eigen);
    var preken = staat.start.preken || [];
    var n = zondagen.length, W, H, pts;
    if (venster) {
      // Telefoon, startpagina: alleen de komende weken rond vandaag, groot genoeg om te lezen.
      var nuI = 0; zondagen.forEach(function (z, i) { if (z.datum <= vandaag) nuI = i; });
      var van = Math.max(0, Math.min(nuI - 1, n - 12)), tot = Math.min(n, van + 12);
      W = 420; H = 230; var st = (W - 100) / (tot - van - 1);
      pts = zondagen.slice(van, tot).map(function (z, j) { var i = van + j; return { x: 54 + j * st, y: H / 2 + Math.sin(i / 3.2) * (H * 0.2), z: z }; });
    } else if (staand) {
      // Telefoon: de weg loopt van boven naar beneden; namen rechts, ‘Hier zijn we’ links. Niets valt buiten beeld.
      W = 360; var stapY = 24; H = 60 + (n - 1) * stapY + 40;
      pts = zondagen.map(function (z, i) { return { x: 150 + Math.sin(i / 3.2) * 34, y: 40 + i * stapY, z: z }; });
    } else {
      W = volledig ? 1400 : 1100; H = volledig ? 380 : 210;
      var stap = (W - 130) / (n - 1);
      pts = zondagen.map(function (z, i) { return { x: 70 + i * stap, y: H / 2 + Math.sin(i / 3.2) * (H * 0.22), z: z }; });
    }
    var s = '<svg viewBox="0 0 ' + W + " " + H + '" role="group" aria-label="De reis door het kerkelijk jaar ' + y + "–" + (y + 1) + '">';
    // pad per periode
    for (var i = 0; i < pts.length - 1; i++) {
      var per = K.periodeOp(pts[i].z.datum, eigen);
      var k = KLEUR[(per && per.kleur) || "groen"] || KLEUR.groen;
      var voorbij = pts[i + 1].z.datum <= vandaag;
      s += '<path d="M' + pts[i].x.toFixed(1) + " " + pts[i].y.toFixed(1) + " L" + pts[i + 1].x.toFixed(1) + " " + pts[i + 1].y.toFixed(1) + '" stroke="' + k + '" stroke-width="' + (volledig ? 7 : 6) + '" stroke-linecap="round" opacity="' + (voorbij ? 1 : 0.45) + '"' + (voorbij ? "" : ' stroke-dasharray="2 10"') + "/>";
    }
    // periodenamen
    var gezien = {}, laatste = [-999, -999, -999], laatsteY = -999;
    pts.forEach(function (p) {
      var per = K.periodeOp(p.z.datum, eigen);
      if (!per || !per.naam || gezien[per.naam]) return;
      gezien[per.naam] = 1;
      if (per.sleutel === "goede-vrijdag" || per.sleutel === "eeuwigheid") return;
      if (staand) {
        var ly = Math.max(p.y + 6, laatsteY + 22); laatsteY = ly;
        s += '<text x="222" y="' + ly.toFixed(0) + '" fill="rgba(255,250,235,.9)" font-family="Instrument Serif, Georgia, serif" font-size="19">' + per.naam + "</text>";
        return;
      }
      // Drie regels (boven, onder, verder onder): elk label op de eerste regel waar het niet botst.
      var breedte = per.naam.length * (volledig ? 10 : 8.5) + 16, rij = 0;
      while (rij < 2 && p.x - laatste[rij] < breedte) rij++;
      laatste[rij] = p.x;
      var ty = rij === 0 ? p.y - (volledig ? 30 : 24) : p.y + (volledig ? 48 : 38) + (rij === 2 ? (volledig ? 26 : 22) : 0);
      s += '<text x="' + p.x.toFixed(0) + '" y="' + ty.toFixed(0) + '"' + (p.x > W - 90 ? ' text-anchor="end"' : "") + ' fill="rgba(255,250,235,.88)" font-family="Instrument Serif, Georgia, serif" font-size="' + (volledig ? 22 : 18) + '">' + per.naam + "</text>";
    });
    // Telefoon: maandnamen links als houvast.
    if (staand) {
      var MND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"], vorige = "";
      pts.forEach(function (p) { var m = p.z.datum.slice(5, 7); if (m !== vorige) { vorige = m; if (p.z.datum <= vandaag && K.plus(p.z.datum, 7) > vandaag) return; s += '<text x="18" y="' + (p.y + 4).toFixed(0) + '" fill="rgba(255,250,235,.5)" font-size="12" font-family="Geist, system-ui, sans-serif">' + MND[+m - 1] + "</text>"; } });
    }
    // preken op de weg
    pts.forEach(function (p) {
      var hier = preken.filter(function (x) { return x.datum === p.z.datum; });
      var nu = p.z.datum <= vandaag && K.plus(p.z.datum, 7) > vandaag;
      var r = staand ? 10 : volledig ? 12 : 10;
      if (hier.length) {
        hier.forEach(function (pr, j) {
          var dx = hier.length > 1 ? (j ? 9 : -9) : 0;
          var href = link("preek/" + pr.slug);
          s += '<a href="' + href + '" data-nav="preek/' + pr.slug + '" class="preekstip"><title>' + K.lang(pr.datum) + " · " + (DIENST[pr.dienst] || "") + ": " + esc(pr.titel) + '</title><circle cx="' + (p.x + dx).toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + r + '" fill="#d4a94b" stroke="#fff7e0" stroke-width="2.5"/></a>';
        });
      } else s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (p.z.datum.slice(5) === "12-25" ? 6 : 3.5) + '" fill="rgba(255,250,235,.7)"/>';
      if (nu) {
        s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (volledig || staand ? 20 : 18) + '" fill="none" stroke="#fff7e0" stroke-width="2" stroke-dasharray="4 5"/>';
        if (staand) s += '<text x="' + (p.x - 30).toFixed(0) + '" y="' + (p.y + 5).toFixed(0) + '" fill="#fff7e0" text-anchor="end" font-size="14" font-family="Geist, system-ui, sans-serif">Hier zijn we</text>';
        else s += '<text x="' + p.x.toFixed(0) + '" y="' + (p.y + (volledig ? 44 : 36)).toFixed(0) + '" fill="#fff7e0" text-anchor="middle" font-size="' + (volledig ? 16 : 14) + '" font-family="Geist, system-ui, sans-serif">Hier zijn we</text>';
      }
    });
    // Kerst
    var kerst = pts.filter(function (p) { return p.z.datum >= (y + "-12-25"); })[0];
    if (kerst) s += '<path d="' + "M" + (kerst.x - 1) + " " + (kerst.y - 16) + ' l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#f4ead0" opacity=".9"><title>Kerst</title></path>';
    return s + "</svg>";
  }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function jaarPadKlein() {
    var smal = window.matchMedia && window.matchMedia("(max-width: 640px)").matches;
    var d = el("div", { klas: "reispad" + (smal ? " venster" : "") });
    d.innerHTML = jaarPad(false, false, smal);
    d.appendChild(el("div", { klas: "reispad-legenda" }, [el("span", { style: "--k:#d4a94b", tekst: "Preek (tik om te openen)" }), el("span", { style: "--k:#8b6bb8", tekst: "Advent en lijdenstijd" }), el("span", { style: "--k:#f4ead0", tekst: "Kerst en Pasen" }), el("span", { style: "--k:#7d9a5b", tekst: "Gewone tijd" }), el("span", { style: "--k:#c4574a", tekst: "Pinksteren" })]));
    return d;
  }

  // ---------- preek-overzicht ----------
  function kopVoor(p, groep, extra) {
    var G = GROEPEN[groep];
    var k = el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [
      el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · ", G ? G.naam : "Preek"]),
      el("h1", { tekst: G ? G.naam : p.titel }),
      el("p", { tekst: (G ? p.titel + " · " : "") + p.schrift + " · " + K.lang(p.datum) + " (" + (DIENST[p.dienst] || "dienst").toLowerCase() + ")" }),
    ])]);
    var zelfde = (staat.start.preken || []).filter(function (x) { return x.datum === p.datum; }).sort(opDienst);
    if (zelfde.length > 1 || groep) {
      var keuze = el("div", { klas: "preekkeuze" });
      if (zelfde.length > 1) zelfde.forEach(function (x) { keuze.appendChild(nav((groep ? groep : "preek") + "/" + x.slug, (DIENST[x.dienst] || "") + ": " + x.titel, { "aria-current": x.slug === p.slug ? "true" : "false" })); });
      if (groep) Object.keys(GROEPEN).forEach(function (g) { if (g !== groep) keuze.appendChild(nav(g + "/" + p.slug, GROEPEN[g].naam)); });
      k.firstChild.appendChild(keuze);
    }
    if (extra) k.firstChild.appendChild(extra);
    // Eigen tafereel per doelgroep in de kop (decoratief).
    var TAFEREEL = { kinderen: ["kaarsen", "sterren", "maan", "kerk"], tieners: ["weg", "stad", "sterren"], volwassenen: ["tafel", "lantaarn", "maan", "huis"], verdieping: ["bijbel", "licht", "sterren"] };
    if (G && TAFEREEL[groep]) {
      var tb = el("div", { klas: "kop-beeld", "aria-hidden": "true" });
      tb.innerHTML = GM.teken.svg(GM.teken.scene({ woorden: TAFEREEL[groep], breedte: 700, hoogte: 420, modus: "kleur", kaarsen: 1, horizon: 0.62 }), 700, 420, "kleur");
      k.appendChild(tb);
    }
    return k;
  }

  function preekPagina(p) {
    titel(p.titel);
    thema(p.datum);
    var i = p.inhoud, f = document.createDocumentFragment();
    f.appendChild(kopVoor(p, null));
    var w = el("div", { klas: "wrap inhoud" });
    var lead = el("div", { klas: "blok-rij" });
    lead.appendChild(blok("Kerntekst", [herkomst("bijbel", "Bijbeltekst"), bijbeltekst(i.kerntekst) || el("p", { tekst: "—" })]));
    lead.appendChild(blok("Waar het over ging", [herkomst("samenvatting", "Samenvatting van de preek"), el("p", { tekst: i.kort || "" }), i.uitspraken && i.uitspraken.filter(function (u) { return u.herkomst === "predikant"; }).length ? el("div", {}, [herkomst("predikant", "Uit de preek")].concat(i.uitspraken.filter(function (u) { return u.herkomst === "predikant"; }).slice(0, 2).map(function (u) { return el("p", { klas: "uitspraak", tekst: "‘" + u.tekst + "’" }); }))) : null]));
    w.appendChild(lead);
    var lbp = lichtBlok(p, false, "P");
    if (lbp) w.appendChild(lbp);
    var ing = el("div", { klas: "ingangen" });
    Object.keys(GROEPEN).forEach(function (g) {
      var G = GROEPEN[g], b = el("span", { klas: "ingang-beeld", "aria-hidden": "true" }); b.innerHTML = GM.teken.motief(G.beeld, "kleur");
      ing.appendChild(el("a", { klas: "ingang", href: link(g + "/" + p.slug), "data-nav": g + "/" + p.slug, "data-groep": g }, [b, el("span", {}, [el("h3", { tekst: G.naam }), el("p", { tekst: G.tekst })])]));
    });
    w.appendChild(ing);
    var gzp = gezinsBlok(p, true);
    if (gzp) w.appendChild(gzp);
    w.appendChild(verantwoording(p));
    f.appendChild(w);
    return f;
  }

  // ---------- groepen ----------
  function activiteitenBlok(acts, opt) {
    if (!acts || !acts.length) return null;
    var b = blok(opt && opt.titel ? opt.titel : "Doe mee", [herkomst("verwerking", "Opdrachten bij de preek")]);
    var knoppen = el("div", { klas: "spellen" }), vak = el("div", { klas: "spelvak" });
    function open(a, kb, focus) {
      [].forEach.call(knoppen.children, function (x) { x.setAttribute("aria-pressed", "false"); });
      kb.setAttribute("aria-pressed", "true");
      leeg(vak);
      var e = GM.act.maak(a, opt || {});
      if (e) { vak.appendChild(e); var h = e.querySelector("h3"); if (h && focus) { h.tabIndex = -1; h.focus(); } }
    }
    acts.forEach(function (a, n) {
      var kb = el("button", { type: "button", klas: "spelknop", "aria-pressed": "false" }, [GM.act.naam(a.type), el("span", { tekst: a.titel || "" })]);
      kb.addEventListener("click", function () { open(a, kb, true); });
      knoppen.appendChild(kb);
      // De eerste activiteit staat meteen klaar, zonder de focus (en dus de pagina) erheen te verplaatsen.
      if (n === 0) open(a, kb, false);
    });
    b.appendChild(knoppen); b.appendChild(vak);
    return b;
  }

  // Prentenboek: één grote plaat per bladzijde, zonder tekst erover. De verhaaltekst staat los: voorlezen (per bladzijde,
  // bladert vanzelf door) en een optionele leesweergave onder de plaat. Een ingesproken opname (audio_id) gaat voor op de
  // stem van het apparaat.
  // Platen en voorlezen horen bij elkaar: een bladzijde komt pas in beeld als haar plaat helemaal klaar is (tot dan
  // blijft de vorige staan), en het voorlezen van een bladzijde begint pas als haar plaat te zien is. Het laden zelf
  // (volledig ophalen, controleren, decoderen, opnieuw proberen) staat in platen.js.
  var openBoek = null;
  function prentenboek(delen, opties) {
    opties = opties || {};
    var i = -1, doel = 0, leest = false, gepauzeerd = false, lezer = null, speler = null, geluid = null, leesBeurt = 0, weg = false;
    var leesMee = lees("pb-lees") === "1";
    var boek = el("div", { klas: "prentenboek" + (leesMee ? " met-tekst" : ""), role: "region", "aria-roledescription": "prentenboek", "aria-label": opties.titel || "Het verhaal" });
    var bladen = el("div", { klas: "pb-bladen" });
    var straks = el("p", { klas: "pb-straks", role: "status", hidden: "" }, ["De plaat wordt geladen…"]);
    var varianten = opties.beelden || {};
    // Per bladzijde: het vak van de plaat en haar toestand (klaar | laadt | wacht | fout). Bladzijden met een tekening uit
    // de eigen tekenset zijn meteen klaar.
    var platen = [];
    // Gewenste breedte in beeldpunten: de breedte van de plaat maal de schermdichtheid (hoogstens 2: scherper is op een
    // telefoon niet te zien en kost alleen laadtijd). Bij het opbouwen staat het boek nog niet in de pagina: dan schatten.
    function nodigeBreedte() { var b = bladen.clientWidth || Math.min(980, (window.innerWidth || 390) - 24); return Math.round(b * Math.min(2, window.devicePixelRatio || 1)); }
    function zetWacht(pl) { leeg(pl.vak); pl.vak.appendChild(el("div", { klas: "pb-wacht" }, [el("span", { tekst: "De plaat wordt geladen…" })])); }
    function zetFout(pl, n) {
      leeg(pl.vak);
      pl.vak.appendChild(el("div", { klas: "pb-fout", role: "alert" }, [
        el("p", {}, [el("strong", { tekst: "Deze plaat kon niet worden geladen." }), el("br"), "Controleer je internetverbinding."]),
        el("button", { type: "button", klas: "knop", tekst: "Probeer opnieuw", onclick: function () { laad(n, true).then(function () { if (leest && !gepauzeerd && i === n && !lezer && !speler) leesBlad(n); }, function () {}); } }),
      ]));
    }
    /** Laadt de plaat van bladzijde n (één keer tegelijk). De belofte slaagt als de plaat in haar vak staat. */
    function laad(n, voorrang) {
      var pl = platen[n];
      if (!pl || pl.staat === "klaar") return Promise.resolve();
      if (pl.belofte) return pl.belofte;
      pl.staat = "laadt";
      if (!pl.vak.querySelector(".pb-wacht")) zetWacht(pl);
      pl.belofte = GM.platen.laad({ id: pl.id, varianten: varianten[pl.id], alt: pl.alt, nodig: nodigeBreedte(), voorrang: voorrang, gestopt: function () { return weg; }, adres: beeld, app: APP }).then(function (r) {
        if (weg) { URL.revokeObjectURL(r.url); return; }
        pl.staat = "klaar"; pl.url = r.url;
        leeg(pl.vak); pl.vak.appendChild(r.img);
        laadVolgende();
      }, function (e) {
        pl.belofte = null;
        if (weg) throw e;
        pl.staat = "fout"; zetFout(pl, n);
        laadVolgende();
        throw e;
      });
      return pl.belofte;
    }
    /** Op de achtergrond de volgende platen ophalen, in leesvolgorde, één tegelijk naast de plaat waar op gewacht wordt. */
    function laadVolgende() {
      if (weg || platen.some(function (pl) { return pl && pl.staat === "laadt"; })) return;
      for (var d = 0; d < delen.length; d++) {
        var n = (Math.max(doel, 0) + d) % delen.length;
        if (platen[n] && platen[n].staat === "wacht") { laad(n, false).catch(function () {}); return; }
      }
    }
    /** Is de plaat van bladzijde n klaar om te tonen? Zo niet: laden (met voorrang) en daarop wachten. */
    function plaatKlaar(n) { return platen[n] && platen[n].staat !== "klaar" ? laad(n, true) : Promise.resolve(); }
    function naTekenen() { return new Promise(function (ok) { var f = window.requestAnimationFrame || function (g) { setTimeout(g, 16); }; f(function () { f(ok); }); }); }
    delen.forEach(function (deel, n) {
      var plaat = deel.plaat || {};
      var bd = el("div", { klas: "pb-plaat" });
      if (plaat.beeld_id) { platen[n] = { id: plaat.beeld_id, alt: plaat.alt || "", vak: bd, staat: "wacht", belofte: null, url: null }; zetWacht(platen[n]); }
      else bd.innerHTML = GM.teken.plaat(deel.beeld || "sterren", { breedte: 800, hoogte: 600, kaarsen: 1, label: plaat.alt || "Plaat bij het verhaal" });
      bladen.appendChild(el("figure", { klas: "pb-blad", "aria-hidden": "true", "data-n": n }, [bd, el("figcaption", { klas: "pb-tekst" }, [el("p", { tekst: deel.tekst })])]));
    });
    var vorige = el("button", { type: "button", klas: "pb-knop", "aria-label": "Vorige bladzijde" }, ["‹"]);
    var volgende = el("button", { type: "button", klas: "pb-knop", "aria-label": "Volgende bladzijde" }, ["›"]);
    var stippen = el("div", { klas: "pb-stippen", "aria-hidden": "true" });
    delen.forEach(function () { stippen.appendChild(el("span")); });
    var status = el("p", { klas: "sr", role: "status", "aria-live": "polite" });
    var heeftStem = spraak || delen.some(function (d) { return d.audio_id; });
    var leesKnop = heeftStem ? el("button", { type: "button", klas: "pb-voorlees", "aria-pressed": "false" }, [el("span", { klas: "pb-icoon", "aria-hidden": "true", tekst: "▶" }), el("span", { klas: "pb-label", tekst: "Voorlezen" })]) : null;
    var meeKnop = el("button", { type: "button", klas: "pb-mee", "aria-pressed": String(leesMee) }, ["Lees mee"]);
    function zetKnop() {
      if (!leesKnop) return;
      leesKnop.setAttribute("aria-pressed", String(leest && !gepauzeerd));
      leesKnop.firstChild.textContent = leest && !gepauzeerd ? "❚❚" : "▶";
      leesKnop.lastChild.textContent = leest && !gepauzeerd ? "Pauze" : gepauzeerd ? "Verder" : "Voorlezen";
    }
    function stopStem() {
      leesBeurt++;
      if (lezer) { lezer.stop(); lezer = null; }
      if (speler) { speler.pause(); speler = null; }
    }
    function stop() { stopStem(); leest = false; gepauzeerd = false; straks.hidden = true; zetKnop(); }
    function metStem(deel, verder) {
      lezer = GM.voorlees.lezer([deel.voorlees || deel.tekst], { tempo: 0.88, klaar: function (fout) { if (!fout) verder(); else stop(); } });
      lezer.start();
    }
    /** Na het voorlezen van bladzijde n: de volgende bladzijde, maar pas als haar plaat klaarstaat. */
    function naBlad(n) {
      if (!leest) return;
      if (n + 1 >= delen.length) return stop();
      var beurt = leesBeurt;
      lezer = null; speler = null;
      if (platen[n + 1] && platen[n + 1].staat !== "klaar") { straks.textContent = "De volgende plaat wordt geladen…"; straks.hidden = false; }
      plaatKlaar(n + 1).then(function () {
        if (!leest || beurt !== leesBeurt || weg) return;
        ga(n + 1, true);
        setTimeout(function () { if (leest && !gepauzeerd && i === n + 1 && beurt === leesBeurt) leesBlad(n + 1); }, 700);
      }, function () {
        if (beurt !== leesBeurt || weg) return;
        toonBlad(n + 1); // met de melding en de knop ‘Probeer opnieuw’
        stop();
      });
    }
    /** Leest bladzijde n voor zodra haar plaat te zien is. Staat de plaat er al, dan meteen (nog binnen de tik). */
    function leesBlad(n) {
      stopStem();
      var beurt = leesBeurt, deel = delen[n];
      var begin = function () {
        if (beurt !== leesBeurt || !leest || gepauzeerd || i !== n || weg) return;
        var verder = function () { if (beurt === leesBeurt) naBlad(n); };
        if (deel.audio_id && geluid) {
          speler = geluid;
          if (GM.voorlees && GM.voorlees.registreer) GM.voorlees.registreer(speler);
          var adres = beeld("/media/" + deel.audio_id);
          if (speler.getAttribute("data-adres") !== adres) { speler.src = adres; speler.setAttribute("data-adres", adres); }
          speler.onended = verder;
          speler.onerror = function () { speler = null; if (beurt !== leesBeurt) return; if (spraak) metStem(deel, verder); else stop(); };
          try { speler.currentTime = 0; } catch (e) { /* nog niet geladen */ }
          speler.muted = false;
          var p = speler.play();
          if (p && p.catch) p.catch(function () { if (beurt !== leesBeurt) return; speler = null; if (spraak) metStem(deel, verder); else stop(); });
          // De opname van de volgende bladzijde alvast ophalen (komt daarna uit de cache: geen stilte tussen bladzijden).
          var na = delen[n + 1];
          if (na && na.audio_id && window.fetch && !na.opgehaald) { na.opgehaald = true; try { fetch(beeld("/media/" + na.audio_id), { priority: "low" }).catch(function () {}); } catch (e) { /* oude browser */ } }
        } else if (spraak) metStem(deel, verder);
        else stop();
      };
      if (!platen[n] || platen[n].staat === "klaar") return begin();
      plaatKlaar(n).then(naTekenen).then(begin, function () { if (beurt === leesBeurt) stop(); });
    }
    /**
     * Binnen de tik op ‘Voorlezen’: de stem van het toestel en de speler vrijgeven. iOS laat geluid dat later begint (na
     * het laden van de plaat) alleen toe als het in een tik is gestart.
     */
    function geefStemVrij() {
      if (spraak && GM.voorlees.ontgrendel) GM.voorlees.ontgrendel();
      var metOpname = delen.filter(function (d) { return d.audio_id; })[0];
      if (!metOpname || geluid) return;
      try {
        geluid = new Audio();
        geluid.preload = "auto"; geluid.muted = true;
        var adres = beeld("/media/" + (delen[Math.max(i, 0)].audio_id || metOpname.audio_id));
        geluid.src = adres; geluid.setAttribute("data-adres", adres);
        var p = geluid.play(), stil = function () { if (speler !== geluid) { geluid.pause(); } };
        if (p && p.then) p.then(stil, function () {}); else stil();
      } catch (e) { geluid = null; }
    }
    if (leesKnop) leesKnop.addEventListener("click", function () {
      if (leest && !gepauzeerd) { gepauzeerd = true; if (lezer) lezer.pauze(); if (speler) speler.pause(); zetKnop(); return; }
      if (leest && gepauzeerd) { gepauzeerd = false; if (lezer) lezer.verder(); else if (speler) speler.play(); else leesBlad(Math.max(i, 0)); zetKnop(); return; }
      leest = true; gepauzeerd = false; zetKnop(); geefStemVrij(); leesBlad(Math.max(i, 0));
    });
    meeKnop.addEventListener("click", function () { leesMee = !leesMee; bewaar("pb-lees", leesMee ? "1" : null); boek.classList.toggle("met-tekst", leesMee); meeKnop.setAttribute("aria-pressed", String(leesMee)); });
    /** Zet bladzijde n in beeld. */
    function toonBlad(n) {
      i = n; doel = n; straks.hidden = true;
      [].forEach.call(bladen.children, function (b, k) { if (b === straks) return; b.classList.toggle("nu", k === i); b.classList.toggle("voor", k < i); b.setAttribute("aria-hidden", String(k !== i)); });
      [].forEach.call(stippen.children, function (st, k) { st.classList.toggle("nu", k === i); });
      vorige.disabled = i === 0; volgende.disabled = i === delen.length - 1;
      status.textContent = "Bladzijde " + (i + 1) + " van " + delen.length + (platen[i] && platen[i].staat === "fout" ? ". De plaat kon niet worden geladen." : "");
      laadVolgende();
    }
    /**
     * Naar bladzijde n. Staat haar plaat nog niet klaar, dan blijft de huidige bladzijde staan tot die er is (bij de
     * eerste bladzijde is er nog niets: dan staat er een rustig wachtvak). Wie snel doorbladert, komt uit op de laatst
     * gekozen bladzijde.
     */
    function ga(n, doorLezer) {
      n = Math.max(0, Math.min(delen.length - 1, n));
      var oud = i, metLezen = !doorLezer && leest;
      doel = n;
      vorige.disabled = n === 0; volgende.disabled = n === delen.length - 1;
      var klaar = function () {
        if (weg || doel !== n) return;
        toonBlad(n);
        // Zelf bladeren tijdens het voorlezen: de nieuwe bladzijde wordt voorgelezen (geen overlappende stem).
        if (metLezen && leest && oud !== n) { gepauzeerd = false; zetKnop(); leesBlad(n); }
      };
      if (i < 0 || !platen[n] || platen[n].staat === "klaar") { if (i < 0) plaatKlaar(n).catch(function () { if (!weg && i === n) toonBlad(n); }); return klaar(); }
      straks.textContent = "De plaat wordt geladen…"; straks.hidden = false;
      plaatKlaar(n).then(klaar, klaar);
    }
    vorige.addEventListener("click", function () { ga(doel - 1); });
    volgende.addEventListener("click", function () { ga(doel + 1); });
    boek.addEventListener("keydown", function (e) { if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; if (e.key === "ArrowRight") { ga(doel + 1); e.preventDefault(); } if (e.key === "ArrowLeft") { ga(doel - 1); e.preventDefault(); } });
    var x0 = null;
    bladen.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    bladen.addEventListener("pointerup", function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) ga(doel + (dx < 0 ? 1 : -1)); });
    bladen.appendChild(straks);
    boek.appendChild(el("div", { klas: "pb-balk" }, [leesKnop, meeKnop]));
    boek.appendChild(bladen);
    boek.appendChild(el("div", { klas: "pb-bediening" }, [vorige, stippen, volgende]));
    boek.appendChild(status);
    // Verbinding terug: platen die niet lukten opnieuw proberen, de zichtbare bladzijde eerst.
    function weerOnline() { platen.forEach(function (pl, n) { if (pl && pl.staat === "fout" && n === i) laad(n, true).catch(function () {}); }); platen.forEach(function (pl) { if (pl && pl.staat === "fout") { pl.staat = "wacht"; zetWacht(pl); } }); laadVolgende(); }
    window.addEventListener("online", weerOnline);
    ga(0);
    boek.stopVoorlezen = stop;
    /** Het boek sluiten (andere pagina of leeftijd): voorlezen stopt, lopende downloads tellen niet meer, geheugen vrij. */
    boek.ruimOp = function () {
      stop(); weg = true;
      window.removeEventListener("online", weerOnline);
      platen.forEach(function (pl) { if (pl && pl.url) { URL.revokeObjectURL(pl.url); pl.url = null; } });
      if (geluid) { try { geluid.pause(); geluid.removeAttribute("src"); geluid.load(); } catch (e) { /* al weg */ } geluid = null; }
    };
    if (openBoek) openBoek.ruimOp();
    openBoek = boek;
    return boek;
  }

  /** Bestanden om te printen bij een preek (bijvoorbeeld een preekschrijfkaart), voor de genoemde groepen. Niet in de
   *  app: daar kan niet geprint worden en opent een PDF buiten de app (zelfde keuze als de printknop bij Verdieping). */
  function downloads(p, voor, eerst, ook) {
    var lijstB = ((p.inhoud && p.inhoud.bijlagen) || []).filter(function (b) { return b.bijlage_id && (b.voor === "alle" || voor.indexOf(b.voor) >= 0 || (ook && ook(b))); });
    if (APP || !lijstB.length) return null;
    if (eerst) lijstB.sort(function (a, b) { return (b.voor === eerst ? 1 : 0) - (a.voor === eerst ? 1 : 0); });
    var maat = function (g) { return g > 1048576 ? (g / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(g / 1024)) + " kB"; };
    return blok("Om te printen", [
      el("p", { tekst: "Open het bestand en print het thuis." }),
      el("ul", { klas: "downloads" }, lijstB.map(function (b) {
        var soort = b.mime === "application/pdf" ? "PDF" : "Afbeelding";
        return el("li", {}, [el("a", { klas: "download", href: beeld("/media/" + b.bijlage_id), target: "_blank", rel: "noopener" }, [
          el("span", { klas: "download-pict", "aria-hidden": "true", tekst: soort === "PDF" ? "PDF" : "IMG" }),
          el("span", {}, [el("b", { tekst: b.titel }), el("small", { tekst: [b.leeftijd, soort + (b.grootte ? ", " + maat(b.grootte) : "")].filter(Boolean).join(" · ") })]),
        ])]);
      })),
    ], "downloads-blok");
  }

  // De beeldreis ‘licht door de scheur’ (lichtbeeld.js) en het gezinsmoment voor thuis: alleen als de uitwerking ze heeft.
  function lichtBlok(p, jong, id) {
    var lb = p.inhoud && p.inhoud.lichtbeeld;
    if (!lb || !GM.lichtbeeld) return null;
    var per = periodeNu(p.datum);
    return GM.lichtbeeld(lb, { jong: jong, adventsweek: per.sleutel === "advent" ? adventWeek(p.datum) : 0, el: el, id: id || "", film: !APP });
  }
  function gezinsBlok(p, jongEerst) {
    var g = p.inhoud && p.inhoud.gezinsmoment;
    if (!g || !g.titel) return null;
    var vragen = [g.vraag_jong ? el("div", { klas: "gm-vraag" }, [el("span", { klas: "gm-voor", tekst: "Voor jonge kinderen" }), el("p", { tekst: g.vraag_jong })]) : null,
      g.vraag_oud ? el("div", { klas: "gm-vraag" }, [el("span", { klas: "gm-voor", tekst: "Voor oudere kinderen en ouders" }), el("p", { tekst: g.vraag_oud })]) : null];
    if (!jongEerst) vragen.reverse();
    return el("section", { klas: "blok gezinsmoment", "aria-labelledby": "gmTitel" }, [
      herkomst("verwerking", "Voor het hele gezin"),
      el("h2", { id: "gmTitel", tekst: "Gezinsmoment: " + g.titel }),
      g.duur ? el("p", { klas: "klein gm-duur", tekst: "Ongeveer " + g.duur + "." }) : null,
      g.intro ? el("p", { tekst: g.intro }) : null,
      g.lezing && g.lezing.ref ? el("div", { klas: "gm-lezing" }, [el("strong", { tekst: "Bijbellezing: " }), g.lezing.tekst ? bijbeltekst(g.lezing) : g.lezing.ref]) : null,
      g.stappen && g.stappen.length ? lijst(g.stappen, "ol") : null,
      el("div", { klas: "gm-vragen" }, vragen),
      g.doen ? el("div", { klas: "gm-doen" }, [el("h3", { tekst: "Samen doen" }), el("p", { tekst: g.doen })]) : null,
      g.gebed ? el("div", { klas: "gm-gebed" }, [el("h3", { tekst: "Samen bidden" }), el("p", { tekst: g.gebed })]) : null,
    ]);
  }

  function kinderen(p) {
    var i = p.inhoud, k = (i.groepen && i.groepen.kinderen) || {};
    var niv = staat.niveau === "jong" ? "jong" : "oud";
    var d = k[niv] && (k[niv].verhaal || []).length ? k[niv] : k.jong && (k.jong.verhaal || []).length ? k.jong : k.oud || {};
    var keuze = el("div", { klas: "niveaukeuze", role: "group", "aria-label": "Leeftijd" });
    [["jong", "4–7 jaar"], ["oud", "8–11 jaar"]].forEach(function (x) {
      keuze.appendChild(el("button", { type: "button", "aria-pressed": String(niv === x[0]), tekst: x[1], onclick: function () { staat.niveau = x[0]; bewaar("niveau", x[0]); toon(); } }));
    });
    var f = document.createDocumentFragment();
    f.appendChild(kopVoor(p, "kinderen", keuze));
    var w = el("div", { klas: "wrap inhoud" });
    if (d.titel) w.appendChild(el("h2", { tekst: d.titel }));
    var verhaal = prentenboek(d.verhaal || [], { titel: d.titel, beelden: p.beelden });
    w.appendChild(el("section", { klas: "boek-sectie" }, [el("div", { klas: "boek-kop" }, [herkomst("verwerking", "Het verhaal, verteld voor kinderen")]), verhaal]));
    if (d.kern) w.appendChild(blok("Wat leren we?", [el("p", { klas: "kern", tekst: d.kern })]));
    var lbk = lichtBlok(p, niv === "jong", "K");
    if (lbk) w.appendChild(lbk);
    if (d.onthoudtekst) w.appendChild(blok("Om te onthouden", [herkomst("bijbel", "Bijbeltekst"), bijbeltekst(d.onthoudtekst)], "onthoud"));
    var acts = activiteitenBlok(d.activiteiten, { niveau: niv, titel: "Spelletjes en opdrachten" });
    if (acts) w.appendChild(acts);
    w.appendChild(blok("Kleurplaat", [el("p", { tekst: "Kies een kleurplaat bij het verhaal, of maak er zelf een. Daarna kun je hem printen." }), el("a", { klas: "knop", href: link("kleurplaat?preek=" + p.slug), "data-nav": "kleurplaat?preek=" + p.slug, tekst: "Naar de kleurplaat" })]));
    var dl = downloads(p, ["jong", "oud"], niv);
    if (dl) w.appendChild(dl);
    var vk = vasteKaarten("jong");
    if (vk) w.appendChild(vk);
    var rij = el("div", { klas: "blok-rij" });
    if (d.thuis) rij.appendChild(blok("Thuis samen doen", [herkomst("verwerking", "Opdracht"), el("p", { tekst: d.thuis })]));
    if (d.gebed) rij.appendChild(blok("Samen bidden", [herkomst("verwerking", "Gebed"), el("p", { tekst: d.gebed, style: "font-size:1.15rem" })]));
    w.appendChild(rij);
    var gzk = gezinsBlok(p, niv === "jong");
    if (gzk) w.appendChild(gzk);
    w.appendChild(verantwoording(p));
    f.appendChild(w);
    return f;
  }

  // Korter in de eerste instantie: eerst één à twee zinnen, met ‘Lees meer’ voor wie verder wil.
  function zinnen(t) { return (String(t || "").match(/[^.!?…]+[.!?…]+[’”"']?\s*|[^.!?…]+$/g) || []).map(function (x) { return x.trim(); }).filter(Boolean); }
  function kort(tekst, aantal, klas, knopTekst) {
    var z = zinnen(tekst), n = aantal || 2;
    var d = el("div", { klas: "kortlees " + (klas || "") });
    if (z.length <= n) { d.appendChild(el("p", { tekst: String(tekst) })); return d; }
    var p1 = el("p", { tekst: z.slice(0, n).join(" ") + " " });
    var rest = el("span", { klas: "kortlees-rest", hidden: true, tekst: z.slice(n).join(" ") });
    p1.appendChild(rest);
    var b = el("button", { type: "button", klas: "leesmeer", "aria-expanded": "false", tekst: knopTekst || "Lees meer" });
    b.addEventListener("click", function () { var open = rest.hidden; rest.hidden = !open; b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "Minder" : (knopTekst || "Lees meer"); });
    d.appendChild(p1); d.appendChild(b);
    return d;
  }

  function tieners(p) {
    var t = (p.inhoud.groepen && p.inhoud.groepen.tieners) || {};
    var f = document.createDocumentFragment();
    f.appendChild(kopVoor(p, "tieners"));
    var w = el("div", { klas: "wrap inhoud smal tienerpagina" });
    // 1. Blikvanger: de kern in één zin, groot; de uitleg kort met ‘Lees meer’.
    if (t.kern || t.intro) {
      var kb0 = el("div", { klas: "t-kompas", "aria-hidden": "true" }); kb0.innerHTML = GM.teken.motief("kompas", "kleur");
      w.appendChild(el("section", { klas: "t-blikvanger" }, [kb0, el("span", { klas: "t-label", tekst: "Deze week in één zin" }), t.kern ? el("p", { klas: "t-kern", tekst: t.kern }) : null, t.intro ? kort(t.intro, 2, "t-intro") : null, herkomst("verwerking", "Verwerking van de preek")]));
    }
    // 2. Kies eerlijk: kleurtegels.
    if (t.keuze) {
      var opgeslagen = lees("keuze:" + p.slug);
      var kb = el("section", { klas: "blok keuzeblok t-keuze" }, [el("span", { klas: "t-label", tekst: "Kies eerlijk · niemand ziet je antwoord" }), el("h2", { tekst: t.keuze.vraag })]);
      var opties = el("div", { klas: "opties", role: "group" }), reactie = el("div", { klas: "reactie", role: "status", "aria-live": "polite" });
      t.keuze.opties.forEach(function (o, n) {
        var b = el("button", { type: "button", klas: "optie", "data-kleur": String(n % 4), "aria-pressed": String(String(n) === opgeslagen) }, [el("span", { klas: "optie-letter", "aria-hidden": "true", tekst: "ABCD".charAt(n) }), el("span", { tekst: o.tekst })]);
        b.addEventListener("click", function () {
          [].forEach.call(opties.children, function (x) { x.setAttribute("aria-pressed", "false"); });
          b.setAttribute("aria-pressed", "true"); bewaar("keuze:" + p.slug, String(n));
          leeg(reactie); reactie.appendChild(kort(o.reactie, 1)); if (t.keuze.afsluiting) reactie.appendChild(el("p", { klas: "t-afsluiting", tekst: t.keuze.afsluiting }));
        });
        opties.appendChild(b);
      });
      kb.appendChild(opties); kb.appendChild(reactie);
      kb.appendChild(el("p", { klas: "klein", tekst: "Je keuze blijft alleen op dit apparaat." }));
      w.appendChild(kb);
      if (opgeslagen !== null && t.keuze.opties[+opgeslagen]) setTimeout(function () { opties.children[+opgeslagen].click(); }, 0);
    }
    // 3. Dilemma als gesprek.
    if (t.dilemma) {
      var gedachten = el("div", { klas: "t-gedachten", hidden: true }, (t.dilemma.gedachten || []).map(function (g, n) { return el("div", { klas: "bel bel-uitleg", style: "--i:" + n }, [kort(g, 1)]); }));
      var dk = el("button", { type: "button", klas: "knop knop-zacht", "aria-expanded": "false", tekst: "Denk even mee" });
      dk.addEventListener("click", function () { var open = gedachten.hidden; gedachten.hidden = !open; dk.setAttribute("aria-expanded", String(open)); dk.textContent = open ? "Verberg" : "Denk even mee"; });
      w.appendChild(el("section", { klas: "blok t-dilemma" }, [el("span", { klas: "t-label", tekst: "Wat zou jij doen?" }), el("div", { klas: "gesprek" }, [
        el("div", { klas: "bel bel-links" }, [kort(t.dilemma.situatie, 2)]),
        el("div", { klas: "bel bel-rechts", tekst: t.dilemma.vraag }),
      ]), dk, gedachten, herkomst("verwerking", "Dilemma")]));
    }
    var lbt = lichtBlok(p, false, "T");
    if (lbt) w.appendChild(lbt);
    // 4. Lastige vragen als kaarten om door te vegen.
    if (t.vragen && t.vragen.length) {
      var rail = el("div", { klas: "vraagkaarten", tabindex: "0", "aria-label": "Lastige vragen, veeg opzij voor de volgende" });
      t.vragen.forEach(function (v, n) {
        var ant = el("div", { klas: "vk-antwoord", hidden: true }, [kort(v.antwoord, 2), v.refs && v.refs.length ? el("p", { klas: "klein", tekst: "Lees zelf: " + v.refs.join(" · ") }) : null]);
        var b = el("button", { type: "button", klas: "vk-knop", "aria-expanded": "false", tekst: "Wat zegt de Bijbel?" });
        b.addEventListener("click", function () { var open = ant.hidden; ant.hidden = !open; b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "Verberg antwoord" : "Wat zegt de Bijbel?"; kaart.classList.toggle("open", open); });
        var kaart = el("article", { klas: "vraagkaart", "data-kleur": String(n % 4) }, [el("span", { klas: "vk-nr", tekst: (n + 1) + " / " + t.vragen.length }), el("h3", { tekst: v.vraag }), b, ant]);
        rail.appendChild(kaart);
      });
      w.appendChild(el("section", { klas: "blok t-vragen" }, [el("span", { klas: "t-label", tekst: "Lastige vragen" }), el("h2", { tekst: "Vragen die je misschien ook hebt" }), t.vragen.length > 1 ? el("p", { klas: "klein", tekst: "Veeg opzij voor de volgende vraag." }) : null, rail, herkomst("verwerking", "Antwoorden uit de Bijbel")]));
    }
    var acts = activiteitenBlok(t.activiteiten, { niveau: "tiener", titel: "Test jezelf" });
    if (acts) w.appendChild(acts);
    if (t.reflectie && t.reflectie.length) {
      w.appendChild(el("section", { klas: "blok t-reflectie" }, [el("span", { klas: "t-label", tekst: "Voor jezelf" }), el("ol", { klas: "t-reflectie-lijst" }, t.reflectie.map(function (r) { return el("li", { tekst: r }); }))]));
    }
    if (t.uitdaging) {
      var gedaan = lees("uitdaging:" + p.slug) === "1";
      var cb = el("input", { type: "checkbox", id: "uitd" }); cb.checked = gedaan;
      var badge = el("div", { klas: "t-badge", "aria-hidden": "true" }); badge.innerHTML = GM.teken.motief("ster", "kleur");
      var sec = el("section", { klas: "blok uitdaging t-uitdaging" + (gedaan ? " gedaan" : "") }, [badge, el("div", {}, [el("span", { klas: "t-label", tekst: "Opdracht voor deze week" }), kort(t.uitdaging, 1, "t-uitdaging-tekst"), el("label", { for: "uitd" }, [cb, "Gedaan! (alleen op dit apparaat)"])])]);
      cb.addEventListener("change", function () { bewaar("uitdaging:" + p.slug, cb.checked ? "1" : null); sec.classList.toggle("gedaan", cb.checked); });
      w.appendChild(sec);
    }
    // Een download voor 8–11 die tot 12 jaar of ouder loopt (zoals de preekschrijfkaart 9–13 jaar), staat ook bij Tieners.
    var dlt = downloads(p, ["tieners"], null, function (b) { var m = /(\d+)\s*[–-]\s*(\d+)/.exec(b.leeftijd || ""); return b.voor === "oud" && !!m && +m[2] >= 12; });
    if (dlt) w.appendChild(dlt);
    var vkt = vasteKaarten("oud");
    if (vkt) w.appendChild(vkt);
    w.appendChild(verantwoording(p));
    f.appendChild(w);
    return f;
  }

  function volwassenen(p) {
    var i = p.inhoud, v = (i.groepen && i.groepen.volwassenen) || {};
    var f = document.createDocumentFragment();
    f.appendChild(kopVoor(p, "volwassenen"));
    var w = el("div", { klas: "wrap inhoud smal" });
    var alinea = String(i.samenvatting && i.samenvatting.kort || "").split(/\n\n+/).filter(Boolean);
    var sam = el("div", { klas: "leeskolom" }, alinea.map(function (t, n) { return el("p", { tekst: t, hidden: n > 0 ? true : null }); }));
    if (alinea.length > 1) {
      var mb = el("button", { type: "button", klas: "leesmeer", "aria-expanded": "false", tekst: "Lees de hele samenvatting" });
      mb.addEventListener("click", function () { var open = mb.getAttribute("aria-expanded") !== "true"; [].forEach.call(sam.children, function (x, n) { if (n > 0 && x.tagName === "P") x.hidden = !open; }); mb.setAttribute("aria-expanded", String(open)); mb.textContent = open ? "Minder" : "Lees de hele samenvatting"; });
      sam.appendChild(mb);
    }
    var woorden = (i.samenvatting && i.samenvatting.kort || "").split(/\s+/).length;
    w.appendChild(blok("De preek in het kort", [herkomst("samenvatting", "Samenvatting van de preek"), el("p", { klas: "leestijd", tekst: (function (m) { return "Leestijd ongeveer " + m + (m === 1 ? " minuut" : " minuten"); })(Math.max(1, Math.round(woorden / 200))) }), voorleesKnop(function () { return alinea; }), el("div", { style: "height:10px" }), sam]));
    if (i.kerntekst) w.appendChild(blok("Kerntekst", [herkomst("bijbel", "Bijbeltekst"), bijbeltekst(i.kerntekst)]));
    var lbv = lichtBlok(p, false, "V");
    if (lbv) w.appendChild(lbv);
    var uit = (i.uitspraken || []).filter(function (u) { return u.herkomst === "predikant"; });
    if (uit.length) w.appendChild(blok("Om te onthouden", [herkomst("predikant", "Uit de preek")].concat(uit.map(function (u) { return el("p", { klas: "uitspraak", tekst: "‘" + u.tekst + "’" }); }))));
    // Korte route: samenvatting, kerntekst en uitspraken staan open. De rest klapt uit wanneer je verder wilt lezen,
    // zodat dezelfde gedachten niet in vijf blokken onder elkaar staan.
    var verder = el("div", { klas: "uitklappers" });
    if (v.punten && v.punten.length) verder.appendChild(uitklap("De belangrijkste punten", [herkomst("samenvatting", "Samenvatting"), lijst(v.punten, "ol")]));
    var bez = v.bezinning && v.bezinning.length, toe = v.toepassing && v.toepassing.length;
    if (bez || toe) verder.appendChild(uitklap("Voor jezelf en in de praktijk", [herkomst("verwerking", "Bezinning en toepassing"), bez ? el("h3", { tekst: "Voor jezelf" }) : null, bez ? lijst(v.bezinning) : null, toe ? el("h3", { tekst: "In de praktijk" }) : null, toe ? lijst(v.toepassing) : null]));
    if (v.gezinsgesprek && v.gezinsgesprek.length) verder.appendChild(uitklap("Aan tafel", [herkomst("verwerking", "Gezinsgesprek"), el("p", { tekst: "Een paar vragen om samen over door te praten, bijvoorbeeld na het eten." }), lijst(v.gezinsgesprek)]));
    if (verder.children.length) w.appendChild(verder);
    // Schriftverbanden staan uitgebreid bij Verdieping; hier alleen een verwijzing (geen dubbele teksten).
    if (i.verbanden && i.verbanden.length) w.appendChild(el("p", { klas: "klein" }, ["Verder lezen in de Bijbel: " + i.verbanden.slice(0, 4).map(function (x) { return x.ref; }).join(" · ") + ". ", nav("verdieping/" + p.slug, "Meer bij Verdieping →")]));
    // Een bijzondere week (bijvoorbeeld de voorbereiding op het Heilig Avondmaal): een eigen blok vóór het gebed.
    var bz = v.bijzonder;
    if (bz && bz.titel) w.appendChild(blok(bz.titel, [herkomst("verwerking", "Verwerking bij de preek"),
      bz.inleiding ? el("div", { klas: "bijzonder-inleiding" }, String(bz.inleiding).split(/\n\n+/).map(function (t) { return el("p", { tekst: t }); })) : null,
      bz.punten && bz.punten.length ? lijst(bz.punten) : null,
      bz.vragen && bz.vragen.length ? el("h3", { tekst: "Om bij stil te staan" }) : null,
      bz.vragen && bz.vragen.length ? lijst(bz.vragen) : null,
      bz.gebed ? el("p", { klas: "bijzonder-gebed", tekst: bz.gebed }) : null,
    ], "bijzonder"));
    var dlv = downloads(p, ["volwassenen"]);
    if (dlv) w.appendChild(dlv);
    if (v.gebed) w.appendChild(blok("Gebed", [herkomst("verwerking", "Gebed"), el("p", { tekst: v.gebed, style: "font-size:1.1rem" })]));
    var gzv = gezinsBlok(p, false);
    if (gzv) w.appendChild(gzv);
    if (v.opname) w.appendChild(blok("De preek terugluisteren", [el("a", { klas: "knop knop-zacht", href: v.opname, rel: "noopener", target: "_blank", tekst: "Open de opname" })]));
    // Aantekeningen: alleen lokaal
    var ta = el("textarea", { id: "notitie", "aria-describedby": "notitieUitleg" }); ta.value = lees("notitie:" + p.slug) || "";
    var t0; ta.addEventListener("input", function () { clearTimeout(t0); t0 = setTimeout(function () { bewaar("notitie:" + p.slug, ta.value || null); }, 400); });
    w.appendChild(el("section", { klas: "blok notitie" }, [el("h2", {}, [el("label", { for: "notitie", tekst: "Mijn aantekeningen" })]), el("p", { id: "notitieUitleg", klas: "klein", tekst: "Schrijf op welke woorden je van God hebt ontvangen. Je aantekeningen blijven alleen op dit apparaat; niemand anders kan ze lezen." }), ta]));
    w.appendChild(verantwoording(p));
    f.appendChild(w);
    return f;
  }

  function verdieping(p) {
    var i = p.inhoud, d = (i.groepen && i.groepen.verdieping) || {};
    var f = document.createDocumentFragment();
    var printKnop = el("button", { type: "button", klas: "knop knop-licht knop-klein printknop geen-print", tekst: "Afdrukken (A4)", onclick: function () { window.print(); } });
    f.appendChild(kopVoor(p, "verdieping", APP ? null : el("div", { style: "margin-top:16px" }, [printKnop])));
    var w = el("div", { klas: "wrap inhoud smal" });
    var lang = el("div", { klas: "leeskolom" });
    (i.samenvatting && i.samenvatting.lang || []).forEach(function (x) { if (x.kop) lang.appendChild(el("h3", { tekst: x.kop })); String(x.tekst || "").split(/\n\n+/).forEach(function (t) { lang.appendChild(el("p", { tekst: t })); }); });
    w.appendChild(blok("De preek", [herkomst("samenvatting", "Uitgebreide samenvatting van de preek"), voorleesKnop(function () { return (i.samenvatting && i.samenvatting.lang || []).reduce(function (a, x) { return a.concat([x.kop ? x.kop + "." : ""], String(x.tekst || "").split(/\n\n+/)); }, []); }), el("div", { style: "height:10px" }), lang]));
    if (i.opbouw && i.opbouw.length) {
      var ob = blok("Opbouw van de preek", [herkomst("samenvatting", "Samenvatting")]);
      i.opbouw.forEach(function (x) { ob.appendChild(el("h3", { tekst: x.kop })); ob.appendChild(lijst(x.punten)); });
      w.appendChild(ob);
    }
    var refs = [];
    (i.schrift || []).forEach(function (x) { refs.push(x.ref + (x.hoofd ? " (preektekst)" : "")); });
    if (i.kerntekst && i.kerntekst.ref) refs.push(i.kerntekst.ref + " (kerntekst)");
    (i.verbanden || []).forEach(function (x) { refs.push(x.ref + " – " + x.titel); });
    if (refs.length) w.appendChild(blok("Schriftverwijzingen", [herkomst("bijbel", "Lees mee in de Bijbel"), lijst(refs, "ul")].concat([el("p", { klas: "klein", tekst: "Lees de gedeelten in uw eigen Bijbel. Citaten op deze site zijn uit de Herziene Statenvertaling." })])));
    var ot = (i.verbanden || []).filter(function (x) { return x.testament !== "NT"; }), nt = (i.verbanden || []).filter(function (x) { return x.testament === "NT"; });
    if (ot.length || nt.length) {
      var vb = blok("Oude en Nieuwe Testament", [herkomst("uitleg", "Verbanden in de Schrift")]);
      [["Oude Testament", ot], ["Nieuwe Testament", nt]].forEach(function (g) {
        if (!g[1].length) return;
        vb.appendChild(el("h3", { tekst: g[0] }));
        g[1].forEach(function (x) { vb.appendChild(el("div", { klas: "verband" }, [el("div", {}, [el("span", { klas: "ref", tekst: x.ref }), el("span", { klas: "testament", tekst: x.herkomst === "preek" ? "genoemd in de preek" : "aanvulling" })]), el("div", {}, [el("strong", { tekst: x.titel }), el("p", { tekst: x.uitleg, style: "margin:4px 0 0" })])])); });
      });
      w.appendChild(vb);
    }
    if (i.begrippen && i.begrippen.length) {
      var bg = blok("Begrippen", [herkomst("uitleg", "Uitleg")]);
      var dl = el("dl");
      i.begrippen.forEach(function (x) { dl.appendChild(el("dt", { tekst: x.woord, style: "font-weight:700;margin-top:10px" })); dl.appendChild(el("dd", { tekst: x.uitleg, style: "margin:2px 0 0" })); });
      bg.appendChild(dl); w.appendChild(bg);
    }
    if (i.achtergrond && i.achtergrond.length) {
      var ab = blok("Achtergrond", [herkomst("uitleg", "Bijbelse achtergrond")]);
      i.achtergrond.forEach(function (x) { ab.appendChild(el("h3", { tekst: x.kop })); ab.appendChild(el("p", { tekst: x.tekst })); });
      w.appendChild(ab);
    }
    if (d.gespreksvragen && d.gespreksvragen.length) w.appendChild(blok("Gespreksvragen", [herkomst("verwerking", "Voor bijbelkring, gesprek of persoonlijk"), lijst(d.gespreksvragen, "ol")]));
    if (d.leesrooster && d.leesrooster.length) w.appendChild(blok("Lezen door de week", [herkomst("verwerking", "Leesrooster"), lijst(d.leesrooster)]));
    w.appendChild(verantwoording(p));
    f.appendChild(w);
    return f;
  }

  // ---------- woensdag ----------
  function woensdag(slug) {
    titel("Even stilstaan");
    var week = dezeWeek();
    // Eén woensdagmoment per week: van de centrale preek van zondag (anders de eerste dienst die er een heeft).
    var kies = slug || ((week.filter(function (x) { return x.woensdag_vanaf; })[0] || week[0] || {}).slug);
    if (!kies) return Promise.resolve(el("div", { klas: "wrap inhoud" }, [el("p", { tekst: "Er is nog geen preek." })]));
    return preek(kies).then(function (p) {
      thema(p.datum);
      var ws = p.inhoud.woensdag || {}, f = document.createDocumentFragment();
      var wsDatum = K.plus(p.datum, 3);
      f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · Even stilstaan"]), el("h1", { tekst: "Even stilstaan" }), el("p", { tekst: "Midden in de week terug naar de preek van " + K.lang(p.datum) + ": " + p.titel + "." })])]));
      var w = el("div", { klas: "wrap inhoud smal" });
      if (!ws.thema) {
        var wanneer = ws.verschijnt ? new Date(ws.verschijnt) : null;
        w.appendChild(el("div", { klas: "woensdag-kaart aftellen" }, [
          el("h2", { tekst: "Woensdag " + K.lang(wsDatum).replace(/ \d{4}$/, "") }),
          el("p", { tekst: wanneer ? "Hier verschijnt dan een korte terugblik: één tekst, één vraag en één stap voor deze week." + " (vanaf " + wanneer.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" }) + " uur)" : "Hier verschijnt woensdag een korte terugblik op de preek." }),
          el("a", { klas: "knop", href: API + "/even-stilstaan.ics", download: "even-stilstaan.ics", tekst: "Zet een wekelijkse herinnering in mijn agenda" }),
          el("p", { klas: "klein", style: "margin-top:12px", tekst: "Er wordt niets van je bewaard: je agenda op je eigen telefoon of computer herinnert je elke woensdag." }),
        ]));
        f.appendChild(w);
        return f;
      }
      var groep = lees("wsgroep") || "volwassenen";
      var tabs = el("div", { klas: "groeptabs", role: "group", "aria-label": "Voor wie" });
      var kaart = el("div", { klas: "woensdag-kaart" });
      function tekenGroep(g) {
        bewaar("wsgroep", g);
        [].forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-g") === g)); });
        leeg(kaart);
        var x = (ws.groepen || {})[g] || {};
        kaart.appendChild(el("span", { klas: "boventitel", tekst: ws.thema }));
        kaart.appendChild(el("p", { klas: "kern", tekst: x.kern || ws.kernvraag }));
        var stappen = [["1", "Lees", x.tekst ? bijbeltekst(x.tekst) : null], ["2", "Denk na", x.vraag ? el("p", { tekst: x.vraag, style: "font-weight:600;font-size:1.1rem" }) : null], ["3", "Doe", x.toepassing ? el("p", { tekst: x.toepassing }) : null], ["4", "Bid", x.gebed ? el("p", { tekst: x.gebed }) : null]];
        stappen.forEach(function (s) { if (s[2]) kaart.appendChild(el("div", { klas: "ws-stap" }, [el("b", { tekst: s[0] }), el("div", {}, [el("h3", { tekst: s[1] }), s[2]])])); });
        var vk = voorleesKnop(function () {
          return [x.kern || ws.kernvraag, x.tekst && x.tekst.tekst ? "Uit de Bijbel, " + x.tekst.ref + ". " + x.tekst.tekst : "", x.vraag ? "Om over na te denken. " + x.vraag : "", x.toepassing ? "Voor deze week. " + x.toepassing : "", x.gebed ? "Laten we bidden. " + x.gebed : ""];
        });
        if (vk) kaart.appendChild(vk);
      }
      [["kinderen", "Kinderen"], ["tieners", "Tieners"], ["volwassenen", "Volwassenen"], ["verdieping", "Verdieping"]].forEach(function (g) { tabs.appendChild(el("button", { type: "button", klas: "chip", "data-g": g[0], tekst: g[1], onclick: function () { tekenGroep(g[0]); } })); });
      // Het gezinsmoment is de standaard: samen, ongeveer 5 tot 10 minuten. Eén stap per regel. Staat de Bijbeltekst van een
      // van de groepen in de stappen genoemd, dan staat die tekst erbij. De groepen eronder zijn een verdieping per leeftijd.
      if (ws.gezin) {
        var stappenG = String(ws.gezin).split(/\n+/).map(function (t) { return t.trim(); }).filter(Boolean);
        var gt = null;
        Object.keys(ws.groepen || {}).some(function (g) { var x = ws.groepen[g]; if (x && x.tekst && x.tekst.tekst && x.tekst.ref && ws.gezin.indexOf(x.tekst.ref) >= 0) { gt = x.tekst; return true; } return false; });
        w.appendChild(el("section", { klas: "blok ws-gezin" }, [herkomst("verwerking", "Voor het hele gezin"), el("h2", { tekst: "Samen aan tafel" }), el("p", { klas: "klein", tekst: "Ongeveer 5 tot 10 minuten." }),
          ws.kernvraag ? el("p", { klas: "kern", style: "font-size:1.4rem", tekst: ws.kernvraag }) : null,
          stappenG.length > 1 ? lijst(stappenG, "ol") : el("p", { tekst: ws.gezin }), gt ? bijbeltekst(gt) : null]));
        w.appendChild(el("h2", { klas: "ws-verder", tekst: "Verder per leeftijd" }));
      }
      w.appendChild(tabs); w.appendChild(kaart);
      tekenGroep(groep);
      w.appendChild(el("p", { style: "margin-top:20px" }, [el("a", { href: API + "/even-stilstaan.ics", download: "even-stilstaan.ics", tekst: "Elke woensdag een herinnering in je agenda" })]));
      w.appendChild(verantwoording(p));
      f.appendChild(w);
      return f;
    });
  }

  // ---------- de reis ----------
  var TIJDLIJN = [
    ["schepping", "De schepping", "Genesis 1–2", "geschiedenis", "God schept hemel en aarde door Zijn Woord."],
    ["zondeval", "De zondeval", "Genesis 3", "geschiedenis", "Adam en Eva luisteren niet naar God. Toch belooft God een Verlosser (Genesis 3:15)."],
    ["zondvloed", "De zondvloed", "Genesis 6–9", "geschiedenis", "God oordeelt de wereld en redt Noach en zijn gezin in de ark."],
    ["abraham", "Abraham", "Genesis 12", "geschiedenis", "God roept Abraham en belooft: in u zullen alle geslachten van de aarde gezegend worden."],
    ["exodus", "Uittocht uit Egypte", "Exodus 12–14", "geschiedenis", "God bevrijdt Zijn volk uit de slavernij."],
    ["sinai", "Bij de Sinaï", "Exodus 19–20; 34", "geschiedenis", "God geeft Zijn wet en maakt Zich bekend als barmhartig, genadig en lankmoedig."],
    ["david", "Koning David", "2 Samuël 7", "geschiedenis", "God belooft David een Zoon die voor altijd Koning zal zijn."],
    ["profeten", "De profeten", "Jesaja, Micha e.a.", "profetie", "Profeten waarschuwen voor het oordeel en kondigen de komst van de Messias aan."],
    ["ballingschap", "Ballingschap", "2 Koningen 25", "geschiedenis", "Juda wordt weggevoerd naar Babel."],
    ["terugkeer", "Terugkeer", "Ezra, Nehemia", "geschiedenis", "Een rest keert terug en bouwt de tempel en de muren weer op."],
    ["geboorte", "Geboorte van de Heere Jezus", "Lukas 2", "geschiedenis", "Het Woord is vlees geworden."],
    ["kruis", "Het kruis", "Mattheüs 27", "geschiedenis", "Christus draagt het oordeel over de zonde."],
    ["opstanding", "De opstanding", "Mattheüs 28", "geschiedenis", "De Heere is waarlijk opgestaan."],
    ["hemelvaart", "Hemelvaart", "Handelingen 1", "geschiedenis", "Christus vaart op naar de hemel; Hij zal op dezelfde wijze terugkomen."],
    ["pinksteren", "Pinksteren", "Handelingen 2", "geschiedenis", "De Heilige Geest wordt uitgestort."],
    ["gemeente", "De tijd van de gemeente", "Handelingen – nu", "nu", "Wij leven in het heden van Gods geduld: de tijd om tot bekering te komen (2 Petrus 3:9)."],
    ["wederkomst", "De wederkomst", "Mattheüs 24; 2 Petrus 3", "toekomst", "Christus komt terug als Rechter. Niemand weet de dag of het uur."],
    ["nieuwe-aarde", "Nieuwe hemel en nieuwe aarde", "Openbaring 21", "toekomst", "God maakt alle dingen nieuw; daar woont gerechtigheid."],
  ];
  var SOORT = { geschiedenis: "Geschiedenis", profetie: "Profetie", nu: "Nu", toekomst: "Verwachting – zonder datum" };
  function reis() {
    titel("De reis");
    thema(K.vandaag());
    var stand = lees("reisstand") || "jaar";
    var f = document.createDocumentFragment();
    f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · De reis"]), el("h1", { tekst: "De reis" }), el("p", { tekst: "Iedere zondag luisteren we naar Gods Woord. Ontdek hoe de preken met elkaar verbonden zijn, volg het kerkelijk jaar en ontdek de samenhang in de Bijbel." })])]));
    var w = el("div", { klas: "wrap inhoud" });
    var keuze = el("div", { klas: "reiskeuze", role: "group", "aria-label": "Weergave" });
    var vak = el("div");
    function teken(s) {
      bewaar("reisstand", s); leeg(vak);
      [].forEach.call(keuze.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-s") === s)); });
      if (s === "jaar") {
        var smal = window.matchMedia && window.matchMedia("(max-width: 640px)").matches;
        var pad = el("div", { klas: "jaarpad" + (smal ? " staand" : "") }); pad.innerHTML = jaarPad(true, smal); vak.appendChild(pad);
        vak.appendChild(el("p", { klas: "klein", style: "margin-top:10px", tekst: (smal || !window.matchMedia("(max-width: 960px)").matches ? "" : "Schuif opzij om het hele jaar te zien. ") + "Iedere gouden stip is een preek: tik om te openen. Zijn er twee diensten, dan staan er twee stippen naast elkaar." }));
        // tekstversie per periode
        var preken = (staat.start.preken || []).slice().sort(function (a, b) { return a.datum < b.datum ? -1 : 1; });
        var groepen = {};
        preken.forEach(function (p) { var per = periodeNu(p.datum); var k = per.naam || "Overig"; (groepen[k] = groepen[k] || []).push(p); });
        Object.keys(groepen).forEach(function (k) {
          var b = blok(k, []);
          var ul = el("ul");
          groepen[k].forEach(function (p) { var serie = (staat.start.series || []).filter(function (s) { return s.id === p.serie_id; })[0]; ul.appendChild(el("li", {}, [nav("preek/" + p.slug, p.titel), " — " + K.lang(p.datum) + " (" + (DIENST[p.dienst] || "").toLowerCase() + ")" + (serie ? " · serie: " + serie.naam : "")])); });
          b.appendChild(ul); vak.appendChild(b);
        });
        if (!preken.length) vak.appendChild(el("p", { tekst: "Zodra de eerste preek is verschenen, ziet u hem hier staan." }));
      } else {
        var preken2 = staat.start.preken || [];
        var ol = el("ol", { klas: "tijdlijn" });
        TIJDLIJN.forEach(function (t) {
          var bij = preken2.filter(function (p) { return p.tijdlijn && (p.tijdlijn.punten || []).indexOf(t[0]) >= 0; });
          var li = el("li", { klas: (t[3] === "toekomst" ? "toekomst" : t[3] === "profetie" ? "profetie" : "") + (bij.length ? " actief" : "") }, [el("span", { klas: "soort", tekst: SOORT[t[3]] }), el("h3", { tekst: t[1] }), el("p", { style: "margin:0", tekst: t[4] }), el("p", { klas: "klein", style: "margin:2px 0 0", tekst: t[2] })]);
          if (bij.length) { var pl = el("div", { klas: "preeklinks" }); bij.forEach(function (p) { pl.appendChild(nav("preek/" + p.slug, "Preek: " + p.titel)); }); li.appendChild(pl); }
          ol.appendChild(li);
        });
        // De reisgenoot uit het beeldmerk loopt één keer aan boven de tijdlijn en blijft dan staan (merk/, via merk.js).
        var band = el("div", { "aria-hidden": "true" });
        try { if (window.BRMerk) window.BRMerk.reisband(band); } catch (e) { /* zonder reisgenoot blijft de tijdlijn gewoon werken */ }
        vak.appendChild(blok("De Bijbelse tijdlijn", [band, el("p", { klas: "klein", tekst: "Geschiedenis staat in Bijbelse volgorde, zonder jaartallen. De wederkomst en de nieuwe aarde zijn Bijbelse verwachting: we weten dat ze komen, niet wanneer." }), ol]));
      }
    }
    [["jaar", "Kerkelijk jaar"], ["tijdlijn", "Bijbelse tijdlijn"]].forEach(function (x) { keuze.appendChild(el("button", { type: "button", "data-s": x[0], tekst: x[1], onclick: function () { teken(x[0]); } })); });
    w.appendChild(keuze); w.appendChild(vak);
    teken(stand);
    f.appendChild(w);
    return f;
  }

  // ---------- vaste preekschrijfkaarten (voor elke zondag) ----------
  /** Zes universele preekschrijfkaarten (versie 1.1) als vaste PDF's in /bijbelreis/gemeente/preekschrijfkaarten/.
   *  Niet in de app: daar kan niet geprint worden (zelfde keuze als bij de downloads per preek). */
  var KAARTEN_PAD = "/bijbelreis/gemeente/preekschrijfkaarten/";
  var KAARTEN = {
    jong: { naam: "4–8 jaar", sub: "Speels luisteren, tekenen en ontdekken.",
      kaarten: [["4-8-jaar-1-luisterkampioen", "Luisterkampioen", "Luisterwoorden, preekbingo en een geheime missie.", 233],
        ["4-8-jaar-2-bijbeldetective", "Bijbeldetective", "Speuren in de Bijbellezing en ontdekken wie God is.", 169],
        ["4-8-jaar-3-ik-doe-mee", "Ik doe mee!", "Liedjes, meedoen in de dienst en een preekstrip.", 208]] },
    oud: { naam: "9–13 jaar", sub: "Serieus verwerken: noteren, onderzoeken en doordenken.",
      kaarten: [["9-13-jaar-1-preeknotities", "Preeknotities.", "Luister. Begrijp. Onthoud.", 83],
        ["9-13-jaar-2-onderzoek", "Onderzoek.", "Lees. Vergelijk. Ontdek.", 84],
        ["9-13-jaar-3-denk-verder", "Denk verder.", "Overdenk. Pas toe. Bid.", 85]] },
  };
  function kaartLink(bestand, titel, onder) {
    return el("a", { klas: "download", href: KAARTEN_PAD + bestand + ".pdf", target: "_blank", rel: "noopener" }, [
      el("span", { klas: "download-pict", "aria-hidden": "true", tekst: "PDF" }),
      el("span", {}, [el("b", { tekst: titel }), el("small", { tekst: onder })]),
    ]);
  }
  /** Kort blok op de kinder- of tienerpagina: de drie kaarten van die leeftijd en een link naar alle kaarten. */
  function vasteKaarten(groep) {
    if (APP) return null;
    var G = KAARTEN[groep];
    return blok("Preekschrijfkaarten", [
      el("p", { tekst: "Vaste kaarten voor elke zondag, " + G.naam + ". Print er een en neem hem mee naar de kerk." }),
      el("ul", { klas: "downloads" }, G.kaarten.map(function (k) { return el("li", {}, [kaartLink(k[0], k[1], G.naam + " · PDF, " + k[3] + " kB")]); })),
      el("p", { klas: "klein" }, [nav("preekschrijfkaarten", "Alle preekschrijfkaarten bekijken →")]),
    ], "downloads-blok");
  }
  function preekschrijfkaarten() {
    titel("Preekschrijfkaarten");
    var f = document.createDocumentFragment();
    f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · Preekschrijfkaarten"]), el("h1", { tekst: "Preekschrijfkaarten" }), el("p", { tekst: "Zes vaste kaarten om tijdens de preek mee te luisteren, te schrijven en te tekenen. Ze passen bij elke zondag, ochtend of middag. Print dubbelzijdig op A4 (lange zijde)." })])]));
    var w = el("div", { klas: "wrap inhoud" });
    if (APP) {
      w.appendChild(blok("", [el("p", { tekst: "De preekschrijfkaarten zijn om te printen. Open bijbelreis.nl/" + KERK + "/preekschrijfkaarten op een computer of laptop." })]));
    } else {
      ["jong", "oud"].forEach(function (g) {
        var G = KAARTEN[g];
        var raster = el("ul", { klas: "kaartraster" }, G.kaarten.map(function (k) {
          return el("li", {}, [el("a", { klas: "kaartvoorbeeld", href: KAARTEN_PAD + k[0] + ".pdf", target: "_blank", rel: "noopener" }, [
            el("img", { src: KAARTEN_PAD + k[0] + ".webp", alt: "Voorkant van de kaart " + k[1], width: "480", height: "679", loading: "lazy", decoding: "async" }),
            el("span", {}, [el("b", { tekst: k[1] }), el("small", { tekst: k[2] }), el("em", { tekst: "PDF, 2 pagina's, " + k[3] + " kB" })]),
          ])]);
        }));
        w.appendChild(blok(G.naam, [el("p", { tekst: G.sub }), raster], "downloads-blok"));
      });
    }
    f.appendChild(w);
    return f;
  }

  // ---------- kleurplaat ----------
  /** Klein voorbeeld van een kleurplaat voor de keuzelijst: de snelle versie (WebP, anders JPEG), anders het origineel. */
  function kpVoorbeeld(id, beelden) {
    var v = (beelden && beelden[id]) || [], webp = null, jpg = null;
    v.forEach(function (x) { if (x.f === "webp") webp = webp || x; else jpg = jpg || x; });
    var img = el("img", { src: beeld("/kleurplaat/" + (jpg ? jpg.id : id) + ".jpg"), alt: "", loading: "lazy", decoding: "async", width: "864", height: "1088" });
    if (!webp) return img;
    return el("picture", {}, [el("source", { type: "image/webp", srcset: beeld("/kleurplaat/" + webp.id + ".webp") }), img]);
  }
  function paginaSvg(woorden, variant, onderschrift, beeldUrl) {
    var W = 1000, H = 1414;
    var binnen = beeldUrl
      ? '<image href="' + beeldUrl + '" x="70" y="150" width="860" height="1090" preserveAspectRatio="xMidYMid meet"/>'
      : '<g transform="translate(70 150)"><svg x="0" y="0" width="860" height="1090" viewBox="0 0 860 1090">' + GM.teken.scene({ woorden: woorden, breedte: 860, hoogte: 1090, modus: "lijn", variant: variant, kaarsen: 1 }) + "</svg></g>";
    var tekst = '<text x="500" y="105" text-anchor="middle" font-family="Georgia, serif" font-size="46" fill="#111">Reis met ons mee</text>' +
      (onderschrift ? '<text x="500" y="1320" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="30" fill="#111">' + esc(onderschrift) + "</text>" : "") +
      '<text x="500" y="1372" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="18" fill="#555">bijbelreis.nl/' + KERK + "</text>";
    var rand = '<rect x="34" y="34" width="932" height="1346" rx="28" fill="none" stroke="#111" stroke-width="5"/>';
    return GM.teken.svg(rand + tekst + binnen, W, H, "lijn", ' role="img" aria-label="Kleurplaat"');
  }
  function zwartWit(url) {
    // Een getekende afbeelding (AI) omzetten naar zuiver zwart-wit: geen grijze vlakken.
    return new Promise(function (ok, fout) {
      var img = new Image(); img.crossOrigin = "anonymous";
      img.onload = function () {
        var c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
        var x = c.getContext("2d"); x.drawImage(img, 0, 0);
        var d = x.getImageData(0, 0, c.width, c.height), p = d.data;
        for (var i = 0; i < p.length; i += 4) { var l = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; var v = l < 150 ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
        x.putImageData(d, 0, 0);
        ok(c.toDataURL("image/png"));
      };
      img.onerror = function () { fout(new Error("Laden mislukt")); };
      img.src = url;
    });
  }
  function kleurplaat() {
    titel("Kleurplaat");
    var params = new URLSearchParams(location.search || (location.hash.split("?")[1] || ""));
    var slug = params.get("preek") || ((dezeWeek()[0] || {}).slug);
    var f = document.createDocumentFragment();
    f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · Kleurplaat"]), el("h1", { tekst: "Kleurplaat" }), el("p", { tekst: "Kies een kleurplaat bij de preek, of maak er zelf een met woorden uit de preek. Je kunt hem printen of bewaren als PDF." })])]));
    var w = el("div", { klas: "wrap inhoud" });
    var opbouw = el("div", { klas: "kp-opbouw" });
    var links = el("div"), rechts = el("div");
    var gekozen = (params.get("w") || "").split(",").filter(GM.teken.kent).slice(0, 4), variant = +(params.get("v") || 0), ai = null;
    // Kleurplaatscènes bij de preek: in het beheer gekozen lijntekeningen (één samenhangend tafereel per scène).
    var scene = params.get("kp") !== null && params.get("kp") !== "" ? +params.get("kp") : null;
    var sceneVak = el("div", { klas: "kp-scenes", role: "group", "aria-label": "Kleurplaten bij de preek" });
    var sceneKop = el("h2", { tekst: "1. Kies een kleurplaat" }), woordKop = el("h2", { tekst: "1. Kies je woorden" });
    var sceneDeel = el("div", { hidden: true }, [sceneKop, sceneVak]);
    var onderschrift = "";
    var woordenVak = el("div", { klas: "kp-woorden", role: "group", "aria-label": "Woorden uit de preek" });
    var papier = el("div", { klas: "kp-papier print-doel" });
    var meld = el("p", { klas: "act-melding", role: "status", "aria-live": "polite" });
    function teken() {
      [].forEach.call(woordenVak.children, function (b) { b.setAttribute("aria-pressed", String(scene === null && gekozen.indexOf(b.getAttribute("data-w")) >= 0)); });
      [].forEach.call(sceneVak.children, function (b) { b.setAttribute("aria-pressed", String(scene !== null && +b.getAttribute("data-n") === scene)); });
      papier.innerHTML = paginaSvg(gekozen, variant, onderschrift, ai);
    }
    function kies(woord) {
      if (scene !== null) { scene = null; gekozen = []; } // van een getekende kleurplaat naar zelf samenstellen
      var i = gekozen.indexOf(woord);
      if (i >= 0) gekozen.splice(i, 1);
      else if (gekozen.length >= 4) { meld.textContent = "Je kunt hoogstens vier woorden kiezen. Haal er eerst één weg."; return; }
      else gekozen.push(woord);
      ai = null; meld.textContent = ""; teken();
    }
    function woordKnop(woord) { return el("button", { type: "button", klas: "chip", "data-w": woord, "aria-pressed": "false", tekst: woord, onclick: function () { kies(woord); } }); }
    links.appendChild(sceneDeel);
    links.appendChild(woordKop);
    links.appendChild(woordenVak);
    var zoekIn = el("input", { type: "text", id: "kpZoek", list: "kpLijst", autocomplete: "off", maxlength: "20", "aria-describedby": "kpZoekUitleg", placeholder: "Bijvoorbeeld: duif" });
    var dl = el("datalist", { id: "kpLijst" }); GM.teken.woorden.forEach(function (x) { dl.appendChild(el("option", { value: x })); });
    links.appendChild(el("label", { for: "kpZoek", tekst: "Zelf een woord zoeken", style: "font-weight:650;display:block;margin-bottom:6px" }));
    links.appendChild(el("div", { klas: "kp-zoek" }, [zoekIn, dl, el("button", { type: "button", klas: "knop knop-zacht", tekst: "Voeg toe", onclick: function () {
      var v = zoekIn.value.toLowerCase().trim();
      if (!GM.teken.kent(v)) { meld.textContent = "Dat woord kennen we (nog) niet. Kies een woord uit de lijst die verschijnt als je typt."; return; }
      if (!woordenVak.querySelector('[data-w="' + v + '"]')) woordenVak.appendChild(woordKnop(v));
      zoekIn.value = ""; if (scene !== null || gekozen.indexOf(v) < 0) kies(v);
    } })]));
    links.appendChild(el("p", { id: "kpZoekUitleg", klas: "klein", tekst: "Alleen woorden uit onze tekenset: zo past de plaat altijd bij de Bijbel en komt er niets vreemds op." }));
    links.appendChild(meld);
    var acties = el("div", { klas: "kp-acties" });
    var variantKnop = el("button", { type: "button", klas: "knop knop-zacht", tekst: "Andere variant", onclick: function () { if (scene !== null) { scene = null; if (!gekozen.length) gekozen = standaard.slice(0, 3); } variant++; ai = null; teken(); } });
    acties.appendChild(variantKnop);
    if (APP) {
      var maakLink = function () { return "https://bijbelreis.nl/" + KERK + "/kleurplaat?" + (scene !== null ? "kp=" + scene : "w=" + encodeURIComponent(gekozen.join(",")) + "&v=" + variant) + (slug ? "&preek=" + slug : ""); };
      var a = el("a", { klas: "knop", href: "#", target: "_blank", rel: "noopener", tekst: "Printen of bewaren (in Safari)" });
      a.addEventListener("click", function () { a.href = maakLink(); });
      acties.appendChild(a);
    } else {
      acties.appendChild(el("button", { type: "button", klas: "knop", tekst: "Afdrukken", onclick: function () { document.body.classList.add("print-kleurplaat"); setTimeout(function () { window.print(); document.body.classList.remove("print-kleurplaat"); }, 50); } }));
      acties.appendChild(el("button", { type: "button", klas: "knop knop-rand", style: "color:var(--accent-tekst)", tekst: "Bewaar als PDF", onclick: function () {
        meld.textContent = "PDF wordt gemaakt…";
        GM.pdf.svgNaarJpeg(paginaSvg(gekozen, variant, onderschrift, ai), 1654, 2339, 0.9).then(function (j) { GM.pdf.bewaar(GM.pdf.maak([j], "Kleurplaat"), "kleurplaat-" + (scene !== null ? "preek-" + (scene + 1) : gekozen.join("-") || "reis") + ".pdf"); meld.textContent = "De PDF staat in je downloads."; }).catch(function () { meld.textContent = "Het maken van de PDF lukte niet. Gebruik Afdrukken."; });
      } }));
    }
    if (staat.start.kerk.ai_kleurplaat) {
      acties.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Laat een tekening maken (proef)", onclick: function () {
        if (!gekozen.length) { meld.textContent = "Kies eerst een of meer woorden."; return; }
        meld.textContent = "De tekening wordt gemaakt. Dat duurt even…";
        stuur("/kleurplaat/maak", { woorden: gekozen }).then(function (j) { return zwartWit(beeld("/kleurplaat/" + j.id + ".jpg")); }).then(function (url) { ai = url; teken(); meld.textContent = "Klaar. Past hij niet goed? Kies ‘Andere variant’ voor een plaat uit de tekenset."; }).catch(function (e) { meld.textContent = e.message || "Het lukte nu niet. De tekenset werkt altijd."; });
      } }));
    }
    rechts.appendChild(el("h2", { tekst: "2. Je kleurplaat" }));
    rechts.appendChild(papier);
    rechts.appendChild(acties);
    opbouw.appendChild(links); opbouw.appendChild(rechts);
    w.appendChild(opbouw);
    var voorbeelden = blok("Klaar om te kleuren", [el("p", { tekst: "Goedgekeurde kleurplaten bij deze preek: tik er een aan om hem te openen." })]);
    voorbeelden.hidden = true; // pas tonen als er iets in staat
    var vb = el("div", { klas: "kp-voorbeelden" });
    voorbeelden.appendChild(vb);
    w.appendChild(voorbeelden);
    f.appendChild(w);
    // woorden uit de preek
    var standaard = [];
    function kiesScene(n, sc) {
      meld.textContent = "De kleurplaat wordt klaargezet…";
      return zwartWit(beeld("/kleurplaat/" + sc.beeld_id + ".jpg")).then(function (u) { scene = n; ai = u; meld.textContent = ""; teken(); }, function () { meld.textContent = "Deze kleurplaat kon niet worden geladen. Probeer het opnieuw of maak er zelf een."; });
    }
    var start = function (p) {
      var kp = (p && p.inhoud.kleurplaat) || {};
      var woorden = (kp.woorden || ["licht", "sterren", "nieuwe aarde", "kerk", "regenboog", "familie", "hoop"]).filter(GM.teken.kent);
      onderschrift = kp.onderschrift || "";
      gekozen.forEach(function (g) { if (woorden.indexOf(g) < 0) woorden.push(g); });
      woorden.forEach(function (x) { woordenVak.appendChild(woordKnop(x)); });
      standaard = woorden;
      var scenes = (kp.scenes || []).map(function (sc, n) { return { sc: sc, n: n }; }).filter(function (x) { return x.sc.beeld_id; });
      if (scenes.length) {
        sceneDeel.hidden = false;
        woordKop.textContent = "Of maak er zelf een met woorden";
        scenes.forEach(function (x) {
          var b = el("button", { type: "button", klas: "kp-scene", "data-n": String(x.n), "aria-pressed": "false" }, [kpVoorbeeld(x.sc.beeld_id, p && p.beelden), el("span", { tekst: x.sc.titel || "Kleurplaat" })]);
          b.addEventListener("click", function () { kiesScene(x.n, x.sc).then(function () { if (matchMedia("(max-width: 760px)").matches) papier.scrollIntoView({ behavior: "smooth", block: "start" }); }); });
          sceneVak.appendChild(b);
        });
      }
      var eerste = scenes.filter(function (x) { return x.n === scene; })[0] || (!gekozen.length && scenes[0]);
      if (!gekozen.length) gekozen = woorden.slice(0, 3);
      if (eerste) { scene = eerste.n; teken(); kiesScene(eerste.n, eerste.sc); } else { scene = null; teken(); }
      // Vaste combinaties uit de tekenset alleen als er (nog) geen getekende kleurplaten bij de preek zijn.
      var sets = scenes.length ? [] : kp.sets || [woorden.slice(0, 3), woorden.slice(2, 5), [woorden[0], woorden[3], woorden[5]].filter(Boolean)];
      sets.forEach(function (s, n) {
        var b = el("button", { type: "button", "aria-label": "Kleurplaat met " + s.join(", ") });
        b.innerHTML = paginaSvg(s, n + 3, onderschrift);
        voorbeelden.hidden = false;
        b.addEventListener("click", function () { gekozen = s.slice(0, 4); variant = n + 3; ai = null; scene = null; [].forEach.call(woordenVak.querySelectorAll(".chip"), function () {}); s.forEach(function (x) { if (!woordenVak.querySelector('[data-w="' + x + '"]')) woordenVak.appendChild(woordKnop(x)); }); teken(); papier.scrollIntoView({ behavior: "smooth", block: "center" }); });
        vb.appendChild(b);
      });
      haal("/kleurplaten").then(function (j) {
        (j.kleurplaten || []).filter(function (k) { return !k.preek || k.preek === slug; }).forEach(function (k) {
          var b = el("button", { type: "button", "aria-label": "Kleurplaat: " + k.titel }, [el("img", { src: beeld("/kleurplaat/" + k.id + ".jpg"), alt: "" })]);
          b.addEventListener("click", function () { zwartWit(beeld("/kleurplaat/" + k.id + ".jpg")).then(function (u) { ai = u; scene = null; teken(); papier.scrollIntoView({ behavior: "smooth", block: "center" }); }); });
          vb.appendChild(b);
          voorbeelden.hidden = false;
        });
      }).catch(function () {});
    };
    if (slug) preek(slug).then(start, function () { start(null); }); else start(null);
    return f;
  }

  // ---------- prikbord ----------
  function mijnInzendingen() { return leesJson("inzendingen") || []; }
  function prikbord() {
    titel("Prikbord");
    var kerk = staat.start.kerk;
    var f = document.createDocumentFragment();
    f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", kerk.naam), " · Prikbord"]), el("h1", { tekst: "Het prikbord" }), el("p", { tekst: "Ingekleurde platen van kinderen uit de gemeente. Zonder namen: alleen de tekening telt." })])]));
    var w = el("div", { klas: "wrap inhoud" });
    var bord = el("div", { klas: "prikbord" }, [el("p", { klas: "laden", tekst: "Even laden…" })]);
    w.appendChild(bord);
    haal("/prikbord").then(function (j) {
      leeg(bord);
      if (!j.open) { bord.appendChild(el("div", { klas: "pb-leeg" }, [el("h2", { tekst: "Binnenkort open" }), el("p", { tekst: "Het prikbord gaat open zodra alles klaar is. Je kunt je tekening nu al insturen; die wordt eerst bekeken." })])); return; }
      if (!j.tekeningen.length) { bord.appendChild(el("div", { klas: "pb-leeg" }, [el("h2", { tekst: "Nog leeg" }), el("p", { tekst: "Wees de eerste: stuur hieronder je ingekleurde plaat in." })])); return; }
      var groepen = {};
      j.tekeningen.forEach(function (t) { var k = t.preek ? t.titel + "|" + t.datum : "Overig|"; (groepen[k] = groepen[k] || []).push(t); });
      Object.keys(groepen).forEach(function (k, gi) {
        var kop = k.split("|");
        var g = el("section", { klas: "pb-groep" }, [el("h3", { tekst: kop[0] + (kop[1] ? " · " + K.kort(kop[1]) : "") })]);
        var rij = el("div", { klas: "pb-rij" });
        groepen[k].forEach(function (t, n) {
          var b = el("button", { type: "button", klas: "lijstje", style: "--draai:" + (((n * 7 + gi * 3) % 7) - 3) + "deg", "aria-label": "Bekijk tekening " + (n + 1) }, [el("img", { src: beeld("/prikbord/" + t.id + ".jpg"), alt: "Ingekleurde plaat", loading: "lazy" })]);
          b.addEventListener("click", function () { detail(t); });
          rij.appendChild(b);
        });
        g.appendChild(rij); bord.appendChild(g);
      });
    }).catch(function () { leeg(bord); bord.appendChild(el("div", { klas: "pb-leeg" }, [el("p", { tekst: "Het prikbord kon niet worden geladen." })])); });
    if (kerk.inzenden_open) w.appendChild(inzenden());
    var mijn = mijnInzendingen();
    var mb = blok("Mijn inzendingen", [el("p", { klas: "klein", tekst: "Alleen op dit apparaat bewaard. Met de code kun je een tekening altijd weer verwijderen, ook van een ander apparaat." })]);
    var ul = el("ul");
    mijn.forEach(function (m) {
      ul.appendChild(el("li", {}, ["Nummer " + m.id + " · code ", el("span", { klas: "code", tekst: m.code }), " ", el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Verwijder", onclick: function () {
        if (!confirm("Deze tekening verwijderen?")) return;
        stuur("/inzending/verwijder", { id: m.id, code: m.code }).then(function () { bewaar("inzendingen", JSON.stringify(mijnInzendingen().filter(function (x) { return x.id !== m.id; }))); toon(); }).catch(function (e) { alert(e.message); });
      } })]));
    });
    if (mijn.length) mb.appendChild(ul);
    var idIn = el("input", { id: "wegId", inputmode: "numeric", style: "min-height:44px;border-radius:10px;border:1px solid var(--lijn-sterk);padding:0 10px;width:110px" });
    var codeIn = el("input", { id: "wegCode", style: "min-height:44px;border-radius:10px;border:1px solid var(--lijn-sterk);padding:0 10px;width:220px" });
    var wm = el("p", { role: "status", "aria-live": "polite" });
    mb.appendChild(el("details", { klas: "vraag" }, [el("summary", { tekst: "Verwijderen met nummer en code" }), el("div", { klas: "antwoord" }, [el("label", { for: "wegId", tekst: "Nummer " }), idIn, " ", el("label", { for: "wegCode", tekst: " Code " }), codeIn, " ", el("button", { type: "button", klas: "knop knop-klein", tekst: "Verwijder", onclick: function () { stuur("/inzending/verwijder", { id: +idIn.value, code: codeIn.value }).then(function (j) { wm.textContent = j.melding; }).catch(function (e) { wm.textContent = e.message; }); } }), wm])]));
    w.appendChild(mb);
    f.appendChild(w);
    return f;
  }
  function detail(t) {
    var d = document.getElementById("detail");
    leeg(d);
    var meld = el("span", { role: "status", "aria-live": "polite", klas: "klein" });
    d.appendChild(el("img", { src: beeld("/prikbord/" + t.id + ".jpg"), alt: "Ingekleurde plaat" + (t.titel ? " bij de preek ‘" + t.titel + "’" : "") }));
    d.appendChild(el("div", { klas: "detail-balk" }, [
      el("span", { tekst: t.titel ? "Bij: " + t.titel : "" }),
      el("span", {}, [meld, " ", el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Meld deze tekening", onclick: function () { if (!confirm("Klopt er iets niet met deze tekening (bijvoorbeeld een naam of een persoon erop)? Dan halen we hem weg en kijken we opnieuw.")) return; stuur("/inzending/meld", { id: t.id }).then(function (j) { meld.textContent = j.melding; }).catch(function (e) { meld.textContent = e.message; }); } }), " ", el("button", { type: "button", klas: "knop knop-klein", tekst: "Sluiten", onclick: function () { d.close(); } })]),
    ]));
    if (d.showModal) d.showModal(); else d.setAttribute("open", "");
  }

  function inzenden() {
    var b = el("section", { klas: "blok", id: "inzenden", style: "margin-top:28px" }, [el("h2", { tekst: "Stuur je kleurplaat in" })]);
    var stappen = el("div", { klas: "stappen", "aria-hidden": "true" }, [el("span"), el("span"), el("span"), el("span")]);
    var vak = el("div"); b.appendChild(stappen); b.appendChild(vak);
    var bron = null, draai = 0, kader = null;
    function stap(n) { [].forEach.call(stappen.children, function (s, i) { s.classList.toggle("af", i < n); }); }
    function kiezen() {
      stap(1); leeg(vak);
      vak.appendChild(el("p", { tekst: "Voor ouders: maak een foto van alleen de tekening, op een tafel, zonder kinderen, gezichten of namen erop." }));
      var camera = el("input", { type: "file", accept: "image/*", capture: "environment", id: "fotoCamera", klas: "sr" });
      var kies = el("input", { type: "file", accept: "image/jpeg,image/png,image/heic,image/webp", id: "fotoKies", klas: "sr" });
      [camera, kies].forEach(function (inp) { inp.addEventListener("change", function () { if (inp.files && inp.files[0]) laad(inp.files[0]); }); });
      vak.appendChild(camera); vak.appendChild(kies);
      vak.appendChild(el("div", { klas: "held-knoppen" }, [el("label", { for: "fotoCamera", klas: "knop", role: "button", tabindex: "0", tekst: "Maak een foto" }), el("label", { for: "fotoKies", klas: "knop knop-zacht", role: "button", tabindex: "0", tekst: "Kies een foto" })]));
      [].forEach.call(vak.querySelectorAll("label[role=button]"), function (l) { l.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.getElementById(l.getAttribute("for")).click(); } }); });
    }
    function laad(file) {
      if (file.size > 25 * 1024 * 1024) { alert("Deze foto is te groot."); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { bron = img; draai = 0; bijsnijden(); };
      img.onerror = function () { alert("Deze foto kan niet worden geopend. Probeer een JPEG of PNG."); };
      img.src = url;
    }
    function gedraaid() {
      var c = document.createElement("canvas"), s = Math.min(1, 1800 / Math.max(bron.naturalWidth, bron.naturalHeight));
      var w = Math.round(bron.naturalWidth * s), h = Math.round(bron.naturalHeight * s);
      if (draai % 180) { c.width = h; c.height = w; } else { c.width = w; c.height = h; }
      var x = c.getContext("2d");
      x.translate(c.width / 2, c.height / 2); x.rotate((draai * Math.PI) / 180); x.drawImage(bron, -w / 2, -h / 2, w, h);
      return c;
    }
    function bijsnijden() {
      stap(2); leeg(vak);
      var src = gedraaid();
      var houder = el("div", { klas: "bijsnijden" });
      var toonC = el("canvas"); toonC.width = src.width; toonC.height = src.height; toonC.getContext("2d").drawImage(src, 0, 0);
      houder.appendChild(toonC);
      var k = el("div", { klas: "snijkader", tabindex: "0", "aria-label": "Uitsnede. Gebruik de pijltjes om te verschuiven, Shift + pijltjes om te vergroten of te verkleinen." }, [el("i", { "aria-hidden": "true" })]);
      houder.appendChild(k);
      kader = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
      function zet() { k.style.left = kader.x * 100 + "%"; k.style.top = kader.y * 100 + "%"; k.style.width = kader.w * 100 + "%"; k.style.height = kader.h * 100 + "%"; }
      zet();
      var sleep = null;
      k.addEventListener("pointerdown", function (e) { e.preventDefault(); k.setPointerCapture(e.pointerId); var r = houder.getBoundingClientRect(); sleep = { hoek: e.target.tagName === "I", sx: e.clientX, sy: e.clientY, k: Object.assign({}, kader), r: r }; });
      k.addEventListener("pointermove", function (e) {
        if (!sleep) return;
        var dx = (e.clientX - sleep.sx) / sleep.r.width, dy = (e.clientY - sleep.sy) / sleep.r.height;
        if (sleep.hoek) { kader.w = Math.max(0.15, Math.min(1 - sleep.k.x, sleep.k.w + dx)); kader.h = Math.max(0.15, Math.min(1 - sleep.k.y, sleep.k.h + dy)); }
        else { kader.x = Math.max(0, Math.min(1 - kader.w, sleep.k.x + dx)); kader.y = Math.max(0, Math.min(1 - kader.h, sleep.k.y + dy)); }
        zet();
      });
      k.addEventListener("pointerup", function () { sleep = null; });
      k.addEventListener("keydown", function (e) {
        var s = 0.02, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
        if (!d) return; e.preventDefault();
        if (e.shiftKey) { kader.w = Math.max(0.15, Math.min(1 - kader.x, kader.w + d[0])); kader.h = Math.max(0.15, Math.min(1 - kader.y, kader.h + d[1])); }
        else { kader.x = Math.max(0, Math.min(1 - kader.w, kader.x + d[0])); kader.y = Math.max(0, Math.min(1 - kader.h, kader.y + d[1])); }
        zet();
      });
      vak.appendChild(el("p", { tekst: "Sleep het kader zo dat alleen de tekening erin staat. Met het bolletje maak je het kader groter of kleiner." }));
      vak.appendChild(houder);
      vak.appendChild(el("div", { klas: "held-knoppen", style: "margin-top:14px" }, [
        el("button", { type: "button", klas: "knop knop-zacht", tekst: "Draai ↻", onclick: function () { draai = (draai + 90) % 360; bijsnijden(); } }),
        el("button", { type: "button", klas: "knop knop-zacht", tekst: "Andere foto", onclick: kiezen }),
        el("button", { type: "button", klas: "knop", tekst: "Verder", onclick: function () { controle(src); } }),
      ]));
    }
    function controle(src) {
      stap(3); leeg(vak);
      var sx = Math.round(kader.x * src.width), sy = Math.round(kader.y * src.height), sw = Math.round(kader.w * src.width), sh = Math.round(kader.h * src.height);
      var s = Math.min(1, 1600 / Math.max(sw, sh));
      var uit = el("canvas"); uit.width = Math.round(sw * s); uit.height = Math.round(sh * s);
      var x = uit.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, uit.width, uit.height); x.drawImage(src, sx, sy, sw, sh, 0, 0, uit.width, uit.height);
      var voorbeeld = el("img", { src: uit.toDataURL("image/jpeg", 0.85), alt: "Je uitsnede", style: "max-width:320px;width:100%;border-radius:8px;box-shadow:var(--schaduw)" });
      var v1 = el("input", { type: "checkbox", id: "v1" }), v2 = el("input", { type: "checkbox", id: "v2" }), v3 = el("input", { type: "checkbox", id: "v3" });
      var meld = el("p", { role: "status", "aria-live": "polite", klas: "act-melding" });
      var verstuur = el("button", { type: "button", klas: "knop", tekst: "Verstuur ter goedkeuring", disabled: true });
      [v1, v2, v3].forEach(function (c) { c.addEventListener("change", function () { verstuur.disabled = !(v1.checked && v2.checked && v3.checked); }); });
      verstuur.addEventListener("click", function () {
        verstuur.disabled = true; meld.textContent = "Bezig met versturen…";
        var q = 0.85, data = uit.toDataURL("image/jpeg", q);
        while (data.length > 1.9e6 && q > 0.4) { q -= 0.1; data = uit.toDataURL("image/jpeg", q); }
        stuur("/inzending", { beeld: data, bevestigd: true, preek: (dezeWeek()[0] || {}).slug || null }).then(function (j) {
          var lijst = mijnInzendingen(); lijst.unshift({ id: j.id, code: j.code, tijd: Date.now() }); bewaar("inzendingen", JSON.stringify(lijst.slice(0, 30)));
          klaar(j);
        }).catch(function (e) { meld.textContent = e.message; verstuur.disabled = false; });
      });
      vak.appendChild(el("div", { klas: "blok-rij" }, [el("div", {}, [voorbeeld]), el("div", { klas: "vinkjes" }, [
        el("label", { for: "v1" }, [v1, "Op de foto staat alleen de tekening: geen kinderen, gezichten of andere personen."]),
        el("label", { for: "v2" }, [v2, "Er staan geen namen, leeftijden, adressen of andere gegevens op (ook niet op de achterkant of in een hoekje)."]),
        el("label", { for: "v3" }, [v3, "Ik ben ouder of verzorger en geef toestemming om de tekening na goedkeuring op het prikbord te tonen."]),
        el("p", { klas: "klein", tekst: "De foto wordt opnieuw opgeslagen zonder locatie- en toestelgegevens. Iedere tekening wordt eerst bekeken. Je kunt hem altijd weer verwijderen." }),
        verstuur, meld,
      ])]));
      vak.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", style: "margin-top:10px", tekst: "Terug", onclick: bijsnijden }));
    }
    function klaar(j) {
      stap(4); leeg(vak);
      vak.appendChild(el("h3", { tekst: "Dank je wel!" }));
      vak.appendChild(el("p", { tekst: j.melding }));
      vak.appendChild(el("p", {}, ["Nummer ", el("strong", { tekst: String(j.id) }), " · verwijdercode ", el("span", { klas: "code", tekst: j.code })]));
      vak.appendChild(el("p", { klas: "klein", tekst: "De code staat ook onder ‘Mijn inzendingen’ op dit apparaat. Bewaar hem als je de tekening later vanaf een ander apparaat wilt verwijderen." }));
      vak.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Nog een tekening insturen", onclick: kiezen }));
    }
    kiezen();
    return b;
  }

  // ---------- over ----------
  function over() {
    titel("Over deze site");
    var f = document.createDocumentFragment();
    f.appendChild(el("section", { klas: "paginakop" }, [el("div", { klas: "wrap" }, [el("p", { klas: "kruimel" }, [nav("", staat.start.kerk.naam), " · Over"]), el("h1", { tekst: "Over deze site" }), el("p", { tekst: "Hoe ‘Reis met ons mee’ werkt, wat we wel en niet bewaren, en wie het maakt." })])]));
    var w = el("div", { klas: "wrap inhoud smal" });
    w.appendChild(blok("Wat is dit?", [el("p", { tekst: "Elke zondag luistert de gemeente naar Gods Woord. Hier wordt de preek uitgewerkt voor kinderen, tieners, volwassenen en wie verder wil lezen, zodat we er door de week samen mee verder kunnen. De Bijbel is leidend; de preek is het vertrekpunt." })]));
    w.appendChild(blok("Hoe komt de inhoud tot stand?", [lijst([
      "Uitgangspunt is de preek: een opname, transcriptie of aantekeningen.",
      "Daarvan wordt een samenvatting en een uitwerking per leeftijd gemaakt, soms met hulp van AI.",
      "Alles wordt gecontroleerd en goedgekeurd vóór het verschijnt. Pas dan staat het hier.",
      "We maken steeds zichtbaar wat Bijbeltekst is, wat uit de preek komt, wat samenvatting is en wat uitleg of verwerking. AI schrijft nooit iets toe aan de predikant.",
      "Bijbelteksten zijn uit de Herziene Statenvertaling © Stichting HSV en Royal Jongbloed 2010–2017. Lees ook in uw eigen Bijbel.",
    ])]));
    if (APP) w.appendChild(blok("Privacy", [lijst([
      "Je hebt geen account nodig. Er zijn geen cookies, geen advertenties en geen volgsoftware.",
      "De app haalt de uitwerking van de preken op van bijbelreis.nl. Daarbij wordt niets over jou opgeslagen.",
      "Aantekeningen, keuzes en ‘gedaan’-vinkjes blijven alleen op je eigen apparaat.",
      "In de app kun je niets insturen. Kleurplaten insturen en het prikbord staan alleen op de website.",
    ])]));
    else w.appendChild(blok("Privacy", [lijst([
      "Je hebt geen account nodig en we gebruiken geen cookies voor bezoekers, geen advertenties en geen volgsoftware.",
      "De website telt zelf, zonder te weten wie je bent, hoeveel bezoeken er zijn, hoe lang ze duren en welke onderdelen (zoals Kinderen of Woensdag) worden geopend. Je IP-adres wordt niet bewaard. Staat ‘niet volgen’ aan in je browser, dan word je niet geteld. De app telt niets.",
      "Aantekeningen, keuzes en ‘gedaan’-vinkjes blijven alleen op je eigen apparaat.",
      "Kleurplaten insturen: alleen een foto van de tekening, zonder namen of personen. De foto wordt opnieuw opgeslagen zonder locatie- en toestelgegevens, eerst bekeken door de beheerder, en pas na goedkeuring getoond. Afgewezen foto's worden meteen gewist; niet beoordeelde inzendingen na 30 dagen; goedgekeurde na een jaar.",
      "Verwijderen kan altijd met het nummer en de code die je na het insturen krijgt (Prikbord → Mijn inzendingen). Of mail de beheerder via de kerk.",
      "Om misbruik te voorkomen tellen we kort hoe vaak er vanaf een adres iets wordt ingestuurd. Daarvoor bewaren we geen IP-adres, maar een onleesbare code die elke dag verandert.",
    ])]));
    // Alleen zolang de omgeving niet openbaar is, of voor wie al een code gebruikt (om hem te kunnen weghalen).
    if (!(staat.start && staat.start.openbaar) || code()) w.appendChild(blok("Voorvertoning", [el("p", { tekst: "Heb je van de beheerder een voorvertoningscode gekregen? Vul hem hier in om de inhoud te bekijken die nog niet openbaar is. De code blijft alleen op dit apparaat." }), codeVak(function () { toon(); })]));
    if (!APP) w.appendChild(blok("De app", [el("p", { tekst: "Bijbelreis is ook een gratis app voor iPhone en iPad, met ‘Reis met ons mee’ erin. " }, [el("a", { href: "https://apps.apple.com/nl/app/bijbelreis/id6835958573", tekst: "Download Bijbelreis in de App Store" })])]));
    w.appendChild(blok("Gemaakt door", [el("p", { tekst: "Bijbelreis is gemaakt door Denckh. De omgeving ‘Reis met ons mee’ is ontwikkeld voor de Sionkerk in Houten." })]));
    f.appendChild(w);
    return f;
  }

  // ---------- binnenkort (nog niet openbaar) ----------
  function binnenkort(kerk) {
    thema(K.vandaag());
    titel("");
    return el("section", { klas: "held binnenkort" }, [sterrenVeld(), el("div", { klas: "wrap", style: "position:relative;z-index:1;padding:60px 16px" }, [
      el("span", { klas: "periode-chip" }, [el("b"), kerk.naam + " " + kerk.plaats]),
      el("h1", {}, ["Reis met ", el("em", { tekst: "ons" }), " mee"]),
      el("p", { klas: "ondertitel", style: "margin:0 auto 24px", tekst: "Samen ontdekken wat God ons door Zijn Woord leert. Op zondag, thuis en onderweg. Binnenkort te vinden op deze plek." }),
      el("a", { klas: "knop knop-licht", href: APP ? "/" : "/", tekst: "Naar de Bijbelreis" }),
      el("details", { klas: "codedetails" }, [el("summary", { tekst: "Ik heb een voorvertoningscode" }), codeVak(function () { toon(); })]),
    ])]);
  }

  // ---------- tonen ----------
  var eerste = true;
  function toon() {
    var r = route();
    if (openBoek) { openBoek.ruimOp(); openBoek = null; }
    if (GM.voorlees) GM.voorlees.stop();
    var delen = r.split("/");
    var p0 = delen[0];
    var klaar = function (inhoud) {
      leeg(main);
      document.body.className = "";
      if (GROEPEN[p0]) document.body.classList.add("groep-" + p0);
      if (inhoud) main.appendChild(inhoud);
      tekenNav(r);
      // Voor de bezoekmeting op de website (bijbelreis/bezoek.js): alleen wélk onderdeel, niet welke preek. In de app
      // luistert niemand.
      try { document.dispatchEvent(new CustomEvent("gemeente:onderdeel", { detail: p0 || "start" })); } catch (e) { /* oude browser */ }
      if (!eerste) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
      eerste = false;
    };
    var fout = function (e) { klaar(el("div", { klas: "wrap inhoud" }, [el("h1", { tekst: "Niet gevonden" }), el("p", { tekst: (e && e.message) || "Deze pagina bestaat niet (meer)." }), nav("", "Naar de start")])); };
    var start = staat.start ? Promise.resolve(staat.start) : laadStart();
    start.then(function (s) {
      if (s.binnenkort) { leeg(main); main.appendChild(binnenkort(s.kerk)); document.getElementById("nav").textContent = ""; if (menuPaneel) { leeg(menuPaneel); sluitMenu(false); } if (menuKnop) menuKnop.hidden = true; return; }
      if (!p0) return klaar(home());
      if (p0 === "reis") return klaar(reis());
      if (p0 === "kleurplaat") return klaar(kleurplaat());
      if (p0 === "prikbord") return klaar(prikbord());
      if (p0 === "over") return klaar(over());
      if (p0 === "preekschrijfkaarten") return klaar(preekschrijfkaarten());
      if (p0 === "woensdag") return woensdag(delen[1]).then(klaar, fout);
      if (p0 === "preek" && delen[1]) return preek(delen[1]).then(function (p) { klaar(preekPagina(p)); }, fout);
      if (GROEPEN[p0]) {
        var slug = delen[1] || (dezeWeek()[0] || {}).slug;
        if (!slug) return klaar(el("div", { klas: "wrap inhoud" }, [el("p", { tekst: "Er is nog geen preek gepubliceerd." })]));
        return preek(slug).then(function (p) { titel(GROEPEN[p0].naam + " · " + p.titel); thema(p.datum); klaar({ kinderen: kinderen, tieners: tieners, volwassenen: volwassenen, verdieping: verdieping }[p0](p)); }, fout);
      }
      fout();
    }).catch(function (e) {
      leeg(main);
      main.appendChild(el("div", { klas: "wrap inhoud" }, [el("h1", { tekst: "Even geen verbinding" }), el("p", { tekst: "De inhoud kon niet worden geladen. Controleer je internetverbinding en probeer het opnieuw." }), el("button", { type: "button", klas: "knop", tekst: "Opnieuw", onclick: function () { staat.start = null; toon(); } })]));
      void e;
    });
  }
  toon();
})();
