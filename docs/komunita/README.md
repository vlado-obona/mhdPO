# Komunitné hlásenia – technická dokumentácia

Stav: **vývojová vetva `komunita-hlasenia`** – nič z tohto nie je v ostrej appke ani na webe.
Funkcia je dobrovoľná (predvolene vypnutá) a appka bez nej funguje presne ako doteraz.
**Kým nie je nastavený server** (`window.KOMUNITA_BACKEND`), sa v appke vôbec neukazuje
(ani odkaz v pätičke, ani tlačidlo Nahlásiť). Testeri ju zapnú adresou `?komunita=test`
(vypnú `?komunita=off`); testovacia APK a ukážka majú testovací režim zapnutý od začiatku.

## 1. Čo funkcia robí

Počas navigácie (alebo v ukážkovej jazde) ukáže tlačidlo **📣 Nahlásiť**. Po ťuknutí sa otvorí
6 veľkých dlaždíc: 🎫 Kontrola lístkov, 🕐 Meškanie, 👥 Preplnený spoj, 🔧 Porucha vozidla,
🚧 Dopravné obmedzenie, ❄️ Nefunkčné kúrenie / klimatizácia. Druhým ťuknutím je hlásenie
odoslané (bez písania), so spojom, dátumom, linkou, smerom a plánovaným odchodom vyplneným
automaticky. Hneď po odoslaní sa dá **Zrušiť** (2 min).

Ostatní cestujúci v **tom istom vozidle** (rovnaký spoj, prípadne jeho pokračovanie „zostaň
sedieť“ pod inou linkou) vidia hlásenie v paneli cesty a dostanú upozornenie, napr.:

> Linka 38 – smer Sídlisko III. Cestujúci hlásia kontrolu cestovných lístkov. Potvrdené dvoma
> cestujúcimi pred 1 minútou. Priprav si platný cestovný lístok.

| Stav | Farba | Kedy |
|---|---|---|
| nepotvrdené | oranžová | prvé hlásenie |
| potvrdené | červená | ďalší (iný) cestujúci ťukne „Potvrdzujem“; každé ďalšie potvrdenie obnoví platnosť |
| sporné | sivá | 1× „Už neplatí“ |
| odstránené | – | 2× „Už neplatí“ (alebo 3 nahlásenia zneužitia) |
| vypršané | – | kontrola bez potvrdenia po 5 min; ostatné podľa druhu; vždy koniec spoja + 30 min |

Všetky hranice sú v tabuľke `komunita.config` (riadok `pravidla`) – menia sa bez novej verzie appky.

## 2. Architektúra

```
appka (mhd-app/community.js)                      server (Supabase alebo backend/local)
 ├ identita spoja z cestovného poriadku   ── RPC ──▶ public.komunita_report / _vote / _events …
 │  (trip_id, trip_key, run_key)                     │  SECURITY DEFINER, RLS bez politík
 ├ poloha len lokálne → near = true/false/null       │  všetko rozhodovanie (stav, platnosť,
 ├ dopyt každých 30 s len počas cesty                │  limity, dôvera, blokovanie) na serveri
 └ lokálne notifikácie (LocalNotifications)          └ pg_cron: komunita.expire() každú minútu
```

**Identita spoja** (`community.js → identity()`):
- `trip_id` z GTFS – `build-data.mjs` ho zachová v datasete, `raptor.js` ho dá do úseku jazdy (`tid`),
- `trip_key = dátum|linka|prvá zastávka|posledná zastávka|odchod z prvej zastávky (s)` – stabilné
  aj pri inom `trip_id` po aktualizácii dát,
- `run_key` = `trip_key` prvého spoja v reťazi „zostaň sedieť“ (vozidlo pokračuje pod inou linkou),
- dátum prevádzky = dátum vyhľadávania + `leg.day` (nočné spoje po polnoci patria k predošlému dňu),
  čas po 24:00 sa prepočíta v časovom pásme Europe/Bratislava.

**Kedy appka upozorní** (`relevant()`):
- v spoji (fáza „jazda“) – vždy pri hlásení s rovnakým `run_key`,
- na zastávke – len ak je spoj **jednoznačný** (žiadny iný spoj tej istej linky a smeru do ±10 min);
  inak nie (napr. pri intervalovej doprave),
