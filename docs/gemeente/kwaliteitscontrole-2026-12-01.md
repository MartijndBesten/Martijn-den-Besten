# Integrale kwaliteitscontrole Bijbelreis Sionkerk — 1 december 2026

Opdracht Martijn (01-12): van ontwikkeling naar kwaliteitscontrole, met de twee echte preken van zondag 29 november als
uitgangspunt. Geen nieuwe functies; kwaliteitsproblemen oplossen en het bestaande systeem betrouwbaar maken. De
gepubliceerde uitwerkingen blijven staan tot nieuwe versies aantoonbaar beter zijn en door Martijn zijn goedgekeurd.
**Acceptatiecriterium voor zondag 6 december:** Martijn verwerkt zelfstandig twee nieuwe preken met hoogstens 15–30
minuten actieve werktijd per preek.

Productieversie bij de start: Worker `fb1ec2c9` (commit `9fc019d`). Testpreken (niet gepubliceerd): id 7
`2026-11-29-avond` (kopie ochtenddienst) en id 8 `2026-11-29-extra` (kopie middagdienst); de echte preken (id 1 en 3)
zijn niet aangeraakt.

## 1–2. Volledige verwerking, tijden en AI-verbruik

_Bronnen._ Van de ochtenddienst bestaat geen opname: de gepubliceerde uitwerking is gemaakt van **aantekeningen (3.210
tekens)**. De ochtendkopie gaat dus vanaf die aantekeningen. Van de middagdienst staat de hele dienstopname in Dropbox
(`/2026-11-29-1610.mp3`, 76 MB, 79 min). Die is via de echte beheerroute verwerkt: in een browser ingelogd, bestand
gekozen, preekgedeelte 31:55–57:05 aangewezen, ‘Schrijf dit deel uit’, ‘Bron opslaan’, ‘Verwerk met de transcriptie die er
al is’. (Automatisch ophalen van de kerkwebsite is door deze omgeving geweigerd: robots.txt weert bots; zie vraag 14.)

_Schrijven._ De stap ‘opdracht naar Claude, antwoord terugplakken’ is uitgevoerd zoals Martijn die doet: de exacte opdracht
uit het beheer (‘Kopieer de opdracht’) is door Claude uitgewerkt en het antwoord is met ‘Antwoord inlezen’ ingelezen.

| | Ochtend (id 7, aantekeningen) | Middag (id 8, opname) |
| --- | --- | --- |
| Bron klaarzetten | aantekeningen al aanwezig | upload 76 MB, deel 31:55–57:05 kiezen, uitschrijven in de browser: **2 min 50 s** (26 min preek, 2.651 woorden; begin en einde exact) |
| Start → ‘jouw beurt’ (cron) | 36 s | ±1 min |
| Claude schrijft (wachttijd, geen werktijd) | 14 min 55 s (56.647 tekens) | 18 min 51 s (64.435 tekens) |
| Inlezen → platen klaar | 3 min 07 s (20 tekeningen in 1 min 51 s, 0 mislukt) | 19 van 22 in ±2,5 min; 2 bladzijden eerst geweigerd door het veiligheidsfilter van het tekenmodel (‘3030 flagged’), bij een volgende poging gelukt; 3 kleurplaten wachten op het nieuwe dagbudget (02-12 00:05 UTC) |
| Voorlezen | overgeslagen (nog geen stem; site gebruikt de stem van het apparaat) | idem |
| **AI-verbruik (geboekt, met marge 1,5 op tekenen)** | **2.308 neurons** | **±3.760** (uitschrijven ±1.180 + tekenen ±2.580) |

Twee preken samen ±6.100 van de 10.000 per dag: past op één zondag, met ruimte voor ±30 tekeningen opnieuw. Vandaag is
het dagbudget wél bereikt (9.975), door de eigen testrondes van de kwaliteitscontrole; het plafond hield de verwerking
correct tegen en die gaat vanzelf verder.

