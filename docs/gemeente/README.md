# Bijbelreis – Reis met ons mee (gemeenteomgeving)

Eerste gemeente: **Sionkerk Houten** op `https://bijbelreis.nl/sionkerk`, beheer op `https://bijbelreis.nl/sionkerk/beheer`.
Ontwikkeld door Denckh. Begonnen 29 november 2026 (eerste adventszondag). Status en open punten: [HANDOFF.md](HANDOFF.md).
**Definitieve acceptatielijst (01-12-2026)** met per onderdeel status, testresultaat en resterende blokkade, en de
zondagsroute: `projects/bijbelreis-sionkerk/ACCEPTATIE.md` in de workbench-repository (ook op `main`).

## Besluit 2 december 2026: vereenvoudigd beheer

Standaardscherm ‘Deze week’, één handeling om goed te keuren en te publiceren (ook meerdere preken), alleen gewijzigde
onderdelen bij wijzigingen, test-/QA-preken apart, bezoekersnavigatie alleen met echte gepubliceerde diensten.
Volledig: [beheer-week.md](beheer-week.md). Streven: ≤ 5 minuten actieve beheertijd per zondag.

## Besluiten 1 december 2026 (kort)

- **Eén preek per zondag** als voorkeurswerkwijze (bij voorkeur de eigen predikant; Martijn kiest). Eén centrale preek
  en één weekthema; het woensdagmoment hoort bij de centrale preek. Meerdere preken blijven technisch mogelijk.
  Zie [automatisering.md](automatisering.md#voorkeurswerkwijze-één-preek-per-zondag-besluit-martijn-1-december-2026).
- **Preekverwerking:** de uitwerking blijft via Martijns eigen Claude-abonnement; terugplaatsen met één knop.
  Automatisch herkennen van kerkdienstopnamen is voorbereid en staat uit tot de kerk toestemming geeft. De redactionele
  eindcontrole blijft bij Martijn.
- **Illustraties:** Johannes de Doper met een vast eigen uiterlijk; geen moderne voorwerpen in Bijbelse taferelen; de
  plaat toont wat de bladzijde vertelt; gepubliceerde platen alleen vervangen als de nieuwe aantoonbaar beter zijn
  (zie [kwaliteitscontrole-2026-12-01.md](kwaliteitscontrole-2026-12-01.md)).
- **Voorleesstem:** de zeven kandidaten blijven in de Luisterstudio; Martijn laadt het tegoed
  ([voorleesstem.md](voorleesstem.md#wat-er-nodig-is)) en kiest zelf de stem.
- **AI-budget:** 10.000 neurons per dag is een harde grens (zie Kosten).

## Wat het is

De zondagse preek, door de week uitgewerkt voor vier groepen: **Kinderen** (4–7 en 8–11), **Tieners**, **Volwassenen**
en **Verdieping** (ook voor ouderen: grote letters, voorlezen, printbaar). Daarnaast het woensdagmoment **Even
stilstaan**, **De reis** (kerkelijk jaar en Bijbelse tijdlijn), een **kleurplaatmaker** en een gemodereerd **prikbord**.
Geen account nodig voor bezoekers.

## Architectuur

| Onderdeel | Waar |
| --- | --- |
| Pagina's | `public/bijbelreis/gemeente/` (vanilla JS, geen framework, zelfde CSP als de atlas). `index.html` (alle openbare routes), `beheer.html` |
| Routering | Worker `bijbelreis` (`worker/bijbelreis-app.ts`): `/<kerk>` en `/<kerk>/…` → `gemeente/index.html`; `/<kerk>/beheer` → `beheer.html`; `/api/g/<kerk>/…` → `worker/gemeente/api.ts` |
| Gemeenten | `BIJBELREIS_GEMEENTEN` in `shared/bijbelreis.ts` + een rij in `gm_kerk`. Een nieuwe kerk krijgt een eigen adres, beheersleutel, instellingen, preken en prikbord; alle query's filteren op `kerk` |
| Database | Eigen D1 **`bijbelreis-gemeente`** (binding `GDB`, EU-jurisdictie), los van `martijndenbesten` (webshopgegevens). Migraties: `migrations-gemeente/` |
| AI | Workers AI (binding `AI`): transcriptie `whisper-large-v3-turbo`, uitwerking `gpt-oss-120b`, kleurplaat `flux-1-schnell` (standaard uit). Hard dagbudget in `worker/gemeente/ai.ts` |
| Inhoud | JSON per preek (`gm_preek.inhoud`), schema en controles in `worker/gemeente/inhoud.ts`. De opdracht voor een taalmodel: `worker/gemeente/opdracht.ts` |
| iOS-app | De gemeentepagina zit in de app (`apps/ios/scripts/maak-webmap.mjs`, eigen CSP: alleen `https://bijbelreis.nl`), ingang onder ‘Voor ouders en leiders’ → Gemeente. Inhoud komt live van de API: geen nieuwe build per preek |
| Opruimen | Cron `23 2 * * *` op de Worker `bijbelreis` → `ruimGemeenteOp` |

### Zichtbaarheid en workflow

`Concept → Gegenereerd → Gecontroleerd → Goedgekeurd → Ingepland → Gepubliceerd` (+ `Ingetrokken`). Server-side
afgedwongen: van Concept/Gegenereerd kan niet rechtstreeks naar Goedgekeurd of Gepubliceerd. Publiceren kopieert de
inhoud naar `gepubliceerd_inhoud`; een latere wijziging zet de status terug op Gecontroleerd en de gepubliceerde versie
blijft zichtbaar tot opnieuw is gepubliceerd. Elke wijziging en statusovergang is een versie (`gm_preek_versie`) en kan
worden hersteld. Het woensdagmoment wordt door de API pas meegestuurd vanaf `woensdag.vanaf`.

Zolang `instellingen.openbaar` uit staat, ziet alleen de ingelogde beheerder de inhoud (voorvertoning op het echte
adres); bezoekers zien ‘Binnenkort’ en de pagina's hebben `noindex`.

Illustraties volgen de preek: gepubliceerd betekent dat alle illustraties van die preek openbaar zijn; concept betekent
afgeschermd. Er is geen zichtbaarheid per illustratie (zie ‘Illustraties: altijd heel in beeld’).

### Herkomst van tekst

Elke tekst heeft een zichtbaar label: **Bijbeltekst** (letterlijk HSV, met verwijzing), **Uit de preek** (alleen
uitspraken die in de bron staan; `controleerInhoud` waarschuwt als een ‘predikant’-uitspraak niet in de bron voorkomt),
**Samenvatting van de preek**, **Uitleg** (aanvullend) en **Verwerking** (vragen, opdrachten, gebeden). Elke pagina sluit
af met een verantwoording (en, als het zo is, dat AI is gebruikt).

## Beheer: een preek toevoegen

1. `bijbelreis.nl/sionkerk/beheer` → inloggen met de beheersleutel → **Nieuwe preek** (datum, dienst, Schriftgedeelte).
2. **Bron**: plak een transcriptie of aantekeningen, of kies een audiobestand / neem op. Een audiobestand mag de
   opname van de hele dienst zijn (bijvoorbeeld de MP3 van kerkdienstgemist.nl): het beheer toont een speler en vraagt
   **welk deel de preek is** (begin en einde, met de knoppen ‘De preek begint hier’ / ‘eindigt hier’ of als tijd), met
   wat dat van het dagbudget kost. Alleen dat deel wordt naar 16 kHz mono omgezet en in stukken van 60 s via Workers AI
   uitgeschreven. Een lange MP3 wordt in delen gelezen (geen vol geheugen); een minuut die mislukt, wordt vanzelf
   opnieuw geprobeerd; is het dagbudget op, dan blijft wat klaar is in het tekstvak staan en gaat ‘Ga verder vanaf
   minuut N’ verder waar het stopte (zolang het venster open is). Code: `public/bijbelreis/gemeente/uitschrijven.js`,
   tests: `e2e/bijbelreis-uitschrijven.spec.ts`, `tests/gemeente-uitschrijven.test.ts`. **Bron opslaan.**
3. **Uitwerking**: aanbevolen is *Kopieer de opdracht* → plak in Claude/ChatGPT → plak het antwoord terug →
   *Antwoord inlezen*. Dat geeft een volledige uitwerking met een storyboard bij elke bladzijde. *Snelle opzet met
   Workers AI* werkt, maar levert te weinig voor publicatie (proef 30-11-2026: kinderverhalen van één zin per
   bladzijde, lege storyboards, kleurplaatscènes overgenomen uit het voorbeeld in de opdracht; duur bijna drie
   minuten). Beide worden status **Gegenereerd**, met waarschuwingen (verwijzingen, toeschrijving).
   **Platen:** per bladzijde *Teken deze plaat*, of in één keer *Teken alle ontbrekende platen* (na elkaar; een plaat
   duurt één tot vier minuten, gemeten 30-11-2026). Er wordt niets vanzelf gekozen: elke plaat beoordeel en kies je zelf.
4. **Controleren**: alle velden staan als formulier (of als JSON). Bekijk per groep met de knoppen *Bekijk: …* (je ziet als
   beheerder ook concepten). Opslaan met ‘Ik heb alles gecontroleerd’ → **Gecontroleerd**.
   **Controlelijst** (vaste 10 punten, kwaliteitsronde 29-11-2026): theologie, Bijbelverwijzingen en citaten, niets
   verzonnen van de predikant, herkomst, taal, kinderen 4–7 en 8–11, tieners/volwassenen/verdieping, Even stilstaan,
   prentenboek en voorlezen, kleurplaten. Afvinken maakt geen nieuwe versie; het beheer toont of er daarna nog iets is
   gewijzigd. Automatische meldingen bovenaan (verwijzingen, toeschrijving, taalregel, Engelse woorden, prentenboek zonder
   plaat of met te lange bladzijde, geen kleurplaat gekozen, gelijke teksten volwassenen/verdieping).
   **Eén onderdeel opnieuw** laten schrijven (met een aanwijzing): de rest blijft staan, de vorige versie blijft bewaard,
   de status gaat terug naar Gegenereerd. Platen en kleurplaten opnieuw tekenen kan per bladzijde/scène; voorlezen kan per
   bladzijde worden ingesproken.
   De **illustraties** worden vanzelf klaargezet voor de website (snelle versies); bovenaan staat of ze alle aanwezig en
   gecontroleerd zijn. Publiceren kan pas als dat zo is (zie ‘Illustraties: altijd heel in beeld’).
5. **Goedkeuren** (staat er in de controlelijst nog iets open, dan vraagt het beheer eerst of je zeker bent; de beslissing
   blijft bij de redactie) → **Nu publiceren** of **Inplannen** (datum/tijd). Het woensdagmoment verschijnt daarna vanzelf op
   `woensdag.vanaf` (standaard woensdag 07:00).
6. Terugdraaien: **Intrekken**, of een eerdere versie **Herstellen** (daarna opnieuw goedkeuren).

Twee diensten op één zondag: maak twee preken met dezelfde datum (ochtend/middag). Ze verschijnen naast elkaar, met een
keuze per groep, en als twee stippen naast elkaar op de reis.

Klaarzetten vanuit een bestand (ontwikkelaar): `GM_SLEUTEL=… node scripts/gemeente-vul.mjs <url> sionkerk inhoud.json bron.txt <datum> <dienst> "<schrift>"` (status hoogstens Gecontroleerd).

## Taal (besluit Martijn, 29 november 2026)

Geldt voor website, app, beheer en alle (automatisch) gegenereerde teksten:

- **Nooit** het woord ‘etappe’ of ‘etappes’, ook niet als beeld voor de reis.
- Natuurlijke, toegankelijke taal die past bij de kerkelijke omgeving: ‘deze zondag’, ‘deze week’, ‘samen verder’,
  ‘reis met ons mee’. Geen marketingtaal of modewoorden.
- **Korter in de eerste instantie**: eerst de kern in één of twee zinnen, met ‘Lees meer’ voor wie verder wil
  (Verdieping blijft bewust uitgebreid).
- **Altijd ‘Heere’, nooit ‘Here’** (besluit Martijn 30-11-2026). Verder: ‘daarom wordt’, ‘is getrouwd met’, ‘Hij vergeeft
  zonden’, ‘gevangenzetten’ en verwanten aaneen (taalregel in de AI-opdracht). ‘Here’ wordt na genereren automatisch
  ‘Heere’ (niet in de Engelse opdrachten aan het beeldmodel); bij handmatige tekst waarschuwt het beheer.
- **‘Jezus’ in het verhaal voor 8–11** mag blijven (besluit Martijn 30-11-2026); niet omzetten naar ‘de Heere Jezus’.

Borging: regel 12 in de AI-opdracht (`worker/gemeente/opdracht.ts`), automatische vervanging plus melding na genereren
(`zuiverTaal` in `worker/gemeente/inhoud.ts`), een waarschuwing in het beheer bij handmatige tekst (`controleerInhoud`),
en een test die de hele voorkant (`public/bijbelreis`) op het woord controleert (`tests/gemeente-voorkant.test.ts`).

## Inhoudelijke kwaliteitsregels (controle Tweede Advent, 06-12-2026)

Martijn liet de uitwerking van 6 december inhoudelijk controleren (theologie, leeftijd, spellen, beeld). De punten die
voor elke week gelden, staan hier één keer; in de AI-opdracht staan ze als regel 19 (`worker/gemeente/opdracht.ts`).

**Herkomst.** Komt de bron uit een transcriptie (spraakherkenning), dan heten de citaten ‘Uitspraken uit de
preektranscriptie’, met de vermelding dat ze niet aan de hand van de geluidsopname zijn gecontroleerd (`meta.opmerking`,
zichtbaar in de verantwoording). De transcriptie zelf blijft ongewijzigd bewaard; samenvatting en verwerking staan apart.
Bijbeltekst en uitleg van de predikant worden in de tekst onderscheiden (‘zoals de dominee Jesaja 40 uitlegde’). Wat niet
uit de preek komt (bijvoorbeeld uit het avondmaalsformulier), heet *redactionele verdieping*.

**Theologie.** Chronologie controleren (wanneer sprak de profeet, wanneer gebeurde het; geboorte vóór het optreden van
Johannes). Lijden, ziekte, depressie of Gods afwezigheid niet vanzelf koppelen aan eigen zonde. Troost is niet ‘alle
problemen weg’. Bekering en zelfbeproeving zijn geen eigen verdienste. Avondmaal: zelfbeproeving, toegerekende
gerechtigheid in Christus, verzoening met de naaste, ‘niet voor wie zichzelf volmaakt heeft gemaakt’. In advent ook de
wederkomst. ‘Heere’ en hoofdletters voor God (Hij, Zijn); ‘HEERE’ alleen in HSV-citaten.

**Spellen.** Iedere uitwerking gaat vóór het opslaan door `node scripts/gemeente-spelcheck.cjs <inhoud.json>`: de echte
code van de site plaatst de woordzoekers en controleert quiz, memory (plaatjes), sleep, volgorde en aanvullen. Het
goede antwoord staat in de quiz niet vast op één plek: de site schudt de opties bij elke weergave (`activiteiten.js`).
Afleiders voor 8–11 moeten aannemelijk zijn. Tieners krijgen geen goed/fout-spel over persoonlijke keuzes, maar een
reflectie (`type: reflectie`).

**Preekschrijfkaarten.** De site vult de kaarten van de kerk aan en neemt hun opdrachten niet één op één over; thematische
overlap is bewust. De kaart 9–13 staat ook bij Tieners (voor 12- en 13-jarigen).

**Woensdag.** Eerst één gezinsmoment van 5 tot 10 minuten (`woensdag.gezin`, één stap per regel, met de Bijbeltekst van
de groep waarnaar de stappen verwijzen), daarna ‘Verder per leeftijd’. Lange onderdelen bij Volwassenen zijn uitklapbaar.

**Illustraties** (aanvulling op ‘Illustraties: vaste regels’ in `kwaliteitscontrole-2026-12-01.md`):

- Nooit God, de Heere Jezus of engelen, ook niet als silhouet, van achteren, als lichtgestalte of schaduw. Een plaat
  waarin naar de Heere Jezus wordt gewezen, toont een lege weg of verte.
- Iedere getekende plaat wordt bekeken voordat hij wordt gekozen: past hij bij de bladzijde, klopt de tijd (geen
  wandlampen, glazen ramen, sokken of moderne kleding in een Bijbelse scène), dezelfde stijl, geen letters (ook niet op
  een boekrol). De omslagafbeelding wordt op telefoon en computer bekeken (uitsnede).
- Vaste personages staan in de tekenstijl met een naam (‘John: John the Baptist’). Zonder naam wordt de hele tekenstijl
  één personage en komt die persoon ook op platen waar hij niet hoort. Eén voorbeeldplaat mag voor 4–7 en 8–11 samen.
- Een voorbeeldplaat bepaalt ook de houding: bij een bladzijde waar de houding de kern is (wijzen, roepen) geen
  referentie gebruiken; het vaste uiterlijk van Johannes komt dan uit de tekst.
- ‘Bijbelse tijd’ somt geen voorwerpen meer op; daarvoor zette het model huizen, kruiken en lampen in elk landschap
  (`BIJBELTIJD` in `prent.ts`). Een weg in een Bijbelse scène is ‘unpaved, packed earth’.
- De kleurplaatregel noemt geen maan of sterren meer als voorbeeld; daardoor stonden die op elke kleurplaat, ook overdag
  naast de zon (`KLEURPLAAT_STIJL`).
- Een bladzijde over ‘jij mag een ander troosten’ mag een scène van nu zijn (`tijd: "nu"`, meisjes in rok of jurk).

## Prikbord en privacy

- Ouders sturen een foto in (camera of fotokiezer, ook in de app), snijden bij, bevestigen drie punten (alleen de tekening,
  geen namen/personen, toestemming als ouder) en versturen. De browser maakt een nieuwe JPEG; de server
  (`worker/gemeente/beeld.ts`) accepteert alleen een geldige JPEG ≤ 1,7 MB, ≤ 4096 px, en verwijdert alle APPn-blokken
  behalve JFIF en commentaar (EXIF/GPS, XMP, ICC, IPTC).
- Elke inzending gaat naar de **wachtrij**. Goedkeuren, afwijzen (beeld direct gewist) of verwijderen in het beheer.
- Bezoekers kunnen een tekening **melden**: die verdwijnt meteen en komt terug in de wachtrij. Geen reacties, profielen of
  berichten.
- Inzenders krijgen een **nummer en verwijdercode** (ook lokaal bewaard onder ‘Mijn inzendingen’) en kunnen zelf
  verwijderen.
- Bewaren: niet beoordeeld 30 dagen; afgewezen direct zonder beeld, regel na 30 dagen weg; goedgekeurd 365 dagen
  (instelbaar). Opruimen dagelijks via cron.
- Misbruik: begrenzing per bezoeker met een HMAC van IP + dag (het IP-adres zelf wordt niet bewaard).
- Het prikbord zelf staat **uit** tot de beheerder het opent (`prikbord_open`).

## Bezoekentelling (verzoek Martijn, 09-12-2026)

De pagina's op de website (niet het beheer, niet de app) tellen bezoeken met hetzelfde cookieloze `bezoek.js` als de
atlas, plus welke onderdelen (start, kinderen, woensdag, …) er zijn geopend, niet welke preek. Tabel `gm_bezoek`
(`migrations-gemeente/0003_bezoek.sql`), 400 dagen bewaard. De cijfers staan in het Denckh-dashboard via
`GET /api/dashboard/bezoek` (met sleutel). Alles: `docs/bijbelreis-bezoek/README.md` §7.

## Startpagina: beweegt mee met de week (besluit Martijn, 30-11-2026)

Geen ‘Begin bij deze zondag’ meer (op maandag onduidelijk). `public/bijbelreis/gemeente/weekbeeld.js` rekent uit de
gepubliceerde preken, de datum (Europe/Amsterdam) en het kerkelijk jaar het beeld van de week uit; `home()` toont alleen
wat er is. Geldt het hele kerkelijk jaar, op de website en in de app (zelfde code).

- **Kerkelijke week**: zondag t/m zaterdag, genoemd naar die zondag, met datumbereik (‘Week van de eerste adventszondag’,
  ‘29 november – 5 december’).
- **Deze week**: gepubliceerde preken van die zondag t/m vandaag (ook een doordeweekse dienst: Kerst, Biddag,
  Hemelvaartsdag); thema en Bijbelgedeelte staan direct in de kop. Standaardknop: **Ontdek de preek van deze week**.
- **Zondag** (of een dag met een dienst): ‘Vandaag in de kerk’, de dienst(en) van vandaag voorop (ochtend, middag, avond).
- **Woensdag**: zodra het woensdagmoment zichtbaar is (standaard 07:00) krijgt **Even stilstaan** de hoofdknop en staat
  het direct onder de kop. Daarvoor en op zondag–dinsdag niet zichtbaar (niet gepubliceerd = niet tonen).
- **Zaterdag**: ‘Morgen: …’ met **Bereid je voor op zondag**, alleen als er voor morgen al een gepubliceerde preek is.
- **Nog niets gepubliceerd deze week** (zondagochtend, maandag): ‘De laatste preek’ blijft bereikbaar met **Lees de
  laatste preek**; er verschijnt geen lege of aangekondigde sectie.
- **Sfeerbeeld** (verzoek Martijn 30-11, ‘mooier’): `heldbeeld.js` tekent per periode één landschap in SVG (advent met
  per week meer licht boven de stad, Kerst met de stal, een winterlandschap voor de weken daarna (geen Epifanie: die periode kent de Sionkerk niet), lijdenstijd, Goede Vrijdag met drie kruisen op de
  heuvel, Pasen met het lege graf, Hemelvaart, Pinksteren met de duif, gewone tijd, laatste zondag). Geen tekst in beeld,
  geen afbeelding van de Heere Jezus; sterren twinkelen niet bij ‘minder beweging’. De tekenset is de terugval.
- Tests: `tests/gemeente-voorkant.test.ts` (alle weekdagen, nieuwe zondag zonder publicatie, woensdag vóór/na 07:00,
  zaterdag met/zonder preek voor morgen, Kerst op vrijdag, middernacht en zomertijd, weeknamen door het jaar).

## Per preek: headerafbeelding, terugblik, downloads en een bijzondere week (Tweede Advent, 06-12-2026)

Alles is optioneel en alleen zichtbaar als de gepubliceerde uitwerking het bevat; zonder deze velden verandert er niets.

- **Headerafbeelding** (`inhoud.held`: `prompt`, `alt`, `tijd?`, `beeld_id`): één breed landschap bij de preek, bovenaan
  de startpagina zolang dit de preek van de week is. Tekenen en kiezen in het beheer (kaart ‘Headerafbeelding op de
  startpagina’; `POST /preek/:id/plaat {held:true}`, `POST /preek/:id/plaatkies {held:true,id}`). Huisstijl en verboden
  in `prent.ts` (`HELD_STIJL`, `heldOpdracht`): geen tekst, geen God of engelen, mensen hooguit klein in de verte. Telt als
  illustratie: snelle versies (768/1024) en de controle vóór publicatie gelden ook hier. De voorkant laadt hem via
  `GM.platen.laad` over het SVG-landschap heen (adventskaarsen blijven erop); lukt laden niet, dan blijft het landschap.
- **Terugblik** (`inhoud.terugblik`, ≤ 500 tekens): korte tekst onder ‘De preek van deze week’, met een link naar de
  centrale preek van de vorige zondag (`weekbeeld.terugblik`). Alleen als de tekst er is; geen automatische tekst.
- **Downloads** (`inhoud.bijlagen`, bijv. de preekschrijfkaarten): PDF, JPEG of PNG tot 1,9 MB, geüpload in het beheer
  (kaart ‘Downloads bij de preek’; `POST /preek/:id/bijlage`, echte bestandskop verplicht). Opgeslagen in `gm_kleurplaat`
  (soort `bijlage`) en via `/media/<id>` openbaar zodra de preek gepubliceerd is (daarvoor 404). `voor`: `jong`/`oud`
  (Kinderen, beide getoond, eigen niveau eerst), `tieners`, `volwassenen` of `alle`. **Niet in de app**: daar kan niet
  geprint worden en opent een PDF buiten de app (zelfde keuze als de printknop bij Verdieping). Geen persoonsgegevens.
- **Bijzondere week voor volwassenen** (`groepen.volwassenen.bijzonder`: `titel`, `inleiding`, `punten`, `vragen`,
  `gebed`): eigen blok vóór ‘Gebed’, bijvoorbeeld de voorbereiding op het Heilig Avondmaal. Herkomstlabel ‘Verwerking’.
- Tests: `tests/gemeente.test.ts` (headerafbeelding en downloads: afgeschermd in concept, publicatie vraagt snelle
  versies, daarna openbaar; nep-PDF, te groot, zonder sessie geweigerd), `tests/gemeente-voorkant.test.ts` (terugblik).

## Lichtbeeld en gezinsmoment (Derde Advent, 13-12-2026)

Beide optioneel; zonder deze velden verandert er niets.

- **Lichtbeeld** (`inhoud.lichtbeeld`: `titel`, `intro`, `stappen[]` met `fase`, `kop`, `tekst`, `jong?`, `ref?`, en
  `slot`): een interactieve beeldreis in stappen bij het centrale beeld van de preek (13-12: ‘een wereld met een scheur
  waardoor Gods licht valt’). Vaste fasen: `donker`, `gebed`, `opening`, `komst`, `kruis`, `wederkomst`. Per fase één
  beeld (`public/bijbelreis/gemeente/lichtbeeld/<fase>.webp`, 1280 × 768, samen ca. 230 kB); `lichtbeeld.js` legt ze op
  elkaar en laat ze overvloeien, wat eerder verscheen blijft staan. Geen AI-beeld: de beelden komen uit de eigen
  tekenaar in `scripts/lichtbeeld/` (zie hieronder). Geen tekst in het beeld, nooit God, de Heere Jezus of engelen:
  kruis, leeg graf en Bethlehem met één verlicht venster als tekens. Bediening met Vorige/Volgende, genummerde stappen
  (44 px) en vegen; de tekst staat in een `aria-live`-paneel en het beeld heeft per fase een beschrijving
  (`aria-label`); geen overgang bij ‘minder beweging’; niet op papier. De adventskaarsen (losse SVG op de voorgrond)
  volgen de adventsweek van de preekdatum. Kinderen 4–7 zien `jong`. Getoond op preekpagina, Kinderen, Tieners en
  Volwassenen. Een andere preek met een ander centraal beeld vraagt eigen beelden, niet alleen andere teksten.
- **Tekenaar en film** (`scripts/lichtbeeld/`, verzoek Martijn 13-12-2026: filmische kwaliteit, geen eenvoudige
  SVG-vormen): `film.html` tekent de hele wereld in de browser met WebGL: een gesloten wolkendek uit ruis, de scheur
  als grillig ruismasker langs een schuine lijn (nooit symmetrisch), licht op de wolkenranden, lichtstralen via een
  radiale veeg vanuit de bron, heuvels in lagen met nevel, en licht dat op land, pad, stad, kruis en graf valt.
  `window.frame(t)` is volledig bepaald door de tijd. `#vorm=video` geeft de staande film voor WhatsApp-status
  (1080 × 1920, 42 s, met de teksten); `#vorm=site` de liggende beelden zonder tekst en kaarsen.
  `node scripts/lichtbeeld/site.cjs` schrijft de zes WebP-beelden opnieuw; `render.cjs` rendert de film beeld voor
  beeld (zie de kop van dat bestand voor het ffmpeg-commando). Draait zonder grafische kaart (SwiftShader), ca. 2,5 s
  per beeld per proces.
- **Film op de site** (verzoek Martijn 13-12-2026): onder het lichtbeeld staat de film als staande speler
  (`lichtbeeld/scheur-de-hemel-open.mp4`, 720 × 1280, H.264, 1,5 MB; poster `film-poster.webp`), zonder autoplay en met
  `preload="none"`. ‘Download’ voor iedereen; ‘Delen of bewaren’ alleen waar de browser bestanden kan delen
  (`navigator.canShare`, iPhone/Android) en opent het deelmenu (WhatsApp, Bewaar video). iPhones spelen af dankzij de
  deelverzoeken in `worker/bereik.ts`. De volledige versie (1080 × 1920, 10 MB) past niet in de Worker en staat niet
  online. Let op: de ingebedde site zit hiermee op ca. 9 van 10 MB (gzip); haal de film na de adventstijd weg als er
  ruimte nodig is.
- **Gezinsmoment** (`inhoud.gezinsmoment`: `titel`, `duur`, `intro`, `lezing`, `stappen[]`, `vraag_jong`, `vraag_oud`,
  `doen`, `gebed`): 5–10 minuten voor het hele gezin, op de preekpagina, bij Kinderen en bij Volwassenen.
- Tests: normalisatie in `tests/gemeente.test.ts`, voorkant (zes beelden zonder tekst, stappen, drie kaarsen) in
  `tests/gemeente-voorkant.test.ts`.

## Deelplaatje (verzoek Martijn, 06-12-2026)

Een gedeelde link naar `bijbelreis.nl/sionkerk` (WhatsApp, iMessage, mail) toont een eigen plaatje van de gemeente in
plaats van het kaartbeeld van de Bijbelreis: `public/bijbelreis/gemeente/og-sionkerk.jpg` (1200 × 630, `og:image` in
`gemeente/index.html`). Opbouw: dieppaars vlak met dubbele gouden haarlijn, beeldmerk, ‘Reis met ons mee’, ‘Sionkerk
Houten’ en het avondlandschap met kerkje uit `heldbeeld.js` in een gouden boogvenster. Vast plaatje (geen weekbeeld):
klopt altijd, ook bij een ingetrokken of nog niet gepubliceerde preek. Opnieuw maken (bijv. na een merkwijziging):
`node scripts/sionkerk-og.mjs` (alles uit `public/`, geen netwerk). Apps cachen voorbeelden per link: een al eerder
gedeelde link kan nog even het oude plaatje tonen.

## Kleurplaten bij de preek (kwaliteitsronde 29-11-2026)

Feedback Martijn: geen losse plaatjes op elkaar, meer kernwoorden uit de preek, mooi getekend. Daarom:

- **Scènes per preek** (`inhoud.kleurplaat.scenes`): drie of vier taferelen uit de preek of de Bijbeltekst waarin alles
  logisch bij elkaar hoort. Per scène een titel, kernwoorden, een Nederlandse beschrijving (storyboard) en een Engelse
  opdracht voor het beeldmodel. De AI-uitwerking levert ze mee (opdracht regel 17); de redactie past ze aan in het beheer.
- **Tekenen en kiezen** in Beheer → preek → *Kleurplaten bij de preek*: FLUX.2 [klein] tekent een staande lijntekening
  (864 × 1088, ≈ 105 neurons). Vaste regels in `worker/gemeente/prent.ts` (`KLEURPLAAT_STIJL` + `PRENT_VERBODEN`):
  zwarte lijnen op wit, geen grijs of schaduw, één tafereel zonder zwevende of gestapelde dingen, geen tekst, geen
  afbeelding van God, de Heere Jezus of engelen. Kandidaten zijn alleen voor de beheerder zichtbaar.
- **Controle** vóór kiezen (in het beheer genoemd): zwarte lijnen, geen tekst, geen vreemde of ontbrekende delen, past
  bij de preek en de leeftijd, genoeg ruimte om te kleuren, A4 staand.
- **Zichtbaar na publicatie**: de gekozen tekening staat in de inhoud (`beeld_id`), dus bezoekers zien hem pas als die
  inhoud is goedgekeurd en gepubliceerd. De pagina zet het beeld om naar zuiver zwart-wit voor printen en PDF.
- **Zelf maken** blijft als tweede keuze: kernwoorden (tot 24) als knoppen, getekend met de eigen tekenset (gratis,
  werkt altijd, ook zonder AI). Nieuwe motieven: zandloper (tijd) en boekrol (brief).

## Illustraties: altijd heel in beeld (besluit Martijn, 30-11-2026)

Melding: op de iPhone stond soms alleen de bovenste strook van een plaat in beeld, de rest bleef beige, en het voorlezen
liep al. De eerdere aanpak van die ochtend (platen één voor één, kleinere JPEG's, cache) maakte het sneller, maar haalde
de oorzaak niet weg.

**Oorzaak (onderzocht op de live site, 30-11-2026).** De opslag, de route en de cache waren in orde: alle 34 gepubliceerde
illustraties kwamen volledig aan (Content-Length gelijk aan de ontvangen bytes, einde van het bestand aanwezig, volledig
te decoderen; baseline-JPEG's van 133–335 kB uit de Cloudflare-cache). De fout zat in het tonen:

1. De pagina zette een `<img>` met het netwerkadres direct in beeld. Een baseline-JPEG wordt dan van boven naar beneden
   getekend terwijl hij binnenkomt: op een trage verbinding staat er een strook met daaronder de wachtkleur.
2. Valt de verbinding onderweg weg, dan blijft die strook staan. De browser meldt de plaat toch als geladen
   (`complete = true`, `naturalWidth = 1024`); er was geen controle, geen nieuwe poging en geen melding. Nagebootst door
   het antwoord na 40 kB af te breken: exact het gemelde beeld.
3. Het voorlezen keek niet naar de plaat en begon meteen na de tik.
4. Daarnaast: elke illustratie was in het tabblad Kleurplaten los te verbergen of te verwijderen (dan kreeg de bezoeker
   een leeg vak), en een gekozen plaat van een concept was via haar adres al openbaar.

**Regels.**

- Een illustratie is openbaar als ze in de gepubliceerde inhoud van een zichtbare preek staat (`isGepubliceerdBeeld` in
  `worker/gemeente/platen.ts`). Geen zichtbaarheid per illustratie; kandidaten en illustraties van concepten ziet alleen
  het beheer. Het tabblad Kleurplaten toont alleen nog losse kleurplaten (vooraf goedgekeurd of door een bezoeker
  gemaakt); een illustratie van een preek is daar niet te verbergen of te verwijderen (409). De moderatie van het prikbord
  is ongewijzigd.
- Het origineel (zoals het beeldmodel het leverde) blijft bewaard en wordt nooit meer overschreven (het verkleinen van
  30-11 is vervallen). Bezoekers krijgen een **snelle versie**: platen 768 breed (telefoon) en 1024 breed (tablet,
  computer), kleurplaten 432 breed (keuzelijst; afdrukken gebruikt het origineel). WebP, of JPEG als de beheerbrowser
  geen WebP kan maken (Safari).
- Elke snelle versie is een eigen rij in `gm_kleurplaat` (soort `variant`, sleutel `variant|<bron-id>|<breedte>|<formaat>`)
  met een eigen id. Een adres `/api/g/<kerk>/kleurplaat/<id>.webp|jpg` krijgt dus nooit andere bytes:
  `Cache-Control: public, max-age=31536000, s-maxage=604800, immutable` (browser een jaar, Cloudflare-cache een week). Een
  vervangen plaat is een nieuw id en staat er na publicatie direct. Geen nieuwe tabel, opslagdienst of kosten.
- **Publiceren of inplannen kan pas** als elke gekozen illustratie bestaat, bij de preek hoort, een volledig bestand is en
  voor elke breedte een snelle versie heeft, en als een prentenboek met getekende platen op elke bladzijde een plaat heeft
  (`controleerPlaten`; anders 409 met de lijst). De beheerpagina maakt de snelle versies zelf, in de browser (canvas): bij
  het openen van een preek en vlak voor publiceren, en toont ‘Illustraties: alle N aanwezig, gecontroleerd en klaargezet’.
  De server controleert elk aangeleverd bestand (volledig, juiste maat en verhouding, maximale grootte) vóór het opslaan
  (`POST beheer/preek/<id>/variant`). Geen nieuwe inhoudsversie en geen nieuwe goedkeuring. Bij publicatie worden snelle
  versies van niet meer gebruikte platen opgeruimd.
- De preek-API stuurt de snelle versies mee: `preek.beelden = { "<beeld_id>": [{ id, b, f, g }] }`.

**De bezoeker** (`public/bijbelreis/gemeente/platen.js` en `prentenboek()` in `app.js`):

- Een plaat wordt eerst helemaal opgehaald (`fetch`), gecontroleerd (lengte gelijk aan Content-Length, einde van het
  bestand aanwezig), gedecodeerd, en pas dan als blob in beeld gezet. Er staat nooit een `<img>` met een netwerkadres in
  het prentenboek. Tot dan een rustig wachtvak.
- Keuze: de kleinste snelle versie die past bij de breedte van de plaat × schermdichtheid (hoogstens 2), WebP als de
  browser dat toont, anders JPEG, als laatste het origineel.
- Vier pogingen met oplopende pauzes (0,7 s, 1,8 s, 4 s; de laatste met het origineel); elke poging hoogstens 20–50 s.
  Daarna de melding ‘Deze plaat kon niet worden geladen. Controleer je internetverbinding.’ met de knop ‘Probeer
  opnieuw’. Komt de verbinding terug (`online`), dan gaat het vanzelf verder.
- De eerste plaat heeft voorrang; de volgende komen op de achtergrond, in leesvolgorde, één tegelijk.
- Bladeren: de huidige bladzijde blijft staan tot de plaat van de gekozen bladzijde klaar is (‘De plaat wordt geladen…’).
  Wie snel doorbladert, komt uit op de laatst gekozen bladzijde.
- Voorlezen begint pas als de plaat van die bladzijde in beeld staat; automatisch doorbladeren wacht op de volgende
  plaat. Lukt een plaat niet, dan stopt het voorlezen. Binnen de tik op ‘Voorlezen’ worden de stem en de speler
  vrijgegeven (`GM.voorlees.ontgrendel`), omdat iOS geluid dat later begint alleen toelaat als het in een tik is gestart.
- De iOS-app gebruikt dezelfde code en dezelfde API (CORS voor `capacitor://localhost`), maar de code zit in de app:
  **de verbetering komt in de app met de eerstvolgende app-update.** Tot dan laadt de app de originelen op de oude manier.

**Bestaande preken bijwerken en controleren** (idempotent; het origineel verandert niet):

```
GM_SLEUTEL=… node scripts/gemeente-platen.mjs https://bijbelreis.nl sionkerk              # proefdraai
GM_SLEUTEL=… node scripts/gemeente-platen.mjs https://bijbelreis.nl sionkerk --uitvoeren  # ontbrekende WebP-versies opslaan
```

**Gemeten (30-11-2026, de twee preken van 29-11: 24 platen en 8 kleurplaten).**

| | vóór | na |
|---|---|---|
| Plaat op de telefoon | JPEG 1024 × 768, gemiddeld 185 kB (133–228) | WebP 768 × 576, gemiddeld 81 kB (48–112) |
| Plaat op tablet/computer | dezelfde JPEG | WebP 1024 × 768, gemiddeld 120 kB (72–167) |
| Eén prentenboek (6 platen), telefoon | 1.072 kB | 466 kB |
| Kleurplaat in de keuzelijst | JPEG 864 × 1088, 172–327 kB | WebP 432 × 544, 32–63 kB |
| Eerste plaat volledig, zwak bereik (400 kbit/s) | 3,3 s na het boek, van boven naar beneden zichtbaar | 1,3 s, in één keer |
| Alle 6 platen, zwak bereik | 30,6 s | 16,8 s |
| Alle 6 platen, matig mobiel (1,6 Mbit/s) | 9,6 s | 5,1 s |

(Chromium als iPhone 13, eerste bezoek zonder cache. ‘Vóór’ op de live site, ‘na’ lokaal met dezelfde inhoud.)

**Tests.** `tests/gemeente.test.ts`: afgeschermd in concept, publicatie geweigerd zonder snelle versies of met een
ontbrekende of beschadigde plaat, openbaar na publicatie met de juiste koppen, geen losse zichtbaarheid, vervangen,
intrekken, controle van aangeleverde bestanden. `tests/gemeente-voorkant.test.ts`: afgekapt bestand herkend, keuze van de
snelle versie, opnieuw proberen, fout na vier pogingen, terugval op het origineel, geen `<img>` met netwerkadres in het
prentenboek. In de browser nagespeeld (Chromium, lokaal, met de echte platen): trage verbinding, afgebroken download,
blijvende storing en ‘Probeer opnieuw’, verbinding weg en terug, snel bladeren, voorlezen met automatisch doorbladeren,
wisselen van leeftijd, herhaald bezoek uit de cache, en alle 48 bladzijden op telefoon en computer.
**Niet getest:** Safari op een echte iPhone, de ingebouwde browser van WhatsApp en de iOS-app zelf (hier is alleen
Chromium beschikbaar).

**Opslag.** Een origineel is ± 600 kB, de snelle versies samen ± 200 kB. Met twee preken per zondag (24 platen, 8
kleurplaten en hun kandidaten; niet-gekozen kandidaten verdwijnen na 45 dagen) groeit `bijbelreis-gemeente` met ± 20 MB
per zondag, ongeveer 1 GB per jaar. Stand 30-11-2026: 17,6 MB. De grens van D1 hangt af van het abonnement (gratis: 500
MB per database). Tegen die tijd: originelen naar R2 (een nieuwe opslagdienst: eerst akkoord) of oudere originelen
verkleinen.

## Kosten

- Hosting, Worker, D1: binnen het bestaande Cloudflare-account (Workers Paid). Geen nieuwe diensten.
- Workers AI: elk account heeft 10.000 gratis neurons per UTC-dag; daarboven $0,011 per 1.000. **Besluit Martijn
  01-12-2026: 10.000 per dag is een harde grens, geen streefwaarde; geen aanvullende kosten zonder toestemming.** De code
  stopt intern bij 9.500 (`ACCOUNT_PLAFOND` in ai.ts, alle kerken samen; dagbudget Sionkerk ook 9.500), reserveert elke
  aanroep vooraf in één stap (ook bij parallelle aanroepen en herhaalpogingen) en boekt mislukte aanroepen voluit.
  Schatting per aanroep (gemeten 01-12-2026): transcriptie 46,6 per audiominuut + 5%, elke tekening 104,2 (ook klein)
  + ±3,7 per voorbeeldbeeld + 5%. Details en de controle tegen het accountverbruik:
  [automatisering.md](automatisering.md#modellen-en-kosten). Zichtbaar onder Beheer → AI-verbruik.
- **Gemeten (29 en 30-11-2026):** uitschrijven van 45 minuten 1.984 neurons, snelle opzet 441–878 per keer, plaat 79–84,
  referentieplaat 26, kleurplaatscène 104. Eén volledige preek (uitschrijven, 12 platen, 4 kleurplaten) kost dus
  ongeveer 3.500–4.300 neurons; twee preken op één dag ongeveer 8.000. Dat past net binnen het dagbudget, maar laat
  geen ruimte voor opnieuw tekenen. Kies bij een opname van de hele dienst alleen het preekgedeelte; maak zo nodig de
  tweede preek de volgende dag af. Wachttijden (30-11): snelle opzet bijna 3 minuten, een plaat 2,5–4 minuten.
- Kleurplaten uit de eigen tekenset (`public/bijbelreis/gemeente/tekenset.js`) kosten niets en werken altijd.

## Bijbeltekst (HSV)

Citaten uit de Herziene Statenvertaling © Stichting HSV en Royal Jongbloed. Beperkt tot enkele korte verzen per week,
met vermelding; voor het hele gedeelte verwijst de site naar de eigen Bijbel. Een algemene toestemming van Stichting HSV
voor citaten op de website is nog niet gevraagd: zie HANDOFF (open beslissing).

## Testen

- `npx vitest run tests/gemeente.test.ts tests/gemeente-voorkant.test.ts`: workflow, zichtbaarheid, beheer alleen met
  sessie/kop/zelfde oorsprong, woensdag op tijd, EXIF weg, moderatie en verwijderen, AI-budget, kerkelijk jaar, woordzoeker
  altijd oplosbaar.
- Lokaal draaien: `npx wrangler d1 migrations apply bijbelreis-gemeente --local -c wrangler.bijbelreis.jsonc --persist-to .wrangler/gm`
  en `npx wrangler dev -c wrangler.bijbelreis.jsonc --local --port 8790 --local-upstream localhost:8790 --persist-to .wrangler/gm --var HASH_SECRET:lokaal`.
  Zet een beheersleutel met een PBKDF2-hash in `gm_kerk.beheer_hash` (formaat `pbkdf2$100000$<zout>$<hash>`, zie
  `maakSleutelHash` in `worker/gemeente/basis.ts`).

## Uitrol

```
npx wrangler d1 migrations apply bijbelreis-gemeente --remote -c wrangler.bijbelreis.jsonc
npm run build && node scripts/embed-assets.mjs && npx tsc -p worker/tsconfig.embedded.json --noEmit && npx wrangler deploy -c wrangler.bijbelreis.jsonc
```
Terugdraaien: `npx wrangler rollback <vorige-versie-id> -c wrangler.bijbelreis.jsonc` (de database blijft staan; een oudere
Worker gebruikt de gemeentetabellen niet).
