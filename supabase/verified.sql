-- Run last, after leaderboard.sql, accounts.sql and admin.sql.
begin;
set local lock_timeout='5s';
create schema if not exists valley_private;
revoke all on schema valley_private from public,anon,authenticated;
grant usage on schema valley_private to anon,authenticated;
alter table public.scores add column if not exists verified boolean not null default false;
alter table public.hack add column if not exists verified boolean not null default false;
revoke execute on function public.submit_score(uuid,text,text,integer,text),
  public.submit_hack(uuid,text,text,integer,text) from public, anon, authenticated;

-- Keep a separate copy of pre-migration scores without secrets or save contents.
create table if not exists valley_private.legacy_results (
  player uuid not null,
  kind text not null,
  score integer not null,
  detail text not null,
  recorded timestamptz not null,
  primary key (player,kind)
);
revoke all on valley_private.legacy_results from public,anon,authenticated;
alter table valley_private.legacy_results enable row level security;
insert into valley_private.legacy_results
  select id,'demo',score,dir,ts from public.scores where not verified
  union all select id,'hack',score,week,ts from public.hack where not verified
on conflict do nothing;

create table if not exists valley_private.quiz_rounds (
  player uuid references public.players(id) on delete cascade,
  kind text check (kind in ('demo','hack')),
  round_id uuid not null unique,
  issued timestamptz not null,
  answer_key integer[] not null,
  primary key (player,kind)
);
alter table valley_private.quiz_rounds enable row level security;
revoke all on valley_private.quiz_rounds from public, anon, authenticated;

-- Only project the public leaderboard fields. Base tables remain inaccessible.
create or replace function valley_private.demo_board()
returns table(id uuid,nick text,score integer,dir text)
language sql stable security definer set search_path = pg_catalog as $board$
  select p.id,p.nick,s.score,s.dir from public.scores s join public.players p using(id)
  where s.verified and not p.banned and (p.muted_until is null or p.muted_until <= now())
  order by s.score desc, s.ts limit 30;
$board$;
create or replace function valley_private.hack_board()
returns table(id uuid,nick text,score integer,week text)
language sql stable security definer set search_path = pg_catalog as $board$
  select p.id,p.nick,h.score,h.week from public.hack h join public.players p using(id)
  where h.verified and h.week=to_char(now() at time zone 'Asia/Almaty','IYYY-"W"IW')
    and not p.banned and (p.muted_until is null or p.muted_until <= now())
  order by h.score desc, h.ts limit 60;
$board$;
revoke all on function valley_private.demo_board(),valley_private.hack_board() from public;
grant execute on function valley_private.demo_board(),valley_private.hack_board() to anon,authenticated;
create or replace view public.verified_scores with (security_invoker=true) as
  select * from valley_private.demo_board();
create or replace view public.verified_hack with (security_invoker=true) as
  select * from valley_private.hack_board();
revoke all on public.verified_scores,public.verified_hack from public,anon,authenticated;
grant select on public.verified_scores, public.verified_hack to anon, authenticated;

