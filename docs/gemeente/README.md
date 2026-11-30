# Bijbelreis – Reis met ons mee (gemeenteomgeving)

Eerste gemeente: **Sionkerk Houten** op `https://bijbelreis.nl/sionkerk`, beheer op `https://bijbelreis.nl/sionkerk/beheer`.
Ontwikkeld door Denckh. Begonnen 29 november 2026 (eerste adventszondag). Status en open punten: [HANDOFF.md](HANDOFF.md).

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
3. **Uitwerking**: A. *Genereer met Workers AI*, of B. *Kopieer de opdracht* → plak in Claude/ChatGPT → plak het antwoord
   terug → *Antwoord inlezen*. Beide worden status **Gegenereerd**, met waarschuwingen (verwijzingen, toeschrijving).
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

## Platen snel laden (feedback Martijn, 30-11-2026: ‘de eerste afbeelding laadt steeds slecht’)

Oorzaak (gemeten op een gesimuleerde telefoonverbinding van 12 Mbit/s): alle zes platen van het prentenboek werden
tegelijk opgehaald (`loading="lazy"` werkt niet, want alle bladzijden liggen op dezelfde plek) en elke plaat was een JPEG
van maximale kwaliteit uit het beeldmodel (± 600 kB, uit D1 in ± 1 s). De eerste plaat verscheen pas na ± 6 s.

- **Volgorde** (`prentenboek()` in `app.js`): eerst de zichtbare plaat (`fetchpriority="high"`), daarna op de achtergrond
  de volgende, steeds één tegelijk. Wie doorbladert naar een plaat die nog niet binnen is, krijgt die meteen. Bij
  afdrukken worden alle platen opgehaald.
- **Cache** (`worker/bijbelreis-app.ts`): openbare beelden (`/api/g/<kerk>/kleurplaat/<id>.jpg`, status actief, zonder
  `?v=`) komen uit de Cloudflare-cache van het datacenter. De bytes van een beeld-id veranderen niet, behalve bij
  verkleinen (zelfde beeld); dan wordt de cache van dat datacenter gewist en verloopt hij elders binnen 24 uur.
- **Verkleinen** (`POST beheer/preek/<id>/verklein`): bij het openen van een preek in het beheer en na elke nieuwe
  tekening maakt de beheerpagina van platen boven 320 kB een kleinere JPEG (platen kwaliteit 0,86, kleurplaten 0,92 voor
  het afdrukken; ± 150–250 kB). De server accepteert alleen een geldige JPEG met dezelfde afmetingen die minstens 10 %
  kleiner is. Geen nieuwe inhoudsversie en geen nieuwe goedkeuring; het logboek noemt ‘plaat verkleind’.
- Gevolg van de cache: een plaat die uit de inhoud wordt gehaald, blijft via zijn directe adres tot 24 uur bereikbaar
  (dat gold al via de browsercache). De pagina's verwijzen er dan niet meer naar.
- Uitgevoerd op 30-11-2026: 70 platen van de preken van 29-11 verkleind (40,7 MB → 14,4 MB).

## Kosten

- Hosting, Worker, D1: binnen het bestaande Cloudflare-account (Workers Paid). Geen nieuwe diensten.
- Workers AI: elk account heeft 10.000 gratis neurons per UTC-dag; daarboven $0,011 per 1.000. De code weigert boven het
  dagbudget per kerk (standaard 8.000) en boven 9.000 voor het hele account. Schatting per aanroep: transcriptie 46,6
  per audiominuut (45 min ≈ 2.100), uitwerking ≈ 1.000–1.500, kleurplaat (bezoeker, standaard uit) ≈ 58, prentenboekplaat ≈ 80, kleurplaatscène ≈ 105. Zichtbaar onder Beheer → AI-verbruik.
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