**Actieve werktijd Martijn per preek (schatting op basis van de metingen):** bron klaarzetten 1–4 min (link plakken 1 min;
bestand uploaden en begin/einde opzoeken 3–4 min) + opdracht kopiëren en antwoord plakken 2–3 min + eindcontrole 15–20 min
(kinderverhalen, samenvatting, woensdag, quizantwoorden lezen; 20–22 tekeningen bekijken en 2–3 opnieuw laten tekenen,
±20 s per stuk) + publiceren 1 min = **±19–28 minuten**. De leestijd van de eindcontrole is niet gemeten en bepaalt het
meest: de uitwerkingen zijn lang (56–65 duizend tekens).

## 3. Iedere nieuwe prentenboekillustratie bekeken

Overzichtsvellen: `qa/shots/platen-preek7.jpg` en `platen-preek8.jpg` (werkmap); beoordeeld op personages, gezichten,
kleding, Bijbelse context, continuïteit, compositie en tekst in beeld.

- **Ochtend (20 tekeningen): 20 bruikbaar.** Eigen voorbeeldplaat per personage werkt: Anna en moeder, Sam en opa
  blijven gelijk en verschijnen alleen waar ze horen. Petrus, Noach, de ark, de eerste christenen in kleding uit die tijd.
  Geen tekst in beeld, geen afbeelding van God, de Heere Jezus of engelen. Kleinigheden: kleurplaat 3 toont twee vrouwen
  in plaats van vader en moeder; een stopcontact in de stenen muur bij Petrus; Anna's jurk is knielang (met maillot).
- **Middag (19 van 22 getekend): bruikbaar, met aandachtspunten.** Johannes voor Herodes en Herodias, alleen in de cel,
  met zijn discipelen, de bijl bij de boom, de bloeiende woestijn: goed en consistent.
  - **Inhoudelijk belangrijk: Johannes de Doper lijkt op traditionele afbeeldingen van de Heere Jezus** (lang golvend
    haar, baard, gewaad, preekt met opgeheven hand bij de rivier). Dat was ook zo in de gepubliceerde middagpreek. Voor
    deze doelgroep een risico; ontwerpkeuze voor Martijn (vraag 16).
  - Zwakker: 4–7 bladzijde 4 toont alleen de twee discipelen, niet de genezen man; 4–7 bladzijde 5 een hanglamp die op
    een gloeilamp lijkt; 8–11 bladzijde 5 Johannes ineens met hoofddoek.

## 4. Verhalen tegen de preek en de leeftijd

- **Ochtend:** volgt de aantekeningen zonder toevoegingen (geduld, spotters, zondvloed, lankmoedigheid, bekering, Christus
  droeg het oordeel, nieuwe aarde, ‘laat de gerechtigheid thuis zijn’, het AI-punt als kinderverhaal over eerlijkheid). 4–7:
  zinnen ≤10 woorden, concreet (adventskaars, sterren, koekje). 8–11: zinnen tot 22 woorden, aan de lange kant maar
  leesbaar. Uitspraken: alleen de vier uit de bron.
- **Middag:** volgt de transcriptie; duidelijke spraakfouten verbeterd (Jezaja → Jesaja, Herodissen → Herodessen …);
  onduidelijke stukken niet gebruikt; de predikant citeert NBV21, dus geen citaten als uitspraak; achtergrond over Machaerus
  uitdrukkelijk met Josephus als bron.
- Beide: kerntekst uit de geverifieerde HSV (2 Petrus 3:13; Mattheüs 11:2-6), quizvragen elk één juist antwoord, woensdag
  compleet voor vier groepen, gebeden met ‘Heere’, nergens ‘Here’ of ‘etappe’.
- **Nieuw tegenover gepubliceerd:** inhoudelijk vergelijkbaar, niet aantoonbaar beter; de tekeningen zijn consistenter
  (voorbeeldplaat per personage). **Advies: de gepubliceerde versies laten staan**; Martijn kan de QA-versies (beheer, 29-11
  ‘avond’ en ‘extra’) naast de gepubliceerde leggen en zelf kiezen.

## 7. AI-verbruik in het hele Cloudflare-account

Bron: de uitrolhulp-sessie (Cloudflare-API, alleen gelezen), 01-12 07:43 UTC.

