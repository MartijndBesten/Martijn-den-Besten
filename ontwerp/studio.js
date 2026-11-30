// Ontwerpstudio beeldmerk Bijbelreis: toont de vijf ontwerpen in hun echte omgeving (app-icoon, startscherm, winkel,
// websitekop, favicon), in beweging, naast elkaar en als downloadbaar bestand. Alle beelden komen uit merk.js.
import { beeldmerk, icoon, favicon, ONTWERPEN, LETTERS, RONDE1, RONDE2, BESTAAND, K } from "./merk.js";
import { KAMEEL_RONDE1 } from "./kameel-ronde1.js";
import { kameel, houding, zetHouding, POSE, GROND, LOOP, MIDDEN } from "./kameel.js";
import { speel, ANIMATIES, wilRust, SCHREDE_DUUR } from "./animatie.js";
import { bestandenVan, svgReisgenoot, svgIcoon, svgFavicon } from "./bestanden.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const H = (l) => l.toUpperCase();
const WM = `<span class="wm">Bijbel<em>reis</em></span>`;

// Eerlijke weging per ontwerp: wat is sterk, waar moet je op letten.
const OORDEEL = {
  a: {
    sterk: "Het helderst op elk formaat, ook als favicon van 16 pixels. Sluit direct aan op de ster die nu al in de kop van de site staat.",
    letop: "Een losse vierpuntige ster is tegenwoordig ook het gangbare pictogram voor AI-functies. Zonder kameel is het beeldmerk minder eigen.",
  },
  b: {
    sterk: "Eén vorm: ster en kameel zijn echt één beeld. Werkt ook in één kleur, bijvoorbeeld als stempel of op drukwerk.",
    letop: "De kameel is klein. Als app-icoon op de telefoon is hij nog te zien, als favicon niet meer. De ster is hier voller dan de huidige.",
  },
  c: {
    sterk: "De ster blijft het merk, de kameel maakt het van Bijbelreis. Goed leesbaar als app-icoon en sterk op een lichte achtergrond.",
    letop: "Onder de 32 pixels loopt de kameel dicht. Voor de kleinste maat ligt de ster alleen (A) dan voor de hand.",
  },
  d: {
    sterk: "Vertelt het meeste: onderweg naar het licht. Mooi als openingsbeeld van de app en in de animatie.",
    letop: "Meer een tafereel dan een logo: drie losse delen met veel ruimte ertussen. Het zwakst op kleine formaten.",
  },
  f: {
    sterk: "De ster is precies die van A: slank, hoog en in facetten. Op elk formaat blijft het een heldere ster.",
    letop: "In zo'n slanke ster past de kameel maar op een zesde van de breedte. Op een telefoon is hij een stipje; het beeldmerk leest dan als A.",
  },
  g: {
    sterk: "Lange, slanke punten en net genoeg hart voor een leesbare kameel. Het dichtst bij ‘de ster van A met de kameel van B’.",
    letop: "Het hart is voller dan bij A. Onder de 40 pixels is de kameel een donker vlekje in de ster.",
  },
  h: {
    sterk: "Het rijkst van deze ronde: de facetten geven diepte, als geslepen goud. Vier gelijke punten, dus rustig en in balans.",
    letop: "De lijnen van de facetten lopen achter de kameel door. Op klein formaat vallen de facetten weg en is hij gelijk aan G.",
  },
  i: {
    sterk: "Zo eenvoudig als kan: één kleur goud, één uitsparing. Werkt overal: klein, in één kleur, geborduurd, als stempel.",
    letop: "Minder warm dan de versies met verloop of facetten. Het ‘premium’ moet hier uit de vorm komen.",
  },
  j: {
    sterk: "De ster reikt in de breedte, als een horizon: de kameel heeft een weg om te gaan. Het mooist in beweging.",
    letop: "Een liggende ster wijkt het meest af van de ster die nu in de kop staat, en vult een vierkant app-icoon minder goed.",
  },
  e: {
    sterk: "Het rijkst: een ster waarin iets gebeurt. In het ronde venster kan de kameel op de website echt blijven wandelen.",
    letop: "De meeste details. Op kleine maten blijft vooral de ster met de ring over; de kameel wordt dan een stip.",
  },
};

// ---- bouwstenen -----------------------------------------------------------------------------------------------------

const tegel = (letter, klas = "") => `<div class="tegel ${klas}">${icoon(letter)}</div>`;
const vlak = (soort, inhoud, bij = "") => `<div class="vlak ${soort}">${inhoud}${bij ? `<span class="bij">${bij}</span>` : ""}</div>`;

