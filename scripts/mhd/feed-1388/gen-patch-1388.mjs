#!/usr/bin/env node
// Oprava GTFS feedu DPMP 1388 (19. 12. 2026 – 31. 3. 2027):
//
//   node scripts/mhd/feed-1388/gen-patch-1388.mjs [--root .]
//   → data/gtfs-patches/1388-dpmp-vazby-predlzenie.json
//   → data/dpmp-lcp/2026-12-13/report-1388.json
//
// Feed 1388 už má linky 27/43 a školský spoj P po otvorení mosta pápeža Františka (od 19. 12. 2026),
// spoj R zrušený a kalendár do 31. 3. 2027 (vianočné dni, prázdniny a sviatky podľa DPMP). Oprava
// dopĺňa len to, čo feed nemá (nič sa nevymýšľa):
//
// 1) „Zostaň sedieť“ — vysvetlivky „ďalej ako linka N“ z LCP DPMP platného od 19. 12. 2026
//    (data/dpmp-lcp/current/LCP 2026-12-19.pdf → data/dpmp-lcp/2026-12-13/lcp-2026-12-19.json,
//    parser scripts/mhd/cp-2026-12-13/lcp-parse2.py): spoj linky L s odchodom podľa LCP → spoj linky N
//    tej istej služby, ktorý začína na konečnej zastávke spoja L (to isté meno alebo do 250 m)
//    0–5 min po príchode; ak nie je práve jeden taký, väzba sa nevytvorí (report → unresolvedLinks).
//    Stĺpce LCP: pracovný deň-školský → 1388_PD, pracovný deň-prázdniny → 1388_PR,
//    sobota, nedeľa, sviatok → 1388_SO a 1388_NE (24. 12. = 1388_SD má vlastný CP, väzby nie).
// 2) Pokračovanie po konci feedu (1. 4. – 30. 6. 2027): pracovné dni → PD, pracovné dni počas školských
//    prázdnin (Prešovský kraj) → PR, soboty → SO, nedele a dni pracovného pokoja → NE
//    (data/dpmp-lcp/2026-12-13/holidays.json; rozhodnutie Vlada 7. 12. 2026: kým DPMP nezverejní iné CP,
//    platí bežný CP). Overí sa, že feed do 31. 3. 2027 dáva dňom tie isté typy.
// 3) Linka 37 popoludní 23. – 31. 12. 2026 nepremáva (DPMP, „Premávka MHD vo vianočnom období od 23. decembra
//    2026 do 8. januára 2027“, data/dpmp-lcp/current/news-subory/oznamvianoce2026.pdf). Feed 1388 má popoludňajší
//    spoj linky 37 (14:40 Hinrichs → Železničná stanica) v prázdninovom CP (PR), ktorý platí aj 23., 28., 29.
//    a 30. 12. → spoj sa nahradí kópiou so službou o1388_PR37 = dni PR feedu okrem 23. – 31. 12.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadGtfs, sec, clean, nameEq, csv } from '../cp-2026-12-13/lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.');
const FEED = '1388';
const OUT = join(ROOT, `data/gtfs-patches/${FEED}-dpmp-vazby-predlzenie.json`);
const REPORT = join(ROOT, `data/dpmp-lcp/2026-12-13/report-${FEED}.json`);
const G = loadGtfs(join(ROOT, 'data/gtfs-presov'));
if (G.feed.feed_version !== FEED) throw new Error(`feed ${G.feed.feed_version}, čakám ${FEED}`);
const LCP = JSON.parse(readFileSync(join(ROOT, 'data/dpmp-lcp/2026-12-13/lcp-2026-12-19.json'), 'utf8'));
const HOL = JSON.parse(readFileSync(join(ROOT, 'data/dpmp-lcp/2026-12-13/holidays.json'), 'utf8'));
const routes = new Map(csv(join(ROOT, 'data/gtfs-presov/routes.txt')).map((r) => [r.route_id, r.route_short_name]));
const report = { checks: [], links: 0, unresolvedLinks: [], calendar: {} };
const must = (cond, msg) => { if (!cond) throw new Error(msg); report.checks.push(msg); };

