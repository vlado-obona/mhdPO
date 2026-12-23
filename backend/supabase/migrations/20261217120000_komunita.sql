-- Komunitné hlásenia (Odkiaľ Kam) – schéma, bezpečnosť (RLS), serverové funkcie, expirácia.
--
-- Celá rozhodujúca logika je tu na serveri: aplikácia volá iba RPC funkcie public.komunita_*
-- (SECURITY DEFINER) a do tabuliek nemá priamy prístup (RLS zapnuté bez politík, práva odobraté).
-- Používateľ = pseudonymný účet Supabase Auth (anonymné prihlásenie, rola „authenticated“);
-- server neukladá mená, e-maily, GPS súradnice ani históriu pohybu.
--
-- Pravidlá (prednastavené v komunita.config 'pravidla', meniteľné bez nasadenia appky):
--   prvé hlásenie = nepotvrdené (oranžové); druhý nezávislý používateľ ho potvrdí (červené);
--   každé ďalšie potvrdenie obnoví platnosť; 1 zamietnutie = sporné; 2 zamietnutia = odstránené;
--   kontrola lístkov bez potvrdenia zanikne po 5 min; po konci jazdy (plán + rezerva) zanikne všetko;
--   autor nemôže potvrdiť vlastné hlásenie, každý hlasuje o udalosti najviac raz.

create schema if not exists komunita;
revoke all on schema komunita from public;

-- ── konfigurácia ─────────────────────────────────────────────────────
create table komunita.config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

insert into komunita.config (key, value) values ('pravidla', $json$
{
  "kinds": {
    "kontrola":   { "ttl_s": 300 },
    "meskanie":   { "ttl_s": 900 },
    "plny":       { "ttl_s": 900 },
    "porucha":    { "ttl_s": 1800 },
    "obmedzenie": { "ttl_s": 3600 },
    "klima":      { "ttl_s": 1800 }
  },
  "cities": { "presov": { "tz": "Europe/Bratislava", "modes": ["bus", "trolejbus"] } },
  "confirm_needed": 1,
  "deny_remove": 2,
  "trip_end_grace_s": 1800,
  "report_before_start_s": 7200,
  "retract_window_s": 120,
  "max_reports_per_hour": 6,
  "min_report_interval_s": 30,
  "max_votes_per_hour": 40,
  "vote_min_account_age_s": 60,
  "flags_remove": 3,
  "trust_start": 50,
  "trust_confirmed_bonus": 2,
  "trust_removed_penalty": 10,
  "trust_flag_penalty": 20,
  "block_trust": 20,
  "block_hours": 24,
  "block_reset_trust": 35,
  "shadow_trust": 35,
  "suspicious_removed_24h": 3,
  "retention_hours": 48,
  "user_retention_days": 180,
  "poll_s": 30,
  "max_keys": 20
}
$json$::jsonb);

-- ── pseudonymní používatelia ─────────────────────────────────────────
create table komunita.users (
  id uuid primary key,                       -- auth.uid() anonymného účtu
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  trust int not null,                        -- interná dôveryhodnosť 0–100 (nezobrazuje sa)
  blocked_until timestamptz,                 -- dočasné blokovanie zneužívania
  reports_total int not null default 0,
  reports_confirmed int not null default 0,
  reports_removed int not null default 0,
  flags_received int not null default 0,
  last_report_at timestamptz
);

