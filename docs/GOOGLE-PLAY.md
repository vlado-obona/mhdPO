# Google Play – stav a postup

Stav k 5. 10. 2026 14:50 (súhrn z Play Console). Neobsahuje žiadne heslá ani kľúče.

## Aplikácia
| Položka | Hodnota |
|---|---|
| Vývojár | BEDEKA, s.r.o. (developer ID 9184503168027888643) |
| Aplikácia | Odkiaľ Kam – spoje v Prešove, do 17. 11. 2026 „Odkiaľ Kam – MHD Prešov“ (app ID 4973310957021774926) |
| Balíček | `sk.operatorsystem.mhdpresov` (nemeniteľný) |
| Play App Signing | zapnuté – podpisový kľúč spravuje Google; náš keystore (secrets `ANDROID_KEYSTORE_*`) je **upload kľúč** |
| Interné testovanie | aktívne od 1.6.1; posledná 1.7.3 = 261102542 (automaticky 2. 11. 2026; 1.7.2 = 261014405, 1.7.1 = 261014345 a 1.7.0 = 261014304 14. 10.; 1.6.9 8. 10.), zoznam „Interní testeri“ |
| Testovanie licencií | zoznam „Interní testeri“, RESPOND_NORMALLY (nákupy zadarmo) |
| Platobný profil | Google Payments BEDEKA, s.r.o. (organizácia), prepojený |
| Produkt Plus | `odkialkam_plus`, jednorazový INAPP (trvalý – **nikdy nekonzumovať**), možnosť nákupu `buy`, spätne kompatibilná, **aktívny**, 174 krajín; SK 2,49 € s DPH (základ 2,02 € bez DPH) |

## Nákup Plus v appke
- Plugin `@capgo/native-purchases`: nákup `purchaseProduct({productType:'inapp'})` – plugin nákup sám potvrdí (acknowledge).
- Pri každom štarte `getPurchases('inapp')` → Plus podľa nákupu v stave PURCHASED; nepotvrdený nákup (napr. odložená platba dokončená mimo appky) appka potvrdí cez `acknowledgePurchase` (od v1.6.3) – inak ho Play po 3 dňoch vráti.
- Cena na tlačidle je z Google Play (`priceString` = formattedPrice), nie natvrdo.
- Play Billing Library (9.x) posiela diagnostiku volaní billing API do Google cez `datatransport` (backend CCT). Workflow od v1.6.4 odstráni z manifestu `TransportBackendDiscovery` (`tools:node="remove"`) a kontroluje výsledné APK – logger knižnice je celý v `try/catch`, udalosti bez backendu sa zahodia. Vďaka tomu platí Data safety „nezbiera“.
- Kontrolóri Google Plus nekúpia – nevadí: platené doplnky nie sú „obmedzený prístup“ (prihlásenie), jadro appky je celé dostupné. Odomykací kód netreba; ak by ho Google pri kontrole vyžiadal, doplní sa.

## Upozornenie na výstup (od v1.6.5 podľa GPS aj pri zamknutom displeji)
- Režim cesty spustí natívnu službu `TripTrackerService` (foreground service, typ `location`, trvalá notifikácia „Odkiaľ Kam sleduje tvoju cestu“ s tlačidlom „Ukončiť sledovanie“). Spúšťa sa len z otvorenej appky po udelení polohy → stačí poloha „pri používaní“, **bez ACCESS_BACKGROUND_LOCATION** (workflow to kontroluje v hotovom APK).
- Služba posiela polohy do JS (plugin `TripTracker`, udalosť `location`); JS vyhodnocuje jazdu ako na obrazovke (nástup, meškanie, upozornenie zvuk + vibrácie + hlas + notifikácia).
- Záloha 1: ak JS 15 s neodpovedá (systém uspal WebView), služba upozorní sama pri priblížení k predposlednej zastávke (vo vozidle) alebo pri výstupnej zastávke.
- Záloha 2: notifikácia podľa CP + meškania (LocalNotifications); kým GPS zo služby žije, odsúva sa – príde len pri výpadku GPS.
- Služba končí: príchod do cieľa, ukončenie cesty, „Ukončiť sledovanie“, alebo čas konca cesty + 30 min.
- **Play Console → Obsah aplikácie → Povolenia služieb v popredí:** typ Poloha, úloha Navigácia (sledovanie cesty spustené používateľom), popis v `store/ZAZNAM-V-OBCHODE.md`, **video** (YouTube nezaradené): ťuk na Domov → trvalá notifikácia → zamknutie displeja → upozornenie pred zastávkou → koniec sledovania.
- Data safety ostáva „nezbiera“ – poloha sa spracúva len v zariadení.

## Automatické vydávanie (Vlado len schvaľuje)
1. Build (workflow „Android (APK + AAB)“) nahrá AAB do **interného testovania** (status completed → testeri ho majú hneď). Potrebuje secret `PLAY_SERVICE_ACCOUNT_JSON`.
   - Od 1.7.6 nahráva `scripts/mhd/play-upload.py` cez Play API. `changesNotSentForReview` Play po schválení 1.7.5 odmieta, zmeny idú na kontrolu Googlu samy. Commit má `changesInReviewBehavior=ERROR_IF_IN_REVIEW`: keď je už niečo v kontrole, nahratie skončí chybou a prebiehajúca kontrola sa nezruší.
   - **Pred nahratím pozri Play Console → Prehľad zverejnenia**: spolu s verziou odídu na kontrolu aj všetky iné neodoslané zmeny.
