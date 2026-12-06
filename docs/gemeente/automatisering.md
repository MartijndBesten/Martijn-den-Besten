# Automatische preekverwerking

> **Sinds 2 december 2026 is het beheer vereenvoudigd:** zie [beheer-week.md](beheer-week.md) (standaardscherm ‘Deze week’, één handeling voor goedkeuren en publiceren, details onder Geavanceerd beheer). De beschrijving hieronder blijft de achtergrond van de verwerking zelf.

Opdracht Martijn, 30 november 2026: het publicatieproces vereenvoudigen. Doel: opname, link of transcriptie toevoegen →
alles wordt automatisch gemaakt (uitwerking per leeftijdsgroep, prentenboekverhalen met storyboard en platen,
voorlezen, activiteiten, kleurplaten, woensdagmoment, inhoudelijke en technische controles) → Martijn controleert en
publiceert. Zo min mogelijk kopiëren en plakken tussen applicaties; streven naar **15–30 minuten actieve werktijd per
preek**, zonder concessies aan de kwaliteit. **Redactionele eindcontrole blijft altijd bij Martijn: er wordt niets
automatisch gepubliceerd.**

Code: `worker/gemeente/verwerking.ts` (stappen), `teken.ts` (platen), `stem.ts` (voorlezen), `ai.ts` (modellen en
budget), migratie `migrations-gemeente/0002_verwerking.sql`. Beheer: kaart ‘Automatisch verwerken’ bij elke preek en
het veld ‘Link naar de opname’ bij een nieuwe preek. Tests: `tests/gemeente-verwerking.test.ts`.

## Voorkeurswerkwijze: één preek per zondag (besluit Martijn, 1 december 2026)

- Standaard wordt **één preek per zondag** verwerkt, bij voorkeur die van de eigen predikant. **Martijn bepaalt zelf
  welke preek** (bij afwezigheid van de eigen predikant eventueel een andere). Geen verplichting om twee diensten te
  verwerken.
- **Eén centrale preek en één weekthema.** Zijn er toch meer preken op één zondag, dan wijst Martijn bij de preek de
  centrale preek aan (beheer → preek → ‘Maak dit de centrale preek’; opgeslagen in `gm_waarde` als
  `centraal:JJJJ-MM-DD`, geen nieuwe versie). Zonder aanwijzing geldt de eerste dienst van de dag.
- De startpagina toont de centrale preek als ‘De preek van deze week’; een tweede preek blijft bereikbaar als ‘Ook deze
  zondag’. Het **woensdagmoment hoort bij de centrale preek** (heeft die er geen, dan dat van de andere dienst).
- Technisch blijven meerdere preken per zondag mogelijk; niets is verwijderd. Dit is een **voorkeurswerkwijze, geen
  technische beperking**.
- De ruimte die dit in het AI-budget geeft (±2.300–3.800 neurons per preek in plaats van ±6.100 voor twee), gaat vooral
  naar betere illustraties en inhoudelijke kwaliteit (bijvoorbeeld twee kandidaten per plaat waar dat nodig is).

Code: `worker/gemeente/api.ts` (`centralePreken`, route `preek/:id/centraal`), `public/bijbelreis/gemeente/weekbeeld.js`
(`opCentraal`), tests in `tests/gemeente.test.ts` en `tests/gemeente-voorkant.test.ts`.

## Wat Martijn doet (actieve tijd)

| Stap | Wie | Tijd |
| --- | --- | --- |
| Nieuwe preek: datum, dienst, Schriftgedeelte, en de link naar de MP3 ‘alleen preek’ van de kerkwebsite plakken | Martijn | 1–2 min |
| Uitschrijven (±5 min voor 25 min preek) | server | – |
| Uitwerking (standaard ‘Ik zelf via Claude’): bij ‘Jouw beurt’ drie knoppen: **1. Kopieer de opdracht**, **2. Open Claude, plak en verstuur**, daarna in Claude de kopieerknop onder het antwoord en hier **Plak het antwoord en lees in** (leest het klembord en leest meteen in; stopte Claude halverwege, dan ‘ga verder’ en **Plak het volgende deel erbij**) | Martijn | ±5 min |
| Platen, kleurplaten, voorlezen, automatische controles (±45–75 min) | server | – |
| Eindcontrole: uitwerking lezen tegen de preek, controlelijst afvinken, platen bekijken (zo nodig één opnieuw), voorlezen beluisteren | Martijn | 15–25 min |
| Goedkeuren en publiceren (of inplannen) | Martijn | 1 min |

