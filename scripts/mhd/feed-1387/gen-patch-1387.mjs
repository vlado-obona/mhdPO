#!/usr/bin/env node
// Oprava GTFS feedu DPMP 1387 (13. 12. – 31. 12. 2026):
//
//   node scripts/mhd/feed-1387/gen-patch-1387.mjs [--root .]
//   → data/gtfs-patches/1387-dpmp-most-vazby-predlzenie.json
//   → data/dpmp-lcp/2026-12-13/report-1387.json
//
// Čo feed 1387 nemá a oprava dopĺňa (nič sa nevymýšľa, zdroje v poznámkach):
//
// 1) Most pápeža Františka (Ul. Jána Pavla II.) — DPMP, oznam14122026.pdf: od soboty 19. 12. 2026
//    sa linky 27 a 43 vracajú na pôvodné trasy (zastávka Mestská hala), školský spoj P ide znovu cez
//    Železničnú stanicu a Škultétyho, školský spoj R sa ruší.
//    Feed 1387 má linky 27/43 s obchádzkou v službách PD, SO, NE (platia aj po 19. 12.), pôvodnú trasu
//    len v PR a SD. Preto:
//      • spoje 27/43 a R zo služieb PD/NE (a pôvodný spoj P z PD) platia už len do 18. 12.
//        (kópie so službou m1387_PD 14.–18. 12., m1387_NE 13. 12.); spoje 27/43 zo SO sa nepoužijú,
//      • od 19. 12. v pracovné dni: linky 27/43 = kópie spojov 27/43 z PR feedu 1387 (pôvodná trasa) —
//        overí sa, že ich odchody sú presne odchody z prvej verzie LCP od 13. 12. 2026 (7. 12., stav po
//        otvorení mosta, data/dpmp-lcp/2026-12-13/po-moste-lcp-v1.json) v stĺpci „pracovný deň-školský“,
//      • od 19. 12. cez víkend a sviatky: linka 27 = spoje zo služby SD feedu 1387 (pôvodná trasa,
//        víkendové jazdné doby, 7:05–15:25), chýbajúce odchody 17:05, 19:05, 17:25, 19:25 z LCP v1 =
//        posledný spoj SD toho istého smeru posunutý na odchod z LCP (rovnaké jazdné doby),
//      • od 19. 12. školský spoj P podľa LCP v1 (strana „Školské spoje platné od 13. 12. 2026“) — časy
//        zo školského CP, zastávky Košická/Železničná stanica/Škultétyho/Mestská hala podľa spojov feedu
//        idúcich tým istým úsekom (linky 10/19/39 Chalupkova → Košická, linka 43 Žel. stanica → Pod
//        Kamennou baňou).
// 2) „Zostaň sedieť“ — vysvetlivky LCP „ďalej ako linka N“ (LCP od 13. 12. 2026 aktualizovaný 10. 12.;
//    pre 27/43 po otvorení mosta LCP v1): spoj linky L s odchodom podľa LCP → spoj linky N tej istej
//    služby, ktorý začína na konečnej zastávke spoja L (to isté meno alebo do 250 m) 0–5 min po príchode;
//    ak nie je práve jeden taký, väzba sa nevytvorí (report → unresolvedLinks).
// 3) Pokračovanie po konci feedu (1. 1. – 30. 6. 2027): pracovné dni → PD, pracovné dni počas školských
//    prázdnin (Prešovský kraj) → PR, soboty → SO, nedele a dni pracovného pokoja → NE
//    (data/dpmp-lcp/2026-12-13/holidays.json; rozhodnutie Vlada 7. 12. 2026: kým DPMP nezverejní iné CP,
//    platí bežný CP).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGtfs, sec, hms, clean, nameEq } from '../cp-2026-12-13/lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.');
const OUT = join(ROOT, 'data/gtfs-patches/1387-dpmp-most-vazby-predlzenie.json');
const REPORT = join(ROOT, 'data/dpmp-lcp/2026-12-13/report-1387.json');
const G = loadGtfs(join(ROOT, 'data/gtfs-presov'));
if (G.feed.feed_version !== '1387') throw new Error(`feed ${G.feed.feed_version}, čakám 1387`);
const LCP = JSON.parse(readFileSync(join(ROOT, 'data/dpmp-lcp/2026-12-13/new2.json'), 'utf8'));
const V1 = JSON.parse(readFileSync(join(ROOT, 'data/dpmp-lcp/2026-12-13/po-moste-lcp-v1.json'), 'utf8'));
const HOL = JSON.parse(readFileSync(join(ROOT, 'data/dpmp-lcp/2026-12-13/holidays.json'), 'utf8'));
const report = { checks: [], removed: 0, added: {}, links: 0, unresolvedLinks: [], calendar: {} };
const must = (cond, msg) => { if (!cond) throw new Error(msg); report.checks.push(msg); };

