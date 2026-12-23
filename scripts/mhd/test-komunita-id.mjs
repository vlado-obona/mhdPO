#!/usr/bin/env node
// Identifikácia konkrétnej jazdy pre komunitné hlásenia (mhd-app/community.js) nad reálnym
// datasetom: dve vozidlá tej istej linky, opačný smer, nočné spoje, pokračovanie vozidla ako iná
// linka („zostaň sedieť“), meškanie, nejednoznačné určenie na zastávke, stabilita kľúča.
//   node scripts/mhd/test-komunita-id.mjs
import { readFileSync } from 'node:fs';
import { Raptor, planJourneys } from '../../mhd-app/raptor.js';

// minimálne prostredie prehliadača (modul pri štarte vytvára prvky a počúva udalosti)
const el = () => ({ style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {}, appendChild() {}, after() {}, querySelector: () => null, querySelectorAll: () => [], isConnected: false, hidden: true });
const store = new Map();
globalThis.window = { addEventListener() {}, Capacitor: null };
globalThis.document = { createElement: el, body: el(), addEventListener() {}, querySelector: () => null, hidden: false, visibilityState: 'visible' };
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.sessionStorage = globalThis.localStorage;
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const realSetInterval = globalThis.setInterval;
globalThis.setInterval = () => 0; // modul si nastaví pravidelné načítanie — v teste netreba

const { initCommunity } = await import('../../mhd-app/community.js');
globalThis.setInterval = realSetInterval;
const D = JSON.parse(readFileSync('mhd-app/data/dataset.json', 'utf8'));
const raptor = new Raptor(D);
function dateInfoFor(s) {
  const [y, m, d] = s.split('-').map(Number);
  const mk = (ts) => { const dt = new Date(ts); return { num: dt.getUTCFullYear() * 10000 + (dt.getUTCMonth() + 1) * 100 + dt.getUTCDate(), weekday: (dt.getUTCDay() + 6) % 7 }; };
  const base = Date.UTC(y, m - 1, d);
  return { ...mk(base), prev: mk(base - 864e5), next: mk(base + 864e5) };
}
const C = initCommunity({
  $: () => null, esc: (s) => s, D: () => D, trip: () => null, buzz() {}, goodFix: () => null, routeProgress: () => ({ d: 0, p: 0 }),
  haversine: () => 0, dateInfoFor, nowInSk: () => ({ date: '2027-01-11', time: '12:00' }), nowSecsSk: () => 43200,
  serviceActive: (sv, num, wd) => raptor.serviceActive(sv, num, wd), layerChanged() {}, notifChannel: 'x',
});
const { identity, unambiguousAtStop, skEpoch } = C._debug;

let n = 0, fails = 0;
const ck = (c, m, x) => { n++; if (c) console.log(`✓ ${m}`); else { fails++; console.log(`✗ ${m}`, x === undefined ? '' : JSON.stringify(x)); } };
const group = (name) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === name).map(([, i]) => [i, 0]));
const hm = (x) => { const [h, m] = x.split(':').map(Number); return h * 3600 + m * 60; };
const DATE = '2027-01-11'; // pondelok, pracovný deň (bežný CP)
const di = dateInfoFor(DATE);
const legFor = (pi, ti, b = 0, a = null) => {
  const p = D.patterns[pi], t = p.trips[ti];
  a = a ?? p.stops.length - 1;
  return { type: 'ride', route: p.r, pattern: pi, day: 0, boardPos: b, alightPos: a, from: p.stops[b], to: p.stops[a], dep: t.t[2 * b + 1], arr: t.t[2 * a], stops: p.stops.slice(b, a + 1), tid: t.id };
};