const NEP = [
  ["Berichten", "#34c759", `<path d="M5 6h16a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-8l-5 4v-4H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#fff"/>`],
  ["Agenda", "#fff", `<rect x="3" y="3" width="20" height="6" rx="2" fill="#e5484d"/><circle cx="8" cy="15" r="1.8" fill="#333"/><circle cx="13" cy="15" r="1.8" fill="#333"/><circle cx="18" cy="15" r="1.8" fill="#333"/><circle cx="8" cy="20.5" r="1.8" fill="#333"/><circle cx="13" cy="20.5" r="1.8" fill="#333"/>`],
  ["Foto's", "#fff", `<circle cx="13" cy="13" r="8" fill="#ffd60a"/><circle cx="13" cy="13" r="4.4" fill="#ff9f0a"/>`],
  ["Camera", "#3a3a3c", `<rect x="3" y="7" width="20" height="14" rx="3" fill="#d1d1d6"/><circle cx="13" cy="14" r="4.4" fill="#3a3a3c"/>`],
  ["Kaarten", "#30b0c7", `<path d="M13 3a7 7 0 0 1 7 7c0 5-7 13-7 13S6 15 6 10a7 7 0 0 1 7-7z" fill="#fff"/><circle cx="13" cy="10" r="2.6" fill="#30b0c7"/>`],
  null,
  ["Weer", "#0a84ff", `<circle cx="10" cy="11" r="5" fill="#ffd60a"/><path d="M9 21a4 4 0 0 1 0-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6z" fill="#fff"/>`],
  ["Klok", "#1c1c1e", `<circle cx="13" cy="13" r="9" fill="#fff"/><path d="M13 7v6l4 2" stroke="#1c1c1e" stroke-width="1.8" fill="none" stroke-linecap="round"/>`],
  ["Notities", "#ffd60a", `<path d="M6 8h14M6 13h14M6 18h9" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`],
  ["Muziek", "#ff375f", `<path d="M10 19V7l10-2v12" stroke="#fff" stroke-width="2.2" fill="none"/><circle cx="8" cy="19" r="3" fill="#fff"/><circle cx="18" cy="17" r="3" fill="#fff"/>`],
  ["Mail", "#0a84ff", `<rect x="3" y="6" width="20" height="14" rx="2.5" fill="#fff"/><path d="M4 8l9 7 9-7" stroke="#0a84ff" stroke-width="1.8" fill="none"/>`],
  ["Instellingen", "#8e8e93", `<circle cx="13" cy="13" r="7.5" fill="none" stroke="#fff" stroke-width="3.5" stroke-dasharray="4 2.6"/><circle cx="13" cy="13" r="2.6" fill="#fff"/>`],
];
const DOK = [
  ["Telefoon", "#34c759", `<path d="M8 3h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#fff"/>`],
  ["Internet", "#fff", `<circle cx="13" cy="13" r="9.5" fill="#0a84ff"/><path d="M16.5 9.5l-2 5-5 2 2-5z" fill="#fff"/>`],
  NEP[0], NEP[9],
];
const nep = (a) => `<div class="app"><div class="nep" style="background:${a[1]}"><svg viewBox="0 0 26 26" aria-hidden="true">${a[2]}</svg></div><span>${a[0]}</span></div>`;

function startscherm(letter, bestaand) {
  const wij = `<div class="app wij"><div class="tegel">${bestaand ? BESTAAND.kameel : icoon(letter)}</div><span>Bijbelreis</span></div>`;
  return (
    `<div class="tel" role="img" aria-label="Voorbeeld van een iPhone-startscherm met het icoon van Bijbelreis"><div class="tel-scherm">` +
    `<div class="tel-balk"><span>9:41</span><i></i></div>` +
    `<div class="tel-rooster">${NEP.map((a) => (a ? nep(a) : wij)).join("")}</div>` +
    `<div class="tel-dok">${DOK.map(nep).join("")}</div></div></div>`
  );
}

function winkel(letter, bestaand) {
  const merk = bestaand ? "" : beeldmerk(letter, { klein: true });
  return (
    `<div class="winkel" role="img" aria-label="Voorbeeld van de pagina in de App Store">` +
    `<div class="w-kop"><div class="tegel">${bestaand ? BESTAAND.kameel : icoon(letter)}</div><div><b>Bijbelreis</b><span>Op reis door de Bijbel</span><span class="w-knop">Download</span></div></div>` +
    `<div class="w-feiten"><div><small>Leeftijd</small><b>13+</b></div><div><small>Categorie</small><b>Onderwijs</b></div><div><small>Maker</small><b>Denckh</b></div></div>` +
    `<div class="w-shots"><div class="w-shot">${merk}</div><div class="w-shot">${merk}</div><div class="w-shot">${merk}</div></div></div>`
  );
}

function kopvoorbeeld(letter) {
  const donker = beeldmerk(letter, { klein: true }), licht = beeldmerk(letter, { klein: true, thema: "licht" });
  return (
    `<div class="twee" style="gap:14px;grid-template-columns:minmax(0,1fr)">` +
    `<div class="kopvb"><div class="kv donker">${donker}<span class="kv-naam">Bijbel<em>reis</em></span><span class="kv-sub">Sionkerk Houten</span><span class="kv-knop">Menu</span><span class="kv-knop">Aa</span></div><div class="kv-onder"></div></div>` +
    `<div class="kopvb"><div class="kv licht">${licht}<span class="kv-naam">Bijbel<em>reis</em></span><span class="kv-knop">Zoeken</span></div><div class="kv-onder licht"></div></div>` +
    `</div>`
  );
}

const favCanvas = (letter, px, zoom = 1) => `<canvas data-fav="${letter}" width="${px}" height="${px}" style="width:${px * zoom}px;height:${px * zoom}px" aria-label="Favicon ${px} pixels"></canvas>`;
function faviconvoorbeeld(letter) {
  return (
    `<div class="tabblad"><div class="tab">${favCanvas(letter, 32, 0.5)}<span>Bijbelreis – Op reis door de Bijbel</span></div><div class="tab uit"><span>Nieuw tabblad</span></div></div>` +
    `<div class="fav-rij">` +
    [16, 32, 48].map((px) => `<div class="fav">${favCanvas(letter, px)}<span>${px} px</span></div>`).join("") +
    `<div class="fav">${favCanvas(letter, 16, 6)}<span>16 px, 6× vergroot</span></div><div class="fav">${favCanvas(letter, 32, 4)}<span>32 px, 4× vergroot</span></div>` +
    `</div><p class="st-klein">Getekend op het echte aantal pixels, zodat je ziet wat er op een gewoon scherm overblijft.</p>`
  );
}

