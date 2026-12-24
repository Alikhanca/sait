// Снимки 27 игровых сцен и 2 экранов меню: сезоны, ночь, каток, город, остров, шахта, дом, карты.
//   node tests/scenes.js                    — снимки текущей версии в tests/out/scenes
//   node tests/scenes.js --against HEAD~1   — снять обе версии и сравнить кадры попиксельно
//   node tests/scenes.js 07_city_day        — только сцены, в имени которых есть эта строка
const fs = require('fs');
const path = require('path');
const { browser, startGame, checkout, args } = require('./lib');

const SCENES = [
  ['01_spring_day', { day: 1, t: 12, at: 'fountain' }],
  ['01b_mentors_at_work', { day: 1, t: 11, at: [180, 262] }],
  ['02_summer_night', { day: 8, t: 21.5, at: 'huts' }],
  ['03_autumn_eve_rain', { day: 15, t: 18.5, rain: true, at: 'fountain' }],
  ['04_winter_medeu', { day: 22, t: 14, at: 'medeu', run: 6000 }],
  ['05_spring_court', { day: 2, t: 15, at: 'medeu', run: 6000 }],
  ['06_winter_night', { day: 23, t: 20.5, at: 'fountain' }],
  ['06c_winter_yolka_gifts', { day: 23, t: 17, at: 'yolka', gifts: true }],
  ['06d_spring_fountain_gifts', { day: 3, t: 12, at: 'yolka', gifts: true }],
  ['06f_autumn_fountain_gifts', { day: 17, t: 12, at: 'yolka', gifts: true }],
  ['06e_summer_city_fountain_gifts', { day: 10, t: 12, go: 'city', at: [576, 404], gifts: true }],
  ['06b_home_outside_night', { day: 5, t: 21, at: 'home' }],
  ['07_city_day', { day: 3, t: 13, go: 'city' }],
  ['07b_city_teamlead', { day: 3, t: 11, go: 'city', at: [200, 336] }],
  ['08_city_night', { day: 3, t: 22, go: 'city' }],
  ['08b_city_huts_night', { day: 3, t: 21.6, go: 'city', at: 'cityhut', k: 2 }],
  ['08c_city_bld_eve', { day: 3, t: 18.5, go: 'city', at: 'citybld', k: 1 }],
  ['09_city_winter', { day: 24, t: 15, go: 'city' }],
  ['09b_city_yolka_gifts', { day: 24, t: 17, go: 'city', at: [576, 404], gifts: true }],
  ['10_city_rain', { day: 9, t: 17, rain: true, go: 'city' }],
  ['11_island', { day: 4, t: 11, go: 'island' }],
  ['12_cave1', { day: 4, t: 11, go: 'cave' }],
  ['13_cave2', { day: 4, t: 11, go: 'cave2' }],
  ['14_home_night', { day: 5, t: 20, go: 'home' }],
  ['15_home_day_rain', { day: 6, t: 10, rain: true, go: 'home' }],
  ['16_map_valley', { day: 1, t: 12, at: 'fountain', map: true }],
  ['17_map_city', { day: 3, t: 13, go: 'city', map: true }],
];

