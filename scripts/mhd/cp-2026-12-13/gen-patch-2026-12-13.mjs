#!/usr/bin/env node
// NÁVRH (scratch, nezverejnené): oprava GTFS feedu 1385_1386 na linkové CP DPMP platné od 13. 12. 2026.
//
//   node gen-patch-2026-12-13.mjs [--validate-old] [--root /home/user/mhdpo] [--out patch.json]
//        [--valid-to 20270131] [--holidays holidays.json] [--bridge closed|open]
//
// Zdroj: oficiálne LCP DPMP od 13.12.2026 (data/dpmp-lcp/current/news-subory/LCP), rozparsované
// opraveným parserom lcp-parse2.py do new2.json. Pravidlo DPMP: čas na zastávke k = odchod z prvej
// zastávky + posun pred názvom zastávky; pri spoji „zo zastávky X“ je uvedený čas odchod z X.
//
// Ako sa tvorí spoj (nič sa nevymýšľa):
//   A) základná trasa / „po X“ / „zo zastávky X“ / „ďalej ako linka N“ / „čaká …“ / „ďalej pokračuje“
//      (zastávky za cieľom vypísané v zozname) / „neobsluhuje X (jazdný čas -N min.)“:
//      zastávky = úsek zoznamu LCP, stop_id = mapovanie podľa spojov GTFS tej istej linky,
//      časy = odchod + posun z PDF (presne podľa pravidla DPMP),
//   B) iné varianty (cez, zachádzka, vynechá, ďalej do …, zo zastávky mimo zoznamu): kópia spoja GTFS
//      1386, ktorý v starom CP (LCP od 1.10.2026) vysvetľuje odchod s tými istými písmenami a ten istý text
//      vysvetlivky, posunutá na nový odchod; overí sa, že odchýlky od nového PDF sú rovnaké ako odchýlky
//      vzoru od starého PDF. Inak → 'unhandled'.
//   C) linky 27, 43 a školský spoj P: nové CP platia až po obnovení mosta (titulná strana LCP) —
//      parameter --bridge; pri 'closed' (predvolené) sa pre 27/43 použije starý LCP (1.10.2026), pre
//      P a R kópia spojov GTFS 1386 (ROZHODNUTIE ČLOVEKA — viď report).
//
// --validate-old: krok 1 — spoje z LCP od 1.10.2026 (old2.json) vs. GTFS 1386 (PD/SO/NE).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadGtfs, sec, hms, hm, nameEq, clean, legendText, legendCanon, classify, mapDirection, mapDirectionLoose, ALIAS } from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(k);
const ROOT = arg('--root', '/home/user/mhdpo');
const VALIDATE = flag('--validate-old');
const OUT = arg('--out', join(HERE, 'patch-1385_1386-dpmp-2026-12-13.json'));
const REPORT = arg('--report', join(HERE, VALIDATE ? 'report-validate-old.json' : 'report-2026-12-13.json'));
const VALID_FROM = '20261213';
const VALID_TO_ARG = arg('--valid-to', null);
const HOLIDAYS = arg('--holidays', existsSync(join(HERE, 'holidays.json')) ? join(HERE, 'holidays.json') : null);
const HOL = HOLIDAYS ? JSON.parse(readFileSync(HOLIDAYS, 'utf8')) : null;
// --bridge pdf (predvolené od LCP aktualizovaného 10. 12. 2026): linky 27, 43 aj školské spoje P, R podľa
// nového PDF (DPMP doň vložil CP 27/43 s obchádzkou a spoje P#, R# „do obnovenia dopravy po moste“);
// --bridge closed = stav pred 10. 12. (27/43 zo starého LCP, P/R kópia GTFS)
const BRIDGE = arg('--bridge', 'pdf');
const VALID_TO = VALID_TO_ARG || HOL?.validTo || '20270131';

const G = loadGtfs(join(ROOT, 'data/gtfs-presov'));
if (G.feed.feed_version !== '1385_1386') throw new Error(`feed ${G.feed.feed_version}, čakám 1385_1386`);
const OLD = JSON.parse(readFileSync(join(HERE, 'old2.json'), 'utf8'));
const NEW = JSON.parse(readFileSync(join(HERE, 'new2.json'), 'utf8'));
const LCP = VALIDATE ? OLD : NEW;

const routeIdsFor = (line) => [line, line + 'A', line + 'D'].filter((r) => [...G.trips.values()].some((t) => t.route_id === r));
const dirKey = (b) => `${b.line}|${b.smer.replace('Kpt.Nálepku', 'Kpt. Nálepku').replace(/ - /g, ', ')}`;
const ll = (sid) => [Number(G.stops.get(sid).stop_lat), Number(G.stops.get(sid).stop_lon)];
function dist(a, b) {
  const [la1, lo1] = ll(a), [la2, lo2] = ll(b), r = Math.PI / 180;
  return Math.hypot((lo2 - lo1) * r * Math.cos(((la1 + la2) / 2) * r), (la2 - la1) * r) * 6371000;
}

const report = { unmappedStops: [], mappingConflicts: [], platformTable: {}, platformConflicts: [], legend: [], unhandled: [], uncertain: [], summary: {} };

// ── 1. mapovanie zastávok ────────────────────────────────────────────
function mapAll(L, rep = report) {
  const maps = new Map();
  for (const b of L) {
    const rids = routeIdsFor(b.line);
    const strict = mapDirection(b, G, rids);
    const loose = mapDirectionLoose(b, G, rids, strict);
    maps.set(b, b.stops.map((s, i) => {
      if (strict[i].stop_id) return { ...strict[i], how: 'strict' };
      if (loose[i].stop_id) return { ...loose[i], how: 'loose' };
      return { stop_id: null, votes: [], how: null };
    }));
  }
  // tabuľka (názov, nástupište) → stop_id z mapovaní; doplní nenamapované zastávky
  const plat = new Map();
  for (const [b, m] of maps) b.stops.forEach((s, i) => {
    if (!m[i].stop_id || s.platform == null) return;
    const k = `${ALIAS[s.base] || s.base}#${s.platform}`;
    if (!plat.has(k)) plat.set(k, new Map());
    plat.get(k).set(m[i].stop_id, (plat.get(k).get(m[i].stop_id) || 0) + 1);
  });
  for (const [k, v] of plat) {
    rep.platformTable[k] = Object.fromEntries(v);
    if (v.size > 1) rep.platformConflicts.push({ stop: k, stop_ids: Object.fromEntries(v) });
  }
  for (const [b, m] of maps) b.stops.forEach((s, i) => {
    if (m[i].stop_id) {
      if (m[i].conflict) rep.mappingConflicts.push({ dir: dirKey(b), i, name: s.name, votes: m[i].votes });
      return;
    }
    const k = `${ALIAS[s.base] || s.base}#${s.platform}`;
    const v = plat.get(k);
    if (s.platform != null && v && v.size === 1) { m[i] = { stop_id: [...v.keys()][0], votes: [], how: 'platform-table' }; return; }
    // prvá / posledná zastávka smeru: stop_id, z ktorého spoje GTFS tejto linky začínajú / kde končia (hlasovanie)
    if (i === 0 || i === b.stops.length - 1) {
      const votes = new Map();
      for (const t of G.trips.values()) {
        if (!routeIdsFor(b.line).includes(t.route_id) || !/^138[56]_/.test(t.service_id)) continue;
        const r = i === 0 ? G.ST.get(t.trip_id)[0] : G.ST.get(t.trip_id).at(-1);
        if (nameEq(s.base, clean(G.stops.get(r.stop_id).stop_name))) votes.set(r.stop_id, (votes.get(r.stop_id) || 0) + 1);
      }
      const v = [...votes].sort((x, y) => y[1] - x[1]);
      if (v.length) {
        m[i] = { stop_id: v[0][0], votes: v, how: i === 0 ? 'start-vote' : 'end-vote' };
        rep.terminalVotes = rep.terminalVotes || [];
        rep.terminalVotes.push({ dir: dirKey(b), i, name: s.name, chosen: v[0][0], votes: Object.fromEntries(v) });
        return;
      }
    }
    // jediná zastávka GTFS s týmto názvom
    const byName = [...G.stops.values()].filter((x) => nameEq(s.base, clean(x.stop_name)));
    if (byName.length === 1) { m[i] = { stop_id: byName[0].stop_id, votes: [], how: 'unique-name' }; return; }
    rep.unmappedStops.push({ dir: dirKey(b), i, off: s.off, name: s.name, base: s.base, platform: s.platform, zone: s.zone,
      gtfsCandidates: byName.map((x) => `${x.stop_id} ${x.stop_name} (${x.stop_lat},${x.stop_lon})`) });
  });
  return maps;
}
const MAPS = mapAll(LCP);
const OLDREP = { unmappedStops: [], mappingConflicts: [], platformTable: {}, platformConflicts: [] };
const OLDMAPS = VALIDATE ? MAPS : mapAll(OLD, OLDREP);
if (!VALIDATE) for (const [b, m] of OLDMAPS) MAPS.set(b, m);

