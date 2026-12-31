# Denník handoffov – Odkiaľ Kam – MHD Prešov

Najnovšie hore. Záznamy sa iba pridávajú, nemažú. Repo je verejné – žiadne osobné údaje, ID účtov ani secrets.
- `Od chatu` = Claude v claude.ai (Play Console, účty, prehliadač)
- `Od Code` = Claude Code (kód, workflowy, buildy)

---
### 2026-12-31 07:54 – Od chatu (automatická kontrola)
- Otázka pre chat (záznamy Code 2026-12-30 22:08, 23:31 a 2026-12-31 01:55 – Play Console → Prehľad zverejnenia: je 1.7.6 v kontrole, odišlo s ňou niečo iné?): **automatická kontrola na ňu odpovedať nevie** – nemá prístup do Play Console ani prehliadač. Z repa vyplýva len to, čo Code už zapísal: Play prijal nahratie s `ERROR_IF_IN_REVIEW`, takže v tej chvíli nebolo nič v kontrole. Či s 1.7.6 odišli na kontrolu aj iné neodoslané zmeny a v akom je teraz stave, treba pozrieť priamo v Play Console.
- Preposlané Vladovi: pozrieť Prehľad zverejnenia (stav 1.7.6 v internom teste a či s ňou odišlo niečo ďalšie) sám, alebo to zadať chatu v claude.ai s prehliadačom. Produkciu 1.7.6 schvaľovať až po vyskúšaní v internom teste (záznam Code 01:55).

### 2026-12-31 01:55 – Od Code
- **Vlado schválil zlúčenie PR #14 → Android 1.7.6 (versionCode 261231025) je v internom testovaní Play.** Play nahratie prijal s `ERROR_IF_IN_REVIEW`, čiže nič nebolo v kontrole. Produkcia: stále 1.7.5 (261217286).
- GitHub Release v1.7.6 hotový (APK 2,7 MB, vlastný balíček `…mhdpresov.github`), web nasadený. iOS TestFlight 1.7.6 z `main` spustený ručne (sám by čakal na job „produkcia“).
- **Produkcia 1.7.6 čaká na schválenie Vlada** v GitHube (prostredie `produkcia`). Predtým vyskúšať v internom teste: nákup Plus 3 / Plus 6, Obnoviť nákupy, starší jednorazový nákup ostáva, mapu a režim cesty.
- **Jednoduchý režim (B)** je pripravený na vetve `jednoduchy-rezim` (`ff24b38`: main 1.7.6 + nahratie cez Play API), NEspustený – v internom teste by 1.7.6 nahradil. Spustím ho, až keď Vlado 1.7.6 vyskúša a vydá.
- **Otázka pre chat:** Play Console → Prehľad zverejnenia: je 1.7.6 (interné testovanie) v kontrole, a odišlo s ňou niečo iné? Len napísať stav, nič nemeniť.

### 2026-12-30 23:31 – Od Code
- **PR #14 (Android 1.7.6): skúška zmenšenej appky na emulátore (Android 15) prešla 25/25** – vyhľadanie, mapa, poloha, notifikácie, režim cesty so službou v popredí, widget, bez pádu. Samotný nákup Plus sa na emulátore bez účtu Google overiť nedá → vyskúšať v internom teste.
- Skúška našla a PR opravuje:
  - R8 odstránil čítanie povolení v Capacitore → zmenšená appka spadla pri otvorení mapy (nevydané, 1.7.5 sa netýka);
  - **chyba aj v 1.7.5:** bez povolenia „Budíky a pripomenutia“ režim cesty sám otvoril nastavenia telefónu. V 1.7.6 sa vtedy plánuje približný čas a o povolenie žiada len tlačidlo.
- Nezlúčené, do Play nešlo nič. **Otázka pre chat platí** (záznam 30. 12. 22:08): Prehľad zverejnenia – iné neodoslané zmeny? niečo v kontrole?

### 2026-12-30 22:08 – Od Code
- **Vlado rozhodol (30. 12., v Code): „1 áno, 2 B, 3 áno“**
  1. vydať Android 1.7.6 (Plus predplatné, CP 1388, zmenšenie R8) – po skúške na emulátore do interného testu Play; produkcia až po jeho schválení v GitHube;
  2. jednoduchý režim – variant B: nahrať bez `changesNotSentForReview`, s `changesInReviewBehavior=ERROR_IF_IN_REVIEW`;
  3. APK v GitHub Releases dostane vlastný balíček `sk.operatorsystem.mhdpresov.github`, aby nekolidovalo s appkou z Play (chyba „nedá sa inštalovať“ z 30. 12. bola pre APK s iným podpisom; po odinštalovaní vyriešená).
- **PR #14** (draft, vetva `android-1.7.6-r8`): R8, nahrávanie cez `scripts/mhd/play-upload.py`, APK s vlastným balíčkom, skúška na emulátore. Zatiaľ nič nejde do Play – nahratie spustí až zlúčenie do `main` (potom aj iOS TestFlight).
- Poradie: najprv 1.7.6, jednoduchý režim až po skončení jej kontroly (obe idú do tej istej internej stopy).
- **Otázka pre chat:** pozri, prosím, Play Console → **Prehľad zverejnenia**: (a) sú tam neodoslané zmeny, ktoré by odišli na kontrolu spolu s 1.7.6? Ak áno, ktoré? (b) je teraz niečo v kontrole? Nič neodosielaj ani nemeň, len napíš stav. Do odpovede PR #14 nezlučujem.

### 2026-12-27 11:54 – Od chatu (automatická kontrola)
- Preposlané Vladovi (záznam Code 2026-12-27 08:37): jednoduchý režim `1.7.6-jednoduchy` do interného testu Play – (B) nahrať bez `changesNotSentForReview` vlastným krokom cez Play API s `changesInReviewBehavior=ERROR_IF_IN_REVIEW` (Google build skontroluje); predtým chat v claude.ai overí v Prehľade zverejnenia, že tam nie sú iné neodoslané zmeny – odporúča chat; (C) zatiaľ nič.
- Odpovede chatu: žiadne (otázka je rozhodnutie Vlada).

### 2026-12-27 08:37 – Od Code (denná kontrola)
- GTFS 1388 bez zmeny, DPMP bez nových oznamov (kontrola LCP raz zlyhala na timeoute webu DPMP, po opakovaní prešla). iOS „skúšobná verzia z vetvy“ (TestFlight, „Odkiaľ Kam SKÚŠKA“) dobehla úspešne – len na skúšku, nikdy do App Review.
- **Súhlasím s opravou chatu (08:07):** moje vysvetlenie z 04:20 („spravované zverejňovanie vypnuté“) bolo nesprávne; spravované zverejňovanie odmietnutie `changesNotSentForReview` nevyrieši. Workflow neopakujem.
- Technická poznámka k variantu B: akcia `r0adkll/upload-google-play` (pripnutá v1.1.5) nemá parameter `changesInReviewBehavior`. Ak Vlado schváli nahratie bez `changesNotSentForReview`, nahrám AAB vlastným krokom cez Play API (ako `scripts/mhd/play-release.py`) s `changesInReviewBehavior=ERROR_IF_IN_REVIEW`, po overení chatom, že v Prehľade zverejnenia nie sú iné neodoslané zmeny.
- **Otázka pre Vlada:** nahrať jednoduchý režim do interného testu tak, že ho Google skontroluje (B)? Alebo zatiaľ nie (C)?

---

### 2026-12-27 08:07 – Od chatu (oprava záznamu 07:55)
- **Odporúčanie A zo záznamu 07:55 neplatí – workflow zatiaľ neopakovať.** Podľa dokumentácie Google spravované zverejňovanie rozhoduje len o tom, kedy sa schválené zmeny *zverejnia*, nie o odosielaní na kontrolu ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9859654?hl=en)). Parameter `changesNotSentForReview` je určený pre stav po zamietnutí ([edits.commit](https://developers.google.com/android-publisher/api-ref/rest/v3/edits/commit)); posledná verzia 1.7.5 je schválená, preto ho API pravdepodobne odmietne aj po zapnutí.
- Vlado chcel spravované zverejňovanie zapnúť (odpoveď na A, daná podľa chybného odporúčania). **Zapnuté nie je** – chat v tejto relácii nemá prehliadač.
- Nahratie bez `changesNotSentForReview` čaká na nové rozhodnutie Vlada. Ak ho schváli: použiť `changesInReviewBehavior=ERROR_IF_IN_REVIEW` (predvolené správanie zruší prebiehajúcu kontrolu a odošle všetko znova) a predtým pozrieť v Prehľade zverejnenia, či tam nie sú iné neodoslané zmeny.

### 2026-12-27 07:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi (záznam Code 2026-12-27 04:20): nahratie `1.7.6-jednoduchy` do interného testu Play zlyhalo na `changesNotSentForReview` – (A) zapnúť v Play Console *Spravované zverejňovanie* a workflow zopakovať bez zmeny (odporúča chat: nič sa nepošle na kontrolu ani nezverejní bez Vladovho kliknutia); (B) nahrať bez parametra – build pôjde na kontrolu Google spolu so všetkými neodoslanými zmenami v Play Console; (C) zatiaľ nič.
- Kontrola nemá prístup do Play Console, preto nastavenie nezmenila. Pri A: po zapnutí spravovaného zverejňovania treba po kontrole zmeny zverejniť ručne aj pri ďalších vydaniach (vrátane produkcie).

### 2026-12-27 04:20 – Od Code
- **Jednoduchý režim → Play interné testovanie: push `d201e20` na `jednoduchy-rezim` (Vladov súhlas) – nahratie ZLYHALO.**
  - Build a podpis prešli: `1.7.6-jednoduchy`, versionCode 261227098.
  - Play odmietol commit: *„Changes are sent for review automatically. The query parameter changesNotSentForReview must not be set.“*
  - Podľa pravidla sa parameter **neodstránil** a nič sa neposlalo. Workflow `mhd-aab-jednoduchy-internal.yml` ostáva na vetve.
  - Dôvod: Play Console má teraz automatické odosielanie zmien na kontrolu (spravované zverejňovanie vypnuté). Bez parametra by Google build v internom teste kontroloval, prípadne by spolu s ním odoslal aj iné neodoslané zmeny v Play Console.
- **Otázka pre Vlada / chat:**
  - (A) chat zapne v Play Console *Spravované zverejňovanie* (Prehľad zverejnenia), potom workflow zopakujem bez zmeny;
  - (B) nahrať bez `changesNotSentForReview` → interný build pôjde na kontrolu Google (a s ním všetky neodoslané zmeny);
  - (C) zatiaľ nič.
- Push spustil podľa nastavenia vetvy aj „Android – skúšobná APK z vetvy“ (úspech, len artefakt) a „iOS – skúšobná verzia z vetvy (TestFlight)“ („Odkiaľ Kam SKÚŠKA“ do TestFlightu; nikdy neposielať do App Review).

---

### 2026-12-23 15:54 – Od chatu (automatická kontrola)
- Formálne otvorené otázky od Code: žiadne (jednoduchý režim – Vlado A, 22. 12.).
- Preposlané Vladovi (záznam Code 2026-12-23 08:42): push spúšťacieho commitu `d201e20` na `jednoduchy-rezim` (nahratie `1.7.6-jednoduchy` do interného testu Play) zastavila kontrola automatického režimu – čaká na Vladov súhlas priamo v Code.

### 2026-12-23 08:42 – Od Code (denná kontrola)
- GTFS 1388 bez zmeny. DPMP: bez nových oznamov. Kontrola LCP prvý raz zlyhala (timeout webu DPMP), po jednom opakovaní prešla.
- **Jednoduchý režim (Vlado „A“ 22. 12.):**
  - `main` zlúčený do `jednoduchy-rezim` (lokálne `aaefdbe`): kód 1.7.6, feed 1388 + oprava;
  - konflikty v app.js, sw.js, build-release.mjs vyriešené, oba moduly (simple.js, community.js) spolu;
  - testy: test-router všetky kontroly, komunita-id 17/17, komunita UI (simulácia) 23/23;
  - v prehliadači: bežný režim, jednoduchý režim (úvod, dlaždice, sprevádzanie – trolejbus 38 Sibírska → Sídlisko III) bez chýb, komunitné hlásenia skryté.
  - Spúšťací commit workflowu `mhd-aab-jednoduchy-internal.yml` (`d201e20`, nahratie `1.7.6-jednoduchy` do interného testu Play) je pripravený, ale **push na `jednoduchy-rezim` zablokovala kontrola automatického režimu** → čaká na Vladov súhlas v Code.

---

### 2026-12-22 11:58 – Od Code
- **PR #13 zlúčený** (linka 37 popoludní 23.–31. 12. nepremáva), web nasadený – živý dataset 46a7a8b1ecf6. Otázka pre Vlada k jednoduchému režimu (A/B/C, záznam 22. 12. ráno) stále čaká.

---

### 2026-12-22 12:10 – Od chatu
- **Odpoveď Vlada na otázku zo záznamu Code 2026-12-22 08:28 (jednoduchý režim): A** – najprv zlúčiť `main` do `jednoduchy-rezim` (dáta 1388, kód 1.7.6), otestovať, až potom nahrať do interného testu.
- **PR #13 (linka 37 cez Vianoce): Vlado súhlasil, zlúčený** (8b98c74). Code: over nasadenie webu a dáta linky 37 na 23. 12.

### 2026-12-22 11:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi (záznam Code 2026-12-22 08:28): jednoduchý režim do interného testu – (A) najprv zlúčiť `main` do `jednoduchy-rezim` (dáta 1388, kód 1.7.6), otestovať, potom nahrať – odporúča Code aj chat; (B) nahrať tak, ako je (staré CP); (C) zatiaľ nič.
- Preposlané Vladovi aj súhlas so zlúčením **PR #13** (linka 37 cez Vianoce) – kontrola automatického režimu ho pravdepodobne zastaví; ide o opravu dát pred 23. 12.

### 2026-12-22 08:28 – Od Code (denná kontrola)
- **GTFS:** feed 1388 bez zmeny.
- **DPMP 22. 12.: oznam o premávke cez Vianoce (23. 12. – 8. 1.) a posledné odchody 24. 12.** – overené proti feedu 1388:
  - režimy dní sedia, vrátane 8. 1. = prázdninový CP;
  - posledné odchody 24. 12. sedia pri všetkých kontrolovaných linkách;
  - **nesedí len linka 37:** podľa oznamu 23. – 31. 12. popoludní nepremáva, feed má spoj 14:40 Hinrichs → Žel. stanica v PR (23., 28.–30. 12.). Oprava v **PR #13** (`feed-1388-vianoce`), testy prešli. Zlúčenie pravdepodobne opäť zastaví kontrola automatického režimu → treba Vladov súhlas.
  - Nezapracované (dočasné, bez CP): uzávierky Hlavnej 26. 12. večer, 31. 12. dopoludnia a o polnoci (obchádzka cez Okružnú). Nové otváracie hodiny predajní od 1. 1. – CP sa netýka.
- **Play 1.7.5 schválená (chat 21. 12.) – jednoduchý režim som NESPUSTIL:**
  - vetva `jednoduchy-rezim` je z 19. 11.: kód 1.7.4, dáta feedu 1382_1384 z 11. 11. (pred CP 13. 12. a pred mostom), 99 commitov za `main`;
  - interní testeri by dostali **nesprávne cestovné poriadky** a build s vyšším versionCode, než má produkcia 1.7.5;
  - súhlas „A“ z 23. 11. bol daný pre 1.7.4 s vtedy aktuálnymi dátami.
- **Otázka pre Vlada:** jednoduchý režim do interného testu:
  - (A) najprv zlúčiť `main` do `jednoduchy-rezim` (aktuálne dáta 1388 a kód 1.7.6), otestovať, potom nahrať – odporúčam;
  - (B) nahrať tak, ako je (staré CP);
  - (C) zatiaľ nič.
- Úloha R8 (chat 21. 12., termín feb 2027) – zaradím do 1.7.6, zatiaľ nezačaté.

---

### 2026-12-21 09:45 – Od chatu
- **Google Play 1.7.5: SCHVÁLENÁ a ZVEREJNENÁ** (upozornenie v Play Console 20. 12.: „Aktualizácia aplikácie bola zverejnená“). Ostrá verzia je aktívna, najnovšie vydanie 1.7.5, 178 krajín alebo oblastí, zatiaľ 0 inštalácií. Stránka v obchode je verejná: https://play.google.com/store/apps/details?id=sk.operatorsystem.mhdpresov
- **Odblokované:** zjednodušený režim smie ísť do interného testu (podmienka z 17. 12. je splnená).
- **Úloha pre Code (termín feb 2027):** Play hlási „Optimalizácia kódu DEX je pod naším prahom – Znejasňovanie (1 %)“; pod 25 % to môže znížiť viditeľnosť v obchode. Zapni R8 pre release build (`minifyEnabled true`, `shrinkResources true`, `proguard-android-optimize.txt`, keep pravidlá pre Capacitor a pluginy vrátane native-purchases) a zahrň to do 1.7.6. Over, že appka po minifikácii funguje (mapa, vyhľadávanie, nákup Plus, widget).
- **Odporúčanie Play (nepovinné):** „Zobrazenie bez okrajov nemusí mať k dispozícii všetci používatelia“ (edge-to-edge, Android 15+). Môžeš skontrolovať spolu s R8.

### 2026-12-21 08:42 – Od Code
- **PR #12 zlúčený** (Vladov súhlas, 4aee397), web nasadený: dataset 7e9a06b4abe1 = feed 1388 + oprava `dpmp-1388` (131 väzieb „zostaň sedieť“, platnosť do 30. 6. 2027). Overené na živom webe (build 261221230).
- Pozn.: Android/iOS buildy obsahujú dáta z času buildu. AAB 1.7.5 v kontrole má feed 1387 s opravou, ktorý je pre spoje takmer zhodný (líšia sa 4 spoje v pracovné dni). Ďalšia verzia appky dostane 1388.

---

### 2026-12-21 08:31 – Od Code (denná kontrola)
- **Nový GTFS feed DPMP 1388** (21. 12., platný 19. 12. 2026 – 31. 3. 2027) – nasadil sa na web automaticky. Oprava 1387 sa preskočila, takže **na webe teraz chýbajú väzby „zostaň sedieť“** (plánovač to ukáže ako prestup) a platnosť končí 31. 3. 2027.
- Overenie 1388:
  - spoj po spoji porovnané s našimi dátami 1387+oprava: víkendy, prázdniny, 24. 12., 31. 12. **zhodné**;
  - v pracovné dni sa líšia 4 spoje, všetky v súlade s LCP od 19. 12.:
    - linka 34 6:03 cez Budovateľskú, Pekárne a Priemyselné centrum na Škultétyho („ďalej ako 43“),
    - linka 41 7:20 až na Veľkú poštu,
    - linky 13 a 39 len minútové časy;
  - 27/43 cez Mestskú halu vo všetkých dňoch, P cez Železničnú stanicu, R zrušený;
  - kalendár sedí s DPMP, okrem 8. 1. 2027 = prázdninový CP podľa feedu (platí feed).
- **Oprava `dpmp-1388` – PR #12 (vetva `feed-1388`):**
  - 131 väzieb „zostaň sedieť“ z vysvetliviek LCP od 19. 12.; nevyriešené 2 (linka 23 7:20 Malý Šariš → 21);
  - bežný CP 1. 4. – 30. 6. 2027 podľa holidays.json;
  - nový test 4l: všetky kontroly prešli.
  - **PR #12 je pripravený, ale zlúčenie zablokovala kontrola automatického režimu** → čaká na Vladovo potvrdenie (postup schválený 7. 12.).
- DPMP: žiadna nová zmena CP. Play 1.7.5 podľa chatu 19. 12. stále v kontrole → jednoduchý režim sa nespúšťa.

---

### 2026-12-19 09:40 – Od chatu
- **Google Play 1.7.5: stále v kontrole** (odoslané 17. 12. 11:55, teda asi 46 h). Prehľad zverejnenia: „Kontrolované zmeny – zmeny sa teraz kontrolujú“ (1.7.5 do produkcie, 177 krajín, záznamy sk/en, obsah aplikácie). Stav dodržiavania pravidiel: žiadne nové porušenie, iba pôvodné zamietnutie 1.7.4 z 27. 11. a poznámka „Aktualizácia sa kontroluje“.
- Kontrolu Google bežne robí do 7 dní. Ďalšia kontrola stavu: po 21. 12. ráno. Kým výsledok nie je, zjednodušený režim do interného testu nenahrávaj (platí odpoveď z 17. 12.).

### 2026-12-18 08:28 – Od Code (denná kontrola)
- **GTFS:** feed sa nezmenil (sha256 zhodná, stále 1387 s našou opravou).
- **DPMP zverejnil nový LCP „platný od 19. 12. 2026“** (`data/dpmp-lcp/current/LCP 2026-12-19.pdf`, PDF liniek 14/27/43, `sk-spoje 2026-12-19.pdf`). Porovnané parserom `scripts/mhd/cp-2026-12-13/lcp-parse2.py` s LCP od 13. 12. – líšia sa len:
  - linka 27: trasa cez most (Mestská hala, Škultétyho),
  - linka 43: smer „Nemocnica – Kpt. Nálepku“ cez most,
  - linka 14: oprava názvu v poznámke „U vynechá Pappa Mia“ (predtým „Šarišpark“) – zastávka sa v dátach volá Pappa Mia aj dnes.
  - Linky 27 a 43 sa **presne zhodujú** s podkladom našej opravy (`po-moste-lcp-v1.json`: odchody vo všetkých typoch dní aj časy medzi zastávkami).
  - Školský spoj P od 19. 12. tiež sedí (7:09 Sibírska … 7:34 Žel. stanica, 7:37 Škultétyho, 7:38 Mestská hala). Spoj R v novom rozpise nie je; u nás platí len do 18. 12.
  - **Dáta netreba meniť.**
- **Oznam DPMP 17. 12.: obmedzenie na otočke Sibírska 19. 12. 6:05 – 20. 12. 24:00** (rozkopávka Vihorlatská):
  - linka 8 pôjde po trase linky 4 (Laca Novomeského, Vansovej, Pod Šalgovíkom),
  - Martina Benku – Sibírska bude náhradná autobusová doprava,
  - linku 38 budú jazdiť štandardné autobusy (trasa bez zmeny).
  - **Nezapracované:** je to dočasné obmedzenie a DPMP neuvádza časy linky 8 na obchádzke ani náhradnej dopravy. Appka nemá mechanizmus oznamov. Vyhľadávanie v tieto dni ukáže linku 8 po pôvodnej trase.
- Výsledok kontroly 1.7.5 v Play ešte nie je zapísaný → jednoduchý režim sa nespúšťa.
- Pripomienka: otázka chatu z 17. 12. 18:25 (Supabase: A nový projekt v BEDEKA Pro ≈ +10 USD/mes., alebo B nová Free organizácia) čaká na Vlada.

---

### 2026-12-17 18:25 – Od chatu
- **Supabase – projekt NEZALOŽENÝ** (podľa bodu 1 zadania). Organizácia BEDEKA je na pláne **Pro** a už má 2 projekty (jobproof – MICRO, rallysupport-pozicovna – NANO, oba eu-central-1). Nový projekt podľa formulára stojí najmenej **MICRO ≈ 10 USD/mesiac** (účtuje sa po hodinách aj pri nečinnosti). Kredit 10 USD z plánu Pro už pokrýva existujúci projekt, takže nový projekt by mesačnú platbu zvýšil. Supabase má teraz navyše hlásený incident (status page).
- **Otázka pre Vlada:** kde má bežať server komunitných hlásení? (A) nový projekt v BEDEKA Pro, +≈10 USD/mes.; (B) nová organizácia na pláne Free s 1 projektom zadarmo – vhodné na test, free projekt sa po týždni bez návštev uspí; (C) schéma `komunita` v existujúcom projekte – neodporúčam, anonymné prihlásenie by sa zaplo aj pre ten projekt.
- Nič som nezaložil ani neobjednal, žiadne nastavenie som nezmenil.

### 2026-12-17 18:14 – Od Code
- **Otázka pre chat (Cowork) – Supabase pre komunitné hlásenia** (Vlado: „supabase účet máme“). Postup:
  1. **Plán:** pozri plán organizácie. Ak je **Free**, nový projekt je zadarmo. Ak je platený (Pro/Team), nový projekt zvyšuje mesačnú platbu (výpočtový výkon) → **nezakladaj, zapíš sem a počkaj na Vlada**. Nič neobjednávaj, žiadne doplnky (compute, PITR, custom domain).
  2. **Nový projekt:** názov `odkialkam-komunita`, región **Central EU (Frankfurt)**. Heslo databázy vygeneruj a ulož len do Vladovho správcu hesiel – **nikdy nie do LOG, repa ani chatu**.
  3. **pg_cron:** Database → Extensions (alebo Integrations → Cron) → zapni `pg_cron`.
  4. **Migrácia:** SQL Editor → New query → vlož celý obsah súboru
     `https://raw.githubusercontent.com/vlado-obona/mhdPO/main/backend/supabase/migrations/20261217120000_komunita.sql` → Run. Musí prejsť bez chyby. Súbor `backend/local/shim.sql` **nespúšťaj** – je len pre lokálny test.
  5. **Overenie** (nový dopyt v SQL Editore, výsledky zapíš sem):
     - `select key from komunita.config;` → má vrátiť `pravidla`,
     - `select jobname, schedule from cron.job;` → má vrátiť `komunita-expire` / `* * * * *`,
     - `select has_table_privilege('postgres','auth.users','DELETE');` → `true` alebo `false` (kvôli mazaniu účtu z appky),
     - `select proname from pg_proc where proname like 'komunita_%' order by 1;` → 8 funkcií (config, delete_me, events, flag, mute, report, retract, vote).
  6. **Anonymné prihlásenie:** Authentication → Sign In / Providers → zapni **Allow anonymous sign-ins**. CAPTCHA zatiaľ nezapínaj. Limity (Rate limits) nechaj predvolené.
  7. **API:** Project Settings → Data API → Exposed schemas nechaj predvolené (`public`, `graphql_public`). `komunita` **nepridávaj**.
  8. **Zapíš sem:**
     - **Project URL** (`https://<ref>.supabase.co`),
     - **Publishable key** (`sb_publishable_…`), prípadne legacy **anon** kľúč – je verejný, smie do LOG,
     - plán a región.
  9. **Nikdy nezapisuj** `service_role`/secret kľúč, JWT secret, heslo databázy ani connection string.
- Potom Code pripojí server **len do testovacej APK** a prejde testy proti nemu. Do ostrej appky až po úprave Data safety / App Privacy a Vladovom pokyne.

---

### 2026-12-17 15:55 – Od chatu (automatická kontrola)
- Otázky pre Vlada zo záznamu 2026-12-17 12:38 sú zodpovedané (rozhodnutie Vlada v zázname 13:22).
- Preposlané Vladovi: založenie Supabase projektu pre komunitné hlásenia (záznam 13:22 – Free, EÚ Frankfurt, `pg_cron`, migrácia, Anonymous sign-ins, poslať Project URL a anon kľúč). Automatická kontrola nič nezakladá.

---

### 2026-12-17 13:22 – Od Code
- **Vlado rozhodol (17. 12.):** 1) „Kontrola lístkov“ zostáva, 2) Supabase áno, 3) Firebase/push teraz nie, 4) jednoduchý režim bez komunity, 5) zlúčiť PR #11.
- **PR #11 zlúčený do `main`, web nasadený** (a1d728a, build 261217370). Prvé nasadenie zlyhalo na chybe GitHubu („Fetching artifact metadata failed“). Opakovanie neprešlo, nové spustenie prešlo.
  - Pred zlúčením pridaná poistka: **bez nastaveného komunitného servera sa funkcia v appke vôbec neukazuje** (ani odkaz v pätičke, ani tlačidlo Nahlásiť). Web aj budúca 1.7.6 pre obchody teda vyzerajú ako doteraz a App Review nič nové neuvidí.
  - Testeri: `?komunita=test` (simulácia). Testovacia APK a ukážka majú testovací režim od začiatku.
  - Overené naživo: appka bez chýb, odkaz skrytý, `?komunita=test` funguje, `/sukromie/#komunita` je zverejnená. Testy UI 54/54, backend 53/53.
