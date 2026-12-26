-- CapEdu Valley: чат между игроками. Запускать в Supabase → SQL Editor целиком; можно запускать повторно.
-- Нужны уже установленные players (accounts.sql) и admin.sql, verified.sql (колонки banned и muted_until).

create table if not exists public.chat (
  id bigserial primary key,
  player_id uuid references public.players(id) on delete cascade,
  nick text not null,
  body text not null check (char_length(body) between 1 and 200),
  ts timestamptz not null default now()
);
alter table public.chat enable row level security;
create index if not exists chat_id_desc on public.chat (id desc);

-- читать можно только через это представление: без забаненных игроков и без служебных полей
revoke all on public.chat, public.players from public,anon,authenticated;
revoke all on sequence public.chat_id_seq from public,anon,authenticated;
create or replace function valley_private.chat_feed()
returns table(id bigint,nick text,body text,ts timestamptz)
language sql stable security definer set search_path=pg_catalog as $$
  select c.id, c.nick, c.body, c.ts
  from public.chat c join public.players p on p.id = c.player_id
  where not p.banned order by c.id desc limit 300
$$;
revoke all on function valley_private.chat_feed() from public;
grant execute on function valley_private.chat_feed() to anon,authenticated;
create or replace view public.chat_public with (security_invoker=true) as
  select * from valley_private.chat_feed();
revoke all on public.chat_public from public,anon,authenticated;
grant select on public.chat_public to anon,authenticated;

-- отправка: проверяем аккаунт, бан, мут, длину и паузу 2 секунды между сообщениями; храним последние 300
create or replace function public.chat_send(p_id uuid, p_secret text, p_text text) returns json language plpgsql security definer set search_path = pg_catalog as $$
declare p public.players; t text := trim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')); last timestamptz; begin
  select * into p from public.players where id = p_id and secret = public.session_hash(p_secret) for update;
  if p.id is null then return json_build_object('err', 'wrong'); end if;
  if p.banned then return json_build_object('err', 'banned'); end if;
  if p.muted_until is not null and p.muted_until > now() then return json_build_object('err', 'muted'); end if;
  if char_length(t) < 1 or char_length(t) > 200 then return json_build_object('err', 'bad_text'); end if;
  select max(ts) into last from public.chat where player_id = p.id;
  if last is not null and last > now() - interval '2 seconds' then return json_build_object('err', 'slow'); end if;
  insert into public.chat (player_id, nick, body) values (p.id, p.nick, t);
  delete from public.chat where id in (select id from public.chat order by id desc offset 300);
  return json_build_object('ok', true);
end $$;
revoke all on function public.chat_send(uuid,text,text) from public;
grant execute on function public.chat_send(uuid,text,text) to anon,authenticated;
