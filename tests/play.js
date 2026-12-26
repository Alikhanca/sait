// Игровой сценарий из 20 шагов: дом, карта, шахта, город, разговор, лавочка, сон.
// После каждого шага печатается состояние героя и игры одной строкой.
//   node tests/play.js                   — пройти сценарий и проверить, что нет ошибок на странице
//   node tests/play.js --against HEAD~1  — пройти его на обеих версиях и сравнить состояния шаг за шагом
const { browser, startGame, checkout, args } = require('./lib');

async function play(root) {
  const { b, ctx } = await browser({root});
  const errors = [], log = [];
  const { p, step } = await startGame(ctx, root, m => errors.push(m));
  const snap = async tag => log.push(tag + ' ' + await p.evaluate(() => {
    const G = CV.game, P = G.player, s = CV.state;
    return JSON.stringify({ x: Math.round(P.x * 10) / 10, y: Math.round(P.y * 10) / 10, dir: P.dir, sit: !!P.sit, home: G.home, cave: G.cave && G.cave.floor, area: G.area && G.area.id,
      day: s.day, min: Math.round(s.minutes), en: s.energy, pet: [Math.round(G.pet.x), Math.round(G.pet.y)],
      modals: CV.ui.stack.map(m => m.el.className).join('|'), sleep: document.querySelector('#sleep').className });
  }));
  const key = async (k, ms) => { await p.keyboard.down(k); await step(ms || 100); await p.keyboard.up(k); await step(100); };
  const go = async (fn, ms) => { await p.evaluate(fn); await step(ms || 1200); };

  await snap('start');
  await p.evaluate(() => { CV.state.pet = true; CV.state.minutes = 12 * 60; CV.state.weather = { day: CV.state.day, w: 'clear', v: 3 }; });
  await go(() => CV.game.leaveHome()); await snap('leaveHome');
  await go(() => CV.game.enterHome()); await snap('enterHome');
  await go(() => CV.game.leaveHome());
  await key('KeyM'); await snap('mapOpen'); await key('KeyM'); await snap('mapClosedM');
  await key('KeyM'); await p.click('[data-x]'); await step(300); await snap('mapClosedBtn');
  await go(() => CV.game.enterCave()); await snap('cave1');
  await go(() => CV.game.goDown()); await snap('cave2NoPickaxe');
  await go(() => CV.game.goUp()); await snap('caveOut');
  await go(() => CV.game.enterArea('city'), 1500); await snap('city');
  await key('KeyM'); await snap('cityMap'); await key('KeyM');
  await go(() => CV.game.leaveArea(), 1500); await snap('cityBack');
  await go(() => { const n = CV.game.people().find(n => n.id === 'aidar'), P = CV.game.player; P.x = n.x; P.y = n.y + 14; P.dir = 3; }, 200);
  await key('KeyE'); await step(500); await snap('talkAidar');
  await go(() => CV.ui.closeAll(), 300);
  await go(() => { const b = CV.world.objects.find(o => o.img === CV.spr.bench), P = CV.game.player; P.x = b.x + 15; P.y = b.y + 14; P.dir = 3; }, 200);
  await key('KeyE'); await step(300); await snap('sit');
  await step(9000); await snap('sitRest');
  await key('ArrowDown', 200); await snap('standUp');
  await go(() => CV.game.goSleep(), 500); await snap('sleepTooEarly');
  await go(() => { CV.state.minutes = 22 * 60; CV.game.goSleep(); }, 1000); await snap('sleepAt22');
  await step(9000); await snap('morning');
  await go(() => CV.ui.closeAll(), 500);
  await go(() => CV.game.leaveHome());
  await go(() => { CV.state.minutes = 26 * 60 - 1; }, 9000); await snap('faintAt2am');
  await b.close();
  const assert = require('node:assert/strict');
  const states = Object.fromEntries(log.map(l=>[l.split(' ')[0], JSON.parse(l.slice(l.indexOf(' ')+1))]));
  assert.equal(states.leaveHome.home,false);
  assert.equal(states.enterHome.home,true);
  assert.equal(states.cave1.cave,1);
  assert.equal(states.city.area,'city');
  assert.equal(states.morning.day,2);
  assert.equal(states.faintAt2am.day,3);
  return { errors, log };
}

(async () => {
  const a = args();
  const now = await play(a.root);
  // Run the current educational regression suite even when comparing old movement logs.
  await require('./verified.cjs').test();
  await require('./education.cjs')();
  now.errors.forEach(e => console.log('ОШИБКА', e));
  if (!a.against) {
    now.log.forEach(l => console.log(l));
    console.log(`шагов: ${now.log.length}, ошибок на странице: ${now.errors.length}`);
    process.exit(now.errors.length ? 1 : 0);
  }
  const old = await play(checkout(a.against));
  let diff = 0;
  now.log.forEach((l, i) => {
    if (l === old.log[i]) return console.log('совпадает  ' + l.split(' ')[0]);
    diff++; console.log('ОТЛИЧАЕТСЯ ' + l.split(' ')[0] + '\n  было:  ' + old.log[i] + '\n  стало: ' + l);
  });
  console.log(`\nотличаются ${diff} шагов из ${now.log.length}, ошибок на странице: ${now.errors.length} (было ${old.errors.length})`);
  process.exit(diff || now.errors.length ? 1 : 0);
})();
