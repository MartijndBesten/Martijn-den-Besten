<!-- Onderzoek door een onderzoeksagent op 30-11-2026, overgenomen uit de werkmap; samenvatting en besluiten in automatisering.md. -->

# Bronnen voor preekverwerking Sionkerk Houten (onderzoek 30-11-2026)

Legenda: **[F]** = bewezen feit (zelf gecontroleerd of officiële bron), **[B]** = feit uit secundaire bron/zoekresultaat (pagina zelf niet te openen), **[I]** = eigen inschatting.

## Bereikbaarheid vanuit de sandbox (30-11-2026)
- Bereikbaar: `www.hervormdhouten.nl` (pagina's, MP3-HEAD, 8 KB range), `www.googleapis.com` (zonder sleutel 403 PERMISSION_DENIED; niet verder getest).
- Geweigerd door proxy (CONNECT 403 / DNS-blokkade WebFetch): `kerkdienstgemist.nl`, `info.kerkdienstgemist.nl`, `kerkomroep.nl`, `www.youtube.com` (oEmbed, feeds), `youtube-nocookie.com`, `developers.google.com`, `wordpress.org`, `web.archive.org`. Daarover alleen zoekresultaten gebruikt; stationpagina 888 en opnamepagina's zijn **niet** zelf bekeken.

## 1. Kerkdienstgemist (KDG)
- (a) Downloads: de kerkbeheerder kan per account "Blokkeer audio/video downloads" aanzetten; staat die uit, dan zien bezoekers een downloadknop **[B]** (S6, S7). Of station 888 downloads toestaat: **niet te controleren**.
- (b) RSS: per kerk een feed `https://kerkdienstgemist.nl/playlists/{id}.rss`, audio-variant `?media=audio`; items verwijzen naar `/media/{id}-{slug}.mp3` met duur **[B]** (S8). Publieke feed = alleen publieke opnames; een **privéfeed** bevat ook privé-opnames en staat downloaden toe zelfs als de downloadknop geblokkeerd is **[B]** (S8). De beheerder kopieert de link via *Delen uitzendingen → RSS* (afhankelijk van abonnement Kerk TV/Kerkradio) **[B]**. Het playlist-ID van Sionkerk is onbekend (ID ≠ aantoonbaar stationsnummer).
- (c) Geen openbare API gevonden **[B]** (S9). Wel officiële embed: *Delen uitzendingen → Mediaspeler embed*, publiek of privé (met sleutel), filter `filter[public]=true` **[B]** (S10).
- (d) Voorwaarden: algemene voorwaarden bestaan (S11), maar geen tekst over automatisch ophalen gevonden. Bewaartermijn max. 12 maanden **[B]**. Licentiepagina: streaminglicentie is niet bedoeld voor downloads, behalve met de juiste licentie **[B]** (S7).
- Adresvorm (zelf gezien in HTML kerkwebsite): `https://kerkdienstgemist.nl/stations/888-Hervormde-Gemeente-Houten-Sionkerk/events/live` **[F]** (S1).

## 2. Kerkomroep
- Bezoekers kunnen zonder login luisteren en (bij veel kerken) downloaden; bewaartermijn per kerk 2–6 maanden **[B]** (S12). Per kerk een RSS/podcastfeed (oranje icoon; oud formaat `rsskerk.php?mp=<id>`) **[B]** (S13). Geen officiële API; de plugin Sermons-NL leest Kerkomroep-data alleen als de kerk dat publiek heeft gezet **[B]** (S14).
- Sionkerk Houten op Kerkomroep: **niet aangetroffen** (kerkwebsite linkt alleen KDG en YouTube **[F]**; zoeken leverde niets **[B]**). Host niet bereikbaar, dus niet sluitend uitgesloten.

## 3. YouTube
- (a) oEmbed (`/oembed?url=…&format=json`, zonder sleutel) geeft titel, kanaalnaam/-URL, thumbnail en embed-html; **geen** datum of duur **[B]** (S15). Data API v3 `videos.list` kost 1 quota-eenheid, standaard 10.000/dag; parts `snippet` (publishedAt, liveBroadcastContent), `contentDetails` (duration), `liveStreamingDetails` (start/eindtijd) **[B]** (S16). Titels e.d. uit de API vallen onder de 30-dagen-ververs/verwijderregel **[B]** (S17).
- (b) `captions.download` vereist OAuth (`youtube.force-ssl`) van een account met bewerkrechten op de video; anders 403 **[B]** (S18). `captions.list` (metadata, incl. trackKind ASR) zou volgens niet-Google-bronnen met sleutel werken **[B]**. Automatische ondertitels van andermans video zijn via de officiële API **niet** op te halen **[B]**. Of de kanaaleigenaar ASR-tracks wél kan downloaden: niet bevestigd, testen **[I]**.
- (c) Gebruiksvoorwaarden verbieden downloaden behalve waar de dienst dat expliciet toestaat of met toestemming **[B]** (S19); Developer Policies verbieden opslaan/cachen van audiovisuele content en het los aanbieden van audio (mp3) **[B]** (S17).
- (d) Ingesloten speler mag; `start`/`end` in seconden vanaf begin video; privacyverbeterde modus via `youtube-nocookie.com/embed/<id>` (plaatst bij afspelen toch opslag) **[B]** (S20, S21).
- (e) Volgen: feed `https://www.youtube.com/feeds/videos.xml?channel_id=UCjTO7gqpb2_9-vAoGiKUeAA` (laatste 15) staat als topic in Google's officiële push-notificatiegids (PubSubHubbub) **[B]** (S22). Dat livestreams in die feed verschijnen: **[I]**, testen.

## 4. hervormdhouten.nl zelf — belangrijkste vondst
- `/beluister-diensten/` bevat ingesloten JSON `window.listOfServices` met **2.108 diensten** (vanaf 2008); velden o.a. `datum`, `start_time`, `speaker`, `service_reading`, `service_program` (liturgie-PDF), `service_recording` (hele dienst), `service_recording_short` (**alleen preek**) en `youtube_video` **[F]** (S2).
- Voorbeeld 22-11-2026 09:30: `…/wp-content/uploads/preek/2026/11/2026-11-22-0925 (alleen preek).mp3` — `audio/mpeg`, 20.970.331 bytes, ~23,3 min, 44,1 kHz, `accept-ranges: bytes`; hele dienst 87 MB **[F]**. ID3-commentaar "Opname van Hervormde Gemeente Houten (Sionkerk)" **[F]** (vermoedelijk export uit het uitzendplatform **[I]**).
- Uploadvertraging 1–8 dagen (Last-Modified 9/11, 7/11, 23/11); dienst 29-11 heeft nog geen MP3 **[F]**. In 2026: 110 diensten, 101 met preek-MP3, 104 met YouTube-link **[F]**. YouTube-links zijn soms Google-redirect/zoek-URL's **[F]**.
- Geen podcastfeed: `/feed/` heeft geen enclosures; WP-REST heeft geen dienst-endpoint **[F]** (S3). `robots.txt`: alles verboden behalve user-agent Google **[F]** (S4).

## 5. Advies
1. **Voorkeursroute: eigen MP3 van hervormdhouten.nl.** Beheerder plakt de "alleen preek"-link (of de Worker kiest de nieuwste dienst uit `listOfServices`). Worker haalt het bestand in Range-blokken op en stuurt delen naar whisper (Cloudflare-tutorial gebruikt dezelfde opzet, S23). Leesgedeelte, voorganger en liturgie komen gratis mee. **Kerk moet:** schriftelijk toestemming geven (eigen content, maar robots.txt sluit bots uit) en bij voorkeur een klein JSON/RSS-endpoint of vaste User-Agent toestaan. Nadeel: 1–8 dagen wachten.
2. **Snelste route: KDG-podcastfeed (`?media=audio`).** **Kerk moet:** RSS-link uit *Delen uitzendingen → RSS* aanleveren en downloads niet blokkeren, of een privéfeed geven (sleutel als Worker-secret). Muziekrechten: preek-alleen-fragment heeft de voorkeur **[I]**. Niet zelf geverifieerd.
3. **YouTube alleen voor detectie en terugluisteren:** feed/push of `videos.list` om nieuwe dienst als concept te maken; embed via youtube-nocookie met `start`/`end`. Transcript alleen via OAuth van de kanaaleigenaar (captions.download, ASR onzeker).
4. **Altijd beschikbaar:** upload of geplakte transcriptie.

**Valt af:** audio of ondertitels van YouTube halen met yt-dlp, timedtext-scrapers of "transcript-API's" (strijdig met voorwaarden/policies); KDG-stationspagina scrapen of HLS-stream opnemen; Kerkomroep (geen Sionkerk-station gevonden).

## Bronnen (alle geraadpleegd 30-11-2026)
- S1 https://www.hervormdhouten.nl/beluister-diensten/ (zelf opgehaald; HTML + JSON)
- S2 idem, plus HEAD/Range op `https://www.hervormdhouten.nl/wp-content/uploads/preek/2026/11/2026-11-22-0925%20(alleen%20preek).mp3` en `/kerkdienst/2026/11/2026-11-22-0925.mp3`
- S3 https://www.hervormdhouten.nl/feed/ , https://www.hervormdhouten.nl/wp-json/ , https://www.hervormdhouten.nl/diensten/
- S4 https://www.hervormdhouten.nl/robots.txt
- S6 https://info.kerkdienstgemist.nl/beheerder/docs/algemene-instellingen/downloadknop-verbergen (via zoekresultaat)
- S7 https://info.kerkdienstgemist.nl/beheerder/docs/juridisch/licenties ; …/gebruiker/docs/kerkdienstgemist-nl/opname-downloaden-mobiel (zoekresultaat)
- S8 https://info.kerkdienstgemist.nl/beheerder/docs/delen-uitzendingen/rss-feed ; https://info.kerkdienstgemist.nl/gebruiker/docs/podcast-ios-en-ipad ; voorbeeldfeeds https://kerkdienstgemist.nl/playlists/602.rss , /4403.rss (zoekresultaat)
- S9 https://www.kerkrentmeester.nl/app/uploads/2021/05/kerkdienstgemist_folder_2020.pdf (zoekresultaat)
- S10 https://info.kerkdienstgemist.nl/beheerder/docs/delen-uitzendingen/op-website-kerk-plaatsen ; …/aanpassen-embed-code (zoekresultaat)
- S11 https://info.kerkdienstgemist.nl/algemene-voorwaarden ; https://info.kerkdienstgemist.nl/gebruiker/faq (zoekresultaat)
- S12 https://defontein.info/handleiding-kerkomroep/ ; https://pknpijnackerdelfgauw.nl/organisatie/college-van-diakenen/kerktelefoon/ (zoekresultaat)
- S13 http://www.kerkomroep.nl/pages/startpagina.php ; https://community.chrch.org/t/opgelost-koppeling-met-kerkomroep-site/265 ; https://www.hoedoe.nl/maatschappij/levensbeschouwing/christendom/hoe-luister-ik-online-naar-de-kerktelefoon (zoekresultaat)
- S14 https://wordpress.org/plugins/sermons-nl/ (zoekresultaat)
- S15 https://en.wikipedia.org/wiki/OEmbed ; https://oembed.com/ (zoekresultaat)
- S16 https://developers.google.com/youtube/v3/determine_quota_cost ; https://developers.google.com/youtube/v3/docs/videos/list (zoekresultaat)
- S17 https://developers.google.com/youtube/terms/developer-policies ; …/developer-policies-guide ; …/derived-metrics-policy (zoekresultaat)
- S18 https://developers.google.com/youtube/v3/docs/captions/download ; https://developers.google.com/youtube/v3/docs/errors ; https://developers.google.com/youtube/v3/docs/captions (zoekresultaat)
- S19 https://www.youtube.com/terms ; https://uwaterloo.ca/copyright-at-waterloo/faq-0-9 (zoekresultaat)
- S20 https://developers.google.com/youtube/player_parameters (zoekresultaat)
- S21 https://support.google.com/youtube/answer/171780 (genoemd in zoekresultaat, niet geopend); https://www.stefanjudis.com/blog/the-lie-of-youtubes-privacy-enhanced-embed-mode
- S22 https://developers.google.com/youtube/v3/guides/push_notifications (zoekresultaat)
- S23 https://developers.cloudflare.com/workers-ai/guides/tutorials/build-a-workers-ai-whisper-with-chunking/ (Cloudflare-docs-zoektool)