const stopName = (id) => clean(G.stops.get(id).stop_name);
const ll = (id) => [Number(G.stops.get(id).stop_lat), Number(G.stops.get(id).stop_lon)];
const dist = (a, b) => {
  const [la1, lo1] = ll(a), [la2, lo2] = ll(b), r = Math.PI / 180;
  return Math.hypot((lo2 - lo1) * r * Math.cos(((la1 + la2) / 2) * r), (la2 - la1) * r) * 6371000;
};
const pdfTime = (d) => d.h * 3600 + d.m * 60;
const hhmm = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
const line = (t) => routes.get(t.route_id);

// ── kontrola feedu: most a školské spoje (oznam DPMP 14. 12. 2026) ─────
const all = [...G.trips.values()].map((t) => ({ ...t, st: G.ST.get(t.trip_id).map((r) => [r.stop_id, r.arrival_time, r.departure_time]) }));
const via = (t, nm) => t.st.some((r) => stopName(r[0]) === nm);
for (const L of ['27', '43']) {
  const ts = all.filter((t) => line(t) === L);
  must(ts.length > 0 && ts.every((t) => !via(t, 'Budovateľská')), `linka ${L}: žiadny spoj obchádzkou cez Budovateľskú (most otvorený od 19. 12.)`);
  must(ts.filter((t) => via(t, 'Mestská hala')).length >= ts.length - 2, `linka ${L}: spoje cez Mestskú halu`);
}
must(all.filter((t) => line(t) === 'P').every((t) => via(t, 'Železničná stanica') && via(t, 'Škultétyho')), 'školský spoj P cez Železničnú stanicu a Škultétyho');
must(!all.some((t) => line(t) === 'R'), 'školský spoj R zrušený');

// ── 2) kalendár ──────────────────────────────────────────────────────
const REST = new Set(HOL.publicHolidays.map((h) => h.date));
const schoolHol = (d) => HOL.schoolHolidays.some((h) => d >= h.from && d <= h.to);
const kindOf = (d) => {
  const wd = new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6))).getUTCDay();
  if (wd === 0 || REST.has(d)) return 'NE';
  if (wd === 6) return 'SO';
  return schoolHol(d) ? 'PR' : 'PD';
};
const SPECIAL = { 20261224: 'SD', 20261226: 'NE', 20261231: 'SO' }; // DPMP: 24. 12. vlastný CP, 26. 12. nedeľa, 31. 12. sobota
const feedKind = new Map(G.calDates.filter((c) => c.exception_type === '1').map((c) => [c.date, c.service_id.replace(`${FEED}_`, '')]));
const feedEnd = G.feed.feed_end_date;
let mism = [];
for (let t = Date.UTC(+G.feed.feed_start_date.slice(0, 4), +G.feed.feed_start_date.slice(4, 6) - 1, +G.feed.feed_start_date.slice(6)); ; t += 864e5) {
  const d = new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
  if (d > feedEnd) break;
  const want = SPECIAL[d] || kindOf(d);
  if (feedKind.get(d) !== want) mism.push(`${d}: feed ${feedKind.get(d)}, kalendár ${want}`);
}
// feed je oficiálny CP DPMP: rozdiel oproti všeobecnému pravidlu sa len zapíše (napr. 8. 1. 2027 = PR)
report.calendarFeedDiffers = mism;
must(mism.length <= 3, `kalendár feedu ${G.feed.feed_start_date}–${feedEnd} sedí s holidays.json okrem ${mism.length} dní (platí feed): ${mism.join('; ') || '–'}`);
const add = {};
for (let t = Date.UTC(+feedEnd.slice(0, 4), +feedEnd.slice(4, 6) - 1, +feedEnd.slice(6)) + 864e5; ; t += 864e5) {
  const d = new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
  if (d > HOL.validTo) break;
  const k = kindOf(d);
  (add[`${FEED}_${k}`] ||= []).push(d);
  report.calendar[k] = (report.calendar[k] || 0) + 1;
}

