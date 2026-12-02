# Bijbelreis – beeldmerk en reisgenoot (H3, definitief)

**Merkidentiteit, vastgesteld door Martijn op 30 november 2026: variant H3 is het beeldmerk van Bijbelreis.** Een
goudkleurige vierpuntige ster met lange, slanke punten en zachte facetten, waarin de dromedaris met één bult is
uitgespaard, op dieppaars. Geen verdere ontwerprondes.

Het beeldmerk is doorgevoerd in de website (ook mobiel), de Sionkerk-omgeving, de favicon en de iconen, het
welkomstscherm, het laadscherm, de deelafbeelding en – met de eerstvolgende app-update – het app-icoon en het
openingsscherm van de iOS-app. De dromedaris uit het beeldmerk is ook de reiziger op de kaart van de atlas en de
reisgenoot boven de tijdlijnen.

## Eén centrale bron: `merk/`

Alles wat het beeldmerk toont, wordt gemaakt uit de map `merk/`. **Wijzig het beeldmerk, de dromedaris, de kleuren of
de animatie alleen daar** en draai daarna `node scripts/merk-bouw.mjs`; dan verandert alles mee.

| Bestand | Wat |
|---|---|
| `merk/kleuren.js` | De merkkleuren (dieppaars, goud) en de drie kleurstellingen: donker, licht, één kleur |
| `merk/dromedaris.js` | De dromedaris: vormen, de pas (telgang) en de CSS-pas |
| `merk/beeldmerk.js` | **H3**: de ster, de uitsparing, uitsnede en afwerking; beeldmerk, app-icoon, favicon, de versie voor een laadscherm |
| `merk/animatie.js` | De animatie ‘de dromedaris loopt door de ster’ |
| `merk/reisgenoot.js` | De reisgenoot met zadeldek: de reiziger op de kaart en de band boven een tijdlijn |
| `merk/pagina.js` | Wat de browser krijgt (`window.BRMerk`) |
| `merk/merk.css` | De opmaak van het beeldmerk op de website |
| `merk/beelden.json` | Vingerafdrukken van de gemaakte PNG's (om te zien of ze nog bij de bron horen) |
| `merk/archief/` | Het ontwerparchief: alle ontwerpen uit de drie rondes en de ontwerpstudio |
| `scripts/merk-bouw.mjs` | Maakt alles hieronder uit `merk/`; met `--controleer` meldt het wat niet meer klopt |
| `tests/bijbelreis-merk.test.ts` | Bewaakt de synchronisatie, de regels van H3 en dat het vorige beeldmerk nergens achterblijft |

### Wat `scripts/merk-bouw.mjs` maakt

| Uiting | Bestand | Vorm |
|---|---|---|
| Het beeldmerk in de browser | `public/bijbelreis/merk.js` | bundel van `merk/pagina.js` |
| Kleuren en pas op de website | `public/bijbelreis/merk.css` | `--merk-…`-variabelen, `.camel.walk`, `merk/merk.css` |
| Kop van de atlas | `public/bijbelreis.html` (`<!-- merk:tegel -->`) | dieppaarse tegel; vanaf 48 px met dromedaris, op de telefoon alleen de ster |
| Kop van lesroutes, boekje, hulp, privacy | `public/bijbelreis/*.html` (`<!-- merk:ster -->`) | de gouden ster |
| Kop van de Sionkerk-omgeving en het beheer | `public/bijbelreis/gemeente/*.html` (`<!-- merk:los -->`) | het gouden beeldmerk, 48 px hoog; smalste telefoons en beheer: de ster |
| Laadscherm Sionkerk | `gemeente/index.html` (`<!-- merk:laden -->`) | de dromedaris loopt door de ster (CSS, staat stil bij ‘verminder beweging’) |
| Favicon | `public/bijbelreis/favicon.svg`, `favicon-32.png` | tegel met alleen de ster |
| Iconen website | `apple-touch-icon.png`, `icoon-192/512.png`, `icoon-maskable-192/512.png` | tegel met het beeldmerk |
| App-icoon iOS | `apps/ios/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` | 1024 × 1024, zonder transparantie |
| Openingsscherm iOS | `…/Splash.imageset/splash-2732x2732*.png` | het beeldmerk op dieppaars |

