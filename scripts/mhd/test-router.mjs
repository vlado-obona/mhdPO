#!/usr/bin/env node
// Validácia presnosti plánovača nad reálnym datasetom DPMP.
//
// 1. Rekonštrukcia spojov: pre náhodné tripy musí router nájsť spojenie
//    z prvej na poslednú zastávku s príchodom najneskôr ako v CP.
// 2. Presná zhoda časov: ak router zvolí ten istý spoj, časy nástupu aj
//    výstupu musia sedieť so stop_times na sekundu.
// 3. Prestupy: čas na prestup >= rezerva, legy nadväzujú.
// 4. Krížová kontrola s referenčnými odchodmi (napr. z realtime open data
//    DPMP): trip s daným odchodom z prvej zastávky musí v CP existovať.
import { readFileSync } from 'node:fs';
import { Raptor, planJourneys } from '../../mhd-app/raptor.js';

const D = JSON.parse(readFileSync('mhd-app/data/dataset.json', 'utf8'));
const raptor = new Raptor(D);

let failures = 0;
const fail = (msg) => { failures++; console.error(`✗ ${msg}`); };
const ok = (msg) => console.log(`✓ ${msg}`);

function dateInfoFor(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const mk = (ts) => {
    const dt = new Date(ts);
    return { num: dt.getUTCFullYear() * 10000 + (dt.getUTCMonth() + 1) * 100 + dt.getUTCDate(), weekday: (dt.getUTCDay() + 6) % 7 };
  };
  const base = Date.UTC(y, m - 1, d);
  return { ...mk(base), prev: mk(base - 86400e3), next: mk(base + 86400e3) };
}
const fmt = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// testovacie dni v rámci platnosti datasetu (prvý piatok / streda od začiatku)
function firstWeekday(fromNum, jsDay) {
  const y = Math.floor(fromNum / 1e4), m = Math.floor(fromNum / 100) % 100, d = fromNum % 100;
  for (let k = 0; k < 7; k++) {
    const dt = new Date(Date.UTC(y, m - 1, d + k));
    if (dt.getUTCDay() === jsDay) return dt.toISOString().slice(0, 10);
  }
}
const TEST_DATE = firstWeekday(D.meta.validFrom, 5); // piatok — pracovný deň
// deň pred začiatkom platnosti (napr. október v novom feede) → ten istý deň v týždni
// o celé týždne neskôr; CP od 1. 10. 2026 platí rovnako aj v novembri a decembri
function inData(dateStr) {
  let t = Date.parse(`${dateStr}T12:00:00Z`);
  const num = (x) => Number(new Date(x).toISOString().slice(0, 10).replaceAll('-', ''));
  while (num(t) < D.meta.validFrom) t += 7 * 864e5;
  return new Date(t).toISOString().slice(0, 10);
}
const di = dateInfoFor(TEST_DATE);