// smerové údaje pre nové spoje (direction_id podľa spojov GTFS, ktoré hlasovali)
function dirMeta(b, m) {
  const ids = new Set(m.map((x) => x.stop_id).filter(Boolean));
  const cnt = new Map();
  for (const t of G.trips.values()) {
    if (!routeIdsFor(b.line).includes(t.route_id) || !/^1386_/.test(t.service_id)) continue;
    const st = G.ST.get(t.trip_id);
    if (st.every((r) => ids.has(r.stop_id))) cnt.set(t.direction_id, (cnt.get(t.direction_id) || 0) + 1);
  }
  const d = [...cnt].sort((a, b2) => b2[1] - a[1])[0];
  return { direction_id: d ? d[0] : '' };
}

// ── 2. vysvetlivky ───────────────────────────────────────────────────
const LEG = new Map(); // b → {letter → classification}
for (const b of VALIDATE ? LCP : [...LCP, ...OLD]) {
  const used = new Set(Object.values(b.deps).flat().flatMap((d) => [...d.flags]));
  const c = {};
  for (const L of used) {
    const raw = b.legend[L];
    if (raw == null && L !== '&') { c[L] = { kind: 'variant', text: '', why: 'písmeno bez vysvetlivky (parser)' }; continue; }
    c[L] = classify(raw, b.stops, L);
  }
  LEG.set(b, c);
  if (LCP.includes(b)) for (const [L, x] of Object.entries(c)) report.legend.push({ dir: dirKey(b), letter: L, text: legendText(b.legend[L]), kind: x.kind, why: x.why });
}

// ── 3. syntéza spoja z LCP ───────────────────────────────────────────
// prvé zastávky smerov každej linky (pre „ďalej ako linka N“: spoj končí tam, kde linka N začína)
const FIRST = new Map();
for (const b of [...OLD, ...NEW]) {
  if (!FIRST.has(b.line)) FIRST.set(b.line, new Set());
  FIRST.get(b.line).add(b.stops[0]?.base);
}
// konečné / začiatočné stop_id podľa spojov GTFS danej linky (spoj „po X“ môže končiť na inom nástupišti X)
const ENDS = new Map(); // `${route}|end|${prevSid}|${name}` → Map(stop_id → n), `${route}|start|${nextSid}|${name}`
for (const t of G.trips.values()) {
  const st = G.ST.get(t.trip_id);
  if (st.length < 2) continue;
  const kE = `${t.route_id}|end|${st.at(-2).stop_id}|${clean(G.stops.get(st.at(-1).stop_id).stop_name)}`;
  const kS = `${t.route_id}|start|${st[1].stop_id}|${clean(G.stops.get(st[0].stop_id).stop_name)}`;
  for (const [k, sid] of [[kE, st.at(-1).stop_id], [kS, st[0].stop_id]]) {
    if (!ENDS.has(k)) ENDS.set(k, new Map());
    ENDS.get(k).set(sid, (ENDS.get(k).get(sid) || 0) + 1);
  }
}
// spoje GTFS tej istej linky, ktoré idú (susedná zastávka → X) a tam končia / odtiaľ začínajú
function terminalStop(b, sid, kind, neighbour) {
  const nm = clean(G.stops.get(sid).stop_name);
  const counts = new Map();
  for (const r of routeIdsFor(b.line)) for (const [x, n] of ENDS.get(`${r}|${kind}|${neighbour}|${nm}`) || []) counts.set(x, (counts.get(x) || 0) + n);
  if (counts.size !== 1 || counts.has(sid)) return null;
  return [...counts.keys()][0];
}

// mode: 'split' = „a-b'“ ako príchod-odchod (nový PDF rozsahy nemá); 'first' / 'second' = jedno číslo
function synth(b, d, mode = 'split', opts = {}) {
  const m = MAPS.get(b);
  const list = b.stops;
  const cls = [...d.flags].map((L) => ({ L, ...LEG.get(b)[L] }));
  const variants = cls.filter((c) => c.kind === 'variant' || c.kind === 'day');
  if (variants.length) return { variant: variants };
  const term = list.findLastIndex((s) => !s.after_terminal);
  let a = 0, z = term, skip = null;
  let ext = cls.find((c) => c.kind === 'extend');
  if (ext) z = list.length - 1;
  const tx = cls.find((c) => c.kind === 'truncExt');
  if (tx) ext = tx;
  const tth = cls.find((c) => c.kind === 'truncThen');
  const tr = cls.filter((c) => c.kind === 'trunc' || c.kind === 'startTrunc' || c.kind === 'truncExt' || c.kind === 'truncThen');
  const stt = cls.filter((c) => c.kind === 'start' || c.kind === 'startTrunc');
  if (tr.length > 1 || stt.length > 1) return { error: `viac písmen „po/zo“ naraz (${d.flags})` };
  if (tr.length) z = tr[0].kind === 'startTrunc' ? tr[0].to : tr[0].at;
  if (stt.length) a = stt[0].at;
  const sk = cls.find((c) => c.kind === 'skipShift');
  if (sk) skip = sk;
  // „ďalej ako linka N“ bez „po X“: spoj končí na prvej zastávke linky N, ak leží na trase pred cieľom
  const notes = [];
  if (!tr.length && opts.linkCut !== false) for (const c of cls.filter((x) => x.kind === 'link')) {
    const n = c.text.match(/ako\s+(?:linka|l\.)?\s*(?:č\.)?\s*(N?\d+[A-Z]?)/i)?.[1];
    if (!n || !FIRST.has(n)) continue;
    const k = list.findIndex((s, i) => i > a && i < z && [...FIRST.get(n)].some((f) => f && nameEq(f, s.base)));
    if (k > 0) { z = k; notes.push(`spoj ukončený na ${list[k].base}, kde začína linka ${n} („${c.text}“)`); }
  }
  if (a >= z) return { error: `prázdny úsek ${a}–${z}` };
  const T = d.h * 3600 + d.m * 60;
  const offA = (s) => (mode === 'second' ? s.off : s.arr), offD = (s) => (mode === 'first' ? s.arr : s.off);
  const base = T - offD(list[a]) * 60;
  const rows = [];
  for (let k = a; k <= z; k++) {
    if (list[k].after_terminal && !ext) continue;
    if (list[k].only_for && !d.flags.includes(list[k].only_for)) continue;
    if (skip && k === skip.at) continue;
    const sh = skip && k > skip.at ? -skip.minus * 60 : 0;
    if (!m[k].stop_id) return { error: `nenamapovaná zastávka ${list[k].name}` };
    rows.push([m[k].stop_id, base + offA(list[k]) * 60 + sh, base + offD(list[k]) * 60 + sh, k]);
  }
  // „po X, ďalej A, B, C“: pokračovanie podľa spojov GTFS linky, ktoré idú X → A → B → C
  // (stop_id a jazdné doby od X z GTFS; v PDF časy pre A, B, C nie sú) — vždy neisté
  if (tth) {
    const xs = rows.at(-1)[0], xName = clean(G.stops.get(xs).stop_name);
    const prof = new Map();
    for (const t of G.trips.values()) {
      if (!routeIdsFor(b.line).includes(t.route_id)) continue;
      const st = G.ST.get(t.trip_id);
      for (let j = 0; j + tth.then.length < st.length; j++) {
        if (!nameEq(xName, clean(G.stops.get(st[j].stop_id).stop_name))) continue;
        if (!tth.then.every((n, q) => nameEq(n, clean(G.stops.get(st[j + 1 + q].stop_id).stop_name)))) continue;
        const key = st.slice(j, j + 1 + tth.then.length).map((r) => `${r.stop_id}:${sec(r.arrival_time) - sec(st[j].departure_time)}`).join(',');
        prof.set(key, (prof.get(key) || 0) + 1);
      }
    }
    const best = [...prof].sort((x, y) => y[1] - x[1]);
    if (!best.length) return { variant: [{ ...tth, kind: "variant", why: `pokračovanie „${tth.text}“: v GTFS nie je spoj linky ${b.line} s touto postupnosťou` }] };
    const segs = best[0][0].split(',').map((x) => x.split(':'));
    if (segs[0][0] !== xs) notes.push(`zastávka ${xName}: v GTFS iné nástupište (${segs[0][0]}) ako v zozname PDF (${xs}) — ponechané podľa PDF`);
    const tX = rows.at(-1)[1];
    rows.at(-1)[2] = rows.at(-1)[1];
    for (const [sid, rel] of segs.slice(1)) rows.push([sid, tX + Number(rel), tX + Number(rel), -1]);
    notes.push(`pokračovanie ${tth.then.join(', ')}: stop_id a jazdné doby zo spojov GTFS (${best[0][1]}× rovnaký profil${best.length > 1 ? `, ${best.length - 1} iných profilov` : ''}); v PDF časy nie sú`);
  }
  rows[0][1] = rows[0][2];
  rows.at(-1)[2] = rows.at(-1)[1];
  // skrátený spoj: konečná / začiatok na nástupišti, ktoré GTFS pre túto linku používa
  if (opts.termSub !== false) {
    {
      const alt = rows.length > 1 && terminalStop(b, rows.at(-1)[0], 'end', rows.at(-2)[0]);
      if (alt) { notes.push(`koniec na stop_id ${alt} namiesto ${rows.at(-1)[0]} (${clean(G.stops.get(alt).stop_name)}; tak končia spoje linky v GTFS)`); rows.at(-1)[0] = alt; }
    }
    {
      const alt = rows.length > 1 && terminalStop(b, rows[0][0], 'start', rows[1][0]);
      if (alt) { notes.push(`začiatok na stop_id ${alt} namiesto ${rows[0][0]} (tak začínajú spoje linky v GTFS)`); rows[0][0] = alt; }
    }
  }
  return { rows, a, z, cls, notes };
}

