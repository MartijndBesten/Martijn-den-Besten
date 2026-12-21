# De iOS-app staat niet meer in deze repository

De Bijbelreis-app (`nl.bijbelreis.app`) wordt sinds de afsplitsing van 4 december 2026 gebouwd en
uitgebracht vanuit **`MartijndBesten/Bijbelreis`**. Die repository heeft de volledige route: bouwen en
testen in de simulator, de WebKit-webmaptest, TestFlight en App Store Connect.

Daarom is `.github/workflows/ios.yml` hier op 21 december 2026 verwijderd. Hij bouwde dezelfde app uit
een kopie van `apps/ios/` die sinds de afsplitsing niet meer is bijgewerkt — vastgesteld op 21-12:
gelijk bundel-id `nl.bijbelreis.app`, terwijl `Bijbelreis` nieuwere bestanden heeft (`app-laag/toen.js`,
`scripts/maak-toen.mjs`, `scripts/test-preekfilm.mjs`). Twee repositories bouwden dus dezelfde app, op
macOS-runners die ruim tien keer een Linux-minuut kosten.

**Een iOS-wijziging hoort in `MartijndBesten/Bijbelreis`.** Zet de workflow hier niet terug.

## Nog op te ruimen

- `apps/ios/` in deze repository is een verouderde kopie. Hij wordt nergens meer door een workflow
  gebruikt. Verwijderen gebeurt in een aparte opdracht van Martijn (`AGENTS.md`: bestanden verwijderen
  alleen op expliciete opdracht).
- Van de 40 e2e-specs in `e2e/` zijn er **31 identiek aan die in `Bijbelreis`**; die draaien nu dubbel.
  `martijndenbesten.com/bijbelreis` stuurt door naar `bijbelreis.nl`, dus deze repository serveert die
  inhoud niet meer. Ontwarren vraagt ook aanpassing van de Playwright-projecten in
  `playwright.config.ts` (`tablet` draait uitsluitend bijbelreis-specs, `mobiel` deels). Eigen specs van
  deze repository: `control-center`, `drie-d`, `hoofdkwartier`, `loket-api`, `museum`, `navigatie`,
  `strooizout`, `uiterlijk`.

De noodroute `deploy-bijbelreis.yml` blijft staan: die start alleen met de expliciete invoer
`OUDE-VERSIE-TERUGZETTEN` en kost vrijwel niets.