// ── 1+2: rekonštrukcia náhodných spojov ─────────────────────────────
let rng = 12345;
const rand = () => (rng = (rng * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
const activePatterns = D.patterns.filter((p) =>
  p.trips.some((t) => raptor.serviceActive(t.sv, di.num, di.weekday)));
console.log(`patterns aktívne ${TEST_DATE}: ${activePatterns.length}/${D.patterns.length}`);
if (activePatterns.length < 50) fail('podozrivo málo aktívnych patternov');

let reconstructed = 0, exact = 0;
for (let i = 0; i < 60; i++) {
  const p = activePatterns[Math.floor(rand() * activePatterns.length)];
  const trips = p.trips.filter((t) => raptor.serviceActive(t.sv, di.num, di.weekday));
  const trip = trips[Math.floor(rand() * trips.length)];
  if (!trip || trip.t[1] > 86400) continue; // nočné cez polnoc testujeme zvlášť
  const from = p.stops[0], to = p.stops[p.stops.length - 1];
  // okružné linky a dvojice, kde je cieľ na dochôdzkovú vzdialenosť,
  // router korektne rieši pešo — jazdu nemá zmysel rekonštruovať
  if (from === to || raptor.foot[from].some(([t]) => t === to)) continue;
  const dep = trip.t[1];
  const js = raptor.query(new Map([[from, 0]]), new Map([[to, 0]]), di, dep - 60);
  if (!js.length) {
    fail(`linka ${D.routes[p.r].s}: žiadne spojenie ${D.stops[from].n} → ${D.stops[to].n} o ${fmt(dep - 60)}`);
    continue;
  }
  const best = js[js.length - 1];
  const cpArr = trip.t[trip.t.length - 2];
  if (best.arrTime > cpArr) {
    fail(`linka ${D.routes[p.r].s} ${D.stops[from].n}→${D.stops[to].n}: router ${fmt(best.arrTime)} > CP ${fmt(cpArr)}`);
    continue;
  }
  reconstructed++;
  // ak zvolil presne tento spoj, over časovú zhodu
  const pIdx = D.patterns.indexOf(p);
  const leg = js.map((j) => j.legs.find((l) => l.type === 'ride' && l.pattern === pIdx && l.dep === dep && l.from === from)).find(Boolean);
  if (leg) {
    const pos = p.stops.indexOf(leg.to);
    if (leg.arr === trip.t[2 * pos] && leg.dep === trip.t[1]) exact++;
    else fail(`nesúlad časov legu na linke ${D.routes[p.r].s}: ${D.stops[from].n} ${fmt(dep)} → ${D.stops[to].n}; leg ${D.routes[leg.route].s} → ${D.stops[leg.to].n} ${fmt(leg.arr)} (CP ${pos >= 0 ? fmt(trip.t[2 * pos]) : "mimo patternu"})`);
  }
}
ok(`rekonštrukcia spojov: ${reconstructed} OK, z toho ${exact} presných zhôd časov`);

// ── 3: prestupové spojenia ──────────────────────────────────────────
// vyber dvojice zastávok bez priamej linky
const directPairs = new Set();
for (const p of D.patterns) {
  for (let a = 0; a < p.stops.length; a++)
    for (let b = a + 1; b < p.stops.length; b++)
      directPairs.add(p.stops[a] + '_' + p.stops[b]);
}
let transferTested = 0, transferOk = 0;
for (let i = 0; i < 400 && transferTested < 25; i++) {
  const a = Math.floor(rand() * D.stops.length);
  const b = Math.floor(rand() * D.stops.length);
  if (a === b || directPairs.has(a + '_' + b)) continue;
  // planJourneys zahŕňa aj optimalizáciu čakania (tightenJourney) —
  // validujeme teda výsledok tak, ako ho dostane používateľ
  const js = planJourneys(raptor, new Map([[a, 0]]), new Map([[b, 0]]), di, 8 * 3600, 4);
  if (!js.length) continue;
  transferTested++;
  let valid = true;
  for (const j of js) {
    let prevArr = -1, prevTo = a;
    for (const l of j.legs) {
      if (l.dep < prevArr) { valid = false; fail(`leg začína pred príchodom predošlého (${fmt(l.dep)} < ${fmt(prevArr)})`); }
      if (l.type === 'ride' && l.arr < l.dep) { valid = false; fail('príchod pred odchodom'); }
      if (l.from !== prevTo) { valid = false; fail(`nenadväzujúce legy: ${D.stops[prevTo].n} ≠ ${D.stops[l.from].n}`); }
      // každý ride musí zodpovedať reálnemu spoju svojho patternu v CP
      if (l.type === 'ride' && l.pattern != null) {
        const p = D.patterns[l.pattern];
        const shift = l.day * 86400;
        const real = p.trips.some((t) =>
          t.t[2 * l.boardPos + 1] + shift === l.dep && t.t[2 * l.alightPos] + shift === l.arr &&
          raptor.serviceActive(t.sv, l.day === 0 ? di.num : (l.day < 0 ? di.prev.num : di.next.num), l.day === 0 ? di.weekday : (l.day < 0 ? di.prev.weekday : di.next.weekday)));
        if (!real) { valid = false; fail(`leg linky ${D.routes[p.r].s} nezodpovedá žiadnemu spoju v CP`); }
      }
      prevArr = l.arr; prevTo = l.to;
    }
  }
  if (valid) transferOk++;
}
ok(`prestupové spojenia: ${transferOk}/${transferTested} validných`);

// ── 4: krížová kontrola s referenčnými odchodmi ─────────────────────
// pozorované PLANNED_START z realtime open data DPMP (streda 3.9.2026,
// egov.presov.sk/GeoDataKatalog/dpmp.csv, zachytené 20:06–20:16)
const observed = [
  ['38', '19:48'], ['14', '19:55'], ['4', '19:46'], ['8', '19:35'],
  ['28', '19:52'], ['10', '20:04'], ['39', '19:45'], ['18', '19:50'],
  ['1', '19:45'], ['4', '19:50'], ['8', '19:55'], ['5', '19:50'],
  ['45', '20:00'], ['13', '19:56'], ['15', '19:50'], ['21', '20:12'],
  ['22', '20:10'], ['24', '20:06'], ['27', '20:07'], ['2', '20:04'],
  ['4', '20:06'], ['38', '20:15'], ['22', '20:13'], ['2', '20:10'],
  ['13', '20:07'], ['8', '20:15'], ['38', '20:08'], ['1', '20:05'],
  ['1', '20:02'], ['4', '20:10'], ['24', '20:06'], ['21', '20:12'],
];
// (večerné spoje 19:45–20:15 sa zmenou CP od 1.10.2026 nemenili)
// CP od 13. 12. 2026 (LCP DPMP) večerné odchody zmenil (napr. 28 z Delne 19:52 → 19:50, 10 z Fakultnej
// nemocnice 20:04 → 20:03) — pre dataset od 13. 12. sa kontrolujú odchody z LCP od 13. 12. v teste 4j.
if (D.meta.validFrom < 20261213) {
  const wedDi = dateInfoFor(firstWeekday(D.meta.validFrom, 3));
  const startsByRoute = new Map();
  D.patterns.forEach((p) => {
    const short = D.routes[p.r].s;
    let set = startsByRoute.get(short);
    if (!set) startsByRoute.set(short, (set = new Set()));
    for (const t of p.trips) {
      if (raptor.serviceActive(t.sv, wedDi.num, wedDi.weekday)) set.add(t.t[1]);
    }
  });
  let matched = 0;
  const misses = [];
  for (const [route, hm] of observed) {
    const [h, m] = hm.split(':').map(Number);
    const secs = h * 3600 + m * 60;
    const set = startsByRoute.get(route);
    if (set && set.has(secs)) matched++;
    else misses.push(`${route}@${hm}`);
  }
  const ratio = matched / observed.length;
  console.log(`krížová kontrola live odchodov: ${matched}/${observed.length} (${(ratio * 100).toFixed(0)} %)`);
  if (misses.length) console.log(`  nenájdené: ${misses.join(', ')}`);
  if (ratio < 0.85) fail('krížová kontrola pod 85 % — dataset nemusí byť aktuálny');
} else console.log('krížová kontrola live odchodov z 3. 9. 2026: preskočená (CP od 13. 12. 2026 → test 4j)');

const NEW_CP = (D.meta.patches || []).some((p) => ['dpmp-2026-12-13', 'dpmp-1387'].includes(p.id));

// ── 4b: zmeny CP od 1.10.2026 (oprava 1382 alebo feed 1384 + väzby) ──
const octIds = ['dpmp-2026-10-01', 'dpmp-2026-10-vazby'];
for (const di of (D.meta.patches || []).some((p) => octIds.includes(p.id))
  ? [...new Set(['2026-10-02', '2026-10-09', '2026-10-27', '2026-11-17', '2026-12-22'].map(inData))].filter((d) => Number(d.replaceAll('-', '')) <= D.meta.validTo)
    // od 13. 12. 2026 platí nový CP (oprava dpmp-2026-12-13) — októbrové kontroly len pred ním
    .filter((d) => !NEW_CP || Number(d.replaceAll('-', '')) < 20261213).map(dateInfoFor) : []) {
  const deps = (line, stop, d) => {
    const set = new Set();
    for (const p of D.patterns) {
      if (D.routes[p.r].s !== line) continue;
      p.stops.forEach((si, k) => {
        if (D.stops[si].n !== stop || k === p.stops.length - 1) return;
        for (const t of p.trips) if (raptor.serviceActive(t.sv, d.num, d.weekday)) set.add(t.t[2 * k + 1]);
      });
    }
    return set;
  };
  const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 3600 + m * 60; };
  // [linka, zastávka, má byť, nemá byť] — oznam DPMP „Zmeny … 23 spojov MHD - od 1. októbra 2026“
  const expect = [
    ['17', 'Sídlisko III', ['5:32'], []], ['17', 'Širpo', ['14:01'], []],
    ['28', 'Divadlo J. Záborského', ['6:38'], []], ['28', 'Ľubotice *', ['6:53'], []],
    ['32', 'Sibírska', ['7:56'], []], ['32', 'Trojica', ['7:10', '12:42'], []],
    ['32', 'Okružná *', ['12:57', '13:37', '14:57', '15:37', '15:57', '16:37'], []],
    ['32A', 'Sibírska', ['12:46', '13:26', '14:46', '15:26', '15:46', '16:26', '16:46'], []],
    ['34', 'Sídlisko III', ['14:25', '15:55'], []], ['34', 'Pod Šalgovíkom', ['15:03', '16:33'], []],
    ['39', 'Sídlisko III', ['7:45'], []],
    ['21', 'Trojica', ['7:56'], ['7:50']], ['33', 'Delňa', ['18:05'], ['18:40']],
    ['29', 'Sídlisko III', ['7:03', '7:18', '8:03'], ['7:15', '7:43', '8:15']],
    ['29', 'Fakultná nemocnica', ['7:21', '8:21'], ['7:33', '8:33']],
  ];
  let bad = 0;
  for (const [line, stop, yes, no] of expect) {
    const s = deps(line, stop, di);
    for (const t of yes) if (!s.has(hm(t))) { bad++; fail(`CP 1.10.: linka ${line} ${stop} chýba ${t}`); }
    for (const t of no) if (s.has(hm(t))) { bad++; fail(`CP 1.10.: linka ${line} ${stop} ešte má ${t}`); }
  }
  const t14 = [...D.patterns].some((p) => D.routes[p.r].s === '14' && D.stops[p.stops[0]].n === 'Záborské'
    && D.stops[p.stops.at(-1)].n === 'Trojica' && p.trips.some((t) => t.t[1] === hm('7:00') && raptor.serviceActive(t.sv, di.num, di.weekday)));
  if (!t14) { bad++; fail('CP 1.10.: linka 14 o 7:00 zo Záborského nekončí na Trojici'); }
  if (!bad) ok(`zmeny CP od 1.10.2026 (${di.num}): všetkých ${expect.reduce((a, e) => a + e[2].length + e[3].length, 0) + 1} kontrol sedí`);

  // „zostaň sedieť“: nadväzujúce spoje z oznamu sa plánujú ako jeden autobus
  const grp = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  const seat = [
    ['Dulova Ves', 'Ľubotice *', '6:15', ['44', '28']],
    ['Bzenov', 'Záborské', '16:55', ['18', '14']],
    ['Surdok', 'Ľubotice *', '6:55', ['41', '13']],
    ['Karpatská', 'Poliklinika', '14:45', ['32A', '32']],
  ];
  for (const [a, b, t, lines] of seat) {
    const js = planJourneys(raptor, grp(a), grp(b), di, hm(t), 4);
    const hit = js.find((j) => j.legs.some((l) => l.type === 'stay')
      && j.legs.filter((l) => l.type === 'ride').map((l) => D.routes[l.route].s).join('>') === lines.join('>'));
    if (!hit) { bad++; fail(`zostaň sedieť ${a} → ${b} (${lines.join('→')}) sa nenašlo`); continue; }
    if (hit.transfers !== 0) { bad++; fail(`zostaň sedieť ${a} → ${b}: počíta sa ako ${hit.transfers} prestup`); }
  }
  if (!bad) ok(`zostaň sedieť (44→28, 18→14, 41→13, 32A→32) ${di.num}: ${seat.length}/${seat.length}, bez prestupu`);
}

// ── 4c: „Bez prestupu“ a cieľ s okolitými zastávkami ────────────────
{
  const hav = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
  const near = (la, lo, r, cap, skip = new Set()) => new Map(D.stops.map((x, i) => [i, hav(la, lo, x.la, x.lo)])
    .filter(([i, d]) => d <= r && !skip.has(i)).sort((a, b) => a[1] - b[1]).slice(0, cap).map(([i, d]) => [i, Math.round(d * 1.2 / 1.25)]));
  const group = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  let bad = 0;
  // 1) náhodné páry: priame spojenia sú naozaj bez prestupu a nie sú horšie ako
  //    najlepšie priame spojenie z bežného hľadania
  let pairs = 0, withDirect = 0;
  const names = [...new Set(D.stops.map((s) => s.n))].sort();
  for (let k = 0; k < 40; k++) {
    const a = names[(k * 37) % names.length], b = names[(k * 53 + 11) % names.length];
    if (a === b) continue;
    pairs++;
    const dj = planJourneys(raptor, group(a), group(b), di, 7 * 3600, 4, { direct: true });
    if (dj.some((j) => j.transfers !== 0)) { bad++; fail(`bez prestupu ${a} → ${b}: vrátilo spojenie s prestupom`); }
    if (dj.length) withDirect++;
    // bežné hľadanie posúva čas a nájde aj spoje na druhý deň — porovnať len v okne
    // RAPTORu (príchod do 20 h od zadaného času)
    const nj = planJourneys(raptor, group(a), group(b), di, 7 * 3600, 4).filter((j) => j.transfers === 0 && j.arrTime <= 27 * 3600);
    if (nj.length && (!dj.length || dj[0].arrTime > nj[0].arrTime)) { bad++; fail(`bez prestupu ${a} → ${b}: priame spojenie ${nj[0].arrTime} chýba`); }
  }
  // 2) „zostaň sedieť“ je bez prestupu aj v režime bez prestupu
  const octDay = dateInfoFor(inData('2026-10-09'));
  const seat = planJourneys(raptor, group('Dulova Ves'), group('Ľubotice *'), octDay, 6 * 3600 + 15 * 60, 4, { direct: true });
  if ((D.meta.patches || []).some((p) => p.id === 'dpmp-2026-10-vazby') && !seat.some((j) => j.legs.some((l) => l.type === 'stay'))) {
    bad++; fail('bez prestupu: spoj 44 → 28 („zostaň sedieť“) chýba');
  }
  // 3) Ľ. Podjavorinskej 21 → ZŠ Ľubotice: linka 37 z Lesníckej na Vranovskú (430 m od
  //    školy) — cieľ-zastávka zahŕňa okolité zastávky s chôdzou, nástup na bližšej Lesníckej
  if (D.meta.validTo >= 20261014) {
    const from = near(48.9815, 21.26427, 700, 8);
    const zs = group('ZŠ Ľubotice');
    const z = D.stops[[...zs.keys()][0]];
    const to = new Map([...zs, ...near(z.la, z.lo, 700, 12, new Set(zs.keys()))]);
    const day = dateInfoFor(inData('2026-10-14'));
    for (const direct of [false, true]) {
      const js = planJourneys(raptor, from, to, day, 6 * 3600, 4, { direct });
      const j37 = js.find((j) => j.legs[0]?.type === 'ride' && D.routes[j.legs[0].route].s === '37');
      if (!j37) { bad++; fail(`Podjavorinskej → ZŠ Ľubotice (${direct ? 'bez prestupu' : 'bežne'}): chýba linka 37`); continue; }
      if (D.stops[j37.legs[0].from].n !== 'Lesnícka' || j37.transfers !== 0 || !(j37.finalWalk > 0)) {
        bad++; fail(`Podjavorinskej → ZŠ Ľubotice: linka 37 má nastúpiť na Lesníckej a dôjsť pešo (${D.stops[j37.legs[0].from].n}, ${j37.transfers}, ${j37.finalWalk})`);
      }
    }
  }
  if (!bad) ok(`bez prestupu: ${pairs} párov (${withDirect} s priamym spojením), zostaň sedieť, Podjavorinskej → ZŠ Ľubotice linkou 37`);
}

// ── 4d: „zostaň sedieť“ len v nadväzujúcom spoji ────────────────────
// Po úseku „zostaň sedieť“ musí ísť práve spoj, ktorým autobus pokračuje —
// nie iná linka z tej istej zastávky (to je prestup) ani chôdza.
if ((D.links || []).length) {
  const day = dateInfoFor(D.meta.validFrom <= 20261014 && D.meta.validTo >= 20261014 ? '2026-10-14' : TEST_DATE);
  const tripsOf = (l) => D.patterns[l.pattern].trips.filter((t) => t.t[2 * l.boardPos + 1] + l.day * 86400 === l.dep && t.t[2 * l.alightPos] + l.day * 86400 === l.arr);
  const group = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  const names = [...new Set(D.stops.map((s) => s.n))].sort();
  const starts = [...new Set(D.links.map(([pi]) => D.stops[D.patterns[pi].stops[0]].n))];
  let stays = 0, bad = 0;
  for (const a of starts) for (let k = 0; k < names.length; k += 5) {
    if (names[k] === a) continue;
    for (const direct of [false, true]) {
      for (const j of planJourneys(raptor, group(a), group(names[k]), day, 6 * 3600, 2, { direct })) {
        j.legs.forEach((l, i) => {
          if (l.type !== 'stay') return;
          stays++;
          const nx = j.legs[i + 1];
          const okNext = nx?.type === 'ride' && tripsOf(j.legs[i - 1]).some((A) => tripsOf(nx).includes(raptor.cont.get(A)?.trip));
          if (!okNext || j.transfers < 0) {
            bad++;
            if (bad <= 5) fail(`zostaň sedieť ${a} → ${names[k]}: po ${D.routes[j.legs[i - 1].route].s} ide ${nx ? (nx.type === 'ride' ? `linka ${D.routes[nx.route].s}` : nx.type) : 'koniec'} (prestupy ${j.transfers})`);
          }
        });
      }
    }
  }
  if (!bad) ok(`zostaň sedieť: ${stays}× vždy v nadväzujúcom spoji (${starts.length} východísk)`);
}

// ── 4e: priame spoje (bez prestupu) — úplnosť proti hrubej sile ─────
// Pre každý spoj (aj neskorší z tej istej linky) a nadväzujúce spoje: najskorší
// príchod do cieľa pri nástupe s najmenšou chôdzou; jazda, ku ktorej cieľu sa
// dá od odchodu dôjsť pešo skôr, sa nepočíta. directJourneys musí každý taký
// spoj pokryť (neskorší alebo rovnaký odchod, skorší alebo rovnaký príchod).
{
  const day = dateInfoFor(D.meta.validFrom <= 20261014 && D.meta.validTo >= 20261014 ? '2026-10-14' : TEST_DATE);
  const days = [{ o: -1, ...day.prev }, { o: 0, num: day.num, weekday: day.weekday }, { o: 1, ...day.next }];
  const group = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  const names = [...new Set(D.stops.map((s) => s.n))].sort();
  const H = 20 * 3600;
  function oracle(fs, ts, t0) {
    const reach = new Map(), ex = new Map(), out = [];
    for (const [s, w] of fs) if (!(reach.get(s) <= t0 + w)) reach.set(s, t0 + w);
    for (const [s, w] of fs) for (const [s2, f] of raptor.foot[s]) if (!(reach.get(s2) <= t0 + w + f)) reach.set(s2, t0 + w + f);
    for (const [s, w] of ts) {
      if (!(ex.get(s)?.secs <= w)) ex.set(s, { secs: w, to: s, foot: 0 });
      for (const [s2, f] of raptor.foot[s]) if (!(ex.get(s2)?.secs <= w + f)) ex.set(s2, { secs: w + f, to: s, foot: f });
    }
    const pats = new Set();
    for (const s of reach.keys()) for (const [pi] of raptor.patternsAtStop[s]) pats.add(pi);
    for (const pi of pats) {
      const p = D.patterns[pi];
      for (const dd of days) for (const trip of p.trips) {
        if (!raptor.serviceActive(trip.sv, dd.num, dd.weekday)) continue;
        const sh = dd.o * 86400;
        let tb = null;
        const alight = (q, a, s) => {
          const e = ex.get(s);
          if (e == null || a > t0 + H) return;
          let bb = -1, bw = Infinity;
          for (let x = 0; x < q && x < p.stops.length - 1; x++) {
            const rt = reach.get(p.stops[x]), dep = trip.t[2 * x + 1] + sh;
            if (rt != null && dep >= rt && dep <= t0 + H && rt - t0 <= bw) { bw = rt - t0; bb = x; }
          }
          if (bb < 0) return;
          const leave = trip.t[2 * bb + 1] + sh - bw, off = leave - t0;
          if (off + (reach.get(s) ?? Infinity) <= a || off + (reach.get(e.to) ?? Infinity) <= a + e.foot) return;
          const c = { leave, arr: a + e.secs, w: bw + e.secs };
          if (!tb || c.arr < tb.arr || (c.arr === tb.arr && c.w < tb.w)) tb = c;
        };
        for (let q = 1; q < p.stops.length; q++) alight(q, trip.t[2 * q] + sh, p.stops[q]);
        for (let ct = trip, hop = 0; hop < 3; hop++) {
          const c = raptor.cont.get(ct);
          if (!c) break;
          const cp = D.patterns[c.pi];
          for (let q = 1; q < cp.stops.length; q++) alight(p.stops.length, c.trip.t[2 * q] + sh, cp.stops[q]);
          ct = c.trip;
        }
        if (tb) out.push(tb);
      }
    }
    return out;
  }
  let n = 0, miss = 0;
  for (let k = 0; k < 120; k++) {
    const a = names[(k * 37 + 5) % names.length], b = names[(k * 53 + 29) % names.length];
    if (a === b) continue;
    const fs = group(a), ts = group(b);
    for (const h of [5.25, 12, 21.5]) {
      const t0 = Math.round(h * 3600);
      n++;
      const js = raptor.directJourneys(fs, ts, day, t0);
      const lv = (j) => { const r = j.legs.find((l) => l.type === 'ride'); return r.dep - (j.legs[0].type === 'walk' ? j.legs[0].secs + fs.get(j.legs[0].from) : fs.get(r.from)); };
      const o = oracle(fs, ts, t0).find((o) => !js.some((j) => lv(j) >= o.leave && j.arrTime <= o.arr));
      if (o) { miss++; if (miss <= 3) fail(`priame spoje ${a} → ${b} ${h} h: chýba odchod ${fmt(o.leave)} s príchodom ${fmt(o.arr)}`); }
      if (js.some((j) => j.transfers !== 0)) { miss++; fail(`priame spoje ${a} → ${b}: spojenie s prestupom`); }
    }
  }
  // konkrétne prípady: z jednej zastávky pokračuje viac liniek; neskorší spoj
  // linky 32 pokračuje ako 45, skorší nie
  if ((D.meta.patches || []).some((p) => p.id === 'dpmp-2026-10-vazby') && D.meta.validTo >= 20261014) {
    const want = [
      ['HOBBY PARK *', 'Medulienka *', 6 * 3600 + 30 * 60, 7 * 3600 + 2 * 60, true],
      ['HOBBY PARK *', 'Pivovar *', 6 * 3600, 7 * 3600, false],
      ['Karpatská', 'Pivovar *', 5 * 3600 + 10 * 60, 7 * 3600, false],
    ];
    const seated = (js, arr) => js.some((j) => j.transfers === 0 && j.arrTime <= arr && j.legs.some((l) => l.type === 'stay'));
    for (const [a, b, t0, arr, alsoRaptor] of want) {
      if (!seated(planJourneys(raptor, group(a), group(b), day, t0, 4, { direct: true }), arr)) {
        miss++; fail(`bez prestupu ${a} → ${b} ${fmt(t0)}: chýba „zostaň sedieť“ s príchodom do ${fmt(arr)}`);
      }
      // RAPTOR: dve linky pokračujú z tej istej zastávky — obe sa musia dať
      if (alsoRaptor && !seated(raptor.query(group(a), group(b), day, t0), arr)) {
        miss++; fail(`RAPTOR ${a} → ${b} ${fmt(t0)}: chýba „zostaň sedieť“ s príchodom do ${fmt(arr)}`);
      }
    }
  }
  if (!miss) ok(`priame spoje: ${n} hľadaní zhodných s hrubou silou, HOBBY PARK/Karpatská → Medulienka/Pivovar so „zostaň sedieť“`);
}

// ── 4f: cieľ s okolitými zastávkami — autobus priamo na zastávku, nič kruhom ──
// Okolité zastávky (do 700 m, ako destStopsFor v appke) majú prirážku = chôdza:
// autobus priamo na zastávku nesmie vypadnúť kvôli o pár sekúnd skoršiemu
// príchodu s dlhou chôdzou; žiadne spojenie nesmie ísť kruhom (zastávka 2×).
{
  const hav = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
  const group = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  const dest = (n) => {
    const m = group(n), own = [...m.keys()].map((i) => D.stops[i]), extra = new Map();
    const c = [];
    D.stops.forEach((st, i) => { if (m.has(i)) return; let d = Infinity; for (const o of own) d = Math.min(d, hav(o.la, o.lo, st.la, st.lo)); if (d <= 700) c.push([i, d]); });
    c.sort((a, b) => a[1] - b[1]);
    for (const [i, d] of c.slice(0, 12)) { const w = Math.round(d * 1.2 / 1.25); m.set(i, w); extra.set(i, w); }
    return { m, extra };
  };
  // kruh = úsek končí na zastávke, kde už spojenie bolo (napr. jedna zastávka a pešo späť)
  const circular = (j) => {
    const legs = j.legs.filter((l) => l.type !== 'stay');
    const seen = new Set([legs[0].from]);
    for (const l of legs) { if (seen.has(l.to)) return true; seen.add(l.to); }
    return false;
  };
  let bad = 0;
  if (D.meta.validFrom <= 20261008 && D.meta.validTo >= 20261030) {
    const door = [
      ['Pri lipe *', 'Detská nemocnica', '2026-10-30', 8 * 3600 + 15 * 60, '12', 9 * 3600 + 52 * 60],
      ['Kamenná *', 'Korabinského *', '2026-10-08', 16 * 3600 + 55 * 60, '13', 17 * 3600 + 52 * 60],
      ['Centrum', 'Tulčícka *', '2026-10-23', 6 * 3600 + 29 * 60, '23', 7 * 3600],
    ];
    for (const [a, b, ds, t0, line, arr] of door) {
      const { m, extra } = dest(b);
      const js = planJourneys(raptor, group(a), m, dateInfoFor(ds), t0, 4, { toExtra: extra });
      const hit = js.some((j) => { const r = j.legs.filter((l) => l.type === 'ride').at(-1); return D.routes[r.route].s === line && D.stops[r.to].n === b && j.arrTime <= arr; });
      if (!hit) { bad++; fail(`${a} → ${b} ${ds} ${fmt(t0)}: chýba linka ${line} priamo na zastávku (do ${fmt(arr)})`); }
    }
  }
  // kruhové spojenia: krátke vzdialenosti, bežne aj bez prestupu
  const names = [...new Set(D.stops.map((s) => s.n))].sort();
  const first = (n) => D.stops[[...group(n).keys()][0]];
  let n = 0;
  const day = dateInfoFor(TEST_DATE);
  for (let k = 0; k < names.length && n < 150; k++) {
    const a = names[k], A = first(a);
    const b = names.find((x) => x !== a && hav(A.la, A.lo, first(x).la, first(x).lo) < 1200 && hav(A.la, A.lo, first(x).la, first(x).lo) > 300);
    if (!b) continue;
    const { m, extra } = dest(b);
    for (const t0 of [7 * 3600, 12 * 3600 + 15 * 60]) {
      n++;
      for (const direct of [false, true]) {
        for (const j of planJourneys(raptor, group(a), m, day, t0, 4, { direct, toExtra: extra })) {
          if (circular(j)) { bad++; if (bad <= 5) fail(`kruhové spojenie ${a} → ${b} ${fmt(t0)}${direct ? ' (bez prestupu)' : ''}: ${j.legs.map((l) => `${l.type} ${D.stops[l.from].n}→${D.stops[l.to].n}`).join(' | ')}`); }
        }
      }
    }
  }
  if (!bad) ok(`cieľ s okolitými zastávkami: autobus priamo na zastávku (Detská nemocnica, Korabinského, Tulčícka), ${n} krátkych hľadaní bez kruhových spojení`);
}

// ── 4g: spojenie horšie ako chôdza nesmie vytlačiť lepšie spojenie ─────
// (odmietne sa už pri výbere cieľa; inak krátke cesty ukázali len neskorý
// autobus alebo nič, hoci rozumné spojenie s prestupom existuje)
if (D.meta.validFrom <= 20261004 && D.meta.validTo >= 20261029) {
  const hav = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.hypot(x, y) * 6371000; };
  const group = (n) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === n).map(([, i]) => [i, 0]));
  const pt = (la, lo) => new Map(D.stops.map((x, i) => [i, hav(la, lo, x.la, x.lo)]).filter(([, d]) => d <= 700).sort((a, b) => a[1] - b[1]).slice(0, 8).map(([i, d]) => [i, Math.round(d * 1.2 / 1.25)]));
  const dest = (n) => {
    const m = group(n), own = [...m.keys()].map((i) => D.stops[i]), extra = new Map(), c = [];
    D.stops.forEach((st, i) => { if (m.has(i)) return; let d = Infinity; for (const o of own) d = Math.min(d, hav(o.la, o.lo, st.la, st.lo)); if (d <= 700) c.push([i, d]); });
    c.sort((a, b) => a[1] - b[1]);
    for (const [i, d] of c.slice(0, 12)) { const w = Math.round(d * 1.2 / 1.25); m.set(i, w); extra.set(i, w); }
    return { m, extra };
  };
  const cases = [
    [group('Potočná'), 'Nižná Šebastová', '2026-10-14', 16 * 3600 + 13 * 60, 16 * 3600 + 39 * 60],
    [group('Gemor *'), 'Pod Wilec.hôrkou *', '2026-10-17', 14 * 3600 + 24 * 60, 15 * 3600 + 4 * 60],
    [pt(49.01616, 21.31191), 'Gbolovky *', '2026-10-29', 12 * 3600 + 19 * 60, 13 * 3600 + 16 * 60],
    [pt(49.01169, 21.22207), 'ZŠ Prostějovská', '2026-10-04', 21 * 3600 + 6 * 60, 21 * 3600 + 15 * 60],
  ];
  let bad = 0;
  for (const [from, b, ds, t0, arr] of cases) {
    const { m, extra } = dest(b);
    const js = planJourneys(raptor, from, m, dateInfoFor(ds), t0, 4, { toExtra: extra });
    if (!js.some((j) => j.arrTime <= arr)) { bad++; fail(`→ ${b} ${ds} ${fmt(t0)}: chýba spojenie s príchodom do ${fmt(arr)} (je ${js.map((j) => fmt(j.arrTime)).join(', ') || 'nič'})`); }
  }
  // čas sa posúva od najskoršieho posúdeného odchodu (aj odmietnutého), inak
  // sa preskočia použiteľné odchody; chôdza vzdušnou čiarou ako v appke
  const straight = (a, b) => Math.round(hav(a[0], a[1], b[0], b[1]) * 1.2 / 1.25);
  const skip = [
    [[49.00234, 21.25442], [49.00822, 21.26720], null, '2026-10-28', 7 * 3600 + 38 * 60, 8 * 3600, 8 * 3600 + 25 * 60],
    [[49.00012, 21.26167], null, 'Šafárikova, cintorín *', '2026-10-23', 12 * 3600 + 58 * 60, 14 * 3600, 14 * 3600 + 30 * 60],
  ];
  for (const [a, bpt, bname, ds, t0, leaveBy, arr] of skip) {
    const fs = pt(a[0], a[1]);
    let ts, extra, walk;
    if (bpt) { ts = pt(bpt[0], bpt[1]); walk = straight(a, bpt); }
    else { ({ m: ts, extra } = dest(bname)); walk = Math.min(...[...group(bname).keys()].map((i) => straight(a, [D.stops[i].la, D.stops[i].lo]))); }
    const js = planJourneys(raptor, fs, ts, dateInfoFor(ds), t0, 4, { toExtra: extra, walkOnly: walk });
    const lv = (j) => { const r = j.legs.find((l) => l.type === 'ride'); const l0 = j.legs[0]; return r.dep - (l0.type === 'walk' ? l0.secs + fs.get(l0.from) : fs.get(r.from)); };
    if (!js.some((j) => lv(j) <= leaveBy && j.arrTime <= arr)) { bad++; fail(`${bname || bpt} ${ds} ${fmt(t0)}: chýba odchod do ${fmt(leaveBy)} s príchodom do ${fmt(arr)} (je ${js.map((j) => `${fmt(lv(j))}→${fmt(j.arrTime)}`).join(', ') || 'nič'})`); }
  }
  if (!bad) ok(`spojenie horšie ako chôdza nevytlačí lepšie ani nepreskočí odchody (Potočná, Gemor, Gbolovky, ZŠ Prostějovská, 2× krátka cesta)`);
}