-- ── udalosti (hlásenia ku konkrétnej jazde) ──────────────────────────
create table komunita.events (
  id bigint generated always as identity primary key,
  city text not null,
  mode text not null,
  kind text not null,
  trip_key text not null,      -- dátum|linka|prvá zastávka|konečná|odchod (nezávislé od verzie dát)
  run_key text not null,       -- trip_key prvého spoja vozidla („zostaň sedieť“ = to isté vozidlo)
  trip_id text,                -- GTFS trip_id (len pomocný údaj, mení sa s feedom)
  service_date date not null,
  line text not null,
  direction text not null,
  planned_dep_s int not null,  -- odchod z prvej zastávky v sekundách od polnoci dňa prevádzky
  planned_end_s int not null,
  vehicle_id text,
  trip_end timestamptz not null,
  author uuid not null references komunita.users (id) on delete cascade,
  author_near boolean,         -- miestne overenie polohy v telefóne (true/false/neznáme), súradnice sa neposielajú
  created_at timestamptz not null default now(),
  last_confirmed_at timestamptz not null default now(),
  last_denied_at timestamptz,
  confirmations int not null default 0,    -- nezávislí potvrdzovatelia (bez autora)
  denials int not null default 0,
  flags int not null default 0,
  status text not null default 'unconfirmed'
    check (status in ('unconfirmed', 'confirmed', 'disputed', 'removed', 'expired', 'retracted')),
  shadow boolean not null default false,   -- autor s nízkou dôverou: vidno až po potvrdení iným
  expires_at timestamptz not null,
  closed_at timestamptz,
  check (char_length(trip_key) <= 160 and char_length(run_key) <= 160 and char_length(line) <= 16
         and char_length(direction) <= 80 and char_length(coalesce(trip_id, '')) <= 80
         and char_length(coalesce(vehicle_id, '')) <= 32)
);
create unique index events_one_active on komunita.events (city, run_key, kind)
  where status in ('unconfirmed', 'confirmed', 'disputed');
create index events_active_run on komunita.events (city, run_key)
  where status in ('unconfirmed', 'confirmed', 'disputed');
create index events_expiry on komunita.events (expires_at)
  where status in ('unconfirmed', 'confirmed', 'disputed');
create index events_author on komunita.events (author, created_at);
create index events_closed on komunita.events (closed_at);

