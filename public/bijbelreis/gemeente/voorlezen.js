/* Bijbelreis – Reis met ons mee: voorlezen.
   Leest uitsluitend aangeleverde verhaal- of leestekst voor, nooit de interface (geen knoppen, kopjes, labels of
   paginanummers). Gebruikt de stem van het apparaat zelf (Web Speech API): gratis, offline-vriendelijk en zonder dat er
   tekst naar een dienst gaat. Een Nederlandse neurale stem via Workers AI bestaat (november 2026) niet; zie
   docs/gemeente/README.md §Voorlezen.

   - Per zin een eigen uitspraak-eenheid: natuurlijke pauzes, en pauzeren/hervatten bij de juiste zin (de ingebouwde
     pause/resume is op Android en sommige Chrome-versies onbetrouwbaar).
   - Uitspraakregels: Bijbelverwijzingen (‘2 Petrus 3:13’ → ‘tweede Petrus, hoofdstuk drie, vers dertien’), HEERE,
     afkortingen, aanhalingstekens en streepjes.
   - Stopt bij het verlaten van de pagina, bij een nieuwe voorleesopdracht en als het venster verborgen raakt.
*/
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  var synth = window.speechSynthesis;
  var kan = !!synth && typeof window.SpeechSynthesisUtterance !== "undefined";

  // ---------- uitspraak ----------
  var GETAL = ["nul", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf", "dertien", "veertien", "vijftien", "zestien", "zeventien", "achttien", "negentien"];
  var TIENTAL = ["", "", "twintig", "dertig", "veertig", "vijftig", "zestig", "zeventig", "tachtig", "negentig"];
  function getal(n) {
    n = +n;
    if (!(n >= 0) || n > 199) return String(n);
    if (n < 20) return GETAL[n];
    if (n < 100) { var e = n % 10, t = TIENTAL[Math.floor(n / 10)]; return e ? GETAL[e] + (e === 2 || e === 3 ? "ën" : "en") + t : t; }
    return "honderd" + (n % 100 ? getal(n % 100) : "");
  }
  var RANG = { 1: "eerste", 2: "tweede", 3: "derde" };
  var BOEKEN = "Genesis|Exodus|Leviticus|Numeri|Deuteronomium|Jozua|Richteren|Ruth|Samuël|Koningen|Kronieken|Ezra|Nehemia|Esther|Job|Psalmen|Psalm|Spreuken|Prediker|Hooglied|Jesaja|Jeremia|Klaagliederen|Ezechiël|Daniël|Hosea|Joël|Amos|Obadja|Jona|Micha|Nahum|Habakuk|Sefanja|Haggai|Zacharia|Maleachi|Mattheüs|Matteüs|Markus|Lukas|Johannes|Handelingen|Romeinen|Korinthe|Galaten|Efeze|Filippenzen|Kolossenzen|Thessalonicenzen|Timotheüs|Titus|Filemon|Hebreeën|Jakobus|Petrus|Judas|Openbaring";
  var VERWIJZING = new RegExp("(?:\\b([123])\\s+)?\\b(" + BOEKEN + ")\\s+(\\d{1,3})(?::(\\d{1,3})(?:\\s*[-–]\\s*(\\d{1,3}))?)?(?:\\s*[-–]\\s*(\\d{1,3})(?![:\\d]))?", "g");
  // Woorden die de stem anders verkeerd uitspreekt of spelt.
  var WOORDEN = [
    [/\bHEERE\b/g, "Here"], [/\bHeere\b/g, "Here"], [/\bHEER\b/g, "Heer"], [/\bds\./gi, "dominee"], [/\bdr\./gi, "dokter"],
    [/\be\.a\./g, "en anderen"], [/\bo\.a\./g, "onder andere"], [/\bv\.\s?Chr\./g, "voor Christus"], [/\bn\.\s?Chr\./g, "na Christus"],
    [/\bHSV\b/g, "Herziene Statenvertaling"], [/\bAI\b/g, "kunstmatige intelligentie"], [/\bMattheüs\b/g, "Matteüs"],
    [/\bt\/m\b/g, "tot en met"], [/\bblz\./g, "bladzijde"], [/\bvs\.\s?(\d)/g, "vers $1"],
  ];
  function uitspraak(t) {
    t = String(t || "");
    t = t.replace(VERWIJZING, function (_m, nr, boek, h, v1, v2, htot) {
      var uit = (nr ? RANG[nr] + " " : "") + boek.replace("Mattheüs", "Matteüs");
      if (boek === "Psalm" || boek === "Psalmen") uit += " " + getal(h); else uit += ", hoofdstuk " + getal(h);
      if (htot) uit += " tot " + getal(htot);
      if (v1) uit += ", vers " + getal(v1) + (v2 ? " tot " + getal(v2) : "");
      return uit;
    });
    WOORDEN.forEach(function (w) { t = t.replace(w[0], w[1]); });
    return t
      .replace(/[‘’“”"«»]/g, "")                  // aanhalingstekens niet uitspreken
      .replace(/\s*[—–]\s*/g, ", ")              // gedachtestreepje: korte pauze
      .replace(/[*_#>`[\]{}|~^]/g, "")             // opmaaktekens
      .replace(/\(([^)]*)\)/g, ", $1, ")            // haakjes: als bijzin
      .replace(/\s*,\s*,/g, ",").replace(/\s+([,.!?;:])/g, "$1")
      .replace(/\s+/g, " ").trim();
  }
  function zinnen(t) {
    var z = String(t).match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [];
    return z.map(function (x) { return x.trim(); }).filter(function (x) { return /[a-zA-ZÀ-ÿ0-9]/.test(x); });
  }

  // ---------- stem ----------
  // Voorkeur: neurale/natuurlijke Nederlandse stemmen (Edge, Windows), dan de Nederlandse stemmen van Apple (iOS, macOS),
  // dan Google, dan elke nl-NL-stem, dan Vlaams. Op elk apparaat is de keuze anders; dit is de beste beschikbare.
  var VOORKEUR = [/fenna|colette|maarten/i, /claire|xander/i, /google.*(nederlands|dutch)/i, /ellen/i];
  var stem = null;
  function kiesStem() {
    if (!kan) return null;
    var alle = synth.getVoices() || [];
    var nl = alle.filter(function (v) { return /^nl[-_]NL/i.test(v.lang); });
    var be = alle.filter(function (v) { return /^nl/i.test(v.lang); });
    var lijst = nl.length ? nl : be;
    for (var i = 0; i < VOORKEUR.length; i++) {
      var hit = lijst.filter(function (v) { return VOORKEUR[i].test(v.name); });
      var beste = hit.filter(function (v) { return /natural|premium|enhanced|verbeterd|online/i.test(v.name); })[0] || hit[0];
      if (beste) return (stem = beste);
    }
    return (stem = lijst[0] || null);
  }
  if (kan) { kiesStem(); if ("onvoiceschanged" in synth) synth.addEventListener("voiceschanged", kiesStem); }

  // ---------- lezer ----------
  // Eén lezer tegelijk op de hele site: een nieuwe opdracht stopt de vorige (nooit overlappende audio).
  var huidig = null;
  function Lezer(delen, opties) {
    this.delen = (delen || []).map(function (d) { return zinnen(uitspraak(d)); });
    this.o = opties || {};
    this.deel = this.o.start || 0; this.zin = 0; this.staat = "stil"; this.gen = 0;
  }
  Lezer.prototype.spreek = function () {
    var self = this, gen = ++this.gen;
    if (this.deel >= this.delen.length) { this.staat = "klaar"; if (this.o.klaar) this.o.klaar(); return; }
    var lijst = this.delen[this.deel];
    if (this.zin >= lijst.length) {
      var volgend = this.deel + 1;
      // Overgang naar het volgende deel (bladzijde): korte stilte, dan verder.
      setTimeout(function () { if (gen !== self.gen || self.staat !== "leest") return; self.deel = volgend; self.zin = 0; if (self.deel < self.delen.length && self.o.deel) self.o.deel(self.deel); self.spreek(); }, this.o.tussen || 900);
      return;
    }
    var u = new SpeechSynthesisUtterance(lijst[this.zin]);
    u.lang = (stem && stem.lang) || "nl-NL";
    if (stem) u.voice = stem;
    u.rate = this.o.tempo || 0.9; u.pitch = 1; u.volume = 1;
    u.onend = function () { if (gen !== self.gen || self.staat !== "leest") return; self.zin++; setTimeout(function () { if (gen === self.gen && self.staat === "leest") self.spreek(); }, self.o.adem || 260); };
    u.onerror = function (e) { if (gen !== self.gen) return; if (e && (e.error === "interrupted" || e.error === "canceled")) return; self.staat = "stil"; if (self.o.klaar) self.o.klaar(e); };
    synth.speak(u);
  };
  Lezer.prototype.start = function () { stopAlles(); huidig = this; this.staat = "leest"; synth.cancel(); this.spreek(); if (this.o.staat) this.o.staat("leest"); };
  Lezer.prototype.pauze = function () { if (this.staat !== "leest") return; this.staat = "pauze"; this.gen++; synth.cancel(); if (this.o.staat) this.o.staat("pauze"); };
  Lezer.prototype.verder = function () { if (this.staat !== "pauze") return; huidig = this; this.staat = "leest"; synth.cancel(); this.spreek(); if (this.o.staat) this.o.staat("leest"); };
  Lezer.prototype.stop = function () { this.staat = "stil"; this.gen++; if (huidig === this) { synth.cancel(); huidig = null; } if (this.o.staat) this.o.staat("stil"); };
  Lezer.prototype.naar = function (deel) { this.deel = deel; this.zin = 0; if (this.staat === "leest") { this.gen++; synth.cancel(); this.spreek(); } };

  var spelers = [];
  function stopAlles() {
    if (huidig) huidig.stop(); else if (kan) synth.cancel();
    spelers.forEach(function (a) { try { a.pause(); } catch (e) { /* al weg */ } });
    spelers = [];
  }
  window.addEventListener("pagehide", stopAlles);
  if (kan) {
    document.addEventListener("visibilitychange", function () { if (document.hidden && huidig && huidig.staat === "leest") huidig.pauze(); });
  }

  GM.voorlees = {
    kan: kan,
    uitspraak: uitspraak,
    zinnen: zinnen,
    stem: function () { return stem; },
    lezer: function (delen, opties) { return kan ? new Lezer(delen, opties) : null; },
    stop: stopAlles,
    registreer: function (a) { if (spelers.indexOf(a) < 0) spelers.push(a); },
    // Binnen een tik aanroepen als het voorlezen pas later begint (bijvoorbeeld als de plaat geladen is): iOS laat de
    // stem alleen toe als de eerste uiting in een tik is gestart. Een lege, onhoorbare uiting is daarvoor genoeg.
    ontgrendel: function () { if (!kan) return; try { var u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "nl-NL"; synth.speak(u); } catch (e) { /* geen stem */ } },
  };
})();