- **Alleen de Worker `bijbelreis` heeft een Workers AI-koppeling** (35 Workers gecontroleerd via /workers/scripts/…/settings).
- Verbruik volgens Cloudflare (GraphQL `aiInferenceAdaptiveGroups`, per dag en model; daarvóór 0):

  | Dag | Account | Eigen boekhouding (gm_ai_log) | FLUX.2 account / eigen |
  | --- | --- | --- | --- |
  | 29-11 | 7.109 | 6.317 | 4.213 / 3.451 (×1,22) |
  | 30-11 | 5.633 | 4.734 | 3.882 / 2.982 (×1,30) |
  | 01-12 (tot 07:43) | 5.726 | 4.890 | 4.563 / 3.202 (×1,43) |

  Whisper en gpt-oss klopten op ±1%. Het tekenmodel werd structureel te laag geschat.
- **Hersteld (commit a1431c0):** de schatting van het tekenmodel krijgt een marge van 1,5. De eigen boekhouding ligt
  daarmee boven het werkelijke verbruik, zodat het plafond van 10.000 (besluit Martijn 01-12: alleen het gratis deel) het
  gratis accounttegoed echt beschermt.
- **Meting 01-12 09:31 UTC (na de verwerkingen):** account 10.900 neurons (FLUX.2 8.482 in 85 aanroepen, whisper 2.419 in
  58), eigen boekhouding ±9.975. **Het gratis dagdeel is vandaag met ±900 neurons overschreden: ±$0,01.** Oorzaak: het grootste
  deel van de tekeningen van vandaag (vooral de eigen testrondes) liep vóór de uitrol van de marge (±07:54 UTC) en werd te laag
  geboekt; ook mislukte aanroepen worden door Cloudflare geteld (85 = 85). Zonder marge is de werkelijke factor van het
  tekenmodel over de hele dag ±1,38 (3.202 + 2.947 geboekt zonder marge tegen 8.482 werkelijk); de marge van 1,5 ligt daar
  net boven. Sinds 1c811c8 worden mislukte aanroepen ook geboekt. Vanaf morgen beschermt het plafond het gratis deel dus.
- Meldingen: Cloudflare heeft geen melding voor het gratis Workers AI-dagtegoed. Actief is de standaardmelding bij $10
  totale kosten per factuurperiode. ‘Billing Usage Alert’ bestaat; of Workers AI daar kiesbaar is, is niet geverifieerd.

## 8. Website op mobiel en desktop

Playwright, live productie, iPhone 13 en 1440×900, bezoeker en ingelogd beheer: 12 bezoekerspagina's en 7 beheerschermen
per formaat (38 weergaven). **Geen fouten in de pagina, geen mislukte verzoeken (≥400), geen horizontaal scrollen.** Enige
consolemelding: de bezoekersstatistiek van Cloudflare (`static.cloudflareinsights.com`), die alleen in de testomgeving
geblokkeerd is. Laadtijd tot ‘netwerk stil’ 2,7–5,1 s (bezoeker), 1,2–3,6 s (beheer). Visueel nagekeken (overzichtsbladen):
geen opmaakfouten.

Hersteld in het beheer (commit c499682): bedragen met een decimale komma ($0,09 in plaats van $0.09); de uitleg bij het
dagbudget noemde nog het oude plafond (16.000, ‘hoogstens $0,066 per dag extra’).

## 5. Spelletjes, vragen, gebeden, kleurplaten, woensdag (gepubliceerde preken)

Automatische controle van de gegevens en een kliktest op de live pagina's (iPhone 13):

- **Quiz** (8–11): ochtend 5 vragen, middag 6; elke vraag precies één goed antwoord dat klopt met de bron en de
  Bijbelverwijzing; doorklikken tot de uitslag werkt.
- **Volgorde** (7 en 6 stappen) met controle en melding; **woordzoeker** (9 woorden, alle 3–12 letters; raster 121 en 144
  cellen); **reflectie** (3 kaarten); **memory** (6 paren, 12 kaarten; alle plaatjes in de tekenset); **puzzel** werkt.
