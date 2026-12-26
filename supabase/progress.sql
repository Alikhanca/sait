-- Install after accounts, admin and verified. Account backups are not grades.
create or replace function public.save_progress(p_id uuid,p_secret text,p_save jsonb)
returns boolean language plpgsql security definer set search_path=pg_catalog as $save$
declare
  k text;
  n text;
begin
  if p_save is null or jsonb_typeof(p_save) is distinct from 'object'
    or pg_column_size(p_save)>300000 or p_save->'v' is distinct from '1'::jsonb
    or p_save->>'acc' is distinct from p_id::text
    or jsonb_typeof(p_save->'inv') is distinct from 'array'
    or jsonb_typeof(p_save->'plots') is distinct from 'array'
    or jsonb_typeof(p_save->'rocks') is distinct from 'array'
    or jsonb_typeof(p_save->'demoDone') is distinct from 'boolean'
    then return false; end if;
  foreach k in array array['day','coins','stars','energy','codeLevel','xp.cs50','xp.frontend',
    'xp.backend','xp.mobile','xp.fullstack','projects.cs50','projects.frontend','projects.backend','projects.mobile'] loop
    n:=p_save #>> string_to_array(k,'.');
    if jsonb_typeof(p_save #> string_to_array(k,'.')) is distinct from 'number'
      or n !~ '^[0-9]{1,15}$' then return false; end if;
  end loop;
  if (p_save->>'day')::bigint<1 or (p_save->>'energy')::bigint>100
    or (p_save->>'codeLevel')::bigint>6 then return false; end if;
  if p_save->>'demoDone'='true' and exists (
    select 1 from unnest(array['cs50','frontend','backend','mobile']) d
    where (p_save->'projects'->>d)::bigint=0
  ) then return false; end if;
  update public.players set save=p_save || jsonb_build_object('name',nick,
    'saved',floor(extract(epoch from clock_timestamp())*1000)::bigint),save_ts=now()
    where id=p_id and secret = public.session_hash(p_secret) and not banned;
  return found;
end
$save$;
revoke all on function public.save_progress(uuid,text,jsonb) from public;
grant execute on function public.save_progress(uuid,text,jsonb) to anon,authenticated;