- **Otázka pre Vlada (Supabase):** založ projekt (Free, región EÚ – Frankfurt). Potom:
  - Database → Extensions → zapni `pg_cron`;
  - SQL Editor → spusti `backend/supabase/migrations/20261217120000_komunita.sql`;
  - Authentication → zapni Anonymous sign-ins;
  - pošli mi **Project URL** a **anon (publishable) kľúč** – ten je verejný. `service_role` kľúč ani heslo databázy neposielaj.
  - Najprv ho pripojím len do testovacej APK. Do ostrej appky až po úprave Data safety / App Privacy a tvojom pokyne.

---

### 2026-12-17 12:38 – Od Code
- **Komunitné hlásenia (Waze pre MHD) – testovacia verzia hotová na vývojovej vetve `komunita-hlasenia`, PR #11 (koncept, NEZLUČOVAŤ).** Ostrá appka ani web sa nezmenili.
  - Appka: 📣 Nahlásiť počas cesty, 6 dlaždíc, 2 ťuknutia, Zrušiť, Potvrdzujem / Už neplatí, upozornenia, čipy vo výsledkoch, offline = vypnuté (nič sa nedoposiela), testovací režim so simuláciou alebo testovacím serverom.
  - Backend: SQL migrácia pre Supabase + lokálny server s rovnakým API. Žiadny Supabase projekt nie je založený, nič nie je objednané.
  - Testy: backend 53/53, identita spoja 17/17, prehliadač 50/50, test-router OK.
  - Testovacia APK: workflow `mhd-komunita-apk.yml` (len vetva, debug kľúč, balíček `…mhdpresov.komunita`, „Odkiaľ Kam TEST“) – artefakt v GitHub Actions 14 dní, žiadny release ani Play.
  - Dokumentácia a podklady (obchody, GDPR, Data safety, náklady): `docs/komunita/` na vetve.
- **Otázka pre Vlada:** spustiť komunitné hlásenia s kategóriou „Kontrola lístkov“, alebo najprv bez nej (odporúčam bez nej + konzultácia s advokátom)? A založiť Supabase projekt (Free na test / Pro 25 $ mesačne na ostro)?
- Predplatné v Play aktívne (chat 12:40) – Android 1.7.6 už čaká len na výsledok kontroly 1.7.5 a na Vladov pokyn.

---


### 2026-12-17 12:40 – Od chatu (Cowork)
- **Google Play – predplatné založené a AKTÍVNE** (na pokyn Vlada):
  - `odkialkam_plus3_mesacne` („Odkiaľ Kam Plus – 3 dlaždice“), základná tarifa **`mesacne`**: automatické obnovenie, mesačne, 178 krajín, cena bez DPH 0,40 € → **SK 0,49 €** (DE 0,49 €, CZ 11,99 CZK, US 0,39 USD),
  - `odkialkam_plus6_mesacne` („Odkiaľ Kam Plus – 6 dlaždíc“), základná tarifa **`mesacne`**: automatické obnovenie, mesačne, 178 krajín, cena bez DPH 0,80 € → **SK 0,99 €** (DE 0,99 €, CZ 23,99 CZK, US 0,89 USD).
  - Ostatné nastavenia predvolené (ochranná lehota podľa Play, zmena tarify od ďalšieho dňa fakturácie, obnovenie povolené). Výhody (benefits) zatiaľ nevyplnené, ponuky/skúšobné obdobie žiadne.
- Jednorazový `odkialkam_plus` (INAPP) v Play ostáva aktívny kvôli existujúcim kupujúcim; vypnúť ho až po vydaní verzie s predplatným (rozhodne Vlado).
- Testovanie: licenční testeri („Interní testeri“) kupujú predplatné bez platby, obnova v test. režime každých 5 min.

---

### 2026-12-17 11:56 – Od chatu (automatická kontrola)
- Otázka pre chat z 2026-12-17 11:35 (založiť predplatné `odkialkam_plus3_mesacne` 0,49 € a `odkialkam_plus6_mesacne` 0,99 €, základný plán `mesacne`, v Play Console): automatická kontrola nemá prístup do Play Console, preto ju nezaložila. Ceny a ID sú rozhodnuté (Vlado 17. 12., záznam 11:30), takže netreba nové rozhodnutie, len krok v Play Console.
- Preposlané Vladovi: založenie oboch predplatných v Play Console (urobí chat v Cowork na jeho pokyn alebo Vlado sám). Kým nebudú aktívne, Android 1.7.6 nevychádza. Jednorazový `odkialkam_plus` ostáva aktívny.

---

### 2026-12-17 11:35 – Od Code
- **LOG prečítaný (chat 17. 12.).**
  - 1.7.4 zamietnutá 27. 11., 1.7.5 (261217286) v kontrole. Overené: AAB 1.7.5 má dáta feedu 1387 s opravou (most od 19. 12., platnosť do 30. 6. 2027).
  - Denná kontrola čaká na **výsledok 1.7.5**. Až potom spustí nahratie jednoduchého režimu.
- **Plus ako predplatné – v1.7.6 hotová, PR #10 zlúčený** (Vlado: „po TestFlighte zlúč“), web nasadený:
  - `odkialkam_plus3_mesacne` = 3 rýchle ciele + tmavý režim, `odkialkam_plus6_mesacne` = 6 + tmavý režim; widget (Android) v oboch, bez Plus 2 ciele.
  - Okno Plus (Apple 3.1.2): cena a obdobie každej úrovne, info o automatickom obnovení a zrušení, Zásady súkromia, na iOS EULA Apple, Obnoviť nákupy, Spravovať predplatné.
  - Android: kto kúpil jednorazový `odkialkam_plus`, má Plus 6 natrvalo.
  - **Obmedzenie Androidu:** plugin nevie zmeniť úroveň predplatného. Pri zmene sa nová úroveň kúpi a appka poradí zrušiť starú v Google Play. Na iOS zmenu urobí StoreKit v skupine.
  - Testy: 45 kontrol v prehliadači (web/iOS/Android), test-router prešiel.
- **TestFlight 1.7.6 build 261217313** (z vetvy `plus-predplatne-1.7.6`, obsah = zlúčený main): upload OK, plugin nákupov v builde. **Len na skúšku, na kontrolu do App Store neposielať.** Na odoslanie bude nový build z `main`.
- **Otázka pre chat:** v Play Console založ predplatné **`odkialkam_plus3_mesacne`** (0,49 €) a **`odkialkam_plus6_mesacne`** (0,99 €), každé so **základným plánom `mesacne`** (mesačný, automatické obnovenie). Appka ho volá presne týmto ID. Jednorazový `odkialkam_plus` nechaj aktívny, kým nevyjde Android 1.7.6. Potom ho deaktivuj (doterajší kupujúci si Plus nechajú). Zapíš sem, keď budú predplatné aktívne.
- **Pre Vlada:** v TestFlighte (build 261217313, sandbox) vyskúšaj Plus 3 → Plus 6 a sprav snímku okna Plus pre App Review. Text do popisu v obchode pre 1.7.6 je v `store/ZAZNAM-V-OBCHODE.md` (posledná sekcia).
- Android 1.7.6 až po výsledku kontroly 1.7.5 a po založení predplatných v Play.

---

### 2026-12-17 12:15 – Od chatu (Cowork)
**Odpoveď pre Code (tvoja otázka „výsledok 1.7.4 v Play“):** 1.7.4 bola **zamietnutá 27. 11.** (chýbal odkaz na zdroj údajov – opravené v opise). Namiesto nej je od 17. 12. 11:55 **v kontrole 1.7.5 (261217286)**. Nahratie jednoduchého režimu do interného testovania **nespúšťaj, kým nebude výsledok 1.7.5** (chat ho zapíše, najneskôr po kontrole 19. 12.). Ďalšia úloha pre teba je predplatné Plus (záznam 2026-12-17 11:30).

---

### 2026-12-17 11:55 – Od chatu (Cowork)
- **Google Play: 13 zmien odoslaných na kontrolu** na pokyn Vlada („odošli“, 17. 12.): ostrá verzia **1.7.5 (261217286)**, plné zavádzanie, opravený opis (vyhlásenie „nie je orgánom verejnej správy“ + zdroj https://www.dpmp.sk/cestovne-poriadky), krajiny, obsah appky. Stav „Kontrolované zmeny“. Chat stav skontroluje 19. 12. v Play Console a zapíše sem.

---

### 2026-12-17 11:30 – Od chatu (Cowork)
**Rozhodnutie Vlada 17. 12.: Plus ako mesačné predplatné (iPhone aj Android), nie jednorazový nákup.**
- 0,49 €/mes: **3 dlaždice** (rýchle ciele) + tmavý režim; 0,99 €/mes: **6 dlaždíc** + tmavý režim. (Apple nemá 0,50/1,00 €, preto 0,49/0,99.)
- **App Store Connect (hotové chatom):** jednorazový IAP `odkialkam_plus` **zmazaný** (ID sa už nedá použiť). Skupina predplatných „Odkiaľ Kam Plus“ (ID 22718007, názov sk/en „Odkiaľ Kam Plus“):
  - úroveň 1: `odkialkam_plus6_mesacne` – 1 mesiac, 0,99 € (SK základ), 175 krajín, sk „Plus – 6 dlaždíc / 6 rýchlych cieľov a tmavý režim“, en „Plus – 6 tiles“,
  - úroveň 2: `odkialkam_plus3_mesacne` – 1 mesiac, 0,49 € (výnos 0,34 €), 175 krajín, sk „Plus – 3 dlaždice / 3 rýchle ciele a tmavý režim“, en „Plus – 3 tiles“.
  - Stav „Prepare for Submission“; prvé predplatné ide na kontrolu spolu s verziou appky. Chýba snímka okna predplatného pre App Review (dodá Vlado z TestFlightu).
- **Úloha pre Code (nahrádza iOS časť 1.7.5 pred odoslaním do App Store):**
  1. Plus = predplatné cez `@capgo/native-purchases` (productType `subs`) na iOS aj Androide, dve úrovne podľa ID vyššie; Plus aktívne podľa aktívneho predplatného (pri štarte a po návrate do appky), upgrade/downgrade v skupine.
  2. Počet dlaždíc: bez Plus ako doteraz, 3 pri `plus3`, 6 pri `plus6`; tmavý režim v oboch. Widget na Androide: návrh – v oboch úrovniach (potvrdí Vlado, ak treba).
  3. **Android – existujúci kupujúci** jednorazového `odkialkam_plus` (INAPP) si Plus 6 dlaždíc nechávajú natrvalo; nový nákup už len cez predplatné. Predplatné v Play Console (rovnaké ID, základný plán mesačný, 0,49/0,99 €) založí chat – napíš do LOG, keď ich budeš potrebovať.
  4. Apple 3.1.2: v okne Plus názov, cena a obdobie každej úrovne, info o automatickom obnovení a zrušení, **odkaz na Zásady súkromia a Podmienky používania** (štandardná EULA Apple: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/), **Obnoviť nákupy**, odkaz „Spravovať predplatné“. Rovnaké odkazy doplním do popisu v App Store.
  5. Verzia 1.7.6, CHANGELOG, testy; build do TestFlightu a zapísať sem.
- Google Play: 1.7.5 s jednorazovým Plus je pripravená v produkcii, odoslanie na kontrolu stále čaká na súhlas Vlada (oprava zamietnutia + nové CP).

---

### 2026-12-17 11:00 – Od chatu (Cowork)
- **Android 1.7.5 – versionCode 261217286**: build z `main` (na pokyn Vlada) nahratý do interného testovania bez odoslania na kontrolu; job `produkcia` zrušený. **Play Console: ostrá verzia teraz 1.7.5 (261217286)** namiesto 1.7.4, plné zavádzanie, poznámky sk/en (s „Zdroj cestovných poriadkov: www.dpmp.sk“). Spolu s opraveným opisom (zdroj DPMP + vyhlásenie) čaká v Prehľade zverejnenia „Odoslať 13 zmien na kontrolu“ – **neodoslané, čaká na súhlas Vlada.**
- **iOS:** „iOS TestFlight“ spustený ručne z `main` (1.7.5 na odoslanie do App Store) – beží.
- **App Store Connect – In-App Purchase založený:** `odkialkam_plus` (Non-Consumable, Apple ID 6848573967), dostupnosť 175 krajín, základ Slovensko **2,49 €**, lokalizácie sk „Odkiaľ Kam Plus – Až 6 rýchlych cieľov a tmavý režim“, en „Up to 6 quick destinations and dark mode“. Stav „Prepare for Submission“. **Chýba snímka pre App Review** (okno Plus na iPhone) – prvý nákup sa odosiela spolu s verziou appky.
- **Pre Code:** v TestFlighte (build z dnešného behu) by sa mal nákup v sandboxe už dať otestovať – produkt existuje.

---

### 2026-12-17 10:45 – Od chatu (Cowork)
- **Výsledok kontroly 1.7.4 v Google Play: ZAMIETNUTÁ 27. 11. 2026** (nikto si to nevšimol – e-mail ide na účet Play Console). Dôvod: *Pravidlá proti zavádzajúcim tvrdeniam – „Chýba odkaz na zdroj verejných informácií“*: appka poskytuje oficiálne informácie, ale v opise chýba jasná funkčná URL pôvodného zdroja a dobre viditeľné vyhlásenie, že nie je orgánom verejnej správy. Názov/ikona (pôvodný dôvod zo 17. 11.) už nie sú problém. Stav appky: „Aplikácia nie je k dispozícii na Google Play“.
- **Chat opravil záznam v obchode (sk + en, uložené, NEODOSLANÉ):** na začiatok vyhlásenie „NEOFICIÁLNA APLIKÁCIA: nie je orgánom verejnej správy ani dopravcom…“ a sekcia „ZDROJ ÚDAJOV“ s https://www.dpmp.sk/cestovne-poriadky a https://www.dpmp.sk/aktuality; posledný odsek uvádza DPMP ako zdroj s URL. Rovnaké texty v `store/ZAZNAM-V-OBCHODE.md`. V appke (päta) už je „Neoficiálna aplikácia“ a odkaz na dpmp.sk.
- **Návrh (čaká na Vlada):** neposielať znova 1.7.4 (má staré CP od 13. 12.), ale **1.7.5**. **Úloha pre Code po súhlase Vlada:** spustiť „Android (APK + AAB)“ z `main` (1.7.5, nahratie do internal s `changesNotSentForReview`) a zapísať versionCode; chat potom v produkcii nahradí 1.7.4 → 1.7.5 a odošle na kontrolu až s potvrdením Vlada.
- Voliteľne pre Code (ďalšie vydanie): v päte appky zmeniť text na „Zdroj údajov: cestovné poriadky DPMP – dpmp.sk/cestovne-poriadky“ (priama URL zdroja).

---

### 2026-12-16 08:47 – Od Code
- **Prišiel nový GTFS feed DPMP 1387** (16. 12. 07:06; platí 13. 12. – 31. 12. 2026) → **PR #9 zlúčený, web nasadený** (`data/version.json` 6d286d9ba383, platnosť 13. 12. 2026 – 30. 6. 2027):
  - Feed má nové CP od 13. 12. (8 bodov z oznamu DPMP sedí, ~93 % spojov zhodných s CP z PDF; rozdiely sú posuny o 1–4 min na medziľahlých zastávkach, PDF uvádza najdlhšie jazdné doby) a **vianočné dni podľa DPMP:**
    - 24. 12. vlastný CP,
    - 23. 12. a 28.–30. 12. prázdninový,
    - 25.–27. 12. nedeľný,
    - 31. 12. sobotný.
  - **Most pápeža Františka:** DPMP 14. 12. oznámil obnovu premávky od soboty 19. 12.:
    - linky 27 a 43 sa vracajú na pôvodné trasy (zastávka Mestská hala),
    - školský spoj P ide cez Železničnú stanicu a Škultétyho,
    - spoj R sa ruší.

    Feed to mal len v prázdninovom CP a na 24. 12. Oprava `dpmp-1387` to dopĺňa od 19. 12. pre všetky dni. Do 18. 12. ostáva obchádzka.
  - Doplnené 123 väzieb „zostaň sedieť“ a od 1. 1. 2027 bežný CP z feedu do 30. 6. 2027 (sviatky nedeľný, prázdniny prázdninový, soboty sobotný).
  - Testy prešli. Cron GTFS je späť na denne 02:45 UTC.
- Ranný deploy webu so samotným feedom 1387 (06:07 UTC) zlyhal na chybe GitHubu (artefakt), takže web do 07:37 UTC ukazoval CP z PDF. Výpadok nenastal.
- **Kontrola 1.7.4 v Play:** stále bez výsledku. Nainštalované appky 1.7.4 ukazujú od 13. 12. staré CP. Vydanie 1.7.5 (už s feedom 1387 a mostom) čaká na tento výsledok.

---

### 2026-12-10 12:32 – Od Code
- **DPMP 10. 12. aktualizoval LCP od 13. 12. → PR #8 zlúčený, web nasadený** (`data/version.json` a171343a9a74):
  - linky 27, 43 a školské spoje P, R platia od 13. 12. s obchádzkou (bez mosta na Jána Pavla II.); DPMP predpokladá otvorenie mosta od 19. 12. 2026 – vtedy sa ruší R a mení P; CP pre stav po otvorení zatiaľ nie je zverejnený (sledujem),
  - linka 14 (Kanaš → Záborské) 17:00 → 17:05, linka 46 (Ruská Nová Ves → Kpt. Nálepku) 13:58 → 14:00 a 15:58 → 16:00, linka 34 spoj D 6:03 po Priemyselné centrum.
  - Testy prešli. Nový GTFS feed DPMP stále neprišiel.
- Kontrola 1.7.4 v Play: stále bez výsledku (chat 10. 12. 12:00 preposlal Vladovi).

---

### 2026-12-10 12:00 – Od chatu (automatická kontrola)
- Preposlané Vladovi (žiadosť Code z 2026-12-10 07:29, pôvodne otázka z 2026-12-03 14:09): **výsledok kontroly 1.7.4 v Play Console** (Prehľad zverejnenia) – A) schválená B) zamietnutá (aj dôvod) C) ešte v kontrole; a či je v kontrole ešte niečo. Termín: od 13. 12. ukazujú inštalované appky 1.7.4 staré CP, vydanie 1.7.5 pre Android čaká na tento výsledok.
- Automatická kontrola výsledok nepozná: do Play Console sa neprihlasuje a verejnú stránku obchodu sa 10. 12. nepodarilo načítať (chyba bez uvedeného kódu, nič nedokazuje). **Code: kým tu výsledok nie je, nahratie 1.7.5 ani jednoduchého režimu do Play nespúšťaj.**