Niet door het script, maar wel uit dezelfde bron: de reiziger op de kaart en het welkomstscherm van de atlas
(`BRMerk.reisgenootSvg` en `BRMerk.icoon` in `public/bijbelreis/app.js`), de reisgenoot boven de tijdlijn van de atlas
en van de Sionkerk-omgeving (`BRMerk.reisband`) en de deelafbeelding `og.jpg` (`scripts/bijbelreis-og.mjs`, gebruikt
`icoon-512.png`).

### Waar beweegt het beeldmerk

Alleen waar het past, en nooit doorlopend in de kop van een pagina:

- **welkomstscherm van de atlas:** de dromedaris loopt één keer de ster in en blijft staan;
- **laadscherm van de Sionkerk-omgeving:** hij loopt door de ster zolang de pagina laadt;
- **tijdlijnen:** de reisgenoot komt één keer aanlopen en blijft dan staan;
- **kaart van de atlas:** hij loopt alleen tijdens een reis.

Bij ‘verminder beweging’ staat alles stil. In het Nieuwe Testament loopt er op de kaart geen dromedaris mee (een stip):
geen afbeelding bij de reizen van de Heere Jezus.

### iOS-app

De lopende App Store-aanvraag (1.0.0) houdt het oude icoon; die wordt niet ingetrokken. Het nieuwe app-icoon, het
openingsscherm en de nieuwe schermafbeeldingen gaan mee in de eerstvolgende update (1.0.1), die na goedkeuring door
Apple automatisch wordt gepubliceerd (zie `docs/bijbelreis-ios/APPSTORE.md`).

## Definitieve ontwerpuitgangspunten (vastgesteld door Martijn, 30-11-2026)

Deze uitgangspunten gelden voor het definitieve beeldmerk en alles wat ervan wordt afgeleid.

1. **Eén beeldmerk:** een goudkleurige vierpuntige ster met zachte facetten, waarin een dromedaris is uitgespaard. Ster
   en dromedaris vormen samen één teken; de dromedaris is geen losse figuur vóór de ster.
2. **De ster blijft duidelijk een ster**, geen ruit: holle zijden en lange, slanke punten.
3. **Geen extra vormen:** geen cirkel, horizon, kader of andere versiering. De ster zelf is het kader waarbinnen de
   dromedaris staat en loopt.
4. **Kleuren:** dieppaarse achtergrond (`#241638`) en warme goudtinten (`#d4a94b`, licht `#ecd189`, diep `#b98c33`). Op
   een lichte achtergrond dieper goud (`#b3852a`). Er is altijd een versie in één kleur.
5. **De dromedaris heeft één bult.** Dat past geografisch bij de Bijbelse wereld. Natuurlijke verhoudingen, lange hals,
   kleine kop, slanke poten, staart met kwastje. Geen overbodige details, niet kinderachtig.
6. **Eén reisgenoot:** dezelfde dromedaris is de reisgenoot in de interactieve Bijbelreis (de atlas) en op de Bijbelse
   tijdlijn; daar mag de uitgewerkte versie met zadeldek en oog. De bestaande regel van de atlas blijft gelden: bij de
   reizen van de Heere Jezus loopt er geen dromedaris mee.
7. **Karakter:** elegant, tijdloos, onderscheidend en professioneel. Geschikt voor alle leeftijden en voor het hele
   kerkelijk jaar (niet alleen advent of Kerst). Geen tekst in het app-icoon.
8. **Kleine maten:** vanaf 48 pixels staat de dromedaris in het beeldmerk (tot en met 64 pixels met iets dikkere poten).
   Daaronder (favicon 16, 24 en 32 pixels) alleen de ster: de dromedaris is daar niet meer te herkennen
   (`DROMEDARIS_VANAF` in `ontwerp/merk.js`).
