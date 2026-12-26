-- Apply last, after verified, progress, limits and chat.
revoke all on public.world_public,public.chat_public from public,anon,authenticated;
grant select on public.world_public,public.chat_public to anon,authenticated;
revoke insert,update,delete,truncate on public.players,public.scores,public.hack,
  public.ghosts,public.world,public.admin_log,public.chat,public.scores_public,
  public.hack_public,public.ghosts_public,public.verified_scores,public.verified_hack
  from public,anon,authenticated;

create table if not exists valley_private.quiz_quota(
  player uuid primary key references public.players(id) on delete cascade,
  started timestamptz not null, attempts integer not null
);
alter table valley_private.quiz_quota enable row level security;
revoke all on valley_private.quiz_quota from public,anon,authenticated;
create or replace function valley_private.begin_limited(p_id uuid,p_secret text,p_kind text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare t timestamptz:=clock_timestamp();
begin
  if p_kind is null or p_kind not in ('demo','hack') or not exists (
    select 1 from public.players where id=p_id and secret = public.session_hash(p_secret) and not banned
  ) then return '{"err":"denied"}'; end if;
  insert into valley_private.quiz_quota as q values(p_id,t,1)
  on conflict(player) do update set
    started=case when q.started<=t-interval '1 minute' then t else q.started end,
    attempts=case when q.started<=t-interval '1 minute' then 1 else q.attempts+1 end
    where q.started<=t-interval '1 minute' or q.attempts<12;
  if not found then return '{"err":"slow"}'; end if;
  return valley_private.start_quiz(p_id,p_secret,p_kind);
end $$;
revoke all on function valley_private.start_quiz(uuid,text,text),
  valley_private.begin_limited(uuid,text,text) from public,anon,authenticated;
grant execute on function valley_private.begin_limited(uuid,text,text) to anon,authenticated;
create or replace function public.start_quiz(p_id uuid,p_secret text,p_kind text)
returns jsonb language sql security invoker set search_path=pg_catalog as $$
  select valley_private.begin_limited(p_id,p_secret,p_kind)
$$;
revoke all on function public.start_quiz(uuid,text,text) from public;
grant execute on function public.start_quiz(uuid,text,text) to anon,authenticated;
notify pgrst,'reload schema';
