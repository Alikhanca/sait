// Generate one transaction for an existing 20261224c database.
// Replace function bodies in place so installed grants, views and scores survive.
const fs = require('node:fs');
const path = require('node:path');
function upgrade() {
  const bodies = new Map();
  const sql = ['begin;'];
  for (const name of ['leaderboard','accounts','admin','verified','progress','chat','guardrails','recovery']) {
    const src = fs.readFileSync(path.join(__dirname,'../supabase',name+'.sql'),'utf8');
    for (const [body,id] of src.matchAll(/^create or replace function ([\w.]+)\([^]*?\bas\s+(\$\w*\$)[^]*?\2;/gmi)) {
      if (id === 'public.session_hash') sql.push(body);
      else if (body.includes('public.session_hash(')) bodies.set(id,body);
    }
    if (name==='accounts') {
      const updates=src.match(/^update public\.\w+ set secret = public\.session_hash\(secret\)\nwhere .*;$/gm);
      if (updates?.length!==4) throw Error('Missing token migration');
      sql.push(...updates);
    }
  }
  if (!bodies.get('public.save_progress')?.includes('jsonb_typeof') ||
      !bodies.has('valley_private.start_quiz') || !bodies.has('valley_private.finish_quiz'))
    throw Error('Missing current progress or quiz functions');
  for (const [id,body] of bodies) {
    if (['public.set_email','public.account_email','public.recovery_reset'].includes(id)) {
      sql.push(`do $upgrade$ begin
  if to_regclass('public.recovery') is not null then
    execute $ddl$${body}$ddl$;
  end if;
end $upgrade$;`);
    } else sql.push(body);
  }
  return sql.concat('commit;').join('\n\n');
}
module.exports=upgrade;
if (require.main===module) console.log(upgrade());
