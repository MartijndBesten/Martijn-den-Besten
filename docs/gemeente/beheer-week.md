# Wekelijks beheer: ‘Deze week’ (besluit Martijn, 2 december 2026)

Doel: maximaal **vijf minuten actieve beheertijd per zondag** (exclusief inhoudelijke correcties). Automatisering neemt
werk uit handen; Martijn beoordeelt het resultaat en publiceert. Er wordt nooit iets zonder zijn handeling openbaar.

## De werkwijze

1. **Opname aanleveren**: link naar de opname bij een nieuwe preek (of het automatisch herkende aanbod, zodra de kerk
   toestemming geeft).
2. **Automatisch verwerken**: uitschrijven, uitwerking, platen, kleurplaten, voorlezen en alle automatische controles
   (`automatisering.md`).
3. **Compact overzicht bekijken**: `/sionkerk/beheer` opent op **Deze week**. Per zondag de diensten, de status
   (wordt verwerkt / wacht op jou / gestopt / klaar / wijziging / gepubliceerd) en alleen wat aandacht nodig heeft.
4. **Goedkeuren en publiceren**: één knop ‘Keur goed en publiceer’, voor één of meerdere preken tegelijk.

## Wat het scherm toont (en wat niet)

- **Aandachtspunten** zijn alleen: jouw beurt (uitwerking inlezen), een gestopte verwerking, een illustratie die niet
  in orde is (ontbreekt, beschadigd) en inhoudelijke waarschuwingen (Bijbelverwijzing, uitspraak niet in de bron,
  taalregels, iets moderns in een Bijbels tafereel, prentenboek te lang, enz.). Waarschuwingen blokkeren niet maar
  vragen een bewuste keuze (‘Publiceer ondanks de punten hierboven’, standaard uit).
- **Snelle versies van illustraties** zijn geen aandachtspunt: de beheerpagina maakt ze zelf vóór het publiceren.
- **Nieuwe preek of wijziging.** Zonder gepubliceerde versie: ‘Nieuwe preek’. Met gepubliceerde versie wordt de
  concept-inhoud onderdeel voor onderdeel vergeleken (thema/samenvatting, kinderen 4–7, kinderen 8–11, tieners,
  volwassenen, verdieping, woensdagmoment, kleurplaat, voorlezen, illustraties). Alleen wat veranderd is staat bij
  ‘Gewijzigd’; alles wat gelijk is blijft zoals eerder goedgekeurd.
- **Alleen gewijzigde illustraties**: naast elkaar ‘Nu gepubliceerd’ en ‘Nieuw’, per gewijzigde plaat; één handeling
  keurt goed en publiceert.
- **Test- en QA-preken** (titel begint met TEST, TESTPREEK, QA of PROEFPREEK) staan alleen in het uitklapbare
  overzicht onderaan het scherm en onder Geavanceerd beheer. Ze tellen niet mee en worden nooit meegepubliceerd.
- **Geavanceerd beheer** (link onderaan, of tab): alle preken, transcripties, JSON/storyboards, afgewezen
  illustraties, versiegeschiedenis en herstel, instellingen, AI-verbruik, logboek, inzendingen, Luisterstudio.

## Publiceren in één handeling: wat er gebeurt

`POST /api/g/<kerk>/beheer/week/publiceer` `{ ids, bewust }` (code: `worker/gemeente/week.ts`). Per preek, alleen
als de automatische controles slagen: markering *gecontroleerd* → *goedgekeurd* → *gepubliceerd*, elk met een regel in
de versiegeschiedenis (herstel blijft mogelijk: Geavanceerd → preek → versies). De technische controle van alle
illustraties is dezelfde als in de handmatige route; een blokkerend punt of onvolledige verwerking weigert de preek,
de andere preken in dezelfde ronde gaan gewoon door. Wat niet gewijzigd is blijft staan; bestaande publicaties worden
nooit door deze route verwijderd.

## Navigatie voor bezoekers en beheerder

De gewone navigatie (`/start`, en dus ook de dienstkeuze op de preekpagina) toont **voor iedereen, ook ingelogd als
beheerder of met voorvertoningscode, alleen echte, gepubliceerde en zichtbare diensten**. Concepten en test-/QA-preken
verschijnen daar nooit; het beheer opent ze via een directe link. Een dienstkeuze verschijnt alleen bij meer dan één
dienst op die zondag; aanduiding: ochtenddienst / middagdienst / avonddienst. Zelfde code voor website en iOS-app
(`public/bijbelreis/gemeente/app.js`). Oorzaak van de eerdere testdiensten: voor beheerders (en codehouders) gaf
`/start` alle niet-ingetrokken preken, ook concepten en QA-preken.

## Foutpositieven

De waarschuwing ‘de tekst noemt X, maar het storyboard van de plaat niet’ is verwijderd: een plaat toont het
beeldmoment, niet elke persoon uit de verhaaltekst. Nieuwe waarschuwingen alleen toevoegen als ze een echt gevolg
hebben voor de bezoeker.

## Tests

`tests/gemeente-week.test.ts` (vergelijking, nieuw/wijziging, alleen-illustraties, gezamenlijk publiceren, test-preken
apart, navigatie als beheerder en bezoeker, aanduiding ochtend/middag) en de bestaande gemeentetests.
