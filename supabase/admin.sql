-- CapEdu Valley: админы игры. Запускать ПОСЛЕ leaderboard.sql и accounts.sql.
-- Supabase → SQL Editor → New query → вставить всё → Run. Повторный запуск ничего не ломает.
--
-- Кто админ, решает только владелец проекта Supabase — прямо в базе, из игры это не поменять:
--   update public.players set admin = true where nick_key = public.nick_key('Ник');
-- Снять права:
--   update public.players set admin = false where nick_key = public.nick_key('Ник');
-- Список админов:
--   select nick, ts from public.players where admin;
--
-- Что может админ (кнопка «Админ-панель» в окне аккаунта):
--   игроки — бан и разбан (с причиной), мут на время (ник пропадает из таблиц, рекорды не принимаются),
--            убрать рекорды, новый пароль, сменить ник, удалить аккаунт;
--   мир    — общие часы мира (время у всех игроков одно и идёт одинаково, пока админ их не выключит;
--            при них у всех один календарь: день мира, сезон, праздники и погода дня одинаковые),
--            сезон у всех игроков (держится, пока админ не вернёт сезоны по календарю),
--            погода у всех (команду получают все, кто сейчас в игре или зайдёт в ближайшие 30 минут).
-- С другими админами ничего сделать нельзя. Каждое действие записывается в журнал admin_log — его видят все админы.

alter table public.players add column if not exists admin boolean not null default false;

alter table public.players add column if not exists banned boolean not null default false;

alter table public.players add column if not exists ban_reason text;

alter table public.players add column if not exists muted_until timestamptz;

alter table public.players add column if not exists mute_reason text;

create table if not exists public.admin_log (id bigserial primary key, ts timestamptz not null default now(), admin_id uuid, admin_nick text, target_nick text, act text not null);

alter table public.admin_log enable row level security;

create or replace view public.scores_public as select s.id, p.nick, s.score, s.dir from public.scores s join public.players p on p.id = s.id where not p.banned and (p.muted_until is null or p.muted_until < now()) order by s.score desc limit 30;

create or replace view public.hack_public as select h.id, p.nick, h.score, h.week from public.hack h join public.players p on p.id = h.id where not p.banned and (p.muted_until is null or p.muted_until < now()) order by h.score desc limit 60;

create or replace view public.ghosts_public as select g.id, p.nick, g.levels from public.ghosts g join public.players p on p.id = g.id where not p.banned and (p.muted_until is null or p.muted_until < now()) order by g.ts desc limit 60;

create or replace function public.login(p_nick text, p_pass text)
returns json language plpgsql
security definer set search_path = public, extensions as $$
declare
  p players;
  token text;
begin
  select * into p from players where nick_key = public.nick_key(p_nick) for update;
  if p.id is null then
    return json_build_object('err', 'wrong');
  end if;
  if p.locked_until is not null and p.locked_until > now() then
    return json_build_object('err', 'locked');
  end if;
  if p.pass <> crypt(coalesce(p_pass, ''), p.pass) then
    update players set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '5 minutes' else null end where id = p.id;
    return json_build_object('err', 'wrong');
  end if;
  if p.banned then
    return json_build_object('err', 'banned', 'reason', p.ban_reason);
  end if;
  token := encode(extensions.gen_random_bytes(32), 'hex');
  update players set secret = public.session_hash(token), fails = 0, locked_until = null where id = p.id;
  return json_build_object('ok', true, 'id', p.id, 'secret', token, 'nick', p.nick, 'save', p.save, 'admin', p.admin);
end
$$;

create or replace function public.submit_score(p_id uuid, p_secret text, p_nick text, p_score integer, p_dir text)
returns void language plpgsql
security definer set search_path = public as $$
declare
  n text;
begin
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret) and not banned and (muted_until is null or muted_until < now());
  if n is null or p_score is null or p_score < 0 or p_score > 10000000 then
    return;
  end if;
  insert into scores as s (id, secret, nick, score, dir) values (p_id, public.session_hash(p_secret), n, p_score, left(coalesce(p_dir, ''), 24)) on conflict (id) do update set secret = excluded.secret, nick = excluded.nick, dir = case when excluded.score >= s.score then excluded.dir else s.dir end, score = greatest(s.score, excluded.score), ts = now();