create or replace function valley_private.start_quiz(p_id uuid,p_secret text,p_kind text)
returns jsonb language plpgsql security definer set search_path = pg_catalog as $fn$
declare
  -- Canonical Russian options, correct first. Order: FULL, FRONT, BACK, EXTRA, guess.
  bank constant jsonb := $bank$[
    ["React, Node.js, PostgreSQL","PostgreSQL, React, Figma","Node.js, CSS, HTML","Python, Java, C"],
    ["HTTP-запросами к API","Через общую папку","По почте","Никак"],
    ["Проверить, что всё работает, и задеплоить","Удалить тесты","Поменять стек","Ничего"],
    ["В Git-репозитории","На флешке","В чате","В голове"],
    ["<a>","<link>","<href>","<url>"],
    ["color","font-color","text-color","background"],
    ["#app",".app","app","*app"],
    ["Раскладывает детей в ряд или колонку","Прячет элемент","Делает текст жирным","Включает анимацию"],
    ["<h1>","<head>","<title>","<h6>"],
    ["const","let","var","static"],
    ["\"number\"","\"integer\"","\"int\"","\"float\""],
    ["click","press","tap","hover"],
    ["src","href","alt","link"],
    ["Дерево элементов страницы","База данных","Язык стилей","Веб-сервер"],
    ["padding","margin","border","gap"],
    ["rem","px","vh","%"],
    ["push","pop","shift","add"],
    ["Адаптивная вёрстка и media-запросы","Увеличить картинки","Убрать CSS","Писать только на HTML"],
    ["\"22\"","4","NaN","Ошибку"],
    ["404","200","500","301"],
    ["201","200","204","400"],
    ["401","403","404","500"],
    ["500","404","200","418"],
    ["200","201","302","500"],
    ["GET","POST","PUT","DELETE"],
    ["POST","GET","DELETE","HEAD"],
    ["DELETE","GET","POST","PATCH"],
    ["SELECT","INSERT","UPDATE","DROP"],
    ["400","200","500","404"],
    ["403","401","200","404"],
    ["Хэшем в базе","Открытым текстом","В cookies","В localStorage"],
    ["JSON","PNG","MP3","DOCX"],
    ["Структура для быстрого поиска","Номер версии","Пароль базы","Резервная копия"],
    ["Кэширование","Больше логов","Удалить базу","Перезапуск раз в минуту"],
    ["git commit","git save","git push","git add"],
    ["git branch feature","git new feature","git checkout main","git merge feature"],
    ["Вливает ветку feature в текущую","Удаляет ветку feature","Создаёт ветку feature","Отправляет код на сервер"],
    ["FROM","RUN","CMD","BASE"],
    ["Сообщает, что приложение слушает порт 3000","Удаляет порт 3000","Запускает сервер","Скачивает Node.js"],
    ["^\\d+$","\\d","^\\w+$",".*"],
    ["«Здесь пароль попадает в логи — давай уберём»","«Плохой код»","«Перепиши всё»","Ничего, просто нажать Approve"],
    ["object","array","list","undefined"],
    ["LIMIT 3","TOP 3 ROWS","FIRST 3","WHERE 3"],
    ["git revert","git reset --hard","Удалить папку .git","git delete"],
    ["4","3","undefined","Ошибка"],
    ["10","52","NaN","55"],
    ["false","true","undefined","0.3"],
    ["CAPEDU","CapEdu","capedu","Ошибка"],
    ["20","10","5","true"],
    ["[1, 10, 2, 3]","[1, 2, 3, 10]","[10, 3, 2, 1]","Ошибка"],
    ["[2, 4, 6]","[1, 2, 3]","12","[2, 4, 6, 8]"],
    ["object","null","undefined","Ошибка"],
    ["51","6","NaN","Ошибка"],
    ["false true","false false","true true","true false"],
    ["3","3.5","4","Ошибка"],
    ["3","1","Ошибка","None"],
    ["hahaha","ha3","ha ha ha","Ошибка"],
    ["11","10","12","Ошибка"],
    ["6","5","7","12"],
    ["[1, 3, 4]","[4, 1, 3]","[4, 3, 1]","None"],
    ["1","3","3.33","0"]
  ]$bank$::jsonb;
  rid uuid := gen_random_uuid();
  deck jsonb := '[]';
  keys_ integer[] := '{}';
  idx int;
  opts text[];
begin
  if p_kind is null or p_kind not in ('demo','hack') or not exists (
    select 1 from public.players where id=p_id and secret = public.session_hash(p_secret) and not banned
      and (muted_until is null or muted_until <= now())
  ) then return '{"err":"denied"}'; end if;

  for idx in select i from generate_series(0,case when p_kind='demo' then 3 else jsonb_array_length(bank)-1 end) i
      order by random() limit case when p_kind='demo' then 3 else null end loop
    select array_agg(value order by random()) into opts from jsonb_array_elements_text(bank->idx);
    keys_ := array_append(keys_,array_position(opts,bank->idx->>0)-1);
    deck := deck || jsonb_build_array(jsonb_build_object('idx',idx,'opts',opts));
  end loop;
  insert into valley_private.quiz_rounds(player,kind,round_id,issued,answer_key)
    values(p_id,p_kind,rid,clock_timestamp(),keys_)
    on conflict(player,kind) do update set round_id=excluded.round_id,
      issued=excluded.issued,answer_key=excluded.answer_key;
  return jsonb_build_object('id',rid,'deck',deck);