Totaal 20–30 minuten actief (15–25 met ‘Claude automatisch’). Geen bestanden meer downloaden en uploaden of losse
platen aanklikken; hoogstens één keer kopiëren en plakken naar Claude. De oude routes (bestand
uploaden in de browser, transcriptie plakken, opdracht kopiëren naar Claude/ChatGPT en het antwoord terugplakken)
blijven bestaan als terugval.

## Stappen op de server

1. **Uitschrijven** — de Worker haalt de MP3 op in brokken van ±1 minuut (HTTP Range) en schrijft elk brok uit met
   Workers AI (whisper-large-v3-turbo). Een opname van de hele dienst kan met ‘begint bij / eindigt bij (minuut)’;
   de bitrate wordt uit het MP3-bestand gelezen.
2. **Uitwerking** — in vijf delen met dezelfde redactieopdracht als altijd (`opdracht.ts`): eerst de kern (thema,
   samenvatting, opbouw, verbanden, begrippen, kerntekst), daarna tegelijk: kinderen 4–7, kinderen 8–11,
   tieners/volwassenen/verdieping, en woensdagmoment/kleurplaat. Elk deel krijgt de volle aandacht van het model; dat
   was de oorzaak van de magere ‘snelle opzet’ (één aanroep voor alles). Daarna dezelfde afwerking als altijd:
   normaliseren, Bijbelcitaten alleen uit de geverifieerde HSV (`hsv.ts`), taalregels, automatische controles.
3. **Platen** — eerst de personageplaat per prentenboek, daarna drie platen tegelijk, en de kleurplaatscènes. De eerste
   geslaagde tekening wordt gekozen; mislukt er een, dan nog twee pogingen met een andere seed. In het beheer kun je
   elke plaat opnieuw laten tekenen.
4. **Voorlezen** — als er een voorleesstem is gekozen (Luisterstudio): elke bladzijde wordt ingesproken en daarna
   teruggeluisterd met whisper; woorden die niet terugkomen, staan bij ‘Luister na’. Zonder gekozen stem (of zonder
   tegoed) wordt deze stap overgeslagen en leest de site voor met de stem van het apparaat.
5. **Klaar** — status ‘gegenereerd’, een versie in de geschiedenis, en de melding hoe lang het duurde. Niet zichtbaar
   voor bezoekers tot Martijn goedkeurt en publiceert. Bestond er al een gepubliceerde versie, dan blijft die staan.

De cron van de Worker draait elke twee minuten, neemt één verwerking en werkt maximaal elf minuten door; de
tussenstand staat in D1. Is het AI-dagbudget op, dan wacht de verwerking tot na middernacht (UTC) en gaat dan vanzelf
verder. Een fout stopt de verwerking met een melding; opnieuw starten gaat verder met wat nog ontbreekt.

## Bronnen voor de opname (onderzoek 30-11-2026)

Volledig onderzoek met bronnen: [bronnen-opnamen.md](bronnen-opnamen.md). Alleen toegestane methoden.

| Bron | Wat kan | Wat niet | Status |
| --- | --- | --- | --- |
| **Kerkwebsite** (hervormdhouten.nl → Beluister diensten) | Per dienst een MP3 ‘alleen preek’ (±20 MB) met voorganger, Schriftlezing en YouTube-link; ophalen in delen werkt | Geen RSS of API; de MP3 komt 1–8 dagen na de dienst; `robots.txt` weert automatische bezoekers | **Gekozen route**: Martijn plakt de link; de Worker haalt alleen dat ene bestand op. **Automatisch herkennen is voorbereid** (zie hieronder) en staat uit tot de kerk toestemming geeft (Martijn regelt dat) |
| **Kerkdienstgemist** (station van de Sionkerk) | Per kerk een RSS-feed met MP3 (`?media=audio`), ook als privéfeed met sleutel | Stationpagina scrapen of de stream opnemen | **Voorbereid** als bron ‘Podcastfeed (RSS)’: werkt zodra de kerk de feedlink aanlevert. Snelste route: de opname staat er direct na de dienst |
| **Kerkomroep** | RSS per kerk | Geen station van de Sionkerk gevonden | Valt af |
| **YouTube** | Link bewaren om terug te kijken; nieuwe diensten signaleren via de kanaalfeed; insluiten met begin- en eindtijd | Audio of ondertitels downloaden (verboden in de voorwaarden van YouTube); ondertitels via de API alleen met inlog van de kanaaleigenaar | Link wordt bewaard bij de preek; een YouTube-link als audiobron wordt geweigerd met uitleg |
| **Eigen bestand / transcriptie** | Uploaden in het beheer (in de browser uitgeschreven) of plakken | – | Blijft als terugval |

