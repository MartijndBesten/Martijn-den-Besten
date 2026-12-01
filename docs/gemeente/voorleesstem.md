# Voorleesstem voor de prentenboeken

Opdracht Martijn, 30 november 2026: een vaste Nederlandse vrouwenstem die klinkt als een ervaren kinderboekenvoorlezer,
vooraf gegenereerd en opgeslagen (één audiobestand per bladzijde), met een luisterstudio in het beheer om vijf stemmen
te vergelijken. **Martijn kiest eerst de stem; daarna wordt die structureel doorgevoerd.** Geen nieuwe kosten zonder
akkoord.

**Stand 30-11-2026 (avond):** Martijn is akkoord met ElevenLabs via Cloudflare en een eenmalig starttegoed van $10;
hij luistert eerst en kiest zelf. **Luisterstudio gebouwd** (beheer → tab Luisterstudio, `worker/gemeente/stem.ts`,
commit e4ff55f): kandidaten in volgorde van voorkeur (Ruth, Melanie, Jennifer uit de Nederlandse bibliotheek — werken
alleen als AI Gateway ze kent —, daarna de standaardstemmen Sarah, Matilda, Alice, Laura, Lily via het meertalige
model v3); de studio maakt fragmenten tot er vijf werken. Elk fragment wordt teruggeluisterd met whisper (welke woorden
kwamen niet terug), kosten worden in dollar geboekt en begrensd door een maandbudget ($3, instelbaar). Uitspraakregels
(bijv. Bijbelverwijzingen voluit) in `uitspraak.ts`, eigen regels in het beheer. Na de keuze spreekt de automatische
verwerking elke bladzijde in (`audio_id`, zelfde plek als eigen opnamen); Safari krijgt de audio in delen (HTTP 206).
**Nog niets gegenereerd:** wacht op de uitrol en op het tegoed. Niet getest tegen de echte dienst (zonder tegoed
geeft AI Gateway een fout): de stem-ID's en de vorm van het antwoord zijn pas zeker na de eerste fragmenten.

**Stand 01-12-2026 (besluiten Martijn):** de **zeven kandidaten** in de Luisterstudio blijven (Ruth, Melanie, Jennifer,
Roos, Marianne, Bella en Noa uit de Nederlandse bibliotheek; daarna standaardstemmen als terugval). Martijn laadt zelf
het tegoed (instructie hieronder, ook in de Luisterstudio met directe link). Daarna: beschikbaarheid van de stemmen
controleren en vergelijkbare fragmenten maken (dezelfde tekst, dezelfde instellingen); **Martijn kiest de definitieve
stem**. Een proef op 01-12 mislukte zonder kosten (‘Insufficient unified billing credits’: nog geen tegoed).

**Stand 01-12-2026 (avond): in rust (besluit Martijn).** Er is geen AI Gateway-tegoed geladen (proeven om 14:17 en 19:12
gaven ‘2021: Insufficient unified billing credits’, zonder kosten). Martijn: voorlopig laten rusten, geen extra tegoed,
de huidige voorleesfunctie (stem van het apparaat) blijft. De Luisterstudio en de code blijven staan; zodra er tegoed is,
werkt alles zonder aanpassing (fragmenten maken in Beheer → Luisterstudio).

## Uitgangssituatie

- De site leest nu voor met de stem van het apparaat (Web Speech API, `public/bijbelreis/gemeente/voorlezen.js`). Die
  stem verschilt per toestel en browser, is niet te sturen en klinkt als een computerstem.
- Er is al een plek voor audio per bladzijde: een bladzijde met `audio_id` speelt dat bestand af in plaats van de
  computerstem (nu bedoeld voor zelf ingesproken tekst; `POST beheer/preek/<id>/…`, opslag in dezelfde tabel als de
  platen, afspelen via `/api/g/<kerk>/media/<id>`). Vooraf gegenereerde audio gebruikt dezelfde plek.
- Omvang (gemeten op de live inhoud van 29-11): 6 bladzijden per prentenboek, per preek twee boeken (4–7 en 8–11).
  Per boek 920–1.450 tekens; per zondag met twee preken 4.448 tekens; **per maand ongeveer 19.350 tekens**.

## Onderzoek (30-11-2026)

Bronnen: documentatie van de aanbieders via zoekresultaten en de documentatiezoeker van Cloudflare. De pagina's van
OpenAI, Google en Microsoft zelf waren vanuit de bouwomgeving niet te openen; wat daarop rust, is als zodanig gemerkt.
Er is niets beluisterd: oordelen over klank zijn een inschatting.