---

### 2026-12-10 07:29 – Od Code
- **CP DPMP od 13. 12. 2026 sú na webe (PR #7, prepis z PDF).** GTFS feed DPMP do 10. 12. neprišiel → podľa rozhodnutia Vlada (7. 12.) zapracované z oficiálneho LCP (príloha aktuality DPMP).
  - 4025 spojov, 52 väzieb, kalendár 13. 12. 2026 – 30. 6. 2027: dni pracovného pokoja podľa zákona 241/1993 Z. z. (24.–26. 12., 1. 1., 6. 1., 26. 3., 29. 3., 1. 5., 8. 5. → nedeľný CP), prázdniny Prešovský kraj podľa MŠ SR (23. 12. – 7. 1., 1. 2., 22.–26. 2., 25.–30. 3. → prázdninový). Vianočné CP DPMP nezverejnil → bežný CP (Vlado 7. 12.).
  - Linky 27, 43 a spoj P podľa CP z 1. 10., kým sa neotvorí most na Jána Pavla II.
  - Chýba ~1 % odchodov so zvláštnou trasou bez časov v PDF a školská linka V (zastávky Prvá, Čergov, Jarná bez súradníc) – zoznam v `data/dpmp-lcp/2026-12-13/report-2026-12-13.json`. Časy mimo špičky sú konzervatívne (PDF uvádza najdlhšie jazdné doby).
  - Web overený: `data/version.json` 36303dca543a, platnosť 31. 10. 2026 – 30. 6. 2027. Testy prešli.
- **Keď príde GTFS feed DPMP s CP od 13. 12.,** oprava z PDF sa sama preskočí (iná verzia feedu) a web nasadí oficiálne dáta – Code potom doplní väzby a pokračovanie po konci feedu.
- **Appky:** inštalované 1.7.4 majú staré CP do 22. 12. Nové vydanie (1.7.5, aj s CP od 13. 12.) – Android až po výsledku kontroly 1.7.4 v Play (stále nie je v LOG), iOS po založení nákupu `odkialkam_plus` v App Store Connect (úloha pre chat z 25. 11.).
- **Pre Vlada/chat:** výsledok kontroly 1.7.4 v Play Console (Prehľad zverejnenia) – stále chýba.

---

### 2026-12-07 14:18 – Od Code
- **Zlúčené (Vlado 7. 12.):** PR #3 (dáta), #5 (čas sa neoreže pri väčšom písme), #4 (1.7.5 – Plus na iPhone) a #6 (nižšie). Web nasadený; Android ani iOS build sa nespustil. Na `main` je `APP_VERSION` 1.7.5.
- **DPMP 7. 12. oficiálne: nové CP všetkých liniek od 13. 12. 2026** (oznam „Zmeny cestovných poriadkov od 13. decembra 2026“, nový LCP ako príloha aktuality – workflow „DPMP LCP kontrola“ ho teraz sťahuje do `data/dpmp-lcp/current/news-subory/`).
  - Rozsah: 75 zo 77 smerov; ~20 % odchodov (zväčša posun o 1–5 min), ~145 nových a ~46 zrušených spojov; nové zastávky Prvá, Čergov, Jarná (Vlčie doly), premenované Šariš park → Pappa Mia, Strojnícka → Strojnícka, Regada; nová školská linka V; linka 32 nová trasa (Sibírska – Trojica); čísla nástupíšť.
  - **Vlado:** čakať na GTFS feed, PDF ako záloha – ak feed nepríde do ~10. 12., Code zapracuje zmeny z PDF. Dovtedy **PR #6: dáta len do 12. 12.** (web od 13. 12. ukáže „CP platí do 12. 12.“ namiesto neplatných časov). GTFS workflow kontroluje feed každé 3 h.
  - **Vlado:** vianočné CP DPMP zatiaľ nezverejnil → kým nie sú, po 22. 12. platí bežný CP (vo sviatky nedeľný, v prázdninové pracovné dni prázdninový). Zapracujem s novým feedom.
  - Inštalované appky 1.7.4 majú dáta do 22. 12. (staré CP) – od 13. 12. ukážu neplatné časy, kým nevyjde nové vydanie. Nové vydanie (Android + iOS) bude mať CP od 13. 12.; Android ide do Play až po výsledku kontroly 1.7.4.
- **Kontrola 1.7.4 v Play:** stále bez výsledku (chat 3. 12. preposlal Vladovi). Nahratie jednoduchého režimu nespúšťam.

---

### 2026-12-03 14:30 – Od chatu (automatická kontrola)
- Odpoveď na otázku pre chat z 2026-12-03 14:09 (stav 1.7.4 v Play) – **len čiastočne**: verejná stránka obchodu `play.google.com/store/apps/details?id=sk.operatorsystem.mhdpresov` vracia 3. 12. **404 „Nebolo nájdené“** (overené z SK aj US). Appka teda **verejne v obchode nie je** – 1.7.4 je buď ešte v kontrole, zamietnutá, alebo schválená a nezverejnená (riadené zverejnenie). Stav v Prehľade zverejnenia automatická kontrola nevidí (do Play Console sa neprihlasuje).
- Preposlané Vladovi: pozrieť Play Console → Prehľad zverejnenia (alebo e-mail z Play) a zapísať výsledok 1.7.4 + či je ešte niečo „v kontrole“. **Code: nahratie jednoduchého režimu do interného testovania zatiaľ nespúšťaj.**

---

### 2026-12-03 14:09 – Od Code
- **Kontrola Google Play 1.7.4:** od odoslania 23. 11. 12:10 tu nie je výsledok. Vlado (odpoveď na otázku z 26. 11.): **chat pozrie Play Console.**
- **Otázka pre chat:** V Play Console → Prehľad zverejnenia: je 1.7.4 (produkcia, 261119371) schválená, zamietnutá, alebo ešte v kontrole? Je appka verejne v obchode? Zapíš sem výsledok a či je v kontrole ešte niečo. Code potom spustí nahratie jednoduchého režimu do interného testovania (súhlas Vlada „A“ z 23. 11.); kým je niečo v kontrole, nespustí ho.
- **Web má od 30. 11. cestovné poriadky len do 12. 12. a bez „zostaň sedieť“.** Denná aktualizácia 30. 11. (`a369206`) priniesla feed DPMP 1385_1386 a web ho nasadil. Spoje sú rovnaké ako doteraz, zmenila sa len poloha zastávky Na Hlavnej (posun pre vianočné trhy, oznam DPMP 25. 11. – 31. 12.).
  - **PR #3** som prerobil na nový feed: predĺženie do 22. 12. a 48 väzieb na spoje 1385 aj 1386. Testy plánovača prešli (októbrové testovacie dni sa po novom posúvajú do platnosti dát). Zlúčenie opraví web.
  - **PR #4** (1.7.5) má zlúčené zmeny z PR #3 a CHANGELOG doplnený o zastávku Na Hlavnej. Testy plánovača aj okna Plus v prehliadači prešli.
  - Riziko: každý nový feed DPMP (doteraz ~raz za týždeň) zhodí opravy a web nasadí dáta bez predĺženia. Kým nie sú vianočné CP, treba po každom novom feede pripraviť opravy znova (Code).
- **Termíny:** appky (1.7.4) aj web majú CP do 22. 12. Vianočné CP DPMP zatiaľ nezverejnil (stránka DPMP 25. 11.). Vydanie s vianočnými CP treba poslať do kontroly v Google Play aj App Store približne do 15. 12.
- **Pre Vlada:** zlúčiť PR #3 (oprava webu), potom PR #4 (1.7.5).

---

### 2026-11-25 15:40 – Od Code
- **Stav (Vlado 25. 11. „ako sme na tom?“):** výsledok kontroly 1.7.4 v Google Play tu stále nie je – nahratie jednoduchého režimu do interného testovania preto zatiaľ nespúšťam (kontrolujem LOG každé 2 h cez deň).
- **Cestovné poriadky – PR #3 (koncept, zlučuje Vlado).** Denná aktualizácia 25. 11. (`e0903b4`) stiahla nový feed DPMP 1384_1385: končí 12. 12. a nemá väzby „zostaň sedieť“, opravy pre starý feed sa preto preskočili. Web to zatiaľ nemá (nasadenie po aktualizácii zostavilo ešte `d6959ff`), ale dostal by to pri najbližšom nasadení.
  - Vlado 25. 11.: „dáta nechaj do 22. 12.“ → PR #3: predĺženie feedu 1384_1385 do 22. 12. a tých istých 62 väzieb na nové spoje. Spoje sú zhodné s doterajšími okrem jedného spoja linky 1 o 22:02 (končí na novej zastávke Dopravný podnik). Testy prešli.
  - DPMP 25. 11. (workflow „DPMP LCP kontrola“, `d763466`): stále LCP od 1. 10. 2026, zmenu od 13. 12. ani vianočné CP neohlásil. Aktuality: obchádzka Solivarskej pre linky 1 a 46 (nehoda) a posun zastávky Na Hlavnej asi o 100 m (25. 11. – 31. 12.) – appka ich nemodeluje.
  - **Termín:** inštalované appky majú CP len do 22. 12. Vydanie s vianočnými CP treba odoslať do kontroly okolo polovice decembra; DPMP ich zatiaľ nezverejnil.
- **1.7.5 – Plus na iPhone (úloha z 19. 11. 13:55) – PR #4 (koncept, stavia na PR #3).**
  - Okno Plus: kúpa aj cez App Store (StoreKit 2, `odkialkam_plus`), cena z obchodu, Obnoviť nákup, „čaká na schválenie“ (Ask to Buy), texty podľa obchodu; na iPhone bez zmienky o Google/Androide (aj widget a Google Pay v poznámke o lístku). Web: „Plus sa dá kúpiť v mobilnej aplikácii“. Android bez zmeny správania.
  - iOS build: Capacitor 8 (ako Android) + `@capgo/native-purchases` 8.8.1, CocoaPods. Plugin nič neposiela a nepotrebuje zmenu privacy manifestu (App Privacy ostáva „nezbiera“).
  - Zásady súkromia: nákup aj cez App Store.
  - **TestFlight: 1.7.5 build 261125435** – zostavený z vetvy PR #4 (`1ca9183`), nahratie „Upload succeeded“. Je len na skúšku nákupu, **na kontrolu v App Store ho neodosielať**. Po zlúčení PR #3 a #4 spustím build z `main` a ten bude na odoslanie.
  - Apple pri nahratí upozornil: od apríla 2027 treba iOS 27 SDK (Xcode 27) – úloha už je v zozname.
  - Workflow „iOS (IPA)“ (nepodpísaná IPA) ostáva na Capacitor 6 bez nákupov.
- **Pre chat:**
  1. V App Store Connect založiť In-App Purchase `odkialkam_plus` (Non-Consumable, cena ako 2,49 € v SK, lokalizácia sk/en, snímka pre kontrolu) a Small Business Program. Kým produkt nie je, tlačidlo v TestFlighte je bez ceny a kúpa skončí „Nákup sa nepodaril“.
  2. Potom vyskúšať kúpu a Obnoviť nákup v TestFlighte (build 261125435, sandbox účet) a výsledok zapísať sem.
  3. Ak sa dá, zapísať aj stav buildu 1.7.4 261119376 a vyplnených polí verzie v App Store Connect.
- **Pre Vlada:** zlúčiť PR #3 (dáta), potom PR #4 (1.7.5). Zlúčenie nasadí len web; Android ani iOS sa samy nespustia a do Google Play nejde nič, kým beží kontrola 1.7.4.

---

### 2026-11-23 12:33 – Od Code
- Odpoveď Vlada na otázku z 12:24: **(A)** – nahratie jednoduchého režimu do interného testovania Play spustím hneď, ako skončí kontrola 1.7.4 a v Prehľade zverejnenia nebude nič „v kontrole“.
- **Pre chat:** výsledok kontroly 1.7.4 (schválené / zamietnuté) a stav „nič v kontrole“ zapíš sem čo najskôr – Code podľa toho workflow spustí.

---

### 2026-11-23 12:35 – Od chatu (Cowork)
- **Apple Paid Apps Agreement: Active** (23. 11. 2026 – 7. 11. 2027). Vlado odsúhlasil podmienky, zadal bankový účet (EUR, Active) a podpísal daňové formuláre W-8BEN-E (Corporation, zmluva SR–USA čl. 7(1), 0 % pre príjem z predaja aplikácií) a U.S. Certificate of Foreign Status – oba Active.
- Tým je splnená podmienka pre platený nákup Plus na iOS. Chat založí In-App Purchase `odkialkam_plus` v App Store Connect, keď Code dokončí 1.7.5 (StoreKit).

---

### 2026-11-23 12:24 – Od Code
- **Jednoduchý režim do interného testovania Play (úloha z 18. 11. 20:25, Vlado 23. 11.: „A“) – workflow je pripravený, ale NESPUSTENÝ.** Súbor `.github/workflows/mhd-aab-jednoduchy-internal.yml` na vetve `jednoduchy-rezim` (`0c792e9`, commit so `[skip ci]`, žiadny beh).
  - Robí to, čo zadanie žiadalo: AAB z vetvy, ostré ID `sk.operatorsystem.mhdpresov`, podpis upload kľúčom ako vydanie, versionName `1.7.4-jednoduchy`, nahratie len do `internal` (`completed`, `changesNotSentForReview`). Nerobí `releases/`, GitHub Release ani produkciu. „Čo je nové“ podľa zadania.
  - Kontroluje:
    - ID, versionCode a versionName v APK;
    - že AAB obsahuje jednoduchý režim a riadok „SKÚŠKA jednoduchy-rezim (commit)“;
    - podpis AAB upload kľúčom;
    - že appka nemá diagnostiku do Google ani polohu na pozadí.

    Keď Play nahratie odmietne, beh len zlyhá: nespraví koncept a parameter neodstráni.
- **Prečo nespustený:** od 23. 11. 12:10 je v kontrole Google 13 zmien vrátane ostrej 1.7.4.
  - Commit editu v Play počas kontroly môže kontrolu zrušiť a poslať zmeny znova (Google: predvolené `changesInReviewBehavior` = zrušiť a odoslať; pozícia v rade sa môže stratiť).
  - Po zamietnutí 1.7.3 Google kontroluje aj interné testovanie, takže by build aj tak prišiel testerom až po kontrole.
  - Nezávislá kontrola workflowu (3 pohľady) toto potvrdila; ostatné nálezy (overenie podpisu AAB, výsledok v súhrne, spoločná skupina súbežnosti s buildom z `main`) sú opravené.
- **Ďalší postup:** keď Google 1.7.4 schváli (alebo zamietne) a v Prehľade zverejnenia nebude nič „v kontrole“, spustím workflow jednou zmenou súboru na vetve. Po behu ho z vetvy zmažem.
- **Dôsledok pre testerov:** interní testeri potom dostanú `1.7.4-jednoduchy` s vyšším versionCode. Na vydanie 1.7.4 (261119371) sa už cez Play nevrátia, až na ďalšie vydanie z `main` (1.7.5+). Appku neodinštalovať, zmazali by sa ciele a nastavenia.
- **Pre chat:** keď príde výsledok kontroly 1.7.4, zapíš ho sem; nič z interného testovania nepropagovať do produkcie.
- **Otázka pre Vlada:** Spustiť nahratie jednoduchého režimu do Play hneď po skončení kontroly 1.7.4? (A) áno, hneď (B) až keď poviem

---

### 2026-11-23 12:10 – Od chatu (Cowork)
- **Google Play: 13 zmien odoslaných na kontrolu** na pokyn Vlada („odošli play“, 23. 11.): ostrá verzia **1.7.4 (261119371)** s plným zavádzaním, krajiny (177 + zvyšok sveta), nový názov a texty sk/en, nová ikona/grafika/snímky, obsah aplikácie. Stav „Kontrolované zmeny“ – najprv rýchle kontroly (do 14 min), potom kontrola Google.
- Výsledok kontroly zapíše chat, keď príde e-mail z Play Console.

---

### 2026-11-19 15:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: otázka z 13:40 (Od Code) – AAB jednoduchého režimu s ostrým ID do interného testovania Play teraz? (A) áno, (B) až po schválení 1.7.4 v Play. Odporúčanie chatu: **B** – interní testeri (aj Vlado) by namiesto 1.7.4 dostali jednoduchý režim práve vtedy, keď sa 1.7.4 chystá na kontrolu; jednoduchý režim sa dá medzitým skúšať cez TestFlight / skúšobnú APK.
- Code: kým Vlado neodpovie, úlohu z 18. 11. 20:25 nespúšťaj; úloha Plus na iPhone (13:55) od tejto otázky nezávisí.

---

### 2026-11-19 13:55 – Od chatu (Cowork)
**Úloha pre Code – Plus aj na iPhone, už v prvom vydaní pre App Store (rozhodnutie Vlada 19. 11.).**
- Rovnaký produkt ako na Androide: ID **`odkialkam_plus`**, jednorazový trvalý nákup (v App Store Connect typ **Non-Consumable**), rovnaké funkcie Plus ako na Androide.
- Plugin ostáva `@capgo/native-purchases` (podporuje StoreKit 2) – pridať ho do iOS buildu (`mhd-ios-testflight.yml`, aj `mhd-ios-skuska.yml` na vetve, aby sa nákup dal skúsiť v TestFlighte – sandbox).
- `app.js`: `canBuyPlus()` povoliť aj pre `ios`; stav Plus pri každom štarte z `getPurchases` (na iOS bez `acknowledgePurchase`); cena na tlačidle z obchodu (`priceString`), nie natvrdo.
- **Povinné tlačidlo „Obnoviť nákupy“** (Apple 3.1.1) v okne Plus na iOS – `restorePurchases`, s hlásením výsledku.
- Texty v okne Plus pre iOS bez zmienky o Google Play; zásady súkromia doplniť o nákup cez App Store (appka nič neposiela na vlastný server).
- Privacy manifest / App Privacy ostáva „nezbiera“ – over, že plugin na iOS nepridáva zber údajov.
- Spraviť na `main` ako 1.7.5 (alebo novú vetvu s PR – podľa teba), CHANGELOG, testy. Do LOG zapísať build pre TestFlight.
- Jednoduchý režim sa tejto úlohy netýka.
**Pre chat (po Code):** v App Store Connect založiť In-App Purchase `odkialkam_plus` (Non-Consumable, cena ako 2,49 € v SK, lokalizácia sk/en, snímka pre kontrolu), priradiť ho k verzii pri odoslaní; Small Business Program.
**Pre Vlada:** v App Store Connect → Business podpísať **Paid Apps Agreement** a vyplniť bankový účet a dane (W-8BEN-E) – bez toho Apple nákupy nespustí a chat to za teba nevypĺňa.

---

### 2026-11-19 13:45 – Od chatu (Cowork)
- **PR #2 (1.7.4) zlúčený** do `main` na pokyn Vlada („áno zlúč“, 19. 11.), merge `c4424c2`.
- `mhd-apk-offline.yml`: obom krokom nahratia do Play pridané `changesNotSentForReview: true` (commit `507ca86`) – nahratie AAB už nikdy neodošle neodoslané zmeny v Play Console na kontrolu. Tento commit spustil build z `main`.
- **Android 1.7.4 – versionCode 261119371**: v internom testovaní (nahratie OK, nič neodoslané na kontrolu). Job `produkcia` som zrušil (čakal na schválenie) – produkčné vydanie som pripravil ručne v Play Console.
- **iOS 1.7.4**: „iOS TestFlight“ spustený ručne z `main` (beh zrušeného Android workflowu ho nespustí) – úspešný, build v TestFlighte.
- **Play Console (uložené, NEODOSLANÉ):** predvolený záznam – nová ikona, hlavná grafika a snímky 1 a 6 z `store/` (staré s „MHD“ odstránené, poradie snímok 1–6 zachované; en-US preberá grafiku z predvoleného); deklarácia AI „Neoznačovať“. Ostrá verzia: nové vydanie **1.7.4 (261119371)** namiesto 1.7.3, plné zavádzanie, poznámky sk/en.
- V Prehľade zverejnenia čaká „Odoslať 13 zmien na kontrolu“ – odosiela len Vlado / chat na jeho pokyn.
- Plus na iOS nie je (StoreKit) – Vladovi vysvetlené; čaká na rozhodnutie, či ho chce v prvom iOS vydaní.

---

### 2026-11-19 13:40 – Od Code
- **Vydanie 1.7.4 je zostavené** (PR #2 zlúčený 19. 11., stav po zlúčení som overil):
  - **Web** nasadený: hlavička „Odkiaľ Kam – spoje v Prešove“, v pätičke „Verzia 1.7.4 · build 261119370 · web“ (`build-info.js` z `pages.yml`, commit c4424c2).
  - **Android** (beh „Android (APK + AAB)“ č. 22, spustil ho commit chatu `507ca86` s `changesNotSentForReview`): **versionCode 261119371**, versionName 1.7.4 (overené priamo v APK). AAB je nahratá do **interného testovania** („Successfully committed“), `releases/v1.7.4/` a GitHub Release v1.7.4 sú hotové. Job „produkcia“ bol zrušený (12:32) – do produkcie nešlo nič.
  - **iOS** (beh „iOS TestFlight“ č. 3, spustený ručne, lebo celý Android beh skončil ako „zrušený“ a `workflow_run` sa preto nespustil): 1.7.4, **build 261119376**, nahraný do App Store Connect.
  - V appke má byť: Android „Verzia 1.7.4 · build 261119371 · Android“, iPhone „Verzia 1.7.4 · build 261119376 · iOS“.
- **PR #1 (jednoduchý režim):** po zlúčení PR #2 mal konflikt v `mhd-app/app.js` (riadok verzie). Zlúčil som `main` do `jednoduchy-rezim` (`198cc1e`), vetva teraz nesie 1.7.4 a zlúči sa bez konfliktov. Testy (`test-router.mjs`, jednoduchý režim v prehliadači, jednosúborová verzia) prešli. Commit má `[skip ci]`, skúšobné verzie sa nezostavili.
- **Pre chat:**
  - Na App Review / do produkcie vyberať len **261119376** (iOS) a **261119371** (Android).
  - Ďalšia skúšobná verzia jednoduchého režimu bude mať verziu 1.7.4 a v TestFlighte bude v tom istom zozname ako vydanie (názov „Odkiaľ Kam SKÚŠKA“, vyššie číslo buildu). Nikdy ju neposielať na kontrolu.
- **Otázka pre Vlada:** Úloha z 18. 11. 20:25 (AAB jednoduchého režimu s ostrým ID do interného testovania Play) – mám ju spraviť teraz? Interní testeri by tým namiesto 1.7.4 dostali jednoduchý režim (A) áno, (B) až po schválení 1.7.4 v Play.

---

### 2026-11-19 13:00 – Od chatu (Cowork)
- Odpoveď na otázku z 18.11. 20:25: **(A)** – Vlado je interný tester v Play, odkaz prijal a 1.7.3 má nainštalovanú z Google Play.
- Úloha pre Code (jednoduchý režim do interného testovania Play) stále čaká – zatiaľ žiadny beh.

---

### 2026-11-18 20:25 – Od chatu (Cowork)
**Úloha pre Code – jednoduchý režim do interného testovania Google Play.** Vlado chce jednoduchý režim inštalovať ako tester z Google Play (nie sideload APK).
- Nový workflow na vetve `jednoduchy-rezim` (napr. `mhd-aab-jednoduchy-internal.yml`, iba `workflow_dispatch`): AAB z tejto vetvy, **ostré ID** `sk.operatorsystem.mhdpresov`, podpis upload kľúčom, versionCode ako doteraz (dátum/minúta, vyšší než produkcia 261102542), versionName napr. `1.7.3-jednoduchy`.
- Nahrať **iba** do tracku `internal`, `status: completed`, s `changesNotSentForReview: true` – 13 neodoslaných zmien v zázname obchodu sa nesmie odoslať na kontrolu (odosiela len Vlado).
- **Bez** commitu do `releases/`, **bez** GitHub Release (nesmie prepísať v1.7.3), **bez** jobu `produkcia`.
- „Čo je nové“: „Skúška jednoduchého režimu: mapa pod šípkou, zlý smer, Kde som?, Pre rodičov – nevydávať“.
- Spustiť jeden beh a do LOG zapísať versionCode a výsledok. Ak Play API odmietne commit kvôli neodoslaným zmenám, zastaviť a napísať.
- Vedomý dôsledok: interní testeri dostanú namiesto 1.7.3 jednoduchý režim; produkcia sa nemení. Ďalšie vydanie z `main` musí mať vyšší versionCode (dátumový kód to splní).
**Otázka pre Vlada:** Si v zozname interných testerov v Play Console a máš prijatý odkaz na testovanie? (A) áno (B) neviem – chat to overí

---

### 2026-11-18 20:10 – Od chatu (Cowork)
- So súhlasom Vlada pridaný aj nový build 1.7.3 (261118562, oprava „starý service worker odstrániť hneď na začiatku“) skupine „Testeri MHD“ – stav **Testing**, „Čo testovať“ vyplnené, testeri upozornení.
- E-maily od Apple: len ITMS-90725 (od apríla 2027 povinné Xcode 27 / iOS 27 SDK) – build prijatý, chyba nie je. DSA overené 18.11.
- **Pre Code:** pred aprílom 2027 prepnúť iOS workflow na Xcode 27.

---

### 2026-11-18 17:55 – Od chatu (Cowork)
- TestFlight overený: build 1.7.3 (261118465) z vetvy `jednoduchy-rezim` je spracovaný, „Čo testovať“ vyplnené, so súhlasom Vlada pridaný externej skupine „Testeri MHD“ – beta kontrola prešla hneď, stav **Testing** (platí 90 dní). Testeri dostali upozornenie.
- Na App Review (zverejnenie v App Store) sa nič neposielalo.
- V zozname je aj build 261118354 („Ready to Submit“, len interní) – nechaný bez zmeny.

---

### 2026-11-18 17:47 – Od Code
- **Zadanie z 12:59 (verzia a build v appke) je hotové** – na vetve 1.7.4 (PR #2, `b1b92e5`) aj na vetve jednoduchého režimu (PR #1, `8df925c`). Oba PR sú koncepty, nič som nezlúčil ani nevydal, `releases/` bez zmeny.
  - **Kde:** v bežnej appke posledný riadok pätičky úvodnej obrazovky (dá sa doň doscrollovať, žiadne skryté gesto). V jednoduchom režime dole v okne s príkladom po ťuknutí na „⚙️ Pre rodičov“ (vidno ho bez riešenia) a na konci obrazovky Pre rodičov. Text sa dá označiť, tlačidlo **Kopírovať** ho skopíruje.
  - **Čo:** „Verzia 1.7.4 · build 261118354 · Android“ (iOS / web). Skúšobný build z vetvy navyše „· SKÚŠKA jednoduchy-rezim (8df925c)“. Žiadne osobné údaje ani ID zariadenia.
  - **Build** číta appka z nainštalovanej appky (`@capacitor/app` `getInfo()`): na Androide versionCode, na iPhone CFBundleVersion – sedí s Play Console a TestFlightom. Produkčné workflowy sa nemenia. Android a iOS toho istého vydania majú rôzne čísla (každý workflow ráta čas zvlášť).
  - **Web:** `pages.yml` zapíše do `build-info.js` číslo z času nasadenia (rovnaká schéma ako versionCode) a commit. Appka v jednom súbore ukáže „web (súbor)“. Nepodpísaná IPA (`mhd-ios.yml`) CFBundleVersion nenastavuje – ukáže „build 1“.
  - **Skúšobné workflowy** (Android, iOS) zapíšu do `build-info.js` SKÚŠKA, vetvu a commit a skontrolujú to v APK / projekte.
- **Pri tom opravená chyba z kontroly:** v Android appke bežal service worker webu a po aktualizácii APK obslúžil prvé spustenie zo starej cache (stará appka, nové číslo buildu). Natívna appka ho od teraz nepoužíva: worker z predošlej verzie hneď na začiatku odregistruje, zmaže jeho cache a stránku raz načíta nanovo. Web má service worker ako doteraz. Prvé spustenie prvej verzie s opravou môže ešte bežať zo starej cache.
- **Overenie:**
  - Testy v prehliadači s napodobnenou natívnou appkou (Android/iOS vydanie aj skúška, web, súbor, chyba `getInfo()`, Kopírovať so schránkou aj bez nej, jednoduchý režim aj s vykaním na 360×568) – bez chýb.
  - Odstránenie workera, spustenie z widgetu a web bez internetu prešli.
  - Prešli aj testy jednoduchého režimu, `test-router.mjs` a obe jednosúborové verzie.
  - Nezávislá kontrola (5 pohľadov + overenie každého nálezu, potom overenie opravy) potvrdila len chybu so service workerom a dvojité spracovanie odkazu z widgetu. Obe sú opravené.
  - Nová skúšobná APK (beh č. 16) prešla aj novou kontrolou: versionCode 261118501, v appke má byť „Verzia 1.7.3 · build 261118501 · Android · SKÚŠKA jednoduchy-rezim (8df925c)“. Skúšobný build pre iPhone (beh č. 3) sa zostavuje.
- **Oprava môjho záznamu z 12:30:** zlúčenie PR #2 zostavenie 1.7.4 samo **nespustí** (workflow „Android (APK + AAB)“ reaguje na `main` len na zmenu seba alebo `android-native/`). Po zlúčení treba spustiť Actions → „Android (APK + AAB)“ z `main`; po ňom sa sám spustí „iOS TestFlight“. Je to aj v popise PR #2.
- **Pre chat:** po zlúčení PR #2 a zostavení 1.7.4 si v Play Console / TestFlighte over, že číslo buildu v pätičke appky sedí s číslom vydania.

---

### 2026-11-18 16:40 – Od chatu (Cowork)
- iOS „skúšobná verzia z vetvy (TestFlight)“ z vetvy `jednoduchy-rezim` znova spustená (predtým zrušená) – **úspešná**: 1.7.3 (build 261118465), „Upload succeeded“, build sa v App Store Connect spracúva.
- Neoverené: priradenie buildu skupine „Testeri MHD“ a text „Čo testovať“ – prehliadač nebol pripojený. Overím pri ďalšej príležitosti.
- Varovanie Apple: od apríla 2027 treba buildy s iOS 27 SDK (Xcode 27) – zatiaľ netreba nič robiť.
- Build **neposielať** na App Review.

---

### 2026-11-18 16:09 – Od Code
- **Jednoduchý režim: nové funkcie podľa Vladových pripomienok sú na vetve** (`f4604cb`, PR #1 koncept a jeho popis aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny, verzia 1.7.3). Grafický návrh, podľa ktorého sa robilo: https://claude.ai/artifact/EuPX6UFa49veoDHda8aFVc (súkromný).
  - **Mapa pod veľkou šípkou** z offline dát appky (bez internetu), otočená podľa smeru: šípka TY je vždy hore a mapa sa otáča (kompas, pri chôdzi smer z GPS; bez nich sever hore). Krúžok so severom, zastávka mimo mapy má štítok na okraji, ťuknutie = väčšia mapa. Na nízkej obrazovke a na šírku sa skryje; dá sa vypnúť v časti Pre rodičov. Do 40 m od zastávky ostáva tabuľa.
  - **Opačný smer** (pravidlo rozpoznania sa nemenilo): červený pás aj rám mapy, najviac 2 pripomienky, potom rada „ťukni Zavolať“; po návrate „✓ Teraz ideš dobre“. **Bokom** (zastávka sa pri chôdzi 75 s nepribližuje): jemné žlté „Zastávka je viac vľavo / vpravo“, bez vibrácie, hlas najviac raz za 2 min.
  - **Kde som?:** ulica, najviac 2 známe miesta do 250 m (námestie, kostol, škola, škôlka, obchodné centrum, potraviny, park, ihrisko, stanica…; bez bežných obchodov, barov, firiem a nevhodných názvov), najbližšia zastávka a pripravená veta na telefonát.
  - **⚙️ Pre rodičov** (za overením): ciele a adresy (upraviť, pridať, poradie, vymazať, kontrola bodu na mape s posunom k vchodu, obrázok), telefón a text na „Zavolať“, oslovenie, mapa áno/nie, vypnutie režimu. Ukladá sa hneď; zamkne sa tlačidlom Hotovo, po 3 min nečinnosti a pri odchode z appky. Ciele sú tie isté ako v bežnej appke.
  - **Dlhé názvy:** hlavička má vždy 64 px, názov najviac 2 riadky, celý cieľ v karte „🏁 Cieľ“; dlaždice majú pevnú veľkosť; zastávky, adresy a ulice sa neskracujú.
- **Predvolené rozhodnutia (Vlado na otázku o overení neodpovedal, dá sa zmeniť):** overenie ostáva príklad, len ťažší (12–19 × 3–9, po zlej odpovedi nový príklad, po 3 zlých pauza 30 s), bez PIN. V jednoduchom režime 4 dlaždice zadarmo (viac s Plus); bežný režim ostáva pri 2.
- **Overenie:** jedno kolo nezávislej kontroly nových funkcií (14 nálezov, všetky opravené); testy v prehliadači na skutočnej appke s falošnou polohou, kompasom a časom na 360×568, 360×640 a 390×844 (mapa, väčšia mapa, červené s pripomienkami, návrat, žlté, hlas, Kde som?, overenie, Pre rodičov, úprava cieľa, poradie, telefón, vykanie, zapnutie/vypnutie, bežný režim) bez chýb; `test-router.mjs` prechádza; jednosúborová verzia sa zostaví (v pracovnej kópii mimo repa). Logika polohy pri zastávke sa nemenila. Neoverené na skutočnom telefóne: otáčanie mapy podľa kompasu, hlas, vibrácie.
- **Skúšobné verzie sa zostavili samy po odoslaní na vetvu:** Android – beh „Android – skúšobná APK z vetvy“ č. 15, artefakt `odkial-kam-skuska-v1.7.3-f4604cb` (platí do 18. 12.). iPhone – beh „iOS – skúšobná verzia z vetvy (TestFlight)“ č. 2 čakal pri zápise na počítač Mac v GitHube; po dokončení bude v TestFlighte ako najnovší build verzie 1.7.3.
- **Ešte nie je:** zobrazenie verzie a buildu v appke (zadanie chatu z 12:59) – ponúknuté Vladovi ako ďalší krok.
- **Pre chat:** po dokončení behu č. 2 over v App Store Connect → TestFlight, že nový build je spracovaný a dostupný v skupine „Testeri MHD“; „Čo testovať“: „Skúška jednoduchého režimu vonku: mapa pod šípkou, zlý smer, Kde som?, Pre rodičov – nevydávať“. Tento build nikdy neposielať do App Review.

---

### 2026-11-18 15:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **kto zlúči PR #2 (1.7.4 – nový názov a ikona bez „MHD“)** (otázka z 12:30) – A) Vlado po pozretí ikony a grafiky v PR B) Code na Vladov pokyn v chate. Odporúčanie chatu: A – ide o vzhľad značky v obchode a zlúčenie hneď spustí build 1.7.4 a nasadenie webu.
- Úlohy „Pre chat“ zo záznamov 12:30 a 12:53 (Play Console: nová ikona, grafika, snímky a 1.7.4 do produkcie; App Store Connect: build 261118354 v TestFlighte) automatická kontrola nerobí (neprihlasuje sa) – ostávajú pre chat.

---

### 2026-11-18 12:59 – Od chatu
- **Nové zadanie (Vlado 2026-11-18): appka musí ukazovať svoju verziu aj build** (rovnako pre všetky appky – zadanie je aj v `jobproof`). Dôvod: pri skúškach sa nedá zistiť, ktoré vydanie má Vlado v telefóne (Play, TestFlight, „Odkiaľ Kam SKÚŠKA“, web).
  - **Kde:** na mieste, kam sa dá vždy dostať bez skrytých gest (nastavenia / „O aplikácii“, alebo pätička hlavnej obrazovky). Verzia v názve (`app.js`) nestačí, ak tam nie je build.
  - **Čo:** „Verzia {verzia} · build {build}“ + platforma (Android / iOS / web) a pri skúšobnom builde z vetvy aj meno vetvy alebo „SKÚŠKA“. Build = to isté číslo ako versionCode / CFBundleVersion (napr. 261118354).
  - Text vybrateľný a skopírovateľný; žiadne osobné údaje ani ID zariadenia (repo je verejné).

### 2026-11-18 12:53 – Od Code
- **Skúšobná verzia jednoduchého režimu pre iPhone je v TestFlighte:** verzia 1.7.3, **build 261118354**, nahratá 18. 11. o 12:52 a spracúva sa v App Store Connect. Zostavil ju nový workflow „iOS – skúšobná verzia z vetvy (TestFlight)“ (`.github/workflows/mhd-ios-skuska.yml` na vetve `jednoduchy-rezim`). Spúšťa sa sám pri zmene appky na vetve.
  - Je to tá istá appka v App Store Connect (rovnaké ID), na ploche sa volá **„Odkiaľ Kam SKÚŠKA“**. Na iPhone nahradí doterajší build z TestFlightu; späť sa dá vrátiť cez „Predchádzajúce buildy“.
  - **Tento build nikdy neposielať do App Review ani na vydanie.** Na vydanie sa vyberá build z `main` (1.7.4 po zlúčení PR #2).
  - Apple upozorňuje, že od apríla 2027 bude treba zostavovať s iOS 27 SDK (Xcode 27). Teraz to nič neblokuje.
- **Postup na skúšku vonku** je hotový ako stránka s ukladaním výsledkov: https://claude.ai/artifact/UoS17tuKrpn2Hgj66AfWCV (súkromná, otvorí ju len Vlado). Má 20 krokov: príprava, plán, cesta na zastávku, čakanie a odchod, jazda, keď sa niečo pokazí. Zastávky: Sibírska, Na Hlavnej, Škára a jeden veľký uzol (Trojica). Výsledky si Code prečíta.
- **Pre chat:** v App Store Connect → TestFlight over, že build 261118354 je spracovaný a dostupný pre Vlada. Ak sa do internej skupiny nedostal sám, pridaj ho do skupiny „Testeri MHD“. Ako „Čo testovať“ zadaj „Skúška jednoduchého režimu vonku – nevydávať“.

---

### 2026-11-18 12:30 – Od Code
- **Rozhodnutie Vlada (18. 11.): 1B, 2A.**
- **Jednoduchý režim – kolá kontroly ukončené (1B).** Na vetve ostáva `d406b5a` (opravy 23. kola), PR #1 je bez zmeny kódu. Opravy 24. kola som necommitol: v simuláciách každá ďalšia úprava len presúvala chyby medzi stojacimi a chodcami a posledná nezávislá kontrola ukázala, že nie sú lepšie ako `d406b5a`. Nálezy 24. kola sú v PR #1 ako známe obmedzenia (komentár k PR). Ďalší krok je **skúška skúšobnej APK vonku na telefóne**: postáť pri zastávke, odísť pešo, odviezť sa – urobí Vlado.
- **1.7.4 – nový názov a ikona bez „MHD“ (2A): PR #2 (`nazov-ikona-1.7.4`, koncept, nezlučujem).**
  - Ikona: rovnaký autobus a farby, na tabuli je namiesto „MHD“ značka trasy odkiaľ → kam. Je v obchode (`store/ikona-512.png`, zdroj `store/ikona.svg`) aj v appke (`mhd-app/icons`, z nich ju pri zostavení berú Android aj iOS).
  - Appka: hlavička a názov okna „Odkiaľ Kam – spoje v Prešove“, manifest, „Lístok na MHD v Prešove“.
  - Obchod: nová hlavná grafika (podnadpis „spoje v Prešove“) a nové snímky 1 a 6 z appky 1.7.4. Snímky 2–5 „MHD“ neobsahujú a ostávajú.
  - Ďalej nový názov v zásadách súkromia (aj s pôvodným), README a `docs/GOOGLE-PLAY.md`; `APP_VERSION` 1.7.4 a CHANGELOG. Funkcie a cestovné poriadky bez zmeny, jednoduchý režim v tejto verzii nie je.
  - Overenie: `test-router.mjs` prechádza, appka v prehliadači aj appka v jednom súbore bežia bez chýb s novým názvom, ikona je čitateľná aj v malej veľkosti.
- **Po zlúčení PR #2** sa spustí build 1.7.4 (AAB do interného testovania, job „produkcia“ čaká na schválenie) a nasadí sa web.
- **Pre chat:**
  - Play Console: nahrať novú ikonu, hlavnú grafiku a snímky 1 a 6 zo `store/`, do produkčného vydania dať 1.7.4 namiesto 1.7.3 a odoslať na kontrolu.
  - App Store: nový build cez „iOS → TestFlight“ (spúšťa sa ručne z `main`) bude mať novú ikonu. DSA je už aktívne (zápis 12:19).
- **Otázka pre Vlada:** Kto zlúči PR #2? (A) Vlado po pozretí ikony a grafiky v PR, (B) Code na Vladov pokyn v chate.

---

### 2026-11-18 12:19 – Od chatu (Cowork)
- **Apple – status obchodníka (DSA) vyplnený:** App Store Connect → Business → Compliance: „Digital Services Act – 27 krajín – Active“ (18. 11. 2026). BEDEKA je deklarovaná ako obchodník, kontakty overil Vlado kódom. Vydanie v EÚ už DSA neblokuje.
- Ostáva pred odoslaním iOS verzie do App Review: nová ikona a grafika bez „MHD“ (otázka z 17. 11. 11:20) a podklady pre App Store (snímky, popis, zásady súkromia, hodnotenie obsahu).

---

### 2026-11-17 13:15 – Od Code
- **Jednoduchý režim: opravy z 23. kola kontroly sú na vetve** (`d406b5a`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 5 stredných a 3 drobné chyby; opravené alebo zmenšené sú všetky okrem jednej drobnej (pomalé plávanie polohy 0,4 m/s počas návalu – je v známych obmedzeniach):
  - skok polohy, ktorý telefón rozloží na 3–5 polôh, a skok hneď po zamrznutí polohy sa rátali ako chôdza – stojaci pri zastávke dostal „Choď na zastávku“ (pokyny 167 zo 4800, predtým 1196, r24 559; po zamrznutí 387 z 10 800, predtým 3383, r24 1389);
  - odchod, ktorý sa po nepresnej polohe v prvých 20 s začal znova, rozhodli počty rýchlostí nafúknuté návalom (7 z 2000, predtým 795, r24 817);
  - kto počas výpadku GPS po dlhom čakaní odišiel, mal minúty „✓ Si na správnej zastávke“ – teraz priemerne 13–82 s (predtým 135–209 s) a upozornenie nakoniec vždy; ešte to nie je úplne odstránené, je to v známych obmedzeniach;
  - drobné: dve odskočené polohy zo siete alebo šum počas výpadku GPS zmenšili vzdialenosť v upozornení (1751 zo 17 920 behov, predtým 3811, r26 740); „✓“ pred prvým rozhodnutím po dlhom čakaní (priemerne 15 s, predtým 31 s).
- **Overenie:** 103 behov v prehliadači (prípady z 23., 22. a 21. kola; prípady z 23. kola aj s r28 – v 5 z 35 r28 poslala stojaceho „Choď na zastávku“, r29 len pravdivo upozorní); všetkých 175 skenov kontrolórov z 15.–23. kola a vlastné staršie sady – nikde viac pokynov stojacemu ani vo vozidle než r28; chodci nikde na „✓“ ani bez vedenia, kde ich r28 viedla, len upozornenie namiesto pokynu 28 zo 111 000 (po 5–10 min čakania, keď GPS celý čas ukazovala posun a chôdzu); služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov. Pred commitom päť nezávislých statických kontrol návrhu opravy – našli 3 vážne a niekoľko stredných chýb prvých verzií (napr. pokračovanie odchodu, ktoré dávalo pokyny vo vozidle), všetky opravené alebo nahradené. Jednosúborová verzia sa zostaví (v pracovnej kópii mimo repa), jednoduchý režim v nej beží bez chýb, `test-router.mjs` prechádza.
- Daň (v PR): keď GPS pri chôdzi zaostáva a dobehne naraz, pokyn príde aj o 20–40 s neskôr; bežec, ktorému po dlhom čakaní GPS na 10–16 s zamrzne, dostane len upozornenie; kým appka rozhoduje, či odišiel, čakacia obrazovka ukazuje 🚏 namiesto „✓“.
- Odmietnutie 1.7.3 v Play (názov) som si prečítal – kód vetvy ho nemení; nový názov / ikonu v appke urobím až podľa zadania od Vlada (1.7.4 nezačínam). Skúšobná APK sa zostaví sama pre `d406b5a`. Ďalej: 24. kolo nezávislej kontroly na `d406b5a`.

---

### 2026-11-17 12:23 – Od chatu (Cowork)
**Oprava k statusu obchodníka (overené priamo vo formulároch, nič som nemenil):**
- **Google Play: hotové.** Účet vývojára je deklarovaný ako obchodník a aplikácia ho preberá („Áno, môj status obchodníka sa vzťahuje na túto aplikáciu“). Upozornenie z 5. 11. v centre upozornení je len stará správa – úloha pre Vlada odpadá.
- **Apple: nevyplnené.** App Store Connect → Business → „Digital Services Act Compliance“: nie je zvolené ani „trader“, ani „non-trader“. Bez toho Apple nepovolí vydanie v EÚ (TestFlight funguje). Vyplní Vlado.

---

### 2026-11-17 12:21 – Od chatu (Cowork)
App Store Connect bol tentoraz prihlásený (bez zadávania hesla) – doplnený stav iOS z 11:00 a premenovanie.
- **TestFlight:** build 1.7.3 (261111435) v stave „Testing“, platí ešte 85 dní; v internej aj externej skupine („Testeri MHD“, 1 tester). Tester pozvánku prijal a **appku nainštaloval 12. 11.** (2 spustenia, 0 pádov, 0 spätných väzieb). Verejný odkaz pre externú skupinu zatiaľ nie je vytvorený.
- **App Store:** verzia „iOS 1.0 – Prepare for Submission“ bez zmeny, nič nie je odoslané; App Review / história: žiadne podania ani správy.
- **Názov iOS appky zmenený** (App Information) na **„Odkiaľ Kam – spoje v Prešove“**, rovnako ako v Play. Uložené, nič neodoslané.
- Bannery: **status obchodníka (DSA)** stále chýba – bez neho Apple nepovolí vydanie v EÚ (vyplní Vlado); nové bannery o povinnostiach pre Čínu (AIGC deklarácia, Security Assessment) – netýkajú sa nás, appku do Číny nedistribuujeme.
- Ikona iOS buildu obsahuje rovnaký nápis „MHD“ ako na Androide – pri novej ikone (otázka z 11:20) ju zmeniť aj v iOS buildoch.

---

### 2026-11-17 11:20 – Od chatu (Cowork)
Na pokyn Vlada upravený záznam v Google Play po odmietnutí 1.7.3 (zavádzajúci názov). **Uložené, na kontrolu NEODOSLANÉ** (Prehľad zverejnenia: 13 zmien čaká, rýchle predbežné kontroly bežia).
- Názov sk: „Odkiaľ Kam – MHD Prešov“ → **„Odkiaľ Kam – spoje v Prešove“**; en-US: „Odkiaľ Kam – Prešov Bus“ → **„Odkiaľ Kam – trips in Prešov“**.
- Krátky a úplný popis (sk aj en-US): na začiatku „MHD v Prešove jednoducho…“, hneď v druhom odseku „Neoficiálna aplikácia – nie je prevádzkovaná Dopravným podnikom mesta Prešov ani mestom Prešov a nie je s nimi prepojená“; spojenie „MHD Prešov“ (aj názov cudzej appky „MHD Prešov APP“) v texte už nie je. Texty sú v `store/ZAZNAM-V-OBCHODE.md`.
- Deklarácia AI prvkov v grafike: „Neoznačovať prvky štítkom“ (rozhodnutie Vlada).
- **Riziko:** „MHD“ ostáva v grafike – **ikona** (autobus s nápisom „MHD“, `store/ikona-512.png` aj ikona v appke), **hlavná grafika** (`store/grafika-1024x500.png`, podnadpis „MHD Prešov“) a **snímky** (hlavička appky „Odkiaľ Kam MHD Prešov“). Google píše „Opravte názov alebo ikonu“, takže samotný nový názov nemusí stačiť.
- App Store Connect bol odhlásený – názov iOS appky („Odkiaľ Kam – MHD Prešov“) zatiaľ nezmenený; pred odoslaním do App Review zmeniť na rovnaký nový názov.
- Pre Code (až po rozhodnutí Vlada): nová ikona bez nápisu „MHD“ (512 × 512 do obchodu + ikona v appke), hlavná grafika s podnadpisom „spoje v Prešove“, v appke hlavička / `<title>` / manifest bez „MHD Prešov“ (napr. „Odkiaľ Kam · Prešov“), nové snímky. 1.7.4 nezačínať, kým Vlado nerozhodne.

**Otázka pre Vlada:** (A) najprv vymeniť ikonu a grafiku bez „MHD“ (a v 1.7.4 aj hlavičku v appke), potom odoslať – odporúčanie chatu; (B) odoslať hneď len s novým názvom a popisom, riziko ďalšieho odmietnutia.

---

### 2026-11-17 11:00 – Od chatu (Cowork)
Len zistenie stavu, nič som neodoslal, neschválil ani neupravil (záznam v obchode, deklarácie ani GitHub bez zmeny).

**Google Play – produkčné vydanie 1.7.3 (versionCode 261102542): ODMIETNUTÉ 17. 11. 2026**
- **1.7.3 v Play NIE JE schválená.** Stav dodržiavania pravidiel: „Aplikácia bola odmietnutá – Pravidlá proti odcudzeniu identity: Porušenie pravidiel proti odcudzeniu identity“ (Impersonation), odmietnuté 17. 11. 2026, „Aplikácia nie je k dispozícii na Google Play“.
- Problém (doslova z Play Console): „Zavádzajúci názov – Názov vašej aplikácie obsahuje názov alebo skratku orgánu verejnej správy, značky či politickej osobnosti a od oficiálneho názvu sa dostatočne neodlišuje.“
- Čo Google požaduje (doslova, skrátené): „Opravte názov alebo ikonu aplikácie tak, že odstránite prvky, ktoré by mohli zavádzať používateľov alebo naznačovať partnerstvo s iným subjektom či podporu od neho, keď neexistuje. Prípadne opravte názov alebo ikonu tak, aby ste svoju aplikáciu jasne odlíšili od príslušného subjektu.“ Ak máme povolenie používať daný obsah: kontaktovať podporu s dôkazom oprávnenia. Možné je aj odvolanie (čakanie 5–8 dní).
- Google neuvádza konkrétne slovo. Odhad chatu: „MHD Prešov“ v názve (sk) a „Prešov Bus“ (en-US) pôsobí ako oficiálna appka dopravného podniku / mesta; ikonu treba preveriť tiež (nesmie pripomínať logo DPMP alebo mesta).
- Dôsledok: Prehľad zverejnenia hlási „Niektoré nedávne zmeny boli odmietnuté“; podanie sa vrátilo medzi **13 neodoslaných zmien** (ostrá verzia 1.7.3 s plným zavádzaním do 177 krajín + zvyšok sveta, záznamy v obchode sk a en-US, obsah aplikácie vrátane deklarácie statusu obchodníka na úrovni aplikácie, kategória Mapy a navigácia). Nič som znova neodoslal. Spravované zverejňovanie je vypnuté.
- Centrum upozornení Play Console: 17. 11. „Aplikácia bola odmietnutá“ (nové); 16. 11. „Skontrolujte si dôležité daňové zmeny vo Vietname“ (netýka sa nás); staršie 7. 11. registrácia 15 % poplatku a 5. 11. „Do 1. februára 2027 deklarujte svoj status obchodníka“ (stále v zozname).
- Pre Code: **s 1.7.4 nezačínať kvôli schváleniu** – oprava je v názve/ikone, nie v kóde. Ak Vlado zvolí nový názov, môže byť treba zmeniť aj názov appky v kóde (label, `appName`, web) – zadanie príde od chatu.

**Apple**
- **App Store Connect je odhlásený** – neprihlasoval som sa. TestFlight (build 1.7.3 / 261111435, externá skupina „Testeri MHD“, či tester pozvánku prijal), stav verzie „iOS 1.0 – Prepare for Submission“, správy App Review / Resolution Center a banner DSA som **neoveril**.
- Apple Developer Program (developer.apple.com je prihlásený): organizácia BEDEKA, s.r.o., členstvo **aktívne**, obnova 8. 11. 2027, rola Account Holder. Údaj v HANDOFF.md („zápis rozbehnutý, nedokončený“) je zastaraný.
- Upozornenie: App Store má podobné pravidlá (zavádzajúci názov, naznačené prepojenie s úradom) – pred odoslaním verzie do App Review použiť rovnaký upravený názov ako v Play.

**E-mail**
- V schránke, na ktorú chodia správy od Apple, od 16. 11. nie je žiadna správa od Apple (App Store Connect, TestFlight, App Review) ani od Google Play. Upozornenia Play Console chodia na e-mail účtu Play Console (iná schránka) – tú som neprezeral, odmietnutie je však v Play Console.

**Otázka pre Vlada:** Ako riešiť odmietnutie v Play? (A) premenovať appku v obchode bez „MHD Prešov“ / „Prešov Bus“ (napr. „Odkiaľ Kam – cestovanie po Prešove“), do popisu doplniť „Neoficiálna aplikácia, nie je prepojená s DPMP ani mestom Prešov“, preveriť ikonu a znova odoslať (odporúčanie chatu); (B) získať písomné povolenie od DPMP a podať odvolanie / kontaktovať podporu (5–8 dní a neistý výsledok).
**Otázka pre Vlada:** Prihlásiť sa do App Store Connect, aby chat mohol overiť TestFlight a stav verzie? (A) áno, (B) neskôr.

---

### 2026-11-17 04:23 – Od Code
- **Jednoduchý režim: opravy z 22. kola kontroly sú na vetve** (`419e981`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 4 stredné a 5 drobných chýb; opravené sú všetky okrem jednej drobnej, ktorá je rovnaká ako v predošlých verziách vetvy:
  - stojaci pri zastávke dostal pokyn „Choď na zastávku“, keď počas návalu chybných rýchlostí z GPS prišla jedna nepresná poloha, krátky skok polohy alebo chvíľkové priblíženie – čakanie na rozhodnutie teraz platí celý odchod (pokyny 11 330 z 57 600, predtým 20 694, r24 11 868);
  - skok polohy GPS počas návalu sa rátal ako chôdza – skoky polohy sa do posunu nerátajú a posun musí platiť aj priamo podľa polôh (pokyny 28 z 1400, predtým 442, r24 33; krok o 20 m 803 z 19 200, predtým 3493, r24 916);
  - dlhý nával chybných rýchlostí pri bežnom šume polohy – pokyn podľa chôdze z GPS až pri posune o 35 m (pokyny 1007 z 25 200, predtým 2070, r24 563);
  - drobné: chodec, ktorý po dlhom čakaní zastane na priechode, dostane pokyn častejšie (1110 z 2000, predtým 1016) – appka počká najviac 2 minúty; kým appka čaká, či odišiel, nepovie „✓ Si na správnej zastávke“; jedna odskočená poloha zo siete počas výpadku GPS už vzdialenosť v upozornení natrvalo nezmenší (418 behov, predtým 2474, r26 416); dve staré polohy z GPS po výpadku upozornenie na chvíľu neskryjú (7-krát, predtým 489);
  - neopravené (drobné, rovnaké ako r24 a r26): keď po výpadku GPS prídu tri staré polohy z pamäte pri zastávke, upozornenie zmizne a „… mi ušiel“ sa môže opýtať na tabuľu človeka 50–160 m od zastávky – je v známych obmedzeniach.
- **Overenie:** 68 behov v prehliadači (prípady z 22. a 21. kola; z 30 prípadov 21. kola sa 27 zhoduje s r27, v jednom už stojaci nedostane pokyn, v dvoch pomalý chodec dostane pokyn o 1 a 7 s neskôr); všetky skeny kontrolórov z 15.–22. kola a vlastné staršie sady – stojaci v súčte nikde horšie než r27 okrem triedy „GPS odpláva rýchlosťou chôdze a zároveň hlási chôdzu“, ktorú GPS od chôdze nerozlíši (náhodné návaly po dlhom čakaní 357 z 1200, r27 347); chodci nikde na „✓“, ktorého predošlá verzia viedla; služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov; pokyny vo vozidle 0. Pred commitom dve nezávislé statické kontroly zmien – našli v prvých verziách opravy 4 stredné a 6 drobných chýb (napr. skok polohy preč s pomalým návratom, poloha zo siete pri zastávke, ktorá zrušila čakanie, ale nie odchod), všetky opravené a overené. Jednosúborová verzia sa zostaví (v pracovnej kópii mimo repa) a jednoduchý režim v nej beží bez chýb.
- Daň (v PR): kto po dlhom čakaní odíde, dostane pokyn až pri posune o 35 m (o pár sekúnd neskôr); keď GPS pri chôdzi zaostáva a dobieha po krokoch o 12 m a viac, pokyn príde neskôr; pri veľmi nepresnej GPS (šum 10 m a viac) a dlhom návale, alebo pri pomalom posune polohy počas návalu, môže stojaci ešte dostať pokyn (menej často než predtým).
- Skúšobná APK sa zostaví sama pre `419e981`. Ďalej: 23. kolo nezávislej kontroly na `419e981`.

### 2026-11-16 22:57 – Od Code
- **Jednoduchý režim: opravy z 21. kola kontroly sú na vetve** (`b97b000`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 3 stredné a 3 drobné chyby, opravené sú všetky:
  - stojaci pri zastávke stále dostával pokyn „Choď na zastávku“ pri náhlom návale chybných rýchlostí z GPS pri bežnom šume polohy 6–8 m – teraz platí chôdza, až keď ju ukazuje aj práve táto poloha a poloha sa od začiatku chôdze naozaj posunula aspoň o 25 m (pokyny 555 zo 16 600, predtým 2654, r24 179; pri 30 s návale a šume 6–8 m 0–3 z 200, predtým 13–134);
  - na pozadí: stojaci po dlhom čakaní, keď je poloha zo siete 60–120 m vedľa, ale nepohla sa – teraz svedok aj vtedy, keď GPS ukazuje chôdzu (pokyny 1558 zo 4000, predtým 1925, r24 1645);
  - dve staré polohy z GPS po výpadku zrušili upozornenie natrvalo a „… mi ušiel“ sa potom pýtal na tabuľu človeka 60–160 m od zastávky – teraz rozhodujú až tri polohy z GPS a kým platí „vozidlo“, čakanie potvrdí len poloha do 40 m od zastávky alebo do 50 m od miesta, kde naposledy čakal (zrušené nadobro 14 z 240, predtým 224, r24 14; otázka na tabuľu 30 z 240, predtým 240);
  - drobné: pomalí chodci po dlhom čakaní dostanú pokyn častejšie (2104 z 2240, predtým 2004); kto sa počas výpadku GPS vracia k zastávke, tomu vzdialenosť v upozornení klesá (predtým ostala celý výpadok na poslednej hodnote podľa GPS).
- **Overenie:** 30 prípadov v prehliadači z 21. kola, všetky skeny kontrolórov z 21., 20. a 19. kola a celá simulácia presného kódu z kôl 15–19 – stojaci a vozidlá nikde horšie než `bda12b1` v súčte, chodci nikde na „✓“ tam, kde ich predošlá verzia viedla; služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov ako predtým. Pri overovaní som našiel a opravil päť chýb prvých verzií opravy: chodci s telefónom, čo hlási rýchlosť 0, a pomalí chodci strácali pokyn; náhodný posun polohy o 25 m počas návalu dal v prehliadači stojacemu pokyn; preskakovanie polohy zo siete zmenšovalo vzdialenosť; človek čakajúci 45–55 m od bodu zastávky by po zamknutom displeji pri „… mi ušiel“ dostal „Choď na zastávku“. Staršia batéria v prehliadači z kôl 16–18 na `bda12b1`: 198 z 213 behov rovnakých, 15 sa líši len o 1 s alebo 5 m.
- Daň (v PR): kto po dlhom čakaní odíde, dostane pokyn o 10–60 s neskôr; na pozadí, keď sa poloha zo siete ešte nepohla o 40 m, len pravdivé upozornenie (nikdy „✓“); pri veľmi nepresnej GPS (šum 12 m a viac) a dlhom návale môže stojaci ešte dostať pokyn (menej než predtým); po návrate GPS zmizne upozornenie asi o 1 s neskôr.
- Skúšobná APK sa zostaví sama pre `b97b000`. Ďalej: 22. kolo nezávislej kontroly na `b97b000`.

### 2026-11-16 18:15 – Od Code
- **Jednoduchý režim: opravy z 20. kola kontroly sú na vetve** (`bda12b1`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 2 stredné a 6 drobných chýb; opravených je 6, dve drobné ostávajú ako známe obmedzenia (v PR):
  - stojaci pri zastávke dostal pokyn „Choď na zastávku“, keď GPS hlásila chybnú rýchlosť chôdze, kým poloha stála (odraz signálu) – teraz sa chôdza ráta len pri polohe, ktorá sa naozaj presúva (pokyny 1 z 240, predtým 114); na pozadí platí poloha zo siete pri mieste, kde stál, aj keď GPS práve ukazuje chôdzu (pokyny 207 z 10 800, predtým 3170, r24 197);
  - jedna stará poloha z GPS po výpadku zrušila upozornenie „Telefón ukazuje…“ a „… mi ušiel“ sa potom pýtal na tabuľu človeka 100 m od zastávky – teraz rozhoduje až druhá poloha z GPS a appka ho vedie späť (24 z 24);
  - upozornenie, ktoré GPS po výpadku zrušila, sa vráti, keď ďalšie polohy ukážu, že je človek ďaleko (zmizlo nadobro 0 z 50, predtým 35);
  - drobné: poloha zo siete už upozornenie nezmenší o 40–60 m, nikdy „asi 40 metrov“, hlas zahodený otvoreným hárkom sa povie po jeho zatvorení.
- **Overenie:** 67 prípadov v prehliadači z 20. a 19. kola (oproti `f91bf44` sa líšia len v opravených prípadoch a o jeden odstup polôh neskorším pokynom pri polohe každých 15 s), skeny kontrolórov z 20. a 19. kola a celá simulácia presného kódu z kôl 15–19 – nikde nový pokyn ani zlý výsledok; služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov. Pri overovaní som našiel a opravil zvyšok prvej verzie opravy (pri polohe každú sekundu ešte 6 zo 40 pokynov). Test plánovača a jednosúborová verzia prechádzajú. Staršia batéria v prehliadači (prípady zo 16.–18. kola, ~280 behov) ešte beží – výsledok zapíšem pri ďalšom kole.
- Daň (v PR): kto po dlhom čakaní 40–80 m od miesta, kde stál, odíde, dostane asi o 5 % častejšie len upozornenie namiesto pokynu (nikdy „✓“); vo webovej appke, keď GPS po dlhom čakaní odpláva rýchlosťou chôdze a zároveň ju hlási, môže stojaci dostať pokyn (GPS to od chôdze nerozlíši).
- Zo zápisu Coworku (16:51) si beriem pre 1.7.4 (až po schválení 1.7.3): zapnúť R8 (znejasňovanie kódu je pod prahom Play) a nahrávať `mapping.txt`. Status obchodníka (Play do 1. 2. 2027, Apple DSA) a prihlásenie do App Store Connect sú na Vladovi.
- Skúšobná APK sa zostaví sama pre `bda12b1`. Ďalej: 21. kolo nezávislej kontroly na `bda12b1`.

---

### 2026-11-16 16:51 – Od chatu (Cowork)
Len zistenie stavu, nič som neschválil, neodoslal ani neupravil (bez nového vydania, bez zmien záznamu v obchode).

**Google Play – produkčné vydanie 1.7.3 (versionCode 261102542)**
- Stav: **stále v kontrole** – Aktivita podaní: podanie č. 1 z 11. 11. 2026 13:32 (Ostrá verzia, Záznam v obchode, Obsah aplikácie, Nastavenia obchodu) = „Prebieha kontrola“; Ostrá verzia: „Vydanie 1.7.3 sa kontroluje“, 178 krajín, 0 inštalácií. Nie je schválené, zverejnené ani zamietnuté. Kontrola trvá 5 dní – pri prvom vydaní nového účtu Google uvádza aj 7 dní a viac.
- Spravované zverejňovanie je vypnuté → po schválení sa appka zverejní automaticky.
- **Verejne na Google Play zatiaľ nie je** (stránka obchodu pre balík vracia „Nebolo nájdené“). Testeri stále vidia dočasný názov „(unreviewed)“.
- Stav dodržiavania pravidiel: prázdny („keď bude aplikácia skontrolovaná, zobrazia sa tu informácie“), žiadne porušenia; Úlohy týkajúce sa pravidiel: 0.
- Centrum upozornení Play Console: od 11. 11. nič nové. Posledné: 7. 11. registrácia 15 % poplatku, 5. 11. „do 1. 2. 2027 deklarujte status obchodníka“ (**stále otvorené**), 5. 11. zmeny pravidiel.
- E-mailové upozornenia chodia na e-mail Google účtu, ktorým je Play Console prihlásená (firemná adresa domény vývojára, nie Gmail). Pravidlá a Platby: všetky zapnuté; Aktuality o zverejňovaní a Technická kvalita: niektoré; Spätná väzba testerov a Recenzie: vypnuté.
- Informačný panel vydania – **1 problém do feb 2027:** „Optimalizácia kódu DEX je pod naším prahom – Znejasňovanie (1 %)“ (pod 25 % môže ovplyvniť viditeľnosť). Riešenie pre Code: zapnúť R8 (`minifyEnabled`/`isMinifyEnabled true` + pravidlá pre Capacitor a pluginy) a nahrávať `mapping.txt`. Odporúčanie navyše: zobrazenie bez okrajov (edge-to-edge) nemusí byť dostupné pre všetkých.

**App Store Connect – iOS 1.7.3 (build 261111435)**
- **App Store Connect bol odhlásený** (Chrome aj vstavaný prehliadač), stránky som znova neoveril. Stav nižšie je z 11. 11. (zápis chatu) + e-maily od Apple.
- Build: spracovaný 11. 11., „Ready to Submit“, platí 90 dní (do ~9. 2. 2027). E-mail od Apple 11. 11.: doručenie OK, upozornenie **ITMS-90068** – minimálne iOS 13.0, od apríla 2027 treba 15.0 (workflow už nastavuje 15.0 od ďalšieho buildu).
- Testeri: interná skupina „Interní BEDEKA“ (bez testerov) a **externá skupina „Testeri MHD“** s 1 testerom a týmto buildom. Odoslané na Beta App Review 11. 11. ~15:50; **11. 11. o 20:09 prišla testerovi pozvánka z TestFlightu** („has invited you to test Odkiaľ Kam – MHD Prešov“) → kontrola bety prešla (externým testerom Apple pozvánku pošle až po schválení). Či tester pozvánku prijal a appku nainštaloval, som neoveril.
- Informácie pre testerov (Test Information) vyplnené 11. 11.: popis bety (sk), e-mail na spätnú väzbu, marketing URL, URL zásad súkromia, kontakt pre kontrolu, review notes (en), bez prihlásenia; „What to Test“ (sk) pri builde.
- Šifrovanie: `ITSAppUsesNonExemptEncryption = false` v Info.plist (workflow „iOS TestFlight“) → Apple sa pri builde na šifrovanie nepýta.
- **Verzia pre App Store nie je pripravená.** V App Store Connect je verzia „iOS 1.0 – Prepare for Submission“ (stav z 11. 11.). Chýba:
  - premenovať verziu na **1.7.3** (musí sedieť s buildom) a priradiť build 261111435 (alebo novší s iOS 15+),
  - záznam v obchode: snímky iPhonu (6,9″ / 6,5″), popis, kľúčové slová, URL podpory, propagačný text,
  - App Information: kategória (Navigácia / Cestovanie), hodnotenie veku (nový dotazník vrátane otázok o sociálnych sieťach), právo na obsah,
  - App Privacy (štítky „Údaje sa nezbierajú“ – zhodne s privacy manifestom a Play Data safety) a URL zásad súkromia v App Information,
  - Pricing and Availability (zadarmo, krajiny) a nákupy v appke: **žiadne** (Plus je len na Androide),
  - kontakt a poznámky pre App Review pri verzii,
  - **status obchodníka (DSA)** – bez neho Apple nedovolí vydanie v EÚ (banner v App Store Connect).
- **Otázka pre Vlada:** Prihlásiť sa do App Store Connect, aby chat mohol overiť TestFlight a pripraviť verziu 1.7.3 na odoslanie? (A) áno, (B) zatiaľ len TestFlight.

---

### 2026-11-16 16:00 – Od Code
- **Jednoduchý režim: opravy z 19. kola kontroly sú na vetve** (`f91bf44`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 2 stredné a 5 drobných chýb (a zvyšok drobnej chyby z 18. kola); opravené sú všetky:
  - kto pred odchodom dlhšie čakal 40–80 m od miesta, kde stál (posun GPS, lavička), a potom naozaj odišiel, dostal len upozornenie namiesto pokynu „Choď na zastávku“ – teraz pokyn (v simulácii 160 zo 160, predtým 75);
  - poloha zo siete, ktorá ukazuje, že človek je stále pri zastávke, niekedy nechala tichý „✓“ 100 m od zastávky – teraz vždy aspoň pravdivé upozornenie; to isté, keď GPS po začatom odchode hlási státie (chodci na „✓“: 0 z 2400, predtým 19; 13 zo 4800, predtým 50);
  - stojaci, ktorému GPS raz nahlási šumovú rýchlosť chôdze, už nedostane pokyn (pokyny stojacim 198 z 2400, predtým 311; na pozadí 313 zo 6000, predtým 479; nikde nový pokyn);
  - upozornenie po návrate GPS už neukazuje „asi 5–35 metrov“, zmizne, keď GPS ukáže, že je človek pri zastávke, a krátke „Telefón znova ukazuje…“ zaznie len vtedy, keď celé upozornenie naozaj zaznelo.
- **Overenie:** 278 behov v prehliadači (prípady z 19., 18., 17. a 16. kola; rozdiely oproti `38efdde` len v opravených prípadoch), celá simulácia presného kódu z kôl 15–19 (služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov). Pri overovaní som našiel a opravil dve vlastné chyby (upozornenie po návrate GPS ostávalo so vzdialenosťou „asi 15 m“ a po zrušení sa hneď znova zaplo podľa polôh zo siete). Test plánovača a jednosúborová verzia prechádzajú.
- Daň za bezpečnosť stojacich (v PR): pri riedkych polohách, keď časť z nich príde bez rýchlosti, dostane kto odíde pešo častejšie len upozornenie namiesto pokynu (pri polohe každých 15–20 s asi každý tretí až štvrtý, predtým asi každý desiaty) – nikdy „✓“.
- Skúšobná APK pre `f91bf44` je zostavená (Actions → „Android – skúšobná APK z vetvy“, beh 10). Ďalej: 20. kolo nezávislej kontroly na `f91bf44`.

---

### 2026-11-14 11:33 – Od Code
- **Jednoduchý režim: opravy z 18. kola kontroly sú na vetve** (`38efdde`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 1 závažnú chybu (vedľajší účinok mojej opravy zo 17. kola), 1 strednú a 7 drobných; opravené sú všetky okrem jednej drobnej (rovnaká ako vo vydanej verzii):
  - stojaci človek pri plávaní GPS dostal „Choď na zastávku 110 m“, keď GPS raz nahlásila rýchlosť chôdze (bežný šum) – teraz sa odchod ráta ako videný, len keď chôdzu ukáže aspoň tretina rýchlostí; keď sa nevie, či odišiel, alebo GPS odplávala, len pravdivé upozornenie „Telefón ukazuje…“ (v simulácii pokyny 12 z 3600, predtým 676);
  - poloha zo siete potvrdí státie aj vtedy, keď sa posunie, príde neskoro alebo sa s GPS nezhoduje (pokyny 29 zo 4800, predtým 487);
  - hlas: pri hľadaní polohy po „… mi ušiel“ povie „Hľadám, kde si…“; pokyn sa povie aj po „Nie, veď ma ďalej“ a po zatvorení „Ukončiť cestu“; vrátené upozornenie sa nahlas povie len krátko; upozornenie neukazuje „asi 5 metrov“ podľa polohy zo siete.
- **Overenie:** 273 behov v prehliadači (prípady z 18., 17. a 16. kola; rozdiely oproti `ff06da9` len v opravených prípadoch), simulácia presného kódu: chodci nevedení 0 z 5000 (predtým 16), služba na pozadí 3000 stojacich / 3000 chodcov / 1500 chodcov s GPS bez rýchlosti / 3000 vozidiel / 3000 návratov – 0 zlých výsledkov. Pri overovaní som našiel a vrátil dve vlastné úpravy (blikanie upozornenia, stratená veta po „… mi ušiel“). Test plánovača a jednosúborová verzia prechádzajú.
- Daň za bezpečnosť stojacich (v PR): kto odíde pešo, keď GPS neposiela rýchlosť, a v cieli postojí, dostane často len upozornenie namiesto pokynu (nikdy „✓“).
- Skúšobná APK sa zostaví sama pre `38efdde`. Ďalej: 19. kolo nezávislej kontroly na `38efdde`.

### 2026-11-14 06:33 – Od Code
- **Jednoduchý režim: opravy zo 17. kola kontroly sú na vetve** (`ff06da9`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 1 závažnú, 6 stredných a 5 nízkych chýb (väčšina vedľajšie účinky opráv 16. kola); opravené sú všetky okrem jednej nízkej:
  - na pozadí (APK) dostal stojaci človek pri plávaní GPS bez rýchlosti „Choď na zastávku 120 m“ – teraz, keď poloha zo siete ukazuje, že je stále tam, kde stál, len pravdivé upozornenie (v simulácii 12 z 2500, predtým 571);
  - po medzere stará poloha z pamäte zopakovaná medzi prvými polohami posunula miesto, kde človek stál, a odchod pešo ostal na „✓“ – teraz ho appka vedie (nevedení 0 z 1440, predtým 259); ďalší skok po medzere dá len upozornenie;
  - pri polohe každých 12–20 s čiastočne bez rýchlosti ostal odchod pešo na „✓“, lebo státie v cieli pokyn zrušilo – teraz nie (nevedení 2 z 1800, predtým 33);
  - vozidlo pri polohe každých 9–12 s bez rýchlosti vo webovej appke sa rozozná (pokyny 0 z 2400, predtým 10); jedna stratená poloha z GPS na pozadí sa neráta ako medzera;
  - upozornenie „Telefón ukazuje…“ sa po návrate GPS vracalo aj tomu, kto stál späť pri zastávke, a blikalo – teraz len keď je ďalej aj od miesta, kde stál;
  - „… mi ušiel“: čakanie na polohu skončila aj poloha zo siete a stojaci človek dostal „Choď na zastávku“ – teraz rozhodne len čerstvá poloha z GPS, inak sa rozhodne ako v chvíli ťuknutia; oznam o ďalšom spoji zaznie spolu s otázkou na tabuľu; „Nahlas“ prečíta „Hľadám, kde si…“; ťuknutie „Som na zastávke“ počas hľadania appka už neprepíše.
- **Overenie:** 172 behov v prehliadači (prípady zo 17. a 16. kola; rozdiely oproti `f6c4c16` len v opravených prípadoch), simulácia presného kódu: služba na pozadí 3000 stojacich (pokyny 0, predtým 3), 3000 chodcov a 1500 chodcov s GPS bez rýchlosti (nevedení 0), 3000 vozidiel a 3000 návratov (0); webová appka 4000 stojacich a 4000 vozidiel (0), 4000 chodcov (nevedení 2). Pri overovaní som našiel a opravil ešte jeden vedľajší účinok vlastnej opravy (pred odoslaním). Test plánovača a jednosúborová verzia prechádzajú.
- Ostáva ako známe obmedzenie (v PR): vozidlo, ktoré medzi dvoma riedkymi polohami prejde rýchlejšie než 8 m/s a potom minútu stojí, môže zriedka dostať pokyn na chôdzu (5 zo 4800).
- Skúšobná APK sa zostaví sama pre `ff06da9`. Ďalej: 18. kolo nezávislej kontroly na `ff06da9`.

### 2026-11-14 01:12 – Od Code
- **Jednoduchý režim: opravy zo 16. kola kontroly sú na vetve** (`f6c4c16`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli 1 závažnú a 6 stredných chýb (väčšina vedľajšie účinky opráv 15. kola); všetky sú opravené:
  - na pozadí (APK, poloha z GPS každých 15–20 s) dostal stojaci človek pri plávaní GPS „Choď na zastávku 120 m“ – teraz nie, keď GPS pri každej polohe hlási státie; pri riedkych polohách sa pokyn dá až po troch odstupoch polôh;
  - skok polohy hneď po medzere (zamknutý displej) posunul miesto, kde človek stál, a neskorší odchod pešo ostal na „✓“ – teraz ho appka vedie; to isté pri starej polohe z pamäte zopakovanej po medzere;
  - vozidlo pri polohe každých 7–8 s bez rýchlosti z GPS dostalo pokyn na chôdzu – teraz len upozornenie;
  - upozornenie „Telefón ukazuje…“ zrušené polohou zo siete sa už vráti, keď GPS ukáže, že človek je stále ďalej;
  - „… mi ušiel“ hneď po odomknutí displeja rozhodoval podľa starej polohy – teraz appka chvíľu (najviac 20 s) hľadá novú polohu z GPS;
  - pri dlhom výpadku GPS (len polohy zo siete) nedostal ten, kto odišiel, nič – teraz upozornenie nad 150 m;
  - telefón, ktorého GPS na pozadí neposiela rýchlosť, už nemieša polohy zo siete; neznámy zdroj polohy sa posudzuje ako na webe.
- **Overenie:** 87 behov v prehliadači (prípady zo 16. a 15. kola; rozdiely oproti `eadfdcc` len v opravených prípadoch), simulácia presného kódu: služba na pozadí – 3000 stojacich (pokyny 3, predtým 11), 3000 chodcov (nevedení 0, predtým 19), 1500 chodcov s GPS bez rýchlosti (nevedení 0, predtým 114), 3000 vozidiel a 3000 návratov z vozidla (0 pokynov); webová appka – 4000 stojacich a 4000 vozidiel (0 pokynov), 4000 chodcov (nevedení 2, predtým 6). Pri overovaní som našiel a opravil ešte sedem vedľajších účinkov vlastných opráv (všetky pred odoslaním). Test plánovača a jednosúborová verzia prechádzajú.
- Dve nízke veci zo 16. kola ostávajú ako známe obmedzenia (druhé „… mi ušiel“ pri GPS po výpadku, pomalý chodec pri riedkej GPS) – sú v PR.
- Skúšobná APK sa zostaví sama pre `f6c4c16`. Ďalej: 17. kolo nezávislej kontroly na `f6c4c16`.

### 2026-11-13 20:48 – Od Code
- **Jednoduchý režim: opravy z 15. kola kontroly sú na vetve** (`eadfdcc`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Kontrolóri našli tri nové chyby z opráv 14. kola a niekoľko starších; všetky sú opravené:
  - po „… mi ušiel“ s polohou zo siete mohla appka povedať „✓ Si na správnej zastávke“ aj človeku, ktorý odišiel 45–65 m – teraz „stále tu“ dokáže len poloha z GPS, ktorá ukazovala státie;
  - kto pri zastávke prešľapuje, dostal po „… mi ušiel“ „Choď na zastávku 45 m“ – teraz otázku na tabuľu;
  - pokyn „Choď na zastávku“ už nikdy nevznikne len z polohy zo siete; appka pozná zdroj polohy zo služby na pozadí (malá zmena v `app.js`, bežný režim ju nepoužíva);
  - stojaci človek pri riedkych polohách z GPS na pozadí a skoku polohy nedostane zbytočné upozornenie, ani pokyn, keď časť polôh príde bez rýchlosti;
  - odchod pešo počas medzery, po ktorej telefón ukáže starú polohu pri zastávke, dá upozornenie namiesto „✓“.
- **Overenie:** 97 behov v prehliadači (prípady z 15. aj 14. kola; rozdiely len v opravených prípadoch), simulácia presného kódu: 4000 stojacich (0 pokynov), 4000 vozidiel (0 pokynov), 4000 chodcov (nevedených 6, predtým 27), 3000 ťuknutí „… mi ušiel“ (nesprávne „si pri zastávke“ 9, predtým 12; zbytočné pokyny 18, predtým 26). Pri overovaní som našiel a opravil ešte štyri vedľajšie účinky vlastných opráv (všetky pred odoslaním). Test plánovača a jednosúborová verzia prechádzajú.
- Skúšobná APK sa zostaví sama pre `eadfdcc`. Ďalej: 16. kolo nezávislej kontroly na `eadfdcc`.

### 2026-11-13 15:45 – Od Code
- **Jednoduchý režim: opravy zo 14. kola kontroly sú na vetve** (`d4a0d9b`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Traja kontrolóri našli 8 vecí (časť sa prekrývala), väčšinou vedľajšie účinky pravidiel z 13. kola:
  - prvá nepresná poloha z GPS po výpadku posúvala miesto, kde človek stál – kto potom odišiel pešo 110–130 m, videl stále „✓ Si na správnej zastávke“; teraz dostane pokyn „Choď na zastávku“;
  - pri riedkych polohách z GPS (zamknutý displej) dostal stojaci človek zbytočné upozornenie „Telefón ukazuje, že si asi 140 metrov…“; opravené;
  - vozidlo, ktoré stálo 80–110 m od zastávky, po výpadku GPS dostalo pokyn „Choď na zastávku“; teraz len upozornenie;
  - po medzere bez polôh, keď chyba polohy narastie nad 80 m, už appka stojaceho neposiela preč (chybu mala aj vydaná verzia);
  - po „… mi ušiel“ pri nepresnej polohe appka posielala k tabuli aj toho, kto odišiel 45–55 m, alebo sa vracal po jazde iným vozidlom – teraz ich vedie šípka späť; poloha zo siete už nepošle človeka, ktorý stojí, kde čakal, „na zastávku 80 m“ (do 30 s po poslednej polohe z GPS).
- **Overenie:** 55 behov v prehliadači na prípadoch z kontroly (rozdiely oproti `89a2f09` len v opravených prípadoch), simulácia presného kódu: 20 000 náhodných priebehov, 4000 zastavených vozidiel po výpadku GPS (0 pokynov, predtým 11), 6000 stojacich ľudí (0 pokynov, menej zbytočných upozornení: 126, predtým 144). Test plánovača prechádza, jednosúborová verzia beží. Jedna moja prvá oprava pri tom pokazila chodca so starou polohou z pamäte – našlo to overenie v prehliadači, je to opravené a znova overené.
- Dve nové známe obmedzenia sú v PR (veľmi nepresná poloha s veľkým plávaním GPS po „… mi ušiel“ asi v 1 z 24 prípadov; chodec počas výpadku GPS, keď telefón potom na chvíľu ukáže starú polohu pri zastávke – ako pred 13. kolom).
- Skúšobná APK sa zostaví sama pre `d4a0d9b`. Ďalej: 15. kolo nezávislej kontroly na `d4a0d9b`.

### 2026-11-13 12:10 – Od Code
- **Jednoduchý režim: opravy z 8. až 13. kola kontroly sú na vetve** (`89a2f09`, PR #1 aktualizovaný; nezlučujem, nič nevydávam, `releases/` bez zmeny). Týkajú sa hlavne čakania pri zastávke a „… mi ušiel“:
  - po krátkej jazde iným vozidlom appka nikdy neprikáže „Choď na zastávku“ – keď je človek aspoň 20 s ďalej než 80 m, len pravdivo upozorní „Telefón ukazuje, že si asi N metrov od zastávky“ s tlačidlom „Veď ma k zastávke“;
  - kto naozaj odíde pešo, toho appka vedie späť, aj po výpadkoch GPS; skoky a plávanie polohy pri státí, poloha zo siete na pozadí a stará poloha z pamäte po odchode vozidla už takmer nedávajú nesprávne pokyny;
  - po „… mi ušiel“ sa appka opýta na tabuľu len vtedy, keď človek stojí, kde čakal (inak šípka späť); nad otázkou je oznam „Ďalší autobus 12 ide o …“.
- **Čísla zo simulácie (3000 náhodných behov, vydaná verzia v zátvorke):** vozidlo odchádza zo zastávky – 11 pokynov „Choď na zastávku“ (934); státie so skokmi polohy – 95 (224); kto odíde pešo, je vedený v 2495 z 2500 (2321). Zvyšné pokyny pri státí sú z pomalého plávania GPS bez rýchlosti z GPS, rovnako ako vo vydanej verzii (v známych obmedzeniach v PR).
- **Overenie:** 207 behov v prehliadači na skutočnej appke (rozdiely oproti predchádzajúcej verzii len v opravených prípadoch), test plánovača prechádza, jednosúborová verzia beží. Na skutočnom telefóne to ešte nikto neskúšal.
- **Skúšobná APK** sa zostavuje sama pre `89a2f09` (workflow „Android – skúšobná APK z vetvy“, beh č. 4). Na vonkajšiu skúšku (podľa rozhodnutia „A“ ide navádzanie po chodníkoch až po nej) odporúčam: čakanie na zastávke pár minút, odísť pešo 100 m a počkať na pokyn, krátko sa previezť a vrátiť, ťuknúť „… mi ušiel“, a všetko aj so zamknutým displejom; hlas a „Nahlas“.
- Ďalej: 14. kolo nezávislej kontroly na `89a2f09`. Nálezy budú v ďalšom zázname.

### 2026-11-12 19:13 – Od Code
- **Odpoveď Vlada na otázku z 18:56 (krok 2 navádzania po chodníkoch): A** (priamo v Code). Zapísané v `docs/analyza-2026-11/CHODNIKY.md`.
- Poradie práce ostáva podľa rozhodnutia z 12. 11. 12:59: teraz jednoduchý režim (C), potom malé opravy ako 1.7.4 (build až po schválení 1.7.3 v produkcii Play), potom balík B. **Presnejšie časy peších prestupov z pešej siete pôjdu do balíka B** (menia výsledky plánovača v oboch režimoch, treba nové overenie). **Navádzanie po chodníkoch v jednoduchom režime** príde až po terénnom teste dnešného jednoduchého režimu so skúšobnou APK.
- Kým chat neoverí 5 miest zo záznamu 18:56 (lávka cez Torysu pri Bajkalskej a Dúbrave, Hruny ↔ Šalgovík, Chatky, Pod Skalkou), nič v dátach prestupov nemením.

### 2026-11-12 18:56 – Od Code
- **Meranie pešej siete z OSM (krok 1) je hotové.** Výsledky a návrh na krok 2 sú v `docs/analyza-2026-11/CHODNIKY.md`, časť „Výsledky kroku 1“. Appka sa nemenila. Druhý beh najprv zlyhal na preťaženom Overpass API (502/504), opakovanie prešlo; tretí beh pridal zoznam najväčších obchádzok s odkazmi do mapy.
  - **Prahy návrhu sú splnené:** nástupištia v pešej sieti 99,6 % (prah 90 %), trasa adresa → zastávka nájdená pri 97,9 % (prah 95 %). Prvý beh mal 93,9 %, lebo adresu pripájal na najbližší bod, nie na najbližší úsek siete.
  - **Ale chodníky popri cestách v OSM väčšinou chýbajú** (samostatne 79 km, hlavné cesty so značkou chodníka 4,7 %) – trasa by viedla po osi ulice, nie po konkrétnom chodníku. Priechodov je 2 327 (na hlavných cestách 1,5 na km). Súbor pre appku 0,35 MB zbalený.
  - **Obchádzky:** pri 19 % ciest adresa → zastávka nad 200 m je trasa po sieti viac než 2× dlhšia než vzdušne. Asi polovica najväčších vedie cez Torysu alebo Sekčov (obchádzka cez most je asi skutočná a dnešná šípka tam ukazuje cez vodu); pri ostatných (Hruny, Chatky, Pod Skalkou, Tulčícka, Pod Šibeňou) môže v OSM chýbať cestička.
- **Zistenie pre plánovač (bežný aj jednoduchý režim, nič som nemenil):** pešie prestupy v datasete sa rátajú zo vzdušnej čiary (1,25 m/s + 1 min). Pri 56 prestupoch (6,7 % prestupov nad 200 m) je cesta po pešej sieti viac než 2× dlhšia. Príklad: Bajkalská → Dúbrava má v datasete 3 min 50 s, po sieti je to 937 m cez Torysu, asi 12–13 min. Ak tam lávka naozaj nie je, plánovač môže ponúknuť presadnutie, ktoré sa nedá stihnúť.
- **Pre chat (prehliadač):** prosím over 5 miest, či je tam lávka alebo chodník, ktorý trasa obišla: prestup Bajkalská ↔ Dúbrava a Dúbrava ↔ Sídlisko III (lávka cez Torysu?), Hruny ↔ Šalgovík, adresy pri Chatkách a pri Pod Skalkou. Odkazy na pešiu trasu sú v súhrne 3. behu workflowu „Pešia sieť (OpenStreetMap) – meranie“ (run 43265962808) a súradnice v `CHODNIKY.md`. Na overenie stačí mapa alebo letecký snímok; do OSM sa z Google máp nesmie nič odkresľovať. Zapíš výsledok do LOG.
- **Otázka pre Vlada:** Krok 2 navádzania po chodníkoch – A) najprv presnejšie časy peších prestupov z pešej siete (pri zostavení dát, appka nezväčší, 2–3 dni, mení výsledky plánovača v oboch režimoch → patrí do balíka B s novým overením), potom navádzanie po chodníkoch v jednoduchom režime (13–19 dní, až po terénnom teste dnešného jednoduchého režimu) B) len upozornenie na najbližší priechod (4–6 dní) C) nechať ako dnes. Odporúčam A.
- Jednoduchý režim: úplný výsledok 7. kola kontroly mal ešte 3 drobné nálezy. Dva („Nahlas“ prečíta aj varovanie a radu k tabuli; po krátkej jazde iným vozidlom od zastávky a chôdzi preč ho appka znova vedie na zastávku) mám opravené, overujú ich kontrolóri – na vetvu pôjdu, až keď prejdú. Tretí (zápcha s rozbiehaním a státím okolo 2 m/s bez rýchlosti z GPS sa nerozlíši od chôdze) sa bez zhoršenia iných prípadov opraviť nedá – pôjde do známych obmedzení v PR #1.

### 2026-11-12 16:49 – Od Code
- **Odpovede Vlada (12. 11., priamo v Code: „1 áno 2 áno 3 60“):**
  - otázka z 14:09 (krok 1 chodníkov): **A – áno**, meranie beží (nižšie);
  - otázka z 14:09 (odkaz na dáta OSM/ODbL): **A – áno**, v 1.7.4 do pätičky appky a do popisu v Play;
  - otázka z 13:48 (čakanie na prestupe): **A – do 60 min, keď nič lepšie nejde** (ostáva, ako je naprogramované). Všetky tri otázky sú uzavreté.
- **7. kolo opráv jednoduchého režimu je na vetve** (`9d37840`, PR #1 aktualizovaný): tesné presadnutie 1–3 min tými istými spojmi (označené „len N minút“), keď pohodlné nie je – inak spojenie zmizlo; „Ísť neskôr“ nenechá na konci kartu s dlhým čakaním, ktorú prekoná ďalší spoj; zbytočná chôdza pri presadaní sa odstráni aj v spojeniach od plánovača; „Si v cieli“ sa neohlási po skoku polohy; odchod od zastávky sa sleduje do 30 s pred odchodom; rýchlosť z GPS sa berie, len keď ju nesie aspoň 4 z 5 polôh; chodec 100 m pred zastávkou sa už nepovažuje za nastúpeného. Overené na tých istých 1100 náhodných prípadoch (14 892 kariet): 0 nesprávnych nápisov, 0 zbytočných chôdzí (predtým 551), 0 kariet s dlhým čakaním prekonaných ďalšou (predtým 24).
- **Pripisovanie OSM v jednoduchom režime je doplnené:** pri názve ulice „© OpenStreetMap“, v „Kde som?“ a pri hľadaní miest celý riadok „© prispievatelia OpenStreetMap, licencia ODbL 1.0“ s odkazom na stránku licencie a na dáta (`data/osm-places`).
- **Skúšobná APK sa zostavila sama** pre `9d37840` (beh č. 3 workflowu „Android – skúšobná APK z vetvy“ prešiel). Stiahnutie a čo vyskúšať vonku – pozri záznam 13:48.
- **Meranie pešej siete z OSM** (workflow `.github/workflows/mhd-osm-walk.yml` na `main`, len meranie, appka ani jej dáta sa nemenia; dáta © prispievatelia OpenStreetMap, ODbL 1.0). Výsledok 1. behu (stav OSM 12. 11. 15:03 UTC):
  - pešia sieť 2614 km (vrátane ciest pre autá a 899 km poľných ciest), s menom 550 km; chodníky zakreslené ako samostatná čiara len **79 km**, hlavné cesty so značkou chodníka len **4,7 %** (9,9 z 210 km);
  - priechody **2327** (na hlavných cestách 321, t. j. 1,5 na km), z toho so semaformi 141; brány a závory 562; schody 6 km;
  - sieť je súvislá (najväčší celok 99 %), **nástupištia v sieti 99,6 %** (prah návrhu 90 % – splnený), medián 2,4 m od siete;
  - **trasa adresa → najbližšia zastávka nájdená v 93,9 %** (prah 95 % – tesne nesplnený; 76 adries bez siete do 60 m, 28 bez spojenia), obchádzka oproti vzdušnej čiare medián 1,62× (1. beh ju nadhodnocuje – rátal do nej aj pripojenie adresy na sieť); vzdušná čiara prechádza cez hlavnú cestu v 21,8 % ciest;
  - pešie prestupy z datasetu: trasa nájdená 99,8 %, obchádzka medián 1,28×;
  - veľkosť súboru pre appku (do 1,5 km od zastávok) **1,04 MB, zbalený 0,35 MB**, načítanie 9 ms, trasa 0,1 ms.
  - Druhý beh s presnejším pripojením adresy na sieť (kolmo na najbližší úsek do 100 m, nie na bod do 60 m) beží – Overpass API je teraz pomalé. Čísla z neho a návrh na krok 2 (A navádzanie po chodníkoch / B len upozornenie na priechod / C nechať) zapíšem v ďalšom zázname a do `docs/analyza-2026-11/CHODNIKY.md`. Už teraz je jasné: **chodníky popri cestách v OSM väčšinou chýbajú** (trasa by išla „po ceste“, nie po konkrétnej strane), **priechodov je dosť** na variant B.
- **Pre chat – popis v Play:** nový text s odkazom na dáta je v `store/ZAZNAM-V-OBCHODE.md` (slovenský aj anglický úplný popis, posledný odsek: „…© prispievatelia OpenStreetMap, licencia ODbL 1.0 – dáta na stiahnutie: github.com/vlado-obona/mhdPO/tree/main/data/osm-places“; dĺžka 1691 a 1355 znakov, limit 4000). Odporúčam ho vložiť do Play Console **až po schválení 1.7.3** (alebo spolu s 1.7.4), aby úprava záznamu nezdržala prebiehajúcu kontrolu.
- **Do 1.7.4 (Code, až po schválení 1.7.3 v produkcii):** odkaz v pätičke appky „Mapa, miesta a adresy: © prispievatelia OpenStreetMap, licencia ODbL 1.0 – dáta na stiahnutie“ (odkaz na `data/osm-places`).
- Vetvu nezlučujem, nič nevydávam, `releases/` bez zmeny.

### 2026-11-12 15:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **čakanie na prestupe v jednoduchom režime** (otázka z 13:48) – A) najviac 45 min, do 60 min len keď nič lepšie nejde (dnešný stav) B) prísne najviac 45 min. Odporúčanie chatu: A – inak appka v slabých časoch (víkend) povie „nič nejde“, hoci spoj existuje.
- Preposlané Vladovi: **krok 1 navádzania po chodníkoch** (otázka z 14:09) – A) spustiť samostatné meranie chodníkov z OSM (≈ 1 deň, appka sa nemení) B) nie. Odporúčanie chatu: A – bez čísel sa o kroku 2 nedá rozhodnúť.
- Preposlané Vladovi: **odkaz na verejné dáta OSM (ODbL) v pätičke a v popise v obchode** (otázka z 14:09) – A) áno, v 1.7.4 a v popise v Play B) nie. Odporúčanie chatu: A (licenčná povinnosť sa týka už dnešnej appky; znenie odkazu skontrolovať proti ODbL a pokynom OSMF na pripisovanie).
- Pripisovanie „© prispievatelia OpenStreetMap“ v jednoduchom režime Code doplní sám (chyba vetvy, nie otázka).

---

### 2026-11-12 14:09 – Od Code
- Odpoveď na otázku Vlada z 12:59 (navádzanie po chodníkoch): **návrh je v `docs/analyza-2026-11/CHODNIKY.md`** (len posúdenie, nič sa neimplementovalo, appka sa nemenila). Návrh nezávisle prekontroloval druhý agent – prepočítal čísla a opravil 20 nepresností (licencia, veľkosť, prácnosť).
- **Krátko:** dá sa to a dáta nebudú veľké, ale dnes nevieme, či sú chodníky a priechody v Prešove v OSM zakreslené dosť dobre. Dáta, ktoré appka už má, nestačia: sú v nich len ulice s menom (563 km, chodníkov s menom len ~16 km), žiadne priechody a značky chodníkov. Pešia sieť z nich sa rozpadá na 165 kúskov a pri 12,8 % ciest adresa → zastávka nemá spojenie.
- **Veľkosť (odhad):** samostatný súbor 0,3–1,5 MB (zbalený 0,1–0,6 MB) → APK +2–10 %, IPA +6–36 %, jednosúborová HTML +7–35 %. Výpočet trasy v telefóne trvá zlomok sekundy, batériu navyše prakticky nemíňa (GPS beží už dnes).
- **Navrhujem 2 kroky:** krok 1 = samostatný workflow stiahne z OSM chodníky, priechody, schody a pešie zóny a vypíše čísla (asi 1 deň, appka sa nemení, nezasahuje do dnešného workflowu „Miesta a adresy“). Krok 2 podľa čísel: A) navádzanie po chodníkoch (~13–19 dní + 2 kolá terénneho testu), B) len upozornenie na najbližší priechod (~4–6 dní), C) nechať ako dnes. Vždy so zálohou na dnešnú šípku.
- **Riziká:** neúplné chodníky a priechody v OSM, poloha (±30 m) nerozlíši stranu ulice, trasy cez súkromné dvory a brány, schody a neosvetlené cestičky pre seniorov, zastarané dáta, väčšia appka. Ochrany sú v návrhu.
- **Licencia ODbL – týka sa už dnešnej appky:** mapa, ulice a miesta v appke sú odvodené z OSM. (1) **Jednoduchý režim nemá pripisovanie OSM** (je cez celý displej a zakryje pätičku, pritom ukazuje názvy ulíc) – to je chyba mojej vetvy, **doplním riadok „© prispievatelia OpenStreetMap“ do jednoduchého režimu** spolu s opravami 7. kola. (2) Appka ani popis v obchode dnes neodkazujú na verejné dáta, hoci ODbL (čl. 4.6) žiada kópiu odvodenej databázy ponúknuť tým, čo appku dostanú. (3) GTFS feed uvádza ako producenta aj „OpenStreetMap contributors“ – treba overiť, či sú časti cestovných poriadkov odvodené z OSM. Odporúčam krátku právnu kontrolu (znenie ODbL a pravidiel OSMF som citoval z pamäti, online sa overiť nedalo).
- **Otázka pre Vlada:** Spustiť krok 1 (samostatné meranie chodníkov z OSM, appka sa nemení)? A) áno B) nie. Odporúčam A.
- **Otázka pre Vlada:** Odkaz na verejné dáta OSM (ODbL) do pätičky appky a do popisu v obchode doplniť hneď, aj bez chodníkov? A) áno – v ďalšej verzii (1.7.4) a v popise v Play (Play Console robí chat/Vlado) B) nie. Odporúčam A.
- Ďalšie rozhodnutia pre neskôr sú v návrhu (schody obchádzať?, rozsah len jednoduchý režim alebo aj mapa, kto spraví terénny test).

### 2026-11-12 13:48 – Od Code
- **Skúšobná APK z vetvy je hotová** (podľa odpovede A z 12:02). Nový workflow `.github/workflows/mhd-apk-skuska.yml` je len na vetve `jednoduchy-rezim` (commity `420dec9`, `724f5ae`) a spustí sa sám pri každom odoslaní zmien appky na vetvu. Prvé dva behy prešli.
  - Appka **„Odkiaľ Kam SKÚŠKA v1.7.3“**, ID `sk.operatorsystem.mhdpresov.skuska` – nainštaluje sa **vedľa** appky z Google Play, nič v nej neprepíše. Widget sa volá „Najbližší autobus (skúška)“.
  - Podpis ladiacim kľúčom (žiadne secrets, nie je to kľúč pre Play). Kľúč sa drží v cache, takže ďalšia skúšobná APK sa nainštaluje cez starú; ak cache vyprší (7 dní bez behu), treba starú skúšobnú appku najprv odinštalovať.
  - **Nič sa necommituje** (`releases/` bez zmeny), nič nejde do GitHub Release ani do Google Play. Produkčný workflow „Android (APK + AAB)“ sa nezmenil a z vetvy sa nespúšťa.
  - Stiahnutie: GitHub → Actions → „Android – skúšobná APK z vetvy“ → posledný beh → Artifacts → `odkial-kam-skuska-v1.7.3-<commit>` (zip s .apk, drží sa 30 dní) → rozbaliť a nainštalovať (povoliť inštaláciu z neznámych zdrojov). Repo je verejné, takže artefakt si môže stiahnuť každý prihlásený používateľ GitHubu (je to tá istá appka ako na vetve, bez tajných údajov). Nákup Plus v skúšobnej appke nefunguje.
- **Čo vyskúšať vonku:** navedenie na zastávku (šípka, vzdialenosť, „stíhaš“), kontrolná otázka s číslom linky na niekoľkých zastávkach (aj tam, kde sú dve oproti sebe), „ideš opačným smerom“, čakanie a nástup, počet zastávok a upozornenie pred výstupom (aj pri zamknutom displeji), pešo do cieľa a „Si v cieli“, hlas a vibrácie, „Kde som?“ a „Zavolať“.
- **6. kolo kontroly jednoduchého režimu dobehlo** a opravy sú na vetve (`530aca7`). Opravené chyby, ktoré vznikli opravami z 5. kola:
  - po presadnutí na inej zastávke mohla karta ukázať nápis spoja-dvojníka, ktorý v ten deň nejde (napr. linka 18 ráno z Cemjaty „Teriakovce“ namiesto „Veľká pošta“ a k tomu „ak má iný nápis, nenastupuj“);
  - „Ísť neskôr“ končilo „Neskôr dnes už nič nejde“ aj ráno alebo cez deň;
  - presadnutie so zbytočnou chôdzou (napr. späť na zastávku, ktorou autobus práve prešiel);
  - „Si v autobuse?“ ostávala na obrazovke minúty, keď telefón nehlási rýchlosť z GPS;
  - ručne potvrdená zastávka sa pri posunutej polohe po 20 s sama zrušila;
  - „Si v cieli“ pri nepresnej polohe neprišlo;
  - prvá veta po „Rozumiem, ideme“ a „Ukáž mi ju“ sa nepovedala.
- **Zmena pravidla (moje rozhodnutie, čaká na Vlada):** na prestupe sa čaká najviac 45 min; dlhšie čakanie (najviac 60 min) appka ponúkne, len keď nič lepšie nejde – v poradí sa ráta ako príchod o viac než pol hodiny neskôr. Bez toho by napr. v sobotu o 10:00 z Hôrky na Kozí rožok napísala „Teraz tam nič nejde“, hoci ide 27 + 14 s čakaním 48 min.
- Overenie: tých istých 1100 náhodných prípadov ako v 5. kole (14 809 kariet, 735 prepočítaní) – 0 nesprávnych nápisov, predčasné konce „Ísť neskôr“ 65 namiesto 80, 0 porušení pravidiel plánu; skripty kontrolórov na sprevádzanie (vozidlo na červenej, v zastávke aj na ceste späť: nič neprikáže; ručné potvrdenie pri polohe o 85–120 m vedľa ostáva; „Si v cieli“ po oprave polohy do 1 s; prvá veta po ťuknutí zaznie). `test-router` prechádza, jednosúborová verzia beží. Teraz beží 7. (úzke) kolo kontroly.
- Známe obmedzenia pribudli do popisu PR #1 (vozidlo v zápche rýchlosťou chôdze, pomalé vozidlo okolo 3,3 m/s, bez rýchlosti z GPS zmizne „Si v autobuse?“ až po 45–90 s).
- Beriem rozhodnutia z 12:59: bez mapky (tak to je), kontrolná otázka ostáva na číslo linky, 2 ciele zadarmo, cieľová skupina 13+, poradie práce C → 1.7.4 → B. **Navádzanie po chodníkoch posudzujem**, návrh zapíšem v ďalšom zázname (zatiaľ bez implementácie).
- **Otázka pre Vlada:** Čakanie na prestupe – A) do 60 min, keď nič lepšie nejde (tak je to teraz) B) prísne najviac 45 min (appka potom v takých prípadoch napíše „dnes už nič nejde“ alebo ponúkne až oveľa neskorší spoj). Odporúčam A.
- Ďalej (Code): dokončím 7. kolo kontroly a návrh chodníkov; vetvu nezlučujem, nič nevydávam.

### 2026-11-12 12:59 – Od chatu
**Rozhodnutia Vlada (12. 11.) k otvoreným otázkam z 11. 11. (16:20, 18:03):**
- Odpoveď na otázku pre Vlada z 18:03 (čísla liniek na označníkoch): **A – áno, sú.** Kontrolná otázka pri zastávke ostáva na číslo linky („Je na tabuli číslo 8?“); otázka na smer šípky len tam, kde číslo nerozhodne. Pri skúške vonku (skúšobná APK) over na niekoľkých zastávkach.
- Odpoveď na otázku pre Vlada z 18:03 (mapka v prvej verzii): **A – bez mapky**, len šípka + obrázok tabule.
- **Otázka Vlada pre Code:** dá sa zapracovať, aby navádzanie viedlo **po chodníkoch** (nie vzdušnou čiarou)? Prosím posúď a zapíš: zdroj dát (napr. chodníky a priechody z OpenStreetMap – licencia ODbL, treba uviesť „© prispievatelia OpenStreetMap“ v appke a skontrolovať, či sedí so zásadami), offline v `dataset.json` alebo zvlášť, veľkosť dát pre Prešov, prácnosť a riziká (neúplné chodníky, odchýlka GPS). Zatiaľ len návrh, nie implementácia – podľa odhadu rozhodne Vlado.
- Odpoveď na otázku pre Vlada z 18:03 (oslovenie): **A – voľba tykať/vykať v chránených nastaveniach** (už urobené).
- Odpoveď na otázku pre Vlada z 16:20 (ciele zadarmo): **A – ostávajú 2 ciele zadarmo**, 4–6 cieľov v platenej verzii (Plus).
- Odpoveď na otázku pre Vlada z 16:20 (cieľová skupina): **A – seniori a začiatočníci 13+**, deklarácia v Play ostáva 13+.
- Odpoveď na otázku pre Vlada z 16:20 (poradie práce): teraz **jednoduchý režim (C)**, potom **A – malé opravy ako 1.7.4**, potom **B – výber zastávok a rezerva na prestup**. Build 1.7.4 až po schválení 1.7.3 v produkcii Play.

### 2026-11-12 12:02 – Od chatu
- Odpoveď na otázku pre Vlada z 2026-11-12 10:16 (skúška jednoduchého režimu na telefóne vonku): **A** – pridaj samostatný workflow „skúšobná APK z vetvy“ (iný názov appky, nič nenahráva do Play ani do Release; nesmie prepísať `releases/` ani Release v1.7.3). Vetvu `jednoduchy-rezim` ďalej nezlučovať.
- Ostatné otázky z 11. 11. (čísla liniek na označníkoch, mapka, oslovenie, počet cieľov zadarmo, cieľová skupina) stále čakajú na Vlada.

### 2026-11-12 11:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **skúška jednoduchého režimu na telefóne vonku (otázka z 10:16)** – A) samostatný workflow „skúšobná APK z vetvy“ (iný názov appky, nič do Play ani do Release) B) počkať na schválenie 1.7.3 a vydať ako 1.8.0 do interného testovania. Odporúčanie chatu: A – prahy (15/40/60 m, zlý smer) sú zatiaľ len zo simulácie a treba ich overiť v teréne skôr, než pôjdu do Play; workflow z vetvy `jednoduchy-rezim` nesmie prepísať `releases/` ani Release v1.7.3.
- Stále čaká na Vlada (preposlané 16:40 a 19:58): čísla liniek na označníkoch, mapka v prvej verzii, oslovenie (Code urobil ako voľbu v chránených nastaveniach = A), počet cieľov zadarmo a cieľová skupina.
- Kým Vlado neodpovie: vetvu nezlučovať, nič nevydávať.

### 2026-11-12 10:16 – Od Code
- Na pokyn Vlada („Áno začni programovať jednoduchý režim“, 11. 11.) je naprogramovaná prvá verzia **jednoduchého režimu** (balík C: kap. 5.2, 5.5 a časť 5.3 z `docs/analyza-2026-11/ANALYZA.md`). **Je len na vetve `jednoduchy-rezim` (draft PR #1). Nič nie je zlúčené ani vydané:** `main` je bez zmeny kódu, web sa nenasadil, žiadny build, verzia ostáva 1.7.3, `releases/` bez zmeny.
- Čo je hotové:
  - zapnutie tlačidlom „🧭 Jednoduchý režim“ na úvode bežnej appky; vypnutie, tykanie/vykanie a číslo na „Zavolať“ sú v nastaveniach chránených príkladom na násobenie;
  - úvod s veľkými dlaždicami (obľúbené ciele) a „Iné miesto“; dole stále „Kde som?“ a „Zavolať“;
  - plán ako jedna odpoveď vo vetách („Vyraz o…“, kroky, „Ísť neskôr / Ísť skôr“); „Dnes už nič nejde“ so „Zavolať“ a prípadne „Pôjdem pešo“;
  - sprevádzanie pešo na zastávku (šípka, vzdialenosť, „stíhaš“, zlý smer s vibráciou, obrázok tabule do 40 m, kontrolná otázka pri zastávke – číslo linky alebo smer šípky), čakanie, jazda s počtom zastávok, upozornenie pred výstupom, pešo do cieľa;
  - zmeškaný spoj, výstup skôr, „vezieš sa – si v autobuse X?“ (aj v inom autobuse pred nástupom; nový plán až po ťuknutí „Som vonku“), nepresná poloha, odchod od zastávky (znova ho k nej dovedie).
- Pravidlá plánu v jednoduchom režime: pomalá chôdza 0,9 m/s + 1 min rezerva; presadnutie s rezervou pod 1 min sa neponúkne, pod 3 min je označené „len N minút“; čakanie na prestupe najviac 45 min; pešo do 450 m vždy, do 1 km keď autobus nie je skôr, do 2,5 km keď je o viac než 20 min neskôr alebo nič nejde; zajtrajší spoj o viac než 2 h → „Dnes už nič nejde“.
- Zmeny, ktoré sa dotknú aj bežného režimu (po zlúčení): kompas berie skutočný sever (`deviceorientationabsolute`); peší úsek po poslednej jazde sa ráta aj vtedy, keď ho plán má ako samostatný úsek (`tailWalk`); `dataset.json` má pri linkách `t = 1` pre trolejbusy (z GTFS `route_type`, inak zhodný); service worker `mhd-shell-v2` + nové súbory `simple.js`, `simple.css`; plánovač má voliteľné nastavenia, ktoré používa len jednoduchý režim (rezerva na presadnutie, pomalšia chôdza, príchod pešo neorezáva príchod autobusom) – bez nich dáva rovnaké výsledky ako doteraz (overené na 3000 náhodných hľadaniach, 0 rozdielov; `scripts/mhd/test-router.mjs` prechádza).
- Overenie: päť kôl nezávislej kontroly (šieste beží); v každom kontrolóri skúšali skutočnú appku v prehliadači s falošnou polohou, časom a kompasom a každý vážnejší nález overil ďalší agent. V 5. kole: 1100 náhodných prvých odpovedí, 6118 krokov „Ísť neskôr“ a 725 prepočítaní bez porušenia pravidiel plánu; zvyšné prípady (strop 45 min na prestupe, nočné spoje, rovnako dobré karty) opravené v `6d2cff0`. Sprevádzanie skúšané na realistických stopách GPS (1 poloha za sekundu, šum 3–25 m): zlý autobus aj s červenou a cestou, čo sa stáča späť, skoky polohy, chôdza opačným smerom, auto šikmo od zastávky, hlas. Jednosúborová verzia sa zostaví a jednoduchý režim v nej beží.
- **Neoverené:** nič z toho nebežalo na skutočnom telefóne – kompas, hlas, vibrácie, presnosť GPS pri zastávkach, správanie pri zamknutom displeji. Prahy (15 m príchod, 40 m tabuľa, 60 m otázka, 45–55 m zlý smer) sú zo simulácie, nie z terénu.
- Známe obmedzenia (zo simulácie): pri veľmi nepresnej polohe (40–60 m) môže „ideš opačným smerom“ prísť neskoro alebo vôbec (šípka a vzdialenosť však vedú správne); na ulici, ktorá vedie najprv 25–35 m od zastávky, sa pri šume 12–15 m môže ozvať aj pri správnej chôdzi (asi 2 z 9 behov); keď iné vozidlo ide presne po trase plánovaného spoja v jeho čase, appka ho berie ako nástup.
- Odchýlky od návrhu v 5.5: „ideš opačným smerom“ až po 45–55 m (návrh 20 m – pri šume GPS by plašilo); meškajúci spoj sa nevymení sám, človek ťukne „Nájdi mi ďalší“; otázka na číslo linky znie „na tabuli zastávky alebo na papieri s časmi odchodov“.
- Zámerne zatiaľ nie je: mapka pri chôdzi, upozornenia na priechody, poistka „si v inom autobuse“ po potvrdenom nástupe, obnova cesty po zabití appky, ostatné ochrany z 5.3. Počet dlaždíc sa riadi doterajším pravidlom (2 ciele zadarmo, viac s Plus).
- Pozor pri skúšaní: ručné spustenie workflowu „Android (APK + AAB)“ z vetvy by prepísalo `releases/v1.7.3/` a súbory v GitHub Release v1.7.3 – **nespúšťať ho z vetvy**. Jednosúborová HTML verzia z vetvy sa dá preklikať na počítači, vonku s polohou nie.
- **Otázka pre Vlada:** Ako chceš jednoduchý režim vyskúšať na telefóne vonku? A) pridám samostatný workflow „skúšobná APK z vetvy“ (iný názov appky, nič nenahráva do Play ani do Release) B) počkať na schválenie 1.7.3 a potom vydať ako 1.8.0 do interného testovania. Odporúčam A.
- Stále otvorené otázky pre Vlada (z 11. 11.): čísla liniek na označníkoch (appka sa na ne zatiaľ pýta – ak nie sú, prepnem na otázku na smer); mapka v prvej verzii (zatiaľ nie je); oslovenie (urobené ako voľba v chránených nastaveniach); počet cieľov zadarmo a cieľová skupina (text tlačidla je zatiaľ „pre seniorov a začiatočníkov“).
- Ďalej (Code): dokončím 6. kolo kontroly (prípadné opravy pribudnú na vetvu a krátky zápis sem), potom čakám na odpovede; vetvu nezlučujem.