// ── 3) linka 37 popoludní 23. – 31. 12. ──────────────────────────────
const removeTrips = [], addTrips = [];
{
  const XMAS = ['20261223', '20261231'];
  const pm37 = all.filter((t) => line(t) === '37' && sec(t.st[0][2]) >= 12 * 3600);
  for (const t of pm37) {
    const dates = G.calDates.filter((c) => c.service_id === t.service_id && c.exception_type === '1').map((c) => c.date);
    const hit = dates.filter((d) => d >= XMAS[0] && d <= XMAS[1]);
    if (!hit.length) continue;
    must(t.service_id === `${FEED}_PR`, `linka 37 ${hhmm(sec(t.st[0][2]))} (${t.service_id}) 23.–31. 12.: len prázdninový CP`);
    removeTrips.push(t.trip_id);
    const svc = `o${FEED}_PR37`;
    addTrips.push({ route_id: t.route_id, service_id: svc, trip_id: `o_${t.trip_id}`, trip_headsign: t.trip_headsign || '',
      direction_id: t.direction_id ?? '', shape_id: t.shape_id || '', stop_times: t.st });
    add[svc] = dates.filter((d) => !(d >= XMAS[0] && d <= XMAS[1]));
    report.checks.push(`linka 37 ${hhmm(sec(t.st[0][2]))} ${stopName(t.st[0][0])} → ${stopName(t.st.at(-1)[0])}: nepremáva ${hit.join(', ')} (oznam DPMP Vianoce 2026)`);
  }
  must(removeTrips.length === 1, 'linka 37: práve jeden popoludňajší spoj v 23.–31. 12. (14:40 Hinrichs)');
}
const removed = new Set(removeTrips);
for (let k = all.length - 1; k >= 0; k--) if (removed.has(all[k].trip_id)) all.splice(k, 1);
for (const t of addTrips) all.push({ ...t, st: t.stop_times });

