#!/usr/bin/env python3
"""Bijbelreis in de App Store: status, productpagina klaarzetten en indienen via de App Store Connect API.

Draait in GitHub Actions (workflow iOS-app, invoer ‘appstore’), met de bestaande API-sleutel uit de Environment
‘testflight’. Maakt geen nieuwe app aan en verandert de bundel-ID niet. Uitleg: docs/bijbelreis-ios/APPSTORE.md §13.

  python appstore.py status        alles uitlezen en samenvatten (wijzigt niets)
  python appstore.py voorbereiden  versie, teksten, URL's, categorie, auteursrecht, reviewnotities, vrijgave
                                   (automatisch na goedkeuring), screenshots en de nieuwste geldige build klaarzetten
  python appstore.py indienen      voorbereiden + daadwerkelijk ter beoordeling indienen

Er komen nooit geheimen of contactgegevens in het log: alleen of iets is ingevuld.
"""
import base64, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

import jwt  # pyjwt + cryptography

BUNDEL = "nl.bijbelreis.app"
TAAL = "nl-NL"
HIER = Path(__file__).resolve().parent
STORE = HIER.parent / "store"
META = json.loads((STORE / "metadata.nl.json").read_text())
VERSIE = (os.environ.get("ASC_VERSIE") or "1.0.0").strip()  # workflow-invoer app_versie; leeg = 1.0.0
# Schermformaten: map in apps/ios/store/screenshots → displayType in App Store Connect.
SCHERMEN = {"iphone-6.9": "APP_IPHONE_67", "ipad-13": "APP_IPAD_PRO_3GEN_129"}
BEWERKBAAR = {"PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY"}

REVIEW_NOTITIES = """Bijbelreis ("Bible Journey") is a free Dutch-language Bible atlas for all ages: families, individual readers, Sunday school, clubs, catechism and schools. It retells 166 Bible histories from Creation to Revelation and follows the journeys step by step on a map. Three reading levels (Read aloud, Read yourself, Go deeper).

No account and no sign-in. The app collects no data: no analytics, no ads, no purchases, no tracking. The atlas is bundled in the app and works fully offline.

New in 1.1.0: the app opens with one question, "Wat lees je vandaag?" (What are you reading today?). The user types a Bible passage, a name or a place, or picks a Bible book and chapter, and sees the matching history, journey on the map, people and places. Results come only from content bundled in the app (no network, no AI). Four tabs: Start, Ontdekken (Discover), Gemeente (Church, optional) and Bewaard (Saved passages and progress, stored on the device only).

"Reis met ons mee" (Travel with us) is part of the app, reachable from the tab "Gemeente" (choose Sionkerk, Houten). It shows the weekly sermon of one local church, worked out for children (a picture book read aloud, simple games), teenagers, adults and further study, plus a short mid-week moment and a church-year timeline. This part loads read-only content from our own server (https://bijbelreis.nl/api/g/...). It is public: no code or login is needed. Nothing is sent from the app except these read requests; uploading drawings and the message board exist on the website only and are not part of the app. Picture-book illustrations are made by the church editor with an image model and checked by hand before publication; users cannot generate content in the app.

Parental gate: every link out of the app (websites, mail), the Share button and print buttons first show an adult task (a multiplication written in Dutch words). God, Jesus and angels are never depicted.

Suggested path: open "Verhalen" and tap a story; tap "Reis" and use "Verder"; try "Wie is wie", "Tijdlijn", "Speurtocht" and "Paspoort". Then open "Reis met ons mee" and choose "Kinderen", "Tieners", "Volwassenen" or "Verdieping".

Privacy policy: https://bijbelreis.nl/privacy - Support: https://bijbelreis.nl/hulp"""


def schoon(v: str) -> str:
    return re.sub(r"[\s   ​-‍⁠﻿]", "", v or "")


def sleutel():
    kid = schoon(os.environ["ASC_KEY_ID"]).removeprefix("AuthKey_").removesuffix(".p8").upper()
    iss = schoon(os.environ["ASC_ISSUER_ID"]).lower()
    p8 = os.environ["ASC_KEY_P8"].strip()
    if "BEGIN PRIVATE KEY" not in p8:
        p8 = base64.b64decode(schoon(p8)).decode()
    return kid, iss, p8


KID, ISS, P8 = sleutel()


def token():
    nu = int(time.time())
    return jwt.encode({"iss": ISS, "iat": nu, "exp": nu + 1100, "aud": "appstoreconnect-v1"}, P8, algorithm="ES256", headers={"kid": KID, "typ": "JWT"})


