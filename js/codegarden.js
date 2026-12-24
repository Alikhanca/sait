/* CapEdu Valley — Код-сад: игрок пишет функцию tick(plot, ctx) на JavaScript,
   она ухаживает за грядками в симуляции, а потом и в настоящем саду каждую ночь. */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc;

  /* ---------- симуляция: чистая функция, её же исходник уходит в Web Worker ---------- */
  function simulate(level, tick, plan) {
    plan = plan || tick;
    var P = level.plots.map(function (p) { return { stage: p.stage, dry: p.dry }; });
    var trace = [], mistakes = [], missed = [];
    var harvested = 0, seeds = level.seeds == null ? -1 : level.seeds, seedsUsed = 0;
    var count = { water: 0, plant: 0, harvest: 0 };
    function snap() { return P.map(function (p) { return { stage: p.stage, dry: p.dry }; }); }
    var drip = level.drip || [], hold = P.map(function () { return 0; }); // hold — сколько ещё дней грядка остаётся мокрой после капельного полива
    for (var d = 0; d < level.days; d++) {
      var watered = [];
      if (d > 0) P.forEach(function (p, i) {
        if (hold[i] > 0) { hold[i]--; p.dry = false; watered[i] = p.stage >= 0 && p.stage < 4; } // трубка поит и сегодня: растение растёт без ведра
        else p.dry = !(level.rain && level.rain[d] && level.rain[d][i]);
      });
      var water = level.water == null ? -1 : level.water;
      var before = snap(), acts = [], planned = null;
      var mkView = function (p, i) { return Object.freeze({ id: i + 1, row: Math.floor(i / 4) + 1, col: (i % 4) + 1, empty: p.stage < 0, stage: p.stage, dry: p.stage >= 0 && p.dry, ready: p.stage >= 4, drip: !!drip[i] }); };
      if (level.plan) { // режим plan(plots, ctx): один вызов в день, функция сама обходит грядки циклом и возвращает массив действий
        try {
          planned = plan(P.map(mkView), Object.freeze({ day: d + 1, days: level.days, water: water < 0 ? Infinity : water, seeds: seeds < 0 ? Infinity : seeds }));
        } catch (e) { return { error: _t("Ошибка в plan(), день {0}: {1}", (d + 1), (e && e.message ? e.message : e)), trace: trace }; }
        if (!Array.isArray(planned)) return { error: _t("plan() должна вернуть массив действий, например ['water', 'plant', …]. День {0}", (d + 1)), trace: trace };
      }
      for (var i = 0; i < P.length; i++) {
        var p = P[i], n = '#' + (i + 1);
        var view = mkView(p, i);
        var ctx = Object.freeze({ day: d + 1, days: level.days, water: water < 0 ? Infinity : water, seeds: seeds < 0 ? Infinity : seeds });
        var a;
        if (planned) a = planned[i];
        else try { a = tick(view, ctx); } catch (e) {
          return { error: _t("Ошибка в tick() на грядке {0}, день {1}: {2}", n, (d + 1), (e && e.message ? e.message : e)), trace: trace };
        }
        if (a === undefined || a === null || a === '') {
          if (p.stage < 0) missed.push(_t("День {0}: грядка {1} осталась пустой", (d + 1), n));
          else if (p.stage < 4 && p.dry) missed.push(_t("День {0}: грядка {1} осталась сухой", (d + 1), n));
          acts.push(null); continue;
        }
        var bad = null;
        if (a === 'drip') {
          if (!drip[i]) bad = _t("у грядки {0} нет капельной трубки — её поливают обычным 'water'", n);
          else if (p.stage < 0) bad = _t("полил пустую грядку {0}", n);
          else if (p.stage >= 4) bad = _t("подсолнух {0} созрел — его надо собрать, а не поливать", n);
          else if (!p.dry) bad = _t("грядка {0} уже мокрая — вода впустую", n);
          else if (water === 0) bad = _t("вода закончилась, а грядка {0} снова просит полива", n);
          else { watered[i] = true; p.dry = false; hold[i] = 1; if (water > 0) water--; count.water++; }
        } else if (a === 'water') {
          if (p.stage < 0) bad = _t("полил пустую грядку {0}", n);
          else if (p.stage >= 4) bad = _t("подсолнух {0} созрел — его надо собрать, а не поливать", n);
          else if (!p.dry) bad = _t("грядка {0} уже мокрая — вода впустую", n);
          else if (water === 0) bad = _t("вода закончилась, а грядка {0} снова просит полива", n);
          else { watered[i] = true; p.dry = false; if (water > 0) water--; count.water++; }
        } else if (a === 'plant') {
          if (p.stage >= 0) bad = _t("грядка {0} уже занята", n);
          else if (seeds === 0) bad = _t("семена закончились");
          else { p.stage = 0; p.dry = true; if (seeds > 0) seeds--; seedsUsed++; count.plant++; }
        } else if (a === 'harvest') {
          if (p.stage < 4) bad = p.stage < 0 ? _t("на грядке {0} нечего собирать", n) : _t("рано собирать грядку {0} (стадия {1})", n, p.stage);
          else { p.stage = -1; p.dry = true; hold[i] = 0; harvested++; count.harvest++; }
        } else bad = _t("неизвестное действие {0} на грядке {1}. Можно: 'water', 'plant', 'harvest'", JSON.stringify(String(a).slice(0, 20)), n) + (drip.length ? ", 'drip'" : '');
        if (bad) { mistakes.push(_t("День {0}: {1}", (d + 1), bad)); acts.push({ a: String(a), bad: true }); }
        else if (a === 'drip') acts.push({ a: 'water', drip: true });
        else acts.push({ a: a });
      }
      P.forEach(function (p, i) { if (watered[i]) p.stage = Math.min(4, p.stage + 1); });
      trace.push({ day: d + 1, before: before, acts: acts, after: snap(), water: water });
    }
    return { trace: trace, mistakes: mistakes, missed: missed, harvested: harvested, seedsUsed: seedsUsed, count: count, final: snap() };
  }

  /* ---------- уровни ---------- */
  const R = s => { let x = s; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
  const L = (stages, dry) => stages.map((st, i) => ({ stage: st, dry: dry ? !!dry[i] : true }));
  const LEVELS = [
    {
      id: 1, title: _t("Первый полив"), strict: true, days: 1, water: null,
      goal: _t("Ночью прошёл дождь, и часть грядок уже мокрая. Полей только сухие: мокрые трогать не надо, это лишний расход воды."),
      plots: L([1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2], [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1]),
      starter: _t("function tick(plot) {\n  // plot.dry — сухая ли грядка (true/false)\n  // верни 'water', чтобы полить её\n\n}\n"),
      mentorLen: 48,
    },
    {
      id: 2, title: _t("Сажай и поливай"), strict: true, days: 1, water: null,
      goal: _t("Часть грядок пустая. На пустых посади семя, а сухие посадки полей. За день с каждой грядкой можно сделать одно действие."),
      plots: L([-1, 1, 2, -1, 2, -1, 1, 2, 1, -1, 2, 1], [1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0]),
      starter: _t("function tick(plot) {\n  // plot.empty — грядка пустая?\n  // 'plant' — посадить, 'water' — полить\n\n}\n"),
      mentorLen: 74,
    },
    {
      id: 3, title: _t("Урожай"), strict: true, days: 4, water: null,
      goal: _t("Четыре дня. Созревшие подсолнухи (plot.ready) собирай, пустые грядки засевай, сухие поливай. Подумай, в каком порядке проверять условия: созревший подсолнух тоже бывает сухим."),
      plots: L([4, 4, 3, 2, 4, 3, 2, -1, 3, 2, -1, -1]),
      starter: _t("function tick(plot) {\n  // plot.ready — подсолнух созрел, верни 'harvest'\n  if (plot.empty) return 'plant';\n  if (plot.dry) return 'water';\n}\n"),
      mentorLen: 104,
    },
    {
      id: 4, title: _t("Засуха"), strict: false, days: 5, water: 4,
      goal: _t("В колодце всего 4 ведра в день (ctx.water — сколько осталось), иногда идёт дождь. Собери урожай не хуже ментора и не ошибись ни разу: поливать без воды нельзя. Грядки, оставшиеся сухими из-за нехватки воды, — не ошибка."),
      plots: L([3, 2, -1, 1, 4, 2, 3, -1, 1, 3, 2, 0]),
      rain: (() => { const r = R(7); return Array.from({ length: 5 }, () => Array.from({ length: 12 }, () => r() < 0.3)); })(),
      starter: _t("function tick(plot, ctx) {\n  // ctx.water — вёдер осталось сегодня\n  // ctx.day — номер дня\n  if (plot.ready) return 'harvest';\n  if (plot.empty) return 'plant';\n  if (plot.dry) return 'water';\n}\n"),
      mentorLen: 121,
    },
    {
      id: 5, title: _t("Капельный полив"), strict: false, days: 8, water: 3,
      goal: _t("В первом ряду (row 1) проложены капельные трубки: plot.drip = true. Действие 'drip' тратит одно ведро, но поит грядку два дня подряд: сегодня и завтра. Вёдер всего 3 в день. Полей капельно всё, что можно, — и урожай будет больше."),
      plots: L([2, 1, 3, 0, 3, 2, -1, 1, 2, 3, 1, -1]),
      drip: [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0],
      starter: _t("function tick(plot, ctx) {\n  // plot.drip — у грядки есть капельная трубка\n  // 'drip' — капельный полив (мокро 2 дня)\n  if (plot.ready) return 'harvest';\n  if (plot.empty) return 'plant';\n  if (plot.dry && ctx.water > 0) return 'water';\n}\n"),
      mentorLen: 140,
    },
    {
      id: 6, title: _t("Вода по приоритету"), strict: false, days: 4, water: 4, plan: true,
      goal: _t("Новый режим: функция plan(plots, ctx) вызывается раз в день и получает все 12 грядок. Верни массив действий (acts[plot.id - 1] = 'water'). Воды — 4 ведра на 12 сухих грядок. Обойди грядки циклом и полей сначала те, что ближе к урожаю: отсортируй по plot.stage."),
      plots: L([0, 1, 3, 0, 2, 1, 3, 0, 2, 1, 2, 0]),
      starter: _t("function plan(plots, ctx) {\n  const acts = [];\n  let water = ctx.water;\n  // сейчас поливаем по порядку: 1, 2, 3…\n  // подсказка: plots.slice().sort((a, b) => b.stage - a.stage)\n  for (const p of plots) {\n    if (p.ready) acts[p.id - 1] = 'harvest';\n    else if (p.dry && water > 0) {\n      acts[p.id - 1] = 'water';\n      water--;\n    }\n  }\n  return acts;\n}\n"),
      mentorLen: 229,
    },
  ];
  // эталонные решения ментора — по ним считается цель урожая
  const REF = [
    p => (p.dry ? 'water' : undefined),
    p => (p.empty ? 'plant' : p.dry ? 'water' : undefined),
    p => (p.ready ? 'harvest' : p.empty ? 'plant' : p.dry ? 'water' : undefined),
    (p, c) => (p.ready ? 'harvest' : p.empty ? 'plant' : p.dry && c.water > 0 ? 'water' : undefined),
    (p, c) => (p.ready ? 'harvest' : p.empty ? 'plant' : p.dry && c.water > 0 ? (p.drip ? 'drip' : 'water') : undefined),
    (plots, c) => {
      const acts = []; let w = c.water;
      for (const p of plots.slice().sort((a, b) => b.stage - a.stage)) { if (p.ready) acts[p.id - 1] = 'harvest'; else if (p.dry && w > 0) { acts[p.id - 1] = 'water'; w--; } }
      return acts;
    },
  ];
  LEVELS.forEach((lv, i) => { lv.target = simulate(lv, REF[i]).harvested; });

  /* ---------- запуск кода игрока в изолированном потоке ---------- */
  const SIM_SRC = simulate.toString();
  // в Web Worker нет _t: передаём туда переводы всех строк simulate() и маленькую функцию подстановки {0}
  const SIM_T = (() => {
    const D = {};
    for (const m of SIM_SRC.matchAll(/_t\("((?:[^"\\]|\\.)*)"/g)) { const k = JSON.parse('"' + m[1] + '"'); D[k] = CV.i18n ? CV.i18n.raw(k) : k; }
    return 'var __T = ' + JSON.stringify(D) + ';\nfunction _t(s) { var a = arguments, r = __T[s] || s; return r.replace(/\\{(\\d+)\\}/g, function (m, i) { return a[+i + 1] == null ? "" : String(a[+i + 1]); }); }';
  })();
  function runCode(code, level, timeout) {
    return new Promise(resolve => {
      let w, url, done = false;
      const finish = r => { if (done) return; done = true; clearTimeout(t); try { w && w.terminate(); } catch (e) { /* */ } if (url) URL.revokeObjectURL(url); resolve(r); };
      const fn = level.plan ? 'plan' : 'tick', sig = level.plan ? 'plan(plots, ctx)' : 'tick(plot, ctx)';
      const noFn = _t("Не нашёл функцию {0}. Объяви её: function {0} { ... }", sig);
      const src = '"use strict";\n' + code + '\n;\n' + SIM_T + '\n' + SIM_SRC +
        '\nonmessage = function (e) { if (typeof ' + fn + ' !== "function") { postMessage({ error: ' + JSON.stringify(noFn) + ' }); return; } try { postMessage(simulate(e.data, ' + fn + ')); } catch (err) { postMessage({ error: String(err && err.message || err) }); } };';
      try {
        url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        w = new Worker(url);
      } catch (e) { finish({ error: _t("Браузер не дал запустить код: {0}", e.message) }); return; }
      const t = setTimeout(() => finish({ error: _t("Код работает слишком долго. Возможно, в нём бесконечный цикл.") }), timeout || 1500);
      w.onmessage = e => finish(e.data);
      w.onerror = e => { e.preventDefault(); finish({ error: (e.message || _t("Ошибка в коде")).replace(/^Uncaught /, '') + (e.lineno > 1 ? _t(" (строка {0})", e.lineno - 1) : '') }); };
      w.postMessage({ days: level.days, water: level.water, plots: level.plots, rain: level.rain || null, seeds: level.seeds == null ? null : level.seeds, drip: level.drip || null, plan: !!level.plan });
    });
  }

  /* ---------- картинки грядок ---------- */
  let IMG = null;
  function imgs() {
    if (IMG) return IMG;
    IMG = { dry: CV.spr.plotDry.toDataURL(), wet: CV.spr.plotWet.toDataURL(), crops: CV.spr.crops.map(c => c.toDataURL()) };
    return IMG;
  }
  function cellHTML(p, act, i, drip) {
    const im = imgs();
    const badge = act ? (act.bad ? '<b class="cg-bad">✕</b>' : `<img class="cg-act" src="${CV.iconURL[{ water: 'drop', plant: 'seed', harvest: 'sunflower' }[act.a]]}" alt="">`) : '';
    return `<div class="cg-cell ${act && act.bad ? 'bad' : ''}" title="${_t("Грядка #{0}", i + 1)}">
      <img class="cg-plot" src="${p.stage >= 0 && !p.dry ? im.wet : im.dry}" alt="">
      ${p.stage >= 0 ? `<img class="cg-crop" src="${im.crops[p.stage]}" alt="">` : ''}
      <span class="cg-n">${i + 1}</span>${drip ? '<i class="cg-drip"></i>' : ''}${badge}</div>`;
  }

  /* ---------- призрачный забег: лучший результат уровня идёт рядом с твоим ----------
     Сравниваем урожай, при равенстве побеждает более короткий код (без пробелов и комментариев). */
  const codeLen = src => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/\s+/g, '').length;
  const ACT_CH = { water: 'w', plant: 'p', harvest: 'h' }, CH_ACT = { w: 'water', p: 'plant', h: 'harvest', d: 'drip' };
  const pack = trace => trace.map(t => t.acts.map(a => (a ? (a.bad ? 'x' : a.drip ? 'd' : ACT_CH[a.a] || 'x') : '.')).join(''));
  const better = (a, b) => !b || a.h > b.h || (a.h === b.h && a.len < b.len);
  function ghostFor(lv) {
    const i = LEVELS.indexOf(lv);
    const mentor = simulate(lv, REF[i]);
    let best = { nick: _t("Ментор Мадина"), len: lv.mentorLen, h: mentor.harvested, acts: pack(mentor.trace), mentor: true };
    const net = CV.net;
    if (net && net.ghostRows) for (const row of net.ghostRows) {
      if (row.id === net.uid) continue;
      const g = row.levels && row.levels[lv.id];
      if (!g || !Array.isArray(g.acts) || typeof g.len !== 'number') continue;
      const c = { nick: row.nick, len: g.len, h: g.h, acts: g.acts };
      if (better(c, best)) best = c;
    }
    return best;
  }
  const replayResult = (lv, acts) => simulate(lv, lv.plan
    ? (plots, c) => plots.map(v => CH_ACT[(acts[c.day - 1] || '')[v.id - 1]])
    : (v, c) => CH_ACT[(acts[c.day - 1] || '')[v.id - 1]]);
  const replay = (lv, acts) => replayResult(lv, acts).trace;
  function validGhost(lv, g) {
    if (!g || !Number.isSafeInteger(g.len) || g.len < 1 || !Array.isArray(g.acts) ||
        g.acts.length !== lv.days || !g.acts.every(a => typeof a === 'string' &&
        a.length === lv.plots.length && /^[wphd.]+$/.test(a))) return false;
    const r = replayResult(lv, g.acts);
    return !r.mistakes.length && (!lv.strict || !r.missed.length) &&
      r.harvested >= (lv.target || 0) && r.harvested === g.h &&
      pack(r.trace).every((a, i) => a === g.acts[i]);
  }
  function miniHTML(plots, acts) {
    const im = imgs();
    return plots.map((p, i) => `<div class="cg-mini ${acts && acts[i] && acts[i].bad ? 'bad' : ''}"><img src="${p.stage >= 0 && !p.dry ? im.wet : im.dry}" alt="">${p.stage >= 0 ? `<img class="cg-mcrop" src="${im.crops[p.stage]}" alt="">` : ''}${acts && acts[i] && !acts[i].bad ? `<i class="cg-ma">${{ water: '💧', plant: '🌱', harvest: '🌻' }[acts[i].a]}</i>` : ''}</div>`).join('');
  }

  /* ---------- окно Код-сада ---------- */
  const API = [
    ['plot.dry', _t("грядка сухая (только для посадок)")],
    ['plot.empty', _t("на грядке ничего нет")],
    ['plot.ready', _t("подсолнух созрел")],
    ['plot.stage', _t("стадия: −1 пусто, 0…4")],
    ['plot.id, row, col', _t("номер, ряд (1–3), столбец (1–4)")],
    ['ctx.day, ctx.water', _t("день и сколько вёдер осталось")],
    ['plot.drip', _t("есть капельная трубка: можно вернуть 'drip' (уровень 5)")],
    ['plan(plots, ctx)', _t("уровень 6: одна функция на день, все грядки в массиве plots")],
  ];

  function open(startLevel) {
    const s = CV.state;
    s.code = s.code || {};
    s.codeLevel = s.codeLevel || 0;
    let li = Math.min(startLevel == null ? s.codeLevel : startLevel, LEVELS.length - 1, s.codeLevel);
    let running = false, anim = null;
    const m = ui.open('mg mg-code', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Код-сад", CV.iconHTML('seed', 'sm'))}</span><span class="cg-tabs"></span></div>
      <div class="mg-body">
        <div class="modal-card cg-left">
          <div class="px cg-title"></div>
          <p class="cg-goal"></p>
          <div class="cg-editor"><pre class="cg-lines" aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${_t("Код функции tick")}"></textarea></div>
          <div class="cg-btns">
            <button class="btn green px" data-run>${_t("▶ Запустить")}</button>
            <button class="btn px" data-hint>${_t("Подсказка (−10 энергии)")}</button>
            <button class="btn px" data-reset>${_t("Сбросить")}</button>
            <button class="btn ghost px" data-exit>${_t("Выйти")}</button>
          </div>
          <details class="cg-api"><summary class="px">${_t("Что знает функция")}</summary>
            <dl>${API.map(a => `<dt><code>${a[0]}</code></dt><dd>${a[1]}</dd>`).join('')}</dl>
            <p>${_t("Верни <code>'water'</code>, <code>'plant'</code> или <code>'harvest'</code>. Ничего не вернуть — пропустить грядку. Функция вызывается для каждой грядки по порядку, с 1 по 12, каждый день.")}</p>
          </details>
        </div>
        <div class="cg-right">
          <div class="modal-card cg-board-card">
            <div class="cg-status px"></div>
            <div class="cg-board"></div>
          </div>
          <div class="modal-card cg-ghost"><div class="cg-ghost-t"></div><div class="cg-gboard"></div></div>
          <div class="cg-log"></div>
        </div>
      </div>`, { wrap: 'full garden', onKey: e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { run(); return true; }
        if (e.target && e.target.tagName === 'TEXTAREA' && e.key !== 'Escape') return true;
        return false;
      } });
    const ta = $('textarea', m.el), lines = $('.cg-lines', m.el), board = $('.cg-board', m.el), status = $('.cg-status', m.el), log = $('.cg-log', m.el);
    const gT = $('.cg-ghost-t', m.el), gB = $('.cg-gboard', m.el);
    let ghost = null, gTrace = null;
    function showGhost() {
      const lv = LEVELS[li];
      ghost = ghostFor(lv); gTrace = replay(lv, ghost.acts);
      const mine = (s.ghost || {})[lv.id];
      gT.innerHTML = `<b class="px">${_t("👻 Призрак:")}</b> ${_t("{0} · урожай {1} · код {2} симв.{3}", esc(ghost.nick), ghost.h, ghost.len, (mine ? `<br><span class="cg-muted">${_t("Твой лучший: урожай {0} · код {1} симв.", mine.h, mine.len)}</span>` : ''))}`;
      gB.innerHTML = miniHTML(lv.plots, null);
    }

    function syncLines() {
      const n = ta.value.split('\n').length;
      lines.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
      lines.scrollTop = ta.scrollTop;
    }
    ta.addEventListener('input', () => { s.code[LEVELS[li].id] = ta.value; syncLines(); });
    ta.addEventListener('scroll', () => { lines.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const a = ta.selectionStart, b = ta.selectionEnd;
        ta.value = ta.value.slice(0, a) + '  ' + ta.value.slice(b);
        ta.selectionStart = ta.selectionEnd = a + 2;
        ta.dispatchEvent(new Event('input'));
      } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { // автоотступ
        const a = ta.selectionStart, line = ta.value.slice(0, a).split('\n').pop();
        let ind = (line.match(/^\s*/) || [''])[0];
        if (/\{\s*$/.test(line)) ind += '  ';
        e.preventDefault();
        ta.value = ta.value.slice(0, a) + '\n' + ind + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = a + 1 + ind.length;
        ta.dispatchEvent(new Event('input'));
      }
    });

    function renderTabs() {
      $('.cg-tabs', m.el).innerHTML = LEVELS.map((lv, i) => {
        const done = s.codeLevel > i, locked = i > s.codeLevel;
        return `<button class="cg-tab px ${i === li ? 'on' : ''} ${done ? 'done' : ''}" data-l="${i}" ${locked ? _t("disabled title=\"Сначала пройди предыдущий уровень\"") : ''}>${done ? '✓' : i + 1}</button>`;
      }).join('');
      m.el.querySelectorAll('.cg-tab').forEach(b => b.onclick = () => { if (running) return; li = +b.dataset.l; CV.sfx('select'); load(); });
    }
    function load() {
      const lv = LEVELS[li];
      clearTimeout(anim);
      m.el.querySelector('[data-hint]').textContent = s.gardenHints?.[lv.id] ? _t("Повторить подсказку") : _t("Подсказка (−10 энергии)");
      renderTabs();
      $('.cg-title', m.el).textContent = _t("Уровень {0}: {1}", lv.id, lv.title);
      $('.cg-goal', m.el).textContent = lv.goal + (lv.target ? _t(" Цель: собрать {0} подсолнух{1}.", lv.target, (lv.target % 10 === 1 && lv.target !== 11 ? '' : lv.target % 10 >= 2 && lv.target % 10 <= 4 && (lv.target < 12 || lv.target > 14) ? _t("а") : _t("ов"))) : '');
      ta.value = s.code[lv.id] != null ? s.code[lv.id] : lv.starter;
      syncLines();
      drawBoard(lv.plots, null, _t("День 1 из {0}{1}", lv.days, (lv.water != null ? _t(" · вёдер {0}", lv.water) : '')));
      showGhost();
      log.innerHTML = `<p class="cg-muted">${_t("Напиши функцию и нажми «Запустить» (или Ctrl+Enter).")}</p>`;
    }
    function drawBoard(plots, acts, st) {
      const dr = LEVELS[li].drip || [];
      board.innerHTML = plots.map((p, i) => cellHTML(p, acts && acts[i], i, dr[i])).join('');
      status.textContent = st;
    }

    async function run() {
      if (running) return;
      const lv = LEVELS[li];
      if (!CV.useEnergy(3)) return;
      running = true;
      m.el.querySelector('[data-run]').disabled = true;
      log.innerHTML = `<p class="cg-muted">${_t("Запускаю…")}</p>`;
      const r = await runCode(ta.value, lv);
      if (!m.wrap.isConnected) return;
      if (r.error) {
        running = false; m.el.querySelector('[data-run]').disabled = false;
        CV.sfx('bad');
        log.innerHTML = `<p class="cg-err">${esc(r.error)}</p>`;
        return;
      }
      CV.sfx('click');
      let d = 0;
      const step = () => {
        if (!m.wrap.isConnected) return;
        const t = r.trace[d];
        drawBoard(t.before, t.acts, _t("День {0} из {1}{2}", t.day, lv.days, (lv.water != null ? _t(" · вёдер осталось {0}", t.water) : '')));
        const gt = gTrace && gTrace[d];
        if (gt) gB.innerHTML = miniHTML(gt.before, gt.acts);
        if (t.acts.some(a => a && a.bad)) CV.sfx('bad'); else if (t.acts.some(a => a)) CV.sfx('water');
        anim = setTimeout(() => {
          drawBoard(t.after, null, _t("Ночь {0}: растения подросли", t.day));
          if (gt) gB.innerHTML = miniHTML(gt.after, null);
          d++;
          anim = setTimeout(d < r.trace.length ? step : () => verdict(r), 550);
        }, 900);
      };
      step();
    }

    function verdict(r) {
      running = false;
      const btn = m.el.querySelector('[data-run]'); if (btn) btn.disabled = false;
      const lv = LEVELS[li];
      const fails = [];
      if (r.mistakes.length) fails.push(...r.mistakes.slice(0, 3).map(x => '✕ ' + x));
      if (lv.strict && r.missed.length) fails.push(...r.missed.slice(0, 3).map(x => '• ' + x));
      if (r.harvested < lv.target) fails.push(_t("• Собрано {0} из {1}", r.harvested, lv.target));
      const stats = `<p class="cg-muted">${_t("Полито {0}, посажено {1}, собрано {2}.", r.count.water, r.count.plant, r.count.harvest)}</p>`;
      if (fails.length) {
        CV.sfx('bad');
        log.innerHTML = `<p class="cg-err px">${_t("Почти! Что пошло не так:")}</p>${fails.map(f => `<p class="cg-err">${esc(f)}</p>`).join('')}${stats}`;
        return;
      }
      const first = s.codeLevel <= li;
      if (first) s.codeLevel = li + 1;
      if (!lv.plan) s.gardenCode = ta.value; // по ночам в саду работает tick(); plan() — только для своего уровня
      // сравнение с призраком и сохранение лучшего забега
      const mine = { h: r.harvested, len: codeLen(ta.value), acts: pack(r.trace) };
      s.ghost = s.ghost || {}; s.ghostWon = s.ghostWon || {};
      if (better(mine, s.ghost[lv.id])) { s.ghost[lv.id] = mine; if (CV.net && CV.net.ghostSubmit) CV.net.ghostSubmit(s.name, s.ghost); }
      let gline;
      if (ghost && better(mine, ghost)) {
        const firstWin = !s.ghostWon[lv.id]; s.ghostWon[lv.id] = true;
        if (firstWin) CV.reward({ stars: 40 });
        gline = `<p class="cg-ok">${_t("👻 Ты обогнал призрака ({0})! {1}{2}", esc(ghost.nick), mine.h > ghost.h ? _t("Урожай больше") : _t("Код короче на {0} симв.", ghost.len - mine.len), firstWin ? _t(" +40 очков") : '')}</p>`;
      } else if (ghost) gline = `<p class="cg-muted">${_t("👻 Призрак ({0}) пока впереди: {1} Попробуй сократить решение!", esc(ghost.nick), ghost.h > mine.h ? _t("урожай {0} против {1}", ghost.h, mine.h) : _t("его код короче на {0} симв.", mine.len - ghost.len))}</p>`;
      const rew = CV.reward(first ? { stars: 60 + li * 30, coins: 15, xp: { frontend: 35, cs50: 20 } } : { stars: 10 });
      CV.sfx('win');
      log.innerHTML = `<p class="cg-ok px">${_t("Уровень пройден!")}</p>${stats}${gline || ''}<p class="reward px">${esc(rew)}</p>
        <p>${_t("Теперь этот код каждую ночь сам ухаживает за твоим садом в долине.")}</p>
        ${li + 1 < LEVELS.length ? `<button class="btn orange px" data-next>${_t("Следующий уровень →")}</button>` : `<p class="cg-ok">${_t("Все уровни пройдены — ты настоящий садовник-программист!")}</p>`}`;
      renderTabs();
      const nx = log.querySelector('[data-next]');
      if (nx) nx.onclick = () => { li++; CV.sfx('click'); load(); };
      CV.hud.update(); CV.save();
      if (first && li === 0) CV.game.afterProject && setTimeout(() => ui.toast(_t("Автополив включён: твой код будет работать по ночам"), '#ef8a3a'), 400);
    }

    m.el.querySelector('[data-run]').onclick = run;
    m.el.querySelector('[data-hint]').onclick = () => {
      if (running) return;
      const tips = [
        _t("Как по plot.dry отличить сухую грядку от уже политой?"),
        _t("Сначала проверь, пустая ли грядка. Когда стоит сажать, а когда поливать?"),
        _t("Проверь готовность урожая до посадки и полива."),
        _t("Воды на всех не хватит. Перед поливом проверь остаток в ctx.water."),
        _t("Выбирай способ полива по plot.drip и следи за запасом воды."),
        _t("Отсортируй копию грядок по убыванию stage. Считай расход воды и сохраняй исходные индексы.")
      ];
      const id = LEVELS[li].id;
      if (!s.gardenHints?.[id]) {
        if (!CV.useEnergy(10)) return;
        s.gardenHints = { ...s.gardenHints, [id]: true };
        CV.save();
      }
      m.el.querySelector('[data-hint]').textContent = _t("Повторить подсказку");
      log.textContent = tips[li];
      CV.sfx('select');
    };
    m.el.querySelector('[data-reset]').onclick = () => { if (running) return; ta.value = LEVELS[li].starter; ta.dispatchEvent(new Event('input')); CV.sfx('click'); };
    m.el.querySelector('[data-exit]').onclick = () => ui.close(m);
    m.cleanup = () => clearTimeout(anim);
    load();
    setTimeout(() => ta.focus(), 60);
  }

  /* ---------- ночной запуск в настоящем саду ---------- */
  async function night() {
    const s = CV.state;
    if (!s || !s.gardenCode) return null;
    const level = { days: 1, water: null, seeds: CV.count('seed'), plots: s.plots.map(p => ({ stage: p.s, dry: true })) };
    const r = await runCode(s.gardenCode, level, 1000);
    if (r.error) return { error: r.error };
    // применяем только то, что получилось без ошибок
    const fin = r.final;
    let grown = 0, crystals = 0;
    const rare = s.plots.map((p, i) => p.k === 'rare' && p.s >= 4 && fin[i].stage < 0);
    s.plots.forEach((p, i) => {
      if (fin[i].stage > p.s && p.s >= 0) grown++;
      if (p.s >= 0 && fin[i].stage < 0) p.k = undefined;      // собрано
      if (p.s < 0 && fin[i].stage >= 0) p.k = undefined;      // код посадил обычное семя
      p.s = fin[i].stage; p.wet = false;
    });
    if (r.seedsUsed) CV.takeItem('seed', r.seedsUsed);
    let projects = 0;
    for (let k = 0; k < r.harvested - rare.filter(Boolean).length; k++) {
      s.harvested++;
      CV.addItem('sunflower');
      if (s.harvested % 3 === 0) { s.projects.frontend++; projects++; }
    }
    for (const x of rare) if (x) { CV.addItem('crystal'); crystals++; s.crystals = (s.crystals || 0) + 1; }
    CV.reward({ stars: r.harvested * 15 + grown * 3, xp: { frontend: r.harvested * 10 + grown * 2 } });
    return { grown, planted: r.count.plant, harvested: r.harvested, projects, crystals, mistakes: r.mistakes.length };
  }

  CV.codeGarden = { open, night, LEVELS, simulate, runCode, ghostFor, validGhost, codeLen };
})();