## Automatisch herkennen van nieuwe opnamen (voorbereid 1 december 2026; staat uit)

Opdracht Martijn: ‘Bereid automatische verwerking van kerkdienstopnamen technisch voor. Ik regel de benodigde
toestemming met de kerk. Behoud mijn redactionele eindcontrole.’

- **Beheer → Instellingen → Nieuwe opnamen van de kerk herkennen:** bron (uit, kerkwebsite of podcastfeed), adres,
  naam van de eigen predikant, schakelaar ‘Aan’. **Standaard uit.** Alleen aanzetten met schriftelijke toestemming van
  de kerk.
- Staat de bron aan, dan kijkt de Worker (cron, elke twee minuten aangeroepen) **hoogstens eens per zes uur** bij de
  bron: alleen de lijst, geen audio. Herkenbare afzender: `Bijbelreis/1.0 (+https://bijbelreis.nl; …)`.
- **Beheer → Preken → Nieuwe opnamen van de kerk:** de opnamen van de laatste twee weken met per zondag een **voorstel**
  (de eigen predikant, anders de eerste dienst) en per opname **Verwerk deze preek** (maakt de preek aan en start de
  verwerking) of **Open preek** als die er al is. **Er wordt niets vanzelf verwerkt of gepubliceerd.**
- Lukt het kijken niet (bron weg, opbouw veranderd), dan blijft de vorige lijst staan met een duidelijke melding.
- Na toestemming: één keer ‘Nu kijken’ en de lijst nalopen (de opbouw van de kerkwebsite is op 30-11-2026 bekeken; de
  lezer is ruim opgezet en getest met fictieve gegevens).

Code: `worker/gemeente/opnamen.ts`, routes `opnamen`, `opnamebron`, `opnamen/zoek` in `api.ts`, cron in
`worker/bijbelreis-app.ts`. Tests: `tests/gemeente-opnamen.test.ts` (fictieve pagina en feed, nagebootste fetch).

## Modellen en kosten

| Onderdeel | Model | Verbruik per preek (schatting, zie metingen) |
| --- | --- | --- |
| Uitschrijven | Workers AI whisper-large-v3-turbo | 46,63 neurons per minuut: 25 min ≈ 1.150 |
| Uitwerking | Claude (eigen abonnement of tegoed), zie hieronder | – |
| Platen (±14), personageplaten en kleurplaten (3–4) | Workers AI FLUX.2 [klein] 4B | gemeten 104,2 per tekening (ook klein) + ±3,7 per voorbeeldbeeld; geboekt ±110–115: ±2.000 |
| Voorlezen | ElevenLabs via AI Gateway (tegoed) | ±2.200 tekens ≈ $0,22 |
| Terugluisteren | whisper | ±25 per bladzijde |

**Besluit Martijn 01-12-2026: maximaal 10.000 neurons per dag is een harde grens, geen streefwaarde. Geen aanvullende
kosten zonder toestemming.** Uitwerking in de code (`ai.ts`):

- **Intern plafond 9.500** (`ACCOUNT_PLAFOND`) voor alle kerken samen; het dagbudget van de kerk staat ook op 9.500.
  De 500 ruimte is voor onzekerheid in schattingen en verbruik buiten deze administratie.
- **Vooraf reserveren in één stap** (`reserveer`): elke AI-aanroep boekt eerst zijn schatting met één SQL-opdracht die
  alleen slaagt als het totaal daarna onder de grens blijft. Parallelle aanroepen (drie platen tegelijk) en
  automatische herhaalpogingen (hoogstens drie per tekening) kunnen de grens daardoor niet samen overschrijden: wie
  niet meer past, wacht tot na middernacht UTC. Getest met twintig gelijktijdige aanvragen.
