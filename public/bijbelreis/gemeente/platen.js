/* Bijbelreis – Reis met ons mee: illustraties betrouwbaar laden (prentenboek).

   Een plaat komt nooit half in beeld. Ze wordt eerst helemaal opgehaald, gecontroleerd (alle bytes binnen, het einde
   van het bestand aanwezig) en gedecodeerd, en pas daarna getoond. Mislukt het, dan volgen vanzelf nieuwe pogingen;
   blijft het mislukken, dan krijgt de pagina een fout terug en toont zij een melding met een knop.

   Achtergrond (30-11-2026): een <img> die rechtstreeks van het netwerk laadt, tekent een JPEG van boven naar beneden.
   Op een trage verbinding stond dan alleen de bovenste strook in beeld, en na een afgebroken verbinding bleef die strook
   staan terwijl de browser de plaat als ‘geladen’ meldde (complete = true, naturalWidth = 1024). De bestanden op de
   server waren heel. Zie docs/gemeente/README.md §Illustraties.

   De snelle versies (WebP of JPEG, 768 en 1024 breed) komen van de server mee met de preek; het origineel is de
   terugval. Elk adres hoort bij één vast bestand en mag dus lang in de cache.
*/
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});

  var webpKan = null;
  /** Kan deze browser WebP tonen? (Belofte; één keer bepaald met een beeld van één punt.) */
  function kanWebp() {
    if (!webpKan) webpKan = new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { ok(im.width === 1); };
      im.onerror = function () { ok(false); };
      im.src = "data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA";
    });
    return webpKan;
  }

  /** Is dit een volledig beeldbestand (JPEG, WebP of PNG)? `lengte`: wat de server zei te sturen (0 = onbekend). */
  function heel(b, lengte) {
    var n = b.length;
    if (n < 200 || (lengte && lengte !== n)) return false;
    if (b[0] === 0xff && b[1] === 0xd8) return b[n - 2] === 0xff && b[n - 1] === 0xd9;
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) { var riff = ((b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0) + 8; return riff === n || riff + 1 === n; }
    if (b[0] === 0x89 && b[1] === 0x50) return b[n - 4] === 0xae && b[n - 3] === 0x42 && b[n - 2] === 0x60 && b[n - 1] === 0x82;
    return false;
  }

  /**
   * De adressen voor één illustratie, in volgorde van voorkeur: eerst de snelle versie die bij dit scherm past (WebP als
   * de browser dat toont, anders JPEG), als laatste het origineel.
   * `varianten`: [{ id, b (breedte), f ("webp" | "jpeg"), g (bytes) }]; `nodig`: gewenste breedte in beeldpunten;
   * `adres(pad)`: maakt van /kleurplaat/<id>.<ext> het volledige adres.
   */
  function bronnen(id, varianten, nodig, webp, adres) {
    var lijst = (varianten || []).filter(function (v) { return webp || v.f !== "webp"; });
    lijst.sort(function (x, y) { return x.b - y.b || (x.f === "webp" ? -1 : 1); });
    var keuze = null;
    for (var k = 0; k < lijst.length; k++) if (lijst[k].b >= nodig * 0.9) { keuze = lijst[k]; break; }
    if (!keuze && lijst.length) keuze = lijst[lijst.length - 1];
    var uit = [];
    if (keuze) uit.push({ url: adres("/kleurplaat/" + keuze.id + (keuze.f === "webp" ? ".webp" : ".jpg")), variant: keuze });
    uit.push({ url: adres("/kleurplaat/" + id + ".jpg"), variant: null });
    return uit;
  }

  /** Haalt een beeld helemaal op en controleert het. Geeft een Blob, of een fout (met .status bij een antwoord van de server). */
  function haal(url, wachtMs, voorrang, app) {
    var ctl = window.AbortController ? new AbortController() : null, klok = null;
    var teLang = new Promise(function (_ok, nee) { klok = setTimeout(function () { if (ctl) ctl.abort(); nee(new Error("te traag")); }, wachtMs); });
    var opties = { credentials: app ? "omit" : "same-origin" };
    if (ctl) opties.signal = ctl.signal;
    if (voorrang) opties.priority = "high";
    var werk = window.fetch(url, opties).then(function (r) {
      if (!r.ok) { var e = new Error("status " + r.status); e.status = r.status; throw e; }
      var lengte = r.headers.get("Content-Encoding") ? 0 : +r.headers.get("Content-Length") || 0;
      var type = (r.headers.get("Content-Type") || "image/jpeg").split(";")[0];
      return r.arrayBuffer().then(function (buf) {
        if (!heel(new Uint8Array(buf), lengte)) throw new Error("onvolledig");
        return new Blob([buf], { type: type });
      });
    });
    var klaar = function () { clearTimeout(klok); };
    return Promise.race([werk, teLang]).then(function (x) { klaar(); return x; }, function (e) { klaar(); throw e; });
  }

  /** Maakt van een volledig bestand een <img> die al gedecodeerd is: bij het tonen staat het hele beeld er meteen. */
  function decodeer(blob, alt) {
    var url = URL.createObjectURL(blob), im = new Image();
    im.alt = alt || ""; im.width = 1024; im.height = 768; im.decoding = "sync"; im.draggable = false;
    return new Promise(function (ok, nee) {
      var af = false;
      var goed = function () { if (af) return; af = true; ok({ img: im, url: url }); };
      var mis = function () { if (af) return; af = true; URL.revokeObjectURL(url); var e = new Error("niet te tonen"); e.beeld = true; nee(e); };
      // decode() kan op een telefoon met weinig geheugen weigeren terwijl het beeld goed is: ‘load’ is dan het bewijs.
      im.onload = function () { if (!(im.naturalWidth > 0)) return mis(); if (im.decode) im.decode().then(goed, goed); else goed(); };
      im.onerror = mis;
      im.src = url;
    });
  }

  var P = {
    pogingen: 4,
    pauzes: [0, 700, 1800, 4000], // wachttijd vóór poging 2, 3 en 4 (ms)
    wachttijd: 20000, // langste duur van één poging; elke volgende poging krijgt 10 s meer
  };
  function wacht(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }

  /**
   * Laadt één illustratie tot ze klaar is om te tonen: tot vier pogingen, met oplopende pauzes (de laatste met het
   * origineel). Toont de browser de snelle versie niet (oud toestel zonder WebP) of bestaat ze niet meer, dan volgt het
   * origineel meteen.
   * @param o.id        id van het origineel
   * @param o.varianten de snelle versies van dit origineel (mag leeg zijn)
   * @param o.alt       beschrijving van de plaat
   * @param o.nodig     gewenste breedte in beeldpunten
   * @param o.voorrang  deze plaat staat nu in beeld (of er wordt op gewacht)
   * @param o.gestopt   functie: true als het boek gesloten is (dan stoppen de pogingen)
   * @param o.adres     functie: pad → volledig adres
   * @param o.app       in de iOS-app (geen cookies meesturen)
   * @returns Promise<{ img, url }>: een gedecodeerde <img> en het blob-adres (vrijgeven met URL.revokeObjectURL)
   */
  function laad(o) {
    return kanWebp().then(function (webp) {
      var lijst = bronnen(o.id, o.varianten, o.nodig, webp, o.adres), poging = 0;
      function probeer(k) {
        if (o.gestopt && o.gestopt()) return Promise.reject(new Error("gestopt"));
        return haal(lijst[k].url, P.wachttijd + poging * 10000, o.voorrang, o.app).then(function (blob) { return decodeer(blob, o.alt); }).catch(function (e) {
          if (o.gestopt && o.gestopt()) throw e;
          if ((e.beeld || e.status === 404 || e.status === 415) && k + 1 < lijst.length) return probeer(k + 1);
          poging++;
          if (poging >= P.pogingen) throw e;
          // De laatste poging gaat naar het origineel (voor het geval de snelle versie zelf het probleem is).
          return wacht(P.pauzes[poging]).then(function () { return probeer(poging === P.pogingen - 1 && k + 1 < lijst.length ? k + 1 : k); });
        });
      }
      return probeer(0);
    });
  }

  GM.platen = { kanWebp: kanWebp, heel: heel, bronnen: bronnen, haal: haal, decodeer: decodeer, laad: laad, instellingen: P };
})();