// ── 4h: predĺženie CP od 1. 10. 2026 do 22. 12. 2026 (feed 1382_1384) ──
// Každý deň 1. 11. – 22. 12. má presne tie isté spoje ako ten istý deň v týždni
// 22.–28. 10. (17. 11. nie je deň pracovného pokoja → pracovný deň), po 22. 12. nič.
if (D.meta.patches?.some((p) => p.id === 'dpmp-2026-11-predlzenie')) {
  const active = (s) => {
    const { num, weekday } = dateInfoFor(s), ids = [];
    D.patterns.forEach((p, pi) => p.trips.forEach((t, ti) => { if (raptor.serviceActive(t.sv, num, weekday)) ids.push(pi * 1e4 + ti); }));
    return ids.join(',');
  };
  const ref = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25'].map(active);
  let bad = 0;
  for (let t = Date.UTC(2026, 10, 1); t <= Date.UTC(2026, 11, 31); t += 864e5) {
    const s = new Date(t).toISOString().slice(0, 10), { num, weekday } = dateInfoFor(s), got = active(s);
    if (num <= 20261222 ? got !== ref[weekday] : got !== '') { bad++; fail(`${s}: spoje nesedia s októbrovým CP (${got.split(',').filter(Boolean).length})`); }
  }
  if (D.meta.validTo !== 20261222) { bad++; fail(`platnosť datasetu do ${D.meta.validTo}, čakám 20261222`); }
  if (!bad) ok('CP od 1. 10. platí 1. 11. – 22. 12. 2026 (pracovné dni, soboty, nedele; 17. 11. pracovný deň), od 23. 12. nič');
}

