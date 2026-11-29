/* Bijbelreis – Reis met ons mee: kleine PDF-maker (A4, één JPEG per pagina). Geen bibliotheek, geen netwerk.
   Een PDF met een JPEG als beeld (DCTDecode) over de hele pagina; het beeld wordt in de browser gemaakt (canvas). */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});

  function bytesVan(t) { var b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i) & 255; return b; }

  /** jpegs: array van { bytes: Uint8Array, breedte, hoogte }. Geeft een Blob (application/pdf). */
  function maakPdf(jpegs, titel) {
    var W = 595.28, H = 841.89; // A4 in punten
    var delen = [], offsets = [], lengte = 0;
    function schrijf(x) { var b = typeof x === "string" ? bytesVan(x) : x; delen.push(b); lengte += b.length; }
    function obj(n, inhoud) { offsets[n] = lengte; schrijf(n + " 0 obj\n"); inhoud(); schrijf("\nendobj\n"); }
    schrijf("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    var n = jpegs.length, kids = [];
    for (var i = 0; i < n; i++) kids.push(3 + i * 3 + " 0 R");
    obj(1, function () { schrijf("<< /Type /Catalog /Pages 2 0 R >>"); });
    obj(2, function () { schrijf("<< /Type /Pages /Count " + n + " /Kids [" + kids.join(" ") + "] >>"); });
    jpegs.forEach(function (j, i) {
      var p = 3 + i * 3, c = p + 1, im = p + 2;
      // beeld passend in A4 met marge 0 (de tekening heeft zelf een rand)
      var s = Math.min(W / j.breedte, H / j.hoogte), bw = j.breedte * s, bh = j.hoogte * s, x = (W - bw) / 2, y = (H - bh) / 2;
      var stroom = "q " + bw.toFixed(2) + " 0 0 " + bh.toFixed(2) + " " + x.toFixed(2) + " " + y.toFixed(2) + " cm /Im" + i + " Do Q";
      obj(p, function () { schrijf("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + H + "] /Resources << /XObject << /Im" + i + " " + im + " 0 R >> >> /Contents " + c + " 0 R >>"); });
      obj(c, function () { schrijf("<< /Length " + stroom.length + " >>\nstream\n" + stroom + "\nendstream"); });
      obj(im, function () { schrijf("<< /Type /XObject /Subtype /Image /Width " + j.breedte + " /Height " + j.hoogte + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + j.bytes.length + " >>\nstream\n"); schrijf(j.bytes); schrijf("\nendstream"); });
    });
    var info = 3 + n * 3;
    obj(info, function () { schrijf("<< /Title (" + String(titel || "Kleurplaat").replace(/[()\\]/g, "") + ") /Producer (Bijbelreis) >>"); });
    var xref = lengte, totaal = info + 1;
    var x = "xref\n0 " + totaal + "\n0000000000 65535 f \n";
    for (var k = 1; k < totaal; k++) x += String(offsets[k]).padStart(10, "0") + " 00000 n \n";
    schrijf(x + "trailer\n<< /Size " + totaal + " /Root 1 0 R /Info " + info + " 0 R >>\nstartxref\n" + xref + "\n%%EOF");
    return new Blob(delen, { type: "application/pdf" });
  }

  /** SVG-tekst → canvas (wit papier) → JPEG-bytes. */
  function svgNaarJpeg(svgTekst, breedte, hoogte, kwaliteit) {
    return new Promise(function (ok, fout) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement("canvas");
        c.width = breedte; c.height = hoogte;
        var x = c.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, breedte, hoogte);
        x.drawImage(img, 0, 0, breedte, hoogte);
        canvasNaarJpeg(c, kwaliteit).then(ok, fout);
      };
      img.onerror = function () { fout(new Error("Tekening laden mislukt")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgTekst);
    });
  }
  function canvasNaarJpeg(c, kwaliteit) {
    return new Promise(function (ok, fout) {
      c.toBlob(function (b) {
        if (!b) return fout(new Error("Omzetten mislukt"));
        b.arrayBuffer().then(function (ab) { ok({ bytes: new Uint8Array(ab), breedte: c.width, hoogte: c.height, blob: b }); }, fout);
      }, "image/jpeg", kwaliteit || 0.92);
    });
  }

  function bewaar(blob, naam) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = naam; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  GM.pdf = { maak: maakPdf, svgNaarJpeg: svgNaarJpeg, canvasNaarJpeg: canvasNaarJpeg, bewaar: bewaar };
})();
