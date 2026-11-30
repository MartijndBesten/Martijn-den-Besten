# Bijbelreis – nieuw beeldmerk en reisgenoot (ontwerpfase)

Opdracht Martijn, 30 november 2026: de gouden vierpuntige ster uit de kop van de site en de kameel uit de atlas
samenbrengen tot één beeldmerk in dieppaars en warm goud; de kameel verfijnen; vijf ontwerpen uitwerken met animaties
en ze tonen in een tijdelijke, afgeschermde ontwerpstudio.

**Stand:** de ontwerpen staan klaar om te kiezen. **Er is niets vervangen**: het logo, de favicon en het app-icoon op de
site en in de App Store zijn ongewijzigd, en de lopende App Store-publicatie (1.0.0) loopt door.

## Bekijken

`https://bijbelreis.nl/ontwerp` – alleen met de toegangscode (Martijn heeft de link met code). Zonder code toont de
pagina alleen een codevraag; de bestanden van de studio geven dan 404. De code staat nergens in de broncode: in
`worker/bijbelreis-app.ts` staat alleen haar SHA-256 (`ONTWERP_HASH`). De pagina heeft `noindex`, wordt niet bewaard in
tussenopslag (`private, no-store`) en staat niet in de sitemap.

Een nieuwe code instellen: kies een willekeurige code van 16–64 letters en cijfers, bereken
`sha256("ontwerp|" + code)` en zet die waarde in `ONTWERP_HASH`.

## Waar staat wat

| Bestand | Wat |
|---|---|
| `ontwerp/kameel.js` | De reisgenoot: vormen, de loop (telgang) en de CSS-loop voor losse bestanden |
| `ontwerp/merk.js` | De ster, de kleuren en de vijf ontwerpen A–E; beeldmerk, app-icoon en favicon uit één tekening |
| `ontwerp/animatie.js` | De animaties per ontwerp en het doorlopend wandelen |
| `ontwerp/bestanden.js` | De losse bestanden per ontwerp (SVG) |
| `ontwerp/index.html`, `studio.css`, `studio.js` | De ontwerpstudio |
| `scripts/ontwerp-export.mjs` | Schrijft de bestanden weg: `node scripts/ontwerp-export.mjs <map> [--png] [letters]` |
| `tests/bijbelreis-ontwerp.test.ts` | Afscherming, geldige SVG's, de loop van de kameel |

De map `ontwerp/` staat bewust **buiten `public/`**. Daardoor komt de studio niet op de hoofdsite, niet in de iOS-app en
niet in de offline-lijst van de atlas. Alleen `scripts/embed-assets.mjs` neemt de `.html`, `.css` en `.js` uit die map
mee in de Worker van bijbelreis.nl, onder `/ontwerp/…`.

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

## Animaties

1. De kameel loopt de ster binnen en komt tot stilstand (B).
2. De kameel loopt door de ster; de ster licht op (C).
3. De ster ontstaat terwijl de kameel zijn reis vervolgt (D).
4. Doorlopend: de kameel blijft wandelen in het beeldmerk (E; kan ook bij B, C en D).
5. A: de ster komt op. Plus een openingsbeeld voor de app (beeldmerk, daarna de naam).

Elke animatie eindigt exact in het stilstaande beeldmerk. Bij ‘verminder beweging’ speelt niets vanzelf. Het app-icoon
is altijd de stilstaande versie.

## Na de keuze

1. Gekozen ontwerp verder verfijnen (maatvoering kleine formaten, eventueel de ster in de kop gelijk trekken).
2. Doorvoeren: `public/bijbelreis/favicon.svg`, de iconen (`scripts/bijbelreis-iconen.mjs`), `apple-touch-icon.png`,
   het manifest, de kop van de atlas en de gemeentepagina, `og.jpg`, het app-icoon in
   `apps/ios/ios/App/App/Assets.xcassets` en de schermafbeeldingen voor de winkel. Het app-icoon wijzigen vraagt een
   nieuwe app-versie.
3. De studio en de route `/ontwerp` verwijderen (map `ontwerp/` naar de definitieve plek of weg, het blok in
   `worker/bijbelreis-app.ts`, de regels in `scripts/embed-assets.mjs`).
