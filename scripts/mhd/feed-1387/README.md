# Feed DPMP 1387 – most od 19. 12. 2026, „zostaň sedieť“, bežný CP do 30. 6. 2027

GTFS feed DPMP 1387 (16. 12. 2026) má nové CP od 13. 12. 2026 aj vianočné dni (24. 12. vlastný CP,
23. 12. a 28.–30. 12. prázdniny, 25.–27. 12. nedeľa, 31. 12. sobota), ale končí 31. 12. 2026, nemá väzby
„zostaň sedieť“ a linky 27/43 má v pracovné dni, soboty a nedele s obchádzkou cez Budovateľskú aj po
obnovení premávky po moste pápeža Františka (DPMP od 19. 12. 2026, `data/dpmp-lcp/current/news-subory/oznam14122026.pdf`).

`gen-patch-1387.mjs` vytvorí opravu `data/gtfs-patches/1387-dpmp-most-vazby-predlzenie.json`
(platí len pre feed 1387) a report `data/dpmp-lcp/2026-12-13/report-1387.json`:

- do 18. 12. linky 27/43 a školské spoje P, R podľa feedu (obchádzka),
- od 19. 12. linky 27/43 pôvodnou trasou cez Mestskú halu (spoje z PR/SD feedu, overené proti prvej verzii
  LCP od 13. 12. 2026 – `data/dpmp-lcp/2026-12-13/po-moste-lcp-v1.json`), školský spoj P cez Železničnú
  stanicu a Škultétyho, spoj R sa ruší,
- väzby „zostaň sedieť“ z vysvetliviek LCP „ďalej ako linka N“ (nevyriešené v reporte),
- od 1. 1. 2027 bežný CP z feedu podľa `data/dpmp-lcp/2026-12-13/holidays.json`.

Spustenie z koreňa repozitára: `node scripts/mhd/feed-1387/gen-patch-1387.mjs`, potom
`node scripts/mhd/build-data.mjs` a `node scripts/mhd/test-router.mjs` (test 4k).
