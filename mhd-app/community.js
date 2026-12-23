// Komunitné hlásenia (ako Waze pre MHD): cestujúci si navzájom hlásia kontrolu lístkov, meškanie,
// preplnený spoj, poruchu, dopravné obmedzenie a nefunkčné kúrenie/klimatizáciu v KONKRÉTNOM spoji.
//
// Rozhodujúca logika (potvrdenia, zamietnutia, platnosť, limity, dôveryhodnosť, blokovanie) je na
// serveri – backend/supabase/migrations/*_komunita.sql. Tu je len klient: identifikácia spoja,
// odoslanie dvoma ťuknutiami, zobrazenie, upozornenia a nastavenia. Testovací režim má navyše
// lokálnu simuláciu ďalších cestujúcich s tými istými pravidlami (bez servera, na ukážku a testy).
//
// Funkcia je dobrovoľná (predvolene vypnutá, súhlas s pravidlami pred prvým použitím). Na server
// ide len pseudonymné ID, druh udalosti a údaje o spoji z cestovného poriadku; poloha zostáva v
// telefóne (posiela sa len áno/nie „som pri spoji“). Bez internetu sú vypnuté iba komunitné funkcie.
//
// Celý modul je jedna funkcia (jednosúborová verzia spája moduly do jedného skriptu).
export function initCommunity(A) {
  const { $, esc } = A;
  const KEY = 'mhd-presov.komunita.v1';
  const SIM_KEY = 'mhd-presov.komunita.sim.v1';
  const BACKEND_KEY = 'mhd-presov.komunita.backend';
  const CONSENT_VER = 1;
  const CITY = 'presov', MODE = 'bus';
  const DAY = 86400;
  const NOTIF_BASE = 7400; // notifikácie komunity (cesta má 7300–7309)
  const TERMS_URL = 'https://vlado-obona.github.io/mhdPO/sukromie/#komunita';
  const KINDS = [
    { id: 'kontrola', ico: '🎫', label: 'Kontrola lístkov', what: 'kontrolu cestovných lístkov', tip: 'Priprav si platný cestovný lístok.' },
    { id: 'meskanie', ico: '🕐', label: 'Meškanie', what: 'meškanie spoja', tip: 'Počítaj s neskorším príchodom.', atStop: true },
    { id: 'plny', ico: '👥', label: 'Preplnený spoj', what: 'preplnený spoj', tip: '' },
    { id: 'porucha', ico: '🔧', label: 'Porucha vozidla', what: 'poruchu vozidla', tip: 'Spoj môže meškať alebo skončiť skôr.' },
    { id: 'obmedzenie', ico: '🚧', label: 'Dopravné obmedzenie', what: 'dopravné obmedzenie na trase', tip: 'Počítaj so zdržaním.', atStop: true },
    { id: 'klima', ico: '❄️', label: 'Nefunkčné kúrenie / klimatizácia', what: 'nefunkčné kúrenie alebo klimatizáciu', tip: '' },
  ];
  const kindOf = (id) => KINDS.find((k) => k.id === id);
  // prednastavené pravidlá (server ich prepíše cez komunita_config; simulácia ich používa priamo)
  const RULES = {
    kinds: { kontrola: { ttl_s: 300 }, meskanie: { ttl_s: 900 }, plny: { ttl_s: 900 }, porucha: { ttl_s: 1800 }, obmedzenie: { ttl_s: 3600 }, klima: { ttl_s: 1800 } },
    confirm_needed: 1, deny_remove: 2, trip_end_grace_s: 1800, report_before_start_s: 7200, retract_window_s: 120,
    max_reports_per_hour: 6, min_report_interval_s: 30, flags_remove: 3, poll_s: 30, max_keys: 20,
  };

  // ── nastavenia (len v telefóne) ─────────────────────────────────────
  const DEF = { on: false, consent: 0, kinds: Object.fromEntries(KINDS.map((k) => [k.id, true])), vibrate: true, sound: false, lock: true, test: !!window.KOMUNITA_DEMO };
  let cfg = { ...DEF };
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v) cfg = { ...DEF, ...v, kinds: { ...DEF.kinds, ...(v.kinds || {}) } }; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {} };
  const backendUrl = () => {
    try { const u = localStorage.getItem(BACKEND_KEY); if (u) return u.replace(/\/+$/, ''); } catch {}
    return (window.KOMUNITA_BACKEND?.url || '').replace(/\/+$/, '');
  };
  const storedBackend = () => { try { return localStorage.getItem(BACKEND_KEY) || ''; } catch { return ''; } };
  const storedKey = () => { try { return localStorage.getItem(BACKEND_KEY + '.key') || ''; } catch { return ''; } };
  const backendKey = () => (storedBackend() ? storedKey() : '') || window.KOMUNITA_BACKEND?.anonKey || '';
  // testovací režim bez servera = lokálna simulácia
  const mode = () => (cfg.test && !backendUrl() ? 'sim' : backendUrl() ? 'server' : 'none');
  // testeri: ?komunita=test zapne testovací režim (simulácia), ?komunita=off ho vypne
  try {
    const q = new URLSearchParams(location.search).get('komunita');
    if (q === 'test' || q === 'off') { cfg.test = q === 'test'; save(); }
  } catch {}
  // bez servera a mimo testovacieho režimu sa funkcia v appke vôbec neukazuje
  const available = () => mode() !== 'none';
  const syncLink = () => {
    const l = document.getElementById?.('komLink');
    if (!l) return;
    l.hidden = !available();
    if (l.parentElement?.tagName === 'P') l.parentElement.hidden = l.hidden;
  };

  // ── čas a dátumy (Europe/Bratislava) ────────────────────────────────
  const fmtParts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bratislava', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function tzOffsetMs(t) {
    const p = Object.fromEntries(fmtParts.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000;
  }
  // epoch ms pre „dátum prevádzky + sekundy od polnoci“ v Bratislave (aj časy po 24:00)
  function skEpoch(dateStr, secs) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const guess = Date.UTC(y, m - 1, d) + secs * 1000;
    return guess - tzOffsetMs(guess - tzOffsetMs(guess));
  }
  const numToDate = (num) => `${Math.floor(num / 1e4)}-${String(Math.floor(num / 100) % 100).padStart(2, '0')}-${String(num % 100).padStart(2, '0')}`;
  function addDays(dateStr, k) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + k)).toISOString().slice(0, 10);
  }
  const hhmm = (s) => { s = ((s % DAY) + DAY) % DAY; return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`; };

  // ── identifikácia konkrétnej jazdy ──────────────────────────────────
  // trip_key = dátum prevádzky | linka | prvá zastávka | konečná | odchod z prvej zastávky:
  // nezávislé od verzie dát (trip_id sa s novým feedom mení), odlišuje vozidlá tej istej linky
  // (iný odchod) aj smer (iná konečná). run_key = trip_key prvého spoja vozidla: pri „zostaň
  // sedieť“ (spoj pokračuje ako iná linka) je hlásenie stále v tom istom autobuse.
  let revLinks = null;
  function prevLink(D, trip) {
    if (!revLinks) {
      revLinks = new Map();
      for (const [pi, ti, pi2, ti2] of D.links || []) {
        const b = D.patterns[pi2]?.trips[ti2], a = D.patterns[pi]?.trips[ti];
        if (a && b) revLinks.set(b, { pi, trip: a });
      }
    }
    return revLinks.get(trip) || null;
  }
  function tripOf(D, leg) {
    const p = D.patterns[leg.pattern];
    if (!p) return null;
    return (leg.tid && p.trips.find((t) => t.id === leg.tid))
      || p.trips.find((t) => t.t[2 * leg.boardPos + 1] + leg.day * DAY === leg.dep) || null;
  }
  function keyOf(D, pi, trip, date) {
    const p = D.patterns[pi];
    return `${date}|${D.routes[p.r].s}|${D.stops[p.stops[0]].n}|${D.stops[p.stops.at(-1)].n}|${trip.t[1]}`;
  }
  // baseDate = dátum hľadania (YYYY-MM-DD); leg.day = -1/0/1 (nočné spoje cez polnoc)
  function identity(leg, baseDate) {
    const D = A.D();
    if (!D || !leg || leg.type !== 'ride') return null;
    const trip = tripOf(D, leg);
    if (!trip) return null;
    const p = D.patterns[leg.pattern];
    const date = addDays(baseDate, leg.day || 0);
    let head = { pi: leg.pattern, trip }, guard = 0;
    for (let x = prevLink(D, trip); x && guard < 8; x = prevLink(D, x.trip), guard++) head = x;
    return {
      city: CITY, mode: MODE,
      line: D.routes[p.r].s,
      direction: D.stops[p.stops.at(-1)].n,
      first: D.stops[p.stops[0]].n,
      trip_id: trip.id || null,
      service_date: date,
      planned_dep_s: trip.t[1],
      planned_end_s: trip.t[trip.t.length - 2],
      trip_key: keyOf(D, leg.pattern, trip, date),
      run_key: keyOf(D, head.pi, head.trip, date),
      vehicle_id: null, // feed DPMP neobsahuje vozidlá; doplní sa pri real-time dátach
      board: leg.from, dep: leg.dep, pattern: leg.pattern, trip,
    };
  }
  // je určenie spoja na zastávke jednoznačné? (iný spoj tej istej linky a smeru do ±10 min → nie)
  function unambiguousAtStop(id, stop) {
    const D = A.D(), p0 = D.patterns[id.pattern];
    const di = A.dateInfoFor(id.service_date);
    let n = 0;
    D.patterns.forEach((p) => {
      if (D.routes[p.r].s !== id.line || D.stops[p.stops.at(-1)].n !== id.direction) return;
      const k = p.stops.indexOf(stop);
      if (k < 0 || k === p.stops.length - 1) return;
      for (const t of p.trips) {
        if (t === id.trip || !A.serviceActive(t.sv, di.num, di.weekday)) continue;
        if (Math.abs(t.t[2 * k + 1] - (id.trip.t[2 * p0.stops.indexOf(stop) + 1])) <= 600) n++;
      }
    });
    return n === 0;
  }

  // ── server (Supabase alebo lokálny backend/local/server.mjs) ────────
  class KomError extends Error {}
  function httpApi(url, anonKey) {
    const SESS = `mhd-presov.komunita.sess.${url}`;
    let sess = null;
    try { sess = JSON.parse(localStorage.getItem(SESS) || 'null'); } catch {}
    const store = (s) => { sess = s; try { if (s) localStorage.setItem(SESS, JSON.stringify(s)); else localStorage.removeItem(SESS); } catch {} };
    async function req(path, body, tok) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 8000);
      try {
        const r = await fetch(url + path, {
          method: 'POST', signal: ctl.signal,
          headers: { 'content-type': 'application/json', ...(anonKey ? { apikey: anonKey } : {}), ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
          body: JSON.stringify(body || {}),
        });
        const j = await r.json().catch(() => null);
        return { ok: r.ok, status: r.status, j };
      } finally { clearTimeout(timer); }
    }
    async function token(force) {
      const now = Date.now() / 1000;
      if (!force && sess?.access_token && sess.expires_at - 60 > now) return sess.access_token;
      if (sess?.refresh_token) {
        const r = await req('/auth/v1/token?grant_type=refresh_token', { refresh_token: sess.refresh_token });
        if (r.ok && r.j?.access_token) { store(r.j); return r.j.access_token; }
      }
      // pseudonymný účet bez registrácie (Supabase anonymné prihlásenie)
      const r = await req('/auth/v1/signup', {});
      if (!r.ok || !r.j?.access_token) throw new KomError(r.j?.msg || r.j?.message || 'auth_failed');
      store(r.j);
      return r.j.access_token;
    }
    async function rpc(fn, body) {
      let r = await req(`/rest/v1/rpc/${fn}`, body, await token());
      if (r.status === 401) r = await req(`/rest/v1/rpc/${fn}`, body, await token(true));
      if (!r.ok) throw new KomError(r.j?.message || `http_${r.status}`);
      return r.j;
    }
    return {
      report: (p) => rpc('komunita_report', { p }),
      vote: (id, v, near) => rpc('komunita_vote', { p_event: id, p_vote: v, p_near: near }),
      retract: (id) => rpc('komunita_retract', { p_event: id }),
      events: (keys) => rpc('komunita_events', { p: { city: CITY, run_keys: keys } }),
      flag: (id) => rpc('komunita_flag', { p_event: id, p_reason: 'nepravda' }),
      mute: (id) => rpc('komunita_mute', { p_event: id }),
      config: () => rpc('komunita_config', {}),
      deleteMe: async () => { const r = await rpc('komunita_delete_me', {}); store(null); return r; },
    };
  }

  // ── lokálna simulácia (testovací režim): tie isté pravidlá ako SQL, viac cestujúcich ──
  function simApi() {
    let S = null;
    const load = () => { try { S = JSON.parse(localStorage.getItem(SIM_KEY) || 'null'); } catch {} if (!S) S = { off: 0, next: 1, ev: [], votes: {}, mutes: {}, flags: {}, users: {} }; };
    const persist = () => { try { localStorage.setItem(SIM_KEY, JSON.stringify(S)); } catch {} };
    load();
    const now = () => Date.now() + S.off * 1000;
    const R = RULES;
    const active = (e) => ['unconfirmed', 'confirmed', 'disputed'].includes(e.status) && e.expires_at > now();
    const status = (e) => (e.denials >= R.deny_remove ? 'removed'
      : e.denials >= 1 && e.last_denied_at >= e.last_confirmed_at ? 'disputed'
        : e.confirmations >= R.confirm_needed ? 'confirmed' : 'unconfirmed');
    const view = (e, uid) => ({
      id: e.id, kind: e.kind, status: e.status, trip_key: e.trip_key, run_key: e.run_key, line: e.line, direction: e.direction,
      planned_dep_s: e.planned_dep_s, service_date: e.service_date, reporters: e.confirmations + 1, confirmations: e.confirmations, denials: e.denials,
      age_s: Math.round((now() - e.created_at) / 1000), confirmed_age_s: Math.round((now() - e.last_confirmed_at) / 1000),
      expires_in_s: Math.max(0, Math.round((e.expires_at - now()) / 1000)), mine: e.author === uid,
      my_vote: S.votes[`${e.id}|${uid}`] ?? null,
      can_retract: e.author === uid && e.confirmations === 0 && now() - e.created_at <= R.retract_window_s * 1000 && active(e),
    });
    function vote(uid, id, v) {
      const e = S.ev.find((x) => x.id === id);
      if (!e || !active(e)) throw new KomError('not_active');
      if (e.author === uid) throw new KomError('own_event');
      if (S.votes[`${id}|${uid}`] != null) throw new KomError('already_voted');
      S.votes[`${id}|${uid}`] = v;
      if (v === 1) { e.confirmations++; e.last_confirmed_at = now(); e.expires_at = Math.min(now() + R.kinds[e.kind].ttl_s * 1000, e.trip_end); }
      else { e.denials++; e.last_denied_at = now(); }
      e.status = status(e);
      persist();
      return view(e, uid);
    }
    function as(uid) {
      return {
        async report(p) {
          if (!R.kinds[p.kind]) throw new KomError('bad_kind');
          const tEnd = skEpoch(p.service_date, p.planned_end_s) + R.trip_end_grace_s * 1000;
          if (tEnd <= now()) throw new KomError('trip_over');
          if (skEpoch(p.service_date, p.planned_dep_s) - R.report_before_start_s * 1000 > now()) throw new KomError('trip_not_started');
          const mine = S.ev.filter((e) => e.author === uid && now() - e.created_at < 3600e3);
          if (mine.length >= R.max_reports_per_hour || mine.some((e) => now() - e.created_at < R.min_report_interval_s * 1000)) throw new KomError('rate_limit');
          const ex = S.ev.find((e) => e.run_key === p.run_key && e.kind === p.kind && active(e));
          if (ex) {
            if (ex.author === uid || S.votes[`${ex.id}|${uid}`] != null) return { ...view(ex, uid), result: 'already' };
            return { ...vote(uid, ex.id, 1), result: 'confirmed_existing' };
          }
          const e = {
            id: S.next++, kind: p.kind, trip_key: p.trip_key, run_key: p.run_key, line: p.line, direction: p.direction,
            planned_dep_s: p.planned_dep_s, service_date: p.service_date, author: uid, created_at: now(), last_confirmed_at: now(),
            last_denied_at: 0, confirmations: 0, denials: 0, flags: 0, status: 'unconfirmed', trip_end: tEnd,
            expires_at: Math.min(now() + R.kinds[p.kind].ttl_s * 1000, tEnd),
          };
          S.ev.push(e);
          persist();
          return { ...view(e, uid), result: 'created' };
        },
        async vote(id, v) { return vote(uid, id, v); },
        async retract(id) {
          const e = S.ev.find((x) => x.id === id);
          if (!e || e.author !== uid) throw new KomError('not_found');
          if (!active(e)) throw new KomError('not_active');
          if (e.confirmations > 0) throw new KomError('cannot_retract');
          if (now() - e.created_at > R.retract_window_s * 1000) throw new KomError('retract_window');
          e.status = 'retracted';
          persist();
          return view(e, uid);
        },
        async events(keys) {
          const muted = S.mutes[uid] || [];
          return S.ev.filter((e) => keys.includes(e.run_key) && active(e) && !muted.includes(e.author)).map((e) => view(e, uid));
        },
        async flag(id) {
          const e = S.ev.find((x) => x.id === id);
          if (!e) throw new KomError('not_found');
          if (e.author === uid) throw new KomError('own_event');
          const k = `${id}|${uid}`;
          if (S.flags[k]) return { result: 'already' };
          S.flags[k] = 1;
          if (++e.flags >= R.flags_remove && active(e)) e.status = 'removed';
          persist();
          return { result: 'flagged' };
        },
        async mute(id) {
          const e = S.ev.find((x) => x.id === id);
          if (!e) throw new KomError('not_found');
          (S.mutes[uid] ||= []).push(e.author);
          persist();
          return { result: 'muted' };
        },
        async config() { return { kinds: R.kinds, retract_window_s: R.retract_window_s, poll_s: R.poll_s }; },
        async deleteMe() { S.ev = S.ev.filter((e) => e.author !== uid); persist(); return { result: 'deleted' }; },
      };
    }
    const api = as('ja');
    api.as = as;
    api.shift = (s) => { S.off += s; persist(); };
    api.reset = () => { localStorage.removeItem(SIM_KEY); load(); };
    api.state = () => S;
    return api;
  }

  let apiCache = null, apiFor = '';
  function api() {
    const m = mode(), u = backendUrl();
    if (m === 'none') return null;
    const key = `${m}|${u}`;
    if (apiFor !== key) { apiCache = m === 'sim' ? simApi() : httpApi(u, backendKey()); apiFor = key; serverCfg = null; }
    return apiCache;
  }
  let serverCfg = null;
  async function rules() {
    if (serverCfg) return serverCfg;
    try { serverCfg = await api().config(); } catch { serverCfg = null; }
    return serverCfg || RULES;
  }
  // druhy, ktoré server práve povoľuje (napr. kontrolu lístkov možno vypnúť bez aktualizácie appky)
  const allowedKinds = (r) => KINDS.filter((k) => !r?.kinds || r.kinds[k.id]);

  // ── stav pripojenia ─────────────────────────────────────────────────
  let offline = !navigator.onLine, lastErr = '';
  const online = () => !offline && navigator.onLine;
  window.addEventListener('online', () => { offline = false; render(); poll(true); });
  window.addEventListener('offline', () => { offline = true; render(); });
  const ERR = {
    rate_limit: 'Príliš veľa hlásení za krátky čas. Skús to o chvíľu.',
    blocked: 'Hlásenia máš dočasne zablokované pre podozrenie zo zneužívania.',
    own_event: 'Vlastné hlásenie nemôžeš potvrdiť ani zamietnuť.',
    already_voted: 'K tomuto hláseniu si už hlasoval.',
    account_too_new: 'Potvrdzovať sa dá o minútu po zapnutí hlásení.',
    trip_over: 'Tento spoj už podľa cestovného poriadku skončil.',
    trip_not_started: 'Tento spoj ešte nevyšiel.',
    not_active: 'Hlásenie už neplatí.',
    cannot_retract: 'Hlásenie už potvrdili iní cestujúci, zrušiť sa nedá.',
    retract_window: 'Na zrušenie je už neskoro.',
    bad_date: 'Dátum spoja nesedí s dneškom.',
  };
  const errText = (e) => ERR[e?.message] || (online() ? 'Komunitný server teraz neodpovedá. Vyhľadávanie a navigácia fungujú ďalej.' : 'Bez internetu sa hlásenia neposielajú.');
  async function call(fn) {
    if (!online()) throw new KomError('offline');
    try { const r = await fn(api()); lastErr = ''; return r; }
    catch (e) {
      if (!(e instanceof KomError) || /^http_5|auth_failed/.test(e.message)) offline = !navigator.onLine;
      if (e.name === 'AbortError' || e instanceof TypeError) lastErr = 'server';
      throw e instanceof KomError ? e : new KomError(e.name === 'AbortError' ? 'timeout' : 'network');
    }
  }

  // ── jazda: aktuálny kontext ─────────────────────────────────────────
  let demo = null; // ukážková jazda (testovací režim)
  function ctx() {
    if (demo) return demo;
    const t = A.trip();
    if (!t || !t.rides?.length || !t.searchDate) return null;
    const ride = t.rides[t.ri];
    const id = identity(ride, t.searchDate);
    if (!id) return null;
    const onBoard = t.phase === 'ride';
    const atStop = ['wait', 'toStop'].includes(t.phase);
    return { t, ride, id, onBoard, atStop, upcoming: t.rides.slice(t.ri).map((r) => identity(r, t.searchDate)).filter(Boolean) };
  }
  // poloha len v telefóne: je používateľ pri tomto spoji? (true/false, null = nevedno)
  function near(c) {
    if (c === demo) return true;
    const g = A.goodFix(c.t);
    if (!g) return null;
    if (c.onBoard) return A.routeProgress(c.ride.stops, g.la, g.lo).d < 300;
    const s = A.D().stops[c.ride.from];
    return A.haversine(g.la, g.lo, s.la, s.lo) < 250;
  }

  // ── načítanie hlásení počas jazdy ───────────────────────────────────
  let events = [], pollTimer = null, lastPoll = 0, polling = false, polls = 0;
  const alerted = new Set();
  try { JSON.parse(sessionStorage.getItem('mhd-presov.komunita.alerted') || '[]').forEach((x) => alerted.add(x)); } catch {}
  const visibleKinds = (list) => list.filter((e) => cfg.kinds[e.kind] !== false && kindOf(e.kind));
  // nová cesta → zahodiť hlásenia a upozornenie z predošlej (skôr než sa prvýkrát načíta)
  let lastTrip = null;
  function syncTrip() {
    const t = A.trip();
    if (t === lastTrip) return;
    lastTrip = t; events = []; shownAlert = null; lastPoll = 0; schedule();
  }
  async function poll(force) {
    syncTrip();
    const c = ctx();
    if (!cfg.on || mode() === 'none' || !c || polling) return;
    if (!force && Date.now() - lastPoll < ((await rules()).poll_s || 30) * 1000 * (document.hidden ? 2 : 1) - 500) return;
    if (!online()) { render(); return; }
    polling = true; lastPoll = Date.now(); polls++;
    try {
      const keys = [...new Set(c.upcoming.map((x) => x.run_key))].slice(0, 6);
      events = visibleKinds(await call((a) => a.events(keys)));
      alertNew(c);
    } catch {}
    polling = false;
    render();
  }
  function schedule() {
    clearInterval(pollTimer);
    pollTimer = null;
    if (cfg.on && mode() !== 'none' && (A.trip() || demo)) pollTimer = setInterval(() => poll(false), 5000);
  }

  // ── upozornenia ─────────────────────────────────────────────────────
  const N = ['', 'jedným cestujúcim', 'dvoma cestujúcimi', 'troma cestujúcimi', 'štyrmi cestujúcimi'];
  const byN = (n) => N[n] || `${n} cestujúcimi`;
  const ago = (s) => (s < 50 ? 'práve teraz' : s < 90 ? 'pred 1 minútou' : `pred ${Math.round(s / 60)} minútami`);
  const agoShort = (s) => (s < 50 ? 'teraz' : `pred ${Math.round(s / 60)} min`);
  const STATUS = { unconfirmed: 'nepotvrdené', confirmed: 'potvrdené', disputed: 'sporné' };
  function alertText(e) {
    const k = kindOf(e.kind);
    const who = e.status === 'unconfirmed' ? `Zatiaľ nepotvrdené (hlási 1 cestujúci, ${ago(e.age_s)}).`
      : e.status === 'disputed' ? `Sporné — niekto hlási, že už neplatí (${ago(e.confirmed_age_s)}).`
        : `Potvrdené ${byN(e.reporters)} ${ago(e.confirmed_age_s)}.`;
    return { title: `Linka ${e.line} – smer ${e.direction}`, body: `Cestujúci hlásia ${k.what}. ${who}${k.tip ? ` ${k.tip}` : ''}` };
  }
  // upozorniť len na hlásenie spoja, ktorým cestujem (alebo ktorý čakám a je jednoznačný)
  function relevant(c, e) {
    if (c === demo) return e.run_key === c.id.run_key;
    if (e.run_key === c.id.run_key) return c.onBoard || (c.atStop && unambiguousAtStop(c.id, c.ride.from));
    return false;
  }
  function alertNew(c) {
    for (const e of events) {
      if (alerted.has(e.id) || e.mine || !relevant(c, e)) continue;
      alerted.add(e.id);
      try { sessionStorage.setItem('mhd-presov.komunita.alerted', JSON.stringify([...alerted].slice(-200))); } catch {}
      const { title, body } = alertText(e);
      shownAlert = { id: e.id, title, body, ico: kindOf(e.kind).ico };
      if (cfg.vibrate) A.buzz([120, 80, 120]);
      if (cfg.sound) chime();
      if (document.hidden && cfg.lock) notify(e.id, `${kindOf(e.kind).ico} ${title}`, body);
      A.announce?.(`${title}. ${body}`);
    }
  }
  let shownAlert = null;
  async function notify(id, title, body) {
    const LN = window.Capacitor?.Plugins?.LocalNotifications;
    const t = A.trip();
    if (!LN || (t && !t.notifOk)) return;
    try {
      await LN.schedule({ notifications: [{ id: NOTIF_BASE + (id % 90), title, body, channelId: A.notifChannel, schedule: { at: new Date(Date.now() + 500), allowWhileIdle: true } }] });
    } catch {}
  }
  let audio = null;
  function unlockSound() {
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== 'running') audio.resume().catch(() => {}); } catch {}
  }
  function chime() {
    if (!audio) return;
    try {
      const t0 = audio.currentTime + 0.02;
      [0, 0.18].forEach((dt, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = i ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t0 + dt);
        g.gain.exponentialRampToValueAtTime(0.25, t0 + dt + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.16);
        o.connect(g).connect(audio.destination);
        o.start(t0 + dt); o.stop(t0 + dt + 0.18);
      });
    } catch {}
  }

  // ── UI ──────────────────────────────────────────────────────────────
  // vrstva pre dialógy komunity (nad navigáciou)
  const layer = document.createElement('div');
  layer.id = 'komLayer'; layer.className = 'kom-layer'; layer.hidden = true;
  document.body.appendChild(layer);
  let layerKind = '';
  function openLayer(kind, html, focusSel) {
    layer.innerHTML = html;
    layer.hidden = false;
    layerKind = kind;
    A.layerChanged();
    setTimeout(() => layer.querySelector(focusSel || 'button')?.focus({ preventScroll: true }), 30);
  }
  function closeLayer() {
    if (layer.hidden) return false;
    layer.hidden = true;
    layer.innerHTML = '';
    layerKind = '';
    A.layerChanged();
    return true;
  }
  layer.addEventListener('click', (e) => { if (e.target === layer) closeLayer(); });

  // tlačidlo „Nahlásiť“ (dosah palcom) a panel hlásení v navigácii
  const fab = document.createElement('button');
  fab.type = 'button'; fab.id = 'komFab'; fab.className = 'kom-fab'; fab.hidden = true;
  fab.innerHTML = '<span aria-hidden="true">📣</span> Nahlásiť';
  fab.addEventListener('click', () => { unlockSound(); openReport(); });
  let panel = null;
  function mountTrip() {
    const trip = $('trip');
    if (!trip) return;
    if (!fab.isConnected) trip.appendChild(fab);
    if (!panel || !panel.isConnected) {
      panel = document.createElement('div');
      panel.id = 'komTrip'; panel.className = 'kom-trip';
      $('tripLegs')?.after(panel);
      panel.addEventListener('click', onPanelClick);
    }
  }

  function eventHtml(e, c) {
    const k = kindOf(e.kind);
    const other = c && e.run_key === c.id.run_key && e.line !== c.id.line ? ` <span class="kom-note">(to isté vozidlo, linka ${esc(e.line)})</span>` : '';
    const mineNote = e.mine ? '<span class="kom-note">tvoje hlásenie</span>' : '';
    const voted = e.my_vote === 1 ? 'Potvrdil si' : e.my_vote === -1 ? 'Označil si „už neplatí“' : '';
    return `<div class="kom-ev kom-st-${e.status}" data-id="${e.id}">
      <div class="kom-ev-top"><span class="kom-ico" aria-hidden="true">${k.ico}</span><b>${esc(k.label)}</b>${other}
        <span class="kom-badge">${STATUS[e.status] || ''}</span></div>
      <div class="kom-ev-meta">${e.status === 'confirmed' ? `potvrdilo ${e.reporters} cestujúcich` : e.status === 'disputed' ? 'niekto hlási, že už neplatí' : 'hlási 1 cestujúci'} · ${agoShort(e.status === 'unconfirmed' ? e.age_s : e.confirmed_age_s)} ${mineNote}</div>
      <div class="kom-ev-act">${e.mine
        ? (e.can_retract ? '<button type="button" class="ghost" data-a="retract">↩ Zrušiť moje hlásenie</button>' : '')
        : voted ? `<span class="kom-note">${voted}</span>`
          : '<button type="button" class="kom-yes" data-a="yes">👍 Potvrdzujem</button><button type="button" class="ghost" data-a="no">👎 Už neplatí</button>'}
        ${e.mine ? '' : '<button type="button" class="kom-more" data-a="more" aria-label="Ďalšie možnosti">⋯</button>'}</div>
    </div>`;
  }
  function panelHtml(c) {
    if (!cfg.on) return '<button type="button" class="kom-intro" data-a="settings">📣 Komunitné hlásenia: cestujúci si hlásia kontrolu, meškanie či poruchu v konkrétnom spoji. <u>Zapnúť</u></button>';
    if (mode() === 'none') return '<p class="kom-off">📣 Komunitný server zatiaľ nie je spustený. <button type="button" class="link-btn" data-a="settings">Nastavenia</button></p>';
    if (!online()) return '<p class="kom-off">📵 Komunitné hlásenia sú bez internetu vypnuté. Navigácia funguje ďalej.</p>';
    const list = events.filter((e) => c && c.upcoming.some((x) => x.run_key === e.run_key));
    const alertBox = shownAlert && list.some((e) => e.id === shownAlert.id)
      ? `<div class="kom-alert" role="alert"><div class="kom-alert-ico" aria-hidden="true">${shownAlert.ico}</div><div><b>${esc(shownAlert.title)}</b><br>${esc(shownAlert.body)}</div><button type="button" class="trip-close" data-a="alertx" aria-label="Zavrieť upozornenie">✕</button></div>` : '';
    const groups = c ? c.upcoming.map((u, i) => {
      const ev = list.filter((e) => e.run_key === u.run_key);
      if (!ev.length) return '';
      const label = i === 0 ? (c.onBoard ? 'V tvojom spoji' : 'Spoj, na ktorý čakáš') : `Ďalší spoj: linka ${esc(u.line)}`;
      return `<div class="kom-grp"><div class="kom-grp-h">${label} · linka ${esc(u.line)} → ${esc(u.direction)}</div>${ev.map((e) => eventHtml(e, c)).join('')}</div>`;
    }).join('') : '';
    return `${alertBox}${groups || `<p class="kom-none">📣 Žiadne hlásenia k tvojim spojom${lastPoll ? '' : ' (načítavam…)'}.</p>`}`;
  }
  function render() {
    const c = ctx();
    const tripOpen = !!A.trip() && !$('trip')?.hidden;
    mountTrip();
    syncLink();
    fab.hidden = !available() || !tripOpen || !c;
    if (panel) {
      panel.hidden = !available() || !tripOpen;
      if (tripOpen && available()) panel.innerHTML = panelHtml(c);
    }
    if (demo && layerKind === 'demo') renderDemo();
  }

  async function onPanelClick(ev) {
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'settings') { openSettings(); return; }
    if (a === 'alertx') { shownAlert = null; render(); return; }
    const id = Number(b.closest('[data-id]')?.dataset.id);
    const e = events.find((x) => x.id === id);
    if (!e) return;
    if (a === 'more') { openMore(e); return; }
    b.disabled = true;
    try {
      const c = ctx();
      if (a === 'yes') replace(await call((x) => x.vote(id, 1, c ? near(c) : null)));
      else if (a === 'no') replace(await call((x) => x.vote(id, -1, c ? near(c) : null)));
      else if (a === 'retract') { await call((x) => x.retract(id)); events = events.filter((x) => x.id !== id); toast('Hlásenie zrušené.'); }
    } catch (err) { toast(errText(err), true); }
    render();
  }
  function replace(v) {
    if (!v) return;
    if (['removed', 'retracted', 'expired'].includes(v.status)) events = events.filter((x) => x.id !== v.id);
    else events = events.map((x) => (x.id === v.id ? { ...x, ...v } : x));
  }
  function openMore(e) {
    openLayer('more', `<div class="dlg-box kom-box" role="dialog" aria-modal="true" aria-label="Možnosti hlásenia">
      <h2>${kindOf(e.kind).ico} ${esc(kindOf(e.kind).label)}</h2>
      <p class="kom-note">Hlásenia neobsahujú text ani fotky – nahlásiť sa dá falošné alebo zavádzajúce hlásenie.</p>
      <button type="button" class="kom-wide" data-a="flag">🚩 Nahlásiť zneužitie (falošné hlásenie)</button>
      <button type="button" class="kom-wide" data-a="mute">🙈 Skryť hlásenia od tohto cestujúceho</button>
      <button type="button" class="ghost kom-wide" data-a="close">Zavrieť</button></div>`);
    layer.onclick = async (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      if (b.dataset.a === 'close') { closeLayer(); return; }
      try {
        if (b.dataset.a === 'flag') { await call((x) => x.flag(e.id)); toast('Ďakujeme, hlásenie preveríme.'); }
        if (b.dataset.a === 'mute') { await call((x) => x.mute(e.id)); events = events.filter((x) => x.id !== e.id); toast('Hlásenia od tohto cestujúceho už neuvidíš.'); }
      } catch (err) { toast(errText(err), true); }
      closeLayer(); render();
    };
  }

  // ── nahlásenie: 2 ťuknutia (Nahlásiť → dlaždica) ────────────────────
  async function openReport() {
    if (!cfg.on || cfg.consent < CONSENT_VER) { openConsent(true); return; }
    if (mode() === 'none') { openSettings(); return; }
    const c = ctx();
    if (!c) return;
    const r = await rules();
    const kinds = allowedKinds(r);
    const reason = !online() ? 'Bez internetu sa hlásenia neposielajú (neskôr by už neplatili).' : '';
    const n = near(c);
    const where = c.onBoard || c === demo ? 'v ktorom cestuješ' : 'na ktorý čakáš';
    openLayer('report', `<div class="dlg-box kom-box kom-sheet" role="dialog" aria-modal="true" aria-labelledby="komRepT">
      <h2 id="komRepT">📣 Nahlásiť v spoji</h2>
      <p class="kom-id"><b>Linka ${esc(c.id.line)}</b> → ${esc(c.id.direction)} · odchod z ${esc(c.id.first)} ${hhmm(c.id.planned_dep_s)} <span class="kom-note">(spoj, ${where})</span></p>
      ${reason ? `<p class="kom-warn">${reason}</p>` : n === false ? '<p class="kom-warn">Podľa polohy nie si pri tomto spoji – hlásenie sa neodošle.</p>' : ''}
      <div class="kom-tiles">${kinds.map((k) => {
        const off = !!reason || n === false || (!c.onBoard && c !== demo && !k.atStop);
        return `<button type="button" class="kom-tile" data-k="${k.id}" ${off ? 'disabled' : ''}><span aria-hidden="true">${k.ico}</span>${esc(k.label)}${!c.onBoard && c !== demo && !k.atStop ? '<small>až v spoji</small>' : ''}</button>`;
      }).join('')}</div>
      <p class="kom-note">Odošle sa len druh udalosti a spoj z cestovného poriadku. Bez mien, fotiek a textu. ${n === null ? 'Poloha nie je k dispozícii – hlásenie sa označí ako neoverené polohou.' : ''}</p>
      <button type="button" class="ghost kom-wide" data-a="close">Zrušiť</button></div>`, '.kom-tile:not([disabled])');
    layer.onclick = async (ev) => {
      if (ev.target === layer || ev.target.closest('[data-a="close"]')) { closeLayer(); return; }
      const b = ev.target.closest('.kom-tile');
      if (!b || b.disabled) return;
      layer.querySelectorAll('.kom-tile').forEach((x) => { x.disabled = true; });
      await send(c, b.dataset.k, n);
    };
  }
  async function send(c, kind, n) {
    const p = {
      city: c.id.city, mode: c.id.mode, kind, trip_key: c.id.trip_key, run_key: c.id.run_key, trip_id: c.id.trip_id,
      service_date: c.id.service_date, line: c.id.line, direction: c.id.direction,
      planned_dep_s: c.id.planned_dep_s, planned_end_s: c.id.planned_end_s, vehicle_id: c.id.vehicle_id, near: n,
    };
    try {
      const r = await call((a) => a.report(p));
      closeLayer();
      events = [...events.filter((x) => x.id !== r.id), r];
      alerted.add(r.id);
      A.buzz([40]);
      const k = kindOf(kind);
      if (r.result === 'already') toast(`${k.ico} Toto už máš nahlásené.`);
      else if (r.result === 'confirmed_existing') toast(`${k.ico} Ďakujeme – potvrdil si hlásenie iného cestujúceho.`);
      else undoToast(r, k);
      lastPoll = Date.now();
    } catch (err) {
      closeLayer();
      toast(errText(err), true);
    }
    render();
  }
  // rýchle zrušenie omylu
  let toastEl = null, toastTimer = null;
  function toast(msg, err = false, html = '') {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'kom-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.classList.toggle('err', err);
    toastEl.innerHTML = `<span>${esc(msg)}</span>${html}`;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, html ? 15000 : 4000);
  }
  function undoToast(r, k) {
    toast(`${k.ico} Nahlásené: ${k.label}.`, false, '<button type="button" class="kom-undo">↩ Zrušiť</button>');
    toastEl.querySelector('.kom-undo').onclick = async () => {
      try { await call((a) => a.retract(r.id)); events = events.filter((x) => x.id !== r.id); toast('Hlásenie zrušené.'); }
      catch (err) { toast(errText(err), true); }
      render();
    };
  }

  // ── súhlas a nastavenia ─────────────────────────────────────────────
  function openConsent(thenReport) {
    openLayer('consent', `<div class="dlg-box kom-box" role="dialog" aria-modal="true" aria-labelledby="komConT">
      <h2 id="komConT">📣 Komunitné hlásenia</h2>
      <p>Cestujúci si navzájom hlásia, čo sa deje v konkrétnom spoji: kontrolu lístkov, meškanie, preplnenie, poruchu, obmedzenie či nefunkčné kúrenie.</p>
      <ul class="kom-rules">
        <li>Hlás len to, čo práve vidíš v spoji, ktorým cestuješ alebo na ktorý čakáš.</li>
        <li>Zakázané sú falošné hlásenia a zneužívanie – môžu viesť k dočasnému zablokovaniu.</li>
        <li>Hlásenia sú bez mien, fotiek a textu. Hlásenie o kontrole neslúži na vyhýbanie sa plateniu – cestuj s platným lístkom.</li>
        <li>Na server ide len pseudonymné číslo (bez registrácie), druh udalosti a spoj. Poloha zostáva v telefóne.</li>
        <li>Hlásenia sú informatívne a nemusia byť pravdivé. Funkciu môžeš kedykoľvek vypnúť a účet zmazať.</li>
      </ul>
      <p><a href="${TERMS_URL}" target="_blank" rel="noopener">Podmienky a ochrana súkromia</a></p>
      <div class="dlg-actions"><button type="button" class="ghost" data-a="no">Nie, ďakujem</button><button type="button" class="primary" data-a="yes">Súhlasím a zapnúť</button></div></div>`, '[data-a="yes"]');
    layer.onclick = (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      if (b.dataset.a === 'yes') {
        cfg.on = true; cfg.consent = CONSENT_VER; save(); schedule(); poll(true);
        closeLayer();
        if (thenReport) openReport(); else render();
      } else closeLayer();
    };
  }
  function openSettings() {
    const m = mode();
    openLayer('settings', `<div class="dlg-box kom-box" role="dialog" aria-modal="true" aria-labelledby="komSetT">
      <div class="tkt-head"><h2 id="komSetT">📣 Komunitné hlásenia</h2><button type="button" class="trip-close" data-a="close" aria-label="Zavrieť">✕</button></div>
      <label class="plus-switch"><input type="checkbox" id="komOn" ${cfg.on ? 'checked' : ''}> Zapnúť komunitné hlásenia</label>
      <p class="kom-note">${m === 'none' ? 'Komunitný server zatiaľ nie je spustený – funkciu si môžeš vyskúšať v testovacom režime nižšie.' : m === 'sim' ? 'Testovací režim: hlásenia sa simulujú v tomto telefóne, nikam sa neposielajú.' : 'Server: pripojený.'}</p>
      <fieldset class="kom-fs"><legend>Upozorňovať na</legend>${KINDS.map((k) => `<label class="plus-switch"><input type="checkbox" data-kind="${k.id}" ${cfg.kinds[k.id] !== false ? 'checked' : ''}> ${k.ico} ${esc(k.label)}</label>`).join('')}</fieldset>
      <fieldset class="kom-fs"><legend>Spôsob upozornenia</legend>
        <label class="plus-switch"><input type="checkbox" id="komVib" ${cfg.vibrate ? 'checked' : ''}> Vibrácia</label>
        <label class="plus-switch"><input type="checkbox" id="komSnd" ${cfg.sound ? 'checked' : ''}> Zvuk</label>
        <label class="plus-switch"><input type="checkbox" id="komLock" ${cfg.lock ? 'checked' : ''}> Notifikácia pri zamknutom telefóne (počas navigácie)</label></fieldset>
      <fieldset class="kom-fs"><legend>Testovanie</legend>
        <label class="plus-switch"><input type="checkbox" id="komTest" ${cfg.test ? 'checked' : ''}> Testovací režim (simulácia ďalších cestujúcich)</label>
        ${cfg.test ? `<div class="kom-sim">
          <button type="button" class="ghost" data-a="demo">🚌 Ukážková jazda</button>
          <button type="button" class="ghost" data-a="simReport">👤 Iný cestujúci nahlási kontrolu</button>
          <button type="button" class="ghost" data-a="simYes">👤 Iný cestujúci potvrdí</button>
          <button type="button" class="ghost" data-a="simNo">👤 Iný cestujúci: už neplatí</button>
          <button type="button" class="ghost" data-a="simTime">⏩ Posunúť čas o 5 min</button>
          <button type="button" class="ghost" data-a="simReset">🗑 Vymazať simuláciu</button></div>
        <label class="kom-srv">Testovací server (prázdne = simulácia v telefóne)
          <input type="url" id="komSrv" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://…" value="${esc(storedBackend())}"></label>
        ${storedBackend() ? `<label class="kom-srv">Verejný kľúč servera (anon, nie tajný)
          <input type="text" id="komSrvKey" autocomplete="off" spellcheck="false" value="${esc(storedKey())}"></label>` : ''}` : ''}
      </fieldset>
      ${m === 'server' ? '<button type="button" class="ghost kom-wide" data-a="delete">Zmazať môj komunitný účet</button>' : ''}
      <p class="kom-note"><a href="${TERMS_URL}" target="_blank" rel="noopener">Podmienky a ochrana súkromia</a> · Hlásenia sú informatívne, overuj si ich na mieste.</p>
      <p id="komSetMsg" class="status" role="status"></p></div>`, '#komOn');
    layer.onchange = (ev) => {
      const el = ev.target;
      if (el.id === 'komOn') {
        if (el.checked && cfg.consent < CONSENT_VER) { el.checked = false; openConsent(false); return; }
        cfg.on = el.checked;
      }
      if (el.dataset.kind) cfg.kinds[el.dataset.kind] = el.checked;
      if (el.id === 'komVib') cfg.vibrate = el.checked;
      if (el.id === 'komSnd') { cfg.sound = el.checked; if (el.checked) { unlockSound(); chime(); } }
      if (el.id === 'komLock') cfg.lock = el.checked;
      if (el.id === 'komSrv') {
        const u = el.value.trim();
        if (u === storedBackend()) return;
        if (u && !/^https?:\/\/[^\s]+$/.test(u)) { layer.querySelector('#komSetMsg').textContent = 'Neplatná adresa servera.'; return; }
        try { if (u) localStorage.setItem(BACKEND_KEY, u); else localStorage.removeItem(BACKEND_KEY); } catch {}
        apiFor = ''; events = []; schedule(); setTimeout(openSettings); return;
      }
      if (el.id === 'komSrvKey') {
        try { localStorage.setItem(BACKEND_KEY + '.key', el.value.trim()); } catch {}
        apiFor = ''; return;
      }
      if (el.id === 'komTest') { cfg.test = el.checked; save(); apiFor = ''; openSettings(); schedule(); return; }
      save(); schedule(); render();
    };
    layer.onclick = async (ev) => {
      if (ev.target === layer) { closeLayer(); return; }
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const a = b.dataset.a, msg = layer.querySelector('#komSetMsg');
      if (a === 'close') { closeLayer(); return; }
      if (a === 'demo') { startDemo(); return; }
      if (a === 'delete') {
        try { await call((x) => x.deleteMe()); cfg.on = false; cfg.consent = 0; save(); msg.textContent = 'Komunitný účet je zmazaný.'; }
        catch (err) { msg.textContent = errText(err); }
        return;
      }
      if (a.startsWith('sim')) { msg.textContent = await simAction(a); poll(true); }
    };
  }

  // ── testovací režim: iní cestujúci a ukážková jazda ─────────────────
  let simN = 0;
  async function simAction(a) {
    const S = api();
    if (!S?.as) return 'Simulácia beží len v testovacom režime bez servera.';
    const c = ctx();
    if (a === 'simReset') { S.reset(); events = []; alerted.clear(); return 'Simulácia vymazaná.'; }
    if (a === 'simTime') { S.shift(300); return 'Čas simulácie posunutý o 5 min.'; }
    if (!c) return 'Najprv spusti navigáciu alebo ukážkovú jazdu.';
    const other = S.as(`cestujuci-${++simN}`);
    const target = events.filter((e) => e.run_key === c.id.run_key).at(-1);
    try {
      if (a === 'simReport') {
        await other.report({ ...c.id, kind: 'kontrola', near: true, trip: undefined });
        return 'Iný cestujúci nahlásil kontrolu v tvojom spoji.';
      }
      if (!target) return 'V tvojom spoji zatiaľ nie je žiadne hlásenie.';
      await other.vote(target.id, a === 'simYes' ? 1 : -1);
      return a === 'simYes' ? 'Iný cestujúci hlásenie potvrdil.' : 'Iný cestujúci označil hlásenie „už neplatí“.';
    } catch (err) { return errText(err); }
  }
  // spoj, ktorý práve jazdí (pre ukážku bez GPS)
  function demoTrip() {
    const D = A.D(), now = A.nowInSk(), date = now.date, secs = A.nowSecsSk();
    const di = A.dateInfoFor(date);
    let best = null;
    D.patterns.forEach((p, pi) => {
      if (p.stops.length < 8) return;
      for (const t of p.trips) {
        if (!A.serviceActive(t.sv, di.num, di.weekday)) continue;
        const dep = t.t[1], end = t.t[t.t.length - 2];
        if (dep <= secs && end > secs + 300) { const sc = Math.abs(secs - (dep + end) / 2); if (!best || sc < best.sc) best = { pi, t, sc }; }
      }
    });
    if (!best) return null;
    const p = D.patterns[best.pi], b = 0, a = p.stops.length - 1;
    const leg = { type: 'ride', route: p.r, pattern: best.pi, day: 0, boardPos: b, alightPos: a, from: p.stops[b], to: p.stops[a], dep: best.t.t[1], arr: best.t.t[2 * a], stops: p.stops, tid: best.t.id };
    const id = identity(leg, date);
    return id && { demo: true, ride: leg, id, onBoard: true, atStop: false, upcoming: [id] };
  }
  function startDemo() {
    const d = demoTrip();
    if (!d) { toast('Teraz podľa cestovného poriadku nejazdí žiadny spoj.', true); return; }
    demo = d;
    renderDemo(true);
    schedule();
    poll(true);
  }
  function renderDemo(open) {
    const c = demo;
    const html = `<div class="dlg-box kom-box kom-demo" role="dialog" aria-modal="true" aria-labelledby="komDemoT">
      <div class="tkt-head"><h2 id="komDemoT">🚌 Ukážková jazda</h2><button type="button" class="trip-close" data-a="enddemo" aria-label="Ukončiť ukážku">✕</button></div>
      <p class="kom-id"><b>Linka ${esc(c.id.line)}</b> → ${esc(c.id.direction)} · ${esc(c.id.first)} ${hhmm(c.id.planned_dep_s)} → ${hhmm(c.id.planned_end_s)}<br><span class="kom-note">Simulácia: sedíš v tomto spoji (testovací režim).</span></p>
      <div class="kom-trip" id="komDemoPanel">${panelHtml(c)}</div>
      <div class="kom-sim">
        <button type="button" class="ghost" data-a="simReport">👤 Iný cestujúci nahlási kontrolu</button>
        <button type="button" class="ghost" data-a="simYes">👤 Iný potvrdí</button>
        <button type="button" class="ghost" data-a="simNo">👤 Iný: už neplatí</button>
        <button type="button" class="ghost" data-a="simTime">⏩ +5 min</button></div>
      <p id="komSetMsg" class="status" role="status"></p>
      <button type="button" class="kom-fab kom-fab-demo" data-a="report"><span aria-hidden="true">📣</span> Nahlásiť</button></div>`;
    if (open || layerKind !== 'demo') {
      openLayer('demo', html, '[data-a="report"]');
      layer.onclick = async (ev) => {
        const b = ev.target.closest('[data-a]');
        if (!b) return;
        const a = b.dataset.a;
        if (a === 'enddemo') { demo = null; closeLayer(); schedule(); render(); return; }
        if (a === 'report') { unlockSound(); await openReport(); return; }
        if (a.startsWith('sim')) { const m = await simAction(a); await poll(true); const el = layer.querySelector('#komSetMsg'); if (el) el.textContent = m; return; }
        await onPanelClick(ev);
      };
    } else {
      const p = layer.querySelector('#komDemoPanel');
      if (p) p.innerHTML = panelHtml(c);
    }
  }
  // po nahlásení v ukážke sa vrstva vráti do ukážky
  const _close = closeLayer;
  closeLayer = function () { const r = _close(); if (demo && r && layerKind === '') setTimeout(() => { if (demo && layer.hidden) renderDemo(true); }, 0); return r; };

  // ── výsledky vyhľadávania: hlásenia pri konkrétnom spoji ────────────
  let lastResults = null;
  async function results(journeys, baseDate) {
    lastResults = { journeys, baseDate };
    if (!cfg.on || mode() === 'none' || !online() || !journeys?.length) return;
    const ids = [];
    journeys.forEach((j, ji) => j.legs.forEach((l, li) => { if (l.type === 'ride') { const id = identity(l, baseDate); if (id) ids.push({ ji, li, id }); } }));
    const keys = [...new Set(ids.map((x) => x.id.run_key))].slice(0, (await rules()).max_keys || 20);
    if (!keys.length) return;
    let list = [];
    try { list = visibleKinds(await call((a) => a.events(keys))); } catch { return; }
    for (const { ji, li, id } of ids) {
      const ev = list.filter((e) => e.run_key === id.run_key);
      const div = document.querySelector(`#results .leg[data-kj="${ji}"][data-kl="${li}"]`);
      if (!div || !ev.length) continue;
      div.querySelector('.kom-chips')?.remove();
      const box = document.createElement('div');
      box.className = 'kom-chips';
      box.innerHTML = ev.map((e) => `<span class="kom-chip kom-st-${e.status}">${kindOf(e.kind).ico} ${esc(kindOf(e.kind).label)} · ${STATUS[e.status]}${e.status === 'confirmed' ? ` ${e.reporters}×` : ''} · ${agoShort(e.status === 'unconfirmed' ? e.age_s : e.confirmed_age_s)}</span>`).join('');
      div.lastElementChild.appendChild(box);
    }
  }

  // ── napojenie na appku ──────────────────────────────────────────────
  setInterval(() => {
    syncTrip();
    if (A.trip() || demo) poll(false);
  }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(true); });

  const api0 = {
    tripRender: () => { syncTrip(); render(); },
    tripEnd: () => { events = []; shownAlert = null; schedule(); render(); },
    results,
    openSettings,
    isOpen: () => !layer.hidden,
    closeTop: () => (demo && layerKind === 'demo' ? (demo = null, _close(), schedule(), render(), true) : closeLayer()),
    // len testy/ladenie
    _debug: { identity, ctx, near, poll, api, events: () => events, polls: () => polls, cfg: () => cfg, unambiguousAtStop, simAction, startDemo, skEpoch, lastResults: () => lastResults, shown: () => shownAlert, alerted: () => [...alerted] },
  };
  syncLink();
  // testy a ladenie: len v testovacom režime
  if (cfg.test) window.__komunita = api0;
  return api0;
}