| Aanbieder | Nederlandse vrouwenstemmen | Sturing en uitspraak | Prijs per 1.000 tekens | Nodig om te starten |
| --- | --- | --- | --- | --- |
| **ElevenLabs** | Ruth (‘Friendly Children's Storyteller’), Melanie, Jennifer (stem-ID's uit een externe catalogus, nog te bevestigen) | stemming via instellingen, tekst ervoor/erna meegeven, vaste `seed`; uitspraakwoordenboek met vervangregels | $0,10 (Multilingual v2 en v3), $0,05 (Flash/Turbo) | via Cloudflare: alleen tegoed; rechtstreeks: abonnement vanaf $6 per maand |
| **Microsoft Azure** | `nl-NL-ColetteNeural`, `nl-NL-FennaNeural`; nieuw `nl-NL-Fleur` (HD) | volledige SSML en lexicon bij Colette/Fenna; beperkt bij HD | circa $0,015 (neuraal), circa $0,022 (HD) (derde bronnen) | eigen Azure-account met creditcard |
| **Google Cloud** | `nl-NL-Chirp3-HD-Aoede`, `-Kore`, `-Leda`, `-Zephyr`; WaveNet A/D/E/F | pauzes en eigen uitspraak (IPA) bij Chirp 3 HD; volledige SSML bij WaveNet | $0,03 (Chirp 3 HD; eerste miljoen tekens per maand gratis), $0,004 (WaveNet) | Google Cloud-project met betaalrekening |
| **OpenAI** | generieke stemmen, Nederlands ondersteund | vrije aanwijzing voor toon | circa $0,015–0,03 | **valt af:** de spraakmodellen stoppen op 6 januari 2027 |
| **Cloudflare Workers AI (eigen modellen)** | geen | – | – | geen Nederlands (Aura: Engels/Spaans; MeloTTS zonder Nederlands) |
| **Stem van het apparaat (nu)** | per toestel anders | geen | gratis | – |

Gebruiksrechten: bij betaald gebruik mag de audio openbaar worden gepubliceerd (ElevenLabs vanaf een betaald
abonnement of via betaalde API; Azure in de betaalde laag; Google volgens de voorwaarden van Google Cloud). De gratis
laag van ElevenLabs is niet-commercieel en vraagt naamsvermelding: niet geschikt om te publiceren. Omdat de audio
vooraf wordt gemaakt, gaan er geen gegevens van bezoekers of kinderen naar een aanbieder. MP3 is het veilige formaat
voor Safari op iOS.

## Gekozen route: via de bestaande Cloudflare-koppeling

De Worker heeft al een AI-koppeling (`env.AI`). Daarmee zijn ook modellen van anderen aan te roepen, waaronder
ElevenLabs (`elevenlabs/eleven-multilingual-v2`, `elevenlabs/eleven-v3`), zonder eigen sleutels of nieuwe accounts.
Cloudflare rekent dat af van **vooraf geladen tegoed** (AI Gateway, ‘Unified Billing’).

```ts
const r = await env.AI.run("elevenlabs/eleven-multilingual-v2",
  { text, voice_id, language_code: "nl", output_format: "mp3_44100_128", seed, previous_text, next_text },
  { gateway: { id: "default" } });   // → { audio: <adres van het MP3-bestand> }
```

Waarom deze route: geen nieuw account en geen sleutel in de code of in de Worker; het genereren kan in het
publicatieproces zelf (dus ook op zondag zonder ontwikkelaar); de kosten zijn klein en vooraf begrensd door het
tegoed. Azure en Google vragen elk een eigen account en sleutel; die kunnen later alsnog worden toegevoegd als de
ElevenLabs-stemmen niet bevallen.

### Kosten

| | Tekens | Multilingual v2 / v3 | Flash |
| --- | --- | --- | --- |
| Luisterstudio: vijf stemmen, hetzelfde fragment (circa 700 tekens) | 3.500 | $0,35 | $0,18 |
| Eén prentenboek | circa 1.100 | $0,11 | $0,06 |
| Alle vier bestaande prentenboeken | 4.448 | $0,45 | $0,22 |
| Per maand (twee preken per zondag, twee leeftijdsgroepen) | circa 19.350 | **$1,94** | $0,97 |

Opnieuw genereren van een bladzijde na een tekstwijziging kost de tekens van die bladzijde (150–320).