const stopName = (id) => clean(G.stops.get(id).stop_name);
const ll = (id) => [Number(G.stops.get(id).stop_lat), Number(G.stops.get(id).stop_lon)];
const dist = (a, b) => {
  const [la1, lo1] = ll(a), [la2, lo2] = ll(b), r = Math.PI / 180;
  return Math.hypot((lo2 - lo1) * r * Math.cos(((la1 + la2) / 2) * r), (la2 - la1) * r) * 6371000;
};
const sv = (t) => t.service_id;
const tripsOf = (route, service) => [...G.trips.values()].filter((t) => t.route_id === route && sv(t) === service);
const firstDep = (st) => sec(st[0].departure_time);
const pdfTime = (d) => d.h * 3600 + d.m * 60;
const hhmm = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;

// trip v tvare opravy: [stop_id, arrival, departure]
const toPatch = (t, st, over = {}) => ({
  route_id: t.route_id, service_id: t.service_id, trip_id: t.trip_id, trip_headsign: t.trip_headsign || '',
  direction_id: t.direction_id ?? '', shape_id: t.shape_id || '',
  stop_times: st.map((r) => [r.stop_id, r.arrival_time, r.departure_time]), ...over,
});
const shift = (st, d) => st.map((r) => ({ ...r, arrival_time: hms(sec(r.arrival_time) + d), departure_time: hms(sec(r.departure_time) + d) }));

const removeTrips = [];
const addTrips = [];

// ── 1) most ───────────────────────────────────────────────────────────
const BRIDGE_LINES = ['27', '43'];
// a) obchádzkové spoje 27/43 (PD, NE, SO), R (PD) a P (PD) z feedu → do 18. 12.
for (const service of ['1387_PD', '1387_NE', '1387_SO']) {
  for (const route of [...BRIDGE_LINES, ...(service === '1387_PD' ? ['R', 'P'] : [])]) {
    for (const t of tripsOf(route, service)) {
      const st = G.ST.get(t.trip_id);
      if (BRIDGE_LINES.includes(route)) must(!st.some((r) => /Mestská hala/.test(stopName(r.stop_id))), `${t.trip_id} (${route}, ${service}) nejde cez Mestskú halu (obchádzka)`);
      removeTrips.push(t.trip_id);
      if (service === '1387_SO') continue; // SO platí 19. 12. a 31. 12. — vtedy už je most otvorený
      const ns = service === '1387_PD' ? 'm1387_PD' : 'm1387_NE';
      addTrips.push(toPatch(t, st, { service_id: ns, trip_id: `m_${t.trip_id}` }));
    }
  }
}
must(tripsOf('R', '1387_PR').length + tripsOf('R', '1387_SO').length + tripsOf('R', '1387_NE').length + tripsOf('R', '1387_SD').length === 0, 'školský spoj R je len v PD');