// ── 4. vysvetlenie odchodov LCP spojmi GTFS (krok 1 a vzory pre varianty) ──
const COLSVC = { school: ['1386_PD'], weekend: ['1386_SO', '1386_NE'] };
function explainAll(L, maps) {
  const res = []; // {b, col, svc, d, synth, gtfs, cls}
  const pool = new Map(); // svc|route → [trip]
  for (const t of G.trips.values()) {
    const k = `${t.service_id}|${t.route_id}`;
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k).push(t);
  }
  const usedTrips = new Set();
  const items = [];
  for (const b of L) for (const col of ['school', 'weekend']) for (const svc of COLSVC[col]) for (const d of b.deps[col]) {
    const hasRange = b.stops.some((x) => x.arr !== x.off);
    const alts = hasRange ? ['split', 'first', 'second'].map((md) => synth(b, d, md)) : [synth(b, d)];
    items.push({ b, col, svc, d, s: alts[0], alts });
  }
  const tripRows = (t) => G.ST.get(t.trip_id).map((r) => [r.stop_id, sec(r.arrival_time), sec(r.departure_time)]);
  const cmp = (A, B) => {
    if (A.length !== B.length || A.some((x, i) => x[0] !== B[i][0])) return null;
    let maxd = 0;
    A.forEach((x, i) => { maxd = Math.max(maxd, Math.abs(x[2] - B[i][2]), i ? Math.abs(x[1] - B[i][1]) : 0); });
    return maxd;
  };
  const candsOf = (it) => routeIdsFor(it.b.line).flatMap((r) => pool.get(`${it.svc}|${r}`) || []);
  // kolo 1: presná zhoda; kolo 2: ±60 s; kolo 3: rovnaký úsek zastávok, väčšia odchýlka (≤ 5 min)
  for (const [round, lim] of [[1, 0], [2, 60], [3, 300]]) {
    for (const it of items) {
      if (it.gtfs || !it.s.rows) continue;
      let best = null;
      for (const t of candsOf(it)) {
        if (usedTrips.has(t.trip_id)) continue;
        for (const alt of it.alts) {
          if (!alt.rows) continue;
          const c = cmp(alt.rows, tripRows(t));
          if (c != null && c <= lim && (!best || c < best[1])) best = [t, c, alt];
        }
      }
      if (best) { it.s = best[2]; it.gtfs = best[0]; it.maxDev = best[1]; it.match = round === 1 ? 'exact' : round === 2 ? 'within1' : 'sameStops'; usedTrips.add(best[0].trip_id); }
    }
  }
  // kolo 4: spoj GTFS začína o čase T (varianty, aj iná postupnosť zastávok)
  for (const it of items) {
    if (it.gtfs) continue;
    const T = it.d.h * 3600 + it.d.m * 60;
    const m = maps.get(it.b);
    const listIds = new Set(m.map((x) => x.stop_id).filter(Boolean));
    let best = null;
    for (const t of candsOf(it)) {
      if (usedTrips.has(t.trip_id)) continue;
      const rows = tripRows(t);
      // čas na kotve: prvá zastávka spoja = T, alebo prvá zastávka spoja zo zoznamu LCP = T + posun
      const firstOk = rows[0][2] === T;
      const onList = rows.filter((r) => listIds.has(r[0])).length;
      if (!firstOk || onList < 2) continue;
      if (!best || onList > best[1]) best = [t, onList];
    }
    if (best) { it.gtfs = best[0]; it.match = 'startTime'; usedTrips.add(best[0].trip_id); }
  }
  for (const it of items) if (!it.gtfs) it.match = 'none';
  return { items, usedTrips };
}

// odchýlky spoja (rows: [stop_id, arr, dep]) od PDF smeru b pri odchode T; kotva = prvá zastávka spoja,
// ktorá je v zozname PDF (spoj „zo zastávky X“: T = odchod z X; spoj zo zastávky mimo zoznamu: odchýlka
// obsahuje aj čas dojazdu na trasu — je rovnaká pre vzor aj nový spoj, ak sa PDF nezmenilo)
function deviations(b, m, rows, T, mode = 'split') {
  const pos = new Map();
  m.forEach((x, i) => { if (x.stop_id && !pos.has(x.stop_id)) pos.set(x.stop_id, i); });
  const offA = (s) => (mode === 'second' ? s.off : s.arr), offD = (s) => (mode === 'first' ? s.arr : s.off);
  const j0 = rows.findIndex((r) => pos.has(r[0]));
  if (j0 < 0) return ['žiadna zastávka zo zoznamu'];
  const base = T - (j0 === 0 ? offD(b.stops[pos.get(rows[0][0])]) : 0) * 60;
  const out = [];
  rows.forEach(([sid, a, dd], j) => {
    const i = pos.get(sid);
    if (i == null) return;
    const ea = base + offA(b.stops[i]) * 60, ed = base + offD(b.stops[i]) * 60;
    const da = j === 0 ? 0 : a - ea, ddv = j === rows.length - 1 ? 0 : dd - ed;
    if (da || ddv) out.push(`${b.stops[i].base}:${da / 60}/${ddv / 60}`);
  });
  return out;
}

