// Disposable database only. Check grants as well as actual DML denial.
const assert = require('node:assert/strict');
module.exports = async (db,auth,scalar,start) => {
  const objects = (await db.query(`select format('public.%I',relname) as name,
    case when relname='world_public' then 'weather_hours' else quote_ident(attname) end as col from pg_class join pg_attribute on attrelid=pg_class.oid
    where relnamespace='public'::regnamespace and relkind in ('r','v') and attnum=1`)).rows;
  for (const role of ['anon','authenticated']) {
    await db.exec('set role '+role);
    for (const {name,col} of objects) {
      assert.equal(await scalar("has_table_privilege(current_user,$1,'INSERT,UPDATE,DELETE,TRUNCATE')",[name]),false,name);
      for (const stmt of [`delete from ${name} where false`,`insert into ${name} default values`,`update ${name} set ${col}=default where false`])
        await assert.rejects(db.exec(stmt),e=>['42501','55000'].includes(e.code),stmt);
    }
    await db.exec('select * from public.world_public; select * from public.chat_public');
    assert.equal(await scalar("has_function_privilege(current_user,'valley_private.start_quiz(uuid,text,text)','execute')"),false);
    await db.exec('reset role');
  }
  await db.exec('delete from valley_private.quiz_quota; set role anon');
  const send = t=>scalar('public.chat_send($1,$2,$3)',[...auth,t]);
  assert.equal((await send('  \n ')).err,'bad_text');
  assert.ok((await send('hello   world')).ok);
  assert.equal((await send('again')).err,'slow');
  assert.equal(await scalar('(select body from public.chat_public)'),'hello world');
  for(let i=0;i<12;i++) assert.ok((await start(i%2?'demo':'hack')).id);
  assert.equal((await start('demo')).err,'slow');
  await db.exec("reset role; update valley_private.quiz_quota set started=now()-interval '61 seconds'");
  assert.ok((await start('demo')).id);
  console.log('PASS chat, quota and write denial on',objects.length,'objects for both roles');
};