// ── 1) väzby „zostaň sedieť“ ─────────────────────────────────────────
const COLS = { school: [`${FEED}_PD`], holiday: [`${FEED}_PR`], weekend: [`${FEED}_SO`, `${FEED}_NE`] };
const routeIds = (L) => {
  const ids = [...routes].filter(([, s]) => s === L).map(([r]) => r);
  return ids.length ? ids : [...routes].filter(([, s]) => s === L.replace(/[A-Z]$/, '')).map(([r]) => r);
};
const intents = [];
for (const p of LCP) {
  for (const [col, deps] of Object.entries(p.deps)) {
    for (const d of deps) {
      for (const f of d.flags || '') {
        const txt = (p.legend || {})[f] || '';
        const m = txt.match(/ďalej\s+ako\s+linka\s*(?:č\.?\s*)?([0-9]+[A-Z]?|N[12])/i) || txt.match(/ďalej\s+ako\s+([0-9]+[A-Z]?|N[12])\b/i);
        if (!m) continue;
        const zo = txt.match(/zo\s+zast(?:ávky|\.)\s+([^,;(]+?)(?:\s+po\s|\s*,|\s*\(|$)/i);
        for (const service of COLS[col]) intents.push({ line: p.line, start: zo ? zo[1].trim() : clean(p.start), col, dep: pdfTime(d), legend: txt, to: m[1], service });
      }
    }
  }
}
const links = [];
const usedTo = new Set();
for (const i of intents) {
  const R = routeIds(i.line);
  let from = all.filter((t) => R.includes(t.route_id) && t.service_id === i.service && sec(t.st[0][2]) === i.dep);
  if (from.length > 1) from = from.filter((t) => nameEq(stopName(t.st[0][0]), i.start, { decl: true }));
  const why = (w) => report.unresolvedLinks.push({ line: i.line, service: i.service, dep: hhmm(i.dep), start: i.start, to: i.to, legend: i.legend, why: w });
  if (from.length !== 1) { why(from.length ? 'viac spojov s týmto odchodom' : 'spoj s týmto odchodom vo feede nie je'); continue; }
  const A = from[0], end = A.st.at(-1), arr = sec(end[1]);
  const RT = routeIds(i.to);
  const cands = all.filter((t) => RT.includes(t.route_id) && t.service_id === i.service && !usedTo.has(t.trip_id)
    && sec(t.st[0][2]) >= arr && sec(t.st[0][2]) <= arr + 300
    && (stopName(t.st[0][0]) === stopName(end[0]) || dist(t.st[0][0], end[0]) <= 250));
  const best = cands.filter((t) => sec(t.st[0][2]) === Math.min(...cands.map((c) => sec(c.st[0][2]))));
  if (best.length !== 1) {
    why(best.length ? 'viac nadväzujúcich spojov' : `linka ${i.to} nezačína na ${stopName(end[0])} do 5 min po ${hhmm(arr)}`);
    continue;
  }
  const B = best[0];
  if (links.some((l) => l.from === A.trip_id)) continue;
  usedTo.add(B.trip_id);
  const gap = (sec(B.st[0][2]) - arr) / 60;
  links.push({ from: A.trip_id, to: B.trip_id, note: `LCP 19. 12.: linka ${i.line} ${hhmm(i.dep)} „${i.legend}“ → linka ${i.to} ${hhmm(sec(B.st[0][2]))} (${stopName(end[0])}${B.st[0][0] !== end[0] ? `, iné nástupište ${Math.round(dist(B.st[0][0], end[0]))} m` : ''}${gap ? `, +${gap} min` : ''})` });
}
report.links = links.length;

const patch = {
  id: `dpmp-${FEED}`,
  baseFeedVersion: FEED,
  title: `Feed DPMP ${FEED}: „zostaň sedieť“, Vianoce (linka 37), bežný CP do 30. 6. 2027`,
  validFrom: G.feed.feed_start_date,
  validTo: HOL.validTo,
  sources: [
    `GTFS DPMP ${FEED} (data/gtfs-presov/, ${G.feed.feed_start_date} – ${feedEnd})`,
    'LCP DPMP platný od 19. 12. 2026 — vysvetlivky „ďalej ako linka“ (data/dpmp-lcp/current/LCP 2026-12-19.pdf, data/dpmp-lcp/2026-12-13/lcp-2026-12-19.json)',
    'kalendár 2027: data/dpmp-lcp/2026-12-13/holidays.json (zákon 241/1993 Z. z., školské prázdniny MŠ SR, Prešovský kraj)',
    'DPMP oznam „Premávka MHD vo vianočnom období od 23. decembra 2026 do 8. januára 2027“ (data/dpmp-lcp/current/news-subory/oznamvianoce2026.pdf)',
  ],
  notes: [
    `Spoje a kalendár do ${feedEnd} podľa feedu ${FEED} (most pápeža Františka, vianočné dni, prázdniny a sviatky už vo feede).`,
    `Po ${feedEnd} bežný CP z feedu ${FEED} (PD/PR/SO/NE) podľa kalendára, kým DPMP nezverejní iný.`,
    'Linka 37 popoludní 23. – 31. 12. 2026 nepremáva (oznam DPMP) – spoj 14:40 z prázdninového CP v tieto dni vynechaný.',
  ],
  calendar: { addDates: add },
  removeTrips,
  addTrips,
  links,
};
writeFileSync(OUT, JSON.stringify(patch, null, 1) + '\n');
writeFileSync(REPORT, JSON.stringify(report, null, 1) + '\n');
console.log(`oprava ${FEED}: väzby ${links.length}, nevyriešené ${report.unresolvedLinks.length}, kalendár ${JSON.stringify(report.calendar)}`);