9. **Het levende beeldmerk:** de dromedaris loopt door de ster, alsof hij zijn reis vervolgt binnen het licht van de
   ster. Hij wordt aan de ene zijde zichtbaar en verdwijnt aan de andere; de ster is de enige begrenzing en mag heel
   zacht oplichten. Er is een korte opening (hij loopt de ster in en blijft staan) en een rustige doorlopende variant
   zonder zichtbare herhaling. Bij ‘verminder beweging’ beweegt er niets.
10. **Stilstaand even sterk:** het beeldmerk moet zonder animatie af zijn. Het app-icoon en de favicon zijn altijd de
    stilstaande versie.

## Slotronde: H1, H2 en H3

| | Wat verandert ten opzichte van H | Ster (halve breedte × halve hoogte) | Facetten | Dromedaris | Goud rondom |
|---|---|---|---|---|---|
| H | uitgangspunt | 240 × 240 | 0,42 | 1,005 | 8 |
| H1 | boven- en onderpunt 10 % langer, facetten zachter | 240 × 264 | 0,28 | 1,005 | ruim 8 |
| H2 | dromedaris 5 % groter | 240 × 240 | 0,42 | 1,055 | 4,5 |
| H3 | beide, plus een zeer zacht licht uit het hart | 240 × 264 | 0,28 | 1,055 | 10 |

‘Goud rondom’ is de smalste rand tussen de dromedaris en de rand van de ster, in eenheden van het vlak van 512
(uitgerekend met de omtrek van de dromedaris; zie ronde 2).

**Eerlijk over de grootte.** Een hogere ster moet in een vierkant vlak iets kleiner worden afgebeeld. In het app-icoon
is de dromedaris daardoor in H1 ongeveer 4 % kleiner dan in H, in H3 ongeveer gelijk (+1 %) en alleen in H2 werkelijk
5 % groter. Als los beeldmerk op gelijke hoogte: H1 −9 %, H3 −4 %, H2 +5 %.

**Advies (Claude): H3.** De winst zit in de vorm (elegantere ster, rustiger facetten, warmte door het licht) en in de
ruimte rond de dromedaris (10 tegen 8 in H), niet in zijn grootte. H2 maakt hem wel groter, maar laat bij de neus en de
achterste voet te weinig goud over; op klein formaat loopt dat dicht. H1 is de veilige keuze zonder grotere dromedaris.
In H3 is nog ruimte om hem tot ongeveer 9 % groter te maken met dezelfde rand als in H. Het licht uit het hart is een
verloop binnen de ster; in één kleur en bij borduren of graveren valt het weg en blijft de vorm gelijk.

**In de studio** staat de slotronde bovenaan: de vier varianten naast elkaar als app-icoon, in de maten 16, 24, 32, 48,
64, 128 en 1024 pixels (op echte pixels), op het startscherm, in de App Store, in de kop van de site, met de naam, als
favicon, los op donker, licht en in één kleur, als openingsscherm en als levend beeldmerk, plus de dromedaris als
reisgenoot op de Bijbelse tijdlijn.

**Voorbereide bestanden:** `ontwerp/export/` (gemaakt met `node scripts/ontwerp-export.mjs ontwerp/export --png
h,h1,h2,h3`). Per variant: beeldmerk (goud, licht, één kleur), alleen de ster (drie kleuren), het beeldmerk met
wandelende dromedaris (CSS), app-icoon 1024 (SVG en PNG), apple-touch-icon 180, iconen 192 en 512 (gewoon en
‘maskable’), favicon als SVG en als PNG van 16, 24, 32 (alleen de ster), 48 en 64 pixels (met dromedaris). De kop met de
naam (met het lettertype erin) download je in de studio. Deze map staat niet op de site.

## Het ontwerparchief bekijken

`https://bijbelreis.nl/ontwerp` – alleen met de toegangscode (Martijn heeft de link met code). Het archief blijft
bewaard als intern ontwerparchief: alle ontwerpen uit de drie rondes, de animaties en de losse bestanden. Zonder code
toont de pagina alleen een codevraag; de bestanden geven dan 404. De code staat nergens in de broncode: in
`worker/bijbelreis-app.ts` staat alleen haar SHA-256 (`ONTWERP_HASH`). De pagina heeft `noindex`, wordt niet bewaard in
tussenopslag (`private, no-store`) en staat niet in de sitemap.

