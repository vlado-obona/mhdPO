#!/usr/bin/env node
// Scenáre komunitných hlásení proti lokálnemu backendu (server.mjs + PostgreSQL s migráciou).
// Viacero nezávislých pseudonymných používateľov; čas sa posúva priamo v databáze (superuser),
// produkčný kód na to nemá žiadnu výnimku.
//
//   PGDATABASE=komunita_test node backend/local/test-backend.mjs [http://127.0.0.1:8787]
import pg from 'pg';

const BASE = process.argv[2] || 'http://127.0.0.1:8787';
const db = new pg.Client({ database: process.env.PGDATABASE || 'komunita_test' });
await db.connect();

let n = 0, fails = 0;
const ck = (cond, msg, extra) => { n++; if (cond) console.log(`✓ ${msg}`); else { fails++; console.log(`✗ ${msg}`, extra !== undefined ? JSON.stringify(extra) : ''); } };

async function signup() {
  const r = await fetch(`${BASE}/auth/v1/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const s = await r.json();
  // účty v testoch „staršie“ ako minimálny vek na hlasovanie
  await db.query("update komunita.users set created_at = now() - interval '1 hour' where id = $1", [s.user.id]);
  return { id: s.user.id, tok: s.access_token };
}
async function call(u, fn, args = {}) {
  const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(u ? { authorization: `Bearer ${u.tok}` } : {}) },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => null);
  return r.ok ? { ok: true, d: j } : { ok: false, err: j?.message, status: r.status };
}
const ensure = async (u) => { await call(u, 'komunita_config'); await call(u, 'komunita_events', { p: { city: 'presov', run_keys: [] } }); };
const ageUser = (u) => db.query("update komunita.users set created_at = now() - interval '1 hour' where id = $1", [u.id]);
const noRate = () => db.query("update komunita.events set created_at = created_at - interval '2 hours'");

// dnešný dátum prevádzky a čas v Bratislave
const { rows: [now] } = await db.query("select to_char(now() at time zone 'Europe/Bratislava', 'YYYY-MM-DD') d, extract(epoch from (now() at time zone 'Europe/Bratislava')::time)::int s, to_char((now() at time zone 'Europe/Bratislava')::date - 1, 'YYYY-MM-DD') y");
const trip = (o = {}) => {
  const dep = o.dep ?? Math.max(0, now.s - 600);
  const end = o.end ?? dep + 2400;
  const sd = o.date ?? now.d;
  const line = o.line ?? '4', dir = o.dir ?? 'Sídlisko III', first = o.first ?? 'Solivar';
  const key = `${sd}|${line}|${first}|${dir}|${dep}`;
  return { city: 'presov', mode: 'bus', kind: o.kind ?? 'kontrola', trip_key: key, run_key: o.run ?? key, trip_id: o.tid ?? '1387_100',
    service_date: sd, line, direction: dir, planned_dep_s: dep, planned_end_s: end, near: o.near ?? true };
};
const events = async (u, keys) => (await call(u, 'komunita_events', { p: { city: 'presov', run_keys: keys } })).d;

const A = await signup(), B = await signup(), C = await signup(), D = await signup(), E = await signup(), F = await signup();
for (const u of [A, B, C, D, E, F]) { await ensure(u); await ageUser(u); }

// 1) nahlásenie kontroly
const t1 = trip();
let r = await call(A, 'komunita_report', { p: t1 });
ck(r.ok && r.d.result === 'created' && r.d.status === 'unconfirmed' && r.d.reporters === 1, 'A nahlási kontrolu → nepotvrdené (oranžové), 1 cestujúci', r);
const ev1 = r.d.id;
ck(r.d.can_retract === true && r.d.mine === true, 'A môže hlásenie hneď zrušiť (omyl)');
// 2) vlastné hlásenie nemožno potvrdiť
r = await call(A, 'komunita_vote', { p_event: ev1, p_vote: 1 });
ck(!r.ok && r.err === 'own_event', 'A nemôže potvrdiť vlastné hlásenie', r);
r = await call(A, 'komunita_report', { p: t1 });
ck(!r.ok && r.err === 'rate_limit', 'A nemôže hneď poslať ďalšie hlásenie (min. interval)', r);
await noRate();
r = await call(A, 'komunita_report', { p: t1 });
ck(r.ok && r.d.result === 'already', 'opakované hlásenie autora sa nezapočíta druhýkrát', r);
// 3) potvrdenie druhým používateľom
r = await call(B, 'komunita_vote', { p_event: ev1, p_vote: 1, p_near: true });
ck(r.ok && r.d.status === 'confirmed' && r.d.reporters === 2, 'B potvrdí → potvrdené (červené), 2 cestujúci', r);
r = await call(B, 'komunita_vote', { p_event: ev1, p_vote: 1 });
ck(!r.ok && r.err === 'already_voted', 'B nemôže hlasovať opakovane', r);
r = await call(B, 'komunita_vote', { p_event: ev1, p_vote: -1 });
ck(!r.ok && r.err === 'already_voted', 'B nemôže zmeniť hlas na zamietnutie', r);
// 4) samostatné hlásenie toho istého spoja a druhu = potvrdenie
r = await call(C, 'komunita_report', { p: t1 });
ck(r.ok && r.d.result === 'confirmed_existing' && r.d.reporters === 3 && r.d.id === ev1, 'C nahlási to isté → potvrdenie existujúcej udalosti (3 cestujúci)', r);
await db.query("update komunita.events set last_confirmed_at = now() - interval '4 minutes', expires_at = now() + interval '1 minute' where id = $1", [ev1]);
r = await call(F, 'komunita_vote', { p_event: ev1, p_vote: 1 });
ck(r.ok && r.d.expires_in_s >= 295 && r.d.confirmed_age_s <= 1, 'ďalšie potvrdenie obnoví platnosť (znova 5 min)', r);
// 5) zamietnutie: 1× sporné, potvrdenie → znova potvrdené, 2× → odstránené
r = await call(D, 'komunita_vote', { p_event: ev1, p_vote: -1 });
ck(r.ok && r.d.status === 'disputed', 'D: „Už neplatí“ → sporné', r);
const { rows: [trA0] } = await db.query('select trust from komunita.users where id = $1', [A.id]);
r = await call(E, 'komunita_vote', { p_event: ev1, p_vote: -1 });
ck(r.ok && r.d.status === 'removed', 'E: druhé zamietnutie → odstránené', r);
let list = await events(B, [t1.run_key]);
ck(Array.isArray(list) && list.length === 0, 'odstránené hlásenie sa už nezobrazuje', list);
const { rows: [trA1] } = await db.query('select trust from komunita.users where id = $1', [A.id]);
ck(trA1.trust < trA0.trust, `dôveryhodnosť autora klesla (${trA0.trust} → ${trA1.trust})`);

// 6) automatická expirácia (kontrola bez potvrdenia 5 min)
await noRate();
const t2 = trip({ dep: Math.max(0, now.s - 300), line: '8', dir: 'Sídlisko III' });
r = await call(B, 'komunita_report', { p: t2 });
const ev2 = r.d.id;
ck(r.ok && r.d.expires_in_s <= 300 && r.d.expires_in_s >= 290, 'platnosť kontroly bez potvrdenia = 5 min', r);
await db.query("update komunita.events set created_at = created_at - interval '6 minutes', last_confirmed_at = last_confirmed_at - interval '6 minutes', expires_at = expires_at - interval '6 minutes' where id = $1", [ev2]);
list = await events(C, [t2.run_key]);
ck(list.length === 0, 'po 5 min bez potvrdenia hlásenie zmizne (čítanie)', list);
const { rows: [ex] } = await db.query("select komunita.expire() n, (select status from komunita.events where id = $1) s", [ev2]);
ck(ex.s === 'expired', 'komunita.expire() (pg_cron) ho označí ako vypršané', ex);
// po konci jazdy
await noRate();
r = await call(C, 'komunita_report', { p: trip({ dep: Math.max(0, now.s - 7200), end: Math.max(0, now.s - 3700), line: '7', dir: 'Šidlovec' }) });
ck(!r.ok && r.err === 'trip_over', 'na skončenú jazdu (plán + 30 min) sa hlásiť nedá', r);
const t3 = trip({ dep: Math.max(0, now.s - 1500), end: Math.max(60, now.s - 1200), line: '5', dir: 'Bajkalská' }); // koniec pred 20 min
r = await call(C, 'komunita_report', { p: { ...t3, kind: 'obmedzenie' } });
ck(r.ok && r.d.expires_in_s <= 600 + 2, 'hlásenie nežije dlhšie ako jazda (+30 min rezerva)', r);

// 7) dve vozidlá tej istej linky a opačný smer
await noRate();
const tA = trip({ dep: Math.max(0, now.s - 900), line: '2', dir: 'Budovateľská', first: 'Solivar' });
const tB = trip({ dep: Math.max(0, now.s - 300), line: '2', dir: 'Budovateľská', first: 'Solivar' });   // ďalší spoj linky
const tOpp = trip({ dep: Math.max(0, now.s - 900), line: '2', dir: 'Solivar', first: 'Budovateľská' }); // opačný smer
r = await call(D, 'komunita_report', { p: tA });
ck(r.ok, 'D nahlási kontrolu v spoji linky 2', r);
ck((await events(E, [tB.run_key])).length === 0, 'iné vozidlo tej istej linky hlásenie nevidí');
ck((await events(E, [tOpp.run_key])).length === 0, 'opačný smer hlásenie nevidí');
ck((await events(E, [tA.run_key])).length === 1, 'to isté vozidlo hlásenie vidí');
// pokračovanie vozidla ako iná linka („zostaň sedieť“) = rovnaký run_key
await noRate();
const tCont = trip({ dep: Math.max(0, now.s - 200), line: '23', dir: 'Malý Šariš', first: 'Trojica', run: tA.run_key });
ck((await events(E, [tCont.run_key])).some((e) => e.line === '2'), 'po prestupe „zostaň sedieť“ (linka 23) vidí hlásenie z linky 2 toho istého vozidla');

// 8) nočný spoj po polnoci (dátum prevádzky včera)
await noRate();
// spoj včera 23:50 → 25:10 (dnes 1:10): časy po 24:00 sa počítajú od dňa prevádzky
const night = trip({ date: now.y, dep: 23 * 3600 + 50 * 60, end: 25 * 3600 + 10 * 60, line: 'N1', dir: 'Sídlisko III', first: 'Nižná Šebastová' });
r = await call(F, 'komunita_report', { p: night });
if (now.s < 3600) ck(r.ok && r.d.result === 'created', 'nočný spoj po polnoci (dátum prevádzky včera) sa dá nahlásiť', r);
else ck(!r.ok && r.err === 'trip_over', 'nočný spoj včera 23:50–25:10 skončil dnes o 1:10 (čas po 24:00 od dňa prevádzky)', r);
r = await call(F, 'komunita_report', { p: trip({ date: '2030-01-01' }) });
ck(!r.ok && (r.err === 'bad_date' || r.err === 'rate_limit'), 'iný dátum prevádzky ako dnes/včera sa odmietne', r);

// 9) rýchle zrušenie omylu
await noRate();
const t4 = trip({ line: '10', dir: 'Fakultná nemocnica', kind: 'plny' });
r = await call(E, 'komunita_report', { p: t4 });
const ev4 = r.d.id;
r = await call(E, 'komunita_retract', { p_event: ev4 });
ck(r.ok && r.d.status === 'retracted', 'autor zruší omylom odoslané hlásenie', r);
ck((await events(B, [t4.run_key])).length === 0, 'zrušené hlásenie nikto nevidí');
await noRate();
r = await call(E, 'komunita_report', { p: { ...t4, kind: 'porucha' } });
const ev5 = r.d.id;
await call(B, 'komunita_vote', { p_event: ev5, p_vote: 1 });
r = await call(E, 'komunita_retract', { p_event: ev5 });
ck(!r.ok && r.err === 'cannot_retract', 'potvrdené iným už autor zrušiť nemôže', r);

// 10) obmedzenie frekvencie
await db.query('delete from komunita.events where author = $1', [F.id]);
let limited = 0;
for (let i = 0; i < 8; i++) {
  await db.query("update komunita.events set created_at = created_at - interval '40 seconds' where author = $1", [F.id]);
  r = await call(F, 'komunita_report', { p: trip({ line: `L${i}`, kind: 'meskanie' }) });
  if (!r.ok && r.err === 'rate_limit') limited++;
}
ck(limited === 2, `max. 6 hlásení za hodinu na používateľa (2 z 8 odmietnuté)`, limited);

// 11) nová/nízka dôvera: hlásenie vidno až po potvrdení
const G = await signup(); await ensure(G); await ageUser(G);
await db.query('update komunita.users set trust = 30 where id = $1', [G.id]);
const t5 = trip({ line: '13', dir: 'Šebastová', kind: 'kontrola' });
r = await call(G, 'komunita_report', { p: t5 });
ck(r.ok && (await events(B, [t5.run_key])).length === 0 && (await events(G, [t5.run_key])).length === 1,
  'hlásenie používateľa s nízkou dôverou je skryté ostatným (autor ho vidí)');
await call(C, 'komunita_report', { p: t5 });
ck((await events(B, [t5.run_key])).length === 1, 'po potvrdení iným cestujúcim ho vidia všetci');

// 12) zneužívanie: opakované odstránenia → dočasné blokovanie
const H = await signup(); await ensure(H); await ageUser(H);
for (let i = 0; i < 3; i++) {
  await db.query("update komunita.events set created_at = created_at - interval '2 hours' where author = $1", [H.id]);
  const ti = trip({ line: `X${i}`, kind: 'kontrola' });
  r = await call(H, 'komunita_report', { p: ti });
  if (r.ok) { await call(D, 'komunita_vote', { p_event: r.d.id, p_vote: -1 }); await call(E, 'komunita_vote', { p_event: r.d.id, p_vote: -1 }); }
}
await db.query("update komunita.events set created_at = created_at - interval '2 hours' where author = $1", [H.id]);
r = await call(H, 'komunita_report', { p: trip({ line: 'X9' }) });
ck(!r.ok && r.err === 'blocked', '3 vyvrátené falošné hlásenia za 24 h → dočasné blokovanie', r);
r = await call(H, 'komunita_events', { p: { city: 'presov', run_keys: [t1.run_key] } });
ck(r.ok, 'blokovaný používateľ môže hlásenia stále čítať');
// nahlásenie zneužitia (3×) → odstránenie
await noRate();
const t6 = trip({ line: '29', dir: 'Fakultná nemocnica' });
r = await call(A, 'komunita_report', { p: t6 });
const ev6 = r.d.id;
for (const u of [B, C, D]) await call(u, 'komunita_flag', { p_event: ev6, p_reason: 'nepravda' });
r = await call(B, 'komunita_flag', { p_event: ev6, p_reason: 'nepravda' });
ck(r.ok && r.d.result === 'already', 'nahlásiť zneužitie možno len raz');
ck((await events(E, [t6.run_key])).length === 0, '3 nahlásenia zneužitia → hlásenie odstránené');
// skrytie autora
await noRate();
const t7 = trip({ line: '39', dir: 'Sídlisko III' });
r = await call(C, 'komunita_report', { p: t7 });
await call(B, 'komunita_mute', { p_event: r.d.id });
ck((await events(B, [t7.run_key])).length === 0 && (await events(D, [t7.run_key])).length === 1, 'B skryl autora → B jeho hlásenia nevidí, ostatní áno');
// nový účet nemôže hneď hlasovať (ochrana pred hromadným zakladaním účtov)
const J = await signup(); await ensure(J);
await db.query('update komunita.users set created_at = now() where id = $1', [J.id]);
r = await call(J, 'komunita_vote', { p_event: r.d.id, p_vote: 1 });
ck(!r.ok && r.err === 'account_too_new', 'účet mladší ako 60 s nemôže potvrdzovať', r);

// 13) neplatné vstupy
r = await call(B, 'komunita_report', { p: { ...trip(), kind: 'revizor_meno' } });
ck(!r.ok && r.err === 'bad_kind', 'neznámy druh (napr. voľný text) sa odmietne', r);
r = await call(B, 'komunita_report', { p: { ...trip(), city: 'kosice' } });
ck(!r.ok && r.err === 'bad_city', 'nenastavené mesto sa odmietne', r);
r = await call(B, 'komunita_report', { p: { ...trip(), direction: 'a\u0007b' } });
ck(!r.ok && r.err === 'bad_trip', 'riadiace znaky v údajoch spoja sa odmietnu', r);

// 14) bezpečnosť: bez prihlásenia a priamy prístup do tabuliek
r = await call(null, 'komunita_events', { p: { city: 'presov', run_keys: [t1.run_key] } });
ck(!r.ok && r.status === 401, 'bez prihlásenia API nič nevráti');
for (const tbl of ['events', 'votes', 'users', 'config', 'abuse_reports', 'mutes']) {
  const c2 = await db.query('begin; set local role authenticated; select 1').then(() => null);
  let denied = false;
  try { await db.query(`select * from komunita.${tbl} limit 1`); } catch (e) { denied = /permission denied/.test(e.message); }
  await db.query('rollback');
  ck(denied, `rola authenticated nemá priamy prístup ku komunita.${tbl} (RLS/práva)`);
}
await db.query('begin; set local role anon');
let anonDenied = false;
try { await db.query("select public.komunita_events('{}'::jsonb)"); } catch (e) { anonDenied = /permission denied/.test(e.message); }
await db.query('rollback');
ck(anonDenied, 'rola anon nemôže volať RPC (len prihlásený pseudonymný používateľ)');
const { rows: [cols] } = await db.query("select count(*) n from information_schema.columns where table_schema = 'komunita' and column_name ~ '(lat|lon|gps|location|email|name|ip)$'");
ck(Number(cols.n) === 0, 'v databáze nie sú stĺpce pre polohu, e-mail, meno ani IP adresu');

// 15) zmazanie účtu
r = await call(D, 'komunita_delete_me');
const { rows: [gone] } = await db.query('select (select count(*) from komunita.users where id = $1) u, (select count(*) from komunita.votes where user_id = $1) v, (select count(*) from auth.users where id = $1) a', [D.id]);
ck(r.ok && Number(gone.u) === 0 && Number(gone.v) === 0 && Number(gone.a) === 0, 'zmazanie komunitného účtu odstráni používateľa, hlasy aj anonymný účet');

// 16) konfigurácia bez nasadenia appky
await db.query("update komunita.config set value = jsonb_set(value, '{kinds,kontrola,ttl_s}', '120') where key = 'pravidla'");
await noRate();
r = await call(E, 'komunita_report', { p: trip({ line: '46', dir: 'Kpt. Nálepku' }) });
ck(r.ok && r.d.expires_in_s <= 120, 'platnosť sa riadi konfiguráciou backendu (kontrola 2 min)', r);
await db.query("update komunita.config set value = jsonb_set(value, '{kinds,kontrola,ttl_s}', '300') where key = 'pravidla'");
r = await call(E, 'komunita_config');
ck(r.ok && r.d.kinds && r.d.kinds.kontrola && !('block_trust' in r.d), 'verejná konfigurácia bez interných hraníc dôveryhodnosti', r);

console.log(`\n${n - fails}/${n} OK`);
await db.end();
process.exit(fails ? 1 : 0);
