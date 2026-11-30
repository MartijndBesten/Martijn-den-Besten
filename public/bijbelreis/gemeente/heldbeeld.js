/* Bijbelreis – Reis met ons mee: het sfeerbeeld bovenaan de startpagina (verzoek Martijn, 30-11-2026: ‘mooier’).
   Eén getekend landschap per periode van het kerkelijk jaar: verlopende lucht, gelaagde heuvels, zacht licht.
   Los van tekenset.js (dat blijft voor kleurplaten en spellen). Puur SVG-tekst, geen afbeeldingen, geen netwerk.
   ‘winter’ is de gewone tijd in december tot en met februari (de weken tussen Kerst en de lijdenstijd).
   Gebruik: GM.heldbeeld(sleutelVanPeriode, adventsweek) → SVG-tekst (viewBox 800×600, vult het kader). */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  function rng(s) { s = s >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function n(x) { return Math.round(x * 10) / 10; }
  function stops(l) { return l.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : "") + "/>"; }).join(""); }
  function lg(id, l) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + stops(l) + "</linearGradient>"; }
  function rg(id, l) { return '<radialGradient id="' + id + '">' + stops(l) + "</radialGradient>"; }
  function gloed(id, cx, cy, r, kleur, sterkte) { return [rg(id, [[0, kleur, sterkte], [0.45, kleur, sterkte * 0.35], [1, kleur, 0]]), '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#' + id + ')"/>']; }

  /** Vloeiende heuvelrug door de punten, dicht tot de onderkant. */
  function heuvel(p, vul) {
    var d = "M" + p[0][0] + " " + p[0][1];
    for (var i = 1; i < p.length - 1; i++) d += " Q" + p[i][0] + " " + p[i][1] + " " + n((p[i][0] + p[i + 1][0]) / 2) + " " + n((p[i][1] + p[i + 1][1]) / 2);
    d += " L" + p[p.length - 1][0] + " " + p[p.length - 1][1] + " L800 600 L0 600 Z";
    return '<path d="' + d + '" fill="' + vul + '"/>';
  }
  function sterren(aantal, zaad, totY, kleur) {
    var r = rng(zaad), s = "";
    for (var i = 0; i < aantal; i++) {
      var x = n(r() * 800), y = n(r() * totY), g = r(), o = n(0.35 + r() * 0.6), tw = r() > 0.6 ? ' class="hb-tw" style="animation-delay:' + n(r() * 5) + 's"' : "";
      if (g > 0.94) { var a = n(4 + r() * 4); s += '<path' + tw + ' d="M' + x + " " + (y - a) + "Q" + x + " " + y + " " + (x + a) + " " + y + "Q" + x + " " + y + " " + x + " " + (y + a) + "Q" + x + " " + y + " " + (x - a) + " " + y + "Q" + x + " " + y + " " + x + " " + (y - a) + 'Z" fill="' + kleur + '" opacity="' + o + '"/>'; }
      else s += '<circle' + tw + ' cx="' + x + '" cy="' + y + '" r="' + n(0.6 + g * 1.5) + '" fill="' + kleur + '" opacity="' + o + '"/>';
    }
    return s;
  }
  function cipres(x, y, h, vul) { return '<path d="M' + x + " " + y + "C" + n(x - h * 0.17) + " " + n(y - h * 0.3) + " " + n(x - h * 0.09) + " " + n(y - h * 0.82) + " " + x + " " + (y - h) + "C" + n(x + h * 0.09) + " " + n(y - h * 0.82) + " " + n(x + h * 0.17) + " " + n(y - h * 0.3) + " " + x + " " + y + 'Z" fill="' + vul + '"/>'; }
  function boompje(x, y, s, stam, blad) { return '<rect x="' + n(x - s * 0.06) + '" y="' + n(y - s * 0.5) + '" width="' + n(s * 0.12) + '" height="' + n(s * 0.5) + '" fill="' + stam + '"/><circle cx="' + x + '" cy="' + n(y - s * 0.72) + '" r="' + n(s * 0.34) + '" fill="' + blad + '"/><circle cx="' + n(x - s * 0.26) + '" cy="' + n(y - s * 0.56) + '" r="' + n(s * 0.24) + '" fill="' + blad + '"/><circle cx="' + n(x + s * 0.27) + '" cy="' + n(y - s * 0.58) + '" r="' + n(s * 0.25) + '" fill="' + blad + '"/>'; }

  /** Stadje op de heuvel: twee rijen huizen met platte daken, koepels en een poort; ramen met warm licht. */
  function stad(x, y, s, k) {
    var r = rng(7), uit = "";
    function blok(b, vul, rij) {
      var bx = x + b[0] * s, w = b[1] * s, h = b[2] * s, top = y - h, o = '<rect x="' + n(bx) + '" y="' + n(top) + '" width="' + n(w) + '" height="' + n(h + 14 * s) + '" fill="' + vul + '"/>';
      if (b[3] === "koepel") o += '<path d="M' + n(bx + w * 0.12) + " " + n(top) + "A" + n(w * 0.38) + " " + n(w * 0.38) + " 0 0 1 " + n(bx + w * 0.88) + " " + n(top) + 'Z" fill="' + vul + '"/>';
      if (b[3] === "toren") o += '<rect x="' + n(bx + w * 0.2) + '" y="' + n(top - 12 * s) + '" width="' + n(w * 0.6) + '" height="' + n(12 * s) + '" fill="' + vul + '"/><path d="M' + n(bx + w * 0.2) + " " + n(top - 12 * s) + "A" + n(w * 0.3) + " " + n(w * 0.3) + " 0 0 1 " + n(bx + w * 0.8) + " " + n(top - 12 * s) + 'Z" fill="' + vul + '"/>';
      if (b[3] === "poort") o += '<path d="M' + n(bx + w * 0.34) + " " + n(y + 2) + "V" + n(y - h * 0.5) + "A" + n(w * 0.16) + " " + n(w * 0.16) + " 0 0 1 " + n(bx + w * 0.66) + " " + n(y - h * 0.5) + "V" + n(y + 2) + 'Z" fill="' + k.licht + '"/>';
      else if (k.licht) for (var i = 0, m = 1 + Math.floor(r() * (rij ? 2 : 3)); i < m; i++) if (r() > 0.25) o += '<rect x="' + n(bx + w * (0.18 + r() * 0.56)) + '" y="' + n(top + h * (0.18 + r() * 0.45)) + '" width="' + n(3.4 * s) + '" height="' + n(5.4 * s) + '" rx="' + n(1.4 * s) + '" fill="' + k.licht + '" opacity="' + n(0.7 + r() * 0.3) + '"/>';
      return o;
    }
    [[-98, 34, 36], [-66, 30, 54, "koepel"], [-34, 42, 44], [10, 26, 62, "toren"], [38, 44, 40], [84, 30, 50, "koepel"], [116, 26, 30]].forEach(function (b) { uit += blok(b, k.achter, 0); });
    [[-116, 44, 24], [-74, 38, 32], [-38, 52, 30, "poort"], [16, 40, 34], [58, 48, 24], [106, 34, 28]].forEach(function (b) { uit += blok(b, k.voor, 1); });
    return uit;
  }
  /** Weg die van de voorgrond naar een punt in de verte slingert. */
  function weg(gx, gy, bx, breed, id) {
    var h = breed / 2;
    return '<path d="M' + (gx - 4) + " " + gy + "C" + (gx - 96) + " " + (gy + 58) + " " + (gx + 104) + " " + (gy + 104) + " " + (bx - h) + " 600L" + (bx + h) + " 600C" + (gx + 214) + " " + (gy + 118) + " " + (gx - 6) + " " + (gy + 60) + " " + (gx + 4) + " " + gy + 'Z" fill="url(#' + id + ')"/>';
  }
  function ster(cx, cy, r, kleur) {
    var d = "";
    for (var i = 0; i < 8; i++) { var a = (i * Math.PI) / 4, lang = i % 2 ? r * 0.5 : r, b = a + Math.PI / 8; d += (i ? "L" : "M") + n(cx + Math.sin(a) * lang) + " " + n(cy - Math.cos(a) * lang) + "L" + n(cx + Math.sin(b) * r * 0.16) + " " + n(cy - Math.cos(b) * r * 0.16); }
    return '<path d="' + d + 'Z" fill="' + kleur + '"/>';
  }
  function wolk(x, y, s, vul, o) { return '<g fill="' + vul + '" opacity="' + o + '"><ellipse cx="' + x + '" cy="' + y + '" rx="' + n(60 * s) + '" ry="' + n(16 * s) + '"/><circle cx="' + n(x - 24 * s) + '" cy="' + n(y - 12 * s) + '" r="' + n(20 * s) + '"/><circle cx="' + n(x + 6 * s) + '" cy="' + n(y - 22 * s) + '" r="' + n(27 * s) + '"/><circle cx="' + n(x + 34 * s) + '" cy="' + n(y - 9 * s) + '" r="' + n(17 * s) + '"/></g>'; }
  function vogels(l, kleur) { return l.map(function (v) { var s = v[2]; return '<path d="M' + n(v[0] - 9 * s) + " " + n(v[1] - 3 * s) + "Q" + n(v[0] - 4 * s) + " " + n(v[1] - 7 * s) + " " + v[0] + " " + v[1] + "Q" + n(v[0] + 4 * s) + " " + n(v[1] - 7 * s) + " " + n(v[0] + 9 * s) + " " + n(v[1] - 3 * s) + '" fill="none" stroke="' + kleur + '" stroke-width="' + n(1.8 * s) + '" stroke-linecap="round"/>'; }).join(""); }
  function bloemen(aantal, zaad, y0, kleuren) {
    var r = rng(zaad), s = "";
    for (var i = 0; i < aantal; i++) { var x = n(r() * 800), y = n(y0 + r() * (596 - y0)), g = n(1.6 + ((y - y0) / (600 - y0)) * 2.6); s += '<circle cx="' + x + '" cy="' + y + '" r="' + g + '" fill="' + kleuren[Math.floor(r() * kleuren.length)] + '" opacity="' + n(0.75 + r() * 0.25) + '"/>'; }
    return s;
  }
  function stralen(cx, cy, r, aantal, kleur, o, van, tot) {
    var s = "", stap = (tot - van) / aantal;
    for (var i = 0; i < aantal; i++) { var a = van + i * stap, b = a + stap * 0.42; s += '<path d="M' + cx + " " + cy + "L" + n(cx + Math.cos(a) * r) + " " + n(cy + Math.sin(a) * r) + "L" + n(cx + Math.cos(b) * r) + " " + n(cy + Math.sin(b) * r) + 'Z" fill="' + kleur + '" opacity="' + o + '"/>'; }
    return s;
  }

  // ---------- avond en nacht: advent, kerst, lijdenstijd, goede vrijdag ----------
  var NACHT = {
    advent: { lucht: [[0, "#0e0b26"], [0.4, "#221748"], [0.72, "#4a2b66"], [0.9, "#8d4f70"], [1, "#e09a62"]], ver: "#3a2a5c", mid: "#291d48", voor: "#17112c", stadA: "#41305f", stadV: "#2a1e47", gloed: "#ffc978" },
    kerst: { lucht: [[0, "#070c26"], [0.45, "#13205a"], [0.8, "#2c4283"], [1, "#7d86b8"]], ver: "#24356e", mid: "#182654", voor: "#0d1634", stadA: "#2b3c78", stadV: "#1b2a5c", gloed: "#ffe7a6" },
    lijdenstijd: { lucht: [[0, "#1c1a2c"], [0.45, "#383049"], [0.8, "#6a5670"], [1, "#b98f86"]], ver: "#4a4159", mid: "#352e44", voor: "#1f1b2b", stadA: "#5a4f69", stadV: "#3d3550", gloed: "#f0c08a" },
    vrijdag: { lucht: [[0, "#0b0a10"], [0.5, "#1c1820"], [0.82, "#3a2428"], [1, "#7c3b34"]], ver: "#241f28", mid: "#18151c", voor: "#0c0b10", gloed: "#d8704e" },
  };
  function nacht(o) {
    var k = NACHT[o.kleur], d = [lg("hbL", k.lucht), lg("hbW", [[0, "#fff1c4", 0.95], [0.5, "#f1cf8e", 0.9], [1, "#c9a56c", 0.85]]), lg("hbM", [[0, "#ffffff", 0], [0.4, "#ffffff", 0.14], [1, "#ffffff", 0]])], s = "";
    s += '<rect width="800" height="600" fill="url(#hbL)"/>';
    s += sterren(o.kleur === "vrijdag" ? 26 : 90, 11, 330, "#fff8e2");
    var g1 = gloed("hbG", o.gx, o.gy, o.gr, k.gloed, o.gs); d.push(g1[0]); s += g1[1];
    if (o.maan) {
      var m = gloed("hbMg", o.maan[0], o.maan[1], 120, "#ffe9b0", 0.32); d.push(m[0]);
      d.push('<mask id="hbMm"><rect width="800" height="600" fill="#000"/><circle cx="' + o.maan[0] + '" cy="' + o.maan[1] + '" r="44" fill="#fff"/><circle cx="' + (o.maan[0] + 22) + '" cy="' + (o.maan[1] - 12) + '" r="40" fill="#000"/></mask>');
      s += m[1] + '<circle cx="' + o.maan[0] + '" cy="' + o.maan[1] + '" r="44" fill="#ffe7ad" mask="url(#hbMm)"/>';
    }
    if (o.ster) {
      var sg = gloed("hbSg", o.ster[0], o.ster[1], 150, "#fff3c8", 0.5); d.push(sg[0]);
      d.push('<linearGradient id="hbB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c8" stop-opacity="0.5"/><stop offset="1" stop-color="#fff3c8" stop-opacity="0"/></linearGradient>');
      s += sg[1] + '<path d="M' + (o.ster[0] - 5) + " " + o.ster[1] + "L" + (o.ster[0] - 70) + " " + o.straalTot + "L" + (o.ster[0] + 70) + " " + o.straalTot + "L" + (o.ster[0] + 5) + " " + o.ster[1] + 'Z" fill="url(#hbB)"/>' + ster(o.ster[0], o.ster[1], 34, "#fff6d6");
    }
    s += heuvel([[0, 372], [120, 340], [300, 368], [470, 330], [640, 352], [800, 326]], k.ver);
    s += '<rect y="296" width="800" height="130" fill="url(#hbM)"/>';
    if (o.stad) s += stad(o.stad[0], o.stad[1], o.stad[2], { achter: k.stadA, voor: k.stadV, licht: "#ffd98c" });
    s += heuvel([[0, 418], [150, 392], [330, 404], [520, 372], [690, 396], [800, 380]], k.mid);
    if (o.kruisen) {
      s += heuvel([[250, 420], [330, 372], [400, 350], [470, 372], [560, 420]], k.voor);
      [[352, 0.8], [400, 1], [448, 0.8]].forEach(function (c) { var h = 78 * c[1], y = c[1] === 1 ? 352 : 366; s += '<path d="M' + (c[0] - 3) + " " + (y + 4) + "V" + n(y - h) + "h6V" + (y + 4) + "ZM" + n(c[0] - 17 * c[1]) + " " + n(y - h * 0.72) + "h" + n(34 * c[1]) + "v6h-" + n(34 * c[1]) + 'Z" fill="' + k.voor + '"/>'; });
    }
    if (o.bomen) o.bomen.forEach(function (b) { s += cipres(b[0], b[1], b[2], k.voor); });
    if (o.stal) {
      var x = o.stal[0], y = o.stal[1], sl = gloed("hbSt", x, y - 34, 150, "#ffd98c", 0.75); d.push(sl[0]); s += sl[1];
      s += '<path d="M' + (x - 62) + " " + y + "V" + (y - 58) + "H" + (x + 62) + "V" + y + 'Z" fill="#ffdf9c"/>';
      s += '<path d="M' + (x - 84) + " " + (y - 54) + "L" + x + " " + (y - 104) + "L" + (x + 84) + " " + (y - 54) + "L" + (x + 76) + " " + (y - 46) + "L" + x + " " + (y - 90) + "L" + (x - 76) + " " + (y - 46) + 'Z" fill="#2b1c14"/>';
      s += '<path d="M' + (x - 66) + " " + (y + 4) + "V" + (y - 56) + "h9V" + (y + 4) + "ZM" + (x + 57) + " " + (y + 4) + "V" + (y - 56) + "h9V" + (y + 4) + 'Z" fill="#2b1c14"/>';
      s += '<path d="M' + (x - 20) + " " + (y - 20) + "h40l-6 14h-28ZM" + (x - 15) + " " + (y - 6) + "l-6 8M" + (x + 15) + " " + (y - 6) + 'l6 8" fill="#6b4526" stroke="#6b4526" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="' + x + '" cy="' + (y - 23) + '" rx="13" ry="5" fill="#fff8e4"/>';
    }
    s += heuvel(o.voorgrond || [[0, 548], [180, 520], [400, 540], [620, 512], [800, 532]], k.voor);
    if (o.weg) s += weg(o.weg[0], o.weg[1], o.weg[2], 230, "hbW");
    return [d, s];
  }

  // ---------- dag: pasen, hemelvaart, pinksteren, de gewone tijd, eeuwigheidszondag ----------
  var DAG = {
    pasen: { lucht: [[0, "#5d9bd0"], [0.5, "#a9d1ea"], [0.8, "#fbe2b0"], [1, "#ffd27a"]], ver: "#9cc48a", mid: "#6fa863", voor: "#3f7f49", zon: "#fff2c0" },
    hemelvaart: { lucht: [[0, "#3f7fc6"], [0.6, "#8fc1ea"], [1, "#dff0fa"]], ver: "#a5cf9a", mid: "#74b06c", voor: "#43874f", zon: "#fff6d2" },
    pinksteren: { lucht: [[0, "#b3402e"], [0.4, "#e2763c"], [0.75, "#f6b25c"], [1, "#ffe2a6"]], ver: "#c98a5c", mid: "#a5603f", voor: "#6e3626", zon: "#fff0c0" },
    winter: { lucht: [[0, "#5f86b4"], [0.55, "#b9cfe2"], [0.85, "#f3e3d2"], [1, "#fbd9b0"]], ver: "#dbe6ee", mid: "#c3d3df", voor: "#9fb5c6", zon: "#fff6dc" },
    gewoon: { lucht: [[0, "#4f97d3"], [0.6, "#a6d3ee"], [1, "#e6f4f8"]], ver: "#a9d39b", mid: "#77b46b", voor: "#44894e", zon: "#fff4c4" },
    eeuwigheid: { lucht: [[0, "#2a2a5e"], [0.4, "#7a4f7e"], [0.75, "#e08a62"], [1, "#ffd98c"]], ver: "#8a7a62", mid: "#5f6a4a", voor: "#32452f", zon: "#fff0c0" },
  };
  function dag(o) {
    var k = DAG[o.kleur], d = [lg("hbL", k.lucht), lg("hbW", [[0, "#fdf3d8", 1], [1, "#e6cf9c", 1]]), lg("hbM", [[0, "#ffffff", 0], [0.4, "#ffffff", 0.32], [1, "#ffffff", 0]])], s = "";
    s += '<rect width="800" height="600" fill="url(#hbL)"/>';
    if (o.avond) s += sterren(30, 5, 190, "#fff8e2");
    var z = gloed("hbG", o.zon[0], o.zon[1], o.zon[2] * 4.2, k.zon, 0.8); d.push(z[0]); s += z[1];
    if (o.stralen) s += stralen(o.zon[0], o.zon[1], 620, o.stralen[0], k.zon, o.stralen[1], o.stralen[2], o.stralen[3]);
    s += '<circle cx="' + o.zon[0] + '" cy="' + o.zon[1] + '" r="' + o.zon[2] + '" fill="' + k.zon + '"/>';
    if (o.wolken) o.wolken.forEach(function (w) { s += wolk(w[0], w[1], w[2], "#ffffff", w[3] || 0.92); });
    if (o.duif) {
      var x = o.duif[0], y = o.duif[1], dg = gloed("hbD", x, y + 6, 170, "#fff7d8", 0.9); d.push(dg[0]);
      s += dg[1] + '<g transform="translate(' + x + " " + y + ') scale(1.25)" fill="#fffdf6"><path d="M-5 6C-30 -14 -60 -12 -86 -34C-70 -2 -42 20 -7 22Z"/><path d="M5 6C30 -14 60 -12 86 -34C70 -2 42 20 7 22Z"/><path d="M-11 0L-7 -34L0 -24L7 -34L11 0Z"/><path d="M0 -8C11 -6 13 14 0 36C-13 14 -11 -6 0 -8Z"/><circle cx="0" cy="38" r="8.5"/><path d="M-2.6 45L0 52L2.6 45Z" fill="#e2a03a"/></g>';
    }
    if (o.vogels) s += vogels(o.vogels, o.avond ? "#3a2f4e" : "#35506a");
    s += heuvel([[0, 380], [140, 350], [320, 374], [480, 338], [650, 360], [800, 336]], k.ver);
    s += '<rect y="300" width="800" height="120" fill="url(#hbM)"/>';
    if (o.stad) s += stad(o.stad[0], o.stad[1], o.stad[2], { achter: "#e9c9a0", voor: "#d3a877", licht: "#7a3d22" });
    if (o.kerk) {
      var cx = o.kerk[0], cy = o.kerk[1], muur = o.avond ? "#e9d3b4" : "#fbf6ea", dak = o.avond ? "#4a3550" : "#8a4a3c", raam = o.avond ? "#ffd98c" : "#5b7fa6";
      s += '<rect x="' + (cx - 44) + '" y="' + (cy - 38) + '" width="74" height="42" fill="' + muur + '"/><path d="M' + (cx - 50) + " " + (cy - 38) + "L" + (cx - 7) + " " + (cy - 66) + "L" + (cx + 36) + " " + (cy - 38) + 'Z" fill="' + dak + '"/>';
      s += '<rect x="' + (cx + 22) + '" y="' + (cy - 78) + '" width="26" height="82" fill="' + muur + '"/><path d="M' + (cx + 18) + " " + (cy - 78) + "L" + (cx + 35) + " " + (cy - 122) + "L" + (cx + 52) + " " + (cy - 78) + 'Z" fill="' + dak + '"/>';
      s += '<path d="M' + (cx - 14) + " " + (cy + 4) + "v-18a7 7 0 0 1 14 0v18Z" + "M" + (cx - 36) + " " + (cy - 10) + "v-12a5 5 0 0 1 10 0v12ZM" + (cx + 30) + " " + (cy - 46) + 'v-12a5 5 0 0 1 10 0v12Z" fill="' + raam + '"/>';
    }
    s += heuvel([[0, 428], [170, 398], [340, 414], [520, 380], [700, 402], [800, 388]], k.mid);
    if (o.graf) {
      var gx = o.graf[0], gy = o.graf[1], lgf = gloed("hbGr", gx, gy - 30, 120, "#fff6d2", 0.95); d.push(lgf[0]);
      s += '<path d="M' + (gx - 120) + " " + (gy + 6) + "C" + (gx - 112) + " " + (gy - 70) + " " + (gx - 50) + " " + (gy - 112) + " " + (gx + 8) + " " + (gy - 108) + "C" + (gx + 78) + " " + (gy - 104) + " " + (gx + 124) + " " + (gy - 56) + " " + (gx + 132) + " " + (gy + 6) + 'Z" fill="#b8a68a"/>';
      s += '<path d="M' + (gx - 96) + " " + (gy + 6) + "C" + (gx - 86) + " " + (gy - 50) + " " + (gx - 46) + " " + (gy - 88) + " " + (gx + 6) + " " + (gy - 90) + "C" + (gx - 30) + " " + (gy - 64) + " " + (gx - 52) + " " + (gy - 30) + " " + (gx - 56) + " " + (gy + 6) + 'Z" fill="#cdbd9f" opacity="0.7"/>';
      s += '<path d="M' + (gx - 30) + " " + (gy + 6) + "V" + (gy - 34) + "A30 30 0 0 1 " + (gx + 30) + " " + (gy - 34) + "V" + (gy + 6) + 'Z" fill="#3a2e28"/>' + lgf[1];
      s += '<path d="M' + (gx - 22) + " " + (gy + 6) + "V" + (gy - 32) + "A22 22 0 0 1 " + (gx + 22) + " " + (gy - 32) + "V" + (gy + 6) + 'Z" fill="#fff3c6" opacity="0.9"/>';
      s += '<circle cx="' + (gx + 76) + '" cy="' + (gy - 26) + '" r="34" fill="#d8c9ab"/><circle cx="' + (gx + 70) + '" cy="' + (gy - 32) + '" r="24" fill="#e6d9be" opacity="0.6"/>';
    }
    s += heuvel(o.voorgrond || [[0, 548], [180, 520], [400, 540], [620, 514], [800, 534]], k.voor);
    if (o.weg) s += weg(o.weg[0], o.weg[1], o.weg[2], 230, "hbW");
    if (o.kaal) { var t = o.kaal, tk = "#4a3b34"; s += '<path d="M' + (t[0] - 9) + " " + t[1] + "C" + (t[0] - 5) + " " + (t[1] - 50) + " " + (t[0] - 6) + " " + (t[1] - 100) + " " + (t[0] - 3) + " " + (t[1] - 150) + "h7C" + (t[0] + 7) + " " + (t[1] - 100) + " " + (t[0] + 7) + " " + (t[1] - 50) + " " + (t[0] + 11) + " " + t[1] + 'Z" fill="' + tk + '"/><g fill="none" stroke="' + tk + '" stroke-linecap="round">' + [[0, -150, -6, -232, 6], [0, -130, -62, -196, 5], [0, -124, 60, -190, 5], [-30, -164, -52, -222, 3], [-34, -168, -84, -186, 3], [32, -158, 50, -220, 3], [34, -160, 86, -178, 3], [-3, -196, -30, -240, 2.5], [-3, -200, 22, -246, 2.5], [0, -100, -44, -130, 3.5], [0, -96, 42, -124, 3.5]].map(function (q) { return '<path d="M' + (t[0] + q[0]) + " " + (t[1] + q[1]) + "Q" + n(t[0] + (q[0] + q[2]) / 2) + " " + n(t[1] + (q[1] + q[3]) / 2 + 8) + " " + (t[0] + q[2]) + " " + (t[1] + q[3]) + '" stroke-width="' + q[4] + '"/>'; }).join("") + "</g>"; }
    if (o.boom) { var b = o.boom, st = o.avond ? "#2a2018" : "#6b4a2c", bl = o.avond ? "#263a26" : "#2f6f3d", bl2 = o.avond ? "#33492f" : "#4c9150"; s += '<path d="M' + (b[0] - 9) + " " + b[1] + "C" + (b[0] - 5) + " " + (b[1] - 50) + " " + (b[0] - 7) + " " + (b[1] - 90) + " " + (b[0] - 3) + " " + (b[1] - 130) + "h8C" + (b[0] + 8) + " " + (b[1] - 90) + " " + (b[0] + 7) + " " + (b[1] - 50) + " " + (b[0] + 11) + " " + b[1] + 'Z" fill="' + st + '"/>'; [[0, -190, 62], [-58, -150, 50], [56, -152, 52], [-24, -120, 44], [30, -118, 44]].forEach(function (c) { s += '<circle cx="' + (b[0] + c[0]) + '" cy="' + (b[1] + c[1]) + '" r="' + c[2] + '" fill="' + bl + '"/>'; }); [[-18, -206, 34], [-66, -164, 26], [38, -170, 30]].forEach(function (c) { s += '<circle cx="' + (b[0] + c[0]) + '" cy="' + (b[1] + c[1]) + '" r="' + c[2] + '" fill="' + bl2 + '" opacity="0.75"/>'; }); }
    if (o.bloemen) s += bloemen(o.bloemen, 21, 520, ["#fff7e0", "#ffd75e", "#f6a6c0", "#ffffff"]);
    return [d, s];
  }

  var teller = 0;
  function heldbeeld(sleutel, week) {
    var nr = ++teller, w = Math.max(1, Math.min(4, week || 1)), r;
    if (sleutel === "advent") r = nacht({ kleur: "advent", maan: [170, 128], gx: 560, gy: 352, gr: 250 + w * 22, gs: 0.5 + w * 0.09, stad: [540, 372, 1.55], weg: [520, 378, 470], bomen: [[352, 404, 86], [322, 408, 56], [742, 398, 74]] });
    else if (sleutel === "kerst") r = nacht({ kleur: "kerst", ster: [470, 118], straalTot: 392, gx: 470, gy: 380, gr: 230, gs: 0.45, stal: [470, 452], stad: [150, 372, 0.6], bomen: [[640, 400, 72], [668, 404, 48]], voorgrond: [[0, 500], [200, 470], [470, 448], [700, 470], [800, 462]] });
    else if (sleutel === "lijdenstijd") r = nacht({ kleur: "lijdenstijd", maan: [640, 120], gx: 300, gy: 356, gr: 220, gs: 0.4, stad: [300, 372, 1.5], weg: [282, 378, 500], bomen: [[492, 404, 82], [104, 404, 60]] });
    else if (sleutel === "goede-vrijdag") r = nacht({ kleur: "vrijdag", gx: 400, gy: 400, gr: 330, gs: 0.5, kruisen: true });
    else if (sleutel === "pasen") r = dag({ kleur: "pasen", zon: [300, 372, 58], stralen: [16, 0.16, Math.PI, Math.PI * 2], graf: [560, 440], weg: [540, 446, 430], bloemen: 46, vogels: [[150, 150, 1.2], [205, 122, 0.9], [640, 110, 1]], wolken: [[650, 190, 0.8, 0.7]] });
    else if (sleutel === "hemelvaart") r = dag({ kleur: "hemelvaart", zon: [400, 96, 46], stralen: [14, 0.2, 0.12 * Math.PI, 0.88 * Math.PI], wolken: [[170, 210, 1.3], [610, 170, 1.5], [420, 268, 0.9, 0.8], [730, 290, 0.8, 0.75]], weg: [400, 400, 400], bloemen: 30, vogels: [[250, 120, 1], [300, 96, 0.8]] });
    else if (sleutel === "pinksteren") r = dag({ kleur: "pinksteren", zon: [400, 150, 1], duif: [400, 150], stralen: [18, 0.14, 0.05 * Math.PI, 0.95 * Math.PI], stad: [400, 388, 1.5] });
    else if (sleutel === "eeuwigheid") r = dag({ kleur: "eeuwigheid", avond: true, zon: [540, 352, 46], stralen: [14, 0.1, Math.PI, Math.PI * 2], kerk: [300, 398], weg: [300, 404, 470], boom: [690, 520], vogels: [[420, 150, 1], [470, 128, 0.8]] });
    else if (sleutel === "winter") r = dag({ kleur: "winter", zon: [600, 300, 40], wolken: [[190, 170, 1.2, 0.85], [520, 140, 0.9, 0.7]], kerk: [430, 384], weg: [430, 390, 400], kaal: [160, 532], vogels: [[330, 130, 1], [372, 110, 0.8]] });
    else r = dag({ kleur: "gewoon", zon: [640, 110, 44], wolken: [[200, 150, 1.2], [470, 210, 0.8, 0.8]], kerk: [470, 384], weg: [470, 390, 420], boom: [150, 530], bloemen: 34, vogels: [[330, 120, 1], [380, 98, 0.8], [560, 170, 0.7]] });
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice"><defs>' + r[0].join("") + "</defs><style>.hb-tw{animation:hbtw 4.5s ease-in-out infinite}@keyframes hbtw{50%{opacity:.25}}@media (prefers-reduced-motion:reduce){.hb-tw{animation:none}}</style>" + r[1] + "</svg>").replace(/hb([A-Z][a-z]?)(?=["\)])/g, "hb" + nr + "$1");
  }
  GM.heldbeeld = heldbeeld;
})();
