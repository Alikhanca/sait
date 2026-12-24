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
    await p.goto(require('node:url').pathToFileURL(REPO+'/index.html').href);
    const step = ms => p.evaluate(ms=>__step(ms),ms);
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
    await p.click('#btn-play');
    await step(2500);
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
    assert.deepEqual(errors,[]);
    console.log('PASS garden, retry, rewards, PostgreSQL-backed Demo Day and hack rankings', results);
  } catch(e) {
    console.error(errors);
    for (const p of ctx.pages()) console.log(await p.evaluate(()=>document.body.innerText.slice(-350)).catch(()=>{}));
    throw e;
  } finally { await b.close(); await db.close(); }
}
test().catch(e=>{ console.error(e.message,e.stack?.slice(0,450)); process.exitCode=1; });
