# Productstrategie: website en app (besluit Martijn, 1 december 2026)

Deze strategie is leidend en vervangt eerdere voorstellen voor de opbouw van de app.

## Twee producten, één bron

| | bijbelreis.nl | Bijbelreis-app (iOS) |
| --- | --- | --- |
| Rol | Het volledige platform: ontdekken, bestuderen, voorbereiden, onderwijs | Het hulpmiddel **naast je open Bijbel** |
| Moment | Thuis of op school, met tijd | In de kerk, bij het Bijbellezen, op club of catechese, bij Bijbelstudie, met het gezin |
| Inhoud | Alles: atlas, verhalen, tijdlijn, personen, verdieping, lesmateriaal, digibord, werkbladen, gemeenteomgeving, bronnen, beheer | Wat helpt bij het gedeelte van nu: verhaal, reis, kaart, personen, plaatsen, verbanden |

Eén repository, één inhoud, één programma. De app is geen kopie van de website en geen tweede codebase.

## De toets voor elke appfunctie

> Helpt dit de gebruiker om beter te begrijpen wat hij op dit moment in de Bijbel leest of hoort?

Zo niet, dan hoort het op de website. De app verwijst er waar nodig naar.

## De app

- **Start**: één vraag, ‘Wat lees je vandaag?’. Typen (Bijbelboek, hoofdstuk, verzen, persoon, plaats, gebeurtenis) of
  een Bijbelboek en hoofdstuk kiezen. Daaronder alleen: verdergaan en het actuele thema.
- **Ontdekken**: Bijbelverhalen, Reizen, Personen, Tijdlijn, Speurtocht (de bestaande onderdelen van de atlas).
- **Gemeente**: optioneel. Wie een gemeente kiest, komt bij de preek van de week en het woensdagmoment. Bijbelreis werkt
  volledig zonder gemeente.
- **Bewaard**: bewaarde Bijbelgedeelten, verdergaan, het reispaspoort, hulp en privacy.

Rustig en discreet (bruikbaar tijdens een kerkdienst): geen geluid uit zichzelf, geen meldingen, weinig tekst, zoeken
in een paar tikken, verdieping bewaren voor later.

## Eerlijk over wat er is

Treffers komen alleen uit gegevens die al in de Bijbelreis staan. Rechtstreeks gekoppeld (‘Bij dit gedeelte’, ‘Op de
kaart’) staat los van wat alleen in de buurt ligt (‘Dichtbij in …’). Is er niets, dan staat dat er: ‘Bij dit
Bijbelgedeelte heeft Bijbelreis nog geen verhaal of reis.’ Er wordt niets bedacht en er is geen AI-aanroep.

## Hoe het is gebouwd

| Onderdeel | Bestand | Waar |
| --- | --- | --- |
| Verwijzingen lezen en koppelen op overlappende versbereiken; zoeken op naam; suggesties | `public/bijbelreis/lees.js` (gebruikt `verwijzing.js`) | website én app |
| De voorkant van de app: vier hoofdonderdelen en het startscherm | `apps/ios/app-laag/start.js`, `app-laag.css` | alleen app |
| Haken in de atlas | `BR.appStart` (inhoud van het startscherm) en `BR.scherm` (start, sluit, naar) in `app.js` | gedeeld |

- Geen tweede index: `lees.js` leest bij het eerste gebruik de 166 geschiedenissen, de reisstappen, de personen, de
  plaatsen en de verbanden (`elders`) en vergelijkt versbereiken.
- De app laadt haar voorkant zelf (`start.js` staat niet op de website). De tabs van de website staan in de app niet
  in beeld; de onderdelen zelf zijn dezelfde.
- Een treffer gebruikt dezelfde haken als de website (`data-v`, `data-go`, `data-mens`, `data-place`).
- Bewaarde gedeelten staan op het apparaat (`bijbelreis:bewaard`) en gaan mee in de reservekopie van de app-laag.
- Tests: `tests/bijbelreis-lees.test.ts` (op de echte inhoud; elke geschiedenis wordt met haar eigen verwijzing
  gevonden) en `apps/ios/scripts/test-webmap.mjs` (start, zoeken, bewaren, hoofdonderdelen).

## Nog niet in 1.1.0

- De Bijbelgedeelten van de dienst op Start tonen (nu: een directe ingang naar de preek van de week).
- Lesmateriaal, digibord en bronnen uit de app-interface halen en naar de website verwijzen (ze zijn nog bereikbaar via
  de atlas, niet via de hoofdonderdelen).
- Volledige redactieronde, de nieuwe tijdlijn en het vernieuwde reispaspoort.