## Luisterfragment

Echte tekst uit het prentenboek van de middagpreek van 29-11 (4–7 jaar, bladzijde 3–6), met een Bijbelse naam, een
vraag, een stukje dialoog, een emotioneel moment en een rustige uitleg:

> Johannes zit in de gevangenis. Hij hoort wat de Heere Jezus doet. Maar Johannes zit nog steeds gevangen. Hij gaat
> twijfelen: hij weet het niet meer zeker. Is de Heere Jezus wel de Koning die komen zou?
>
> Johannes doet iets goeds. Hij houdt zijn vraag niet voor zichzelf. Hij stuurt twee vrienden naar de Heere Jezus. Zij
> vragen: Bent U het, de Koning die komen zou?
>
> De Heere Jezus wordt niet boos. Hij zegt: kijk maar wat er gebeurt. Wie blind was, kan zien. Wie niet kon lopen,
> springt van blijdschap. Dat had God lang geleden beloofd.
>
> De vrienden vertellen het aan Johannes. Ja, de Heere Jezus is de Koning! Hij doet het anders dan Johannes dacht: stil
> en zonder te vechten. Jij mag ook met al je vragen naar Hem toe gaan.

Daarnaast één uitspraakzin met de woorden die vaak misgaan: *Heere Jezus, Johannes de Doper, Jesaja, Mattheüs, Petrus,
Advent, wederkomst, gerechtigheid.*

## Ontwerp van de structurele oplossing (na de stemkeuze)

1. **Genereren in het beheer**, per bladzijde en per boek: de verhaaltekst (of de afwijkende voorleestekst) gaat door
   het uitspraakwoordenboek en dan naar de gekozen stem. Het MP3-bestand wordt opgeslagen bij de preek (zelfde opslag
   en hetzelfde veld `audio_id` als ingesproken tekst). Niets wordt gegenereerd wanneer een bezoeker op Voorlezen tikt.
2. **Vaste instellingen** per kerk: stem, model, instellingen en `seed`, zodat elke bladzijde hetzelfde klinkt.
3. **Uitspraakwoordenboek** centraal (één lijst, hergebruikt bij elke preek): vervangregels vóór het genereren, te
   beginnen met de woorden hierboven; aan te vullen vanuit het beheer zodra een woord verkeerd klinkt.
4. **Controle vóór publicatie:** de controlelijst krijgt het punt ‘voorlezen beluisterd’; een gewijzigde tekst markeert
   de audio van die bladzijde als verouderd en biedt ‘opnieuw genereren’ aan (alleen die bladzijde).
5. **Afspelen:** één bestand per bladzijde, de volgende bladzijde wordt vooraf geladen, pauzeren en hervatten, en het
   voorlezen start pas als de plaat van die bladzijde zichtbaar is. Zonder audio blijft de stem van het apparaat de
   terugval.
6. Alleen de verhaaltekst wordt voorgelezen: geen knoppen, kopjes, labels of Engelse termen.

## Wat er nodig is

- ~~Kostenakkoord van Martijn~~ (gegeven 30-11, $10 starttegoed). **Tegoed laden** (Cloudflare-documentatie Unified
  Billing, geraadpleegd 01-12-2026):
  1. Open **https://dash.cloudflare.com/?to=/:account/ai/ai-gateway** en log in met het account waar bijbelreis.nl op
     draait.
  2. Rechtsboven de kaart **Credits Available** → **Manage**.
  3. Heb je nog geen betaalkaart in Cloudflare: eerst bij **Billing** een credit- of debitcard (geen prepaid) als
     hoofdbetaalmethode toevoegen. PayPal, Apple Pay en Google Pay werken hiervoor niet.
  4. **Top-up credits** → bedrag **$10** → **Confirm and pay** (5% toeslag: $10,50 in totaal).
  5. **Auto top-up uit laten.** Verander niets aan ‘Workers AI Billing’ van de gateway: die blijft op *Standard*, zodat
     Workers AI de gratis neurons blijft gebruiken. Het tegoed is alleen voor de voorleesstem (ElevenLabs).
  Vereist dat de gateway ‘default’ authenticatie aan heeft; zo niet, dan meldt de studio dat met uitleg. Foutcodes
  2021/2052 betekenen: (nog) geen tegoed.
- Daarna: de luisterstudio vullen (vijf stemmen), Martijn kiest, en de gekozen stem met instellingen en
  uitspraakregels wordt hier vastgelegd.