// ── 4i: predĺženie feedu 1384_1385 / 1385_1386 (do 12. 12.) do 22. 12. 2026 ──
// Každý deň 2. 11. – 22. 12. má presne tie isté spoje (linka, zastávky, časy) ako ten
// istý deň v týždni 30. 11. – 6. 12. (z feedu DPMP), 13. – 22. 12. teda ako feed, po 22. 12. nič.
if (D.meta.patches?.some((p) => p.id === 'dpmp-2026-12-predlzenie')) {
  const active = (s) => {
    // podľa obsahu spoja (linka, zastávky, časy) — feed môže mať tie isté spoje
    // vo viacerých službách (napr. 1385 do 24. 11. a 1386 od 25. 11.)
    const { num, weekday } = dateInfoFor(s), ids = [];
    D.patterns.forEach((p) => p.trips.forEach((t) => { if (raptor.serviceActive(t.sv, num, weekday)) ids.push(`${D.routes[p.r].s}|${p.stops.join('.')}|${t.t.join('.')}`); }));
    return ids.sort().join(',');
  };
  const ref = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(active);
  let bad = 0;
  if (ref.some((r) => !r)) { bad++; fail('referenčný týždeň 30. 11. – 6. 12. bez spojov'); }
  for (let t = Date.UTC(2026, 10, 2); t <= Date.UTC(2026, 11, 31); t += 864e5) {
    const s = new Date(t).toISOString().slice(0, 10), { num, weekday } = dateInfoFor(s), got = active(s);
    if (num <= 20261222 ? got !== ref[weekday] : got !== '') { bad++; fail(`${s}: spoje nesedia s CP z feedu (${got.split(',').filter(Boolean).length})`); }
  }
  if (D.meta.validTo !== 20261222) { bad++; fail(`platnosť datasetu do ${D.meta.validTo}, čakám 20261222`); }
  if (!bad) ok(`CP z feedu ${D.meta.feedVersion} platí 2. 11. – 22. 12. 2026 (pracovné dni, soboty, nedele; 17. 11. pracovný deň), od 23. 12. nič`);
}