// b) pracovné dni od 19. 12.: 27/43 = spoje z PR (pôvodná trasa), overené proti LCP v1
const v1Page = (line, start) => V1.lcpPages.find((p) => p.line === line && clean(p.start) === start);
for (const route of BRIDGE_LINES) {
  const pr = tripsOf(route, '1387_PR');
  const pages = V1.lcpPages.filter((p) => p.line === route);
  const want = pages.flatMap((p) => p.deps.school.map(pdfTime)).sort((a, b) => a - b);
  const wantHol = pages.flatMap((p) => p.deps.holiday.map(pdfTime)).sort((a, b) => a - b);
  const got = pr.map((t) => firstDep(G.ST.get(t.trip_id))).sort((a, b) => a - b);
  must(JSON.stringify(want) === JSON.stringify(wantHol), `LCP v1: linka ${route} má rovnaké odchody v pracovný deň-školský aj prázdniny`);
  must(JSON.stringify(got) === JSON.stringify(want), `feed 1387 PR: odchody linky ${route} (${got.length}) = LCP v1 stav po otvorení mosta (${want.map(hhmm).join(' ')})`);
  for (const t of pr) addTrips.push(toPatch(t, G.ST.get(t.trip_id), { service_id: 'o1387_PD', trip_id: `o_PD_${t.trip_id}` }));
}

// c) víkendy a sviatky od 19. 12.: linka 27 zo SD (+ chýbajúce popoludňajšie odchody)
{
  const sd = tripsOf('27', '1387_SD').map((t) => ({ t, st: G.ST.get(t.trip_id) }));
  for (const { st } of sd) must(st.some((r) => /Mestská hala/.test(stopName(r.stop_id))), 'SD linka 27 ide cez Mestskú halu');
  for (const page of V1.lcpPages.filter((p) => p.line === '27')) {
    // strana „Terchovská“ (smer Hviezdna) má cez víkend spoje „Z“ zo zastávky Za Kalváriou
    const deps = page.deps.weekend.map(pdfTime);
    const sameDir = sd.filter(({ st }) => clean(stopName(st.at(-1).stop_id)) === clean(page.smer));
    must(sameDir.length > 0, `SD linka 27 smer ${page.smer}: spoje existujú`);
    for (const dep of deps) {
      const exact = sameDir.find(({ st }) => firstDep(st) === dep);
      const tpl = exact || sameDir.reduce((a, b) => (firstDep(b.st) > firstDep(a.st) ? b : a));
      const st = exact ? tpl.st : shift(tpl.st, dep - firstDep(tpl.st));
      if (!exact) report.checks.push(`linka 27 smer ${page.smer} ${hhmm(dep)} (víkend, LCP v1): spoj SD ${tpl.t.trip_id} posunutý o ${(dep - firstDep(tpl.st)) / 60} min`);
      addTrips.push(toPatch(tpl.t, st, { service_id: 'o1387_SN', trip_id: `o_SN_27_${clean(page.smer).replace(/\W+/g, '')}_${hhmm(dep).replace(':', '')}` }));
    }
    must(sameDir.every(({ st }) => deps.includes(firstDep(st))), `SD linka 27 smer ${page.smer}: všetky odchody sú v LCP v1 (víkend)`);
  }
  for (const route of ['43']) must(V1.lcpPages.filter((p) => p.line === route).every((p) => p.deps.weekend.length === 0), 'linka 43 cez víkend nepremáva (LCP v1)');
}

