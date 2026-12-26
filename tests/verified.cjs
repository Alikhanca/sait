// NODE_PATH pointing to a local install of @electric-sql/pglite is sufficient.
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const script = name => fs.readFileSync(path.join(__dirname, '../supabase', name + '.sql'), 'utf8');
async function install(db) {
  for (const name of ['limits','chat','guardrails']) await db.exec(script(name));
}
async function setup(full=true) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec('create schema extensions; create role anon; create role authenticated; create role service_role;');
  for (const name of ['leaderboard', 'accounts', 'admin', 'verified', 'verified', 'progress']) {
    await db.exec(fs.readFileSync(path.join(__dirname, '../supabase', name + '.sql'), 'utf8'));
  }
  if (full) await install(db);
  return db;
}
module.exports = setup;

async function test() {
  const db = await setup(false);
  const scalar = async (sql, args = []) => (await db.query('select ' + sql + ' as v', args)).rows[0].v;
  const player = await scalar("public.register('Test123','sample-test-pass')");
  assert.ok(player.ok);
  await db.exec(script('recovery'));
  await db.exec(script('chat'));
  await db.exec(script('guardrails'));
  await db.query('update public.players set secret=$1 where id=$2',[player.secret,player.id]);
  const upgrade = require('../tools/session-upgrade.cjs');
  await db.exec(upgrade());
  await db.exec(upgrade());
  assert.equal((await scalar('public.my_status($1,$2)',[player.id,player.secret])).ok,true);
  const stored = await scalar('(select secret from players where id=$1)',[player.id]);
  assert.equal(stored, await scalar('public.session_hash($1)',[player.secret]));
  const login = await scalar("public.login('Test123','sample-test-pass')");
  assert.equal(login.id, player.id);
  assert.notEqual(login.secret, player.secret);
  const auth = [login.id, login.secret];
  for (const invalid of [player.secret, await scalar('public.session_hash($1)',[login.secret])])
    assert.equal((await scalar('public.my_status($1,$2)',[player.id,invalid])).err,'wrong');
  assert.equal((await scalar("public.login('Test123','incorrect')")).err,'wrong');
  const projects = {cs50:0,frontend:0,backend:0,mobile:0};
  const saved = {v:1,acc:player.id,day:1,coins:30,energy:100,codeLevel:0,inv:[],rocks:[],plots:[],
    projects,xp:{...projects,fullstack:0},stars:100,demoDone:false};
  for (const patch of [{acc:null},{coins:-1},{energy:101},{demoDone:true},{xp:{}}]) {
    assert.equal(await scalar('public.save_progress($1,$2,$3)',[...auth,{...saved,...patch}]),false);
  }
  assert.equal(await scalar('public.save_progress($1,$2,$3)',[...auth,saved]), true);
  assert.equal((await scalar('public.load_progress($1,$2)',auth)).save.stars,100);
  assert.equal(await scalar('(select max(score) from public.verified_scores)'),null);
  const start = kind => scalar('public.start_quiz($1,$2,$3)', [...auth,kind]);
  const finish = (r, a) => scalar('public.finish_quiz($1,$2,$3,$4)', [...auth,r.id,a]);
  const key = r => scalar('(select answer_key from valley_private.quiz_rounds where round_id=$1)', [r.id]);
  const wrong = x => (x+1)%4;
  for (const role of ['anon','authenticated']) {
    for (const fn of ['submit_score','submit_hack']) {
      assert.equal(await scalar(`has_function_privilege('${role}','public.${fn}(uuid,text,text,integer,text)','EXECUTE')`), false);
    }
    assert.equal(await scalar(`has_table_privilege('${role}','valley_private.quiz_rounds','SELECT')`), false);
  }
  assert.equal((await scalar("public.start_quiz($1,'invalid','demo')",[player.id])).err,'denied');
  await db.query("insert into public.scores(id,secret,nick,score) values ($1,$2,'Test123',999999)",auth);
  await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/verified.sql'),'utf8'));
  await install(db);
  await db.exec('set role anon');
  const anonymous = await start('demo');
  assert.equal((await finish(anonymous,[0,0])).err,'answers');
  assert.equal(await scalar('(select max(score) from public.verified_scores)'),null);
  await db.exec('reset role');
  for (let n=0;n<=3;n++) {
    const r = await start('demo');
    assert.equal(r.deck.length,3);
    const a = (await key(r)).map((x,i) => i<n ? x : wrong(x));
    const result = await finish(r,a);
    assert.equal(result.score,n<2 ? 0 : 150+n*60);
    assert.equal((await finish(r,a)).err,'round');
    assert.equal(await scalar('(select max(score) from public.verified_scores)'), n<2 ? null : result.score);
  }
  assert.equal(await scalar('(select score from valley_private.legacy_results)'),999999);
  const bad = await start('demo');
  assert.equal((await finish(bad,[1,null,8])).err,'answers');
  const expired = await start('hack');
  await db.exec("update valley_private.quiz_rounds set issued=now()-interval '5 minutes'");
  assert.equal((await finish(expired,[1])).err,'expired');
  const h = await start('hack');
  const v = (await key(h)).slice(0,9);
  v[6]=wrong(v[6]);
  assert.equal((await finish(h,v)).score,2300);
  assert.equal(await scalar('(select max(score) from public.verified_hack)'),2300);
  await db.exec(fs.readFileSync(path.join(__dirname,'limits.sql'),'utf8'));
  await install(db);
  await require('./access.cjs')(db,auth,scalar,start);
  await db.exec('update public.players set banned=true');
  assert.equal(await scalar('(select count(*)::int from public.chat_public)'),0);
  assert.equal((await start('demo')).err,'denied');
  assert.equal(await scalar('(select max(score) from public.verified_scores)'),null);
  await db.close();
  console.log('PASS PostgreSQL migrations, roles, accounts, scoring, one-use rounds, expiry and moderation');
}
module.exports.test = test;
if (require.main === module) test().catch(e => { console.error(e.message, e.where, e.position, e.stack?.slice(0,400)); process.exitCode=1; });
