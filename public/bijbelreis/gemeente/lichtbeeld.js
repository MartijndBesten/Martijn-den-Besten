/* Bijbelreis – Reis met ons mee: de beeldreis ‘licht door de scheur’ (Derde Advent, 13-12-2026).
   Eén wereld waarin het licht stap voor stap doorbreekt: een donkere wereld onder een gesloten wolkendek, een eerste
   lichtspleet bij het gebed van Jesaja, de hemel die openscheurt, Bethlehem, het kruis en het lege graf, en de dag die
   aanbreekt. De zes beelden komen uit dezelfde tekenaar als de film voor WhatsApp (scripts/lichtbeeld/): procedurele
   wolken, een grillige scheur en lichtstralen die het land raken. Ze liggen op elkaar en vloeien in elkaar over; wat
   eerder verscheen, blijft. Vaste regels: geen afbeelding van God, de Heere Jezus of engelen; geen tekst in het beeld;
   rustige overgangen zonder knipperen, en geen beweging bij ‘minder beweging’. De adventskaarsen staan op de voorgrond.
   Gebruik: GM.lichtbeeld(inhoud.lichtbeeld, { jong, adventsweek, el, film }) → <section>. film: de korte film
   tonen (alleen op de website; in de app kan niet gedownload of gedeeld worden). */
