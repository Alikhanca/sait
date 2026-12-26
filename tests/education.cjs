// Browser + disposable PostgreSQL. No requests reach Supabase.
const assert = require('node:assert/strict');
const { browser, REPO } = require('./lib');
const setup = require('./verified.cjs');

async function test() {
  const db = await setup();
  const { b, ctx } = await browser();
  const errors = [], results = [];
  const url = 'https://local.invalid';
  const headers = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*', 'access-control-allow-methods':'GET,POST,OPTIONS' };
  try {
    await ctx.route('**/js/config.js', r => r.fulfill({ contentType:'text/javascript',
      body: `window.CV.SUPABASE={url:'${url}',key:'sb_publishable_test'}` }));
    await ctx.route(url + '/**', async route => {
      const req = route.request(), fn = new URL(req.url()).pathname.split('/').pop();
      if (req.method()==='OPTIONS') return route.fulfill({status:204,headers});
      const args = req.postDataJSON() || {};
      let json = [];
      try {
        if (['verified_hack','verified_scores','ghosts_public'].includes(fn)) {
          json = (await db.query('select * from public.' + fn)).rows;
        } else if (['register','start_quiz','finish_quiz','my_status','save_progress'].includes(fn)) {
          if (fn==='finish_quiz') assert.deepEqual(Object.keys(args).sort(), ['p_answers','p_id','p_round','p_secret']);
          const params = Object.keys(args).map((k,i) => k + ' => $' + (i+1)).join(',');
          json = (await db.query('select public.'+fn+'('+params+') as v',Object.values(args))).rows[0].v;
          if (fn==='finish_quiz') results.push(json.score);
        } else if (fn.startsWith('submit_')) throw Error('Unexpected '+fn);
      } catch (e) { errors.push(fn+' '+e.message); }
      await route.fulfill({json,headers}).catch(()=>{});
    });
    await ctx.addInitScript(()=>localStorage.setItem('cv-mode','multi'));
    const p = await ctx.newPage();
    p.on('pageerror', e=>errors.push(e.message));
    await p.goto('http://localhost/index.html');
    const step = ms => p.evaluate(ms=>__step(ms),ms);
    await p.evaluate(()=>CV.saveReady);
    await step(1600);
    p.setDefaultTimeout(5500);
    const ev = fn => p.evaluate(fn);
    // The game's deterministic timer does not advance during network I/O.
    const until = async fn => {
      for (let i=0;i<100;i++) {
        if (await ev(fn)) return;
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      assert.fail('Network result did not arrive: '+fn);
    };
    assert.equal(await ev(()=>CV.net.mode),'supa');
    const reg = await ev(()=>CV.net.register('Test123','sample-test-pass'));
    assert.ok(reg.ok, JSON.stringify([reg, errors]));
    assert.equal(await ev(()=>localStorage.getItem('cv-acc')),null);
    await p.click('#btn-play');
    await step(2500);
    assert.match(await p.locator('#h-quests').innerText(),/1\/2/);
    await p.keyboard.press('l');
    await p.click('[data-measure]');
    await p.click('[data-start]');
    for (const j of [1,0,0,1]) await p.click('[data-choice="'+j+'"]');
    assert.equal(await ev(()=>CV.state.measure.pre),4);
    assert.equal(await p.locator('[data-start]').count(),0);
    await ev(()=>{
      CV.ui.closeAll();
      const s=CV.state;
      const saved=s.course;
      s.course={done:{algo:1},learned:{algo:true}};
      CV.learning.open();
      s.course=saved;
    });
    await p.click('[data-start]');
    for (const j of [1,2,0,2]) await p.click('[data-choice="'+j+'"]');
    assert.equal(await ev(()=>CV.state.measure.post),4);
    assert.ok(await ev(()=>CV.report.rows().some(r=>r[0]===CV.learning.title && r[2]==='0')));
    await ev(()=>CV.ui.closeAll());
    const checks = await ev(()=>{
      const {tasks,accepts} = CV.mini.sqlCheck;
      const expected = [[1,1,0,0],[2,2,0,0],[2,0,1,2],[4,4,0,0],[1,5,1,1],[3,3,0,0],[1,6,3,0]];
      let checked = 0;
      tasks.forEach((task,k)=>{
        for (let s=0;s<5;s++) for (let w=0;w<7;w++) for (let o=0;o<4;o++) for (let l=0;l<3;l++) {
          const valid = expected[k].every((x,i)=> i===2 && [0,1,5].includes(k) || x===[s,w,o,l][i]);
          if (accepts(task,[s,w,o,l])!==valid) throw Error('SQL mismatch '+[k,s,w,o,l]);
          checked++;
        }
      });
      const T = CV.teacher, k = {students:[],res:{},name:'A'};
      const a = T.summary(CV.state), b = {...a, studentId:crypto.randomUUID(),stars:15};
      for (const row of [a,b,{...a,at:a.at+1,stars:45},a]) T.addResult(k,T.fromText(T.toCode(row)));
      const legacy = {students:[],res:{}};
      for (const row of [a,b,b]) T.addResult(legacy,{...row,studentId:undefined});
      return [checked,k.students.length, ...T.classRows(k).slice(1).map(row=>row.at(-6)),legacy.students.length];
    });
    assert.deepEqual(checks,[2940,2,45,15,2]);
    const hints = await ev(()=>{
      CV.ui.closeAll();
      CV.codeGarden.open();
      const editor = document.querySelector('.mg-code textarea'), button = document.querySelector('[data-hint]');
      editor.value = '// own work';
      editor.dispatchEvent(new Event('input'));
      const en = CV.state.energy;
      button.click(); button.click();
      const a = [editor.value, en-CV.state.energy, CV.teacher.summary(CV.load()).hints, CV.state.codeLevel];
      CV.ui.closeAll();
      return a;
    });
    assert.deepEqual(hints,['// own work',10,1,0]);
    await ev(()=>CV.ui.closeAll());
    await p.keyboard.press('l');
    assert.equal(await p.locator('.study [data-study]').count(),5);
    for (const [i,cls] of ['lesson','plan','mg-code','mg-sql','mg-bug'].entries()) {
      await p.click(`.study [data-study="${i}"]`);
      assert.equal(await p.evaluate(c=>CV.ui.top().el.classList.contains(c),cls),true,cls);
      await ev(()=>CV.ui.close());
    }
    await p.click('.study [data-x]');
    assert.equal(await ev(()=>CV.paused),false);
    await ev(()=>CV.ui.pause());
    await p.click('[data-a="study"]');
    await p.click('.study [data-x]');
    const ghosts = await ev(()=>{
      const G=CV.codeGarden;
      const levels=Object.fromEntries(G.LEVELS.map(l=>[l.id,G.ghostFor(l)]));
      const parse=()=>Object.keys(CV.net.parseGhost('test',{nick:'Test',levels}).levels);
      const valid=parse();
      levels[5].acts.pop();
      levels[6].h++;
      return [valid,parse()];
    });
    assert.deepEqual(ghosts,[['1','2','3','4','5','6'],['1','2','3','4']]);
    assert.equal(await ev(()=>CV.validSave({...CV.state, stars:-10})),false);
    await ev(()=>{
      CV.state.projects = {cs50:1,frontend:1,backend:1,mobile:1};
      CV.checkAch(); // credit the four projects before measuring failed attempts
      CV.state.stars = 900000;
      CV.mini.demo();
    });
    for (let n=0;n<=2;n++) {
      await p.waitForSelector('.quiz .opt');
      for (let i=0;i<3;i++) {
        await p.evaluate(ok=>{
          const q = document.querySelector('.quiz .q').textContent;
          const a = CV.mini.banks.FULL.find(x=>x.q===q).o[0];
          const opts = [...document.querySelectorAll('.quiz .opt')];
          opts.find(btn=>(btn.textContent.slice(2).trim()===a)===ok).click();
        }, i<n);
        await step(1550);
      }
      if (n<2) {
        assert.deepEqual(await ev(()=>[CV.state.demoDone,CV.state.stars,CV.state.coins]),[false,900000,30]);
        await p.click('.result [data-r]');
      }
    }
    assert.deepEqual(await ev(()=>[CV.state.demoDone,CV.state.demoBest,CV.state.demoAttempts,CV.state.xp.fullstack]),[true,2,3,160]);
    assert.ok(await ev(()=>CV.state.stars>900000));
    await until(()=>CV.net.rows[0]?.score===270);
    await ev(()=>{ CV.ui.closeAll(); CV.hack.start(false); });
    await p.waitForSelector('.mg-hack .opt');
    await ev(()=>{document.querySelector('.mg-hack .opt').click(); document.querySelector('.mg-hack [data-exit]').click();});
    await until(()=>CV.net.hackRows.length===1);
    assert.deepEqual(results.slice(0,3),[0,0,270]);
    assert.equal(results.length,4);
    const report = await ev(()=>{
      const T = CV.teacher, data = T.summary(CV.state);
      const ok = T.fromText(T.toCode(data));
      const bad = T.fromText(T.toCode({...data, xp: [-1]}));
      const table = T.classRows({students:[data.name],name:'Test',res:{[T.norm(data.name)]:data}});
      CV.ui.closeAll();
      T.open();
      return [ok.hints,ok.demoBest,ok.attempts,bad,table[1].length===table[0].length,
        table[1].at(-1) === _t("Локальный отчёт без проверки сервером"),document.body.textContent.includes('270')];
    });
    assert.deepEqual(report,[1,2,3,null,true,true,true]);
    await ctx.route(url+'/rest/v1/rpc/start_quiz', route=>route.abort());
    await ev(()=>{ CV.ui.closeAll(); CV.hack.start(false); });
    await p.waitForSelector('.mg-hack .opt');
    await ev(()=>{ document.querySelector('.mg-hack .opt').click(); document.querySelector('.mg-hack [data-exit]').click(); });
    await step(300);
    assert.equal(results.length,4);
    await ev(()=>CV.net.flushSave());
    assert.equal((await db.query("select save->>'demoDone' as completed from public.players")).rows[0].completed,'true');
    const previous = await ev(async()=>{
      CV.save();
      await CV.flushLocal();
      const valid = CV.load();
      localStorage.setItem('capedu-valley-save-v1',JSON.stringify({...valid,coins:999999}));
      return valid.coins;
    });
    await p.reload();
    assert.equal(await ev(async()=>{await CV.saveReady;return CV.load().coins;}),previous);
    await ev(async()=>{
      const db = await new Promise(resolve=>{
        const r=indexedDB.open('capedu-device-v2');
        r.onsuccess=()=>resolve(r.result);
      });
      await new Promise(resolve=>{
        const tx=db.transaction('saves','readwrite');
        const st=tx.objectStore('saves'), req=st.get('current');
        req.onsuccess=()=>st.put({...req.result,text:req.result.text+' '},'current');
        tx.oncomplete=resolve;
      });
      db.close();
    });
    await p.reload();
    assert.deepEqual(await ev(async()=>{await CV.saveReady;return [CV.saveWarning,CV.load()];}),[true,null]);
    assert.deepEqual(errors,[]);
    console.log('PASS 2940 SQL cases, namesakes, save integrity, garden, retries, cloud scoring', results);
  } catch(e) {
    console.error(errors);
    for (const p of ctx.pages()) console.log(await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>{}));
    throw e;
  } finally { await b.close(); await db.close(); }
}
module.exports = test;
if (require.main === module) test().catch(e=>{ console.error(e.message,e.stack?.slice(0,450)); process.exitCode=1; });