async function shoot(root, out, only) {
  fs.mkdirSync(out, { recursive: true });
  const { b, ctx } = await browser();
  await ctx.addInitScript(() => { if (!localStorage.getItem('cv-mode')) localStorage.setItem('cv-mode', 'multi'); });
  const errors = [];
  if (!only || only.some(s => '00b_menu_night'.includes(s))) { // меню: солнце утащили за горизонт — наступает ночь
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push('00b_menu_night: ' + e.message));
    await p.goto('file://' + path.join(root, 'index.html'));
    const step = ms => p.evaluate(ms => __step(ms), ms);
    await step(1500);
    const c = await (await p.$('canvas')).boundingBox();
    await p.mouse.move(c.width * 0.2648, c.height * 0.3248); await p.mouse.down(); await step(100);
    for (let i = 1; i <= 10; i++) { await p.mouse.move(c.width * (0.2648 + 0.07 * i), c.height * (0.3248 + 0.06 * i)); await step(50); }
    await p.mouse.up(); await step(8000);
    fs.writeFileSync(path.join(out, '00b_menu_night.png'), await (await p.$('canvas')).screenshot());
    await p.close();
  }
  for (const [name, o] of SCENES) {
    if (only && !only.some(s => name.includes(s))) continue;
    const { p, step, menu } = await startGame(ctx, root, m => errors.push(name + ': ' + m));
    if (!only || only.some(s => '00_menu'.includes(s))) fs.writeFileSync(path.join(out, '00_menu.png'), menu);
    await p.evaluate(o => { // день, время и погода сцены
      const s = CV.state; CV.ui.closeAll();
      s.day = o.day; s.minutes = o.t * 60; s.bedCall = s.bedCall2 = s.day;
      s.weather = o.rain ? { day: s.day, w: 'rain', v: 3, from: 0, to: 3000 } : { day: s.day, w: 'clear', v: 3 };
      s.pet = true; CV.village.reset();
    }, o);
    await p.evaluate(() => { const G = CV.game; if (G.home) G.leaveHome(); else if (G.cave) G.goUp(); else if (G.area) G.leaveArea(); });
    await step(1200);
    await p.evaluate(go => { const G = CV.game; if (go === 'city' || go === 'island') G.enterArea(go); else if (go === 'cave' || go === 'cave2') G.enterCave(); else if (go === 'home') G.enterHome(); }, o.go);
    await step(1200);
    if (o.go === 'cave2') { await p.evaluate(() => CV.game.goDown()); await step(1200); }
    await p.evaluate(o => { // куда встать
      const P = CV.game.player, W = CV.world, A = CV.game.area;
      if (o.at === 'huts') { const h = Object.values(W.huts); P.x = h[2].door.x; P.y = h[2].door.y + 30; }
      else if (o.at === 'medeu') { P.x = W.medeu.x + W.medeu.w / 2; P.y = W.medeu.y + W.medeu.h + 20; }
      else if (o.at === 'yolka') { P.x = W.fountain.x; P.y = W.fountain.y + 22; P.dir = 3; }
      else if (o.at === 'fountain') { P.x = W.fountain.x; P.y = W.fountain.y + 40; }
      else if (o.at === 'home') { const d = W.buildings.home.door; P.x = d.x; P.y = d.y + 30; }
      else if (o.at === 'cityhut') { const h = A.objects.filter(o => o.hut)[o.k]; P.x = h.x + 30; P.y = h.y + h.img.height + 20; }
      else if (Array.isArray(o.at)) { P.x = o.at[0]; P.y = o.at[1]; }
      else if (o.at === 'citybld') { const h = A.objects.filter(o => o.kind === 'bld' && !o.hut)[o.k]; P.x = h.x + 40; P.y = h.y + h.img.height + 20; }
    }, o);
    if (o.gifts) await p.evaluate(tr => { // выполнить два сезонных задания — у ёлки или фонтана два подарка
      if (!CV.seasonTasks || !CV.seasonTasks.active()) return; // в старых версиях игры сезонных заданий нет (или нет в этом сезоне)
      const s = CV.state, A = CV.game.area, ppl = A ? A.npcs : CV.village.list;
      CV.seasonTasks.current(tr).slice(0, 2).forEach(t => {
        if (t.c) s[t.c] = (s[t.c] || 0) + t.need;
        else if (t.greet) ppl.slice(0, t.need).forEach(n => CV.friends.met(n));
        else CV.reward(t.xp ? { xp: { [t.xp]: t.need } } : { [t.coins ? 'coins' : 'stars']: t.need });
      });
    }, o.go === 'city' ? 'city' : 'valley');
    await step(o.run || 3000);
    if (o.map) { await p.evaluate(() => CV.game.showMap()); await step(500); }
    const m = await p.$('.map-cv');
    fs.writeFileSync(path.join(out, name + '.png'), await (m || await p.$('canvas')).screenshot());
    await p.close();
  }
  await b.close();
  return errors;
}

(async () => {
  const a = args(), out = a.out || path.join(__dirname, 'out', 'scenes');
  if (!a.against) {
    const errs = await shoot(a.root, out, a.rest);
    errs.forEach(e => console.log('ОШИБКА', e));
    console.log(`Снимки: ${out}; ошибок на странице: ${errs.length}`);
    process.exit(errs.length ? 1 : 0);
  }
  const old = checkout(a.against), oOut = out + '-' + a.against.replace(/\W/g, '_');
  const [e1, e2] = [await shoot(old, oOut, a.rest), await shoot(a.root, out, a.rest)];
  e2.forEach(e => console.log('ОШИБКА', e));
  let diff = 0;
  for (const f of fs.readdirSync(out).filter(f => f.endsWith('.png')).sort()) {
    const A = path.join(oOut, f), B = path.join(out, f);
    const same = fs.existsSync(A) && fs.readFileSync(A).equals(fs.readFileSync(B));
    if (!same) diff++;
    console.log((same ? 'совпадает  ' : 'ОТЛИЧАЕТСЯ ') + f);
  }
  console.log(`\n${a.against}: ${oOut}\nсейчас: ${out}\nотличаются ${diff} кадров, ошибок на странице: ${e2.length} (было ${e1.length})`);
  process.exit(diff || e2.length ? 1 : 0);
})();