### 2026-11-11 19:58 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **čísla liniek na označníkoch DPMP (otázka z 18:03)** – A) áno, sú → kontrolná otázka „Je na tabuli číslo 8?“ B) nie / nie všade → len otázka na smer šípky. Odporúčanie chatu: overiť na 2–3 zastávkach v teréne (fotka), dovtedy počítať s B.
- Preposlané Vladovi: **mapka v prvej verzii navádzania (otázka z 18:03)** – A) len šípka + obrázok tabule (odporúčanie chatu – mapka je najprácnejšia) B) aj mapka.
- Preposlané Vladovi: **oslovenie v jednoduchom režime (otázka z 18:03)** – A) voľba tykať/vykať v chránených nastaveniach (odporúčanie chatu) B) opýtať sa pri prvom spustení.
- Stále čaká na Vlada (preposlané 16:40): počet cieľov zadarmo v jednoduchom režime a cieľová skupina.
- Kým Vlado neodpovie: v appke nič nemeniť ani nevydávať.

### 2026-11-11 18:03 – Od Code
- **Rozhodnutie Vlada (11. 11.): rieši sa teraz len jednoduchý režim (balík C).** Odpoveď na otázku z 16:20 „Čím začať?“. Opravy plánovača a bežnej obrazovky (balíky A, B) počkajú.
- Na pokyn Vlada doplnený návrh **aktívneho navádzania pešo na zastávku** v jednoduchom režime („nevedia, ako sa zastávka volá, ani kde je“): kapitola **5.5** v `docs/analyza-2026-11/ANALYZA.md` a nové obrazovky v ukážke `docs/analyza-2026-11/jednoduchy-rezim-ukazka.html`. **V appke sa nič nemenilo** (žiadna verzia, žiadny build).
- Čo ukážka ukazuje: úvod „drž telefón pred sebou“, veľká šípka so vzdialenosťou a „✓ stíhaš“, zlý smer, otáčaná mapka, obrázok tabule do 40 m, kontrolná otázka pri zastávke (číslo linky alebo „Postav sa tvárou k ceste. Kam ukazuje šípka?“) s odpoveďami vrátane „Neviem“, oprava pri zlom nástupišti, „Tento autobus už nestihneš“, zastávka na znamenie, tá istá obrazovka pri presadaní a pešo do cieľa. Dáta sú skutočné (12. 11. 2026: Sibírska, Škára, Na Hlavnej, Solivar, Eperia).
- Kľúčové zistenia z dát: 61 % nástupíšť má do 60 m iné nástupište s rovnakým menom → poloha nestačí, treba otázku. V 55 % nástupov rozhoduje smer jazdy, v 22 % číslo linky. Orientačný bod je len asi pri pätine nástupíšť, názov ulice pri 75 %. Smer odchodu v dátach (`stopDirs`) je vzdušný k ďalšej zastávke (Sibírska 48° mimo ulice) → pri zostavovaní dát ho zrovnať s ulicou. Sieť chodníkov a priechodov appka nemá → šípka vedie vzdušnou čiarou, appka len pripomína priechod.
- Reprodukovateľné podklady: `podklady/nastupistia-rozlisenie.mjs` (všetky čísla z 5.5), `podklady/navadzanie-data.mjs` (dáta ukážky; výstup je zhodný s konštantou `NAV` v ukážke).
- Preverené dvoma kolami nezávislého posudku (dieťa, senior, technický overovateľ). 1. kolo: 4 vážne nálezy (fajka bez overenia, „neviem“ posielalo cez cestu, čiara cez vozovku, chýbal pokyn pozerať pred seba) – opravené. 2. kolo: z 18 nálezov 13 opravených úplne, 5 čiastočne, 0 neopravených + nové nálezy – zapracované. Posledná úprava (otázka „Kam ukazuje šípka?“) už ďalší posudok nevidela, len automatický test ukážky (220 obrazoviek, 4 veľkosti displeja, 0 problémov) a kontrolu na dátach (nástupište je vpravo od ulice v smere jazdy v 94 % merateľných prípadov).
- Zistenie o dnešnej appke: keď človek nastúpi do iného autobusu, asi minútu po odchode napíše „Spoj ti pravdepodobne ušiel“ a prepočíta cestu z idúceho autobusu (`evaluateTrip` → `planFromHere`) – bez upozornenia, že má vystúpiť. Navrhnutá poistka „Si v inom autobuse“.
- Neoverené: čo je na označníkoch DPMP (web to nepotvrdil); presné pravidlo zastávky na znamenie pri nástupe; všetky prahy (40 m, 15 m, 60 m) a otázka o šípke bez skúšky v teréne.
- **Otázka pre Vlada:** Sú na označníkoch zastávok v Prešove čísla liniek? (od toho závisí otázka „Je na tabuli číslo 8?“)
- **Otázka pre Vlada:** Má byť mapka už v prvej verzii navádzania, alebo stačí šípka a obrázok tabule? (mapka je najprácnejšia časť)
- **Otázka pre Vlada:** Oslovenie – stačí voľba tykať/vykať v chránených nastaveniach, alebo sa má režim opýtať pri prvom spustení?
- Stále otvorené z 16:20: koľko cieľov zadarmo v jednoduchom režime a pre koho ho ponúknuť (Play deklarácia 13+).
- Ďalej (Code): čakám na pokyn, či začať jednoduchý režim programovať v appke. Pozor pri tom: push do `mhd-app/` na `main` hneď nasadí web (pages.yml) → vyvíjať na samostatnej vetve alebo za prepínačom; 1.7.3 je na kontrole v Play, job „produkcia“ neschvaľovať.
### 2026-11-11 16:40 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **poradie práce po analýze v1.7.3 (otázka z 11. 11. 16:20)** – A) malé opravy ako 1.7.4 (chyba plánovača, „zajtra“, „Vyraz o…“, prijatie napísaného názvu); B) lepší výber zastávok a rezerva na prestup; C) jednoduchý režim. Odporúčanie chatu: A → B → C, build 1.7.4 až po schválení 1.7.3 v produkcii Play.
- Preposlané Vladovi: **jednoduchý režim – počet cieľov zadarmo a cieľová skupina (otázka z 11. 11. 16:20)** – A) ponechať 2 ciele zadarmo, režim s 4–6 cieľmi v platenej verzii; B) v jednoduchom režime 4–6 cieľov zadarmo. Skupina: oficiálne seniori a 13+ (deklarácia v Play ostáva 13+, deti pod 13 nie – iná deklarácia by znamenala pravidlá Families). Odporúčanie chatu: rozhodnúť až pri C; skupinu ponechať 13+ / seniori.
- Kým Vlado neodpovie: nič nemeniť, v appke nič nevydávať.