- **Ontdekplaat (4–7): fout gevonden en hersteld.** Een tik in het midden van de kaars, de sterren, de maan (ochtend) en de
  weg (middag) deed niets: er lag een ander tekenelement bovenop. Live werkten 1 van de 4 (ochtend) en 2 van de 4 (middag)
  voorwerpen. Nu telt het kleinste nog niet gevonden voorwerp onder de vinger (commit 2d31b40); met het nieuwe script op de
  live pagina 4 van 4 op beide platen. Blijvende controle toegevoegd aan de WebKit-test (`apps/ios/scripts/test-prentenboek.mjs`).
- **Gebeden:** alle gebeden (kinderen, volwassenen, woensdag) beginnen met ‘Heere’; nergens ‘Here’.
- **‘Jezus’ zonder ‘Heere’** komt alleen voor in het verhaal en de quiz voor 8–11 van de middagpreek (20×); 4–7 overal ‘de
  Heere Jezus’. Dat is volgens het eerdere besluit (‘Jezus’ blijft in het 8–11-verhaal).
- **Kleurplaten:** vier scènes per preek, alle met een gekozen tekening.
- **Woensdagmoment:** ochtendpreek `vanaf 2026-12-02T07:00:00+01:00`, alle vier de groepen compleet (kern, tekst, vraag,
  toepassing, gebed); de API toont het nu nog niet (alleen de verschijntijd). Middagpreek: geen eigen woensdagmoment; dat is
  zo ontworpen (één woensdagmoment per week, van de eerste dienst die er een heeft). Controle op 02-12 07:15 is gepland.

## 6. Luisterstudio

- Live en werkend tot aan de betaalde aanroep: Cloudflare antwoordt ‘2021: Insufficient unified billing credits’ (geen tegoed;
  de koppeling zelf is in orde). Er zijn geen betaalde aanroepen gedaan.
- **Vijf Nederlandse vrouwenstemmen:** nog niet aantoonbaar gereed. De drie Nederlandse bibliotheekstemmen in de studio
  (Ruth, Melanie, Jennifer) zijn niet te verifiëren: de stemmenbibliotheek van ElevenLabs is zonder eigen account
  niet te lezen (401), en of Cloudflare's gezamenlijke ElevenLabs-account bibliotheekstemmen toelaat, blijkt pas bij de
  eerste aanroep met tegoed. De vijf standaardstemmen (Sarah, Matilda, Alice, Laura, Lily) werken met het meertalige model,
  maar zijn van oorsprong Engelstalig. Zie ‘Resterende problemen’.

## 9. Woensdagmoment 2 december 07:00

Ochtendpreek: `vanaf 2026-12-02T07:00:00+01:00` (07:00 Nederlandse tijd), compleet voor vier groepen; de openbare API
geeft nu alleen de verschijntijd terug (inhoud verborgen) — correct. Live controle als bezoeker gepland op 02-12 07:15
(geplande taak), met vastlegging in STATUS.

## Resterende problemen en risico's (voor zondag 6 december)

1. **Johannes lijkt op Jezus-afbeeldingen** (zie 3) — keuze Martijn, vraag 16.
2. Per preek 2–3 zwakkere tekeningen: in de eindcontrole opnieuw laten tekenen (±20 s per stuk).
3. Veiligheidsfilter van het tekenmodel weigert soms een plaat (2 van 42); de verwerking probeert het automatisch opnieuw.
4. Dagbudget 10.000: twee preken passen (±6.100), veel opnieuw tekenen of extra preken op dezelfde dag niet; dan gaat de
   verwerking na 01:05 (NL) verder.
5. Lange uitwerkingen (56–65 duizend tekens): leestijd is de grootste post in de actieve tijd. Risico dat Claude een zeer
   lang antwoord afbreekt; dan ‘ga verder’ vragen en het hele JSON-object plakken.
6. Van de ochtenddienst bestaat geen opname; die route gaat vanaf aantekeningen.
7. Luisterstudio: tegoed nodig; de Nederlandse stemmen zijn pas met tegoed te verifiëren. Zonder stem leest de site voor met
   de stem van het apparaat (geen blokkade voor 6 december).
8. Automatisch ophalen van de kerkwebsite is niet toegestaan (robots.txt); link plakken of bestand uploaden werkt (vraag 14).
9. Geen test op een echte iPhone (wel in de Safari-motor, WebKit, in CI).