function beweging(letter, opt = {}) {
  const a = ANIMATIES[letter], r2 = RONDE2.includes(letter);
  const lus = opt.lus ?? (letter === "e" || letter === "j");
  return (
    // Ronde 2: effen paars achter het beeldmerk, zodat de uitsparing in beweging exact de kleur van de achtergrond heeft.
    `<div class="podium${r2 ? " egaal" : ""}" data-anim="${letter}">${beeldmerk(letter, { anim: true })}</div>` +
    `<div class="bediening"><button type="button" class="knop knop-klein" data-speel>Opnieuw afspelen</button>` +
    (letter === "a" ? "" : `<button type="button" class="knop knop-zacht knop-klein" data-loop aria-pressed="${lus}">${r2 ? "Blijft door de ster lopen" : "Blijft wandelen"}</button>`) +
    `</div>` +
    (opt.kaal ? "" : `<p class="st-klein" style="margin:10px 0 0"><b>${a.naam}.</b> ${a.uitleg}</p>`) +
    (wilRust() ? `<p class="rustmelding">Op dit apparaat staat ‘verminder beweging’ aan. De animatie speelt daarom niet vanzelf; met ‘Opnieuw afspelen’ kun je hem toch bekijken.</p>` : "")
  );
}

// De omgevingen waarin een ontwerp getoond wordt (ook gebruikt door ‘Vergelijk’).
const OMGEVING = {
  icoon: { naam: "App-icoon", maak: (l) => `<div class="tegel groot">${icoon(l)}</div>` },
  maten: {
    naam: "App-icoon in alle maten",
    maak: (l) => `<div class="maten">` + [[120, "App Store"], [80, "Zoeken"], [60, "Startscherm"], [40, "Melding"], [29, "Instellingen"]].map(([px, waar]) => `<div class="maat"><div class="tegel" style="width:${px}px">${icoon(l, { klein: px <= 40 })}</div><span>${px} px<br>${waar}</span></div>`).join("") + `</div>`,
  },
  los: { naam: "Los beeldmerk", maak: (l) => `<div class="drie">${vlak("donker", beeldmerk(l), "op paars")}${vlak("licht", beeldmerk(l, { thema: "licht" }), "op papier")}${vlak("wit", beeldmerk(l, { thema: "inkt" }), "één kleur")}</div>` },
  woord: {
    naam: "Met de naam Bijbelreis",
    maak: (l) => `<div class="twee" style="grid-template-columns:minmax(0,1fr)">${vlak("donker", `<span class="woordmerk">${beeldmerk(l)}${WM}</span>`)}${vlak("licht", `<span class="woordmerk">${beeldmerk(l, { thema: "licht" })}${WM}</span>`)}</div>`,
  },
  start: { naam: "Op het startscherm van een iPhone", maak: (l) => startscherm(l) },
  winkel: { naam: "In de App Store", maak: (l) => winkel(l) },
  kop: { naam: "In de kop van de website (mobiel)", maak: (l) => kopvoorbeeld(l) },
  favicon: { naam: "Favicon", maak: (l) => faviconvoorbeeld(l) },
  beweging: { naam: "In beweging", maak: (l, opt) => beweging(l, opt) },
};
const paneel = (sleutel, letter, klas = "") => `<div class="paneel ${klas}"><span class="st-oog">${OMGEVING[sleutel].naam}</span>${OMGEVING[sleutel].maak(letter)}</div>`;

// ---- secties --------------------------------------------------------------------------------------------------------

const kaart = (l) => `<a class="ov-kaart" href="#ontwerp-${l}">${tegel(l)}<span class="ov-letter">${H(l)}</span><b>${ONTWERPEN[l].naam}</b><span class="st-klein">${ONTWERPEN[l].kort}</span></a>`;