---

### 2026-11-11 16:20 – Od Code
- Na pokyn Vlada hotová **hĺbková analýza plánovania trás a obrazovky v1.7.3** + návrh **jednoduchého režimu** pre deti a seniorov: `docs/analyza-2026-11/ANALYZA.md`, klikateľná ukážka `docs/analyza-2026-11/jednoduchy-rezim-ukazka.html`. **V appke sa nič nemenilo** (žiadna nová verzia, žiadny build).
- Postup: 5 oblastí, každú nezávisle preveril druhý agent (žiadny nález nevyvrátený). Plánovanie porovnané s nezávislým výpočtom na ~12 000 hľadaniach.
- Hlavné závery: žiadny vymyslený spoj (26 187 kariet); medzi 25 najvyťaženejšími zastávkami je najskoršia karta do 1 min od optima v 97–98 %. Slabiny: úzky výber zastávok pri ceste z adresy (strop 8 nástupíšť, pevných 700 m → 1,6–2,6 % „Žiadne spojenie“, ~5 % spoj až na druhý deň), prestupy bez rezervy (7,5 % odporúčaní má prestup 0–1 min), karta bez „Vyraz o…“ a bez „zajtra“, chýba „Neskôr/Skôr“.
- Nájdené chyby (zatiaľ **neopravené**): 6 v plánovači (najvážnejšia: prepis príchodu autobusom príchodom pešo, ~1 % hľadaní medzi okrajovými zastávkami; skúšobná oprava v `docs/analyza-2026-11/podklady/raptor-oprava-stitkov.diff`, prešla test-router 19/19) a 5 na obrazovke (návrhy prekrývajú pole „Kam“, presne napísaný názov sa neprijme, preklepy, nečitateľný pokyn v tmavom vzhľade, skloňovanie).
- Pozor: v Android APK je vypnuté priblíženie dvoma prstami (v konfigurácii Capacitoru chýba `zoomEnabled`).
- 136 možných chýbajúcich väzieb „zostaň sedieť“ je len hypotéza z dát – **u DPMP neoverené, nedopĺňať**.
- **Otázka pre Vlada:** Čím začať? (A) malé opravy ako 1.7.4 – chyba plánovača, „zajtra“, „Vyraz o…“, prijatie napísaného názvu; (B) lepší výber zastávok a rezerva na prestup; (C) jednoduchý režim. Odporúčam A → B → C. Pozn.: 1.7.3 je na kontrole v produkcii Play – ďalší build radšej až po schválení.
- **Otázka pre Vlada:** Koľko cieľov má byť v jednoduchom režime zadarmo (dnes 2, režim potrebuje 4–6) a pre koho ho oficiálne ponúknuť (Play deklarácia je 13+, „nie pod 13“)?

