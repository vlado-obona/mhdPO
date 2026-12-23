// Spoločné funkcie: načítanie GTFS, normalizácia názvov, mapovanie zastávok LCP → GTFS,
// klasifikácia vysvetliviek, syntéza spojov z LCP a vysvetlenie LCP odchodov spojmi GTFS.
// (scratch — návrh pre scripts/mhd/; nič sa nevymýšľa: čo sa nedá odvodiť, ide do 'unhandled')
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// ── CSV / GTFS ───────────────────────────────────────────────────────
export function csv(path) {
  const txt = readFileSync(path, 'utf8').replace(/^﻿/, '');
  const [h, ...rows] = txt.trim().split(/\r?\n/);
  const H = h.split(',');
  return rows.map((l) => {
    const v = []; let c = '', q = false;
    for (const ch of l) { if (ch === '"') { q = !q; continue; } if (ch === ',' && !q) { v.push(c); c = ''; continue; } c += ch; }
    v.push(c);
    return Object.fromEntries(H.map((k, i) => [k, v[i] ?? '']));
  });
}
export const sec = (t) => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + (s || 0); };
export const hms = (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x) => String(x).padStart(2, '0')).join(':');
export const hm = (s) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;

export function loadGtfs(dir) {
  const stops = new Map(csv(join(dir, 'stops.txt')).map((s) => [s.stop_id, s]));
  const trips = new Map(csv(join(dir, 'trips.txt')).map((t) => [t.trip_id, t]));
  const ST = new Map();
  for (const r of csv(join(dir, 'stop_times.txt'))) {
    let a = ST.get(r.trip_id);
    if (!a) ST.set(r.trip_id, (a = []));
    a.push(r);
  }
  for (const a of ST.values()) a.sort((x, y) => Number(x.stop_sequence) - Number(y.stop_sequence));
  const feed = csv(join(dir, 'feed_info.txt'))[0];
  const calDates = csv(join(dir, 'calendar_dates.txt'));
  return { stops, trips, ST, feed, calDates };
}

// ── názvy zastávok ───────────────────────────────────────────────────
// Premenované / inak zapísané zastávky (oznam DPMP 13.12.2026 + rozdielny poriadok slov).
// kľúč: názov v LCP (bez nástupišťa), hodnota: názov v GTFS 1385_1386
export const ALIAS = {
  'Pappa Mia': 'Šariš park', // oznam: „Šariš park po novom Pappa Mia“
  'Šarišpark': 'Šariš park',
  'Strojnícka, Regada': 'Strojnícka', // oznam: „Strojnícka po novom Strojnícka, Regada“
  'Malý Šariš, rázc.': 'Rázc. Malý Šariš',
  'Záborské, rázc.': 'Rázc. Záborské',
  'Rázcestie Malý Šariš': 'Rázc. Malý Šariš',
  'Rázcestie Záborské': 'Rázc. Záborské',
  DJZ: 'Divadlo J. Záborského',
  'Dopr. podnik': 'Dopravný podnik',
  'D.nemocnica': 'Detská nemocnica',
  'F. nemocnica': 'Fakultná nemocnica',
  'Č.most': 'Čierny most',
  'Č. most': 'Čierny most',
  'Žel.stanica': 'Železničná stanica',
  'Žel. stanica': 'Železničná stanica',
  'Logis.centrum': 'Logistické centrum',
  'Dúbrava 1 - D': 'Dúbrava',
  VP: 'Veľká pošta',
  'Dulovej Vsi': 'Dulova Ves',
  'Veľkého Šariša': 'Veľký Šariš',
  'Logis.c.': 'Logistické centrum',
  'M.Benku': 'Martina Benku',
  'Vet.n.': 'Veterinárna nemocnica',
};
const deacc = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
// tokeny s príznakom skratky (za tokenom bola bodka)
export function toks(s) {
  const out = [];
  const re = /([A-Za-z0-9]+)(\.)?/g;
  let m;
  const t = deacc(s).replace(/\*/g, ' ');
  while ((m = re.exec(t))) out.push({ t: m[1].toLowerCase(), abbr: !!m[2] });
  return out;
}
// slovenské tvary v texte vysvetliviek („po Veľkú poštu“, „z Veľkej pošty“, „po Jurkovičovu“)
function declEq(a, b) {
  if (a.length < 4 || b.length < 4) return false;
  const stem = (x) => x.replace(/(ej|ou|u|y|a|e|i)$/, '');
  return stem(a) === stem(b) && stem(a).length >= 3;
}
export function nameEq(a, b, { decl = false } = {}) {
  a = ALIAS[a.trim()] || a; b = ALIAS[b.trim()] || b;
  const A = toks(a), B = toks(b);
  if (A.map((x) => x.t).join('') === B.map((x) => x.t).join('')) return true;
  const eq = (x, y) => x.t === y.t || (x.abbr && y.t.startsWith(x.t)) || (y.abbr && x.t.startsWith(y.t))
    || (decl && declEq(x.t, y.t));
  if (A.length !== B.length) return false;
  return A.every((x, i) => eq(x, B[i]));
}
export const clean = (s) => s.replace(/\s*\*\s*$/, '').replace(/\s+\*/, '').replace(/\s+/g, ' ').trim();