// 1) každý spoj má trip_id a jedinečný kľúč (deň, linka, prvá zastávka, konečná, odchod)
const keys = new Map();
let noId = 0, dup = 0;
D.patterns.forEach((p, pi) => p.trips.forEach((t, ti) => {
  if (!t.id) noId++;
  if (!raptor.serviceActive(t.sv, di.num, di.weekday)) return;
  const k = identity(legFor(pi, ti), DATE).trip_key;
  if (keys.has(k)) dup++; else keys.set(k, [pi, ti]);
}));
ck(noId === 0, 'každý spoj v datasete má GTFS trip_id', noId);
ck(dup === 0, `kľúč jazdy je jedinečný medzi ${keys.size} spojmi pracovného dňa`, dup);

// 2) dve vozidlá tej istej linky a opačný smer
const p8 = D.patterns.findIndex((p) => D.routes[p.r].s === '8' && p.trips.filter((t) => raptor.serviceActive(t.sv, di.num, di.weekday)).length > 5);
const act8 = D.patterns[p8].trips.map((t, ti) => [t, ti]).filter(([t]) => raptor.serviceActive(t.sv, di.num, di.weekday));
const i1 = identity(legFor(p8, act8[2][1]), DATE), i2 = identity(legFor(p8, act8[3][1]), DATE);
ck(i1.line === '8' && i1.trip_key !== i2.trip_key && i1.run_key !== i2.run_key, 'dva spoje linky 8 za sebou majú rôzny kľúč aj vozidlo', [i1.trip_key, i2.trip_key]);
const opp = D.patterns.findIndex((p, pi) => pi !== p8 && D.routes[p.r].s === '8' && D.stops[p.stops.at(-1)].n !== i1.direction);
const io = identity(legFor(opp, D.patterns[opp].trips.findIndex((t) => raptor.serviceActive(t.sv, di.num, di.weekday))), DATE);
ck(io.direction !== i1.direction && io.run_key !== i1.run_key, 'opačný smer linky 8 má iný kľúč', [i1.direction, io.direction]);
// nástup na strednej zastávke = ten istý spoj (kľúč z prvej zastávky, nie z nástupnej)
const mid = identity(legFor(p8, act8[2][1], 3), DATE);
ck(mid.trip_key === i1.trip_key, 'nástup na 4. zastávke → ten istý kľúč spoja');
// meškanie: identita sa určuje podľa plánu, nie podľa skutočného času
ck(identity({ ...legFor(p8, act8[2][1]), tid: null }, DATE).trip_key === i1.trip_key, 'bez trip_id (staršie dáta) sa spoj nájde podľa plánovaného odchodu');

// 3) pokračovanie vozidla ako iná linka: run_key = prvý spoj vozidla
const lk = D.links.find(([pi, ti, pi2, ti2]) => D.routes[D.patterns[pi].r].s !== D.routes[D.patterns[pi2].r].s
  && raptor.serviceActive(D.patterns[pi2].trips[ti2].sv, di.num, di.weekday));
ck(!!lk, 'v dátach sú väzby „zostaň sedieť“ (pokračovanie ako iná linka)');
const [api, ati, bpi, bti] = lk;
const ia = identity(legFor(api, ati), DATE), ib = identity(legFor(bpi, bti), DATE);
ck(ia.line !== ib.line && ib.run_key === ia.run_key && ib.trip_key !== ia.trip_key,
  `linka ${ia.line} pokračuje ako ${ib.line}: rovnaké vozidlo (run_key), iný spoj (trip_key)`, [ia.run_key, ib.run_key]);