function overzicht() {
  return (
    `<section id="overzicht"><span class="st-oog">Tweede ronde · F tot en met J</span><h1>Ster en kameel als <em>één beeldmerk</em></h1>` +
    `<p class="st-lead">De elegante ster van A met de uitgespaarde kameel van B. Geen cirkel, horizon of kader: de ster zelf is het kader waarbinnen de kameel loopt. Vijf varianten, van precies de ster van A tot een ster die in de breedte reikt.</p>` +
    `<div class="ov-raster">${RONDE2.map(kaart).join("")}</div>` +
    `<div class="advies"><h3>Mijn advies</h3><p><b>G als beeldmerk, I als de eenvoudige vorm ernaast.</b> G houdt de lange, slanke punten van A en heeft net genoeg hart voor een kameel die je op een app-icoon nog herkent. I is dezelfde gedachte in één vlak goud, voor klein gebruik, één kleur en drukwerk.</p>` +
    `<ul><li><b>F</b> is het eerlijke antwoord op ‘de ster van A met een kameel’: de ster is prachtig, maar de kameel past er maar op een zesde van de breedte in. Op een telefoon zie je hem niet.</li>` +
    `<li><b>H</b> is de rijkste; kies die als je de facetten van A het mooist vond en vier gelijke punten rustiger vindt dan een hoge ster.</li>` +
    `<li><b>J</b> is het sterkst in beweging, maar wijkt als liggende ster het meest af van wat er nu staat.</li>` +
    `<li>Onder de 32 pixels blijft bij alle vijf alleen de ster over. Dat is geen bezwaar: het is dan dezelfde ster, zonder reisgenoot.</li></ul></div>` +
    `<h3 style="margin-top:34px">Eerste ronde, ter vergelijking</h3><p class="st-klein" style="margin:4px 0 0">A tot en met E staan verderop nog volledig uitgewerkt, met de verfijnde kameel.</p>` +
    `<div class="ov-raster klein">${RONDE1.map(kaart).join("")}</div>` +
    `<div class="ov-nu"><div class="paneel"><span class="st-oog">Nu: het app-icoon</span><div class="tegel" style="border-radius:22.37%;overflow:hidden;max-width:150px">${BESTAAND.kameel}</div></div>` +
    `<div class="paneel"><span class="st-oog">Nu: de kop van de Sionkerk-pagina</span><div class="kopvb" style="margin:0"><div class="kv donker">${BESTAAND.ster}<span class="kv-naam">Bijbel<em>reis</em></span><span class="kv-sub">Sionkerk Houten</span><span class="kv-knop">Menu</span></div></div>` +
    `<p class="st-klein" style="margin:12px 0 0">Het huidige logo en app-icoon zijn niet gewijzigd.</p></div></div>` +
    `</section>`
  );
}

function reisgenoot() {
  return (
    `<section id="reisgenoot"><span class="st-oog">De reisgenoot</span><h2>De kameel, <em>verder verfijnd</em></h2>` +
    `<p class="st-lead">In deze ronde opnieuw onder handen genomen. De hals komt nu laag uit de borst, buigt naar voren en draagt de kop hoog, zoals bij een echte kameel. De kop is fijner (voorhoofd, neus, onderlip), de bult ronder, de poten slanker en de staart eindigt in een kwastje.</p>` +
    `<div class="blokken">` +
    `<div class="paneel"><span class="st-oog">Van atlas naar eerste ronde</span><div class="drie" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">` +
    `<div class="kameelvlak oud">${BESTAAND.kameel.replace('<rect width="48" height="48" fill="#f4ecda"/>', "")}</div>` +
    `<div class="kameelvlak" style="background:${K.nacht};color:${K.goud}"><svg viewBox="14 0 200 178" role="img" aria-label="De kameel uit de eerste ronde">${KAMEEL_RONDE1}</svg></div>` +
    `</div><p class="st-klein" style="margin:10px 0 0">Links de kameel van de atlas, rechts die van de eerste ronde.</p></div>` +
    `<div class="paneel"><span class="st-oog">Nu</span><div class="drie" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">` +
    `<div class="kameelvlak" style="background:${K.nacht}"><svg viewBox="14 0 200 178" role="img" aria-label="De verfijnde kameel in goud">${kameel({ kleur: K.goud, ver: K.goudDiep })}</svg></div>` +
    `<div class="kameelvlak" style="background:${K.papier};border:1px solid var(--lijn)"><svg viewBox="14 0 200 178" role="img" aria-label="De verfijnde kameel met zadeldek">${kameel({ kleur: K.nacht, ver: "#4b3668", dek: K.paars, dekRand: K.goud, oog: K.papier })}</svg></div>` +
    `</div><p class="st-klein" style="margin:10px 0 0">Links het silhouet voor het beeldmerk. Rechts de uitgewerkte versie met zadeldek en oog, voor in de atlas of bij een verhaal.</p></div>` +
    `<div class="paneel breed"><span class="st-oog">De loop</span><div class="loopbaan"><svg id="loopbaan" viewBox="0 0 640 214" role="img" aria-label="De kameel wandelt"></svg></div>` +
    `<div class="bediening"><button type="button" class="knop knop-klein" id="loopKnop" aria-pressed="true">Pauze</button>` +
    `<button type="button" class="knop knop-zacht knop-klein" id="traagKnop" aria-pressed="false">Langzaam</button>` +
    `<button type="button" class="knop knop-zacht knop-klein" id="pasKnop" aria-pressed="false">Laat de pas zien</button></div>` +
    `<ul class="lijstje"><li><b>Telgang.</b> Een kameel zet de twee poten aan dezelfde kant samen naar voren, de achterpoot een fractie eerder. Met ‘Laat de pas zien’ krijgen de twee poten aan de andere zijde een lichtpaarse kleur.</li>` +
    `<li><b>Gewrichten.</b> De voorknie buigt naar voren, de hak van de achterpoot naar achteren; de voetzool blijft plat zolang de voet staat.</li>` +
    `<li><b>Geen glijdende voeten.</b> Een voet die staat, blijft op zijn plek: de kameel beweegt precies zo snel als zijn pas. De romp deint licht mee.</li></ul></div>` +
    `</div></section>`
  );
}