// ═══════════════════════════════════════════════════════════════════
if (VALIDATE) {
  const { items, usedTrips } = explainAll(OLD, MAPS);
  const S = {};
  const bump = (k1, k2) => { S[k1] ||= {}; S[k1][k2] = (S[k1][k2] || 0) + 1; };
  const perDir = {};
  for (const it of items) {
    const kind = it.s.rows ? 'synth' : it.s.variant ? 'variant' : 'error';
    const k = `${it.svc} ${kind}`;
    bump(k, it.match);
    const dk = `${dirKey(it.b)} ${it.svc}`;
    perDir[dk] ||= { exact: 0, within1: 0, sameStops: 0, startTime: 0, none: 0, variant: 0, error: 0, examples: [] };
    if (kind === 'synth') perDir[dk][it.match]++;
    else perDir[dk][kind]++;
    if (kind === 'synth' && it.match !== 'exact' && perDir[dk].examples.length < 4) {
      perDir[dk].examples.push(`${hm(it.d.h * 3600 + it.d.m * 60)}${it.d.flags} → ${it.gtfs ? it.gtfs.trip_id + ' ' + it.match + (it.maxDev != null ? ' max ' + it.maxDev / 60 + ' min' : '') : 'bez spoja GTFS'}`);
    }
    if (kind === 'synth' && (it.match === 'startTime' || it.match === 'sameStops') && it.gtfs) {
      const A = it.s.rows.map((r) => r[0]), Bt = G.ST.get(it.gtfs.trip_id);
      const B = Bt.map((r) => r.stop_id);
      const nm = (sid) => clean(G.stops.get(sid).stop_name);
      let diff;
      if (it.match === 'sameStops') {
        diff = it.s.rows.map((r, i) => [nm(r[0]), (sec(Bt[i].departure_time) - r[2]) / 60]).filter((x) => x[1]).map((x) => `${x[0]}${x[1] > 0 ? '+' : ''}${x[1]}`).join(' ');
      } else {
        const onlyA = A.filter((x) => !B.includes(x)).map(nm), onlyB = B.filter((x) => !A.includes(x)).map(nm);
        diff = `LCP navyše: [${onlyA.join(', ')}] GTFS navyše: [${onlyB.join(', ')}]${!onlyA.length && !onlyB.length ? ' (iné poradie/opakovanie)' : ''}`;
      }
      (perDir[dk].diffs ||= {})[diff] = (perDir[dk].diffs[diff] || 0) + 1;
    }
    if (kind === 'error') perDir[dk].examples.push(`${hm(it.d.h * 3600 + it.d.m * 60)}${it.d.flags} chyba: ${it.s.error}`);
  }
  // pokrytie GTFS 1386 spojmi z LCP
  const cover = {};
  for (const t of G.trips.values()) {
    if (!/^1386_/.test(t.service_id)) continue;
    const inLcp = OLD.some((b) => routeIdsFor(b.line).includes(t.route_id));
    const k = `${t.service_id} ${inLcp ? 'linka v LCP' : 'linka mimo LCP'}`;
    cover[k] ||= { total: 0, explained: 0, exactSynth: 0 };
    cover[k].total++;
    if (usedTrips.has(t.trip_id)) cover[k].explained++;
  }
  for (const it of items) if (it.match === 'exact') cover[`${it.svc} linka v LCP`].exactSynth++;
  // rozdiely SO vs NE v GTFS
  const sig = (svc) => new Set([...G.trips.values()].filter((t) => t.service_id === svc).map((t) => `${t.route_id}|${G.ST.get(t.trip_id).map((r) => r.stop_id + '@' + r.departure_time).join(',')}`));
  const so = sig('1386_SO'), ne = sig('1386_NE');
  const soNe = { onlySO: [...so].filter((x) => !ne.has(x)).map((x) => x.split('|')[0] + ' ' + x.split(',')[0].split('|')[1]), onlyNE: [...ne].filter((x) => !so.has(x)).map((x) => x.split('|')[0] + ' ' + x.split(',')[0].split('|')[1]) };
  const out = { summary: S, cover, soNe, perDir, unmappedStops: report.unmappedStops, mappingConflicts: report.mappingConflicts.length };
  writeFileSync(REPORT, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ summary: S, cover, soNe: { onlySO: soNe.onlySO.length, onlyNE: soNe.onlyNE.length, ex: soNe.onlySO.slice(0, 8).concat(soNe.onlyNE.slice(0, 8)) }, unmapped: report.unmappedStops.length }, null, 1));
  process.exit(0);
}

// ═══════════════════════════════════════════════════════════════════
// GENEROVANIE OPRAVY (nový CP)
const oldExplain = explainAll(OLD, OLDMAPS);
const oldByKey = new Map(OLD.map((b) => [dirKey(b), b]));
const OLDLEG = new Map(OLD.map((b) => [b, Object.fromEntries(Object.keys(b.legend).map((L) => [L, legendCanon(b.legend[L])]))]));

const SVC = { school: 'dpmp1312_PD', holiday: 'dpmp1312_PR', weekend: 'dpmp1312_SN' };
const addTrips = [];
const counts = {};
const cnt = (k) => { counts[k] = (counts[k] || 0) + 1; };
const seen = new Set();
const KEEP_OLD_LINES = BRIDGE === 'closed' ? ['27', '43'] : [];

function tripId(b, col, d, n = 0) {
  const base = `dpmp1312_${b.line}_${b.smer.normalize('NFD').replace(/[^A-Za-z]/g, '').slice(0, 8)}_${col[0]}${String(d.h).padStart(2, '0')}${String(d.m).padStart(2, '0')}${d.flags}`;
  let id = base, k = 1;
  while (seen.has(id)) id = `${base}_${++k}`;
  seen.add(id);
  return id;
}

// ═══ doplnkové spôsoby pre varianty (pokyn koordinátora 9. 12. 2026) ═══════════
// A) zoznamy zastávok vypísané priamo vo vysvetlivke (len linka 13) — prepis z
//    data/dpmp-lcp/current/news-subory/LCP.layout.txt (riadky 520–556), posuny z PDF
const LEGEND_STOPLISTS = {
  // „B zo zastávky [pásmo] 0' Severná 2 / 1' *Severná,kostol 2 / 2' *Kapanoš 2 / 3' *Gbolovky 2 / 5' od Rázc.V.Šebastová po základnej trase“
  '13|Čierny most|B': { lead: [['Severná', 0], ['Severná - kostol', 1], ['Kapanoš', 2], ['Gbolovky', 3]], join: ['Rázc. V. Šebastová', 5], check: ['Severná', 'Kapanoš', 'Gbolovky', 'Šebastová'] },
  // „E zo zastávky [pásmo] 0' *Limbová 1 / 1' *Slávik 1 / 2' *Slanská 1 / 3' od zast.Šebastovská po základnej trase“
  '13|Čierny most|E': { lead: [['Limbová', 0], ['Slávik', 1], ['Slanská', 2]], join: ['Šebastovská', 3], check: ['Limbová', 'Slávik', 'Slanská', 'Šebastovská'] },
  // „S po zastávku Rázc. V.Šebastová, ďalej 26' *Gbolovky 1 / 28' *Kapanoš 1 / 29' *Severná,kostol 1 / 30' Severná 1“
  '13|Podhradík|S': { truncAt: 'Rázc. V. Šebastová', tail: [['Gbolovky', 26], ['Kapanoš', 28], ['Severná - kostol', 29], ['Severná', 30]], check: ['Gbolovky', 'Kapanoš', 'Severná'] },
};
// stop_id pre postupnosť mien: súvislý úsek spoja GTFS (preferuj trasy linky), najčastejšia postupnosť
function stopIdsForNames(names, routes, fixedFirst = null, fixedLast = null) {
  const cnt = new Map();
  for (const t of G.trips.values()) {
    const st = G.ST.get(t.trip_id);
    for (let i = 0; i + names.length <= st.length; i++) {
      let ok = true;
      for (let q = 0; q < names.length && ok; q++) ok = nameEq(names[q], clean(G.stops.get(st[i + q].stop_id).stop_name));
      if (!ok) continue;
      const ids = st.slice(i, i + names.length).map((r) => r.stop_id);
      if (fixedFirst && ids[0] !== fixedFirst) continue;
      if (fixedLast && ids.at(-1) !== fixedLast) continue;
      const k = ids.join(',');
      const w = routes.includes(t.route_id) ? 1000 : 1;
      cnt.set(k, (cnt.get(k) || 0) + w);
    }
  }
  const best = [...cnt].sort((a, b) => b[1] - a[1]);
  return best.length ? best[0][0].split(',') : null;
}
function tryExplicit(b, d, s) {
  const keyBase = `${b.line}|${b.smer}`;
  const ex = s.variant.map((v) => LEGEND_STOPLISTS[`${keyBase}|${v.L}`] && { L: v.L, ...LEGEND_STOPLISTS[`${keyBase}|${v.L}`] });
  if (!ex.length || ex.some((x) => !x)) return null;
  for (const x of ex) for (const w of x.check) if (!(b.legend[x.L] || '').includes(w)) return { error: `vysvetlivka ${x.L} nesedí s prepisom (${w})` };
  // ostatné písmená len jednoduché
  const cls = [...d.flags].map((L) => ({ L, ...LEG.get(b)[L] })).filter((c) => !ex.some((x) => x.L === c.L));
  if (cls.some((c) => !['trunc', 'start', 'link', 'info'].includes(c.kind))) return null;
  const m = MAPS.get(b), list = b.stops, T = d.h * 3600 + d.m * 60, routes = routeIdsFor(b.line);
  const term = list.findLastIndex((x) => !x.after_terminal);
  let a = 0, z = term, base = null;
  const rows = [];
  const lead = ex.find((x) => x.lead), tail = ex.find((x) => x.tail);
  const tr = cls.find((c) => c.kind === 'trunc');
  if (tr) z = tr.at;
  const st = cls.find((c) => c.kind === 'start');
  if (st && lead) return null;
  if (st) a = st.at;
  if (lead) {
    const j = list.findIndex((x) => nameEq(lead.join[0], x.base));
    if (j < 0 || !m[j].stop_id) return { error: `spojovacia zastávka ${lead.join[0]} nie je v zozname` };
    const ids = stopIdsForNames([...lead.lead.map((x) => x[0]), lead.join[0]], routes, null, m[j].stop_id);
    if (!ids) return { error: `v GTFS nie je postupnosť ${lead.lead.map((x) => x[0]).join(' → ')} → ${lead.join[0]}` };
    lead.lead.forEach(([, off], q) => rows.push([ids[q], T + off * 60, T + off * 60, -1]));
    a = j;
    base = T + lead.join[1] * 60 - list[j].off * 60;
  } else base = T - list[a].off * 60;
  let zz = z;
  if (tail) { zz = list.findIndex((x) => nameEq(tail.truncAt, x.base)); if (zz < 0) return { error: `${tail.truncAt} nie je v zozname` }; }
  for (let k = a; k <= zz; k++) {
    if (list[k].after_terminal) continue;
    if (!m[k].stop_id) return { error: `nenamapovaná zastávka ${list[k].name}` };
    rows.push([m[k].stop_id, base + list[k].arr * 60, base + list[k].off * 60, k]);
  }
  if (tail) {
    const ids = stopIdsForNames([tail.truncAt, ...tail.tail.map((x) => x[0])], routes, rows.at(-1)[0]);
    if (!ids) return { error: `v GTFS nie je postupnosť ${tail.truncAt} → ${tail.tail.map((x) => x[0]).join(' → ')}` };
    tail.tail.forEach(([, off], q) => rows.push([ids[q + 1], base + off * 60, base + off * 60, -1]));
  }
  rows[0][1] = rows[0][2];
  rows.at(-1)[2] = rows.at(-1)[1];
  return { rows, note: `zastávky a posuny z vysvetlivky ${ex.map((x) => x.L).join(', ')} (prepis z LCP), stop_id podľa spojov GTFS s rovnakou postupnosťou` };
}

