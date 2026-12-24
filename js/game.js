/* CapEdu Valley — игровой цикл, отрисовка, управление, взаимодействия */
(function () {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P;
  const ui = CV.ui, $ = ui.$;
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const [low, lx] = CV.gfx.mk(16, 16);
  let S = 3, VW = 0, VH = 0, mode = 'menu', time = 0, saveT = 0;
  const cam = { x: 0, y: 0 };
  const pl = { x: 25 * T, y: 23 * T, dir: 0, anim: 0, moving: false, act: null, cheer: 0 };
  let particles = [], floats = [], target = null, fade = 0;
  let cave = null, tr = null; // cave — текущий ярус шахты (null — мы в долине); tr — затемнение при переходе
  let home = false;           // игрок у себя дома
  let area = null;            // отдельная карта: город или остров (null — долина)
  const pet = { x: 0, y: 0, face: 1, moving: false, anim: 0, heart: 0 };
  // ночной свет в окнах рисуется в отдельный слой; всё, что стоит перед домом, вырезает из него свой силуэт
  const [glowC, gx] = CV.gfx.mk(1, 1);
  let glowOn = false;
  // общая сцена для частей, вынесенных в другие файлы (js/worldview.js, js/cityview.js, js/menu.js и т. д.): холсты, камера и живые значения
  const pen = (X, Y) => (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, h); };
  const G = {
    lx, gx, glowC, cv, cam, pen, occlude, pl, pet, ctx, savePos, float, faceTo, workLit,
    // меняется по ходу игры: читать через G каждый раз, не копировать
    get mode() { return mode; }, get area() { return area; }, get VW() { return VW; }, get VH() { return VH; }, get time() { return time; },
    get cave() { return cave; }, get home() { return home; }, get particles() { return particles; }, get tr() { return tr; },
    get glowOn() { return glowOn; }, set glowOn(v) { glowOn = v; }, get shakeT() { return shakeT; }, set shakeT(v) { shakeT = v; },
    get S() { return S; }, get target() { return target; }, get floats() { return floats; },
  };
  // куда смотрит тот, кто идёт на (dx, dy): 0 — вниз, 1 — влево, 2 — вправо, 3 — вверх
  const dirOf = (dx, dy) => Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
  const { icy, seasonal, roadDecor, roofVar, hsh, LEAVES, md } = CV.art; // сезонная графика — js/seasonart.js
  const faceOf = (o, to) => dirOf(to.x - o.x, to.y - o.y); // o поворачивается к to
  function occlude(img, x, y) {
    if (!glowOn) return;
    gx.globalCompositeOperation = 'destination-out';
    gx.drawImage(img, Math.round(x), Math.round(y));
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.floor(innerWidth * dpr), h = Math.floor(innerHeight * dpr);
    cv.width = w; cv.height = h;
    S = h > w * 1.1 ? Math.max(1, Math.round(w / (15 * T))) : Math.max(1, Math.round(Math.min(w / (24 * T), h / (13.5 * T))));
    VW = Math.ceil(w / S); VH = Math.ceil(h / S);
    low.width = VW; low.height = VH;
    lx.imageSmoothingEnabled = false; ctx.imageSmoothingEnabled = false;
    CV.dpr = dpr;
  }
  addEventListener('resize', resize);
  resize();

  /* ---------- NPC ---------- */
  const NPCS = [
    { id: 'aidar', name: _t("Ментор Айдар"), tag: 'cs50', x: 198, y: 216, bg: '#d8ccf5' },
    { id: 'madina', name: _t("Ментор Мадина"), tag: 'frontend', x: 146, y: 298, bg: '#fbd9b0' },
    { id: 'erlan', name: _t("Ментор Амир"), tag: 'backend', x: 662, y: 216, bg: '#c6ece6' },
    { id: 'asel', name: _t("Ментор Асель"), tag: 'mobile', x: 588, y: 416, bg: '#f9cfe0' },
    { id: 'daniyar', name: _t("Ментор Данияр"), tag: 'qa', x: 978, y: 216, bg: '#d6efc0' },
    { id: 'aigerim', name: _t("Ментор Айгерим"), tag: 'data', x: 274, y: 696, bg: '#cfdcf5' },
    { id: 'timur', name: _t("Капитан Тимур"), tag: 'git', x: 1032, y: 316, bg: '#d4e6f5' },
  ];
  // менторы не стоят столбом: у каждого своё дело, и он переходит между 2–3 местами у своего дома
  const JOBS = {
    // until — во сколько кончается смена; тогда ментор уходит с работы и в его здании гаснет свет
    aidar: { act: 'read', face: 0, until: 19.5 * 60 },      // CS50 — читает конспект и листает страницы
    madina: { act: 'paint', face: 2 },    // Frontend — собирает макет сайта на мольберте
    erlan: { act: 'laptop', face: 0, until: 20 * 60 },    // Backend — пишет код на ноутбуке, сервер отвечает «200»
    asel: { act: 'phone', face: 0, until: 19 * 60 + 40 },      // Mobile — тестирует приложение на телефоне
    daniyar: { act: 'bug', face: 0, until: 19 * 60 + 50 },     // QA — ловит жука с лупой
    aigerim: { act: 'chart', face: 0, until: 19 * 60 + 20 },   // Data — рисует график на планшете
    timur: { act: 'scope', face: 2, night: true }, // Git-капитан — смотрит на море в подзорную трубу, ночью на звёзды
    // город и остров
    aliya: { act: 'review', face: 0, until: 19.5 * 60 },    // тимлид — читает распечатку кода и правит красной ручкой
    dana: { act: 'coffee', face: 0, until: 21 * 60 }, // бариста — кафе открыто до девяти вечера
    ruslan: { act: 'crate', face: 0, until: 19 * 60 + 40 },    // DevOps — таскает контейнеры на склад
    akim: { act: 'stamp', face: 0, until: 19 * 60 },      // аким — подписывает и штампует указы
    kamila: { act: 'mic', face: 0 },      // организатор хакатона — объявляет в микрофон
    guest: { act: 'camera', face: 0 },    // гость недели — фотографирует город
    // Жибек-Жолы: жители ждут путешественников с поезда в любое время
    meiram: { act: 'stamp', face: 0, night: true },  // начальник вокзала штампует путевые листы
    samat: { act: 'crate', face: 0, night: true },   // купец носит ящики с курагой
    ayim: { act: 'scope', face: 2, night: true },    // астроном смотрит в телескоп
    uldana: { act: '', face: 0, night: true },       // мастерица у ковров
  };
  const jobFor = id => JOBS[id] || (/^guest/.test(id) ? JOBS.guest : { act: '', face: 0 });
  // у каждого 2–3 места рядом с домом, между которыми он ходит; путь между ними должен быть свободен
  // встать в точку (x, y) можно, если там нет стены или предмета
  const roomAt = (blocked, x, y) => !blocked(x - 5, y - 4, x + 5, y + 1);
  function setupWorkers(list, blocked) {
    const free = (x, y) => roomAt(blocked, x, y);
    const lineFree = (ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2); for (let i = 1; i <= n; i++) if (!free(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; };
    list.forEach((n, k) => {
      n.anim = 0; n.moving = false; n.free = free;
      n.home = { x: n.x, y: n.y };
      n.pts = [{ x: n.x, y: n.y }];
      for (const [ox, oy] of [[-30, 6], [30, 6], [-22, 16], [22, 16], [0, 20], [-40, 0], [40, 0], [-16, 26], [16, 26]]) {
        if (n.pts.length >= 3) break;
        const x = n.x + ox, y = n.y + oy;
        if (free(x, y) && lineFree(n.x, n.y, x, y) && n.pts.every(p => Math.hypot(p.x - x, p.y - y) > 20)) n.pts.push({ x, y });
      }
      n.job = jobFor(n.id); n.act = n.job.act; n.dir = n.job.face;
      n.pi = 0; n.goal = null; n.t = 4 + k * 1.3; n.look = 0;
    });
  }
  setupWorkers(NPCS, W.blocked);
  CV.village.bodies = NPCS;
  // кто мешает пройти NPC на текущей карте
  const present = n => !n.inside; // ушёл домой — его не видно, сквозь него можно пройти
  const villageBodies = () => [pl, ...CV.village.list.filter(v => !v.inside), ...NPCS.filter(present)];
  const areaBodies = A => [pl, ...(A.walkers || []).filter(present), ...A.npcs.filter(present)];
  // рабочие здания: вечером свет горит, пока там идёт смена; после смены в окнах темно — там никто не живёт
  const WORKPLACE = { library: 'aidar', mine: 'erlan', workshop: 'asel', qalab: 'daniyar', office: 'aigerim', bakery: 'bake', review: 'aliya', cafe: 'dana', docker: 'ruslan', townhall: 'akim' };
  function workLit(key) {
    const w = WORKPLACE[key];
    if (key === 'home') return false; // твой дом: раз ты на улице, внутри никого и свет выключен
    if (!w) return true;
    if (w === 'bake') { const v = CV.village.list.find(v => v.work === 'bake'), m = CV.state.minutes; return !!v && m >= v.wake && m < v.off; } // пекарня — по смене пекаря
    const m = CV.state.minutes;
    return m >= 7 * 60 && m < shiftEnd(jobFor(w)); // у каждого своя смена — окна гаснут по очереди
  }
  // ночью свет в домах гаснет: хозяин пришёл домой, ~40 минут собирается и ложится спать
  const awake = bed => CV.state.minutes < bed + 40;
  // горожане ложатся в разное время — с 21:30 до 23:00, окна гаснут по очереди
  const cityBed = key => { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) % 997; return 21 * 60 + 30 + (h % 7) * 15 - 40; };
  // смена кончилась (или ещё не началась): идёт к своему месту и просто стоит; капитан со звёздами — исключение
  const closeAt = usual => { const h = CV.holiday(); return h && h.late ? 22 * 60 : usual; }; // в Ночь кода все работают до 22:00
  const shiftEnd = job => closeAt(job.until || 19.5 * 60);
  const offWork = n => { const m = CV.state.minutes; return !n.job.night && (m >= shiftEnd(n.job) || m < 7 * 60); };
  CV.workLit = workLit;
  // рынок и ярмарка в городе: продавцы за прилавком с 8:00 до 20:00 (в Ночь кода — до 22:00), потом расходятся по домам
  const stallOpen = () => { const m = CV.state.minutes; return m >= 8 * 60 && m < closeAt(20 * 60); };
  CV.stallOpen = stallOpen;
  function mentorTick(n, dt, others, here) {
    n.moving = false;
    const night = offWork(n);
    if (night !== n.wasOff) { n.wasOff = night; n.t = 0; } // смена началась или кончилась — сразу идёт куда нужно
    n.vis = Math.max(0, Math.min(1, (n.vis == null ? 1 : n.vis) + (n.inside ? -2 : 2) * dt)); // плавно уходит и появляется
    if (n.inside) { // дома; утром выходит на своё место
      if (night) return;
      n.inside = false; n.vis = 0; n.x = n.pts[0].x; n.y = n.pts[0].y; n.pi = 0; n.goal = null; n.act = n.job.act; n.dir = n.job.face; n.t = 4 + Math.random() * 4;
      return;
    }
    const d = here ? Math.hypot(pl.x - n.x, pl.y - n.y) : 999; // игрок на другой карте — не отвлекает
    if (d < 40) { // подошёл игрок — отвлекается и смотрит на него
      n.dir = faceOf(n, pl);
      n.busy = true; return;
    }
    if (n.busy && d > 56) { n.busy = false; if (!n.goal) n.dir = n.act ? n.job.face : 0; }
    if (n.busy) return;
    if (n.goal) {
      const dx = n.goal.x - n.x, dy = n.goal.y - n.y, L = Math.hypot(dx, dy);
      if (L < 1) { n.x = n.goal.x; n.y = n.goal.y; n.goal = null; n.act = night ? '' : n.job.act; n.dir = n.act ? n.job.face : 0; n.t = 6 + Math.random() * 7; return; }
      const sp = Math.min(L, 24 * dt), nx = n.x + dx / L * sp, ny = n.y + dy / L * sp;
      if (others.some(o => o !== n && (o !== pl || here) && CV.bodyBlocks(n.x, n.y, nx, ny, o)) || !n.free(nx, ny)) { n.dir = dirOf(dx, dy); return; } // подождём, пока пройдут
      n.x = nx; n.y = ny; n.moving = true; n.anim += dt * 6;
      n.dir = dirOf(dx, dy);
      return;
    }
    n.t -= dt;
    if (!n.act) { n.look -= dt; if (n.look <= 0) { n.look = 1.2 + Math.random() * 1.5; n.dir = [0, 0, 1, 2][Math.floor(Math.random() * 4)]; } } // вечером просто стоит у дома и оглядывается
    if (n.t > 0) return;
    // вечером все, кроме капитана со звёздами, возвращаются к своему дому
    const next = night ? 0 : n.pts.length > 1 ? (n.pi + 1 + Math.floor(Math.random() * (n.pts.length - 1))) % n.pts.length : 0;
    if (next === n.pi && Math.hypot(n.x - n.pts[next].x, n.y - n.pts[next].y) < 1) {
      if (night && !n.busy) { n.inside = true; n.act = ''; return; } // постоял у работы после смены — и домой
      n.t = 5; n.act = night ? '' : n.job.act; return;
    }
    n.pi = next; n.goal = n.pts[next]; n.act = '';
  }

  /* ---------- ввод ---------- */
  const keys = new Set();
  const joy = { x: 0, y: 0 };
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) { if (ui.top()) ui.key(e); return; }
    if (ui.top()) { ui.key(e); if (e.key !== 'F5' && e.key !== 'F12') e.preventDefault(); return; }
    if (mode !== 'game') return;
    keys.add(e.code);
    const c = e.code;
    if (c === 'KeyE' || c === 'Space' || c === 'Enter') { act(); e.preventDefault(); }
    else if (c === 'KeyI' || c === 'Tab') { ui.inventory(); CV.sfx('click'); e.preventDefault(); }
    else if (c === 'Escape') { ui.pause(); CV.sfx('click'); }
    else if (c === 'KeyM') { showMap(); CV.sfx('click'); }
    else if (c === 'KeyT') { CV.chat.open(); CV.sfx('click'); }
    else if (c === 'KeyB') { ui.badges(); CV.sfx('click'); }
    else if (c === 'KeyP') CV.life.photo();
    else if (c === 'KeyO') { CV.portfolio.open(); CV.sfx('click'); }
    else if (/^Digit[1-8]$/.test(c)) { CV.state.sel = +c.slice(5) - 1; CV.sfx('select'); CV.hud.update(); }
    else if (c.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('wheel', e => {
    if (mode !== 'game' || ui.top()) return;
    const s = CV.state; s.sel = (s.sel + (e.deltaY > 0 ? 1 : 7)) % 8; CV.hud.update();
  }, { passive: true });

  // сенсорное управление
  (function () {
    const pad = $('#joy'), knob = $('#joy i');
    let id = null, ox = 0, oy = 0;
    pad.addEventListener('pointerdown', e => { id = e.pointerId; const r = pad.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; pad.setPointerCapture(id); move(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    function move(e) {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const L = Math.hypot(dx, dy), max = 40;
      if (L > max) { dx = dx / L * max; dy = dy / L * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      joy.x = Math.abs(dx) > 8 ? dx / max : 0; joy.y = Math.abs(dy) > 8 ? dy / max : 0;
    }
    $('#t-act').addEventListener('pointerdown', e => { e.preventDefault(); if (!ui.top()) act(); });
    $('#t-bag').addEventListener('pointerdown', e => { e.preventDefault(); if (!ui.top()) ui.inventory(); });
  })();
  function updateTouch() {
    const st = CV.settings.touch;
    const on = st === 'on' || (st === 'auto' && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window));
    $('#touch').classList.toggle('hidden', !(on && mode === 'game'));
    document.body.classList.toggle('touch', on);
  }

  /* ---------- игровые действия ---------- */
  const DIRV = [[0, 1], [-1, 0], [1, 0], [0, -1]];

  /* ---------- анимации действий героя ----------
     eat — ест (поднёс ко рту, три укуса, крошки), plant — присел и бросил семена,
     water — наклонил лейку, lift — поднял находку над головой, sleep — лёг в кровать.
     Пока идёт анимация, герой стоит на месте; по окончании вызывается end(). */
  const ACT_T = { eat: 1.05, plant: 0.6, water: 0.9, lift: 0.85, sleep: 1.5 };
  function animate(k, o) {
    pl.act = Object.assign({ k, t: 0, d: ACT_T[k], b: 0 }, o || {});
    pl.moving = false; pl.anim = 0;
  }
  const busy = () => !!pl.act;
  function cheer() { pl.cheer = 0.9; }
  // всплывающая подсказка над героем: иконка и текст, например «+20» с молнией
  function float(icon, text, color) {
    const n = floats.filter(f => f.t < 0.5).length;
    floats.push({ icon, text, c: color || P.yellowL, t: -n * 0.35, x: pl.x, y: pl.y - 30 });
  }
  function plotPos(i) { const p = W.plots[i]; return { x: p.tx * T + 8, y: p.ty * T + 8 }; }
  function faceTo(o) { pl.dir = faceOf(pl, o); }
  function selectItem(id) { const i = CV.state.inv.findIndex(s => s && s.id === id); if (i >= 0 && i < 8) { CV.state.sel = i; CV.hud.update(); } }
  function hasSel(id) { const it = CV.state.inv[CV.state.sel]; return it && it.id === id; }

  const petTarget = () => ({ x: pet.x, y: pet.y - 4, r: 10, label: _t("Погладить Байта"), act: petCat });
  function targets() {
    const s = CV.state, L = [];
    CV.todo.check(); // доска дел: заметить, что все дела сделаны
    if (home) {
      const R = CV.homeRoom;
      L.push({ x: R.door.x, y: R.door.y + 6, r: 14, label: _t("Выйти на улицу"), act: leaveHome });
      L.push({ x: R.bed.x, y: R.bed.y, r: 18, label: canSleep() ? _t("Лечь спать") : _t("Лечь спать (с 21:00)"), act: () => { if (!canSleep()) return tooEarly(); animate('sleep', { end: () => sleep() }); CV.sfx('click'); } });
      L.push({ x: R.laptop.x, y: R.laptop.y, r: 16, label: _t("Ноутбук: интернет и Код-сад"), act: () => CV.browser.open() });
      L.push({ x: R.shelf.x, y: R.shelf.y, r: 16, label: _t("Полка значков"), act: () => ui.badges() });
      L.push({ x: CV.furniture.spot.x, y: CV.furniture.spot.y, r: 12, label: _t("Каталог мебели"), act: () => CV.furniture.shop() });
      L.push({ x: R.closet.x, y: R.closet.y, r: 16, label: _t("Шкаф: одежда"), act: () => CV.clothes.open() });
      CV.furniture.targets(L);
      L.push({ x: R.board.x, y: R.board.y, r: 16, label: CV.todo.ready() ? _t("Доска дел · награда!") : _t("Доска дел"), act: () => CV.todo.open() });
      if (s.pet && !CV.hide.on()) L.push(petTarget());
      return L;
    }
    CV.seasonTasks.check(); // сезонные задания: заметить только что выполненные
    if (area) {
      const A = CV.areas.targets(area, pl);
      if (area.id === 'city' && CV.seasonTasks.active()) A.push({ x: 36 * T, y: 23 * T + 16, r: 22, label: CV.seasonTasks.label('city'), act: () => CV.seasonTasks.open('city') }); // городской фонтан (зимой ёлка) с сезонными заданиями
      if (s.pet && !CV.hide.on()) A.push(petTarget());
      benchTargets(A, area.objects);
      return A;
    }
    if (cave) {
      const C = cave;
      L.push({ x: C.up.x, y: C.up.y - 4, r: 16, label: C.floor === 1 ? _t("Выйти наружу") : _t("Подняться на ярус {0}", C.floor - 1), act: goUp });
      if (C.term) L.push({ x: C.term.x, y: C.term.y - 4, r: 14, label: _t("Старый терминал: сборка строки"), act: () => CV.mini.assemble() });
      if (C.down) L.push({ x: C.down.x, y: C.down.y, r: 16, label: _t("Спуститься на ярус {0}", (C.floor + 1)), act: goDown });
      const mv = C.miner && C.miner.on && C.miner.v;
      if (mv) L.push({ x: mv.x, y: mv.y - 4, r: 24, label: _t("Говорить: Бауыржан"), act: () => {
        const v = CV.village.list.find(v => v.work === 'mine'), was = v.act;
        mv.dir = faceOf(mv, pl); mv.faceT = 2;
        v.act = 'pick'; CV.village.talk(v); v.act = was;
      } });
      if (s.pet && !CV.hide.on()) L.push(petTarget());
      for (const o of C.ores) if (!o.gone) L.push({ x: o.x, y: o.y - 4, r: 12, ore: true, label: _t("Добыть: {0}", CV.ITEMS[o.k].name.toLowerCase()), act: () => mineOre(o) });
      return L;
    }
    L.push({ x: W.cave.x, y: W.cave.y - 10, r: 16, label: _t("Войти в шахту"), act: enterCave });
    { const fh = CV.holiday(); if (fh) { const p = CV.fest.spot(); L.push({ x: p.x, y: p.y - 6, r: 18, label: fh.label, act: CV.fest.visit }); } } // праздник на площади
    if (s.git) L.push({ x: W.boat.x, y: W.boat.y - 18, r: 16, label: _t("Плыть на остров хакатона"), act: () => enterArea('island') });
    L.push({ x: W.pierSign.x, y: W.pierSign.y, r: 14, label: _t("Git-причал"), act: () => CV.git.talk() });
    L.push({ x: W.kiosk.x, y: W.kiosk.y + 2, r: 18, label: _t("Обменник"), act: () => CV.cave.exchange() });
    for (const n of NPCS) if (!n.inside) L.push({ x: n.x, y: n.y - 4, r: 16, label: _t("Говорить"), act: () => talk(n), npc: n });
    for (const v of CV.village.list) if (!v.inside) L.push({ x: v.x, y: v.y - 4, r: 16, label: _t("Говорить: {0}", v.name), act: () => { CV.friends.met(v); CV.village.talk(v); }, npc: v });
    for (const h of Object.values(W.huts)) L.push({ x: h.door.x, y: h.door.y - 2, r: 13, label: _t("Постучать"), act: () => CV.village.knock(h.id) });
    const B = W.buildings;
    L.push({ x: B.home.door.x, y: B.home.door.y, r: 18, label: _t("Войти домой"), act: enterHome });
    L.push({ x: B.bakery.door.x, y: B.bakery.door.y, r: 16, label: _t("Пекарня"), act: () => CV.village.bakery() });
    L.push({ x: W.mailbox.x, y: W.mailbox.y - 4, r: 12, label: CV.village.hasMail() ? _t("Почта: новое письмо!") : _t("Почтовый ящик"), act: () => CV.village.readMail() });
    L.push({ x: B.library.door.x, y: B.library.door.y, r: 18, label: _t("Библиотека: задача"), act: () => CV.mini.sort() });
    if (CV.life.alert()) L.push({ x: B.mine.door.x, y: B.mine.door.y, r: 18, label: _t("Ночной алерт: прод упал!"), act: CV.life.nightDuty });
    else L.push({ x: B.mine.door.x, y: B.mine.door.y, r: 18, label: _t("Шахта: чинить сервер"), act: () => CV.mini.server() });
    L.push({ x: B.workshop.door.x, y: B.workshop.door.y, r: 18, label: _t("Мастерская: собрать"), act: () => CV.mini.app() });
    L.push({ x: B.qalab.door.x, y: B.qalab.door.y, r: 18, label: _t("Лаборатория: искать баги"), act: () => CV.mini.bug() });
    L.push({ x: B.office.door.x, y: B.office.door.y, r: 18, label: _t("Офис: SQL-запросы"), act: () => CV.mini.sql() });
    if (s.pet && !CV.hide.on()) L.push(petTarget());
    L.push({ x: W.secret.x, y: W.secret.y, r: 14, label: s.secret ? _t("Пустой сундук") : _t("Тайник!"), act: openSecret });
    L.push({ x: W.fountain.x, y: W.fountain.y + 6, r: 22, label: CV.fullstackOpen() && !s.demoDone ? 'Demo Day!' : CV.seasonTasks.active() ? CV.seasonTasks.label('valley') : _t("Фонтан"), act: fountain });
    L.push({ x: W.board.x, y: W.board.y, r: 16, label: _t("Читать"), act: board });
    L.push({ x: W.chest.x, y: W.chest.y, r: 14, label: _t("Сундук"), act: shop });
    L.push({ x: W.terminal.x, y: W.terminal.y, r: 14, label: _t("Код-сад"), act: () => CV.codeGarden.open() });
    W.plots.forEach((p, i) => {
      const st = s.plots[i], pp = plotPos(i);
      L.push({ x: pp.x, y: pp.y, r: 9, plot: i, label: st.s >= 4 ? _t("Собрать") : st.s < 0 ? _t("Посадить") : _t("Полить"), act: () => plotAct(i) });
    });
    W.rocks.forEach(rk => { if (!rk.broken) L.push({ x: rk.x, y: rk.y - 3, r: 12, label: _t("Разбить"), act: () => breakRock(rk) }); });
    benchTargets(L, W.objects);
    if (!CV.frozen()) for (const hp of W.hoops) L.push({ x: hp.x + hp.dir * 34, y: hp.y, r: 26, label: _t("Бросить мяч в кольцо"), act: () => throwBall(hp) });
    return L;
  }
  // на любую лавочку можно присесть (зимние лавочки у городского катка — только зимой)
  function benchTargets(L, objs) {
    for (const o of objs) if (o.img === CV.spr.bench && !(o.winter && !CV.frozen()) && !(o.warm && CV.frozen()))
      L.push({ x: o.x + 15, y: o.y + 6, r: 16, label: _t("Сесть на лавочку"), act: () => sitOn(o) });
  }
  function findTarget() {
    if (pl.ride) return null; // едет в поезде
    if (pl.sit) { // на лавочке у катка можно переобуться: E — коньки, шаг — встать
      const st = pl.sit, s = CV.state;
      if (st.shoe) return { label: st.shoe.on ? _t("Надеваю коньки…") : _t("Переобуваюсь…"), act: () => {} };
      if (s.onSkates) return { label: _t("Снять коньки"), act: () => startShoe(false) };
      if (nearRink(st.b)) return { label: _t("Надеть коньки"), act: () => startShoe(true) };
      return { label: _t("Встать"), act: () => standUp(0) };
    }
    const d = DIRV[pl.dir];
    const fx = pl.x + d[0] * 11, fy = pl.y - 3 + d[1] * 11;
    let best = null, bd = 1e9;
    for (const t of targets()) {
      const dist = Math.hypot(t.x - fx, t.y - fy);
      if (dist < t.r && dist < bd) { bd = dist; best = t; }
    }
    // в руке еда или находка — можно подарить (раз в день каждому)
    if (best && best.npc) { const gid = CV.friends.giftable(best.npc); if (gid) { const n = best.npc; return Object.assign({}, best, { label: _t("Подарить: {0}", CV.ITEMS[gid].name), act: () => CV.friends.gift(n, gid) }); } }
    return best;
  }
  function act() {
    if (CV.paused || tr || pl.act || pl.ride) return;
    const t = findTarget();
    if (t) t.act();
    else { const it = CV.state.inv[CV.state.sel]; if (it && CV.FOOD[it.id]) CV.eat(it.id); }
  }

  function plotAct(i) {
    const s = CV.state, p = s.plots[i];
    s.lastGarden = s.day;
    if (p.s >= 4 && p.k === 'rare') { // кристальный цветок с ярмарочного семени
      p.s = -1; p.wet = false; p.k = undefined;
      s.crystals = (s.crystals || 0) + 1;
      CV.addItem('crystal');
      animate('lift', { item: 'crystal' });
      CV.sfx('win'); burst(i, P.pinkL);
      ui.toast(_t("Кристальный цветок! Продай его Сауле на ярмарке за 120 монет. {0}", CV.reward({ stars: 40, xp: { frontend: 40 } })), P.pink);
      CV.hud.update(); CV.save();
      return;
    }
    if (p.s >= 4) {
      p.s = -1; p.wet = false;
      s.harvested++;
      CV.addItem('sunflower');
      animate('lift', { item: 'sunflower' });
      CV.sfx('coin');
      burst(i, P.yellow);
      const r = CV.reward({ stars: 20, coins: 10, xp: { frontend: 30 } });
      if (s.harvested % 3 === 0) {
        const first = s.projects.frontend === 0;
        s.projects.frontend++;
        CV.reward({ stars: 80, xp: { frontend: first ? 40 : 20 } });
        ui.result({ win: true, title: _t("Фронтенд-проект вырос!"), stats: [[String(s.harvested), _t("компонентов")], [String(s.projects.frontend), _t("проектов")]], text: _t("Три компонента — и интерфейс готов. Так и собирают сайты: из маленьких переиспользуемых кусочков."), reward: _t("+80 очков · +XP Frontend"), onClose: () => afterProject('frontend') });
      } else ui.toast(_t("Компонент собран! {0}", r));
    } else if (p.s < 0) {
      // редкое семя сажаем, если оно выбрано в рюкзаке или обычных семян не осталось
      const rare = CV.count('rareseed') > 0 && (hasSel('rareseed') || CV.count('seed') <= 0);
      if (!rare && CV.count('seed') <= 0) { ui.toast(_t("Семена закончились. Купи в сундуке у сада или спроси Мадину"), '#c24470'); CV.sfx('bad'); return; }
      if (!CV.useEnergy(2)) return;
      const sid = rare ? 'rareseed' : 'seed';
      selectItem(sid);
      CV.takeItem(sid);
      p.s = 0; p.wet = false; p.k = rare ? 'rare' : undefined;
      faceTo(plotPos(i));
      animate('plant', { at: plotPos(i) });
      CV.sfx('plant'); burst(i, P.soilL);
      ui.toast(rare ? _t("Кристальное семя посажено! Поливай — вырастет кристальный цветок") : _t("Идея посажена. Теперь полей её лейкой"), rare ? P.pink : undefined);
      CV.save();
    } else {
      selectItem('can');
      CV.mini.water(p, i);
    }
    CV.hud.update();
  }

  function breakRock(rk) {
    if (!CV.useEnergy(3)) return;
    selectItem('pickaxe');
    rk.broken = true; rk.solid.off = true;
    CV.state.rocks.push(rk.id);
    faceTo(rk); pl.swing = 0.22;
    CV.sfx('rock');
    for (let i = 0; i < 12; i++) particles.push({ x: rk.x, y: rk.y - 4, vx: (Math.random() - 0.5) * 60, vy: -Math.random() * 50, l: 0.6, c: i % 2 ? P.stone : P.stoneD });
    const coins = 5 + Math.floor(Math.random() * 11);
    if (Math.random() < 0.25) { CV.addItem('gem'); float('gem', '+1', P.tealL); ui.toast(_t("Внутри кристалл! +{0} монет", coins), P.teal); }
    else ui.toast(_t("+{0} монет", coins));
    CV.reward({ coins });
  }

  /* ---------- шахта ---------- */
  function fadeTo(fn) { if (!tr) tr = { t: 0, fn, done: false }; }
  function setFloor(f, at) {
    cave = CV.cave.level(f);
    if (cave.miner) { cave.miner.on = false; cave.miner.v = null; cave.miner.leave = null; } // шахтёра на ярусе застаём таким, какой он сейчас
    const ms = CV.mineState();
    ms.deep = Math.max(ms.deep || 1, f);
    pl.x = at.x; pl.y = at.y; pl.dir = 0; pl.moving = false; pet.x = pl.x + 14; pet.y = pl.y - 2;
    CV.hud.update();
  }
  function enterCave() {
    fadeTo(() => {
      setFloor(1, CV.cave.level(1).spawn);
      CV.sfx('click');
      const s = CV.state;
      if (!s.caveHint) { s.caveHint = true; setTimeout(() => ui.toast(_t("Подойди к руде и нажми E. Продать добычу можно в обменнике у входа"), '#b07a4a'), 400); }
      else ui.toast(CV.FLOORS[1].n, '#b07a4a');
      CV.save();
    });
  }
  function leaveCave() {
    cave = null;
    putAt(CAVE_OUT());
  }
  function goUp() {
    const f = cave.floor;
    fadeTo(() => {
      if (f === 1) { leaveCave(); CV.save(); return; }
      const L = CV.cave.level(f - 1);
      setFloor(f - 1, L.downSpawn);
      ui.toast(CV.FLOORS[f - 1].n, '#b07a4a');
    });
  }
  function goDown() {
    const f = cave.floor + 1, need = CV.FLOORS[f].need;
    if (CV.pickLevel() < need) {
      CV.sfx('bad');
      ui.toast(_t("Здесь порода твёрже. Нужна {0}: купи её в обменнике", CV.PICKS[need].n.toLowerCase()), '#c24470');
      return;
    }
    fadeTo(() => { const L = CV.cave.level(f); setFloor(f, L.spawn); ui.toast(CV.FLOORS[f].n, '#b07a4a'); CV.save(); });
  }
  const ORE_COL = { coal: '#3a3640', copper: '#d9733a', iron: '#d8c8b4', silver: '#e8f0f8', gold: P.yellow, gem: P.tealL, diamond: '#8fe0ff' };
  function mineOre(o) {
    if (!CV.useEnergy(CV.cave.energyFor())) return;
    selectItem('pickaxe');
    o.hit++; o.shake = 0.18;
    faceTo(o); pl.swing = 0.22;
    CV.sfx('rock');
    const col = ORE_COL[o.k];
    for (let i = 0; i < 6; i++) particles.push({ x: o.x, y: o.y - 5, vx: (Math.random() - 0.5) * 50, vy: -Math.random() * 40, l: 0.4, c: i % 2 ? '#837769' : col });
    if (o.hit < CV.cave.hitsFor(o.k)) return;
    o.gone = true;
    const ms = CV.mineState(), f = cave.floor;
    (ms.mined[f] = ms.mined[f] || []).push(o.id);
    const lucky = CV.pickLevel() >= 2 && Math.random() < 0.15;
    const n = lucky ? 2 : 1;
    ms.ores += n;
    CV.addItem(o.k, n);
    float(CV.itemIcon(o.k), '+' + n, col === '#3a3640' ? '#c9c2b8' : col);
    for (let i = 0; i < 16; i++) particles.push({ x: o.x, y: o.y - 5, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 50, l: 0.7, c: i % 3 ? col : '#fff' });
    CV.sfx(o.k === 'diamond' || o.k === 'gem' || o.k === 'gold' ? 'win' : 'coin');
    ui.toast((lucky ? _t("Удача! ") : '') + '+' + n + ' · ' + CV.ITEMS[o.k].name, col === '#3a3640' ? '#8a8378' : col);
    CV.reward({ xp: { backend: o.k === 'diamond' ? 10 : 2 } });
    if (CV.kitchen) CV.kitchen.mined();
    if (cave.ores.every(x => x.gone)) setTimeout(() => ui.toast(_t("На этом ярусе руда кончилась. Завтра нарастёт новая"), '#b07a4a'), 900);
  }
  // выходы на улицу долины: из шахты и из дома
  const CAVE_OUT = () => ({ x: W.cave.x, y: W.cave.y + 12, dir: 0 });
  const HOME_OUT = () => ({ x: W.buildings.home.door.x, y: W.buildings.home.door.y + 10, dir: 0 });
  // поставить героя в точку (Байт — рядом)
  function putAt(p) { Object.assign(pl, p); pl.moving = false; placePet(); }
  // где герой окажется в долине, если загрузить игру прямо сейчас
  function savePos() {
    if (area) return AREA_BACK[area.id]();
    if (cave) return CAVE_OUT();
    if (home) return HOME_OUT();
    return { x: pl.x, y: pl.y, dir: pl.dir };
  }
  function enterHome() {
    fadeTo(() => {
      home = true;
      putAt({ x: 88, y: 108, dir: 3 });
      CV.sfx('click');
      const s = CV.state;
      if (!s.homeHint) { s.homeHint = true; setTimeout(() => ui.toast(_t("Твой дом! Кровать — лечь спать (с 21:00), ноутбук — интернет и Код-сад, полка — твои значки"), P.orange), 400); }
    });
  }
  function leaveHome() {
    fadeTo(() => {
      home = false;
      putAt(HOME_OUT());
      CV.save();
    });
  }

  /* ---------- отдельные карты: город и остров ---------- */
  // загрузка из Жибек-Жолы — как из Города: у северной дороги долины
  const AREA_BACK = { city: () => ({ x: 25 * T, y: 3 * T, dir: 0 }), island: () => ({ x: W.boat.x + 8, y: W.boat.y - 20, dir: 0 }) };
  AREA_BACK.zhibek = AREA_BACK.city;
  const AREA_HELLO = {
    city: [() => _t("Добро пожаловать в Город! Загляни к акиму в ратушу, на рынок, в парк и на стадион"), () => _t("Город"), '#9b5de5'],
    island: [() => _t("Остров хакатона! Поговори с Камилой у сцены"), () => _t("Остров хакатона"), '#e0457b'],
    zhibek: [() => _t("Жибек-Жолы! Поговори с жителями: у каждого есть задача на Python"), () => zhibekSnow() ? _t("Жибек-Жолы: выпал снег — здесь это редкость!") : _t("Жибек-Жолы"), '#1e7a7a'],
  };
  // Жибек-Жолы на юге: весной и осенью там как летом, снега нет даже на крышах.
  // Зимой снег выпадает только в отдельные дни (примерно каждый третий), в остальные — тепло и сухо
  function zhibekSnow() {
    if (CV.season().id !== 'winter') return false;
    let h = Math.imul(CV.calDay() ^ 0x5bd1e995, 2654435761) >>> 0; h ^= h >>> 15;
    return h % 3 === 0;
  }
  const looks = A => A.id === 'zhibek' ? (zhibekSnow() ? 'winter' : 'summer') : CV.season().id; // как выглядит карта в этот день
  // how === 'train' — приехал поездом: выходишь на перрон у вагона
  function enterArea(id, how) {
    if (tr) return;
    fadeTo(() => {
      area = CV.areas.get(id);
      const at = area.train ? CV.rail.enter(area, how) : null;
      putAt(at || area.spawn);
      CV.sfx('click');
      const s = CV.state; s.visited = s.visited || {};
      const first = !s.visited[id]; s.visited[id] = true;
      const H = AREA_HELLO[id];
      setTimeout(() => ui.toast(first ? H[0]() : H[1](), H[2]), 350);
      CV.save();
    });
  }
  function leaveArea() {
    if (!area || tr) return;
    const back = AREA_BACK[area.id]();
    fadeTo(() => { area = null; putAt(back); CV.save(); });
  }

  function shop() {
    const s = CV.state;
    const m = ui.open('shop', `<h3 class="px">${_t("{0} Сундук сада", CV.iconHTML('chest', 'sm'))}</h3>
      <p>${_t("Здесь можно купить семена идей и продать находки.")}</p>
      <button class="btn orange px" data-b>${_t("Купить 3 семени · 15 {0}", CV.iconHTML('coin', 'xs'))}</button>
      <button class="btn px" data-g>${_t("Продать кристаллы ({0}) · 25 {1}", CV.count('gem'), CV.iconHTML('coin', 'xs'))}</button>
      <button class="btn ghost px" data-x>${_t("Закрыть")}</button>`);
    m.el.querySelector('[data-b]').onclick = () => {
      if (s.coins < 15) { ui.toast(_t("Не хватает монет. Реши задачу в любой зоне!"), '#c24470'); CV.sfx('bad'); return; }
      s.coins -= 15; CV.addItem('seed', 3); CV.sfx('coin'); ui.toast(_t("+3 семени идеи")); CV.save(); ui.close(m); shop();
    };
    m.el.querySelector('[data-g]').onclick = () => {
      const n = CV.count('gem'); if (!n) { ui.toast(_t("Кристаллов нет. Разбивай камни киркой")); return; }
      CV.takeItem('gem', n); s.coins += n * 25; CV.sfx('coin'); CV.hud.update(); CV.save(); ui.close(m); shop();
    };
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  function board() { return CV.life.board(); }
  function fountain() {
    const s = CV.state;
    if (CV.seasonTasks.active() && !(CV.fullstackOpen() && !s.demoDone)) return CV.seasonTasks.open('valley'); // сезонные задания с подарками (зимой здесь ёлка)
    if (s.demoDone) { ui.toast(_t("Demo Day уже пройден! Можно дальше прокачивать навыки"), P.yellowD); return; }
    if (!CV.fullstackOpen()) {
      const miss = [];
      if (!s.projects.cs50) miss.push('CS50'); if (!s.projects.frontend) miss.push('Frontend');
      if (!s.projects.backend) miss.push('Backend'); if (!s.projects.mobile) miss.push('Mobile');
      ui.toast(_t("Demo Day откроется после проектов в зонах: {0}", miss.join(', ')), P.yellowD);
      return;
    }
    ui.dialog({ who: 'aidar', name: _t("Ментор Айдар"), tag: 'fullstack', bg: '#fbe3a0',
      text: _t("Вот и Demo Day! Все менторы собрались у фонтана. Покажешь, что вырастил в долине? Для зачёта ответь верно хотя бы на два вопроса из трёх."),
      options: [{ t: _t("Показать проекты!"), fn: () => CV.mini.demo() }, { t: _t("Ещё не готов") }] });
  }

  function talk(n) {
    const s = CV.state;
    n.dir = faceOf(n, pl);
    const first = !s.talked[n.id];
    s.talked[n.id] = true;
    CV.friends.met(n);
    if (n.id === 'aidar' && first) CV.addItem('book');
    CV.hud.update();
    // сначала — урок курса CapEdu, если сейчас модуль этого ментора; «Другие дела» — обычный разговор
    if (CV.course.talk(n, () => talkMain(n, false))) return;
    talkMain(n, first);
  }
  function talkMain(n, first) {
    const s = CV.state;
    const D = (text, options) => ui.dialog({ who: n.id, name: n.name, tag: n.tag, bg: n.bg, text, options });
    if (n.id === 'aidar') {
      if (first) {
        return D(_t("Добро пожаловать в долину! Каждый проект здесь начинается с идеи. Хочешь проверить, как ты думаешь алгоритмами?"), [
          { t: _t("Давай задачу!"), fn: () => CV.mini.sort() },
          { t: _t("Сначала осмотрюсь"), fn: () => D(_t("Конечно! Держи конспект CS50 — он в рюкзаке. Загляни в сад, шахту и мастерскую: там ждут другие менторы. Когда соберёшь проект в каждой зоне, приходи к фонтану на Demo Day."), [{ t: _t("Договорились") }]) },
        ]);
      }
      if (CV.fullstackOpen() && !s.demoDone) return D(_t("Ты собрал проект в каждой зоне! Иди к фонтану на площади — начинается Demo Day."), [{ t: _t("Иду!") }]);
      return D(s.projects.cs50 ? _t("Ещё одна полка ждёт! С каждым разом книг больше, а очков — тоже.") : _t("Книги в библиотеке перепутались. Расставишь их пузырьковой сортировкой?"), [
        { t: _t("Давай задачу!"), fn: () => CV.mini.sort() }, { t: _t("Позже") }]);
    }
    if (n.id === 'madina') {
      let extra = '';
      if (CV.count('seed') === 0) { CV.addItem('seed', 3); extra = _t(" Держи ещё три семени!"); }
      if (!s.codeLevel) return D(_t("Сад — это фронтенд: из семени идеи вырастает интерфейс. Посади семя и поливай: каждый полив — вопрос по HTML, CSS или JS. А ещё рядом стоит пульт Код-сада: напиши на JavaScript функцию полива, и сад будет расти сам, пока ты спишь!{0}", extra), [
        { t: _t("Открыть Код-сад"), fn: () => CV.codeGarden.open() }, { t: _t("Вёрстка по макету"), fn: () => CV.mini.layout() }, { t: _t("Понятно!") }]);
      return D(_t("Твой код уже ухаживает за садом по ночам. Хочешь улучшить программу или пройти следующий уровень?{0}", extra), [
        { t: _t("Открыть Код-сад"), fn: () => CV.codeGarden.open() }, { t: _t("Вёрстка по макету"), fn: () => CV.mini.layout() }, { t: _t("Позже") }]);
    }
    if (n.id === 'erlan') {
      return D(s.projects.backend ? _t("Сервер работает, но нагрузка растёт. Подежуришь ещё смену?") : _t("В шахте гудят сервера, но сегодня что-то сломалось: запросы падают с ошибками. Поможешь починить? Ответь правильно хотя бы на 4 запроса из 6."), [
        { t: _t("Чиню!"), fn: () => CV.mini.server() }, { t: _t("Позже") }]);
    }
    if (n.id === 'daniyar') {
      return D(CV.bonus().qa ? _t("Новая сборка — новые баги. Проверишь ещё партию функций?") : _t("Я тестировщик. Программисты прислали функции, а тесты падают. Найди строку с ошибкой — сравни, что ждали и что получили."), [
        { t: _t("Ищу баги!"), fn: () => CV.mini.bug() }, { t: _t("Регулярка-ловушка"), fn: () => CV.mini.regex() }, { t: _t("Позже") }]);
    }
    if (n.id === 'aigerim') {
      return D(CV.bonus().sql ? _t("Руководству нужны свежие цифры. Соберёшь ещё пару запросов?") : _t("В офисе аналитики все ответы лежат в таблице students. Собери SQL-запрос из частей: SELECT, WHERE, ORDER BY и LIMIT — и достань нужные данные."), [
        { t: _t("Пишу запрос!"), fn: () => CV.mini.sql() }, { t: _t("Найди выброс"), fn: () => CV.mini.outlier() }, { t: _t("Позже") }]);
    }
    if (n.id === 'timur') return CV.git.talk();
    if (n.id === 'asel') {
      return D(s.projects.mobile ? _t("Дизайнер прислал новый макет. Соберёшь ещё один экран?") : _t("В мастерской собираем мобильные приложения. Расставь компоненты экрана в правильном порядке — и приложение готово к релизу."), [
        { t: _t("Собираю!"), fn: () => CV.mini.app() }, { t: _t("Позже") }]);
    }
  }

  function petCat() {
    const s = CV.state;
    pet.heart = 1.4; pet.moving = false;
    pet.face = pl.x > pet.x ? 1 : -1;
    faceTo(pet); animate('plant', { pat: true });
    CV.sfx('ok');
    if (s.petDay !== s.day) {
      s.petDay = s.day; s.petCount = (s.petCount || 0) + 1;
      s.energy = Math.min(100, s.energy + 10);
      ui.toast(_t("Байт мурлычет. +10 энергии"), P.orange);
      CV.hud.update(); CV.save();
    } else ui.toast(_t("Мррр… Байт уже сегодня тебя подбодрил"), P.orange);
  }
  function placePet() { pet.x = pl.x - 16; pet.y = pl.y + 2; pet.moving = false; }

  function openSecret() {
    const s = CV.state;
    if (s.secret) { ui.toast(_t("Сундук пуст. Ты уже нашёл здесь клад")); return; }
    s.secret = true;
    CV.addItem('gem', 3);
    animate('lift', { item: 'gem' });
    CV.sfx('win');
    for (let i = 0; i < 24; i++) particles.push({ x: W.secret.x, y: W.secret.y - 8, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 50, l: 0.9, c: i % 2 ? P.yellow : P.tealL });
    const r = CV.reward({ stars: 100, coins: 50 });
    ui.result({ win: true, title: _t("Тайник в лесу!"), stats: [['3', _t("кристалла")], ['50', _t("монет")]], text: _t("Кристаллы можно продать в сундуке у сада. Исследуй долину дальше — она стала больше."), reward: r });
  }

  // таблицы и короткие функции этого файла, которые нужны частям ниже
  Object.assign(G, {
    NPCS, dirOf, roomAt, faceOf, DIRV, seasonal, icy, roadDecor, roofVar, awake, present, looks, stallOpen, cityBed, hsh, LEAVES, md,
  });

  /* ---------- карта мира (клавиша M) — js/worldmap.js ---------- */
  const { showMap } = CV.worldMap(G);

  function afterProject(zone) {
    if (!CV.state.pet) {
      CV.state.pet = true; placePet();
      setTimeout(() => ui.toast(_t("К тебе прибился котик Байт! Погладь его: подойди и нажми E"), P.orange), 1500);
    }
    CV.hud.update();
    CV.save();
    if (CV.fullstackOpen() && !CV.state.demoDone && !CV.state.fsAnnounced) {
      CV.state.fsAnnounced = true;
      setTimeout(() => ui.toast(_t("Fullstack открыт! Иди к фонтану на площади — Demo Day"), P.yellowD), 300);
    } else ui.toast(_t("Проект в зоне {0} готов!", CV.DIRS[zone].name), CV.DIRS[zone].color);
  }

  function burst(i, col) {
    const p = plotPos(i);
    for (let k = 0; k < 14; k++) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, l: 0.7, c: k % 3 ? col : '#fff' });
  }

  // герой дома, у кровати: так начинается каждый день и каждый заход в игру
  function putHome() {
    cave = null; area = null; tr = null; home = true;
    pl.ride = null; pl.sit = null; pl.shot = null; pl.act = null; pl.vx = pl.vy = 0;
    pl.anim = 0; putAt({ x: 50, y: 92, dir: 0 });
  }
  // спать можно только вечером: с 21:00. В 22:00 пора домой, а в 2:00 ночи герой засыпает прямо там, где стоит
  const SLEEP_FROM = 21 * 60, FAINT_AT = 26 * 60; // минуты после полуночи идут дальше: 24:00 = 0:00, 26:00 = 2:00
  const canSleep = () => CV.state.minutes >= SLEEP_FROM;
  function tooEarly() {
    const m = CV.state.minutes, hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(Math.floor(m % 60 / 10) * 10).padStart(2, '0');
    ui.toast(_t("Ещё рано спать: сейчас {0}:{1}. Лечь можно с 21:00. Вернись домой до 2:00 ночи, иначе уснёшь где придётся", hh, mm), '#5a6ad0');
    CV.sfx('bad');
  }
  // тёмный экран сна с подписью
  function sleepScreen(text) {
    const scr = $('#sleep');
    scr.querySelector('b').textContent = text;
    scr.classList.remove('hidden');
    requestAnimationFrame(() => scr.classList.add('on'));
    return scr;
  }
  // уложить спать из любого места: герой сначала идёт домой (короткая пауза), потом спит у себя
  function goSleep() {
    if (sleeping) return;
    if (!canSleep()) { ui.closeAll(); return tooEarly(); }
    ui.closeAll(); CV.paused = true; sleeping = true;
    sleepScreen(home ? _t("Ложишься в кровать…") : _t("Идёшь домой спать…"));
    setTimeout(() => { sleeping = false; sleep(); }, home ? 900 : 2200);
  }
  let sleeping = false;
  function sleep(forced) {
    const s = CV.state;
    if (sleeping) return;
    sleeping = true;
    ui.closeAll();
    CV.paused = true;
    fade = 0.001;
    CV.sfx('sleep');
    const late = s.minutes >= 24 * 60, se0 = CV.season().id; // лёг после полуночи — выспался хуже
    const scr = sleepScreen(forced ? _t("Глаза слипаются… ты уснул прямо там, где стоял") : _t("Спокойной ночи…"));
    // общие часы мира (их включает админ): утро наступает у всех одновременно, поэтому спящий ждёт его
    const wc = !forced && CV.clock && CV.clock();
    if (wc) {
      const wait = () => {
        const c = CV.clock();
        if (!c || c.id !== wc.id || c.d !== wc.d) return wake();
        const left = Math.max(0, Math.ceil((FAINT_AT - c.m) / 2)); // 2 игровые минуты в секунду
        scr.querySelector('b').textContent = _t("Спишь… По общим часам утро наступит через {0}", Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
        setTimeout(wait, 500);
      };
      return setTimeout(wait, 1300);
    }
    wake();
    function wake() {
    setTimeout(() => {
      clkDay = null; // после сна часы мира подхватываются заново
      putHome(); // где бы ни уснул — просыпаешься дома
      s.day++; s.minutes = 7 * 60; s.energy = forced ? 50 : late ? 80 : 100;
      setTimeout(() => {
        if (forced) ui.toast(_t("Ты уснул не дома, и соседи довели тебя до кровати. Не выспался: энергия 50"), '#c24470');
        else if (late) ui.toast(_t("Лёг после полуночи — не выспался: энергия 80. Ложись до 0:00"), '#5a6ad0');
      }, 4200);
      if (s.onSkates && !CV.frozen()) s.onSkates = false; // зима кончилась — коньки на полку
      if (CV.season().id !== se0) { const se = CV.season(); setTimeout(() => ui.toast(se.msg, se.c), 2600); } // за ночь пришёл новый сезон
      s.plots.forEach(p => { p.wet = false; });
      CV.life.morning();
      CV.fest.announce();
      CV.daily.announce();
      CV.furniture.morning();
      CV.todo.announce();
      CV.village.reset();
      CV.save(); CV.hud.update();
      scr.querySelector('b').textContent = _t("День {0}", s.day);
      CV.codeGarden.night().then(r => {
        if (!r) return;
        CV.save(); CV.hud.update();
        setTimeout(() => {
          if (r.error) { ui.toast(_t("Код-сад ночью упал с ошибкой: {0}", r.error.slice(0, 80)), '#c24470'); return; }
          const parts = [];
          if (r.grown) parts.push(_t("подросло {0}", r.grown));
          if (r.planted) parts.push(_t("посажено {0}", r.planted));
          if (r.harvested) parts.push(_t("собрано {0}", r.harvested));
          if (r.crystals) parts.push(_t("кристальных цветов: {0}", r.crystals));
          ui.toast(parts.length ? _t("Твой код ночью: {0}", parts.join(', ')) : _t("Твой код ночью отдыхал: в саду нечего было делать"), '#ef8a3a');
          if (r.projects) setTimeout(() => afterProject('frontend'), 1200);
        }, 1600);
      });
    }, wc ? 0 : 1300);
    setTimeout(() => {
      scr.classList.remove('on');
      setTimeout(() => { scr.classList.add('hidden'); CV.paused = !!ui.top(); sleeping = false; }, 600);
      if (!s.wakeHint) { s.wakeHint = 1; setTimeout(() => ui.toast(_t("Доброе утро! Ты дома. Выход — дверь внизу"), P.orange), 700); }
    }, wc ? 1300 : 2600);
    }
  }
  let clkDay = null, clkId = null; // день и номер общих часов мира, по которым шёл герой

  /* ---------- режимы ---------- */
  function startGame(state) {
    CV.state = state;
    cave = null; tr = null; home = false; area = null; clkDay = null;
    mp.wave = 0; mp.dizzy = 0; mp.waveAfter = false; mp.dizzyAfter = false; // реплики героя из меню не уходят в игру
    CV.mineState();
    CV.village.reset();
    W.rocks.forEach(rk => { rk.broken = state.rocks.includes(rk.id); rk.solid.off = rk.broken; });
    if (!state.pet && CV.totalProjects() > 0) state.pet = true;
    putHome(); // каждый заход в игру начинается дома
    mode = 'game';
    $('#menu').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    CV.hud.build();
    updateTouch();
    CV.save();
    if (!state.talked.aidar) setTimeout(() => ui.toast(_t("Ты у себя дома. Выйди через дверь внизу и найди ментора Айдара у библиотеки с фиолетовой крышей"), P.purple), 600);
    else {
      setTimeout(() => ui.toast(_t("Ты дома. Выход — дверь внизу"), P.orange), 600);
      if (!(state.daily && state.daily.day === state.day && state.daily.done)) CV.daily.announce();
    }
  }
  function toMenu() {
    if (CV.state && CV.hasSave()) { CV.state.player = savePos(); CV.save(); }
    cave = null; home = false; area = null;
    mode = 'menu';
    $('#menu').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    refreshMenu();
    updateTouch();
  }

  // все, с кем можно подружиться: менторы, жители долины, горожане и прохожие
  const people = () => NPCS.concat(CV.village.list, ...['city', 'island', 'zhibek'].map(id => { const A = CV.areas.get(id); return A.npcs.concat(A.walkers || []); }));
  // сезон сменился на ходу (лёд растаял): если герой оказался в воде, переносим его на ближайшее свободное место
  function unstick() {
    const s = CV.state; if (!s || mode !== 'game') return;
    if (s.onSkates && !CV.frozen()) s.onSkates = false;
    if (home || cave) return;
    const bl = area ? (x, y) => area.blocked(x - 5, y - 4, x + 5, y + 1) : (x, y) => W.blocked(x - 5, y - 4, x + 5, y + 1);
    if (!bl(pl.x, pl.y)) return;
    for (let r = 1; r < 30; r++) for (let a = 0; a < 8 * r; a++) {
      const x = pl.x + Math.round(Math.cos(a / (8 * r) * 6.283) * r * 8), y = pl.y + Math.round(Math.sin(a / (8 * r) * 6.283) * r * 8);
      if (!bl(x, y)) { pl.x = x; pl.y = y; pl.vx = pl.vy = 0; return; }
    }
    putHome();
  }

  /* ---------- каток, лавочки и стритбол на «Медеу» — js/leisure.js ---------- */
  const {
    tickSkaters, rinkBodies, onIce, shavings, skated, sitOn, standUp, rinkAt, nearRink, startShoe, tickSit, courtTick, throwBall, tickShot, dust,
    tickAct,
  } = CV.leisure(G);

  /* ---------- обновление ---------- */
  function update(dt) {
    time += dt;
    shakeT = Math.max(0, shakeT - dt); shakeCool = Math.max(0, shakeCool - dt);
    if (tr) {
      tr.t += dt;
      if (!tr.done && tr.t >= 0.28) { tr.done = true; tr.fn(); }
      if (tr.t >= 0.56) tr = null;
    }
    if (cave) for (const o of cave.ores) if (o.shake > 0) o.shake -= dt;
    if (cave && !CV.paused) minerLeaveTick(dt);
    pl.swing = Math.max(0, (pl.swing || 0) - dt);
    if (mode === 'game' && !CV.paused) {
      const s = CV.state;
      let dx = 0, dy = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (!dx && !dy) { dx = joy.x; dy = joy.y; }
      if (pl.dizzy > 0) { pl.dizzy = Math.max(0, pl.dizzy - dt); dx = 0; dy = 0; }
      if (tr || pl.act || pl.ride) { dx = 0; dy = 0; }
      if (pl.act) tickAct(dt);
      if (pl.sit) { tickSit(dt, dx || dy ? (Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 3 : 0) : (dx < 0 ? 1 : 2)) : -1); dx = 0; dy = 0; } // шаг с лавочки — встать
      if (pl.shot) tickShot(dt);
      courtTick(dt); tickSkaters(dt);
      pl.cheer = Math.max(0, pl.cheer - dt);
      const L = Math.hypot(dx, dy);
      // каток: на льду скорость набирается и гасится медленно — герой скользит
      const ice = onIce();
      if (ice) {
        const tvx = L > 0.05 ? dx / Math.max(1, L) * 96 : 0, tvy = L > 0.05 ? dy / Math.max(1, L) * 96 : 0;
        const k = 1 - Math.exp(-dt * (L > 0.05 ? 2.2 : 0.6));
        pl.vx = (pl.vx || 0) + (tvx - (pl.vx || 0)) * k; pl.vy = (pl.vy || 0) + (tvy - (pl.vy || 0)) * k;
        if (L < 0.05 && Math.hypot(pl.vx, pl.vy) < 4) pl.vx = pl.vy = 0;
        if (!s.iceHint) { s.iceHint = 1; ui.toast(_t("Каток! На льду скользишь — тормози заранее"), '#5ac8ff'); }
      } else pl.vx = pl.vy = 0;
      pl.moving = L > 0.05 || (ice && (pl.vx || pl.vy));
      if (pl.moving) {
        const slow = s.onSkates && !ice && !cave && !home; // в коньках по земле — медленно
        if (slow && L > 0.05 && !s.skateWalkHint) { s.skateWalkHint = 1; ui.toast(_t("В коньках по земле идёшь медленно. Переобуться можно на лавочке"), '#5ac8ff'); }
        const sp = 74 * (slow ? 0.55 : 1) * Math.min(1, L) / (L || 1);
        const mx = ice ? pl.vx * dt : dx * sp * dt, my = ice ? pl.vy * dt : dy * sp * dt;
        const box0 = area ? (x, y) => area.blocked(x - 5, y - 4, x + 5, y + 1) : cave ? (x, y) => CV.cave.blocked(cave, x - 5, y - 4, x + 5, y + 1) : home ? (x, y) => CV.homeRoom.blocked(x - 5, y - 4, x + 5, y + 1) : (x, y) => W.blocked(x - 5, y - 4, x + 5, y + 1);
        const box = (x, y) => box0(x, y) || (!s.onSkates && rinkAt(x, y) && !rinkAt(pl.x, pl.y) && rinkGate());
        // хитбоксы прохожих и жителей: сквозь них не пройти, но если уже касаешься — можно отойти
        const bl = (cave || home ? [] : area ? (area.walkers || []).filter(present).concat(area.npcs.filter(present)) : CV.village.list.filter(v => !v.inside).concat(NPCS.filter(present), CV.holiday() ? [CV.fest.spot()] : [])).concat(rinkBodies());
        const bump = (nx, ny) => bl.some(b => CV.bodyBlocks(pl.x, pl.y, nx, ny, b));
        if (!box(pl.x + mx, pl.y) && !bump(pl.x + mx, pl.y)) pl.x += mx; else if (ice) pl.vx *= -0.25; // о бортик — отскок
        if (!box(pl.x, pl.y + my) && !bump(pl.x, pl.y + my)) pl.y += my; else if (ice) pl.vy *= -0.25;
        const fx = L > 0.05 ? dx : pl.vx, fy = L > 0.05 ? dy : pl.vy;
        pl.dir = dirOf(fx, fy);
        const step = Math.floor(pl.anim) % 2;
        pl.anim += dt * (ice ? (L > 0.05 ? 4 : 0) : 7); // катится без шагов, когда не отталкивается
        if (Math.floor(pl.anim) % 2 !== step && step === 0) ice ? shavings() : dust();
        if (ice) skated(Math.hypot(mx, my));
      } else pl.anim = 0;
      // переходы по краю карты: северная дорога ведёт в город, южная дорога города — обратно
      if (!tr && !area && !cave && !home && pl.y < 14 && pl.x > 23 * T && pl.x < 27 * T) enterArea('city');
      if (!tr && area && area.id === 'city' && pl.y > area.h - 6) leaveArea();
      if (area && area.train) CV.rail.tick(area, dt); // поезд подходит, стоит и уходит
      if (area && area.walkers) { cityTick(area, dt); chatter(dt, area.walkers.filter(w => !w.inside && w.side === undefined && w.goalie === undefined), area.npcs.filter(present), true); }
      else if (!area && !cave && !home) chatter(dt, CV.village.list.filter(v => !v.inside).map(v => (v.vil = true, v)), NPCS.filter(present), false);
      s.playSec = (s.playSec || 0) + dt; // время в игре — для отчёта учителю
      const wc = CV.clock && CV.clock(); // общие часы мира: время у всех игроков одно, его ставит админ
      if (!wc) { clkDay = null; s.minutes += dt * (CV.settings.calm ? 1 : 2); } // в спокойном режиме день идёт вдвое медленнее
      else if (clkDay !== null && clkId === wc.id && wc.d !== clkDay) { clkDay = wc.d; s.minutes = FAINT_AT; } // у всех наступила ночь 2:00
      else { const jump = Math.abs(s.minutes - wc.m) > 5; clkDay = wc.d; clkId = wc.id; s.minutes = wc.m; if (jump) CV.hud.update(); } // админ перевёл часы — сразу видно на часах
      CV.life.tick();
      // ясный вечер: капитан зовёт смотреть на звёзды (раз за вечер)
      if (s.minutes >= 20 * 60 && s.minutes < 21.9 * 60 && !CV.life.rain() && s.starCall !== s.day && !cave && !home && s.talked.timur) {
        s.starCall = s.day; ui.toast(_t("Ясное небо! Капитан Тимур зовёт на причал посмотреть на звёзды"), '#5f8ad6');
      }
      // сон сам не наступает: в 22:00 напоминание идти домой, в полночь — последнее, в 2:00 герой засыпает где стоит
      if (s.minutes >= 22 * 60 && s.bedCall !== s.day) { s.bedCall = s.day; ui.toast(home ? _t("22:00 — пора спать. Ляг в кровать (E)") : _t("22:00 — пора спать! Иди домой и ляг в кровать"), '#5a6ad0'); }
      if (s.minutes >= 24 * 60 && s.bedCall2 !== s.day) { s.bedCall2 = s.day; ui.toast(_t("Полночь! Ложись скорее: если не дойдёшь до кровати к 2:00, уснёшь прямо там, где стоишь"), '#c24470'); }
      if (s.minutes >= FAINT_AT) { s.minutes = FAINT_AT; sleep(true); }
      if (Math.floor(s.minutes) % 10 === 0) CV.hud.update();
      saveT += dt;
      if (saveT > 8) { saveT = 0; s.player = savePos(); CV.save(); }
      CV.hide.tick(!cave && !home && !area, pl, pet); // «Найди Байта»: спрятавшийся кот сидит на месте
      CV.wevents.tick(!cave && !home && !area, pl, dt, time); // радуга, первый снег, осенний туман
      if (CV.herbarium) CV.herbarium.tick(!cave && !home && !area, pl); // сезонные растения для гербария
      if (s.pet && !CV.hide.on()) {
        const ddx = pl.x - pet.x, ddy = pl.y - pet.y, dd = Math.hypot(ddx, ddy);
        if (dd > 220) placePet();
        else if (dd > (pet.moving ? 18 : 28)) {
          const sp = Math.min(120, 40 + dd * 2.2) * dt;
          pet.x += ddx / dd * sp; pet.y += ddy / dd * sp;
          pet.moving = true; pet.anim += dt * 9;
          if (Math.abs(ddx) > 3) pet.face = ddx > 0 ? 1 : -1;
        } else pet.moving = false;
        pet.heart = Math.max(0, pet.heart - dt); pet.jump = Math.max(0, (pet.jump || 0) - dt);
      }
      CV.village.underground = !!cave; // пока герой в шахте, шахтёр не уходит с вагонеткой наверх
      CV.village.update(dt, s.minutes, !cave && !home && !area ? pl : null);
      target = findTarget();
      const vb = villageBodies();
      for (const n of NPCS) mentorTick(n, dt, vb, !cave && !home && !area);
      if (area) {
        if (!area.workersReady) { setupWorkers(area.npcs, area.blocked); area.workersReady = true; }
        const ab = areaBodies(area);
        for (const n of area.npcs) mentorTick(n, dt, ab, true);
      }
    }
    if (mode === 'menu') updateMenu(dt);
    for (const f of floats) f.t += dt;
    floats = floats.filter(f => f.t < 1.3);
    particles = particles.filter(p => (p.l -= dt) > 0);
    for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; }
  }

  /* ---------- встряхивание телефона ---------- */
  let shakeT = 0, shakeCool = 0, jolts = [];
  function onShake() {
    if (shakeCool > 0) return;
    shakeCool = 2.2; shakeT = 0.45;
    try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* нет вибрации */ }
    if (mode === 'menu') {
      if (mp.st === 'inside') { mp.t = 0; mp.dizzyAfter = true; } else { mp.dizzy = 2; mp.wave = 0; }
    } else if (mode === 'game' && !CV.paused && !ui.top()) {
      pl.dizzy = 1.6; pl.moving = false; pet.jump = 0.5;
      CV.sfx('bad'); ui.toast(_t("Ой, всё кружится!"), P.purple);
    }
  }
  addEventListener('devicemotion', e => {
    let m = null;
    const a = e.acceleration, g = e.accelerationIncludingGravity;
    if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z);
    else if (g && g.x != null) m = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
    if (m == null || m < 13) return;
    const now = performance.now();
    jolts = jolts.filter(t => now - t < 800);
    if (!jolts.length || now - jolts[jolts.length - 1] > 70) jolts.push(now);
    if (jolts.length >= 3) { jolts = []; onShake(); }
  });
  // iPhone просит разрешение на датчик движения: спрашиваем при первом нажатии
  let motionAsked = false;
  addEventListener('pointerdown', () => {
    if (motionAsked) return; motionAsked = true;
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') DeviceMotionEvent.requestPermission().catch(() => {});
  }, true);

  /* ---------- отрисовка долины — js/worldview.js ---------- */
  const { rinkGate, glowStart, renderWorld } = CV.worldView(G);

  /* ---------- город и остров — js/cityview.js ---------- */
  const { cityTick, chatter } = CV.cityView(G);

  /* ---------- отрисовка шахты, удара киркой и котика Байта — js/caveview.js ---------- */
  const { minerLeaveTick } = CV.caveView(G);

  /* ---------- деревья, грядки и цветы; жители с инструментами и зонтами — js/natureview.js ---------- */
  const { sparkle } = CV.natureView(G);

  /* ---------- менторы за работой — js/mentorjobs.js ---------- */
  G.drawMentorJob = CV.mentorJobs(G);

  /* ---------- дом изнутри, погода, огни, ёлка с подарками и подписи над предметами — js/homeview.js ---------- */
  const { labelPill, renderLabels } = CV.homeView(G);

  /* ---------- главное меню: сцена — js/menu.js ---------- */
  const { mp, sk, updateMenu, renderMenu, dizzyStars, shadowAt, rgb } = CV.menuScene(G);
  Object.assign(G, { shadowAt, dizzyStars });

  /* ---------- что видно остальным файлам ---------- */
  CV.game = { get mode() { return mode; }, unstick, get onIce() { return onIce(); }, people, sleep, goSleep, canSleep, toMenu, afterProject, burst, sparkle, updateTouch, startGame, showMap, player: pl, pet, get menuPlayer() { return mp; }, get sky() { return sk; }, shake: onShake, get cave() { return cave; }, get home() { return home; }, get area() { return area; }, enterArea, leaveArea, rinkBodies, get view() { return { x: cam.x, y: cam.y, w: VW, h: VH }; }, animate, busy, float, cheer, enterCave, goDown, goUp, enterHome, leaveHome };

  /* ---------- цикл ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    update(dt);
    if (mode === 'menu') renderMenu(); else renderWorld();
    ctx.imageSmoothingEnabled = false;
    const sh = shakeT > 0 ? S * 2 : 0;
    ctx.drawImage(low, sh ? Math.round((Math.random() - 0.5) * 2 * sh) : 0, sh ? Math.round((Math.random() - 0.5) * 2 * sh) : 0, VW * S, VH * S);
    if (mode === 'game') renderLabels();
    if (tr) {
      const a = tr.t < 0.28 ? tr.t / 0.28 : Math.max(0, 1 - (tr.t - 0.28) / 0.28);
      ctx.fillStyle = `rgba(10,6,16,${a})`; ctx.fillRect(0, 0, cv.width, cv.height);
    }
    else if (mode === 'menu' && (mp.wave > 0 || mp.dizzy > 0) && mp.st !== 'inside') {
      const fs = Math.max(11, Math.round(3.4 * S));
      labelPill(mp.dizzy > 0 ? _t("Ой-ой-ой!") : sk.night || sk.u > 0.9 ? _t("Спокойной ночи!") : _t("Привет!"), Math.round(VW * mp.f) * S, (Math.round(VH * 0.84) + 12 + mp.yo - 30) * S, P.orange, fs);
    }
    requestAnimationFrame(frame);
  }

  /* ---------- кнопки меню ---------- */
  const net = CV.net;
  // новая игра под ником аккаунта (Pages) или под введённым ником (артефакт, без сервера)
  const fresh = name => { const s = CV.newState(name); if (net.acc) s.acc = net.uid; startGame(s); };
  function newGame() {
    const go = net.mode === 'supa' ? () => fresh(net.acc.nick) : () => ui.askName(fresh);
    if (CV.hasSave()) {
      const m = ui.open('ask', `<h3 class="px">${_t("Новая игра?")}</h3><p>${_t("Текущий прогресс будет удалён{0}.", net.acc ? _t(" и в аккаунте") : '')}</p>
        <div class="row2"><button class="btn px" data-n>${_t("Отмена")}</button><button class="btn orange px" data-y>${_t("Начать")}</button></div>`);
      m.el.querySelector('[data-n]').onclick = () => ui.close(m);
      m.el.querySelector('[data-y]').onclick = () => { ui.close(m); CV.clearSave(); go(); };
    } else go();
  }
  // прогресс на устройстве, ещё не привязанный к аккаунту, можно забрать в аккаунт
  function adopt(s) { s.acc = net.uid; s.name = net.acc.nick; startGame(s); }
  // коротко о сохранении: день, очки, монеты и когда играли
  const saveInfo = s => _t("день {0}, {1} очков, {2} монет{3}", s.day, s.stars, s.coins, (s.saved ? ` · ${new Date(s.saved).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : ''));
  function afterAuth(r) {
    refreshMenu();
    if (r.conflict) { // и на устройстве, и в аккаунте есть игра — выбирает игрок
      const { local, remote } = r.conflict;
      const m = ui.open('ask', `<h3 class="px">${_t("Какую игру оставить?")}</h3>
        <p>${_t("<b>В аккаунте {0}:</b> {1}", CV.esc(net.acc.nick), CV.esc(saveInfo(remote)))}</p>
        <p>${_t("<b>На этом устройстве:</b> {0}", CV.esc(saveInfo(local)))}</p>
        <p class="hint">${_t("Вторая игра будет удалена.")}</p>
        <div class="row2"><button class="btn px" data-d>${_t("С устройства")}</button><button class="btn orange px" data-a>${_t("Из аккаунта")}</button></div>`, { closable: false });
      m.el.querySelector('[data-a]').onclick = () => { ui.close(m); CV.putSave(remote); startGame(CV.load()); };
      m.el.querySelector('[data-d]').onclick = () => { ui.close(m); adopt(local); };
      return;
    }
    if (r.hasSave) { const s = CV.load(); if (s) return startGame(s); }
    const local = CV.load();
    if (local && !local.acc) {
      const m = ui.open('ask', `<h3 class="px">${_t("Прогресс на устройстве")}</h3>
        <p>${_t("Здесь уже есть игра: день {0}, {1} очков. Перенести её в аккаунт {2}?", local.day, local.stars, CV.esc(net.acc.nick))}</p>
        <div class="row2"><button class="btn px" data-n>${_t("Начать заново")}</button><button class="btn orange px" data-y>${_t("Перенести")}</button></div>`, { closable: false });
      m.el.querySelector('[data-n]').onclick = () => { ui.close(m); CV.clearSave(); fresh(net.acc.nick); };
      m.el.querySelector('[data-y]').onclick = () => { ui.close(m); adopt(local); };
      return;
    }
    fresh(net.acc.nick);
  }
  function refreshMenu() {
    if (mode !== 'menu') return;
    const b = $('#btn-account');
    b.hidden = net.mode !== 'supa';
    b.textContent = net.acc ? '👤 ' + net.acc.nick : _t("Войти");
    $('#btn-continue').disabled = !CV.hasSave() && !(net.mode === 'supa' && net.acc);
  }
  net.onChange(refreshMenu);
  // режим выбирается при первом запуске и меняется кнопкой «Режим»; смена перезагружает игру (сеть подключается при загрузке)
  function askMode(first) {
    const m = ui.open('ask', `<h3 class="px">${_t("Как играем?")}</h3>
      <p>${_t("Одиночная: всё на этом устройстве, без входа. Мультиплеер: аккаунт, общая таблица рекордов и общий мир.")}</p>
      <div class="row2"><button class="btn px" data-s>${_t("Одиночная")}</button><button class="btn orange px" data-m>${_t("Мультиплеер")}</button></div>`, { closable: !first });
    const pick = solo => {
      if (!first && CV.solo === solo) return ui.close(m);
      localStorage.setItem('cv-mode', solo ? 'solo' : 'multi');
      location.reload();
    };
    m.el.querySelector('[data-s]').onclick = () => { CV.sfx('click'); pick(true); };
    m.el.querySelector('[data-m]').onclick = () => { CV.sfx('click'); pick(false); };
  }

  $('#btn-play').onclick = () => {
    CV.sfx('click');
    if (net.mode === 'supa' && !net.acc) ui.account(afterAuth);
    else newGame();
  };
  $('#btn-continue').onclick = async () => {
    const b = $('#btn-continue');
    if (b.disabled) return;
    CV.sfx('click');
    if (net.acc) { b.disabled = true; await net.syncSave(); b.disabled = false; }
    const s = CV.load();
    if (!s) return refreshMenu();
    if (net.acc && s.acc === net.uid) { s.name = net.acc.nick; return startGame(s); }
    if (net.mode === 'supa') {
      if (net.acc) return adopt(s); // сохранение без аккаунта на устройстве вошедшего игрока
      startGame(s);
      setTimeout(() => ui.toast(_t("Игра без аккаунта: рекорды не попадут в общую таблицу. Войди в меню → «Войти»"), P.yellowD), 1200);
      return;
    }
    if (net.mode === 'claude') { // ник ещё не занят за аккаунтом — сначала занять
      if (net.acc) return adopt(s);
      return ui.askName(() => adopt(s), s.name);
    }
    startGame(s);
  };
  $('#btn-account').onclick = () => {
    CV.sfx('click');
    if (net.acc) ui.accountInfo(refreshMenu);
    else ui.account(afterAuth, 'in');
  };
  $('#btn-leaders').onclick = () => { CV.sfx('click'); ui.leaders(); };
  CV.askMode = askMode; // окно выбора режима открывается из настроек
  $('#btn-settings').onclick = () => { CV.sfx('click'); ui.settings(); };
  $('#btn-teacher').onclick = () => { CV.sfx('click'); CV.teacher.open(); };
  if (!localStorage.getItem('cv-mode')) askMode(true); // первый запуск: выбрать режим

  toMenu();
  const startup = ['#btn-play','#btn-account','#btn-teacher'].map(id => $(id));
  startup.forEach(b => b.disabled = true);
  CV.saveReady.then(() => {
    startup.forEach(b => b.disabled = false);
    if (CV.saveWarning) ui.toast(_t("Не удалось проверить сохранение. Проверь доступ к хранилищу."));
    refreshMenu();
  });
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { /* перерисовка подписей с нужным шрифтом */ });
})();
