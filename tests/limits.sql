-- Regression test on a disposable database after installing limits.sql.
begin;
do $test$
declare
  u jsonb:=public.register('Lab'||substr(replace(gen_random_uuid()::text,'-',''),1,9),gen_random_uuid()::text)::jsonb;
  i uuid:=(u->>'id')::uuid;
  s text:=u->>'secret';
  n text:=u->>'nick';
  wk text:=to_char(now() at time zone 'Asia/Almaty','IYYY-"W"IW');
  r uuid;
  a int[];
begin
  if i is null or public.score_cap(0)<>5000 or public.score_cap(60)<>6000 then raise exception 'cap'; end if;
  if public.save_progress(i,s,'{}') then raise exception 'validation'; end if;
  insert into public.scores(id,secret,nick,score) values(i,s,n,9999);
  if (select score from public.scores where id=i) is distinct from 5000 then raise exception 'demo'; end if;
  update public.players set save_ts=now()-interval '1 minute' where id=i;
  update public.players set save_ts=now() where id=i;
  if (select play_sec from public.players where id=i) is distinct from 60::float8 then raise exception 'time'; end if;
  insert into public.hack(id,secret,nick,score,week) values(i,s,n,45001,wk),(i,s,n,100,'2099-W01');
  if exists(select from public.hack where id=i) then raise exception 'hack'; end if;
  if (select count(*) from public.admin_log where target_nick=n and admin_nick='сервер')<>1 then raise exception 'log'; end if;
  r:=(public.start_quiz(i,s,'hack')->>'id')::uuid;
  select answer_key[1:3] into strict a from valley_private.quiz_rounds where round_id=r;
  perform public.finish_quiz(i,s,r,a);
  if not exists(select from public.hack_public where id=i and score=600 and week=wk) then raise exception 'board'; end if;
  update public.hack set score=45000 where id=i;
  if not exists(select from public.verified_hack where id=i and score=45000) then raise exception 'boundary'; end if;
  if exists(select from public.hack_public where not public.week_ok(week)) then raise exception 'stale'; end if;
end $test$;
rollback;