-- ── potvrdenia a zamietnutia ─────────────────────────────────────────
create table komunita.votes (
  event_id bigint not null references komunita.events (id) on delete cascade,
  user_id uuid not null references komunita.users (id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  near boolean,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index votes_user on komunita.votes (user_id, created_at);

-- ── nahlasovanie zneužitia a skrytie autora ──────────────────────────
create table komunita.abuse_reports (
  event_id bigint not null references komunita.events (id) on delete cascade,
  reporter uuid not null references komunita.users (id) on delete cascade,
  reason text not null check (reason in ('nepravda', 'spam', 'ine')),
  created_at timestamptz not null default now(),
  primary key (event_id, reporter)
);
create table komunita.mutes (
  user_id uuid not null references komunita.users (id) on delete cascade,
  muted uuid not null references komunita.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, muted)
);

-- ── RLS: žiadny priamy prístup z aplikácie ───────────────────────────
alter table komunita.config enable row level security;
alter table komunita.users enable row level security;
alter table komunita.events enable row level security;
alter table komunita.votes enable row level security;
alter table komunita.abuse_reports enable row level security;
alter table komunita.mutes enable row level security;
revoke all on all tables in schema komunita from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on schema komunita from anon, authenticated';
    execute 'revoke all on all tables in schema komunita from anon, authenticated';
    execute 'revoke all on all sequences in schema komunita from anon, authenticated';
  end if;
end $$;

-- ── pomocné funkcie (nie sú dostupné z aplikácie) ────────────────────
create or replace function komunita.cfg() returns jsonb
language sql stable set search_path = komunita, pg_temp
as $$ select value from komunita.config where key = 'pravidla' $$;

create or replace function komunita.ci(c jsonb, k text) returns int
language sql immutable as $$ select (c ->> k)::int $$;

-- aktuálny používateľ; pri prvom volaní založí pseudonymný záznam. write = zápisová akcia
-- (blokovaný používateľ môže hlásenia len čítať).
create or replace function komunita.me(write boolean) returns uuid
language plpgsql set search_path = komunita, pg_temp
as $$
declare
  uid uuid := auth.uid();
  u komunita.users;
begin
  if uid is null then raise exception 'auth_required' using errcode = '28000'; end if;
  insert into komunita.users (id, trust) values (uid, komunita.ci(komunita.cfg(), 'trust_start'))
    on conflict (id) do update set last_seen_at = now()
    returning * into u;
  if write and u.blocked_until is not null and u.blocked_until > now() then
    raise exception 'blocked' using errcode = 'P0001';
  end if;
  return uid;
end $$;

create or replace function komunita.ttl(c jsonb, k text) returns int
language sql immutable as $$ select (c -> 'kinds' -> k ->> 'ttl_s')::int $$;

-- zmena dôveryhodnosti autora; pri poklese pod hranicu dočasné blokovanie
create or replace function komunita.adjust_trust(uid uuid, delta int) returns void
language plpgsql set search_path = komunita, pg_temp
as $$
declare c jsonb := komunita.cfg(); t int;
begin
  update komunita.users set trust = greatest(0, least(100, trust + delta)) where id = uid returning trust into t;
  if t is not null and t < komunita.ci(c, 'block_trust') then
    update komunita.users
      set blocked_until = now() + make_interval(hours => komunita.ci(c, 'block_hours')),
          trust = komunita.ci(c, 'block_reset_trust')
      where id = uid;
  end if;
end $$;

-- podozrivé správanie: viac odstránených hlásení za 24 h → dočasné blokovanie
create or replace function komunita.check_suspicious(uid uuid) returns void
language plpgsql set search_path = komunita, pg_temp
as $$
declare c jsonb := komunita.cfg(); n int;
begin
  select count(*) into n from komunita.events
    where author = uid and status = 'removed' and closed_at > now() - interval '24 hours';
  if n >= komunita.ci(c, 'suspicious_removed_24h') then
    update komunita.users set blocked_until = now() + make_interval(hours => komunita.ci(c, 'block_hours'))
      where id = uid and (blocked_until is null or blocked_until < now());
  end if;
end $$;

-- stav podľa počtov (volá sa po každom hlase)
create or replace function komunita.status_of(e komunita.events, c jsonb) returns text
language sql immutable as $$
  select case
    when e.denials >= komunita.ci(c, 'deny_remove') then 'removed'
    when e.denials >= 1 and e.last_denied_at >= e.last_confirmed_at then 'disputed'
    when e.confirmations >= komunita.ci(c, 'confirm_needed') then 'confirmed'
    else 'unconfirmed' end
$$;

-- pohľad na udalosť pre konkrétneho používateľa (bez identity autora)
create or replace function komunita.event_json(e komunita.events, uid uuid) returns jsonb
language sql stable set search_path = komunita, pg_temp
as $$
  select jsonb_build_object(
    'id', e.id, 'kind', e.kind, 'status', e.status, 'city', e.city, 'mode', e.mode,
    'trip_key', e.trip_key, 'run_key', e.run_key, 'line', e.line, 'direction', e.direction,
    'planned_dep_s', e.planned_dep_s, 'service_date', e.service_date,
    'reporters', e.confirmations + 1, 'confirmations', e.confirmations, 'denials', e.denials,
    'age_s', extract(epoch from now() - e.created_at)::int,
    'confirmed_age_s', extract(epoch from now() - e.last_confirmed_at)::int,
    'expires_in_s', greatest(0, extract(epoch from e.expires_at - now())::int),
    'mine', e.author = uid,
    'my_vote', (select v.vote from komunita.votes v where v.event_id = e.id and v.user_id = uid),
    'can_retract', e.author = uid and e.confirmations = 0
      and now() - e.created_at <= make_interval(secs => komunita.ci(komunita.cfg(), 'retract_window_s'))
      and e.status in ('unconfirmed', 'confirmed', 'disputed')
  )
$$;

-- hlas (potvrdenie +1 / zamietnutie -1); jadro pravidiel
create or replace function komunita.vote_internal(uid uuid, p_event bigint, p_vote int, p_near boolean) returns jsonb
language plpgsql set search_path = komunita, pg_temp
as $$
declare
  c jsonb := komunita.cfg();
  e komunita.events;
  u komunita.users;
  n int;
  was_confirmed boolean;
begin
  if p_vote not in (-1, 1) then raise exception 'bad_vote'; end if;
  select * into e from komunita.events where id = p_event for update;
  if not found or e.status not in ('unconfirmed', 'confirmed', 'disputed') or e.expires_at <= now() then
    raise exception 'not_active';
  end if;
  if e.author = uid then raise exception 'own_event'; end if;
  if exists (select 1 from komunita.votes where event_id = p_event and user_id = uid) then
    raise exception 'already_voted';
  end if;
  select * into u from komunita.users where id = uid;
  if now() - u.created_at < make_interval(secs => komunita.ci(c, 'vote_min_account_age_s')) then
    raise exception 'account_too_new';
  end if;
  select count(*) into n from komunita.votes where user_id = uid and created_at > now() - interval '1 hour';
  if n >= komunita.ci(c, 'max_votes_per_hour') then raise exception 'rate_limit'; end if;

  insert into komunita.votes (event_id, user_id, vote, near) values (p_event, uid, p_vote, p_near);
  was_confirmed := e.confirmations > 0;
  if p_vote = 1 then
    e.confirmations := e.confirmations + 1;
    e.last_confirmed_at := now();
    e.expires_at := least(now() + make_interval(secs => komunita.ttl(c, e.kind)), e.trip_end);
    e.shadow := false;
  else
    e.denials := e.denials + 1;
    e.last_denied_at := now();
  end if;
  e.status := komunita.status_of(e, c);
  if e.status = 'removed' then e.closed_at := now(); end if;
  update komunita.events set confirmations = e.confirmations, denials = e.denials,
      last_confirmed_at = e.last_confirmed_at, last_denied_at = e.last_denied_at,
      expires_at = e.expires_at, shadow = e.shadow, status = e.status, closed_at = e.closed_at
    where id = e.id;

  if p_vote = 1 and not was_confirmed then
    update komunita.users set reports_confirmed = reports_confirmed + 1 where id = e.author;
    perform komunita.adjust_trust(e.author, komunita.ci(c, 'trust_confirmed_bonus'));
  end if;
  if e.status = 'removed' then
    update komunita.users set reports_removed = reports_removed + 1 where id = e.author;
    perform komunita.adjust_trust(e.author, -komunita.ci(c, 'trust_removed_penalty'));
    perform komunita.check_suspicious(e.author);
  end if;
  return komunita.event_json(e, uid);
end $$;

-- ── RPC pre aplikáciu ────────────────────────────────────────────────
-- p: {city, mode, kind, trip_key, run_key, trip_id?, service_date 'YYYY-MM-DD', line, direction,
--     planned_dep_s, planned_end_s, vehicle_id?, near?}
create or replace function public.komunita_report(p jsonb) returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare
  c jsonb := komunita.cfg();
  uid uuid := komunita.me(true);
  v_city text := p ->> 'city';
  v_mode text := coalesce(p ->> 'mode', 'bus');
  v_kind text := p ->> 'kind';
  tz text;
  sd date;
  dep_s int;
  end_s int;
  t_start timestamptz;
  t_end timestamptz;
  n int;
  e komunita.events;
  last_at timestamptz;
begin
  if v_kind is null or not (c -> 'kinds' ? v_kind) then raise exception 'bad_kind'; end if;
  if v_city is null or not (c -> 'cities' ? v_city) then raise exception 'bad_city'; end if;
  if not (c -> 'cities' -> v_city -> 'modes') ? v_mode then raise exception 'bad_mode'; end if;
  tz := c -> 'cities' -> v_city ->> 'tz';
  begin
    sd := (p ->> 'service_date')::date;
    dep_s := (p ->> 'planned_dep_s')::int;
    end_s := (p ->> 'planned_end_s')::int;
  exception when others then raise exception 'bad_trip';
  end;
  if sd is null or dep_s is null or end_s is null or dep_s < 0 or end_s < dep_s or end_s > 36 * 3600
     or end_s - dep_s > 4 * 3600 then raise exception 'bad_trip'; end if;
  if coalesce(p ->> 'trip_key', '') = '' or coalesce(p ->> 'run_key', '') = '' or coalesce(p ->> 'line', '') = ''
     or coalesce(p ->> 'direction', '') = '' then raise exception 'bad_trip'; end if;
  if (p ->> 'trip_key') ~ '[[:cntrl:]]' or (p ->> 'run_key') ~ '[[:cntrl:]]' or (p ->> 'line') ~ '[[:cntrl:]]'
     or (p ->> 'direction') ~ '[[:cntrl:]]' then raise exception 'bad_trip'; end if;
  -- dátum prevádzky: dnes alebo včera (nočné spoje po polnoci), iné dni nie
  if sd not in ((now() at time zone tz)::date, (now() at time zone tz)::date - 1) then raise exception 'bad_date'; end if;
  t_start := (sd::timestamp + make_interval(secs => dep_s)) at time zone tz;
  t_end := (sd::timestamp + make_interval(secs => end_s)) at time zone tz
           + make_interval(secs => komunita.ci(c, 'trip_end_grace_s'));
  if t_end <= now() then raise exception 'trip_over'; end if;
  if t_start - make_interval(secs => komunita.ci(c, 'report_before_start_s')) > now() then
    raise exception 'trip_not_started';
  end if;

  -- obmedzenie frekvencie
  select count(*), max(created_at) into n, last_at from komunita.events
    where author = uid and created_at > now() - interval '1 hour';
  if n >= komunita.ci(c, 'max_reports_per_hour')
     or (last_at is not null and now() - last_at < make_interval(secs => komunita.ci(c, 'min_report_interval_s'))) then
    raise exception 'rate_limit';
  end if;

  -- staré aktívne záznamy tej istej jazdy a druhu → vypršané (čistenie môže meškať)
  update komunita.events set status = 'expired', closed_at = now()
    where city = v_city and run_key = p ->> 'run_key' and kind = v_kind
      and status in ('unconfirmed', 'confirmed', 'disputed') and expires_at <= now();

  -- to isté vozidlo a druh už nahlásil niekto iný → toto hlásenie je potvrdenie
  select * into e from komunita.events
    where city = v_city and run_key = p ->> 'run_key' and kind = v_kind
      and status in ('unconfirmed', 'confirmed', 'disputed')
    for update;
  if found then
    if e.author = uid or exists (select 1 from komunita.votes where event_id = e.id and user_id = uid) then
      return komunita.event_json(e, uid) || jsonb_build_object('result', 'already');
    end if;
    return komunita.vote_internal(uid, e.id, 1, (p ->> 'near')::boolean) || jsonb_build_object('result', 'confirmed_existing');
  end if;

  insert into komunita.events (city, mode, kind, trip_key, run_key, trip_id, service_date, line, direction,
      planned_dep_s, planned_end_s, vehicle_id, trip_end, author, author_near, expires_at, shadow)
    values (v_city, v_mode, v_kind, p ->> 'trip_key', p ->> 'run_key', nullif(p ->> 'trip_id', ''), sd,
      p ->> 'line', p ->> 'direction', dep_s, end_s, nullif(p ->> 'vehicle_id', ''), t_end, uid,
      (p ->> 'near')::boolean, least(now() + make_interval(secs => komunita.ttl(c, v_kind)), t_end),
      (select trust < komunita.ci(c, 'shadow_trust') from komunita.users where id = uid))
    returning * into e;
  update komunita.users set reports_total = reports_total + 1, last_report_at = now() where id = uid;
  return komunita.event_json(e, uid) || jsonb_build_object('result', 'created');
end $$;

create or replace function public.komunita_vote(p_event bigint, p_vote int, p_near boolean default null) returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$ begin return komunita.vote_internal(komunita.me(true), p_event, p_vote, p_near); end $$;

-- rýchle zrušenie omylom odoslaného hlásenia (len autor, kým ho nikto nepotvrdil)
create or replace function public.komunita_retract(p_event bigint) returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare uid uuid := komunita.me(false); e komunita.events; c jsonb := komunita.cfg();
begin
  select * into e from komunita.events where id = p_event for update;
  if not found or e.author <> uid then raise exception 'not_found'; end if;
  if e.status not in ('unconfirmed', 'confirmed', 'disputed') then raise exception 'not_active'; end if;
  if e.confirmations > 0 then raise exception 'cannot_retract'; end if;
  if now() - e.created_at > make_interval(secs => komunita.ci(c, 'retract_window_s')) then
    raise exception 'retract_window';
  end if;
  update komunita.events set status = 'retracted', closed_at = now() where id = p_event returning * into e;
  update komunita.users set reports_total = greatest(0, reports_total - 1) where id = uid;
  return komunita.event_json(e, uid);
end $$;

-- aktívne hlásenia k jazdám (run_key); p: {city, run_keys: [...]}
create or replace function public.komunita_events(p jsonb) returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare
  c jsonb := komunita.cfg();
  uid uuid := komunita.me(false);
  keys text[];
  res jsonb;
begin
  select array_agg(x) into keys from (
    select jsonb_array_elements_text(coalesce(p -> 'run_keys', '[]'::jsonb)) x limit komunita.ci(c, 'max_keys')) s;
  if keys is null then return '[]'::jsonb; end if;
  update komunita.events set status = 'expired', closed_at = now()
    where city = p ->> 'city' and run_key = any (keys)
      and status in ('unconfirmed', 'confirmed', 'disputed') and expires_at <= now();
  select coalesce(jsonb_agg(komunita.event_json(e, uid) order by e.created_at), '[]'::jsonb) into res
    from komunita.events e
    join komunita.users a on a.id = e.author
    where e.city = p ->> 'city' and e.run_key = any (keys)
      and e.status in ('unconfirmed', 'confirmed', 'disputed') and e.expires_at > now()
      and (not e.shadow or e.author = uid)
      and (a.blocked_until is null or a.blocked_until < now() or e.author = uid)
      and not exists (select 1 from komunita.mutes m where m.user_id = uid and m.muted = e.author);
  return res;
end $$;

-- nahlásenie zneužitia (falošné hlásenie); pri viacerých nahláseniach sa udalosť odstráni
create or replace function public.komunita_flag(p_event bigint, p_reason text default 'nepravda') returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare uid uuid := komunita.me(true); e komunita.events; c jsonb := komunita.cfg();
begin
  select * into e from komunita.events where id = p_event for update;
  if not found then raise exception 'not_found'; end if;
  if e.author = uid then raise exception 'own_event'; end if;
  insert into komunita.abuse_reports (event_id, reporter, reason) values (p_event, uid, p_reason)
    on conflict do nothing;
  if not found then return jsonb_build_object('result', 'already'); end if;
  update komunita.events set flags = flags + 1 where id = p_event returning * into e;
  update komunita.users set flags_received = flags_received + 1 where id = e.author;
  if e.flags >= komunita.ci(c, 'flags_remove') and e.status in ('unconfirmed', 'confirmed', 'disputed') then
    update komunita.events set status = 'removed', closed_at = now() where id = p_event;
    update komunita.users set reports_removed = reports_removed + 1 where id = e.author;
    perform komunita.adjust_trust(e.author, -komunita.ci(c, 'trust_flag_penalty'));
    perform komunita.check_suspicious(e.author);
  end if;
  return jsonb_build_object('result', 'flagged');
end $$;

-- skryť všetky hlásenia autora tejto udalosti (pre mňa)
create or replace function public.komunita_mute(p_event bigint) returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare uid uuid := komunita.me(false); a uuid;
begin
  select author into a from komunita.events where id = p_event;
  if a is null then raise exception 'not_found'; end if;
  if a = uid then raise exception 'own_event'; end if;
  insert into komunita.mutes (user_id, muted) values (uid, a) on conflict do nothing;
  return jsonb_build_object('result', 'muted');
end $$;

-- zmazanie môjho komunitného účtu (Apple 5.1.1(v)): pseudonymný záznam, moje hlásenia, hlasy,
-- nahlásenia aj skrytia; anonymný účet Supabase Auth sa zmaže v komunita.expire() (bez prihlásenia)
create or replace function public.komunita_delete_me() returns jsonb
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth_required' using errcode = '28000'; end if;
  delete from komunita.users where id = uid;
  if to_regclass('auth.users') is not null then
    execute 'delete from auth.users where id = $1 and coalesce(is_anonymous, false)' using uid;
  end if;
  return jsonb_build_object('result', 'deleted');
end $$;

-- verejná časť nastavení pre aplikáciu (bez interných hraníc dôveryhodnosti)
create or replace function public.komunita_config() returns jsonb
language sql security definer set search_path = komunita, pg_temp
as $$
  select jsonb_build_object('kinds', c -> 'kinds', 'retract_window_s', c -> 'retract_window_s',
    'poll_s', c -> 'poll_s', 'max_keys', c -> 'max_keys', 'cities', c -> 'cities')
  from (select komunita.cfg() c) s
$$;

-- ── expirácia a mazanie (pg_cron každú minútu; čítanie navyše vypršané filtruje samo) ──
create or replace function komunita.expire() returns int
language plpgsql security definer set search_path = komunita, pg_temp
as $$
declare c jsonb := komunita.cfg(); n int;
begin
  update komunita.events set status = 'expired', closed_at = now()
    where status in ('unconfirmed', 'confirmed', 'disputed') and expires_at <= now();
  get diagnostics n = row_count;
  delete from komunita.events
    where closed_at < now() - make_interval(hours => komunita.ci(c, 'retention_hours'));
  delete from komunita.users u
    where u.last_seen_at < now() - make_interval(days => komunita.ci(c, 'user_retention_days'))
      and (u.blocked_until is null or u.blocked_until < now())
      and not exists (select 1 from komunita.events e where e.author = u.id);
  return n;
end $$;

-- ── práva ────────────────────────────────────────────────────────────
revoke all on all functions in schema komunita from public;
revoke all on function public.komunita_report(jsonb), public.komunita_vote(bigint, int, boolean),
  public.komunita_retract(bigint), public.komunita_events(jsonb), public.komunita_flag(bigint, text),
  public.komunita_mute(bigint), public.komunita_config(), public.komunita_delete_me() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.komunita_report(jsonb), public.komunita_vote(bigint, int, boolean),
      public.komunita_retract(bigint), public.komunita_events(jsonb), public.komunita_flag(bigint, text),
      public.komunita_mute(bigint), public.komunita_config(), public.komunita_delete_me() from anon';
    execute 'grant execute on function public.komunita_report(jsonb), public.komunita_vote(bigint, int, boolean),
      public.komunita_retract(bigint), public.komunita_events(jsonb), public.komunita_flag(bigint, text),
      public.komunita_mute(bigint), public.komunita_config(), public.komunita_delete_me() to authenticated';
  end if;
end $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('komunita-expire', '* * * * *', 'select komunita.expire()');
  end if;
end $$;