// ── 4j: CP DPMP od 13. 12. 2026 (oprava dpmp-2026-12-13, kým nevyjde nový feed) ──
// Kalendár: dni pracovného pokoja podľa zákona č. 241/1993 Z. z. v znení účinnom od 29. 10. 2026
// (https://static.slov-lex.sk/static/SK/ZZ/1993/241/20261029.print.html; 1. 9., 28. 10., 17. 11. nie sú
// dňami pracovného pokoja, § 4b ruší 8. 5. a 15. 9. len v roku 2026) → CP „sobota, nedeľa, sviatok“;
// pracovné dni počas školských prázdnin v Prešovskom kraji 2026/2027
// (https://www.minedu.sk/priloha-1-terminy-skolskych-prazdnin-20262027-a-20272028/) → „pracovný deň-prázdniny“.
if ((D.meta.patches || []).some((p) => p.id === 'dpmp-2026-12-13')) {
  const REST = ['20261224', '20261225', '20261226', '20270101', '20270106', '20270326', '20270329', '20270501', '20270508'];
  const SCHOOL_HOL = [['20261223', '20270107'], ['20270201', '20270201'], ['20270222', '20270226'], ['20270325', '20270330']];
  const kindOf = (num, weekday) => (weekday >= 5 || REST.includes(String(num)) ? 'SN'
    : SCHOOL_HOL.some(([a, z]) => String(num) >= a && String(num) <= z) ? 'PR' : 'PD');
  const active = (s) => {
    const { num, weekday } = dateInfoFor(s), ids = [];
    D.patterns.forEach((p) => p.trips.forEach((t) => { if (raptor.serviceActive(t.sv, num, weekday)) ids.push(`${D.routes[p.r].s}|${p.stops.join('.')}|${t.t.join('.')}`); }));
    return ids.sort().join(',');
  };
  const ref = { PD: active('2026-12-14'), PR: active('2026-12-23'), SN: active('2026-12-13') };
  let bad = 0;
  if (!ref.PD || !ref.PR || !ref.SN || ref.PD === ref.PR || ref.PD === ref.SN || ref.PR === ref.SN) { bad++; fail('CP 13.12.: referenčné dni PD/PR/SN chýbajú alebo sú rovnaké'); }
  if (active('2026-12-12') === ref.SN) { bad++; fail('CP 13.12.: 12. 12. už jazdí nový CP'); }
  let n = 0;
  for (let t = Date.UTC(2026, 11, 13), end = Date.parse(`${String(D.meta.validTo).replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3')}T00:00:00Z`); t <= end; t += 864e5) {
    const s = new Date(t).toISOString().slice(0, 10), { num, weekday } = dateInfoFor(s), k = kindOf(num, weekday);
    if (active(s) !== ref[k]) { bad++; fail(`CP 13.12.: ${s} nemá spoje typu ${k}`); }
    n++;
  }
  // body z oznamu DPMP „Zmena cestovných poriadkov od 13. decembra 2026“ (oznam3122026.pdf) a LCP od 13.12.2026
  const hm = (x) => { const [h, m] = x.split(':').map(Number); return h * 3600 + m * 60; };
  const deps = (line, stop, d) => {
    const set = new Set();
    for (const p of D.patterns) {
      if (D.routes[p.r].s !== line) continue;
      p.stops.forEach((si, k) => {
        if (D.stops[si].n !== stop || k === p.stops.length - 1) return;
        for (const t of p.trips) if (raptor.serviceActive(t.sv, d.num, d.weekday)) set.add(t.t[2 * k + 1]);
      });
    }
    return set;
  };
  const PD = dateInfoFor('2026-12-14'), PR = dateInfoFor('2026-12-23'), SN = dateInfoFor('2026-12-13');
  const expect = [
    // [linka, zastávka, deň, má byť, nemá byť, prečo]
    ['14', 'Železničná stanica', PD, ['14:15'], [], 'oznam: nový spoj 14:15 Železničná stanica – Záborské'],
    ['26', 'Veľká pošta', PD, ['5:17'], [], 'oznam: nový spoj 5:17 z Veľkej pošty'],
    ['39', 'Sídlisko III', SN, ['20:45'], [], 'oznam: víkendový spoj 20:45 Sídlisko III'],
    ['33', 'Delňa', PD, ['18:02'], ['18:05'], 'LCP 13.12.: linka 33 z Delne 18:02 (predtým 18:05)'],
    ['J', 'Sibírska', PD, ['14:14'], [], 'oznam: školský spoj J zo Sibírskej 14:14'],
    ['J', 'Sibírska', PR, [], ['14:14'], 'školské spoje nepremávajú cez prázdniny'],
  ];
  for (const [line, stop, d, yes, no, why] of expect) {
    const s = deps(line, stop, d);
    for (const t of yes) if (!s.has(hm(t))) { bad++; fail(`CP 13.12.: linka ${line} ${stop} ${d.num} chýba ${t} (${why})`); }
    for (const t of no) if (s.has(hm(t))) { bad++; fail(`CP 13.12.: linka ${line} ${stop} ${d.num} ešte má ${t} (${why})`); }
  }
  const lineOn = (line, d) => D.patterns.some((p) => D.routes[p.r].s === line && p.trips.some((t) => raptor.serviceActive(t.sv, d.num, d.weekday)));
  if (lineOn('44', SN)) { bad++; fail('CP 13.12.: linka 44 jazdí cez víkend (oznam: rušia sa víkendové spoje)'); }
  if ([PD, PR, SN].some((d) => lineOn('32A', d))) { bad++; fail('CP 13.12.: linka 32A ešte jazdí (v LCP od 13.12. je súčasťou linky 32)'); }
  if (!bad) ok(`CP DPMP od 13. 12. 2026: ${n} dní podľa kalendára (PD/PR/sobota-nedeľa-sviatok), ${expect.length + 2} bodov z oznamu sedí`);
}