function ontwerp(l) {
  const o = ONTWERPEN[l];
  return (
    `<section id="ontwerp-${l}"><div class="ontwerp-kop">${tegel(l)}<div><span class="ontwerp-letter">Ontwerp ${H(l)}</span><h2>${o.naam}</h2><p class="st-lead">${o.kort}</p>` +
    `<div class="oordeel"><div><b>Sterk</b>${OORDEEL[l].sterk}</div><div><b>Let op</b>${OORDEEL[l].letop}</div></div></div></div>` +
    `<div class="blokken">${paneel("los", l, "breed")}${paneel("woord", l)}${paneel("maten", l)}${paneel("start", l)}${paneel("winkel", l)}${paneel("kop", l)}${paneel("favicon", l)}${paneel("beweging", l, "breed")}</div>` +
    `</section>`
  );
}

function vergelijk() {
  return (
    `<section id="vergelijk"><span class="st-oog">Naast elkaar</span><h2>Vergelijk de ontwerpen</h2>` +
    `<p class="st-lead">Kies welke ontwerpen je naast elkaar wilt zien en in welke omgeving. De nieuwe varianten staan aan; A tot en met E en het huidige icoon kun je erbij zetten.</p>` +
    `<div class="st-rij" style="margin-top:16px" id="vglLetters">` +
    [...RONDE2, ...RONDE1].map((l) => `<button type="button" class="chip" data-l="${l}" aria-pressed="${RONDE2.includes(l)}"><b>${H(l)}</b>${ONTWERPEN[l].naam.replace(/^(De|Het) /, "")}</button>`).join("") +
    `<button type="button" class="chip" data-l="nu" aria-pressed="false">Huidig</button></div>` +
    `<div class="st-rij" style="margin-top:12px"><label for="vglWat" class="st-klein">Omgeving</label><select id="vglWat" class="keuze">` +
    [["icoon", "App-icoon"], ["maten", "App-icoon in alle maten"], ["favicon", "Favicon"], ["start", "Startscherm iPhone"], ["winkel", "App Store"], ["kop", "Kop van de website"], ["los", "Los beeldmerk"], ["woord", "Met de naam"], ["beweging", "In beweging"]].map(([k, n]) => `<option value="${k}">${n}</option>`).join("") +
    `</select></div><div class="vergelijk-raster" id="vglRaster"></div></section>`
  );
}

function animaties() {
  const concept = (kop, l, titel, opt) => `<div class="paneel"><span class="st-oog">${kop} · ontwerp ${H(l)}</span><h3>${titel}</h3>${beweging(l, opt)}</div>`;
  return (
    `<section id="animaties"><span class="st-oog">In beweging</span><h2>Animaties</h2>` +
    `<p class="st-lead">Rustig en kort. Het beeldmerk is ook zonder beweging af; de animatie is een extra. Staat op een toestel ‘verminder beweging’ aan, dan staat het beeldmerk meteen stil.</p>` +
    `<h3 style="margin-top:26px">Tweede ronde: door de ster</h3>` +
    `<p class="st-tekst" style="margin:6px 0 0">De kameel wordt aan de ene zijde van de ster zichtbaar, loopt rustig door het hart en verdwijnt aan de andere zijde. De ster is aan de punten te smal om hem te tonen: daar wordt hij al lopend zichtbaar en lost hij weer op. De herhaling valt in het stuk waar hij niet te zien is, dus je ziet nergens een sprong.</p>` +
    `<div class="blokken">` +
    concept("Doorlopend", "g", "De kameel loopt door de ster en komt terug", { lus: true }) +
    concept("Doorlopend", "j", "In de liggende ster heeft hij de langste weg", { lus: true }) +
    concept("Opening", "h", "De kameel loopt de ster binnen en komt tot stilstand", { lus: false }) +
    concept("Opening", "i", "Dezelfde beweging in de eenvoudige ster", { lus: false }) +
    `</div>` +
    `<h3 style="margin-top:34px">Bij het openen van de app</h3>` +
    `<div class="paneel" style="margin-top:14px">` +
    `<div class="st-rij" style="margin-bottom:14px"><label for="openWat" class="st-klein">Ontwerp</label><select id="openWat" class="keuze">${[...RONDE2, ...RONDE1].map((l) => `<option value="${l}"${l === "g" ? " selected" : ""}>${H(l)} · ${ONTWERPEN[l].naam}</option>`).join("")}</select>` +
    `<button type="button" class="knop knop-klein" id="openKnop">Opnieuw afspelen</button></div>` +
    `<div class="opening"><div class="opening-scherm" id="openScherm"></div></div>` +
    `<p class="st-klein" style="margin:12px 0 0;text-align:center">Het beeldmerk komt op, daarna de naam. In de winkel en op het startscherm staat altijd de stilstaande versie.</p></div>` +
    `<h3 style="margin-top:34px">Eerste ronde</h3>` +
    `<div class="blokken">` +
    concept("Concept 1", "b", "De kameel loopt de ster binnen en komt tot stilstand") +
    concept("Concept 2", "c", "De kameel loopt door de ster; de ster licht op") +
    concept("Concept 3", "d", "De ster ontstaat terwijl de kameel zijn reis vervolgt") +
    concept("Doorlopend", "e", "De kameel blijft wandelen in het beeldmerk") +
    `</div></section>`
  );
}