- **Mislukte aanroepen tellen voluit** (Cloudflare rekent ze soms ook).
- **Schatting per tekening gemeten** (01-12-2026, per aanroep via GraphQL `aiInferenceAdaptive`): FLUX.2 kost altijd
  minstens vier uitvoertegels (104,2 neurons), ook bij een kleine personageplaat, plus ±3,7 per voorbeeldbeeld. De
  eerdere vaste marge van 1,5 op de tarief-formule was **niet voldoende** voor de kleine personageplaten (geschat 39,
  werkelijk 104) en te ruim voor de grote. Nu: `(max(4, tegels) × 26,05 + 5,37 × voorbeelden) × 1,05`, 5–7% boven het
  werkelijke verbruik bij alle gemeten formaten (test in `tests/gemeente.test.ts`). Whisper: werkelijk 3% boven de
  formule, geboekt met 5% marge.
- **Controle tegen het account:** de uitrolhulp leest na een verwerkingsdag het werkelijke verbruik per model
  (GraphQL `aiInferenceAdaptiveGroups`) en vergelijkt dat met `gm_ai_log`. Resultaat 01-12: account 10.900, eigen
  administratie 9.975 (oorzaak: platen van vóór de correctie; ±$0,01 boven het gratis deel). Vanaf 02-12 zou de eigen
  administratie steeds boven het werkelijke verbruik moeten liggen; elke afwijking wordt vastgelegd in de
  kwaliteitscontrole.
- **Per preek** (één preek, besluit één preek per zondag): ±1.150 uitschrijven + ±2.000 tekenen + ±100 terugluisteren
  ≈ 3.300 neurons. Ruimte binnen 9.500 voor extra kandidaten van platen.

Eerder voorgesteld en niet doorgevoerd: dagbudget 15.000 met plafond 16.000 (vraagt een nieuw besluit).


## Wie schrijft de uitwerking (instelling ‘Schrijver’)

| Keuze | Kosten | Kwaliteit | Actieve tijd Martijn |
| --- | --- | --- | --- |
| **Ik zelf via Claude** (standaard) — de verwerking pauzeert na het uitschrijven (status ‘invoer’); Martijn kopieert de opdracht naar zijn eigen Claude-abonnement en plakt het antwoord terug; daarna gaat alles vanzelf verder | geen extra kosten | het niveau van de gepubliceerde uitwerkingen | ±5 min extra (Claude schrijft 2–4 min) |
| **Claude automatisch** — Claude Sonnet 5.5 via AI Gateway, in vijf delen | ±$0,30 per preek uit het tegoed (5 × ±12.000 tokens in à $2/M + 5 × ±4.000 uit à $10/M), ±$2,80 per maand bij twee preken per week | naar verwachting gelijk; **nog niet getest** (eerst tegoed nodig) | geen |
| **Workers AI** (gpt-oss-120b) | binnen het gratis dagbudget | **onvoldoende** (zie test hieronder) | veel herschrijfwerk |

Claude automatisch vraagt een kostenakkoord van Martijn (VRAGEN 15); tot die tijd staat de standaard op ‘Ik zelf via
Claude’. Een Claude-abonnement kan niet door de server worden aangeroepen (geen API); daarom is één keer kopiëren en
plakken de gratis route.

## Metingen en kwaliteitsvergelijking

**Test 30-11-2026, Workers AI in delen (gpt-oss-120b), echte transcriptie van de middagdienst van 29-11** (17.922
tekens, testpreek ‘TEST automatische uitwerking’, niet gepubliceerd). Twee onderdelen met de herschrijfroute (dezelfde
opdracht als de verwerking): samenvatting 25 s, prentenboek 4–7 jaar 71 s.

- Samenvatting: inhoudelijk ongeveer juist, maar taalfouten (‘God’s’, ‘al al’), algemeen (‘tekenen van Zijn liefde’) en
  zonder de lijn van de preek (Johannes' twijfel → Jezus' antwoord met Jesaja 35 → met je twijfel naar Hem).
- Prentenboek 4–7 (5 bladzijden): **niet publiceerbaar.** Johannes de Doper heet ‘Johan’, zit in een ‘kooi’ in plaats
  van de gevangenis, ‘Jezus’ zonder ‘Heere’ (regel overtreden), verzonnen beelden (‘dode bloemen leven weer’, ‘God
  lacht nog steeds’), tekenstijl letterlijk ‘fixed characters (English)’. De gepubliceerde versie (Claude, 6
  bladzijden) vertelt het Bijbelverhaal juist en kindgericht.
