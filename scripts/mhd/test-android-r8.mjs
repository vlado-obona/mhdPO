#!/usr/bin/env node
// Skúška zmenšenej (R8) Android appky na emulátore: appka sa spustí, plánuje spoje,
// kreslí mapu a každý natívny plugin odpovedá (R8 nič potrebné neodstránil).
//   node scripts/mhd/test-android-r8.mjs <appka.apk> <balíček>
// Predpoklad: beží emulátor (adb) a APK má povolené ladenie WebView (WEBVIEW_DEBUG=1).
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [apk, pkg] = process.argv.slice(2);
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 64e6 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0, n = 0;
const ck = (c, m, x) => { n++; if (!c) fails++; console.log(`${c ? '✓' : '✗'} ${m}${c || x === undefined ? '' : ` ${JSON.stringify(x).slice(0, 400)}`}`); };

adb('install', '-r', apk);
for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']) { try { adb('shell', 'pm', 'grant', pkg, `android.permission.${p}`); } catch {} }
try { adb('emu', 'geo', 'fix', '21.27244', '49.001011'); } catch {}
adb('logcat', '-c');
const logcat = () => adb('logcat', '-d', '-v', 'brief');
let sock, id = 0, spadla = 0; const wait = new Map(); const jsErrs = [];

// spustí appku a pripojí sa na jej WebView (CDP)
async function connect() {
  adb('shell', 'am', 'start', '-W', '-n', `${pkg}/sk.operatorsystem.mhdpresov.MainActivity`);
  let ws;
  for (let i = 0; i < 40 && !ws; i++) {
    await sleep(1500);
    try {
      const pid = adb('shell', 'pidof', pkg).trim();
      adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      ws = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {}
  }
  if (!ws) return false;
  sock = new WebSocket(ws);
  await new Promise((r, j) => { sock.onopen = r; sock.onerror = j; });
  sock.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') jsErrs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  // spojenie zaniklo = appka alebo WebView skončili → volania hneď zlyhajú, nečaká sa na timeout
  sock.onclose = () => { for (const r of wait.values()) r({ closed: 1 }); wait.clear(); };
  await cdp('Runtime.enable');
  await sleep(4000);
  return true;
}
const cdp = (method, params = {}) => new Promise((r) => {
  if (sock.readyState !== 1) return r({ closed: 1 });
  wait.set(++id, r); sock.send(JSON.stringify({ id, method, params }));
});
function dumpCrash() {
  let pid = ''; try { pid = adb('shell', 'pidof', pkg).trim(); } catch {}
  console.log(`  !! spojenie s appkou zaniklo (pid teraz: ${pid || 'žiadny – proces skončil'})`);
  console.log(adb('logcat', '-b', 'crash', '-d', '-v', 'brief').split('\n').slice(-60).join('\n'));
  console.log(logcat().split('\n').filter((l) => /AndroidRuntime|DEBUG|lowmemorykiller|lmkd|am_kill|Process .*(died|exited)|Killing|ANR|Capacitor|chromium|render/i.test(l)).slice(-50).join('\n'));
}
const ev = async (expression) => {
  if (sock.readyState !== 1 && !(await connect())) return { __err: 'appka sa nedá znovu spustiť' };
  const r = await Promise.race([cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), sleep(45000).then(() => ({ timeout: 1 }))]);
  if (r.timeout) { console.log(logcat().split('\n').filter((l) => /Capacitor|chromium|AndroidRuntime/i.test(l)).slice(-25).join('\n')); return { __err: 'timeout' }; }
  if (r.closed) { spadla++; dumpCrash(); return { __err: 'appka počas volania skončila' }; }
  return r.result?.exceptionDetails ? { __err: r.result.exceptionDetails.exception?.description || 'výnimka' } : r.result?.result?.value;
};
const beziOk = await connect();
ck(beziOk, 'appka beží a WebView odpovedá');
if (!beziOk) { dumpCrash(); process.exit(1); }