function bestanden() {
  return (
    `<section id="bestanden"><span class="st-oog">Klaar voor gebruik</span><h2>Bestanden</h2>` +
    `<p class="st-lead">Per ontwerp de bestanden die nodig zijn om het door te voeren. Ze worden hier ter plekke gemaakt uit dezelfde tekening; er is nog niets vervangen op de site of in de app.</p>` +
    `<div class="bestanden">` +
    [...RONDE2, ...RONDE1].map((l) => {
      const lijst = Object.keys(bestandenVan(l));
      return (
        `<div class="paneel"><div class="bestand-kop">${tegel(l)}<div><b>${H(l)} · ${ONTWERPEN[l].naam}</b></div></div><div class="bestand-lijst">` +
        `<button type="button" class="knop knop-klein" data-png="${l}:icoon:1024">App-icoon PNG 1024</button>` +
        `<button type="button" class="knop knop-zacht knop-klein" data-png="${l}:favicon:180">Favicon PNG 180</button>` +
        `<button type="button" class="knop knop-zacht knop-klein" data-png="${l}:favicon:32">Favicon PNG 32</button>` +
        lijst.map((naam) => `<button type="button" class="knop knop-zacht knop-klein" data-svg="${l}:${naam}">${naam.replace(`-${l}`, "").replace(".svg", "").replace(/-/g, " ")} SVG</button>`).join("") +
        `<button type="button" class="knop knop-zacht knop-klein" data-kop="${l}">Kop met naam SVG</button>` +
        `</div></div>`
      );
    }).join("") +
    `<div class="paneel"><div class="bestand-kop"><div><b>De reisgenoot</b><br><span class="st-klein">De wandelende kameel los, met CSS-animatie (zonder JavaScript).</span></div></div><div class="bestand-lijst">` +
    `<button type="button" class="knop knop-klein" data-reis="donker">Wandelend, goud SVG</button><button type="button" class="knop knop-zacht knop-klein" data-reis="licht">Wandelend, paars SVG</button></div></div>` +
    `</div></section>`
  );
}

// ---- gedrag ---------------------------------------------------------------------------------------------------------

// Favicons op het echte aantal pixels: de SVG als afbeelding, getekend op een canvas van precies die maat.
const favBeeld = new Map();
function favAfbeelding(letter) {
  if (!favBeeld.has(letter)) {
    favBeeld.set(letter, new Promise((klaar, fout) => {
      const im = new Image(), url = URL.createObjectURL(new Blob([letter === "nu" ? BESTAAND.kameel.replace("<svg ", '<svg width="512" height="512" ') : favicon(letter, { maat: 512 })], { type: "image/svg+xml" }));
      im.onload = () => klaar(im); im.onerror = fout; im.src = url;
    }));
  }
  return favBeeld.get(letter);
}
function tekenFavicons(wortel) {
  for (const c of $$("canvas[data-fav]", wortel)) {
    favAfbeelding(c.dataset.fav).then((im) => { const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, c.width, c.height); }, () => {});
  }
}

// Animaties: spelen vanzelf één keer als ze in beeld komen; een doorlopende loop stopt als hij uit beeld is.
const spelers = new WeakMap();
function start(podium, opt = {}) {
  const oud = spelers.get(podium);
  if (oud) oud.stop();
  const letter = podium.dataset.anim, lus = $("[data-loop]", podium.parentElement);
  const doorlopend = !!lus && lus.getAttribute("aria-pressed") === "true";
  spelers.set(podium, speel($("svg", podium), letter, { doorlopend, ...opt }));
}
const kijker = "IntersectionObserver" in window ? new IntersectionObserver((lijst) => {
  for (const e of lijst) {
    const p = e.target;
    // Staat ‘blijft lopen’ aan, dan begint de animatie vanuit het stilstaande beeldmerk (zonder de opening).
    const lus = $("[data-loop]", p.parentElement), loopt = !!lus && lus.getAttribute("aria-pressed") === "true";
    if (e.isIntersecting) { start(p, p.dataset.gezien || loopt ? { alleenLoop: true } : {}); p.dataset.gezien = "1"; }
    else { const s = spelers.get(p); if (s) { s.stop(); spelers.delete(p); } }
  }
}, { threshold: 0.45 }) : null;
function activeerAnimaties(wortel) {
  for (const p of $$("[data-anim]", wortel)) {
    if (kijker) kijker.observe(p);
    const vak = p.parentElement;
    const knop = $("[data-speel]", vak), lus = $("[data-loop]", vak);
    if (knop) knop.addEventListener("click", () => start(p, { toch: true }));
    if (lus) lus.addEventListener("click", () => { lus.setAttribute("aria-pressed", String(lus.getAttribute("aria-pressed") !== "true")); start(p, { toch: true, alleenLoop: lus.getAttribute("aria-pressed") === "true" }); });
  }
}

