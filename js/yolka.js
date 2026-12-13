/* CapEdu Valley — зимние ёлки в долине и в городе. Зимой фонтаны превращаются в ёлки, а под ними лежат подарки:
   каждый открывается за своё задание, за все три задания ёлки — главный подарок.
   Каждую зиму у каждой ёлки новые задания и новые подарки: они по очереди берутся из списков ниже. */
(function () {
  const CV = window.CV, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // c — счётчик в сохранении (считается прирост за эту зиму), greet — разговоры с разными людьми в этом месте,
  // coins / stars — заработать за зиму, xp — опыт направления; w — трудность, от неё зависит подарок
  const POOL = {
    valley: [
      { id: 'skate', t: 'Прокатись на коньках по катку «Медеу»', c: 'skates', need: 1, w: 1 },
      { id: 'greetV', t: 'Поздравь с зимой трёх жителей или менторов долины: просто поговори с ними', greet: 'valley', need: 3, w: 1 },
      { id: 'coins80', t: 'Заработай 80 монет', coins: 80, need: 80, w: 2 },
      { id: 'pet', t: 'Погладь Байта: ему тоже нужен праздник', c: 'petCount', need: 1, w: 1 },
      { id: 'xpCs', t: 'Получи 20 опыта CS50 (библиотека, Код-сад)', xp: 'cs50', need: 20, w: 2 },
      { id: 'daily', t: 'Выполни поручение дня', c: 'dailyDone', need: 1, w: 2 },
      { id: 'skate2', t: 'Покатайся на коньках в два разных дня', c: 'skates', need: 2, w: 3 },
      { id: 'xpFront', t: 'Получи 20 опыта Frontend (сад, Код-сад)', xp: 'frontend', need: 20, w: 2 },
      { id: 'greetV5', t: 'Поздравь пятерых соседей и менторов долины', greet: 'valley', need: 5, w: 3 },
      { id: 'eat', t: 'Согрейся: дважды съешь или выпей что-нибудь горячее', c: 'ate', need: 2, w: 1 },
      { id: 'xpMob', t: 'Получи 20 опыта Mobile (мастерская)', xp: 'mobile', need: 20, w: 2 },
      { id: 'stars100', t: 'Набери 100 очков за задания', stars: 100, need: 100, w: 2 },
    ],
    city: [
      { id: 'puck', t: 'Забей шайбу на городском стадионе', c: 'goals', need: 1, w: 2 },
      { id: 'greetC', t: 'Поздравь с зимой трёх горожан: просто поговори с ними', greet: 'city', need: 3, w: 1 },
      { id: 'xpBack', t: 'Получи 20 опыта Backend (серверная, Docker-склад)', xp: 'backend', need: 20, w: 2 },
      { id: 'eat', t: 'Перекуси: дважды съешь или выпей что-нибудь (кафе и рынок — в городе)', c: 'ate', need: 2, w: 1 },
      { id: 'stars100', t: 'Набери 100 очков за задания', stars: 100, need: 100, w: 2 },
      { id: 'xpFull', t: 'Получи 20 опыта Fullstack (ревью кода, Docker-склад)', xp: 'fullstack', need: 20, w: 3 },
      { id: 'greetC5', t: 'Поздравь пятерых горожан и гостей города', greet: 'city', need: 5, w: 3 },
      { id: 'coins120', t: 'Заработай 120 монет', coins: 120, need: 120, w: 3 },
      { id: 'daily', t: 'Выполни поручение дня', c: 'dailyDone', need: 1, w: 2 },
      { id: 'puck2', t: 'Забей шайбу в два разных дня', c: 'goals', need: 2, w: 3 },
    ],
  };
  const NAME = { valley: 'Ёлка на площади долины', city: 'Городская ёлка' };
  const ITEMS = ['coffee', 'baursak', 'apple', 'samsa', 'nan', 'iron', 'silver', 'coffee', 'gold', 'baursak'];
  const MAIN = [
    { stars: 120, coins: 100 },
    { stars: 100, coins: 60, item: 'gold' },
    { stars: 150, coins: 80, item: 'gem' },
    { coins: 150, stars: 60, item: 'silver' },
    { stars: 120, coins: 90, item: 'diamond' },
  ];
  const TREES = ['valley', 'city'];

  const winter = () => !!CV.state && CV.season().id === 'winter';
  const year = () => Math.floor((CV.state.day - 1) / 28); // год в игре — 4 сезона по 7 дней

  // задания этой зимы: список перемешивается по номеру зимы (одна и та же зима — всегда одни задания),
  // три задания разных видов (шайба и две шайбы, монеты в долине и в городе вместе не попадают);
  // задания тех же видов, что прошлой зимой, идут в конец очереди, поэтому подряд они почти не повторяются
  const fam = t => t.id.replace(/\d+$/, '');
  const cache = {};
  function pick(tree, y, salt, last) {
    const taken = tree === 'city' ? tasks('valley', y).map(fam) : [];
    let h = (y + 1) * 7919 + salt * 104729 + (tree === 'city' ? 31337 : 0);
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
    const P = POOL[tree].slice();
    for (let i = P.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [P[i], P[k]] = [P[k], P[i]]; }
    P.sort((a, b) => last.includes(fam(a)) - last.includes(fam(b))); // sort устойчивый: порядок внутри групп сохраняется
    const out = [];
    for (const t of P) if (out.length < 3 && !taken.includes(fam(t)) && !out.some(o => fam(o) === fam(t))) out.push(t);
    return out;
  }
  function tasks(tree, y) {
    const key = tree + y;
    if (cache[key]) return cache[key];
    const last = y > 0 ? tasks(tree, y - 1).map(fam) : [], prev = y > 0 ? tasks(tree, y - 1).map(t => t.id).sort().join() : '';
    let out, salt = 0;
    do out = pick(tree, y, salt++, last); while (out.map(t => t.id).sort().join() === prev && salt < 20);
    return (cache[key] = out);
  }
  // подарок за задание: монеты или очки (чем труднее задание, тем больше) и предмет; меняется от зимы к зиме
  function gift(tree, y, i, t) {
    const k = y * 3 + i + (tree === 'city' ? 5 : 0), o = {};
    if (k % 2) o.coins = 20 + 20 * t.w; else o.stars = 30 + 30 * t.w;
    if (t.w > 1) o[o.coins ? 'stars' : 'coins'] = 10 * t.w;
    o.item = ITEMS[k % ITEMS.length];
    return o;
  }
  const mainGift = (tree, y) => MAIN[(y + (tree === 'city' ? 2 : 0)) % MAIN.length];

  // прогресс этой зимы по обеим ёлкам; base — значения счётчиков в начале зимы
  function st() {
    const s = CV.state, y = year();
    if (!s.yolka || s.yolka.year !== y || !s.yolka.trees) {
      s.yolka = { year: y, trees: {} };
      for (const tr of TREES) {
        const base = {};
        for (const t of tasks(tr, y)) if (t.c) base[t.c] = s[t.c] || 0;
        s.yolka.trees[tr] = { prog: {}, base, met: [], opened: {}, seen: {} };
      }
    }
    return s.yolka;
  }
  const tree = tr => st().trees[tr];
  function prog(tr, t) {
    const T = tree(tr), v = t.c ? (CV.state[t.c] || 0) - (T.base[t.c] || 0) : T.prog[t.id] || 0;
    return Math.max(0, Math.min(t.need, v));
  }
  const done = (tr, t) => prog(tr, t) >= t.need;
  const allDone = tr => tasks(tr, year()).every(t => done(tr, t));

  // сколько подарков ждёт под ёлкой; заодно замечаем только что выполненные задания
  function ready(tr) {
    if (!winter()) return 0;
    const T = tree(tr), list = tasks(tr, year());
    let n = 0;
    for (const t of list) {
      if (!done(tr, t)) continue;
      if (!T.seen[t.id]) { T.seen[t.id] = true; setTimeout(() => { ui.toast(`Задание ёлки выполнено! ${tr === 'city' ? 'Под городской ёлкой' : 'Под ёлкой в долине'} тебя ждёт подарок`, '#2f8a4f'); CV.sfx('ok'); }, 700); }
      if (!T.opened[t.id]) n++;
    }
    if (allDone(tr) && !T.opened.main) n++;
    return n;
  }
  const checkAll = () => { if (winter()) TREES.forEach(ready); };

  function add(kind, n, place) {
    if (!winter()) return;
    for (const tr of TREES) for (const t of tasks(tr, year())) {
      if (done(tr, t)) continue;
      if ((kind === 'coins' && t.coins) || (kind === 'stars' && t.stars) || (kind === 'xp:' + t.xp) || (kind === 'greet' && t.greet === place)) tree(tr).prog[t.id] = (tree(tr).prog[t.id] || 0) + n;
    }
    checkAll();
  }

  // заработанное зимой: монеты, очки, опыт (подарки самих ёлок не в счёт)
  let paying = false;
  const reward = CV.reward;
  CV.reward = function (o) {
    const r = reward(o);
    if (!paying && o && winter()) {
      if (o.coins > 0) add('coins', o.coins);
      if (o.stars > 0) add('stars', o.stars);
      if (o.xp) for (const k in o.xp) if (o.xp[k] > 0) add('xp:' + k, o.xp[k]);
    }
    return r;
  };
  // разговор — поздравление; каждый человек считается один раз за зиму, в долине и в городе — свои
  const met = CV.friends.met;
  CV.friends.met = function (n) {
    const r = met.apply(this, arguments), G = CV.game;
    if (winter() && n && n.id && G) {
      const place = G.area ? G.area.id : G.home || G.cave ? null : 'valley', T = TREES.includes(place) && tree(place);
      if (T && !T.met.includes(n.id)) { T.met.push(n.id); add('greet', 1, place); }
    }
    return r;
  };

  function give(o) {
    paying = true;
    const r = CV.reward({ stars: o.stars, coins: o.coins });
    paying = false;
    if (o.item) CV.addItem(o.item);
    return [r, o.item ? CV.ITEMS[o.item].name : ''].filter(Boolean).join(' · ');
  }

  // окно ёлки: задания этой зимы и подарки
  function open(tr) {
    const y = year(), T = tree(tr), list = tasks(tr, y);
    ready(tr);
    const row = (id, text, ok, got, left) => `<li class="${got ? 'got' : ok ? 'ready' : ''} ${id === 'main' ? 'main' : ''}">
      <b class="px">${got ? '✓' : ok ? '🎁' : left}</b><span>${esc(text)}${got ? `<small>${esc(T.opened[id])}</small>` : ''}</span>
      ${ok && !got ? `<button class="btn orange px" data-g="${id}">Открыть</button>` : ''}</li>`;
    const m = ui.open('ask yolka', `
      <h3 class="px">${NAME[tr]}</h3>
      <p class="hint">Под ёлкой подарки. Каждый открывается за своё зимнее задание, за все три — главный подарок.</p>
      <ul class="yolka-list">${list.map(t => row(t.id, t.t, done(tr, t), T.opened[t.id], prog(tr, t) + '/' + t.need)).join('')}
        ${row('main', 'Главный подарок: за все три задания', allDone(tr), T.opened.main, '★')}</ul>
      <p class="hint">До конца зимы: ${CV.seasonLeft()} дн. Следующей зимой у ёлки будут новые задания и подарки.</p>
      <div class="row2"><button class="btn px" data-x>Закрыть</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const id = b.dataset.g;
      if (T.opened[id]) return;
      const i = list.findIndex(t => t.id === id);
      const r = give(id === 'main' ? mainGift(tr, y) : gift(tr, y, i, list[i]));
      T.opened[id] = r;
      CV.sfx('coin'); CV.game.cheer(); CV.save();
      ui.close(m);
      ui.toast((id === 'main' ? 'Главный подарок! ' : 'Подарок: ') + r, '#2f8a4f');
      if (ready(tr)) setTimeout(() => open(tr), 400);
    });
  }

  CV.yolka = { POOL, tasks, winter, ready, open, check: checkAll };
})();