// d) školský spoj P od 19. 12. podľa LCP v1
{
  const P = V1.school.find((x) => x.letter === 'P');
  const feedP = tripsOf('P', '1387_PD');
  must(feedP.length === 1, 'feed 1387 má jeden školský spoj P');
  const fst = G.ST.get(feedP[0].trip_id);
  const byName = new Map(fst.map((r) => [stopName(r.stop_id), r.stop_id]));
  // úsek Chalupkova → Košická: zastávka, na ktorú ide linka 39 z Chalupkovej
  const nextAfter = (route, fromId, nameRe) => {
    const ids = new Set();
    for (const t of [...G.trips.values()].filter((x) => x.route_id === route)) {
      const st = G.ST.get(t.trip_id);
      st.forEach((r, i) => { if (r.stop_id === fromId && st[i + 1] && nameRe.test(stopName(st[i + 1].stop_id))) ids.add(st[i + 1].stop_id); });
    }
    must(ids.size === 1, `linka ${route}: po zastávke ${stopName(fromId)} ide jediná zastávka ${nameRe}`);
    return [...ids][0];
  };
  const chal = byName.get('Chalupkova');
  const kos = nextAfter('39', chal, /^Košická/);
  // úsek Železničná stanica → Škultétyho → Mestská hala → Pod Kamennou baňou: linka 43 (PR)
  const t43 = tripsOf('43', '1387_PR').map((t) => G.ST.get(t.trip_id)).find((st) => stopName(st[0].stop_id) === 'Železničná stanica');
  must(t43 && ['Železničná stanica', 'Škultétyho', 'Mestská hala', 'Pod Kamennou baňou'].every((n, i) => stopName(t43[i].stop_id) === n), 'linka 43 (PR) ide Žel. stanica → Škultétyho → Mestská hala → Pod Kamennou baňou');
  const seg = Object.fromEntries(t43.slice(0, 4).map((r) => [stopName(r.stop_id), r.stop_id]));
  must(seg['Pod Kamennou baňou'] === byName.get('Pod Kamennou baňou'), 'P a linka 43 majú tú istú zastávku Pod Kamennou baňou');
  const ids = { ...Object.fromEntries(byName), Košická: kos, ...seg };
  const st = P.stops.map((s) => {
    const id = [...Object.keys(ids)].find((n) => nameEq(clean(s.name), n, { decl: true }) || nameEq(s.name.replace('Kam.', 'Kamennou'), n));
    must(id, `LCP v1 spoj P: zastávka ${s.name} → ${id}`);
    const tm = hms(sec(`${s.time}:00`));
    return { stop_id: ids[id], arrival_time: tm, departure_time: tm };
  });
  must(st.length === 22 && st[0].departure_time === '07:09:00' && st.at(-1).departure_time === '07:51:00', 'spoj P (LCP v1): 22 zastávok, Sibírska 7:09 → ZŠ Prostějovská 7:51');
  addTrips.push(toPatch(feedP[0], st, { service_id: 'o1387_PD', trip_id: 'o_PD_P_0709', shape_id: '' }));
  report.checks.push('feed 1387 spoj P (PD) má časy LCP v1, ale vynecháva Košickú, Železničnú stanicu, Škultétyho a Mestskú halu — do 18. 12. ponechaný podľa feedu');
}

// ── 3) kalendár ──────────────────────────────────────────────────────
const feedDates = (service) => G.calDates.filter((c) => c.service_id === service && c.exception_type === '1').map((c) => c.date);
const add = {};
const push = (s, d) => (add[s] ||= []).push(d);
for (const d of feedDates('1387_PD')) push(d <= '20261218' ? 'm1387_PD' : 'o1387_PD', d);
for (const d of feedDates('1387_NE')) push(d <= '20261218' ? 'm1387_NE' : 'o1387_SN', d);
for (const d of feedDates('1387_SO')) { must(d >= '20261219', `SO ${d} je po otvorení mosta`); push('o1387_SN', d); }
must(feedDates('1387_PR').every((d) => d >= '20261219') && feedDates('1387_SD').every((d) => d >= '20261219'), 'PR a SD feedu 1387 platia až po otvorení mosta');
const REST = new Set(HOL.publicHolidays.map((h) => h.date));
const schoolHol = (d) => HOL.schoolHolidays.some((h) => d >= h.from && d <= h.to);
const kindOf = (d) => {
  const wd = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6))).getUTCDay();
  if (wd === 0 || REST.has(d)) return 'NE';
  if (wd === 6) return 'SO';
  return schoolHol(d) ? 'PR' : 'PD';
};
const feedEnd = G.feed.feed_end_date;
must(feedEnd === '20261231', 'feed 1387 končí 31. 12. 2026');
for (let t = Date.UTC(2027, 0, 1); ; t += 864e5) {
  const d = new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
  if (d > HOL.validTo) break;
  const k = kindOf(d);
  push(`1387_${k}`, d);
  if (k === 'PD') push('o1387_PD', d);
  if (k === 'SO' || k === 'NE') push('o1387_SN', d);
  (report.calendar[k] ||= []).push(d);
}
for (const k in report.calendar) report.calendar[k] = report.calendar[k].length;