// De loopbaan: de kameel op zijn plek, de grond schuift onder hem door.
function loopbaan() {
  const svg = $("#loopbaan");
  if (!svg) return;
  let pas = false, loopt = !wilRust(), traag = false, fase = POSE, vorig = null;
  const grondY = 196, schaal = 1, x0 = 320 - MIDDEN * schaal, y0 = grondY - GROND * schaal;
  const teken = () => {
    svg.innerHTML =
      `<line x1="0" x2="640" y1="${grondY + 0.5}" y2="${grondY + 0.5}" stroke="${K.goud}" stroke-opacity="0.5" stroke-width="1.5"/><g id="lbGrond" fill="${K.goud}" fill-opacity="0.45"></g>` +
      `<g id="lbKameel" transform="translate(${x0} ${y0}) scale(${schaal})">${kameel({ kleur: K.goud, ver: pas ? "#a996c9" : K.goudDiep, fase })}</g>`;
  };
  teken();
  const grond = () => {
    const weg = fase * LOOP.schrede * schaal, g = $("#lbGrond", svg);
    let h = "";
    for (let i = -1; i < 9; i++) { const x = ((i * 86 - (weg % 86)) + 0) % 774; h += `<ellipse cx="${(x + 30).toFixed(1)}" cy="${grondY + 7 + (i % 3) * 3}" rx="${7 + (i % 2) * 4}" ry="1.8"/>`; }
    g.innerHTML = h;
  };
  grond();
  const beeld = (nu) => {
    if (vorig !== null && loopt) {
      fase += ((nu - vorig) / 1000 / SCHREDE_DUUR) * (traag ? 0.22 : 1);
      zetHouding($("#lbKameel", svg), houding(fase));
      grond();
    }
    vorig = nu;
    requestAnimationFrame(beeld);
  };
  requestAnimationFrame(beeld);
  const lk = $("#loopKnop"), tk = $("#traagKnop"), pk = $("#pasKnop");
  const zetLoop = () => { lk.textContent = loopt ? "Pauze" : "Loop"; lk.setAttribute("aria-pressed", String(loopt)); };
  zetLoop();
  lk.addEventListener("click", () => { loopt = !loopt; zetLoop(); });
  tk.addEventListener("click", () => { traag = !traag; tk.setAttribute("aria-pressed", String(traag)); });
  pk.addEventListener("click", () => { pas = !pas; pk.setAttribute("aria-pressed", String(pas)); teken(); grond(); });
}

function vergelijken() {
  const raster = $("#vglRaster"), wat = $("#vglWat");
  const teken = () => {
    const gekozen = $$("#vglLetters .chip[aria-pressed='true']").map((c) => c.dataset.l);
    const sleutel = wat.value, ruim = ["start", "winkel", "kop", "woord", "favicon", "maten", "los"].includes(sleutel);
    raster.style.setProperty("--kol", String(Math.max(1, Math.min(gekozen.length, ruim ? 3 : 5))));
    raster.classList.toggle("ruim", ruim);
    const huidig = {
      icoon: `<div class="tegel groot">${BESTAAND.kameel}</div>`, start: startscherm("a", true), winkel: winkel("a", true),
      maten: `<div class="maten">${[120, 80, 60, 40, 29].map((px) => `<div class="maat"><div class="tegel" style="width:${px}px">${BESTAAND.kameel}</div><span>${px} px</span></div>`).join("")}</div>`,
      favicon: `<div class="fav-rij">${[16, 32, 48].map((px) => `<div class="fav">${favCanvas("nu", px)}<span>${px} px</span></div>`).join("")}<div class="fav">${favCanvas("nu", 16, 6)}<span>16 px, 6×</span></div></div>`,
      kop: `<div class="kopvb"><div class="kv donker">${BESTAAND.ster}<span class="kv-naam">Bijbel<em>reis</em></span><span class="kv-sub">Sionkerk Houten</span><span class="kv-knop">Menu</span></div><div class="kv-onder"></div></div>`,
    };
    raster.innerHTML = gekozen.length
      ? gekozen.map((l) => (l === "nu" ? `<div class="paneel"><h3>Huidig</h3>${huidig[sleutel] || `<p class="st-klein">Het huidige beeld heeft hiervan geen versie.</p>`}</div>` : `<div class="paneel"><h3><b>${H(l)}</b>${ONTWERPEN[l].naam}</h3>${OMGEVING[sleutel].maak(l, { kaal: true })}</div>`)).join("")
      : `<p class="st-klein">Kies minstens één ontwerp.</p>`;
    tekenFavicons(raster);
    activeerAnimaties(raster);
  };
  for (const c of $$("#vglLetters .chip")) c.addEventListener("click", () => { c.setAttribute("aria-pressed", String(c.getAttribute("aria-pressed") !== "true")); teken(); });
  wat.addEventListener("change", teken);
  teken();
}

function opening() {
  const scherm = $("#openScherm"), wat = $("#openWat");
  let speler = null;
  const toon = (toch) => {
    if (speler) speler.stop();
    const l = wat.value;
    scherm.classList.toggle("egaal", RONDE2.includes(l));
    scherm.innerHTML = `${beeldmerk(l, { anim: true })}<div class="opening-naam">Bijbel<em>reis</em></div>`;
    const naam = $(".opening-naam", scherm);
    speler = speel($("svg", scherm), l, { toch, klaar: () => naam.classList.add("zichtbaar") });
  };
  wat.addEventListener("change", () => toon(true));
  $("#openKnop").addEventListener("click", () => toon(true));
  if (kijker) new IntersectionObserver((l, zelf) => { if (l[0].isIntersecting) { toon(false); zelf.disconnect(); } }, { threshold: 0.5 }).observe(scherm);
  else toon(false);
}

