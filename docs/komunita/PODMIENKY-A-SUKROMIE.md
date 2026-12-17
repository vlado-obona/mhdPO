# Komunitné hlásenia – obchody, právo, súkromie (podklady na rozhodnutie)

> Toto je rešerš a návrh textov, **nie právne stanovisko**. Pred spustením odporúčame krátku
> konzultáciu so slovenským advokátom (najmä kategória „Kontrola lístkov“) a stručné DPIA.

## 1. Pravidlá obchodov (zistené pri príprave, december 2026)

**Google Play – obsah vytváraný používateľmi (UGC)** vyžaduje:
- podmienky používania, ktoré používateľ prijme pred tvorbou obsahu → *dialóg súhlasu v appke + odkaz na podmienky*,
- nahlásenie nevhodného obsahu v appke → *⋯ → „Nahlásiť zneužitie“*,
- zablokovanie používateľa → *⋯ → „Skryť hlásenia tohto autora“*,
- priebežnú moderáciu → *automaticky: vyvrátenie, nahlásenia, dôvera, blokovanie (server)*.

**Apple App Store**:
- 1.2 (UGC): filtrovanie, nahlásenie, blokovanie, **zverejnený kontakt** → kontakt je v zásadách
  (info@operatorsystem.sk), *treba ho uviesť aj v podmienkach komunitných hlásení*,
- 5.1.1(v): ak appka vytvára účet, musí ponúknuť **zmazanie účtu v appke** → *„Zmazať môj komunitný účet“*,
- 1.4.4 (analógia): appky smú zobrazovať policajné kontroly (DUI) len ak ich zverejnila polícia.
  Hlásenie revízorov to doslova nie je, ale recenzent to tak môže vyložiť.

**Riziko kategórie „Kontrola lístkov“**: rešerš našla podobnú appku FreiFahren (Berlín), ktorá
zdieľa hlásenia o kontrolách; jej aktuálny stav v obchodoch treba pred rozhodnutím overiť.

| Riziko | Odhad | Poznámka |
|---|---|---|
| trestnoprávne | nízke | v slovenskom práve sme nenašli výslovný zákaz upozorňovania na kontroly |
| občianskoprávne (dopravca) | nízke až stredné | napr. nárok dopravcu pri preukázateľnej škode |
| reputačné (DPMP, mesto) | stredné | appka je neoficiálna, ale používa dáta DPMP |
| vyradenie z obchodu | stredné až vysoké | najmä Apple; odvolanie trvá dni až týždne |

**Odporúčanie**: spustiť najprv bez „Kontroly lístkov“ (vypína sa na serveri v `komunita.config`
bez novej verzie appky) a doplniť ju až po konzultácii s advokátom, prípadne aj s DPMP.

## 2. GDPR

- Pseudonymný identifikátor účtu je **osobný údaj** (dá sa spojiť s hláseniami jedného zariadenia).
- Právny základ: **súhlas** (čl. 6 ods. 1 písm. a) – funkcia je dobrovoľná, zapína sa dialógom súhlasu.
- Na server ide: identifikátor účtu, druh hlásenia, spoj (linka, smer, dátum, plánovaný odchod,
  ID spoja z cestovného poriadku), čas, hlasy, príznak „pri spoji podľa polohy áno/nie/neznáme“.
- **Nejde**: poloha (súradnice), meno, e-mail, telefón, fotky, text, história pohybu.
  IP adresu vidí prevádzkovateľ servera (Supabase) pri každom spojení – v databáze sa neukladá.
- Uchovávanie: hlásenia a hlasy 48 h, účet po 180 dňoch nečinnosti; zmazanie kedykoľvek v appke.
- Sprostredkovateľ: Supabase (zmluva o spracúvaní – DPA – je súčasťou ich podmienok), región EÚ.
- Odporúčané: stručné **DPIA** (posúdenie vplyvu) – hlásenia z konkrétneho spoja v konkrétnom čase.

## 3. Google Play – Data safety (zmeny po spustení)

Dnes: „nezbiera žiadne údaje“. So zapnutými komunitnými hláseniami treba uviesť:

| Kategória | Typ | Zbierané | Zdieľané | Účel | Voliteľné |
|---|---|---|---|---|---|
| Osobné identifikátory | User IDs (pseudonymný účet) | áno | nie | funkčnosť appky, prevencia podvodov | áno |
| Aktivita v appke | App interactions (hlasy, nahlásenia zneužitia) | áno | nie | funkčnosť, prevencia podvodov | áno |
| Aktivita v appke | Other user-generated content (druh hlásenia v spoji) | áno | nie | funkčnosť appky | áno |

- Šifrovanie pri prenose: áno (HTTPS). Žiadosť o zmazanie: áno (v appke).
- Poloha: **nezbiera sa** (vyhodnotí sa v telefóne, odosiela sa len áno/nie) – overiť s Google pri vyplnení.
- Device ID: len ak by sa doplnil FCM (zatiaľ nie).

## 4. Apple – App Privacy

- Identifiers → **User ID** – Linked to user: áno (pseudonymný účet), Tracking: nie, účel App Functionality.
- User Content → **Other User Content** – Linked: áno, Tracking: nie, účel App Functionality.
- Usage Data → **Product Interaction** – Linked: áno, Tracking: nie, účel App Functionality.
- Location: nie (len lokálne vyhodnotenie).

## 5. Návrh: Podmienky komunitných hlásení (text do appky / na web)

1. Komunitné hlásenia sú dobrovoľná funkcia. Zapneš ju súhlasom s týmito podmienkami, vypneš kedykoľvek v nastaveniach.
2. Hlásenia sú **informatívne** a pochádzajú od iných cestujúcich. Nie sú oficiálnou informáciou
   dopravcu ani mesta; prevádzkovateľ nezodpovedá za ich správnosť.
3. Hlás len to, čo práve vidíš v spoji, ktorým cestuješ. Zakázané sú vymyslené hlásenia, opakované
   zneužívanie a pokusy obísť obmedzenia.
4. Hlásenie obsahuje len druh udalosti a spoj z cestovného poriadku. Appka neumožňuje písať text,
   pridávať fotky ani opisovať osoby.
5. Hlásenie, ktoré iní cestujúci vyvrátia alebo nahlásia, sa odstráni. Pri opakovanom zneužití sa
   hlásenia účtu dočasne nezobrazujú alebo sa účet zablokuje.
6. **Platný cestovný lístok je vždy povinný.** Hlásenia nie sú návodom na cestovanie bez lístka.
7. Kontakt a nahlásenie problému: info@operatorsystem.sk.

## 6. Návrh: sekcia zásad ochrany súkromia

Pripravená priamo v `web/sukromie/index.html#komunita` na tejto vývojovej vetve (zverejní sa až
zlúčením do `main`). Zároveň upravený bod „Stručne“ – „nezbierame žiadne údaje“ platí len pri
vypnutých komunitných hláseniach.