end
$$;

create or replace function public.submit_hack(p_id uuid, p_secret text, p_nick text, p_score integer, p_week text)
returns void language plpgsql
security definer set search_path = public as $$
declare
  n text;
begin
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret) and not banned and (muted_until is null or muted_until < now());
  if n is null or p_score is null or p_score < 0 or p_score > 1000000 or coalesce(p_week, '') !~ '^\d{4}-W\d{2}$' then
    return;
  end if;
  insert into hack as h (id, secret, nick, score, week) values (p_id, public.session_hash(p_secret), n, p_score, p_week) on conflict (id) do update set secret = excluded.secret, nick = excluded.nick, score = case when h.week = excluded.week then greatest(h.score, excluded.score) else excluded.score end, week = excluded.week, ts = now();
end
$$;

create or replace function public.submit_ghost(p_id uuid, p_secret text, p_nick text, p_levels jsonb)
returns void language plpgsql
security definer set search_path = public as $$
declare
  n text;
begin
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret) and not banned and (muted_until is null or muted_until < now());
  if n is null or p_levels is null or jsonb_typeof(p_levels) <> 'object' or pg_column_size(p_levels) > 16000 then
    return;
  end if;
  insert into ghosts as g (id, secret, nick, levels) values (p_id, public.session_hash(p_secret), n, p_levels) on conflict (id) do update set secret = excluded.secret, nick = excluded.nick, levels = excluded.levels, ts = now();
end
$$;

create or replace function public.my_status(p_id uuid, p_secret text)
returns json language plpgsql stable
security definer set search_path = public as $$
declare
  p players;
begin
  select * into p from players where id = p_id;
  if p.id is null then
    return json_build_object('err', 'wrong');
  end if;
  if p.banned then
    return json_build_object('err', 'banned', 'reason', p.ban_reason);
  end if;
  if p.secret is distinct from public.session_hash(p_secret) then
    return json_build_object('err', 'wrong');
  end if;
  return json_build_object('ok', true, 'admin', p.admin, 'muted_until', case when p.muted_until > now() then p.muted_until end, 'mute_reason', p.mute_reason);
end
$$;

create table if not exists public.world (id integer primary key default 1 check (id = 1), weather text, weather_hours integer, weather_id bigint, weather_ts timestamptz, time_min integer, time_id bigint, time_ts timestamptz);

alter table public.world add column if not exists clock_on boolean not null default false;

alter table public.world add column if not exists clock_min integer;

alter table public.world add column if not exists clock_ts timestamptz;

alter table public.world add column if not exists clock_id bigint;

alter table public.world add column if not exists season text;

alter table public.world add column if not exists clock_day integer not null default 0;

insert into public.world (id) values (1) on conflict (id) do nothing;

alter table public.world enable row level security;

drop view if exists public.world_public;

create view public.world_public as select case when weather_ts > now() - interval '30 minutes' then weather end as weather, weather_hours, case when weather_ts > now() - interval '30 minutes' then weather_id end as weather_id, (extract(epoch from weather_ts) * 1000)::bigint as weather_ms, clock_on, clock_min, (extract(epoch from clock_ts) * 1000)::bigint as clock_ms, clock_id, clock_day, season, (extract(epoch from now()) * 1000)::bigint as now_ms from public.world where id = 1;

revoke all on public.world_public from public, anon, authenticated;
grant select on public.world_public to anon, authenticated;

create or replace function public.admin_world(p_id uuid, p_secret text, p_kind text, p_val text, p_hours integer default 3)
returns json language plpgsql
security definer set search_path = public as $$
declare
  me players;
  cid bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  m integer;
