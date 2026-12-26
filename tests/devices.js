// Проверка на телефонах и на слабом компьютере.
//   node tests/devices.js
// Телефоны: меню и игра помещаются в экран, кнопки не наезжают друг на друга, джойстик двигает героя, E открывает разговор.
// Слабый ПК: процессор замедлен в 4 и 6 раз (как у старого школьного компьютера), считаем кадры в секунду
// в долине и в городе. Время здесь настоящее, не подменённое, — иначе кадры не посчитать.
const fs = require('fs');
const path = require('path');
const { devices } = require('playwright');
const { browser, args } = require('./lib');

const PHONES = [
  ['iPhone SE', 'iphone_se', devices['iPhone SE']],
  ['iPhone 13', 'iphone_13', devices['iPhone 13']],
  ['iPhone 13 лёжа', 'iphone_13_land', devices['iPhone 13 landscape']],
  ['Galaxy S9+', 'galaxy_s9', devices['Galaxy S9+']],
  ['iPad Mini', 'ipad_mini', devices['iPad Mini']],
];
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(ctx, root, errors, tag) {
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(tag + ': ' + e.message));
  const url = 'http://localhost/index.html';
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cv-mode', 'multi'); }); await p.goto(url);
  await wait(800);
  return p;
}
async function start(p) {
  await p.click('#btn-play'); await p.fill('.ask input', 'Тест'); await p.click('[data-go]');
  await wait(1500);
  await p.evaluate(() => { CV.ui.closeAll(); if (CV.game.home) CV.game.leaveHome(); });
  await wait(1200);
}
// видимые элементы интерфейса, которые вылезают за экран или наезжают друг на друга
const layout = () => {
  const W = innerWidth, H = innerHeight, out = [], boxes = [];
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.hidden') ? r : null; };
  const name = el => el.id ? '#' + el.id : '.' + [...el.classList].join('.');
  for (const el of document.querySelectorAll('#hud > *, #hotbar, #touch > *, .menu-screen button, .corner')) {
    const r = vis(el); if (!r) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) out.push(`${name(el)} за краем экрана`);
  }
  // наезжать друг на друга не должны сами панели и кнопки (обёртки во всю ширину экрана не в счёт)
  for (const el of document.querySelectorAll('.hud-time, .hud-right, .hud-quests, #hotbar, .hud-buttons button, #touch > *, .menu-screen button, .corner, .menu-top')) {
    const r = vis(el); if (r) boxes.push([name(el), r, el]);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const [a, A, ea] = boxes[i], [b, B, eb] = boxes[j];
    if (ea.contains(eb) || eb.contains(ea)) continue;
    if (A.left < B.right - 2 && B.left < A.right - 2 && A.top < B.bottom - 2 && B.top < A.bottom - 2 ) out.push(`${a} наезжает на ${b}`);
  }
  return out;
};

(async () => {
  const a = args(), out = a.out || path.join(__dirname, 'out', 'devices');
  fs.mkdirSync(out, { recursive: true });
  const errors = []; let problems = 0;

  console.log('Телефоны и планшет');
  for (const [name, file, dev] of PHONES) {
    const { b, ctx } = await browser({ root:a.root, deterministic: false, context: dev });
    const p = await open(ctx, a.root, errors, name);
    const menuIssues = await p.evaluate(layout);
    await p.screenshot({ path: path.join(out, file + '_menu.png') });
    await start(p);
    const touchOn = await p.evaluate(() => !document.querySelector('#touch').classList.contains('hidden'));
    const gameIssues = await p.evaluate(layout);
    // джойстик: тянем вправо полсекунды
    const joy = await (await p.$('#joy')).boundingBox(), x0 = await p.evaluate(() => CV.game.player.x);
    const cx = joy.x + joy.width / 2, cy = joy.y + joy.height / 2;
    await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 45, cy, { steps: 3 }); await wait(600); await p.mouse.up();
    const moved = Math.round(await p.evaluate(() => CV.game.player.x) - x0);
    // кнопка E у Айдара открывает разговор
    await p.evaluate(() => { const n = CV.game.people().find(n => n.id === 'aidar'), P = CV.game.player; P.x = n.x; P.y = n.y + 14; P.dir = 3; });
    await wait(300);
    await p.tap('#t-act'); await wait(500);
    const talk = await p.evaluate(() => CV.ui.stack.length > 0);
    await p.screenshot({ path: path.join(out, file + '_talk.png') });
    await p.evaluate(() => CV.ui.closeAll()); await wait(300);
    // кнопки M / сундук / пауза не закрыты другими элементами
    const covered = await p.evaluate(() => [...document.querySelectorAll('.hud-buttons button')].filter(el => { const r = el.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !el.contains(t); }).map(el => el.textContent.trim() || el.title));
    if (covered.length) gameIssues.push('кнопки закрыты сверху: ' + covered.join(', '));
    await p.screenshot({ path: path.join(out, file + '_game.png') });
    const issues = [...menuIssues.map(s => 'меню: ' + s), ...gameIssues.map(s => 'игра: ' + s)];
    if (!touchOn) issues.push('сенсорные кнопки не показались');
    if (moved <= 5) issues.push('джойстик не сдвинул героя');
    if (!talk) issues.push('кнопка E не открыла разговор');
    problems += issues.length;
    const v = dev.viewport;
    console.log(`  ${name} (${v.width}×${v.height}): ${issues.length ? 'ПРОБЛЕМЫ — ' + issues.join('; ') : 'всё на месте'}; джойстик сдвинул героя на ${moved} px`);
    await b.close();
  }

  console.log('Слабый компьютер (1366×768, процессор замедлен)');
  for (const slow of [1, 4, 6]) {
    const { b, ctx } = await browser({ root:a.root, deterministic: false, context: { viewport: { width: 1366, height: 768 } } });
    const p = await open(ctx, a.root, errors, 'cpu×' + slow);
    const cdp = await ctx.newCDPSession(p);
    await start(p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    const fps = async () => {
      await wait(1500); // дать кэшам сезонной графики собраться
      return p.evaluate(() => new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(f); else res(Math.round(n / ((performance.now() - t0) / 1000))); }; requestAnimationFrame(f); }));
    };
    const valley = await fps();
    await p.evaluate(() => CV.game.enterArea('city')); const city = await fps();
    console.log(`  процессор ×${slow}: долина ${valley} кадров/с, город ${city} кадров/с${Math.min(valley, city) < 20 ? '  ← мало' : ''}`);
    if (slow === 6) await p.screenshot({ path: path.join(out, 'slow_pc_city.png') });
    await b.close();
  }
  errors.forEach(e => console.log('ОШИБКА', e));
  console.log(`\nСнимки: ${out}; проблем с экраном: ${problems}, ошибок на странице: ${errors.length}`);
  process.exit(problems || errors.length ? 1 : 0);
})();
