# Automatische preekverwerking

Opdracht Martijn, 30 november 2026: het publicatieproces vereenvoudigen. Doel: opname, link of transcriptie toevoegen →
alles wordt automatisch gemaakt (uitwerking per leeftijdsgroep, prentenboekverhalen met storyboard en platen,
voorlezen, activiteiten, kleurplaten, woensdagmoment, inhoudelijke en technische controles) → Martijn controleert en
publiceert. Zo min mogelijk kopiëren en plakken tussen applicaties; streven naar **15–30 minuten actieve werktijd per
preek**, zonder concessies aan de kwaliteit. **Redactionele eindcontrole blijft altijd bij Martijn: er wordt niets
automatisch gepubliceerd.**

Code: `worker/gemeente/verwerking.ts` (stappen), `teken.ts` (platen), `stem.ts` (voorlezen), `ai.ts` (modellen en
budget), migratie `migrations-gemeente/0002_verwerking.sql`. Beheer: kaart ‘Automatisch verwerken’ bij elke preek en
het veld ‘Link naar de opname’ bij een nieuwe preek. Tests: `tests/gemeente-verwerking.test.ts`.

## Wat Martijn doet (actieve tijd)

| Stap | Wie | Tijd |
| --- | --- | --- |
| Nieuwe preek: datum, dienst, Schriftgedeelte, en de link naar de MP3 ‘alleen preek’ van de kerkwebsite plakken | Martijn | 1–2 min |
| Uitschrijven (±5 min voor 25 min preek) | server | – |
| Uitwerking: opdracht kopiëren naar Claude, antwoord terugplakken (alleen bij ‘Ik zelf via Claude’, de standaard) | Martijn | ±5 min |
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
| **Kerkwebsite** (hervormdhouten.nl → Beluister diensten) | Per dienst een MP3 ‘alleen preek’ (±20 MB) met voorganger, Schriftlezing en YouTube-link; ophalen in delen werkt | Geen RSS of API; de MP3 komt 1–8 dagen na de dienst; `robots.txt` weert automatische bezoekers | **Gekozen route**: Martijn plakt de link; de Worker haalt alleen dat ene bestand op. Automatisch nieuwe diensten zoeken (de lijst op de site uitlezen) alleen met toestemming van de kerk (VRAGEN 14) |
| **Kerkdienstgemist** (station van de Sionkerk) | Per kerk een RSS-feed met MP3 (`?media=audio`), ook als privéfeed met sleutel | Stationpagina scrapen of de stream opnemen | Niet gebouwd: vraagt de feedlink (en eventueel privésleutel) van de beheerder van het station (VRAGEN 14). Snelste route: de opname staat er direct na de dienst |
| **Kerkomroep** | RSS per kerk | Geen station van de Sionkerk gevonden | Valt af |
| **YouTube** | Link bewaren om terug te kijken; nieuwe diensten signaleren via de kanaalfeed; insluiten met begin- en eindtijd | Audio of ondertitels downloaden (verboden in de voorwaarden van YouTube); ondertitels via de API alleen met inlog van de kanaaleigenaar | Link wordt bewaard bij de preek; een YouTube-link als audiobron wordt geweigerd met uitleg |
| **Eigen bestand / transcriptie** | Uploaden in het beheer (in de browser uitgeschreven) of plakken | – | Blijft als terugval |

## Modellen en kosten

| Onderdeel | Model | Verbruik per preek (schatting, zie metingen) |
| --- | --- | --- |
| Uitschrijven | Workers AI whisper-large-v3-turbo | 46,63 neurons per minuut: 25 min ≈ 1.150 |
| Uitwerking | Claude (eigen abonnement of tegoed), zie hieronder | – |
| Platen (±14) en kleurplaten (3–4) | Workers AI FLUX.2 [klein] 4B | ±80–105 per tekening: ±1.500 |
| Voorlezen | ElevenLabs via AI Gateway (tegoed) | ±2.200 tekens ≈ $0,22 |
| Terugluisteren | whisper | ±25 per bladzijde |

**Besluit Martijn 01-12-2026: voorlopig maximaal 10.000 neurons per dag (alleen het gratis deel); plafond in de code 10.000.** Eerder voorgesteld: dagbudget 15.000 neurons, accountplafond 16.000: hoogstens $0,066 per dag boven het gratis
deel, alleen op dagen dat het nodig is. Eén volledige verwerking past binnen één dag; twee preken op één dag lopen door
tot na middernacht.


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

_Volledige praktijktest met een echte opname (link naar de MP3 van 22-11, ochtend) volgt zodra deze versie live staat._