// ── 4k: feed DPMP 1387 + oprava dpmp-1387 (most od 19. 12., „zostaň sedieť“, bežný CP do 30. 6. 2027) ──
// Dni do 31. 12. 2026 podľa calendar_dates feedu 1387 (DPMP: 23. 12. a 28.–30. 12. prázdniny, 24. 12. vlastný
// CP, 25.–27. 12. nedeľa, 31. 12. sobota); od 19. 12. linky 27/43 cez Mestskú halu (oznam DPMP 14. 12. 2026).
// 2027 podľa data/dpmp-lcp/2026-12-13/holidays.json: nedele a dni pracovného pokoja → NE, soboty → SO,
// pracovné dni počas školských prázdnin (Prešovský kraj) → PR, ostatné → PD.
if ((D.meta.patches || []).some((p) => p.id === 'dpmp-1387')) {
  const FEED = {
    20261213: 'NEm', 20261214: 'PDm', 20261215: 'PDm', 20261216: 'PDm', 20261217: 'PDm', 20261218: 'PDm',
    20261219: 'SO', 20261220: 'NE', 20261221: 'PD', 20261222: 'PD', 20261223: 'PR', 20261224: 'SD',
    20261225: 'NE', 20261226: 'NE', 20261227: 'NE', 20261228: 'PR', 20261229: 'PR', 20261230: 'PR', 20261231: 'SO',
  };
  const REST = ['20270101', '20270106', '20270326', '20270329', '20270501', '20270508'];
  const SCHOOL_HOL = [['20261223', '20270107'], ['20270201', '20270201'], ['20270222', '20270226'], ['20270325', '20270330']];
  const kindOf = (num, weekday) => FEED[num] || (weekday === 6 || REST.includes(String(num)) ? 'NE' : weekday === 5 ? 'SO'
    : SCHOOL_HOL.some(([a, z]) => String(num) >= a && String(num) <= z) ? 'PR' : 'PD');
  const active = (s) => {
    const { num, weekday } = dateInfoFor(s), ids = [];
    D.patterns.forEach((p) => p.trips.forEach((t) => { if (raptor.serviceActive(t.sv, num, weekday)) ids.push(`${D.routes[p.r].s}|${p.stops.join('.')}|${t.t.join('.')}`); }));
    return ids.sort().join(',');
  };
  const REF = { NEm: '2026-12-13', PDm: '2026-12-14', SO: '2026-12-19', NE: '2026-12-20', PD: '2026-12-21', PR: '2026-12-23', SD: '2026-12-24' };
  const ref = Object.fromEntries(Object.entries(REF).map(([k, s]) => [k, active(s)]));
  let bad = 0;
  const vals = Object.values(ref);
  if (vals.some((v) => !v) || new Set(vals).size !== vals.length) { bad++; fail('feed 1387: referenčné dni chýbajú alebo sú rovnaké'); }
  if (D.meta.validTo !== 20270630) { bad++; fail(`feed 1387: platnosť do ${D.meta.validTo}, čakám 20270630`); }
  let n = 0;
  for (let t = Date.UTC(2026, 11, 13), end = Date.UTC(2027, 5, 30); t <= end; t += 864e5) {
    const s = new Date(t).toISOString().slice(0, 10), { num, weekday } = dateInfoFor(s), k = kindOf(num, weekday);
    if (active(s) !== ref[k]) { bad++; if (bad < 6) fail(`feed 1387: ${s} nemá spoje typu ${k}`); }
    n++;
  }
  if (active('2027-07-01')) { bad++; fail('feed 1387: 1. 7. 2027 ešte jazdia spoje (letné prázdniny nie sú v kalendári)'); }
  const hm = (x) => { const [h, m] = x.split(':').map(Number); return h * 3600 + m * 60; };
  const deps = (line, stop, d) => {
    const set = new Set();
    for (const p of D.patterns) {
      if (D.routes[p.r].s !== line) continue;
      p.stops.forEach((si, k) => {
        if (D.stops[si].n !== stop || k === p.stops.length - 1) return;
        for (const t of p.trips) if (raptor.serviceActive(t.sv, d.num, d.weekday)) set.add(t.t[2 * k + 1]);
      });
    }
    return set;
  };
  const day = Object.fromEntries(Object.entries(REF).map(([k, s]) => [k, dateInfoFor(s)]));
  const jan = dateInfoFor('2027-01-11'), janSat = dateInfoFor('2027-01-09');
  const expect = [
    // [linka, zastávka, deň, má byť, nemá byť, prečo]
    ['14', 'Železničná stanica', day.PDm, ['14:15'], [], 'oznam 13. 12.: nový spoj 14:15 Železničná stanica – Záborské'],
    ['26', 'Veľká pošta', day.PD, ['5:17'], [], 'oznam 13. 12.: nový spoj 5:17 z Veľkej pošty'],
    ['39', 'Sídlisko III', day.NE, ['20:45'], [], 'oznam 13. 12.: víkendový spoj 20:45 Sídlisko III'],
    ['33', 'Delňa', jan, ['18:02'], ['18:05'], 'LCP 13. 12.: linka 33 z Delne 18:02 (predtým 18:05)'],
    ['J', 'Sibírska', day.PD, ['14:14'], [], 'oznam 13. 12.: školský spoj J zo Sibírskej 14:14'],
    ['J', 'Sibírska', day.PR, [], ['14:14'], 'školské spoje nepremávajú cez prázdniny'],
    // večerné odchody z LCP od 13. 12. (namiesto pozorovaní z 3. 9. 2026, test 4)
    ['28', 'Delňa', jan, ['19:50'], ['19:52'], 'LCP 13. 12.'], ['10', 'Fakultná nemocnica', jan, ['20:03'], ['20:04'], 'LCP 13. 12.'],
    ['18', 'Divadlo J. Záborského', jan, ['19:51'], ['19:50'], 'LCP 13. 12.'], ['21', 'Fintice', jan, ['20:10'], ['20:12'], 'LCP 13. 12.'],
    ['2', 'Budovateľská', jan, ['20:05'], ['20:04'], 'LCP 13. 12.'], ['22', 'Teriakovce', jan, ['20:10'], ['20:13'], 'LCP 13. 12.'],
    // most: školský spoj P od 19. 12. cez Železničnú stanicu a Škultétyho (LCP v1, oznam 14. 12.)
    ['P', 'Železničná stanica', day.PD, ['7:34'], [], 'oznam 14. 12.: P znovu cez Železničnú stanicu'],
    ['P', 'Škultétyho', jan, ['7:37'], [], 'oznam 14. 12.: P znovu cez Škultétyho'],
    ['P', 'Železničná stanica', day.PDm, [], ['7:34'], 'do 18. 12. ide P obchádzkou'],
    ['27', 'Mestská hala *', day.PD, ['7:07'], [], 'LCP v1: 27 z Terchovskej 7:00, Mestská hala +7'],
    ['27', 'Mestská hala *', janSat, ['7:13'], [], 'LCP v1: 27 cez víkend zo Za Kalváriou 7:05'],
    ['27', 'Mestská hala *', day.SO, ['19:13'], [], 'LCP v1: víkendový spoj 19:05 (doplnený podľa LCP)'],
  ];
  for (const [line, stop, d, yes, no, why] of expect) {
    const s = deps(line, stop, d);
    for (const t of yes) if (!s.has(hm(t))) { bad++; fail(`feed 1387: linka ${line} ${stop} ${d.num} chýba ${t} (${why})`); }
    for (const t of no) if (s.has(hm(t))) { bad++; fail(`feed 1387: linka ${line} ${stop} ${d.num} ešte má ${t} (${why})`); }
  }
  const lineOn = (line, d) => D.patterns.some((p) => D.routes[p.r].s === line && p.trips.some((t) => raptor.serviceActive(t.sv, d.num, d.weekday)));
  const via = (line, stop, d) => D.patterns.some((p) => D.routes[p.r].s === line && p.stops.some((si) => D.stops[si].n === stop)
    && p.trips.some((t) => raptor.serviceActive(t.sv, d.num, d.weekday)));
  if (lineOn('44', day.NE) || lineOn('44', janSat)) { bad++; fail('feed 1387: linka 44 jazdí cez víkend (oznam: rušia sa víkendové spoje)'); }
  if ([day.PD, day.PR, day.NE].some((d) => lineOn('32A', d))) { bad++; fail('feed 1387: linka 32A ešte jazdí'); }
  // most pápeža Františka: do 18. 12. obchádzka cez Budovateľskú, od 19. 12. Mestská hala, R sa ruší
  for (const [k, open] of [['NEm', false], ['PDm', false], ['SO', true], ['NE', true], ['PD', true], ['PR', true], ['SD', true]]) {
    const d = day[k];
    if (via('27', 'Mestská hala *', d) !== open || via('27', 'Budovateľská', d) === open) { bad++; fail(`most: linka 27 ${d.num} ${open ? 'nejde cez Mestskú halu' : 'už ide cez Mestskú halu'}`); }
  }
  if (via('43', 'Mestská hala *', day.PDm) || !via('43', 'Mestská hala *', day.PD) || !via('43', 'Mestská hala *', jan)) { bad++; fail('most: linka 43 nesedí (do 18. 12. obchádzka, potom Mestská hala)'); }
  if (!lineOn('R', day.PDm) || lineOn('R', day.PD) || lineOn('R', jan)) { bad++; fail('most: školský spoj R má jazdiť do 18. 12., potom nie'); }
  // „zostaň sedieť“ (LCP: linka 21 ďalej ako 23 na Trojici) aj v sobotu po konci feedu
  const grp = (nm) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === nm).map(([, i]) => [i, 0]));
  for (const d of [day.NE, janSat]) {
    const js = planJourneys(raptor, grp('Fintice'), grp('Malý Šariš'), d, hm('7:35'), 4);
    if (!js.some((j) => j.transfers === 0 && j.legs.some((l) => l.type === 'stay'))) { bad++; fail(`zostaň sedieť 21 → 23 (Fintice → Malý Šariš) ${d.num} sa nenašlo`); }
  }
  if ((D.links || []).length < 100) { bad++; fail(`feed 1387: väzieb „zostaň sedieť“ len ${(D.links || []).length}`); }
  if (!bad) ok(`feed DPMP 1387: ${n} dní 13. 12. 2026 – 30. 6. 2027 podľa kalendára, ${expect.length} bodov z oznamov a LCP, most od 19. 12., ${D.links.length} väzieb „zostaň sedieť“`);
}