def api(pad, methode="GET", data=None, toegestaan=()):
    url = pad if pad.startswith("http") else "https://api.appstoreconnect.apple.com" + pad
    req = urllib.request.Request(url, method=methode, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            b = r.read()
            return r.status, (json.loads(b) if b else {})
    except urllib.error.HTTPError as e:
        b = e.read() or b"{}"
        try:
            j = json.loads(b)
        except Exception:
            j = {"ruw": b[:400].decode(errors="replace")}
        if e.code not in toegestaan:
            fouten = "; ".join(f"{x.get('code')}: {x.get('detail') or x.get('title')}" for x in j.get("errors", [])) or json.dumps(j)[:400]
            print(f"  ! {methode} {pad.split('?')[0]} → HTTP {e.code}: {fouten}", flush=True)
            # Apple zet de eigenlijke oorzaak (wat ontbreekt) in meta.associatedErrors.
            for x in j.get("errors", []):
                for pad_, lijst in ((x.get("meta") or {}).get("associatedErrors") or {}).items():
                    for y in lijst:
                        print(f"    - {pad_}: {y.get('code')}: {y.get('detail') or y.get('title')}", flush=True)
        return e.code, j


def eerst(pad, **kw):
    st, j = api(pad, **kw)
    return (j.get("data") or [None])[0] if st == 200 else None


def kop(t):
    print(f"\n== {t}", flush=True)


# ---------------------------------------------------------------- status
def status():
    s = {}
    app = eerst("/v1/apps?" + urllib.parse.urlencode({"filter[bundleId]": BUNDEL}))
    if not app:
        sys.exit(f"::error::App {BUNDEL} niet gevonden.")
    a = app["attributes"]
    s["app"] = {"id": app["id"], "naam": a.get("name"), "bundel": a.get("bundleId"), "sku": a.get("sku"), "taal": a.get("primaryLocale"), "contentRights": a.get("contentRightsDeclaration")}
    kop("App"); print(json.dumps(s["app"], ensure_ascii=False))

    st, infos = api(f"/v1/apps/{app['id']}/appInfos?include=primaryCategory,ageRatingDeclaration")
    s["appInfos"] = []
    for i in infos.get("data", []):
        st2, loc = api(f"/v1/appInfos/{i['id']}/appInfoLocalizations")
        locs = [{"taal": l["attributes"].get("locale"), "naam": l["attributes"].get("name"), "ondertitel": l["attributes"].get("subtitle"), "privacyUrl": l["attributes"].get("privacyPolicyUrl")} for l in loc.get("data", [])]
        cat = (i.get("relationships", {}).get("primaryCategory", {}).get("data") or {}).get("id")
        st3, leeftijd = api(f"/v1/appInfos/{i['id']}/ageRatingDeclaration", toegestaan=(404,))
        la = (leeftijd.get("data") or {}).get("attributes") or {}
        s["appInfos"].append({"id": i["id"], "staat": i["attributes"].get("appStoreState") or i["attributes"].get("state"), "leeftijd": i["attributes"].get("appStoreAgeRating"), "categorie": cat, "lokalisaties": locs, "leeftijdsvragen_leeg": sorted(k for k, v in la.items() if v is None)})
    kop("App-informatie"); print(json.dumps(s["appInfos"], ensure_ascii=False, indent=1))

    st, vers = api(f"/v1/apps/{app['id']}/appStoreVersions?" + urllib.parse.urlencode({"filter[platform]": "IOS", "limit": "10", "include": "build"}))
    s["versies"] = []
    for v in vers.get("data", []):
        va = v["attributes"]
        b = (v.get("relationships", {}).get("build", {}).get("data") or {}).get("id")
        bnr = None
        if b:
            _, bj = api(f"/v1/builds/{b}")
            bnr = (bj.get("data") or {}).get("attributes", {}).get("version")
        s["versies"].append({"id": v["id"], "versie": va.get("versionString"), "staat": va.get("appStoreState") or va.get("appVersionState"), "vrijgave": va.get("releaseType"), "build": bnr, "copyright": va.get("copyright")})
    kop("Versies"); print(json.dumps(s["versies"], ensure_ascii=False, indent=1))

    st, builds = api("/v1/builds?" + urllib.parse.urlencode({"filter[app]": app["id"], "sort": "-uploadedDate", "limit": "6", "include": "preReleaseVersion"}))
    pre = {x["id"]: x["attributes"].get("version") for x in builds.get("included", []) if x["type"] == "preReleaseVersions"}
    s["builds"] = [{"id": b["id"], "nummer": b["attributes"].get("version"), "versie": pre.get((b.get("relationships", {}).get("preReleaseVersion", {}).get("data") or {}).get("id")), "verwerking": b["attributes"].get("processingState"), "versleuteling": b["attributes"].get("usesNonExemptEncryption"), "geupload": b["attributes"].get("uploadedDate"), "verlopen": b["attributes"].get("expired")} for b in builds.get("data", [])]
    kop("Builds (nieuwste eerst)"); print(json.dumps(s["builds"], ensure_ascii=False, indent=1))

    st, prijs = api(f"/v1/apps/{app['id']}/appPriceSchedule?include=manualPrices,baseTerritory", toegestaan=(404,))
    s["prijs"] = {"schema": bool(prijs.get("data")), "basis": ((prijs.get("data") or {}).get("relationships", {}).get("baseTerritory", {}).get("data") or {}).get("id"), "handmatig": len([x for x in prijs.get("included", []) if x["type"] == "appPrices"])}
    if prijs.get("data"):
        st, mp = api(f"/v1/appPriceSchedules/{prijs['data']['id']}/manualPrices?include=appPricePoint&limit=50", toegestaan=(404,))
        s["prijs"]["bedragen"] = sorted({x["attributes"].get("customerPrice") for x in mp.get("included", []) if x["type"] == "appPricePoints"})
        s["prijs"]["gratis"] = s["prijs"]["bedragen"] in (["0.0"], ["0"], ["0.00"])
    st, besch = api(f"/v1/apps/{app['id']}/appAvailabilityV2", toegestaan=(404,))
    s["beschikbaarheid"] = {"ingesteld": st == 200, "id": (besch.get("data") or {}).get("id"), "nieuweLanden": ((besch.get("data") or {}).get("attributes") or {}).get("availableInNewTerritories")}
    kop("Prijs en beschikbaarheid"); print(json.dumps({"prijs": s["prijs"], "beschikbaarheid": s["beschikbaarheid"]}, ensure_ascii=False))

    st, subs = api(f"/v1/reviewSubmissions?" + urllib.parse.urlencode({"filter[app]": app["id"], "limit": "10"}), toegestaan=(404,))
    s["indieningen"] = [{"id": x["id"], "staat": x["attributes"].get("state"), "ingediend": x["attributes"].get("submittedDate")} for x in subs.get("data", [])]
    kop("Indieningen voor review"); print(json.dumps(s["indieningen"], ensure_ascii=False, indent=1))

    bewerk = next((v for v in s["versies"] if v["staat"] in BEWERKBAAR), None)
    if bewerk:
        st, rev = api(f"/v1/appStoreVersions/{bewerk['id']}/appStoreReviewDetail", toegestaan=(404,))
        ra = (rev.get("data") or {}).get("attributes") or {}
        s["review"] = {k: bool(ra.get(k)) for k in ("contactFirstName", "contactLastName", "contactPhone", "contactEmail", "notes")} | {"demoAccountRequired": ra.get("demoAccountRequired")}
        st, locs = api(f"/v1/appStoreVersions/{bewerk['id']}/appStoreVersionLocalizations")
        s["versieteksten"] = []
        for l in locs.get("data", []):
            la = l["attributes"]
            st2, sets = api(f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets?include=appScreenshots")
            telling = {x["attributes"]["screenshotDisplayType"]: len((x.get("relationships", {}).get("appScreenshots", {}).get("data") or [])) for x in sets.get("data", [])}
            s["versieteksten"].append({"taal": la.get("locale"), "beschrijving": len(la.get("description") or ""), "trefwoorden": len(la.get("keywords") or ""), "promotie": len(la.get("promotionalText") or ""), "support": la.get("supportUrl"), "marketing": la.get("marketingUrl"), "screenshots": telling})
        kop("Te bewerken versie: review-gegevens (alleen of ze ingevuld zijn) en teksten"); print(json.dumps({"review": s["review"], "teksten": s["versieteksten"]}, ensure_ascii=False, indent=1))
    # Openbaar zichtbaar in de winkel? (iTunes Search API, geen sleutel nodig; een nieuwe app kan er tot een dag over doen.)
    s["winkel"] = {}
    for land in ("nl", "be"):
        try:
            with urllib.request.urlopen(f"https://itunes.apple.com/lookup?id={app['id']}&country={land}", timeout=30) as r:
                res = (json.loads(r.read().decode()) or {}).get("results") or []
            s["winkel"][land] = {"gevonden": bool(res)} | ({k: res[0].get(k) for k in ("trackName", "version", "trackViewUrl", "releaseDate", "currentVersionReleaseDate", "formattedPrice", "sellerName")} if res else {})
        except Exception as e:  # noqa: BLE001 — alleen informatief
            s["winkel"][land] = {"fout": str(e)[:120]}
    kop("Openbaar in de App Store (iTunes Search API)"); print(json.dumps(s["winkel"], ensure_ascii=False, indent=1))
    Path("appstore-status.json").write_text(json.dumps(s, ensure_ascii=False, indent=1))
    return app, s


# ---------------------------------------------------------------- voorbereiden
def versie_klaar(app, s):
    bewerk = next((v for v in s["versies"] if v["staat"] in BEWERKBAAR), None)
    if not bewerk:
        live = [v for v in s["versies"] if v["staat"] in ("WAITING_FOR_REVIEW", "IN_REVIEW", "PENDING_DEVELOPER_RELEASE", "PROCESSING_FOR_APP_STORE", "READY_FOR_SALE", "PENDING_APPLE_RELEASE")]
        # Een vervolgversie (bijv. 1.0.1) mag pas als de vorige in de winkel staat en niets anders in behandeling is.
        bezig = [v for v in live if v["staat"] != "READY_FOR_SALE"]
        if live and not bezig and all(v["versie"] != VERSIE for v in live):
            live = []
        if live:
            print(f"Er is al een versie in behandeling of in de winkel: {live[0]['versie']} ({live[0]['staat']}). Niets aangemaakt.")
            return None
        st, j = api("/v1/appStoreVersions", "POST", {"data": {"type": "appStoreVersions", "attributes": {"platform": "IOS", "versionString": VERSIE, "releaseType": "AFTER_APPROVAL", "copyright": META["copyright"]}, "relationships": {"app": {"data": {"type": "apps", "id": app["id"]}}}}})
        if st != 201:
            sys.exit("::error::Kon geen App Store-versie aanmaken.")
        print(f"Versie {VERSIE} aangemaakt.")
        return j["data"]["id"]
    return bewerk["id"]


def voorbereiden(app, s):
    vid = versie_klaar(app, s)
    if not vid:
        return None
    kop(f"Versie: nummer {VERSIE} (gelijk aan de build), automatische vrijgave na goedkeuring, auteursrecht")
    api(f"/v1/appStoreVersions/{vid}", "PATCH", {"data": {"type": "appStoreVersions", "id": vid, "attributes": {"versionString": VERSIE, "releaseType": "AFTER_APPROVAL", "copyright": META["copyright"]}}})

    beschikbaarheid(app, s)
    zonder_uitgesloten_landen(s)
    gratis(app, s)

    kop("App: verklaring inhoud van derden (Bijbelteksten HSV met bronvermelding, foto's van Wikimedia met licentie)")
    api(f"/v1/apps/{app['id']}", "PATCH", {"data": {"type": "apps", "id": app["id"], "attributes": {"contentRightsDeclaration": "USES_THIRD_PARTY_CONTENT"}}})

    kop("App-informatie: naam, ondertitel, privacy-URL, categorie Onderwijs")
    info = next((i for i in s["appInfos"] if i["staat"] not in ("READY_FOR_SALE", "REPLACED_WITH_NEW_INFO")), s["appInfos"][0] if s["appInfos"] else None)
    if info:
        st, locs = api(f"/v1/appInfos/{info['id']}/appInfoLocalizations")
        loc = next((l for l in locs.get("data", []) if l["attributes"].get("locale") == TAAL), None)
        attrs = {"name": META["naam"], "subtitle": META["ondertitel"], "privacyPolicyUrl": META["privacyUrl"]}
        if loc:
            # Een bestaande naam blijft staan. De ondertitel volgt de metadata (positionering ‘Naast je open Bijbel’,
            # besluit Martijn 1-12-2026). Alleen sturen wat verschilt: Apple weigert een ongewijzigd veld in sommige staten.
            attrs = {k: v for k, v in attrs.items() if loc["attributes"].get(k) != v and (k != "name" or not loc["attributes"].get(k))}
            if attrs:
                api(f"/v1/appInfoLocalizations/{loc['id']}", "PATCH", {"data": {"type": "appInfoLocalizations", "id": loc["id"], "attributes": attrs}})
        else:
            api("/v1/appInfoLocalizations", "POST", {"data": {"type": "appInfoLocalizations", "attributes": {"locale": TAAL, **attrs}, "relationships": {"appInfo": {"data": {"type": "appInfos", "id": info["id"]}}}}})
        if info.get("categorie") != "EDUCATION":
            api(f"/v1/appInfos/{info['id']}", "PATCH", {"data": {"type": "appInfos", "id": info["id"], "relationships": {"primaryCategory": {"data": {"type": "appCategories", "id": "EDUCATION"}}}}})

    kop("Versieteksten (nl-NL): beschrijving, trefwoorden, promotietekst, support- en marketing-URL")
    st, locs = api(f"/v1/appStoreVersions/{vid}/appStoreVersionLocalizations")
    loc = next((l for l in locs.get("data", []) if l["attributes"].get("locale") == TAAL), None)
    attrs = {"description": META["beschrijving"], "keywords": META["trefwoorden"], "promotionalText": META["promotietekst"], "supportUrl": META["supportUrl"], "marketingUrl": META["marketingUrl"]}
    if VERSIE != "1.0.0":
        attrs["whatsNew"] = META["watIsErNieuw"]  # alleen bij een vervolgversie; Apple weigert dit veld bij de eerste versie
    if loc:
        api(f"/v1/appStoreVersionLocalizations/{loc['id']}", "PATCH", {"data": {"type": "appStoreVersionLocalizations", "id": loc["id"], "attributes": attrs}})
        loc_id = loc["id"]
    else:
        st, j = api("/v1/appStoreVersionLocalizations", "POST", {"data": {"type": "appStoreVersionLocalizations", "attributes": {"locale": TAAL, **attrs}, "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}})
        loc_id = j.get("data", {}).get("id")

    kop("Reviewgegevens: notities, geen demo-account nodig")
    st, rev = api(f"/v1/appStoreVersions/{vid}/appStoreReviewDetail", toegestaan=(404,))
    if st == 200 and rev.get("data"):
        api(f"/v1/appStoreReviewDetails/{rev['data']['id']}", "PATCH", {"data": {"type": "appStoreReviewDetails", "id": rev["data"]["id"], "attributes": {"notes": REVIEW_NOTITIES, "demoAccountRequired": False}}})
    else:
        contact = {k: os.environ.get(v, "") for k, v in (("contactFirstName", "REVIEW_VOORNAAM"), ("contactLastName", "REVIEW_ACHTERNAAM"), ("contactPhone", "REVIEW_TELEFOON"), ("contactEmail", "REVIEW_EMAIL"))}
        attrs = {"notes": REVIEW_NOTITIES, "demoAccountRequired": False, **{k: v for k, v in contact.items() if v}}
        api("/v1/appStoreReviewDetails", "POST", {"data": {"type": "appStoreReviewDetails", "attributes": attrs, "relationships": {"appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}})

    if loc_id:
        schermafbeeldingen(loc_id)
        wacht_op_screenshots(loc_id)

    kop("Build koppelen (nieuwste geldige build van deze versie)")
    gewenst = os.environ.get("ASC_BUILD", "").strip()
    kandidaten = [b for b in s["builds"] if b["verwerking"] == "VALID" and not b["verlopen"] and b.get("versie") == VERSIE and (not gewenst or b["nummer"] == gewenst)]
    if not kandidaten:
        print("::warning::Geen geldige build gevonden om te koppelen.")
    else:
        b = max(kandidaten, key=lambda x: int(x["nummer"]))
        if b.get("versleuteling") is None:
            api(f"/v1/builds/{b['id']}", "PATCH", {"data": {"type": "builds", "id": b["id"], "attributes": {"usesNonExemptEncryption": False}}})
        st, _ = api(f"/v1/appStoreVersions/{vid}/relationships/build", "PATCH", {"data": {"type": "builds", "id": b["id"]}})
        print(f"Build {b['nummer']} gekoppeld (HTTP {st}).")
    return vid


def beschikbaarheid(app, s):
    """Gratis app beschikbaar in alle landen, ook in nieuwe landen (alleen als er nog niets is ingesteld)."""
    if s.get("beschikbaarheid", {}).get("ingesteld"):
        return
    kop("Beschikbaarheid: alle landen (er was nog niets ingesteld)")
    landen, url = [], "/v1/territories?limit=200"
    while url:
        st, j = api(url)
        landen += [t["id"] for t in j.get("data", [])]
        url = (j.get("links") or {}).get("next")
    if not landen:
        print("::warning::Geen landenlijst ontvangen.")
        return
    inc = [{"type": "territoryAvailabilities", "id": "${" + t + "}", "attributes": {"available": t not in UITGESLOTEN}, "relationships": {"territory": {"data": {"type": "territories", "id": t}}}} for t in landen]
    st, j = api("/v2/appAvailabilities", "POST", {"data": {"type": "appAvailabilities", "attributes": {"availableInNewTerritories": True}, "relationships": {"app": {"data": {"type": "apps", "id": app["id"]}}, "territoryAvailabilities": {"data": [{"type": "territoryAvailabilities", "id": x["id"]} for x in inc]}}}, "included": inc})
    print(f"Beschikbaarheid in {len(landen)} landen: HTTP {st}.")


# China (vasteland): daar gelden een ICP-registratie en sinds 16-11-2026 aparte verklaringen (beveiligingsbeoordeling,
# AI-inhoud) die niet via de API kunnen en een eerste indiening blokkeren. Bijbelreis is een Nederlandstalige app; China
# valt daarom buiten de beschikbaarheid. Zie docs/bijbelreis-ios/APPSTORE.md §13.
UITGESLOTEN = {"CHN"}


def zonder_uitgesloten_landen(s):
    bid = s.get("beschikbaarheid", {}).get("id")
    if not bid:
        return
    kop("Beschikbaarheid: niet in " + ", ".join(sorted(UITGESLOTEN)))
    url = f"/v2/appAvailabilities/{bid}/territoryAvailabilities?include=territory&limit=200"
    while url:
        st, j = api(url)
        for ta in j.get("data", []):
            land = ((ta.get("relationships", {}).get("territory", {}) or {}).get("data") or {}).get("id")
            if land in UITGESLOTEN:
                if ta["attributes"].get("available"):
                    st2, _ = api(f"/v1/territoryAvailabilities/{ta['id']}", "PATCH", {"data": {"type": "territoryAvailabilities", "id": ta["id"], "attributes": {"available": False}}})
                    print(f"{land}: uitgezet (HTTP {st2}).")
                else:
                    print(f"{land}: staat al uit.")
        url = (j.get("links") or {}).get("next")


def gratis(app, s):
    """Prijs: gratis (basisland VS, prijspunt 0). Alleen zetten als er nog geen gratis prijs staat."""
    if s.get("prijs", {}).get("gratis"):
        return
    kop("Prijs: gratis")
    st, pp = api(f"/v1/apps/{app['id']}/appPricePoints?" + urllib.parse.urlencode({"filter[territory]": "USA", "limit": "200"}))
    nul = next((x for x in pp.get("data", []) if str(x["attributes"].get("customerPrice")) in ("0", "0.0", "0.00")), None)
    if not nul:
        print("::warning::Geen gratis prijspunt gevonden.")
        return
    inc = [{"type": "appPrices", "id": "${gratis}", "attributes": {"startDate": None}, "relationships": {"appPricePoint": {"data": {"type": "appPricePoints", "id": nul["id"]}}}}]
    st, j = api("/v1/appPriceSchedules", "POST", {"data": {"type": "appPriceSchedules", "relationships": {"app": {"data": {"type": "apps", "id": app["id"]}}, "baseTerritory": {"data": {"type": "territories", "id": "USA"}}, "manualPrices": {"data": [{"type": "appPrices", "id": "${gratis}"}]}}}, "included": inc})
    print(f"Gratis prijs ingesteld: HTTP {st}.")


def wacht_op_screenshots(loc_id, max_sec=300):
    """Net geüploade screenshots worden door Apple verwerkt; indienen kan pas als ze klaar zijn."""
    kop("Wachten tot de screenshots verwerkt zijn")
    eind = time.time() + max_sec
    while True:
        st, sets = api(f"/v1/appStoreVersionLocalizations/{loc_id}/appScreenshotSets?include=appScreenshots&limit[appScreenshots]=10")
        staten = {}
        for x in sets.get("included", []):
            if x["type"] == "appScreenshots":
                st_ = ((x["attributes"].get("assetDeliveryState") or {}).get("state")) or "?"
                staten[st_] = staten.get(st_, 0) + 1
        print(json.dumps(staten), flush=True)
        if staten and set(staten) <= {"COMPLETE"}:
            return True
        if "FAILED" in staten:
            print("::warning::Een of meer screenshots zijn door Apple afgekeurd (FAILED).")
            return False
        if time.time() > eind:
            print("::warning::Screenshots nog niet verwerkt na wachten.")
            return False
        time.sleep(15)


def schermafbeeldingen(loc_id):
    kop("Screenshots (echte simulatorbeelden uit apps/ios/store/screenshots)")
    st, sets = api(f"/v1/appStoreVersionLocalizations/{loc_id}/appScreenshotSets?include=appScreenshots")
    bestaand = {x["attributes"]["screenshotDisplayType"]: x for x in sets.get("data", [])}
    # Controlesom (MD5) per screenshot in App Store Connect. Een vervolgversie neemt de beelden van de vorige versie over;
    # wijken de bestanden in de repo af (bijv. nieuw beeldmerk), dan worden ze vervangen.
    som = {x["id"]: (x.get("attributes") or {}).get("sourceFileChecksum") for x in sets.get("included", []) if x.get("type") == "appScreenshots"}
    for map_, soort in SCHERMEN.items():
        bestanden = sorted((STORE / "screenshots" / map_).glob("*.jpg"))
        if not bestanden:
            continue
        s_ = bestaand.get(soort)
        ids = [x["id"] for x in ((s_ or {}).get("relationships", {}).get("appScreenshots", {}).get("data") or [])]
        lokaal = sorted(hashlib.md5(f.read_bytes()).hexdigest() for f in bestanden)
        if ids and sorted(som.get(i) or "" for i in ids) == lokaal:
            print(f"{soort}: {len(ids)} screenshots, gelijk aan de repo, ongewijzigd.")
            continue
        if ids:
            print(f"{soort}: {len(ids)} screenshots in App Store Connect wijken af van de repo; vervangen.")
        if not s_:
            st, j = api("/v1/appScreenshotSets", "POST", {"data": {"type": "appScreenshotSets", "attributes": {"screenshotDisplayType": soort}, "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc_id}}}}})
            if st != 201:
                continue
            set_id = j["data"]["id"]
        else:
            set_id = s_["id"]
            for oud in (s_.get("relationships", {}).get("appScreenshots", {}).get("data") or []):
                api(f"/v1/appScreenshots/{oud['id']}", "DELETE")
        for f in bestanden:
            data = f.read_bytes()
            st, j = api("/v1/appScreenshots", "POST", {"data": {"type": "appScreenshots", "attributes": {"fileName": f.name, "fileSize": len(data)}, "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": set_id}}}}})
            if st != 201:
                continue
            sid = j["data"]["id"]
            for op in j["data"]["attributes"].get("uploadOperations") or []:
                stuk = data[op["offset"]: op["offset"] + op["length"]]
                req = urllib.request.Request(op["url"], method=op["method"], data=stuk, headers={h["name"]: h["value"] for h in op.get("requestHeaders", [])})
                urllib.request.urlopen(req, timeout=120).read()
            api(f"/v1/appScreenshots/{sid}", "PATCH", {"data": {"type": "appScreenshots", "id": sid, "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
            print(f"{soort}: {f.name} geüpload.")


# ---------------------------------------------------------------- indienen
def indienen(app, vid):
    kop("Indienen voor App Store Review")
    st, subs = api("/v1/reviewSubmissions?" + urllib.parse.urlencode({"filter[app]": app["id"], "filter[platform]": "IOS", "limit": "10"}))
    open_ = next((x for x in subs.get("data", []) if x["attributes"].get("state") in ("READY_FOR_REVIEW",)), None)
    lopend = next((x for x in subs.get("data", []) if x["attributes"].get("state") in ("WAITING_FOR_REVIEW", "IN_REVIEW", "UNRESOLVED_ISSUES")), None)
    if lopend and lopend["attributes"]["state"] != "UNRESOLVED_ISSUES":
        print(f"Er loopt al een indiening: {lopend['attributes']['state']}. Niets gedaan.")
        return
    sub = open_ or lopend
    if not sub:
        st, j = api("/v1/reviewSubmissions", "POST", {"data": {"type": "reviewSubmissions", "attributes": {"platform": "IOS"}, "relationships": {"app": {"data": {"type": "apps", "id": app["id"]}}}}})
        if st != 201:
            sys.exit("::error::Kon geen indiening aanmaken.")
        sub = j["data"]
    st, items = api(f"/v1/reviewSubmissions/{sub['id']}/items")
    if not items.get("data"):
        st, j = api("/v1/reviewSubmissionItems", "POST", {"data": {"type": "reviewSubmissionItems", "relationships": {"reviewSubmission": {"data": {"type": "reviewSubmissions", "id": sub["id"]}}, "appStoreVersion": {"data": {"type": "appStoreVersions", "id": vid}}}}})
        if st != 201:
            sys.exit("::error::De versie kon niet aan de indiening worden toegevoegd (zie de melding hierboven: meestal ontbreekt nog een verplicht onderdeel).")
    st, j = api(f"/v1/reviewSubmissions/{sub['id']}", "PATCH", {"data": {"type": "reviewSubmissions", "id": sub["id"], "attributes": {"submitted": True}}})
    if st != 200:
        sys.exit("::error::Indienen is niet gelukt (zie de melding hierboven).")
    print(f"INGEDIEND: indiening {sub['id']}, staat {j['data']['attributes'].get('state')}.")


# ---------------------------------------------------------------- TestFlight (alleen lezen)
def masker(e: str) -> str:
    """Logboeken van deze repository zijn openbaar: e-mailadressen alleen afgeschermd tonen."""
    naam, _, dom = (e or "").partition("@")
    d1, _, rest = dom.partition(".")
    return (naam[:1] + "***@" + d1[:1] + "***." + rest) if dom else "(geen adres)"


def testflight(app):
    app = app["id"]
    kop("TestFlight: groepen, testers en builds (alleen lezen; adressen afgeschermd)")
    st, g = api(f"/v1/apps/{app}/betaGroups?limit=50&fields[betaGroups]=name,isInternalGroup,hasAccessToAllBuilds,publicLinkEnabled")
    for grp in (g.get("data") or []):
        a = grp["attributes"]
        print(f"- groep ‘{a.get('name')}’ intern={a.get('isInternalGroup')} alle_builds={a.get('hasAccessToAllBuilds')} publieke_link={a.get('publicLinkEnabled')}")
        st, b = api(f"/v1/betaGroups/{grp['id']}/builds?limit=20&fields[builds]=version,processingState,expired")
        print("  builds in de groep: " + (", ".join(f"{x['attributes'].get('version')}({x['attributes'].get('processingState')}{', verlopen' if x['attributes'].get('expired') else ''})" for x in (b.get('data') or [])) or "geen"))
        st, t = api(f"/v1/betaGroups/{grp['id']}/betaTesters?limit=50&fields[betaTesters]=email,state,inviteType")
        for x in (t.get("data") or []):
            ta = x["attributes"]
            print(f"  tester {masker(ta.get('email'))}: {ta.get('state')} ({ta.get('inviteType')})")
        if not (t.get("data") or []):
            print("  geen testers in deze groep")
    st, u = api("/v1/users?limit=50&fields[users]=roles,username,allAppsVisible")
    print("== Gebruikers van het team (rol, afgeschermd adres):")
    for x in (u.get("data") or []):
        ua = x["attributes"]
        print(f"  {masker(ua.get('username'))}: {','.join(ua.get('roles') or [])} alle_apps={ua.get('allAppsVisible')}")


def tester_toevoegen(app):
    """Zet de beheerders van het team (accounthouder/admin) als interne testers in de groep ‘Bijbelreis intern’."""
    app = app["id"]
    kop("TestFlight: interne testers toevoegen aan ‘Bijbelreis intern’")
    st, g = api(f"/v1/apps/{app}/betaGroups?limit=50")
    grp = next((x for x in (g.get("data") or []) if x["attributes"].get("name") == "Bijbelreis intern"), None)
    if not grp:
        sys.exit("::error::Groep ‘Bijbelreis intern’ niet gevonden.")
    st, u = api("/v1/users?limit=50&fields[users]=roles,username,firstName,lastName")
    for x in (u.get("data") or []):
        ua = x["attributes"]
        if not ({"ACCOUNT_HOLDER", "ADMIN"} & set(ua.get("roles") or [])):
            continue
        mail = ua.get("username")
        st, r = api("/v1/betaTesters", "POST", {"data": {"type": "betaTesters", "attributes": {"email": mail, "firstName": ua.get("firstName") or "Bijbelreis", "lastName": ua.get("lastName") or "Beheer"},
                    "relationships": {"betaGroups": {"data": [{"type": "betaGroups", "id": grp["id"]}]}}}}, toegestaan=(409,))
        if st in (200, 201):
            print(f"  toegevoegd: {masker(mail)}")
        else:
            bestaand = eerst("/v1/betaTesters?" + urllib.parse.urlencode({"filter[email]": mail}))
            if bestaand:
                st2, _ = api(f"/v1/betaGroups/{grp['id']}/relationships/betaTesters", "POST", {"data": [{"type": "betaTesters", "id": bestaand["id"]}]}, toegestaan=(409,))
                print(f"  bestond al; aan de groep gekoppeld ({masker(mail)}), HTTP {st2}")
            else:
                print(f"  niet gelukt voor {masker(mail)} (HTTP {st})")
    testflight({"id": app})


if __name__ == "__main__":
    actie = (sys.argv[1] if len(sys.argv) > 1 else "status").strip()
    app, s = status()
    if actie == "testflight":
        testflight(app)
    if actie == "testflight-tester":
        tester_toevoegen(app)
    if actie in ("voorbereiden", "indienen"):
        vid = voorbereiden(app, s)
        if vid and actie == "indienen":
            indienen(app, vid)
        kop("Status na afloop")
        status()
