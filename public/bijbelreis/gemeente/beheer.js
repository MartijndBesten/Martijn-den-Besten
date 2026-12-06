/* Beheer van ‘Bijbelreis – Reis met ons mee’ (/<kerk>/beheer). Alles wordt server-side gecontroleerd; deze pagina is
   alleen de bediening. Workflow: Concept → Gegenereerd → Gecontroleerd → Goedgekeurd → Ingepland → Gepubliceerd. */
(function () {
  "use strict";
  var GM = window.GM, el = GM.el, K = GM.kerkjaar;
  var KERK = document.documentElement.getAttribute("data-kerk") || "sionkerk";
  var API = "/api/g/" + KERK + "/beheer";
  var PUB = "/api/g/" + KERK;
  var main = document.getElementById("hoofd"), tabs = document.getElementById("tabs");
  var data = null, tab = location.hash.replace("#", "") || "week";

  function vraag(methode, pad, body) {
    return fetch(API + pad, { method: methode, credentials: "same-origin", headers: Object.assign({ "X-Bijbelreis": "beheer" }, body ? { "Content-Type": "application/json" } : {}), body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().catch(function () { return { ok: false, melding: "Onverwacht antwoord (" + r.status + ")" }; }).then(function (j) { if (r.status === 401 && pad !== "/inloggen") { inloggen(); throw new Error("Log opnieuw in."); } if (!r.ok) throw Object.assign(new Error(j.melding || "Fout"), { data: j, status: r.status }); return j; }); });
  }
  var get = function (p) { return vraag("GET", p); }, post = function (p, b) { return vraag("POST", p, b || {}); }, put = function (p, b) { return vraag("PUT", p, b); };
  function leeg(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function melding(soort, tekst, lijst) { return el("div", { klas: "melding " + soort, role: soort === "fout" ? "alert" : "status" }, [tekst, lijst && lijst.length ? el("ul", {}, lijst.map(function (x) { return el("li", { tekst: x }); })) : null]); }
  function veld(label, invoer, hint) { var id = invoer.id || "v" + Math.random().toString(36).slice(2, 8); invoer.id = id; return el("div", { klas: "veld" }, [el("label", { for: id, tekst: label }), invoer, hint ? el("span", { klas: "hint", tekst: hint }) : null]); }
  function tijd(t) { return t ? new Date(t * 1000).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" }) : "—"; }
  var STATUSNAAM = { concept: "Concept", gegenereerd: "Gegenereerd", gecontroleerd: "Gecontroleerd", goedgekeurd: "Goedgekeurd", ingepland: "Ingepland", gepubliceerd: "Gepubliceerd", ingetrokken: "Ingetrokken" };
  function statusChip(s) { return el("span", { klas: "status " + s, tekst: STATUSNAAM[s] || s }); }

  // ---------- inloggen ----------
  function inloggen() {
    tabs.hidden = true; document.getElementById("uitloggen").hidden = true;
    leeg(main);
    var inp = el("input", { type: "password", autocomplete: "current-password", id: "sleutel" });
    var m = el("div");
    var f = el("form", { klas: "bh-kaart inlog" }, [el("h2", { tekst: "Inloggen op het beheer" }), veld("Beheersleutel", inp, "De sleutel heb je van de ontwikkelaar gekregen. Wijzig hem na de eerste keer inloggen."), el("button", { klas: "knop", type: "submit", tekst: "Inloggen" }), m]);
    f.addEventListener("submit", function (e) { e.preventDefault(); leeg(m); post("/inloggen", { sleutel: inp.value }).then(start, function (x) { m.appendChild(melding("fout", x.message)); }); });
    main.appendChild(f); inp.focus();
  }

  // ---------- start ----------
  function start() {
    return get("/overzicht").then(function (j) {
      data = j;
      document.getElementById("kerkNaam").textContent = j.kerk.naam + " " + j.kerk.plaats;
      document.getElementById("uitloggen").hidden = false;
      tabs.hidden = false; tekenTabs(); toon();
    }, function (e) { if (!/Log/.test(e.message)) { leeg(main); main.appendChild(melding("fout", e.message)); } });
  }
  document.getElementById("uitloggen").addEventListener("click", function () { post("/uitloggen").then(inloggen); });
  // Standaard: ‘Deze week’. Alles wat technisch of zeldzaam is staat onder ‘Geavanceerd beheer’ (besluit Martijn, 2-12-2026).
  var GEAVANCEERD = [["preken", "Alle preken"], ["inzendingen", "Inzendingen"], ["kleurplaten", "Kleurplaten"], ["stem", "Luisterstudio"], ["reis", "Series en kerkelijk jaar"], ["instellingen", "Instellingen"], ["kosten", "AI-verbruik"], ["logboek", "Logboek"]];
  function inGeavanceerd() { return tab !== "week"; }
  function tekenTabs() {
    leeg(tabs);
    var hoofd = [["week", "Deze week"], ["preken", "Geavanceerd beheer"]];
    hoofd.forEach(function (t) {
      var actief = t[0] === "week" ? tab === "week" : inGeavanceerd();
      var b = el("button", { type: "button", tekst: t[1], "aria-current": actief ? "page" : null });
      b.addEventListener("click", function () { tab = t[0]; location.hash = tab; tekenTabs(); toon(); });
      tabs.appendChild(b);
    });
    if (inGeavanceerd()) {
      var sub = el("div", { klas: "wk-sub", role: "group", "aria-label": "Geavanceerd beheer" });
      GEAVANCEERD.forEach(function (t) {
        var b = el("button", { type: "button", tekst: t[1] + (t[0] === "inzendingen" && data.wachtrij ? " (" + data.wachtrij + ")" : ""), "aria-current": tab === t[0] || (tab.indexOf("preek/") === 0 && t[0] === "preken") ? "page" : null });
        b.addEventListener("click", function () { tab = t[0]; location.hash = tab; tekenTabs(); toon(); });
        sub.appendChild(b);
      });
      tabs.appendChild(sub);
    }
  }
  window.addEventListener("hashchange", function () { var h = location.hash.replace("#", ""); if (h && h !== tab) { tab = h; if (!data) return; /* nog niet ingelogd: na het laden opent deze tab */ tekenTabs(); toon(); } });
  function toon() {
    leeg(main);
    if (tab.indexOf("preek/") === 0) return preek(+tab.split("/")[1]);
    if (tab === "week") return GM.week(main, { get: get, post: post, leeg: leeg, melding: melding, tijd: tijd, maakVarianten: maakVarianten, KERK: KERK, wachtrij: data.wachtrij || 0, actief: function () { return tab === "week"; } });
    ({ preken: preken, inzendingen: inzendingen, kleurplaten: kleurplaten, stem: luisterstudio, reis: reisBeheer, instellingen: instellingen, kosten: kosten, logboek: logboek }[tab] || preken)();
  }
  function ververs() { return get("/overzicht").then(function (j) { data = j; tekenTabs(); }); }

  // ---------- preken ----------
  function preken() {
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Preken" })]);
    var info = data.instellingen.openbaar ? melding("ok", "De omgeving is openbaar. Alleen gepubliceerde preken zijn zichtbaar voor bezoekers.") : melding("let", "De omgeving is nog niet openbaar (voorvertoning). Alleen jij ziet de inhoud, ingelogd. Zet hem open onder Instellingen.");
    k.appendChild(info);
    var t = el("table", { klas: "bh-tabel bh-lijst" }, [el("thead", {}, [el("tr", {}, ["Datum", "Dienst", "Titel", "Status", "Zichtbaar", ""].map(function (x) { return el("th", { tekst: x }); }))])]);
    var tb = el("tbody");
    data.preken.forEach(function (p) {
      tb.appendChild(el("tr", {}, [
        el("td", { klas: "c-datum", tekst: K.lang(p.datum) }), el("td", { klas: "c-dienst", tekst: p.dienst + (p.centraal && data.preken.filter(function (x) { return x.datum === p.datum; }).length > 1 ? " · centraal" : "") }), el("td", { klas: "c-titel", tekst: p.titel || "(nog geen titel)" }), el("td", { klas: "c-status" }, [statusChip(p.status), p.heeft_publicatie && p.status !== "gepubliceerd" && p.status !== "ingepland" && p.status !== "ingetrokken" ? el("div", { klas: "hint", tekst: "Gepubliceerde versie blijft staan tot de wijziging is goedgekeurd." }) : null]),
        el("td", { klas: "c-zicht", "data-label": "Zichtbaar voor bezoekers: ", tekst: p.zichtbaar ? "ja" : p.status === "ingepland" ? "vanaf " + tijd(p.publiceer_op) : "nee" }),
        el("td", { klas: "c-actie" }, [el("a", { href: "#preek/" + p.id, klas: "knop knop-klein", tekst: "Openen" })]),
      ]));
    });
    t.appendChild(tb);
    k.appendChild(data.preken.length ? t : el("p", { tekst: "Nog geen preken." }));
    main.appendChild(k);
    main.appendChild(zondagsroute());
    main.appendChild(opnamenKaart());
    main.appendChild(nieuwePreek());
  }
  /* De vaste route per week, in het beheer zelf (acceptatie 01-12-2026: zelfstandig te gebruiken zonder ontwikkelaar). */
  function zondagsroute() {
    var stappen = [
      "Nieuwe preek: datum, dienst en Schriftgedeelte; plak de link naar de MP3 ‘alleen preek’ van de kerkwebsite (of voeg daarna een bestand of transcriptie toe). Voorkeur: één preek per zondag.",
      "Wacht tot ‘Jouw beurt’ (uitschrijven duurt ±5 minuten; je mag het scherm sluiten).",
      "Jouw beurt: 1. Kopieer de opdracht, 2. Open Claude, plak en verstuur, 3. kopieer het antwoord van Claude en klik ‘Plak het antwoord en lees in’.",
      "Wacht tot de verwerking klaar is (platen, kleurplaten en voorlezen; ±1 uur, het scherm mag dicht).",
      "Eindcontrole: lees de uitwerking tegen de preek, vul de Bijbelteksten (HSV) in waar ‘Lees: …’ staat, bekijk elke plaat (zo nodig opnieuw tekenen) en vink de controlelijst af.",
      "Goedkeuren en publiceren (of inplannen). Het woensdagmoment verschijnt woensdag om 07:00 vanzelf.",
    ];
    return el("section", { klas: "bh-kaart" }, [el("details", {}, [
      el("summary", {}, [el("strong", { tekst: "Zo verwerk je de preek van zondag (6 stappen, ±20–30 minuten van jou)" })]),
      el("ol", {}, stappen.map(function (t) { return el("li", { tekst: t, style: "margin:6px 0" }); })),
      el("p", { klas: "hint", tekst: "Er wordt nooit iets gepubliceerd zonder jouw goedkeuring. Het AI-verbruik stopt vanzelf bij de dagelijkse grens; wat dan nog moet, gaat na 01:00 uur verder." }),
    ])]);
  }
  /* Nieuwe opnamen van de kerk (als de bron aan staat): per opname één klik om hem te laten verwerken. Martijn kiest;
     er wordt niets vanzelf verwerkt. Voorkeur: één preek per zondag (besluit 01-12-2026). */
  function opnamenKaart() {
    var k = el("section", { klas: "bh-kaart", id: "opnamen" }, [el("h2", { tekst: "Nieuwe opnamen van de kerk" }), el("p", { klas: "laden", tekst: "Laden…" })]);
    get("/opnamen").then(function (j) {
      k.removeChild(k.lastChild);
      var m = el("div");
      if (!j.bron.actief) { k.appendChild(el("p", { klas: "hint", tekst: "Staat uit. Zodra de kerk toestemming heeft gegeven, zet je dit aan onder Instellingen → Nieuwe opnamen van de kerk herkennen. Tot die tijd plak je de link van de opname bij Nieuwe preek." })); return; }
      k.appendChild(el("p", { klas: "hint", tekst: "Voorkeur: één preek per zondag, bij voorkeur van de eigen predikant. ‘Voorstel’ is alleen een hulp: jij kiest. Laatst gekeken: " + (j.laatst ? tijd(j.laatst) : "nog niet") + "." }));
      if (j.fout) k.appendChild(melding("fout", j.fout));
      if (!j.opnamen.length) k.appendChild(el("p", { tekst: "Geen opnamen van de afgelopen twee weken gevonden." }));
      var tb = el("tbody");
      j.opnamen.forEach(function (o) {
        var actie = o.preek_id ? el("a", { klas: "knop knop-zacht knop-klein", href: "#preek/" + o.preek_id, tekst: "Open preek" }) : el("button", { type: "button", klas: "knop knop-klein", tekst: "Verwerk deze preek", onclick: function (e) {
          var b = e.currentTarget; b.disabled = true; leeg(m); m.appendChild(melding("let", "Preek aanmaken en verwerking starten…"));
          post("/preek", { datum: o.datum, dienst: o.dienst, titel: "", schrift: o.schrift, predikant: o.spreker }).then(function (p) {
            return post("/preek/" + p.id + "/verwerk", o.youtube ? { link: o.mp3, youtube: o.youtube } : { link: o.mp3 }).then(function () { return ververs(); }).then(function () { location.hash = "preek/" + p.id; });
          }).then(null, function (x) { b.disabled = false; leeg(m); m.appendChild(melding("fout", x.message)); });
        } });
        tb.appendChild(el("tr", {}, [
          el("td", { klas: "c-datum", tekst: K.lang(o.datum) + (o.tijd ? " " + o.tijd : "") }),
          el("td", { klas: "c-dienst", tekst: o.dienst + (o.voorstel ? " · voorstel" : "") }),
          el("td", { klas: "c-titel", tekst: [o.spreker, o.schrift].filter(Boolean).join(" · ") + (o.alleenPreek ? "" : " (hele dienst)") }),
          el("td", { klas: "c-actie" }, [actie]),
        ]));
      });
      if (j.opnamen.length) k.appendChild(el("table", { klas: "bh-tabel bh-lijst" }, [el("thead", {}, [el("tr", {}, ["Dienst", "", "Voorganger en lezing", ""].map(function (x) { return el("th", { tekst: x }); }))]), tb]));
      k.appendChild(el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Nu kijken", onclick: function () { leeg(m); m.appendChild(melding("let", "Kijken bij de bron…")); post("/opnamen/zoek", {}).then(function () { var n = opnamenKaart(); k.replaceWith(n); }, function (x) { leeg(m); m.appendChild(melding("fout", x.message)); }); } })]));
      k.appendChild(m);
    }, function (e) { k.removeChild(k.lastChild); k.appendChild(melding("fout", e.message)); });
    return k;
  }
  function nieuwePreek() {
    var vandaag = K.vandaag(), d = new Date(vandaag), zondag = K.plus(vandaag, (7 - d.getUTCDay()) % 7);
    var datum = el("input", { type: "date", value: zondag });
    var dienst = el("select", {}, [["ochtend", "Ochtenddienst"], ["middag", "Middagdienst"], ["avond", "Avonddienst"], ["extra", "Andere dienst"]].map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    var titelIn = el("input", { type: "text", placeholder: "Voorlopig thema" }), schrift = el("input", { type: "text", placeholder: "bijv. 2 Petrus 3:3-13" }), predikant = el("input", { type: "text" });
    var link = el("input", { type: "url", placeholder: "https://www.hervormdhouten.nl/…/2026-11-29-1500 (alleen preek).mp3", inputmode: "url" });
    var m = el("div");
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Nieuwe preek" }), el("p", { klas: "hint", tekst: "Voorkeur: één preek per zondag, bij voorkeur van de eigen predikant. Jij kiest welke. Meer preken op één zondag kan ook; wijs dan bij de preek de centrale preek aan (weekthema en woensdagmoment)." }), el("div", { klas: "rij" }, [veld("Datum (zondag)", datum), veld("Dienst", dienst), veld("Schriftgedeelte", schrift), veld("Predikant (optioneel)", predikant)]), veld("Voorlopig thema", titelIn),
      veld("Link naar de opname (MP3, optioneel)", link, "De snelste route: plak de link naar de MP3 ‘alleen preek’ van de kerkwebsite (Beluister diensten → rechtermuisknop op de preek → link kopiëren). Alles wordt dan automatisch uitgeschreven en uitgewerkt; jij doet daarna alleen de eindcontrole. Zonder link voeg je na het aanmaken een bestand of transcriptie toe."),
      el("button", { type: "button", klas: "knop", tekst: "Preek aanmaken", onclick: function () {
      leeg(m);
      post("/preek", { datum: datum.value, dienst: dienst.value, titel: titelIn.value, schrift: schrift.value, predikant: predikant.value }).then(function (j) {
        var start = link.value.trim() ? post("/preek/" + j.id + "/verwerk", { link: link.value.trim() }) : Promise.resolve();
        return start.then(null, function (e) { alert("De preek is aangemaakt, maar automatisch verwerken lukte niet: " + e.message); }).then(ververs).then(function () { location.hash = "preek/" + j.id; });
      }, function (e) { m.appendChild(melding("fout", e.message)); });
    } }), m]);
    return k;
  }

  // ---------- één preek ----------
  var WORKFLOW = ["concept", "gegenereerd", "gecontroleerd", "goedgekeurd", "ingepland", "gepubliceerd"];
  function preek(id) {
    main.appendChild(el("p", { klas: "laden", tekst: "Preek laden…" }));
    get("/preek/" + id).then(function (j) {
      leeg(main);
      var p = j.preek;
      main.appendChild(el("p", {}, [el("a", { href: "#preken", tekst: "← Alle preken" })]));
      // kop + workflow
      var wf = el("div", { klas: "workflow", "aria-label": "Workflow" });
      WORKFLOW.forEach(function (s, i) { if (i) wf.appendChild(el("span", { klas: "pijl", tekst: "→", "aria-hidden": "true" })); wf.appendChild(el("span", { klas: "stap" + (p.status === s ? " nu" : ""), tekst: STATUSNAAM[s] })); });
      var kop = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: (p.inhoud.thema || p.titel || "Preek") + " — " + K.lang(p.datum) + " (" + p.dienst + ")" }), wf,
        el("p", {}, ["Status: ", statusChip(p.status), p.zichtbaar ? "  · zichtbaar voor bezoekers" : "  · niet zichtbaar voor bezoekers", p.heeft_publicatie && !["gepubliceerd", "ingepland"].includes(p.status) ? " (de eerder gepubliceerde versie blijft staan tot je opnieuw publiceert)" : ""]),
        el("div", { klas: "acties" }, ["kinderen", "tieners", "volwassenen", "verdieping", "woensdag/" + p.slug].map(function (g) { var pad = g.indexOf("woensdag") === 0 ? g : g + "/" + p.slug; return el("a", { klas: "knop knop-zacht knop-klein", href: "/" + KERK + "/" + pad, target: "_blank", rel: "noopener", tekst: "Bekijk: " + g.split("/")[0] }); })),
      ]);
      // Voorkeur: één preek per zondag. Zijn er meer, dan wijst de redactie de centrale preek aan (weekthema en woensdagmoment).
      var zelfde = j.zelfde_dag || [];
      if (zelfde.length) {
        var anderCentraal = zelfde.filter(function (x) { return x.centraal; })[0];
        var cm = el("div");
        kop.appendChild(el("div", { klas: "centraal-keuze" }, [
          el("p", { tekst: "Deze zondag zijn er " + (zelfde.length + 1) + " preken (ook: " + zelfde.map(function (x) { return x.dienst + (x.titel ? " ‘" + x.titel + "’" : ""); }).join(", ") + "). De centrale preek bepaalt het weekthema op de startpagina en het woensdagmoment." }),
          p.centraal ? el("p", {}, [el("b", { tekst: "Dit is de centrale preek van deze zondag. " }), el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Niet meer centraal", onclick: function () { post("/preek/" + p.id + "/centraal", { aan: false }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { cm.appendChild(melding("fout", e.message)); }); } })])
            : el("p", {}, [el("span", { tekst: anderCentraal ? "Centraal is nu: " + anderCentraal.dienst + ". " : "Er is nog geen centrale preek gekozen; dan geldt de eerste dienst van de dag. " }), el("button", { type: "button", klas: "knop knop-klein", tekst: "Maak dit de centrale preek", onclick: function () { post("/preek/" + p.id + "/centraal", { aan: true }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { cm.appendChild(melding("fout", e.message)); }); } })]),
          cm,
        ]));
      }
      // Test-/QA-markering (betrouwbaarder dan de titel): gemarkeerde preken staan nooit in de navigatie en worden nooit meegepubliceerd.
      kop.appendChild(el("p", { klas: "centraal-keuze" }, [
        p.test ? el("b", { tekst: "Dit is een test-/QA-preek: niet zichtbaar voor bezoekers en niet te publiceren. " }) : el("span", { tekst: "Is dit een test of QA? Dan hoort hij niet in de navigatie en wordt hij nooit meegepubliceerd. " }),
        el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: p.test ? "Toch een echte preek: markering weghalen" : "Markeer als test-/QA-preek", onclick: function () {
          function zet(bevestig) { return post("/preek/" + p.id + "/test", { aan: !p.test, bevestig: bevestig }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { if (!p.test && /bevestig/i.test(e.message) && confirm(e.message)) return zet(true); alert(e.message); }); }
          zet(false);
        } })
      ]));
      if (j.waarschuwingen && j.waarschuwingen.length) kop.appendChild(melding("let", "Controleer vóór goedkeuring:", j.waarschuwingen));
      platenMeld = el("div", { id: "platenStatus" });
      kop.appendChild(platenMeld);
      kop.appendChild(statusKnoppen(p));
      main.appendChild(kop);
      main.appendChild(verwerkKaart(p));
      if (p.inhoud && p.inhoud.thema) main.appendChild(controleKaart(p));
      main.appendChild(bronKaart(p));
      main.appendChild(generatieKaart(p));
      if (p.inhoud && p.inhoud.groepen && p.inhoud.groepen.kinderen) main.appendChild(prentenboekKaart(p));
      if (p.inhoud) main.appendChild(kleurplaatKaart(p));
      if (p.inhoud) main.appendChild(heldKaart(p));
      if (p.inhoud) main.appendChild(downloadKaart(p));
      maakVarianten(p).catch(function () {});
      main.appendChild(inhoudKaart(p));
      main.appendChild(versieKaart(p, j.versies));
      var weg = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Preek verwijderen", onclick: function () { if (confirm("Deze preek en al zijn versies definitief verwijderen?")) post("/preek/" + p.id + "/verwijder").then(function () { return ververs(); }).then(function () { location.hash = "preken"; }, function (e) { alert(e.message); }); } });
      main.appendChild(el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Verwijderen" }), el("p", { klas: "hint", tekst: "Alleen mogelijk als de preek niet (meer) gepubliceerd is. Trek hem eerst in." }), weg]));
    }, function (e) { leeg(main); main.appendChild(melding("fout", e.message)); });
  }

  // Vaste controlelijst vóór goedkeuren (kwaliteitsronde 29-11-2026). Sleutels gelijk aan CONTROLEPUNTEN in worker/gemeente/inhoud.ts.
  var CONTROLE = [
    ["theologie", "Theologie", "De lijn van de preek klopt, Christus staat in het midden, geen uitspraak omgedraaid of afgezwakt (bij advent: vooral de wederkomst; oordeel en Gods geduld en genade)."],
    ["verwijzingen", "Bijbelverwijzingen en citaten", "Alle verwijzingen kloppen; HSV-citaten letterlijk en met bronvermelding."],
    ["predikant", "Niets verzonnen van de predikant", "Alleen uitspraken die echt in de preek staan, staan op naam van de predikant."],
    ["herkomst", "Herkomst duidelijk", "Wat Bijbeltekst is, wat uit de preek komt, wat samenvatting is en wat verwerking, is uit elkaar gehouden."],
    ["taal", "Taal", "Natuurlijk, kort Nederlands; geen AI-achtige zinnen, geen Engelse woorden, niets wat de taalregel vermijdt."],
    ["kinderen", "Kinderen 4–7 en 8–11", "Past bij de leeftijd (4–7 vanuit een kleuter gezien, 8–11 met uitdaging); opdrachten en spelletjes passen bij de preek en werken."],
    ["ouderen", "Tieners, volwassenen en verdieping", "Elk een eigen niveau; tieners niet kinderachtig; volwassenen en verdieping zonder dubbele teksten."],
    ["woensdag", "Even stilstaan (woensdag)", "Kort, met Christus in het midden, zonder telefoon samen te doen."],
    ["prentenboek", "Prentenboek en voorlezen", "Elke plaat bekeken: laat zien wat de bladzijde vertelt (wie en wat er gebeurt), geen tekst in beeld, geen vreemde delen, niets moderns in een Bijbels tafereel (lamp, stopcontact, klok), Johannes de Doper herkenbaar (korte krullen, volle baard, kameelharen kleed), nooit God, de Heere Jezus of engelen. Voorlezen beluisterd (alleen verhaaltekst, goede uitspraak)."],
    ["kleurplaat", "Kleurplaten", "Eén samenhangend tafereel, zwarte lijnen, geen tekst, genoeg ruimte om te kleuren, past bij de preek."],
  ];
  function openPunten(p) { var c = (p.inhoud && p.inhoud.controle) || {}; return CONTROLE.filter(function (x) { return !(c[x[0]] && c[x[0]].ok); }); }
  // ---------- snelle versies van de illustraties ----------
  // Het beeldmodel levert elke plaat als grote JPEG (± 600 kB). Dat origineel blijft bewaard zoals het is. Voor bezoekers
  // maakt deze pagina van elke gekozen illustratie snelle versies: platen in 768 en 1024 breed (telefoon en
  // tablet/desktop), kleurplaten in 432 breed (keuzelijst), als WebP (of JPEG in een browser die geen WebP kan maken,
  // zoals Safari). De server controleert elk bestand en laat een preek pas publiceren als alles er is
  // (worker/gemeente/platen.ts). Dit gebeurt vanzelf bij het openen van een preek en vlak voor het publiceren; het
  // verandert de inhoud niet (geen nieuwe versie, geen nieuwe goedkeuring).
  var KAN_WEBP = (function () { try { return document.createElement("canvas").toDataURL("image/webp").indexOf("data:image/webp") === 0; } catch (e) { return false; } })();
  var VARIANT_KWALITEIT = { 432: 0.8, 768: 0.84, 1024: 0.82 }, VARIANT_MAX = { 432: 190000, 768: 380000, 1024: 600000 };
  var variantRonde = null, platenMeld = null;
  function meldPlaten(soort, tekst, lijst) { if (!platenMeld) return; leeg(platenMeld); if (tekst) platenMeld.appendChild(melding(soort, tekst, lijst)); }
  function alsData(blob) { return new Promise(function (ok, nee) { var fr = new FileReader(); fr.onload = function () { ok(fr.result); }; fr.onerror = function () { nee(fr.error); }; fr.readAsDataURL(blob); }); }
  function origineel(id) {
    return fetch("/api/g/" + KERK + "/kleurplaat/" + id + ".jpg", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("De illustratie #" + id + " is niet gevonden."); return r.blob(); })
      .then(function (blob) {
        return new Promise(function (ok, nee) {
          var u = URL.createObjectURL(blob), im = new Image();
          im.onload = function () { URL.revokeObjectURL(u); if (im.naturalWidth > 0) ok(im); else nee(new Error("De illustratie #" + id + " is beschadigd.")); };
          im.onerror = function () { URL.revokeObjectURL(u); nee(new Error("De illustratie #" + id + " is beschadigd. Teken deze opnieuw.")); };
          im.src = u;
        });
      });
  }
  function maakVariant(im, breedte) {
    var b = Math.min(breedte, im.naturalWidth), h = Math.round((b * im.naturalHeight) / im.naturalWidth);
    var cv = document.createElement("canvas"); cv.width = b; cv.height = h;
    var x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, b, h); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, b, h);
    var type = KAN_WEBP ? "image/webp" : "image/jpeg";
    function codeer(q) {
      return new Promise(function (ok) { cv.toBlob(ok, type, q); }).then(function (blob) {
        if (!blob || blob.type !== type) throw new Error("Deze browser kan de snelle versie niet maken.");
        // Te groot (drukke plaat): iets sterker comprimeren, tot het past.
        if (blob.size > VARIANT_MAX[breedte] && q > 0.6) return codeer(q - 0.08);
        return blob;
      });
    }
    return codeer(VARIANT_KWALITEIT[breedte] || 0.82);
  }
  /**
   * Maakt alle ontbrekende snelle versies van de gekozen illustraties van deze preek. Geeft de technische controle van
   * de server terug ({ problemen, ontbreekt, aantal }). Eén ronde tegelijk: een tweede aanroep wacht op de eerste.
   */
  function maakVarianten(p) {
    if (variantRonde) return variantRonde.then(function () { return maakVarianten(p); });
    var kan = window.fetch && window.FileReader && document.createElement("canvas").toBlob;
    variantRonde = get("/preek/" + p.id + "/platen").then(function (j) {
      var c = j.controle || { problemen: [], ontbreekt: [], aantal: 0 };
      if (!kan) return c;
      // Te maken: elke breedte die nog geen snelle versie heeft, en (in een browser die WebP kan maken) elke breedte die
      // alleen nog een JPEG-versie heeft, bijvoorbeeld omdat de preek eerder in Safari is klaargezet.
      var perBeeld = {}, gezien = {};
      (j.gebruikt || []).forEach(function (g) {
        if (gezien[g.id]) return; gezien[g.id] = true;
        var er = (j.varianten || {})[g.id] || [];
        ((j.breedtes || {})[g.soort] || []).forEach(function (breedte) {
          var van = er.filter(function (v) { return v.b === breedte; });
          if (!van.length || (KAN_WEBP && !van.some(function (v) { return v.f === "webp"; }))) (perBeeld[g.id] = perBeeld[g.id] || []).push(breedte);
        });
      });
      var ids = Object.keys(perBeeld), klaar = 0, fouten = [];
      if (!ids.length) return c;
      meldPlaten("let", "Illustraties klaarzetten voor de website… (0 van " + ids.length + ")");
      return ids.reduce(function (keten, id) {
        return keten.then(function () {
          return origineel(id).then(function (im) {
            return perBeeld[id].reduce(function (k2, breedte) {
              return k2.then(function () { return maakVariant(im, breedte); }).then(alsData).then(function (data) { return post("/preek/" + p.id + "/variant", { id: +id, breedte: breedte, beeld: data }); });
            }, Promise.resolve());
          }).then(function () { klaar++; meldPlaten("let", "Illustraties klaarzetten voor de website… (" + klaar + " van " + ids.length + ")"); }, function (e) { fouten.push(e.message); });
        });
      }, Promise.resolve()).then(function () {
        return get("/preek/" + p.id + "/platen").then(function (j2) { var c2 = j2.controle || c; c2.fouten = fouten; return c2; });
      });
    });
    var af = function () { variantRonde = null; };
    variantRonde.then(af, af);
    return variantRonde.then(function (c) {
      var lijst = (c.problemen || []).concat(c.fouten || []);
      if (lijst.length) meldPlaten("let", "Illustraties: nog niet klaar voor publicatie.", lijst);
      else if (c.aantal) meldPlaten("ok", "Illustraties: alle " + c.aantal + " aanwezig, gecontroleerd en klaargezet voor de website (snel laden op telefoon, tablet en computer).");
      else meldPlaten("", "");
      return c;
    }, function (e) { meldPlaten("fout", "De illustraties konden niet worden gecontroleerd: " + e.message); throw e; });
  }

  function controleKaart(p) {
    var c = (p.inhoud.controle = p.inhoud.controle || {});
    var teller = el("p", { klas: "hint" }), lijst = el("div", { klas: "controlelijst" }), m = el("div");
    function telOp() { var open = openPunten(p).length; teller.textContent = (CONTROLE.length - open) + " van de " + CONTROLE.length + " punten gecontroleerd." + (open ? " Nog open: " + openPunten(p).map(function (x) { return x[1]; }).join(", ") + "." : " Alles is nagekeken."); }
    CONTROLE.forEach(function (x) {
      var cb = el("input", { type: "checkbox" }); cb.checked = !!(c[x[0]] && c[x[0]].ok);
      var info = el("span", { klas: "hint" });
      function zetInfo() { var v = c[x[0]]; info.textContent = v && v.ok ? " · gecontroleerd " + new Date(v.tijd * 1000).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + (v.versie && v.versie < p.versie ? " (daarna gewijzigd: versie " + v.versie + " → " + p.versie + ")" : "") : ""; }
      zetInfo();
      cb.addEventListener("change", function () {
        post("/preek/" + p.id + "/controle", { punt: x[0], ok: cb.checked }).then(function (j) { c = p.inhoud.controle = j.controle; zetInfo(); telOp(); }, function (e) { cb.checked = !cb.checked; leeg(m); m.appendChild(melding("fout", e.message)); });
      });
      lijst.appendChild(el("label", { klas: "controlepunt" }, [cb, el("span", {}, [el("b", { tekst: x[1] }), info, el("br"), el("span", { klas: "hint", tekst: x[2] })])]));
    });
    telOp();
    // Eén onderdeel opnieuw laten schrijven
    var deel = el("select", { "aria-label": "Onderdeel" });
    [["groepen.kinderen.jong", "Kinderen 4–7"], ["groepen.kinderen.oud", "Kinderen 8–11"], ["groepen.tieners", "Tieners"], ["groepen.volwassenen", "Volwassenen"], ["groepen.verdieping", "Verdieping"], ["woensdag", "Even stilstaan (woensdag)"], ["samenvatting", "Samenvatting"], ["kleurplaat", "Kleurplaat (woorden en scènes)"]].forEach(function (o) { deel.appendChild(el("option", { value: o[0], tekst: o[1] })); });
    var aanwijzing = el("input", { type: "text", maxlength: "800", placeholder: "Wat moet er anders? Bijv. ‘korter en eenvoudiger’, ‘meer over Gods geduld’" });
    var hm = el("div");
    var knop = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Schrijf dit onderdeel opnieuw", onclick: function () {
      if (!confirm("Dit onderdeel wordt vervangen door een nieuwe tekst van het taalmodel (ongeveer 1.000–1.500 neurons). De vorige versie blijft bewaard onder Versies. Doorgaan?")) return;
      leeg(hm); hm.appendChild(melding("let", "Bezig (ongeveer een halve minuut)…")); knop.disabled = true;
      post("/preek/" + p.id + "/herschrijf", { deel: deel.value, aanwijzing: aanwijzing.value }).then(function (j) { leeg(hm); hm.appendChild(melding("ok", "Opnieuw geschreven. Controleer het onderdeel.", (j.fouten || []).concat(j.waarschuwingen || []))); setTimeout(function () { preekOpnieuw(p.id); }, 1500); }, function (e) { knop.disabled = false; leeg(hm); hm.appendChild(melding("fout", e.message)); });
    } });
    return el("section", { klas: "bh-kaart", id: "controle" }, [el("h2", { tekst: "Controlelijst" }), el("p", { klas: "hint", tekst: "Vink elk punt af als je het hebt nagekeken. Goedkeuren en publiceren blijft jouw beslissing; staat er nog iets open, dan vraagt het beheer eerst of je zeker bent." }), teller, lijst, m,
      el("h3", { tekst: "Eén onderdeel opnieuw laten schrijven" }), el("div", { klas: "acties" }, [deel, aanwijzing, knop]), hm]);
  }

  function statusKnoppen(p) {
    var m = el("div"), k = el("div", { klas: "acties" });
    function naar(status, extra, vraagTekst) {
      return el("button", { type: "button", klas: "knop knop-klein" + (status === "ingetrokken" ? " knop-zacht" : ""), tekst: vraagTekst, onclick: function () {
        leeg(m);
        var body = Object.assign({ status: status }, extra ? extra() : {});
        if (body === null) return;
        var open = openPunten(p);
        if (["goedgekeurd", "gepubliceerd", "ingepland"].indexOf(status) >= 0 && open.length && !confirm("Nog niet afgevinkt in de controlelijst: " + open.map(function (x) { return x[1]; }).join(", ") + ".\n\nToch " + (status === "goedgekeurd" ? "goedkeuren" : "doorgaan") + "?")) return;
        // Vóór publiceren of inplannen: de snelle versies van de illustraties maken en de technische controle afwachten.
        var eerst = status === "gepubliceerd" || status === "ingepland" ? maakVarianten(p).then(function (c) { if (c.problemen && c.problemen.length) throw Object.assign(new Error("Publiceren kan nog niet: niet alle illustraties zijn in orde."), { data: { platen: c } }); }) : Promise.resolve();
        eerst.then(function () { return post("/preek/" + p.id + "/status", body); }).then(function () { return ververs(); }).then(function () { preekOpnieuw(p.id); }, function (e) {
          var pl = e.data && e.data.platen;
          m.appendChild(melding("fout", e.message, pl ? (pl.problemen || []).concat(pl.fouten || []) : null));
        });
      } });
    }
    var plan = el("input", { type: "datetime-local", "aria-label": "Publicatiemoment" });
    var standaard = new Date(Date.parse(p.datum + "T12:00:00")); plan.value = p.datum + "T12:00";
    void standaard;
    if (p.status === "concept" || p.status === "gegenereerd") k.appendChild(naar("gecontroleerd", null, "Markeer als gecontroleerd"));
    if (p.status === "gecontroleerd" || p.status === "ingetrokken") k.appendChild(naar("goedgekeurd", null, "Goedkeuren"));
    if (p.status === "goedgekeurd" || p.status === "ingepland") {
      k.appendChild(naar("gepubliceerd", null, "Nu publiceren"));
      k.appendChild(el("span", {}, [plan]));
      k.appendChild(naar("ingepland", function () { var t = Date.parse(plan.value); return { publiceer_op: Math.floor(t / 1000) }; }, "Inplannen"));
    }
    if (p.status !== "ingetrokken" && p.status !== "concept") k.appendChild(naar("ingetrokken", null, "Intrekken"));
    if (["goedgekeurd", "ingepland", "gepubliceerd"].includes(p.status)) k.appendChild(naar("gecontroleerd", null, "Terug naar controle"));
    return el("div", {}, [el("h3", { tekst: "Volgende stap" }), k, el("p", { klas: "hint", tekst: "Het woensdagmoment verschijnt na publicatie vanzelf op het tijdstip dat bij ‘woensdag → vanaf’ staat (standaard woensdag 07.00 uur)." }), m]);
  }
  function preekOpnieuw(id) { leeg(main); preek(id); }

  // ---------- prentenboek: storyboard, platen en ingesproken tekst per bladzijde ----------
  // Elke plaat wordt eerst als kandidaat getekend; pas na ‘Kies deze plaat’ komt hij in de uitwerking (opnieuw
  // goedkeuren nodig). Tekst, storyboard en opname zijn per bladzijde los te wijzigen, zonder de hele preek opnieuw te maken.
  // Kleurplaten bij de preek: per scène één samenhangend tafereel (storyboard), laten tekenen als lijntekening,
  // beoordelen en kiezen. De gekozen kleurplaat zit in de inhoud en wordt pas zichtbaar als die is gepubliceerd.
  // Headerafbeelding op de startpagina (inhoud.held): één rustig landschap bij de preek van deze week.
  function heldKaart(p) {
    var h = (p.inhoud && p.inhoud.held) || {};
    var k = el("section", { klas: "bh-kaart", id: "headerafbeelding" }, [el("h2", { tekst: "Headerafbeelding op de startpagina" }),
      el("p", { klas: "hint", tekst: "Eén rustig, breed landschap bij de preek. Hij staat bovenaan de startpagina zolang dit de preek van de week is (met de adventskaarsen erop). Zonder gekozen headerafbeelding blijft het getekende landschap staan. Geen God, geen engelen, geen tekst in beeld; mensen hooguit klein in de verte." })]);
    var prompt = el("textarea", { rows: 4 }); prompt.value = h.prompt || "";
    var alt = el("input", { type: "text", maxlength: "200" }); alt.value = h.alt || "";
    var tijd = el("select", {}, [["", "Vanzelf bepalen"], ["bijbel", "Bijbelse tijd"], ["nu", "Deze tijd"]].map(function (x) { return el("option", { value: x[0], tekst: x[1] }); })); tijd.value = h.tijd || "";
    var m = el("div"), kandVak = el("div", { klas: "pb-kandidaten" }), huidig = el("div");
    function lees(x) { x.held = x.held || {}; x.held.prompt = prompt.value.trim(); x.held.alt = alt.value.trim(); if (tijd.value) x.held.tijd = tijd.value; else delete x.held.tijd; }
    function bewaar() { var werk = JSON.parse(JSON.stringify(p.inhoud)); lees(werk); return put("/preek/" + p.id, { inhoud: werk, notitie: "headerafbeelding bewerkt" }).then(function () { p.inhoud = werk; }); }
    function toonHuidig() { leeg(huidig); var id = p.inhoud.held && p.inhoud.held.beeld_id; huidig.appendChild(id ? el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + id + ".jpg", alt: "Gekozen headerafbeelding #" + id, style: "max-width:100%;border-radius:10px" }) : el("p", { klas: "hint", tekst: "Nog geen headerafbeelding gekozen." })); }
    function laad() {
      return get("/preek/" + p.id + "/platen").then(function (j) {
        leeg(kandVak);
        (j.platen || []).filter(function (c) { return String(c.sleutel || "").indexOf("held|") === 0; }).slice(0, 6).forEach(function (c) {
          var gekozen = p.inhoud.held && p.inhoud.held.beeld_id === c.id;
          kandVak.appendChild(el("figure", {}, [el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + c.id + ".jpg", alt: "Kandidaat " + c.id, loading: "lazy" }), el("figcaption", {}, [
            el("span", { klas: "hint", tekst: "#" + c.id + (gekozen ? " · gekozen" : "") }),
            gekozen ? null : el("button", { type: "button", klas: "knop knop-klein", tekst: "Kies deze headerafbeelding", onclick: function () { post("/preek/" + p.id + "/plaatkies", { held: true, id: c.id }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { alert(e.message); }); } }),
          ])]));
        });
      }, function () {});
    }
    toonHuidig(); laad();
    k.appendChild(el("div", { klas: "pb-beheer-rij" }, [el("div", {}, [huidig]), el("div", {}, [
      veld("Opdracht aan het beeldmodel (Engels)", prompt, "Beschrijf alleen het landschap en het licht, bijvoorbeeld: a road through the desert at dawn."),
      veld("Beschrijving voor schermlezers", alt, "Wat er te zien is, in één zin."),
      veld("Tijd", tijd),
    ])]));
    k.appendChild(el("div", { klas: "acties" }, [
      el("button", { type: "button", klas: "knop knop-klein", tekst: "Opslaan", onclick: function () { leeg(m); bewaar().then(function () { m.appendChild(melding("ok", "Opgeslagen (opnieuw goedkeuren nodig vóór publicatie).")); ververs(); }, function (e) { m.appendChild(melding("fout", e.message)); }); } }),
      el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: p.inhoud.held && p.inhoud.held.beeld_id ? "Teken een nieuwe" : "Teken de headerafbeelding", onclick: function () {
        if (!prompt.value.trim()) { leeg(m); m.appendChild(melding("fout", "Vul eerst de opdracht aan het beeldmodel in.")); return; }
        leeg(m); m.appendChild(melding("let", "Bezig met tekenen: dit duurt één tot vier minuten. Laat dit venster open."));
        bewaar().then(function () { return post("/preek/" + p.id + "/plaat", { held: true }); })
          .then(function (j) { return laad().then(function () { leeg(m); m.appendChild(melding("ok", "Nieuwe kandidaat #" + j.id + ". Bekijk hem goed en kies hem als hij klopt.")); }); }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); });
      } }),
    ]));
    k.appendChild(m); k.appendChild(kandVak);
    return k;
  }

  // Downloads bij de preek (bijvoorbeeld de preekschrijfkaarten): PDF, JPEG of PNG tot 1,9 MB; openbaar met de preek.
  function downloadKaart(p) {
    var k = el("section", { klas: "bh-kaart", id: "downloads" }, [el("h2", { tekst: "Downloads bij de preek" }),
      el("p", { klas: "hint", tekst: "Bijvoorbeeld de preekschrijfkaarten. Ze staan bij de gekozen groep, alleen op de website (niet in de app) en pas zodra de preek gepubliceerd is. Zet hier alleen bestanden die openbaar mogen: geen namen of andere persoonsgegevens." })]);
    var lijstVak = el("div"), m = el("div");
    var VOOR = [["jong", "Kinderen 4–7"], ["oud", "Kinderen 8–11"], ["tieners", "Tieners"], ["volwassenen", "Volwassenen"], ["alle", "Alle groepen"]];
    function naamVoor(v) { var x = VOOR.filter(function (y) { return y[0] === v; })[0]; return x ? x[1] : v; }
    function toon() {
      leeg(lijstVak);
      var b = (p.inhoud && p.inhoud.bijlagen) || [];
      if (!b.length) { lijstVak.appendChild(el("p", { klas: "hint", tekst: "Nog geen downloads." })); return; }
      lijstVak.appendChild(el("table", { klas: "bh-tabel bh-lijst" }, [el("tbody", {}, b.map(function (x) {
        return el("tr", {}, [
          el("td", {}, [el("a", { href: "/api/g/" + KERK + "/media/" + x.bijlage_id, target: "_blank", rel: "noopener", tekst: x.titel })]),
          el("td", { tekst: naamVoor(x.voor) + (x.leeftijd ? " · " + x.leeftijd : "") }),
          el("td", { tekst: (x.mime === "application/pdf" ? "PDF" : "afbeelding") + ", " + Math.max(1, Math.round((x.grootte || 0) / 1024)) + " kB" }),
          el("td", {}, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Verwijderen", onclick: function () {
            if (!confirm("‘" + x.titel + "’ weghalen bij deze preek?")) return;
            post("/preek/" + p.id + "/bijlage", { verwijder: x.bijlage_id }).then(function (j) { p.inhoud.bijlagen = j.bijlagen; toon(); ververs(); }, function (e) { alert(e.message); });
          } })]),
        ]);
      }))]));
    }
    var bestand = el("input", { type: "file", accept: "application/pdf,image/jpeg,image/png" });
    var titel = el("input", { type: "text", maxlength: "120", placeholder: "Preekschrijfkaart" });
    var leeftijd = el("input", { type: "text", maxlength: "40", placeholder: "4–8 jaar" });
    var voor = el("select", {}, VOOR.map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    toon();
    k.appendChild(lijstVak);
    k.appendChild(el("div", { klas: "pb-beheer-rij" }, [el("div", {}, [veld("Bestand (PDF, JPEG of PNG, hoogstens 1,9 MB)", bestand), veld("Titel", titel)]), el("div", {}, [veld("Bij welke groep", voor), veld("Leeftijd (optioneel)", leeftijd)])]));
    k.appendChild(el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-klein", tekst: "Download toevoegen", onclick: function () {
      leeg(m);
      var f = bestand.files && bestand.files[0];
      if (!f) { m.appendChild(melding("fout", "Kies eerst een bestand.")); return; }
      if (!titel.value.trim()) { m.appendChild(melding("fout", "Geef de download een titel.")); return; }
      if (f.size > 1900000) { m.appendChild(melding("fout", "Het bestand is te groot (hoogstens 1,9 MB).")); return; }
      alsData(f).then(function (data) {
        return post("/preek/" + p.id + "/bijlage", { titel: titel.value.trim(), voor: voor.value, leeftijd: leeftijd.value.trim(), naam: f.name, mime: f.type, data: String(data).replace(/^data:[^,]*,/, "") });
      }).then(function (j) { p.inhoud.bijlagen = j.bijlagen; bestand.value = ""; titel.value = ""; leeftijd.value = ""; toon(); m.appendChild(melding("ok", "Toegevoegd (opnieuw goedkeuren nodig vóór publicatie).")); ververs(); }, function (e) { m.appendChild(melding("fout", e.message)); });
    } })]));
    k.appendChild(m);
    return k;
  }

  function kleurplaatKaart(p) {
    var k = el("section", { klas: "bh-kaart", id: "kleurplaten" }, [el("h2", { tekst: "Kleurplaten bij de preek" }),
      el("p", { klas: "hint", tekst: "Elke scène is één tafereel uit de preek waarin alles bij elkaar hoort (geen losse plaatjes op elkaar). Laat een kleurplaat tekenen, controleer hem (zwarte lijnen, geen tekst, geen vreemde of ontbrekende delen, past bij de preek en bij de leeftijd, genoeg ruimte om te kleuren) en kies de beste. Een kleurplaat kost ongeveer 105 AI-neurons. Bezoekers zien de gekozen kleurplaten pas na publicatie van deze inhoud." })]);
    var vak = el("div"), kandidaten = [];
    function laad() { return get("/preek/" + p.id + "/platen").then(function (j) { kandidaten = (j.platen || []).filter(function (c) { return String(c.sleutel || "").indexOf("kp|") === 0; }); }, function () { kandidaten = []; }); }
    function bewaar(wijzig, notitie) {
      var werk = JSON.parse(JSON.stringify(p.inhoud));
      werk.kleurplaat = werk.kleurplaat || {}; werk.kleurplaat.scenes = werk.kleurplaat.scenes || [];
      wijzig(werk.kleurplaat);
      return put("/preek/" + p.id, { inhoud: werk, notitie: notitie || "kleurplaten bewerkt" }).then(function () { p.inhoud = werk; });
    }
    function teken() {
      leeg(vak);
      var kp = p.inhoud.kleurplaat || {};
      var woorden = el("textarea", { rows: 2 }); woorden.value = (kp.woorden || []).join(", ");
      var mw = el("div");
      vak.appendChild(el("div", { klas: "pb-beheer-stijl" }, [veld("Kernwoorden uit de preek (voor ‘zelf maken’, gescheiden door komma's)", woorden, "Woorden die de tekenset kent, komen als knop op de kleurplaatpagina."),
        el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Woorden opslaan", onclick: function () { leeg(mw); bewaar(function (x) { x.woorden = woorden.value.split(",").map(function (w) { return w.trim().toLowerCase(); }).filter(Boolean); }, "kleurplaatwoorden").then(function () { mw.appendChild(melding("ok", "Opgeslagen.")); }, function (e) { mw.appendChild(melding("fout", e.message)); }); } })]), mw]));
      (kp.scenes || []).forEach(function (sc, n) { vak.appendChild(sceneVak(sc, n)); });
      vak.appendChild(el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "+ Scène toevoegen", onclick: function () { bewaar(function (x) { x.scenes.push({ titel: "Nieuwe scène", woorden: [], beschrijving: "", prompt: "" }); }).then(teken, function (e) { alert(e.message); }); } })]));
    }
    function sceneVak(sc, n) {
      var m = el("div"), kandVak = el("div", { klas: "pb-kandidaten" });
      var titel = el("input", { type: "text", maxlength: "80" }); titel.value = sc.titel || "";
      var wrd = el("input", { type: "text" }); wrd.value = (sc.woorden || []).join(", ");
      var besch = el("textarea", { rows: 2 }); besch.value = sc.beschrijving || "";
      var prompt = el("textarea", { rows: 4 }); prompt.value = sc.prompt || "";
      var extra = el("input", { type: "text", placeholder: "Optioneel: wat moet er anders? (bijv. ‘minder details’, ‘de ark groter’)" });
      var huidig = sc.beeld_id ? el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + sc.beeld_id + ".jpg", alt: sc.titel || "", style: "width:100%;max-width:300px;border:1px solid #ddd;border-radius:10px;display:block;background:#fff" }) : el("p", { klas: "hint", tekst: "Nog geen gekozen kleurplaat." });
      function lees(x) { x.titel = titel.value.trim(); x.woorden = wrd.value.split(",").map(function (w) { return w.trim(); }).filter(Boolean); x.beschrijving = besch.value.trim(); x.prompt = prompt.value.trim(); }
      function toon() {
        leeg(kandVak);
        kandidaten.filter(function (c) { return String(c.sleutel).indexOf("kp|" + n + "|") === 0; }).slice(0, 6).forEach(function (c) {
          kandVak.appendChild(el("figure", {}, [el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + c.id + ".jpg", alt: "Kandidaat " + c.id, loading: "lazy", style: "background:#fff" }), el("figcaption", {}, [
            el("span", { klas: "hint", tekst: "#" + c.id + (sc.beeld_id === c.id ? " · gekozen" : "") }),
            el("button", { type: "button", klas: "knop knop-klein", tekst: "Kies deze kleurplaat", onclick: function () { post("/preek/" + p.id + "/plaatkies", { kleurplaat: true, n: n, id: c.id }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { alert(e.message); }); } }),
          ])]));
        });
      }
      toon();
      return el("div", { klas: "pb-beheer-blad" }, [
        el("h3", { tekst: "Scène " + (n + 1) + (sc.titel ? ": " + sc.titel : "") }),
        el("div", { klas: "pb-beheer-rij" }, [el("div", {}, [huidig]), el("div", {}, [veld("Titel (zichtbaar voor bezoekers)", titel), veld("Kernwoorden in deze scène", wrd), veld("Wat staat er op de kleurplaat (storyboard)", besch), veld("Opdracht aan het beeldmodel (Engels)", prompt, "Eén tafereel: wie en wat, waar, wat ze doen. De vaste regels (zwarte lijnen, geen tekst, niets op elkaar, geen afbeelding van God of de Heere Jezus) voegt het systeem zelf toe.")])]),
        el("div", { klas: "acties" }, [
          el("button", { type: "button", klas: "knop knop-klein", tekst: "Scène opslaan", onclick: function () { leeg(m); bewaar(function (x) { lees(x.scenes[n]); }).then(function () { m.appendChild(melding("ok", "Opgeslagen (opnieuw goedkeuren nodig vóór publicatie).")); ververs(); }, function (e) { m.appendChild(melding("fout", e.message)); }); } }),
          el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: sc.beeld_id ? "Teken opnieuw" : "Teken deze kleurplaat", onclick: function () {
            leeg(m); m.appendChild(melding("let", "Bezig met tekenen: dit duurt één tot vier minuten. Laat dit venster open."));
            bewaar(function (x) { lees(x.scenes[n]); })
              .then(function () { return post("/preek/" + p.id + "/kleurplaat", { n: n, extra: extra.value }); })
              .then(function (j) { return laad().then(function () { leeg(m); m.appendChild(melding("ok", "Nieuwe kandidaat #" + j.id + ". Bekijk hem goed en kies hem als hij klopt.")); toon(); }); }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); });
          } }),
          el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Scène verwijderen", onclick: function () { if (!confirm("Deze scène verwijderen?")) return; bewaar(function (x) { x.scenes.splice(n, 1); }).then(teken, function (e) { alert(e.message); }); } }),
        ]),
        veld("Aanwijzing voor een nieuwe tekening", extra), m, kandVak,
      ]);
    }
    k.appendChild(vak);
    laad().then(teken);
    return k;
  }

  function prentenboekKaart(p) {
    var k = el("section", { klas: "bh-kaart", id: "prentenboek" }, [el("h2", { tekst: "Prentenboek (kinderen)" }),
      el("p", { klas: "hint", tekst: "Per bladzijde: de verhaaltekst, het storyboard (wat er op de plaat moet staan) en de plaat. Laat een plaat tekenen, beoordeel hem en kies de beste. Controleer elke plaat zelf: klopt hij met het verhaal, zijn handen en gezichten goed, staat er geen tekst in? Een plaat kost ongeveer 110 AI-neurons (grens 10.000 per dag; intern stoppen we bij 9.500)." })]);
    var tabs = el("div", { klas: "acties" }), vak = el("div");
    var niveau = "jong", kandidaten = [];
    function laadKandidaten() { return get("/preek/" + p.id + "/platen").then(function (j) { kandidaten = j.platen || []; }, function () { kandidaten = []; }); }
    function teken() {
      leeg(vak);
      [].forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-n") === niveau)); });
      var kind = p.inhoud.groepen.kinderen[niveau] || {};
      var m = el("div");
      var stijl = el("textarea", { rows: 3 }); stijl.value = kind.tekenstijl || "";
      var perPersonage = kind.referenties ? Object.keys(kind.referenties) : [];
      var refBeeld = perPersonage.length
        ? el("div", { klas: "acties" }, perPersonage.map(function (naam) { return el("figure", { style: "margin:6px 8px 6px 0" }, [el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + kind.referenties[naam] + ".jpg", alt: "Voorbeeldplaat van " + naam, style: "max-width:180px;border-radius:10px;display:block" }), el("figcaption", { klas: "hint", tekst: naam })]); }))
        : kind.referentie_id ? el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + kind.referentie_id + ".jpg", alt: "Referentieplaat met de personages", style: "max-width:260px;border-radius:10px;display:block;margin:6px 0" }) : el("p", { klas: "hint", tekst: "Nog geen referentieplaat." });
      vak.appendChild(el("div", { klas: "pb-beheer-stijl" }, [veld("Vaste personages en stijl (Engels, voor herkenbare figuren op elke plaat)", stijl, "Bijvoorbeeld: a Dutch family of four… Alleen nodig als dezelfde personen op meer bladzijden staan."), refBeeld,
        el("div", { klas: "acties" }, refKnoppen(stijl, m)), m]));
      // Bestaande kandidaten per personage (of de gezamenlijke) direct tonen, zodat kiezen ook later kan.
      personagesVan(kind.tekenstijl).forEach(function (naam) { toonKandidaten("ref", null, m, naam); });
      if (!personagesVan(kind.tekenstijl).length) toonKandidaten("ref", null, m);
      // Alle bladzijden zonder plaat in één keer laten tekenen, na elkaar (een plaat duurt één tot vier minuten). Er wordt
      // niets vanzelf gekozen: daarna beoordeel en kies je per bladzijde.
      var zonder = (kind.verhaal || []).map(function (b, n) { return n; }).filter(function (n) {
        var pl = kind.verhaal[n].plaat || {};
        return !pl.beeld_id && (pl.prompt || pl.beschrijving) && !kandidaten.some(function (c) { return String(c.sleutel || "").indexOf("prent|" + niveau + "|" + n + "|") === 0; });
      });
      var alleM = el("div");
      if (alleUitslag) { alleM.appendChild(alleUitslag); alleUitslag = null; }
      if (zonder.length > 1) {
        var alleKnop = el("button", { type: "button", klas: "knop knop-zacht", tekst: "Teken alle " + zonder.length + " ontbrekende platen" });
        alleKnop.addEventListener("click", function () {
          alleKnop.disabled = true; var i = 0, gelukt = 0, mislukt = [];
          (function volgende() {
            if (i >= zonder.length) {
              alleUitslag = melding(mislukt.length ? "fout" : "ok", gelukt + " van de " + zonder.length + " platen getekend. Bekijk elke plaat goed en kies hem als hij klopt." + (mislukt.length ? " Niet gelukt: " + mislukt.join("; ") + "." : ""));
              laadKandidaten().then(teken); return;
            }
            leeg(alleM); alleM.appendChild(melding("let", "Bezig met plaat " + (i + 1) + " van " + zonder.length + " (bladzijde " + (zonder[i] + 1) + "). Een plaat duurt één tot vier minuten. Laat dit venster open."));
            post("/preek/" + p.id + "/plaat", { niveau: niveau, n: zonder[i] }).then(function () { gelukt++; }, function (e) { mislukt.push("bladzijde " + (zonder[i] + 1) + " (" + e.message + ")"); if (e.status === 429 || e.status === 401) i = zonder.length; }).then(function () { i++; volgende(); });
          })();
        });
        vak.appendChild(el("div", { klas: "acties" }, [alleKnop]));
      }
      vak.appendChild(alleM);
      (kind.verhaal || []).forEach(function (blad, n) { vak.appendChild(bladVak(kind, blad, n)); });
    }
    var alleUitslag = null;
    // Namen van de vaste personages uit de tekenstijl (‘Naam: beschrijving; Naam: beschrijving’), zoals personages() in
    // worker/gemeente/prent.ts. Zonder namen: één gezamenlijke voorbeeldplaat.
    function personagesVan(t) {
      return String(t || "").split(/;\s*(?=[A-Z][^:;]{0,30}:)/).map(function (d) { var x = /^([A-Z][^:;]{0,30}):\s*\S/.exec(d.trim()); return x ? x[1].trim() : ""; }).filter(Boolean);
    }
    function refKnoppen(stijl, m) {
      function teken(naam) {
        leeg(m);
        bewaarKind(function (kk) { kk.tekenstijl = stijl.value; }).then(function () { m.appendChild(melding("let", "Bezig met tekenen…")); return post("/preek/" + p.id + "/plaat", naam ? { niveau: niveau, referentie: true, naam: naam } : { niveau: niveau, referentie: true }); })
          .then(function (j) { return laadKandidaten().then(function () { leeg(m); m.appendChild(melding("ok", "Voorbeeldplaat getekend (#" + j.id + "). Kies hem hieronder als hij goed is.")); toonKandidaten("ref", null, m, naam); }); }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); });
      }
      var namen = personagesVan(stijl.value);
      if (!namen.length) return [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Teken referentieplaat", onclick: function () { teken(""); } })];
      return namen.map(function (naam) { return el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Teken voorbeeld: " + naam, onclick: function () { teken(naam); } }); });
    }
    function bewaarKind(wijzig) {
      // Wijzig het kinderdeel in de huidige inhoud en sla de hele inhoud op als nieuwe versie.
      var werk = JSON.parse(JSON.stringify(p.inhoud));
      wijzig(werk.groepen.kinderen[niveau]);
      return put("/preek/" + p.id, { inhoud: werk, notitie: "prentenboek bewerkt (" + niveau + ")" }).then(function () { p.inhoud = werk; });
    }
    function toonKandidaten(soort, n, waar, naam) {
      var sleutel = "prent|" + niveau + "|" + (soort === "ref" ? (naam ? "ref-" + naam : "ref") : String(n)) + "|";
      var lijst = kandidaten.filter(function (c) { return String(c.sleutel || "").indexOf(sleutel) === 0; }).slice(0, 6);
      if (!lijst.length) return;
      var rij = el("div", { klas: "pb-kandidaten" });
      lijst.forEach(function (c) {
        rij.appendChild(el("figure", {}, [el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + c.id + ".jpg", alt: "Kandidaat " + c.id, loading: "lazy" }), el("figcaption", {}, [
          el("span", { klas: "hint", tekst: "#" + c.id + (c.status === "actief" ? " · in gebruik" : "") }),
          el("button", { type: "button", klas: "knop knop-klein", tekst: naam ? "Kies voor " + naam : "Kies deze plaat", onclick: function () { post("/preek/" + p.id + "/plaatkies", soort === "ref" ? (naam ? { niveau: niveau, referentie: true, naam: naam, id: c.id } : { niveau: niveau, referentie: true, id: c.id }) : { niveau: niveau, n: n, id: c.id }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { alert(e.message); }); } }),
        ])]));
      });
      waar.appendChild(rij);
    }
    function bladVak(kind, blad, n) {
      var pl = blad.plaat || {};
      var m = el("div");
      var tekst = el("textarea", { rows: 3 }); tekst.value = blad.tekst || "";
      var voorlees = el("textarea", { rows: 2, placeholder: "Leeg = de verhaaltekst" }); voorlees.value = blad.voorlees || "";
      var velden = {};
      [["beschrijving", "Wat staat er op de plaat (storyboard)", 3], ["personen", "Personen en voorwerpen", 2], ["omgeving", "Omgeving", 1], ["sfeer", "Sfeer en verband met vorige/volgende bladzijde", 2], ["prompt", "Opdracht aan het beeldmodel (Engels)", 4], ["alt", "Korte beschrijving voor schermlezers", 1]].forEach(function (x) { var t = el("textarea", { rows: x[2] }); t.value = pl[x[0]] || ""; velden[x[0]] = [x[1], t]; });
      var refCb = el("input", { type: "checkbox" }); refCb.checked = !!pl.referentie;
      var huidig = pl.beeld_id ? el("img", { src: "/api/g/" + KERK + "/kleurplaat/" + pl.beeld_id + ".jpg", alt: pl.alt || "", style: "width:100%;max-width:420px;border-radius:12px;display:block" }) : el("p", { klas: "hint", tekst: "Nog geen gekozen plaat (de site toont dan een eenvoudige tekening)." });
      var extra = el("input", { type: "text", placeholder: "Optioneel: wat moet er anders? (bijv. ‘zonder hond’, ‘dichterbij’)" });
      var opname = blad.audio_id ? el("audio", { controls: true, src: "/api/g/" + KERK + "/media/" + blad.audio_id, style: "width:100%;max-width:420px" }) : el("p", { klas: "hint", tekst: "Geen opname: de site gebruikt de stem van het apparaat." });
      var neemOp = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "● Spreek deze bladzijde in" });
      var rec = null, stukken = [];
      neemOp.addEventListener("click", function () {
        if (rec) { rec.stop(); return; }
        if (!navigator.mediaDevices || !window.MediaRecorder) { m.appendChild(melding("fout", "Opnemen werkt niet in deze browser.")); return; }
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (stream) {
          stukken = []; rec = new MediaRecorder(stream);
          rec.ondataavailable = function (e) { stukken.push(e.data); };
          rec.onstop = function () {
            stream.getTracks().forEach(function (t) { t.stop(); }); neemOp.textContent = "● Spreek deze bladzijde in";
            var mime = rec.mimeType || "audio/webm"; rec = null;
            var blob = new Blob(stukken, { type: mime });
            var lz = new FileReader();
            lz.onload = function () { post("/preek/" + p.id + "/stem", { niveau: niveau, n: n, mime: mime, audio: String(lz.result).replace(/^data:[^,]*,/, "") }).then(function () { ververs(); preekOpnieuw(p.id); }, function (e) { m.appendChild(melding("fout", e.message)); }); };
            lz.readAsDataURL(blob);
          };
          rec.start(); neemOp.textContent = "■ Stop en bewaar";
        }, function () { m.appendChild(melding("fout", "Geen toegang tot de microfoon.")); });
      });
      var kandVak = el("div");
      var vakBlad = el("div", { klas: "pb-beheer-blad" }, [
        el("h3", { tekst: "Bladzijde " + (n + 1) }),
        el("div", { klas: "pb-beheer-rij" }, [el("div", {}, [huidig]), el("div", {}, [veld("Verhaaltekst", tekst), veld("Voorleestekst (alleen als de uitspraak anders moet)", voorlees), opname, el("div", { klas: "acties" }, [neemOp, blad.audio_id ? el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Opname verwijderen", onclick: function () { post("/preek/" + p.id + "/stem", { niveau: niveau, n: n, verwijder: true }).then(function () { ververs(); preekOpnieuw(p.id); }); } }) : null])])]),
        el("details", {}, [el("summary", { tekst: "Storyboard en tekenopdracht" })].concat(Object.keys(velden).map(function (key) { return veld(velden[key][0], velden[key][1]); })).concat([el("label", { klas: "schakel" }, [refCb, "Dezelfde personages als op de referentieplaat"])])),
        el("div", { klas: "acties" }, [
          el("button", { type: "button", klas: "knop knop-klein", tekst: "Tekst en storyboard opslaan", onclick: function () { leeg(m); bewaarKind(function (kk) { var b = kk.verhaal[n]; b.tekst = tekst.value; b.voorlees = voorlees.value; b.plaat = b.plaat || {}; Object.keys(velden).forEach(function (key) { b.plaat[key] = velden[key][1].value; }); b.plaat.referentie = refCb.checked; }).then(function () { m.appendChild(melding("ok", "Opgeslagen (opnieuw goedkeuren nodig vóór publicatie).")); ververs(); }, function (e) { m.appendChild(melding("fout", e.message)); }); } }),
          el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: pl.beeld_id ? "Teken opnieuw" : "Teken deze plaat", onclick: function () {
            leeg(m); m.appendChild(melding("let", "Bezig met tekenen: dit duurt één tot vier minuten. Laat dit venster open."));
            bewaarKind(function (kk) { var b = kk.verhaal[n]; b.plaat = b.plaat || {}; Object.keys(velden).forEach(function (key) { b.plaat[key] = velden[key][1].value; }); b.plaat.referentie = refCb.checked; })
              .then(function () { return post("/preek/" + p.id + "/plaat", { niveau: niveau, n: n, extra: extra.value }); })
              .then(function (j) { return laadKandidaten().then(function () { leeg(m); m.appendChild(melding("ok", "Nieuwe kandidaat #" + j.id + ". Bekijk hem goed en kies hem als hij klopt.")); leeg(kandVak); toonKandidaten("blad", n, kandVak); }); }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); });
          } }),
        ]),
        veld("Aanwijzing voor een nieuwe tekening", extra), m, kandVak,
      ]);
      toonKandidaten("blad", n, kandVak);
      return vakBlad;
    }
    [["jong", "4–7 jaar"], ["oud", "8–11 jaar"]].forEach(function (x) { tabs.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", "data-n": x[0], tekst: x[1], onclick: function () { niveau = x[0]; teken(); } })); });
    k.appendChild(tabs); k.appendChild(vak);
    laadKandidaten().then(teken);
    return k;
  }

  // bron: transcriptie, audio, link
  function bronKaart(p) {
    var ta = el("textarea", { klas: "groot", id: "bronTekst" }); ta.value = p.bron.tekst || "";
    var soort = el("select", {}, [["transcriptie", "Transcriptie"], ["aantekeningen", "Aantekeningen / samenvatting"], ["tekst", "Uitgeschreven preektekst"]].map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    soort.value = p.bron.soort || "tekst";
    var opname = el("input", { type: "url", placeholder: "https://… (alleen als openbaar delen mag)" }); opname.value = p.bron.opname || "";
    var titelIn = el("input", { type: "text" }); titelIn.value = p.titel || "";
    var schrift = el("input", { type: "text" }); schrift.value = p.schrift || "";
    var predikant = el("input", { type: "text" }); predikant.value = p.predikant || "";
    var serie = el("select", {}, [el("option", { value: "", tekst: "(geen serie)" })].concat((data.series || []).map(function (s) { return el("option", { value: s.id, tekst: s.naam }); })));
    serie.value = p.serie_id || "";
    var m = el("div");
    var bestand = el("input", { type: "file", accept: "audio/*,video/mp4", id: "audioBestand" });
    var voortgang = el("div", { klas: "voortgang", hidden: true }, [el("i")]);
    var opnameKnop = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "● Neem op met de microfoon" });
    // Een opname van de hele dienst: eerst kiezen welk deel de preek is (begin en einde), dan pas uitschrijven. Zo komen
    // zang, afkondigingen en gebeden niet in de bron en blijft het dagbudget gespaard.
    var deelVak = el("div");
    function tijd(s) { s = Math.max(0, Math.round(s)); var u = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60), se = s % 60; return (u ? u + ":" + (mi < 10 ? "0" : "") : "") + mi + ":" + (se < 10 ? "0" : "") + se; }
    function seconden(v) { var d = String(v || "").trim().split(":").map(Number); if (!d.length || d.some(function (x) { return !(x >= 0); })) return NaN; return d.reduce(function (a, x) { return a * 60 + x; }, 0); }
    function kiesDeel(file) {
      leeg(deelVak); leeg(m); voortgang.hidden = true;
      var url = URL.createObjectURL(file), speler = el("audio", { controls: true, preload: "metadata", src: url, style: "width:100%;max-width:560px" });
      var van = el("input", { type: "text", inputmode: "numeric", placeholder: "0:00", size: 8 }), tot = el("input", { type: "text", inputmode: "numeric", placeholder: "einde", size: 8 });
      var info = el("p", { klas: "hint", role: "status" });
      var start = el("button", { type: "button", klas: "knop", tekst: "Schrijf dit deel uit" });
      function keuze() { var d = speler.duration, a = seconden(van.value), b = seconden(tot.value); a = a >= 0 ? a : 0; b = b > 0 ? Math.min(b, d || b) : d; return { duur: d, van: a, tot: b, goed: d > 0 && b > a + 5 }; }
      function werkBij() {
        var k = keuze();
        if (!(k.duur > 0)) { info.textContent = "De lengte van dit bestand is niet te lezen: het wordt in zijn geheel uitgeschreven."; start.disabled = false; return; }
        var min = Math.ceil((k.tot - k.van) / 60), over = data.ai ? Math.max(0, data.ai.dagbudget - data.ai.vandaag) : null, nodig = Math.round(min * 47);
        start.disabled = !k.goed;
        info.textContent = !k.goed ? "Het einde moet na het begin liggen."
          : "Gekozen: " + tijd(k.van) + " tot " + tijd(k.tot) + " (" + min + " minuten van de " + Math.ceil(k.duur / 60) + "). Uitschrijven kost ongeveer " + nodig + " neurons" + (over === null ? "." : "; vandaag is er nog " + over + " over." + (nodig > over ? " Dat is te weinig: kies een korter deel of ga morgen verder (wat klaar is, blijft bewaard zolang dit venster open is)." : ""))
            + (min > 60 ? " Let op: dat is meer dan een uur. Een preek duurt meestal 30 tot 45 minuten." : "");
      }
      speler.addEventListener("loadedmetadata", werkBij); speler.addEventListener("error", werkBij);
      van.addEventListener("input", werkBij); tot.addEventListener("input", werkBij);
      start.addEventListener("click", function () {
        var k = keuze(); try { speler.pause(); } catch (e) { /* speelde niet */ }
        leeg(deelVak); URL.revokeObjectURL(url);
        transcribeerBestand(file, ta, voortgang, m, k.duur > 0 ? { van: k.van, tot: k.tot, duur: k.duur } : null);
      });
      deelVak.appendChild(el("div", { klas: "bh-deel" }, [
        el("p", {}, [el("b", { tekst: "Welk deel is de preek?" }), " Luister en zet het begin en het einde. Laat je de velden leeg, dan wordt de hele opname uitgeschreven."]),
        speler,
        el("div", { klas: "rij" }, [
          el("div", { klas: "veld" }, [el("span", { klas: "lbl", tekst: "Begin van de preek" }), van, el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "De preek begint hier", onclick: function () { van.value = tijd(speler.currentTime); werkBij(); } })]),
          el("div", { klas: "veld" }, [el("span", { klas: "lbl", tekst: "Einde van de preek" }), tot, el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "De preek eindigt hier", onclick: function () { tot.value = tijd(speler.currentTime); werkBij(); } })]),
        ]),
        info, el("div", { klas: "acties" }, [start]),
      ]));
      werkBij();
    }
    bestand.addEventListener("change", function () { if (bestand.files[0]) kiesDeel(bestand.files[0]); });
    var rec = null, stukken = [];
    opnameKnop.addEventListener("click", function () {
      if (rec) { rec.stop(); return; }
      if (!navigator.mediaDevices || !window.MediaRecorder) { m.appendChild(melding("fout", "Opnemen wordt in deze browser niet ondersteund. Upload een audiobestand.")); return; }
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        stukken = []; rec = new MediaRecorder(stream);
        rec.ondataavailable = function (e) { stukken.push(e.data); };
        rec.onstop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); opnameKnop.textContent = "● Neem op met de microfoon"; var blob = new Blob(stukken, { type: rec.mimeType }); rec = null; transcribeerBestand(blob, ta, voortgang, m); };
        rec.start(); opnameKnop.textContent = "■ Stop opname en schrijf uit";
      }, function () { m.appendChild(melding("fout", "Geen toegang tot de microfoon.")); });
    });
    return el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "1. Bron van de preek" }),
      el("p", { klas: "hint", tekst: "De bron is nooit openbaar. Hij wordt alleen gebruikt om de uitwerking te maken en om te controleren wat de predikant echt heeft gezegd." }),
      el("div", { klas: "rij" }, [veld("Voorlopig thema", titelIn), veld("Schriftgedeelte", schrift), veld("Predikant", predikant), veld("Preekserie", serie)]),
      el("div", { klas: "rij" }, [veld("Audiobestand uitschrijven", bestand, "MP3, M4A, WAV, ook een opname van de hele dienst (bijvoorbeeld van kerkdienstgemist.nl): je kiest daarna welk deel de preek is. Wordt in je browser in stukjes van een minuut omgezet en via Workers AI uitgeschreven (binnen het gratis dagbudget)."), el("div", { klas: "veld" }, [el("span", { klas: "lbl", tekst: "Of neem nu op" }), opnameKnop])]),
      deelVak, voortgang,
      veld("Soort bron", soort),
      veld("Transcriptie, preektekst of aantekeningen", ta, "Plak hier een bestaande transcriptie, of vul aan na het uitschrijven. Controleer vooral Bijbelnamen en verwijzingen."),
      veld("Link naar de preekopname (optioneel)", opname, "Alleen invullen als de kerk de opname openbaar deelt. Wordt dan bij Volwassenen getoond."),
      el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop", tekst: "Bron opslaan", onclick: function () {
        leeg(m);
        put("/preek/" + p.id, { titel: titelIn.value, schrift: schrift.value, predikant: predikant.value, serie_id: serie.value ? +serie.value : null, bron: { tekst: ta.value, soort: soort.value, opname: opname.value } }).then(function () { m.appendChild(melding("ok", "Opgeslagen.")); }, function (e) { m.appendChild(melding("fout", e.message)); });
      } })]), m,
    ]);
  }

  // Een opname uitschrijven: audio → 16 kHz mono → stukken van een minuut → Workers AI (whisper). Het omzetten, het
  // lezen van een lange MP3 in delen, opnieuw proberen en hervatten staan in uitschrijven.js (GM.uitschrijven).
  function transcribeerBestand(file, ta, voortgang, m, deel) {
    leeg(m);
    var taak = window.GM && GM.uitschrijven ? GM.uitschrijven(file, {
      van: deel ? deel.van : 0, tot: deel ? deel.tot : 0, duur: deel ? deel.duur : 0,
      stuur: function (audio, seconden) { return post("/transcribeer", { audio: audio, seconden: seconden }).then(function (j) { return j.tekst; }); },
      voortgang: function (s) {
        voortgang.firstChild.style.width = Math.max(2, Math.round(s.deel * 100)) + "%";
        leeg(m); m.appendChild(melding("let", "Uitschrijven: " + s.minuten + " minuut/minuten klaar" + (s.inDelen ? " (" + Math.round(s.deel * 100) + " % van het bestand gelezen)" : "") + ". Laat dit venster open."));
      },
    }) : null;
    if (!taak || !taak.kan) { m.appendChild(melding("fout", "Deze browser kan geen audio omzetten. Gebruik Chrome, Edge of Safari op een computer.")); return; }
    voortgang.hidden = false; voortgang.firstChild.style.width = "2%";
    m.appendChild(melding("let", "Audio wordt voorbereid…"));
    var geplaatst = 0, eerste = true;
    // Wat klaar is, gaat naar het tekstvak: bij een onderbreking is er niets kwijt. Na hervatten sluit de rest erop aan.
    function plaats() {
      var tekst = taak.teksten.slice(geplaatst).join(" ").replace(/\s+/g, " ").trim(); geplaatst = taak.teksten.length;
      if (!tekst) return;
      ta.value = (ta.value ? ta.value + (eerste ? "\n\n" : " ") : "") + tekst; eerste = false;
    }
    function ga() {
      taak.ga().then(function () {
        plaats(); voortgang.firstChild.style.width = "100%";
        leeg(m); m.appendChild(melding("ok", "Klaar: " + Math.max(1, Math.round(taak.seconden / 60)) + " minuut/minuten uitgeschreven. Controleer de tekst en klik op ‘Bron opslaan’."));
      }, function (e) {
        plaats(); leeg(m);
        var gelezen = !taak.minuten && !/budget|inlog/i.test(e.message || "") && !e.status;
        m.appendChild(melding("fout", gelezen ? "Dit bestand kan niet worden gelezen (" + (e.message || e) + "). Probeer MP3, M4A of WAV."
          : "Gestopt bij minuut " + (taak.minuten + 1) + ": " + (e.message || e) + (taak.minuten ? " Wat al klaar was, staat in het tekstvak." : "")));
        if (!gelezen) m.appendChild(el("p", {}, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Ga verder vanaf minuut " + (taak.minuten + 1), onclick: function () { leeg(m); m.appendChild(melding("let", "Verder met uitschrijven…")); ga(); } })]));
      });
    }
    ga();
  }

  /* Het antwoord van Claude terugplaatsen, zo eenvoudig mogelijk (besluit Martijn 01-12-2026): één knop leest het klembord
     en leest meteen in. Lukt dat niet (browser geeft geen toegang), dan plakken in het tekstvak. Stopte Claude halverwege,
     dan kan het volgende deel (na ‘ga verder’) erachter worden geplakt; de server voegt de delen samen. */
  function antwoordBlok(p, naInlezen) {
    var m = el("div");
    var plak = el("textarea", { klas: "groot", rows: 4, placeholder: "…of plak het antwoord hier (Ctrl+V of Cmd+V) en klik op ‘Lees in’." });
    var knopDeel = el("button", { type: "button", klas: "knop knop-zacht", tekst: "Plak het volgende deel erbij", onclick: function () { klembord(true); } });
    knopDeel.hidden = true;
    function lees() {
      if (!plak.value.trim()) { leeg(m); m.appendChild(melding("fout", "Er is nog niets geplakt.")); return; }
      leeg(m); m.appendChild(melding("let", "Bezig met inlezen…"));
      post("/preek/" + p.id + "/importeer", { json: plak.value }).then(function (j) {
        knopDeel.hidden = true; leeg(m);
        m.appendChild(melding("ok", "Ingelezen als concept. Er wordt niets gepubliceerd: jij controleert alles en keurt goed.", (j.fouten || []).concat(j.waarschuwingen || [])));
        if (naInlezen) naInlezen(j);
      }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); knopDeel.hidden = !/niet compleet/.test(e.message || ""); });
    }
    function klembord(aanvullen) {
      var geenToegang = function () { plak.focus(); leeg(m); m.appendChild(melding("let", "De browser geeft geen toegang tot het klembord. Plak het antwoord in het tekstvak (Ctrl+V of Cmd+V) en klik op ‘Lees in’.")); };
      if (!navigator.clipboard || !navigator.clipboard.readText) return geenToegang();
      navigator.clipboard.readText().then(function (t) {
        if (!t || !t.trim()) { leeg(m); m.appendChild(melding("fout", "Het klembord is leeg. Klik in Claude op de kopieerknop onder het antwoord en probeer het opnieuw.")); return; }
        plak.value = aanvullen ? plak.value + t : t;
        lees();
      }, geenToegang);
    }
    return el("div", { klas: "antwoord-inlezen" }, [
      el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop", tekst: "Plak het antwoord en lees in", onclick: function () { klembord(false); } }), knopDeel]),
      plak,
      el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Lees in", onclick: lees })]),
      m,
    ]);
  }

  function generatieKaart(p) {
    var m = el("div");
    return el("section", { klas: "bh-kaart", id: "uitwerking-maken" }, [
      el("h2", { tekst: "2. Uitwerking laten maken" }),
      el("p", { klas: "hint", tekst: "Aanbevolen: kopieer de opdracht naar Claude of ChatGPT die je al gebruikt en plak het antwoord terug. Dat geeft een volledige uitwerking, met een storyboard bij elke bladzijde van het prentenboek. De ingebouwde Workers AI (gratis tegoed, met dagbudget) geeft alleen een snelle eerste opzet: korte kinderverhalen en vaak geen storyboards, dus veel nawerk. In beide gevallen wordt het een concept dat jij controleert." }),
      el("div", { klas: "acties" }, [
        el("button", { type: "button", klas: "knop", tekst: "Kopieer de opdracht (aanbevolen)", onclick: function () {
          get("/preek/" + p.id + "/opdracht").then(function (j) { return navigator.clipboard.writeText(j.opdracht).then(function () { leeg(m); m.appendChild(melding("ok", "De opdracht (met de bron) staat op je klembord. Open Claude, plak (Ctrl+V of Cmd+V) en verstuur. Wacht tot het antwoord klaar is (enkele minuten).")); m.appendChild(el("p", {}, [el("a", { klas: "knop knop-zacht", href: "https://claude.ai/new", target: "_blank", rel: "noopener", tekst: "Open Claude" })])); }, function () { var t = el("textarea", { klas: "groot", rows: 6, readonly: "readonly" }); t.value = j.opdracht; leeg(m); m.appendChild(melding("let", "Kopiëren lukte niet automatisch: de opdracht staat hieronder. Selecteer alles en kopieer hem zelf.")); m.appendChild(t); t.select(); }); }, function (e) { m.appendChild(melding("fout", e.message)); });
        } }),
        el("button", { type: "button", klas: "knop knop-zacht", tekst: "Snelle opzet met Workers AI", onclick: function () {
          leeg(m); m.appendChild(melding("let", "Bezig… dit duurt meestal twee tot drie minuten. Laat dit venster open."));
          post("/preek/" + p.id + "/genereer").then(function (j) { leeg(m); m.appendChild(melding("ok", "Gegenereerd. Controleer alles hieronder.", (j.fouten || []).concat(j.waarschuwingen || []))); setTimeout(function () { preekOpnieuw(p.id); }, 900); }, function (e) { leeg(m); m.appendChild(melding("fout", e.message)); });
        } }),
      ]),
      m,
      el("h3", { tekst: "Antwoord van Claude terugplaatsen" }),
      el("p", { klas: "hint", tekst: "Klik in Claude op de kopieerknop onder het antwoord en daarna hier op ‘Plak het antwoord en lees in’. Stopte Claude halverwege? Typ daar ‘ga verder’, kopieer ook dat deel en klik op ‘Plak het volgende deel erbij’." }),
      antwoordBlok(p, function () { setTimeout(function () { preekOpnieuw(p.id); }, 900); }),
    ]);
  }

  // ---------- veldeditor (hele inhoud als formulier) ----------
  var LABELS = {
    thema: "Thema", kort: "Korte uitnodiging", periode: "Periode (kerkelijk jaar)", schrift: "Schriftgedeelten", ref: "Bijbelverwijzing", hoofd: "Preektekst", kerntekst: "Kerntekst", tekst: "Tekst", vertaling: "Vertaling",
    uitspraken: "Uitspraken", herkomst: "Herkomst", samenvatting: "Samenvatting", lang: "Uitgebreid (verdieping)", kop: "Kop", opbouw: "Opbouw van de preek", punten: "Punten", verbanden: "Bijbelse verbanden", titel: "Titel", uitleg: "Uitleg",
    testament: "Testament", begrippen: "Begrippen", woord: "Woord", achtergrond: "Achtergrond", groepen: "Per leeftijdsgroep", kinderen: "Kinderen", jong: "4–7 jaar", oud: "8–11 jaar", verhaal: "Verhaal", beeld: "Plaat", kern: "Kern",
    onthoudtekst: "Onthoudtekst", thuis: "Thuis samen doen", gebed: "Gebed", activiteiten: "Activiteiten", tieners: "Tieners", intro: "Intro", keuze: "Keuzevraag", vraag: "Vraag", opties: "Opties", reactie: "Reactie", afsluiting: "Afsluiting",
    dilemma: "Dilemma", situatie: "Situatie", gedachten: "Gedachten", vragen: "Vragen", antwoord: "Antwoord", refs: "Verwijzingen", reflectie: "Reflectie", uitdaging: "Uitdaging", volwassenen: "Volwassenen", toepassing: "Toepassing",
    bezinning: "Bezinning", gezinsgesprek: "Gezinsgesprek", opname: "Link opname", verdieping: "Verdieping", gespreksvragen: "Gespreksvragen", leesrooster: "Leesrooster", woensdag: "Woensdagmoment", datum: "Datum", vanaf: "Verschijnt vanaf (ISO, bijv. 2026-12-02T07:00:00+01:00)",
    kernvraag: "Kernvraag", gezin: "Voor aan tafel", kleurplaat: "Kleurplaat", woorden: "Woorden", onderschrift: "Onderschrift", sets: "Vaste combinaties", tijdlijn: "Bijbelse tijdlijn", toelichting: "Toelichting", meta: "Herkomst van deze uitwerking",
    gegenereerd_door: "Gemaakt door", bron_soort: "Soort bron", opmerking: "Opmerking (wordt getoond)", type: "Soort activiteit", paren: "Paren", goed: "Nummer goede antwoord (0 = eerste)", items: "Onderdelen", extra: "Extra woorden", grootte: "Grootte", plaat: "Plaat", stukken: "Stukjes", zoek: "Te zoeken", id: "Motief", label: "Label", kaarten: "Kaarten", naam: "Naam",
  };
  var LANG = /samenvatting|tekst|intro|reactie|antwoord|situatie|uitleg|gebed|thuis|gezin|opmerking|afsluiting|toelichting/;
  function editor(waarde, sleutel, opslaan) {
    if (Array.isArray(waarde)) {
      var d = el("details", { klas: "je" }, [el("summary", { tekst: (LABELS[sleutel] || sleutel) + " (" + waarde.length + ")" })]);
      var lijst = el("div", { klas: "je-lijst" });
      function teken() {
        leeg(lijst);
        waarde.forEach(function (item, i) {
          var rij = el("div", { klas: "je-item" });
          rij.appendChild(el("div", { klas: "je-item-knoppen" }, [
            el("button", { type: "button", "aria-label": "Omhoog", tekst: "↑", onclick: function () { if (i) { var t = waarde[i - 1]; waarde[i - 1] = waarde[i]; waarde[i] = t; teken(); } } }),
            el("button", { type: "button", "aria-label": "Omlaag", tekst: "↓", onclick: function () { if (i < waarde.length - 1) { var t = waarde[i + 1]; waarde[i + 1] = waarde[i]; waarde[i] = t; teken(); } } }),
            el("button", { type: "button", "aria-label": "Verwijderen", tekst: "✕", onclick: function () { if (confirm("Dit onderdeel verwijderen?")) { waarde.splice(i, 1); teken(); } } }),
          ]));
          rij.appendChild(editor(item, sleutel + "[]", function (nw) { waarde[i] = nw; }));
          lijst.appendChild(rij);
        });
        d.firstChild.textContent = (LABELS[sleutel] || sleutel) + " (" + waarde.length + ")";
      }
      teken();
      d.appendChild(lijst);
      d.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "+ Toevoegen", onclick: function () {
        var voorbeeld = waarde.length ? JSON.parse(JSON.stringify(waarde[waarde.length - 1])) : "";
        (function wis(o) { if (o && typeof o === "object") Object.keys(o).forEach(function (k) { if (typeof o[k] === "string") o[k] = k === "type" || k === "herkomst" || k === "testament" ? o[k] : ""; else if (Array.isArray(o[k])) o[k] = o[k].length && typeof o[k][0] === "string" ? [""] : []; else wis(o[k]); }); })(voorbeeld);
        waarde.push(typeof voorbeeld === "string" ? "" : voorbeeld); teken(); d.open = true;
      } }));
      return d;
    }
    if (waarde && typeof waarde === "object") {
      var box = el(sleutel ? "details" : "div", { klas: sleutel ? "je" : "" });
      if (sleutel) box.appendChild(el("summary", { tekst: LABELS[sleutel.replace("[]", "")] || sleutel }));
      Object.keys(waarde).forEach(function (k) {
        if (k === "schema") return;
        box.appendChild(editor(waarde[k], k, function (nw) { waarde[k] = nw; }));
      });
      return box;
    }
    var label = LABELS[sleutel.replace("[]", "")] || sleutel.replace("[]", "");
    if (typeof waarde === "boolean") { var cb = el("input", { type: "checkbox" }); cb.checked = waarde; cb.addEventListener("change", function () { opslaan(cb.checked); }); return el("label", { klas: "schakel" }, [cb, label]); }
    if (typeof waarde === "number") { var nr = el("input", { type: "number", value: String(waarde) }); nr.addEventListener("input", function () { opslaan(Number(nr.value)); }); return veld(label, nr); }
    if (sleutel === "herkomst") { var sel = el("select", {}, ["predikant", "samenvatting", "preek", "aanvulling"].map(function (x) { return el("option", { value: x, tekst: x }); })); sel.value = waarde || ""; sel.addEventListener("change", function () { opslaan(sel.value); }); return veld(label, sel); }
    var lang = LANG.test(sleutel) || String(waarde || "").length > 90;
    var inp = lang ? el("textarea") : el("input", { type: "text" });
    inp.value = waarde == null ? "" : String(waarde);
    inp.addEventListener("input", function () { opslaan(inp.value); });
    return veld(label, inp);
  }

  function inhoudKaart(p) {
    var werk = JSON.parse(JSON.stringify(p.inhoud || {}));
    var m = el("div"), houder = el("div");
    var jsonVak = el("textarea", { klas: "groot", hidden: true, "aria-label": "Inhoud als JSON" });
    var stand = "form";
    houder.appendChild(editor(werk, "", function () {}));
    var wissel = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Toon als JSON (gevorderd)", onclick: function () {
      if (stand === "form") { jsonVak.value = JSON.stringify(werk, null, 2); jsonVak.hidden = false; houder.hidden = true; stand = "json"; wissel.textContent = "Toon als formulier"; }
      else { try { werk = JSON.parse(jsonVak.value); } catch (e) { alert("De JSON is niet geldig: " + e.message); return; } leeg(houder); houder.appendChild(editor(werk, "", function () {})); jsonVak.hidden = true; houder.hidden = false; stand = "form"; wissel.textContent = "Toon als JSON (gevorderd)"; }
    } });
    var gecontroleerd = el("input", { type: "checkbox", id: "markeer" });
    var notitie = el("input", { type: "text", placeholder: "Wat heb je gewijzigd? (voor de versiegeschiedenis)" });
    return el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "3. Controleren en aanpassen" }),
      el("p", { klas: "hint", tekst: "Pas teksten aan per groep. Wijzig je inhoud die al is goedgekeurd of gepubliceerd, dan moet hij opnieuw worden goedgekeurd; tot dan blijft de gepubliceerde versie zichtbaar." }),
      wissel, houder, jsonVak,
      veld("Notitie bij deze versie", notitie),
      p.status === "concept" || p.status === "gegenereerd" ? el("label", { klas: "schakel", for: "markeer" }, [gecontroleerd, "Ik heb alles gecontroleerd (status wordt Gecontroleerd)"]) : null,
      el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop", tekst: "Inhoud opslaan", onclick: function () {
        leeg(m);
        if (stand === "json") { try { werk = JSON.parse(jsonVak.value); } catch (e) { m.appendChild(melding("fout", "De JSON is niet geldig: " + e.message)); return; } }
        put("/preek/" + p.id, { inhoud: werk, notitie: notitie.value || "handmatig bewerkt", markeer_gecontroleerd: gecontroleerd.checked }).then(function (j) { m.appendChild(melding("ok", "Opgeslagen. Status: " + (STATUSNAAM[j.status] || j.status) + ".", j.fouten)); ververs(); setTimeout(function () { preekOpnieuw(p.id); }, 1200); }, function (e) { m.appendChild(melding("fout", e.message)); });
      } })]), m,
    ]);
  }

  function versieKaart(p, versies) {
    var t = el("table", { klas: "bh-tabel" }, [el("thead", {}, [el("tr", {}, ["Versie", "Status", "Notitie", "Tijd", ""].map(function (x) { return el("th", { tekst: x }); }))])]);
    var tb = el("tbody"), m = el("div");
    versies.forEach(function (v) {
      tb.appendChild(el("tr", {}, [el("td", { tekst: String(v.versie) }), el("td", {}, [statusChip(v.status)]), el("td", { tekst: v.notitie }), el("td", { tekst: tijd(v.tijd) }), el("td", {}, [
        el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Bekijk", onclick: function () { get("/preek/" + p.id + "/versie/" + v.versie).then(function (j) { var w = window.open("", "_blank"); if (w) { w.document.title = "Versie " + v.versie; var pre = w.document.createElement("pre"); pre.textContent = JSON.stringify(j.versie.inhoud, null, 2); w.document.body.appendChild(pre); } }); } }),
        " ",
        el("button", { type: "button", klas: "knop knop-klein", tekst: "Herstel", onclick: function () { if (confirm("Versie " + v.versie + " terugzetten als huidige inhoud? (opnieuw goedkeuren nodig)")) post("/preek/" + p.id + "/herstel", { versie: v.versie }).then(function () { preekOpnieuw(p.id); }, function (e) { m.appendChild(melding("fout", e.message)); }); } }),
      ])]));
    });
    t.appendChild(tb);
    return el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Versies" }), versies.length ? t : el("p", { tekst: "Nog geen versies." }), m]);
  }

  // ---------- inzendingen ----------
  function inzendingen() {
    var status = "wacht";
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Inzendingen voor het prikbord" }), el("p", { klas: "hint", tekst: "Keur alleen goed als er uitsluitend een tekening op staat: geen namen, gezichten, personen, adressen of andere gegevens. Afwijzen wist de foto direct." })]);
    var keuze = el("div", { klas: "acties" }), grid = el("div", { klas: "inzend-grid" }), m = el("div");
    [["wacht", "Wachtrij"], ["goedgekeurd", "Goedgekeurd"], ["afgewezen", "Afgewezen"]].forEach(function (x) { keuze.appendChild(el("button", { type: "button", klas: "chip", "data-s": x[0], tekst: x[1], onclick: function () { status = x[0]; laad(); } })); });
    function laad() {
      [].forEach.call(keuze.children, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-s") === status)); });
      leeg(grid); grid.appendChild(el("p", { tekst: "Laden…" }));
      get("/inzendingen?status=" + status).then(function (j) {
        leeg(grid);
        if (!j.inzendingen.length) grid.appendChild(el("p", { tekst: "Niets in deze lijst." }));
        j.inzendingen.forEach(function (i) {
          var knoppen = el("div", { klas: "acties" });
          function actie(a, tekst, zacht) { return el("button", { type: "button", klas: "knop knop-klein" + (zacht ? " knop-zacht" : ""), tekst: tekst, onclick: function () { if (a === "verwijderen" && !confirm("Definitief verwijderen?")) return; post("/inzending/" + i.id, { actie: a }).then(function () { ververs(); laad(); }, function (e) { m.appendChild(melding("fout", e.message)); }); } }); }
          if (status !== "goedgekeurd" && status !== "afgewezen") knoppen.appendChild(actie("goedkeuren", "Goedkeuren"));
          if (status !== "afgewezen") knoppen.appendChild(actie("afwijzen", "Afwijzen", true));
          knoppen.appendChild(actie("verwijderen", "Verwijderen", true));
          grid.appendChild(el("div", { klas: "inzend" }, [status === "afgewezen" ? el("p", { klas: "info", tekst: "(foto gewist)" }) : el("img", { src: PUB + "/prikbord/" + i.id + ".jpg", alt: "Inzending " + i.id }), el("div", { klas: "info" }, [el("strong", { tekst: "#" + i.id }), " · " + tijd(i.ingezonden), el("br"), i.titel ? "Bij: " + i.titel : "Zonder preek", i.melding ? el("div", { klas: "hint", tekst: "Let op: " + i.melding }) : null, i.bewaar_tot ? el("div", { klas: "hint", tekst: "Bewaard tot " + tijd(i.bewaar_tot) }) : null]), knoppen]));
        });
      }, function (e) { leeg(grid); grid.appendChild(melding("fout", e.message)); });
    }
    k.appendChild(keuze); k.appendChild(m); k.appendChild(grid);
    main.appendChild(k);
    laad();
  }

  // ---------- kleurplaten ----------
  function kleurplaten() {
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Kleurplaten" }), el("p", { klas: "hint", tekst: "Vooraf goedgekeurde kleurplaten staan onder ‘Klaar om te kleuren’. Maak er een met de tekenset, of upload een eigen tekening (zwart-wit). De illustraties en kleurplaten bij een preek staan hier niet: die zijn zichtbaar zodra de preek is gepubliceerd en wijzig je bij de preek zelf." })]);
    var lijst = el("div", { klas: "inzend-grid" }), m = el("div");
    function laad() {
      leeg(lijst);
      get("/kleurplaten").then(function (j) {
        if (!j.kleurplaten.length) lijst.appendChild(el("p", { tekst: "Nog geen opgeslagen kleurplaten." }));
        j.kleurplaten.forEach(function (x) {
          var kn = el("div", { klas: "acties" });
          function a(act, t) { return el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: t, onclick: function () { post("/kleurplaat/" + x.id, { actie: act }).then(laad, function (e) { m.appendChild(melding("fout", e.message)); }); } }); }
          if (x.soort === "ai") kn.appendChild(a("vooraf", "Maak vooraf-goedgekeurd"));
          kn.appendChild(a(x.status === "actief" ? "verbergen" : "tonen", x.status === "actief" ? "Verbergen" : "Tonen"));
          kn.appendChild(a("verwijderen", "Verwijderen"));
          lijst.appendChild(el("div", { klas: "inzend" }, [el("img", { src: PUB + "/kleurplaat/" + x.id + ".jpg", alt: x.titel }), el("div", { klas: "info", tekst: x.titel + " · " + (x.soort === "ai" ? "AI (cache)" : "vooraf") + " · " + x.status + (x.preek ? " · " + x.preek : "") }), kn]));
        });
      });
    }
    var woorden = el("input", { type: "text", placeholder: "bijv. licht, nieuwe aarde, familie" }), titelIn = el("input", { type: "text", placeholder: "Titel" });
    var preekSel = el("select", {}, [el("option", { value: "", tekst: "(alle preken)" })].concat(data.preken.map(function (p) { return el("option", { value: p.slug, tekst: K.kort(p.datum) + " " + (p.titel || p.slug) }); })));
    var voorbeeld = el("div", { style: "max-width:260px;aspect-ratio:210/297;background:#fff;border:1px solid var(--lijn)" });
    function svgVan() {
      var w = woorden.value.split(",").map(function (x) { return x.trim().toLowerCase(); }).filter(GM.teken.kent);
      var binnen = '<rect x="34" y="34" width="932" height="1346" rx="28" fill="none" stroke="#111" stroke-width="5"/><text x="500" y="105" text-anchor="middle" font-family="Georgia, serif" font-size="46" fill="#111">Reis met ons mee</text><g transform="translate(70 150)"><svg width="860" height="1090" viewBox="0 0 860 1090">' + GM.teken.scene({ woorden: w, breedte: 860, hoogte: 1090, modus: "lijn", kaarsen: 1 }) + "</svg></g>";
      return GM.teken.svg(binnen, 1000, 1414, "lijn");
    }
    woorden.addEventListener("input", function () { voorbeeld.innerHTML = svgVan(); });
    var bestand = el("input", { type: "file", accept: "image/png,image/jpeg" });
    function upload(dataUrl) { return post("/kleurplaat", { titel: titelIn.value || woorden.value || "Kleurplaat", preek: preekSel.value || null, beeld: dataUrl }).then(function () { m.appendChild(melding("ok", "Toegevoegd.")); laad(); }, function (e) { m.appendChild(melding("fout", e.message)); }); }
    k.appendChild(el("div", { klas: "rij" }, [veld("Woorden (tekenset)", woorden, "Woorden die de tekenset kent: " + GM.teken.woorden.slice(0, 30).join(", ") + " …"), veld("Titel", titelIn), veld("Bij preek", preekSel)]));
    k.appendChild(voorbeeld);
    k.appendChild(el("div", { klas: "acties" }, [
      el("button", { type: "button", klas: "knop", tekst: "Opslaan als vooraf-goedgekeurde kleurplaat", onclick: function () {
        var img = new Image();
        img.onload = function () { var c = document.createElement("canvas"); c.width = 1240; c.height = 1754; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); upload(c.toDataURL("image/png")); };
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgVan());
      } }),
      veld("Of upload een eigen kleurplaat", bestand),
      el("button", { type: "button", klas: "knop knop-zacht", tekst: "Upload", onclick: function () { var f = bestand.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { upload(r.result); }; r.readAsDataURL(f); } }),
    ]));
    k.appendChild(m); k.appendChild(lijst);
    main.appendChild(k);
    voorbeeld.innerHTML = svgVan();
    laad();
  }

  // ---------- series en kerkelijk jaar ----------
  function reisBeheer() {
    var m = el("div");
    var sk = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Preekseries" })]);
    (data.series || []).forEach(function (s) {
      var naam = el("input", { type: "text", value: s.naam }), oms = el("input", { type: "text", value: s.omschrijving || "" });
      sk.appendChild(el("div", { klas: "rij" }, [veld("Naam", naam), veld("Omschrijving", oms), el("div", { klas: "acties" }, [
        el("button", { type: "button", klas: "knop knop-klein", tekst: "Opslaan", onclick: function () { post("/serie", { id: s.id, naam: naam.value, omschrijving: oms.value }).then(ververs).then(toon, function (e) { m.appendChild(melding("fout", e.message)); }); } }),
        el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Verwijder", onclick: function () { if (confirm("Serie verwijderen? Preken blijven bestaan.")) post("/serie/" + s.id + "/verwijder").then(ververs).then(toon); } }),
      ])]));
    });
    var nNaam = el("input", { type: "text", placeholder: "bijv. Advent 2026: Hij komt" }), nOms = el("input", { type: "text" });
    sk.appendChild(el("h3", { tekst: "Nieuwe serie" }));
    sk.appendChild(el("div", { klas: "rij" }, [veld("Naam", nNaam), veld("Omschrijving", nOms), el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop knop-klein", tekst: "Toevoegen", onclick: function () { post("/serie", { naam: nNaam.value, omschrijving: nOms.value }).then(ververs).then(toon, function (e) { m.appendChild(melding("fout", e.message)); }); } })])]));
    sk.appendChild(el("p", { klas: "hint", tekst: "Koppel een preek aan een serie bij ‘1. Bron van de preek’." }));
    main.appendChild(sk);

    var pk = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Kerkelijk jaar" }), el("p", { klas: "hint", tekst: "De perioden worden berekend. Pas een periode aan (naam, data, kleur), verberg hem, of voeg een eigen periode toe. Een aanpassing geldt voor dit kerkelijk jaar en gaat voor op de berekening." })]);
    var y = K.jaarVan(K.vandaag());
    var eigenLijst = data.periodes || [];
    var SLEUTELS = [["eigen", "Eigen (groen)"], ["advent", "Advent (paars)"], ["kerst", "Kerst (wit)"], ["lijdenstijd", "Lijdenstijd (paars)"], ["goede-vrijdag", "Goede Vrijdag (zwart)"], ["pasen", "Pasen (wit)"], ["hemelvaart", "Hemelvaart (wit)"], ["pinksteren", "Pinksteren (rood)"], ["trinitatis", "Gewone tijd (groen)"], ["dankdag", "Dankdag"], ["biddag", "Biddag"]];
    // Bewerkvak: één formulier voor toevoegen en aanpassen (van een eigen periode, of een berekende periode overschrijven).
    var form = { id: null };
    var naam = el("input", { type: "text", placeholder: "bijv. Zomerserie Psalmen" }), van = el("input", { type: "date" }), tot = el("input", { type: "date" });
    var sleutel = el("select", {}, SLEUTELS.map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    var oms = el("input", { type: "text" });
    var formKop = el("h3", { tekst: "Periode toevoegen" });
    var opslaanKnop = el("button", { type: "button", klas: "knop knop-klein", tekst: "Periode toevoegen" });
    var annuleer = el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Annuleren", hidden: true });
    function vul(p, kop, id) {
      form.id = id; naam.value = p.naam || ""; van.value = p.van || ""; tot.value = p.tot || ""; sleutel.value = SLEUTELS.some(function (x) { return x[0] === p.sleutel; }) ? p.sleutel : "eigen"; oms.value = p.omschrijving || p.uitleg || "";
      formKop.textContent = kop; opslaanKnop.textContent = id ? "Wijziging opslaan" : "Opslaan"; annuleer.hidden = false;
      formKop.scrollIntoView({ behavior: "smooth", block: "center" }); naam.focus();
    }
    annuleer.addEventListener("click", function () { toon(); });
    opslaanKnop.addEventListener("click", function () {
      leeg(m);
      post("/periode", { id: form.id, naam: naam.value, van: van.value, tot: tot.value, sleutel: sleutel.value, omschrijving: oms.value }).then(ververs).then(toon, function (e) { m.appendChild(melding("fout", e.message)); });
    });
    function eigenOp(p) { return eigenLijst.filter(function (e) { return e.van === p.van && e.tot === p.tot; })[0]; }
    pk.appendChild(el("h3", { tekst: "Kerkelijk jaar " + y + "–" + (y + 1) }));
    pk.appendChild(el("table", { klas: "bh-tabel" }, [el("thead", {}, [el("tr", {}, [el("th", { tekst: "Periode" }), el("th", { tekst: "Van" }), el("th", { tekst: "Tot en met" }), el("th", { tekst: "" })])]), el("tbody", {}, K.jaar(y).map(function (p) {
      var e = eigenOp(p), verborgen = e && e.sleutel === "verborgen";
      var naamCel = verborgen ? el("td", {}, [el("s", { tekst: p.naam }), el("span", { klas: "hint", tekst: " verborgen" })]) : e ? el("td", {}, [el("strong", { tekst: e.naam }), el("span", { klas: "hint", tekst: " (aangepast, berekend: " + p.naam + ")" })]) : el("td", { tekst: p.naam });
      var acties = el("td", { klas: "acties" }, [
        e ? el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: verborgen ? "Weer tonen" : "Herstel berekend", onclick: function () { post("/periode/" + e.id + "/verwijder").then(ververs).then(toon); } }) : null,
        !verborgen ? el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Aanpassen", onclick: function () { vul(e || { naam: p.naam, van: p.van, tot: p.tot, sleutel: p.sleutel, uitleg: p.uitleg }, "Periode aanpassen: " + p.naam, e ? e.id : null); } }) : null,
        !e ? el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Verbergen", onclick: function () { if (confirm("‘" + p.naam + "’ niet meer tonen? Die zondagen worden gewone tijd. Je kunt dit altijd terugdraaien.")) post("/periode", { naam: "", van: p.van, tot: p.tot, sleutel: "verborgen" }).then(ververs).then(toon, function (x) { m.appendChild(melding("fout", x.message)); }); } }) : null,
      ]);
      return el("tr", {}, [naamCel, el("td", { tekst: K.lang(p.van) }), el("td", { tekst: K.lang(p.tot) }), acties]);
    }))]));
    var eigen = eigenLijst.filter(function (e) { return !K.jaar(y).some(function (p) { return p.van === e.van && p.tot === e.tot; }); });
    pk.appendChild(el("h3", { tekst: "Eigen perioden" }));
    if (!eigen.length) pk.appendChild(el("p", { klas: "hint", tekst: "Nog geen eigen perioden." }));
    eigen.forEach(function (p) {
      pk.appendChild(el("div", { klas: "rij", style: "align-items:center" }, [el("p", { style: "margin:0" }, [el("strong", { tekst: p.sleutel === "verborgen" ? "(verborgen)" : p.naam }), " · " + K.lang(p.van) + " t/m " + K.lang(p.tot)]), el("div", { klas: "acties" }, [
        p.sleutel !== "verborgen" ? el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Aanpassen", onclick: function () { vul(p, "Eigen periode aanpassen", p.id); } }) : null,
        el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Verwijderen", onclick: function () { if (confirm("Deze periode verwijderen?")) post("/periode/" + p.id + "/verwijder").then(ververs).then(toon); } }),
      ])]));
    });
    pk.appendChild(formKop);
    pk.appendChild(el("div", { klas: "rij" }, [veld("Naam", naam), veld("Van", van), veld("Tot en met", tot), veld("Kleur en sfeer", sleutel), veld("Omschrijving", oms)]));
    pk.appendChild(el("div", { klas: "acties" }, [opslaanKnop, annuleer]));
    pk.appendChild(m);
    main.appendChild(pk);
  }

  // ---------- instellingen ----------
  function instellingen() {
    var i = data.instellingen, m = el("div");
    function schakel(k, tekst, uitleg) { var cb = el("input", { type: "checkbox", id: "s-" + k }); cb.checked = !!i[k]; cb.addEventListener("change", function () { opslaan({ [k]: cb.checked }); }); return el("div", {}, [el("label", { klas: "schakel", for: "s-" + k }, [cb, el("strong", { tekst: tekst })]), el("p", { klas: "hint", style: "margin:-4px 0 10px 32px", tekst: uitleg })]); }
    function opslaan(w) { leeg(m); put("/instellingen", w).then(function (j) { data.instellingen = j.instellingen; m.appendChild(melding("ok", "Opgeslagen.")); }, function (e) { m.appendChild(melding("fout", e.message)); }); }
    var budget = el("input", { type: "number", value: String(i.ai_dagbudget), min: "0", max: String(data.ai.plafond || 10000) }), tegoed = el("input", { type: "number", value: String(i.tegoed_maandbudget == null ? 3 : i.tegoed_maandbudget), min: "0", max: "25", step: "0.5" }), perDag = el("input", { type: "number", value: String(i.ai_kleurplaat_per_dag), min: "0", max: "100" }), bewaar = el("input", { type: "number", value: String(i.bewaar_dagen), min: "7", max: "730" });
    main.appendChild(el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "Openbaarheid" }),
      schakel("openbaar", "Omgeving openbaar", "Uit = voorvertoning: alleen jij ziet de inhoud (ingelogd). Aan = iedereen ziet de gepubliceerde preken."),
      schakel("inzenden_open", "Ouders kunnen kleurplaten insturen", "Inzendingen komen altijd eerst in de wachtrij."),
      schakel("prikbord_open", "Prikbord openbaar", "Alleen aanzetten als de privacytekst is goedgekeurd en je de moderatie hebt geprobeerd."),
      schakel("ai_kleurplaat", "Kleurplaat laten tekenen met AI (proef)", "Naast de vaste tekenset. Alleen woorden uit een vaste lijst, met dagelijkse limieten. Zonder controle vooraf; daarom standaard uit."),
      m,
    ]));
    main.appendChild(el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "Limieten" }),
      el("div", { klas: "rij" }, [veld("AI-dagbudget (neurons)", budget, "10.000 per dag zijn gratis, voor het hele Cloudflare-account samen; daarboven $0,011 per 1.000. Plafond in de code: " + (data.ai.plafond || 10000) + ((data.ai.plafond || 10000) > 10000 ? " (hoogstens " + dollar(((data.ai.plafond - 10000) * 0.011) / 1000, 3) + " per dag extra)." : " (alleen het gratis deel, besluit 01-12-2026).")), veld("Tegoed per maand (dollar)", tegoed, "Voor de voorleesstem (AI Gateway-tegoed). Daarboven stopt het inspreken tot de volgende maand."), veld("AI-kleurplaten per dag", perDag), veld("Bewaartermijn goedgekeurde inzendingen (dagen)", bewaar)]),
      el("button", { type: "button", klas: "knop", tekst: "Limieten opslaan", onclick: function () { opslaan({ ai_dagbudget: +budget.value, tegoed_maandbudget: +tegoed.value, ai_kleurplaat_per_dag: +perDag.value, bewaar_dagen: +bewaar.value }); } }),
    ]));
    // Wie schrijft de uitwerking in de automatische verwerking (docs/gemeente/automatisering.md).
    var schrijver = el("select", {}, [["handmatig", "Ik zelf via Claude (kopiëren en plakken, geen extra kosten)"], ["claude", "Claude automatisch (tegoed, ±$0,30 per preek)"], ["workers-ai", "Workers AI (gratis, maar kwaliteit onvoldoende in de test)"]].map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    schrijver.value = i.schrijver || "handmatig";
    var sm2 = el("div");
    main.appendChild(el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "Automatisch verwerken: wie schrijft de uitwerking?" }),
      el("p", { klas: "hint", tekst: "Uitschrijven, platen, kleurplaten en voorlezen gaan altijd automatisch. De tekst van de uitwerking vraagt het beste taalmodel: kies of je die zelf via je Claude-abonnement laat schrijven (de verwerking wacht dan op jou, ±5 minuten werk) of dat Claude dat automatisch doet, betaald uit het tegoed. Publiceren blijft altijd jouw beslissing." }),
      veld("Schrijver", schrijver),
      el("button", { type: "button", klas: "knop knop-klein", tekst: "Opslaan", onclick: function () { if (schrijver.value === "claude" && !confirm("Claude automatisch kost ongeveer $0,30 per preek uit het AI Gateway-tegoed (binnen het maandbudget bij Limieten). Doorgaan?")) return; leeg(sm2); put("/instellingen", { schrijver: schrijver.value }).then(function (j) { data.instellingen = j.instellingen; sm2.appendChild(melding("ok", "Opgeslagen.")); }, function (e) { sm2.appendChild(melding("fout", e.message)); }); } }),
      sm2,
    ]));
    // Nieuwe kerkdienstopnamen herkennen (worker/gemeente/opnamen.ts). Standaard uit; alleen aanzetten met toestemming van de kerk.
    var om = el("div"), oSoort = el("select", {}, [["uit", "Uit"], ["kerkwebsite", "Kerkwebsite (pagina Beluister diensten)"], ["rss", "Podcastfeed (RSS, bijvoorbeeld Kerkdienstgemist)"]].map(function (x) { return el("option", { value: x[0], tekst: x[1] }); }));
    var oAdres = el("input", { type: "url", placeholder: "https://…", inputmode: "url" }), oEigen = el("input", { type: "text", placeholder: "bijv. ds. A. de Vries" }), oAan = el("input", { type: "checkbox", id: "s-opnamen" });
    var oKaart = el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "Nieuwe opnamen van de kerk herkennen" }),
      el("p", { klas: "hint", tekst: "Als dit aan staat, kijkt Bijbelreis hoogstens eens per zes uur of er een nieuwe opname van een dienst is (alleen de lijst, geen audio). Je ziet ze onder Preken en kiest zelf welke preek wordt verwerkt (voorkeur: één preek per zondag, bij voorkeur van de eigen predikant). Er wordt niets vanzelf verwerkt of gepubliceerd." }),
      melding("let", "Zet dit alleen aan als de kerk schriftelijk toestemming heeft gegeven. De kerkwebsite vraagt automatische bezoekers nu om weg te blijven."),
      el("div", { klas: "rij" }, [veld("Bron", oSoort), veld("Adres van de bron", oAdres, "Kerkwebsite: de pagina met alle diensten. Podcastfeed: de RSS-link die de kerk aanlevert."), veld("Eigen predikant", oEigen, "Voor het voorstel per zondag.")]),
      el("div", {}, [el("label", { klas: "schakel", for: "s-opnamen" }, [oAan, el("strong", { tekst: "Aan (toestemming van de kerk is geregeld)" })])]),
      el("button", { type: "button", klas: "knop knop-klein", tekst: "Opslaan", onclick: function () { leeg(om); put("/opnamebron", { soort: oSoort.value, adres: oAdres.value, eigen_predikant: oEigen.value, actief: oAan.checked }).then(function (j) { oAan.checked = j.bron.actief; om.appendChild(melding("ok", j.bron.actief ? "Opgeslagen. Er wordt nu regelmatig gekeken; zie Preken." : "Opgeslagen (staat uit).")); }, function (e) { om.appendChild(melding("fout", e.message)); }); } }),
      om,
    ]);
    main.appendChild(oKaart);
    get("/opnamen").then(function (j) { oSoort.value = j.bron.soort; oAdres.value = j.bron.adres || ""; oEigen.value = j.bron.eigen_predikant || ""; oAan.checked = !!j.bron.actief; }, function () {});
    // Voorvertoningscode: bekijken zonder beheerrechten (ook in de iOS-app), bijvoorbeeld voor de predikant of jezelf op de telefoon.
    var vm = el("div");
    main.appendChild(el("section", { klas: "bh-kaart" }, [
      el("h2", { tekst: "Voorvertoning delen" }),
      el("p", { klas: "hint", tekst: "Met een voorvertoningscode kan iemand alles bekijken en uitproberen wat nog niet openbaar is, zonder beheerrechten. Werkt op de website (via de link) en in de iOS-app (Over deze site → Voorvertoning, of op de pagina ‘Binnenkort’). Een nieuwe code maakt de vorige ongeldig." }),
      el("p", { tekst: i.voorbeeldcode_actief ? "Er is een code actief." : "Er is nu geen code actief." }),
      el("div", { klas: "acties" }, [
        el("button", { type: "button", klas: "knop", tekst: "Maak een nieuwe code", onclick: function () {
          leeg(vm);
          post("/voorbeeldcode", {}).then(function (j) {
            data.instellingen.voorbeeldcode_actief = true;
            vm.appendChild(melding("ok", "Nieuwe code (wordt maar één keer getoond):"));
            vm.appendChild(el("p", {}, [el("strong", { klas: "code", tekst: j.code })]));
            vm.appendChild(el("p", {}, ["Link: ", el("a", { href: j.link, target: "_blank", rel: "noopener", tekst: j.link })]));
            vm.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Kopieer de link", onclick: function () { navigator.clipboard && navigator.clipboard.writeText(j.link); } }));
          }, function (e) { vm.appendChild(melding("fout", e.message)); });
        } }),
        el("button", { type: "button", klas: "knop knop-zacht", tekst: "Code intrekken", onclick: function () { leeg(vm); post("/voorbeeldcode", { intrekken: true }).then(function () { data.instellingen.voorbeeldcode_actief = false; vm.appendChild(melding("ok", "De code werkt niet meer.")); }, function (e) { vm.appendChild(melding("fout", e.message)); }); } }),
      ]),
      vm,
    ]));
    var huidig = el("input", { type: "password", autocomplete: "current-password" }), nieuw = el("input", { type: "password", autocomplete: "new-password" }), sm = el("div");
    main.appendChild(el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Beheersleutel wijzigen" }), el("div", { klas: "rij" }, [veld("Huidige sleutel", huidig), veld("Nieuwe sleutel (minstens 16 tekens)", nieuw, "Bijvoorbeeld vier losse woorden. Andere apparaten worden uitgelogd.")]), el("button", { type: "button", klas: "knop", tekst: "Wijzigen", onclick: function () { leeg(sm); post("/sleutel", { huidig: huidig.value, nieuw: nieuw.value }).then(function (j) { sm.appendChild(melding("ok", j.melding)); huidig.value = nieuw.value = ""; }, function (e) { sm.appendChild(melding("fout", e.message)); }); } }), sm]));
  }

  function kosten() {
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "AI-verbruik" }), el("p", {}, ["Vandaag: ", el("strong", { tekst: data.ai.vandaag + " neurons" }), " (deze kerk) · " + data.ai.account_vandaag + " voor alle kerken · dagbudget " + data.ai.dagbudget + " · plafond " + data.ai.plafond + (data.ai.gekoppeld ? "" : " · Workers AI is niet gekoppeld")]), el("p", { klas: "hint", tekst: "Schattingen op basis van de tarieven van Cloudflare. Binnen 10.000 neurons per dag (hele account) kost het niets; het plafond voorkomt dat dit wordt overschreden." })]);
    get("/ai").then(function (j) {
      if (j.tegoed) k.appendChild(el("p", {}, ["Tegoed (voorleesstem) deze maand: ", el("strong", { tekst: dollar(j.tegoed.deze_maand, 2) }), " van " + dollar(j.tegoed.maandbudget, 2) + " per maand."]));
      var t = el("table", { klas: "bh-tabel" }, [el("thead", {}, [el("tr", {}, ["Dag", "Soort", "Aanroepen", "Neurons", "Dollar", "Mislukt"].map(function (x) { return el("th", { tekst: x }); }))]), el("tbody", {}, j.verbruik.map(function (r) { return el("tr", {}, [r.dag, r.soort, String(r.aantal), String(r.neurons), r.dollar ? dollar(r.dollar, 3) : "", String(r.mislukt)].map(function (x) { return el("td", { tekst: x }); })); }))]);
      k.appendChild(j.verbruik.length ? t : el("p", { tekst: "Nog geen AI-gebruik." }));
      k.appendChild(el("p", { klas: "hint", tekst: "Tarief boven het gratis tegoed: " + j.tarief + "." }));
    });
    main.appendChild(k);
  }
  // ---------- automatisch verwerken (worker/gemeente/verwerking.ts, docs/gemeente/automatisering.md) ----------
  var STAPNAAM = { transcriptie: "Opname uitschrijven", uitwerking: "Uitwerking schrijven", platen: "Platen en kleurplaten tekenen", voorlezen: "Voorlezen inspreken", klaar: "Klaar voor jouw eindcontrole" };
  /** Bedrag in dollar met een decimale komma, zoals in de rest van de Nederlandse tekst ($0,09). */
  function dollar(x, d) { return "$" + Number(x || 0).toFixed(d).replace(".", ","); }
  function duur(s) { s = Math.max(0, Math.round(s)); return s < 90 ? s + " s" : Math.round(s / 60) + " min"; }
  function verwerkKaart(p) {
    var k = el("section", { klas: "bh-kaart", id: "verwerking" }, [el("h2", { tekst: "Automatisch verwerken" })]);
    var vak = el("div", { "aria-live": "polite" }), timer = null;
    k.appendChild(vak);
    function volg() { clearTimeout(timer); timer = setTimeout(function () { if (!document.body.contains(k)) return; get("/preek/" + p.id + "/verwerking").then(function (j) { var v = j.verwerking; if (v && v.status === "klaar") return preekOpnieuw(p.id); teken(v); }, function () { volg(); }); }, 20000); }
    function meldingen(v) {
      if (!v || !v.meldingen || !v.meldingen.length) return null;
      var d = el("details", {}, [el("summary", { tekst: "Verloop (" + v.meldingen.length + ")" }), el("ul", {}, v.meldingen.slice().reverse().map(function (x) { return el("li", {}, [el("span", { klas: "hint", tekst: tijd(x.tijd) + " · " }), x.tekst]); }))]);
      return d;
    }
    function start(extra) {
      leeg(vak); vak.appendChild(el("p", { klas: "laden", tekst: "Starten…" }));
      post("/preek/" + p.id + "/verwerk", extra).then(function (j) { teken(j.verwerking); }, function (e) { teken(null, e.message); });
    }
    function teken(v, fout) {
      leeg(vak);
      var loopt = v && (v.status === "bezig" || v.status === "wacht" || v.status === "invoer");
      if (loopt) {
        var ol = el("ol", { klas: "verwerk-stappen" });
        ["transcriptie", "uitwerking", "platen", "voorlezen", "klaar"].forEach(function (s) {
          var t = v.tijden && v.tijden[s], nu = v.stap === s;
          if (!t && !nu && s === "transcriptie") return;
          ol.appendChild(el("li", { klas: t && t.tot ? "klaar" : nu ? "nu" : "" }, [STAPNAAM[s], t && t.tot ? " ✓ " + duur(t.tot - t.van) : nu ? (v.status === "invoer" && s === "uitwerking" ? " — jouw beurt" : s === "transcriptie" && v.audio ? " … " + v.audio.klaar + "%" : " …") : ""]));
        });
        vak.appendChild(ol);
        if (v.status === "invoer") {
          vak.appendChild(melding("let", "Jouw beurt (±5 minuten): de transcriptie is klaar. Daarna gaat de verwerking vanzelf verder met de platen, de kleurplaten en het voorlezen."));
          vak.appendChild(el("ol", { klas: "stappen-invoer" }, [
            el("li", {}, [el("button", { type: "button", klas: "knop", tekst: "1. Kopieer de opdracht", onclick: function (e) { var b = e.currentTarget; get("/preek/" + p.id + "/opdracht").then(function (j) { return navigator.clipboard.writeText(j.opdracht); }).then(function () { b.textContent = "1. Gekopieerd ✓"; }, function (x) { alert(x.message || "Kopiëren lukte niet. Gebruik ‘Kopieer de opdracht’ bij ‘2. Uitwerking laten maken’ hieronder."); }); } })]),
            el("li", {}, [el("a", { klas: "knop knop-zacht", href: "https://claude.ai/new", target: "_blank", rel: "noopener", tekst: "2. Open Claude, plak en verstuur" }), el("span", { klas: "hint", tekst: " Wacht tot Claude klaar is en klik op de kopieerknop onder het antwoord." })]),
            el("li", {}, [antwoordBlok(p, function () { setTimeout(function () { preekOpnieuw(p.id); }, 900); })]),
          ]));
          vak.appendChild(meldingen(v) || el("span"));
          return;
        }
        if (v.wacht_tot) vak.appendChild(melding("let", "Het AI-dagbudget van vandaag is op. De verwerking gaat vanzelf verder op " + tijd(v.wacht_tot) + "."));
        vak.appendChild(el("p", { klas: "hint", tekst: "Dit loopt op de server door; je kunt dit scherm sluiten. Er wordt niets gepubliceerd: als het klaar is, staat alles hieronder klaar voor jouw controle." }));
        vak.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Stoppen", onclick: function () { post("/preek/" + p.id + "/stopverwerking").then(function (j) { teken(j.verwerking); }); } }));
        vak.appendChild(meldingen(v) || el("span"));
        volg();
        return;
      }
      if (fout) vak.appendChild(melding("fout", fout));
      if (v && v.status === "klaar") {
        var totaal = v.tijden && v.tijden.klaar ? v.tijden.klaar.tot - v.gestart : 0;
        vak.appendChild(melding("ok", "Automatisch verwerkt in " + duur(totaal) + ". Nu jouw eindcontrole: lees de uitwerking na, bekijk de platen, luister het voorlezen, vink de controlelijst af en publiceer.", (v.mislukt || []).map(function (x) { return "Niet gelukt: " + x + " (opnieuw tekenen in het prentenboek hieronder)"; })));
        var sc = v.stemcontrole || {}, keys = Object.keys(sc);
        if (keys.length) vak.appendChild(melding("let", "Luister na: deze woorden hoorde de controle niet terug in het voorlezen.", keys.map(function (x) { return x + ": " + sc[x].join(", "); })));
      } else if (v && v.status === "fout") vak.appendChild(melding("fout", "De vorige verwerking is gestopt. Zie het verloop; je kunt opnieuw starten (wat klaar was, blijft bewaard)."));
      else if (v && v.status === "gestopt") vak.appendChild(melding("let", "De vorige verwerking is gestopt."));
      var link = el("input", { type: "url", placeholder: "https://… .mp3", inputmode: "url" }), van = el("input", { type: "number", min: "0", step: "1", placeholder: "min" }), tot = el("input", { type: "number", min: "0", step: "1", placeholder: "min" });
      var yt = el("input", { type: "url", placeholder: "https://www.youtube.com/watch?v=…", value: (p.bron && p.bron.youtube) || "" });
      vak.appendChild(el("p", { klas: "hint", tekst: "Eén keer plakken, de rest gaat vanzelf: uitschrijven, de uitwerking voor alle groepen, het prentenboek met platen, kleurplaten, het woensdagmoment en het voorlezen. Schrijf je de uitwerking zelf via Claude (Instellingen), dan vraagt de verwerking na het uitschrijven één keer om kopiëren en plakken. Daarna controleer jij alles en publiceer je." }));
      vak.appendChild(el("div", { klas: "rij" }, [veld("Link naar de MP3", link, "Bij voorkeur de MP3 ‘alleen preek’ van de kerkwebsite. Een YouTube-link kan niet worden uitgeschreven (dat verbieden de voorwaarden van YouTube)."), veld("Preek begint bij (minuut)", van, "Alleen bij een opname van de hele dienst."), veld("en eindigt bij (minuut)", tot)]));
      vak.appendChild(veld("YouTube-link van de dienst (optioneel, om terug te kijken)", yt));
      var acties = el("div", { klas: "acties" }, [el("button", { type: "button", klas: "knop", tekst: "Verwerk de opname automatisch", onclick: function () { if (!link.value.trim()) { link.focus(); return; } start({ link: link.value.trim(), van: +van.value || undefined, tot: +tot.value || undefined, youtube: yt.value.trim() || undefined }); } })]);
      if (p.bron && p.bron.tekst && p.bron.tekst.length >= 400) acties.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Verwerk met de transcriptie die er al is", onclick: function () { if (!p.inhoud || !p.inhoud.thema || confirm("Er is al een uitwerking. Een nieuwe automatische uitwerking komt als nieuwe versie (de oude blijft in de versiegeschiedenis). Doorgaan?")) start({ youtube: yt.value.trim() || undefined }); } }));
      if (p.inhoud && p.inhoud.groepen && p.inhoud.groepen.kinderen) {
        acties.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Alleen ontbrekende platen en voorlezen", onclick: function () { start({ stap: "platen" }); } }));
        acties.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Alleen voorlezen", onclick: function () { start({ stap: "voorlezen" }); } }));
      }
      vak.appendChild(acties);
      if (v) vak.appendChild(meldingen(v) || el("span"));
    }
    get("/preek/" + p.id + "/verwerking").then(function (j) { teken(j.verwerking); }, function (e) { teken(null, e.message); });
    return k;
  }

  // ---------- Luisterstudio: proeffragmenten van de stemmen beluisteren en er één kiezen (worker/gemeente/stem.ts) ----------
  function luisterstudio() {
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Luisterstudio: kies de voorleesstem" })]);
    main.appendChild(k);
    var m = el("div", { "aria-live": "polite" });
    function geld(x) { return dollar(x, 2); }
    get("/stem").then(function (j) {
      var proeven = j.proeven || {}, gekozen = j.gekozen;
      var werkt = j.kandidaten.filter(function (c) { return proeven[c.sleutel] && proeven[c.sleutel].id; });
      var kost = j.kosten["elevenlabs/eleven-multilingual-v2"] || {};
      k.appendChild(el("p", { tekst: "Alle stemmen lezen hetzelfde stuk voor: vier bladzijden uit het prentenboek van 29 november (middagdienst) en een zin met moeilijke namen. Luister op je telefoon, met en zonder oortjes, en kies de stem die je kinderen wilt laten horen. Niets wordt openbaar tot je kiest én een preek publiceert." }));
      k.appendChild(el("p", { klas: "hint", tekst: "Kosten (ElevenLabs via Cloudflare, betaald uit het AI Gateway-tegoed): ±" + geld(kost.fragment) + " per luisterfragment, ±" + geld(kost.prentenboek) + " per prentenboek, ±" + geld(kost.maand) + " per maand bij elke week twee prentenboeken. Tegoed gebruikt deze maand: " + geld(j.tegoed.deze_maand) + " van " + geld(j.tegoed.maandbudget) + " (instelbaar bij Instellingen)." }));
      k.appendChild(el("details", {}, [el("summary", { tekst: "Waar laad ik het tegoed?" }), el("ol", {}, [
        el("li", {}, ["Open ", el("a", { href: "https://dash.cloudflare.com/?to=/:account/ai/ai-gateway", target: "_blank", rel: "noopener", tekst: "Cloudflare → AI → AI Gateway" }), " en log in met het account waar bijbelreis.nl op draait."]),
        el("li", { tekst: "Rechtsboven staat de kaart ‘Credits Available’: klik op Manage." }),
        el("li", { tekst: "Nog geen betaalkaart? Voeg bij Billing een creditcard of debitcard toe (geen prepaidkaart, PayPal of Apple Pay)." }),
        el("li", { tekst: "Kies Top-up credits, vul 10 dollar in en bevestig. Cloudflare rekent 5% toeslag: je betaalt $10,50." }),
        el("li", { tekst: "Laat ‘auto top-up’ uit en verander niets aan ‘Workers AI Billing’ van de gateway (die blijft ‘Standard’): het tegoed is alleen voor de voorleesstem. Kom terug en klik hieronder op ‘Maak de luisterfragmenten’." }),
      ])]));
      var maak = el("button", { type: "button", klas: "knop", tekst: werkt.length ? "Maak ontbrekende fragmenten" : "Maak de luisterfragmenten", onclick: function () {
        maak.disabled = true; leeg(m);
        var nodig = 5, klaar = werkt.length, rij = j.kandidaten.filter(function (c) { return !(proeven[c.sleutel] && proeven[c.sleutel].id); });
        (function volgende() {
          if (klaar >= nodig || !rij.length) { maak.disabled = false; return luisterstudioOpnieuw(); }
          var c = rij.shift();
          leeg(m); m.appendChild(melding("let", "Fragment maken: " + c.naam + "… (" + klaar + " van " + nodig + " klaar)"));
          post("/stem/proef", { sleutel: c.sleutel }).then(function (r) { if (r.proef && r.proef.id) klaar++; volgende(); }, function (e) { maak.disabled = false; leeg(m); m.appendChild(melding("fout", e.message)); });
        })();
      } });
      var apparaat = el("button", { type: "button", klas: "knop knop-zacht", tekst: "Ter vergelijking: stem van dit apparaat", onclick: function () {
        if (GM.voorlees && GM.voorlees.lezer) { var l = GM.voorlees.lezer([j.fragment], { tempo: 0.88 }); if (l) l.start(); else alert("Dit apparaat heeft geen voorleesstem."); }
      } });
      k.appendChild(el("div", { klas: "acties" }, [maak, apparaat]));
      k.appendChild(m);
      k.appendChild(el("p", {}, ["Gekozen: ", el("strong", { tekst: gekozen ? gekozen.naam : "nog geen (de site gebruikt de stem van het apparaat)" })]));
      var lijst = el("div", { klas: "stem-lijst" });
      j.kandidaten.forEach(function (c) {
        var pr = proeven[c.sleutel];
        var kaart = el("article", { klas: "stem-kaart" + (gekozen && gekozen.sleutel === c.sleutel ? " gekozen" : "") }, [
          el("h3", { tekst: c.naam + (gekozen && gekozen.sleutel === c.sleutel ? " ✓" : "") }),
          el("p", { klas: "hint", tekst: c.omschrijving }),
        ]);
        if (pr && pr.id) {
          kaart.appendChild(el("audio", { controls: true, preload: "none", src: PUB + "/media/" + pr.id, style: "width:100%" }));
          kaart.appendChild(el("p", { klas: "hint", tekst: (pr.seconden ? pr.seconden + " seconden · " : "") + geld(pr.dollar) + (pr.herkend != null ? " · controle: " + Math.round(pr.herkend * 100) + "% van de woorden teruggehoord" : "") }));
          if (pr.gemist && pr.gemist.length) kaart.appendChild(el("p", { klas: "hint", tekst: "Niet teruggehoord (luister of dit goed klinkt): " + pr.gemist.join(", ") }));
          kaart.appendChild(el("div", { klas: "acties" }, [
            el("button", { type: "button", klas: "knop knop-klein", tekst: gekozen && gekozen.sleutel === c.sleutel ? "Gekozen" : "Kies deze stem", disabled: !!(gekozen && gekozen.sleutel === c.sleutel), onclick: function () { post("/stem/kies", { sleutel: c.sleutel }).then(luisterstudioOpnieuw, function (e) { alert(e.message); }); } }),
          ]));
        } else if (pr && pr.fout) kaart.appendChild(melding("let", pr.fout));
        else kaart.appendChild(el("p", { klas: "hint", tekst: "Nog geen fragment." }));
        lijst.appendChild(kaart);
      });
      k.appendChild(lijst);
      if (gekozen) k.appendChild(el("button", { type: "button", klas: "knop knop-zacht knop-klein", tekst: "Geen stem: terug naar de stem van het apparaat", onclick: function () { post("/stem/kies", { sleutel: null }).then(luisterstudioOpnieuw); } }));
      // Uitspraakwoordenboek
      var ta = el("textarea", { rows: "6", placeholder: "Mattheüs = Matteüs\nJesaja = Jesaja" });
      ta.value = (j.uitspraak || []).map(function (r) { return r.van + " = " + r.naar; }).join("\n");
      var um = el("div");
      main.appendChild(el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Uitspraak" }), el("p", { klas: "hint", tekst: "Klinkt een naam niet goed? Schrijf hem hier zoals hij moet klinken (één per regel: woord = uitspraak). Dit geldt alleen voor de stem, niet voor de tekst op de site. Bijbelverwijzingen (Mattheüs 11:3) en ‘HSV’ worden al vanzelf uitgesproken." }), veld("Uitspraakwoordenboek", ta),
        el("button", { type: "button", klas: "knop knop-klein", tekst: "Opslaan", onclick: function () {
          var regels = ta.value.split("\n").map(function (r) { var d = r.split("="); return { van: (d[0] || "").trim(), naar: d.slice(1).join("=").trim() }; }).filter(function (r) { return r.van && r.naar; });
          leeg(um); post("/stem/uitspraak", { regels: regels }).then(function (r) { um.appendChild(melding("ok", r.uitspraak.length + " regels opgeslagen. Maak een fragment opnieuw om het te horen.")); }, function (e) { um.appendChild(melding("fout", e.message)); });
        } }), um]));
    }, function (e) { k.appendChild(melding("fout", e.message)); });
  }
  function luisterstudioOpnieuw() { leeg(main); luisterstudio(); }

  function logboek() {
    var k = el("section", { klas: "bh-kaart" }, [el("h2", { tekst: "Logboek" })]);
    get("/logboek").then(function (j) { k.appendChild(el("table", { klas: "bh-tabel" }, [el("tbody", {}, j.logboek.map(function (r) { return el("tr", {}, [el("td", { tekst: tijd(r.tijd) }), el("td", { tekst: r.actie }), el("td", { tekst: r.detail })]); }))])); });
    main.appendChild(k);
  }

  start();
})();
