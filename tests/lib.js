// Общая часть тестов: браузер, в котором время и случайность под контролем.
// Math.random — с фиксированным зерном, таймеры и requestAnimationFrame идут только по window.__step(ms),
// поэтому два прогона одной версии игры дают одинаковые кадры до пикселя.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

const REPO = path.resolve(__dirname, '..');

function deterministic() {
  let x = 123456789;
  Math.random = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e9) / 1e9; };
  let T0 = 0, id = 1, raf = []; const q = [];
  performance.now = () => T0; Date.now = () => 1765627200000 + T0;
  window.setTimeout = (f, ms, ...a) => { const i = id++; q.push({ i, t: T0 + (ms || 0), f, a }); return i; };
  window.setInterval = (f, ms, ...a) => { const i = id++; q.push({ i, t: T0 + ms, f, a, ev: Math.max(ms || 0, 1) }); return i; };
  window.clearTimeout = window.clearInterval = i => { const k = q.findIndex(e => e.i === i); if (k >= 0) q.splice(k, 1); };
  window.requestAnimationFrame = f => { raf.push(f); return 1; };
  window.__step = ms => { // прокрутить игру на ms миллисекунд кадрами по 16 мс
    const end = T0 + ms;
    while (T0 < end) {
      T0 += 16;
      for (;;) {
        q.sort((a, b) => a.t - b.t || a.i - b.i);
        const e = q[0]; if (!e || e.t > T0) break;
        if (e.ev) e.t += e.ev; else q.shift();
        if (typeof e.f === 'function') e.f(...e.a);
      }
      const r = raf; raf = []; r.forEach(f => f(T0));
    }
  };
}

// браузер без сети: config.js с ключами подменяется пустым (игра работает офлайн), шрифты не грузятся
async function browser(opts = {}) {
  const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1152, height: 648 }, deviceScaleFactor: 1 }, opts.context));

  await ctx.route(/^https?:/, r => r.abort());
  // Chromium installations may disable file://. Serve only local fixtures, without a listener.
  await ctx.route('http://localhost/**', r => {
    const name = new URL(r.request().url()).pathname;
    if (name === '/js/config.js') return r.fallback();
    if (!/^\/(index\.html|version\.txt|(?:js|lang|css)\/[\w.-]+)$/.test(name)) return r.abort();
    return r.fulfill({ path: path.join(opts.root || REPO, name) });
  });
  if (opts.deterministic !== false) await ctx.addInitScript(deterministic);
  // CV_LANG=en|kk — прогнать тесты на другом языке (переживает localStorage.clear при старте)
  if (process.env.CV_LANG) await ctx.addInitScript(l => localStorage.setItem('capedu-valley-lang', l), process.env.CV_LANG);
  await ctx.route('**/js/config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CV = window.CV || {};' }));
  return { b, ctx };
}

// открыть игру с чистым сохранением и начать новую игру
async function startGame(ctx, root, onError) {
  const p = await ctx.newPage();
  p.on('pageerror', e => onError(e.message));
  const url = 'http://localhost/index.html';
  await p.goto(url); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('cv-mode', 'multi'); }); await p.goto(url);
  // сохранение прошлой страницы может записаться уже после clear(): тогда «Играть» спросит «Новая игра?» вместо имени
  await p.evaluate(async () => { await CV.saveReady; await CV.clearSave(); });
  const step = ms => p.evaluate(ms => __step(ms), ms);
  await step(1500);
  const menu = await p.$('canvas').then(c => c.screenshot());
  await p.click('#btn-play'); await p.fill('.ask input', 'Тест'); await p.click('[data-go]');
  await step(2500);
  return { p, step, menu };
}

// --against <коммит>: выложить ту версию игры во временную папку, чтобы сравнить с текущей
function checkout(ref) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-' + ref.replace(/\W/g, '_') + '-'));
  execSync(`git archive ${ref} | tar -x -C "${dir}"`, { cwd: REPO, shell: '/bin/bash' });
  return dir;
}

function args() {
  const a = process.argv.slice(2), o = { root: REPO };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--against') o.against = a[++i];
    else if (a[i] === '--root') o.root = path.resolve(a[++i]);
    else if (a[i] === '--out') o.out = path.resolve(a[++i]);
    else o.rest = (o.rest || []).concat(a[i]);
  }
  return o;
}

module.exports = { REPO, browser, startGame, checkout, args };
