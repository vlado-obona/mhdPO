#!/usr/bin/env node
// Lokálna náhrada Supabase pre vývoj a testy komunitných hlásení (NIE na produkciu).
//
// Implementuje len to, čo používa aplikácia:
//   POST /auth/v1/signup                         anonymné prihlásenie → {access_token, refresh_token, user}
//   POST /auth/v1/token?grant_type=refresh_token obnovenie tokenu
//   POST /rest/v1/rpc/<funkcia>                  volanie public.komunita_* ako rola „authenticated“
//                                                s request.jwt.claims (rovnako ako PostgREST)
// Databáza: PostgreSQL s backend/local/shim.sql a migráciou backend/supabase/migrations/*.sql.
//
//   PGDATABASE=komunita_test PORT=8787 node backend/local/server.mjs
//
// Tokeny sú podpísané náhodným kľúčom vytvoreným pri štarte (len v pamäti). Žiadne tajné údaje
// sa neukladajú do repozitára.
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';

const PORT = Number(process.env.PORT || 8787);
const SECRET = crypto.randomBytes(32);
const pool = new pg.Pool({ database: process.env.PGDATABASE || 'komunita_test', max: 8 });

// povolené RPC a ich parametre (poradie, typ)
const RPC = {
  komunita_report: [['p', 'jsonb']],
  komunita_vote: [['p_event', 'bigint'], ['p_vote', 'int'], ['p_near', 'boolean']],
  komunita_retract: [['p_event', 'bigint']],
  komunita_events: [['p', 'jsonb']],
  komunita_flag: [['p_event', 'bigint'], ['p_reason', 'text']],
  komunita_mute: [['p_event', 'bigint']],
  komunita_config: [],
  komunita_delete_me: [],
};

const b64 = (b) => Buffer.from(b).toString('base64url');
function sign(payload) {
  const body = b64(JSON.stringify(payload));
  return `${body}.${b64(crypto.createHmac('sha256', SECRET).update(body).digest())}`;
}
function verify(tok) {
  const [body, sig] = String(tok || '').split('.');
  if (!body || !sig) return null;
  const exp = b64(crypto.createHmac('sha256', SECRET).update(body).digest());
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  const p = JSON.parse(Buffer.from(body, 'base64url').toString());
  return p.exp > Date.now() / 1000 ? p : null;
}
function session(uid) {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: sign({ sub: uid, role: 'authenticated', is_anonymous: true, exp: now + 3600, typ: 'access' }),
    refresh_token: sign({ sub: uid, exp: now + 30 * 86400, typ: 'refresh' }),
    token_type: 'bearer', expires_in: 3600, expires_at: now + 3600,
    user: { id: uid, is_anonymous: true, role: 'authenticated' },
  };
}

function send(res, code, obj) {
  res.writeHead(code, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
    'access-control-allow-methods': 'POST, GET, OPTIONS',
  });
  res.end(obj === undefined ? '' : JSON.stringify(obj));
}
const readBody = (req) => new Promise((ok, bad) => {
  let s = '';
  req.on('data', (c) => { s += c; if (s.length > 64 * 1024) { bad(new Error('too_large')); req.destroy(); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { bad(new Error('bad_json')); } });
});

async function rpc(fn, args, claims) {
  const spec = RPC[fn];
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('set local role authenticated');
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const vals = [], parts = [];
    for (const [name, type] of spec) {
      if (!(name in args)) continue;
      vals.push(type === 'jsonb' ? JSON.stringify(args[name]) : args[name]);
      parts.push(`${name} => $${vals.length}::${type}`);
    }
    const r = await c.query(`select public.${fn}(${parts.join(', ')}) as r`, vals);
    await c.query('commit');
    return r.rows[0].r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204);
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });
    if (req.method !== 'POST') return send(res, 405, { message: 'method_not_allowed' });
    if (url.pathname === '/auth/v1/signup') {
      await readBody(req);
      const r = await pool.query('insert into auth.users (is_anonymous) values (true) returning id');
      return send(res, 200, session(r.rows[0].id));
    }
    if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'refresh_token') {
      const b = await readBody(req);
      const p = verify(b.refresh_token);
      if (!p || p.typ !== 'refresh') return send(res, 401, { message: 'invalid_refresh_token' });
      return send(res, 200, session(p.sub));
    }
    const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (m) {
      if (!RPC[m[1]]) return send(res, 404, { message: 'not_found' });
      const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const p = verify(tok);
      if (!p || p.typ !== 'access') return send(res, 401, { code: '28000', message: 'auth_required' });
      const args = await readBody(req);
      const out = await rpc(m[1], args, { sub: p.sub, role: 'authenticated', is_anonymous: true });
      return send(res, 200, out);
    }
    return send(res, 404, { message: 'not_found' });
  } catch (e) {
    // chyby z funkcií (raise exception 'rate_limit' …) ako v PostgREST
    return send(res, e.code === '42501' ? 403 : 400, { code: e.code || 'error', message: e.message });
  }
});

server.listen(PORT, () => console.log(`komunita lokálny backend: http://127.0.0.1:${PORT} (db ${pool.options.database})`));
