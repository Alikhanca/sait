create or replace function public.session_hash(token text)
returns text language sql immutable strict set search_path = pg_catalog as $$
  select 'sha256:' || encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;

-- CapEdu Valley: общая таблица лидеров для версии на GitHub Pages.
-- Supabase → SQL Editor → New query → вставить всё → Run.
-- Напрямую таблицы закрыты (RLS без политик). Читать можно только публичные
-- представления без секретов, писать — только через функции ниже: они
-- принимают рекорд, только если совпадает секрет игрока, и никогда не уменьшают счёт.

create table if not exists public.scores (
  id uuid primary key, secret text not null, nick text not null,
  score integer not null default 0, dir text not null default '', ts timestamptz not null default now());
create table if not exists public.hack (
  id uuid primary key, secret text not null, nick text not null,
  score integer not null default 0, week text not null, ts timestamptz not null default now());
create table if not exists public.ghosts (
  id uuid primary key, secret text not null, nick text not null,
  levels jsonb not null, ts timestamptz not null default now());

alter table public.scores enable row level security;
alter table public.hack enable row level security;
alter table public.ghosts enable row level security;

create or replace view public.scores_public as
  select id, nick, score, dir from public.scores order by score desc limit 30;
create or replace view public.hack_public as
  select id, nick, score, week from public.hack order by score desc limit 60;
create or replace view public.ghosts_public as
  select id, nick, levels from public.ghosts order by ts desc limit 60;
grant select on public.scores_public, public.hack_public, public.ghosts_public to anon, authenticated;

create or replace function public.submit_score(p_id uuid, p_secret text, p_nick text, p_score integer, p_dir text)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(trim(coalesce(p_nick, '')), 16);
begin
  if n = '' or p_score is null or p_score < 0 or p_score > 10000000 or length(coalesce(p_secret, '')) < 16 then return; end if;
  insert into scores as s (id, secret, nick, score, dir) values (p_id, public.session_hash(p_secret), n, p_score, left(coalesce(p_dir, ''), 24))
  on conflict (id) do update set
    nick = excluded.nick,
    dir = case when excluded.score >= s.score then excluded.dir else s.dir end,
    score = greatest(s.score, excluded.score), ts = now()
  where s.secret = public.session_hash(p_secret);
end $$;

create or replace function public.submit_hack(p_id uuid, p_secret text, p_nick text, p_score integer, p_week text)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(trim(coalesce(p_nick, '')), 16);
begin
  if n = '' or p_score is null or p_score < 0 or p_score > 1000000 or length(coalesce(p_secret, '')) < 16 or coalesce(p_week, '') !~ '^\d{4}-W\d{2}$' then return; end if;
  insert into hack as h (id, secret, nick, score, week) values (p_id, public.session_hash(p_secret), n, p_score, p_week)
  on conflict (id) do update set
    nick = excluded.nick,
    score = case when h.week = excluded.week then greatest(h.score, excluded.score) else excluded.score end,
    week = excluded.week, ts = now()
  where h.secret = public.session_hash(p_secret);
end $$;

create or replace function public.submit_ghost(p_id uuid, p_secret text, p_nick text, p_levels jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(trim(coalesce(p_nick, '')), 16);
begin
  if n = '' or p_levels is null or jsonb_typeof(p_levels) <> 'object' or pg_column_size(p_levels) > 16000 or length(coalesce(p_secret, '')) < 16 then return; end if;
  insert into ghosts as g (id, secret, nick, levels) values (p_id, public.session_hash(p_secret), n, p_levels)
  on conflict (id) do update set nick = excluded.nick, levels = excluded.levels, ts = now()
  where g.secret = public.session_hash(p_secret);
end $$;

revoke all on function public.submit_score(uuid, text, text, integer, text) from public;
revoke all on function public.submit_hack(uuid, text, text, integer, text) from public;
revoke all on function public.submit_ghost(uuid, text, text, jsonb) from public;
grant execute on function public.submit_score(uuid, text, text, integer, text) to anon, authenticated;
grant execute on function public.submit_hack(uuid, text, text, integer, text) to anon, authenticated;
grant execute on function public.submit_ghost(uuid, text, text, jsonb) to anon, authenticated;
