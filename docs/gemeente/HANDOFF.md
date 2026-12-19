# HANDOFF — Bijbelreis × Sionkerk (‘Reis met ons mee’)

**Actuele stand: 13 december 2026 (Derde Advent live, zie hieronder).** Eerdere stand 2 december 2026, 11:15 NL: De 1.1.0-website-uitrol en het vereenvoudigde beheer zijn afgerond. TestFlight-toegang is door Martijn bevestigd als werkend. Geen verdere handeling van Martijn nodig om de huidige release te gebruiken.

Projectkennis en besluiten: workbench `projects/bijbelreis-sionkerk/`. Technische bron en productiecode: `MartijndBesten/Martijn-den-Besten`, branch `main`. De repo `MartijndBesten/Bijbelreis` is private maar leeg; hij is niet de actieve bron en wordt voor deze release niet gebruikt.

## Stand 2 december 2026 — afgerond

- **Code-integratie:** PR [#115](https://github.com/MartijndBesten/Martijn-den-Besten/pull/115) is gemerged naar `main` (mergecommit `e181046b559376d3713c9443bbffd4d832bd3ea8`). Bevat Bijbelreis 1.1.0, de Sionkerk-stand van 2 december en het vereenvoudigde weekbeheer. Typecheck, build en 763 unit-tests slaagden volgens de PR-controle.
- **Productie-uitrol:** live op `bijbelreis.nl`; Worker-versie begint met `21210997`. Vooraf is Worker-herstelpunt `03bad565-b40c-4d69-b41c-cc74beb8849b` vastgelegd en D1 Time Travel-bladwijzer `00000371-00000000-00005135-5dd0745e5246b942aa23dbfd1e639ae4`.
- **Publieke navigatie:** alleen echte gepubliceerde diensten worden getoond, ook voor beheerders en voorvertoningscodehouders. Test-/QA-preken zijn niet zichtbaar in de navigatie en geven bezoekers een 404. Er is één gepubliceerde dienst: de middagdienst van 29-11.
- **Beheer:** `/sionkerk/beheer` opent op ‘Deze week’. De gewone publicatieroute is één knop ‘Keur goed en publiceer’; details en herstel blijven onder Geavanceerd beheer. Productiedata zijn bij de uitrol alleen-lezen geïnspecteerd via een kopie; de kopie is verwijderd en de database is niet gewijzigd.
- **Sionkerk-inhoud:** ochtenddienst 29-11 staat al als ingetrokken in de database; dit is niet door deze uitrol veroorzaakt. De middagdienst is de enige gepubliceerde dienst. De woensdaginhoud stond bij de ingetrokken ochtenddienst; de middagdienst heeft geen woensdagmoment met tijdstip. De livecontrole bevestigde dat de site verder correct werkt, maar valideerde het woensdagmoment niet als zichtbaar. **Laat de ingetrokken ochtenddienst ingetrokken.** Het woensdagmoment is dus een inhoudelijk aandachtspunt voor een volgende inhoudsronde, niet iets om de ingetrokken dienst automatisch terug te publiceren.
- **Illustraties 29-11:** negen verbeterde platen zijn gegenereerd en klaargezet, maar niet gepubliceerd. Publiceren vraagt een inhoudelijke keuze. Omdat Martijn aangaf dat de eerdere handmatige stappen te veel werk zijn en de bestaande gepubliceerde platen blijven staan, is dit bewust uitgesteld; geen actie nu nodig.
- **TestFlight:** build 190 (1.1.0) is beschikbaar in de groep ‘Bijbelreis intern’. Martijn heeft bevestigd dat TestFlight werkt. Dit punt is gesloten; geen uitnodiging meer open.
- **App Store:** 1.1.0 (build 190) was bij de laatste gecontroleerde status ingediend en wachtte op Apple-review; 1.0.1 blijft de openbare App Store-versie totdat Apple 1.1.0 vrijgeeft.
- **Repository:** de actieve bron blijft `MartijndBesten/Martijn-den-Besten`. `MartijndBesten/Bijbelreis` is private maar leeg. Migratie en verplaatsing van Actions-secrets/omgevingen zijn niet uitgevoerd; dit is niet nodig voor de huidige livegang en wordt niet tussentijds gedaan om productie stabiel te houden.
- **Besluit productrichting:** eerst gebruiken wat er staat; geen nieuwe functies of extra tegoed. Alleen concrete problemen uit het gebruik oplossen. Volgende normale verwerking: zondag 6 december.

## 13 december 2026: Derde Advent (‘Scheur de hemel open!’)

- **Preek** `2026-12-13-ochtend` (id 10), Jesaja 63:7–64:7, ds. Arnold van Campen, Heilig Avondmaal. Bron: de
  samenvatting van de gehouden preek die Martijn aanleverde (geen transcriptie; daarom geen letterlijke citaten van de
  predikant) en de preekschrijfkaarten ‘kaart 3 derde advent’ (repository `Bijbelkaartspel`). Alle groepen volledig:
  4–7, 8–11 (Bijbelvragen, sleep, aanvullen, woordzoeker; spelcontrole geslaagd), tieners (zes vragen, dilemma, quiz),
  volwassenen (punten, Psalm 13/139/85, Heilig Avondmaal-blok), verdieping, woensdag 16-12 07:00.
- **Nieuw:** lichtbeeld ‘Licht door de scheur’ (zes stappen) en gezinsmoment ‘Licht door een kier’ (README §Lichtbeeld).
- **Platen:** 17 getekend via de automatische verwerking (cron, stap `platen`), visueel beoordeeld; vijf opnieuw getekend
  met scherpere opdracht (Griekse tempel, maan als stralenkrans, duif, bliksem, koffiekopje). Ca. 2.400 neurons
  (binnen het gratis dagtegoed). Snelle versies (WebP 768/1024/432) gemaakt en gecontroleerd.
- **Downloads:** preekschrijfkaart 4–8 en 9–13 (#363, #364). De QR-codes op de kaarten wijzen naar
  `https://bijbelreis.nl/sionkerk` (gedecodeerd en gecontroleerd).
- **Kerntekst:** Jesaja 64:1 (HSV), tekst aangeleverd door Martijn (schermafbeelding HSV, 13-12-2026); ook als
  lezing in het gezinsmoment. Jesaja 64:1–3 staan nu in `hsv.ts`.
- **Uitrol:** sinds december 2026 vanuit de zelfstandige repository `MartijndBesten/Bijbelreis` (workflow ‘Uitrol bijbelreis.nl’ daar; herstelpunt en D1-bladwijzer in de workflowsamenvatting). De gelijknamige workflow in deze repository is alleen nog een noodroute en start niet zonder uitdrukkelijke bevestiging.
- **Lichtbeeld vernieuwd (13-12, verzoek Martijn):** de SVG-tekening is vervangen door zes filmische beelden uit de
  eigen tekenaar (`scripts/lichtbeeld/`): procedurele wolken, een grillige scheur, lichtstralen die het land raken. De
  zes stappen, de bediening en de adventskaarsen zijn gebleven. Uit dezelfde tekenaar komt een film van 42 s voor
  WhatsApp-status (1080 × 1920, aan Martijn geleverd; niet op de site). Zie README §Lichtbeeld.

## 12 december 2026: vaste preekschrijfkaarten

- Nieuwe pagina `/sionkerk/preekschrijfkaarten` met de zes universele preekschrijfkaarten (versie 1.1; bron: repository
  `Bijbelkaartspel`, map `sionkerk-preekschrijfkaarten`). Bestanden: `public/bijbelreis/gemeente/preekschrijfkaarten/`
  (zes PDF's van twee pagina's en zes WebP-voorbeelden, samen ca. 1 MB).
- Ingangen: brede tegel op de start, blok ‘Preekschrijfkaarten’ op Kinderen (4–8) en Tieners (9–13). Niet in de app
  (printen kan daar niet; zelfde keuze als de downloads per preek).
- Een nieuwe kaartversie: PDF's en voorbeelden in die map vervangen en de kB-getallen in `KAARTEN` (app.js) bijwerken.
- De gecombineerde printbestanden staan bewust niet op de site (Worker-grootte: ingebed ca. 7,1 MB gzip van 10 MB).

## Live-adressen

- Website: https://bijbelreis.nl/
- Sionkerk: https://bijbelreis.nl/sionkerk
- Beheer: https://bijbelreis.nl/sionkerk/beheer

## Herstel

- Worker terugzetten: `npx wrangler rollback 03bad565-b40c-4d69-b41c-cc74beb8849b -c wrangler.bijbelreis.jsonc`
- D1 Time Travel-herstelpunt: `00000371-00000000-00005135-5dd0745e5246b942aa23dbfd1e639ae4`

## Volgende stap

Geen technische vervolgactie ingepland. Gebruik de huidige versie. Bij de volgende zondagse verwerking: voeg één gekozen preek toe, laat de automatische verwerking lopen, controleer inhoud en platen en publiceer via ‘Deze week’. Bespreek het woensdagmoment opnieuw bij die inhoudsronde; publiceer de ingetrokken ochtenddienst niet automatisch.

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
