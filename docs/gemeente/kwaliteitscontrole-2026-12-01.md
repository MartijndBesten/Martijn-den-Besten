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

_Resultaten: zie de tabellen verderop (aangevuld na de verwerking)._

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
