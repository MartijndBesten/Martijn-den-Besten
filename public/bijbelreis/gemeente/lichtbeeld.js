/* Bijbelreis – Reis met ons mee: de beeldreis ‘licht door de scheur’ (Derde Advent, 13-12-2026).
   Eén getekende wereld waarin het licht stap voor stap doorbreekt: een donkere wereld, het gebed van Jesaja, een opening
   in de hemel, de komst van de Heere Jezus (de stal), het kruis en het lege graf, en de verwachting van Zijn wederkomst
   (dageraad). Vaste regels: geen afbeelding van God, de Heere Jezus of engelen; geen tekst in de tekening; rustige
   overgangen zonder knipperen, en geen beweging bij ‘minder beweging’. De adventskaarsen staan op de voorgrond.
   Gebruik: GM.lichtbeeld(inhoud.lichtbeeld, { jong, adventsweek, el }) → <section>. Puur SVG, geen netwerk. */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  var FASEN = ["donker", "gebed", "opening", "komst", "kruis", "wederkomst"];
  // Per niveau (0–5): hoe ver de wolken uiteen zijn en hoe sterk het licht valt.
  var SPLEET = [-14, 4, 22, 46, 66, 98];
  var BUNDEL = [0, 0.06, 0.4, 0.56, 0.7, 0.86];
  var GROND = [0, 0.08, 0.35, 0.55, 0.75, 1];

  function n(x) { return Math.round(x * 10) / 10; }
  function rng(s) { s = s >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /** Wolkenband met een rafelige binnenrand: links (kant -1) of rechts (kant 1) van de scheur bij x = 400. */
  function wolk(kant, kleur, y0, y1, zaad) {
    var r = rng(zaad), d = "", x0 = kant < 0 ? -40 : 840, pts = [];
    // rafelige rand van boven naar beneden, rond x = 400
    for (var y = y0; y <= y1; y += 9) pts.push([400 + kant * (2 + r() * 9) + (y - y0) * 0.05 * kant, y]);
    d = "M" + x0 + " -10 L" + n(pts[0][0]) + " -10";
    pts.forEach(function (p) { d += " L" + n(p[0]) + " " + n(p[1]); });
    // onderkant: bolle wolkenranden terug naar de zijkant
    var x = pts[pts.length - 1][0], yb = y1;
    while (kant < 0 ? x > -40 : x < 840) {
      var w = 50 + r() * 60, nx = x + kant * w;
      d += " Q" + n((x + nx) / 2) + " " + n(yb + 18 + r() * 22) + " " + n(nx) + " " + n(yb - 4 + r() * 10);
      x = nx;
    }
    d += " L" + x0 + " " + yb + " Z";
    return '<path d="' + d + '" fill="' + kleur + '"/>';
  }

  function stad(x, y) {
    // Jeruzalem in puin: muurdelen met gebroken bovenkant, en enkele huizen die (bij de dageraad) licht krijgen.
    var s = "";
    [[-70, 26, 22], [-40, 18, 34], [-18, 30, 26], [16, 24, 40], [44, 22, 28], [70, 18, 20]].forEach(function (b, i) {
      var bx = x + b[0], w = b[1], h = b[2], top = y - h, brok = i % 2 ? 6 : 9;
      s += '<path d="M' + bx + " " + y + " V" + top + " l" + n(w * 0.3) + " " + brok + " l" + n(w * 0.25) + " -" + (brok + 4) + " l" + n(w * 0.45) + " " + (brok - 2) + " V" + y + 'Z" fill="#241a3d"/>';
      if (i % 2 === 0) s += '<rect class="lb-raam" x="' + n(bx + w * 0.4) + '" y="' + n(top + h * 0.45) + '" width="4" height="6" rx="1.5" fill="#ffd98a"/>';
    });
    s += '<path d="M' + (x - 92) + " " + (y + 2) + " h184 v8 h-184Z" + '" fill="#1d1533"/>';
    // losse stenen
    s += '<rect x="' + (x - 100) + '" y="' + (y - 3) + '" width="9" height="5" rx="1" fill="#2a2045"/><rect x="' + (x + 88) + '" y="' + (y - 4) + '" width="11" height="6" rx="1" fill="#2a2045"/>';
    return s;
  }
  function bidder(x, y) {
    // Een geknielde figuur met opgeheven armen (Jesaja), als silhouet.
    return '<g fill="#140f26"><circle cx="' + x + '" cy="' + (y - 27) + '" r="4.6"/>' +
      '<path d="M' + (x - 6) + " " + (y - 22) + " Q" + x + " " + (y - 24) + " " + (x + 5) + " " + (y - 21) + " L" + (x + 8) + " " + (y - 6) + " L" + (x + 16) + " " + (y - 4) + " L" + (x + 16) + " " + y + " L" + (x - 8) + " " + y + " Q" + (x - 10) + " " + (y - 12) + " " + (x - 6) + ' ' + (y - 22) + 'Z"/>' +
      '<path d="M' + (x - 3) + " " + (y - 20) + " L" + (x - 11) + " " + (y - 38) + '" stroke="#140f26" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M' + (x + 3) + " " + (y - 20) + " L" + (x + 9) + " " + (y - 39) + '" stroke="#140f26" stroke-width="2.6" stroke-linecap="round"/></g>';
  }
  function stal(x, y) {
    return '<path d="M' + (x - 26) + " " + y + " V" + (y - 22) + " L" + x + " " + (y - 38) + " L" + (x + 26) + " " + (y - 22) + " V" + y + 'Z" fill="#2b1f3f"/>' +
      '<path d="M' + (x - 30) + " " + (y - 21) + " L" + x + " " + (y - 40) + " L" + (x + 30) + " " + (y - 21) + '" fill="none" stroke="#3b2c52" stroke-width="4" stroke-linecap="round"/>' +
      '<path class="lb-stalgloed" d="M' + (x - 8) + " " + y + " V" + (y - 13) + " Q" + x + " " + (y - 20) + " " + (x + 8) + " " + (y - 13) + " V" + y + 'Z" fill="#ffcf73"/>';
  }
  function ster(cx, cy, r) {
    var d = "";
    for (var i = 0; i < 8; i++) { var a = (i * Math.PI) / 4, l = i % 2 ? r * 0.42 : r, b = a + Math.PI / 8; d += (i ? "L" : "M") + n(cx + Math.sin(a) * l) + " " + n(cy - Math.cos(a) * l) + "L" + n(cx + Math.sin(b) * r * 0.14) + " " + n(cy - Math.cos(b) * r * 0.14); }
    return '<path d="' + d + 'Z" fill="#fff3c4"/>';
  }
  function kruisEnGraf(x, y) {
    return '<rect x="' + (x - 2.2) + '" y="' + (y - 46) + '" width="4.4" height="46" fill="#1a1330"/><rect x="' + (x - 13) + '" y="' + (y - 36) + '" width="26" height="4.2" fill="#1a1330"/>' +
      // het open graf, rechts van het kruis, met de weggerolde steen
      '<path d="M' + (x + 30) + " " + y + " Q" + (x + 30) + " " + (y - 26) + " " + (x + 54) + " " + (y - 26) + " Q" + (x + 78) + " " + (y - 26) + " " + (x + 78) + " " + y + 'Z" fill="#2a2040"/>' +
      '<ellipse class="lb-graf" cx="' + (x + 54) + '" cy="' + (y - 8) + '" rx="8" ry="9" fill="#ffe3a0"/>' +
      '<circle cx="' + (x + 90) + '" cy="' + (y - 9) + '" r="9.5" fill="#33284b"/>';
  }
  function kaarsen(x, y, aantal) {
    var s = '<ellipse cx="' + (x + 51) + '" cy="' + (y + 2) + '" rx="74" ry="9" fill="#173323" opacity=".9"/>';
    for (var i = 0; i < 4; i++) {
      var kx = x + i * 34, h = 46 - (i % 2) * 6, aan = i < aantal;
      s += '<rect x="' + (kx) + '" y="' + (y - h) + '" width="16" height="' + h + '" rx="3" fill="' + (aan ? "#7e3fa6" : "#5c3a78") + '"/>';
      s += '<rect x="' + (kx + 7) + '" y="' + (y - h - 6) + '" width="2" height="6" fill="#2a2230"/>';
      if (aan) s += '<circle cx="' + (kx + 8) + '" cy="' + (y - h - 12) + '" r="16" fill="url(#lbKaarsgloed)"/><path class="lb-vlam" style="animation-delay:' + i * 0.7 + 's" d="M' + (kx + 8) + " " + (y - h - 22) + " Q" + (kx + 14) + " " + (y - h - 11) + " " + (kx + 8) + " " + (y - h - 6) + " Q" + (kx + 2) + " " + (y - h - 11) + " " + (kx + 8) + " " + (y - h - 22) + 'Z" fill="#ffd36b"/>';
    }
    // een paar dennentakjes
    s += '<path d="M' + (x - 22) + " " + (y + 1) + " q20 -10 40 -2 M" + (x + 98) + " " + (y + 1) + ' q22 -12 46 -1" stroke="#245a3a" stroke-width="5" fill="none" stroke-linecap="round"/>';
    return s;
  }

  /** De tekening als SVG-tekst. Alles wat vanaf een bepaalde stap verschijnt, heeft data-vanaf. */
  function tekening(adventsweek) {
    var r = rng(13), sterren = "";
    for (var i = 0; i < 34; i++) { var sx = n(r() * 800), sy = n(r() * 150); if (sx > 300 && sx < 500 && sy > 40) continue; sterren += '<circle cx="' + sx + '" cy="' + sy + '" r="' + n(0.6 + r() * 1.2) + '" fill="#fff6dc" opacity="' + n(0.25 + r() * 0.5) + '"/>'; }
    return '<svg class="lb-svg" viewBox="0 0 800 480" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      "<defs>" +
      '<linearGradient id="lbLucht" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b1f"/><stop offset=".55" stop-color="#231a45"/><stop offset="1" stop-color="#3a2a5c"/></linearGradient>' +
      '<radialGradient id="lbAchterlicht" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#fff7d6"/><stop offset=".35" stop-color="#ffd77a"/><stop offset="1" stop-color="#f3a646" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="lbBundel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset=".7" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf73" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="lbDageraad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffb867" stop-opacity=".95"/><stop offset=".5" stop-color="#f08a6b" stop-opacity=".35"/><stop offset="1" stop-color="#f08a6b" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="lbKaarsgloed"><stop offset="0" stop-color="#ffe7a3" stop-opacity=".8"/><stop offset="1" stop-color="#ffe7a3" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="lbPoel" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffdf96" stop-opacity=".85"/><stop offset=".55" stop-color="#ffd27a" stop-opacity=".35"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>' +
      '<filter id="lbZacht" x="-30%" y="-10%" width="160%" height="120%"><feGaussianBlur stdDeviation="9"/></filter>' +
      "</defs>" +
      '<rect width="800" height="480" fill="url(#lbLucht)"/>' +
      '<g class="lb-sterren">' + sterren + "</g>" +
      // licht achter de wolken: alleen zichtbaar door de scheur
      '<ellipse class="lb-achterlicht" cx="400" cy="120" rx="260" ry="150" fill="url(#lbAchterlicht)"/>' +
      '<rect class="lb-dageraad" x="0" y="200" width="800" height="150" fill="url(#lbDageraad)"/>' +
      // de wolkenband die openscheurt
      '<g class="lb-wolk lb-wolk-l">' + wolk(-1, "#1b1533", 30, 170, 3) + wolk(-1, "#241c42", 60, 150, 5) + "</g>" +
      '<g class="lb-wolk lb-wolk-r">' + wolk(1, "#1b1533", 30, 170, 7) + wolk(1, "#241c42", 60, 150, 9) + "</g>" +
      // de lichtbundel naar beneden
      '<path class="lb-bundel" d="M378 140 L422 140 L600 480 L200 480Z" fill="url(#lbBundel)" filter="url(#lbZacht)"/>' +
      // heuvels
      '<path d="M0 300 Q120 262 240 286 T480 276 T800 290 V480 H0Z" fill="#2b2148"/>' +
      '<path d="M0 340 Q140 302 300 330 T600 318 T800 336 V480 H0Z" fill="#221a3b"/>' +
      '<g class="lb-graf-groep" data-vanaf="4">' + kruisEnGraf(236, 318) + "</g>" +
      '<g class="lb-stal-groep" data-vanaf="3">' + ster(606, 214, 13) + stal(606, 326) + "</g>" +
      '<g class="lb-stad">' + stad(400, 300) + "</g>" +
      '<path d="M0 392 Q160 350 360 378 T800 380 V480 H0Z" fill="#191330"/>' +
      // de weg naar de stad (licht op bij de dageraad)
      '<path class="lb-weg" d="M386 304 C340 340 470 360 420 400 S300 450 330 480 L430 480 C410 452 520 420 470 396 S392 344 410 304Z" fill="#3d2f57"/>' +
      '<g class="lb-bidder" data-vanaf="1">' + bidder(150, 352) + "</g>" +
      // licht op de grond binnen de bundel
      '<g class="lb-grondlicht"><ellipse cx="400" cy="400" rx="330" ry="120" fill="url(#lbPoel)"/></g>' +
      '<g class="lb-kaarsen">' + kaarsen(612, 458, Math.max(0, Math.min(4, adventsweek || 0))) + "</g>" +
      "<style>.lb-vlam{transform-box:fill-box;transform-origin:50% 100%;animation:lbVlam 3.2s ease-in-out infinite}@keyframes lbVlam{0%,100%{transform:scale(1,1)}50%{transform:scale(.92,1.08)}}@media (prefers-reduced-motion:reduce){.lb-vlam{animation:none}}</style>" +
      "</svg>";
  }

  /** Zet de tekening op niveau 0–5 (cumulatief: wat eerder verscheen, blijft). */
  function zetNiveau(svg, niveau) {
    var gap = SPLEET[niveau] || 0;
    svg.querySelector(".lb-wolk-l").setAttribute("transform", "translate(" + -gap + " 0)");
    svg.querySelector(".lb-wolk-r").setAttribute("transform", "translate(" + gap + " 0)");
    var bundel = svg.querySelector(".lb-bundel");
    bundel.style.opacity = BUNDEL[niveau];
    bundel.setAttribute("transform", "translate(400 0) scale(" + n(0.35 + niveau * 0.15) + " 1) translate(-400 0)");
    svg.querySelector(".lb-grondlicht").style.opacity = GROND[niveau];
    svg.querySelector(".lb-achterlicht").style.opacity = niveau >= 2 ? 1 : niveau === 1 ? 0.35 : 0;
    svg.querySelector(".lb-dageraad").style.opacity = niveau >= 5 ? 1 : niveau >= 4 ? 0.35 : 0;
    svg.querySelector(".lb-sterren").style.opacity = niveau >= 5 ? 0.35 : 1;
    svg.querySelector(".lb-weg").style.fill = niveau >= 5 ? "#c99a5b" : niveau >= 3 ? "#5a4570" : "#3d2f57";
    [].forEach.call(svg.querySelectorAll(".lb-raam"), function (r, i) { r.style.opacity = niveau >= 5 ? 1 : niveau >= 3 && i === 1 ? 1 : 0; });
    [].forEach.call(svg.querySelectorAll("[data-vanaf]"), function (g) { g.style.opacity = niveau >= +g.getAttribute("data-vanaf") ? 1 : 0; });
  }

  var LABEL = {
    donker: "Een donkere wereld onder zware wolken. Jeruzalem ligt in puin.",
    gebed: "Op een heuvel knielt iemand met opgeheven handen en bidt naar de donkere hemel.",
    opening: "In de wolken komt een scheur. Er valt een eerste baan licht naar beneden.",
    komst: "De scheur wordt groter. Het licht valt op een stal met een heldere ster erboven.",
    kruis: "Het licht valt op een kruis op de heuvel en op een open graf, waar de steen voor is weggerold.",
    wederkomst: "Het wordt dag aan de horizon. Het licht valt op de weg en in de huizen, al is het nog niet overal licht.",
  };

  GM.lichtbeeld = function (lb, opt) {
    opt = opt || {};
    var el = opt.el || GM.el;
    var stappen = ((lb && lb.stappen) || []).filter(function (s) { return FASEN.indexOf(s.fase) >= 0; });
    if (stappen.length < 2 || !el) return null;
    var i = 0;
    var beeld = el("div", { klas: "lb-beeld", role: "img" });
    beeld.innerHTML = tekening(opt.adventsweek);
    var svg = beeld.firstChild;
    var nummer = el("span", { klas: "lb-nummer" }), kop = el("h3", { klas: "lb-kop" }), tekst = el("p", { klas: "lb-tekst" }), ref = el("p", { klas: "lb-ref" });
    var paneel = el("div", { klas: "lb-paneel", "aria-live": "polite" }, [nummer, kop, tekst, ref]);
    var stippen = el("div", { klas: "lb-stippen", role: "group", "aria-label": "Kies een stap" });
    stappen.forEach(function (s, k) {
      stippen.appendChild(el("button", { type: "button", klas: "lb-stip", "aria-label": "Stap " + (k + 1) + ": " + s.kop, onclick: function () { ga(k); } }, [String(k + 1)]));
    });
    var vorige = el("button", { type: "button", klas: "knop knop-zacht knop-klein lb-vorige", tekst: "← Vorige", onclick: function () { ga(i - 1); } });
    var volgende = el("button", { type: "button", klas: "knop knop-klein lb-volgende", onclick: function () { ga(i + 1 < stappen.length ? i + 1 : 0); } });
    var slot = lb.slot ? el("p", { klas: "lb-slot", hidden: true, tekst: lb.slot }) : null;
    function ga(k) {
      if (k < 0 || k >= stappen.length) return;
      i = k;
      var s = stappen[i], niveau = FASEN.indexOf(s.fase);
      zetNiveau(svg, niveau);
      nummer.textContent = "Stap " + (i + 1) + " van " + stappen.length;
      kop.textContent = s.kop;
      tekst.textContent = (opt.jong && s.jong) || s.tekst || s.jong || "";
      ref.textContent = s.ref ? "Lees: " + s.ref : "";
      ref.hidden = !s.ref;
      beeld.setAttribute("aria-label", LABEL[s.fase] + (opt.adventsweek ? " Op de voorgrond branden " + opt.adventsweek + " van de vier adventskaarsen." : ""));
      [].forEach.call(stippen.children, function (b, k2) { b.setAttribute("aria-current", k2 === i ? "step" : "false"); b.classList.toggle("gezien", k2 <= i); });
      vorige.disabled = i === 0;
      volgende.textContent = i + 1 < stappen.length ? "Volgende →" : "Opnieuw beginnen";
      if (slot) slot.hidden = i + 1 < stappen.length;
    }
    // vegen op het beeld (telefoon)
    var x0 = null;
    beeld.addEventListener("pointerdown", function (e) { x0 = e.clientX; });
    beeld.addEventListener("pointerup", function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) ga(i + (dx < 0 ? 1 : -1)); });
    var sec = el("section", { klas: "blok lichtbeeld" + (opt.jong ? " lb-jong" : ""), "aria-labelledby": "lbTitel" + (opt.id || "") }, [
      el("span", { klas: "herkomst verwerking", tekst: "Beeld bij de preek" }),
      el("h2", { id: "lbTitel" + (opt.id || ""), tekst: lb.titel || "Licht door de scheur" }),
      lb.intro && !opt.jong ? el("p", { klas: "lb-intro", tekst: lb.intro }) : null,
      el("div", { klas: "lb-raam-kader" }, [beeld, paneel]),
      stippen,
      el("div", { klas: "lb-knoppen" }, [vorige, volgende]),
      slot,
    ]);
    ga(0);
    return sec;
  };
  GM.lichtbeeld.fasen = FASEN;
  GM.lichtbeeld.tekening = tekening;
})();