(function () {
  "use strict";
  var GM = (window.GM = window.GM || {});
  var FASEN = ["donker", "gebed", "opening", "komst", "kruis", "wederkomst"];
  var MAP = "/bijbelreis/gemeente/lichtbeeld/";

  function rng(s) { s = s >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /** De adventskrans op de voorgrond: vier kaarsen, waarvan er ‘aantal’ branden. Losse SVG, zonder tekst. */
  function kaarsen(aantal) {
    var r = rng(5), o = '<svg class="lb-kaarsen" viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="lbKA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3f1f5e"/><stop offset=".4" stop-color="#7d4aa6"/><stop offset=".62" stop-color="#6a3a93"/><stop offset="1" stop-color="#2c1445"/></linearGradient>' +
      '<linearGradient id="lbKU" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#231538"/><stop offset=".45" stop-color="#3a2757"/><stop offset="1" stop-color="#1b102c"/></linearGradient>' +
      '<linearGradient id="lbKT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".55"/><stop offset=".35" stop-color="#ffd9a0" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="lbKG"><stop offset="0" stop-color="#ffdf9a" stop-opacity=".55"/><stop offset=".35" stop-color="#ffb65a" stop-opacity=".16"/><stop offset="1" stop-color="#ffb65a" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="lbKV" cx=".5" cy=".72" r=".6"><stop offset="0" stop-color="#fffbe9"/><stop offset=".45" stop-color="#ffd768"/><stop offset="1" stop-color="#ff9a2e" stop-opacity=".85"/></radialGradient>' +
      '</defs><g transform="translate(160 150)"><ellipse cx="0" cy="8" rx="150" ry="13" fill="#04030a" opacity=".55"/>';
    for (var i = 0; i < 46; i++) {
      var tx = -140 + r() * 280, len = 16 + r() * 22, a = ((-90 + (r() - 0.5) * 130) * Math.PI) / 180;
      o += '<path d="M' + tx.toFixed(1) + " 6 l" + (Math.cos(a) * len).toFixed(1) + " " + (Math.sin(a) * len * 0.55).toFixed(1) + '" stroke="' + (r() > 0.5 ? "#12301f" : "#0d2417") + '" stroke-width="' + (3 + r() * 3).toFixed(1) + '" stroke-linecap="round"/>';
    }
    [[-93, 96], [-31, 78], [31, 104], [93, 84]].forEach(function (k, n) {
      var aan = n < aantal, w = 27, x0 = k[0] - w / 2;
      o += '<rect x="' + x0 + '" y="' + -k[1] + '" width="' + w + '" height="' + (k[1] + 4) + '" rx="5" fill="url(#' + (aan ? "lbKA" : "lbKU") + ')"/>';
      if (aan) o += '<rect x="' + x0 + '" y="' + -k[1] + '" width="' + w + '" height="' + k[1] + '" rx="5" fill="url(#lbKT)"/>';
      o += '<rect x="' + (k[0] - 1.2) + '" y="' + (-k[1] - 8) + '" width="2.4" height="9" fill="#120c18"/>';
      if (aan) o += '<circle cx="' + k[0] + '" cy="' + (-k[1] - 22) + '" r="46" fill="url(#lbKG)"/><path class="lb-vlam" style="animation-delay:' + n * 0.7 + 's" d="M' + k[0] + " " + (-k[1] - 42) + " C" + (k[0] + 8) + " " + (-k[1] - 28) + " " + (k[0] + 10) + " " + (-k[1] - 18) + " " + k[0] + " " + (-k[1] - 6) + " C" + (k[0] - 10) + " " + (-k[1] - 18) + " " + (k[0] - 8) + " " + (-k[1] - 28) + " " + k[0] + " " + (-k[1] - 42) + 'Z" fill="url(#lbKV)"/>';
    });
    return o + "</g><style>.lb-vlam{transform-box:fill-box;transform-origin:50% 100%;animation:lbVlam 3.2s ease-in-out infinite}@keyframes lbVlam{0%,100%{transform:scale(1,1)}50%{transform:scale(.93,1.07)}}@media (prefers-reduced-motion:reduce){.lb-vlam{animation:none}}</style></svg>";
  }

  /** De zes beelden op elkaar (donker onderop). Alleen het eerste laadt meteen; de rest zodra het blok in de buurt komt. */
  function tekening(adventsweek) {
    var o = "";
    FASEN.forEach(function (f, k) {
      o += '<img class="lb-plaat' + (k === 0 ? " aan" : "") + '" data-fase="' + f + '" src="' + MAP + f + '.webp" alt="" width="1280" height="768" decoding="async"' + (k ? ' loading="lazy"' : "") + ' draggable="false">';
    });
    var n = Math.max(0, Math.min(4, adventsweek || 0));
    return o + (n ? kaarsen(n) : "");
  }

  /** Zet het beeld op niveau 0–5 (cumulatief: wat eerder verscheen, blijft). */
  function zetNiveau(beeld, niveau) {
    [].forEach.call(beeld.querySelectorAll(".lb-plaat"), function (img, k) { img.classList.toggle("aan", k <= niveau); });
  }

  /** De korte film (42 s, staand) uit dezelfde tekenaar: bekijken, downloaden en op een telefoon delen (bijv. als
      WhatsApp-status). Geen autoplay; de film laadt pas als iemand op afspelen tikt. */
  var FILM = { src: MAP + "scheur-de-hemel-open.mp4", poster: MAP + "film-poster.webp", naam: "Scheur-de-hemel-open.mp4", kb: 1504 };
  function filmBlok(el, id) {
    var uitleg = el("p", { klas: "lb-film-tekst", id: "lbFilmUitleg" + id, tekst: "Dezelfde reis in 42 seconden: van een donkere hemel tot het licht dat doorbreekt. Om samen te bekijken of te delen, bijvoorbeeld als status op WhatsApp." });
    var video = el("video", { klas: "lb-film-video", controls: true, playsinline: true, preload: "none", poster: FILM.poster, width: 720, height: 1280, "aria-describedby": "lbFilmUitleg" + id });
    video.setAttribute("aria-label", "Korte film: Scheur de hemel open!");
    video.appendChild(el("source", { src: FILM.src, type: "video/mp4" }));
    var knoppen = el("div", { klas: "lb-film-knoppen" });
    // Delen met het deelmenu van de telefoon (WhatsApp, Bewaar video …), alleen waar de browser bestanden kan delen.
    var kanDelen = false;
    try { kanDelen = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File([""], FILM.naam, { type: "video/mp4" })] })); } catch (e) { kanDelen = false; }
    if (kanDelen) {
      var bestand = null;
      var deel = el("button", { type: "button", klas: "knop knop-klein lb-film-deel", tekst: "Delen of bewaren" });
      var deelNu = function () {
        return navigator.share({ files: [bestand], title: "Scheur de hemel open!" }).catch(function (e) {
          // Sommige telefoons staan delen alleen direct na een tik toe; het bestand is nu binnen, dus nog één tik.
          if (e && e.name === "NotAllowedError") deel.textContent = "Tik nogmaals om te delen";
        });
      };
      deel.addEventListener("click", function () {
        if (bestand) { deel.textContent = "Delen of bewaren"; deelNu(); return; }
        deel.disabled = true; deel.textContent = "Even laden…";
        fetch(FILM.src).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(function (b) {
          bestand = new File([b], FILM.naam, { type: "video/mp4" });
          deel.disabled = false; deel.textContent = "Delen of bewaren"; deelNu();
        }).catch(function () { deel.disabled = false; deel.textContent = "Delen lukte niet, probeer opnieuw"; });
      });
      knoppen.appendChild(deel);
    }
    knoppen.appendChild(el("a", { klas: "knop knop-zacht knop-klein lb-film-download", href: FILM.src, download: FILM.naam, tekst: "Download (" + (FILM.kb / 1024).toFixed(1).replace(".", ",") + " MB)" }));
    return el("div", { klas: "lb-film" }, [video, el("div", { klas: "lb-film-info" }, [el("h3", { klas: "lb-film-kop", tekst: "Ook als korte film" }), uitleg, knoppen])]);
  }

  var LABEL = {
    donker: "Een donkere wereld onder een gesloten wolkendek. Heuvels, een stad en een kruis liggen in het donker.",
    gebed: "In het donkere wolkendek verschijnt een eerste, smalle lichtspleet.",
    opening: "De hemel scheurt open. Warme lichtstralen vallen door de wolken op de heuvels en op de stad.",
    komst: "De opening in de hemel wordt groter. In de verte ligt Bethlehem, met één warm verlicht venster.",
    kruis: "Het licht valt op een kruis op de heuvel en op een open graf, waar de steen voor is weggerold.",
    wederkomst: "Het licht bereikt steeds meer van het land. In de huizen brandt licht en aan de horizon wordt het dag, al is het nog niet overal licht.",
  };

  GM.lichtbeeld = function (lb, opt) {
    opt = opt || {};
    var el = opt.el || GM.el;
    var stappen = ((lb && lb.stappen) || []).filter(function (s) { return FASEN.indexOf(s.fase) >= 0; });
    if (stappen.length < 2 || !el) return null;
    var i = 0;
    var beeld = el("div", { klas: "lb-beeld", role: "img" });
    beeld.innerHTML = tekening(opt.adventsweek);
    // zodra het eerste beeld er is, de volgende alvast ophalen: dan vloeit elke stap meteen over
    var platen = beeld.querySelectorAll(".lb-plaat");
    if (platen[0]) platen[0].addEventListener("load", function () { [].forEach.call(platen, function (p) { p.loading = "eager"; }); }, { once: true });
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
      zetNiveau(beeld, niveau);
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
      opt.film ? filmBlok(el, opt.id || "") : null,
    ]);
    ga(0);
    return sec;
  };
  GM.lichtbeeld.fasen = FASEN;
  GM.lichtbeeld.tekening = tekening;
})();