Een nieuwe code instellen: kies een willekeurige code van 16–64 letters en cijfers, bereken
`sha256("ontwerp|" + code)` en zet die waarde in `ONTWERP_HASH`.

| Bestand | Wat |
|---|---|
| `merk/archief/merk.js` | Alle ontwerpen (A–E, F–J, H, H1, H2, H3). H3 komt uit de centrale bron |
| `merk/archief/animatie.js` | De animaties van alle ontwerpen |
| `merk/archief/kameel-ronde1.js` | De kameel van de eerste ronde, bevroren, alleen om te vergelijken |
| `merk/archief/bestanden.js`, `export/` | De losse bestanden per ontwerp |
| `merk/archief/index.html`, `studio.css`, `studio.js` | De ontwerpstudio |
| `scripts/ontwerp-export.mjs` | Schrijft de bestanden van het archief weg |
| `tests/bijbelreis-ontwerp.test.ts` | Afscherming, geldige SVG's, de loop van de dromedaris |

De map `merk/` staat bewust **buiten `public/`**: het archief komt daardoor niet in de sitemap en niet in de iOS-app.
`scripts/embed-assets.mjs` neemt de bron mee in de Worker van bijbelreis.nl onder `/ontwerp/…` en het archief onder
`/ontwerp/archief/…`, achter de toegangscode.

# Ontwerpgeschiedenis

Wat hieronder staat, beschrijft de ontwerprondes die tot H3 leidden.

## De kameel

Uitgangspunt is de bestaande kameel (kijkt naar rechts, vriendelijk), opnieuw getekend als dromedaris: één bult, lange
poten, een lange hals die laag uit de borst komt, een kleine kop. Twee versies uit dezelfde vormen: het silhouet voor
het beeldmerk en een uitgewerkte versie met zadeldek en oog.

De loop is een **telgang**: de twee poten aan dezelfde kant gaan samen naar voren, de achterpoot een fractie eerder.
Elke poot heeft drie delen (boven, onder, voetzool); de hoeken komen uit het pad van de voet. Een voet die staat, blijft
op zijn plek op de grond; de voorknie buigt naar voren, de hak naar achteren; de romp deint licht mee. De tests rekenen
dit na (voeten op de grond, geen glijden, telgang).

## De vijf ontwerpen

| | Naam | Kern | Sterk | Let op |
|---|---|---|---|---|
| A | De leidende ster | Alleen de ster, in facetten als een kompasroos | Helder op elk formaat, ook 16 px | Een losse vierpuntige ster is ook het gangbare pictogram voor AI-functies |
| B | De kameel in de ster | Volle ster, kameel uitgespaard | Eén vorm, werkt in één kleur | Kameel klein; als favicon niet te zien |
| C | De wandelende kameel | Ster blijft het merk, kameel loopt door de onderste straal | Eigen én herkenbaar; sterk op licht | Onder 32 px loopt de kameel dicht |
| D | De reis naar het licht | Ster, kameel en een dunne horizon | Vertelt het meeste; mooi openingsbeeld | Meer tafereel dan logo; zwak op klein formaat |
| E | Het levende beeldmerk | Ster met rond venster waarin de kameel loopt | Rijkst; kameel kan blijven wandelen | Meeste details |

**Advies (Claude):** C als beeldmerk, A als kleinste vorm (favicon en maten onder 32 px). E als alternatief wanneer de
doorlopende animatie op de website het belangrijkst is. De keuze is aan Martijn.

Kleuren: nacht `#241638`, goud `#d4a94b` (licht `#ecd189`, diep `#b98c33`), papier `#f8f4ec`. Op een lichte achtergrond
is de ster dieper goud (`#b3852a`) en de kameel paars, omdat helder goud op papier te weinig contrast heeft. Elk
ontwerp heeft ook een versie in één kleur.

## Ronde 2: ster en kameel als één beeldmerk (F–J)