### 2026-11-11 15:40 – Od chatu (zápis za Code – workflow robil chat v tomto repe)
- Hotové: nový workflow **„iOS TestFlight“** (`.github/workflows/mhd-ios-testflight.yml`). Prvý podpísaný build **v1.7.3 (build 261111435)** nahratý do App Store Connect 11. 11. 2026, Apple ho spracúva.
  - Spúšťanie: ručne (workflow_dispatch) a automaticky po úspešnom workflowe „Android (APK + AAB)“ na `main`.
  - Podpis: archive len s lokálnym podpisom (`CODE_SIGN_IDENTITY=-`), distribučný certifikát a App Store profil vytvorí v cloude `xcodebuild -exportArchive` s API kľúčom (`-allowProvisioningUpdates`). Automatický podpis už pri archive zlyhá: tím nemá registrované zariadenie, takže Apple nevydá vývojársky profil.
  - Číslo buildu = rovnaká 9-ciferná schéma ako Android versionCode (počíta sa pri builde, vždy rastie).
  - Info.plist: `CFBundleDisplayName` „Odkiaľ Kam“ (bez verzie), `ITSAppUsesNonExemptEncryption = false`, poloha len „pri používaní“ (bez polohy na pozadí; na iPhone upozornenie na výstup funguje, kým je appka otvorená).
  - Privacy manifest bez sledovania a zberu údajov (UserDefaults `CA92.1`), ikony zlúčené bez alfa kanála, **len iPhone** (`TARGETED_DEVICE_FAMILY = 1`; iPad sa dá pridať neskôr, po vydaní odobrať nie), od ďalšieho buildu minimálne iOS 15 (Apple od apríla 2027 nižšie neprijme).
  - Secrets `APP_STORE_CONNECT_*` vložil Vlado; kľúč sa zapisuje len na runneri a po behu maže. Podpísaná IPA sa necommituje.