// ── 2) väzby „zostaň sedieť“ ─────────────────────────────────────────
// výsledná množina spojov (feed bez odstránených + doplnené)
const removed = new Set(removeTrips);
const final = [];
for (const t of G.trips.values()) if (!removed.has(t.trip_id)) final.push({ ...t, st: G.ST.get(t.trip_id).map((r) => [r.stop_id, r.arrival_time, r.departure_time]) });
for (const t of addTrips) final.push({ ...t, st: t.stop_times });
const COLS = {
  school: { other: ['1387_PD'], v2: ['m1387_PD'], v1: ['o1387_PD'] },
  holiday: { other: ['1387_PR'], v2: [], v1: ['1387_PR'] },
  weekend: { other: ['1387_SO', '1387_NE'], v2: ['m1387_NE'], v1: ['o1387_SN'] },
};
const routeOf = (line) => (final.some((t) => t.route_id === line) ? line : line.replace(/[A-Z]$/, ''));
const links = [];
const usedTo = new Set();
function intents(pages, src) {
  const out = [];
  for (const p of pages) {
    for (const [col, deps] of Object.entries(p.deps)) {
      for (const d of deps) {
        for (const f of d.flags || '') {
          const txt = (p.legend || {})[f] || '';
          const m = txt.match(/ďalej\s+ako\s+linka\s*(?:č\.?\s*)?([0-9]+[A-Z]?|N[12])/i);
          if (!m) continue;
          const zo = txt.match(/zo\s+zast(?:ávky|\.)\s+([^,;(]+?)(?:\s+po\s|\s*,|\s*\(|$)/i);
          out.push({ src, line: p.line, start: zo ? zo[1].trim() : clean(p.start), col, dep: pdfTime(d), flag: f, legend: txt, to: m[1] });
        }
      }
    }
  }
  return out;
}
const all = [
  ...intents(LCP.filter((p) => !BRIDGE_LINES.includes(p.line)), 'LCP 13.12. (10. 12.)').flatMap((i) => COLS[i.col].other.map((s) => ({ ...i, service: s }))),
  ...intents(LCP.filter((p) => BRIDGE_LINES.includes(p.line)), 'LCP 13.12. (10. 12., obchádzka)').flatMap((i) => COLS[i.col].v2.map((s) => ({ ...i, service: s }))),
  ...intents(V1.lcpPages, 'LCP v1 (po otvorení mosta)').flatMap((i) => COLS[i.col].v1.map((s) => ({ ...i, service: s }))),
];
for (const i of all) {
  const route = routeOf(i.line);
  let from = final.filter((t) => t.route_id === route && t.service_id === i.service && sec(t.st[0][2]) === i.dep);
  if (from.length > 1) from = from.filter((t) => nameEq(stopName(t.st[0][0]), i.start, { decl: true }));
  const why = (w) => report.unresolvedLinks.push({ line: i.line, service: i.service, dep: hhmm(i.dep), start: i.start, to: i.to, legend: i.legend, src: i.src, why: w });
  if (from.length !== 1) { why(from.length ? 'viac spojov s týmto odchodom' : 'spoj s týmto odchodom vo feede nie je'); continue; }
  const A = from[0], end = A.st.at(-1), arr = sec(end[1]);
  const cands = final.filter((t) => t.route_id === routeOf(i.to) && t.service_id === i.service && !usedTo.has(t.trip_id)
    && sec(t.st[0][2]) >= arr && sec(t.st[0][2]) <= arr + 300
    && (stopName(t.st[0][0]) === stopName(end[0]) || dist(t.st[0][0], end[0]) <= 250));
  const best = cands.filter((t) => sec(t.st[0][2]) === Math.min(...cands.map((c) => sec(c.st[0][2]))));
  if (best.length !== 1) {
    why(best.length ? 'viac nadväzujúcich spojov' : `linka ${i.to} nezačína na ${stopName(end[0])} do 5 min po ${hhmm(arr)}`);
    continue;
  }
  const B = best[0];
  usedTo.add(B.trip_id);
  const gap = (sec(B.st[0][2]) - arr) / 60;
  links.push({ from: A.trip_id, to: B.trip_id, note: `${i.src}: linka ${i.line} ${hhmm(i.dep)} „${i.legend}“ → linka ${i.to} ${hhmm(sec(B.st[0][2]))} (${stopName(end[0])}${B.st[0][0] !== end[0] ? `, iné nástupište ${Math.round(dist(B.st[0][0], end[0]))} m` : ''}${gap ? `, +${gap} min` : ''})` });
}
report.links = links.length;
report.removed = removeTrips.length;
for (const t of addTrips) report.added[t.service_id] = (report.added[t.service_id] || 0) + 1;

const patch = {
  id: 'dpmp-1387',
  baseFeedVersion: '1387',
  title: 'Feed DPMP 1387: most od 19. 12. 2026, „zostaň sedieť“, bežný CP do 30. 6. 2027',
  validFrom: '20261213',
  validTo: HOL.validTo,
  sources: [
    'GTFS DPMP 1387 (data/gtfs-presov/, 13. 12. – 31. 12. 2026)',
    'DPMP oznam „Obnova premávky po moste pápeža Františka od soboty 19. 12. 2026“ (data/dpmp-lcp/current/news-subory/oznam14122026.pdf)',
    'LCP DPMP od 13. 12. 2026, prvá verzia 7. 12. 2026 — linky 27, 43 a školský spoj P po otvorení mosta (data/dpmp-lcp/2026-12-13/po-moste-lcp-v1.json)',
    'LCP DPMP od 13. 12. 2026 aktualizovaný 10. 12. 2026 — vysvetlivky „ďalej ako linka“ (data/dpmp-lcp/2026-12-13/new2.json)',
    'kalendár 2027: data/dpmp-lcp/2026-12-13/holidays.json (zákon 241/1993 Z. z., školské prázdniny MŠ SR, Prešovský kraj)',
  ],
  notes: [
    '13. – 18. 12.: linky 27/43 obchádzkou cez Budovateľskú a školské spoje P, R podľa feedu 1387 (služby m1387_*).',
    'Od 19. 12.: linky 27/43 pôvodnou trasou cez Mestskú halu (o1387_PD, o1387_SN, PR a SD feedu), školský spoj P cez Železničnú stanicu a Škultétyho, R sa ruší.',
    'Po 31. 12. 2026 bežný CP z feedu 1387 (PD/PR/SO/NE) podľa kalendára, kým DPMP nezverejní iný.',
  ],
  calendar: { addDates: add },
  removeTrips,
  addTrips,
  links,
};
writeFileSync(OUT, JSON.stringify(patch, null, 1) + '\n');
writeFileSync(REPORT, JSON.stringify(report, null, 1) + '\n');
console.log(`oprava: -${removeTrips.length} spojov, +${addTrips.length} (${JSON.stringify(report.added)}), väzby ${links.length}, nevyriešené ${report.unresolvedLinks.length}`);
console.log(`kalendár 2027: ${JSON.stringify(report.calendar)}`);
