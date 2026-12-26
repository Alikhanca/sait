-- CapEdu Valley: аккаунты игроков (уникальный ник + пароль, прогресс на сервере).
-- Запускать ПОСЛЕ leaderboard.sql. Supabase → SQL Editor → New query → вставить всё → Run.
-- Ник уникален без учёта регистра и похожих латинских/кириллических букв (a/а, o/о, e/е …).
-- Пароль хранится только хэшем bcrypt. После 5 неверных паролей вход закрывается на 5 минут.
-- Таблицы лидеров показывают только игроков с аккаунтом, ник берётся из аккаунта.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.players (id uuid primary key, nick text not null, nick_key text not null unique, pass text not null, secret text not null, save jsonb, save_ts timestamptz, fails integer not null default 0, locked_until timestamptz, ts timestamptz not null default now());

alter table public.players enable row level security;

-- Preserve old tokens during upgrade. Never hash an already migrated row twice.
update public.players set secret = public.session_hash(secret)
where secret !~ '^sha256:[0-9a-f]{64}$';
update public.scores set secret = public.session_hash(secret)
where secret !~ '^sha256:[0-9a-f]{64}$';
update public.hack set secret = public.session_hash(secret)
where secret !~ '^sha256:[0-9a-f]{64}$';
update public.ghosts set secret = public.session_hash(secret)
where secret !~ '^sha256:[0-9a-f]{64}$';

create or replace function public.nick_key(p text)
returns text language sql immutable set search_path = public as $$
  select translate(lower(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g')), 'аеорсхувкмнтіёһ', 'aeopcxybkmhtieh')
$$;

create or replace function public.nick_ok(p text)
returns boolean language sql immutable set search_path = public as $$
  select p ~ '^[A-Za-z0-9А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі _.-]{2,14}$' and p !~ '^[ _.-]|[ _.-]$' and public.nick_key(p) !~ ('^(' || public.nick_key('ментор|mentor|капитан|аким|игрок') || ')') and public.nick_key(p) <> public.nick_key('ты')
$$;

create or replace function public.register(p_nick text, p_pass text, p_old_id uuid default null, p_old_secret text default null)
returns json language plpgsql
security definer set search_path = public, extensions as $$
declare
  n text := regexp_replace(trim(coalesce(p_nick, '')), '\s+', ' ', 'g');
  k text := public.nick_key(p_nick);
  new_id uuid := gen_random_uuid();
  sec text := encode(gen_random_bytes(24), 'hex');
begin
  if not public.nick_ok(n) then
    return json_build_object('err', 'bad_nick');
  end if;
  if length(coalesce(p_pass, '')) < 4 or length(p_pass) > 64 then
    return json_build_object('err', 'bad_pass');
  end if;
  if exists (select 1 from players where nick_key = k) then
    return json_build_object('err', 'taken');
  end if;
  if p_old_id is not null and length(coalesce(p_old_secret, '')) >= 16 and not exists (select 1 from players where id = p_old_id) and (exists (select 1 from scores where id = p_old_id and secret = public.session_hash(p_old_secret)) or exists (select 1 from hack where id = p_old_id and secret = public.session_hash(p_old_secret)) or exists (select 1 from ghosts where id = p_old_id and secret = public.session_hash(p_old_secret))) then
    new_id := p_old_id;
  end if;
  insert into players (id, nick, nick_key, pass, secret) values (new_id, n, k, crypt(p_pass, gen_salt('bf', 8)), public.session_hash(sec));
  update scores set secret = public.session_hash(sec), nick = n where id = new_id;
  update hack set secret = public.session_hash(sec), nick = n where id = new_id;
  update ghosts set secret = public.session_hash(sec), nick = n where id = new_id;
  return json_build_object('ok', true, 'id', new_id, 'secret', sec, 'nick', n);
exception when unique_violation then
  return json_build_object('err', 'taken');
end
$$;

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
  token := encode(extensions.gen_random_bytes(32), 'hex');
  update players set secret = public.session_hash(token), fails = 0, locked_until = null where id = p.id;
  return json_build_object('ok', true, 'id', p.id, 'secret', token, 'nick', p.nick, 'save', p.save);
end
$$;

create or replace function public.save_progress(p_id uuid, p_secret text, p_save jsonb)
returns boolean language plpgsql
security definer set search_path = public as $$
begin
  if p_save is null or jsonb_typeof(p_save) <> 'object' or pg_column_size(p_save) > 300000 then
    return false;
  end if;
  update players set save = p_save, save_ts = now() where id = p_id and secret = public.session_hash(p_secret);
  return found;
end
$$;

create or replace function public.load_progress(p_id uuid, p_secret text)
returns json language plpgsql
security definer set search_path = public as $$
declare
  p players;
begin
  select * into p from players where id = p_id and secret = public.session_hash(p_secret);
  if p.id is null then
    return json_build_object('err', 'wrong');
  end if;
  return json_build_object('ok', true, 'nick', p.nick, 'save', p.save);
end
$$;

create or replace function public.submit_score(p_id uuid, p_secret text, p_nick text, p_score integer, p_dir text)
returns void language plpgsql
security definer set search_path = public as $$
declare
  n text;
begin
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret);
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
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret);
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
  select nick into n from players where id = p_id and secret = public.session_hash(p_secret);
  if n is null or p_levels is null or jsonb_typeof(p_levels) <> 'object' or pg_column_size(p_levels) > 16000 then
    return;
  end if;
  insert into ghosts as g (id, secret, nick, levels) values (p_id, public.session_hash(p_secret), n, p_levels) on conflict (id) do update set secret = excluded.secret, nick = excluded.nick, levels = excluded.levels, ts = now();
end
$$;

create or replace view public.scores_public as select s.id, p.nick, s.score, s.dir from public.scores s join public.players p on p.id = s.id order by s.score desc limit 30;

create or replace view public.hack_public as select h.id, p.nick, h.score, h.week from public.hack h join public.players p on p.id = h.id order by h.score desc limit 60;

create or replace view public.ghosts_public as select g.id, p.nick, g.levels from public.ghosts g join public.players p on p.id = g.id order by g.ts desc limit 60;

revoke all on function public.register(text, text, uuid, text) from public;

revoke all on function public.login(text, text) from public;

revoke all on function public.save_progress(uuid, text, jsonb) from public;

revoke all on function public.load_progress(uuid, text) from public;

grant execute on function public.load_progress(uuid, text) to anon, authenticated;

grant execute on function public.register(text, text, uuid, text) to anon, authenticated;

grant execute on function public.login(text, text) to anon, authenticated;

grant execute on function public.save_progress(uuid, text, jsonb) to anon, authenticated;