2. Job **„produkcia“** potom čaká na schválenie v GitHub prostredí `produkcia` (povinný schvaľovateľ vlado-obona). Príde e-mail / notifikácia v appke GitHub → **Review deployments → Approve**.
3. Po schválení `scripts/mhd/play-release.py` vydá to isté AAB (rovnaký versionCode) do **produkcie** s poznámkami z CHANGELOG → Google ho skontroluje a zverejní.
   - Ak je v Play Console zapnuté „Spravované zverejňovanie“, vydanie sa len pripraví a odošle sa v Play Console.
   - Kým appka nie je zverejnená, Play prijme len koncept → prvé vydanie do produkcie sa odošle ručne v Play Console.
4. Novší build staré čakanie na schválenie zruší (schvaľuje sa vždy najnovšia verzia). Odmietnuť = Reject (verzia ostane len v internom testovaní).
- Poistka: job „produkcia“ sa spustí len pri premennej repozitára `PLAY_PROD_SCHVALOVANIE = zapnute` — nastavuje sa spolu s povinným schvaľovateľom, aby nikdy nešlo do produkcie bez schválenia.

## Stav nastavenia (7. 10. 2026)
- Záznam v obchode SK/EN uložený (veta o upozornení „aj pri zamknutom displeji a aj keď autobus mešká v zápche“), profil vývojára s promo textom.
- **Povolenia služieb v popredí – chýba:** Obsah aplikácie → „Povolenia pre službu na popredí“ → úloha **Navigácia** → povinný **odkaz na video** (bez neho sa nedá uložiť ani koncept). Interné testovanie neblokuje, odoslanie na kontrolu áno.
- Automatické nahrávanie **funguje od v1.6.9 (8. 10. 2026)**: build sám nahral AAB do interného testovania a job „produkcia“ čakal na schválenie. Kým appka nie je zverejnená a nie je hotová deklarácia služby v popredí (video), produkciu NESCHVAĽOVAŤ (Reject alebo nechať čakať — novší build čakanie zruší).

## Pravidlá pre build
- **versionCode** = `YYMMDD·1000 + (minúta dňa / 2)`, 9 číslic, vždy rastie (posledný nahratý 261102542 = 1.7.3, limit 2 100 000 000).
- **Verzia a build v appke** (od 1.7.4): posledný riadok pätičky „Verzia X · build N · Android / iOS / web“. Build číta appka z nainštalovanej appky (`@capacitor/app` `getInfo()`: Android versionCode, iOS CFBundleVersion), takže sedí s číslom v Play Console a TestFlighte. Android a iOS toho istého vydania majú rôzne čísla (každý workflow ráta čas zvlášť). Web dostane číslo z času nasadenia (`pages.yml` prepíše `build-info.js`), skúšobné buildy z vetvy „SKÚŠKA vetva (commit)“. Nepodpísaná IPA (`mhd-ios.yml`) CFBundleVersion nenastavuje – ukáže „build 1“. Natívna appka od 1.7.4 nepoužíva service worker (všetko má v balíku): worker z predošlej verzie odregistruje, zmaže jeho cache a stránku raz načíta nanovo – inak by prvé spustenie po aktualizácii bežalo zo starej cache s novým číslom buildu.
- **Poznámky k vydaniu** („Čo je nové“): jazykový tag **`sk`** (Play odmieta `sk-SK`), max. 500 znakov – workflow ich berie z `releases/CHANGELOG.txt`.
- Android workflow po builde nahrá AAB do **interného testovania** cez servisný účet (secret `PLAY_SERVICE_ACCOUNT_JSON`). Bez secretu sa krok preskočí.
- Do produkcie: po schválení v GitHube automaticky (pozri vyššie), alebo ručne Play Console → Interné testovanie → Propagovať vydanie.
- **R8 (zmenšenie kódu) je zapnutý od 1.7.6**: `scripts/mhd/android-project.sh`, vlastné pravidlá `android-native/proguard-rules.pro` (pluginy majú svoje v knižnici Capacitor). Mapovanie názvov je v AAB, pády v Android vitals ostanú čitateľné. Zmenu natívnej časti vyskúša na emulátore workflow „Android – skúška zmenšenej appky“ (`scripts/mhd/test-android-r8.mjs`) v každom PR, ktorý sa jej týka.
- **APK v GitHub Releases má od 1.7.6 vlastný balíček** `sk.operatorsystem.mhdpresov.github` a názov „Odkiaľ Kam APK“. Appku z Play podpisuje Google, APK náš kľúč – s rovnakým ID sa jedna cez druhú nedala nainštalovať. Dôsledky: APK je samostatná appka vedľa verzie z Play, staršie APK (do 1.7.5) neaktualizuje a uložené ciele neprenesie, a **Plus sa v nej kúpiť nedá** (nákupy patria k balíčku v Play).
- `assetlinks.json` netreba – appka je natívna (Capacitor), nie TWA.

## Čaká
- Platobný profil – Vlado: bankový účet (bez neho žiadne výplaty), DIČ/IČ DPH, prihlásenie do programu 15 % poplatku (skupina účtov + podmienky).
- Nastavenie aplikácie: obsah aplikácie (zásady súkromia, reklamy, IARC, cieľová skupina 13+, Data safety, vládna appka), záznam v obchode (texty, ikona, grafika, snímky) – podklady v `store/`.
- Servisný účet pre automatické nahrávanie (secret `PLAY_SERVICE_ACCOUNT_JSON`).
