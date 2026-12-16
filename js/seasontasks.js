/* CapEdu Valley — сезонные задания с подарками у фонтанов в долине и в городе.
   Зимой фонтаны превращаются в ёлки, весной, летом и осенью задания ждут у самих фонтанов.
   У каждого места по три задания: за каждое — подарок, за все три — главный подарок.
   Каждый сезон задания и подарки новые: они берутся из списков ниже и меняются от года к году. */
(function () {
  const CV = window.CV, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // c — счётчик в сохранении (считается прирост за сезон), greet — разговоры с разными людьми в этом месте,
  // coins / stars — заработать за сезон, xp — опыт направления; w — трудность, от неё зависит подарок
  const POOL = {
    winter: {
      valley: [
        { id: 'skate', t: _t("Прокатись на коньках по катку «Медеу»"), c: 'skates', need: 1, w: 1 },
        { id: 'greetV', t: _t("Поздравь с зимой трёх жителей или менторов долины: просто поговори с ними"), greet: 'valley', need: 3, w: 1 },
        { id: 'coins80', t: _t("Заработай 80 монет"), coins: 80, need: 80, w: 2 },
        { id: 'pet', t: _t("Погладь Байта: ему тоже нужен праздник"), c: 'petCount', need: 1, w: 1 },
        { id: 'xpCs', t: _t("Получи 20 опыта CS50 (библиотека, Код-сад)"), xp: 'cs50', need: 20, w: 2 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'skate2', t: _t("Покатайся на коньках в два разных дня"), c: 'skates', need: 2, w: 3 },
        { id: 'xpFront', t: _t("Получи 20 опыта Frontend (сад, Код-сад)"), xp: 'frontend', need: 20, w: 2 },
        { id: 'greetV5', t: _t("Поздравь пятерых соседей и менторов долины"), greet: 'valley', need: 5, w: 3 },
        { id: 'eat', t: _t("Согрейся: дважды съешь или выпей что-нибудь горячее"), c: 'ate', need: 2, w: 1 },
        { id: 'xpMob', t: _t("Получи 20 опыта Mobile (мастерская)"), xp: 'mobile', need: 20, w: 2 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
      ],
      city: [
        { id: 'puck', t: _t("Забей шайбу на городском стадионе"), c: 'goals', need: 1, w: 2 },
        { id: 'greetC', t: _t("Поздравь с зимой трёх горожан: просто поговори с ними"), greet: 'city', need: 3, w: 1 },
        { id: 'xpBack', t: _t("Получи 20 опыта Backend (серверная, Docker-склад)"), xp: 'backend', need: 20, w: 2 },
        { id: 'eat', t: _t("Перекуси: дважды съешь или выпей что-нибудь (кафе и рынок — в городе)"), c: 'ate', need: 2, w: 1 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
        { id: 'xpFull', t: _t("Получи 20 опыта Fullstack (ревью кода, Docker-склад)"), xp: 'fullstack', need: 20, w: 3 },
        { id: 'greetC5', t: _t("Поздравь пятерых горожан и гостей города"), greet: 'city', need: 5, w: 3 },
        { id: 'coins120', t: _t("Заработай 120 монет"), coins: 120, need: 120, w: 3 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'puck2', t: _t("Забей шайбу в два разных дня"), c: 'goals', need: 2, w: 3 },
      ],
    },
    spring: {
      valley: [
        { id: 'harvest', t: _t("Собери 2 урожая в саду"), c: 'harvested', need: 2, w: 2 },
        { id: 'greetV', t: _t("Поздравь с Наурызом трёх жителей или менторов долины: просто поговори с ними"), greet: 'valley', need: 3, w: 1 },
        { id: 'pet', t: _t("Погладь Байта: он радуется весне"), c: 'petCount', need: 1, w: 1 },
        { id: 'xpFront', t: _t("Получи 20 опыта Frontend (сад, Код-сад)"), xp: 'frontend', need: 20, w: 2 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'coins80', t: _t("Заработай 80 монет"), coins: 80, need: 80, w: 2 },
        { id: 'harvest4', t: _t("Собери 4 урожая в саду"), c: 'harvested', need: 4, w: 3 },
        { id: 'xpCs', t: _t("Получи 20 опыта CS50 (библиотека, Код-сад)"), xp: 'cs50', need: 20, w: 2 },
        { id: 'eat', t: _t("Попробуй весенние угощения: дважды поешь"), c: 'ate', need: 2, w: 1 },
        { id: 'greetV5', t: _t("Поздравь с Наурызом пятерых соседей и менторов долины"), greet: 'valley', need: 5, w: 3 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
      ],
      city: [
        { id: 'goal', t: _t("Забей гол на городском стадионе"), c: 'goals', need: 1, w: 2 },
        { id: 'greetC', t: _t("Поздравь с Наурызом трёх горожан: просто поговори с ними"), greet: 'city', need: 3, w: 1 },
        { id: 'xpBack', t: _t("Получи 20 опыта Backend (серверная, Docker-склад)"), xp: 'backend', need: 20, w: 2 },
        { id: 'eat', t: _t("Перекуси в городе: дважды съешь или выпей что-нибудь"), c: 'ate', need: 2, w: 1 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
        { id: 'xpFull', t: _t("Получи 20 опыта Fullstack (ревью кода, Docker-склад)"), xp: 'fullstack', need: 20, w: 3 },
        { id: 'greetC5', t: _t("Поздравь с Наурызом пятерых горожан и гостей города"), greet: 'city', need: 5, w: 3 },
        { id: 'coins120', t: _t("Заработай 120 монет"), coins: 120, need: 120, w: 3 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'goal2', t: _t("Забей гол в два разных дня"), c: 'goals', need: 2, w: 3 },
      ],
    },
    summer: {
      valley: [
        { id: 'hoop', t: _t("Забрось мяч в кольцо на стритбольной площадке «Медеу»"), c: 'hoops', need: 1, w: 2 },
        { id: 'harvest', t: _t("Собери 3 урожая в саду"), c: 'harvested', need: 3, w: 2 },
        { id: 'greetV', t: _t("Поздравь с летом трёх жителей или менторов долины: просто поговори с ними"), greet: 'valley', need: 3, w: 1 },
        { id: 'pet', t: _t("Погладь Байта: ему жарко, но он рад"), c: 'petCount', need: 1, w: 1 },
        { id: 'xpMob', t: _t("Получи 20 опыта Mobile (мастерская)"), xp: 'mobile', need: 20, w: 2 },
        { id: 'hoop2', t: _t("Забрось мяч в кольцо в два разных дня"), c: 'hoops', need: 2, w: 3 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'eat', t: _t("Освежись: дважды съешь или выпей что-нибудь"), c: 'ate', need: 2, w: 1 },
        { id: 'xpFront', t: _t("Получи 20 опыта Frontend (сад, Код-сад)"), xp: 'frontend', need: 20, w: 2 },
        { id: 'coins80', t: _t("Заработай 80 монет"), coins: 80, need: 80, w: 2 },
        { id: 'greetV5', t: _t("Поздравь с летом пятерых соседей и менторов долины"), greet: 'valley', need: 5, w: 3 },
      ],
      city: [
        { id: 'goal', t: _t("Забей гол на городском стадионе"), c: 'goals', need: 1, w: 2 },
        { id: 'greetC', t: _t("Поздравь с летом трёх горожан: просто поговори с ними"), greet: 'city', need: 3, w: 1 },
        { id: 'xpBack', t: _t("Получи 20 опыта Backend (серверная, Docker-склад)"), xp: 'backend', need: 20, w: 2 },
        { id: 'eat', t: _t("Освежись в городе: дважды съешь или выпей что-нибудь"), c: 'ate', need: 2, w: 1 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
        { id: 'xpFull', t: _t("Получи 20 опыта Fullstack (ревью кода, Docker-склад)"), xp: 'fullstack', need: 20, w: 3 },
        { id: 'goal2', t: _t("Забей гол в два разных дня"), c: 'goals', need: 2, w: 3 },
        { id: 'coins120', t: _t("Заработай 120 монет"), coins: 120, need: 120, w: 3 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'greetC5', t: _t("Поздравь с летом пятерых горожан и гостей города"), greet: 'city', need: 5, w: 3 },
      ],
    },
    autumn: {
      valley: [
        { id: 'harvest', t: _t("Осенний урожай: собери 3 урожая в саду"), c: 'harvested', need: 3, w: 2 },
        { id: 'greetV', t: _t("Поздравь с Днём знаний трёх жителей или менторов долины: просто поговори с ними"), greet: 'valley', need: 3, w: 1 },
        { id: 'xpCs', t: _t("Снова за учёбу: получи 25 опыта CS50 (библиотека, Код-сад)"), xp: 'cs50', need: 25, w: 2 },
        { id: 'pet', t: _t("Погладь Байта: он гоняется за листьями"), c: 'petCount', need: 1, w: 1 },
        { id: 'hoop', t: _t("Забрось мяч в кольцо на «Медеу», пока тепло"), c: 'hoops', need: 1, w: 2 },
        { id: 'eat', t: _t("Попробуй алматинские яблоки и выпечку: дважды поешь"), c: 'ate', need: 2, w: 1 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'harvest5', t: _t("Большой урожай: собери 5 урожаев"), c: 'harvested', need: 5, w: 3 },
        { id: 'xpMob', t: _t("Получи 20 опыта Mobile (мастерская)"), xp: 'mobile', need: 20, w: 2 },
        { id: 'coins80', t: _t("Заработай 80 монет"), coins: 80, need: 80, w: 2 },
        { id: 'greetV5', t: _t("Поздравь с Днём знаний пятерых соседей и менторов долины"), greet: 'valley', need: 5, w: 3 },
      ],
      city: [
        { id: 'goal', t: _t("Забей гол на городском стадионе"), c: 'goals', need: 1, w: 2 },
        { id: 'greetC', t: _t("Поздравь с Днём знаний трёх горожан: просто поговори с ними"), greet: 'city', need: 3, w: 1 },
        { id: 'xpBack', t: _t("Получи 20 опыта Backend (серверная, Docker-склад)"), xp: 'backend', need: 20, w: 2 },
        { id: 'eat', t: _t("Согрейся в городе: дважды съешь или выпей что-нибудь"), c: 'ate', need: 2, w: 1 },
        { id: 'stars100', t: _t("Набери 100 очков за задания"), stars: 100, need: 100, w: 2 },
        { id: 'xpFull', t: _t("Получи 20 опыта Fullstack (ревью кода, Docker-склад)"), xp: 'fullstack', need: 20, w: 3 },
        { id: 'goal2', t: _t("Забей гол в два разных дня"), c: 'goals', need: 2, w: 3 },
        { id: 'coins120', t: _t("Заработай 120 монет"), coins: 120, need: 120, w: 3 },
        { id: 'daily', t: _t("Выполни поручение дня"), c: 'dailyDone', need: 1, w: 2 },
        { id: 'greetC5', t: _t("Поздравь с Днём знаний пятерых горожан и гостей города"), greet: 'city', need: 5, w: 3 },
      ],
    },
  };
  // название окна, подпись над местом, слово для подсказок
  const SE = {
    winter: { name: { valley: _t("Ёлка на площади долины"), city: _t("Городская ёлка") }, label: _t("Ёлка"), under: { valley: _t("Под ёлкой в долине"), city: _t("Под городской ёлкой") }, word: _t("зимы"), next: _t("Следующей зимой") },
    spring: { name: { valley: _t("Весенний фонтан долины"), city: _t("Весенний фонтан в городе") }, label: _t("Фонтан"), under: { valley: _t("У фонтана в долине"), city: _t("У фонтана в городе") }, word: _t("весны"), next: _t("Следующей весной") },
    summer: { name: { valley: _t("Летний фонтан долины"), city: _t("Летний фонтан в городе") }, label: _t("Фонтан"), under: { valley: _t("У фонтана в долине"), city: _t("У фонтана в городе") }, word: _t("лета"), next: _t("Следующим летом") },
    autumn: { name: { valley: _t("Осенний фонтан долины"), city: _t("Осенний фонтан в городе") }, label: _t("Фонтан"), under: { valley: _t("У фонтана в долине"), city: _t("У фонтана в городе") }, word: _t("осени"), next: _t("Следующей осенью") },
  };
  const ITEMS = {
    winter: ['coffee', 'baursak', 'apple', 'samsa', 'nan', 'iron', 'silver', 'coffee', 'gold', 'baursak'],
    spring: ['seed', 'baursak', 'apple', 'nan', 'seed', 'copper', 'samsa', 'silver', 'apple'],
    summer: ['apple', 'samsa', 'coffee', 'seed', 'iron', 'nan', 'silver', 'apple', 'gold'],
    autumn: ['apple', 'apple', 'nan', 'coffee', 'seed', 'copper', 'baursak', 'silver', 'samsa', 'iron'],
  };
  const MAIN = {
    winter: [
      { stars: 120, coins: 100 },
      { stars: 100, coins: 60, item: 'gold' },
      { stars: 150, coins: 80, item: 'gem' },
      { coins: 150, stars: 60, item: 'silver' },
      { stars: 120, coins: 90, item: 'diamond' },
    ],
    spring: [
      { stars: 100, coins: 80, item: 'rareseed' },
      { stars: 130, coins: 60, item: 'gem' },
      { coins: 140, stars: 70, item: 'rareseed' },
      { stars: 110, coins: 90, item: 'gold' },
    ],
    summer: [
      { stars: 120, coins: 90, item: 'gold' },
      { coins: 150, stars: 60, item: 'rareseed' },
      { stars: 140, coins: 70, item: 'gem' },
      { stars: 100, coins: 100, item: 'diamond' },
    ],
    autumn: [
      { stars: 110, coins: 90, item: 'rareseed' },
      { coins: 140, stars: 70, item: 'gold' },
      { stars: 140, coins: 60, item: 'gem' },
      { stars: 120, coins: 100, item: 'diamond' },
    ],
  };
  const TREES = ['valley', 'city'];
  const SALT = { winter: 0, spring: 1, summer: 2, autumn: 3 }; // у зимы 0: её задания остались такими же, как у прежних ёлок

  const season = () => CV.state ? CV.season().id : null;
  const active = () => !!SE[season()];
  const year = () => Math.floor((CV.state.day - 1) / 28); // год в игре — 4 сезона по 7 дней
  const qtr = () => Math.floor((CV.state.day - 1) / 7);    // номер сезона с начала игры

  // задания сезона: список перемешивается по году (один и тот же сезон — всегда одни задания),
  // три задания разных видов (гол и два гола, монеты в долине и в городе вместе не попадают);
  // задания тех же видов, что в этом сезоне прошлого года, идут в конец очереди, поэтому подряд они почти не повторяются
  const fam = t => t.id.replace(/\d+$/, '');
  const cache = {};
  function pick(se, tree, y, salt, last) {
    const taken = tree === 'city' ? tasks(se, 'valley', y).map(fam) : [];
    let h = (y + 1) * 7919 + salt * 104729 + (tree === 'city' ? 31337 : 0) + SALT[se] * 15485863;
    const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
    const P = POOL[se][tree].slice();
    for (let i = P.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [P[i], P[k]] = [P[k], P[i]]; }
    P.sort((a, b) => last.includes(fam(a)) - last.includes(fam(b))); // sort устойчивый: порядок внутри групп сохраняется
    const out = [];
    for (const t of P) if (out.length < 3 && !taken.includes(fam(t)) && !out.some(o => fam(o) === fam(t))) out.push(t);
    return out;
  }
  function tasks(se, tree, y) {
    const key = se + tree + y;
    if (cache[key]) return cache[key];
    const last = y > 0 ? tasks(se, tree, y - 1).map(fam) : [], prev = y > 0 ? tasks(se, tree, y - 1).map(t => t.id).sort().join() : '';
    let out, salt = 0;
    do out = pick(se, tree, y, salt++, last); while (out.map(t => t.id).sort().join() === prev && salt < 20);
    return (cache[key] = out);
  }
  const current = tr => tasks(season(), tr, year());
  // подарок за задание: монеты или очки (чем труднее задание, тем больше) и предмет; меняется от года к году
  function gift(se, tree, y, i, t) {
    const k = y * 3 + i + (tree === 'city' ? 5 : 0) + SALT[se], o = {};
    if (k % 2) o.coins = 20 + 20 * t.w; else o.stars = 30 + 30 * t.w;
    if (t.w > 1) o[o.coins ? 'stars' : 'coins'] = 10 * t.w;
    o.item = ITEMS[se][k % ITEMS[se].length];
    return o;
  }
  const mainGift = (se, tree, y) => MAIN[se][(y + (tree === 'city' ? 2 : 0)) % MAIN[se].length];

  // прогресс сезона по обоим местам; base — значения счётчиков в начале сезона
  function st() {
    const s = CV.state, q = qtr();
    // прогресс зимних ёлок из прежней версии (s.yolka) переносится, чтобы не пропал
    if (s.yolka && s.yolka.trees && s.yolka.year === year() && season() === 'winter' && !s.seasonal) s.seasonal = { q, trees: s.yolka.trees };
    delete s.yolka;
    if (!s.seasonal || s.seasonal.q !== q) {
      s.seasonal = { q, trees: {} };
      for (const tr of TREES) {
        const base = {};
        for (const t of current(tr)) if (t.c) base[t.c] = s[t.c] || 0;
        s.seasonal.trees[tr] = { prog: {}, base, met: [], opened: {}, seen: {} };
      }
      log();
      const se = SE[season()]; // в первый день игры подсказок и так много — объявление со второго дня
      if (s.day > 1) setTimeout(() => ui.toast(_t("Новые задания {0}! {1} в долине и в городе ждут, под ними подарки", se.word, se.label === _t("Ёлка") ? _t("Ёлки") : _t("Фонтаны")), '#2f8a4f'), 5200);
    }
    return s.seasonal;
  }
  const tree = tr => st().trees[tr];
  function prog(tr, t) {
    const T = tree(tr), v = t.c ? (CV.state[t.c] || 0) - (T.base[t.c] || 0) : T.prog[t.id] || 0;
    return Math.max(0, Math.min(t.need, v));
  }
  const done = (tr, t) => prog(tr, t) >= t.need;
  const allDone = tr => current(tr).every(t => done(tr, t));

  // сколько подарков ждёт; заодно замечаем только что выполненные задания
  function ready(tr) {
    if (!active()) return 0;
    const T = tree(tr);
    let n = 0;
    for (const t of current(tr)) {
      if (!done(tr, t)) continue;
      if (!T.seen[t.id]) { T.seen[t.id] = true; log(); setTimeout(() => { ui.toast(_t("Сезонное задание выполнено! {0} тебя ждёт подарок", SE[season()].under[tr]), '#2f8a4f'); CV.sfx('ok'); }, 700); }
      if (!T.opened[t.id]) n++;
    }
    if (allDone(tr) && !T.opened.main) n++;
    return n;
  }
  const check = () => { if (active()) TREES.forEach(ready); };
  // подпись над ёлкой или фонтаном
  const label = tr => SE[season()].label + (ready(tr) ? _t(" · подарок!") : '');

  function add(kind, n, place) {
    if (!active()) return;
    for (const tr of TREES) for (const t of current(tr)) {
      if (done(tr, t)) continue;
      if ((kind === 'coins' && t.coins) || (kind === 'stars' && t.stars) || (kind === 'xp:' + t.xp) || (kind === 'greet' && t.greet === place)) tree(tr).prog[t.id] = (tree(tr).prog[t.id] || 0) + n;
    }
    check();
  }

  // заработанное за сезон: монеты, очки, опыт (сами подарки не в счёт)
  let paying = false;
  const reward = CV.reward;
  CV.reward = function (o) {
    const r = reward(o);
    if (!paying && o && active()) {
      if (o.coins > 0) add('coins', o.coins);
      if (o.stars > 0) add('stars', o.stars);
      if (o.xp) for (const k in o.xp) if (o.xp[k] > 0) add('xp:' + k, o.xp[k]);
    }
    return r;
  };
  // разговор — поздравление; каждый человек считается один раз за сезон, в долине и в городе — свои
  const met = CV.friends.met;
  CV.friends.met = function (n) {
    const r = met.apply(this, arguments), G = CV.game;
    if (active() && n && n.id && G) {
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

  // окно: задания сезона и подарки
  function open(tr) {
    const se = season(), y = year(), T = tree(tr), list = current(tr);
    ready(tr);
    const row = (id, text, ok, got, left) => `<li class="${got ? 'got' : ok ? 'ready' : ''} ${id === 'main' ? 'main' : ''}">
      <b class="px">${got ? '✓' : ok ? '🎁' : left}</b><span>${esc(text)}${got ? `<small>${esc(T.opened[id])}</small>` : ''}</span>
      ${ok && !got ? `<button class="btn orange px" data-g="${id}">${_t("Открыть")}</button>` : ''}</li>`;
    const m = ui.open('ask stasks ' + se, `
      <h3 class="px">${SE[se].name[tr]}</h3>
      <p class="hint">${_t("Задания {0}: за каждое — подарок, за все три — главный подарок.", SE[se].word)}</p>
      <ul class="stasks-list">${list.map(t => row(t.id, t.t, done(tr, t), T.opened[t.id], prog(tr, t) + '/' + t.need)).join('')}
        ${row('main', _t("Главный подарок: за все три задания"), allDone(tr), T.opened.main, '★')}</ul>
      <p class="hint">${CV.seasonLeft() === null ? _t("Сезон закрепил админ: задания не сменятся, пока он идёт.") : _t("До конца сезона: {0} дн. {1} будут новые задания и подарки.", CV.seasonLeft(), SE[se].next)}</p>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => {
      const id = b.dataset.g;
      if (T.opened[id]) return;
      const i = list.findIndex(t => t.id === id);
      let r = give(id === 'main' ? mainGift(se, tr, y) : gift(se, tr, y, i, list[i]));
      if (id === 'main') r = [r, CV.clothes.seasonGift(se)].filter(Boolean).join(' · '); // и сезонная вещь в шкаф
      T.opened[id] = r;
      log(); CV.checkAch();
      CV.sfx('coin'); CV.game.cheer(); CV.save();
      ui.close(m);
      ui.toast((id === 'main' ? _t("Главный подарок! ") : _t("Подарок: ")) + r, '#2f8a4f');
      if (ready(tr)) setTimeout(() => open(tr), 400);
    });
  }

  /* ---------- альбом сезонов: летопись каждого сезона — сколько заданий сделано и открыт ли главный подарок ---------- */
  function log() {
    const s = CV.state, q = qtr();
    s.seasonLog = s.seasonLog || {};
    const e = { se: season(), y: year() };
    for (const tr of TREES) {
      const T = s.seasonal.trees[tr]; if (!T) continue;
      e[tr] = [current(tr).filter(t => done(tr, t)).length, !!T.opened.main];
    }
    s.seasonLog[q] = e;
  }
  const NAMES = { winter: _t("Зима"), spring: _t("Весна"), summer: _t("Лето"), autumn: _t("Осень") };
  const ORDER = ['spring', 'summer', 'autumn', 'winter'];
  function album() {
    const s = CV.state;
    if (active()) st();
    const L = s.seasonLog || {}, nowQ = qtr(), years = Math.floor(nowQ / 4) + 1;
    let html = '';
    for (let y = years - 1; y >= 0; y--) {
      html += `<h4 class="px">${_t("Год {0}", y + 1)}</h4><div class="salbum-row">`;
      for (let i = 0; i < 4; i++) {
        const q = y * 4 + i, e = L[q], se = ORDER[i];
        if (q > nowQ) { html += `<div class="salbum-card ${se} future"><b class="px">${NAMES[se]}</b><span>${_t("впереди")}</span></div>`; continue; }
        if (!e) { html += `<div class="salbum-card ${se} empty"><b class="px">${NAMES[se]}</b><span>${_t("нет записей")}</span></div>`; continue; }
        const line = (tr, n) => { const v = e[tr] || [0, false]; return `<span>${n}: ${v[0]}/3 ${v[1] ? '🎁' : ''}</span>`; };
        const star = e.valley && e.city && e.valley[1] && e.city[1];
        html += `<div class="salbum-card ${se} ${q === nowQ ? 'now' : ''}"><b class="px">${NAMES[se]}${star ? ' ★' : ''}</b>${line('valley', _t("Долина"))}${line('city', _t("Город"))}${q === nowQ ? _t("<i>идёт сейчас</i>") : ''}</div>`;
      }
      html += '</div>';
    }
    const m = ui.open('ask salbum', `<h3 class="px">${_t("Альбом сезонов")}</h3>
      <p class="hint">${_t("Каждый сезон у фонтанов (зимой у ёлок) по три задания. 🎁 — открыт главный подарок, ★ — главные подарки и в долине, и в городе.")}</p>
      ${html}<div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }
  // значки за сезоны
  const mains = s => Object.values(s.seasonLog || {}).filter(e => (e.valley && e.valley[1]) || (e.city && e.city[1]));
  CV.ACH.push(
    { id: 'seasonStar', icon: 'chest', n: _t("Сезон на отлично"), d: _t("За один сезон открой главные подарки и в долине, и в городе"), t: s => Object.values(s.seasonLog || {}).some(e => e.valley && e.city && e.valley[1] && e.city[1]) },
    { id: 'seasons4', icon: 'gem', n: _t("Все времена года"), d: _t("Открой главный подарок у фонтана или ёлки весной, летом, осенью и зимой"), t: s => new Set(mains(s).map(e => e.se)).size >= 4 },
  );

  CV.seasonTasks = { POOL, tasks, current, active, ready, label, open, check, album };
})();