Terugkoppeling Martijn op ronde 1: de ster van A is mooi, elegant en stijlvol; de integratie van de kameel in B is
inhoudelijk sterker; bij C lijkt de kameel voor de ster geplakt; bij E is de extra cirkel niet mooi. Opdracht: vijf
varianten waarin ster en kameel één beeldmerk vormen, de ster duidelijk een ster (geen ruit), zonder cirkel, horizon of
kader: de ster zelf is het kader waarbinnen de kameel loopt.

| | Naam | Ster | Afwerking | Kameel (breedte t.o.v. het vlak van 512) |
|---|---|---|---|---|
| F | De ster van A, met kameel | precies A: 152 × 184, één boog per kwart | facetten als A | 84 (16 %) |
| G | De sierlijke ster | 210 × 246, slanke punten, voller hart (`sterSlank`) | goud in één verloop | 163 (32 %) |
| H | De ster in facetten | 240 × 240, slanke punten | zachte facetten | 165 (32 %) |
| I | De stille ster | 204 × 244, één boog per kwart | één vlak goud | 148 (29 %) |
| J | De ster waarin hij loopt | 250 × 205 (liggend), slanke punten | goud in één verloop | 165 (32 %) |

- **Ster of ruit:** het punt halverwege een zijde ligt bij een ruit op 0,50 van de punt. Bij B was dat 0,42 (werd als
  ruit ervaren); F–J blijven onder 0,37, A zit op 0,27. De test bewaakt dit.
- **Hoe groot past de kameel?** Uitgerekend: de omtrek van de kameel is bemonsterd en per stervorm is de grootste schaal
  en de beste plek gezocht waarbij hij volledig binnen de ster valt met 8 eenheden goud eromheen. Zo ver mogelijk naar
  het midden geschoven kostte nog geen 2 % grootte. In de exacte ster van A past hij maar op 16 % van de breedte.
- **Uitsparing:** in de stilstaande bestanden is de kameel een echt gat (SVG-masker), dus doorzichtig op elke
  achtergrond. In beweging is hij een vorm in de kleur van de achtergrond, afgesneden op de ster: dat ziet er hetzelfde
  uit en beweegt in elke browser betrouwbaar. Het losse ‘wandelend’-bestand hoort daarom op een vlak in die kleur.
- **Kleine formaten** (op echte pixels bekeken): bij G–J is de kameel herkenbaar vanaf ongeveer 40–48 pixels; daaronder
  is hij een donker vlekje en onder 32 pixels blijft alleen de ster over. Bij F is hij pas vanaf ongeveer 120 pixels te
  zien.
- **Advies (Claude):** G als beeldmerk, I als eenvoudige vorm ernaast (klein, één kleur, drukwerk).

### De kameel, verder verfijnd

Hals: komt laag uit de borst, buigt naar voren en draagt de kop hoog (onderkant licht bol, bovenkant hol). Kop: fijner,
met voorhoofd, rechte neus en onderlip. Bult: ronder. Poten: slanker, met een lichte spierbolling in de onderarm.
Staart: eindigt in een kwastje. De loop (telgang, voetpad) is ongewijzigd.

## Animaties

1. De kameel loopt de ster binnen en komt tot stilstand (B).
2. De kameel loopt door de ster; de ster licht op (C).
3. De ster ontstaat terwijl de kameel zijn reis vervolgt (D).
4. Doorlopend: de kameel blijft wandelen in het beeldmerk (E; kan ook bij B, C en D).
5. A: de ster komt op. Plus een openingsbeeld voor de app (beeldmerk, daarna de naam).
6. Ronde 2 (F–J), **door de ster**: de kameel wordt aan de ene zijde van de ster zichtbaar, loopt door het hart en
   verdwijnt aan de andere zijde. De baan loopt tussen de punten; aan het begin en eind (waar de ster te smal is om een
   kameel te tonen) is hij onzichtbaar en wordt hij al lopend zichtbaar. De herhaling valt in dat onzichtbare stuk, dus
   er is geen sprong te zien. Eén rondgang duurt 8–10 seconden. Als opening loopt hij de ster in en blijft hij staan.

Elke animatie eindigt exact in het stilstaande beeldmerk. Bij ‘verminder beweging’ speelt niets vanzelf. Het app-icoon
is altijd de stilstaande versie.
