# Feed DPMP 1388 – „zostaň sedieť“, bežný CP do 30. 6. 2027

GTFS feed DPMP 1388 (21. 12. 2026) platí 19. 12. 2026 – 31. 3. 2027. Už má:
- linky 27/43 a školský spoj P po otvorení mosta pápeža Františka (cez Mestskú halu, P cez Železničnú stanicu
  a Škultétyho), spoj R zrušený – zhodné s LCP DPMP platným od 19. 12. 2026,
- vianočné dni (24. 12. vlastný CP, 25.–27. 12. nedeľa, 31. 12. sobota), prázdniny a sviatky do 31. 3. 2027
  (8. 1. 2027 podľa feedu prázdninový CP),
- opravené spoje oproti 1387: linka 34 6:03 cez Budovateľskú/Pekárne/Priemyselné centrum na Škultétyho
  (LCP „po Priem. cen., ďalej ako 43“), linka 41 7:20 až na Veľkú poštu, jemné časy linky 13 6:45 a 39 7:05.

Nemá väzby „zostaň sedieť“ a končí 31. 3. 2027. `gen-patch-1388.mjs` vytvorí opravu
`data/gtfs-patches/1388-dpmp-vazby-predlzenie.json` (platí len pre feed 1388) a report
`data/dpmp-lcp/2026-12-13/report-1388.json`:

- väzby „zostaň sedieť“ z vysvetliviek LCP od 19. 12. 2026 „ďalej ako linka N“
  (`data/dpmp-lcp/2026-12-13/lcp-2026-12-19.json`, parser `scripts/mhd/cp-2026-12-13/lcp-parse2.py`),
- od 1. 4. 2027 bežný CP z feedu podľa `data/dpmp-lcp/2026-12-13/holidays.json` (do 30. 6. 2027),
- linka 37 popoludní 23. – 31. 12. 2026 nepremáva (oznam DPMP o premávke vo vianočnom období,
  `data/dpmp-lcp/current/news-subory/oznamvianoce2026.pdf`): spoj 14:40 Hinrichs → Železničná stanica
  z prázdninového CP sa 23., 28., 29. a 30. 12. vynechá.

Spustenie z koreňa repozitára: `node scripts/mhd/feed-1388/gen-patch-1388.mjs`, potom
`node scripts/mhd/build-data.mjs` a `node scripts/mhd/test-router.mjs` (test 4l).