- iné vozidlo tej istej linky ani opačný smer sa nikdy nezobrazí (iný `run_key`),
- každé hlásenie upozorní len raz (pamäť v `sessionStorage`), vlastné hlásenia neupozorňujú.

**Prečo dopytovanie, nie Realtime/FCM** – hlásenia sa načítavajú len počas cesty (30 s,
pri skrytej appke 60 s, ~1 kB). Je to lacnejšie (žiadne trvalé spojenia), funguje rovnako na
webe/Androide/iOS a nepotrebuje Firebase (FCM by pridal Device ID do Data safety, Firebase projekt
a serverový kľúč). Realtime aj FCM sa dajú doplniť neskôr bez zmeny databázy.

**Offline** – bez internetu sú komunitné funkcie vypnuté (dlaždice neaktívne, text v paneli),
vyhľadávanie a navigácia bežia ďalej. Hlásenia sa **neukladajú do fronty** – po obnovení
internetu sa nič zastarané neodošle. Výpadok servera = rovnaké správanie (časový limit 8 s).

## 3. Súbory

| Súbor | Obsah |
|---|---|
| `backend/supabase/migrations/20261217120000_komunita.sql` | schéma `komunita`, RLS, RPC, expirácia, pg_cron |
| `backend/local/shim.sql` | náhrada Supabase (roly anon/authenticated, `auth.users`, `auth.uid()`) pre čistý PostgreSQL |
| `backend/local/server.mjs` | lokálny server s rovnakým API ako Supabase (`/auth/v1/signup`, `/auth/v1/token`, `/rest/v1/rpc/*`) |
| `backend/local/test-backend.mjs` | 53 scenárov nad databázou |
| `mhd-app/community.js` | celý klient (UI, identita spoja, upozornenia, simulácia, testovací server) |
| `scripts/mhd/test-komunita-id.mjs` | testy identity spoja (node, 17) |
| `scripts/mhd/test-komunita-ui.cjs` | testy v prehliadači (Playwright, 54) – simulácia aj skutočný server |
| `.github/workflows/mhd-komunita-apk.yml` | testovacia APK (len vývojová vetva, debug kľúč, artefakt) |

## 4. Spustenie lokálne

```bash
# databáza (PostgreSQL 16)
createdb komunita_test
psql -d komunita_test -f backend/local/shim.sql -f backend/supabase/migrations/20261217120000_komunita.sql
# server (port 8787)
cd backend/local && npm ci && PGDATABASE=komunita_test PORT=8787 node server.mjs
# appka (port 8765)
cd mhd-app && python3 -m http.server 8765
```

V appke: pätička → **📣 Komunitné hlásenia** → *Testovací režim*. Bez adresy servera beží
**simulácia v telefóne** (tlačidlá „Iný cestujúci nahlási / potvrdí / už neplatí / posunúť čas“).
Po zadaní adresy `http://127.0.0.1:8787` ide všetko na lokálny server – viac používateľov
= viac okien prehliadača v anonymnom režime.

Testy: `node scripts/mhd/test-komunita-id.mjs`, `node backend/local/test-backend.mjs`
(ako používateľ s prístupom k databáze), `node scripts/mhd/test-komunita-ui.cjs`
(54 kontrol; premenné `ONLY=0..6`, `FAST=1` preskočí 62 s meranie batérie).

## 5. Nasadenie na Supabase (keď Vlado rozhodne)

1. Projekt v regióne EÚ (Frankfurt). Free na skúšku, Pro na ostrú prevádzku (zálohy, bez uspania).
2. Database → Extensions: zapnúť **pg_cron** (pred migráciou – migrácia si naplánuje `komunita.expire()`).
3. SQL Editor (alebo `supabase db push`): spustiť `backend/supabase/migrations/20261217120000_komunita.sql`
   (bez `shim.sql` – to je len náhrada Supabase).
4. Authentication → Sign In / Providers: zapnúť **Anonymous sign-ins**. Odporúčané: CAPTCHA
   (Turnstile/hCaptcha) – vyžaduje doplniť token do `/auth/v1/signup` v appke (zatiaľ nie je).
   Pozor: Supabase obmedzuje anonymné prihlásenia na 30/h z jednej IP – mobilní operátori
   (CGNAT) môžu mať veľa ľudí za jednou IP; limit sa dá zvýšiť v Auth → Rate Limits.
