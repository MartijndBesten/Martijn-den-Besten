# HANDOFF — Bijbelreis × Sionkerk (‘Reis met ons mee’)

**Stand:** 29 november 2026, 15:00. **Volgende actor:** Martijn (goedkeuren en openbaar zetten), daarna AI voor de volgende preek.
Projectkennis, vragen en de (onbewerkte) bron: workbench `projects/bijbelreis-sionkerk/` (privé). Techniek: [README.md](README.md).

## Stand 2 december 2026 (vereenvoudigd beheer; uitrol wacht op Cloudflare-toegang)

**Code:** branch `claude/bijbelreis-1.1.0-integratie` (pull request 115: 1.1.0 + Sionkerk-stand 2-12 + `main` + vereenvoudigd
beheer). Werkwijze: [beheer-week.md](beheer-week.md).

- **Test-/QA-markering:** expliciet in `gm_waarde` (`test:<preek-id>`, geen schemawijziging); de titel (TEST, TESTPREEK, QA,
  PROEFPREEK) blijft vangnet. Gemarkeerde preken staan nooit in de bezoekersnavigatie, worden door het weekoverzicht en de
  handmatige statusroute nooit gepubliceerd of ingepland, en staan alleen onder ‘Test- en QA-preken’ en Geavanceerd beheer
  (knop op de preekpagina). Een gepubliceerde preek markeren vraagt bevestiging.
- **Atomair publiceren:** `week/publiceer` beoordeelt eerst alle preken (alleen lezen) en schrijft daarna alles weg in één
  D1-batch (één transactie), met per preek een guard op versie en wijzigingstijd (tussentijds bewerkt = niet gepubliceerd).
  Getest: uitval van de database (niets gewijzigd, nieuwe poging lukt), uitval halverwege (ook de eerder gepubliceerde
  versie ongemoeid), tussentijdse bewerking (die preek niet, de andere wel).
- **Uitrol bijbelreis.nl:** CI deployt alleen de hoofdsite; bijbelreis.nl gaat met `npm run deploy:bijbelreis`. Nieuw:
  workflow `.github/workflows/deploy-bijbelreis.yml` (handmatig starten): herstelpunt (Worker-versie en D1 Time
  Travel-bladwijzer), alleen-lezen controle op een kopie van de echte gemeentedatabase (`tests/prod-controle.test.ts`,
  alleen id's en categorieën in het openbare logboek), uitrol, livecontrole als bezoeker (`scripts/bijbelreis-livecontrole.mjs`:
  gepubliceerde diensten, titels, schrift en woensdagmoment ongewijzigd; niets nieuws zichtbaar) en automatisch terugdraaien.
  Poort vóór de uitrol: een nu zichtbare dienst die alleen op titel als test geldt blokkeert de uitrol tenzij hij bewust is
  opgegeven (invoer `test_slugs`) of eerst is gemarkeerd/hernoemd. Optie `alleen_controle` doet alles behalve uitrollen.
  **Uitgerold op 2-12-2026** via wrangler met een Cloudflare-token dat via het beveiligde formulier van de sessie is
  opgeslagen (de GitHub-workflow kon niet draaien: er is geen GitHub-geheim `CLOUDFLARE_API_TOKEN`). Worker `bijbelreis`
  versie `21210997-385f-422e-9bce-49ffa8ab3d8d` (commit a60a68ba). **Herstelpunten:** Worker-versie
  `03bad565-b40c-4d69-b41c-cc74beb8849b` (terug: `npx wrangler rollback 03bad565-b40c-4d69-b41c-cc74beb8849b -c
  wrangler.bijbelreis.jsonc`); D1 Time Travel-bladwijzer bijbelreis-gemeente
  `00000371-00000000-00005135-5dd0745e5246b942aa23dbfd1e639ae4`. Geen schemawijziging, geen datawijziging.
  **Controle vóór uitrol** op een kopie van de echte database (alleen lezen): #3 `2026-11-29-middag` echt en zichtbaar;
  #1 `2026-11-29-ochtend` is **ingetrokken** (niet live; zijn woensdagmoment van 2-12 is dus nu niet zichtbaar; opnieuw
  publiceren onder Geavanceerd beheer of na ‘Terugzetten’); #6, #7, #8 zijn niet-gepubliceerde testpreken (titel) en staan
  nu in het test-overzicht; er is niets om te publiceren. **Livecontrole na uitrol** (workflow ‘Livecontrole
  bijbelreis.nl’, bezoeker): navigatie = alleen `2026-11-29-middag`, `week.js` en nieuw beheer geladen, testpreken geven
  404, atlas en Sionkerk 200. Het beheer zelf (met inlog) is niet door de AI getest tegen productie.
