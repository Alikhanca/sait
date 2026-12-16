-- CapEdu Valley: админы игры. Запускать ПОСЛЕ leaderboard.sql и accounts.sql.
-- Supabase → SQL Editor → New query → вставить всё → Run. Повторный запуск ничего не ломает.
-- Каждая команда записана в одну строку, чтобы редактор не дописывал скобки при вставке.
--
-- Кто админ, решает только владелец проекта Supabase — прямо в базе, из игры это не поменять:
--   update public.players set admin = true where nick_key = public.nick_key('Ник');
-- Снять права:
--   update public.players set admin = false where nick_key = public.nick_key('Ник');
-- Список админов:
--   select nick, ts from public.players where admin;
--
-- Что может админ (кнопка «Админ-панель» в окне аккаунта): искать игроков, убирать их рекорды из таблиц,
-- банить и разбанивать, ставить новый пароль, менять ник, удалять аккаунт. С другими админами ничего сделать нельзя.
-- Каждое действие записывается в журнал admin_log — его видят все админы.

alter table public.players add column if not exists admin boolean not null default false;

alter table public.players add column if not exists banned boolean not null default false;

create table if not exists public.admin_log (id bigserial primary key, ts timestamptz not null default now(), admin_id uuid, admin_nick text, target_nick text, act text not null);

alter table public.admin_log enable row level security;

create or replace view public.scores_public as select s.id, p.nick, s.score, s.dir from public.scores s join public.players p on p.id = s.id where not p.banned order by s.score desc limit 30;

create or replace view public.hack_public as select h.id, p.nick, h.score, h.week from public.hack h join public.players p on p.id = h.id where not p.banned order by h.score desc limit 60;

create or replace view public.ghosts_public as select g.id, p.nick, g.levels from public.ghosts g join public.players p on p.id = g.id where not p.banned order by g.ts desc limit 60;

create or replace function public.login(p_nick text, p_pass text) returns json language plpgsql security definer set search_path = public, extensions as $$ declare p players; begin select * into p from players where nick_key = public.nick_key(p_nick); if p.id is null then return json_build_object('err', 'wrong'); end if; if p.locked_until is not null and p.locked_until > now() then return json_build_object('err', 'locked'); end if; if p.pass <> crypt(coalesce(p_pass, ''), p.pass) then update players set fails = fails + 1, locked_until = case when fails + 1 >= 5 then now() + interval '5 minutes' else null end where id = p.id; return json_build_object('err', 'wrong'); end if; if p.banned then return json_build_object('err', 'banned'); end if; update players set fails = 0, locked_until = null where id = p.id; return json_build_object('ok', true, 'id', p.id, 'secret', p.secret, 'nick', p.nick, 'save', p.save, 'admin', p.admin); end $$;

create or replace function public.is_admin(p_id uuid, p_secret text) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from players where id = p_id and secret = p_secret and admin and not banned) $$;

create or replace function public.admin_me(p_id uuid, p_secret text) returns boolean language sql stable security definer set search_path = public as $$ select public.is_admin(p_id, p_secret) $$;

create or replace function public.admin_players(p_id uuid, p_secret text, p_q text default '') returns json language plpgsql stable security definer set search_path = public as $$ declare k text := public.nick_key(p_q); r json; begin if not public.is_admin(p_id, p_secret) then return json_build_object('err', 'denied'); end if; select coalesce(json_agg(x), '[]'::json) into r from (select p.id, p.nick, p.admin, p.banned, p.ts, p.save_ts, s.score, h.score as hack, h.week, (g.id is not null) as ghost from players p left join scores s on s.id = p.id left join hack h on h.id = p.id left join ghosts g on g.id = p.id where k = '' or p.nick_key like '%' || k || '%' order by coalesce(s.score, -1) desc, p.ts desc limit 100) x; return json_build_object('ok', true, 'rows', r); end $$;

create or replace function public.admin_action(p_id uuid, p_secret text, p_target uuid, p_act text, p_arg text default null) returns json language plpgsql security definer set search_path = public, extensions as $$ declare me players; t players; n text; k text; begin select * into me from players where id = p_id and secret = p_secret and admin and not banned; if me.id is null then return json_build_object('err', 'denied'); end if; select * into t from players where id = p_target; if t.id is null then return json_build_object('err', 'not_found'); end if; if t.admin then return json_build_object('err', 'protected'); end if; if p_act = 'clear' then delete from scores where id = t.id; delete from hack where id = t.id; delete from ghosts where id = t.id; elsif p_act = 'ban' then update players set banned = true, secret = encode(gen_random_bytes(24), 'hex') where id = t.id; elsif p_act = 'unban' then update players set banned = false, fails = 0, locked_until = null where id = t.id; elsif p_act = 'pass' then if length(coalesce(p_arg, '')) < 4 or length(p_arg) > 64 then return json_build_object('err', 'bad_pass'); end if; update players set pass = crypt(p_arg, gen_salt('bf', 8)), secret = encode(gen_random_bytes(24), 'hex'), fails = 0, locked_until = null where id = t.id; elsif p_act = 'nick' then n := regexp_replace(trim(coalesce(p_arg, '')), '\s+', ' ', 'g'); k := public.nick_key(n); if not public.nick_ok(n) then return json_build_object('err', 'bad_nick'); end if; if exists (select 1 from players where nick_key = k and id <> t.id) then return json_build_object('err', 'taken'); end if; update players set nick = n, nick_key = k where id = t.id; update scores set nick = n where id = t.id; update hack set nick = n where id = t.id; update ghosts set nick = n where id = t.id; elsif p_act = 'delete' then delete from scores where id = t.id; delete from hack where id = t.id; delete from ghosts where id = t.id; delete from players where id = t.id; else return json_build_object('err', 'bad_act'); end if; insert into admin_log (admin_id, admin_nick, target_nick, act) values (me.id, me.nick, t.nick, p_act || case when p_act = 'nick' then ' → ' || n else '' end); return json_build_object('ok', true); exception when unique_violation then return json_build_object('err', 'taken'); end $$;

create or replace function public.admin_journal(p_id uuid, p_secret text) returns json language plpgsql stable security definer set search_path = public as $$ declare r json; begin if not public.is_admin(p_id, p_secret) then return json_build_object('err', 'denied'); end if; select coalesce(json_agg(x), '[]'::json) into r from (select ts, admin_nick, target_nick, act from admin_log order by id desc limit 50) x; return json_build_object('ok', true, 'rows', r); end $$;

revoke all on function public.is_admin(uuid, text) from public;

revoke all on function public.admin_me(uuid, text) from public;

revoke all on function public.admin_players(uuid, text, text) from public;

revoke all on function public.admin_action(uuid, text, uuid, text, text) from public;

revoke all on function public.admin_journal(uuid, text) from public;

grant execute on function public.admin_me(uuid, text) to anon, authenticated;

grant execute on function public.admin_players(uuid, text, text) to anon, authenticated;

grant execute on function public.admin_action(uuid, text, uuid, text, text) to anon, authenticated;

grant execute on function public.admin_journal(uuid, text) to anon, authenticated;

grant execute on function public.login(text, text) to anon, authenticated;