begin
  select * into me from players where id = p_id and secret = public.session_hash(p_secret) and admin and not banned;
  if me.id is null then
    return json_build_object('err', 'denied');
  end if;
  if p_kind = 'weather' then
    if coalesce(p_val, '') not in ('clear', 'rain', 'storm', 'rainbow') or coalesce(p_hours, 0) < 1 or p_hours > 20 then return json_build_object('err', 'bad_act');
    end if;
    update world set weather = p_val, weather_hours = p_hours, weather_id = cid, weather_ts = now() where id = 1;
  elsif p_kind = 'time' then
    m := case when coalesce(p_val, '') ~ '^\d{1,4}$' then p_val::integer else -1 end;
    if m < 420 or m > 1430 then
      return json_build_object('err', 'bad_time');
    end if;
    update world set clock_day = case when clock_on and clock_ts is not null and clock_min is not null then clock_day + floor((clock_min - 420 + extract(epoch from now() - clock_ts) * 2) / 1140)::integer else clock_day end, clock_on = true, clock_min = m, clock_ts = now(), clock_id = cid where id = 1;
  elsif p_kind = 'clock' then
    if p_val <> 'off' then return json_build_object('err', 'bad_act');
    end if;
    update world set clock_on = false, clock_id = cid where id = 1;
  elsif p_kind = 'season' then
    if coalesce(p_val, '') not in ('spring', 'summer', 'autumn', 'winter', 'auto') then return json_build_object('err', 'bad_act');
    end if;
    update world set season = nullif(p_val, 'auto') where id = 1;
  else
    return json_build_object('err', 'bad_act');
  end if;
  insert into admin_log (admin_id, admin_nick, target_nick, act) values (me.id, me.nick, null, 'world ' || p_kind || ' ' || p_val || case when p_kind = 'weather' then ' ' || p_hours else '' end);
  return json_build_object('ok', true);
end
$$;

create or replace function public.is_admin(p_id uuid, p_secret text)
returns boolean language sql stable
security definer set search_path = public as $$
  select exists (select 1 from players where id = p_id and secret = public.session_hash(p_secret) and admin and not banned)
$$;

create or replace function public.admin_me(p_id uuid, p_secret text)
returns boolean language sql stable
security definer set search_path = public as $$
  select public.is_admin(p_id, p_secret)
$$;

create or replace function public.admin_players(p_id uuid, p_secret text, p_q text default '')
returns json language plpgsql stable
security definer set search_path = public as $$
declare
  k text := public.nick_key(p_q);
  r json;
begin
  if not public.is_admin(p_id, p_secret) then
    return json_build_object('err', 'denied');
  end if;
  select coalesce(json_agg(x), '[]'::json) into r from (select p.id, p.nick, p.admin, p.banned, p.ban_reason, case when p.muted_until > now() then p.muted_until end as muted_until, p.mute_reason, p.ts, p.save_ts, s.score, h.score as hack, h.week, (g.id is not null) as ghost from players p left join scores s on s.id = p.id left join hack h on h.id = p.id left join ghosts g on g.id = p.id where k = '' or p.nick_key like '%' || k || '%' order by coalesce(s.score, -1) desc, p.ts desc limit 100) x;
  return json_build_object('ok', true, 'rows', r);
end
$$;

drop function if exists public.admin_action(uuid, text, uuid, text, text);

create or replace function public.admin_action(p_id uuid, p_secret text, p_target uuid, p_act text, p_arg text default null, p_reason text default null)
returns json language plpgsql
security definer set search_path = public, extensions as $$
declare
  me players;
  t players;
  n text;
  k text;
  nmin integer;
  why text := nullif(left(trim(coalesce(p_reason, '')), 120), '');