5. API settings → Exposed schemas: ponechať len `public` (schéma `komunita` sa nevystavuje).
6. Do appky ide **len** URL projektu a **anon (publishable) kľúč** – `window.KOMUNITA_BACKEND = { url, anonKey }`.
   `service_role` kľúč, heslo databázy ani JWT secret nikdy nejdú do appky ani do repozitára.
7. Overenie: spustiť `test-backend.mjs` proti kópii (nie ostrému projektu) a prejsť testovaciu APK.

## 6. Odhad mesačných nákladov

Predpoklady (odhad, nie meranie z prevádzky): aktívny používateľ so zapnutou funkciou má
~2 cesty denne po ~20 min → ~80 dopytov denne × ~1 kB ≈ **2,4 MB mesačne**. Ceny podľa
verejného cenníka Supabase zisteného pri príprave (december 2026) – **pred objednaním overiť**.

| Aktívni používatelia (MAU) | Prenos dát / mes. | Dopyty v špičke | Plán | Cena / mes. |
|---|---|---|---|---|
| 1 000 | ~2,4 GB | ~3/s | Free (50k MAU, 5 GB prenos) – na test; na ostro Pro | 0 $ (test) / 25 $ |
| 10 000 | ~24 GB | ~30/s | Pro (100k MAU, 250 GB prenos) | 25 $ |
| 50 000 | ~120 GB | ~170/s | Pro, prípadne väčší výpočtový stupeň | 25–45 $ |

FCM (push) je zadarmo, ale nie je implementovaný. Realtime namiesto dopytovania by pri 50k MAU
stál podľa odhadu ~45 $/mes. (limit súčasných spojení). Žiadna platená služba nebola objednaná.

## 7. Ochrana proti zneužitiu (na serveri)

- pseudonymný účet bez registrácie (anonymné prihlásenie), žiadne meno/e-mail/telefón,
- limity: 6 hlásení/h, min. 30 s medzi hláseniami, 40 hlasov/h, hlasovať až 60 s po vzniku účtu,
- jeden hlas na hlásenie, vlastné hlásenie sa nedá potvrdiť,
- dôvera (štart 50): +2 za potvrdené, −10 za odstránené, −20 za nahlásené zneužitie;
  pod 35 sa hlásenia ukazujú len autorovi („tieňové“), pod 20 blokovanie na 24 h,
  3 odstránené hlásenia za 24 h = podozrivé správanie,
- nahlásenie zneužitia (3× = odstránenie) a skrytie autora pre seba,
- poloha: appka posiela len `near = áno/nie/neznáme` (či je pri spoji podľa GPS v telefóne), nikdy súradnice,
- uchovávanie: hlásenia 48 h, neaktívne účty 180 dní; „Zmazať môj komunitný účet“ v appke.

## 8. Obmedzenia a riziká

- **Kategória „Kontrola lístkov“** – riziko vyradenia z obchodov a reputačné riziko (podrobne
  v `PODMIENKY-A-SUKROMIE.md`). Dá sa vypnúť bez novej verzie appky odstránením z `komunita.config`
  (appka ponúkne na nahlásenie len druhy, ktoré server povoľuje, a server iné odmietne) – odporúčame spustiť najprv bez nej.
- **Zamknutý telefón** – upozornenie je lokálna notifikácia, ktorú vytvorí bežiaca appka.
  V prehliadači overené (skrytá stránka); na Androide treba overiť testovacou APK, či WebView počas
  sledovania cesty pri zamknutom displeji dopytuje (sledovanie beží ako služba v popredí).
  Na iPhone pri zamknutom displeji appka nebeží → upozornenie príde až po odomknutí (bez FCM/APNs).
- **Jednoduchý režim** (`simple.js` na vetve `jednoduchy-rezim`) zatiaľ komunitné hlásenia nemá.
- Identifikácia spoja je podľa cestovného poriadku; ID vozidla (`vehicle_id`) je pripravené,
  ale DPMP ho verejne neposkytuje.
- CAPTCHA pri anonymnom prihlásení nie je implementovaná (odporúčaná pred spustením).