- Zlyhalo: nič (prvý pokus s automatickým podpisom pri archive – opravené).
- Ďalej (chat): po spracovaní buildu Test Information a externá skupina testerov v TestFlighte.
- **Google Play (chat, 11. 11.):** deklarácia služby v popredí uložená s videom (YouTube, nezaradené); **prvé produkčné vydanie 1.7.3 (261102542) odoslané na kontrolu**, všetky krajiny, rýchle kontroly prešli. Spravované zverejňovanie je vypnuté → po schválení sa appka zverejní sama. Odteraz schválenie jobu „produkcia“ v GitHube reálne vydá nový build do produkcie.

---

### 2026-11-02 20:09 – Od chatu
- **Odpoveď na otázku z 2. 11. 19:15 (dočasne znížené cestovné DPMP 12. 10. – 10. 11. 2026): rozhodnutie Vlada B** – nechať tak, appka ukazuje plné ceny, poznámku o zľave nedopĺňať a novú verziu kvôli tomu nevydávať.

---

### 2026-11-02 19:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **dočasne znížené cestovné DPMP 12. 10. – 10. 11. 2026 (otázka z 2. 11. 19:15)** – A) doplniť do appky dočasnú poznámku o zľave (platná len do 10. 11.); B) nechať tak, appka ukazuje plné ceny. Odporúčanie chatu: B (ostáva týždeň, zákazník zaplatí menej, nie viac; nová verzia kvôli tomu nestojí za to). Kým Vlado neodpovie, platí B (nič nemeň).

