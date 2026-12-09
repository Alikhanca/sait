/* CapEdu Valley — состояние игры, сохранения, награды, задания */
(function () {
  const CV = window.CV;
  const SAVE = 'capedu-valley-save-v1', LEAD = 'capedu-valley-leaders-v1', SET = 'capedu-valley-settings-v1';

  CV.DIRS = {
    cs50: { name: 'CS50', color: '#8b66d4', icon: 'book', desc: 'Ты мыслишь алгоритмами — начни с основ computer science' },
    frontend: { name: 'Frontend', color: '#ef8a3a', icon: 'seed', desc: 'Тебе важно, как всё выглядит и ощущается — делай интерфейсы, которыми приятно пользоваться' },
    backend: { name: 'Backend', color: '#2fa89a', icon: 'pickaxe', desc: 'Ты любишь, когда система работает надёжно — строй серверы, API и базы данных' },
    mobile: { name: 'Mobile', color: '#e8628f', icon: 'phone', desc: 'Ты думаешь о людях с телефоном в руке — создавай мобильные приложения' },
    fullstack: { name: 'Fullstack', color: '#f2b632', icon: 'rocket', desc: 'Тебе интересно всё сразу — собирай продукт целиком, от сервера до экрана' },
    // бонусные зоны: опыт идёт в CS50 (отладка) и Backend (SQL), но у ментора своя метка
    qa: { name: 'QA', color: '#6aa83a', icon: 'bug', desc: '' },
    data: { name: 'SQL', color: '#4a7fd0', icon: 'chart', desc: '' },
  };

  CV.ITEMS = {
    seed: { name: 'Семя идеи', desc: 'Посади на грядку в саду и полей, решив задачу. Вырастет компонент.' },
    can: { name: 'Лейка', desc: 'Полей посаженную идею. Чтобы она выросла, ответь на вопрос по фронтенду.', icon: 'drop' },
    pickaxe: { name: 'Кирка', desc: 'Разбивает камни на тропинках. Иногда внутри монеты, а иногда кристалл.' },
    book: { name: 'Конспект CS50', desc: 'Пузырьковая сортировка: сравнивай соседей и меняй местами, если левый больше. Повторяй, пока есть обмены.' },
    sunflower: { name: 'Компонент', desc: 'Выросший подсолнух-компонент. Три таких — готовый фронтенд-проект.' },
    phone: { name: 'Прототип', desc: 'Собранное в мастерской мобильное приложение. Покажи его на Demo Day!' },
    chest: { name: 'Сервер', desc: 'Починенный сервер из шахты. Отвечает 200 OK.' },
    gem: { name: 'Кристалл', desc: 'Редкая находка из камня. Продаётся за 25 монет у сундука в саду.' },
  };
  CV.itemIcon = id => (CV.ITEMS[id] && CV.ITEMS[id].icon) || id;

  CV.settings = Object.assign({ sound: true, touch: 'auto' }, JSON.parse(localStorage.getItem(SET) || '{}'));
  CV.saveSettings = () => localStorage.setItem(SET, JSON.stringify(CV.settings));

  CV.newState = function (name) {
    return {
      v: 1, name: name || 'Ты',
      day: 1, minutes: 8 * 60, energy: 100, coins: 30, stars: 0,
      inv: [{ id: 'seed', n: 5 }, { id: 'can', n: 1 }, { id: 'pickaxe', n: 1 }, null, null, null, null, null,
        null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
      sel: 0,
      xp: { cs50: 0, frontend: 0, backend: 0, mobile: 0, fullstack: 0 },
      projects: { cs50: 0, frontend: 0, backend: 0, mobile: 0 },
      harvested: 0,
      plots: Array.from({ length: 12 }, () => ({ s: -1, wet: false })),
      rocks: [],
      talked: {},
      demoDone: false,
      code: {}, codeLevel: 0, gardenCode: '',
      bonus: { qa: 0, sql: 0 }, secret: false,
      player: { x: 25 * 16, y: 23 * 16, dir: 0 },
      played: 0,
    };
  };

  CV.hasSave = () => !!localStorage.getItem(SAVE);
  CV.save = function () { if (CV.state) localStorage.setItem(SAVE, JSON.stringify(CV.state)); };
  CV.load = function () {
    try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.v === 1) return s; } catch (e) { /* ignore */ }
    return null;
  };
  CV.clearSave = () => localStorage.removeItem(SAVE);

  /* ---------- инвентарь ---------- */
  CV.count = id => CV.state.inv.reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);
  CV.addItem = function (id, n) {
    n = n || 1;
    const inv = CV.state.inv;
    const s = inv.find(s => s && s.id === id);
    if (s) s.n += n;
    else { const i = inv.findIndex(s => !s); if (i >= 0) inv[i] = { id, n }; }
    CV.hud && CV.hud.update();
  };
  CV.takeItem = function (id, n) {
    n = n || 1;
    const inv = CV.state.inv;
    const i = inv.findIndex(s => s && s.id === id);
    if (i < 0 || inv[i].n < n) return false;
    inv[i].n -= n;
    if (inv[i].n <= 0 && id !== 'seed') inv[i] = null;
    CV.hud && CV.hud.update();
    return true;
  };

  /* ---------- уровни и награды ---------- */
  CV.level = xp => 1 + Math.floor(xp / 100);
  CV.reward = function (o) {
    const s = CV.state;
    const parts = [];
    if (o.stars) { s.stars += o.stars; parts.push('+' + o.stars + ' очков'); }
    if (o.coins) { s.coins += o.coins; parts.push('+' + o.coins + ' монет'); }
    if (o.xp) for (const k in o.xp) {
      const before = CV.level(s.xp[k]);
      s.xp[k] += o.xp[k];
      parts.push('+' + o.xp[k] + ' XP ' + CV.DIRS[k].name);
      if (CV.level(s.xp[k]) > before) setTimeout(() => CV.ui.toast(CV.DIRS[k].name + ': уровень ' + CV.level(s.xp[k]) + '!', CV.DIRS[k].color), 900);
    }
    CV.hud && CV.hud.update();
    CV.save();
    return parts.join(' · ');
  };
  CV.useEnergy = function (n) {
    const s = CV.state;
    if (s.energy < n) {
      CV.ui.toast('Не хватает энергии. Отдохни: Esc → «Лечь спать»', '#c24470');
      CV.sfx('bad');
      return false;
    }
    s.energy = Math.max(0, s.energy - n);
    CV.hud && CV.hud.update();
    return true;
  };
  CV.fullstackOpen = () => { const p = CV.state.projects; return p.cs50 > 0 && p.frontend > 0 && p.backend > 0 && p.mobile > 0; };
  CV.bonus = () => { const s = CV.state; s.bonus = s.bonus || { qa: 0, sql: 0 }; return s.bonus; };
  CV.totalProjects = () => { const p = CV.state.projects, b = CV.bonus(); return p.cs50 + p.frontend + p.backend + p.mobile + b.qa + b.sql + (CV.state.demoDone ? 1 : 0); };
  CV.strongest = function () {
    const xp = CV.state.xp;
    let best = 'cs50';
    for (const k of ['cs50', 'frontend', 'backend', 'mobile']) if (xp[k] > xp[best]) best = k;
    if (xp.fullstack > 0 && ['cs50', 'frontend', 'backend', 'mobile'].every(k => Math.abs(xp[k] - xp[best]) <= 40)) best = 'fullstack';
    return best;
  };

  CV.quests = function () {
    const s = CV.state;
    return [
      { t: 'Поговори с ментором', d: !!s.talked.aidar },
      { t: 'Отсортируй книги в библиотеке', d: s.projects.cs50 > 0 },
      { t: 'Вырасти 3 идеи в саду (' + Math.min(3, s.harvested) + '/3)', d: s.harvested >= 3 },
      { t: 'Запрограммируй полив в Код-саде', d: (s.codeLevel || 0) > 0 },
      { t: 'Почини сервер в шахте', d: s.projects.backend > 0 },
      { t: 'Собери приложение в мастерской', d: s.projects.mobile > 0 },
      { t: 'Demo Day на площади', d: s.demoDone, lock: !CV.fullstackOpen() },
      { t: 'Найди баги в Лаборатории тестов', d: CV.bonus().qa > 0, extra: true },
      { t: 'Напиши SQL-запрос в Офисе аналитики', d: CV.bonus().sql > 0, extra: true },
      { t: 'Найди тайник в лесу', d: !!s.secret, extra: true },
    ];
  };

  /* ---------- лидеры (локальные) ---------- */
  const BOTS = [{ n: 'Игрок А', s: 2100 }, { n: 'Игрок Б', s: 1840 }, { n: 'Игрок В', s: 1620 }, { n: 'Игрок Г', s: 1190 }, { n: 'Игрок Д', s: 980 }];
  CV.leaders = function () {
    let mine = [];
    try { mine = JSON.parse(localStorage.getItem(LEAD) || '[]'); } catch (e) { mine = []; }
    return BOTS.map(b => ({ n: b.n, s: b.s, bot: true })).concat(mine).sort((a, b) => b.s - a.s);
  };
  CV.addLeader = function (n, s) {
    let mine = [];
    try { mine = JSON.parse(localStorage.getItem(LEAD) || '[]'); } catch (e) { mine = []; }
    const id = Date.now();
    mine.push({ n, s, id });
    mine.sort((a, b) => b.s - a.s);
    localStorage.setItem(LEAD, JSON.stringify(mine.slice(0, 20)));
    return id;
  };
})();