- **TestFlight (2-12):** build 190 staat in groep ‘Bijbelreis intern’. De groep had **geen testers**; het
  accounthouder-account is toegevoegd (staat: INVITED: de uitnodiging per e-mail accepteren in de TestFlight-app).
  Hulpmiddelen in `apps/ios/scripts/appstore.py` en ios.yml (`appstore`: `testflight` leest alleen, `testflight-tester`
  voegt de beheerders van het team als interne testers toe).
- **App Store (2-12):** 1.1.0 (build 190) WAITING_FOR_REVIEW; 1.0.1 (build 148) READY_FOR_SALE en openbaar; 1.0.0 READY_FOR_SALE.
- **Repositorymigratie:** `MartijndBesten/Bijbelreis` is aangemaakt en nu **private** (leeg). De voorbereide migratie
  (workbench-branch `claude/bijbelreis-migration-release-fqmr0i`, `projects/bijbelreis/migratie/`) moet na het mergen van
  pull request 115 opnieuw worden gemaakt vanaf `main` (de patch raakt bestanden die dit werk ook wijzigt); daarna de
  geheimen (Cloudflare, App Store Connect) en omgevingen (`production`, `testflight`) in de nieuwe repository zetten.
- **Wijzigingen aan stabiliteit:** e2e-test ‘levertoelichting’ (Strooizout) was wisselvallig (faalde ook op `main`) en wacht
  nu tot de indeling stilstaat.

## Live

