-- CapEdu Valley: чат между игроками. Запускать в Supabase → SQL Editor целиком; можно запускать повторно.
-- Нужны уже установленные players (accounts.sql) и admin.sql (колонки banned и muted_until).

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
create or replace view public.chat_public as
  select c.id, c.nick, c.body, c.ts
  from public.chat c join public.players p on p.id = c.player_id
  where not p.banned;

-- отправка: проверяем аккаунт, бан, мут, длину и паузу 2 секунды между сообщениями; храним последние 300
create or replace function public.chat_send(p_id uuid, p_secret text, p_text text) returns json language plpgsql security definer set search_path = public as $$
declare p players; t text := regexp_replace(trim(coalesce(p_text, '')), '\s+', ' ', 'g'); last timestamptz; begin
  select * into p from players where id = p_id and secret = p_secret;
  if p.id is null then return json_build_object('err', 'wrong'); end if;
  if p.banned then return json_build_object('err', 'banned'); end if;
  if p.muted_until is not null and p.muted_until > now() then return json_build_object('err', 'muted'); end if;
  if char_length(t) < 1 or char_length(t) > 200 then return json_build_object('err', 'bad_text'); end if;
  select max(ts) into last from chat where player_id = p.id;
  if last is not null and last > now() - interval '2 seconds' then return json_build_object('err', 'slow'); end if;
  insert into chat (player_id, nick, body) values (p.id, p.nick, t);
  delete from chat where id < (select max(id) from chat) - 300;
  return json_build_object('ok', true);
end $$;