## Hersteld tijdens de kwaliteitscontrole (live)

| Commit | Wat | Live |
| --- | --- | --- |
| 2d31b40 | Ontdekplaat: tik in het midden telt altijd (was 1–2 van 4) | f31dae77 |
| c499682 | Beheer: bedragen met komma; budgetuitleg bij plafond 10.000 | d90b22c2 |
| a1431c0 | Marge 1,5 op de geschatte neurons van het tekenmodel (werkelijk 22–43% hoger) | 344d7515 |
| fef7e0d | Luisterstudio: vier extra Nederlandse kandidaat-stemmen | 1977f4a0 |
| 1c811c8 | Mislukte tekenaanroep voorzichtig boeken | bbe6721d |
| cf76a65 | Label ‘Uitwerking schrijven’ | 25d81d05 |

## Vervolg 1 december (besluiten Martijn, middag)

### Illustraties: vaste regels (live sinds f4889281)

- **Johannes de Doper** heeft één eigen, vast uiterlijk (`JOHANNES_DE_DOPER` in `worker/gemeente/prent.ts`): slank en
  sterk, ±30 jaar, verweerd gebruind gezicht, **kort, ongetemd donkerbruin krullend haar boven de oren, volle ruige
  baard**, alleen een ruig knielang kleed van kameelhaar met een brede leren riem, blote armen, sandalen, geen mantel.
  Dat vervangt elke andere beschrijving van Johannes in de tekenstijl, wordt toegevoegd waar hij zonder voorbeeldplaat
  op een plaat of kleurplaat staat, en afwijkende beschrijvingen in het storyboard (‘long wild hair’, ‘short beard’)
  worden weggehaald. Zo lijkt hij niet meer op gangbare afbeeldingen van de Heere Jezus.
- **Geen moderne voorwerpen in Bijbelse taferelen:** een Bijbels tafereel (herkend aan het storyboardveld `tijd` of aan
  duidelijke woorden; ‘modern’, ‘Dutch’, ‘school’ e.d. gaan voor) krijgt een vaste omschrijving van de omgeving uit die
  tijd (steen en leem, olielampjes, kruiken, daglicht of vuur) en expliciet geen elektrisch licht, lampen met kap,
  stopcontacten, klokken, glazen ramen, brillen of moderne kleding.
- **De plaat toont wat de bladzijde vertelt:** de redactieopdracht vraagt nu een storyboard dat begint met de handeling
  van de bladzijde met alle genoemde personen en voorwerpen. De automatische controle waarschuwt als de tekst een
  Bijbelse persoon noemt die het storyboard mist, en bij moderne voorwerpen in een Bijbels storyboard. Het
  controlepunt ‘Prentenboek’ noemt deze punten.
- God, de Heere Jezus en engelen worden nooit afgebeeld (ongewijzigd).

### Gepubliceerde illustraties nagelopen (preek 1 en 3, 29-11)

Overzichtsvellen in de werkmap: `qa/shots/platen-preek1.jpg`, `qa/shots/platen-preek3.jpg`.

| Preek | Plaat | Bevinding | Voorstel |
| --- | --- | --- | --- |
| 3 (middag) | 4–7 bladzijde 1, 2, 3, 6; 8–11 bladzijde 1, 2; kleurplaat 2 | **Johannes lijkt op afbeeldingen van de Heere Jezus** (lang golvend haar, korte baard) | Opnieuw tekenen met het vaste uiterlijk |
| 3 | 4–7 bladzijde 2 | Tekst: Johannes zegt koning Herodes eerlijk wat niet goed is; plaat: Johannes alleen in de cel | Opnieuw: Johannes spreekt Herodes rustig toe in de paleiszaal |
| 3 | 4–7 bladzijde 2 en 6 | Raam met kozijn en ruitjes in de cel (te modern) | Wordt meegenomen bij het opnieuw tekenen (opening in de muur) |
| 3 | 4–7 voorbeeldplaat | Gezamenlijke plaat met drie personen, Johannes met lang haar | Eigen voorbeeldplaat per personage (Johannes, jonge en oudere leerling) |
| 1 (ochtend) | kleurplaat 3 (Petrus schrijft) | **Zandloper** op tafel: zandlopers bestaan pas sinds de middeleeuwen | Opnieuw zonder zandloper (olielampje en kruik) |
| 1 | 8–11 bladzijde 2 | Huizen met rechthoekige ramen met roeden (twijfelgeval) | Laten staan: vervangen alleen als een nieuwe plaat aantoonbaar beter is |
| 1 | 8–11 bladzijde 4 (zandloper op een rots) | Symbolisch beeld bij ‘één dag is als duizend jaar’, geen Bijbels tafereel | Laten staan |
| 1 en 3 | overige platen | Passen bij de tekst, geen tekst in beeld, geen afbeelding van God, de Heere Jezus of engelen | – |

