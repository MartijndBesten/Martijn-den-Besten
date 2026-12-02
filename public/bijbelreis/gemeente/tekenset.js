/* Bijbelreis – Reis met ons mee: de tekenset.
   Eén bibliotheek met eigen lijntekeningen (SVG), gebruikt voor de verhaalplaten (in kleur), de kleurplaten (alleen
   zwarte lijnen, geen grijs), de ontdekplaat en de puzzel. Geen AI en geen netwerk nodig: altijd beschikbaar en gratis.
   Bewust geen afbeeldingen van God, de Heere Jezus of engelen, en geen gezichten (personen van achteren gezien).
   Elk motief tekent in een vak van 100 × 100 (grondmotieven staan met hun voet op y = 100). */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});

  function ster(cx, cy, R, r, n) {
    var p = [];
    for (var i = 0; i < n * 2; i++) {
      var a = (Math.PI / n) * i - Math.PI / 2, rr = i % 2 ? r : R;
      p.push((cx + rr * Math.cos(a)).toFixed(1) + " " + (cy + rr * Math.sin(a)).toFixed(1));
    }
    return "M" + p.join(" L") + " Z";
  }
  function stralen(cx, cy, r1, r2, n, van, tot) {
    var s = "";
    for (var i = 0; i < n; i++) {
      var a = ((van + ((tot - van) * i) / Math.max(1, n - 1)) * Math.PI) / 180;
      s += "M" + (cx + r1 * Math.cos(a)).toFixed(1) + " " + (cy + r1 * Math.sin(a)).toFixed(1) + " L" + (cx + r2 * Math.cos(a)).toFixed(1) + " " + (cy + r2 * Math.sin(a)).toFixed(1) + " ";
    }
    return s;
  }
  function vlam(cx, ty) { return "M" + cx + " " + (ty - 13) + " Q" + (cx + 6) + " " + (ty - 4) + " " + cx + " " + ty + " Q" + (cx - 6) + " " + (ty - 4) + " " + cx + " " + (ty - 13) + " Z"; }
  var P = function (d, k) { return '<path d="' + d + '" class="' + (k || "v-wit") + '"/>'; };
  var L = function (d) { return '<path d="' + d + '" class="lijn"/>'; };
  // Stralen en kleine sterretjes in de lucht: in kleur licht van tint (op de avondlucht), op een kleurplaat zwart.
  var S = function (d) { return '<path d="' + d + '" class="straal"/>'; };
  var G = function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="gloed"/>'; };
  var C = function (x, y, r, k) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + (k || "v-wit") + '"/>'; };
  var R = function (x, y, w, h, k, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" class="' + (k || "v-wit") + '"/>'; };
  var E = function (x, y, rx, ry, k) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" class="' + (k || "v-wit") + '"/>'; };
  var WOLK = "M20 70 Q8 70 9 59 Q10 48 24 48 Q26 34 42 34 Q52 22 66 32 Q82 30 84 46 Q96 48 94 60 Q93 70 82 70 Z";

  // Laag: lucht (boven), groot (midden op de grond), klein (voorgrond), achter (rond de horizon).
  var M = {
    ster: { laag: "lucht", t: function () { return G(50, 50, 34) + S(stralen(50, 50, 30, 46, 8, 0, 315)) + P(ster(50, 50, 26, 11, 5), "v-licht"); } },
    licht: { laag: "lucht", t: function () { return G(50, 50, 40) + S(stralen(50, 50, 24, 48, 12, 0, 330)) + P(ster(50, 50, 20, 9, 8), "v-licht") + C(50, 50, 6, "v-licht"); } },
    sterren: { laag: "lucht", t: function () { return P(ster(30, 34, 15, 6.5, 5), "v-licht") + P(ster(72, 26, 10, 4.5, 5), "v-licht") + P(ster(64, 70, 12, 5, 5), "v-licht") + S("M18 70 L18 78 M14 74 L22 74 M88 52 L88 58 M85 55 L91 55 M44 86 L44 92 M41 89 L47 89"); } },
    maan: { laag: "lucht", t: function () { return P("M60 10 A40 40 0 1 0 90 72 A31 31 0 1 1 60 10 Z", "v-licht") + S("M86 22 L86 28 M83 25 L89 25"); } },
    zon: { laag: "lucht", t: function () { return S(stralen(50, 70, 26, 42, 9, 180, 360)) + P("M28 70 A22 22 0 0 1 72 70 Z", "v-licht") + L("M4 70 L96 70"); } },
    wolken: { laag: "lucht", t: function () { return P(WOLK, "v-wit") + '<g transform="translate(-30 30) scale(.55)">' + P(WOLK, "v-wit") + "</g>"; } },
    regenboog: {
      laag: "achter",
      t: function () {
        var k = ["v-rood", "v-licht", "v-groen", "v-water"], s = "";
        [48, 40, 32, 24].forEach(function (Rr, i) { var r = Rr - 8; s += P("M" + (50 - Rr) + " 92 A" + Rr + " " + Rr + " 0 0 1 " + (50 + Rr) + " 92 L" + (50 + r) + " 92 A" + r + " " + r + " 0 0 0 " + (50 - r) + " 92 Z", k[i]); });
        return s + '<g transform="translate(-6 66) scale(.32)">' + P(WOLK) + '</g><g transform="translate(74 66) scale(.32)">' + P(WOLK) + "</g>";
      },
    },
    duif: { laag: "lucht", t: function () { return P("M18 56 Q34 40 56 46 Q70 36 80 39 Q75 44 73 48 Q79 53 76 58 Q60 67 40 65 Q27 65 18 56 Z") + P("M44 48 Q54 20 84 16 Q71 32 66 47 Z") + L("M80 41 L96 49") + P("M88 45 Q91 38 95 42 Q92 47 88 45 Z", "v-groen") + P("M92 50 Q97 46 99 51 Q95 54 92 50 Z", "v-groen") + C(72, 43, 1.4, "v-inkt"); } },
    vogels: { laag: "lucht", t: function () { return S("M10 40 Q16 32 22 40 Q28 32 34 40 M52 24 Q57 18 62 24 Q67 18 72 24 M60 58 Q64 53 68 58 Q72 53 76 58"); } },
    ark: { laag: "groot", t: function () { return P("M24 44 L50 28 L76 44 Z", "v-rood") + R(28, 44, 44, 20, "v-hout") + R(35, 50, 9, 7, "v-licht") + R(56, 50, 9, 7, "v-licht") + P("M6 62 L94 62 L83 82 Q50 88 17 82 Z", "v-hout") + L("M12 70 L88 70 M15 76 L85 76") + P("M0 90 Q8 84 16 90 T32 90 T48 90 T64 90 T80 90 T96 90 L100 90 L100 100 L0 100 Z", "v-water"); } },
    kerk: { laag: "groot", t: function () { return R(34, 54, 54, 46, "v-steen") + P("M30 56 L61 30 L92 56 Z", "v-rood") + R(12, 34, 22, 66, "v-steen") + P("M9 35 L23 6 L37 35 Z", "v-rood") + L("M23 6 L23 0 M20 2 L26 2") + P("M54 100 L54 82 Q61 72 68 82 L68 100 Z", "v-hout") + C(61, 64, 5.5, "v-licht") + P("M18 60 L18 50 Q23 43 28 50 L28 60 Z", "v-licht") + C(23, 41, 4) + L("M23 41 L23 38.5 M23 41 L25 42") + R(40, 84, 8, 10, "v-licht") + R(74, 84, 8, 10, "v-licht"); } },
    huis: { laag: "groot", t: function () { return R(62, 28, 9, 18, "v-steen") + R(20, 54, 60, 46, "v-steen") + P("M13 56 L50 24 L87 56 Z", "v-rood") + R(43, 72, 14, 28, "v-hout") + R(26, 62, 12, 12, "v-licht") + R(62, 62, 12, 12, "v-licht") + L("M32 62 L32 74 M26 68 L38 68 M68 62 L68 74 M62 68 L74 68"); } },
    boom: { laag: "groot", t: function () { return P("M44 100 Q47 80 46 62 L54 62 Q53 80 57 100 Z", "v-hout") + P("M50 8 Q66 6 70 20 Q87 22 85 39 Q94 52 81 61 Q72 71 58 65 Q50 73 40 65 Q25 71 19 58 Q7 50 15 37 Q13 21 30 21 Q34 7 50 8 Z", "v-groen") + L("M36 40 Q42 36 46 40 M56 30 Q62 26 66 31 M58 50 Q64 46 68 50"); } },
    bloemen: {
      laag: "klein",
      t: function () {
        function bl(x, s, k) {
          var r = "";
          for (var i = 0; i < 6; i++) { var a = (i * 60 * Math.PI) / 180; r += C((x + 10 * s * Math.cos(a)).toFixed(1), (44 + 10 * s * Math.sin(a)).toFixed(1), 7 * s, k); }
          return L("M" + x + " 100 Q" + (x - 2) + " 78 " + x + " " + (44 + 10 * s)) + P("M" + x + " 84 Q" + (x - 14) + " 76 " + (x - 18) + " 84 Q" + (x - 10) + " 92 " + x + " 84 Z", "v-groen") + r + C(x, 44, 6 * s, "v-licht");
        }
        return bl(30, 1, "v-rood") + '<g transform="translate(0 14)">' + bl(72, 0.8, "v-water") + "</g>";
      },
    },
    familie: {
      laag: "klein",
      t: function () {
        // Van achteren gezien: hoofd met haar, schouders, kleding in verschillende kleuren; handen verbonden.
        function f(x, top, kop, kleed, lang) {
          var sch = kop * 1.7, voet = 100;
          return P("M" + (x - sch) + " " + (top + kop * 2.6) + " Q" + (x - sch) + " " + (top + kop * 2) + " " + x + " " + (top + kop * 2) + " Q" + (x + sch) + " " + (top + kop * 2) + " " + (x + sch) + " " + (top + kop * 2.6) + " L" + (x + sch + (lang ? kop * 0.6 : 0)) + " " + voet + " L" + (x - sch - (lang ? kop * 0.6 : 0)) + " " + voet + " Z", kleed) +
            C(x, top + kop, kop, "v-haar") + (lang ? P("M" + (x - kop) + " " + (top + kop) + " Q" + (x - kop * 1.2) + " " + (top + kop * 2.8) + " " + (x - kop * 0.2) + " " + (top + kop * 2.6) + " L" + (x + kop * 0.2) + " " + (top + kop * 2.6) + " Q" + (x + kop * 1.2) + " " + (top + kop * 2.8) + " " + (x + kop) + " " + (top + kop) + " Z", "v-haar") : "");
        }
        return L("M27 72 Q34 76 39 73 M53 76 Q58 80 62 79 M71 82 Q76 84 81 83") + f(17, 38, 6.4, "v-kleed", false) + f(45, 42, 6, "v-kleed2", true) + f(67, 61, 5, "v-kleed3", false) + f(87, 65, 4.6, "v-kleed4", true);
      },
    },
    stad: { laag: "groot", t: function () { return G(50, 52, 30) + S(stralen(50, 46, 14, 40, 9, 200, 340)) + P("M24 60 L24 46 L32 38 L40 46 L40 60 Z", "v-steen") + P("M60 60 L60 44 L68 36 L76 44 L76 60 Z", "v-steen") + P("M6 60 L6 54 L12 54 L12 58 L18 58 L18 54 L24 54 L24 58 L30 58 L30 54 L36 54 L36 58 L42 58 L42 54 L48 54 L48 58 L54 58 L54 54 L60 54 L60 58 L66 58 L66 54 L72 54 L72 58 L78 58 L78 54 L84 54 L84 58 L90 58 L90 54 L94 54 L94 100 L6 100 Z", "v-licht") + P("M41 100 L41 80 Q50 66 59 80 L59 100 Z", "v-wit") + R(14, 70, 8, 10, "v-wit", 3) + R(78, 70, 8, 10, "v-wit", 3) + L("M6 66 L94 66"); } },
    kaarsen: {
      laag: "klein",
      t: function (o) {
        var aan = Math.max(0, Math.min(4, (o && o.kaarsen) || 1)), s = P("M6 84 A44 13 0 1 0 94 84 A44 13 0 1 0 6 84 Z M20 84 A30 6 0 1 1 80 84 A30 6 0 1 1 20 84 Z", "v-groen");
        var xs = [24, 42, 58, 76], top = [52, 46, 46, 52];
        xs.forEach(function (x, i) { s += R(x - 5, top[i], 10, 86 - top[i], "v-kaars", 2); if (i < aan) s += P(vlam(x, top[i] - 2), "v-licht"); else s += L("M" + x + " " + top[i] + " L" + x + " " + (top[i] - 4)); });
        return s + L("M12 88 Q16 82 22 88 M32 94 Q36 88 42 94 M58 94 Q62 88 68 94 M78 88 Q82 82 88 88");
      },
    },
    lantaarn: { laag: "klein", t: function () { return G(50, 46, 30) + S(stralen(50, 46, 22, 32, 8, 0, 315)) + C(50, 12, 5) + P("M34 28 L50 18 L66 28 Z", "v-hout") + R(37, 28, 26, 40, "v-hout", 2) + R(42, 33, 16, 30, "v-licht", 2) + P(vlam(50, 56), "v-wit") + R(32, 68, 36, 7, "v-hout", 2); } },
    weg: { laag: "achter", t: function () { return P("M10 100 C30 80 62 70 46 50 C38 40 50 32 48 26 L52 26 C56 32 54 42 60 50 C82 66 72 84 70 100 Z", "v-zand") + L("M34 90 L38 88 M58 74 L62 73 M50 58 L52 57"); } },
    zaad: { laag: "klein", t: function () { return P("M6 100 Q50 74 94 100 Z", "v-aarde") + L("M50 88 Q50 72 52 58") + P("M52 66 Q36 52 24 60 Q38 76 52 66 Z", "v-groen") + P("M52 62 Q66 42 82 48 Q72 66 52 62 Z", "v-groen") + E(30, 94, 3, 2) + E(70, 95, 3, 2); } },
    aarde: { laag: "groot", t: function () { return C(50, 52, 40, "v-water") + P("M28 30 Q40 20 50 30 Q52 42 40 46 Q28 48 24 38 Z", "v-groen") + P("M56 52 Q72 44 80 56 Q76 72 62 76 Q52 66 56 52 Z", "v-groen") + P("M22 58 Q32 56 34 66 Q30 74 22 70 Z", "v-groen") + '<ellipse cx="50" cy="52" rx="18" ry="40" class="lijn"/>' + L("M10 52 L90 52"); } },
    bijbel: { laag: "klein", t: function () { return P("M4 84 Q28 78 50 90 Q72 78 96 84 L96 90 Q72 84 50 96 Q28 84 4 90 Z", "v-rood") + P("M50 40 Q30 30 8 37 L8 84 Q30 78 50 88 Z") + P("M50 40 Q70 30 92 37 L92 84 Q70 78 50 88 Z") + L("M16 48 Q30 44 42 50 M16 58 Q30 54 42 60 M16 68 Q30 64 42 70 M58 50 Q70 44 84 48 M58 60 Q70 54 84 58 M58 70 Q70 64 84 68"); } },
    golven: { laag: "achter", t: function () { return P("M0 70 Q8 64 16 70 T32 70 T48 70 T64 70 T80 70 T96 70 L100 70 L100 100 L0 100 Z", "v-water") + L("M6 82 Q12 78 18 82 T30 82 M50 88 Q56 84 62 88 T74 88"); } },
    schapen: { laag: "klein", t: function () { return L("M40 68 L40 86 M48 70 L48 88 M62 70 L62 88 M70 68 L70 86") + P("M28 50 Q26 38 38 38 Q44 30 54 34 Q64 28 72 36 Q84 36 82 48 Q88 58 78 64 Q72 72 60 68 Q50 74 40 68 Q28 70 26 60 Q20 54 28 50 Z") + E(84, 46, 9, 7, "v-huid") + E(80, 40, 4, 2.5, "v-huid"); } },
    kroon: { laag: "lucht", t: function () { return P("M18 70 L14 34 L32 52 L50 26 L68 52 L86 34 L82 70 Z", "v-licht") + R(16, 70, 68, 12, "v-licht", 2) + C(14, 32, 4, "v-rood") + C(50, 24, 4, "v-water") + C(86, 32, 4, "v-rood") + C(32, 76, 3) + C(50, 76, 3) + C(68, 76, 3); } },
    weegschaal: { laag: "klein", t: function () { return L("M50 20 L50 88 M18 30 L82 30 M18 30 L8 58 M18 30 L28 58 M82 30 L72 58 M82 30 L92 58") + C(50, 18, 4, "v-licht") + P("M4 58 Q18 72 32 58 Z", "v-licht") + P("M68 58 Q82 72 96 58 Z", "v-licht") + P("M34 94 L66 94 L60 86 L40 86 Z", "v-hout"); } },
    kribbe: { laag: "klein", t: function () { return L("M24 80 L14 98 M76 80 L86 98 M32 80 L40 98 M68 80 L60 98") + P("M14 56 L86 56 L76 80 L24 80 Z", "v-hout") + L("M22 56 L18 46 M30 56 L30 44 M40 56 L44 45 M52 56 L50 43 M62 56 L66 45 M72 56 L74 46 M80 56 L86 48") + L("M20 66 L80 66"); } },
    kompas: { laag: "groot", t: function () { return C(50, 54, 38, "v-wit") + C(50, 54, 31, "v-steen") + P("M50 26 L57 54 L50 82 L43 54 Z", "v-wit") + P("M50 26 L57 54 L43 54 Z", "v-rood") + C(50, 54, 4, "v-licht") + L("M50 12 L50 16 M88 54 L84 54 M12 54 L16 54 M50 96 L50 92"); } },
    zandloper: { laag: "klein", t: function () { return R(26, 10, 48, 86, "dek") + R(24, 8, 52, 9, "v-hout", 3) + R(24, 91, 52, 9, "v-hout", 3) + L("M30 17 L30 91 M70 17 L70 91") + P("M33 17 L67 17 Q66 40 52 52 L52 56 Q66 68 67 91 L33 91 Q34 68 48 56 L48 52 Q34 40 33 17 Z", "v-wit") + P("M40 34 L60 34 Q58 44 50 50 Q42 44 40 34 Z", "v-zand") + P("M36 91 Q38 76 50 72 Q62 76 64 91 Z", "v-zand") + L("M50 56 L50 72"); } },
    boekrol: { laag: "klein", t: function () { return R(14, 22, 72, 62, "dek") + R(22, 26, 56, 54, "v-zand") + C(22, 30, 8, "v-hout") + C(78, 30, 8, "v-hout") + C(22, 76, 8, "v-hout") + C(78, 76, 8, "v-hout") + R(14, 28, 16, 50, "v-zand", 8) + R(70, 28, 16, 50, "v-zand", 8) + L("M36 40 Q50 37 64 40 M36 50 Q50 47 64 50 M36 60 Q50 57 64 60") + P("M80 84 L94 70 L97 73 L83 87 Z", "v-hout") + L("M80 84 L77 90"); } },
    tafel: { laag: "klein", t: function () { return R(8, 62, 84, 7, "v-hout", 2) + L("M16 69 L16 100 M84 69 L84 100") + P("M26 62 Q38 56 50 60 Q62 56 74 62 Z", "v-rood") + R(64, 40, 7, 18, "v-kaars", 1) + P(vlam(67.5, 38), "v-licht"); } },
  };

  // Woorden → motief. Alleen deze woorden kunnen in een kleurplaat (veilige invoer, geen vrije tekst naar een beeld).
  var WOORDEN = {
    licht: "licht", ster: "ster", sterren: "sterren", maan: "maan", zon: "zon", wolken: "wolken", wolk: "wolken", regenboog: "regenboog",
    duif: "duif", vogels: "vogels", vogel: "vogels", ark: "ark", noach: "ark", zondvloed: "ark", kerk: "kerk", huis: "huis", thuis: "huis",
    boom: "boom", bomen: "boom", bloem: "bloemen", bloemen: "bloemen", familie: "familie", gezin: "familie", stad: "stad", jeruzalem: "stad",
    "nieuwe aarde": "nieuwe aarde", "nieuwe hemel": "sterren", kaars: "kaarsen", kaarsen: "kaarsen", advent: "kaarsen", adventskrans: "kaarsen",
    hoop: "lantaarn", lamp: "lantaarn", lantaarn: "lantaarn", weg: "weg", pad: "weg", reis: "weg", zaad: "zaad", plant: "zaad", groei: "zaad",
    geduld: "zaad", aarde: "aarde", wereld: "aarde", bijbel: "bijbel", "gods woord": "bijbel", woord: "bijbel", zee: "golven", water: "golven",
    golven: "golven", schaap: "schapen", schapen: "schapen", herder: "schapen", kroon: "kroon", koning: "kroon", koninkrijk: "kroon",
    gerechtigheid: "weegschaal", weegschaal: "weegschaal", eerlijk: "weegschaal", eerlijkheid: "weegschaal", waarheid: "bijbel", kribbe: "kribbe", stal: "kribbe",
    tafel: "tafel", gebed: "tafel", kompas: "kompas", zandloper: "zandloper", tijd: "zandloper", brief: "boekrol", boekrol: "boekrol", rol: "boekrol", bergen: "bergen", berg: "bergen", heuvels: "heuvels", rivier: "rivier", tuin: "bloemen",
  };
  var ACHTERGROND = { "nieuwe aarde": 1, bergen: 1, heuvels: 1, rivier: 1 };

  // Eenvoudige, herhaalbare toevalsgenerator (zelfde keuze + variant = zelfde tekening).
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function plaats(naam, x, y, schaal, spiegel, o, id) {
    var m = M[naam];
    if (!m) return "";
    var tx = x - 50 * schaal, ty = y - 100 * schaal;
    var t = "translate(" + tx.toFixed(1) + " " + ty.toFixed(1) + ") scale(" + schaal.toFixed(3) + ")" + (spiegel ? " translate(100 0) scale(-1 1)" : "");
    return '<g transform="' + t + '"' + (id ? ' data-id="' + id + '" class="vindbaar" tabindex="0" role="button" aria-label="' + id + '"' : "") + ">" + m.t(o || {}) + "</g>";
  }

  /** Achtergrond: lucht, heuvels (en een beek bij ‘nieuwe aarde’). W×H is het vak van de tekening. */
  function achtergrond(W, H, r, soort, modus) {
    var hor = H * (soort.horizon || 0.64);
    var s = "", X0 = -20, X1 = W + 20, Y1 = H + 20; // vlakken lopen buiten beeld door: geen randlijnen op de kleurplaat
    if (modus === "kleur") {
      s += '<rect x="0" y="0" width="' + W + '" height="' + hor + '" class="v-lucht"/>';
      // een zachte sterrenhemel (alleen in kleur)
      for (var i = 0; i < 26; i++) { var sx = r() * W, sy = r() * hor * 0.82, sr = 0.8 + r() * 1.6; s += '<circle cx="' + sx.toFixed(0) + '" cy="' + sy.toFixed(0) + '" r="' + sr.toFixed(1) + '" class="sterretje"/>'; }
    }
    var a = hor - H * (0.04 + r() * 0.04), b = hor + H * 0.02;
    s += P("M" + X0 + " " + a.toFixed(0) + " Q" + (W * 0.25).toFixed(0) + " " + (a - H * 0.08).toFixed(0) + " " + (W * 0.5).toFixed(0) + " " + (a + H * 0.01).toFixed(0) + " T" + X1 + " " + (a - H * 0.02).toFixed(0) + " L" + X1 + " " + Y1 + " L" + X0 + " " + Y1 + " Z", "v-heuvel");
    s += P("M" + X0 + " " + b.toFixed(0) + " Q" + (W * 0.3).toFixed(0) + " " + (b - H * 0.05).toFixed(0) + " " + (W * 0.62).toFixed(0) + " " + (b + H * 0.02).toFixed(0) + " T" + X1 + " " + (b - H * 0.01).toFixed(0) + " L" + X1 + " " + Y1 + " L" + X0 + " " + Y1 + " Z", "v-gras");
    if (soort.bergen) s += P("M" + X0 + " " + (a + 4) + " L" + W * 0.18 + " " + (a - H * 0.18) + " L" + W * 0.32 + " " + (a - H * 0.06) + " L" + W * 0.46 + " " + (a - H * 0.22) + " L" + W * 0.62 + " " + (a + 4) + " Z", "v-steen");
    if (soort.rivier || soort["nieuwe aarde"]) s += P("M" + W * 0.56 + " " + (b + 6) + " C" + W * 0.5 + " " + (b + H * 0.1) + " " + W * 0.8 + " " + (b + H * 0.16) + " " + W * 0.66 + " " + Y1 + " L" + W * 0.86 + " " + Y1 + " C" + W * 0.96 + " " + (b + H * 0.16) + " " + W * 0.62 + " " + (b + H * 0.1) + " " + W * 0.6 + " " + (b + 6) + " Z", "v-water");
    return { svg: s, horizon: hor, grond: b };
  }

  /** Maak een tekening van gekozen woorden. modus: 'kleur' (verhaalplaat) of 'lijn' (kleurplaat). */
  function scene(opt) {
    opt = opt || {};
    var W = opt.breedte || 1000, H = opt.hoogte || 1000, modus = opt.modus || "kleur";
    var r = rng(hash((opt.woorden || []).join("|")) + (opt.variant || 0) * 7919);
    var motieven = [], soort = {}, bron = {};
    (opt.woorden || []).forEach(function (w) {
      var k = WOORDEN[String(w).toLowerCase().trim()];
      if (!k) return;
      if (ACHTERGROND[k]) soort[k] = 1;
      else if (motieven.indexOf(k) < 0) { motieven.push(k); bron[k] = String(w).toLowerCase().trim(); }
    });
    if (soort["nieuwe aarde"]) { if (motieven.indexOf("boom") < 0) motieven.push("boom"); if (motieven.indexOf("bloemen") < 0) motieven.push("bloemen"); }
    var lucht = motieven.filter(function (k) { return M[k].laag === "lucht"; });
    var groot = motieven.filter(function (k) { return M[k].laag === "groot"; });
    var klein = motieven.filter(function (k) { return M[k].laag === "klein"; });
    var achter = motieven.filter(function (k) { return M[k].laag === "achter"; });
    if (opt.horizon) soort.horizon = opt.horizon;
    var bg = achtergrond(W, H, r, soort, modus);
    var s = bg.svg;
    var u = Math.min(W / 1000, H / 760);
    // achter: regenboog boven de horizon, weg en golven op de grond
    achter.forEach(function (k) {
      if (k === "regenboog") s += plaats(k, W * (0.5 + (r() - 0.5) * 0.1), bg.horizon + 10 * u, 8.4 * u, false, opt, opt.ids && (bron[k] || k));
      else if (k === "weg") s += plaats(k, W * 0.5, H, 6.4 * u, r() > 0.5, opt, opt.ids && (bron[k] || k));
      else if (k === "golven") s += plaats(k, W * 0.5, H, 10 * u, false, opt, opt.ids && (bron[k] || k));
    });
    // lucht: tot drie plekken
    var luchtPlek = [[0.24, 0.3], [0.76, 0.24], [0.52, 0.16], [0.86, 0.44]];
    lucht.slice(0, 4).forEach(function (k, i) {
      var p = luchtPlek[(i + Math.floor(r() * 2)) % luchtPlek.length];
      var sc = (k === "sterren" || k === "licht" ? 2.9 : k === "wolken" ? 2.2 : 2.3) * u * (0.92 + r() * 0.16);
      s += plaats(k, W * p[0] + (r() - 0.5) * 40 * u, H * p[1] + 100 * sc / 2, sc, r() > 0.6, opt, opt.ids && (bron[k] || k));
    });
    // Geen groot motief gekozen: het eerste kleine motief komt groot in het midden.
    if (!groot.length && klein.length && !achter.length) { groot = [klein.shift()]; }
    // groot: één (of twee) in het midden
    groot.slice(0, 2).forEach(function (k, i, a) {
      var x = a.length === 1 ? W * (0.5 + (r() - 0.5) * 0.12) : W * (i ? 0.7 : 0.32);
      var sc = (a.length === 1 ? 4.6 : 3.4) * u * (k === "aarde" ? 0.9 : M[k].laag === "klein" ? 0.85 : 1) * (opt.verte ? 0.5 : 1);
      s += plaats(k, x, k === "aarde" ? bg.horizon + 40 * u : opt.verte ? bg.horizon + 6 * u : bg.grond + 120 * u, sc, r() > 0.5 && k !== "kerk" && k !== "bijbel", opt, opt.ids && (bron[k] || k));
    });
    // klein: voorgrond links en rechts
    var kleinPlek = [[0.2, 0.96], [0.8, 0.95], [0.5, 0.98], [0.36, 0.9]];
    klein.slice(0, 4).forEach(function (k, i) {
      var p = kleinPlek[i];
      var sc = (k === "familie" ? 2.9 : k === "kaarsen" || k === "tafel" ? 2.5 : 2.2) * u * (0.92 + r() * 0.14);
      s += plaats(k, W * p[0], H * p[1], sc, r() > 0.5 && k !== "bijbel", opt, opt.ids && (bron[k] || k));
    });
    if (!motieven.length && !Object.keys(soort).length) s += plaats("weg", W * 0.5, H, 6.4 * u, false, opt);
    return s;
  }

  /** Volledige SVG met de juiste stijl. modus 'lijn': alleen zwart op wit, dikke lijnen. */
  function svg(binnen, W, H, modus, extra) {
    var lijn = modus === "lijn";
    // Stijl binnen de SVG, maar beperkt tot deze tekening (een <style> in inline-SVG geldt anders voor de hele pagina).
    var id = "ts" + (++teller);
    var q = function (sel) { return sel.split(",").map(function (x) { return "#" + id + " " + x.trim(); }).join(","); };
    var stijl = lijn
      ? q("path,circle,rect,ellipse") + "{fill:#fff;stroke:#111;stroke-width:3.4;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}" + q(".lijn") + "{fill:none}" + q(".v-inkt") + "{fill:#111}" + q(".v-lucht") + "{fill:#fff;stroke:none}" + q(".straal") + "{fill:none}" + q(".gloed") + "{display:none}" + q(".sterretje") + "{display:none}" + q(".dek") + "{fill:#fff;stroke:none}"
      : q("path,circle,rect,ellipse") + "{stroke:var(--teken-inkt,#2a2540);stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}" + q(".lijn") + "{fill:none}" + q(".straal") + "{fill:none;stroke:var(--teken-straal,#f3dc9a)}" + q(".gloed") + "{fill:var(--teken-licht,#e9c46a);opacity:.22;stroke:none}" + q(".sterretje") + "{fill:#fff6d8;opacity:.75;stroke:none}" +
        q(".v-wit") + "{fill:#fffaf0}" + q(".v-licht") + "{fill:var(--teken-licht,#e9c46a)}" + q(".v-rood") + "{fill:#b5523b}" + q(".v-groen") + "{fill:#7d9a5b}" + q(".v-water") + "{fill:#7fa7b5}" +
        q(".v-hout") + "{fill:#a87a4f}" + q(".v-steen") + "{fill:#e6dccb}" + q(".v-zand") + "{fill:#ead7ad}" + q(".v-aarde") + "{fill:#8c6a4a}" + q(".v-huid") + "{fill:#e8c7a6}" +
        q(".v-kleed") + "{fill:#4e5d8c}" + q(".v-kleed2") + "{fill:#9b4f5e}" + q(".v-kleed3") + "{fill:#7d9a5b}" + q(".v-kleed4") + "{fill:#d29a3a}" + q(".v-haar") + "{fill:#5a4030}" +
        q(".v-kaars") + "{fill:#efe6f5}" + q(".v-inkt") + "{fill:#2a2540}" + q(".v-lucht") + "{fill:var(--teken-lucht,#1f2650);stroke:none}" + q(".v-heuvel") + "{fill:var(--teken-heuvel,#3d4a6b)}" + q(".v-gras") + "{fill:var(--teken-gras,#56684f)}" + q(".dek") + "{display:none}";
    return '<svg xmlns="http://www.w3.org/2000/svg" id="' + id + '" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '"' + (extra || "") + "><style>" + stijl + "</style>" + binnen + "</svg>";
  }
  var teller = 0;

  /** Verhaalplaat bij een beeldsleutel uit de inhoud. */
  var PLATEN = {
    sterren: ["sterren", "maan", "heuvels"], zondvloed: ["ark", "wolken", "zee"], regenboog: ["regenboog", "ark", "duif"], stad: ["stad", "licht"],
    kaars: ["kaarsen", "sterren"], weg: ["weg", "licht", "heuvels"], zaad: ["zaad", "zon"], aarde: ["aarde", "sterren"], kerk: ["kerk", "familie", "sterren"],
    familie: ["huis", "familie", "lantaarn", "maan"], boek: ["bijbel", "tafel", "maan"], tuin: ["nieuwe aarde", "zon", "vogels"], advent: ["kaarsen", "sterren", "maan", "kerk"],
    schaal: ["weegschaal", "huis", "zon"], kroon: ["kroon", "stad"],
  };

  function plaat(sleutel, opt) {
    var w = PLATEN[sleutel] || PLATEN.sterren;
    opt = opt || {};
    var W = opt.breedte || 800, H = opt.hoogte || 600;
    return svg(scene({ woorden: w, breedte: W, hoogte: H, modus: opt.modus || "kleur", variant: opt.variant || 0, kaarsen: opt.kaarsen, ids: opt.ids }), W, H, opt.modus || "kleur", ' role="img" aria-label="' + (opt.label || "Illustratie") + '"');
  }

  GM.teken = {
    scene: scene,
    svg: svg,
    plaat: plaat,
    motief: function (naam, modus) { return svg(plaats(naam, 50, 100, 1, false, {}), 100, 100, modus || "kleur"); },
    woorden: Object.keys(WOORDEN).sort(),
    kent: function (w) { return !!WOORDEN[String(w).toLowerCase().trim()]; },
    motiefVan: function (w) { var k = WOORDEN[String(w).toLowerCase().trim()]; return M[k] ? k : ACHTERGROND[k] ? "boom" : "ster"; },
    PLATEN: PLATEN,
  };
})();
