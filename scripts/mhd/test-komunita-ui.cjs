#!/usr/bin/env node
// Komunitné hlásenia v aplikácii (Playwright): simulácia aj skutočný lokálny server s viacerými
// nezávislými používateľmi, navigácia s GPS, offline, zamknutý telefón, batéria, výsledky
// vyhľadávania, bez GPS a regresia (vypnutá funkcia nič neposiela).
//
// Predpoklady: appka na http://127.0.0.1:8765 (python3 -m http.server v mhd-app), lokálny backend
// na http://127.0.0.1:8787 (backend/local/server.mjs) nad databázou komunita_test (psql cez postgres).
//   node scripts/mhd/test-komunita-ui.cjs
const { chromium } = require('playwright');
const { execSync } = require('node:child_process');

const APP = process.env.APP || 'http://127.0.0.1:8765/index.html';
const BACKEND = process.env.BACKEND || 'http://127.0.0.1:8787';
const sql = (q) => execSync('su postgres -c "psql -d komunita_test -At -v ON_ERROR_STOP=1"', { input: q + ';\n' }).toString().trim();
let n = 0, fails = 0;
const ck = (c, m, x) => { n++; if (c) console.log(`✓ ${m}`); else { fails++; console.log(`✗ ${m}`, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const run = (k) => !process.env.ONLY || process.env.ONLY.split(',').includes(k);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CFG = (o = {}) => JSON.stringify({ on: true, consent: 1, kinds: {}, vibrate: true, sound: false, lock: true, test: true, ...o });
const FAVS = JSON.stringify([
  { icon: '🏠', label: 'Domov', target: { kind: 'group', name: 'Sídlisko III', lat: 49.02335, lon: 21.22843 } },
  { icon: '🏫', label: 'Škola', target: null },
]);

async function open(browser, { ls = {}, geo = null, capacitor = false, server = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(geo ? { geolocation: geo, permissions: ['geolocation'] } : {}) });
  const page = await ctx.newPage();
  const errs = [], rpc = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  page.on('request', (r) => { if (r.url().includes('/rest/v1/rpc/')) rpc.push({ fn: r.url().split('/').pop(), t: Date.now() }); });
  const all = { 'mhd-presov.komunita.v1': CFG(), ...(server ? { 'mhd-presov.komunita.backend': BACKEND } : {}), ...ls };
  await page.addInitScript(`try { ${Object.entries(all).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join('')} } catch {}`);
  if (capacitor) {
    // len plugin notifikácií (zamknutý telefón); appka zostáva webová
    await page.addInitScript(`window.__notifs = []; window.Capacitor = { isNativePlatform: () => false, getPlatform: () => 'web',
      Plugins: { LocalNotifications: { schedule: async (o) => { window.__notifs.push(o); return {}; }, cancel: async () => ({}) } } };`);
  }
  await page.goto(APP);
  await page.waitForFunction(() => document.querySelectorAll('#favs .fav').length > 0, null, { timeout: 30000 });
  return { ctx, page, errs, rpc };
}
const demo = async (page) => { await page.evaluate(() => window.__komunita._debug.startDemo()); await page.waitForTimeout(500); };
const panel = (page) => page.textContent('#komDemoPanel').then((s) => s.replace(/\s+/g, ' ')).catch(() => '');
const sim = async (page, a) => { await page.click(`[data-a="${a}"]`); await page.waitForTimeout(500); };

(async () => {
  const browser = await chromium.launch();

  // ── 0) regresia: vypnutá funkcia nič neposiela ─────────────────────
  if (run('0')) {
    const { page, errs, rpc, ctx } = await open(browser, { ls: { 'mhd-presov.komunita.v1': CFG({ on: false, test: false }), 'mhd-presov.komunita.backend': BACKEND } });
    await page.waitForTimeout(6000);
    ck(rpc.length === 0, 'vypnuté komunitné hlásenia: žiadna komunikácia so serverom');
    ck(await page.isVisible('#komLink'), 'odkaz „Komunitné hlásenia“ v pätičke');
    ck(errs.length === 0, 'načítanie appky bez chýb', errs);
    await ctx.close();
  }

  // ── 0b) ostrá appka bez servera: komunitné hlásenia sa vôbec neukazujú ──
  if (run('0')) {
    const { page, errs, rpc, ctx } = await open(browser, { geo: { latitude: 49.001011, longitude: 21.27244 }, ls: { 'mhd-presov.komunita.v1': 'null', 'mhd-presov.favs.v1': FAVS } });
    ck(!(await page.isVisible('#komLink')), 'bez servera: odkaz „Komunitné hlásenia“ skrytý');
    await page.click('#favs .fav[data-fav="0"]');
    await page.waitForFunction(() => !document.getElementById('trip').hidden, null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(6000);
    ck(!(await page.isVisible('#komFab')) && !(await page.isVisible('#komTrip')), 'bez servera: počas navigácie žiadne tlačidlo „Nahlásiť“ ani panel');
    ck(rpc.length === 0 && errs.length === 0, 'bez servera: žiadna komunikácia, bez chýb', errs);
    await page.goto(APP + '?komunita=test'); await page.waitForTimeout(1500);
    ck(await page.isVisible('#komLink'), 'testeri: ?komunita=test zapne testovací režim');
    await ctx.close();
  }

  // ── 1) simulácia: dve ťuknutia, späť, potvrdenie, sporné, odstránené, expirácia ──
  if (run('1')) {
    const { page, errs, ctx } = await open(browser);
    await demo(page);
    ck(await page.isVisible('#komDemoT'), 'ukážková jazda (spoj, ktorý práve jazdí)');
    let clicks = 0;
    await page.click('[data-a="report"]'); clicks++;
    const tiles = await page.$$eval('.kom-tile', (x) => x.map((t) => t.textContent));
    ck(tiles.length === 6 && /Kontrola lístkov/.test(tiles[0]) && /klimatizácia/.test(tiles[5]), '6 veľkých dlaždíc (kontrola … kúrenie/klimatizácia)', tiles);
    await page.click('.kom-tile[data-k="kontrola"]'); clicks++;
    await page.waitForTimeout(500);
    ck(clicks === 2 && /Nahlásené/.test(await page.textContent('.kom-toast')), 'odoslanie hlásenia = 2 ťuknutia, bez písania');
    ck(/nepotvrdené.*hlási 1 cestujúci/.test(await panel(page)), 'prvé hlásenie je nepotvrdené (oranžové)', await panel(page));
    ck(!/Potvrdzujem/.test(await panel(page)), 'vlastné hlásenie sa nedá potvrdiť');
    await page.click('.kom-undo'); await page.waitForTimeout(500);
    ck(/Žiadne hlásenia/.test(await panel(page)), '„Zrušiť“ odstráni omylom odoslané hlásenie');
    await sim(page, 'simReport');
    ck(/nepotvrdené/.test(await panel(page)) && /Potvrdzujem/.test(await panel(page)), 'hlásenie iného cestujúceho: tlačidlá „Potvrdzujem“ a „Už neplatí“');
    await page.click('#komDemoPanel [data-a="yes"]'); await page.waitForTimeout(500);
    ck(/potvrdené.*potvrdilo 2 cestujúcich/.test(await panel(page)), 'potvrdenie druhým používateľom → potvrdené (červené), 2 cestujúci', await panel(page));
    ck(await page.$eval('#komDemoPanel .kom-ev', (e) => e.classList.contains('kom-st-confirmed')), 'červené označenie potvrdeného hlásenia');
    await sim(page, 'simNo');
    ck(/sporné/.test(await panel(page)), 'jedno „Už neplatí“ → sporné', await panel(page));
    await sim(page, 'simYes');
    ck(/potvrdené/.test(await panel(page)), 'ďalšie potvrdenie obnoví platnosť (znova potvrdené)');
    await sim(page, 'simNo'); await sim(page, 'simNo');
    ck(/Žiadne hlásenia/.test(await panel(page)), 'dve nezávislé „Už neplatí“ → hlásenie odstránené', await panel(page));
    await sim(page, 'simReport');
    await sim(page, 'simTime');
    await page.evaluate(() => window.__komunita._debug.poll(true)); await page.waitForTimeout(400);
    ck(/Žiadne hlásenia/.test(await panel(page)), 'kontrola bez potvrdenia zanikne po 5 minútach', await panel(page));
    await sim(page, 'simReport');
    await page.click('#komDemoPanel [data-a="more"]'); await page.waitForTimeout(200);
    ck(/Nahlásiť zneužitie/.test(await page.textContent('#komLayer')) && /Skryť hlásenia/.test(await page.textContent('#komLayer')), 'menu: nahlásiť zneužitie a skryť autora');
    await page.click('[data-a="mute"]'); await page.waitForTimeout(600);
    ck(/Žiadne hlásenia/.test(await panel(page)), 'skrytý autor: jeho hlásenia zmiznú');
    ck(errs.length === 0, 'simulácia bez chýb v konzole', errs);
    await ctx.close();
  }

  // ── 2) skutočný server: traja nezávislí používatelia ───────────────
  if (run('2')) {
    const A = await open(browser, { server: true }), B = await open(browser, { server: true }), C = await open(browser, { server: true });
    for (const u of [A, B, C]) await demo(u.page);
    const idA = await A.page.evaluate(() => window.__komunita._debug.ctx().id.run_key);
    const idB = await B.page.evaluate(() => window.__komunita._debug.ctx().id.run_key);
    ck(idA === idB, 'všetci traja sú v tom istom spoji (ukážková jazda)');
    const before = Number(sql('select count(*) from komunita.events'));
    await A.page.click('[data-a="report"]'); await A.page.click('.kom-tile[data-k="kontrola"]'); await A.page.waitForTimeout(800);
    ck(Number(sql('select count(*) from komunita.events')) === before + 1, 'hlásenie A je v databáze (server)');
    const row = sql("select status || '|' || run_key || '|' || coalesce(trip_id,'') from komunita.events order by id desc limit 1");
    ck(row.startsWith('unconfirmed|' + idA), 'server: nepotvrdené, kľúč vozidla zo spoja', row);
    sql("update komunita.users set created_at = now() - interval '1 hour'");
    await B.page.evaluate(() => window.__komunita._debug.poll(true)); await B.page.waitForTimeout(600);
    ck(/nepotvrdené/.test(await panel(B.page)), 'B vidí hlásenie od A');
    await B.page.click('#komDemoPanel [data-a="yes"]'); await B.page.waitForTimeout(600);
    await A.page.evaluate(() => window.__komunita._debug.poll(true)); await A.page.waitForTimeout(600);
    ck(/potvrdené.*2 cestujúcich/.test(await panel(A.page)), 'B potvrdí → A vidí potvrdené (2 cestujúci)', await panel(A.page));
    await C.page.evaluate(() => window.__komunita._debug.poll(true)); await C.page.waitForTimeout(500);
    await C.page.click('#komDemoPanel [data-a="no"]'); await C.page.waitForTimeout(600);
    ck(sql('select status from komunita.events order by id desc limit 1') === 'disputed', 'C: „Už neplatí“ → server: sporné');
    // falošné hlásenia: zneužívateľ (D) → 3× vyvrátené → blokovanie
    ck(Number(sql("select count(*) from komunita.users where blocked_until > now()")) === 0, 'zatiaľ nikto nie je blokovaný');
    for (const u of [A, B, C]) ck(u.errs.length === 0, 'server: bez chýb v konzole', u.errs);
    for (const u of [A, B, C]) await u.ctx.close();
  }

  // ── 3) navigácia s GPS + server: hlásenie z konkrétnej jazdy, iné vozidlá, offline, batéria ──
  if (run('3')) {
    const S = await open(browser, { server: true, geo: { latitude: 49.001011, longitude: 21.27244 }, ls: { 'mhd-presov.favs.v1': FAVS } });
    const { page } = S;
    await page.click('#favs .fav[data-fav="0"]');
    await page.waitForFunction(() => !document.getElementById('trip').hidden && document.querySelector('#tripBoard') && !document.querySelector('#tripBoard').hidden, null, { timeout: 30000 }).catch(() => {});
    const planned = await page.evaluate(() => !!window.__komunita._debug.ctx());
    ck(planned, 'navigácia (Sibírska → Sídlisko III) má určený konkrétny spoj');
    if (planned) {
      ck(await page.isVisible('#komFab'), 'tlačidlo „Nahlásiť“ počas cesty');
      await page.click('#komFab'); await page.waitForTimeout(300);
      const off = await page.$$eval('.kom-tile', (x) => x.filter((t) => t.disabled).map((t) => t.dataset.k));
      ck(off.includes('kontrola') && !off.includes('meskanie'), 'na zastávke: kontrolu až v spoji, meškanie hneď', off);
      await page.click('[data-a="close"]');
      await page.waitForTimeout(1700); // appka ignoruje dvojité ťuknutie 1,5 s po zmene fázy
      await page.click('#tripBoard'); await page.waitForTimeout(500); // „Už som nastúpil“
      await page.screenshot({ path: process.env.SHOT || '/dev/null' }).catch(() => {});
      const id = await page.evaluate(() => { const c = window.__komunita._debug.ctx(); return { onBoard: c.onBoard, ...c.id, trip: undefined }; });
      ck(id.onBoard && id.trip_id && id.trip_key.startsWith(id.service_date), 'po nástupe: spoj s trip_id, dátumom, linkou, smerom a odchodom', id);
      await page.click('#komFab'); await page.waitForTimeout(300);
      await page.click('.kom-tile[data-k="plny"]'); await page.waitForTimeout(800);
      const db = sql("select line || '|' || direction || '|' || coalesce(trip_id,'') || '|' || author_near from komunita.events order by id desc limit 1");
      ck(db === `${id.line}|${id.direction}|${id.trip_id}|true`, 'server dostal linku, smer, trip_id a miestne overenie polohy (bez súradníc)', db);
      // iné vozidlo tej istej linky a opačný smer: hlásenia iných sa v mojom spoji nezobrazia
      const sd = id.service_date, dep2 = id.planned_dep_s + 1200;
      sql(`insert into komunita.users (id, trust) values ('00000000-0000-0000-0000-00000000000a', 50) on conflict do nothing`);
      sql(`insert into komunita.events (city, mode, kind, trip_key, run_key, service_date, line, direction, planned_dep_s, planned_end_s, trip_end, author, expires_at)
           values ('presov','bus','kontrola','${sd}|${id.line}|${id.first}|${id.direction}|${dep2}','${sd}|${id.line}|${id.first}|${id.direction}|${dep2}','${sd}','${id.line}','${id.direction}',${dep2},${dep2 + 1800}, now() + interval '1 hour','00000000-0000-0000-0000-00000000000a', now() + interval '5 minutes'),
                  ('presov','bus','kontrola','${sd}|${id.line}|${id.direction}|${id.first}|${id.planned_dep_s}','${sd}|${id.line}|${id.direction}|${id.first}|${id.planned_dep_s}','${sd}','${id.line}','${id.first}',${id.planned_dep_s},${id.planned_end_s}, now() + interval '1 hour','00000000-0000-0000-0000-00000000000a', now() + interval '5 minutes')`);
      await page.evaluate(() => window.__komunita._debug.poll(true)); await page.waitForTimeout(600);
      const seen = await page.evaluate(() => window.__komunita._debug.events().map((e) => e.kind));
      ck(!seen.includes('kontrola'), 'kontrola v inom vozidle tej istej linky ani v opačnom smere sa nezobrazí', seen);
      // kontrola v mojom vozidle od iného cestujúceho → upozornenie
      sql(`insert into komunita.events (city, mode, kind, trip_key, run_key, service_date, line, direction, planned_dep_s, planned_end_s, trip_end, author, expires_at, confirmations, status)
           values ('presov','bus','kontrola','${id.trip_key}','${id.run_key}','${sd}','${id.line}','${id.direction}',${id.planned_dep_s},${id.planned_end_s}, now() + interval '1 hour','00000000-0000-0000-0000-00000000000a', now() + interval '5 minutes', 1, 'confirmed')`);
      await page.evaluate(() => window.__komunita._debug.poll(true)); await page.waitForTimeout(600);
      const alert = await page.textContent('#komTrip .kom-alert').catch(() => '');
      if (!alert) console.log('DEBUG', JSON.stringify(await page.evaluate(() => ({ ev: window.__komunita._debug.events(), c: (({ onBoard, atStop }) => ({ onBoard, atStop }))(window.__komunita._debug.ctx()), sa: window.__komunita._debug.shown(), al: window.__komunita._debug.alerted() }))), (await page.textContent('#komTrip')).slice(0, 300));
      ck(new RegExp(`Linka ${id.line} – smer`).test(alert) && /kontrolu cestovných lístkov/.test(alert) && /Potvrdené dvoma cestujúcimi/.test(alert) && /Priprav si platný cestovný lístok/.test(alert),
        'upozornenie: „Linka … – smer …, cestujúci hlásia kontrolu… Potvrdené dvoma cestujúcimi… Priprav si lístok“', alert);
      // batéria: pravidelné načítanie len každých 30 s počas cesty
      S.rpc.length = 0;
      await sleep(process.env.FAST ? 1000 : 62000);
      const evCalls = S.rpc.filter((r) => r.fn === 'komunita_events').length;
      if (!process.env.FAST) ck(evCalls >= 2 && evCalls <= 3, `počas cesty ${evCalls} dopyty za 62 s (každých 30 s, ~1 kB)`, S.rpc);
      // offline
      await S.ctx.setOffline(true);
      await page.evaluate(() => window.dispatchEvent(new Event('offline'))); await page.waitForTimeout(300);
      ck(/bez internetu vypnuté/.test(await page.textContent('#komTrip')), 'bez internetu: komunitné hlásenia vypnuté, navigácia beží', await page.textContent('#komTrip'));
      const cnt = Number(sql('select count(*) from komunita.events'));
      await page.click('#komFab'); await page.waitForTimeout(300);
      ck(await page.$$eval('.kom-tile', (x) => x.every((t) => t.disabled)), 'bez internetu sa hlásiť nedá (žiadne čakanie na odoslanie)');
      await page.click('[data-a="close"]');
      ck(await page.isVisible('#tripNow'), 'navigácia ďalej beží');
      await S.ctx.setOffline(false);
      await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(1500);
      ck(Number(sql('select count(*) from komunita.events')) === cnt, 'po obnovení internetu sa nič zastarané neodošle');
      // vypnutie funkcie: žiadne ďalšie dopyty
      await page.evaluate(() => { const c = window.__komunita._debug.cfg(); c.on = false; localStorage.setItem('mhd-presov.komunita.v1', JSON.stringify(c)); });
      S.rpc.length = 0;
      await sleep(12000);
      ck(S.rpc.length === 0, 'vypnuté počas cesty: žiadne ďalšie dopyty', S.rpc);
    }
    ck(S.errs.length === 0, 'navigácia so serverom bez chýb v konzole', S.errs);
    await S.ctx.close();
  }

  // ── 4) zamknutý telefón: notifikácia raz za udalosť ────────────────
  if (run('4')) {
    const { page, ctx, errs } = await open(browser, { capacitor: true });
    await demo(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true }); });
    await page.evaluate(() => window.__komunita._debug.simAction('simReport'));
    await page.evaluate(() => window.__komunita._debug.poll(true)); await page.waitForTimeout(300);
    await page.evaluate(() => window.__komunita._debug.poll(true)); await page.waitForTimeout(300);
    const nt = await page.evaluate(() => window.__notifs);
    ck(nt.length === 1 && /kontrolu cestovných lístkov/.test(nt[0].notifications[0].body), 'zamknutý telefón: jedna notifikácia, bez opakovania tej istej udalosti', nt);
    ck(errs.length === 0, 'zamknutý telefón bez chýb', errs);
    await ctx.close();
  }

  // ── 5) výsledky vyhľadávania: hlásenie pri konkrétnom spoji ────────
  if (run('5')) {
    const { page, ctx, errs } = await open(browser, { server: true });
    for (const [inp, sug, name] of [['#fromInput', '#fromSuggest', 'Sibírska'], ['#toInput', '#toSuggest', 'Sídlisko III']]) {
      await page.fill(inp, name); await page.waitForTimeout(300);
      await page.click(`${sug} button`);
    }
    await page.click('#searchBtn');
    await page.waitForSelector('#results .journey', { timeout: 20000 });
    await page.waitForTimeout(800);
    const lr = await page.evaluate(() => { const r = window.__komunita._debug.lastResults(); const j = r.journeys[0]; const l = j.legs.find((x) => x.type === 'ride'); const id = window.__komunita._debug.identity(l, r.baseDate); return { ...id, trip: undefined }; });
    sql(`delete from komunita.events where run_key = '${lr.run_key}' and kind = 'meskanie'`);
    sql(`insert into komunita.events (city, mode, kind, trip_key, run_key, service_date, line, direction, planned_dep_s, planned_end_s, trip_end, author, expires_at, confirmations, status)
         values ('presov','bus','meskanie','${lr.trip_key}','${lr.run_key}','${lr.service_date}','${lr.line}','${lr.direction}',${lr.planned_dep_s},${lr.planned_end_s}, now() + interval '2 hours','00000000-0000-0000-0000-00000000000a', now() + interval '10 minutes', 1, 'confirmed')`);
    await page.click('#searchBtn');
    await page.waitForFunction(() => [...document.querySelectorAll('#results .kom-chip')].some((c) => /Meškanie/.test(c.textContent)), null, { timeout: 10000 }).catch(() => {});
    const chip = (await page.$$eval('#results .kom-chip', (x) => x.map((c) => c.textContent)).catch(() => [])).join(' | ');
    ck(/Meškanie · potvrdené/.test(chip), 'výsledky vyhľadávania: hlásenie pri konkrétnom spoji', chip);
    ck(errs.length === 0, 'vyhľadávanie bez chýb', errs);
    await ctx.close();
  }

  // ── 6) bez povolenej GPS polohy ─────────────────────────────────────
  if (run('6')) {
    const { page, ctx, errs } = await open(browser);
    const near = await page.evaluate(() => window.__komunita._debug.near({ t: {}, onBoard: true }));
    ck(near === null, 'bez GPS: poloha „neznáma“ (hlásenie nie je zablokované, len neoverené)');
    await demo(page);
    await page.click('[data-a="report"]');
    ck(await page.$$eval('.kom-tile', (x) => x.some((t) => !t.disabled)), 'bez GPS sa dá hlásiť (bez overenia polohy)');
    ck(errs.length === 0, 'bez GPS bez chýb', errs);
    await ctx.close();
  }

  await browser.close();
  console.log(`\n${n - fails}/${n} OK`);
  process.exit(fails ? 1 : 0);
})();