**Werkwijze vervanging (besluit: alleen als de nieuwe aantoonbaar beter is):** de nieuwe platen worden getekend zodra het
gratis dagbudget beschikbaar is (02-12 na 01:00 NL; ±2.000 neurons inclusief tweede kandidaten), naast de oude gelegd
op één overzichtsvel en alleen gekozen als ze op de punten hierboven beter zijn en nergens slechter. De gepubliceerde
versie blijft zichtbaar tot de verbeterde versie opnieuw is gepubliceerd. Uitkomst wordt hier aangevuld.

### Antwoord op ‘is de veiligheidsmarge van 1,5 voldoende?’

Nee, niet voor alle opdrachten. Per aanroep gemeten (71 aanroepen, 01-12): het tekenmodel rekent altijd minstens vier
uitvoertegels (104,2 neurons), ook voor de kleine personageplaat (496×368). Die werd met de formule × 1,5 op 39 geschat:
2,7 keer te laag. Grote platen werden juist 13% te hoog geschat. De schatting is nu de gemeten kostprijs met 5% reserve
(zie `automatisering.md`, Modellen en kosten); daarmee ligt de boeking bij alle gemeten formaten 5–7% boven het
werkelijke verbruik. Samen met reserveren in één stap (ook parallel en bij herhaalpogingen) en het interne plafond van
9.500 blijft het verbruik onder de harde grens van 10.000.

### Ook live gezet of klaar voor uitrol

| Commit | Wat | Live |
| --- | --- | --- |
| 20da041 | Harde grens: reserveren in één stap, intern plafond 9.500 | f4889281 |
| ad54398, cb7a73d | Illustratieregels (Johannes, Bijbelse tijd, plaat = bladzijde), tekenkosten per aanroep | f4889281 |
| d9876af, ff0cb3e | Luisterstudio: directe tegoedlink; voorbeeldplaat per personage in het beheer | f4889281 |
| bbac634 | Antwoord van Claude met één knop terugplaatsen; tolerant inlezen | uitrol aangevraagd |
| a9d7386 | Eén centrale preek per zondag; herkennen van opnamen voorbereid (uit) | uitrol aangevraagd |

Productie: dagbudget Sionkerk op 9.500 gezet (01-12, 10:30 UTC).

## Nachtronde 2 december (00:25–01:40 UTC, gratis dagbudget)

### QA-middagpreek (id 8): laatste 3 kleurplaten

De verwerking ging om 00:05 UTC vanzelf verder en was om 00:06 klaar (‘klaar voor de eindcontrole’; 982 minuten
automatisch werk inclusief 16 uur wachten op het nieuwe dagbudget). 3 × 109,4 neurons. Bekeken
(`qa/shots/kp-preek8-nieuw.jpg`):

