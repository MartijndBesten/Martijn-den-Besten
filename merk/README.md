# merk/ – de centrale bron van het beeldmerk van Bijbelreis

Hier staat het beeldmerk **H3** (definitief, 30 november 2026), de dromedaris, de merkkleuren en de animaties. Alles wat
het beeldmerk toont – website, Sionkerk-omgeving, favicon, iconen, deelafbeelding, app-icoon en openingsscherm van de
iOS-app – wordt hieruit gemaakt.

**Iets wijzigen?** Wijzig het hier, draai `node scripts/merk-bouw.mjs` en controleer met `npx vitest run tests/bijbelreis-merk.test.ts`.
Wijzig nooit de gemaakte bestanden in `public/` of `apps/ios/` zelf: de test meldt dat en de volgende bouw overschrijft het.

Uitleg, regels (onder de 48 pixels alleen de ster, geen extra vormen, één bult) en het overzicht van alle uitingen:
[docs/bijbelreis-beeldmerk/README.md](../docs/bijbelreis-beeldmerk/README.md).

`archief/` is het ontwerparchief (alle ontwerpen uit de drie rondes en de ontwerpstudio op bijbelreis.nl/ontwerp, achter
een toegangscode). Niet in gebruik voor de site, alleen als naslag.