end
$fn$;

create or replace function valley_private.finish_quiz(p_id uuid,p_secret text,p_round uuid,p_answers int[])
returns jsonb language plpgsql security definer set search_path = pg_catalog as $fn$
declare
  r valley_private.quiz_rounds;
  n text;
  points int := 0;
  hits int := 0;
  combo int := 1;
  len int := cardinality(p_answers);
  elapsed interval;
  wk text;
  i int;
begin
  select nick into n from public.players where id=p_id and secret = public.session_hash(p_secret) and not banned
    and (muted_until is null or muted_until <= now());
  if n is null then return '{"err":"denied"}'; end if;
  -- Consume once, including malformed attempts. Concurrent submissions cannot both win.
  delete from valley_private.quiz_rounds where player=p_id and round_id=p_round returning * into r;
  if not found then return '{"err":"round"}'; end if;
  elapsed := clock_timestamp()-r.issued;
  if elapsed > (case when r.kind='demo' then interval '30 minutes' else interval '195 seconds' end)
    then return '{"err":"expired"}'; end if;
  if len is null or len<1 or len>cardinality(r.answer_key) or array_ndims(p_answers)<>1
    or array_lower(p_answers,1)<>1 or (r.kind='demo' and len<>3)
    or exists(select 1 from unnest(p_answers) a where a is null or a not between 0 and 3)
    then return '{"err":"answers"}'; end if;

  for i in 1..len loop
    if p_answers[i]=r.answer_key[i] then
      hits := hits+1;
      points := points+100*combo;
      combo := least(5,combo+1);
    else
      combo := 1;
    end if;
  end loop;
  if r.kind='demo' then
    if hits<2 then return jsonb_build_object('ok',true,'right',hits,'score',0); end if;
    points := 150+60*hits;
    insert into public.scores as s(id,secret,nick,score,dir,verified)
      values(p_id,public.session_hash(p_secret),n,points,'fullstack',true)
      on conflict(id) do update set secret=excluded.secret,nick=excluded.nick,score=excluded.score,
        dir=excluded.dir,verified=true,ts=now() where not s.verified or excluded.score>s.score;
  else
    -- A wrong answer costs ten seconds. Reject sequences impossible within the round.
    if ((select count(*) from generate_series(1,len-1) j where p_answers[j]<>r.answer_key[j])*10
        +(len-1)*0.35) >= 180 then return '{"err":"time"}'; end if;
    wk := to_char(now() at time zone 'Asia/Almaty','IYYY-"W"IW');
    insert into public.hack as h(id,secret,nick,score,week,verified)
      values(p_id,public.session_hash(p_secret),n,points,wk,true)
      on conflict(id) do update set secret=excluded.secret,nick=excluded.nick,score=excluded.score,
        week=excluded.week,verified=true,ts=now() where not h.verified or h.week<>wk or excluded.score>h.score;
  end if;
  return jsonb_build_object('ok',true,'right',hits,'score',points);
end
$fn$;
-- Game accounts use their existing player secret, not a Supabase Auth session.
revoke all on function valley_private.start_quiz(uuid,text,text),valley_private.finish_quiz(uuid,text,uuid,int[]) from public;
grant execute on function valley_private.start_quiz(uuid,text,text),valley_private.finish_quiz(uuid,text,uuid,int[]) to anon,authenticated;

create or replace function public.start_quiz(p_id uuid,p_secret text,p_kind text)
returns jsonb language sql security invoker set search_path = pg_catalog as $rpc$
  select valley_private.start_quiz(p_id,p_secret,p_kind)
$rpc$;
create or replace function public.finish_quiz(p_id uuid,p_secret text,p_round uuid,p_answers int[])
returns jsonb language sql security invoker set search_path = pg_catalog as $rpc$
  select valley_private.finish_quiz(p_id,p_secret,p_round,p_answers)
$rpc$;
revoke all on function public.start_quiz(uuid,text,text), public.finish_quiz(uuid,text,uuid,int[]) from public;
grant execute on function public.start_quiz(uuid,text,text), public.finish_quiz(uuid,text,uuid,int[]) to anon,authenticated;
notify pgrst,'reload schema';
commit;