// ── vysvetlivky ──────────────────────────────────────────────────────
export function legendText(t) {
  return (t || '')
    .replace(/Kratší\s*čas\s*jazdy.*$/i, '')
    .replace(/Tolerancia odchodov.*$/i, '')
    .replace(/\s+(?:víkend|íkend|d)\.\s*$/, '')
    .replace(/\s*&\s*midibus\s*$/, '')
    .replace(/\s+\.\s*$/, '')
    .replace(/[;,\s]+$/, '')
    .trim();
}
// porovnanie textov vysvetliviek starého a nového CP (len formálne rozdiely)
export function legendCanon(t) {
  // nový PDF pridal k názvom čísla nástupíšť — samostatné jednociferné čísla (nie posuny „5'“, „+2 min“) sa ignorujú
  let s = deacc(legendText(t)).toLowerCase()
    .replace(/(^|[^\d+\-])\b\d\b(?!\s*(?:['´]|min))/g, '$1')
    .replace(/\bhrad\./g, 'hr.');
  s = s.replace(/\bzo\s+zast(?:avky|\.)?\s*/g, 'zo ').replace(/\bz\.\s*/g, 'zo ')
    .replace(/\bpo\s+zast(?:avku|\.)?\s*/g, 'po ')
    .replace(/c\.\s*most/g, 'cierny most').replace(/zel\.\s*stanica/g, 'zeleznicna stanica')
    .replace(/dopr\.\s*podnik/g, 'dopravny podnik').replace(/\bdjz\b/g, 'divadlo')
    .replace(/razc\.\s*/g, 'razcestie ').replace(/budov\./g, 'budovatelsku').replace(/\bl\.\s*(\d)/g, 'linka $1')
    .replace(/\bnadjazdom\b/, 'nadjazdom')
    .replace(/\bzast(?:avku|avky|avka|\.)\s*/g, 'zast ')
    .replace(/\bako\s+linka\s+/g, 'ako ')
    .replace(/([a-z])\d{1,2}\b/g, '$1'); // „kostol22“: nástupište+pásmo prilepené k názvu
  return s.replace(/[^a-z0-9]+/g, '');
}

// klasifikácia jednej vysvetlivky vo vzťahu k zoznamu zastávok smeru
// výsledok: {kind, ...}; kind ∈ trunc | start | startTrunc | link | info | extend | skipShift | variant | day
export function classify(text, stopsList, letter = null) {
  if (letter === '&') return { kind: 'info', text: '& midibus' };
  const t = legendText(text);
  const find = (x) => {
    x = x.trim().replace(/\s*\(.*$/, '').trim();
    let plat = null;
    const pm = x.match(/^(.*?)\s+(\d)$/);
    if (pm) { x = pm[1]; plat = Number(pm[2]); }
    let hits = stopsList.map((s, i) => [s, i]).filter(([s]) => !s.after_terminal && nameEq(x, s.base, { decl: true }));
    // zastávky za cieľom smeru, vyznačené len pre toto písmeno („( S - Šalgovík 2 )“)
    if (!hits.length && letter) hits = stopsList.map((s, i) => [s, i]).filter(([s]) => s.after_terminal && s.only_for === letter && nameEq(x, s.base, { decl: true }));
    // skrátený názov vo vysvetlivke („Sabinovská“ = „Sabinovská, fut. aréna“): tokeny sú začiatkom názvu, jednoznačne
    if (!hits.length) {
      const X = toks(ALIAS[x] || x);
      const pre = stopsList.map((s, i) => [s, i]).filter(([s]) => {
        if (s.after_terminal) return false;
        const S = toks(ALIAS[s.base] || s.base);
        return X.length < S.length && X.every((t, k) => t.t === S[k].t || (t.abbr && S[k].t.startsWith(t.t)) || declEq(t.t, S[k].t));
      });
      const names = new Set(pre.map(([s]) => s.base));
      if (names.size === 1) hits = pre;
    }
    const hp = plat != null ? hits.filter(([s]) => s.platform === plat) : hits;
    const h = hp.length ? hp : hits;
    return h.length === 1 ? h[0][1] : (h.length > 1 ? -2 : -1);
  };
  const LINK = /^ďalej\s+(?:pokračuje\s+)?ako\s+(?:linka|l\.|N\d)\b[^,;]*$/i;
  if (LINK.test(t)) return { kind: 'link', text: t };
  if (/(?:^|\s)čaká\s+(?:na\s+)?(?:linku|prestup)/i.test(t) && !/\b(po|zo?|cez|vynech|zach)\b/i.test(t.replace(/čaká.*$/, ''))) return { kind: 'info', text: t };
  if (/^ďalej\s+pokračuje$/i.test(t)) return { kind: 'extend', text: t };
  let m;
  // „po X, ďalej A, B, C“ — zastávky pokračovania vymenované (bez časov)
  if ((m = t.match(/^po\s+(?:zast(?:ávku|\.)\s*)?([^,;()]+?)\s*,\s*ďalej\s+(?!ako|na\s|do\s|pokračuje)([^;()]+)$/i))) {
    const i = find(m[1]);
    const then = m[2].split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
    if (i >= 0 && then.length && !then.some((x) => /^N?\d+[A-Z]?$/.test(x))) return { kind: 'truncThen', at: i, then, text: t };
    if (i >= 0 && then.length === 1 && /^N?\d+[A-Z]?$/.test(then[0])) return { kind: 'trunc', at: i, text: t, link: true }; // „po Pažicu, ďalej N2“
  }
  // „po X“, „po zastávku X“, „až po X“, voliteľne „, ďalej ako linka N …“
  if ((m = t.match(/^(?:až\s+)?po\s+(?:zast(?:ávku|\.)\s*|z\.\s*)?([^,;()]+?)(\s*,\s*ďalej\s+(?:pokračuje\s+)?ako\s+(?:(?:linka|l\.)\s*|(?=N?\d)).*)?(\s*,\s*neobslúži\s+zastávku\s+(.+))?$/i)) && !/\sa\s/.test(m[1])) {
    const i = find(m[1]);
    // „…, neobslúži zastávku Y“: Y musí byť za X (inak by to bol iný variant)
    if (i >= 0 && m[4]) {
      const y = stopsList.findIndex((s, k) => k > i && nameEq(m[4].trim(), s.base, { decl: true }));
      if (y < 0) return { kind: 'variant', text: t, why: `„${m[4]}“ nie je za „${m[1]}“` };
    }
    if (i >= 0) return { kind: stopsList[i].after_terminal ? 'truncExt' : 'trunc', at: i, text: t, link: !!m[2] };
    return { kind: 'variant', text: t, why: i === -2 ? `„${m[1]}“ je v zozname viackrát` : `„${m[1]}“ nie je v zozname zastávok smeru` };
  }
  // „zo zastávky X“, „zo zast. X“, „z X“ (bez zátvoriek s časom), voliteľne „po zast. Y, ďalej ako linka …“
  if ((m = t.match(/^zo?\s+(?:zast(?:ávky|\.)\s*|z\.\s*)?([^,;()]+?)(?:\s*\((prestup[^)]*)\))?(?:\s+po\s+(?:zast(?:ávku|\.)\s*)?([^,;()]+?))?(\s*,\s*ďalej\s+ako\s+linka\s+.*)?$/i))) {
    const i = find(m[1]);
    const j = m[3] ? find(m[3]) : null;
    if (i >= 0 && (j == null || j > i)) return j == null ? { kind: 'start', at: i, text: t } : { kind: 'startTrunc', at: i, to: j, text: t };
    return { kind: 'variant', text: t, why: `„${m[1]}${m[3] ? ' … ' + m[3] : ''}“ nie je jednoznačne v zozname zastávok smeru` };
  }
  // „neobsluhuje zastávku X (jazdný čas -N min.)“ → vynechá X, nasledujúce zastávky o N min skôr
  if ((m = t.match(/^neobsluhuje\s+zastávku\s+([^()]+?)\s*\(jazdný\s+čas\s+-(\d+)\s*min\.?\)$/i))) {
    const i = find(m[1]);
    if (i >= 0) return { kind: 'skipShift', at: i, minus: Number(m[2]), text: t };
  }
  if (/premáva\s+len|nepremáva|iba\s+v/i.test(t)) return { kind: 'day', text: t };
  return { kind: 'variant', text: t, why: 'trasa mimo zoznamu zastávok / zmena trasy (cez, zachádzka, vynechá, ďalej do …)' };
}

// ── mapovanie zastávok smeru LCP → stop_id ───────────────────────────
// hlasovanie: spoje GTFS tej istej linky, ktorých postupnosť zastávok je súvislý úsek
// zoznamu LCP (každá zastávka spoja zodpovedá ďalšej zastávke LCP, nič nevynechané)
export function mapDirection(b, G, routeIds) {
  const list = b.stops;
  const votes = list.map(() => new Map());
  const cands = [...G.trips.values()].filter((t) => routeIds.includes(t.route_id) && /^138[56]_/.test(t.service_id));
  for (const t of cands) {
    const st = G.ST.get(t.trip_id);
    const names = st.map((r) => clean(G.stops.get(r.stop_id).stop_name));
    // nájdi začiatok v LCP
    for (let i0 = 0; i0 < list.length; i0++) {
      if (!nameEq(list[i0].base, names[0])) continue;
      let ok = true;
      for (let j = 1; j < names.length; j++) {
        if (i0 + j >= list.length || !nameEq(list[i0 + j].base, names[j])) { ok = false; break; }
      }
      if (!ok || names.length < 2) continue;
      for (let j = 0; j < names.length; j++) {
        const v = votes[i0 + j];
        v.set(st[j].stop_id, (v.get(st[j].stop_id) || 0) + 1);
      }
    }
  }
  return list.map((s, i) => {
    const v = [...votes[i]].sort((a, b) => b[1] - a[1]);
    return { stop_id: v[0]?.[0] || null, votes: v, conflict: v.length > 1 };
  });
}

// druhé kolo mapovania: voľné zarovnanie (spoj môže mať zastávky navyše / vynechané),
// použije sa len pre indexy, ktoré v prísnom kole nedostali hlas
export function mapDirectionLoose(b, G, routeIds, strict) {
  const list = b.stops;
  const votes = list.map(() => new Map());
  const cands = [...G.trips.values()].filter((t) => routeIds.includes(t.route_id) && /^138[56]_/.test(t.service_id));
  for (const t of cands) {
    const st = G.ST.get(t.trip_id);
    let k = 0;
    const m = [];
    for (const r of st) {
      const nm = clean(G.stops.get(r.stop_id).stop_name);
      for (let i = k; i < list.length; i++) if (nameEq(list[i].base, nm)) { m.push([i, r.stop_id]); k = i + 1; break; }
    }
    // susedia v zhode s prísnym mapovaním (ak ho majú) — inak hlas nepočítame
    for (let q = 0; q < m.length; q++) {
      const [i, sid] = m[q];
      const prevOk = q > 0 && m[q - 1][0] === i - 1 && (!strict[i - 1].stop_id || strict[i - 1].stop_id === m[q - 1][1]);
      const nextOk = q + 1 < m.length && m[q + 1][0] === i + 1 && (!strict[i + 1].stop_id || strict[i + 1].stop_id === m[q + 1][1]);
      if (prevOk || nextOk) votes[i].set(sid, (votes[i].get(sid) || 0) + 1);
    }
  }
  return list.map((s, i) => {
    const v = [...votes[i]].sort((a, b) => b[1] - a[1]);
    return { stop_id: v[0]?.[0] || null, votes: v, conflict: v.length > 1 };
  });
}
