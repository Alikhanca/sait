-- CapEdu Valley: восстановление пароля по почте. Запускать ПОСЛЕ accounts.sql (и admin.sql).
-- Supabase → SQL Editor → New query → вставить всё → Run. Повторный запуск ничего не ломает.
-- Почта нужна только для восстановления. Её видит сам игрок и функция отправки писем; в публичных таблицах её нет.
--
-- Как работает:
--   1) игрок указывает почту в окне «Аккаунт» (или при регистрации);
--   2) на экране «Забыли пароль?» игрок вводит ник — Edge Function recovery (supabase/functions/recovery)
--      создаёт 6-значный код (recovery_issue) и отправляет его письмом на Gmail (SMTP);
--   3) игрок вводит код и новый пароль — recovery_reset меняет пароль и выбивает все старые входы.
-- Защита: код живёт 15 минут, 5 неверных попыток, новый код не чаще раза в минуту и не больше 5 в сутки.
-- Ответ на запрос одинаковый, есть такой игрок или нет, поэтому по нему нельзя узнать чужой ник или почту.

alter table public.players add column if not exists email text;

create table if not exists public.recovery (id uuid primary key references public.players(id) on delete cascade, code_hash text not null, expires timestamptz not null, tries integer not null default 0, sent timestamptz not null default now(), sends integer not null default 0, since timestamptz not null default now());

alter table public.recovery enable row level security;

revoke all on public.recovery from anon, authenticated;

create or replace function public.email_ok(e text)
returns boolean language sql immutable as $$
  select length(e) <= 120 and e ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'
$$;

create or replace function public.set_email(p_id uuid, p_secret text, p_email text)
returns json language plpgsql
security definer set search_path = public as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
begin
  if not exists (select 1 from players where id = p_id and secret = public.session_hash(p_secret) and not banned) then
    return json_build_object('err', 'wrong');
  end if;
  if e = '' then
    update players set email = null where id = p_id;
    return json_build_object('ok', true, 'has_email', false);
  end if;
  if not public.email_ok(e) then
    return json_build_object('err', 'bad_email');
  end if;
  update players set email = e where id = p_id;
  return json_build_object('ok', true, 'has_email', true, 'masked', regexp_replace(e, '^(.).*(@.*)$', '\1***\2'));
end
$$;

-- почта аккаунта для окна «Аккаунт»: только маска (a***@mail.ru), сама почта наружу не уходит
create or replace function public.account_email(p_id uuid, p_secret text)
returns json language plpgsql stable
security definer set search_path = public as $$
declare
  e text;
begin
  select email into e from players where id = p_id and secret = public.session_hash(p_secret);
  if not found then
    return json_build_object('err', 'wrong');
  end if;
  return json_build_object('ok', true, 'has_email', e is not null, 'masked', case when e is null then null else regexp_replace(e, '^(.).*(@.*)$', '\1***\2') end);
end
$$;

-- выдаёт код; вызывается только из Edge Function (service_role), сам код наружу не отдаёт
create or replace function public.recovery_issue(p_nick text)
returns json language plpgsql
security definer set search_path = public, extensions as $$
declare
  p players;
  r recovery;
  c text;
begin
  select * into p from players where nick_key = public.nick_key(p_nick);
  if p.id is null or p.email is null or p.banned then
    return json_build_object('skip', true);
  end if;
  select * into r from recovery where id = p.id;
  if r.id is not null and r.sent > now() - interval '60 seconds' then
    return json_build_object('skip', true);
  end if;
  if r.id is not null and r.since > now() - interval '1 day' and r.sends >= 5 then
    return json_build_object('skip', true);
  end if;
  c := lpad((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  insert into recovery (id, code_hash, expires, tries, sent, sends, since) values (p.id, extensions.crypt(c, extensions.gen_salt('bf', 6)), now() + interval '15 minutes', 0, now(), case when r.id is not null and r.since > now() - interval '1 day' then r.sends + 1 else 1 end, case when r.id is not null and r.since > now() - interval '1 day' then r.since else now() end) on conflict (id) do update set code_hash = excluded.code_hash, expires = excluded.expires, tries = 0, sent = excluded.sent, sends = excluded.sends, since = excluded.since;
  return json_build_object('email', p.email, 'code', c, 'nick', p.nick);
end
$$;

-- смена пароля по коду: новый секрет аккаунта — все старые входы перестают работать
create or replace function public.recovery_reset(p_nick text, p_code text, p_pass text)
returns json language plpgsql
security definer set search_path = public, extensions as $$
declare
  p players;
  r recovery;
begin
  if length(coalesce(p_pass, '')) < 4 or length(p_pass) > 64 then
    return json_build_object('err', 'bad_pass');
  end if;
  select * into p from players where nick_key = public.nick_key(p_nick);
  if p.id is null then
    return json_build_object('err', 'code');
  end if;
  select * into r from recovery where id = p.id;
  if r.id is null then
    return json_build_object('err', 'code');
  end if;
  if r.expires < now() then
    return json_build_object('err', 'expired');
  end if;
  if r.tries >= 5 then
    return json_build_object('err', 'tries');
  end if;
  if r.code_hash <> extensions.crypt(coalesce(p_code, ''), r.code_hash) then
    update recovery set tries = tries + 1 where id = p.id;
    return json_build_object('err', 'code');
  end if;
  update players set pass = extensions.crypt(p_pass, extensions.gen_salt('bf', 8)), secret = public.session_hash(encode(extensions.gen_random_bytes(24), 'hex')), fails = 0, locked_until = null where id = p.id;
  delete from recovery where id = p.id;
  return json_build_object('ok', true);
end
$$;

revoke all on function public.email_ok(text) from public;
revoke all on function public.recovery_issue(text) from public, anon, authenticated;
revoke all on function public.recovery_reset(text, text, text) from public;
revoke all on function public.set_email(uuid, text, text) from public;
revoke all on function public.account_email(uuid, text) from public;

grant execute on function public.recovery_issue(text) to service_role;
grant execute on function public.recovery_reset(text, text, text) to anon, authenticated;
grant execute on function public.set_email(uuid, text, text) to anon, authenticated;
grant execute on function public.account_email(uuid, text) to anon, authenticated;
