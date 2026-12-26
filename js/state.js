/* CapEdu Valley — состояние игры, сохранения, награды, задания */
(function () {
  const CV = window.CV;
  const SAVE = 'capedu-valley-save-v1', LEAD = 'capedu-valley-leaders-v1', SET = 'capedu-valley-settings-v1';

  CV.DIRS = {
    cs50: { name: 'CS50', color: '#8b66d4', icon: 'book', desc: _t("Ты мыслишь алгоритмами — начни с основ computer science") },
    frontend: { name: 'Frontend', color: '#ef8a3a', icon: 'seed', desc: _t("Тебе важно, как всё выглядит и ощущается — делай интерфейсы, которыми приятно пользоваться") },
    backend: { name: 'Backend', color: '#2fa89a', icon: 'pickaxe', desc: _t("Ты любишь, когда система работает надёжно — строй серверы, API и базы данных") },
    mobile: { name: 'Mobile', color: '#e8628f', icon: 'phone', desc: _t("Ты думаешь о людях с телефоном в руке — создавай мобильные приложения") },
    fullstack: { name: 'Fullstack', color: '#f2b632', icon: 'rocket', desc: _t("Тебе интересно всё сразу — собирай продукт целиком, от сервера до экрана") },
    // бонусные зоны: опыт идёт в CS50 (отладка) и Backend (SQL), но у ментора своя метка
    qa: { name: 'QA', color: '#6aa83a', icon: 'bug', desc: '' },
    data: { name: 'SQL', color: '#4a7fd0', icon: 'chart', desc: '' },
    // зоны второго этапа: тоже только метки менторов и сообщения о проектах
    review: { name: _t("Ревью"), color: '#9b5de5', icon: 'book', desc: '' },
    docker: { name: 'DevOps', color: '#2496ed', icon: 'chest', desc: '' },
    git: { name: 'Git', color: '#f05033', icon: 'branch', desc: '' },
    hack: { name: _t("Хакатон"), color: '#e0457b', icon: 'rocket', desc: '' },
  };

  CV.ITEMS = {
    seed: { name: _t("Семя идеи"), desc: _t("Посади на грядку в саду и полей, решив задачу. Вырастет компонент.") },
    can: { name: _t("Лейка"), desc: _t("Полей посаженную идею. Чтобы она выросла, ответь на вопрос по фронтенду."), icon: 'drop' },
    pickaxe: {
      get name() { return CV.PICKS[CV.pickLevel()].n; },
      get desc() { const p = CV.PICKS[CV.pickLevel()]; return _t("Разбивает камни на тропинках и добывает руду в шахте. {0}", p.d); },
    },
    book: { name: _t("Конспект CS50"), desc: _t("Пузырьковая сортировка: сравнивай соседей и меняй местами, если левый больше. Повторяй, пока есть обмены.") },
    sunflower: { name: _t("Компонент"), desc: _t("Выросший подсолнух-компонент. Три таких — готовый фронтенд-проект.") },
    phone: { name: _t("Прототип"), desc: _t("Собранное в мастерской мобильное приложение. Покажи его на Demo Day!") },
    chest: { name: _t("Сервер"), desc: _t("Починенный сервер из шахты. Отвечает 200 OK.") },
    gem: { name: _t("Кристалл"), desc: _t("Редкая находка из камня и из шахты. В обменнике у шахты дают 30 монет, в сундуке сада — 25.") },
    coal: { name: _t("Уголь"), desc: _t("Самая частая находка на первом ярусе шахты. Обменник даёт 3 монеты.") },
    copper: { name: _t("Медная руда"), desc: _t("Рыжие прожилки в камне. Обменник даёт 6 монет. Нужна для железной кирки.") },
    iron: { name: _t("Железная руда"), desc: _t("Крепкая руда. Обменник даёт 10 монет. Нужна для золотой кирки.") },
    silver: { name: _t("Серебро"), desc: _t("Встречается со второго яруса. Обменник даёт 18 монет.") },
    gold: { name: _t("Золото"), desc: _t("Блестит даже в темноте. Обменник даёт 30 монет. Нужно для алмазной кирки.") },
    diamond: { name: _t("Алмаз"), desc: _t("Редкость с самого дна шахты. Обменник даёт 75 монет.") },
    baursak: { name: _t("Баурсак"), desc: _t("Горячий и пышный, из пекарни Жанар. Выбери и нажми E (или ещё раз на ячейку): +20 энергии.") },
    coffee: { name: _t("Кофе"), icon: 'cup', desc: _t("Капучино из кафе «console.log» в городе. Выбери и нажми E: +30 энергии.") },
    rareseed: { name: _t("Кристальное семя"), desc: _t("Куплено на ярмарке у Сауле. Выбери его и посади на грядку: вырастет кристальный цветок.") },
    crystal: { name: _t("Кристальный цветок"), desc: _t("Редкий цветок из кристального семени. Сауле на ярмарке купит его за 120 монет.") },
    apple: { name: _t("Яблоко"), desc: _t("Сочное алматинское яблоко с городского рынка. Выбери и нажми E: +15 энергии.") },
    samsa: { name: _t("Самса"), desc: _t("Горячая самса из тандыра на городском рынке. Выбери и нажми E: +35 энергии.") },
    nan: { name: _t("Лепёшка"), desc: _t("Лепёшка из тандыра — сытно, удобно взять в шахту. Выбери и нажми E (или ещё раз на ячейку): +45 энергии.") },
  };
  /* ---------- еда из пекарни ---------- */
  // хитбокс персонажа у ног: два персонажа не могут стоять ближе
  CV.bodyHit = (ax, ay, bx, by) => Math.abs(ax - bx) < 12 && Math.abs(ay - by) < 8;
  // шаг из (x,y) в (nx,ny) упирается в персонажа o? Если уже касаемся — можно только отходить
  CV.bodyBlocks = (x, y, nx, ny, o) => CV.bodyHit(nx, ny, o.x, o.y) &&
    (!CV.bodyHit(x, y, o.x, o.y) || Math.hypot(nx - o.x, ny - o.y) < Math.hypot(x - o.x, y - o.y));
  CV.FOOD = { baursak: 20, nan: 45, coffee: 30, apple: 15, samsa: 35 };
  CV.eat = function (id) {
    const s = CV.state;
    if (CV.game && CV.game.busy()) return false;
    if (s.energy >= 100) { CV.ui.toast(_t("Ты и так полон сил — оставь на потом"), '#b5653a'); return false; }
    if (!CV.takeItem(id)) return false;
    s.energy = Math.min(100, s.energy + CV.FOOD[id]);
    s.ate = (s.ate || 0) + 1;
    CV.save(); CV.hud.update();
    const done = () => { CV.sfx('ok'); CV.ui.toast(_t("Ням! {0}: +{1} энергии", CV.ITEMS[id].name, CV.FOOD[id]), '#b5653a'); CV.game && CV.game.float('bolt', '+' + CV.FOOD[id], CV.P.yellowL); };
    if (CV.game && CV.game.animate) CV.game.animate('eat', { item: id, end: done }); else done();
    return true;
  };
  CV.NEIGHBORS = ['nurlan', 'zhanar', 'aidos', 'gulnara', 'bauyrzhan', 'serik'];
  CV.metCount = () => CV.NEIGHBORS.filter(k => (CV.state.met || {})[k]).length;
  CV.itemIcon = id => (id === 'pickaxe' && CV.pickLevel() ? 'pickaxe' + CV.pickLevel() : (CV.ITEMS[id] && CV.ITEMS[id].icon) || id);

  /* ---------- шахта: руды, цены обменника, кирки ---------- */
  // h — сколько ударов простой киркой, p — цена в обменнике
  CV.ORES = {
    coal: { h: 1, p: 3 }, copper: { h: 2, p: 6 }, iron: { h: 2, p: 10 }, silver: { h: 3, p: 18 },
    gem: { h: 3, p: 30 }, gold: { h: 3, p: 30 }, diamond: { h: 4, p: 75 },
  };
  // шансы руды на каждом ярусе (в процентах)
  CV.FLOORS = [
    null,
    { n: _t("Ярус 1 · Угольный"), need: 0, mix: { coal: 46, copper: 34, iron: 15, gem: 5 } },
    { n: _t("Ярус 2 · Серебряный"), need: 1, mix: { copper: 22, iron: 33, silver: 27, gold: 12, gem: 6 } },
    { n: _t("Ярус 3 · Алмазный"), need: 2, mix: { iron: 18, silver: 28, gold: 30, gem: 14, diamond: 10 } },
  ];
  CV.PICKS = [
    { n: _t("Кирка"), d: _t("Простая: открывает первый ярус шахты.") },
    { n: _t("Железная кирка"), d: _t("Бьёт сильнее и открывает второй ярус шахты."), cost: { coins: 100, copper: 5 } },
    { n: _t("Золотая кирка"), d: _t("Ещё сильнее и открывает третий ярус шахты."), cost: { coins: 250, iron: 6, silver: 3 } },
    { n: _t("Алмазная кирка"), d: _t("Раскалывает любую руду с одного-двух ударов и тратит меньше энергии."), cost: { coins: 500, gold: 5, diamond: 1 } },
  ];
  CV.mineState = function () {
    const s = CV.state;
    s.mine = s.mine || { pick: 0, day: 0, mined: {}, ores: 0, sold: 0, earned: 0, deep: 1 };
    if (s.mine.day !== s.day) { s.mine.day = s.day; s.mine.mined = {}; } // за ночь руда нарастает заново
    return s.mine;
  };
  CV.pickLevel = () => (CV.state && CV.state.mine && CV.state.mine.pick) || 0;
  // спрос дня: одна руда сегодня стоит в полтора раза дороже
  CV.hotOre = () => { const k = ['copper', 'iron', 'silver', 'gold', 'coal']; return k[(CV.state.day * 7 + 3) % k.length]; };
  CV.orePrice = id => Math.round(CV.ORES[id].p * (CV.hotOre() === id ? 1.5 : 1));

  CV.settings = Object.assign({ sound: true, touch: 'auto', vol: 100, big: false, calm: false }, JSON.parse(localStorage.getItem(SET) || '{}'));
  CV.saveSettings = () => { localStorage.setItem(SET, JSON.stringify(CV.settings)); CV.applySettings(); };
  // крупный текст — класс на <html>; громкость и спокойный режим читаются там, где нужны
  CV.applySettings = () => document.documentElement.classList.toggle('big-ui', !!CV.settings.big);
  CV.volume = () => (CV.settings.sound ? (CV.settings.vol == null ? 100 : CV.settings.vol) / 100 : 0);
  CV.applySettings();

  CV.newState = function (name) {
    return {
      v: 1, name: name || _t("Ты"),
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
      ach: {}, pet: false, petDay: 0, petCount: 0,
      mine: { pick: 0, day: 1, mined: {}, ores: 0, sold: 0, earned: 0, deep: 1 },
      met: {}, mail: { day: 0, unread: 0, n: 0 }, ate: 0,
      player: { x: 25 * 16, y: 23 * 16, dir: 0 },
      played: 0, measure: {},
    };
  };

  // localStorage is only a one-time migration source. Keep the last signed
  // snapshot and a non-exportable device key in IndexedDB. This catches file
  // edits, not arbitrary code running in the game or a compromised device.
  let snapshot = null, vault, key, pending = Promise.resolve(), loaded = false;
  const bytes = text => new TextEncoder().encode(text);
  const request = req => new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  function persist(text) {
    snapshot = text;
    pending = pending.then(async () => {
      if (!vault || !key) throw Error('Storage unavailable');
      const mac = await crypto.subtle.sign('HMAC', key, bytes(text || ''));
      await new Promise((resolve,reject) => {
        const tx = vault.transaction('saves','readwrite');
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error);
        tx.objectStore('saves').put({text,mac}, 'current');
      });
      localStorage.removeItem(SAVE);
    }).catch(() => CV.ui?.toast(_t("Не удалось записать игру на устройство.")));
    return pending;
  }
  CV.flushLocal = () => pending;
  CV.saveReady = (async () => {
    try {
      const open = indexedDB.open('capedu-device-v2',1);
      open.onupgradeneeded = () => open.result.createObjectStore('saves');
      vault = await request(open);
      const candidate = await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
      const store = vault.transaction('saves','readwrite').objectStore('saves');
      const read = store.get('key'), current = store.get('current');
      read.onsuccess = () => { if (!read.result) store.put(candidate,'key'); };
      const row = await request(current);
      key = read.result || candidate;
      if (row) {
        if (!await crypto.subtle.verify('HMAC',key,row.mac,bytes(row.text || ''))) throw Error('Invalid save');
        snapshot = row.text;
      } else {
        const old = localStorage.getItem(SAVE);
        if (old && !CV.validSave(JSON.parse(old))) throw Error('Invalid legacy save');
        // Unsigned account caches must not outrank the server on the first sync.
        if (old) {
          const migrated = JSON.parse(old);
          if (migrated.acc) migrated.saved = 0;
          if (!migrated.studentId) migrated.studentId = crypto.randomUUID();
          await persist(JSON.stringify(migrated));
        } else await persist(null);
      }
    } catch {
      CV.saveWarning = true;
    } finally { loaded = true; }
  })();
  CV.hasSave = () => !!snapshot;
  CV.save = function () {
    if (!CV.state) return;
    CV.checkAch();
    CV.state.saved = Date.now();
    if (!loaded || !CV.validSave(CV.state)) return;
    if (!CV.state.studentId && crypto.randomUUID) CV.state.studentId = crypto.randomUUID();
    persist(JSON.stringify(CV.state));
    if (CV.net && CV.net.pushSave) CV.net.pushSave(CV.state); // копия в аккаунте (если вошёл)
  };
  // Shape checks only. A valid save is still user-controlled and cannot certify a score.
  CV.validSave = s => {
    const count = n => Number.isSafeInteger(n) && n >= 0;
    return !!s && s.v === 1 && typeof s.name === 'string' && count(s.day) && s.day > 0 &&
      count(s.coins) && count(s.stars) && Number.isFinite(s.energy) && s.energy >= 0 && s.energy <= 100 &&
      Array.isArray(s.inv) && Array.isArray(s.plots) && Array.isArray(s.rocks) && !!s.projects && !!s.xp &&
      typeof s.demoDone === 'boolean' && count(s.codeLevel) && s.codeLevel <= 6 &&
      (!s.demoDone || ['cs50','frontend','backend','mobile'].every(k => s.projects[k] > 0)) &&
      ['cs50','frontend','backend','mobile'].every(k => count(s.projects[k]) && count(s.xp[k])) &&
      count(s.xp.fullstack) && (s.demoAttempts == null || (count(s.demoAttempts) && count(s.demoBest) && s.demoBest <= 3));
  };
  CV.putSave = s => { if (CV.validSave(s)) persist(JSON.stringify(s)); };
  CV.load = function () {
    try { const s = JSON.parse(snapshot); if (CV.validSave(s)) return s; } catch (e) { /* ignore */ }
    return null;
  };
  CV.clearSave = () => persist(null);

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
  // Кто следит за наградами (поручение дня, доска дел, праздники…), подписывается здесь, а не подменяет CV.reward:
  //   before(o) — до начисления, change(o) — вернуть изменённую награду, after(o) — после начисления.
  // before и after получают награду, как её передали в CV.reward; change меняет только то, что начислится игроку.
  const rewardSubs = [];
  CV.onReward = sub => rewardSubs.push(sub);
  CV.reward = function (o) {
    for (const h of rewardSubs) if (h.before) h.before(o);
    let paid = o;
    for (const h of rewardSubs) if (h.change) paid = h.change(paid);
    const text = pay(paid);
    for (const h of rewardSubs) if (h.after) h.after(o);
    return text;
  };
  // начислить награду и вернуть её текстом: «+20 очков · +5 монет»
  function pay(o) {
    const s = CV.state;
    const parts = [];
    if (o.stars) { s.stars += o.stars; parts.push(_t("+{0} очков", o.stars)); }
    if (o.coins) { s.coins += o.coins; parts.push(_t("+{0} монет", o.coins)); CV.game && CV.game.float('coin', '+' + o.coins); }
    if (o.xp) for (const k in o.xp) {
      const before = CV.level(s.xp[k]);
      s.xp[k] += o.xp[k];
      parts.push('+' + o.xp[k] + ' XP ' + CV.DIRS[k].name);
      if (CV.level(s.xp[k]) > before) setTimeout(() => { CV.ui.toast(_t("{0}: уровень {1}!", CV.DIRS[k].name, CV.level(s.xp[k])), CV.DIRS[k].color); CV.game && CV.game.cheer(); }, 900);
    }
    CV.hud && CV.hud.update();
    CV.save();
    return parts.join(' · ');
  }
  CV.useEnergy = function (n) {
    const s = CV.state;
    if (s.energy < n) {
      CV.ui.toast(_t("Не хватает энергии. Посиди на лавочке или перекуси, а вечером (с 21:00) поспи дома"), '#c24470');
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
    const s = CV.state, pg = s.prog || {};
    return [
      { t: _t("Пройди курс CapEdu ({0}/12)", (CV.course ? CV.course.doneCount() : 0)), d: !!CV.course && CV.course.doneCount() >= 12, course: true },
      { t: _t("Поговори с ментором"), d: !!s.talked.aidar },
      { t: _t("Отсортируй книги в библиотеке"), d: s.projects.cs50 > 0 },
      { t: _t("Вырасти 3 идеи в саду ({0}/3)", Math.min(3, s.harvested)), d: s.harvested >= 3 },
      { t: _t("Запрограммируй полив в Код-саде"), d: (s.codeLevel || 0) > 0 },
      { t: _t("Почини сервер в шахте"), d: s.projects.backend > 0 },
      { t: _t("Собери приложение в мастерской"), d: s.projects.mobile > 0 },
      { t: _t("Demo Day на площади"), d: s.demoDone, lock: !CV.fullstackOpen() },
      { t: _t("Найди баги в Лаборатории тестов"), d: CV.bonus().qa > 0, extra: true },
      { t: _t("Напиши SQL-запрос в Офисе аналитики"), d: CV.bonus().sql > 0, extra: true },
      { t: _t("Найди тайник в лесу"), d: !!s.secret, extra: true },
      { t: _t("Добудь руду в шахте и продай в обменнике"), d: !!(s.mine && s.mine.sold), extra: true },
      { t: _t("Спустись на третий ярус шахты"), d: !!(s.mine && s.mine.deep >= 3), extra: true },
      { t: _t("Познакомься с соседями на Жилой улице ({0}/6)", CV.metCount()), d: CV.metCount() >= 6, extra: true },
      { t: _t("Прочитай письмо в почтовом ящике у дома"), d: !!(s.mail && s.mail.n), extra: true },
      { t: _t("Дойди до города по северной дороге"), d: !!(s.visited && s.visited.city), extra: true },
      { t: _t("Проведи ревью кода в Ревью-офисе"), d: !!pg.review, extra: true },
      { t: _t("Собери Docker-образ на складе"), d: !!pg.docker, extra: true },
      { t: _t("Угадай вывод в кафе «console.log»"), d: !!pg.guess, extra: true },
      { t: _t("Пройди первый урок Git у Тимура на причале"), d: (s.git || 0) > 0, extra: true },
      { t: _t("Сыграй в хакатон на острове"), d: !!(s.hack && s.hack.runs), extra: true },
      { t: _t("Обгони призрака в Код-саде"), d: !!(s.ghostWon && Object.keys(s.ghostWon).length), extra: true },
      { t: _t("Вырасти кристальный цветок с ярмарочного семени"), d: (s.crystals || 0) > 0, extra: true },
      { t: _t("Съезди в экспедицию в Жибек-Жолы (билет — на вокзале в Городе)"), d: !!(s.trip && s.trip.done), extra: true },
      { t: _t("Помоги Серику с лесной переписью (вечером, после 17:00)"), d: !!(s.forest && s.forest.lvl), extra: true },
      { t: _t("Пройди уроки безопасности у почтальона Айдоса"), d: !!CV.security && CV.security.score(s) >= 3, extra: true },
      { t: _t("Приготовь блюдо казахской кухни у Жанар"), d: (s.cooked || 0) > 0, extra: true },
    ];
  };

  /* ---------- значки ---------- */
  const MENTORS = ['aidar', 'madina', 'erlan', 'asel', 'daniyar', 'aigerim'];
  CV.ACH = [
    { id: 'harvest', icon: 'sunflower', n: _t("Первый урожай"), d: _t("Собери подсолнух в саду"), t: s => s.harvested >= 1 },
    { id: 'farmer', icon: 'seed', n: _t("Фермер"), d: _t("Собери 10 подсолнухов"), t: s => s.harvested >= 10 },
    { id: 'books', icon: 'book', n: _t("Библиотекарь"), d: _t("Отсортируй книги в библиотеке"), t: s => s.projects.cs50 > 0 },
    { id: 'coder', icon: 'bolt', n: _t("Садовник-программист"), d: _t("Пройди все уровни Код-сада"), t: s => (s.codeLevel || 0) >= (CV.codeGarden ? CV.codeGarden.LEVELS.length : 4) },
    { id: 'bugs', icon: 'bug', n: _t("Охотник за багами"), d: _t("Пройди Лабораторию тестов"), t: () => CV.bonus().qa > 0 },
    { id: 'sql', icon: 'chart', n: _t("Аналитик"), d: _t("Пройди Офис аналитики"), t: () => CV.bonus().sql > 0 },
    { id: 'miner', icon: 'pickaxe', n: _t("Шахтёр"), d: _t("Разбей 10 камней киркой"), t: s => s.rocks.length >= 10 },
    { id: 'secret', icon: 'chest', n: _t("Кладоискатель"), d: _t("Найди тайник в лесу"), t: s => !!s.secret },
    { id: 'friends', icon: 'phone', n: _t("Душа компании"), d: _t("Поговори со всеми шестью менторами"), t: s => MENTORS.every(k => s.talked[k]) },
    { id: 'rich', icon: 'coin', n: _t("Копилка"), d: _t("Накопи 300 монет"), t: s => s.coins >= 300 },
    { id: 'cat', icon: 'cat', n: _t("Лучший друг"), d: _t("Погладь котика Байта в пять разных дней"), t: s => (s.petCount || 0) >= 5 },
    { id: 'digger', icon: 'iron', n: _t("Горняк"), d: _t("Добудь 50 кусков руды в шахте"), t: s => !!s.mine && s.mine.ores >= 50 },
    { id: 'trader', icon: 'gold', n: _t("Торговец"), d: _t("Заработай 500 монет в обменнике"), t: s => !!s.mine && s.mine.earned >= 500 },
    { id: 'diamond', icon: 'pickaxe3', n: _t("Алмазная кирка"), d: _t("Купи лучшую кирку в обменнике"), t: s => !!s.mine && s.mine.pick >= 3 },
    { id: 'neighbors', icon: 'letter', n: _t("Добрый сосед"), d: _t("Познакомься со всеми шестью жителями улицы"), t: () => CV.metCount() >= 6 },
    { id: 'gourmet', icon: 'baursak', n: _t("Сладкоежка"), d: _t("Съешь 10 угощений из пекарни"), t: s => (s.ate || 0) >= 10 },
    { id: 'guardian', icon: 'letter', n: _t("Цифровой страж"), d: _t("Пройди все уроки безопасности у почтальона Айдоса"), t: s => !!CV.security && CV.security.score(s) >= 3 },
    { id: 'mailguard', icon: 'letter', n: _t("Ни одной ловушки"), d: _t("Найди фишинг без ошибок: 8 из 8"), t: s => !!s.sec && (s.sec.best || 0) >= 8 },
    { id: 'traveler', icon: 'rocket', n: _t("Путешественник"), d: _t("Пройди экспедицию в Жибек-Жолы"), t: s => !!(s.trip && s.trip.done) },
    { id: 'forester', icon: 'axe', n: _t("Лесничий"), d: _t("Реши все задачи лесной переписи Серика"), t: s => !!s.forest && s.forest.lvl >= 3 },
    { id: 'dastarkhan', icon: 'beshbarmak', n: _t("Дастархан"), d: _t("Приготовь у Жанар все четыре блюда казахской кухни"), t: s => !!CV.kitchen && CV.kitchen.cookedKinds(s) >= 4 },
    { id: 'guess', icon: 'cup', n: _t("Живой компилятор"), d: _t("Угадай вывод программы в кафе"), t: s => !!(s.prog && s.prog.guess) },
    { id: 'assemble', icon: 'bolt', n: _t("Сборщик"), d: _t("Собери программу из строк в старом терминале шахты"), t: s => !!(s.prog && s.prog.assemble) },
    { id: 'regex', icon: 'bug', n: _t("Укротитель регулярок"), d: _t("Пройди «Регулярку-ловушку» у Данияра"), t: s => !!(s.prog && s.prog.regex) },
    { id: 'review', icon: 'chat', n: _t("Ревьюер"), d: _t("Найди проблемы в чужих пулл-реквестах"), t: s => !!(s.prog && s.prog.review) },
    { id: 'docker', icon: 'chest', n: _t("Докер"), d: _t("Собери образ на Docker-складе"), t: s => !!(s.prog && s.prog.docker) },
    { id: 'captain', icon: 'branch', n: _t("Капитан Git"), d: _t("Пройди все пять уроков Тимура"), t: s => (s.git || 0) >= 5 },
    { id: 'hacker', icon: 'trophy', n: _t("Хакатонщик"), d: _t("Набери 1500 очков на хакатоне"), t: s => !!s.hack && (s.hack.allBest || 0) >= 1500 },
    { id: 'ghost', icon: 'drop', n: _t("Быстрее призрака"), d: _t("Обгони призрака в трёх уровнях Код-сада"), t: s => Object.keys(s.ghostWon || {}).length >= 3 },
    { id: 'fair', icon: 'crystal', n: _t("Ярмарочный садовник"), d: _t("Продай кристальный цветок на ярмарке"), t: s => (s.fairSold || 0) > 0 },
    { id: 'guests', icon: 'letter', n: _t("Гостеприимный"), d: _t("Поговори с тремя приглашёнными гостями у фонтана"), t: s => Object.keys(s.guests || {}).length >= 3 },
    { id: 'night', icon: 'bolt', n: _t("Ночной дежурный"), d: _t("Почини ночной деплой после 21:00"), t: s => (s.nightDuty || 0) > 0 },
    { id: 'photo', icon: 'camera', n: _t("Фотограф"), d: _t("Сделай три снимка для фотоальбома (клавиша P)"), t: s => (s.photos || 0) >= 3 },
    { id: 'student', icon: 'book', n: _t("Студент CapEdu"), d: _t("Закрой первый модуль учебного курса"), t: s => !!CV.course && CV.course.doneCount(s) >= 1 },
    { id: 'halfway', icon: 'bolt', n: _t("Полпути"), d: _t("Закрой 6 модулей учебного курса"), t: s => !!CV.course && CV.course.doneCount(s) >= 6 },
    { id: 'diploma', icon: 'trophy', n: _t("Диплом CapEdu"), d: _t("Закрой все 12 модулей учебного курса"), t: s => !!CV.course && CV.course.doneCount(s) >= 12 },
    { id: 'demo', icon: 'rocket', n: _t("Выпускник"), d: _t("Выступи на Demo Day"), t: s => s.demoDone },
    { id: 'year', icon: 'gem', n: _t("Круглый год"), d: _t("Доживи в долине до зимы"), t: s => s.day >= 22 },
  ];
  CV.checkAch = function () {
    const s = CV.state; if (!s) return;
    s.ach = s.ach || {};
    const fresh = CV.ACH.filter(a => !s.ach[a.id] && a.t(s));
    if (!fresh.length) return;
    for (const a of fresh) { s.ach[a.id] = s.day; s.stars += 25; }
    if (!CV.ui) return;
    setTimeout(() => {
      CV.sfx('coin');
      CV.game && CV.game.cheer();
      if (fresh.length > 2) CV.ui.toast(_t("Получено значков: {0}. Смотри: Esc → Значки", fresh.length), '#f2b632');
      else for (const a of fresh) CV.ui.toast(_t("Значок «{0}»! +25 очков", a.n), '#f2b632');
      CV.hud && CV.hud.update();
    }, 700);
  };

  /* ---------- сезоны: каждые 7 дней ---------- */
  CV.SEASONS = [
    { id: 'spring', n: _t("Весна"), msg: _t("Наступила весна: в долине цветут деревья"), c: '#e8628f' },
    { id: 'summer', n: _t("Лето"), msg: _t("Наступило лето: по вечерам летают светлячки"), c: '#f2b632' },
    { id: 'autumn', n: _t("Осень"), msg: _t("Наступила осень: листья желтеют и летят по ветру"), c: '#e9733a' },
    { id: 'winter', n: _t("Зима"), msg: _t("Наступила зима: в долину пришёл снег"), c: '#5ac8ff' },
  ];
  // день календаря: свой день игрока, а при общих часах мира (их включает админ) — общий день мира, один у всех
  CV.calDay = () => { const D = CV.worldDay && CV.worldDay(); return D != null ? D + 1 : CV.state.day; };
  const cal = day => CV.calDay() + ((day || CV.state.day) - CV.state.day); // свой день игрока → день календаря
  // сезон может закрепить админ (у всех игроков или только у себя): тогда он не меняется по дням
  const fixId = () => CV.state && ((CV.worldSeason && CV.worldSeason()) || CV.state.seasonFix);
  const fixed = () => fixId() && CV.SEASONS.find(x => x.id === fixId());
  CV.season = (day) => fixed() || CV.SEASONS[Math.floor((cal(day) - 1) / 7) % 4];
  CV.seasonLeft = () => fixed() ? null : 7 - (CV.calDay() - 1) % 7;
  CV.frozen = () => !!CV.state && CV.season().id === 'winter'; // зимой пруды покрываются льдом

  /* ---------- лидеры (локальные) ---------- */
  const BOTS = [{ n: _t("Игрок А"), s: 2100 }, { n: _t("Игрок Б"), s: 1840 }, { n: _t("Игрок В"), s: 1620 }, { n: _t("Игрок Г"), s: 1190 }, { n: _t("Игрок Д"), s: 980 }];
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