// Downloaden: SVG als tekst, PNG via een canvas, de kop met de naam met het lettertype erin.
function bewaar(naam, blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = naam;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function naarPng(svgTekst, px) {
  return new Promise((klaar, fout) => {
    const im = new Image(), url = URL.createObjectURL(new Blob([svgTekst], { type: "image/svg+xml" }));
    im.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = px;
      c.getContext("2d").drawImage(im, 0, 0, px, px); URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? klaar(b) : fout(new Error("PNG maken lukte niet"))), "image/png");
    };
    im.onerror = () => fout(new Error("Tekening laden lukte niet"));
    im.src = url;
  });
}
const b64 = async (url) => { const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
async function kopSvg(letter, thema = "donker") {
  const [recht, schuin] = await Promise.all([b64("/fonts/instrument-serif.woff2"), b64("/fonts/instrument-serif-italic.woff2")]);
  await document.fonts.load('56px "Instrument Serif"'); await document.fonts.load('italic 56px "Instrument Serif"');
  const x = document.createElement("canvas").getContext("2d");
  x.font = '56px "Instrument Serif"'; const b1 = x.measureText("Bijbel").width;
  x.font = 'italic 56px "Instrument Serif"'; const b2 = x.measureText("reis").width;
  const [, , vb, vh] = ONTWERPEN[letter].vak, mh = 72, mb = (mh * vb) / vh, tx = mb + 16, totaal = Math.ceil(tx + b1 + b2 + 6);
  const merk = beeldmerk(letter, { thema, id: `kop-${letter}` }).replace("<svg ", `<svg x="0" y="4" width="${mb.toFixed(1)}" height="${mh}" `);
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totaal} 80" width="${totaal * 2}" height="160" role="img" aria-label="Bijbelreis">` +
    `<style>@font-face{font-family:"Instrument Serif";src:url(data:font/woff2;base64,${recht}) format("woff2")}@font-face{font-family:"Instrument Serif";font-style:italic;src:url(data:font/woff2;base64,${schuin}) format("woff2")}</style>` +
    `${merk}<text x="${tx.toFixed(1)}" y="58" font-family="Instrument Serif, Georgia, serif" font-size="56" fill="${thema === "donker" ? "#ffffff" : K.inkt}">Bijbel<tspan font-style="italic" fill="${thema === "donker" ? K.goud : K.goudDonker}">reis</tspan></text></svg>`
  );
}
function downloads() {
  const meld = (knop, tekst) => { const oud = knop.textContent; knop.textContent = tekst; setTimeout(() => (knop.textContent = oud), 1800); };
  document.addEventListener("click", async (e) => {
    const k = e.target.closest("button");
    if (!k) return;
    try {
      if (k.dataset.svg) { const [l, naam] = k.dataset.svg.split(":"); bewaar(`bijbelreis-${naam}`, new Blob([bestandenVan(l)[naam]], { type: "image/svg+xml" })); }
      else if (k.dataset.png) { const [l, soort, px] = k.dataset.png.split(":"); bewaar(`bijbelreis-${soort === "icoon" ? "app-icoon" : "favicon"}-${l}-${px}.png`, await naarPng(soort === "icoon" ? svgIcoon(l) : svgFavicon(l), +px)); }
      else if (k.dataset.kop) bewaar(`bijbelreis-kop-${k.dataset.kop}.svg`, new Blob([await kopSvg(k.dataset.kop)], { type: "image/svg+xml" }));
      else if (k.dataset.reis) bewaar(`bijbelreis-reisgenoot-${k.dataset.reis === "donker" ? "goud" : "paars"}.svg`, new Blob([svgReisgenoot(k.dataset.reis)], { type: "image/svg+xml" }));
    } catch (fout) { meld(k, "Lukte niet"); }
  });
}

function navigatie() {
  const nav = $("#nav");
  const letter = (l) => [`ontwerp-${l}`, `<b>${H(l)}</b>`];
  const items = [["overzicht", "Overzicht"], ["reisgenoot", "Kameel"], ...RONDE2.map(letter), ["vergelijk", "Vergelijk"], ["animaties", "Animaties"], ["ronde1", "Ronde 1"], ...RONDE1.map(letter), ["bestanden", "Bestanden"]];
  nav.innerHTML = items.map(([id, naam]) => `<a href="#${id}" data-naar="${id}"${/^ontwerp-/.test(id) ? ` aria-label="Ontwerp ${id.slice(-1).toUpperCase()}"` : ""}>${naam}</a>`).join("");
  if (!("IntersectionObserver" in window)) return;
  const kijk = new IntersectionObserver((lijst) => {
    for (const e of lijst) if (e.isIntersecting) {
      for (const a of $$("a", nav)) a.setAttribute("aria-current", String(a.dataset.naar === e.target.id));
      const nu = $(`a[data-naar="${e.target.id}"]`, nav);
      if (nu && nav.scrollTo) nav.scrollTo({ left: nu.offsetLeft - nav.clientWidth / 2 + nu.clientWidth / 2, behavior: wilRust() ? "auto" : "smooth" });
    }
  }, { rootMargin: "-30% 0px -60% 0px" });
  for (const s of $$("main section")) kijk.observe(s);
}

function bouw() {
  const hoofd = $("#studio");
  const ronde1 = `<section id="ronde1"><span class="st-oog">Ter vergelijking</span><h2>De eerste ronde: A tot en met E</h2><p class="st-lead">Ongewijzigd in opzet, wel met de verfijnde kameel. Hieronder staan ze nog volledig uitgewerkt.</p></section>`;
  hoofd.innerHTML = overzicht() + reisgenoot() + RONDE2.map(ontwerp).join("") + vergelijk() + animaties() + ronde1 + RONDE1.map(ontwerp).join("") + bestanden();
  navigatie();
  tekenFavicons(hoofd);
  activeerAnimaties(hoofd);
  loopbaan();
  vergelijken();
  opening();
  downloads();
  document.documentElement.dataset.klaar = "1";
}
bouw();