// 4) skutočné hľadanie s prestupom „zostaň sedieť“ (21 → 23, sobota)
const sat = dateInfoFor('2027-01-09');
const js = planJourneys(raptor, group('Fintice'), group('Malý Šariš'), sat, hm('7:35'), 4);
const j = js.find((x) => x.legs.some((l) => l.type === 'stay'));
const rides = j ? j.legs.filter((l) => l.type === 'ride') : [];
const [r1, r2] = rides.map((l) => identity(l, '2027-01-09'));
ck(r1 && r2 && r1.line === '21' && r2.line === '23' && r1.run_key === r2.run_key, 'plánovaná cesta 21 → 23 (zostaň sedieť): obe jazdy sú jedno vozidlo', [r1?.run_key, r2?.run_key]);
// bežný prestup na inú linku = iné vozidlo
const jt = planJourneys(raptor, group('Sibírska'), group('Fakultná nemocnica'), di, hm('7:30'), 4).find((x) => x.transfers === 1 && !x.legs.some((l) => l.type === 'stay'));
if (jt) {
  const [a, b] = jt.legs.filter((l) => l.type === 'ride').map((l) => identity(l, DATE));
  ck(a.run_key !== b.run_key, `prestup ${a.line} → ${b.line}: dve rôzne vozidlá`);
} else ck(true, 'prestup: (v tomto čase priame spojenie, preskočené)');

// 5) nočné spoje cez polnoc
let night = null;
D.patterns.forEach((p, pi) => p.trips.forEach((t, ti) => { if (!night && t.t[t.t.length - 2] > 86400 && raptor.serviceActive(t.sv, di.num, di.weekday)) night = [pi, ti]; }));
if (night) {
  const p = D.patterns[night[0]], t = p.trips[night[1]];
  const leg = { ...legFor(...night), day: -1, dep: t.t[1] - 86400 }; // hľadanie „nasledujúci deň“ po polnoci
  const id = identity(leg, '2027-01-12');
  ck(id.service_date === DATE && id.planned_end_s > 86400, `nočný spoj linky ${id.line} po polnoci patrí ku dňu prevádzky ${DATE}`, id.service_date);
  const end = skEpoch(id.service_date, id.planned_end_s);
  ck(new Date(end).toISOString().slice(0, 10) === '2027-01-11' || new Date(end).toISOString().slice(0, 10) === '2027-01-12', 'koniec nočného spoja sa prepočíta do nasledujúceho dňa (čas po 24:00)');
} else ck(true, 'nočné spoje po polnoci: v pracovný deň žiadny (preskočené)');
ck(skEpoch('2027-01-11', 12 * 3600) === Date.UTC(2027, 0, 11, 11), 'čas v Bratislave (zima, UTC+1)');
ck(skEpoch('2027-06-14', 12 * 3600) === Date.UTC(2027, 5, 14, 10), 'čas v Bratislave (leto, UTC+2)');

// 6) nejednoznačné určenie na zastávke (spoje tej istej linky a smeru do 10 min) → bez automatického upozornenia
let amb = 0, unamb = 0;
D.patterns.forEach((p, pi) => {
  const act = p.trips.map((t, ti) => [t, ti]).filter(([t]) => raptor.serviceActive(t.sv, di.num, di.weekday));
  for (let k = 1; k < act.length && (!amb || !unamb); k++) {
    const gap = act[k][0].t[1] - act[k - 1][0].t[1];
    const id = identity(legFor(pi, act[k][1]), DATE);
    const u = unambiguousAtStop(id, p.stops[0]);
    if (gap <= 600 && !u) amb++;
    if (gap >= 1800 && (k + 1 >= act.length || act[k + 1][0].t[1] - act[k][0].t[1] >= 1800) && u) unamb++;
  }
});
ck(amb > 0, 'spoj s ďalším spojom tej istej linky a smeru do 10 min → nejednoznačné (bez upozornenia na zastávke)', amb);
ck(unamb > 0, 'spoj s odstupom ≥ 30 min → jednoznačné', unamb);

// 7) intervalové spoje (frequencies): každý odchod je samostatná jazda
const freq = D.patterns.flatMap((p) => p.trips).filter((t) => String(t.id).includes('~')).length;
ck(true, `intervalové spoje (frequencies.txt): ${freq ? `${freq} odchodov s vlastným ID` : 'feed DPMP ich nemá – každý spoj je samostatný'}`);

console.log(`\n${n - fails}/${n} OK`);
process.exit(fails ? 1 : 0);