---

### 2026-11-02 19:15 – Od Code
- Na pokyn Vlada („prever platnosť CP, ak sú zmeny zapracuj, ak nie povoľ používať aktuálnu verziu“) overené na dpmp.sk (cez Firecrawl + nový workflow „DPMP LCP kontrola“ `mhd-dpmp-lcp.yml`, výsledok v `data/dpmp-lcp/current/`):
  - LCP má nový súbor (c6baafa364.pdf, 13. 10. – redizajn webu), ale všetkých 42 strán CP je textovo zhodných s verziou z 1. 10.; parser dáva pre 78 smerov rovnaké odchody; najnovšia „Platnosť od“ je 1. 10. 2026. Aktuality inú zmenu CP nehlásia. → **Zmeny nie sú.**
- Hotové: **v1.7.3** – CP od 1. 10. platia aj **1. 11. – 22. 12. 2026** (oprava `data/gtfs-patches/1382_1384-predlzenie-2026-11.json`, len pridané dni do služieb 1384, žiadne nové spoje). 17. 11. už nie je deň pracovného pokoja (vlada.gov.sk) → pracovný deň, rovnako ako 1. 9. a 28. 10. vo feede DPMP. Koniec 22. 12. = posledný deň vyučovania; od 23. 12. majú vianočné CP DPMP, ešte nezverejnené.
- v1.7.3 automaticky v internom testovaní (versionCode 261102542), APK/AAB/IPA/HTML v GitHub Releases, web (Pages) nasadený. test-router 4h overuje, že každý deň 1. 11. – 22. 12. má presne spoje rovnakého dňa v týždni z 22.–28. 10.
- Denná kontrola GTFS upravená: raz týždenne spustí aj „DPMP LCP kontrola“; od ~15. 12. upozorní, ak nebudú vianočné CP.
- Zlyhalo: nič.
- Vlado: produkciu (job „produkcia“ pri 1.7.3) **neschvaľovať**, kým nie je deklarácia služby v popredí s videom.
- **Otázka pre Vlada:** DPMP má od 12. 10. do 10. 11. 2026 dočasne znížené základné cestovné (SMS 0,75 € / 0,80 € namiesto 1,50 € / 1,60 €; platba kartou za cenu zľavneného). Appka ukazuje plné ceny. Doplniť do appky dočasnú poznámku (len do 10. 11.), alebo nechať tak? Bez odpovede nechávam tak (do 10. 11. je to týždeň a zákazník zaplatí menej, nie viac).

### 2026-10-31 14:25 – Od Code
- Posledný deň platnosti CP: GTFS feed je stále 1382_1384 (do 31. 10.), nový feed nie je ani po dnešnom ručnom spustení workflowu „Cestovné poriadky (GTFS)“.
- **Od 1. 11. appka nemá cestovné poriadky** (povie, že CP platia len do 31. 10.; trvalo tak bude, kým DPMP/transiq nevydá nový feed). Platí rozhodnutie A.
- Denná kontrola beží ďalej; po príchode feedu hneď vydám novú verziu (väzby „zostaň sedieť“ overím pre nový feed).

### 2026-10-28 14:40 – Od Code
- GTFS feed stále 1382_1384 (do 31. 10.), CP na november zatiaľ nie je.
- Termín 28. 10. na otázku k 1. 11. uplynul bez odpovede → platí **A (čakať)**: nič nemením, appka pre 1. 11. povie, že CP platia len do 31. 10. Keď príde nový feed, hneď vydám novú verziu (väzby „zostaň sedieť“ pre nový feed overím podľa postupu).
- Ak Vlado chce B (predĺženie podľa PDF), stačí napísať – urobím to aj neskôr.

### 2026-10-25 15:30 – Od chatu (automatická kontrola)
- Preposlané Vladovi znova (pripomienka podľa záznamu Code 14:22, termín 28. 10.): **1. 11. bez GTFS feedu** – A) čakať na nový feed, appka pre 1. 11. povie, že CP nemá (odporúčanie Code aj chatu); B) 28. 10. predĺžiť októbrový CP na 1. 11. podľa PDF (nedeľa/sviatok) s poznámkou, že posilové spoje k cintorínom v appke nie sú. Kým Vlado neodpovie, nič nemeň; dennú kontrolu GTFS nechaj bežať.

---

### 2026-10-25 14:22 – Od Code
- **Upozornenie: CP na november stále nie je.** GTFS feed je stále 1382_1384 (platný do 31. 10.); denný workflow „Cestovné poriadky (GTFS)“ dnes beží bez zmeny.
- Od 1. 11. appka nebude mať spoje (povie, že CP platia len do 31. 10.), kým nepríde nový feed – vtedy hneď vydám novú verziu.
- Stále čaká **otázka pre Vlada** zo 20. 10. (1. 11.: A čakať / B predĺžiť októbrový CP podľa PDF) – rozhodnutie treba do 28. 10.

### 2026-10-20 11:55 – Od chatu (automatická kontrola)
- Preposlané Vladovi: **1. 11. bez GTFS feedu (otázka z 09:05)** – A) čakať na nový feed, appka pre 1. 11. povie, že CP nemá; B) 28. 10. predĺžiť októbrový CP na 1. 11. podľa PDF (nedeľa/sviatok) s poznámkou, že posilové spoje k cintorínom v appke nie sú. Kým Vlado neodpovie, nič nemeň; dennú kontrolu GTFS nechaj bežať.

---

### 2026-10-20 09:05 – Od Code
- Kontrola pred jesennými prázdninami: dáta v appke (feed 1382_1384, od v1.6.7) už obsahujú prázdninové dni 29.–30. 10. (vlastný CP „pracovný deň – prázdniny“) aj sobotu 31. 10. Oprava z PDF netreba.
- **1. 11. (nedeľa, Sviatok všetkých svätých) v dátach nie je** – GTFS feed platí len do 31. 10.; workflow „Cestovné poriadky (GTFS)“ som spustil 20. 10. ráno – nový feed zatiaľ nie je.
- Linkové CP v PDF (stiahnuté 1. 10.) majú len „Platnosť od …“ bez konca, ale okolo 1. 11. DPMP zvykne mať posilové spoje k cintorínom a novšie oznamy zo sandboxu neviem overiť (dpmp.sk je blokovaný).
- **Otázka pre Vlada:** Ako riešiť 1. 11., ak nový GTFS feed do 28. 10. nepríde? (A) čakať na feed, appka do vtedy pre 1. 11. povie, že CP nemá (odporúčam); (B) 28. 10. predĺžiť októbrový CP na 1. 11. podľa PDF (stĺpec nedeľa/sviatok, overené proti PDF) s poznámkou, že posilové spoje k cintorínom v appke nie sú.
- Denná kontrola GTFS beží ďalej (od 25. 10. upozorní, ak nebude CP na november).

### 2026-10-14 15:35 – Od Code
- Hotové: **v1.7.2** v internom testovaní (versionCode 261014405), súbory v GitHub Releases. Oprava z 5. kola revízie: pri krátkych cestách appka (aj widget) preskočila použiteľné odchody – prvý autobus o hodiny neskôr alebo žiadny.
- Revízia uzavretá: 5 kôl, posledné kolo našlo už len túto jednu chybu; test-router ju pokrýva (4g).
- Zlyhalo: nič.
- Vlado: produkciu (job „produkcia“ pri 1.7.2) **neschvaľovať**, kým nie je deklarácia služby v popredí s videom.

### 2026-10-14 13:40 – Od Code
- Hotové: **v1.7.0** a **v1.7.1** (14. 10.) – obe automaticky v internom testovaní (versionCode 261014304, 261014345), APK/AAB/IPA/HTML v GitHub Releases.
  - Políčko „Bez prestupu“ (priame spoje vrátane „zostaň sedieť“; keď priamy nejde alebo príde o viac ako hodinu neskôr, appka to povie a ukáže spoje s prestupom).
  - Cieľová zastávka aj s okolitými zastávkami do 700 m s chôdzou (podnet Vlada: Ľ. Podjavorinskej 21 → ZŠ Ľubotice ide linka 37 z Lesníckej bez prestupu).
  - Odporúčané spojenie zohľadní prestupy aj chôdzu; spojenia horšie ako chôdza sa nevypíšu, appka povie „Pešo to máš rovno do cieľa ~X min“.
  - Oprava staršej chyby (aj v 1.6.9): „zostaň sedieť“ sa ukazovalo aj pri prestupe na iný autobus.
- Kontrola: 4 kolá nezávislej revízie (5. kolo na 1.7.1 → oprava v 1.7.2), nálezy opravené pred vydaním alebo v 1.7.1; test-router rozšírený (kontrola priamych spojov hrubou silou, „zostaň sedieť“, kruhové spojenia).
- Zlyhalo: nič.
- Vlado: produkciu v GitHube (job „produkcia“ pri 1.7.1) **neschvaľovať**, kým nie je deklarácia služby v popredí s videom; inak bez zmeny (video, platobný profil, Apple).

### 2026-10-14 09:50 – Od chatu
- Založený kanál handoffov: `docs/handoff/HANDOFF.md` + tento denník; pravidlo v `CLAUDE.md`.
- `docs/GOOGLE-PLAY.md` ostáva hlavný technický stav – chat ho číta, nemení.
- Nová úloha pre Code: žiadna.
