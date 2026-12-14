/* CapEdu Valley — доска дел в доме. Каждое утро на пробковой доске три маленьких дела на день.
   Сделал все три — у доски ждёт награда: энергия, монеты и очки. Дела меняются каждый день. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // c — счётчик в сохранении (считается прирост за день); hook — считается здесь; ok — когда дело можно дать
  const CHORES = [
    { id: 'pet', t: _t("Погладь Байта"), c: 'petCount', need: 1, ok: s => s.pet },
    { id: 'eat', t: _t("Поешь: перекус или горячий напиток"), c: 'ate', need: 1 },
    { id: 'harvest', t: _t("Собери урожай в саду"), c: 'harvested', need: 1, ok: s => s.talked && s.talked.madina },
    { id: 'talk', t: _t("Поговори с тремя людьми"), hook: 'talk', need: 3 },
    { id: 'xp', t: _t("Получи 10 опыта любого направления"), hook: 'xp', need: 10 },
    { id: 'coins', t: _t("Заработай 25 монет"), hook: 'coins', need: 25 },
    { id: 'laptop', t: _t("Загляни в ноутбук"), hook: 'laptop', need: 1 },
    { id: 'photo', t: _t("Сделай снимок для альбома (клавиша P)"), c: 'photos', need: 1 },
    { id: 'skate', t: _t("Покатайся на коньках на «Медеу»"), c: 'skates', need: 1, ok: () => CV.season().id === 'winter' },
    { id: 'hoop', t: _t("Забрось мяч в кольцо на «Медеу»"), c: 'hoops', need: 1, ok: () => CV.season().id !== 'winter' },
    { id: 'cook', t: _t("Приготовь блюдо казахской кухни у Жанар"), c: 'cooked', need: 1, ok: s => (s.cooked || 0) > 0 },
    { id: 'goal', t: _t("Забей гол на стадионе в городе"), c: 'goals', need: 1, ok: s => s.day > 2 },
  ];
  const PRIZE = { energy: 25, coins: 30, stars: 20 };

  function today() {
    const s = CV.state;
    if (!s.todo || s.todo.day !== s.day) {
      const ok = CHORES.filter(t => !t.ok || t.ok(s));
      let h = (s.day * 2654435761) >>> 0; // mulberry32: одинаковые дела для одного и того же дня
      const rnd = () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      for (let i = ok.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [ok[i], ok[k]] = [ok[k], ok[i]]; }
      const list = ok.slice(0, 3), base = {};
      for (const t of list) if (t.c) base[t.c] = s[t.c] || 0;
      s.todo = { day: s.day, ids: list.map(t => t.id), base, prog: {}, met: [], told: false, got: false };
    }
    return s.todo;
  }
  const list = () => today().ids.map(id => CHORES.find(t => t.id === id)).filter(Boolean);
  function prog(t) {
    const s = CV.state, d = today();
    const v = t.c ? (s[t.c] || 0) - (d.base[t.c] || 0) : d.prog[t.id] || 0;
    return Math.max(0, Math.min(t.need, v));
  }
  const done = t => prog(t) >= t.need;
  const allDone = () => list().every(done);
  const ready = () => !!CV.state && allDone() && !today().got;

  function check() {
    if (!CV.state) return;
    const d = today();
    if (allDone() && !d.told) {
      d.told = true;
      setTimeout(() => { ui.toast(_t("Все дела с доски выполнены! Награда ждёт у доски дома"), '#b5653a'); CV.sfx('ok'); }, 900);
    }
  }
  function add(hook, n) {
    if (!CV.state) return;
    for (const t of list()) if (t.hook === hook && !done(t)) today().prog[t.id] = (today().prog[t.id] || 0) + n;
    check();
  }

  let paying = false;
  const reward = CV.reward;
  CV.reward = function (o) {
    const r = reward(o);
    if (!paying && o) {
      if (o.coins > 0) add('coins', o.coins);
      if (o.xp) { let n = 0; for (const k in o.xp) if (o.xp[k] > 0) n += o.xp[k]; if (n) add('xp', n); }
    }
    return r;
  };
  const met = CV.friends.met;
  CV.friends.met = function (n) {
    const r = met.apply(this, arguments);
    if (CV.state && n && n.id) { const d = today(); if (!d.met.includes(n.id)) { d.met.push(n.id); add('talk', 1); } }
    return r;
  };
  const bopen = CV.browser.open;
  CV.browser.open = function () { add('laptop', 1); return bopen.apply(this, arguments); };

  function open() {
    const s = CV.state, d = today(), L = list();
    const m = ui.open('ask stasks todo', `<h3 class="px">${_t("Доска дел · день {0}", s.day)}</h3>
      <p class="hint">${_t("Три дела на сегодня. Сделаешь все — забери награду здесь. Завтра будут новые.")}</p>
      <ul class="stasks-list">${L.map(t => `<li class="${done(t) ? 'got' : ''}"><b class="px">${done(t) ? '✓' : prog(t) + '/' + t.need}</b><span>${esc(t.t)}</span></li>`).join('')}
        <li class="main ${d.got ? 'got' : allDone() ? 'ready' : ''}"><b class="px">${d.got ? '✓' : allDone() ? '🎁' : '★'}</b><span>${_t("Награда: +{0} энергии, {1} монет, {2} очков", PRIZE.energy, PRIZE.coins, PRIZE.stars)}</span>
        ${allDone() && !d.got ? `<button class="btn orange px" data-g>${_t("Забрать")}</button>` : ''}</li></ul>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    const g = m.el.querySelector('[data-g]');
    if (g) g.onclick = () => {
      if (d.got) return;
      d.got = true; paying = true;
      s.energy = Math.min(100, s.energy + PRIZE.energy);
      const r = CV.reward({ coins: PRIZE.coins, stars: PRIZE.stars });
      paying = false;
      s.todoDone = (s.todoDone || 0) + 1;
      CV.sfx('win'); CV.game.cheer(); CV.hud.update(); CV.save();
      ui.close(m); ui.toast(_t("Дела дня сделаны! +{0} энергии · {1}", PRIZE.energy, r), '#b5653a');
    };
  }
  function announce() {
    const L = list();
    setTimeout(() => ui.toast(_t("Доска дел: {0}", L.map(t => t.t.replace(/ \(.*\)/, '').toLowerCase()).join(', ')), '#b5653a'), 9500);
  }

  // листки на доске: выполненные — с зелёной галочкой, после награды — звёздочка
  function draw(lx, cam) {
    if (!CV.state) return;
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(x - cam.x, y - cam.y, w, h); };
    const d = today();
    list().forEach((t, i) => {
      const X = 207 + i * 9, Y = 8 + (i % 2) * 3, ok = done(t);
      px(X, Y, 7, 12, P.ol); px(X + 1, Y + 1, 5, 10, ok ? '#e6f5e9' : '#fffaf0'); px(X + 3, Y - 1, 1, 2, [P.red, P.blue, P.yellowD][i]);
      if (ok) { px(X + 1, Y + 6, 1, 1, '#2f8a4f'); px(X + 2, Y + 7, 1, 1, '#2f8a4f'); px(X + 3, Y + 6, 1, 1, '#2f8a4f'); px(X + 4, Y + 5, 1, 1, '#2f8a4f'); }
      else for (let k = 0; k < 3; k++) px(X + 2, Y + 3 + k * 2, 3, 1, '#b9a98a');
    });
    if (d.got) { px(229, 19, 3, 3, P.yellow); px(230, 18, 1, 5, P.yellow); px(228, 20, 5, 1, P.yellow); }
    else if (ready() && Math.floor(performance.now() / 400) % 2) px(219, 2, 1, 1, P.yellowL);
  }

  CV.todo = { CHORES, today, list, ready, open, announce, draw, check };
})();