| Kleurplaat | Oordeel |
| --- | --- |
| Johannes in de gevangenis (#237) | Goed: Johannes met het vaste uiterlijk, olielampje, getralied venster |
| Johannes bij de Jordaan (#238) | **Fout: tekst in beeld** (‘John the Baestioı’) en een raam met kozijnen. Oorzaak waarschijnlijk het label ‘John the Baptist:’ in de opdracht; hersteld in `bcc0c42` |
| De lege kribbe (#239) | Zwak: hangende lamp lijkt op een gloeilamp, deur met moderne klink |

### Gepubliceerde platen opnieuw getekend

Werkwijze: storyboards aangescherpt (Johannes als vast personage met eigen voorbeeldplaat, Herodes-bladzijde, Petrus
zonder zandloper), per plaat 2 kandidaten, oud naast nieuw beoordeeld (`qa/shots/hertekenen-vergelijking.jpg`,
`hertekenen-ronde2.jpg`, `hertekenen-ronde3.jpg`), alleen gekozen als aantoonbaar beter.

Gevonden en hersteld tijdens de ronde (`bcc0c42`, live 03bad565): bij drie vaste personages op één plaat viel de code
terug op de oude gezamenlijke voorbeeldplaat (Johannes kwam terug met lang haar, de jonge leerling als kind). Nu krijgen
de eerste twee hun eigen voorbeeld; test toegevoegd.

| Preek | Plaat | Oud | Nieuw | Waarom beter |
| --- | --- | --- | --- | --- |
| Middag | Voorbeeldplaten | #41 (gezamenlijk, Johannes lang haar) | John #240, jonge leerling #242, oudere leerling #243 | Vast uiterlijk; per personage |
| Middag | 4–7 blz. 1 | #55 | #245 | Johannes niet meer als Jezus-afbeelding |
| Middag | 4–7 blz. 2 | #57 (Johannes alleen in de cel) | #268 | Toont wat de bladzijde vertelt: Johannes spreekt koning Herodes toe; alleen Herodes draagt een kroon (ronde 1 en 2 afgekeurd: kronen bij wachters, kroon op Johannes) |
| Middag | 4–7 blz. 3 | #56 | #271 | Johannes zit alleen twijfelend in de cel, zoals de tekst vertelt (ronde 1–2 afgekeurd: oude voorbeeldplaat, leerling als kind) |
| Middag | 4–7 blz. 6 | #59 (raam met ruitjes) | #272 | Johannes met twee volwassen vrienden, opening in de muur |
| Middag | 8–11 blz. 1 | #48 | #252 | Johannes op de rots bij de Jordaan met de menigte |
| Middag | 8–11 blz. 2 | #61 | #267 | Johannes ernstig in de cel (ronde 1 afgekeurd: vrolijk lachend) |
| Middag | Kleurplaat 2 | #67 | #256 | Johannes in de Jordaan met opgeheven hand; geen tekst in beeld |
| Ochtend | Kleurplaat 3 (Petrus) | #39 (zandloper) | #258 | Zelfde tafereel zonder zandloper; zuivere lijnen (#259 afgekeurd: gekleurde lamp) |

Verder ongewijzigd: alle andere platen van beide preken. Snelle versies gemaakt en gecontroleerd (16 van 16 per
preek). Inhoudelijke vergelijking concept ↔ gepubliceerd: **geen verschil buiten de illustraties** (het woensdagmoment
is pas om 07:00 openbaar en niet aangeraakt).

**Publicatie:** beide preken staan als ‘Gecontroleerd’ klaar; de gepubliceerde versie (met de oude platen) blijft
zichtbaar. Opnieuw publiceren werd in deze omgeving door de automatische veiligheidscontrole tegengehouden; dat doet
Martijn met één handeling per preek (Beheer → preek → Goedkeuren → Publiceren).

### Verbruik 2 december (eigen administratie, 01:40 UTC)

37 tekeningen: 30 platen en 7 kleurplaten, 4.229 neurons, geen mislukte aanroepen. Ruim onder de 9.500.

**Tegen het accountverbruik (uitrolhulp, GraphQL, 00:40 UTC):** werkelijk 3.975 neurons, alleen FLUX.2, 37 aanroepen,
één-op-één gelijk aan de eigen administratie. Eigen boeking ligt **6,4% boven werkelijk**: zonder voorbeeld +5,0%
(109,4 tegen 104,2), met één voorbeeld +6,6% (115,1 tegen 107,9), met twee +8,1% (120,7 tegen 111,7). Het interne
plafond van 9.500 wordt dus bereikt bij een werkelijk verbruik van ±8.900–9.050: via deze Worker komt het account niet
boven de 10.000. Geen ander verbruik op het account. **De harde grens is daarmee in de praktijk bevestigd.**