begin
  select * into me from players where id = p_id and secret = public.session_hash(p_secret) and admin and not banned;
  if me.id is null then
    return json_build_object('err', 'denied');
  end if;
  select * into t from players where id = p_target;
  if t.id is null then
    return json_build_object('err', 'not_found');
  end if;
  if t.admin then
    return json_build_object('err', 'protected');
  end if;
  if p_act = 'clear' then
    delete from scores where id = t.id;
    delete from hack where id = t.id;
    delete from ghosts where id = t.id;
  elsif p_act = 'ban' then
    update players set banned = true, ban_reason = why, secret = public.session_hash(encode(gen_random_bytes(24), 'hex')) where id = t.id;
  elsif p_act = 'unban' then
    update players set banned = false, ban_reason = null, fails = 0, locked_until = null where id = t.id;
  elsif p_act = 'mute' then
    nmin := case when coalesce(p_arg, '') ~ '^\d{1,5}$' then p_arg::integer else 0 end;
    if nmin < 1 or nmin > 43200 then
      return json_build_object('err', 'bad_time');
    end if;
    update players set muted_until = now() + make_interval(mins => nmin), mute_reason = why where id = t.id;
  elsif p_act = 'unmute' then
    update players set muted_until = null, mute_reason = null where id = t.id;
  elsif p_act = 'pass' then
    if length(coalesce(p_arg, '')) < 4 or length(p_arg) > 64 then return json_build_object('err', 'bad_pass');
    end if;
    update players set pass = crypt(p_arg, gen_salt('bf', 8)), secret = public.session_hash(encode(gen_random_bytes(24), 'hex')), fails = 0, locked_until = null where id = t.id;
  elsif p_act = 'nick' then
    n := regexp_replace(trim(coalesce(p_arg, '')), '\s+', ' ', 'g');
    k := public.nick_key(n);
    if not public.nick_ok(n) then
      return json_build_object('err', 'bad_nick');
    end if;
    if exists (select 1 from players where nick_key = k and id <> t.id) then
      return json_build_object('err', 'taken');
    end if;
    update players set nick = n, nick_key = k where id = t.id;
    update scores set nick = n where id = t.id;
    update hack set nick = n where id = t.id;
    update ghosts set nick = n where id = t.id;
  elsif p_act = 'delete' then
    delete from scores where id = t.id;
    delete from hack where id = t.id;
    delete from ghosts where id = t.id;
    delete from players where id = t.id;
  else
    return json_build_object('err', 'bad_act');
  end if;
  insert into admin_log (admin_id, admin_nick, target_nick, act) values (me.id, me.nick, t.nick, p_act || case when p_act = 'nick' then ' → ' || n when p_act = 'mute' then ' ' || nmin else '' end || case when why is not null and p_act in ('ban', 'mute') then ' · ' || why else '' end);
  return json_build_object('ok', true);
exception when unique_violation then
  return json_build_object('err', 'taken');
end
$$;

create or replace function public.admin_journal(p_id uuid, p_secret text)
returns json language plpgsql stable
security definer set search_path = public as $$
declare
  r json;
begin
  if not public.is_admin(p_id, p_secret) then
    return json_build_object('err', 'denied');
  end if;
  select coalesce(json_agg(x), '[]'::json) into r from (select ts, admin_nick, target_nick, act from admin_log order by id desc limit 50) x;
  return json_build_object('ok', true, 'rows', r);
end
$$;

revoke all on function public.is_admin(uuid, text) from public;

revoke all on function public.admin_me(uuid, text) from public;

revoke all on function public.admin_players(uuid, text, text) from public;

revoke all on function public.admin_action(uuid, text, uuid, text, text, text) from public;

revoke all on function public.admin_journal(uuid, text) from public;

revoke all on function public.my_status(uuid, text) from public;

revoke all on function public.admin_world(uuid, text, text, text, integer) from public;

grant execute on function public.my_status(uuid, text) to anon, authenticated;

grant execute on function public.admin_world(uuid, text, text, text, integer) to anon, authenticated;

grant execute on function public.submit_score(uuid, text, text, integer, text) to anon, authenticated;

grant execute on function public.submit_hack(uuid, text, text, integer, text) to anon, authenticated;

grant execute on function public.submit_ghost(uuid, text, text, jsonb) to anon, authenticated;

grant execute on function public.admin_me(uuid, text) to anon, authenticated;

grant execute on function public.admin_players(uuid, text, text) to anon, authenticated;

grant execute on function public.admin_action(uuid, text, uuid, text, text, text) to anon, authenticated;

grant execute on function public.admin_journal(uuid, text) to anon, authenticated;

grant execute on function public.login(text, text) to anon, authenticated;