| | |
| --- | --- |
| Site | https://bijbelreis.nl/sionkerk — **voorvertoning**: zichtbaar voor de ingelogde beheerder en met een **voorvertoningscode** (alleen lezen; link aan Martijn gegeven, intrekken onder Beheer → Instellingen); bezoekers zien ‘Binnenkort’ (noindex) |
| Beheer | https://bijbelreis.nl/sionkerk/beheer (beheersleutel: aan Martijn gegeven in de sessie; wijzig hem onder Instellingen) |
| Worker | `bijbelreis`; versies op 29-11: `1e38db6a` (eerste, ccd710b) → `0be9ce15-8714-441f-b751-b4d96dd510ab` (13d6572) → `9ab0ffdc-b989-4366-9a49-86152125a277` (c8f8ae6) → `cbf3588f-3c97-43f9-aa43-f486dafc28b3` (a4ea02d) → `d0875590-e0ba-4bd5-b9ad-4ea2798b38bd` (495d0a6, PR #112, actueel). Herstelpunt van vóór de gemeenteomgeving: `ef506a85-aaa6-4b76-a549-f933acfe887c` |
| Database | D1 `bijbelreis-gemeente`, id `998caa7c-0686-4a59-9c73-565b19bdc1ac`, EU-jurisdictie (EEUR); migratie 0001 toegepast |
| Inhoud | Preek 29-11-2026 ochtend ‘Leven in het heden van Gods geduld’ (2 Petrus 3:3-13), status **Gecontroleerd**, met woensdagmoment 2-12 07:00 ‘Laat de gerechtigheid thuis zijn’ |
| Instellingen | openbaar **uit**, prikbord **uit**, inzenden aan (alleen zichtbaar voor beheerder zolang niet openbaar), AI-kleurplaat **uit**, AI-dagbudget 8.000 |
| iOS | Gemeentepagina in de app (webmap + adressen), camera/foto alleen voor kleurplaat insturen; PR #111 samengevoegd (main 90d5859); run 46270201363: simulatortest (iPhone 17 Pro/Pro Max, iPad Pro 13") en upload geslaagd → TestFlight-build **70** in groep ‘Bijbelreis intern’. Menu/tieners van PR #112 volgen in de volgende build. Externe indiening bij Apple: Martijn (privacylabel, zie `docs/bijbelreis-ios/APPSTORE.md` §12) |

## 29-11 middag: feedback Martijn verwerkt (PR #112, live als `d0875590`)

- Taalregel: nergens ‘etappe(s)’ (zie README §Taal; AI-opdracht, automatische controle, test). Intro ‘De reis’ vervangen.
- Mobiel: Menu-knop met alle onderdelen; jaarlijn staand op de telefoon, op de start alleen de komende weken.
- Tieners visueel (kern, kleurtegels, gesprek, vraagkaarten, badge); overal eerst kort met ‘Lees meer’.
- Voorvertoningscode (alleen lezen, web + app).
- Live gecontroleerd (iPhone 15, tablet 820, desktop 1440): alle tien pagina's ingelogd; met alleen de code: inhoud
  zichtbaar, tieners interactief, beheer blijft 401; anoniem ‘Binnenkort’; atlas ongewijzigd.
- App: nieuwe TestFlight-build nodig om menu/tieners in de app te krijgen (webmap zit ín de app).

## Getest (29-11)

- Unit (vitest, echte SQL): workflow, zichtbaarheid, beheer alleen met sessie + kop + zelfde oorsprong, woensdag op tijd,
  EXIF weg, moderatie/melden/verwijderen met code, AI-budget, AI-citaten vervangen/weggehaald, kerkelijk jaar, woordzoeker.
- Lokaal (wrangler + Playwright): inloggen via formulier, veldeditor opslaan, versies, inzenden met bijsnijden en drie
  bevestigingen (synthetische tekening), goedkeuren, prikbord + detail, PDF (A4, zuiver zwart-wit), vrij woord en
  weigering onbekend woord, woordzoeker volledig opgelost met de muis. Geen paginafouten.
- App-modus (www/ met data-app="ios", API omgeleid): ingang in de atlas, hash-routering, alleen verzoeken naar bijbelreis.nl.
- **Live** (bijbelreis.nl, desktop 1440, iPhone 15, tablet 820): alle tien pagina's ingelogd; anoniem alleen ‘Binnenkort’
  en `preek` → 404; atlas ongewijzigd (app.js byte-gelijk). Gevonden en hersteld: zijmarge op telefoon/tablet, sprong naar
  het eerste spel.
- **Live Workers AI** (proefpreek, daarna verwijderd): uitwerking in 71 s, transcriptie 3 s geluid: werkt; 455 neurons.
  Bevinding: het model citeerde 2 Petrus 3:13 verkeerd en draaide ‘uitstellen, niet afstellen’ om → citaten worden nu
  server-side vervangen door geverifieerde HSV-verzen of leeggemaakt; elke AI-uitwerking krijgt een controlewaarschuwing.

**Niet getest:** echte iPhone/iPad en Safari op een Mac (alleen Chromium/WebKit-emulatie en de CI-simulator); camera in
de iOS-app; printen vanaf iOS (gaat via Safari); webpush (niet gebouwd, zie onder).

## Volgende preek toevoegen (kort)

Beheer → Nieuwe preek → bron (audio uitschrijven of transcriptie plakken) → ‘Genereer met Workers AI’ of ‘Kopieer de
opdracht’ naar Claude/ChatGPT en antwoord plakken → controleren in het formulier (vooral citaten, toeschrijving en de
theologische lijn) → Gecontroleerd → Goedkeuren → Publiceren of Inplannen. Woensdagmoment verschijnt vanzelf.
Advies: route B (Claude) geeft rijkere en betere uitwerkingen dan Workers AI; Workers AI is handig voor uitschrijven.

## Open (beslissingen van Martijn) — zie workbench VRAGEN.md

1. Uitwerking 29-11 goedkeuren en publiceren. 2. Omgeving openbaar. 3. Toestemming predikant/kerkenraad. 4. HSV-citaten
(toestemming Stichting HSV). 5. Prikbord openbaar. 6. App Store-privacylabel (foto's) bij openbare release. 7. AI-kleurplaat.
8. Email Routing op bijbelreis.nl (meldingen).

## Bewust (nog) niet gebouwd

- **Pushmeldingen** (app/webpush): vraagt een APNs-sleutel/VAPID-sleutels en een verzenddienst. Nu: wekelijkse herinnering
  via agenda-bestand (`/api/g/sionkerk/even-stilstaan.ics`), werkt op iPhone, Android en computer zonder gegevens.
- **E-mailabonnement**: geen; mogelijk later via Email Routing.
- **Universele links** (bijbelreis.nl/sionkerk opent de app): vraagt de capability Associated Domains in het
  ontwikkelaarsaccount. In de app werken interne links en de ingang onder ‘Voor ouders en leiders’.
- **Opname-link automatisch ophalen**: alleen een link opslaan/tonen; geen automatische download (rechten onbekend).

## Kosten

Geen nieuwe kosten. Worker, D1 en Workers AI vallen binnen het bestaande Cloudflare-account; AI hard begrensd binnen het
gratis dagtegoed (vandaag 455 van 10.000 neurons). iOS-CI draait op gratis macOS-runners (openbare repository).
