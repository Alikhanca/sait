/* CapEdu Valley — зимняя ёлка на площади. Зимой фонтан превращается в ёлку, а под ней лежат подарки:
   каждый открывается за своё зимнее задание, за все три сразу — главный подарок.
   Каждую новую зиму задания начинаются заново. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const TASKS = [
    { id: 'skate', t: 'Прокатись на коньках по катку «Медеу»', need: 1, gift: { coins: 40 }, item: 'coffee' },
    { id: 'greet', t: 'Поздравь с зимой трёх жителей или менторов: просто поговори с ними', need: 3, gift: { stars: 60 }, item: 'baursak' },
    { id: 'coins', t: 'Заработай 80 монет', need: 80, gift: { coins: 50, stars: 40 } },
  ];
  const MAIN = { stars: 120, coins: 100 }; // главный подарок — за все три задания

  const winter = () => !!CV.state && CV.season().id === 'winter';
  // прогресс этой зимы; год в игре — 4 сезона по 7 дней
  function st() {
    const s = CV.state, year = Math.floor((s.day - 1) / 28);
    if (!s.yolka || s.yolka.year !== year) s.yolka = { year, prog: {}, met: [], opened: {} };
    return s.yolka;
  }
  const prog = t => Math.min(t.need, st().prog[t.id] || 0);
  const done = t => prog(t) >= t.need;
  const allDone = () => TASKS.every(done);
  // сколько подарков ждёт под ёлкой
  const ready = () => !winter() ? 0 : TASKS.filter(t => done(t) && !st().opened[t.id]).length + (allDone() && !st().opened.main ? 1 : 0);

  function add(id, n) {
    if (!winter()) return;
    const t = TASKS.find(t => t.id === id);
    if (done(t)) return;
    st().prog[id] = (st().prog[id] || 0) + n;
    if (done(t)) setTimeout(() => { ui.toast('Задание ёлки выполнено! Под ёлкой на площади тебя ждёт подарок', '#2f8a4f'); CV.sfx('ok'); }, 700);
  }

  // считаем монеты, заработанные зимой (подарки самой ёлки не в счёт)
  let paying = false;
  const reward = CV.reward;
  CV.reward = function (o) {
    if (!paying && o && o.coins > 0) add('coins', o.coins);
    return reward(o);
  };
  // разговор с жителем, ментором или горожанином — поздравление; каждый считается один раз за зиму
  const met = CV.friends.met;
  CV.friends.met = function (n) {
    const r = met.apply(this, arguments);
    if (winter() && n && n.id && !st().met.includes(n.id)) { st().met.push(n.id); add('greet', 1); }
    return r;
  };

  function give(o, item) {
    paying = true;
    const r = CV.reward(o);
    paying = false;
    if (item) CV.addItem(item);
    return r + (item ? ' · ' + CV.ITEMS[item].name + ' в рюкзаке' : '');
  }

  // окно ёлки: задания и подарки
  function open() {
    const y = st();
    const row = t => {
      const ok = done(t), got = y.opened[t.id];
      return `<li class="${got ? 'got' : ok ? 'ready' : ''}"><b class="px">${got ? '✓' : ok ? '🎁' : prog(t) + '/' + t.need}</b><span>${esc(t.t)}</span>
        ${ok && !got ? `<button class="btn orange px" data-g="${t.id}">Открыть</button>` : ''}</li>`;
    };
    const mainOk = allDone(), mainGot = y.opened.main;
    const m = ui.open('ask yolka', `
      <h3 class="px">Ёлка на площади</h3>
      <p class="hint">Под ёлкой подарки. Каждый открывается за своё зимнее задание, а за все три — главный подарок.</p>
      <ul class="yolka-list">${TASKS.map(row).join('')}
        <li class="main ${mainGot ? 'got' : mainOk ? 'ready' : ''}"><b class="px">${mainGot ? '✓' : mainOk ? '🎁' : '★'}</b><span>Главный подарок: за все три задания</span>
        ${mainOk && !mainGot ? '<button class="btn orange px" data-g="main">Открыть</button>' : ''}</li></ul>
      <p class="hint">До конца зимы: ${CV.seasonLeft()} дн. Следующей зимой задания начнутся заново.</p>
      <div class="row2"><button class="btn px" data-x>Закрыть</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const id = b.dataset.g, t = TASKS.find(t => t.id === id);
      if (y.opened[id]) return;
      y.opened[id] = true;
      const r = id === 'main' ? give(MAIN) : give(t.gift, t.item);
      CV.sfx('coin'); CV.game.cheer(); CV.save();
      ui.close(m);
      ui.toast((id === 'main' ? 'Главный подарок! ' : 'Подарок: ') + r, '#2f8a4f');
      if (ready()) setTimeout(open, 400);
    });
  }

  CV.yolka = { TASKS, winter, ready, open, skated: () => add('skate', 1) };
})();
