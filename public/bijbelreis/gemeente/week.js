/* Standaard beheerscherm ‘Deze week’ (besluit Martijn, 2 december 2026).
   Per zondag de diensten, de verwerkingsstatus, alleen wat aandacht nodig heeft en één knop om goed te keuren en te
   publiceren (ook meerdere preken tegelijk). Alles wat technisch is zit onder ‘Geavanceerd beheer’ (beheer.js).
   Alle controles draaien op de server; deze pagina maakt alleen de snelle versies van illustraties (dat kan alleen in een
   browser) en toont het resultaat. */
(function () {
  "use strict";
  var GM = window.GM, el = GM.el, K = GM.kerkjaar;

  /** ctx: { get, post, leeg, melding, tijd, maakVarianten, open, KERK } */
  GM.week = function (main, ctx) {
    var el_ = el, KERK = ctx.KERK, kiezen = {}, bezig = false, timer = null, laatste = null, bewaar = null;

    function img(id, alt) { return el_("img", { src: "/api/g/" + KERK + "/kleurplaat/" + id + ".jpg", alt: alt, loading: "lazy", klas: "wk-beeld" }); }
    function chip(klas, tekst) { return el_("span", { klas: "status wk-chip " + klas, tekst: tekst }); }

    function vergelijk(p) {
      var v = p.verschil;
      if (!v || v.nieuw || !v.platen.length) return null;
      var vak = el_("div", { klas: "wk-vergelijk" });
      v.platen.forEach(function (x) {
        vak.appendChild(el_("div", { klas: "wk-paar" }, [
          el_("div", { klas: "wk-waar", tekst: x.waar.charAt(0).toUpperCase() + x.waar.slice(1) }),
          el_("div", { klas: "wk-rij" }, [
            el_("figure", {}, [x.oud ? img(x.oud, "Huidige illustratie") : el_("div", { klas: "wk-leeg", tekst: "geen" }), el_("figcaption", { tekst: "Nu gepubliceerd" })]),
            el_("figure", {}, [x.nieuw ? img(x.nieuw, "Nieuwe illustratie") : el_("div", { klas: "wk-leeg", tekst: "geen" }), el_("figcaption", { tekst: "Nieuw" })])
          ])
        ]));
      });
      return vak;
    }

    function kaart(p) {
      var kl = ["bh-kaart", "wk-preek", "wk-" + p.fase];
      var kop = el_("div", { klas: "wk-kop" }, [
        el_("h3", { tekst: p.titel || "(zonder titel)" }),
        el_("div", { klas: "wk-meta" }, [chip("wk-fase-" + p.fase, p.fase_tekst), p.soort === "wijziging" ? chip("wk-wijziging", "Wijziging") : p.soort === "nieuw" && p.fase !== "leeg" ? chip("wk-nieuw", "Nieuwe preek") : null, el_("span", { klas: "hint", tekst: (p.dienst || "") + (p.centraal ? " · centraal" : "") + (p.schrift ? " · " + p.schrift : "") })])
      ]);
      var delen = [kop];
      if (p.aandacht.length) {
        var wat = { actie: "Jouw beurt", fout: "Moet eerst opgelost", let: "Let op" };
        delen.push(el_("ul", { klas: "wk-aandacht" }, p.aandacht.map(function (a) { return el_("li", { klas: "wk-a-" + a.soort }, [el_("b", { tekst: wat[a.soort] + ": " }), a.tekst]); })));
      }
      if (p.soort === "wijziging" && p.verschil) {
        var d = p.verschil, onderdelen = d.tekst.slice();
        if (d.platen.length) onderdelen.push(d.platen.length + (d.platen.length === 1 ? " illustratie" : " illustraties"));
        if (d.voorlezen) onderdelen.push("voorlezen");
        var alleenPlaten = !d.tekst.length && !d.voorlezen && d.platen.length;
        delen.push(el_("p", { klas: "wk-gewijzigd" }, [el_("b", { tekst: "Gewijzigd: " }), onderdelen.join(", "), el_("span", { klas: "hint", tekst: alleenPlaten ? ". De tekst is ongewijzigd en blijft zoals goedgekeurd." : ". Al het andere blijft zoals goedgekeurd." })]));
        var vg = vergelijk(p);
        if (vg) delen.push(vg);
      }
      var voet = el_("div", { klas: "acties wk-acties" });
      if (p.klaar) {
        var id = "wk" + p.id;
        if (kiezen[p.id] === undefined) kiezen[p.id] = !p.met_aandacht;
        var cb = el_("input", { type: "checkbox", id: id, checked: kiezen[p.id], "aria-label": "Meenemen bij publiceren" });
        cb.addEventListener("change", function () { kiezen[p.id] = cb.checked; bijwerkKnop(); });
        voet.appendChild(el_("label", { klas: "wk-kies", for: id }, [cb, " " + (p.met_aandacht ? "Publiceer ondanks de punten hierboven" : p.soort === "wijziging" ? "Wijziging meenemen" : "Meenemen")]));
      }
      voet.appendChild(el_("a", { href: "#preek/" + p.id, klas: "knop knop-zacht knop-klein", tekst: p.fase === "wacht" ? "Open ‘Jouw beurt’" : "Bekijk of pas aan" }));
      if (p.zichtbaar) voet.appendChild(el_("a", { href: "/" + KERK + "/preek/" + p.slug, target: "_blank", rel: "noopener", klas: "knop knop-zacht knop-klein", tekst: "Bekijk op de site ↗" }));
      delen.push(voet);
      return el_("article", { klas: kl.join(" ") }, delen);
    }

    var knop = null, uitslag = null;
    function gekozen() { return (laatste ? laatste.klaar : []).filter(function (id) { return kiezen[id]; }); }
    function bijwerkKnop() {
      if (!knop) return;
      var n = gekozen().length;
      knop.disabled = bezig || !n;
      knop.textContent = bezig ? "Bezig met publiceren…" : n === 0 ? "Niets om te publiceren" : n === 1 ? "Keur goed en publiceer (1 preek)" : "Keur goed en publiceer (" + n + " preken)";
    }

    function publiceer() {
      var ids = gekozen();
      if (!ids.length || bezig) return;
      bezig = true; bijwerkKnop(); ctx.leeg(uitslag);
      var alle = [].concat.apply([], (laatste.zondagen || []).map(function (z) { return z.preken; }));
      var metPunten = ids.filter(function (id) { var p = alle.filter(function (x) { return x.id === id; })[0]; return p && p.met_aandacht; });
      var zonder = ids.filter(function (id) { return metPunten.indexOf(id) < 0; });
      // Eerst de snelle versies van de illustraties (kan alleen in de browser), dan één publicatie per groep.
      var keten = Promise.resolve();
      ids.forEach(function (id) { keten = keten.then(function () { return ctx.maakVarianten({ id: id }).catch(function () {}); }); });
      keten = keten.then(function () { return zonder.length ? ctx.post("/week/publiceer", { ids: zonder, bewust: false }).catch(function (e) { return { uitkomsten: zonder.map(function (id) { return { id: id, ok: false, titel: "", melding: e.message }; }) }; }) : { uitkomsten: [] }; });
      keten.then(function (r1) {
        return (metPunten.length ? ctx.post("/week/publiceer", { ids: metPunten, bewust: true }).catch(function (e) { return { uitkomsten: metPunten.map(function (id) { return { id: id, ok: false, titel: "", melding: e.message }; }) }; }) : Promise.resolve({ uitkomsten: [] })).then(function (r2) { return r1.uitkomsten.concat(r2.uitkomsten); });
      }).then(function (uitkomsten) {
        bezig = false;
        uitkomsten.forEach(function (u) { delete kiezen[u.id]; });
        var goed = uitkomsten.filter(function (u) { return u.ok; }), fout = uitkomsten.filter(function (u) { return !u.ok; });
        bewaar = [];
        if (goed.length) bewaar.push(ctx.melding("ok", goed.length === 1 ? "Gepubliceerd: " + goed[0].titel + "." : goed.length + " preken gepubliceerd.", goed.map(function (u) { return u.titel + ": " + u.melding; })));
        if (fout.length) bewaar.push(ctx.melding("fout", "Niet gepubliceerd:", fout.map(function (u) { return (u.titel ? u.titel + ": " : "") + u.melding; })));
        return laad(true);
      });
    }

    function teken(j) {
      laatste = j;
      ctx.leeg(main);
      var tekst = j.aandacht_nodig ? (j.aandacht_nodig === 1 ? "1 preek heeft jouw aandacht nodig." : j.aandacht_nodig + " preken hebben jouw aandacht nodig.") : j.klaar.length ? "Alles is gecontroleerd. Je hoeft alleen nog te publiceren." : "Alles is bij. Er is niets dat jouw aandacht nodig heeft.";
      var kop = el_("section", { klas: "bh-kaart wk-samenvatting" }, [el_("h2", { tekst: "Deze week" }), ctx.melding(j.aandacht_nodig ? "let" : "ok", tekst)]);
      if (ctx.wachtrij) kop.appendChild(el_("p", {}, [el_("a", { href: "#inzendingen", klas: "knop knop-zacht knop-klein", tekst: ctx.wachtrij + (ctx.wachtrij === 1 ? " ingezonden kleurplaat wacht" : " ingezonden kleurplaten wachten") + " op beoordeling" })]));
      main.appendChild(kop);
      uitslag = el_("div", { "aria-live": "polite" });
      (bewaar || []).forEach(function (n) { uitslag.appendChild(n); });
      bewaar = null;
      main.appendChild(uitslag);
      if (!j.zondagen.length) main.appendChild(el_("p", { klas: "hint", tekst: "Er zijn nog geen preken. Voeg onder Geavanceerd beheer een preek toe met de link naar de opname; de rest gaat vanzelf." }));
      j.zondagen.forEach(function (z) {
        var s = el_("section", { klas: "wk-zondag" }, [el_("h2", { klas: "wk-datum", tekst: K.lang(z.datum) })]);
        z.preken.forEach(function (p) { s.appendChild(kaart(p)); });
        main.appendChild(s);
      });
      var balk = el_("div", { klas: "wk-balk" });
      knop = el_("button", { type: "button", klas: "knop knop-vol wk-publiceer", onclick: publiceer });
      balk.appendChild(knop);
      if (j.klaar.length) main.appendChild(balk);
      bijwerkKnop();
      if (j.test && j.test.length) {
        var d = el_("details", { klas: "bh-kaart wk-test" }, [el_("summary", { tekst: "Test- en QA-preken (" + j.test.length + ")" }), el_("p", { klas: "hint", tekst: "Deze tellen niet mee in het overzicht hierboven." })]);
        j.test.forEach(function (p) { d.appendChild(el_("p", {}, [el_("a", { href: "#preek/" + p.id, tekst: (p.titel || p.slug) }), " · " + K.lang(p.datum) + " · " + p.fase_tekst])); });
        main.appendChild(d);
      }
      main.appendChild(el_("p", { klas: "wk-geavanceerd" }, [el_("a", { href: "#preken", tekst: "Geavanceerd beheer" }), el_("span", { klas: "hint", tekst: " voor zeldzame handelingen, instellingen en herstel." })]));
      // Loopt er een verwerking, dan ververst dit scherm zichzelf.
      clearTimeout(timer);
      var loopt = j.zondagen.some(function (z) { return z.preken.some(function (p) { return p.fase === "verwerken"; }); });
      if (loopt) timer = setTimeout(function () { if (document.body.contains(main) && !bezig && ctx.actief()) laad(true); }, 30000);
    }

    function laad(stil) {
      return ctx.get("/week").then(teken, function (e) { if (!stil) { ctx.leeg(main); main.appendChild(ctx.melding("fout", e.message)); } });
    }
    laad();
  };
})();
