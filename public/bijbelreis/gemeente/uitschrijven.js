/* Bijbelreis – Reis met ons mee: een opname uitschrijven (alleen in het beheer).
   Audio → 16 kHz mono → stukken van één minuut (WAV) → de server schrijft elk stuk uit (Workers AI, whisper).

   - Een lange opname gaat niet in één keer het geheugen in. Een preek van 45 minuten is uitgepakt bijna een gigabyte:
     daar loopt een telefoon of lichte laptop op vast. Een MP3 bestaat uit losse blokjes en is op elke plek te knippen;
     die gaat daarom in delen van 2 MB door de omzetter. Andere bestanden (M4A, WAV, een opname van de microfoon) gaan
     in één keer, zoals voorheen. Kan de browser een deel niet lezen, dan valt hij terug op het hele bestand.
   - Een minuut die mislukt, wordt vanzelf nog twee keer geprobeerd. Lukt het dan nog niet (of is het dagbudget op), dan
     blijft alles wat klaar is bewaard en gaat `ga()` later verder waar het stopte: nooit opnieuw vanaf het begin.

   - Alleen een deel uitschrijven (de preek uit een opname van de hele dienst): geef `van` en `tot` in seconden en
     `duur` (de lengte van de hele opname). Bij een MP3 in delen wordt de plek in het bestand uit de tijd berekend
     (een paar seconden marge; precies genoeg voor een begin en einde die met de hand zijn gekozen).

   Gebruik:  var taak = GM.uitschrijven(bestand, { stuur: function (wavBase64, seconden) { return belofteMetTekst; },
                                                  voortgang: function (stand) { … }, van: 1260, tot: 3540, duur: 4980 });
             taak.ga().then(function (stand) { stand.teksten … }, function (fout) { taak.teksten … ; later: taak.ga() });
*/
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  var SR = 16000, STUK = 60 * SR, DEEL = 2 * 1024 * 1024;

  function wav(pcm, sr) {
    var buf = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(buf);
    function s(o, t) { for (var i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); }
    s(0, "RIFF"); v.setUint32(4, 36 + pcm.length * 2, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, pcm.length * 2, true);
    for (var i = 0; i < pcm.length; i++) { var x = Math.max(-1, Math.min(1, pcm[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
    var b = new Uint8Array(buf), str = "";
    for (var j = 0; j < b.length; j += 0x8000) str += String.fromCharCode.apply(null, b.subarray(j, j + 0x8000));
    return btoa(str);
  }
  GM.wav = wav;

  GM.uitschrijven = function (file, opt) {
    opt = opt || {};
    var Ctx = window.AudioContext || window.webkitAudioContext;
    var kan = !!Ctx && !!window.OfflineAudioContext;
    var isMp3 = /\.mp3$/i.test(file.name || "") || /audio\/(mpeg|mp3)/i.test(file.type || "");
    var deelGrootte = opt.deel || DEEL;
    var taak = {
      kan: kan, teksten: [], minuten: 0, seconden: 0, inDelen: isMp3 && file.size > deelGrootte * 1.5 && typeof file.slice === "function", bezig: false, klaar: false,
      gelezen: 0, // bytes van het bestand die al zijn omgezet (alleen bij lezen in delen)
    };
    var ctx = null, rij = new Float32Array(0), pos = 0, einde = false, heel = false;
    // Een deel van de opname: van/tot in seconden. byteVan/byteTot: de plek in het bestand bij lezen in delen.
    var van = opt.van > 0 ? +opt.van : 0, tot = opt.tot > 0 && (!opt.duur || opt.tot < opt.duur - 0.5) ? +opt.tot : 0;
    var byteVan = 0, byteTot = file.size, plekBekend = !(van || tot);

    function meld() { if (opt.voortgang) opt.voortgang({ minuten: taak.minuten, deel: taak.inDelen && !heel ? Math.max(0, Math.min(1, (taak.gelezen - byteVan) / Math.max(1, byteTot - byteVan))) : einde ? (rij.length ? pos / rij.length : 1) : 0, wachtend: Math.max(0, rij.length - pos) / SR, inDelen: taak.inDelen && !heel }); }
    // Waar in het bestand begint en eindigt het gekozen deel? Een MP3 heeft een vaste hoeveelheid bytes per seconde
    // (na een eventuele ID3-kop met titel en hoesje); drie seconden marge aan beide kanten.
    function zoekPlek() {
      if (plekBekend) return Promise.resolve();
      plekBekend = true;
      if (!(opt.duur > 0)) { heel = true; return Promise.resolve(); } // zonder lengte geen plek: het hele bestand, daarna knippen
      return lees(file.slice(0, 10)).then(function (buf) {
        var b = new Uint8Array(buf), kop = b.length === 10 && b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33 ? 10 + ((b[6] & 127) << 21 | (b[7] & 127) << 14 | (b[8] & 127) << 7 | (b[9] & 127)) : 0;
        var perSec = (file.size - kop) / opt.duur;
        byteVan = van ? Math.max(0, Math.floor(kop + (van - 3) * perSec)) : 0;
        byteTot = tot ? Math.min(file.size, Math.ceil(kop + (tot + 3) * perSec)) : file.size;
        taak.gelezen = byteVan;
      });
    }
    function lees(blob) {
      if (blob.arrayBuffer) return blob.arrayBuffer();
      return new Promise(function (ok, mis) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { mis(r.error); }; r.readAsArrayBuffer(blob); });
    }
    function naarMono(buf) {
      if (!ctx) ctx = new Ctx();
      return new Promise(function (ok, mis) { var p = ctx.decodeAudioData(buf, ok, mis); if (p && p.then) p.then(ok, mis); })
        .then(function (audio) {
          var off = new window.OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * SR)), SR), bron = off.createBufferSource();
          bron.buffer = audio; bron.connect(off.destination); bron.start();
          return off.startRendering();
        })
        .then(function (mono) { return mono.getChannelData(0); });
    }
    function plak(a, b) { var c = new Float32Array(a.length + b.length); c.set(a, 0); c.set(b, a.length); return c; }
    function stuurMinuut(pcm, poging) {
      return Promise.resolve(opt.stuur(wav(pcm, SR), pcm.length / SR)).then(null, function (e) {
        // Dagbudget op, niet (meer) ingelogd of een stuk dat de server weigert: opnieuw proberen helpt niet.
        var vast = e && (e.status === 429 || e.status === 401 || e.status === 413 || e.status === 422);
        if (vast || poging >= 3) throw e;
        return new Promise(function (r) { setTimeout(r, (opt.wacht === undefined ? 2500 : opt.wacht) * poging); }).then(function () { return stuurMinuut(pcm, poging + 1); });
      });
    }
    // Alles wat klaarstaat in stukken van een minuut versturen; aan het eind ook het laatste restje (vanaf een halve seconde).
    function verwerk() {
      var over = rij.length - pos;
      if (over >= STUK || (einde && over > SR / 2)) {
        var deel = rij.subarray(pos, pos + Math.min(STUK, over));
        return stuurMinuut(deel, 1).then(function (t) { taak.teksten.push(String(t == null ? "" : t)); taak.minuten++; taak.seconden += deel.length / SR; pos += deel.length; meld(); return verwerk(); });
      }
      return Promise.resolve();
    }
    function heleBestand() {
      // Het hele bestand in één keer. Wat al verstuurd is (bij terugval vanuit lezen in delen), wordt overgeslagen.
      heel = true;
      return lees(file).then(naarMono).then(function (pcm) {
        var a = Math.min(pcm.length, Math.floor(van * SR)), b = tot ? Math.min(pcm.length, Math.ceil(tot * SR)) : pcm.length;
        rij = pcm.subarray(a, Math.max(a, b)); pos = Math.min(rij.length, taak.minuten * STUK); einde = true; meld(); return verwerk();
      });
    }
    function volgendDeel() {
      if (taak.gelezen >= byteTot) { einde = true; return verwerk(); }
      var totByte = Math.min(byteTot, taak.gelezen + deelGrootte);
      return lees(file.slice(taak.gelezen, totByte)).then(naarMono).then(
        function (pcm) { rij = plak(rij.subarray(pos), pcm); pos = 0; taak.gelezen = totByte; meld(); return verwerk().then(volgendDeel); },
        function () { return heleBestand(); }, // deze browser kan een los deel niet lezen
      );
    }
    taak.ga = function () {
      if (!kan) return Promise.reject(new Error("Deze browser kan geen audio omzetten."));
      if (taak.bezig) return Promise.reject(new Error("Het uitschrijven loopt al."));
      if (taak.klaar) return Promise.resolve(taak);
      taak.bezig = true;
      // Hervatten: eerst wat nog klaarstaat, daarna verder lezen.
      var stap = einde ? verwerk() : zoekPlek().then(function () { return taak.inDelen && !heel ? verwerk().then(volgendDeel) : heleBestand(); });
      return stap.then(
        function () { taak.bezig = false; taak.klaar = true; meld(); if (ctx && ctx.close) { try { ctx.close(); } catch (e) { /* al dicht */ } } return taak; },
        function (e) { taak.bezig = false; throw e; },
      );
    };
    return taak;
  };
})();