ck(await ev(`Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android'`) === true, 'most Capacitor (natívna platforma)');
ck(await ev(`document.querySelectorAll('#favs .fav').length`) > 0, 'úvodná obrazovka s cieľmi');

// vyhľadanie spojenia
const res = await ev(`(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const [i, s, v] of [['fromInput', 'fromSuggest', 'Sibírska'], ['toInput', 'toSuggest', 'Sídlisko III']]) {
    const el = document.getElementById(i); el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); await w(900);
    document.querySelector('#' + s + ' button').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); await w(300);
  }
  document.getElementById('searchBtn').click();
  for (let k = 0; k < 40 && !document.querySelector('#results .journey'); k++) await w(500);
  return document.querySelectorAll('#results .journey').length;
})()`);
ck(res > 0, `vyhľadanie Sibírska → Sídlisko III (${res} spojení)`, res);

// mapa z dát v appke
const mapN = await ev(`(async () => {
  document.getElementById('mapBtn').click(); await new Promise((r) => setTimeout(r, 4000));
  const m = document.getElementById('map');
  const cv = [...m.querySelectorAll('canvas')].some((c) => { try { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 97 * 4) if (d[i]) return true; } catch {} return false; });
  return { canvas: cv, paths: m.querySelectorAll('path').length, h: m.offsetHeight };
})()`);
ck(mapN?.h > 100 && (mapN.canvas || mapN.paths > 0), 'mapa sa vykreslila', mapN);

// každý plugin musí odpovedať natívne; chyba obchodu bez účtu Google je v poriadku, chýbajúca trieda nie
const call = (p, m, a = {}) => ev(`(async () => { const P = Capacitor.Plugins[${JSON.stringify(p)}]; if (!P) return { missing: 1 };
  try { return { ok: await P[${JSON.stringify(m)}](${JSON.stringify(a)}) ?? null }; } catch (e) { return { err: String(e?.message || e), code: e?.code }; } })()`);
const okCall = (r) => !!r && 'ok' in r;
let r;
r = await call('App', 'getInfo'); ck(okCall(r) && r.ok.id === pkg, 'App.getInfo – balíček', r);
r = await call('Geolocation', 'checkPermissions'); ck(okCall(r), 'Geolocation.checkPermissions', r);
r = await call('Geolocation', 'getCurrentPosition', { timeout: 20000, enableHighAccuracy: true });
ck(okCall(r), `Geolocation.getCurrentPosition (${okCall(r) ? `${r.ok.coords.latitude.toFixed(3)}, ${r.ok.coords.longitude.toFixed(3)}` : r?.err})`, r);
r = await call('LocalNotifications', 'createChannel', { id: 'mhd-vystup', name: 'Upozornenie na výstup', importance: 5, vibration: true }); ck(okCall(r), 'LocalNotifications.createChannel', r);
r = await call('Haptics', 'impact', { style: 'HEAVY' }); ck(okCall(r), 'Haptics.impact', r);
r = await call('KeepAwake', 'keepAwake'); ck(okCall(r), 'KeepAwake.keepAwake', r);
r = await call('TextToSpeech', 'getSupportedLanguages'); ck(okCall(r), 'TextToSpeech.getSupportedLanguages', r);
r = await call('NativePurchases', 'isBillingSupported'); ck(!r?.missing && !r?.__err && !/not implemented/i.test(r?.err || ''), `NativePurchases.isBillingSupported (${JSON.stringify(r?.ok ?? r?.err)})`, r);
r = await call('NativePurchases', 'getProducts', { productIdentifiers: ['odkialkam_plus3_mesacne'], productType: 'subs' }); ck(!r?.missing && !r?.__err && !/not implemented|NoSuch|ClassNotFound/i.test(r?.err || ''), `NativePurchases.getProducts odpovedá (${(r?.err || 'ok').slice(0, 80)})`, r);
r = await call('WidgetBridge', 'update', { data: JSON.stringify({ plus: true }) }); ck(!r?.missing && !r?.__err && !/not implemented/i.test(r?.err || ''), 'WidgetBridge.update', r);
r = await call('TripTracker', 'getState'); ck(okCall(r), 'TripTracker.getState', r);
ck(adb('shell', 'dumpsys', 'appwidget').includes(`${pkg}/sk.operatorsystem.mhdpresov.NextBusWidget`), 'widget je v systéme zaregistrovaný');