// ── 4l: feed DPMP 1388 + oprava dpmp-1388 („zostaň sedieť“, bežný CP do 30. 6. 2027) ──
// Feed 1388 (19. 12. 2026 – 31. 3. 2027) má most pápeža Františka, vianočné dni a prázdniny; DPMP:
// 24. 12. vlastný CP, 25.–27. 12. nedeľa, 31. 12. sobota, 23. 12. – 8. 1. prázdniny (8. 1. podľa feedu PR).
// Od 1. 4. 2027 podľa data/dpmp-lcp/2026-12-13/holidays.json.
if ((D.meta.patches || []).some((p) => p.id === 'dpmp-1388')) {
  // PRv = prázdninový CP 23.–30. 12. bez popoludňajšej linky 37 (oznam DPMP Vianoce 2026)
  const FEED = { 20261223: 'PRv', 20261224: 'SD', 20261225: 'NE', 20261226: 'NE', 20261228: 'PRv', 20261229: 'PRv', 20261230: 'PRv', 20261231: 'SO', 20270108: 'PR' };
  const REST = ['20270101', '20270106', '20270326', '20270329', '20270501', '20270508'];
  const SCHOOL_HOL = [['20261223', '20270107'], ['20270201', '20270201'], ['20270222', '20270226'], ['20270325', '20270330']];
  const kindOf = (num, weekday) => FEED[num] || (weekday === 6 || REST.includes(String(num)) ? 'NE' : weekday === 5 ? 'SO'
    : SCHOOL_HOL.some(([a, z]) => String(num) >= a && String(num) <= z) ? 'PR' : 'PD');
  const active = (s) => {
    const { num, weekday } = dateInfoFor(s), ids = [];
    D.patterns.forEach((p) => p.trips.forEach((t) => { if (raptor.serviceActive(t.sv, num, weekday)) ids.push(`${D.routes[p.r].s}|${p.stops.join('.')}|${t.t.join('.')}`); }));
    return ids.sort().join(',');
  };
  const REF = { SO: '2026-12-19', NE: '2026-12-20', PD: '2026-12-21', PRv: '2026-12-23', PR: '2027-01-04', SD: '2026-12-24' };
  const ref = Object.fromEntries(Object.entries(REF).map(([k, s]) => [k, active(s)]));
  let bad = 0;
  const vals = Object.values(ref);
  if (vals.some((v) => !v) || new Set(vals).size !== vals.length) { bad++; fail('feed 1388: referenčné dni chýbajú alebo sú rovnaké'); }
  if (D.meta.validTo !== 20270630) { bad++; fail(`feed 1388: platnosť do ${D.meta.validTo}, čakám 20270630`); }
  let n = 0;
  for (let t = Date.UTC(2026, 11, 19), end = Date.UTC(2027, 5, 30); t <= end; t += 864e5) {
    const s = new Date(t).toISOString().slice(0, 10), { num, weekday } = dateInfoFor(s), k = kindOf(num, weekday);
    if (active(s) !== ref[k]) { bad++; if (bad < 6) fail(`feed 1388: ${s} nemá spoje typu ${k}`); }
    n++;
  }
  if (active('2027-07-01')) { bad++; fail('feed 1388: 1. 7. 2027 ešte jazdia spoje (letné prázdniny nie sú v kalendári)'); }
  const hm = (x) => { const [h, m] = x.split(':').map(Number); return h * 3600 + m * 60; };
  const deps = (line, stop, d) => {
    const set = new Set();
    for (const p of D.patterns) {
      if (D.routes[p.r].s !== line) continue;
      p.stops.forEach((si, k) => {
        if (D.stops[si].n !== stop || k === p.stops.length - 1) return;
        for (const t of p.trips) if (raptor.serviceActive(t.sv, d.num, d.weekday)) set.add(t.t[2 * k + 1]);
      });
    }
    return set;
  };
  const day = Object.fromEntries(Object.entries(REF).map(([k, s]) => [k, dateInfoFor(s)]));
  const jan = dateInfoFor('2027-01-11'), janSat = dateInfoFor('2027-01-09'), apr = dateInfoFor('2027-04-12'), aprSat = dateInfoFor('2027-04-10');
  const expect = [
    // [linka, zastávka, deň, má byť, nemá byť, prečo]
    ['26', 'Veľká pošta', day.PD, ['5:17'], [], 'oznam 13. 12.: nový spoj 5:17 z Veľkej pošty'],
    ['39', 'Sídlisko III', day.NE, ['20:45'], [], 'oznam 13. 12.: víkendový spoj 20:45 Sídlisko III'],
    ['33', 'Delňa', jan, ['18:02'], ['18:05'], 'LCP 13. 12.: linka 33 z Delne 18:02 (predtým 18:05)'],
    ['J', 'Sibírska', day.PD, ['14:14'], [], 'oznam 13. 12.: školský spoj J zo Sibírskej 14:14'],
    ['J', 'Sibírska', day.PR, [], ['14:14'], 'školské spoje nepremávajú cez prázdniny'],
    ['28', 'Delňa', jan, ['19:50'], ['19:52'], 'LCP 13. 12.'], ['21', 'Fintice', jan, ['20:10'], ['20:12'], 'LCP 13. 12.'],
    ['P', 'Železničná stanica', day.PD, ['7:34'], [], 'LCP 19. 12.: P cez Železničnú stanicu'],
    ['P', 'Škultétyho', apr, ['7:37'], [], 'LCP 19. 12.: P cez Škultétyho (aj po konci feedu)'],
    ['27', 'Mestská hala *', day.PD, ['7:07'], [], 'LCP 19. 12.: 27 z Terchovskej 7:00, Mestská hala +7'],
    ['27', 'Mestská hala *', janSat, ['7:13'], [], 'LCP 19. 12.: 27 cez víkend zo Za Kalváriou 7:05'],
    ['27', 'Mestská hala *', aprSat, ['19:13'], [], 'LCP 19. 12.: víkendový spoj 19:05 (aj po konci feedu)'],
    // feed 1388 oproti 1387: linka 34 6:03 cez Budovateľskú/Pekárne/Priemyselné centrum (LCP 19. 12. „po Priem. cen., ďalej ako 43“)
    ['34', 'Pekárne *', day.PD, ['6:17'], [], 'LCP 19. 12.: linka 34 6:03 z Pod Šalgovíkom cez Pekárne'],
    ['41', 'Na Hlavnej', day.PD, ['7:36'], [], 'LCP 19. 12.: linka 41 7:20 zo Surdoku až na Veľkú poštu'],
    ['37', 'Hinrichs', day.PRv, [], ['14:40'], 'oznam DPMP Vianoce 2026: linka 37 popoludní 23.–31. 12. nepremáva'],
    ['37', 'Hinrichs', day.PR, ['14:40'], [], 'linka 37 14:40 v prázdniny po Vianociach znova (4. 1. 2027)'],
    ['37', 'Hinrichs', day.PD, ['14:40'], [], 'linka 37 14:40 v pracovné dni'],
  ];
  for (const [line, stop, d, yes, no, why] of expect) {
    const s = deps(line, stop, d);
    for (const t of yes) if (!s.has(hm(t))) { bad++; fail(`feed 1388: linka ${line} ${stop} ${d.num} chýba ${t} (${why})`); }
    for (const t of no) if (s.has(hm(t))) { bad++; fail(`feed 1388: linka ${line} ${stop} ${d.num} ešte má ${t} (${why})`); }
  }
  const lineOn = (line, d) => D.patterns.some((p) => D.routes[p.r].s === line && p.trips.some((t) => raptor.serviceActive(t.sv, d.num, d.weekday)));
  const via = (line, stop, d) => D.patterns.some((p) => D.routes[p.r].s === line && p.stops.some((si) => D.stops[si].n === stop)
    && p.trips.some((t) => raptor.serviceActive(t.sv, d.num, d.weekday)));
  if (lineOn('44', day.NE) || lineOn('44', aprSat)) { bad++; fail('feed 1388: linka 44 jazdí cez víkend (oznam: rušia sa víkendové spoje)'); }
  if ([day.PD, day.PR, day.NE].some((d) => lineOn('32A', d))) { bad++; fail('feed 1388: linka 32A ešte jazdí'); }
  for (const d of [day.SO, day.NE, day.PD, day.PRv, day.PR, day.SD, jan, apr]) {
    if (!via('27', 'Mestská hala *', d) || via('27', 'Budovateľská', d)) { bad++; fail(`most: linka 27 ${d.num} nejde cez Mestskú halu`); }
  }
  if (!via('43', 'Mestská hala *', day.PD) || !via('43', 'Mestská hala *', apr)) { bad++; fail('most: linka 43 nejde cez Mestskú halu'); }
  if (lineOn('R', day.PD) || lineOn('R', apr)) { bad++; fail('most: školský spoj R má byť zrušený'); }
  // „zostaň sedieť“ (LCP: linka 21 ďalej ako 23 na Trojici) aj v sobotu po konci feedu
  const grp = (nm) => new Map(D.stops.map((s, i) => [s, i]).filter(([s]) => s.n === nm).map(([, i]) => [i, 0]));
  for (const d of [day.NE, aprSat]) {
    const js = planJourneys(raptor, grp('Fintice'), grp('Malý Šariš'), d, hm('7:35'), 4);
    if (!js.some((j) => j.transfers === 0 && j.legs.some((l) => l.type === 'stay'))) { bad++; fail(`zostaň sedieť 21 → 23 (Fintice → Malý Šariš) ${d.num} sa nenašlo`); }
  }
  if ((D.links || []).length < 100) { bad++; fail(`feed 1388: väzieb „zostaň sedieť“ len ${(D.links || []).length}`); }
  if (!bad) ok(`feed DPMP 1388: ${n} dní 19. 12. 2026 – 30. 6. 2027 podľa kalendára, ${expect.length} bodov z oznamov a LCP, most, ${D.links.length} väzieb „zostaň sedieť“`);
}

// ── 5: nočné spoje cez polnoc ───────────────────────────────────────
const nightPat = D.patterns.filter((p) => ['N1', 'N2'].includes(D.routes[p.r].s));
if (nightPat.length) {
  const anyNight = nightPat.some((p) => p.trips.some((t) => t.t[1] >= 23 * 3600));
  ok(`nočné linky v datasete: ${nightPat.length} patternov${anyNight ? ' (vrátane spojov po 23:00)' : ''}`);
} else {
  console.warn('⚠ nočné linky N1/N2 nemajú patterny');
}

console.log(failures ? `\nZLYHANIA: ${failures}` : '\nVšetky kontroly prešli.');
process.exit(failures ? 1 : 0);
