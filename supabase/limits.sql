-- CapEdu Valley: защита таблиц рекордов. После accounts, admin, verified и progress.
-- Если повторно установлены старые функции, повторите verified, progress и limits в этом порядке.
-- Активный клиент использует finish_quiz. Прямые отправки баллов остаются закрытыми.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'players' and column_name = 'play_sec') then
    alter table public.players add column play_sec double precision not null default 0;
    update public.players set play_sec = greatest(0, least(36000, extract(epoch from now() - ts)::double precision, (save->>'playSec')::double precision)) where jsonb_typeof(save->'playSec') = 'number';
  end if;
end $$;

create or replace function public.score_cap(p_sec double precision)
returns integer language sql immutable set search_path=pg_catalog as $$
  select least(10000000, 5000 + floor(greatest(0, coalesce(p_sec, 0)) / 60 * 1000))::integer
$$;

create or replace function public.week_ok(p_week text) returns boolean
language sql stable set search_path=pg_catalog as $$
  select coalesce(p_week=to_char(now() at time zone 'Asia/Almaty','IYYY-"W"IW'),false)
$$;
revoke all on function public.score_cap(double precision),public.week_ok(text) from public;
grant execute on function public.score_cap(double precision),public.week_ok(text) to anon,authenticated;

-- Keep the existing validation and account checks in save_progress.
create or replace function valley_private.track_saved_time() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  new.play_sec := old.play_sec + greatest(0,least(300,extract(epoch from
    new.save_ts-coalesce(old.save_ts,new.save_ts))::double precision));
  return new;
end $$;
create or replace trigger valley_saved_time before update of save_ts on public.players
for each row when (new.save_ts is not null) execute function valley_private.track_saved_time();

create or replace function valley_private.guard_record() returns trigger
language plpgsql set search_path=pg_catalog as $$
declare
  who text;
  secs double precision;
  reason text;
  cap integer;
begin
  select nick,play_sec+greatest(0,least(300,extract(epoch from
    now()-coalesce(save_ts,now()))::double precision))
    into who,secs from public.players where id=new.id;
  if not found or new.score is null or new.score<0 then return null; end if;
  if tg_table_name='scores' then
    cap := public.score_cap(secs);
    if new.score>cap then
      reason := format('рекорд урезан · прислал %s, засчитано %s',new.score,cap);
      new.score := cap;
    end if;
  elsif new.score>45000 then
    reason := format('хакатон отклонён · прислал %s',new.score);
  elsif not public.week_ok(new.week) then
    reason := 'хакатон отклонён · неверная неделя';
  end if;
  if reason is not null then
    perform pg_advisory_xact_lock(hashtextextended(new.id::text, 0));
    if not exists (select from public.admin_log where admin_id is null
        and admin_nick='сервер' and target_nick=who and ts>now()-interval '1 hour') then
      insert into public.admin_log(admin_id,admin_nick,target_nick,act)
        values(null,'сервер',who,reason);
    end if;
    if tg_table_name='hack' then return null; end if;
  end if;
  return new;
end $$;
revoke all on function valley_private.guard_record(),valley_private.track_saved_time() from public,anon,authenticated;
create or replace trigger valley_demo_limit before insert or update of score on public.scores
for each row execute function valley_private.guard_record();
create or replace trigger valley_hack_limit before insert or update of score,week on public.hack
for each row execute function valley_private.guard_record();

-- Reuse the verified leaderboard which filters the week before the top 60.
create or replace view public.hack_public with (security_invoker=true) as
  select id,nick,score,week from public.verified_hack;
revoke execute on function public.submit_score(uuid,text,text,integer,text),
  public.submit_hack(uuid,text,text,integer,text) from public,anon,authenticated;
notify pgrst,'reload schema';