- Conclusie: opsplitsen lost de lengte op (5 volle bladzijden met storyboard i.p.v. één zin), maar niet de
  inhoudelijke betrouwbaarheid. Voor ‘zonder concessies aan de kwaliteit’ is Claude nodig: via het eigen abonnement
  (gratis, ±5 min) of automatisch via tegoed.

Eerder gemeten (30-11): plaat 2,5–4 min (80–85 neurons), kleurplaat ±4 min (±105), uitschrijven 45 min ≈ 1.984
neurons.

**Praktijktest 01-12-2026 met een echte opname** (live, Worker 6fe052b7; testpreek id 6 ‘TEST praktijktest automatische
verwerking’, 22-11 ochtend, 2 Korinthe 4:16–5:10, niet gepubliceerd). Bron: de link naar de MP3 ‘alleen preek’ van
hervormdhouten.nl (20,0 MB). Schrijver: ‘Ik zelf via Claude’ (de uitwerking is geschreven met de vaste opdracht, zoals
Martijn dat in zijn eigen Claude doet).

| Stap | Tijd (gemeten) | Verbruik |
| --- | --- | --- |
| Link plakken en starten → eerste cronrun | 1 min 57 s (cron elke 2 min) | – |
| Uitschrijven: 22 minuten preek, 22 brokken, 2.676 woorden | 3 min 21 s | 1.019 neurons |
| Pauze ‘jouw beurt’: opdracht → Claude → antwoord inlezen | 3 min 34 s in deze test; voor Martijn ±5 min | – |
| Na inlezen → volgende cronrun | 1 min 4 s | – |
| 16 tekeningen (2 personageplaten, 11 bladzijden, 3 kleurplaten), drie tegelijk, alle gekozen | 55 s | 1.268 neurons |
| Voorlezen | overgeslagen (nog geen stem gekozen) | – |
| **Totaal van link tot ‘klaar voor eindcontrole’** | **10 min 51 s** | **2.287 neurons** (binnen 10.000) |

Bevindingen:
- Uitschrijven via de link werkt betrouwbaar; de transcriptie is goed bruikbaar met de bekende fouten van
  spraakherkenning (‘MBV 21’ voor NBV21, een onverstaanbare zin, ‘ZANG EN MUZIEK’ als markering). Duur: ±15% van de
  preekduur.
- De automatische controles deden hun werk: ‘De kerntekst ontbreekt’ (2 Korinthe 4:16 staat niet in de geverifieerde
  HSV-lijst, dus er is geen tekst verzonnen).
- **Platen: 5 à 6 van de 11 bladzijden niet bruikbaar** door één fout in de opdracht aan het beeldmodel: alle personages
  van de personageplaat kwamen op elke bladzijde met dat voorbeeld (oma in de werkplaats van Paulus, Paulus bij de bus),
  en de personageplaat voor 8–11 kreeg vier verzonnen personen. Eén plaat had tekst op een bord. Kleurplaten,
  landschappen en bladzijden met één personage waren goed. Opgelost in commit d1e4ffb (alleen de personages van de
  bladzijde; geen voorbeeld zonder vast personage; exact aantal op de personageplaat).
- **Hertests (01-12, zelfde testpreek, alleen de prentenboekplaten opnieuw):**
  - Na d1e4ffb (live cfbd0029): 2 van de 11 onbruikbaar (oma nog in de werkplaats, Paulus nog bij de bus): het model
    neemt uit een gezamenlijke personageplaat met twee personen soms toch beide over. 13 tekeningen in 2 min 23 s.
  - Na 9fc019d (live fb1ec2c9): één voorbeeldplaat per vast personage (`kind.referenties`), een bladzijde krijgt alleen
    die van wie erop staat. **10 van de 11 bruikbaar**; bij Damascus stond Paulus er twee keer op (één klik ‘opnieuw
    tekenen’). Kleurplaten waren in de eerste ronde al goed.
  - Verbruik van de hele praktijktest inclusief drie tekenrondes: ±4.300 neurons (binnen 10.000).
  - Wat nog niet automatisch gecontroleerd wordt: of een plaat inhoudelijk klopt (wie erop staat, tekst in beeld). Dat
    blijft deel van de eindcontrole; een beeldcontrole met een vision-model is een mogelijke vervolgstap.
- Actieve tijd Martijn bij deze route: link plakken (1 min) + opdracht naar Claude en terug (±5 min) + eindcontrole
  (15–20 min) = **±21–26 minuten**, mits de platen in één keer goed zijn.

