# CP DPMP od 13. 12. 2026 – oprava z PDF (kým nevyjde GTFS feed)

DPMP 7. 12. 2026 zverejnil nové linkové CP od 13. 12. 2026 len ako PDF
(`data/dpmp-lcp/current/news-subory/LCP`). GTFS feed s nimi do 10. 12. neprišiel,
preto sa CP prepísali z PDF do opravy `data/gtfs-patches/1385_1386-dpmp-2026-12-13.json`
(platí len pre feed 1385_1386; keď príde nový feed, preskočí sa).

- `lcp-parse2.py` – parser LCP (opravená kópia `scripts/mhd/lcp-parse.py`: nástupištia, pásma,
  vysvetlivky v novom rozložení, N1/N2) → `data/dpmp-lcp/2026-12-13/new2.json` (a `old2.json` pre LCP 1.10.2026)
- `school-parse.py` – strana „Školské spoje platné od 13. 12. 2026“ → `school.json`
- `gen-patch-2026-12-13.mjs` + `lib.mjs` – generátor opravy; kalendár z `data/dpmp-lcp/2026-12-13/holidays.json`
  (dni pracovného pokoja podľa zákona 241/1993 Z. z., prázdniny Prešovský kraj podľa MŠ SR – zdroje v súbore)
- `data/dpmp-lcp/2026-12-13/report-2026-12-13.json` – čo sa nedalo spraviť presne (`unhandled`, ~1 % odchodov),
  čo je odvodené (`uncertain`), nevyriešené väzby (`unresolvedLinks`)

Pravidlo DPMP: čas na zastávke = odchod z prvej zastávky + posun uvedený pred názvom zastávky.
PDF uvádza najdlhšie jazdné doby („Kratší čas jazdy … do 6:00, po 19:00 a cez víkend“).
Linky 27, 43 a školské spoje P, R: podľa aktualizovaného LCP z 10. 12. 2026 (obchádzka, kým sa neotvorí most na Jána Pavla II. – DPMP predpokladá od 19. 12. 2026; CP pre stav po otvorení zatiaľ nezverejnil).

Generátor bol spúšťaný z pracovného adresára (cesty `--root`, `--holidays`, `--out` ako parametre).