// režim cesty (služba v popredí): ťuknutie na cieľ v appke
r = await ev(`(async () => { localStorage.setItem('mhd-presov.favs.v1', ${JSON.stringify(JSON.stringify([{ icon: '🏠', label: 'Domov', target: { kind: 'group', name: 'Sídlisko III', lat: 49.02335, lon: 21.22843 } }, { icon: '🏫', label: 'Škola', target: null }]))}); location.reload(); return 1; })()`);
await sleep(7000);
r = await ev(`(async () => { document.querySelector('#favs .fav').click(); await new Promise((x) => setTimeout(x, 20000)); return { trip: !document.getElementById('trip').hidden, txt: document.getElementById('trip').textContent.replace(/\\s+/g, ' ').slice(0, 200) }; })()`);
ck(r?.trip === true, 'režim cesty sa otvoril', r);
console.log('  cesta:', r?.txt);
const svc = adb('shell', 'dumpsys', 'activity', 'services', pkg);
ck(/TripTrackerService/.test(svc) && /isForeground=true/.test(svc), 'sledovanie cesty beží ako služba v popredí', svc.slice(0, 200));

const naObrazovke = () => adb('shell', 'dumpsys', 'activity', 'activities').split('\n').find((l) => /topResumedActivity|ResumedActivity:/.test(l)) || '';
const top = naObrazovke();
ck(top.includes(`${pkg}/`), 'bez povolenia presných budíkov režim cesty neotvoril nastavenia telefónu', top.trim());

// s povolením presných budíkov musí naplánovaná notifikácia prísť načas
adb('shell', 'appops', 'set', pkg, 'SCHEDULE_EXACT_ALARM', 'allow');
r = await ev(`(async () => { try { await Capacitor.Plugins.LocalNotifications.schedule({ notifications: [{ id: 7301, title: 'Skúška R8', body: 'Vystúp na ďalšej', channelId: 'mhd-vystup', schedule: { at: new Date(Date.now() + 4000), allowWhileIdle: true } }] });
  const pending = (await Capacitor.Plugins.LocalNotifications.getPending()).notifications.length; await new Promise((x) => setTimeout(x, 15000));
  return { pending, delivered: (await Capacitor.Plugins.LocalNotifications.getDeliveredNotifications()).notifications.map((x) => x.id) }; } catch (e) { return { err: String(e) }; } })()`);
ck(r?.pending >= 1, 'LocalNotifications.schedule + getPending', r);
ck(r?.delivered?.includes(7301), 'naplánovaná notifikácia prišla', r);

const shot = await Promise.race([cdp('Page.captureScreenshot', { format: 'png' }), sleep(20000).then(() => ({}))]);
if (shot.result?.data) writeFileSync('r8-appka.png', Buffer.from(shot.result.data, 'base64'));
ck(spadla === 0, `appka počas skúšky ani raz neskončila (${spadla}×)`);
ck(jsErrs.length === 0, 'žiadna chyba JavaScriptu', jsErrs);
const bad = logcat().split('\n').filter((l) => /FATAL EXCEPTION|ClassNotFoundException|NoSuchMethod(Error|Exception)|NoSuchField(Error|Exception)|NoClassDefFoundError|VerifyError|AbstractMethodError|Resources\$NotFoundException/.test(l) && !/sslpinning/i.test(l));
let mine = ''; try { mine = adb('shell', 'pidof', pkg).trim(); } catch {}
const badMine = bad.filter((l) => l.includes(`(${mine.padStart(5)})`) || l.includes(pkg));
ck(!!mine && badMine.length === 0, 'žiadny pád ani chýbajúca trieda v logu appky', badMine.slice(0, 10));
console.log(`\n${n - fails}/${n} OK`);
process.exit(fails ? 1 : 0);