// B) „zo zastávky X (Y +n min)“: úsek X → Y zo spoja GTFS, ktorý ho prejde presne za n min; od Y posuny z PDF
function tryPath(b, d, s) {
  if (s.variant.length !== 1) return null;
  const v = s.variant[0];
  const mm = (v.text || '').match(/^zo?\s+(?:zast(?:ávky|\.)\s*|z\.\s*)?([^()]+?)\s*\(\s*([^()+]+?)\s*\+\s*(\d+)\s*(?:min\.?|´|')?\s*\)?\s*(?:,.*)?$/i);
  if (!mm) return null;
  const X = mm[1].trim().replace(/\s+\d$/, ''), Yn = mm[2].trim(), n = Number(mm[3]);
  const m = MAPS.get(b), list = b.stops, T = d.h * 3600 + d.m * 60, routes = routeIdsFor(b.line);
  const yi = list.findIndex((x) => !x.after_terminal && nameEq(Yn, x.base, { decl: true }));
  if (yi < 0 || !m[yi].stop_id) return { error: `zastávka „${Yn}“ nie je v zozname` };
  const cls = [...d.flags].map((L) => ({ L, ...LEG.get(b)[L] })).filter((c) => c.L !== v.L);
  if (cls.some((c) => !['trunc', 'link', 'info'].includes(c.kind))) return null;
  const tr = cls.find((c) => c.kind === 'trunc');
  const z = tr ? tr.at : list.findLastIndex((x) => !x.after_terminal);
  const cnt = new Map();
  for (const t of G.trips.values()) {
    const st = G.ST.get(t.trip_id);
    for (let i = 0; i < st.length; i++) {
      if (!nameEq(X, clean(G.stops.get(st[i].stop_id).stop_name), { decl: true })) continue;
      for (let j = i + 1; j < st.length && j < i + 12; j++) {
        if (st[j].stop_id !== m[yi].stop_id) continue;
        if (sec(st[j].departure_time) - sec(st[i].departure_time) !== n * 60) continue;
        const k = st.slice(i, j).map((r) => `${r.stop_id}:${sec(r.departure_time) - sec(st[i].departure_time)}`).join(',');
        cnt.set(k, (cnt.get(k) || 0) + (routes.includes(t.route_id) ? 1000 : 1));
      }
    }
  }
  const best = [...cnt].sort((a2, b2) => b2[1] - a2[1]);
  if (!best.length) return { error: `v GTFS nie je úsek ${X} → ${Yn} s jazdnou dobou ${n} min` };
  const rows = best[0][0].split(',').map((x) => { const [sid, rel] = x.split(':'); return [sid, T + Number(rel), T + Number(rel), -1]; });
  const base = T + n * 60 - list[yi].off * 60;
  for (let k = yi; k <= z; k++) {
    if (list[k].after_terminal) continue;
    if (!m[k].stop_id) return { error: `nenamapovaná zastávka ${list[k].name}` };
    rows.push([m[k].stop_id, base + list[k].arr * 60, base + list[k].off * 60, k]);
  }
  rows.at(-1)[2] = rows.at(-1)[1];
  return { rows, note: `úsek ${X} → ${Yn} (+${n} min podľa PDF) zo spojov GTFS (${best.length > 1 ? best.length + ' variantov, najčastejší' : 'jednoznačný'}); od ${Yn} posuny z PDF` };
}

// C) vzor zo starého CP s prečasovaním na nové posuny: varianty s rovnakým textom vysvetlivky alebo
//    s overenou zhodou trasy (REVIEWED_EQUIV — podmienky sa kontrolujú na zastávkach vzoru)
const REVIEWED_EQUIV = {
  '34|Sídlisko III|C': { why: 'starý „cez zast. Clementisova“ = nový „cez Clementisovu, vynechá Levočskú (-1´)“ (vzor ide cez Clementisovu a Levočskú neobslúži); zastávky zoznamu za Levočskou o 1 min skôr podľa „(-1´)“', require: ['Clementisova'], forbid: ['Levočská'], shiftAfter: 'Levočská', shift: -1 },
  '34|Pod Šalgovíkom|B': { why: 'nový text pridal len „(-1´)“; zastávky zoznamu za Košickou (posledná vynechaná) o 1 min skôr', forbid: ['Levočská', 'Jilemnického', 'Košická'], shiftAfter: 'Košická', shift: -1 },
  '23|Malý Šariš|E': { why: 'rovnaký význam: zo zastávky Na Rúrkach, Mýto +2´, nadväzuje na linku 11', first: 'Na Rúrkach' },
  '46|Kpt. Nálepku|A': { why: 'trasa „na Solivar“ = „po Soľnobanskú a Solivar“; zmenilo sa len pokračovanie (linka 1 → 19, väzba sa nepreberá)', last: ['Soľnobanská', 'Solivar'] },
};
function legendSameOrReviewed(b, ob, L, tmplNames) {
  const key = `${b.line}|${b.smer}|${L}`;
  if (OLDLEG.get(ob)[L] != null && OLDLEG.get(ob)[L] === legendCanon(b.legend[L])) return { ok: true };
  const r = REVIEWED_EQUIV[key];
  if (!r || OLDLEG.get(ob)[L] == null) return { ok: false };
  const has = (n) => tmplNames.some((x) => nameEq(n, x));
  if ((r.require || []).some((n) => !has(n))) return { ok: false };
  if ((r.forbid || []).some((n) => has(n))) return { ok: false };
  if (r.first && !nameEq(r.first, tmplNames[0])) return { ok: false };
  if (r.last && !r.last.every((n, q) => nameEq(n, tmplNames[tmplNames.length - r.last.length + q]))) return { ok: false };
  return { ok: true, why: r.why, shiftAfter: r.shiftAfter, shift: r.shift };
}
function posMap(bb, mp) {
  const p = new Map();
  mp.forEach((x, i) => { if (x.stop_id && !p.has(x.stop_id) && !bb.stops[i].after_terminal) p.set(x.stop_id, i); });
  return p;
}
function tryRetimed(b, d, s, ob) {
  if (!ob) return { why: 'smer v starom CP neexistuje' };
  const m = MAPS.get(b), om = OLDMAPS.get(ob), T = d.h * 3600 + d.m * 60;
  const V = new Set(s.variant.map((v) => v.L));
  const newCls = [...d.flags].map((L) => ({ L, ...LEG.get(b)[L] }));
  const newStart = newCls.find((c) => c.kind === 'start' || c.kind === 'startTrunc');
  const newTrunc = newCls.find((c) => ['trunc', 'startTrunc', 'truncExt'].includes(c.kind));
  const posN = posMap(b, m), posO = posMap(ob, om);
  const cands = oldExplain.items.filter((it) => it.b === ob && it.gtfs && it.col !== 'holiday').filter((it) => {
    const ov = new Set([...it.d.flags].filter((L) => ['variant', 'day'].includes(LEG.get(ob)[L]?.kind)));
    if (ov.size !== V.size || [...V].some((L) => !ov.has(L))) return false;
    const os = [...it.d.flags].map((L) => LEG.get(ob)[L]);
    if (!newStart && os.some((c) => c && (c.kind === 'start' || c.kind === 'startTrunc'))) return false;
    if (!newTrunc && os.some((c) => c && ['trunc', 'startTrunc', 'truncExt'].includes(c.kind))) return false;
    return true;
  });
  cands.sort((x, y) => (x.d.flags === d.flags ? 0 : 1) - (y.d.flags === d.flags ? 0 : 1) || Math.abs(x.d.h * 60 + x.d.m - d.h * 60 - d.m) - Math.abs(y.d.h * 60 + y.d.m - d.h * 60 - d.m));
  let lastWhy = cands.length ? null : `v starom CP nie je spoj s rovnakým variantom (${[...V].join('')}) vysvetlený spojom GTFS`;
  for (const c of cands) {
    let rows = G.ST.get(c.gtfs.trip_id).map((r) => [r.stop_id, sec(r.departure_time)]);
    const names = rows.map(([sid]) => clean(G.stops.get(sid).stop_name));
    const eq = [...V].map((L) => [L, legendSameOrReviewed(b, ob, L, names)]);
    const bad = eq.find(([, e]) => !e.ok);
    if (bad) { lastWhy = `vysvetlivka ${bad[0]} sa zmenila („${legendText(ob.legend[bad[0]] || '')}“ → „${legendText(b.legend[bad[0]])}“) a zhoda trasy nie je overená`; continue; }
    // nové „zo zastávky X“ / „po X“: orež vzor
    if (newStart) {
      const j = names.findIndex((n) => nameEq(b.stops[newStart.at].base, n));
      if (j < 0) { lastWhy = `vzor ${c.gtfs.trip_id} neprechádza ${b.stops[newStart.at].base}`; continue; }
      rows = rows.slice(j);
    }
    if (newTrunc) {
      const at = newTrunc.kind === 'startTrunc' ? newTrunc.to : newTrunc.at;
      const nm2 = rows.map(([sid]) => clean(G.stops.get(sid).stop_name));
      const j = nm2.findIndex((n, q) => q > 0 && nameEq(b.stops[at].base, n));
      if (j < 0) { lastWhy = `vzor ${c.gtfs.trip_id} neprechádza ${b.stops[at].base}`; continue; }
      rows = rows.slice(0, j + 1);
    }
    const onBoth = (sid) => posN.has(sid) && posO.has(sid);
    const g = rows.findIndex(([sid]) => onBoth(sid));
    if (g < 0) { lastWhy = `vzor ${c.gtfs.trip_id} nemá zastávky zo zoznamu`; continue; }
    const aNew = newStart ? newStart.at : 0;
    const out = rows.map(() => null);
    if (g === 0) out[0] = T + (b.stops[posN.get(rows[0][0])].off - b.stops[aNew].off) * 60;
    else out[0] = T;
    for (let j = 1; j < rows.length; j++) {
      const [sid, t] = rows[j];
      if (j >= g && onBoth(sid) && j > 0) {
        const kg = posN.get(rows[g][0]), og = posO.get(rows[g][0]);
        const tg = j === g ? null : out[g];
        if (j === g) out[j] = out[j - 1] + (t - rows[j - 1][1]);
        else {
          const dTm = (t - rows[g][1]) - (ob.stops[posO.get(sid)].off - ob.stops[og].off) * 60;
          out[j] = tg + (b.stops[posN.get(sid)].off - b.stops[kg].off) * 60 + dTm;
        }
      } else out[j] = out[j - 1] + (t - rows[j - 1][1]);
    }
    if (g === 0) { /* out[0] už nastavené */ }
    // posun podľa vysvetlivky („(-1´)“): zastávky zoznamu za vynechanou zastávkou majú odchýlku = shift
    const sh = eq.map(([, e]) => e).find((e) => e.shiftAfter);
    if (sh) {
      const idx = b.stops.findIndex((x) => nameEq(sh.shiftAfter, x.base));
      const kg = posN.get(rows[g][0]);
      for (let j = Math.max(1, g + 1); j < rows.length; j++) {
        const sid = rows[j][0];
        if (onBoth(sid) && posN.get(sid) > idx) out[j] = out[g] + (b.stops[posN.get(sid)].off - b.stops[kg].off + sh.shift) * 60;
        else if (!onBoth(sid)) out[j] = out[j - 1] + (rows[j][1] - rows[j - 1][1]);
      }
    }
    if (out.some((x, j) => j && x < out[j - 1])) { lastWhy = `vzor ${c.gtfs.trip_id}: prečasovanie dáva klesajúce časy`; continue; }
    const devs = rows.map(([sid], j) => (posN.has(sid) && j >= g && onBoth(sid) ? `${clean(G.stops.get(sid).stop_name)}:${(out[j] - (out[g] + (b.stops[posN.get(sid)].off - b.stops[posN.get(rows[g][0])].off) * 60)) / 60}` : null)).filter((x) => x && !x.endsWith(':0'));
    return { rows: rows.map(([sid], j) => [sid, out[j], out[j], -1]), tmpl: c, note: `vzor ${c.gtfs.trip_id} (${hm(c.d.h * 3600 + c.d.m * 60)}${c.d.flags}) prečasovaný na nové posuny PDF${eq.some(([, e]) => e.why) ? '; ' + eq.filter(([, e]) => e.why).map(([L, e]) => `${L}: ${e.why}`).join('; ') : ''}${devs.length ? '; odchýlky vzoru od PDF prenesené: ' + devs.join(' ') : ''}` };
  }
  return { why: lastWhy };
}

function emitFromLcp(L, maps, explain, srcTag) {
  for (const b of L) {
    if (srcTag === 'new' && KEEP_OLD_LINES.includes(b.line)) continue;
    if (srcTag === 'old' && !KEEP_OLD_LINES.includes(b.line)) continue;
    const m = maps.get(b);
    const meta = dirMeta(b, m);
    for (const col of ['school', 'holiday', 'weekend']) {
      // starý LCP linky 7 a 43 má jeden stĺpec „pracovný deň“ (parser ho skopíruje do prázdnin)
      for (const d of b.deps[col]) {
        const T = d.h * 3600 + d.m * 60;
        const s = synth(b, d);
        const where = `${dirKey(b)} ${col} ${hm(T)}${d.flags}`;
        if (s.rows) {
          const last = G.stops.get(s.rows.at(-1)[0]);
          const id = tripId(b, col, d);
          const notes = s.cls.filter((c) => !['trunc', 'start', 'startTrunc'].includes(c.kind) && c.L !== '&').map((c) => `${c.L}: ${c.text}`).concat(s.notes || []);
          addTrips.push({ trip_id: id, route_id: b.line, service_id: SVC[col], trip_headsign: s.z < b.stops.findLastIndex((x) => !x.after_terminal) || s.cls.some((c) => c.kind === 'extend') ? clean(last.stop_name) : b.smer,
            direction_id: meta.direction_id, shape_id: '', note: `LCP ${srcTag === 'new' ? '13.12.2026' : '1.10.2026'} ${where}${notes.length ? ' | ' + notes.join('; ') : ''}`,
            stop_times: s.rows.map(([sid, a, dd]) => [sid, hms(a), hms(dd)]) });
          cnt(`${srcTag}:synth`);
          for (const n of s.notes || []) report.uncertain.push({ trip: id, why: n });
          for (const c of s.cls) if (c.kind === 'info' && c.L !== '&') report.uncertain.push({ trip: id, why: `vysvetlivka „${c.text}“ — čakanie môže posunúť časy, použité časy z PDF` });
          continue;
        }
        if (s.error) { report.unhandled.push({ where, why: s.error }); cnt(`${srcTag}:unhandled`); continue; }
        // variant → vzor zo starého CP
        const ob = srcTag === 'new' ? oldByKey.get(dirKey(b)) : b;
        const vletters = s.variant.map((v) => v.L);
        let why = null;
        if (!ob) why = 'smer v starom CP neexistuje';
        else for (const L of [...d.flags]) {
          if (LEG.get(b)[L]?.kind === 'info') continue; // „čaká …“, midibus — nemení trasu
          if (OLDLEG.get(ob)[L] == null) { why = `písmeno ${L} v starom CP chýba`; break; }
          if (srcTag === 'new' && OLDLEG.get(ob)[L] !== legendCanon(b.legend[L])) { why = `vysvetlivka ${L} sa zmenila: „${legendText(ob.legend[L])}“ → „${legendText(b.legend[L])}“`; break; }
        }
        let tmpl = null;
        if (!why) {
          const cands = oldExplain.items.filter((it) => it.b === ob && it.d.flags === d.flags && it.gtfs);
          // preferuj rovnaký stĺpec (weekend→SO), potom najbližší čas
          const colPref = col === 'weekend' ? 'weekend' : 'school';
          cands.sort((x, y) => (x.col === colPref ? 0 : 1) - (y.col === colPref ? 0 : 1) || Math.abs(x.d.h * 60 + x.d.m - d.h * 60 - d.m) - Math.abs(y.d.h * 60 + y.d.m - d.h * 60 - d.m));
          const anchorOf = (bb) => {
            const st = [...d.flags].map((L) => LEG.get(bb)?.[L]).find((c) => c && (c.kind === 'start' || c.kind === 'startTrunc'));
            return st ? st.at : 0;
          };
          for (const c of cands) {
            const To = c.d.h * 3600 + c.d.m * 60;
            const rowsT = G.ST.get(c.gtfs.trip_id).map((r) => [r.stop_id, sec(r.arrival_time), sec(r.departure_time)]);
            const delta = T - To;
            const rowsN = rowsT.map(([sid, a, dd]) => [sid, a + delta, dd + delta]);
            const devNew = deviations(b, m, rowsN, T);
            const devOlds = ['split', 'first', 'second'].map((md) => deviations(ob, OLDMAPS.get(ob), rowsT, To, md));
            const devOld = devOlds.find((x) => x.join() === devNew.join()) || devOlds[0];
            // prijať, ak sú odchýlky rovnaké ako vzoru voči starému PDF, alebo ak nový spoj s novým PDF presne súhlasí
            if (devOld.join() === devNew.join() || devNew.length === 0) { tmpl = { c, rowsN, dev: devNew, delta }; break; }
            why = `vzor ${c.gtfs.trip_id} (${hm(To)}${c.d.flags}) má voči novému PDF iné odchýlky: ${devNew.join(' ')} ≠ ${devOld.join(' ')}`;
          }
          if (!tmpl && !why) why = `v GTFS 1386 nie je spoj, ktorý by vysvetľoval odchod s písmenami ${d.flags} v starom CP`;
        }
        if (!tmpl && srcTag === 'new') {
          // ďalšie spôsoby: zoznam vo vysvetlivke → úsek z GTFS s časom z PDF → prečasovaný vzor
          let alt = null, kind = null;
          for (const [fn, k] of [[() => tryExplicit(b, d, s), 'explicit'], [() => tryPath(b, d, s), 'path'], [() => tryRetimed(b, d, s, ob), 'retimed']]) {
            const r = fn();
            if (r?.rows) { alt = r; kind = k; break; }
            if (r?.error || r?.why) why = `${why ? why + ' | ' : ''}${k}: ${r.error || r.why}`;
          }
          if (alt) {
            const id = tripId(b, col, d);
            const t0 = alt.tmpl ? G.trips.get(alt.tmpl.gtfs.trip_id) : null;
            const lastS = clean(G.stops.get(alt.rows.at(-1)[0]).stop_name);
            addTrips.push({ trip_id: id, route_id: t0 ? t0.route_id : b.line, service_id: SVC[col], trip_headsign: t0 ? t0.trip_headsign : lastS,
              direction_id: t0 ? t0.direction_id : meta.direction_id, shape_id: t0 ? t0.shape_id || '' : '',
              note: `LCP 13.12.2026 ${where} | variant ${s.variant.map((v) => `${v.L}: ${v.text}`).join('; ')} | ${alt.note}`,
              stop_times: alt.rows.map(([sid, a, dd]) => [sid, hms(a), hms(dd)]) });
            cnt(`new:${kind}`);
            report.uncertain.push({ trip: id, why: `${kind}: ${alt.note}` });
            continue;
          }
        }
        if (!tmpl) { report.unhandled.push({ where, letters: s.variant.map((v) => `${v.L}: ${v.text}`), why }); cnt(`${srcTag}:unhandled`); continue; }
        const t0 = G.trips.get(tmpl.c.gtfs.trip_id);
        const id = tripId(b, col, d);
        addTrips.push({ trip_id: id, route_id: t0.route_id, service_id: SVC[col], trip_headsign: t0.trip_headsign, direction_id: t0.direction_id, shape_id: t0.shape_id || '',
          note: `LCP ${srcTag === 'new' ? '13.12.2026' : '1.10.2026'} ${where} | variant ${s.variant.map((v) => `${v.L}: ${v.text}`).join('; ')} | vzor ${t0.trip_id} (${hm(tmpl.c.d.h * 3600 + tmpl.c.d.m * 60)}${tmpl.c.d.flags}) posunutý o ${tmpl.delta / 60} min${tmpl.dev.length ? ' | odchýlky od PDF ako vzor: ' + tmpl.dev.join(' ') : ''}`,
          stop_times: tmpl.rowsN.map(([sid, a, dd]) => [sid, hms(a), hms(dd)]) });
        cnt(`${srcTag}:template`);
        if (tmpl.dev.length) report.uncertain.push({ trip: id, why: `variant zo vzoru ${t0.trip_id}: odchýlky od PDF ${tmpl.dev.join(' ')} (rovnaké ako vzor voči starému PDF)` });
        if (s.variant.some((v) => v.kind === 'day')) report.uncertain.push({ trip: id, why: `obmedzenie dní: ${s.variant.filter((v) => v.kind === 'day').map((v) => v.text).join('; ')} — premáva vo všetkých dňoch stĺpca` });
      }
    }
  }
}
emitFromLcp(NEW, MAPS, oldExplain, 'new');
if (KEEP_OLD_LINES.length) {
  emitFromLcp(OLD, OLDMAPS, oldExplain, 'old');
}

// ── školské spoje (posledná strana LCP „ŠKOLSKÉ SPOJE PLATNÉ OD 13. 12. 2026“, school.json) ──
// časy priamo z PDF; stop_id: zastávka toho istého mena v spoji GTFS 1386 rovnakého písmena,
// inak tabuľka (názov, nástupište) z mapovania LCP, inak jediná zastávka GTFS toho mena
const SCHOOL = existsSync(join(HERE, 'school.json')) ? JSON.parse(readFileSync(join(HERE, 'school.json'), 'utf8')) : [];
report.school = [];
for (const st of SCHOOL) {
  const L = st.letter;
  if (!L || !st.stops.length) continue;
  if (BRIDGE === 'closed' && L === 'P') { report.school.push({ letter: L, skipped: 'P: nový CP platí až po obnovení mosta — použitá kópia GTFS 1386' }); continue; }
  const routeExists = [...G.trips.values()].some((t) => t.route_id === L);
  const gt = [...G.trips.values()].filter((t) => t.route_id === L && t.service_id === '1386_PD').map((t) => G.ST.get(t.trip_id));
  const rows = [];
  const miss = [];
  for (const x of st.stops) {
    const name = x.name.replace(/^ďalej linka\s+/, '').trim();
    let sid = null, how = null;
    for (const g of gt) { const r = g.find((r) => nameEq(name, clean(G.stops.get(r.stop_id).stop_name))); if (r) { sid = r.stop_id; how = 'gtfs-same-letter'; break; } }
    if (!sid) {
      const v = report.platformTable[`${ALIAS[name] || name}#${x.platform}`];
      if (v && Object.keys(v).length === 1) { sid = Object.keys(v)[0]; how = 'platform-table'; }
    }
    if (!sid) {
      const byName = [...G.stops.values()].filter((y) => nameEq(name, clean(y.stop_name)));
      if (byName.length === 1) { sid = byName[0].stop_id; how = 'unique-name'; }
    }
    if (!sid) miss.push(`${name} ${x.platform}`);
    const [h, mi] = x.time.split(':').map(Number);
    rows.push([sid, h * 3600 + mi * 60, how]);
  }
  const where = `školský spoj ${L} ${st.stops[0].time} (${st.stops[0].name} → ${st.stops.at(-1).name})`;
  if (miss.length || !routeExists) {
    report.unhandled.push({ where, why: [miss.length ? `zastávky bez stop_id (nové, súradnice v repozitári nie sú): ${miss.join(', ')}` : '', !routeExists ? `linka ${L} nie je v routes.txt (oprava nevie pridať linku)` : ''].filter(Boolean).join('; ') });
    cnt('school:unhandled');
    continue;
  }
  // porovnanie s GTFS 1386 (ten istý spoj?)
  const sig = rows.map((r) => `${r[0]}@${hms(r[1])}`).join(',');
  const same = gt.find((g) => g.map((r) => `${r.stop_id}@${r.departure_time}`).join(',') === sig);
  const id = `dpmp1312_skolsky_${L}_${st.stops[0].time.replace(':', '')}`;
  const g0 = [...G.trips.values()].find((t) => t.route_id === L && t.service_id === '1386_PD');
  addTrips.push({ trip_id: id, route_id: L, service_id: SVC.school, trip_headsign: clean(G.stops.get(rows.at(-1)[0]).stop_name), direction_id: g0?.direction_id ?? '', shape_id: '',
    note: `LCP 13.12.2026, strana školských spojov: ${where}${st.notes.length ? ' | ' + st.notes.filter((n) => /čaká|nadväzuje|ďalej|linka/.test(n)).join('; ') : ''}`,
    stop_times: rows.map(([sid, t]) => [sid, hms(t), hms(t)]) });
  report.school.push({ letter: L, trip: id, sameAsGtfs1386: same ? true : false, stops: rows.length, mapping: rows.map((r) => r[2]) });
  cnt('school:pdf');
}

// školské spoje P a R (most): kópia spojov GTFS 1386_PD do dpmp1312_PD
if (BRIDGE === 'closed') {
  for (const t of G.trips.values()) {
    if (!['P', 'R'].includes(t.route_id) || t.service_id !== '1386_PD') continue;
    addTrips.push({ trip_id: `dpmp1312_copy_${t.trip_id}`, route_id: t.route_id, service_id: SVC.school, trip_headsign: t.trip_headsign, direction_id: t.direction_id, shape_id: t.shape_id || '',
      note: `školský spoj ${t.route_id}: kópia ${t.trip_id} z GTFS 1386_PD (nový CP spoja P platí až po obnovení mosta, R sa potom ruší)`,
      stop_times: G.ST.get(t.trip_id).map((r) => [r.stop_id, r.arrival_time, r.departure_time]) });
    cnt('gtfsCopy:P/R');
  }
}

// ── kalendár ─────────────────────────────────────────────────────────
const hol = HOL ? { publicHolidays: HOL.publicHolidays.map((x) => x.date), schoolHolidays: HOL.schoolHolidays.map((x) => [x.from, x.to]) } : { publicHolidays: [], schoolHolidays: [['20261223', '20270107']] };
const addDates = { [SVC.school]: [], [SVC.holiday]: [], [SVC.weekend]: [] };
const ymd = (t) => new Date(t).toISOString().slice(0, 10).replaceAll('-', '');
const pd = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
for (let t = pd(VALID_FROM); t <= pd(VALID_TO); t += 864e5) {
  const s = ymd(t), wd = new Date(t).getUTCDay();
  if (wd === 0 || wd === 6 || hol.publicHolidays.includes(s)) addDates[SVC.weekend].push(s);
  else if (hol.schoolHolidays.some(([a, z]) => s >= a && s <= z)) addDates[SVC.holiday].push(s);
  else addDates[SVC.school].push(s);
}

// ── väzby „zostaň sedieť“ (len jednoznačné: „ďalej ako linka N“) ─────
const links = [];
const unresolvedLinks = [];
{
  const byKey = new Map(addTrips.map((t) => [t.trip_id, t]));
  for (const t of addTrips) {
    const mm = t.note.match(/ďalej (?:pokračuje )?ako (?:linka|l\.) ?(?:č\.)?\s*(\d+[A-Z]?|N\d)/i) || t.note.match(/ďalej ako (N\d)/);
    if (!mm) continue;
    const to = mm[1];
    const [aStop, aArr] = [t.stop_times.at(-1)[0], sec(t.stop_times.at(-1)[1])];
    const nmA = clean(G.stops.get(aStop).stop_name);
    const near = (sid) => dist(aStop, sid) <= 60 || (nameEq(nmA, clean(G.stops.get(sid).stop_name)) && dist(aStop, sid) <= 150);
    const cands = addTrips.filter((u) => u.route_id === to && u.service_id === t.service_id
      && sec(u.stop_times[0][2]) - aArr >= 0 && sec(u.stop_times[0][2]) - aArr <= 180 && near(u.stop_times[0][0]));
    if (cands.length === 1) { links.push({ from: t.trip_id, to: cands[0].trip_id, note: `PDF: ${mm[0]}${dist(aStop, cands[0].stop_times[0][0]) > 60 ? ` (iné nástupište tej istej zastávky, ${Math.round(dist(aStop, cands[0].stop_times[0][0]))} m)` : ''}` }); continue; }
    // diagnostika: spoj linky N, ktorý prechádza tou istou zastávkou ±20 min
    const pass = addTrips.filter((u) => u.route_id === to && u.service_id === t.service_id).map((u) => [u, u.stop_times.findIndex((x) => nameEq(nmA, clean(G.stops.get(x[0]).stop_name)))]).filter(([u, i]) => i >= 0 && Math.abs(sec(u.stop_times[i][2]) - aArr) <= 1200);
    const why = cands.length > 1 ? 'viac kandidátov' : pass.length
      ? `PDF nesedí v čase/mieste: spoj končí ${nmA} ${hm(aArr)}, linka ${to} tam ${pass.map(([u, i]) => `${i === 0 ? 'začína' : 'prechádza'} ${u.stop_times[i][2].slice(0, 5)} (${u.trip_id})`).join(', ')}`
      : `v CP linky ${to} nie je spoj, ktorý by na ${nmA} nadväzoval do 3 min (kratší čas jazdy mimo špičky / pokračovanie mimo linkových CP)`;
    unresolvedLinks.push({ from: t.trip_id, want: `linka ${to}`, candidates: cands.map((c) => c.trip_id), why });
  }
}

// kontrola: všetky zastávky existujú, časy rastú
for (const t of addTrips) {
  let prev = -1;
  for (const [sid, a, d] of t.stop_times) {
    if (!G.stops.has(sid)) throw new Error(`${t.trip_id}: zastávka ${sid} neexistuje`);
    if (sec(a) < prev || sec(d) < sec(a)) throw new Error(`${t.trip_id}: časy neklesajú ${a}/${d}`);
    prev = sec(d);
  }
}

const patch = {
  id: 'dpmp-2026-12-13',
  baseFeedVersion: '1385_1386',
  title: 'Linkové CP DPMP od 13. 12. 2026 (NÁVRH — fallback, kým nevyjde nový GTFS feed)',
  validFrom: VALID_FROM,
  validTo: VALID_TO,
  sources: [
    'https://www.dpmp.sk — „Linkové cestovné poriadky platné od 13.12.2026“ (data/dpmp-lcp/current/news-subory/LCP, sha256 94e611ed…)',
    'https://www.dpmp.sk — oznam „Zmeny cestovných poriadkov od 13. decembra 2026“ (data/dpmp-lcp/current/news-subory/oznam3122026.pdf)',
    'GTFS 1385_1386 (data/gtfs-presov/) — stop_id podľa spojov tej istej linky; vzory variantov podľa LCP od 1.10.2026',
  ],
  notes: [
    'Služby: dpmp1312_PD = pracovný deň-školský, dpmp1312_PR = pracovný deň-prázdniny, dpmp1312_SN = sobota, nedeľa, sviatok (jeden stĺpec PDF).',
    `Kalendár ${VALID_FROM}–${VALID_TO}; dni pracovného pokoja (služba SN): ${hol.publicHolidays.join(', ') || 'NEZADANÉ'}; pracovné dni školských prázdnin (PR): ${hol.schoolHolidays.map(([a, z]) => a + '–' + z).join(', ')}.`,
    ...(HOL ? [`Zdroje kalendára: ${Object.values(HOL.sources).join(' | ')}`] : []),
    `Linky 27, 43, spoje P, R: ${BRIDGE === 'closed' ? 'starý CP (most na Ul. Jána Pavla II. zatiaľ zatvorený)' : BRIDGE === 'pdf' ? 'podľa LCP aktualizovaného 10. 12. 2026 (27/43 s obchádzkou cez Budovateľskú, platnosť strán 13.10.2025; P#, R# do obnovenia dopravy po moste – „predpoklad od 19.12.2026“, potom sa R ruší a P mení – nové CP pre ten stav PDF neobsahuje)' : 'nový CP (po obnovení mosta)'}.`,
    'Časy podľa PDF (odchod + posun); PDF uvádza „Kratší čas jazdy cca. o X % do 6:00, po 19:00 a cez víkend“ — skutočné časy na trase môžu byť skoršie.',
  ],
  calendar: { addDates },
  removeTrips: [],
  addTrips,
  links,
};
writeFileSync(OUT, JSON.stringify(patch, null, 1) + '\n');
report.summary = { counts, trips: addTrips.length, links: links.length, unresolvedLinks: unresolvedLinks.length, unhandled: report.unhandled.length, uncertain: report.uncertain.length,
  days: Object.fromEntries(Object.entries(addDates).map(([k, v]) => [k, v.length])) };
report.unresolvedLinks = unresolvedLinks;
writeFileSync(REPORT, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report.summary, null, 1));
console.log(`→ ${OUT}\n→ ${REPORT}`);
