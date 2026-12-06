/* Bijbelreis – Reis met ons mee: herbruikbare activiteiten.
   Elke activiteit wordt gevuld vanuit het beheer (JSON), zonder codewijziging. Geen AI: woordzoekers en puzzels worden
   met een vast, controleerbaar algoritme gemaakt en altijd opgelost getest. Alles met muis, aanraking én toetsenbord. */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});

  function el(tag, attrs, kinderen) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === "tekst") e.textContent = attrs[k];
      else if (k === "klas") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (kinderen || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  GM.el = el;
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function schud(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var reduce = function () { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; };

  var GOED = ["Goed zo!", "Mooi gedaan!", "Helemaal goed!", "Knap!", "Prima!"];
  function feest(doel) {
    if (reduce() || !doel) return;
    var f = el("div", { klas: "feest", "aria-hidden": "true" });
    for (var i = 0; i < 10; i++) { var s = el("span"); s.style.setProperty("--a", i * 36 + "deg"); f.appendChild(s); }
    doel.appendChild(f);
    setTimeout(function () { f.remove(); }, 1200);
  }
  function melder() { return el("p", { klas: "act-melding", role: "status", "aria-live": "polite" }); }
  function kop(a, uitleg) {
    return el("header", { klas: "act-kop" }, [el("h3", { tekst: a.titel || "" }), uitleg ? el("p", { klas: "act-uitleg", tekst: uitleg }) : null]);
  }

  // ---------- Woordzoeker ----------
  var LETTERS = "EEEEEEEEENNNNNAAAAATTTTIIIIORRRDDDSSSLLLGGHHKKMMUUVVWWBBPPJJZCFY";
  function zoekwoord(w) { return String(w).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z]/g, ""); }

  /** Maakt een oplosbaar rooster. Geeft { n, rooster: [[letter]], plaatsing: [{woord, cellen:[[r,k]]}] }. */
  function woordzoekerRooster(woorden, opt) {
    opt = opt || {};
    var ws = woorden.map(zoekwoord).filter(function (w) { return w.length >= 3; }).sort(function (a, b) { return b.length - a.length; });
    var richtingen = opt.jong ? [[0, 1], [1, 0]] : [[0, 1], [1, 0], [1, 1], [-1, 1]];
    var letters = ws.join("").length;
    var n = Math.max(opt.grootte || 0, ws[0] ? ws[0].length : 6, Math.ceil(Math.sqrt(letters * (opt.jong ? 2.6 : 2.0))));
    n = Math.min(Math.max(n, opt.jong ? 7 : 9), 15);
    for (var poging = 0; poging < 40; poging++) {
      var r = rng(hash(ws.join(",")) + poging * 101 + n);
      var g = []; for (var i = 0; i < n; i++) { g.push([]); for (var j = 0; j < n; j++) g[i].push(""); }
      var plaatsing = [], gelukt = true;
      for (var wi = 0; wi < ws.length && gelukt; wi++) {
        var w = ws[wi], gezet = false;
        for (var t = 0; t < 300 && !gezet; t++) {
          var dir = richtingen[Math.floor(r() * richtingen.length)];
          var rr = Math.floor(r() * n), kk = Math.floor(r() * n);
          var eindR = rr + dir[0] * (w.length - 1), eindK = kk + dir[1] * (w.length - 1);
          if (eindR < 0 || eindR >= n || eindK < 0 || eindK >= n) continue;
          var past = true;
          for (var x = 0; x < w.length; x++) { var c = g[rr + dir[0] * x][kk + dir[1] * x]; if (c && c !== w[x]) { past = false; break; } }
          if (!past) continue;
          var cellen = [];
          for (x = 0; x < w.length; x++) { g[rr + dir[0] * x][kk + dir[1] * x] = w[x]; cellen.push([rr + dir[0] * x, kk + dir[1] * x]); }
          plaatsing.push({ woord: w, cellen: cellen });
          gezet = true;
        }
        if (!gezet) gelukt = false;
      }
      if (!gelukt) { if (poging % 4 === 3 && n < 15) n++; continue; }
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (!g[i][j]) g[i][j] = LETTERS[Math.floor(r() * LETTERS.length)];
      // Controle: elk woord staat echt op zijn plek.
      var ok = plaatsing.every(function (p) { return p.cellen.map(function (c) { return g[c[0]][c[1]]; }).join("") === p.woord; });
      if (ok) return { n: n, rooster: g, plaatsing: plaatsing };
    }
    throw new Error("Woordzoeker kon niet worden gemaakt");
  }

  function woordzoeker(a, opt) {
    var jong = opt && opt.niveau === "jong";
    var r = woordzoekerRooster(a.woorden, { jong: jong, grootte: a.grootte });
    var gevonden = {};
    var wrap = el("section", { klas: "act act-woordzoeker" + (jong ? " jong" : "") });
    wrap.appendChild(kop(a, jong ? "Zoek de woorden. Ze staan van links naar rechts of van boven naar beneden." : "Zoek de woorden: horizontaal, verticaal of schuin. Sleep over de letters, of kies met het toetsenbord de eerste en de laatste letter."));
    var lijst = el("ul", { klas: "wz-lijst" });
    r.plaatsing.forEach(function (p) { lijst.appendChild(el("li", { "data-w": p.woord, tekst: p.woord })); });
    var raster = el("div", { klas: "wz-raster", role: "grid", "aria-label": "Letterrooster", style: "--n:" + r.n });
    var knoppen = [];
    for (var i = 0; i < r.n; i++) {
      var rij = el("div", { role: "row", klas: "wz-rij" });
      for (var j = 0; j < r.n; j++) {
        var b = el("button", { type: "button", role: "gridcell", klas: "wz-cel", "data-r": i, "data-k": j, tabindex: i === 0 && j === 0 ? "0" : "-1", "aria-label": r.rooster[i][j] + ", rij " + (i + 1) + ", kolom " + (j + 1), tekst: r.rooster[i][j] });
        knoppen.push(b); rij.appendChild(b);
      }
      raster.appendChild(rij);
    }
    var meld = melder();
    var start = null, bezig = false;
    function cel(rr, kk) { return knoppen[rr * r.n + kk]; }
    function lijn(a1, b1) {
      var dr = Math.sign(b1[0] - a1[0]), dk = Math.sign(b1[1] - a1[1]);
      var lr = Math.abs(b1[0] - a1[0]), lk = Math.abs(b1[1] - a1[1]);
      if (!(lr === 0 || lk === 0 || lr === lk)) return null;
      var len = Math.max(lr, lk) + 1, c = [];
      for (var x = 0; x < len; x++) c.push([a1[0] + dr * x, a1[1] + dk * x]);
      return c;
    }
    function markeer(cellen, klas) { knoppen.forEach(function (k) { k.classList.remove(klas); }); (cellen || []).forEach(function (c) { cel(c[0], c[1]).classList.add(klas); }); }
    function controleer(cellen) {
      if (!cellen) return;
      var w = cellen.map(function (c) { return r.rooster[c[0]][c[1]]; }).join("");
      var omgekeerd = w.split("").reverse().join("");
      var hit = r.plaatsing.filter(function (p) { return !gevonden[p.woord] && (p.woord === w || p.woord === omgekeerd) && p.cellen.length === cellen.length; })[0];
      if (!hit) { meld.textContent = cellen.length > 1 ? "Dat is geen woord uit de lijst. Probeer het nog eens." : ""; return; }
      gevonden[hit.woord] = 1;
      hit.cellen.forEach(function (c) { cel(c[0], c[1]).classList.add("gevonden"); });
      lijst.querySelector('[data-w="' + hit.woord + '"]').classList.add("gevonden");
      var over = r.plaatsing.length - Object.keys(gevonden).length;
      meld.textContent = over ? hit.woord + " gevonden! Nog " + over + " te gaan." : "Alle woorden gevonden. " + GOED[Math.floor(Math.random() * GOED.length)];
      if (!over) feest(wrap);
    }
    function vanEvent(e) {
      var t = document.elementFromPoint(e.clientX, e.clientY);
      return t && t.classList && t.classList.contains("wz-cel") ? [+t.dataset.r, +t.dataset.k] : null;
    }
    raster.addEventListener("pointerdown", function (e) { var c = vanEvent(e); if (!c) return; e.preventDefault(); bezig = true; start = c; markeer([c], "kies"); raster.setPointerCapture && raster.setPointerCapture(e.pointerId); });
    raster.addEventListener("pointermove", function (e) { if (!bezig) return; var c = vanEvent(e); if (c) markeer(lijn(start, c) || [start], "kies"); });
    raster.addEventListener("pointerup", function (e) { if (!bezig) return; bezig = false; var c = vanEvent(e) || start; var l = lijn(start, c); markeer(null, "kies"); if (l && l.length > 1) controleer(l); start = null; });
    raster.addEventListener("pointercancel", function () { bezig = false; markeer(null, "kies"); });
    // Toetsenbord: pijltjes, Enter/spatie kiest begin en eind.
    var kbStart = null;
    raster.addEventListener("keydown", function (e) {
      var t = e.target; if (!t.classList.contains("wz-cel")) return;
      var rr = +t.dataset.r, kk = +t.dataset.k, nr = rr, nk = kk;
      if (e.key === "ArrowRight") nk++; else if (e.key === "ArrowLeft") nk--; else if (e.key === "ArrowDown") nr++; else if (e.key === "ArrowUp") nr--;
      else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!kbStart) { kbStart = [rr, kk]; markeer([kbStart], "kies"); meld.textContent = "Begin gekozen. Ga naar de laatste letter en druk weer op Enter."; }
        else { var l = lijn(kbStart, [rr, kk]); markeer(null, "kies"); kbStart = null; if (l && l.length > 1) controleer(l); else meld.textContent = "Kies een rechte lijn."; }
        return;
      } else if (e.key === "Escape") { kbStart = null; markeer(null, "kies"); return; } else return;
      e.preventDefault();
      nr = Math.max(0, Math.min(r.n - 1, nr)); nk = Math.max(0, Math.min(r.n - 1, nk));
      t.tabIndex = -1; var nw = cel(nr, nk); nw.tabIndex = 0; nw.focus();
      if (kbStart) markeer(lijn(kbStart, [nr, nk]) || [kbStart], "kies");
    });
    wrap.appendChild(el("div", { klas: "wz-wrap" }, [raster, lijst]));
    wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Memory ----------
  function memory(a) {
    var r = rng(hash(JSON.stringify(a.paren)) ^ (Date.now() & 0xffff));
    var kaarten = [];
    a.paren.forEach(function (p, i) { kaarten.push({ paar: i, tekst: p[0] }); kaarten.push({ paar: i, tekst: p[1] }); });
    kaarten = schud(kaarten, r);
    var wrap = el("section", { klas: "act act-memory" });
    wrap.appendChild(kop(a, a.plaatjes ? "Draai twee kaarten om. Zijn het dezelfde plaatjes? Dan blijven ze liggen." : "Draai twee kaarten om. Horen ze bij elkaar? Dan blijven ze liggen."));
    var grid = el("div", { klas: "mem-grid" });
    var meld = melder(), open = [], klaar = 0, beurten = 0, slot = false;
    kaarten.forEach(function (k, i) {
      // Plaatjesmemory (4–7 jaar): op de kaart een tekening uit de tekenset in plaats van een woord.
      var voor = el("span", { klas: "mem-voor" + (a.plaatjes ? " mem-plaatje" : ""), tekst: a.plaatjes ? "" : k.tekst });
      if (a.plaatjes && GM.teken && GM.teken.kent(k.tekst)) voor.innerHTML = GM.teken.motief(GM.teken.motiefVan(k.tekst), "kleur");
      else if (a.plaatjes) voor.textContent = k.tekst;
      var b = el("button", { type: "button", klas: "mem-kaart", "aria-label": "Kaart " + (i + 1) + ", omgedraaid" }, [voor, el("span", { klas: "mem-achter", "aria-hidden": "true" })]);
      b.addEventListener("click", function () {
        if (slot || b.classList.contains("open") || b.classList.contains("paar")) return;
        b.classList.add("open"); b.setAttribute("aria-label", k.tekst); open.push({ b: b, k: k });
        if (open.length === 2) {
          beurten++;
          var x = open[0], y = open[1];
          if (x.k.paar === y.k.paar) {
            x.b.classList.add("paar"); y.b.classList.add("paar"); open = []; klaar++;
            meld.textContent = "Een paar: " + x.k.tekst + " – " + y.k.tekst + ".";
            if (klaar === a.paren.length) { meld.textContent = "Alle paren gevonden in " + beurten + " beurten. " + GOED[beurten % GOED.length]; feest(wrap); }
          } else {
            slot = true; meld.textContent = "Geen paar. Onthoud waar ze liggen!";
            setTimeout(function () { [x, y].forEach(function (o) { o.b.classList.remove("open"); o.b.setAttribute("aria-label", "Kaart, omgedraaid"); }); open = []; slot = false; }, reduce() ? 700 : 1100);
          }
        }
      });
      grid.appendChild(b);
    });
    wrap.appendChild(grid); wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Quiz ----------
  function quiz(a) {
    var wrap = el("section", { klas: "act act-quiz" });
    wrap.appendChild(kop(a, ""));
    var i = 0, goed = 0, vak = el("div", { klas: "quiz-vak" });
    function toon() {
      vak.textContent = "";
      if (i >= a.vragen.length) {
        vak.appendChild(el("p", { klas: "quiz-eind", tekst: goed + " van de " + a.vragen.length + " goed. " + (goed === a.vragen.length ? "Alles goed!" : "Lees het gedeelte nog eens na, dan weet je het volgende keer.") }));
        vak.appendChild(el("button", { type: "button", klas: "knop knop-zacht", tekst: "Opnieuw", onclick: function () { i = 0; goed = 0; toon(); } }));
        if (goed === a.vragen.length) feest(wrap);
        return;
      }
      var v = a.vragen[i];
      vak.appendChild(el("p", { klas: "quiz-teller", tekst: "Vraag " + (i + 1) + " van " + a.vragen.length }));
      vak.appendChild(el("p", { klas: "quiz-vraag", tekst: v.vraag }));
      var opties = el("div", { klas: "quiz-opties", role: "group", "aria-label": "Antwoorden" });
      var uitleg = el("div", { klas: "quiz-uitleg", role: "status", "aria-live": "polite" });
      // De antwoorden in willekeurige volgorde: in de uitwerking staat het goede antwoord vaak op dezelfde plek.
      var goedeKnop = null;
      schud(v.opties.map(function (o, n) { return n; }), Math.random).forEach(function (n) {
        var o = v.opties[n];
        var knop = el("button", {
          type: "button", klas: "quiz-optie", tekst: o, onclick: function () {
            [].forEach.call(opties.children, function (b) { b.disabled = true; });
            if (goedeKnop) goedeKnop.classList.add("goed");
            if (n === v.goed) goed++; else this.classList.add("fout");
            uitleg.appendChild(el("p", { tekst: (n === v.goed ? "Goed! " : "Het goede antwoord is: " + v.opties[v.goed] + ". ") + (v.uitleg || "") }));
            if (v.ref) uitleg.appendChild(el("p", { klas: "ref", tekst: "Lees: " + v.ref }));
            uitleg.appendChild(el("button", { type: "button", klas: "knop", tekst: i + 1 < a.vragen.length ? "Volgende vraag" : "Klaar", onclick: function () { i++; toon(); var q = vak.querySelector(".quiz-vraag"); if (q) q.focus(); } }));
          },
        });
        if (n === v.goed) goedeKnop = knop;
        opties.appendChild(knop);
      });
      vak.appendChild(opties); vak.appendChild(uitleg);
      var q = vak.querySelector(".quiz-vraag"); q.tabIndex = -1;
    }
    toon(); wrap.appendChild(vak);
    return wrap;
  }

  // ---------- Volgorde ----------
  function volgorde(a) {
    var r = rng(hash(a.items.join("|")));
    var lijst = schud(a.items, r);
    if (lijst.join("|") === a.items.join("|")) lijst.reverse();
    var wrap = el("section", { klas: "act act-volgorde" });
    wrap.appendChild(kop(a, "Zet in de goede volgorde. Gebruik de pijltjes (of sleep)."));
    var ol = el("ol", { klas: "vg-lijst" }), meld = melder();
    function teken() {
      ol.textContent = "";
      lijst.forEach(function (t, i) {
        var li = el("li", { klas: "vg-item", draggable: "true", "data-i": i }, [
          el("span", { klas: "vg-tekst", tekst: t }),
          el("span", { klas: "vg-knoppen" }, [
            el("button", { type: "button", klas: "ikoon", "aria-label": "Omhoog: " + t, disabled: i === 0, tekst: "↑", onclick: function () { verplaats(i, i - 1, true); } }),
            el("button", { type: "button", klas: "ikoon", "aria-label": "Omlaag: " + t, disabled: i === lijst.length - 1, tekst: "↓", onclick: function () { verplaats(i, i + 1, true); } }),
          ]),
        ]);
        li.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(i)); li.classList.add("sleep"); });
        li.addEventListener("dragend", function () { li.classList.remove("sleep"); });
        li.addEventListener("dragover", function (e) { e.preventDefault(); });
        li.addEventListener("drop", function (e) { e.preventDefault(); verplaats(+e.dataTransfer.getData("text/plain"), i); });
        ol.appendChild(li);
      });
    }
    function verplaats(van, naar, focus) {
      if (naar < 0 || naar >= lijst.length) return;
      var x = lijst.splice(van, 1)[0]; lijst.splice(naar, 0, x); teken(); meld.textContent = "";
      if (focus) { var b = ol.children[naar].querySelectorAll("button")[naar > van ? 1 : 0]; (b && !b.disabled ? b : ol.children[naar].querySelector("button:not([disabled])")).focus(); }
    }
    teken();
    wrap.appendChild(ol);
    wrap.appendChild(el("button", {
      type: "button", klas: "knop", tekst: "Controleer", onclick: function () {
        var aantal = 0;
        [].forEach.call(ol.children, function (li, i) { var ok = lijst[i] === a.items[i]; li.classList.toggle("goed", ok); li.classList.toggle("fout", !ok); if (ok) aantal++; });
        meld.textContent = aantal === a.items.length ? "Helemaal goed! " + (a.uitleg || "") : aantal + " van de " + a.items.length + " staan goed. Probeer het nog eens.";
        if (aantal === a.items.length) feest(wrap);
      },
    }));
    wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Aanvullen ----------
  function aanvullen(a) {
    var delen = a.tekst.split(/(\[[^\]]+\])/).filter(function (x) { return x !== ""; });
    var gaten = [];
    var wrap = el("section", { klas: "act act-aanvullen" });
    wrap.appendChild(kop(a, "Tik een woord en zet het op de goede plek. Tik op een ingevuld woord om het weg te halen."));
    var p = el("p", { klas: "av-tekst" });
    delen.forEach(function (d) {
      if (/^\[.*\]$/.test(d)) {
        var g = { juist: d.slice(1, -1), waarde: "", knop: null };
        g.knop = el("button", { type: "button", klas: "av-gat", "aria-label": "Leeg vakje " + (gaten.length + 1), tekst: "…", onclick: function () { if (g.waarde) { g.waarde = ""; g.knop.textContent = "…"; g.knop.classList.remove("vol", "goed", "fout"); g.knop.setAttribute("aria-label", "Leeg vakje"); bank(); } } });
        gaten.push(g); p.appendChild(g.knop);
      } else p.appendChild(document.createTextNode(d));
    });
    var r = rng(hash(a.tekst));
    var woorden = schud(gaten.map(function (g) { return g.juist; }).concat(a.extra || []), r);
    var bk = el("div", { klas: "av-bank", role: "group", "aria-label": "Woorden" });
    var meld = melder();
    function bank() {
      bk.textContent = "";
      var gebruikt = gaten.map(function (g) { return g.waarde; }).filter(Boolean);
      var rest = woorden.slice();
      gebruikt.forEach(function (u) { var i = rest.indexOf(u); if (i >= 0) rest.splice(i, 1); });
      rest.forEach(function (w) {
        bk.appendChild(el("button", {
          type: "button", klas: "chip", tekst: w, onclick: function () {
            var g = gaten.filter(function (x) { return !x.waarde; })[0];
            if (!g) return;
            g.waarde = w; g.knop.textContent = w; g.knop.classList.add("vol"); g.knop.setAttribute("aria-label", "Ingevuld: " + w);
            bank();
            if (gaten.every(function (x) { return x.waarde; })) {
              var ok = gaten.filter(function (x) { var y = x.waarde === x.juist; x.knop.classList.toggle("goed", y); x.knop.classList.toggle("fout", !y); return y; }).length;
              meld.textContent = ok === gaten.length ? "Helemaal goed! " + (a.ref ? a.ref : "") : ok + " van de " + gaten.length + " goed. Tik op een rood woord om het te verbeteren.";
              if (ok === gaten.length) feest(wrap);
            }
          },
        }));
      });
    }
    bank();
    wrap.appendChild(el("blockquote", { klas: "av-blok bijbeltekst" }, [p, a.ref ? el("cite", { tekst: a.ref + " (HSV)" }) : null]));
    wrap.appendChild(bk); wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Sleepopdracht (sorteren in groepen) ----------
  function sleep(a) {
    var r = rng(hash(JSON.stringify(a.groepen)));
    var alle = [];
    a.groepen.forEach(function (g, gi) { g.items.forEach(function (t) { alle.push({ t: t, g: gi, in: -1 }); }); });
    alle = schud(alle, r);
    var gekozen = null;
    var wrap = el("section", { klas: "act act-sleep" });
    wrap.appendChild(kop(a, a.uitleg || "Tik een kaartje en daarna het vak waar het bij hoort. Slepen mag ook."));
    var pot = el("div", { klas: "sl-pot", "aria-label": "Nog te plaatsen" }), vakken = el("div", { klas: "sl-vakken" }), meld = melder();
    function teken() {
      pot.textContent = ""; vakken.textContent = "";
      alle.filter(function (x) { return x.in < 0; }).forEach(function (x) { pot.appendChild(kaartje(x)); });
      a.groepen.forEach(function (g, gi) {
        var v = el("div", { klas: "sl-vak", role: "button", tabindex: "0", "aria-label": "Vak " + g.naam }, [el("h4", { tekst: g.naam })]);
        alle.filter(function (x) { return x.in === gi; }).forEach(function (x) { v.appendChild(kaartje(x)); });
        function leg() { if (!gekozen) return; gekozen.in = gi; gekozen = null; teken(); klaar(); }
        v.addEventListener("click", function (e) { if (e.target === v || e.target.tagName === "H4") leg(); });
        v.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); leg(); } });
        v.addEventListener("dragover", function (e) { e.preventDefault(); });
        v.addEventListener("drop", function (e) { e.preventDefault(); var x = alle[+e.dataTransfer.getData("text/plain")]; if (x) { x.in = gi; teken(); klaar(); } });
        vakken.appendChild(v);
      });
    }
    function kaartje(x) {
      var b = el("button", { type: "button", klas: "chip" + (gekozen === x ? " gekozen" : ""), draggable: "true", "aria-pressed": gekozen === x ? "true" : "false", tekst: x.t });
      b.addEventListener("click", function (e) { e.stopPropagation(); if (x.in >= 0) { x.in = -1; gekozen = null; } else gekozen = gekozen === x ? null : x; teken(); });
      b.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", String(alle.indexOf(x))); });
      return b;
    }
    function klaar() {
      if (alle.some(function (x) { return x.in < 0; })) { meld.textContent = ""; return; }
      var fout = alle.filter(function (x) { return x.in !== x.g; });
      meld.textContent = fout.length ? fout.length + " kaartje(s) staan nog verkeerd. Tik erop om ze terug te leggen." : "Alles staat op de goede plek!";
      [].forEach.call(vakken.querySelectorAll(".chip"), function (b) { var x = alle.filter(function (y) { return y.t === b.textContent; })[0]; b.classList.toggle("fout", x && x.in !== x.g); b.classList.toggle("goed", x && x.in === x.g); });
      if (!fout.length) feest(wrap);
    }
    teken();
    wrap.appendChild(pot); wrap.appendChild(vakken); wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Legpuzzel (stukjes wisselen) ----------
  function puzzel(a) {
    var n = Math.round(Math.sqrt(a.stukken || 9));
    var svg = GM.teken.plaat(a.plaat || "advent", { breedte: 900, hoogte: 900, kaarsen: 1 });
    var url = "url(\"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg).replace(/'/g, "%27") + "\")";
    var r = rng(Date.now() & 0xffff);
    var volg = []; for (var i = 0; i < n * n; i++) volg.push(i);
    do { volg = schud(volg, r); } while (volg.every(function (v, i) { return v === i; }));
    var wrap = el("section", { klas: "act act-puzzel" });
    wrap.appendChild(kop(a, "Tik twee stukjes om ze te wisselen, tot de plaat weer heel is."));
    var bord = el("div", { klas: "pz-bord", style: "--n:" + n, role: "group", "aria-label": "Puzzel van " + n * n + " stukjes" });
    var meld = melder(), gekozen = -1;
    function teken() {
      bord.textContent = "";
      volg.forEach(function (stuk, plek) {
        var x = stuk % n, y = Math.floor(stuk / n);
        var b = el("button", { type: "button", klas: "pz-stuk" + (gekozen === plek ? " gekozen" : "") + (stuk === plek ? " juist" : ""), "aria-label": "Stukje " + (plek + 1) + (stuk === plek ? ", zit goed" : ""), "aria-pressed": gekozen === plek ? "true" : "false" });
        b.style.backgroundImage = url;
        b.style.backgroundSize = n * 100 + "% " + n * 100 + "%";
        b.style.backgroundPosition = (n > 1 ? (x / (n - 1)) * 100 : 0) + "% " + (n > 1 ? (y / (n - 1)) * 100 : 0) + "%";
        b.addEventListener("click", function () {
          if (gekozen < 0) { gekozen = plek; teken(); bord.children[plek].focus(); return; }
          var t = volg[gekozen]; volg[gekozen] = volg[plek]; volg[plek] = t; gekozen = -1; teken(); bord.children[plek].focus();
          if (volg.every(function (v, i) { return v === i; })) { meld.textContent = "De plaat is weer heel!"; bord.classList.add("klaar"); feest(wrap); }
        });
        bord.appendChild(b);
      });
    }
    teken();
    wrap.appendChild(bord); wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Ontdekplaat ----------
  function ontdekplaat(a) {
    var namen = a.zoek.map(function (z) { return z.id; });
    var wrap = el("section", { klas: "act act-ontdek" });
    wrap.appendChild(kop(a, "Zoek op de plaat. Tik op wat je vindt."));
    var W = 1000, H = 750;
    var hulp = el("div", { klas: "od-plaat" });
    hulp.innerHTML = GM.teken.svg(GM.teken.scene({ woorden: namen.concat(["heuvels"]), breedte: W, hoogte: H, modus: "kleur", ids: true, kaarsen: 1 }), W, H, "kleur", ' role="group" aria-label="Ontdekplaat"');
    var lijst = el("ul", { klas: "od-lijst" }), meld = melder(), gevonden = {};
    a.zoek.forEach(function (z) { lijst.appendChild(el("li", { "data-id": z.id, tekst: z.label || z.id })); });
    function vind(id) {
      var z = a.zoek.filter(function (x) { return x.id === id || (GM.teken.kent(x.id) && x.id === id); })[0];
      if (!z || gevonden[id]) return;
      gevonden[id] = 1;
      var g = hulp.querySelector('[data-id="' + id + '"]'); if (g) g.classList.add("gevonden");
      var li = lijst.querySelector('[data-id="' + id + '"]'); if (li) li.classList.add("gevonden");
      meld.textContent = (z.label || id) + ": " + (z.uitleg || "gevonden!");
      if (Object.keys(gevonden).length === a.zoek.length) feest(wrap);
    }
    // Welk voorwerp bedoelt het kind? Eerst wat er precies is aangetikt; ligt daar een ander tekenelement bovenop (een
    // vlak, of een ander voorwerp), dan het kleinste nog niet gevonden voorwerp waarvan de omtrek het tikpunt bevat (met
    // een kleine marge voor vingers). Zonder dit reageerden kaars, sterren, maan en weg niet op een tik in het midden.
    function bedoeld(e) {
      var g = e.target.closest && e.target.closest("[data-id]");
      var direct = g && namen.indexOf(g.getAttribute("data-id")) >= 0 ? g.getAttribute("data-id") : null;
      if (direct && !gevonden[direct]) return direct;
      var x = e.clientX, y = e.clientY, beste = null, opp = Infinity;
      if (typeof x !== "number") return direct;
      namen.forEach(function (id) {
        var v = hulp.querySelector('[data-id="' + id + '"]');
        if (!v || gevonden[id] || !v.getBoundingClientRect) return;
        var r = v.getBoundingClientRect(), m = 8, o = r.width * r.height;
        if (x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m && o < opp) { opp = o; beste = id; }
      });
      return beste || direct;
    }
    hulp.addEventListener("click", function (e) { var id = bedoeld(e); if (id) vind(id); });
    hulp.addEventListener("keydown", function (e) { if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute("data-id")) { e.preventDefault(); vind(e.target.getAttribute("data-id")); } });
    // De motieven heten op de plaat zoals in de tekenset; koppel het label aan het motief voor schermlezers.
    a.zoek.forEach(function (z) { var g = hulp.querySelector('[data-id="' + z.id + '"]'); if (g) g.setAttribute("aria-label", z.label || z.id); });
    wrap.appendChild(hulp); wrap.appendChild(lijst); wrap.appendChild(meld);
    return wrap;
  }

  // ---------- Reflectiekaarten ----------
  function reflectie(a) {
    var wrap = el("section", { klas: "act act-reflectie" });
    wrap.appendChild(kop(a, ""));
    var rij = el("div", { klas: "rf-rij" });
    a.kaarten.forEach(function (k) {
      var kaart = el("div", { klas: "rf-kaart" });
      var achter = el("div", { klas: "rf-achter", hidden: true }, [el("p", { tekst: k.tekst })]);
      var knop = el("button", { type: "button", klas: "rf-voor", "aria-expanded": "false" }, [el("span", { klas: "rf-vraag", tekst: k.vraag }), el("span", { klas: "rf-hint", tekst: k.tekst ? "Draai om" : "" })]);
      if (k.tekst) knop.addEventListener("click", function () { var open = achter.hidden; achter.hidden = !open; knop.setAttribute("aria-expanded", String(open)); kaart.classList.toggle("om", open); });
      kaart.appendChild(knop); kaart.appendChild(achter); rij.appendChild(kaart);
    });
    wrap.appendChild(rij);
    return wrap;
  }

  var MAKERS = { woordzoeker: woordzoeker, memory: memory, quiz: quiz, volgorde: volgorde, aanvullen: aanvullen, sleep: sleep, puzzel: puzzel, ontdekplaat: ontdekplaat, reflectie: reflectie };
  var NAMEN = { woordzoeker: "Woordzoeker", memory: "Zoek de paren", quiz: "Bijbelvragen", volgorde: "Op volgorde", aanvullen: "Tekst aanvullen", sleep: "Sorteren", puzzel: "Legpuzzel", ontdekplaat: "Ontdekplaat", reflectie: "Om over na te denken" };
  GM.act = {
    maak: function (a, opt) { var f = MAKERS[a.type]; if (!f) return null; try { return f(a, opt || {}); } catch (e) { return el("p", { klas: "act-fout", tekst: "Deze activiteit kon niet worden geladen." }); } },
    naam: function (t) { return NAMEN[t] || t; },
    woordzoekerRooster: woordzoekerRooster,
    zoekwoord: zoekwoord,
  };
})();
