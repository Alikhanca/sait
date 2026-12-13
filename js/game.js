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
    { id: 'aidar', name: 'Ментор Айдар', tag: 'cs50', x: 198, y: 216, bg: '#d8ccf5' },
    { id: 'madina', name: 'Ментор Мадина', tag: 'frontend', x: 146, y: 298, bg: '#fbd9b0' },
    { id: 'erlan', name: 'Ментор Амир', tag: 'backend', x: 662, y: 216, bg: '#c6ece6' },
    { id: 'asel', name: 'Ментор Асель', tag: 'mobile', x: 588, y: 416, bg: '#f9cfe0' },
    { id: 'daniyar', name: 'Ментор Данияр', tag: 'qa', x: 978, y: 216, bg: '#d6efc0' },
    { id: 'aigerim', name: 'Ментор Айгерим', tag: 'data', x: 274, y: 696, bg: '#cfdcf5' },
    { id: 'timur', name: 'Капитан Тимур', tag: 'git', x: 1032, y: 316, bg: '#d4e6f5' },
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
  };
  const jobFor = id => JOBS[id] || (/^guest/.test(id) ? JOBS.guest : { act: '', face: 0 });
  // у каждого 2–3 места рядом с домом, между которыми он ходит; путь между ними должен быть свободен
  function setupWorkers(list, blocked) {
    const free = (x, y) => !blocked(x - 5, y - 4, x + 5, y + 1);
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
    if (!w) return true; // твой дом и прочее — как раньше
    if (w === 'bake') { const v = CV.village.list.find(v => v.work === 'bake'), m = CV.state.minutes; return !!v && m >= v.wake && m < v.off; } // пекарня — по смене пекаря
    const m = CV.state.minutes;
    return m >= 7 * 60 && m < shiftEnd(jobFor(w)); // у каждого своя смена — окна гаснут по очереди
  }
  // ночью свет в домах гаснет: хозяин пришёл домой, ~40 минут собирается и ложится спать
  const awake = bed => CV.state.minutes < bed + 40;
  // горожане ложатся в разное время — с 21:30 до 23:00, окна гаснут по очереди
  const cityBed = key => { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) % 997; return 21 * 60 + 30 + (h % 7) * 15 - 40; };
  // смена кончилась (или ещё не началась): идёт к своему месту и просто стоит; капитан со звёздами — исключение
  const shiftEnd = job => { const h = CV.holiday(); return h && h.late ? 22 * 60 : (job.until || 19.5 * 60); }; // в Ночь кода все работают до 22:00
  const offWork = n => { const m = CV.state.minutes; return !n.job.night && (m >= shiftEnd(n.job) || m < 7 * 60); };
  CV.workLit = workLit;
  // рынок и ярмарка в городе: продавцы за прилавком с 8:00 до 20:00 (в Ночь кода — до 22:00), потом расходятся по домам
  const stallOpen = () => { const m = CV.state.minutes, h = CV.holiday(); return m >= 8 * 60 && m < (h && h.late ? 22 * 60 : 20 * 60); };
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
      n.dir = Math.abs(pl.x - n.x) > Math.abs(pl.y - n.y) ? (pl.x < n.x ? 1 : 2) : (pl.y < n.y ? 3 : 0);
      n.busy = true; return;
    }
    if (n.busy && d > 56) { n.busy = false; if (!n.goal) n.dir = n.act ? n.job.face : 0; }
    if (n.busy) return;
    if (n.goal) {
      const dx = n.goal.x - n.x, dy = n.goal.y - n.y, L = Math.hypot(dx, dy);
      if (L < 1) { n.x = n.goal.x; n.y = n.goal.y; n.goal = null; n.act = night ? '' : n.job.act; n.dir = n.act ? n.job.face : 0; n.t = 6 + Math.random() * 7; return; }
      const sp = Math.min(L, 24 * dt), nx = n.x + dx / L * sp, ny = n.y + dy / L * sp;
      if (others.some(o => o !== n && (o !== pl || here) && CV.bodyBlocks(n.x, n.y, nx, ny, o)) || !n.free(nx, ny)) { n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); return; } // подождём, пока пройдут
      n.x = nx; n.y = ny; n.moving = true; n.anim += dt * 6;
      n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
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
  function faceTo(o) { const dx = o.x - pl.x, dy = o.y - pl.y; pl.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); }
  function selectItem(id) { const i = CV.state.inv.findIndex(s => s && s.id === id); if (i >= 0 && i < 8) { CV.state.sel = i; CV.hud.update(); } }
  function hasSel(id) { const it = CV.state.inv[CV.state.sel]; return it && it.id === id; }

  function targets() {
    const s = CV.state, L = [];
    if (home) {
      const R = CV.homeRoom;
      L.push({ x: R.door.x, y: R.door.y + 6, r: 14, label: 'Выйти на улицу', act: leaveHome });
      L.push({ x: R.bed.x, y: R.bed.y, r: 18, label: canSleep() ? 'Лечь спать' : 'Лечь спать (с 21:00)', act: () => { if (!canSleep()) return tooEarly(); animate('sleep', { end: () => sleep() }); CV.sfx('click'); } });
      L.push({ x: R.laptop.x, y: R.laptop.y, r: 16, label: 'Ноутбук: интернет и Код-сад', act: () => CV.browser.open() });
      L.push({ x: R.shelf.x, y: R.shelf.y, r: 16, label: 'Полка значков', act: () => ui.badges() });
      L.push({ x: CV.furniture.spot.x, y: CV.furniture.spot.y, r: 12, label: 'Каталог мебели', act: () => CV.furniture.shop() });
      if (s.pet) L.push({ x: pet.x, y: pet.y - 4, r: 10, label: 'Погладить Байта', act: petCat });
      return L;
    }
    if (area) {
      const A = CV.areas.targets(area, pl);
      if (s.pet) A.push({ x: pet.x, y: pet.y - 4, r: 10, label: 'Погладить Байта', act: petCat });
      benchTargets(A, area.objects);
      return A;
    }
    if (cave) {
      const C = cave;
      L.push({ x: C.up.x, y: C.up.y - 4, r: 16, label: C.floor === 1 ? 'Выйти наружу' : 'Подняться на ярус ' + (C.floor - 1), act: goUp });
      if (C.term) L.push({ x: C.term.x, y: C.term.y - 4, r: 14, label: 'Старый терминал: сборка строки', act: () => CV.mini.assemble() });
      if (C.down) L.push({ x: C.down.x, y: C.down.y, r: 16, label: 'Спуститься на ярус ' + (C.floor + 1), act: goDown });
      const mv = C.miner && C.miner.on && C.miner.v;
      if (mv) L.push({ x: mv.x, y: mv.y - 4, r: 24, label: 'Говорить: Бауыржан', act: () => {
        const v = CV.village.list.find(v => v.work === 'mine'), was = v.act;
        mv.dir = Math.abs(pl.x - mv.x) > Math.abs(pl.y - mv.y) ? (pl.x < mv.x ? 1 : 2) : (pl.y < mv.y ? 3 : 0); mv.faceT = 2;
        v.act = 'pick'; CV.village.talk(v); v.act = was;
      } });
      if (s.pet) L.push({ x: pet.x, y: pet.y - 4, r: 10, label: 'Погладить Байта', act: petCat });
      for (const o of C.ores) if (!o.gone) L.push({ x: o.x, y: o.y - 4, r: 12, ore: true, label: 'Добыть: ' + CV.ITEMS[o.k].name.toLowerCase(), act: () => mineOre(o) });
      return L;
    }
    L.push({ x: W.cave.x, y: W.cave.y - 10, r: 16, label: 'Войти в шахту', act: enterCave });
    { const fh = CV.holiday(); if (fh) { const p = CV.fest.spot(); L.push({ x: p.x, y: p.y - 6, r: 18, label: fh.label, act: CV.fest.visit }); } } // праздник на площади
    if (s.git) L.push({ x: W.boat.x, y: W.boat.y - 18, r: 16, label: 'Плыть на остров хакатона', act: () => enterArea('island') });
    L.push({ x: W.pierSign.x, y: W.pierSign.y, r: 14, label: 'Git-причал', act: () => CV.git.talk() });
    L.push({ x: W.kiosk.x, y: W.kiosk.y + 2, r: 18, label: 'Обменник', act: () => CV.cave.exchange() });
    for (const n of NPCS) if (!n.inside) L.push({ x: n.x, y: n.y - 4, r: 16, label: 'Говорить', act: () => talk(n), npc: n });
    for (const v of CV.village.list) if (!v.inside) L.push({ x: v.x, y: v.y - 4, r: 16, label: 'Говорить: ' + v.name, act: () => { CV.friends.met(v); CV.village.talk(v); }, npc: v });
    for (const h of Object.values(W.huts)) L.push({ x: h.door.x, y: h.door.y - 2, r: 13, label: 'Постучать', act: () => CV.village.knock(h.id) });
    const B = W.buildings;
    L.push({ x: B.home.door.x, y: B.home.door.y, r: 18, label: 'Войти домой', act: enterHome });
    L.push({ x: B.bakery.door.x, y: B.bakery.door.y, r: 16, label: 'Пекарня', act: () => CV.village.bakery() });
    L.push({ x: W.mailbox.x, y: W.mailbox.y - 4, r: 12, label: CV.village.hasMail() ? 'Почта: новое письмо!' : 'Почтовый ящик', act: () => CV.village.readMail() });
    L.push({ x: B.library.door.x, y: B.library.door.y, r: 18, label: 'Библиотека: задача', act: () => CV.mini.sort() });
    if (CV.life.alert()) L.push({ x: B.mine.door.x, y: B.mine.door.y, r: 18, label: 'Ночной алерт: прод упал!', act: CV.life.nightDuty });
    else L.push({ x: B.mine.door.x, y: B.mine.door.y, r: 18, label: 'Шахта: чинить сервер', act: () => CV.mini.server() });
    L.push({ x: B.workshop.door.x, y: B.workshop.door.y, r: 18, label: 'Мастерская: собрать', act: () => CV.mini.app() });
    L.push({ x: B.qalab.door.x, y: B.qalab.door.y, r: 18, label: 'Лаборатория: искать баги', act: () => CV.mini.bug() });
    L.push({ x: B.office.door.x, y: B.office.door.y, r: 18, label: 'Офис: SQL-запросы', act: () => CV.mini.sql() });
    if (s.pet) L.push({ x: pet.x, y: pet.y - 4, r: 10, label: 'Погладить Байта', act: petCat });
    L.push({ x: W.secret.x, y: W.secret.y, r: 14, label: s.secret ? 'Пустой сундук' : 'Тайник!', act: openSecret });
    L.push({ x: W.fountain.x, y: W.fountain.y + 6, r: 22, label: CV.fullstackOpen() && !s.demoDone ? 'Demo Day!' : 'Фонтан', act: fountain });
    L.push({ x: W.board.x, y: W.board.y, r: 16, label: 'Читать', act: board });
    L.push({ x: W.chest.x, y: W.chest.y, r: 14, label: 'Сундук', act: shop });
    L.push({ x: W.terminal.x, y: W.terminal.y, r: 14, label: 'Код-сад', act: () => CV.codeGarden.open() });
    W.plots.forEach((p, i) => {
      const st = s.plots[i], pp = plotPos(i);
      L.push({ x: pp.x, y: pp.y, r: 9, plot: i, label: st.s >= 4 ? 'Собрать' : st.s < 0 ? 'Посадить' : 'Полить', act: () => plotAct(i) });
    });
    W.rocks.forEach(rk => { if (!rk.broken) L.push({ x: rk.x, y: rk.y - 3, r: 12, label: 'Разбить', act: () => breakRock(rk) }); });
    benchTargets(L, W.objects);
    if (!CV.frozen()) for (const hp of W.hoops) L.push({ x: hp.x + hp.dir * 34, y: hp.y, r: 26, label: 'Бросить мяч в кольцо', act: () => throwBall(hp) });
    return L;
  }
  // на любую лавочку можно присесть (зимние лавочки у городского катка — только зимой)
  function benchTargets(L, objs) {
    for (const o of objs) if (o.img === CV.spr.bench && !(o.winter && !CV.frozen()) && !(o.warm && CV.frozen()))
      L.push({ x: o.x + 15, y: o.y + 6, r: 16, label: 'Сесть на лавочку', act: () => sitOn(o) });
  }
  function findTarget() {
    if (pl.sit) { // на лавочке у катка можно переобуться: E — коньки, шаг — встать
      const st = pl.sit, s = CV.state;
      if (st.shoe) return { label: st.shoe.on ? 'Надеваю коньки…' : 'Переобуваюсь…', act: () => {} };
      if (s.onSkates) return { label: 'Снять коньки', act: () => startShoe(false) };
      if (nearRink(st.b)) return { label: 'Надеть коньки', act: () => startShoe(true) };
      return { label: 'Встать', act: () => standUp(0) };
    }
    const d = DIRV[pl.dir];
    const fx = pl.x + d[0] * 11, fy = pl.y - 3 + d[1] * 11;
    let best = null, bd = 1e9;
    for (const t of targets()) {
      const dist = Math.hypot(t.x - fx, t.y - fy);
      if (dist < t.r && dist < bd) { bd = dist; best = t; }
    }
    // в руке еда или находка — можно подарить (раз в день каждому)
    if (best && best.npc) { const gid = CV.friends.giftable(best.npc); if (gid) { const n = best.npc; return Object.assign({}, best, { label: 'Подарить: ' + CV.ITEMS[gid].name, act: () => CV.friends.gift(n, gid) }); } }
    return best;
  }
  function act() {
    if (CV.paused || tr || pl.act) return;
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
      ui.toast('Кристальный цветок! Продай его Сауле на ярмарке за 120 монет. ' + CV.reward({ stars: 40, xp: { frontend: 40 } }), P.pink);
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
        ui.result({ win: true, title: 'Фронтенд-проект вырос!', stats: [[String(s.harvested), 'компонентов'], [String(s.projects.frontend), 'проектов']], text: 'Три компонента — и интерфейс готов. Так и собирают сайты: из маленьких переиспользуемых кусочков.', reward: '+80 очков · +XP Frontend', onClose: () => afterProject('frontend') });
      } else ui.toast('Компонент собран! ' + r);
    } else if (p.s < 0) {
      // редкое семя сажаем, если оно выбрано в рюкзаке или обычных семян не осталось
      const rare = CV.count('rareseed') > 0 && (hasSel('rareseed') || CV.count('seed') <= 0);
      if (!rare && CV.count('seed') <= 0) { ui.toast('Семена закончились. Купи в сундуке у сада или спроси Мадину', '#c24470'); CV.sfx('bad'); return; }
      if (!CV.useEnergy(2)) return;
      const sid = rare ? 'rareseed' : 'seed';
      selectItem(sid);
      CV.takeItem(sid);
      p.s = 0; p.wet = false; p.k = rare ? 'rare' : undefined;
      faceTo(plotPos(i));
      animate('plant', { at: plotPos(i) });
      CV.sfx('plant'); burst(i, P.soilL);
      ui.toast(rare ? 'Кристальное семя посажено! Поливай — вырастет кристальный цветок' : 'Идея посажена. Теперь полей её лейкой', rare ? P.pink : undefined);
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
    if (Math.random() < 0.25) { CV.addItem('gem'); float('gem', '+1', P.tealL); ui.toast('Внутри кристалл! +' + coins + ' монет', P.teal); }
    else ui.toast('+' + coins + ' монет');
    CV.reward({ coins });
  }

  /* ---------- шахта ---------- */
  function fadeTo(fn) { if (!tr) tr = { t: 0, fn, done: false }; }
  function setFloor(f, at) {
    cave = CV.cave.level(f);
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
      if (!s.caveHint) { s.caveHint = true; setTimeout(() => ui.toast('Подойди к руде и нажми E. Продать добычу можно в обменнике у входа', '#b07a4a'), 400); }
      else ui.toast(CV.FLOORS[1].n, '#b07a4a');
      CV.save();
    });
  }
  function leaveCave() {
    cave = null;
    pl.x = W.cave.x; pl.y = W.cave.y + 12; pl.dir = 0; pl.moving = false;
    placePet();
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
      ui.toast('Здесь порода твёрже. Нужна ' + CV.PICKS[need].n.toLowerCase() + ': купи её в обменнике', '#c24470');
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
    ui.toast((lucky ? 'Удача! ' : '') + '+' + n + ' · ' + CV.ITEMS[o.k].name, col === '#3a3640' ? '#8a8378' : col);
    CV.reward({ xp: { backend: o.k === 'diamond' ? 10 : 2 } });
    if (cave.ores.every(x => x.gone)) setTimeout(() => ui.toast('На этом ярусе руда кончилась. Завтра нарастёт новая', '#b07a4a'), 900);
  }
  function savePos() {
    if (area) return AREA_BACK[area.id]();
    if (cave) return { x: W.cave.x, y: W.cave.y + 12, dir: 0 };
    if (home) return { x: W.buildings.home.door.x, y: W.buildings.home.door.y + 10, dir: 0 };
    return { x: pl.x, y: pl.y, dir: pl.dir };
  }
  function enterHome() {
    fadeTo(() => {
      home = true;
      pl.x = 88; pl.y = 108; pl.dir = 3; pl.moving = false; placePet();
      CV.sfx('click');
      const s = CV.state;
      if (!s.homeHint) { s.homeHint = true; setTimeout(() => ui.toast('Твой дом! Кровать — лечь спать (с 21:00), ноутбук — интернет и Код-сад, полка — твои значки', P.orange), 400); }
    });
  }
  function leaveHome() {
    fadeTo(() => {
      home = false;
      const d = W.buildings.home.door;
      pl.x = d.x; pl.y = d.y + 10; pl.dir = 0; pl.moving = false; placePet();
      CV.save();
    });
  }

  /* ---------- отдельные карты: город и остров ---------- */
  const AREA_BACK = { city: () => ({ x: 25 * T, y: 3 * T, dir: 0 }), island: () => ({ x: W.boat.x + 8, y: W.boat.y - 20, dir: 0 }) };
  function enterArea(id) {
    if (tr) return;
    fadeTo(() => {
      area = CV.areas.get(id);
      Object.assign(pl, area.spawn); pl.moving = false; placePet();
      CV.sfx('click');
      const s = CV.state; s.visited = s.visited || {};
      const first = !s.visited[id]; s.visited[id] = true;
      setTimeout(() => ui.toast(id === 'city' ? (first ? 'Добро пожаловать в Город! Загляни к акиму в ратушу, на рынок, в парк и на стадион' : 'Город') : (first ? 'Остров хакатона! Поговори с Камилой у сцены' : 'Остров хакатона'), id === 'city' ? '#9b5de5' : '#e0457b'), 350);
      CV.save();
    });
  }
  function leaveArea() {
    if (!area || tr) return;
    const back = AREA_BACK[area.id]();
    fadeTo(() => { area = null; Object.assign(pl, back); pl.moving = false; placePet(); CV.save(); });
  }

  function shop() {
    const s = CV.state;
    const m = ui.open('shop', `<h3 class="px">${CV.iconHTML('chest', 'sm')} Сундук сада</h3>
      <p>Здесь можно купить семена идей и продать находки.</p>
      <button class="btn orange px" data-b>Купить 3 семени · 15 ${CV.iconHTML('coin', 'xs')}</button>
      <button class="btn px" data-g>Продать кристаллы (${CV.count('gem')}) · 25 ${CV.iconHTML('coin', 'xs')}</button>
      <button class="btn ghost px" data-x>Закрыть</button>`);
    m.el.querySelector('[data-b]').onclick = () => {
      if (s.coins < 15) { ui.toast('Не хватает монет. Реши задачу в любой зоне!', '#c24470'); CV.sfx('bad'); return; }
      s.coins -= 15; CV.addItem('seed', 3); CV.sfx('coin'); ui.toast('+3 семени идеи'); CV.save(); ui.close(m); shop();
    };
    m.el.querySelector('[data-g]').onclick = () => {
      const n = CV.count('gem'); if (!n) { ui.toast('Кристаллов нет. Разбивай камни киркой'); return; }
      CV.takeItem('gem', n); s.coins += n * 25; CV.sfx('coin'); CV.hud.update(); CV.save(); ui.close(m); shop();
    };
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  function board() { return CV.life.board(); }
  function fountain() {
    const s = CV.state;
    if (s.demoDone) { ui.toast('Demo Day уже пройден! Можно дальше прокачивать навыки', P.yellowD); return; }
    if (!CV.fullstackOpen()) {
      const miss = [];
      if (!s.projects.cs50) miss.push('CS50'); if (!s.projects.frontend) miss.push('Frontend');
      if (!s.projects.backend) miss.push('Backend'); if (!s.projects.mobile) miss.push('Mobile');
      ui.toast('Demo Day откроется после проектов в зонах: ' + miss.join(', '), P.yellowD);
      return;
    }
    ui.dialog({ who: 'aidar', name: 'Ментор Айдар', tag: 'fullstack', bg: '#fbe3a0',
      text: 'Вот и Demo Day! Все менторы собрались у фонтана. Покажешь, что вырастил в долине? Жюри задаст пару вопросов.',
      options: [{ t: 'Показать проекты!', fn: () => CV.mini.demo() }, { t: 'Ещё не готов' }] });
  }

  function talk(n) {
    const s = CV.state;
    n.dir = Math.abs(pl.x - n.x) > Math.abs(pl.y - n.y) ? (pl.x < n.x ? 1 : 2) : (pl.y < n.y ? 3 : 0);
    const D = (text, options) => ui.dialog({ who: n.id, name: n.name, tag: n.tag, bg: n.bg, text, options });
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
        return D('Добро пожаловать в долину! Каждый проект здесь начинается с идеи. Хочешь проверить, как ты думаешь алгоритмами?', [
          { t: 'Давай задачу!', fn: () => CV.mini.sort() },
          { t: 'Сначала осмотрюсь', fn: () => D('Конечно! Держи конспект CS50 — он в рюкзаке. Загляни в сад, шахту и мастерскую: там ждут другие менторы. Когда соберёшь проект в каждой зоне, приходи к фонтану на Demo Day.', [{ t: 'Договорились' }]) },
        ]);
      }
      if (CV.fullstackOpen() && !s.demoDone) return D('Ты собрал проект в каждой зоне! Иди к фонтану на площади — начинается Demo Day.', [{ t: 'Иду!' }]);
      return D(s.projects.cs50 ? 'Ещё одна полка ждёт! С каждым разом книг больше, а очков — тоже.' : 'Книги в библиотеке перепутались. Расставишь их пузырьковой сортировкой?', [
        { t: 'Давай задачу!', fn: () => CV.mini.sort() }, { t: 'Позже' }]);
    }
    if (n.id === 'madina') {
      let extra = '';
      if (CV.count('seed') === 0) { CV.addItem('seed', 3); extra = ' Держи ещё три семени!'; }
      if (!s.codeLevel) return D('Сад — это фронтенд: из семени идеи вырастает интерфейс. Посади семя и поливай: каждый полив — вопрос по HTML, CSS или JS. А ещё рядом стоит пульт Код-сада: напиши на JavaScript функцию полива, и сад будет расти сам, пока ты спишь!' + extra, [
        { t: 'Открыть Код-сад', fn: () => CV.codeGarden.open() }, { t: 'Вёрстка по макету', fn: () => CV.mini.layout() }, { t: 'Понятно!' }]);
      return D('Твой код уже ухаживает за садом по ночам. Хочешь улучшить программу или пройти следующий уровень?' + extra, [
        { t: 'Открыть Код-сад', fn: () => CV.codeGarden.open() }, { t: 'Вёрстка по макету', fn: () => CV.mini.layout() }, { t: 'Позже' }]);
    }
    if (n.id === 'erlan') {
      return D(s.projects.backend ? 'Сервер работает, но нагрузка растёт. Подежуришь ещё смену?' : 'В шахте гудят сервера, но сегодня что-то сломалось: запросы падают с ошибками. Поможешь починить? Ответь правильно хотя бы на 4 запроса из 6.', [
        { t: 'Чиню!', fn: () => CV.mini.server() }, { t: 'Позже' }]);
    }
    if (n.id === 'daniyar') {
      return D(CV.bonus().qa ? 'Новая сборка — новые баги. Проверишь ещё партию функций?' : 'Я тестировщик. Программисты прислали функции, а тесты падают. Найди строку с ошибкой — сравни, что ждали и что получили.', [
        { t: 'Ищу баги!', fn: () => CV.mini.bug() }, { t: 'Регулярка-ловушка', fn: () => CV.mini.regex() }, { t: 'Позже' }]);
    }
    if (n.id === 'aigerim') {
      return D(CV.bonus().sql ? 'Руководству нужны свежие цифры. Соберёшь ещё пару запросов?' : 'В офисе аналитики все ответы лежат в таблице students. Собери SQL-запрос из частей: SELECT, WHERE, ORDER BY и LIMIT — и достань нужные данные.', [
        { t: 'Пишу запрос!', fn: () => CV.mini.sql() }, { t: 'Найди выброс', fn: () => CV.mini.outlier() }, { t: 'Позже' }]);
    }
    if (n.id === 'timur') return CV.git.talk();
    if (n.id === 'asel') {
      return D(s.projects.mobile ? 'Дизайнер прислал новый макет. Соберёшь ещё один экран?' : 'В мастерской собираем мобильные приложения. Расставь компоненты экрана в правильном порядке — и приложение готово к релизу.', [
        { t: 'Собираю!', fn: () => CV.mini.app() }, { t: 'Позже' }]);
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
      ui.toast('Байт мурлычет. +10 энергии', P.orange);
      CV.hud.update(); CV.save();
    } else ui.toast('Мррр… Байт уже сегодня тебя подбодрил', P.orange);
  }
  function placePet() { pet.x = pl.x - 16; pet.y = pl.y + 2; pet.moving = false; }

  function openSecret() {
    const s = CV.state;
    if (s.secret) { ui.toast('Сундук пуст. Ты уже нашёл здесь клад'); return; }
    s.secret = true;
    CV.addItem('gem', 3);
    animate('lift', { item: 'gem' });
    CV.sfx('win');
    for (let i = 0; i < 24; i++) particles.push({ x: W.secret.x, y: W.secret.y - 8, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 50, l: 0.9, c: i % 2 ? P.yellow : P.tealL });
    const r = CV.reward({ stars: 100, coins: 50 });
    ui.result({ win: true, title: 'Тайник в лесу!', stats: [['3', 'кристалла'], ['50', 'монет']], text: 'Кристаллы можно продать в сундуке у сада. Исследуй долину дальше — она стала больше.', reward: r });
  }

  /* ---------- карта мира ---------- */
  function showMap() {
    if (mode !== 'game') return;
    if (area) return showAreaMap();
    const s = CV.state, k = 4;
    const m = ui.open('worldmap', `<h3 class="px">Карта долины</h3><canvas class="map-cv" width="${CV.MW * k}" height="${CV.MH * k}"></canvas>
      <div class="map-legend"></div><button class="btn px" data-x>Закрыть · M</button>`, { onKey: e => { if (e.code === 'KeyM') { ui.close(m); return true; } } });
    const c = m.el.querySelector('canvas'), x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.drawImage(W.groundCanvas, 0, 0, c.width, c.height);
    for (const o of W.objects) if (o.kind === 'tree') { x.fillStyle = 'rgba(45,117,54,.85)'; x.fillRect(Math.round((o.x + 11) / T * k), Math.round((o.y + 20) / T * k), 3, 3); }
    const zones = [
      ['library', 'CS50', P.purple], ['mine', 'Backend', P.teal], ['workshop', 'Mobile', P.pink],
      ['qalab', 'QA', '#6aa83a'], ['office', 'SQL', P.blue], ['bakery', 'Пекарня', '#b5653a'], ['home', 'Дом', P.orange],
    ];
    for (const [key, , col] of zones) {
      const b = W.buildings[key];
      x.fillStyle = P.ol; x.fillRect(b.x / T * k + 1, b.y / T * k + 9, 22, 14);
      x.fillStyle = col; x.fillRect(b.x / T * k + 2, b.y / T * k + 10, 20, 12);
    }
    x.strokeStyle = P.orange; x.lineWidth = 2; x.strokeRect(6 * k, 20 * k, 10 * k, 7 * k);
    const dot = (px, py, col, r) => { x.fillStyle = P.ol; x.fillRect(px / T * k - r - 1, py / T * k - r - 1, r * 2 + 2, r * 2 + 2); x.fillStyle = col; x.fillRect(px / T * k - r, py / T * k - r, r * 2, r * 2); };
    if (!s.secret && CV.bonus().qa + CV.bonus().sql > 0) dot(W.secret.x, W.secret.y, '#ffffff', 2);
    for (const n of NPCS) if (!s.talked[n.id] && !n.inside) dot(n.x, n.y - 8, P.yellow, 2);
    dot(W.cave.x, W.cave.y - 16, '#b07a4a', 4); dot(W.kiosk.x, W.kiosk.y - 10, P.yellowD, 3);
    for (const h of Object.values(W.huts)) { x.fillStyle = P.ol; x.fillRect(h.x / T * k + 1, h.y / T * k + 6, 14, 11); x.fillStyle = CV.HUTS[h.id].roof; x.fillRect(h.x / T * k + 2, h.y / T * k + 7, 12, 9); }
    for (const v of CV.village.list) if (!v.inside) dot(v.x, v.y - 6, CV.PALS[v.id].shirt, 2);
    let blink = true;
    const me = savePos();
    const drawMe = () => { if (!m.wrap.isConnected) return; dot(me.x, me.y - 6, blink ? '#ff3b3b' : '#ffffff', 3); blink = !blink; };
    drawMe(); const iv = setInterval(drawMe, 400);
    m.cleanup = () => clearInterval(iv);
    m.el.querySelector('.map-legend').innerHTML = zones.map(([key, n, col]) => `<span><i style="background:${col}"></i>${CV.esc(W.buildings[key].label)}</span>`).join('')
      + `<span><i style="background:${P.orange}"></i>Сад · Frontend</span><span><i style="background:#b07a4a"></i>Шахта · руда</span><span><i style="background:${P.yellowD}"></i>Обменник</span><span><i style="background:#5f8ad6"></i>Домики и жители улицы</span><span><i style="background:${P.yellow}"></i>Ментор, с которым ты ещё не говорил</span><span><i style="background:#ff3b3b"></i>Ты здесь</span>`
      + (!s.secret && CV.bonus().qa + CV.bonus().sql > 0 ? `<span><i style="background:#fff"></i>Что-то спрятано в лесу…</span>` : '');
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  function showAreaMap() {
    const A = area, k = 6;
    const m = ui.open('worldmap', `<h3 class="px">${CV.esc(A.name)}</h3><canvas class="map-cv" width="${A.MW * k}" height="${A.MH * k}"></canvas>
      <p class="hint">${A.id === 'city' ? 'Дорога в долину — на юге, по проспекту вниз. Рынок — на Жилой улице, парк с прудом — на юго-востоке, стадион — на северо-востоке.' : 'Лодка до Git-причала ждёт на южном мостике.'}</p><button class="btn px" data-x>Закрыть · M</button>`, { onKey: e => { if (e.code === 'KeyM') { ui.close(m); return true; } } });
    const c = m.el.querySelector('canvas'), x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.drawImage(A.groundCanvas, 0, 0, c.width, c.height);
    for (const o of [...A.objects].sort((a, b) => a.sy - b.sy)) x.drawImage(o.img, o.x / T * k, o.y / T * k, o.img.width / T * k, o.img.height / T * k);
    const dot = (px, py, col, r) => { x.fillStyle = P.ol; x.fillRect(px / T * k - r - 1, py / T * k - r - 1, r * 2 + 2, r * 2 + 2); x.fillStyle = col; x.fillRect(px / T * k - r, py / T * k - r, r * 2, r * 2); };
    for (const n of A.npcs) if (!n.inside) dot(n.x, n.y - 8, CV.PALS[n.id].shirt, 3);
    if (A.walkers) for (const w of A.walkers) if (!w.inside) dot(w.x, w.y - 8, CV.PALS[w.id].shirt, 2);
    let blink = true;
    const drawMe = () => { if (!m.wrap.isConnected) return; dot(pl.x, pl.y - 6, blink ? '#ff3b3b' : '#ffffff', 4); blink = !blink; };
    drawMe(); const iv = setInterval(drawMe, 400);
    m.cleanup = () => clearInterval(iv);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  function afterProject(zone) {
    if (!CV.state.pet) {
      CV.state.pet = true; placePet();
      setTimeout(() => ui.toast('К тебе прибился котик Байт! Погладь его: подойди и нажми E', P.orange), 1500);
    }
    CV.hud.update();
    CV.save();
    if (CV.fullstackOpen() && !CV.state.demoDone && !CV.state.fsAnnounced) {
      CV.state.fsAnnounced = true;
      setTimeout(() => ui.toast('Fullstack открыт! Иди к фонтану на площади — Demo Day', P.yellowD), 300);
    } else ui.toast('Проект в зоне ' + CV.DIRS[zone].name + ' готов!', CV.DIRS[zone].color);
  }

  function burst(i, col) {
    const p = plotPos(i);
    for (let k = 0; k < 14; k++) particles.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, l: 0.7, c: k % 3 ? col : '#fff' });
  }

  // герой дома, у кровати: так начинается каждый день и каждый заход в игру
  function putHome() {
    cave = null; area = null; tr = null; home = true;
    pl.sit = null; pl.shot = null; pl.act = null; pl.vx = pl.vy = 0;
    pl.x = 50; pl.y = 92; pl.dir = 0; pl.moving = false; pl.anim = 0;
    placePet();
  }
  // спать можно только вечером: с 21:00. В 22:00 пора домой, а в 2:00 ночи герой засыпает прямо там, где стоит
  const SLEEP_FROM = 21 * 60, FAINT_AT = 26 * 60; // минуты после полуночи идут дальше: 24:00 = 0:00, 26:00 = 2:00
  const canSleep = () => CV.state.minutes >= SLEEP_FROM;
  function tooEarly() {
    const m = CV.state.minutes, hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(Math.floor(m % 60 / 10) * 10).padStart(2, '0');
    ui.toast(`Ещё рано спать: сейчас ${hh}:${mm}. Лечь можно с 21:00. Вернись домой до 2:00 ночи, иначе уснёшь где придётся`, '#5a6ad0');
    CV.sfx('bad');
  }
  // уложить спать из любого места: герой сначала идёт домой (короткая пауза), потом спит у себя
  function goSleep() {
    if (sleeping) return;
    if (!canSleep()) { ui.closeAll(); return tooEarly(); }
    ui.closeAll(); CV.paused = true; sleeping = true;
    const scr = $('#sleep');
    scr.querySelector('b').textContent = home ? 'Ложишься в кровать…' : 'Идёшь домой спать…';
    scr.classList.remove('hidden');
    requestAnimationFrame(() => scr.classList.add('on'));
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
    const scr = $('#sleep');
    scr.querySelector('b').textContent = forced ? 'Глаза слипаются… ты уснул прямо там, где стоял' : 'Спокойной ночи…';
    const late = s.minutes >= 24 * 60; // лёг после полуночи — выспался хуже
    scr.classList.remove('hidden');
    requestAnimationFrame(() => scr.classList.add('on'));
    setTimeout(() => {
      putHome(); // где бы ни уснул — просыпаешься дома
      s.day++; s.minutes = 7 * 60; s.energy = forced ? 50 : late ? 80 : 100;
      setTimeout(() => {
        if (forced) ui.toast('Ты уснул не дома, и соседи довели тебя до кровати. Не выспался: энергия 50', '#c24470');
        else if (late) ui.toast('Лёг после полуночи — не выспался: энергия 80. Ложись до 0:00', '#5a6ad0');
      }, 4200);
      if (s.onSkates && !CV.frozen()) s.onSkates = false; // зима кончилась — коньки на полку
      if ((s.day - 1) % 7 === 0) { const se = CV.season(); setTimeout(() => ui.toast(se.msg, se.c), 2600); }
      s.plots.forEach(p => { p.wet = false; });
      CV.life.morning();
      CV.fest.announce();
      CV.daily.announce();
      CV.furniture.morning();
      CV.village.reset();
      CV.save(); CV.hud.update();
      scr.querySelector('b').textContent = 'День ' + s.day;
      CV.codeGarden.night().then(r => {
        if (!r) return;
        CV.save(); CV.hud.update();
        setTimeout(() => {
          if (r.error) { ui.toast('Код-сад ночью упал с ошибкой: ' + r.error.slice(0, 80), '#c24470'); return; }
          const parts = [];
          if (r.grown) parts.push('подросло ' + r.grown);
          if (r.planted) parts.push('посажено ' + r.planted);
          if (r.harvested) parts.push('собрано ' + r.harvested);
          if (r.crystals) parts.push('кристальных цветов: ' + r.crystals);
          ui.toast(parts.length ? 'Твой код ночью: ' + parts.join(', ') : 'Твой код ночью отдыхал: в саду нечего было делать', '#ef8a3a');
          if (r.projects) setTimeout(() => afterProject('frontend'), 1200);
        }, 1600);
      });
    }, 1300);
    setTimeout(() => {
      scr.classList.remove('on');
      setTimeout(() => { scr.classList.add('hidden'); CV.paused = !!ui.top(); sleeping = false; }, 600);
      if (!s.wakeHint) { s.wakeHint = 1; setTimeout(() => ui.toast('Доброе утро! Ты дома. Выход — дверь внизу', P.orange), 700); }
    }, 2600);
  }

  /* ---------- режимы ---------- */
  function startGame(state) {
    CV.state = state;
    cave = null; tr = null; home = false; area = null;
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
    if (!state.talked.aidar) setTimeout(() => ui.toast('Ты у себя дома. Выйди через дверь внизу и найди ментора Айдара у библиотеки с фиолетовой крышей', P.purple), 600);
    else {
      setTimeout(() => ui.toast('Ты дома. Выход — дверь внизу', P.orange), 600);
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
  const people = () => NPCS.concat(CV.village.list, ...['city', 'island'].map(id => { const A = CV.areas.get(id); return A.npcs.concat(A.walkers || []); }));
  CV.game = { get mode() { return mode; }, get onIce() { return onIce(); }, people, sleep, goSleep, canSleep, toMenu, afterProject, burst, sparkle, updateTouch, startGame, showMap, player: pl, pet, get menuPlayer() { return mp; }, get sky() { return sk; }, shake: onShake, get cave() { return cave; }, get home() { return home; }, get area() { return area; }, enterArea, leaveArea, rinkBodies, get view() { return { x: cam.x, y: cam.y, w: VW, h: VH }; }, animate, busy, float, cheer, enterCave, goDown, goUp, enterHome, leaveHome };

  /* ---------- шаги и действия героя ---------- */
  // зимой ребята катаются на «Медеу» днём и вечером при прожекторах, в другие сезоны играют там в стритбол (просто для красоты: не мешают и не разговаривают)
  const SKATERS = [
    { id: 'skater1', ph: 0, sp: 0.55, r: 0.62, pal: { hair: '#2a1a10', hairL: '#44301f', hairD: '#140c06', shirt: '#d9483b', shirtD: '#a8352b', shirtL: '#f07060', pants: '#3a3f5a', boots: '#f4f4f4', skates: true, long: true, hat: 'beanie', hatC: '#ffffff', hatL: '#ffffff', hatD: '#d0d8e0' } },
    { id: 'skater2', ph: 3.1, sp: -0.42, r: 0.55, pal: { hair: '#3a2416', hairL: '#583a24', hairD: '#1e120a', shirt: '#2f6fd6', shirtD: '#2353a8', shirtL: '#5a90ea', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#f2c94c', hatL: '#ffe57a', hatD: '#c99a1a' } },
    { id: 'skater3', ph: 3.3, sp: 0.62, r: 1, pal: { hair: '#1a1410', hairL: '#2e241c', hairD: '#0c0806', shirt: '#4caf50', shirtD: '#3a8a3e', shirtL: '#72c776', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#d9483b', hatL: '#f07060', hatD: '#a8352b' } },
  ];
  // середина дорожки «Медеу» — между двумя красными линиями
  const RINK = { x: W.medeu.x + W.medeu.w / 2, y: W.medeu.y + W.medeu.h / 2 + 2, rx: W.medeu.w / 2 - 17, ry: W.medeu.h / 2 - 16 };
  // на городском катке свои ребята
  const CITY_SKATERS = [
    { id: 'skater4', ph: 1.2, sp: 0.5, r: 0.9, pal: { hair: '#5a3a22', hairL: '#74502e', hairD: '#3e2614', shirt: '#e8628f', shirtD: '#c94473', shirtL: '#f28fb0', pants: '#3a3f5a', boots: '#f4f4f4', skates: true, long: true, hat: 'beanie', hatC: '#ffffff', hatL: '#ffffff', hatD: '#d0d8e0' } },
    { id: 'skater5', ph: 4.0, sp: -0.6, r: 0.6, pal: { hair: '#1a1410', hairL: '#2e241c', hairD: '#0c0806', shirt: '#f08a3a', shirtD: '#c96a1e', shirtL: '#ffb070', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#2f6fd6', hatL: '#5a90ea', hatD: '#2353a8' } },
    { id: 'skater6', ph: 2.2, sp: 0.38, r: 1, pal: { hair: '#8a8a8a', hairL: '#b0b0b0', hairD: '#5a5a5a', shirt: '#7a5ac8', shirtD: '#5a3ea0', shirtL: '#9a7ae0', pants: '#33334f', boots: '#f4f4f4', skates: true, beard: '#9a9a9a', hat: 'beanie', hatC: '#4caf50', hatL: '#72c776', hatD: '#3a8a3e' } },
  ];
  const ovalOf = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 2, rx: r.w / 2 - 17, ry: r.h / 2 - 16 });
  // катающиеся едут по кругу; герой для них препятствие: объезжают сбоку, а если некуда — тормозят
  const skatersOn = () => { const m = CV.state.minutes / 60; return CV.frozen() && m >= 10 && m <= 21 && !CV.life.rain(); };
  const skPos = (k, R, t, off) => ({ x: R.x + Math.cos(t) * R.rx * (k.r + off), y: R.y + Math.sin(t) * R.ry * (k.r + off) });
  /* ребята не появляются из воздуха: приходят по дороге из-за края экрана через вход, вечером уходят тем же путём.
     Если вход и каток не видны — просто оказываются на месте (или исчезают) */
  const crewSeen = (x, y) => x > cam.x - 14 && x < cam.x + VW + 14 && y > cam.y - 30 && y < cam.y + VH + 12;
  function crewSpawn(R0) { // точка на дороге за краем экрана
    if (!crewSeen(R0.x, R0.y)) return { x: R0.x, y: R0.y };
    const mw = area ? area.w : CV.MW * T, L = cam.x - 16, Rr = cam.x + VW + 16;
    const x = (L > 8 && (R0.x - L < Rr - R0.x || Rr > mw - 8)) ? L : Rr;
    return { x: Math.max(8, Math.min(mw - 8, x)), y: R0.y };
  }
  function crewWalk(k, dt, sp) { // шаг к следующей точке пути; герой на пути — ждёт
    const p = k.path[0];
    if (!p) return true;
    const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { k.path.shift(); k.moving = false; return !k.path.length; }
    const st = Math.min(d, sp * dt), nx = k.x + dx / d * st, ny = k.y + dy / d * st;
    k.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
    let mx = nx, my = ny;
    if (CV.bodyBlocks(k.x, k.y, nx, ny, pl)) { // обходит героя сбоку
      const side = [1, -1].map(g => [k.x - dy / d * st * g, k.y + dx / d * st * g]).find(([sx, sy]) => !CV.bodyBlocks(k.x, k.y, sx, sy, pl));
      if (!side) { k.moving = false; return false; }
      [mx, my] = side;
    }
    k.x = mx; k.y = my; k.moving = true; k.anim = (k.anim || 0) + dt * 7;
    return false;
  }
  function crewLeave(k) { // ушёл за край экрана — пропал; ещё виден — идёт дальше по дороге
    if (!crewSeen(k.x, k.y)) return true;
    const mw = area ? area.w : CV.MW * T;
    if (k.x <= 10 || k.x >= mw - 10) return true;
    k.path = [{ x: k.x + (k.x < cam.x + VW / 2 ? -120 : 120), y: k.y }];
    return false;
  }
  // вход на каток: точка на дороге и точка сразу за бортиком
  const crewGate = () => area ? { R0: { x: 286, y: 22 * T }, G: { x: 286, y: area.skate.y + area.skate.h - 12 } }
    : { R0: { x: 56.5 * T, y: 16.6 * T }, G: { x: 56.5 * T, y: W.medeu.y + 14 } };
  function skaters(list, R) {
    list = list || SKATERS; R = R || RINK;
    const out = [];
    for (const k of list) {
      if (!CV.chars[k.id]) CV.chars[k.id] = CV.makeCharacter(k.pal);
      if (k.t === undefined) { k.t = k.ph; k.off = 0; k.mode = 'away'; }
      if (k.mode === 'away') continue;
      if (k.mode !== 'on') { // идёт по земле — в ботинках, коньки в руках
        const wid = k.id + '_walk';
        if (!CV.chars[wid]) CV.chars[wid] = CV.makeCharacter(Object.assign({}, k.pal, { skates: false, boots: '#3a2a20' }));
        out.push({ id: wid, x: k.x, y: k.y, dir: k.dir || 0, anim: k.anim || 0, moving: !!k.moving });
        continue;
      }
      const t = k.t, { x, y } = skPos(k, R, t, k.off);
      const vx = -Math.sin(t) * k.sp, vy = Math.cos(t) * k.sp, anim = k.stop ? 0 : Math.floor(time * 1.5 + k.ph) % 2 ? 0.5 : 0;
      out.push({ id: k.id, x, y, dir: Math.abs(vx) > Math.abs(vy) * 0.8 ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0), anim, moving: anim > 0 });
    }
    return out;
  }
  function tickSkaters(dt) {
    if (cave || home || (area && !area.skate)) return;
    const list = area ? CITY_SKATERS : SKATERS, R = area ? (area.skateOval || (area.skateOval = ovalOf(area.skate))) : RINK;
    const want = skatersOn(), gate = crewGate();
    list.forEach((k, i) => {
      if (k.t === undefined) { k.t = k.ph; k.off = 0; k.mode = 'away'; }
      if (want && k.mode === 'away') { // пора кататься: идут с дороги
        const tg = skPos(k, R, k.t, k.off);
        if (!crewSeen(gate.G.x, gate.G.y) && !crewSeen(tg.x, tg.y) && !crewSeen(gate.R0.x, gate.R0.y)) k.mode = 'on';
        else { const sp = crewSpawn(gate.R0); Object.assign(k, { mode: 'in', x: sp.x, y: sp.y, path: [gate.R0, gate.G, tg], wait: i * 1.6, dir: 0, anim: 0, moving: false }); }
      } else if (!want && (k.mode === 'on' || k.mode === 'in')) { // вечер: уходят домой
        if (k.mode === 'on') { const p = skPos(k, R, k.t, k.off); k.x = p.x; k.y = p.y; k.dir = 3; k.anim = 0; k.moving = false; }
        Object.assign(k, { mode: 'out', path: [gate.G, gate.R0, crewSpawn(gate.R0)], wait: i * 0.8 });
      }
      if (k.mode === 'in' || k.mode === 'out') {
        if (k.wait > 0) { k.wait -= dt; return; }
        if (crewWalk(k, dt, 40)) { if (k.mode === 'in') k.mode = 'on'; else if (crewLeave(k)) k.mode = 'away'; }
        return;
      }
      if (k.mode !== 'on') return;
      const cur = skPos(k, R, k.t, k.off), nt = k.t + k.sp * 0.5 * dt;
      const ok = off => k.r + off > 0.4 && k.r + off < 1.08 && (() => { const n = skPos(k, R, nt, off); return !CV.bodyBlocks(cur.x, cur.y, n.x, n.y, pl); })();
      const back = k.off * Math.max(0, 1 - dt * 0.6), side = 1.4 * dt * (k.r > 0.75 ? -1 : 1);
      const off = [back, k.off, k.off + side, k.off - side].find(ok);
      if (off === undefined) { k.stop = true; return; } // упёрся в героя — ждёт
      k.stop = false; k.t = nt; k.off = off;
    });
  }
  // тела катающихся и ребят на площадке: сквозь них не пройти
  function rinkBodies() {
    if (cave || home) return [];
    if (area) return area.skate ? skaters(CITY_SKATERS, area.skateOval || (area.skateOval = ovalOf(area.skate))) : [];
    return skaters().concat(court.kids ? court.kids.filter(k => k.mode !== 'away') : []);
  }
  function onIce() {
    if (cave || home) return false;
    const tx = Math.floor(pl.x / T), ty = Math.floor((pl.y - 2) / T);
    return area ? !!(area.isIce && area.isIce(tx, ty)) : W.isIce(tx, ty);
  }
  function shavings() { // ледяная крошка из-под коньков
    for (let i = 0; i < 3; i++) particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y, vx: (Math.random() - 0.5) * 22 - (pl.vx || 0) * 0.15, vy: -8 - Math.random() * 8, l: 0.3, c: i ? '#ffffff' : '#cfe8f7' });
  }
  // покатался на катке — раз в день +10 энергии
  let skateD = 0;
  function skated(d) {
    const s = CV.state;
    if (s.skateDay === s.day) return;
    skateD += d;
    if (skateD < 350) return;
    skateD = 0; s.skateDay = s.day; s.skates = (s.skates || 0) + 1;
    s.energy = Math.min(100, s.energy + 10);
    ui.toast('Покатался на катке! +10 энергии', '#5ac8ff'); CV.sfx('ok');
    CV.hud.update(); CV.save();
  }
  /* ---------- лавочки: можно посидеть и отдохнуть ---------- */
  function sitOn(b) {
    pl.sit = { b, area, t: 0, back: { x: pl.x, y: pl.y } };
    pl.x = b.x + (pl.x < b.x + 15 ? 9 : 21); pl.y = b.sy + 1; // левое или правое место — какое ближе
    pl.dir = 0; pl.vx = pl.vy = 0; pl.moving = false; pl.anim = 0;
    CV.sfx('click');
    if (!CV.state.sitHint) { CV.state.sitHint = 1; ui.toast('Присел на лавочку: энергия понемногу восстанавливается. Встать — E или шаг в сторону', '#8a5634'); }
  }
  function standUp(dir) {
    const st = pl.sit, b = st.b; pl.sit = null;
    const free = (x, y) => !(area ? area.blocked(x - 5, y - 4, x + 5, y + 1) : W.blocked(x - 5, y - 4, x + 5, y + 1));
    const opts = [[pl.x, b.sy + 7], [b.x - 7, b.sy + 2], [b.x + 37, b.sy + 2], [pl.x, b.y + 1]];
    if (dir === 3) opts.unshift(opts.pop()); // шагнул вверх — встаёшь за лавочкой
    const p = opts.find(([x, y]) => free(x, y)) || [st.back.x, st.back.y];
    pl.x = p[0]; pl.y = p[1]; pl.dir = dir;
  }
  // катки, открытые сейчас на этой карте (только зимой): без коньков на лёд не пускают
  function rinks() {
    if (!CV.frozen() || cave || home) return [];
    return area ? [area.rink, area.skate].filter(Boolean) : [W.medeu];
  }
  const rinkAt = (x, y) => rinks().some(r => CV.rink.inside(r, x, y));
  function nearRink(b) {
    const cx = b.x + 15, cy = b.sy - 6;
    const M = 64; // лавочки вокруг катка, в том числе у дороги над «Медеу»
    return rinks().some(r => cx > r.x - M && cx < r.x + r.w + M && cy > r.y - M && cy < r.y + r.h + M);
  }
  const SHOE_T = 10; // переобуться — 10 секунд
  function startShoe(on) {
    pl.sit.shoe = { on, t: 0 }; CV.sfx('click');
    ui.toast(on ? 'Шнуруешь коньки… (10 секунд)' : 'Снимаешь коньки… (10 секунд)', '#5ac8ff');
  }
  function tickSit(dt, moved) {
    const st = pl.sit;
    if (st.area !== area || cave || home || tr) { pl.sit = null; return; }
    if (moved >= 0) { if (st.shoe) ui.toast('Переобуться не успел', '#c24470'); return standUp(moved); }
    if (st.shoe) {
      st.shoe.t += dt;
      if (Math.floor(st.shoe.t * 3) !== Math.floor((st.shoe.t - dt) * 3)) CV.sfx('click'); // шнурки
      if (st.shoe.t >= SHOE_T) {
        const s = CV.state; s.onSkates = st.shoe.on; st.shoe = null; CV.save(); CV.sfx('ok');
        ui.toast(s.onSkates ? 'Коньки надеты! Можно выходить на лёд' : 'Снова в ботинках', '#5ac8ff');
      }
    }
    st.t += dt;
    if (st.t >= 4) { // отдых: +1 энергии каждые 4 секунды, пока энергии меньше 60
      st.t = 0; const s = CV.state;
      if (s.energy < 60) { s.energy++; CV.hud.update(); float('bolt', '+1'); }
    }
  }

  /* ---------- «Медеу» вне зимы: стритбол ---------- */
  // те же ребята, только без зимних шапок и в кроссовках; у одного кепка
  const BALLERS = SKATERS.map((k, i) => ({ id: 'baller' + (i + 1), pal: Object.assign({}, k.pal, i === 1 ? { hat: 'cap', hatC: '#2f6fd6', hatL: '#5a90ea', hatD: '#2353a8', skates: false } : { hat: undefined, skates: false }) }));
  const court = { kids: null, ball: { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0 }, holder: 0, hoop: 0, phase: 'loose', t: 0 };
  const courtOn = () => { const m = CV.state.minutes / 60; return !CV.frozen() && m >= 10 && m <= 21 && !CV.life.rain(); };
  function courtTick(dt) {
    const r = W.medeu, C = court, b = C.ball, H = W.hoops, cx = r.x + r.w / 2, on = courtOn();
    if (area || cave || home) { if (!on) C.kids = null; return; } // пока героя нет в долине, вечером ребята просто расходятся
    const gate = crewGate();
    if (on && !C.kids) { // пришли поиграть: с дороги через северный вход (или уже на месте, если никто не видит)
      const unseen = !crewSeen(gate.G.x, gate.G.y) && !crewSeen(gate.R0.x, gate.R0.y) && !crewSeen(cx, r.y + r.h / 2);
      C.kids = BALLERS.map((k, i) => {
        if (!CV.chars[k.id]) CV.chars[k.id] = CV.makeCharacter(k.pal);
        const tg = { x: r.x + 52 + i * 36, y: r.y + 44 + (i % 2) * 40 }, sp = crewSpawn(gate.R0);
        return unseen ? { id: k.id, x: tg.x, y: tg.y, dir: 0, anim: 0, moving: false, mode: 'play' }
          : { id: k.id, x: sp.x, y: sp.y, dir: 0, anim: 0, moving: false, mode: 'in', path: [gate.R0, gate.G, tg], wait: i * 1.4 };
      });
      b.x = cx; b.y = r.y + r.h / 2 + 10; b.vx = b.vy = b.h = b.vh = 0; C.phase = 'loose'; C.t = 0;
    }
    if (!C.kids) return;
    const walkers = C.kids.filter(k => k.mode === 'in' || k.mode === 'out');
    if (!on) for (const k of C.kids) if (k.mode === 'play' || k.mode === 'in') { k.mode = 'out'; k.path = [gate.G, gate.R0, crewSpawn(gate.R0)]; k.wait = C.kids.indexOf(k) * 0.8; walkers.push(k); }
    for (const k of new Set(walkers)) {
      if (k.wait > 0) { k.wait -= dt; continue; }
      if (crewWalk(k, dt, 40)) { if (k.mode === 'in') k.mode = 'play'; else if (crewLeave(k)) k.mode = 'away'; }
    }
    if (!on) { if (C.kids.every(k => k.mode === 'away')) C.kids = null; return; }
    if (C.kids.some(k => k.mode !== 'play')) return; // играть начинают, когда все в сборе
    const go = (k, tx, ty, sp) => {
      tx = Math.max(r.x + 8, Math.min(r.x + r.w - 8, tx)); ty = Math.max(r.y + 10, Math.min(r.y + r.h - 6, ty));
      const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d < 2) { k.moving = false; return true; }
      const st = Math.min(d, sp * dt);
      if (CV.bodyBlocks(k.x, k.y, k.x + dx / d * Math.max(st, 2), k.y + dy / d * Math.max(st, 2), pl)) { k.moving = false; k.bt = (k.bt || 0) + dt; k.dir = Math.abs(pl.x - k.x) > Math.abs(pl.y - k.y) ? (pl.x < k.x ? 1 : 2) : (pl.y < k.y ? 3 : 0); return false; } // герой мешает — ждёт
      k.x += dx / d * st; k.y += dy / d * st; k.moving = true; k.anim += dt * 8; k.bt = 0;
      k.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      return false;
    };
    const near = Math.hypot(pl.x - b.x, pl.y - b.y) < 160;
    C.t += dt;
    if (C.phase === 'dribble') { // ведёт мяч к кольцу, остальные опекают
      const h = C.kids[C.holder], hp = H[C.hoop];
      C.kids.forEach((k, i) => {
        if (i === C.holder) return;
        if (i === (C.holder + 1) % 3) go(k, (h.x + hp.x) / 2, (h.y + hp.y) / 2 + 6, 40); // защитник между игроком и кольцом
        else go(k, hp.x + hp.dir * 44, hp.y + (h.y < hp.y ? 30 : -30), 34);             // третий ждёт подбора
      });
      if (go(h, C.spot.x, C.spot.y, 44) || h.bt > 0.8 || C.t > 5) { // не дошёл до точки (мешают) — бросает издалека
        h.dir = hp.x < h.x ? 1 : 2; h.moving = false;
        C.phase = 'shot'; C.t = 0; C.from = { x: h.x, y: h.y, h: 16 }; C.made = Math.random() < 0.6;
      } else { b.x = h.x + (h.dir === 1 ? -6 : h.dir === 2 ? 6 : 5); b.y = h.y + 1; b.h = Math.abs(Math.sin(C.t * 9)) * 9; }
    } else if (C.phase === 'shot') {
      const hp = H[C.hoop], f = C.from, p = Math.min(1, C.t / 0.85);
      b.x = f.x + (hp.x - f.x) * p; b.y = f.y + (hp.y - f.y) * p; b.h = f.h + (hp.h - f.h) * p + Math.sin(p * Math.PI) * 26;
      if (p >= 1) {
        if (C.made) { b.vx = b.vy = b.vh = 0; b.h = hp.h - 3; sparkle(hp.x, hp.y - hp.h, ['#f08a3a', '#ffffff', P.yellowL], 10); if (near) CV.sfx('coin'); }
        else { b.vx = hp.dir * (30 + Math.random() * 30); b.vy = (Math.random() - 0.5) * 50; b.vh = 45; if (near) CV.sfx('click'); }
        C.phase = 'loose'; C.t = 0;
      }
    } else { // мяч ничей: все бегут подбирать
      b.x += b.vx * dt; b.y += b.vy * dt;
      const fr = Math.max(0, 1 - 1.4 * dt); b.vx *= fr; b.vy *= fr;
      b.vh -= 220 * dt; b.h += b.vh * dt; if (b.h < 0) { b.h = 0; b.vh = Math.abs(b.vh) > 20 ? -b.vh * 0.55 : 0; }
      if (b.x < r.x + 4 || b.x > r.x + r.w - 4) { b.x = Math.max(r.x + 4, Math.min(r.x + r.w - 4, b.x)); b.vx = -b.vx * 0.5; }
      if (b.y < r.y + 6 || b.y > r.y + r.h - 3) { b.y = Math.max(r.y + 6, Math.min(r.y + r.h - 3, b.y)); b.vy = -b.vy * 0.5; }
      const hd = Math.hypot(b.x - pl.x, b.y - pl.y);
      if (C.t > 1.5 && hd < 14 && b.h < 2 && Math.hypot(b.vx, b.vy) < 10) { // мяч под ногами у героя — выкатывается к ребятам
        const ax = (b.x - pl.x) || (cx - pl.x) || 1, ay = (b.y - pl.y) || 1, al = Math.hypot(ax, ay);
        b.vx = ax / al * 60; b.vy = ay / al * 60; C.t = 0.4;
      }
      let best = -1, bd = 1e9;
      C.kids.forEach((k, i) => { const d = Math.hypot(k.x - b.x, k.y - b.y); if (d < bd) { bd = d; best = i; } go(k, b.x, b.y + 2, i === best ? 46 : 30); });
      if (C.t > 0.4 && bd < 7 && b.h < 8) { // подобрал — атакует дальнее кольцо
        C.holder = best; C.hoop = b.x < cx ? 1 : 0; C.phase = 'dribble'; C.t = 0;
        const hp = H[C.hoop]; C.spot = { x: hp.x + hp.dir * (34 + Math.random() * 30), y: hp.y + (Math.random() - 0.5) * 56 };
      }
    }
  }
  function drawBasketball(X, Y, H) { // мяч: тень на земле, сам мяч на высоте H
    shadowAt(X, Y, 3);
    lx.fillStyle = P.ol; lx.fillRect(X - 2, Y - 6 - H, 5, 6); lx.fillRect(X - 3, Y - 5 - H, 7, 4);
    lx.fillStyle = '#f08a3a'; lx.fillRect(X - 2, Y - 5 - H, 5, 4); lx.fillRect(X - 1, Y - 6 - H + 1, 3, 4);
    lx.fillStyle = '#8a3a10'; lx.fillRect(X, Y - 5 - H, 1, 4); lx.fillRect(X - 2, Y - 3 - H, 5, 1);
    lx.fillStyle = '#ffb070'; lx.fillRect(X - 1, Y - 5 - H, 1, 1);
  }
  // бросок героя: мяч летит дугой к кольцу; первое попадание за день — +10 энергии
  function throwBall(hp) {
    if (pl.shot || !CV.useEnergy(1)) return; // бросок стоит 1 энергию
    faceTo(hp);
    pl.shot = { hp, t: 0, from: { x: pl.x + (hp.x < pl.x ? -4 : 4), y: pl.y, h: 16 }, made: Math.random() < 0.55 };
    CV.sfx('click');
  }
  function shotPos(sh) {
    const hp = sh.hp, f = sh.from, p = Math.min(1, sh.t / 0.85);
    if (sh.t < 0.85) return { x: f.x + (hp.x - f.x) * p, y: f.y + (hp.y - f.y) * p, h: f.h + (hp.h - f.h) * p + Math.sin(p * Math.PI) * 26 };
    const q = Math.min(1, (sh.t - 0.85) / 0.45);
    if (sh.made) return { x: hp.x, y: hp.y, h: Math.max(0, (hp.h - 3) * (1 - q * q)) };              // проскочил сквозь сетку
    return { x: hp.x + hp.dir * 26 * q, y: hp.y + 6 * q, h: Math.max(0, hp.h + Math.sin(q * Math.PI) * 10 - hp.h * q) }; // отскочил от дужки
  }
  function tickShot(dt) {
    const sh = pl.shot, t0 = sh.t; sh.t += dt;
    if (t0 < 0.85 && sh.t >= 0.85) {
      const s = CV.state, hp = sh.hp;
      if (!sh.made) { CV.sfx('click'); float(null, 'Мимо!', '#ffffff'); }
      else {
        sparkle(hp.x, hp.y - hp.h, ['#f08a3a', '#ffffff', P.yellowL], 12); CV.sfx('coin');
        if (s.hoopDay !== s.day) { s.hoopDay = s.day; s.hoops = (s.hoops || 0) + 1; s.energy = Math.min(100, s.energy + 10); ui.toast('Попал в кольцо! +10 энергии', '#f08a3a'); CV.hud.update(); CV.save(); }
        else float(null, 'Попал!', P.yellowL);
      }
    }
    if (sh.t >= 1.3 || area || cave || home) pl.shot = null;
  }
  function dust() { // облачко пыли из-под ног: на улице — земля или снег, дома — опилки, в шахте — каменная крошка
    const c = home ? '#e9c39a' : cave ? '#9a8e80' : CV.season().id === 'winter' ? '#ffffff' : '#d8c49a';
    for (let i = 0; i < 2; i++) particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y, vx: (Math.random() - 0.5) * 16 - DIRV[pl.dir][0] * 10, vy: -12 - Math.random() * 10, l: 0.28, c });
  }
  function tickAct(dt) {
    const a = pl.act, p0 = a.t / a.d;
    a.t += dt;
    const p = a.t / a.d;
    if (a.k === 'eat') { // три укуса: хруст и крошки
      for (const b of [0.36, 0.56, 0.76]) if (p0 < b && p >= b) {
        a.b++; CV.sfx('click');
        const col = a.item === 'nan' ? '#e8b060' : '#f2c45a';
        for (let i = 0; i < 5; i++) particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y - 13, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 25, l: 0.5, c: i % 2 ? col : '#c98a3a' });
      }
      if (p0 < 0.86 && p >= 0.86) for (let i = 0; i < 6; i++) particles.push({ x: pl.x + (Math.random() - 0.5) * 14, y: pl.y - 22, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 20, l: 0.6, c: i % 2 ? P.yellowL : P.pinkL });
    }
    if (a.k === 'water' && Math.floor(a.t * 20) !== Math.floor((a.t - dt) * 20) && p > 0.2 && p < 0.85) {
      const d = DIRV[pl.dir];
      particles.push({ x: pl.x + d[0] * 15 + (d[0] ? 0 : 7), y: pl.y - 7 + d[1] * 6, vx: d[0] * 12 + (Math.random() - 0.5) * 8, vy: 10, l: 0.35, c: Math.random() < 0.5 ? P.waterL : '#93d3f7' });
    }
    if (a.t >= a.d) { pl.act = null; if (a.end) a.end(); }
  }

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
      if (tr || pl.act) { dx = 0; dy = 0; }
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
        if (!s.iceHint) { s.iceHint = 1; ui.toast('Каток! На льду скользишь — тормози заранее', '#5ac8ff'); }
      } else pl.vx = pl.vy = 0;
      pl.moving = L > 0.05 || (ice && (pl.vx || pl.vy));
      if (pl.moving) {
        const slow = s.onSkates && !ice && !cave && !home; // в коньках по земле — медленно
        if (slow && L > 0.05 && !s.skateWalkHint) { s.skateWalkHint = 1; ui.toast('В коньках по земле идёшь медленно. Переобуться можно на лавочке', '#5ac8ff'); }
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
        pl.dir = Math.abs(fx) > Math.abs(fy) ? (fx < 0 ? 1 : 2) : (fy < 0 ? 3 : 0);
        const step = Math.floor(pl.anim) % 2;
        pl.anim += dt * (ice ? (L > 0.05 ? 4 : 0) : 7); // катится без шагов, когда не отталкивается
        if (Math.floor(pl.anim) % 2 !== step && step === 0) ice ? shavings() : dust();
        if (ice) skated(Math.hypot(mx, my));
      } else pl.anim = 0;
      // переходы по краю карты: северная дорога ведёт в город, южная дорога города — обратно
      if (!tr && !area && !cave && !home && pl.y < 14 && pl.x > 23 * T && pl.x < 27 * T) enterArea('city');
      if (!tr && area && area.id === 'city' && pl.y > area.h - 6) leaveArea();
      if (area && area.walkers) { cityTick(area, dt); chatter(dt, area.walkers.filter(w => !w.inside && w.side === undefined && w.goalie === undefined), area.npcs.filter(present), true); }
      else if (!area && !cave && !home) chatter(dt, CV.village.list.filter(v => !v.inside).map(v => (v.vil = true, v)), NPCS.filter(present), false);
      s.minutes += dt * 2;
      CV.life.tick();
      // ясный вечер: капитан зовёт смотреть на звёзды (раз за вечер)
      if (s.minutes >= 20 * 60 && s.minutes < 21.9 * 60 && !CV.life.rain() && s.starCall !== s.day && !cave && !home && s.talked.timur) {
        s.starCall = s.day; ui.toast('Ясное небо! Капитан Тимур зовёт на причал посмотреть на звёзды', '#5f8ad6');
      }
      // сон сам не наступает: в 22:00 напоминание идти домой, в полночь — последнее, в 2:00 герой засыпает где стоит
      if (s.minutes >= 22 * 60 && s.bedCall !== s.day) { s.bedCall = s.day; ui.toast(home ? '22:00 — пора спать. Ляг в кровать (E)' : '22:00 — пора спать! Иди домой и ляг в кровать', '#5a6ad0'); }
      if (s.minutes >= 24 * 60 && s.bedCall2 !== s.day) { s.bedCall2 = s.day; ui.toast('Полночь! Ложись скорее: если не дойдёшь до кровати к 2:00, уснёшь прямо там, где стоишь', '#c24470'); }
      if (s.minutes >= FAINT_AT) { s.minutes = FAINT_AT; sleep(true); }
      if (Math.floor(s.minutes) % 10 === 0) CV.hud.update();
      saveT += dt;
      if (saveT > 8) { saveT = 0; s.player = savePos(); CV.save(); }
      if (s.pet) {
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
      CV.sfx('bad'); ui.toast('Ой, всё кружится!', P.purple);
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

  /* ---------- отрисовка мира ---------- */
  const shadow = (x, y, w) => { lx.fillStyle = 'rgba(30,40,20,.22)'; lx.beginPath(); lx.ellipse(Math.round(x), Math.round(y), w, w * 0.38, 0, 0, 7); lx.fill(); };
  // yo — подпрыгнул (отрицательное) или присел (положительное): при приседании спрайт сжимается, ноги остаются на земле
  // одежда по сезону (дома — домашняя): готовые наряды кешируются прямо на наборе кадров
  function dress(fr, skates) {
    if (!fr || !fr.pal || fr.pal.dressed || home) return fr;
    const se = CV.season().id;
    if (se === 'spring' && !skates) return fr;
    const key = '_w' + se + (skates ? 'S' : '');
    return fr[key] || (fr[key] = CV.makeCharacter(CV.wardrobe(fr.pal, se, skates)));
  }
  const heroFrames = () => dress(CV.chars.player, !!CV.state.onSkates);
  function rinkGate() { // без коньков на каток не пускают
    if (!(pl.gateT > time)) { pl.gateT = time + 3; ui.toast('На лёд — только в коньках. Переобуйся на лавочке у катка', '#5ac8ff'); }
    return true;
  }
  // поза с зонтом: левая рука поднята и держит ручку (кадры строятся один раз на персонажа и сезон)
  const umbFrames = fr => fr._umb || (fr._umb = CV.makeCharacter(Object.assign({}, fr.pal, { umb: true })));
  function drawChar(frames, x, y, dir, moving, anim, yo, umb) {
    frames = dress(frames);
    if (umb && frames.pal) frames = umbFrames(frames);
    const f = moving ? [1, 0, 2, 0][Math.floor(anim) % 4] : 0, img = frames[dir][f];
    yo = Math.round(yo || 0);
    shadow(x - cam.x, y - cam.y, yo < 0 ? 6 + yo / 3 : 6);
    const X = Math.round(x - 9 - cam.x), Y = Math.round(y - 25 - cam.y);
    if (yo > 0) { lx.drawImage(img, X, Y + yo, img.width, img.height - yo); if (glowOn) { gx.globalCompositeOperation = 'destination-out'; gx.drawImage(img, X, Y + yo, img.width, img.height - yo); } return; }
    lx.drawImage(img, X, Y + yo);
    occlude(img, X, Y + yo);
  }
  // хоккейная клюшка в руках: древко от рук к льду, крюк с чёрной обмоткой (для взгляда вверх рисуется за спиной)
  function drawStick(x, y, dir) {
    const X = Math.round(x - cam.x), Y = Math.round(y - cam.y);
    const [ax, ay, bx, by, hx, hw] = dir === 2 ? [4, -12, 9, -1, 9, 5] : dir === 1 ? [-4, -12, -9, -1, -13, 5] : dir === 0 ? [5, -12, 6, 1, 3, 5] : [-5, -13, -6, -3, -9, 5];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 0; i <= n; i++) {
      const px = X + Math.round(ax + (bx - ax) * i / n), py = Y + Math.round(ay + (by - ay) * i / n);
      lx.fillStyle = P.ol; lx.fillRect(px - 1, py, 3, 1);
      lx.fillStyle = i < 3 ? '#2b2b38' : '#d8a860'; lx.fillRect(px, py, 1, 1);
    }
    lx.fillStyle = P.ol; lx.fillRect(X + hx - 1, Y + by - 1, hw + 2, 3);
    lx.fillStyle = '#2b2b38'; lx.fillRect(X + hx, Y + by, hw, 1);
  }
  function drawPlayer() {
    const a = pl.act, dz = pl.dizzy > 0;
    if (a && a.k === 'sleep') return drawSleep(a);
    if (pl.sit) { // сидит на лавочке
      const img = heroFrames().sit, X = Math.round(pl.x - 9 - cam.x), Y = Math.round(pl.y - 26 - cam.y); // таз на сиденье, ноги свисают
      lx.drawImage(img, X, Y); occlude(img, X, Y);
      const sh = pl.sit.shoe;
      if (sh) { // переобувается: полоска над головой и руки к ботинкам
        const k = Math.min(1, sh.t / SHOE_T), bx = X - 1, by = Y - 6;
        lx.fillStyle = P.ol; lx.fillRect(bx, by, 20, 4);
        lx.fillStyle = '#3a3346'; lx.fillRect(bx + 1, by + 1, 18, 2);
        lx.fillStyle = '#5ac8ff'; lx.fillRect(bx + 1, by + 1, Math.round(18 * k), 2);
        if (Math.floor(time * 4) % 2) { lx.fillStyle = '#f4f4f4'; lx.fillRect(X + 6, Y + 23, 2, 1); lx.fillRect(X + 11, Y + 23, 2, 1); } // шнурки мелькают
      }
      return;
    }
    let dir = dz && pl.dizzy > 0.7 ? [0, 2, 3, 1][Math.floor(time * 12) % 4] : pl.dir, yo = 0;
    const p = a ? Math.min(1, a.t / a.d) : 0;
    if (a && (a.k === 'eat' || a.k === 'lift')) dir = 0;
    if (a && a.k === 'eat' && p > 0.3 && p < 0.85) yo = Math.floor(time * 12) % 2; // жуёт
    if (a && a.k === 'plant') yo = Math.round(Math.sin(p * Math.PI) * 4);         // присел к земле
    if (a && a.k === 'water') yo = p > 0.15 && p < 0.85 ? 1 : 0;
    if (a && a.k === 'lift') yo = p < 0.3 ? -Math.round(Math.sin(p / 0.3 * Math.PI) * 4) : 0;
    if (pl.cheer > 0) yo -= Math.abs(Math.sin((0.9 - pl.cheer) / 0.9 * Math.PI * 2)) * 6; // два прыжка от радости
    // лейку держим в руке сбоку, поэтому когда смотрим вверх — рисуем её до героя
    if (a && a.k === 'water' && pl.dir === 3) drawActTool(a, p);
    const stick = !a && area && area.rink && CV.frozen() && CV.rink.inside(area.rink, pl.x, pl.y); // на хоккейной площадке у героя клюшка
    if (stick && dir === 3) drawStick(pl.x, pl.y + yo, 3);
    const umbMe = !a && !pl.swing && yo === 0 && !stick && rainHere();
    drawChar(heroFrames(), pl.x, pl.y, dir, pl.moving, pl.anim, yo, umbMe);
    if (stick && dir !== 3) drawStick(pl.x, pl.y + Math.min(0, yo), dir);
    if (umbMe) umbrella({ id: 'me', x: pl.x, y: pl.y, dir });
    if (a && !(a.k === 'water' && pl.dir === 3)) drawActTool(a, p, yo);
    if (pl.swing > 0) drawSwing();
    if (dz) dizzyStars(pl.x - cam.x, pl.y - 30 - cam.y);
    if (pl.cheer > 0) {
      const k = 0.9 - pl.cheer;
      for (let i = 0; i < 6; i++) {
        const an = i / 6 * Math.PI * 2 + k * 4, r = 8 + k * 12;
        lx.fillStyle = i % 2 ? P.yellowL : P.white;
        lx.fillRect(Math.round(pl.x + Math.cos(an) * r - cam.x), Math.round(pl.y - 14 + Math.sin(an) * r * 0.7 - cam.y), 1, 1);
      }
    }
  }
  function drawActTool(a, p, yo) {
    const X = Math.round(pl.x - cam.x), Y = Math.round(pl.y - cam.y) + (yo > 0 ? yo : 0), d = DIRV[pl.dir];
    if (a.k === 'eat') {
      const ic = CV.icons[CV.itemIcon(a.item)];
      if (p > 0.88) return;
      const rise = Math.min(1, p / 0.22), y = Math.round(Y - 6 - rise * 9 + (yo > 0 ? -yo : 0));
      const sw = Math.round(ic.width * (1 - a.b * 0.22)); // каждый укус откусывает правый край
      lx.drawImage(ic, 0, 0, sw, ic.height, X - 6, y - 2, Math.round(sw * 0.75), 12);
    } else if (a.k === 'plant' && !a.pat) {
      const fx = X + d[0] * 9 + (d[0] ? 0 : 4), gy = Y + d[1] * 5;
      for (let i = 0; i < 3; i++) {
        const t = (p - 0.25 - i * 0.12) / 0.3;
        if (t < 0 || t > 1) continue;
        lx.fillStyle = i % 2 ? P.woodD : '#e8c07a';
        lx.fillRect(fx + i * 2 - 2, Math.round(gy - 11 + t * t * 12), 1, 1);
      }
    } else if (a.k === 'water') {
      // лейка в руке сбоку, носиком вперёд; при наклоне носик опускается, из него капает
      const side = pl.dir === 1 ? -1 : 1, tilt = p > 0.15 && p < 0.85 ? 2 : 0;
      const cx = X + (pl.dir === 1 ? -11 : pl.dir === 2 ? 5 : side * 6), cy = Y - 12;
      const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(side > 0 ? cx + x : cx + 6 - x - w, cy + y, w, h); };
      px(-1, -1, 8, 8, P.ol); px(0, 0, 6, 6, P.teal); px(0, 0, 6, 1, P.tealL); px(0, 5, 6, 1, P.tealD);
      px(1, -3, 4, 1, P.ol); px(1, -3, 1, 3, P.ol); px(4, -3, 1, 3, P.ol);             // ручка
      px(6, 1, 2, 2, P.tealD); px(8, 0 + tilt, 2, 2, P.tealD); px(10, -1 + tilt * 2, 1, 2, P.tealL); // носик
    } else if (a.k === 'lift') {
      const ic = CV.icons[CV.itemIcon(a.item)], rise = Math.min(1, p / 0.25);
      const y = Math.round(Y - 25 - 4 - rise * 12) + (yo < 0 ? yo : 0);
      lx.globalAlpha = p > 0.85 ? (1 - p) / 0.15 : 1;
      lx.drawImage(ic, X - 8, y);
      lx.globalAlpha = 1;
      if (p > 0.25 && p < 0.9) for (let i = 0; i < 4; i++) { // искорки вокруг находки
        const an = i * Math.PI / 2 + time * 3, r = 11 + Math.sin(time * 9 + i) * 1.5;
        lx.fillStyle = i % 2 ? P.yellowL : P.white;
        lx.fillRect(Math.round(X + Math.cos(an) * r), Math.round(y + 8 + Math.sin(an) * r), 1, 1);
      }
    }
  }
  function drawSleep(a) { // голова на подушке, одеяло, улетающие «z»
    const p = a.t / a.d, img = CV.chars.player[0][0];
    if (home) {
      lx.drawImage(img, 0, 0, img.width, 11, 17 - cam.x, 30 - cam.y, img.width, 11);
      lx.fillStyle = P.orange; lx.fillRect(11 - cam.x, 41 - cam.y, 30, 3); lx.fillStyle = P.orangeL; lx.fillRect(11 - cam.x, 41 - cam.y, 30, 1);
      lx.fillStyle = P.ol; lx.fillRect(11 - cam.x, 40 - cam.y, 30, 1);
    } else drawChar(heroFrames(), pl.x, pl.y, 0, false, 0);
    const bx = home ? 34 : pl.x + 4, by = home ? 28 : pl.y - 26;
    for (let i = 0; i < 3; i++) {
      const t = p * 1.6 - i * 0.35;
      if (t < 0 || t > 1) continue;
      const z = 3 + i, x = Math.round(bx + i * 5 + Math.sin(t * 6) * 2 - cam.x), y = Math.round(by - t * 14 - i * 3 - cam.y);
      for (const [o, c] of [[1, P.ol], [0, '#fff']]) { // буква «z» с тенью
        lx.fillStyle = c;
        lx.fillRect(x + o, y + o, z, 1); lx.fillRect(x + o, y + z - 1 + o, z, 1);
        for (let k = 1; k < z - 1; k++) lx.fillRect(x + z - 1 - k + o, y + k + o, 1, 1);
      }
    }
  }

  function renderWorld() {
    if (area) return renderArea();
    if (cave) return renderCave();
    if (home) return renderHome();
    const s = CV.state;
    const mw = CV.MW * T, mh = CV.MH * T;
    cam.x = VW >= mw ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, pl.x - VW / 2));
    cam.y = VH >= mh ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, pl.y - 10 - VH / 2));
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    lx.fillStyle = '#3f8a35'; lx.fillRect(0, 0, VW, VH);
    const seNow = CV.season().id;
    lx.drawImage(seNow === 'winter' ? icy(seasonal(W.groundCanvas, seNow, true), W.pondTiles) : seasonal(W.groundCanvas, seNow, true), -cam.x, -cam.y);
    const rdV = roadDecor('valley', W.tileAt, CV.MW, CV.MH, seNow, CV.life.puddles(), beachTile, W.plaza);
    if (rdV) { lx.drawImage(rdV.img, -cam.x, -cam.y); puddleRipples(rdV); }
    // «Медеу»: зимой каток, в остальные сезоны — стритбольная площадка
    lx.drawImage(W.medeuImg[seNow === 'winter' ? 'winter' : 'warm'], W.medeu.x - 4 - cam.x, W.medeu.y - 4 - cam.y);
    W.medeuLabel.text = seNow === 'winter' ? 'Каток «Медеу»' : '«Медеу» · стритбол';
    W.medeuLabel.color = seNow === 'winter' ? '#2f6fd6' : '#d06a1a';
    // блики на воде (на льду — редкие искры)
    const vx0 = cam.x / T - 1, vx1 = (cam.x + VW) / T + 1, vy0 = cam.y / T - 1, vy1 = (cam.y + VH) / T + 1;
    for (const [tx, ty] of W.waterTiles) {
      if (tx < vx0 || tx > vx1 || ty < vy0 || ty > vy1) continue;
      const ph = Math.sin(time * 2 + tx * 1.7 + ty * 2.3);
      if (seNow === 'winter' && !W.sea[ty * CV.MW + tx]) { iceGlint(tx, ty); continue; }
      if (ph > 0.6) { lx.fillStyle = P.waterL; lx.fillRect(tx * T + 5 + (ty % 3) * 2 - cam.x, ty * T + 7 - cam.y, ph > 0.85 ? 3 : 2, 1); }
    }
    if (seNow === 'winter') for (let ty = W.medeu.y / T; ty < (W.medeu.y + W.medeu.h) / T; ty++) for (let tx = W.medeu.x / T; tx < (W.medeu.x + W.medeu.w) / T; tx++) if (tx > vx0 && tx < vx1 && ty > vy0 && ty < vy1) iceGlint(tx, ty);
    // прибой: пена набегает на пляж и откатывается
    for (const [tx, ty, side] of W.surf) {
      if (tx < vx0 || tx > vx1 || ty < vy0 || ty > vy1) continue;
      const w = Math.sin(time * 1.3 + (side ? tx : ty) * 0.5), off = Math.round((w + 1) * 2.5);
      lx.fillStyle = `rgba(255,255,255,${0.35 + w * 0.25})`;
      if (side === 0) { lx.fillRect(tx * T + 3 + off - cam.x, ty * T - cam.y, 1, T); if (w > 0.3) lx.fillRect(tx * T + 5 + off - cam.x, ty * T + 4 - cam.y, 1, 8); }
      else { lx.fillRect(tx * T - cam.x, ty * T + 12 - off - cam.y, T, 1); if (w > 0.3) lx.fillRect(tx * T + 4 - cam.x, ty * T + 10 - off - cam.y, 8, 1); }
    }
    // грядки
    W.plots.forEach((p, i) => lx.drawImage(s.plots[i].wet ? CV.spr.plotWet : CV.spr.plotDry, p.tx * T - cam.x, p.ty * T - cam.y));
    // объекты по глубине
    const list = [];
    for (const o of W.objects) {
      if (o.kind === 'rock') { const rk = W.rocks.find(r => r.obj === o); if (rk && rk.broken) continue; }
      if (o.kind === 'boat' && !s.git) continue;
      if ((o.winter && seNow !== 'winter') || (o.warm && seNow === 'winter')) continue; // бортики катка или забор площадки
      if (o.x - cam.x > VW + 4 || o.x + o.img.width - cam.x < -4 || o.y - (o.kind === 'fountain' ? 36 : 0) - cam.y > VH + 4 || o.y + o.img.height - cam.y < -4) continue; // зимняя ёлка выше фонтана
      list.push(o);
    }
    W.plots.forEach((p, i) => { const st = s.plots[i]; if (st.s >= 0) list.push({ img: (st.k === 'rare' ? CV.spr.cropsRare : CV.spr.crops)[st.s], x: p.tx * T, y: p.ty * T - 10, sy: p.ty * T + 13, crop: st.s }); });
    glowOn = s.minutes / 60 > 17.5;
    if (glowOn) {
      if (glowC.width !== VW || glowC.height !== VH) { glowC.width = VW; glowC.height = VH; }
      gx.globalCompositeOperation = 'source-over'; gx.clearRect(0, 0, VW, VH);
      lampPools(W.objects); floodlight(W.medeu);
    }
    for (const n of NPCS) if (n.vis !== 0) list.push({ sy: n.y, npc: n });
    const fh = CV.holiday(); if (fh) list.push({ sy: CV.fest.spot().y, fest: fh });
    for (const v of CV.village.list) if (!v.inside && v.x - cam.x > -30 && v.x - cam.x < VW + 30 && v.y - cam.y > -10 && v.y - cam.y < VH + 40) { list.push({ sy: v.y, vil: v }); if (v.act === 'water' && v.flower) list.push({ sy: v.flower.y + 1, stream: v }); } // струя поверх клумбы
    if (W.orePile && W.orePile.n > 0) list.push({ sy: W.orePile.y, ore: true });
    for (const k of skaters()) list.push({ sy: k.y, skater: k });
    if (court.kids) for (const k of court.kids) if (k.mode !== 'away') list.push({ sy: k.y, skater: k });
    if (courtOn() && court.kids) list.push({ sy: court.ball.y + 0.5, bball: court.ball });
    if (pl.shot) { const b = shotPos(pl.shot); list.push({ sy: b.y + 0.5, bball: b }); }
    list.push({ sy: pl.y, player: true });
    if (s.pet) list.push({ sy: pet.y, pet: true });
    list.sort((a, b) => a.sy - b.sy);
    for (const o of list) {
      if (o.player) drawPlayer();
      else if (o.pet) drawPet();
      else if (o.vil) drawVillager(o.vil);
      else if (o.stream) waterStream(o.stream);
      else if (o.ore) drawOre();
      else if (o.skater) { const k = o.skater; drawChar(CV.chars[k.id], k.x, k.y, k.dir, k.moving !== undefined ? k.moving : k.anim > 0, k.anim); }
      else if (o.bball) drawBasketball(Math.round(o.bball.x - cam.x), Math.round(o.bball.y - cam.y), Math.round(o.bball.h));
      else if (o.fest) CV.fest.prop(lx, cam, time, o.fest);
      else if (o.npc) {
        const n = o.npc;
        lx.globalAlpha = n.vis == null ? 1 : n.vis;
        drawChar(CV.chars[n.id], n.x, n.y, n.dir, n.moving, n.anim, 0, rainHere());
        if (!n.moving && !n.busy) drawMentorJob(n);
        umbrella(n);
        const need = n.id === 'aidar' ? (!s.talked.aidar || (CV.fullstackOpen() && !s.demoDone)) : (s.talked.aidar && !s.talked[n.id]);
        if (CV.course.wants(n.id)) courseMark(n);
        else if (need) {
          const by = Math.round(n.y - 36 - cam.y + Math.sin(time * 5) * 1.5), bx = Math.round(n.x - cam.x);
          lx.fillStyle = P.ol; lx.fillRect(bx - 3, by - 1, 6, 11);
          lx.fillStyle = P.yellow; lx.fillRect(bx - 2, by, 4, 6); lx.fillRect(bx - 2, by + 7, 4, 2);
        }
        lx.globalAlpha = 1;
      } else {
        const tg = o.kind === 'tree' ? CV.village.treeGrow(o) : -1;
        if (o.shadow && tg < 0 && !o.fall) shadow(o.x + o.img.width / 2 - cam.x, o.sy - 1 - cam.y, o.shadow);
        if (o.kind === 'kiosk') { // за прилавком стоит торговец Бахыт
          lx.drawImage(CV.spr.kioskBack, Math.round(o.x - cam.x), Math.round(o.y - cam.y));
          occlude(CV.spr.kioskBack, o.x - cam.x, o.y - cam.y);
          const near = Math.hypot(pl.x - W.kiosk.x, pl.y - W.kiosk.y) < 50;
          const fr = near && Math.floor(time * 3) % 6 < 3 ? dress(CV.chars.trader).wave[Math.floor(time * 6) % 2] : dress(CV.chars.trader)[0][0];
          lx.drawImage(fr, Math.round(o.x + 19 - cam.x), Math.round(o.y + 10 + (Math.floor(time * 1.5) % 4 === 0 ? 1 : 0) - cam.y));
        }
        const rv = o.img.roofKind ? roofVar(o.img, seNow) : null;
        const oimg = rv ? rv.img : o.kind === 'tree' || o.kind === 'bush' || o.kind === 'cave' ? seasonal(o.img, seNow) : o.img;
        if (o.kind === 'tree') { if (!drawTree(o, oimg, tg)) continue; if (seNow === 'autumn' && tg < 0 && !o.fall) leafFall(o); }
        else if (o.bed) { drawBed(o); continue; }
        else if (o.crop != null) { drawCrop(o); continue; }
        else if (o.kind === 'fountain' && seNow === 'winter') { drawYolka(o); continue; }
        else { lx.drawImage(oimg, Math.round(o.x - cam.x), Math.round(o.y - cam.y) + (o.kind === 'boat' ? Math.round(Math.sin(time * 1.6)) : 0)); roofDrips(rv, o); }
        const bld = W.buildings[o.kind];
        const owner = o.hut && CV.village.list.find(v => v.id === o.hut.id);
        if (glowOn && owner && owner.inside === 'home' && awake(owner.bed)) {
          gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffd26e';
          for (const [wx, wy, ww, wh] of o.hut.win) gx.fillRect(Math.round(wx - cam.x), Math.round(wy - cam.y), ww, wh);
        } else if (glowOn && bld && bld.x === o.x && bld.y === o.y && workLit(o.kind)) {
          gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffd26e';
          for (const wx of [17, 63]) gx.fillRect(Math.round(o.x + wx + 2 - cam.x), Math.round(o.y + 57 - cam.y), 12, 10);
        } else if (glowOn && o.kind === 'lamp') {
          gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffe9a0';
          gx.fillRect(Math.round(o.x + 2 - cam.x), Math.round(o.y + 3 - cam.y), 6, 5);
        } else occlude(oimg, o.x - cam.x, o.y - cam.y);
        if (glowOn && o.kind === 'cave') { gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffd26e'; gx.fillRect(Math.round(o.x + 56 - cam.x), Math.round(o.y + 33 - cam.y), 7, 8); }
        if (o.kind === 'mine') drawMineLights(o);
        if (o.kind === 'fountain') drawSpray(o);
        if (o.kind === 'terminal') drawTerminal(o, s);
      }
    }
    if (fh) CV.fest.overlay(lx, cam, time, fh, VW, VH); // флажки над фонтаном и салют
    for (const p of particles) { lx.fillStyle = p.c; lx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), 1, 1); }
    // сезон: оттенок и погода
    const se = CV.season().id, m = s.minutes / 60;
    if (se === 'winter') { lx.fillStyle = 'rgba(200,220,255,.10)'; lx.fillRect(0, 0, VW, VH); }
    if (CV.life.rain()) CV.life.drawRain(lx, VW, VH, time, cam); else weather(se);
    if (CV.life.rainbow()) CV.life.drawRainbow(lx, VW, VH, cam);
    // время суток
    let a = 0;
    if (m > 16.5) a = Math.min(0.55, (m - 16.5) / 5.5 * 0.55);
    if (m < 7.5) a = Math.max(0, (7.5 - m) / 1.5 * 0.25);
    if (a > 0) { lx.fillStyle = `rgba(30,25,80,${a})`; lx.fillRect(0, 0, VW, VH); }
    if (se === 'summer' && m > 18.5) fireflies(Math.min(1, (m - 18.5) / 1.5));
    if (m > 17.5) { // тёплые окна
      lx.globalAlpha = Math.min(0.75, (m - 17.5) / 2);
      lx.drawImage(glowC, 0, 0);
      lx.globalAlpha = 1;
    }
    if (fh) CV.fest.fireworks(lx, cam, time, fh); // салют — поверх вечерней темноты, он светится
  }
  /* ---------- город: прохожие, футбол, утки ---------- */
  function cityTick(A, dt) {
    const b = A.ball, f = A.field, r = A.rink, ice = CV.frozen();
    if (A.rinkOn !== ice) { // сезон сменился: футбол ↔ хоккей, счёт заново
      A.rinkOn = ice; A.score = [0, 0]; b.x = f.x + f.w / 2; b.y = f.y + f.h / 2; b.vx = b.vy = b.h = b.vh = 0;
      for (const w of A.walkers) if (w.ice) { if (!w.summer) w.summer = { name: w.name, lines: w.lines }; Object.assign(w, ice ? w.ice : w.summer); }
    }
    A.scoreLabel.text = (ice ? 'Хоккей · ' : 'Стадион · ') + A.score[0] + ':' + A.score[1];
    A.scoreLabel.y = ice ? 2.2 * T : 3 * T; // над бортиком
    // кто стоит на пути: игрок или другой прохожий (если уже касаемся и отходим — не мешает)
    const blockW = (w, nx, ny) => {
      for (const o of [pl, ...A.walkers.filter(present), ...A.npcs.filter(present)]) if (o !== w && CV.bodyBlocks(w.x, w.y, nx, ny, o)) return o;
      return null;
    };
    const freeAt = (w, nx, ny) => !A.blocked(nx - 5, ny - 4, nx + 5, ny + 1) && !blockW(w, nx, ny);
    const wet = CV.life.rain();
    for (const w of A.walkers) {
      w.inside = (wet && !RAIN_OUT[w.id]) || (w.goalie !== undefined && !ice); // в дождь почти все сидят дома, футбол отменяется; вратари — только в хоккее
      if (w.inside) continue;
      const near = Math.hypot(pl.x - w.x, pl.y - w.y) < 22;
      w.moving = false;
      if (w.goalie !== undefined) { // вратарь ходит по площади ворот вслед за шайбой
        const left = w.goalie === 0, gy = f.y + f.h / 2, hx = left ? f.x + 8 : f.x + f.w - 8;
        const ty = Math.max(gy - 7, Math.min(gy + 9, b.y + 2)), dx = hx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        if (d > 0.5) {
          const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 2) / d;
          if (!blockW(w, w.x + dx * la, w.y + dy * la)) { w.x += dx / d * sp; w.y += dy / d * sp; w.moving = d > 2; w.anim += dt * 4; }
        }
        w.dir = near && !w.moving ? (pl.x < w.x ? 1 : 2) : left ? 2 : 1;
        w.save = Math.max(0, (w.save || 0) - dt);
        if (A.goalT > 0 || w.save) continue;
        const toward = left ? b.vx < -8 : b.vx > 8, close = Math.abs(b.x - w.x) < 7 && Math.abs(b.y + 2 - w.y) < 8;
        if (close && toward) { // бросок по воротам: отбил или пропустил
          w.save = 0.6;
          if (Math.random() < 0.55) {
            b.vx = (left ? 1 : -1) * (45 + Math.random() * 45); b.vy = (Math.random() - 0.5) * 90; b.by = null;
            if (Math.hypot(pl.x - b.x, pl.y - b.y) < 140) CV.sfx('click');
            if (Math.hypot(pl.x - b.x, pl.y - b.y) < 90) sayTo(w, ['Сэйв!', 'Мимо!', 'Не пройдёт!'][Math.floor(Math.random() * 3)], 1.2);
          }
        } else if (close && Math.hypot(b.vx, b.vy) < 15) { // шайба остановилась у ворот — выбивает в поле
          w.save = 0.6; b.vx = (left ? 1 : -1) * 75; b.vy = (Math.random() - 0.5) * 70; b.by = null;
        }
        continue;
      }
      if (w.side !== undefined) { // футболисты бегут за мячом и бьют по чужим воротам
        const gxp = w.side === 0 ? f.x + f.w + 4 : f.x - 4, gy = f.y + f.h / 2;
        const ax = gxp - b.x, ay = gy - b.y, al = Math.hypot(ax, ay) || 1;
        let tx = b.x - ax / al * 7, ty = b.y - ay / al * 7 + 2;
        tx = Math.max(f.x + 4, Math.min(f.x + f.w - 4, tx)); ty = ice ? Math.max(r.y + 8, Math.min(r.y + r.h - 5, ty)) : Math.max(f.y + 6, Math.min(f.y + f.h + 2, ty));
        w.cool = Math.max(0, (w.cool || 0) - dt);
        if (A.goalT > 0) continue;
        const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        if (d > 2) {
          const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 3) / d;
          if (blockW(w, w.x + dx * la, w.y + dy * la)) { if (near) faceMe(w); continue; }
          w.x += dx / d * sp; w.y += dy / d * sp; w.moving = true; w.anim += dt * (ice ? 4 : 8);
          w.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
        }
        if (Math.hypot(b.x - w.x, b.y - w.y) < 12 && !w.cool && b.h < 3) {
          const sp = 80 + Math.random() * 60, tyg = gy + (Math.random() - 0.5) * 50;
          const kx = gxp - b.x, ky = tyg - b.y, kl = Math.hypot(kx, ky) || 1;
          b.vx = kx / kl * sp; b.vy = ky / kl * sp; b.vh = ice ? 0 : 30 + Math.random() * 50; w.cool = 0.7; b.by = null;
          if (Math.hypot(pl.x - b.x, pl.y - b.y) < 140) CV.sfx('click');
        }
        continue;
      }
      if (w.wait > 0) { w.wait -= dt; if (near) faceMe(w); continue; }
      const p = w.pts[w.i], dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy);
      if (d < 1.5) {
        if (w.loop) w.i = (w.i + 1) % w.pts.length;
        else { if (w.i + w.k < 0 || w.i + w.k >= w.pts.length) { w.k = -w.k; w.wait = 1 + Math.random() * 3; } w.i += w.k; }
        if (!w.loop && Math.random() < 0.25) w.wait = 0.5 + Math.random() * 2;
        continue;
      }
      const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 3) / d;
      const blk = blockW(w, w.x + dx * la, w.y + dy * la);
      if (blk) { // упёрся: постоит, потом обойдёт сбоку
        w.bw = (w.bw || 0) + dt;
        if (w.bw < 0.7) { if (blk === pl) faceMe(w); continue; }
        const px = -dy / d, py = dx / d, sg = (blk.x - w.x) * px + (blk.y - w.y) * py > 0 ? -1 : 1, ss = w.speed * dt;
        for (const k of [sg, -sg]) if (freeAt(w, w.x + px * k * ss, w.y + py * k * ss)) {
          w.x += px * k * ss; w.y += py * k * ss; w.moving = true; w.anim += dt * w.speed / 6;
          w.dir = Math.abs(px) > Math.abs(py) ? (px * k < 0 ? 1 : 2) : (py * k < 0 ? 3 : 0);
          break;
        }
        continue;
      }
      w.bw = 0;
      w.x += dx / d * sp; w.y += dy / d * sp; w.moving = true; w.anim += dt * w.speed / 6;
      w.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
    }
    // мяч: катится, подпрыгивает, отскакивает от бровки; гол — в центр
    if (A.goalT > 0) { A.goalT -= dt; if (A.goalT <= 0) { b.x = f.x + f.w / 2; b.y = f.y + f.h / 2; b.vx = b.vy = 0; } return; }
    // мяч можно пнуть самому (шайбу — ударить клюшкой): удар стоит 1 энергию, без сил мяч просто откатывается
    pl.kickT = Math.max(0, (pl.kickT || 0) - dt);
    if (b.h < 6 && Math.hypot(b.x - pl.x, b.y - pl.y) < 8) {
      const s = CV.state, kick = pl.moving && !pl.kickT;
      let strong = false;
      if (kick && s.energy >= 1) { s.energy -= 1; CV.hud.update(); strong = true; pl.kickT = 0.3; b.by = 'me'; CV.sfx('click'); }
      else if (kick && !(pl.tiredT > time)) { pl.tiredT = time + 4; ui.toast('Нет сил на удар. Посиди на лавочке или перекуси', '#c24470'); }
      const kx = b.x - pl.x, ky = b.y - pl.y, kl = Math.hypot(kx, ky) || 1, sp = strong ? 110 : 40;
      b.vx = kx / kl * sp; b.vy = ky / kl * sp; if (strong && !ice) b.vh = 35;
      b.x = pl.x + kx / kl * 8; b.y = pl.y + ky / kl * 8;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.roll = (b.roll || 0) + Math.hypot(b.vx, b.vy) * dt / 4;
    const fr = Math.max(0, 1 - (ice ? 0.45 : 1.3) * dt); b.vx *= fr; b.vy *= fr; // шайба скользит дольше мяча
    b.vh -= 200 * dt; b.h += b.vh * dt; if (b.h < 0) { b.h = 0; b.vh = Math.abs(b.vh) > 25 ? -b.vh * 0.45 : 0; }
    const gy = f.y + f.h / 2;
    const top = ice ? r.y + 4 : f.y + 3, bot = ice ? r.y + r.h - 2 : f.y + f.h - 1; // шайба отскакивает от бортиков
    if (b.y < top) { b.y = top; b.vy = Math.abs(b.vy); }
    if (b.y > bot) { b.y = bot; b.vy = -Math.abs(b.vy); }
    for (const side of [0, 1]) {
      const out = side === 0 ? b.x > f.x + f.w : b.x < f.x;
      if (!out) continue;
      if (Math.abs(b.y - gy) < 9 && b.h < 8) {
        A.score[side]++; A.goalT = 1.6;
        if (A.score[0] >= 10 || A.score[1] >= 10) A.score = [0, 0];
        if (b.by === 'me') { // гол забил герой: первый за день — +10 энергии
          const s = CV.state;
          if (s.goalDay !== s.day) { s.goalDay = s.day; s.goals = (s.goals || 0) + 1; s.energy = Math.min(100, s.energy + 10); ui.toast((ice ? 'Шайба в воротах!' : 'Гол!') + ' +10 энергии', ice ? '#2f6fd6' : '#4caf50'); CV.hud.update(); CV.save(); }
          else float(null, 'ГОЛ!', P.yellowL);
          pl.cheer = 0.9;
        }
        b.by = null;
        sparkle(side === 0 ? f.x + f.w + 2 : f.x - 2, gy - 4, [side === 0 ? '#f06060' : '#5ab4f5', '#ffffff', P.yellowL], 14);
        if (Math.hypot(pl.x - b.x, pl.y - b.y) < 160) CV.sfx('coin');
        b.vx = b.vy = 0;
      } else { b.x = side === 0 ? f.x + f.w : f.x; b.vx = -b.vx * 0.6; }
    }
  }
  /* ---------- разговоры: прохожие болтают между собой и здороваются с теми, кто работает ---------- */
  const sayTo = (o, text, t) => { o.say = text; o.sayT = t || Math.min(4.5, 1.8 + text.length * 0.05); };
  const first = o => o.name.split(' ').pop();
  const TALKS = [
    ['Привет! Как учёба?', 'Потихоньку. Вчера разобрался с промисами!', 'Круто! Я до них ещё не дошла.'],
    ['Слышал, в кафе новая головоломка?', 'Да! Угадал вывод с первого раза.', 'Везёт! Я ошибся в цикле.'],
    ['Куда спешишь?', 'На Docker-склад, посылка горит!', 'Беги, не задерживаю!'],
    ['Видел счёт на стадионе?', 'Красные опять ведут!', 'Синие отыграются, вот увидишь.'],
    ['Ты на хакатон пойдёшь?', 'Конечно! Уже собрал команду.', 'Возьмите меня тестировщиком!'],
    ['Какой у тебя любимый язык?', 'Python. А у тебя?', 'JavaScript — он везде!'],
    ['Говорят, в долине растут подсолнухи-компоненты.', 'Правда? Надо съездить посмотреть.'],
  ];
  const REPLY = {
    aliya: ['Привет! Код-ревью ждёт!', 'Здравствуй! Не забывай про тесты.'],
    dana: ['Заходи на капучино!', 'Привет! Сегодня новая головоломка.'],
    ruslan: ['Привет! Ящик тяжёлый, посторонись!', 'Контейнеры сами себя не отгрузят.'],
    akim: ['Добрый день! Как вам наш город?', 'Здравствуйте! Заходите в ратушу.'],
    guest: ['Здравствуйте! Красивый у вас город.', 'Привет! Фото на память?'],
    aidar: ['Привет! Читаю про алгоритмы.', 'Доброе утро! Заходи в библиотеку.'],
    madina: ['Привет! Смотри, какой макет!', 'Здравствуй! Цвет кнопки хорош?'],
    erlan: ['Привет! Сервер отвечает 200.', 'Здорово! Не роняй прод.'],
    asel: ['Привет! Тестирую новое приложение.', 'Хай! Поставь лайк моему приложению.'],
    daniyar: ['Привет! Ловлю жука.', 'Тихо, тихо… баг где-то рядом!'],
    aigerim: ['Привет! График растёт.', 'Здравствуй! Данные не врут.'],
    timur: ['Йо-хо! Попутного ветра!', 'Привет, юнга!'],
  };
  const HI = ['Привет, {n}!', 'Здравствуйте, {n}!', 'Доброго дня, {n}!', 'Как дела, {n}?'];
  const pickL = a => a[Math.floor(Math.random() * a.length)];
  const coolUntil = {};
  const coolOk = (k, ms) => { const now = performance.now(); if ((coolUntil[k] || 0) > now) return false; coolUntil[k] = now + ms; return true; };
  let talks = [];
  // folk — кто ходит (прохожие, жители), workers — кто работает на месте; canStop — можно ли остановить прохожих поболтать
  function chatter(dt, folk, workers, canStop) {
    for (const o of folk.concat(workers)) if (o.sayT > 0 && !o.vil) o.sayT -= dt;
    for (const c of talks) {
      c.t -= dt; if (c.t > 0) continue;
      if (c.i >= c.lines.length) { c.done = true; continue; }
      const sp = c.i % 2 ? c.b : c.a; sayTo(sp, c.lines[c.i], 2.4); c.i++; c.t = 2.2;
    }
    talks = talks.filter(c => !c.done);
    const busy = o => talks.some(c => c.a === o || c.b === o) || o.sayT > 0;
    // двое прохожих встретились — остановятся и поболтают
    if (canStop) for (let i = 0; i < folk.length; i++) for (let j = i + 1; j < folk.length; j++) {
      const a = folk[i], b = folk[j];
      if (busy(a) || busy(b) || Math.hypot(a.x - b.x, a.y - b.y) > 22 || !coolOk(a.id + b.id, 120000)) continue;
      const lines = pickL(TALKS);
      a.wait = b.wait = lines.length * 2.2 + 1.2;
      a.dir = Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x < a.x ? 1 : 2) : (b.y < a.y ? 3 : 0);
      b.dir = Math.abs(a.x - b.x) > Math.abs(a.y - b.y) ? (a.x < b.x ? 1 : 2) : (a.y < b.y ? 3 : 0);
      talks.push({ a, b, lines, i: 0, t: 0.3 });
    }
    // проходит мимо работающего — здороваются на ходу
    for (const a of folk) for (const n of workers) {
      if (!n.act || n.busy || busy(a) || busy(n) || (a.vil && a.chat) || Math.hypot(a.x - n.x, a.y - n.y) > 26 || !coolOk(a.id + n.id, 90000)) continue;
      sayTo(a, pickL(HI).replace('{n}', first(n)), 1.8);
      const r = REPLY[n.id] || REPLY[/^guest/.test(n.id) ? 'guest' : ''];
      if (r) setTimeout(() => { if (!n.inside) sayTo(n, pickL(r), 2.4); }, 900);
    }
  }
  const RAIN_OUT = { cit2: 1, cit4: 1 }; // курьеру надо развозить заказы, а дедушка гуляет в любую погоду
  function faceMe(w) { w.dir = Math.abs(pl.x - w.x) > Math.abs(pl.y - w.y) ? (pl.x < w.x ? 1 : 2) : (pl.y < w.y ? 3 : 0); }
  function drawDucks(pd) {
    for (let k = 0; k < 3; k++) {
      const t = time * (0.07 + k * 0.02) * (k === 1 ? -1 : 1) + k * 2.1, rr = 0.35 + k * 0.17;
      const x = Math.round(pd.x + Math.cos(t) * pd.rx * rr - cam.x), y = Math.round(pd.y + Math.sin(t) * pd.ry * rr - cam.y);
      if (x < -10 || x > VW + 10 || y < -10 || y > VH + 10) continue;
      const left = Math.sin(t) * (k === 1 ? -1 : 1) > 0, bob = Math.round(Math.sin(time * 3 + k) * 0.5);
      lx.fillStyle = 'rgba(255,255,255,.35)'; lx.fillRect(x - 4, y + 2, 9, 1);
      const sx = left ? -1 : 1, Y = y + bob;
      lx.fillStyle = P.ol; lx.fillRect(x - 4, Y - 2, 8, 4); lx.fillRect(x + sx * 2 - (sx < 0 ? 1 : 0), Y - 5, 3, 4);
      lx.fillStyle = k === 0 ? '#7a5a3a' : '#f4efe6'; lx.fillRect(x - 3, Y - 1, 6, 2);
      lx.fillStyle = k === 0 ? '#2e7d4f' : '#f4efe6'; lx.fillRect(x + sx * 2, Y - 4, 2, 3);
      lx.fillStyle = P.orange; lx.fillRect(sx > 0 ? x + 4 : x - 5 + 1, Y - 3, 1, 1);
      lx.fillStyle = '#1e1410'; lx.fillRect(x + sx * 2 + (sx > 0 ? 1 : 0), Y - 4, 1, 1);
    }
  }
  /* ---------- город и остров ---------- */
  function renderArea() {
    const A = area, s = CV.state, m = s.minutes / 60;
    cam.x = Math.round(VW >= A.w ? (A.w - VW) / 2 : Math.max(0, Math.min(A.w - VW, pl.x - VW / 2)));
    cam.y = Math.round(VH >= A.h ? (A.h - VH) / 2 : Math.max(0, Math.min(A.h - VH, pl.y - 10 - VH / 2)));
    const seNow = CV.season().id;
    lx.fillStyle = A.id === 'island' ? '#4a9fd8' : '#3f8a35'; lx.fillRect(0, 0, VW, VH);
    const iced = A.ice && seNow === 'winter';
    lx.drawImage(iced ? icy(seasonal(A.groundCanvas, seNow, true), A.waterTiles) : seasonal(A.groundCanvas, seNow, true), -cam.x, -cam.y);
    const rdA = A.id === 'city' && roadDecor('city', A.get, A.MW, A.MH, seNow, CV.life.puddles());
    if (rdA) { lx.drawImage(rdA.img, -cam.x, -cam.y); puddleRipples(rdA); }
    const rinkOn = A.rink && seNow === 'winter';
    if (rinkOn) lx.drawImage(A.rinkImg, A.rink.x - 4 - cam.x, A.rink.y - 4 - cam.y); // стадион залит под хоккей
    if (A.skate && seNow === 'winter') lx.drawImage(A.skateImg, A.skate.x - 4 - cam.x, A.skate.y - 4 - cam.y); // городской каток
    for (const [tx, ty] of A.waterTiles) {
      if (iced) { iceGlint(tx, ty); continue; }
      const ph = Math.sin(time * 2 + tx * 1.7 + ty * 2.3);
      if (ph > 0.6) { lx.fillStyle = P.waterL; lx.fillRect(tx * T + 5 + (ty % 3) * 2 - cam.x, ty * T + 7 - cam.y, ph > 0.85 ? 3 : 2, 1); }
    }
    glowOn = m > 17.5;
    if (glowOn) {
      if (glowC.width !== VW || glowC.height !== VH) { glowC.width = VW; glowC.height = VH; }
      gx.globalCompositeOperation = 'source-over'; gx.clearRect(0, 0, VW, VH);
      lampPools(seNow === 'winter' ? A.objects : A.objects.filter(o => !o.winter));
      if (seNow === 'winter') for (const r of [A.rink, A.skate]) if (r) floodlight(r);
    }
    if (A.pond && !iced) drawDucks(A.pond); // зимой утки улетели, пруд — каток
    const list = [];
    for (const o of A.objects) {
      if (o.winter && !rinkOn) continue;
      if (o.x - cam.x > VW + 4 || o.x + o.img.width - cam.x < -4 || o.y - (o.kind === 'fountain' ? 36 : 0) - cam.y > VH + 4 || o.y + o.img.height - cam.y < -4) continue; // зимняя ёлка выше фонтана
      list.push(o);
    }
    for (const st of A.stalls) list.push({ sy: st.sy, stall: st });
    for (const n of A.npcs) if (n.vis !== 0) list.push({ sy: n.y, anpc: n });
    if (A.walkers) for (const w of A.walkers) if (!w.inside) list.push({ sy: w.y, walker: w });
    if (A.ball) list.push({ sy: A.ball.y, ball: A.ball });
    if (A.skate) for (const k of skaters(CITY_SKATERS, A.skateOval || (A.skateOval = ovalOf(A.skate)))) list.push({ sy: k.y, skater: k });
    list.push({ sy: pl.y, player: true });
    if (s.pet) list.push({ sy: pet.y, pet: true });
    list.sort((a, b) => a.sy - b.sy);
    for (const o of list) {
      if (o.player) drawPlayer();
      else if (o.pet) drawPet();
      else if (o.anpc) {
        const n = o.anpc;
        lx.globalAlpha = n.vis == null ? 1 : n.vis;
        drawChar(CV.chars[n.id], n.x, n.y, n.dir, n.moving, n.anim, 0, rainHere());
        if (!n.moving && !n.busy) drawMentorJob(n);
        umbrella(n);
        if (CV.course.wants(n.id)) courseMark(n);
        lx.globalAlpha = 1;
      }
      else if (o.walker) {
        const w = o.walker, hk = rinkOn && (w.side !== undefined || w.goalie !== undefined); // хоккеисты: шлем и клюшка
        if (hk && w.dir === 3) drawStick(w.x, w.y, 3);
        drawChar(CV.chars[hk && CV.chars[w.id + '_hk'] ? w.id + '_hk' : w.id], w.x, w.y, w.dir, w.moving, w.anim, 0, !hk && rainHere());
        if (hk && w.dir !== 3) drawStick(w.x, w.y, w.dir);
        umbrella(w);
      }
      else if (o.skater) { const k = o.skater; drawChar(CV.chars[k.id], k.x, k.y, k.dir, k.moving !== undefined ? k.moving : k.anim > 0, k.anim); }
      else if (o.ball && rinkOn) { // шайба
        const X = Math.round(o.ball.x - cam.x), Y = Math.round(o.ball.y - cam.y);
        lx.fillStyle = P.ol; lx.fillRect(X - 3, Y - 3, 7, 4); lx.fillStyle = '#3a3346'; lx.fillRect(X - 2, Y - 3, 5, 1); lx.fillStyle = '#5c5670'; lx.fillRect(X - 1, Y - 3, 2, 1);
      }
      else if (o.ball) { // мяч: тень на земле, сам мяч подпрыгивает
        const b = o.ball, X = Math.round(b.x - cam.x), Y = Math.round(b.y - cam.y);
        shadowAt(X, Y, 3);
        const H = Math.round(b.h), r = Math.floor(b.roll || 0) % 2;
        lx.fillStyle = P.ol; lx.fillRect(X - 2, Y - 5 - H, 5, 5); lx.fillRect(X - 3, Y - 4 - H, 7, 3);
        lx.fillStyle = '#ffffff'; lx.fillRect(X - 2, Y - 4 - H, 5, 3); lx.fillRect(X - 1, Y - 5 - H + 1, 3, 5 - 2);
        lx.fillStyle = '#3a3346'; lx.fillRect(X - 1 + r, Y - 3 - H, 1, 1); lx.fillRect(X + 1 - r, Y - 4 - H + r, 1, 1);
      }
      else if (o.stall) { // прилавок: задняя стенка, продавец, передняя часть
        const st = o.stall;
        lx.drawImage(st.back, Math.round(st.x - cam.x), Math.round(st.y - cam.y));
        if (stallOpen()) {
          const fr = dress(CV.chars[st.seller])[Math.floor(time * 0.7) % 5 === 0 ? 1 : 0][0];
          lx.drawImage(fr, Math.round(st.x + 19 - cam.x), Math.round(st.y + 10 + (Math.floor(time * 1.5) % 4 === 0 ? 1 : 0) - cam.y));
        }
        lx.drawImage(st.front, Math.round(st.x - cam.x), Math.round(st.y - cam.y));
        occlude(st.front, st.x - cam.x, st.y - cam.y);
      } else {
        if (o.shadow) shadow(o.x + o.img.width / 2 - cam.x, o.sy - 1 - cam.y, o.shadow);
        if (o.kind === 'fountain' && seNow === 'winter') { drawYolka(o); continue; }
        const rv = o.img.roofKind ? roofVar(o.img, seNow) : null;
        const oimg = rv ? rv.img : o.kind === 'tree' ? seasonal(o.img, seNow) : o.img;
        const bob = o.kind === 'boat' ? Math.round(Math.sin(time * 1.6)) : 0;
        lx.drawImage(oimg, Math.round(o.x - cam.x), Math.round(o.y - cam.y) + bob);
        roofDrips(rv, o);
        if (o.kind === 'tree' && seNow === 'autumn') leafFall(o);
        if (glowOn && o.kind === 'bld' && (o.hut ? (!o.owner || (A.npcs.find(n => n.id === o.owner) || {}).inside) && awake(cityBed(o.owner || o.x)) : workLit(o.bld && o.bld.key))) {
          gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffd26e';
          // у домиков горожан окна свои (как у домиков на улице долины), у больших зданий — свои
          const WIN = o.hut ? [[11, 42, 10, 8], [43, 42, 10, 8]] : [[19, 57, 12, 10], [65, 57, 12, 10]];
          for (const [wx, wy, ww, wh] of WIN) gx.fillRect(Math.round(o.x + wx - cam.x), Math.round(o.y + wy - cam.y), ww, wh);
        } else if (glowOn && o.kind === 'lamp') {
          gx.globalCompositeOperation = 'source-over'; gx.fillStyle = '#ffe9a0';
          gx.fillRect(Math.round(o.x + 2 - cam.x), Math.round(o.y + 3 - cam.y), 6, 5);
        } else occlude(oimg, o.x - cam.x, o.y - cam.y);
        if (o.kind === 'fountain') drawSpray(o);
      }
    }
    for (const p of particles) { lx.fillStyle = p.c; lx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), 1, 1); }
    if (seNow === 'winter') { lx.fillStyle = 'rgba(200,220,255,.10)'; lx.fillRect(0, 0, VW, VH); }
    if (A.id === 'city') { if (CV.life.rain()) CV.life.drawRain(lx, VW, VH, time, cam); else weather(seNow); }
    let a = 0;
    if (m > 16.5) a = Math.min(0.55, (m - 16.5) / 5.5 * 0.55);
    if (m < 7.5) a = Math.max(0, (7.5 - m) / 1.5 * 0.25);
    if (a > 0) { lx.fillStyle = `rgba(30,25,80,${a})`; lx.fillRect(0, 0, VW, VH); }
    if (m > 17.5) { lx.globalAlpha = Math.min(0.75, (m - 17.5) / 2); lx.drawImage(glowC, 0, 0); lx.globalAlpha = 1; }
  }

  /* ---------- шахта изнутри ---------- */
  const GLINT = { gold: 1, gem: 1, diamond: 1, silver: 1 };
  // шахтёр под землёй: пока он «в шахте», на первом ярусе он долбит стену киркой у своей вагонетки
  function minerHere() {
    const C = cave, M = C && C.miner;
    const v = CV.village.list.find(v => v.work === 'mine');
    const on = !!(M && v && v.inside === 'mine' && v.mode === 'work');
    if (M) M.on = on;
    if (!on) return null;
    if (!M.v) M.v = { id: v.id, x: M.x, y: M.y, dir: M.dir, moving: false, anim: 0, act: 'pick', cart: 'full' };
    const mv = M.v;
    if (mv.faceT > 0 && !CV.paused) { mv.faceT -= 1 / 60; if (mv.faceT <= 0) mv.dir = M.dir; } // поговорили — снова к стене
    return mv;
  }
  function renderCave() {
    const C = cave, s = CV.state;
    cam.x = Math.round(VW >= C.w ? (C.w - VW) / 2 : Math.max(0, Math.min(C.w - VW, pl.x - VW / 2)));
    cam.y = Math.round(VH >= C.h ? (C.h - VH) / 2 : Math.max(0, Math.min(C.h - VH, pl.y - 10 - VH / 2)));
    glowOn = false;
    lx.fillStyle = C.pal.top; lx.fillRect(0, 0, VW, VH);
    lx.drawImage(C.canvas, -cam.x, -cam.y);
    if (C.down) lx.drawImage(CV.spr.hole, C.down.x - 15 - cam.x, C.down.y - 12 - cam.y);
    const list = [];
    for (const t of C.torches) list.push({ sy: t.y - 8, torch: t });
    for (const d of C.deco) list.push({ sy: d.sy, img: d.img, x: d.x, y: d.y });
    list.push({ sy: C.up.y, img: CV.spr.ladderUp, x: C.up.x - 10, y: C.up.y - 31 });
    for (const o of C.ores) if (!o.gone) list.push({ sy: o.y, ore: o });
    const mv = minerHere();
    if (mv) list.push({ sy: mv.y, vil: mv });
    list.push({ sy: pl.y, player: true });
    if (s.pet) list.push({ sy: pet.y, pet: true });
    list.sort((a, b) => a.sy - b.sy);
    for (const o of list) {
      if (o.player) drawPlayer();
      else if (o.pet) drawPet();
      else if (o.vil) drawVillager(o.vil);
      else if (o.torch) lx.drawImage(CV.spr.torch, o.torch.x - 4 - cam.x, o.torch.y - 4 - cam.y);
      else if (o.ore) {
        const r = o.ore, ox = r.shake > 0 ? Math.round(Math.sin(time * 70)) : 0;
        shadow(r.x - cam.x, r.y - 1 - cam.y, 7);
        lx.drawImage(CV.spr.ore[r.k], Math.round(r.x - 9 + ox - cam.x), Math.round(r.y - 14 - cam.y));
        const max = CV.cave.hitsFor(r.k);
        if (r.hit > 0 && max > 1) lx.drawImage(CV.spr.crack[Math.min(1, Math.floor(r.hit / max * 2) - (max > 2 ? 0 : 1))], Math.round(r.x - 9 + ox - cam.x), Math.round(r.y - 14 - cam.y));
      } else lx.drawImage(o.img, Math.round(o.x - cam.x), Math.round(o.y - cam.y));
    }
    for (const p of particles) { lx.fillStyle = p.c; lx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), 1, 1); }
    // темнота: свет от фонаря героя, факелов и лаза наверх
    const lights = [{ x: pl.x - cam.x, y: pl.y - 10 - cam.y, r: 66 + CV.pickLevel() * 6 + Math.sin(time * 9) * 0.8 }];
    for (const t of C.torches) lights.push({ x: t.x - cam.x, y: t.y + 4 - cam.y, r: 50 + Math.sin(time * 7 + t.ph) * 1.5 + Math.sin(time * 13 + t.ph) });
    lights.push({ x: C.up.x - cam.x, y: C.up.y - 14 - cam.y, r: C.floor === 1 ? 46 : 30 });
    if (mv) lights.push({ x: mv.x - cam.x, y: mv.y - 18 - cam.y, r: 40 + Math.sin(time * 8) * 0.8 }); // фонарь на каске шахтёра
    for (const o of C.ores) if (!o.gone && GLINT[o.k]) lights.push({ x: o.x - cam.x, y: o.y - 6 - cam.y, r: o.k === 'silver' ? 10 : 14 });
    CV.cave.darkness(lx, VW, VH, lights, 0.7 + C.floor * 0.05);
    // тёплый отсвет и пламя поверх темноты
    lx.globalCompositeOperation = 'lighter';
    for (const t of C.torches) {
      const fx = t.x - cam.x, fy = t.y - 6 - cam.y;
      if (fx < -50 || fy < -50 || fx > VW + 50 || fy > VH + 50) continue;
      lx.fillStyle = 'rgba(255,140,40,.10)'; lx.beginPath(); lx.arc(fx, fy + 10, 22, 0, 7); lx.fill();
    }
    lx.globalCompositeOperation = 'source-over';
    for (const t of C.torches) {
      const fx = Math.round(t.x - cam.x), fy = Math.round(t.y - 6 - cam.y), f = Math.floor(time * 10 + t.ph) % 3;
      lx.fillStyle = '#e9533a'; lx.fillRect(fx - 2, fy - 1, 4, 3);
      lx.fillStyle = P.orange; lx.fillRect(fx - 1 - (f === 1 ? 1 : 0), fy - 3, 3, 3);
      lx.fillStyle = P.yellowL; lx.fillRect(fx - (f === 2 ? 1 : 0), fy - 4 + (f === 0 ? 1 : 0), 1 + (f === 1 ? 1 : 0), 3);
    }
    // искры редкой руды заметны даже в темноте
    for (const o of C.ores) {
      if (o.gone || !GLINT[o.k]) continue;
      const ph = (time * 1.3 + o.id * 0.37) % 2.2;
      if (ph > 0.35) continue;
      const sx = Math.round(o.x - 4 + (o.id * 5) % 8 - cam.x), sy = Math.round(o.y - 10 + (o.id * 3) % 5 - cam.y), k = ph < 0.12 || ph > 0.24 ? 1 : 2;
      lx.fillStyle = '#ffffff'; lx.fillRect(sx - k, sy, k * 2 + 1, 1); lx.fillRect(sx, sy - k, 1, k * 2 + 1);
    }
  }
  function drawSwing() { // взмах киркой в сторону взгляда
    const d = DIRV[pl.dir], k = pl.swing / 0.22;
    const ic = CV.icons[CV.itemIcon('pickaxe')];
    const px = Math.round(pl.x + d[0] * 9 - 8 - cam.x), py = Math.round(pl.y - 16 + d[1] * 6 - (1 - k) * -4 - cam.y);
    lx.save();
    lx.translate(px + 8, py + 8);
    lx.rotate((pl.dir === 1 ? -1 : 1) * (k - 0.5) * 1.6);
    lx.drawImage(ic, -8, -8);
    lx.restore();
  }
  function drawPet() {
    shadow(pet.x - cam.x, pet.y - cam.y, 5);
    const fr = CV.spr.cat[pet.face > 0 ? 'r' : 'l'][pet.moving ? Math.floor(pet.anim) % 2 : 0];
    const bob = (!pet.moving && Math.floor(time * 1.5) % 4 === 0 ? 1 : 0) - Math.round(Math.sin(Math.max(0, pet.jump || 0) / 0.5 * Math.PI) * 6); // дышит, подпрыгивает
    lx.drawImage(fr, Math.round(pet.x - 8 - cam.x), Math.round(pet.y - 11 - cam.y + bob));
    occlude(fr, pet.x - 8 - cam.x, pet.y - 11 - cam.y + bob);
    if (pet.heart > 0) {
      const hx = Math.round(pet.x - cam.x) - 2, hy = Math.round(pet.y - 20 - cam.y - (1.4 - pet.heart) * 6);
      lx.fillStyle = P.ol; lx.fillRect(hx - 1, hy - 1, 7, 6);
      lx.fillStyle = P.pink;
      lx.fillRect(hx, hy, 2, 1); lx.fillRect(hx + 3, hy, 2, 1); lx.fillRect(hx, hy + 1, 5, 1); lx.fillRect(hx + 1, hy + 2, 3, 1); lx.fillRect(hx + 2, hy + 3, 1, 1);
    }
  }
  /* ---------- живая природа: деревья качаются, падают и растут; цветы и грядки ---------- */
  const nowS = () => performance.now() / 1000;
  function sparkle(x, y, cols, n) {
    for (let i = 0; i < (n || 10); i++) particles.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 35, l: 0.7, c: cols[i % cols.length] });
  }
  // true — дерево целое и вырезает свой силуэт из ночного света окон
  // над ментором, у которого сейчас урок курса CapEdu, — синяя книжка
  function courseMark(n) {
    const by = Math.round(n.y - 38 - cam.y + Math.sin(time * 5) * 1.5), bx = Math.round(n.x - cam.x);
    lx.fillStyle = P.ol; lx.fillRect(bx - 5, by - 1, 11, 10);
    lx.fillStyle = '#4a7fd0'; lx.fillRect(bx - 4, by, 4, 8); lx.fillRect(bx + 1, by, 4, 8);
    lx.fillStyle = '#f4f0e6'; lx.fillRect(bx - 3, by + 1, 2, 6); lx.fillRect(bx + 2, by + 1, 2, 6);
    lx.fillStyle = P.ol; lx.fillRect(bx, by, 1, 8);
  }
  function drawTree(o, oimg, tg) {
    const bx = Math.round(o.x + 17 - cam.x), by = Math.round(o.sy - cam.y), X = Math.round(o.x - cam.x), Y = Math.round(o.y - cam.y);
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(bx + x, by + y, w, h); };
    const sway = Math.round(Math.sin(time * 1.1 + o.x * 0.07) * 0.75);
    const f = o.fall;
    if (tg < 0 && !f) {
      const t = nowS() - (o.hitAt || -9), hit = t < 0.25 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0;
      lx.drawImage(oimg, 0, 0, 34, 16, X + sway + hit, Y, 34, 16);
      lx.drawImage(oimg, 0, 16, 34, 26, X + hit, Y + 16, 34, 26);
      if (hit && !o.leafAt) { o.leafAt = 1; for (let i = 0; i < 3; i++) particles.push({ x: o.x + 6 + Math.random() * 22, y: o.y + 8 + Math.random() * 10, vx: (Math.random() - 0.5) * 20, vy: -5, l: 0.9, c: i % 2 ? P.leafL : P.leaf }); }
      if (!hit) o.leafAt = 0;
      return true;
    }
    const side = f ? f.dir : (o.side || 1);
    const stump = () => {
      px(-4, -6, 9, 7, P.ol); px(-3, -5, 7, 5, P.trunk); px(1, -5, 3, 5, P.trunkD); px(-3, -5, 1, 5, P.trunkL);
      px(-3, -6, 7, 1, '#e8c48a'); px(-1, -6, 3, 1, '#c99a5c'); px(0, -6, 1, 1, '#a8743c');
      px(-5, -1, 2, 1, P.trunkD); px(4, -1, 2, 1, P.trunkD);
    };
    if (f) {
      o.side = f.dir;
      const t = nowS() - f.at;
      if (t > 3) o.fall = null;
      else {
        stump();
        let a;
        if (t < 1.1) a = (t / 1.1) ** 2 * Math.PI / 2;
        else {
          a = Math.PI / 2 - Math.max(0, 1 - (t - 1.1) * 2.5) * Math.abs(Math.sin((t - 1.1) * 14)) * 0.12;
          if (!f.landed) {
            f.landed = 1; CV.sfx('rock'); shakeT = Math.max(shakeT, 0.2);
            for (let i = 0; i < 18; i++) particles.push({ x: o.x + 17 + f.dir * (8 + Math.random() * 30), y: o.sy - 2, vx: (Math.random() - 0.5) * 50, vy: -10 - Math.random() * 35, l: 0.8, c: i % 3 ? '#cdb88c' : P.leafL });
          }
        }
        if (t > 2.3) { logs(px, side); lx.globalAlpha = Math.max(0, 1 - (t - 2.3) / 0.7); }
        lx.save(); lx.translate(bx, by - 2); lx.rotate(a * f.dir); lx.drawImage(oimg, -17, -37); lx.restore();
        lx.globalAlpha = 1;
        return false;
      }
    }
    if (tg === 0) { // пень и брёвна
      stump();
      if (CV.village.treeAge(o) < 180) logs(px, side);
      return false;
    }
    // саженец, потом молодое дерево — растёт ступеньками
    const stage = tg < 0.3 ? 0 : 1 + Math.min(4, Math.floor((tg - 0.3) / 0.7 * 5));
    if (o.gst != null && o.gst !== stage && Math.abs(bx - VW / 2) < VW) sparkle(o.x + 17, o.sy - 10 - stage * 4, [P.leafL, P.leafLL || P.leafL, P.white], 12);
    o.gst = stage;
    if (stage === 0) {
      const h = 4 + Math.round(tg / 0.3 * 8);
      px(-3, -1, 7, 2, P.soilD);
      px(-1, -h - 1, 3, h + 1, P.ol); px(0, -h, 1, h, P.trunk);
      if (h > 7) { px(-3, -h + 4, 4, 3, P.ol); px(-2, -h + 5, 2, 1, P.leaf); px(1, -h + 6, 4, 3, P.ol); px(2, -h + 7, 2, 1, P.leafD); }
      // круглая крона растёт вместе с саженцем
      const rr = 2 + Math.round(tg / 0.3 * 2), cy = -h - rr + 1;
      for (let dy = -rr - 1; dy <= rr + 1; dy++) for (let dx = -rr - 1; dx <= rr + 1; dx++) {
        const d = Math.hypot(dx, dy * 1.1);
        if (d > rr + 0.6) continue;
        const t = (dx * 0.5 + dy * 0.8) / rr;
        px(dx + sway, cy + dy, 1, 1, d > rr - 0.4 ? P.ol : t < -0.3 ? P.leafL : t < 0.4 ? P.leaf : P.leafD);
      }
      return false;
    }
    const k = 0.25 + stage * 0.15, w = Math.round(34 * k), hh = Math.round(42 * k);
    shadow(bx, by - 1, Math.round(12 * k));
    lx.drawImage(oimg, bx - Math.round(17 * k) + sway, by - Math.round(39 * k), w, hh);
    return false;
  }
  function logs(px, side) {
    const lg = (x, y) => { px(x - 1, y - 1, 12, 5, P.ol); px(x, y, 10, 3, P.trunk); px(x, y, 10, 1, P.trunkL); px(x, y + 2, 10, 1, P.trunkD); px(x, y, 1, 3, '#e8c48a'); px(x + 9, y, 1, 3, '#e8c48a'); };
    if (side > 0) { lg(6, -4); lg(8, -7); } else { lg(-16, -4); lg(-18, -7); }
  }
  // клумба: стебли тянутся вверх, когда садовница поливает, без воды цветы закрываются
  const BEDFL = [[P.pink, P.pinkL], [P.yellow, P.yellowL], ['#b9a6ff', P.white]];
  function drawBed(o) {
    const b = o.bed, X = Math.round(o.x - cam.x), Y = Math.round(o.y - cam.y), lv = b.lv == null ? 0.75 : b.lv;
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, h); };
    const fl = BEDFL[b.v || 0];
    lx.drawImage(CV.spr.bedBox, X, Y);
    for (let i = 0; i < 5; i++) {
      const fx = 3 + i * 3 + (i % 2), fy = 2 + (i % 2) * 2, base = fy + 5;
      const L = Math.max(2, Math.round(4 * Math.min(1, lv / 0.66 + 0.15))), top = Math.min(base - L + 1, 6);
      const sw = Math.round(Math.sin(time * 1.7 + o.x * 0.1 + i) * 0.6);
      px(fx + 1, top, 1, L, P.leafD);
      if (L >= 3) px(fx + 2, fy + 4, 1, 1, P.leafL);
      if (lv >= 0.66) {
        const hx = fx + sw, c = fl[i % 2];
        px(hx - 1, fy, 5, 1, P.ol); px(hx, fy - 1, 3, 3, P.ol); px(hx + 1, fy - 2, 1, 5, P.ol);
        px(hx, fy, 3, 1, c); px(hx + 1, fy - 1, 1, 3, c); px(hx + 1, fy, 1, 1, P.yellowD);
      } else if (lv >= 0.33) { px(fx + sw, top - 2, 3, 2, P.ol); px(fx + 1 + sw, top - 2, 1, 2, fl[i % 2]); }
      else { px(fx, top - 1, 1, 1, P.leaf); px(fx + 2, top - 1, 1, 1, P.leafL); } // росток
    }
    occlude(CV.spr.bedBox, X, Y);
  }
  // грядки игрока: верхушки растений покачиваются на ветру
  function drawCrop(o) {
    const X = Math.round(o.x - cam.x), Y = Math.round(o.y - cam.y), img = o.img;
    const sw = o.crop >= 2 ? Math.round(Math.sin(time * 1.5 + o.x * 0.13) * 0.7) : 0;
    lx.drawImage(img, 0, 0, 16, 13, X + sw, Y, 16, 13);
    lx.drawImage(img, 0, 13, 16, 13, X, Y + 13, 16, 13);
  }

  /* ---------- жители: персонаж и рабочий инструмент ---------- */
  // куча руды у обменника: шахтёр насыпает её за день
  const ORE_C = ['#d9733a', '#2a2630', '#b8a08a', '#d8dde6', '#f2c94c', '#2a2630'];
  function drawOre() {
    const p = W.orePile, X = Math.round(p.x - cam.x), Y = Math.round(p.y - cam.y), n = p.n;
    const drop = p.at ? nowS() - p.at : 9, pop = drop < 0.25 ? 1 : 0; // насыпали — куча на миг подпрыгивает
    const rx = 5 + n * 1.1, ry = 3 + n * 0.85;
    shadow(p.x - cam.x, p.y - cam.y, rx + 2);
    // холмик породы
    for (let dy = -Math.ceil(ry) - 1; dy <= 1; dy++) for (let dx = -Math.ceil(rx) - 1; dx <= Math.ceil(rx) + 1; dx++) {
      const d = (dx / rx) ** 2 + ((dy - 0.5) / ry) ** 2;
      if (d > 1.15 || dy > 1) continue;
      lx.fillStyle = d > 0.85 ? P.ol : (dx + dy * 2) < -rx * 0.6 ? '#837769' : d > 0.5 ? '#4a423c' : '#5e554d';
      lx.fillRect(X + dx, Y + dy - pop, 1, 1);
    }
    // блестящие куски руды на нём
    for (let i = 0; i < n * 2; i++) {
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / (n * 2)) * 0.8;
      const dx = Math.round(Math.cos(a) * rx * r), dy = Math.round(Math.sin(a) * ry * r - ry * 0.35);
      lx.fillStyle = ORE_C[i % 6]; lx.fillRect(X + dx, Y + dy - pop, 2, 1);
      if (i % 3 === 0) { lx.fillStyle = 'rgba(255,255,255,.6)'; lx.fillRect(X + dx, Y + dy - 1 - pop, 1, 1); }
    }
  }
  // вагонетка шахтёра: на ходу катится впереди, на месте стоит рядом
  function drawCart(v, front) {
    const img = v.cart === 'full' ? CV.spr.cart : CV.spr.cartEmpty;
    const sgn = v.dir === 1 ? -1 : 1;
    let ox = 0, oy = 0;
    if (v.moving || v.act === 'dump') {
      if (v.dir === 0) oy = 12; else if (v.dir === 3) oy = -9; else ox = sgn * 19;
    } else ox = -sgn * 20;
    if ((oy > 0) !== front && oy !== 0) return;
    if (oy === 0 && !front) return;
    const bob = v.moving ? Math.floor(v.anim) % 2 : v.act === 'dump' ? Math.floor(time * 10) % 2 : 0;
    lx.drawImage(img, Math.round(v.x + ox - 13 - cam.x), Math.round(v.y + oy - 18 - bob - cam.y));
  }
  /* ---------- зонт в дождь: у каждого своего цвета, держат в левой (поднятой) руке ---------- */
  const rainHere = () => CV.life.rain() && !cave && !home && (!area || area.id === 'city');
  function umbrella(o) {
    if (!rainHere()) return;
    let h = 0; for (const ch of String(o.id || 'me')) h = (h * 31 + ch.charCodeAt(0)) % 997;
    const C = [['#e05a5a', '#a83a3a'], ['#4a7fd0', '#355fa8'], ['#f2c94c', '#c99a1a'], ['#2fa89a', '#1f7f74'], ['#c0478a', '#8f2f66'], ['#7a5ad6', '#5a3fb0']][h % 6];
    // ручка выходит из кулака левой руки (поза с зонтом в спрайте): анфас — справа от головы, со спины и в профиль влево — слева
    const d = o.dir == null ? 0 : o.dir, right = d === 0 || d === 2;
    const hx = right ? 7 : -8, fy = d === 1 || d === 2 ? -12 : -15;      // столбец ручки и верх кулака
    const X = Math.round(o.x - cam.x) + (right ? 3 : -2), Y = Math.round(o.y - cam.y); // купол сдвинут к руке
    const px = (x, y, w, hh, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, hh); };
    const hX = hx - (right ? 3 : -2);
    px(hX, -31, 1, fy + 31, P.ol);                                          // ручка от купола (край — строка -32) до кулака
    px(hX, fy + 2, 1, 1, P.ol);                                             // кончик ручки под кулаком
    px(-7, -37, 12, 1, P.ol); px(-10, -36, 18, 1, P.ol); px(-11, -35, 20, 4, P.ol); // купол: контур
    px(-6, -36, 8, 1, C[0]); px(-9, -35, 16, 1, C[0]); px(-10, -34, 18, 2, C[0]);
    for (let i = 0; i < 5; i++) px(-10 + i * 4, -32, 2, 1, C[1]);        // зубчики по краю
    px(-8, -35, 3, 1, '#ffffff55'); px(-2, -38, 1, 1, P.ol);                // блик и наконечник
  }
  // струя из лейки садовницы на цветы клумбы: рисуется после клумбы, чтобы её не закрывали цветы
  function waterStream(v) {
    if (v.moving || v.inside || v.act !== 'water' || !v.flower) return;
    const X = Math.round(v.x - cam.x), Y = Math.round(v.y - cam.y);
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, h); };
    const end = Math.round(v.flower.y - 9 - v.y); // до головок цветов
    for (let i = 0; i < 4; i++) { const t = (time * 1.8 + i / 4) % 1; px(15 + (i % 2), Math.round(-10 + t * (end + 10)), 1, 2, P.waterL); }
    if (Math.floor(time * 6) % 2) { px(12, end, 1, 1, P.waterL); px(18, end - 1, 1, 1, P.waterL); px(15, end + 1, 1, 1, '#ffffff'); } // брызги на лепестках
  }
  function drawVillager(v) {
    if (v.cart) drawCart(v, false);
    drawChar(CV.chars[v.id], v.x, v.y, v.dir, v.moving, v.anim, 0, rainHere());
    umbrella(v);
    if (v.cart) drawCart(v, true);
    if (v.moving || v.faceT > 0) return; // разговаривает с тобой — инструмент опущен
    const X = Math.round(v.x - cam.x), Y = Math.round(v.y - cam.y);
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, h); };
    const sgn = v.dir === 1 ? -1 : 1; // смотрит влево — инструмент слева
    if (v.act === 'fish') {
      for (let i = 0; i < 12; i++) px(sgn * (5 + i), -12 - Math.round(i * 0.9), 1, 1, i < 4 ? P.woodD : P.wood);
      const tipX = sgn * 16, tipY = -23, dip = v.catch > 0 ? 2 : Math.round(Math.sin(time * 2.4) * 0.8);
      const bx = sgn * 24, by = 2 + dip;
      for (let i = 1; i < 10; i++) px(Math.round(tipX + (bx - tipX) * i / 10), Math.round(tipY + (by - tipY) * (i / 10) ** 1.6), 1, 1, '#e8e8e8');
      px(bx - 1, by - 1, 2, 1, P.red); px(bx - 1, by, 2, 1, P.white);
      if (v.catch > 0.8) { px(bx - 3, by + 1, 1, 1, P.waterL); px(bx + 2, by, 1, 1, P.waterL); px(bx, by - 3, 1, 1, P.waterL); }
      // ведро за спиной: в нём хвосты пойманных рыб
      const kx = -sgn * 10;
      if (v.fishN > 0) { px(kx - 1, -9, 2, 3, P.ol); px(kx - 1, -9, 1, 2, '#c8d4e0'); }
      if (v.fishN > 1) { px(kx + 1, -10, 2, 4, P.ol); px(kx + 1, -10, 1, 3, '#a9b8c8'); }
      px(kx - 3, -7, 7, 7, P.ol); px(kx - 2, -6, 5, 5, '#8a9bb0'); px(kx - 2, -6, 5, 1, '#c4d0dc'); px(kx - 2, -3, 5, 1, '#6f7f94');
      // рыба летит из воды прямо в ведро
      if (v.catch > 0 && v.got) {
        const t = 1 - v.catch / 1.2, fx = Math.round(bx + (kx - bx) * t), fy = Math.round(by + (-8 - by) * t - Math.sin(t * Math.PI) * 24);
        const fl = Math.floor(time * 10) % 2;
        px(fx - 3, fy - 2, 7, 4, P.ol); px(fx - 2, fy - 1, 4, 2, '#c8d4e0'); px(fx - 2, fy - 1, 4, 1, P.white);
        px(fx + (sgn > 0 ? -3 : 2), fy - 1 - fl, 1, 2, '#a9b8c8');
      }
    } else if (v.act === 'chop') {
      const ph = (time * 1.6 + v.x * 0.01) % 1, up = ph < 0.55;
      if (up) { px(sgn * 4, -26, 1, 12, P.woodD); px(sgn * 4 - (sgn > 0 ? 0 : 3), -28, 4, 4, P.stoneD); px(sgn * 4 - (sgn > 0 ? 0 : 3), -28, 4, 1, P.stoneL); }
      else { for (let i = 0; i < 10; i++) px(sgn * (6 + i), -14 + Math.round(i * 0.3), 1, 1, P.woodD); px(sgn * 15 - (sgn > 0 ? 0 : 3), -15, 4, 5, P.stoneD); px(sgn * 15 - (sgn > 0 ? 0 : 3), -15, 4, 1, P.stoneL); }
      if (!up && ph < 0.62 && !v.chip) { v.chip = 1; if (v.tree) v.tree.hitAt = nowS(); for (let i = 0; i < 4; i++) particles.push({ x: v.x + sgn * 16, y: v.y - 10, vx: sgn * (10 + Math.random() * 30), vy: -20 - Math.random() * 30, l: 0.5, c: i % 2 ? P.woodL : '#e8c07a' }); }
      if (up) v.chip = 0;
    } else if (v.act === 'pick') {
      // кирка: замах вверх — удар по скале, летят искры и крошка
      const ph = (time * 1.4 + v.x * 0.01) % 1, up = ph < 0.55, o = sgn > 0 ? 0 : 1;
      if (up) { px(sgn * 4, -27, 1, 13, P.woodD); px(sgn * 4 - 3, -28, 7, 2, '#8a8f99'); px(sgn * 4 - 3, -28, 7, 1, '#c4c9d2'); px(sgn * 4 - 4 + o * 8, -27, 1, 1, '#8a8f99'); }
      else { for (let i = 0; i < 10; i++) px(sgn * (6 + i), -15 + Math.round(i * 0.3), 1, 1, P.woodD); px(sgn * 15 - o, -19, 2, 8, '#8a8f99'); px(sgn * 15 - o, -19, 1, 8, '#c4c9d2'); }
      if (!up && ph < 0.62 && !v.chip) {
        v.chip = 1;
        for (let i = 0; i < 6; i++) particles.push({ x: v.x + sgn * 17, y: v.y - 14, vx: -sgn * (10 + Math.random() * 40), vy: -15 - Math.random() * 35, l: 0.45, c: i < 3 ? (i % 2 ? P.yellowL : '#ffffff') : (i % 2 ? '#837769' : '#5e554d') });
        if (Math.abs(v.x - pl.x) < 140 && Math.abs(v.y - pl.y) < 100 && Math.random() < 0.5) CV.sfx('rock');
      }
      if (up) v.chip = 0;
    } else if (v.act === 'water' && v.flower) { // лейка — только у клумбы, на дорогу не льём
      px(6, -13, 6, 5, P.teal); px(6, -13, 6, 1, P.tealL); px(12, -12, 3, 1, P.tealD); px(14, -11, 1, 1, P.tealD);
    } else if (v.act === 'bake') {
      // поднос с горячими баурсаками и пар
      const bob = Math.floor(time * 2) % 2;
      px(-7, -13 + bob, 14, 4, P.ol); px(-6, -12 + bob, 12, 2, P.wood); px(-6, -12 + bob, 12, 1, P.woodL);
      for (let i = 0; i < 3; i++) { px(-6 + i * 4, -15 + bob, 4, 3, P.ol); px(-5 + i * 4, -14 + bob, 2, 2, '#e0a040'); px(-5 + i * 4, -14 + bob, 1, 1, '#f6d08a'); }
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.7 + i / 3) % 1;
        lx.globalAlpha = 0.8 * (1 - t);
        px(-4 + i * 4 + Math.round(Math.sin(t * 6 + i) * 1.5), -17 - Math.round(t * 12), 1, 2, '#ffffff');
      }
      lx.globalAlpha = 1;
    } else if (v.act === 'post' && v.dir === 3) {
      px(-2, -22, 5, 4, P.white); px(-2, -22, 5, 1, P.stoneD);
    }
  }
  /* ---------- менторы за работой ---------- */
  function drawMentorJob(n) {
    if (!n.act) return;
    const X = Math.round(n.x - cam.x), Y = Math.round(n.y - cam.y);
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, h); };
    const k = n.x * 0.013; // у каждого свой ритм
    if (n.act === 'read') {
      // раскрытая книга в руках, строчки, иногда переворачивается страница
      const ph = (time * 0.33 + k) % 1;
      px(-7, -15, 14, 7, P.ol); px(-6, -14, 6, 5, P.white); px(1, -14, 5, 5, '#f4ecd8'); px(0, -14, 1, 5, P.purple);
      for (let i = 0; i < 3; i++) { px(-5, -13 + i * 2, 4, 1, '#b9b2c8'); px(2, -13 + i * 2, 3, 1, '#b9b2c8'); }
      if (ph > 0.85) { const t = (ph - 0.85) / 0.15, w = Math.max(1, Math.round(5 * (1 - Math.abs(t * 2 - 1)))); px(t < 0.5 ? 1 : 1 - w, -15, w, 5, P.white); }
      if (ph > 0.4 && ph < 0.55) { px(4, -31, 3, 3, P.ol); px(5, -30, 1, 1, P.yellow); } // мысль: «ага!»
    } else if (n.act === 'laptop') {
      // ноутбук в руках (ниже лица): на экране бегут строки кода, иногда сверху всплывает «200»
      px(-6, -15, 12, 7, P.ol); px(-5, -14, 10, 5, '#1d2433');
      const off = Math.floor(time * 3 + k * 10);
      const C = ['#7ad7ff', '#f2c94c', '#9be38a', '#ff8fb1', '#c8b6ff'];
      for (let i = 0; i < 2; i++) { const r = off + i; px(-4 + (r % 2), -13 + i * 2, 2 + ((r * 7) % 5), 1, C[r % 5]); }
      if (Math.floor(time * 2) % 2) px(-4 + ((off + 1) % 2) + 2 + (((off + 1) * 7) % 5), -11, 1, 1, P.white); // курсор
      px(-7, -8, 14, 2, P.ol); px(-6, -8, 12, 1, '#b8bcc6');
      const ph = (time * 0.25 + k) % 1;
      if (ph > 0.75) { const up = Math.round((ph - 0.75) * 40); lx.globalAlpha = 1 - (ph - 0.75) * 4; px(-6, -34 - up, 13, 7, P.ol); px(-5, -33 - up, 11, 5, '#3d8a2a'); px(-4, -31 - up, 9, 1, '#d6ffcf'); lx.globalAlpha = 1; }
    } else if (n.act === 'phone') {
      // телефон: экран меняет цвет (листает), иногда вылетает сердечко-лайк
      const scr = ['#7ad7ff', '#ffd27a', '#ff9ec7', '#9be38a'][Math.floor(time * 0.8 + k) % 4];
      const bob = Math.floor(time * 3 + k) % 4 === 0 ? 1 : 0;
      px(4, -17 + bob, 6, 9, P.ol); px(5, -16 + bob, 4, 6, scr); px(5, -16 + bob, 4, 1, P.white); px(6, -9 + bob, 2, 1, '#888');
      const ph = (time * 0.4 + k) % 1;
      if (ph > 0.7) {
        const t = (ph - 0.7) / 0.3, hx = 7 + Math.round(Math.sin(t * 6) * 2), hy = -20 - Math.round(t * 14);
        lx.globalAlpha = 1 - t; px(hx - 2, hy, 2, 2, P.pink); px(hx + 1, hy, 2, 2, P.pink); px(hx - 2, hy + 1, 5, 2, P.pink); px(hx - 1, hy + 3, 3, 1, P.pink); px(hx, hy + 4, 1, 1, P.pink); lx.globalAlpha = 1;
      }
    } else if (n.act === 'bug') {
      // жук бегает кругами у ног, тестировщик водит за ним лупой; иногда ловит — зелёная галочка
      const ph = (time * 0.2 + k) % 1, caught = ph > 0.85;
      const a = time * 2.2 + k * 5, bx = Math.round(Math.cos(a) * 9), by = 4 + Math.round(Math.sin(a) * 3);
      if (!caught) { px(bx - 2, by - 1, 4, 3, P.ol); px(bx - 1, by - 1, 2, 2, '#c0392b'); px(bx - 1, by - 1, 1, 1, '#ff8a7a'); px(bx + (Math.cos(a + 1.6) > 0 ? 2 : -3), by, 1, 1, P.ol); }
      const lx0 = Math.round(bx * 0.6), ly0 = -8 + Math.round(by * 0.3);
      px(lx0 + 3, ly0 + 3, 1, 1, P.woodD); px(lx0 + 4, ly0 + 4, 2, 2, P.woodD); px(4, -12, 2, 2, P.woodD);
      px(lx0 - 3, ly0 - 3, 7, 7, P.ol); px(lx0 - 2, ly0 - 2, 5, 5, '#bfe6ff'); px(lx0 - 2, ly0 - 2, 2, 1, P.white);
      if (caught) { const t = (ph - 0.85) / 0.15; px(-3, -34 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(-1, -33 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(1, -35 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(3, -37 - Math.round(t * 6), 2, 2, '#3d8a2a'); }
    } else if (n.act === 'chart') {
      // планшет с графиком (ниже лица): столбики растут, карандаш постукивает
      px(-6, -15, 12, 10, P.ol); px(-5, -14, 10, 8, P.white); px(-5, -14, 10, 1, '#5f8ad6');
      const H = [2, 4, 3, 5];
      for (let i = 0; i < 4; i++) { const h = Math.max(1, Math.round(H[i] * (0.55 + 0.45 * Math.sin(time * 0.9 + i * 1.3 + k)))); px(-4 + i * 2, -7 - h, 1, h, ['#5f8ad6', '#3d8a2a', P.orange, P.purple][i]); }
      const tap = Math.floor(time * 4 + k) % 2;
      px(6, -14 + tap, 1, 6, P.yellowD); px(6, -8 + tap, 1, 1, P.ol);
    } else if (n.act === 'scope') {
      // подзорная труба на море; ночью — на звёзды
      const up = CV.state.minutes >= 19.5 * 60 ? -4 : 0, sgn = n.dir === 1 ? -1 : 1;
      for (let i = 0; i < 12; i++) px(sgn * (4 + i) - (sgn > 0 ? 0 : 1), -21 + up * i / 12 - (i > 7 ? 1 : 0), 1, i > 7 ? 4 : 3, P.ol);
      for (let i = 0; i < 11; i++) px(sgn * (4 + i) - (sgn > 0 ? 0 : 1), -20 + up * i / 12 - (i > 7 ? 1 : 0), 1, i > 7 ? 2 : 1, i > 7 ? P.yellowD : '#b07a4a');
      if (Math.floor(time * 0.5 + k) % 3 === 0) { px(sgn * 18 - (sgn > 0 ? 0 : 1), -23 + up, 1, 1, P.white); }
    } else if (n.act === 'review') {
      // распечатка кода (ниже лица): ручка ходит по строкам и подчёркивает; иногда — комментарий «…»
      px(-5, -13, 10, 10, P.ol); px(-4, -12, 8, 8, P.white);
      const ph = (time * 0.3 + k) % 1, line = Math.floor(ph * 4), LW = [5, 3, 6, 4];
      for (let i = 0; i < 3; i++) {
        px(-3, -11 + i * 2, LW[i], 1, '#9aa3b5');
        if (i < line) px(-3, -10 + i * 2, LW[i], 1, i === 1 ? '#3d8a2a' : '#e05050'); // проверенные строки подчёркнуты
      }
      const pxp = -3 + Math.round(((time * 2.5) % 1) * 5), py0 = -10 + Math.min(2, line) * 2;
      px(pxp + 1, py0 - 3, 1, 3, '#c0392b'); px(pxp, py0, 1, 1, P.ol);
      if (ph > 0.88) { px(-2, -32, 9, 6, P.ol); px(-1, -31, 7, 4, P.white); px(0, -29, 1, 1, P.ol); px(2, -29, 1, 1, P.ol); px(4, -29, 1, 1, P.ol); px(0, -26, 2, 1, P.ol); }
    } else if (n.act === 'coffee') {
      // чашка кофе в руках (ниже лица), ложечка мешает, сверху пар
      px(-4, -10, 8, 6, P.ol); px(-3, -9, 6, 4, P.white); px(-3, -9, 6, 1, '#6b3e1f'); px(4, -8, 2, 2, P.ol);
      const st = Math.round(Math.sin(time * 6 + k) * 1.5);
      px(st, -12, 1, 3, '#b8bcc6');
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.6 + i / 3 + k) % 1;
        lx.globalAlpha = 0.6 * (1 - t);
        px(-2 + i * 2 + Math.round(Math.sin(t * 7 + i)), -11 - Math.round(t * 4), 1, 1, P.white); // пар невысокий, лицо не закрывает
      }
      lx.globalAlpha = 1;
    } else if (n.act === 'crate') {
      // несёт ящик-контейнер; каждые несколько секунд «отгружает» его и берёт следующий
      const cyc = Math.floor(time * 0.25 + k), ph = (time * 0.25 + k) % 1, bob = Math.floor(time * 3) % 2;
      const C = [['#e07a2a', '#a8541a'], ['#2fa89a', '#1f7f74'], ['#c0478a', '#8f2f66']][cyc % 3];
      if (ph < 0.8) {
        px(-9, -12 + bob, 18, 10, P.ol); px(-8, -11 + bob, 16, 8, C[0]); px(-8, -11 + bob, 16, 1, C[1]); px(-8, -4 + bob, 16, 1, C[1]);
        for (let i = 0; i < 5; i++) px(-6 + i * 3, -10 + bob, 1, 6, C[1]);
        px(-2, -9 + bob, 4, 3, P.white); px(-1, -10 + bob, 1, 1, P.white); // «кит» на ящике
        px(-10, -9 + bob, 2, 2, P.skin); px(8, -9 + bob, 2, 2, P.skin);  // руки держат ящик
      } else { // отгрузил: зелёная стрелка вверх — push
        const t = (ph - 0.8) / 0.2, y = -30 - Math.round(t * 6);
        lx.globalAlpha = 1 - t; px(-1, y, 2, 5, '#3d8a2a'); px(-3, y + 1, 6, 1, '#3d8a2a'); px(-2, y, 4, 1, '#3d8a2a'); lx.globalAlpha = 1;
      }
    } else if (n.act === 'stamp') {
      // указ в руке и печать (ниже лица): бах — и на бумаге красный оттиск
      px(-8, -11, 9, 10, P.ol); px(-7, -10, 7, 8, '#f4ecd8');
      for (let i = 0; i < 3; i++) px(-6, -9 + i * 2, 5, 1, '#b9a98a');
      const ph = (time * 0.5 + k) % 1, up = ph < 0.6 ? Math.round(Math.sin(ph / 0.6 * Math.PI) * 3) : 0;
      if (ph >= 0.45) { px(-5, -4, 3, 2, '#c0392b'); px(-4, -5, 1, 1, '#c0392b'); }
      const sx = ph < 0.6 ? 2 : -5; // печать переносится на бумагу и обратно
      px(sx, -8 - up, 5, 3, '#7a4a1e'); px(sx + 1, -11 - up, 3, 3, '#5c3414'); px(sx, -5 - up, 5, 1, '#c0392b');
    } else if (n.act === 'mic') {
      // объявляет в микрофон: от него расходятся волны
      px(3, -14, 2, 5, P.ol); px(2, -16, 4, 3, '#555a66'); px(3, -15, 2, 1, '#9aa3b5');
      const ph = (time * 1.5 + k) % 1;
      lx.globalAlpha = 1 - ph;
      const r = 3 + Math.round(ph * 5);
      px(4 + r, -18, 1, 4, P.pink); px(5 + r, -17, 1, 2, P.pink);
      px(7 + r, -20, 1, 7, P.pink);
      lx.globalAlpha = 1;
    } else if (n.act === 'camera') {
      // фотографирует: фотоаппарат у груди, иногда вспышка
      px(-6, -12, 12, 8, P.ol); px(-5, -11, 10, 6, '#3a3346'); px(-2, -10, 4, 4, '#7ad7ff'); px(-1, -10, 1, 1, P.white); px(3, -13, 2, 1, P.ol);
      const ph = (time * 0.35 + k) % 1;
      if (ph > 0.9) {
        lx.globalAlpha = 1 - (ph - 0.9) * 10;
        px(-2, -10, 4, 4, P.white); // вспышка: объектив светится, лучи в стороны от фотоаппарата
        px(-10, -8, 3, 1, P.yellowL); px(7, -8, 3, 1, P.yellowL); px(-9, -12, 2, 1, P.yellowL); px(7, -12, 2, 1, P.yellowL); px(-9, -4, 2, 1, P.yellowL); px(7, -4, 2, 1, P.yellowL);
        lx.globalAlpha = 1;
      }
    } else if (n.act === 'paint') {
      // мольберт перед ней: рука с кистью водит по холсту, и под кистью проявляется макет страницы
      const sgn = n.dir === 1 ? -1 : 1, ex = sgn > 0 ? 5 : -15, cx = ex + 1, cy = -20; // холст 8×12
      px(ex + 1, -8, 1, 9, P.woodD); px(ex + 8, -8, 1, 9, P.woodD); px(ex + 4, -7, 2, 7, P.wood);
      px(ex, -21, 10, 14, P.ol); px(cx, cy, 8, 12, P.white);
      const EL = [ // [цвет, ...прямоугольники x,y,w,h на холсте]
        [P.orange, [0, 0, 8, 2]],                   // шапка
        ['#7ad7ff', [1, 3, 3, 3]],                  // картинка
        ['#8a8a8a', [5, 3, 2, 1], [5, 5, 2, 1]],    // текст
        ['#3d8a2a', [2, 8, 4, 2]],                  // кнопка
        [P.purple, [0, 11, 8, 1]],                  // подвал
      ];
      const T6 = (time * 0.45 + k) % 6, st = Math.floor(T6), pr = T6 - st;
      let tip = null;
      EL.forEach(([c, ...rs], i) => {
        if (i > st) return;
        let x0 = 9, x1 = 0, y0 = 99, y1 = 0;
        for (const [x, y, w, h] of rs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + h); }
        const edge = i < st ? 99 : x0 + (x1 - x0) * pr; // докрашено до этой колонки
        for (const [x, y, w, h] of rs) { const ww = Math.min(w, Math.ceil(edge - x)); if (ww > 0) px(cx + x, cy + y, ww, h, c); }
        if (i === st) tip = { x: cx + Math.min(x1 - 1, Math.floor(edge)), y: cy + y0 + Math.round((y1 - y0 - 1) * (0.5 + 0.5 * Math.sin(time * 16))), c };
      });
      if (tip) {
        // своя рука опущена — закрываем её рукавом (цвета кофты Мадины) и рисуем поднятую
        px(-1, -8, 2, 1, '#f2b632'); px(-1, -7, 2, 1, '#d08f1a');
        // всё считаем «вперёд» (u) и переводим в экранный x с учётом стороны
        const U = (u, w) => sgn > 0 ? u : -u - w;
        const tu = sgn > 0 ? tip.x : -tip.x - 1;
        const S = { u: 0.5, v: -9.5 }, L1 = 6, L2 = 6;
        let hx = tu - 2, hy = tip.y + 2, dx = hx - S.u, dy = hy - S.v, d = Math.hypot(dx, dy);
        if (d > L1 + L2 - 0.5) { const f = (L1 + L2 - 0.5) / d; hx = S.u + dx * f; hy = S.v + dy * f; dx *= f; dy *= f; d = L1 + L2 - 0.5; }
        const a = (d * d + L1 * L1 - L2 * L2) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
        let qx = -dy / d, qy = dx / d; if (qy < 0) { qx = -qx; qy = -qy; }     // локоть — вперёд и вниз, мимо лица
        const E = { u: S.u + dx / d * a + qx * hh, v: S.v + dy / d * a + qy * hh };
        const seg = (A, B, c) => { const n = Math.max(1, Math.ceil(Math.hypot(B.u - A.u, B.v - A.v))); for (let i = 0; i <= n; i++) { const t = i / n; px(U(Math.round(A.u + (B.u - A.u) * t - 1), 2), Math.round(A.v + (B.v - A.v) * t - 1), 2, 2, c); } };
        // кисть: от кулака к кончику на холсте
        { const n = Math.max(1, Math.ceil(Math.hypot(tu - hx, tip.y - hy))); for (let i = 0; i < n; i++) { const t = i / n; px(U(Math.round(hx + (tu - hx) * t), 1), Math.round(hy + (tip.y - hy) * t), 1, 1, P.woodD); } }
        px(tip.x, tip.y, 1, 1, tip.c);
        seg(S, E, '#d08f1a'); seg(E, { u: hx, v: hy }, '#f2b632');
        px(U(Math.round(hx - 1), 2), Math.round(hy - 1), 2, 2, P.skin);
      } else {
        // готово: отошла полюбоваться — над холстом звёздочка
        const sy = cy - 5 - Math.round(pr * 5);
        lx.globalAlpha = 1 - pr; px(cx + 3, sy, 2, 4, P.yellow); px(cx + 2, sy + 1, 4, 2, P.yellow); lx.globalAlpha = 1;
      }
    }
  }

  /* ---------- твой дом изнутри ---------- */
  // лёд: копия земли, где вода прудов перекрашена в лёд с царапинами от коньков (считается один раз)
  const iceCache = new WeakMap();
  function icy(img, tiles) {
    let c = iceCache.get(img);
    if (c) return c;
    c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    for (const [tx, ty] of tiles) {
      const d = x.getImageData(tx * T, ty * T, T, T), a = d.data;
      for (let i = 0; i < a.length; i += 4) {
        const r = a[i], g = a[i + 1], b = a[i + 2];
        if (!(b > r + 40 && b >= g)) continue; // только синие пиксели воды, берег не трогаем
        const L = (r + g + b) / 3, X = tx * T + (i / 4) % T, Y = ty * T + Math.floor(i / 4 / T);
        let v = L > 150 ? [196, 228, 246] : L > 120 ? [170, 211, 238] : [146, 191, 226];
        if ((X + Y * 2) % 37 === 0 || (X * 2 - Y + 400) % 53 === 0) v = [226, 243, 253]; // царапины от коньков
        a[i] = v[0]; a[i + 1] = v[1]; a[i + 2] = v[2];
      }
      x.putImageData(d, tx * T, ty * T);
    }
    iceCache.set(img, c);
    return c;
  }
  function iceGlint(tx, ty) {
    const ph = Math.sin(time * 1.3 + tx * 2.1 + ty * 3.7);
    if (ph < 0.93) return;
    const x = tx * T + 4 + (tx * 7 + ty * 3) % 8 - cam.x, y = ty * T + 5 + (tx + ty * 5) % 6 - cam.y;
    lx.fillStyle = '#ffffff'; lx.fillRect(x, y, 1, 1); if (ph > 0.97) { lx.fillRect(x - 1, y, 3, 1); lx.fillRect(x, y - 1, 1, 3); }
  }
  // каток вечером освещён прожекторами: холодный белый свет на весь лёд
  function floodlight(r) {
    const fx = r.x + r.w / 2 - cam.x, fy = r.y + r.h / 2 - cam.y;
    if (fx < -r.w || fx > VW + r.w || fy < -r.h || fy > VH + r.h) return;
    gx.save(); gx.globalCompositeOperation = 'source-over';
    gx.setTransform(1, 0, 0, r.h / r.w, fx, fy);
    const g = gx.createRadialGradient(0, 0, 10, 0, 0, r.w * 0.62);
    g.addColorStop(0, 'rgba(225,240,255,.5)'); g.addColorStop(0.7, 'rgba(225,240,255,.32)'); g.addColorStop(1, 'rgba(225,240,255,0)');
    gx.fillStyle = g; gx.fillRect(-r.w, -r.w, r.w * 2, r.w * 2);
    gx.restore();
  }
  // тёплые круги света под фонарями: рисуются в слой свечения до объектов, поэтому всё, что стоит перед фонарём, закрывает свет
  function lampPools(objs) {
    gx.save(); gx.globalCompositeOperation = 'source-over';
    for (const o of objs) {
      if (o.kind !== 'lamp') continue;
      const fx = o.x + 5 - cam.x, fy = o.sy + 1 - cam.y;
      if (fx < -60 || fx > VW + 60 || fy < -40 || fy > VH + 40) continue;
      gx.setTransform(1, 0, 0, 0.5, fx, fy);
      const g = gx.createRadialGradient(0, 0, 3, 0, 0, 44);
      g.addColorStop(0, 'rgba(255,214,120,.7)'); g.addColorStop(0.55, 'rgba(255,200,100,.28)'); g.addColorStop(1, 'rgba(255,200,100,0)');
      gx.fillStyle = g; gx.fillRect(-44, -44, 88, 88);
    }
    gx.restore();
  }
  function renderHome() {
    const s = CV.state, R = CV.homeRoom, m = s.minutes / 60;
    glowOn = false;
    cam.x = VW >= R.w ? Math.round((R.w - VW) / 2) : Math.round(Math.max(0, Math.min(R.w - VW, pl.x - VW / 2)));
    cam.y = VH >= R.h ? Math.round((R.h - VH) / 2) : Math.round(Math.max(0, Math.min(R.h - VH, pl.y - 10 - VH / 2)));
    lx.fillStyle = '#1a120c'; lx.fillRect(0, 0, VW, VH);
    lx.drawImage(R.img, -cam.x, -cam.y);
    // за окном — небо по времени суток
    const sky = m < 7.5 ? '#f6a76a' : m < 16.5 ? '#92d4f5' : m < 18.5 ? '#f6a76a' : m < 19.5 ? '#6f6fb8' : '#18224c';
    for (const [wx, wy, ww, wh] of [[52, 8, 12, 9], [66, 8, 12, 9], [52, 19, 12, 9], [66, 19, 12, 9]]) {
      lx.fillStyle = sky; lx.fillRect(wx - cam.x, wy - cam.y, ww, wh);
      if (m >= 19.5 && !CV.life.rain()) { lx.fillStyle = '#fff'; lx.fillRect(wx + 3 - cam.x, wy + 2 - cam.y, 1, 1); lx.fillRect(wx + 8 - cam.x, wy + 5 - cam.y, 1, 1); }
      else if (m < 16.5 && m >= 7.5) { lx.fillStyle = '#c9ecff'; lx.fillRect(wx + 1 - cam.x, wy + 1 - cam.y, 3, 1); }
      if (CV.life.rain()) { // за окном дождь: капли бегут по стеклу, в грозу стекло вспыхивает
        if (CV.life.storm() && (time % 9) < 0.12) { lx.fillStyle = 'rgba(235,240,255,.8)'; lx.fillRect(wx - cam.x, wy - cam.y, ww, wh); }
        lx.fillStyle = m >= 19.5 || m < 7.5 ? 'rgba(170,190,230,.8)' : 'rgba(90,120,170,.7)';
        for (let i = 0; i < 4; i++) {
          const dx = (i * 5 + wx) % (ww - 1), dy = Math.floor((time * 14 + i * 3.7 + wx * 0.3) % (wh + 2)) - 2;
          if (dy >= 0 && dy < wh - 1) lx.fillRect(wx + dx - cam.x, wy + dy - cam.y, 1, 2);
        }
      }
    }
    // кубки на полке — по числу значков
    const n = CV.ACH.filter(a => (s.ach || {})[a.id]).length;
    for (let i = 0; i < Math.min(16, n); i++) {
      const cx = 132 + (i % 8) * 4 - cam.x, cy = (i < 8 ? 11 : 25) - cam.y;
      lx.fillStyle = P.yellow; lx.fillRect(cx, cy, 3, 3); lx.fillStyle = P.yellowD; lx.fillRect(cx + 1, cy + 3, 1, 2); lx.fillRect(cx, cy + 5, 3, 1);
      lx.fillStyle = P.yellowL; lx.fillRect(cx, cy, 1, 1);
    }
    const F = CV.furniture, ft = performance.now() / 1000;
    F.drawWall(lx, cam, ft);
    const list = [{ sy: pl.y, player: true }, ...F.floorItems()];
    if (s.pet) list.push({ sy: pet.y, pet: true });
    list.sort((a, b) => a.sy - b.sy);
    for (const o of list) {
      if (o.f) F.drawFloor(lx, cam, ft, o.f);
      else if (o.pet) drawPet();
      else drawPlayer();
    }
    for (const p of particles) { lx.fillStyle = p.c; lx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), 1, 1); }
    if (m > 19) { lx.fillStyle = 'rgba(30,25,80,.22)'; lx.fillRect(0, 0, VW, VH); }
    if (m >= 17.5 && F.has('lamp')) { // тёплый круг от торшера
      const g = lx.createRadialGradient(46 - cam.x, 92 - cam.y, 2, 46 - cam.x, 100 - cam.y, 34);
      g.addColorStop(0, 'rgba(255,214,120,.38)'); g.addColorStop(1, 'rgba(255,214,120,0)');
      lx.fillStyle = g; lx.fillRect(10 - cam.x, 60 - cam.y, 72, 60);
    }
  }
  // реплика жителя — облачко над головой
  function bubble(text, x, y, fs, alpha) {
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    const words = text.split(' '), lines = [];
    let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > 18 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    if (cur) lines.push(cur);
    const lw = Math.max(...lines.map(l => ctx.measureText(l).width)), lh = fs * 1.45, pad = fs * 0.7;
    const w = lw + pad * 2, h = lines.length * lh + pad * 1.2, b = Math.max(2, Math.round(fs / 4));
    const X = Math.round(x - w / 2), Y = Math.round(y - h - fs * 0.8);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(X - b, Y - b, w + b * 2, h + b * 2);
    ctx.fillRect(Math.round(x - fs * 0.6) - b, Y + h, Math.round(fs * 1.2) + b * 2, Math.round(fs * 0.5) + b);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(X, Y, w, h);
    ctx.fillRect(Math.round(x - fs * 0.6), Y + h - 1, Math.round(fs * 1.2), Math.round(fs * 0.5));
    ctx.fillStyle = '#2b1a10'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, X + pad, Y + pad * 0.6 + lh * (i + 0.5) + 1));
    ctx.globalAlpha = 1;
  }
  const md = (a, n) => ((a % n) + n) % n;
  const seasonCache = new Map();
  function seasonal(img, se, ground) {
    if (se === 'summer') return img;
    let m = seasonCache.get(img); if (!m) seasonCache.set(img, m = {});
    return m[se] || (m[se] = CV.gfx.seasonize(img, se, ground));
  }
  /* ---------- дороги по сезонам: зимой снег, осенью листва, весной тающий снег и лужи, в дождь — лужи с кругами ---------- */
  const roadCache = new Map();
  const hsh = (x, y, k) => { let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y, c, k) => {
    const ix = Math.floor(x / c), iy = Math.floor(y / c); let fx = x / c - ix, fy = y / c - iy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const a = hsh(ix, iy, k), b = hsh(ix + 1, iy, k), cc = hsh(ix, iy + 1, k), d = hsh(ix + 1, iy + 1, k);
    return a + (b - a) * fx + (cc - a) * fy + (a - b - cc + d) * fx * fy;
  };
  const LEAVES = [[233, 115, 58], [195, 88, 36], [242, 182, 50], [168, 80, 42], [217, 154, 43]];
  function roadDecor(key, get, MW, MH, se, wet, skip, circ) {
    if (se === 'summer' && !wet) return null;
    const ck = key + '|' + se + '|' + (wet ? 1 : 0);
    const hit = roadCache.get(key); // храним по одному слою на карту: сезон или дождь сменились — рисуем заново
    if (hit && hit.ck === ck) return hit.out;
    const { PATH, COBBLE } = CV.TILE, PW = MW * T, PH = MH * T;
    const c = document.createElement('canvas'); c.width = PW; c.height = PH;
    const x = c.getContext('2d'), img = x.createImageData(PW, PH), d = img.data;
    const road = (tx, ty) => { const t = get(tx, ty); return (t === PATH || t === COBBLE) && !(skip && skip(tx, ty)); };
    const put = (X, Y, r, g, b, a) => { if (X < 0 || Y < 0 || X >= PW || Y >= PH) return; const i = (Y * PW + X) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; };
    // круглая площадь нарисована поверх травы: внутри круга — тоже дорога
    const inC = (X, Y, m) => !!circ && Math.hypot(X + 0.5 - circ.x, Y + 0.5 - circ.y) <= circ.r - m;
    const roadT = (tx, ty) => road(tx, ty) || inC(tx * T + 8, ty * T + 8, 8);
    const roadPx = (X, Y) => road(Math.floor(X / T), Math.floor(Y / T)) || inC(X, Y, 2);
    const mask = new Uint8Array(PW * PH); // 1 — снег, 2 — мокрый край у тающего снега
    const tiles = [];
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (road(tx, ty) || inC(tx * T + 8, ty * T + 8, -12)) tiles.push([tx, ty]);
    // снег наметает у обочин и пятнами по дороге; весной от него остаются серые островки
    if (se === 'winter' || se === 'spring') for (const [tx, ty] of tiles) {
      const own = road(tx, ty), nL = !roadT(tx - 1, ty), nR = !roadT(tx + 1, ty), nU = !roadT(tx, ty - 1), nD = !roadT(tx, ty + 1);
      for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
        const X = tx * T + px, Y = ty * T + py;
        if (!roadPx(X, Y)) continue;
        let e = 0;
        if (!own) e = Math.max(0, 1 - (circ.r - Math.hypot(X + 0.5 - circ.x, Y + 0.5 - circ.y)) / 7);
        else {
          if (nL) e = Math.max(e, 1 - px / 7); if (nR) e = Math.max(e, 1 - (15 - px) / 7);
          if (nU) e = Math.max(e, 1 - py / 7); if (nD) e = Math.max(e, 1 - (15 - py) / 7);
        }
        const v = (vnoise(X, Y, 9, 1) * 0.65 + vnoise(X, Y, 3, 2) * 0.35) * 0.85 + e * 0.8;
        if (se === 'winter') { if (v > 0.6) mask[Y * PW + X] = 1; }
        else if (v > 1.02) mask[Y * PW + X] = 1; else if (v > 0.9) mask[Y * PW + X] = 2;
      }
    }
    const puddles = [];
    if (se !== 'winter') for (const [tx, ty] of tiles) { // лужи: весной от талого снега, в дождь — везде
      const h = hsh(tx, ty, 5);
      if (h > (wet ? 0.2 : 0) + (se === 'spring' ? 0.1 : 0)) continue;
      const rx = 3 + Math.floor(hsh(tx, ty, 6) * 3), ry = rx > 4 ? 3 : 2;
      const cx = tx * T + 3 + rx + Math.floor(hsh(tx, ty, 7) * (10 - 2 * rx)), cy = ty * T + 4 + Math.floor(hsh(tx, ty, 8) * 8);
      puddles.push({ x: cx, y: cy, rx, ry, h });
      for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
        const q = (dx / rx) ** 2 + (dy / ry) ** 2, X = cx + dx, Y = cy + dy;
        if (q > 1 || !roadPx(X, Y) || mask[Y * PW + X] === 1) continue;
        if (dy === -ry + 1 && Math.abs(dx) <= rx - 3) put(X, Y, 214, 236, 250, 235);     // блик неба
        else if (q > 0.66) put(X, Y, 92, 136, 176, 225);
        else put(X, Y, 128, 178, 218, 225);
      }
    }
    for (const [tx, ty] of tiles) for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) {
      const X = tx * T + px, Y = ty * T + py, m = mask[Y * PW + X];
      if (!m && !roadPx(X, Y)) continue;
      if (m === 1) {
        const below = Y + 1 < PH && mask[(Y + 1) * PW + X] === 1, above = Y > 0 && mask[(Y - 1) * PW + X] === 1;
        if (se === 'winter') {
          if (!below) put(X, Y, 196, 212, 230, 255);
          else if (!above) put(X, Y, 255, 255, 255, 255);
          else if (hsh(X, Y, 9) < 0.03) put(X, Y, 255, 255, 255, 255);
          else put(X, Y, 238, 244, 251, 255);
        } else {
          if (!below) put(X, Y, 168, 178, 186, 240); else put(X, Y, 222, 229, 235, 240);
        }
      } else if (m === 2) put(X, Y, 70, 52, 34, 60);
      else if (se === 'winter' && hsh(X, Y, 3) < 0.035) put(X, Y, 250, 252, 255, 210); // позёмка
      else if (se === 'spring' && hsh(X, Y, 4) < 0.006) put(X, Y, 150, 196, 230, 220);  // капли талой воды
    }
    if (se === 'autumn') for (const [tx, ty] of tiles) { // опавшие листья, у обочин гуще
      const edge = !roadT(tx - 1, ty) || !roadT(tx + 1, ty) || !roadT(tx, ty - 1) || !roadT(tx, ty + 1);
      const n = Math.floor(hsh(tx, ty, 10) * 3) + (edge ? 2 : 0);
      for (let k = 0; k < n; k++) {
        const X = tx * T + 1 + Math.floor(hsh(tx, ty, 11 + k) * 13), Y = ty * T + 1 + Math.floor(hsh(tx, ty, 21 + k) * 13);
        const [r, g, b] = LEAVES[Math.floor(hsh(tx, ty, 31 + k) * LEAVES.length)];
        const flip = hsh(tx, ty, 41 + k) < 0.5;
        if (!roadPx(X, Y) || !roadPx(X + 1, Y + 1)) continue;
        put(X, Y, r, g, b, 255); put(X + 1, Y, r, g, b, 255); put(flip ? X : X + 1, Y + 1, r * 0.78, g * 0.72, b * 0.7, 255);
        if (k % 2) put(flip ? X + 2 : X - 1, Y - 1, r, g, b, 255);
      }
    }
    x.putImageData(img, 0, 0);
    const out = { img: c, puddles };
    roadCache.set(key, { ck, out });
    return out;
  }
  /* ---------- крыши: зимой снег и сосульки, весной сосульки тают и капают ---------- */
  // форма крыш из sprites.js: трапеция от top до карниза, труба и вывеска на скате
  const ROOF = {
    house: { top: 10, h: 36, l0: 15, dl: 12, eave: 47, ex: [3, 93], chim: [67, 3, 14, 7], sign: [37, 17, 22, 22], depth: 12 },
    hut: { top: 8, h: 26, l0: 13, dl: 11, eave: 35, ex: [2, 62], chim: [44, 1, 9, 7], sign: [24, 12, 16, 16], depth: 9 },
  };
  // насколько остались сосульки: зима — целиком, весной тают за неделю, к концу весны их нет
  function icicleLeft(se) {
    if (se === 'winter') return 1;
    if (se !== 'spring') return 0;
    return Math.round(Math.max(0, (CV.seasonLeft() - 1) / 6) * 0.85 * 5) / 5;
  }
  function roofVar(img, se) {
    const f = icicleLeft(se);
    if (!f) return null;
    const key = se === 'winter' ? 'w' : 's' + f;
    const cache = img._roof || (img._roof = {});
    if (cache[key]) return cache[key];
    const g = ROOF[img.roofKind], Wd = img.width, Hd = img.height;
    const c = document.createElement('canvas'); c.width = Wd; c.height = Hd;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const im = x.getImageData(0, 0, Wd, Hd), d = im.data, mask = new Uint8Array(Wd * Hd);
    const put = (X, Y, col) => { if (X < 0 || Y < 0 || X >= Wd || Y >= Hd) return; const i = (Y * Wd + X) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; mask[Y * Wd + X] = 1; };
    const inR = (X, Y, r) => X >= r[0] && X < r[0] + r[2] && Y >= r[1] && Y < r[1] + r[3];
    const SN = [238, 244, 251], SNW = [255, 255, 255], SND = [196, 213, 232], ICE = [223, 240, 253], ICED = [150, 192, 226];
    if (se === 'winter' || f >= 0.2) { // весной снег тает вместе с сосульками: тоньше, с проталинами, сероватый
      const melt = se === 'winter' ? 1 : f, lAt = Y => Math.round(g.l0 - (Y - g.top) / g.h * g.dl);
      const cov = new Uint8Array(Wd * Hd);
      for (let X = 0; X < Wd; X++) {
        const bump = Math.floor(hsh(X >> 2, 3, 61) * 4) - (hsh(X >> 3, 4, 60) < 0.35 ? 3 : 0), mound = melt > 0.7 ? 1 + Math.floor(hsh(X >> 1, 5, 62) * 2) : 0;
        if (melt < 1 && hsh(X >> 2, 6, 59) > melt + 0.35) continue; // проталины
        for (let Y = g.top - 3; Y <= g.top + Math.round(g.depth * Math.sqrt(melt)) + bump; Y++) {
          const l = Y < g.top ? g.l0 + (g.top - Y) + 1 : lAt(Y);
          if (X < l - (Y >= g.top ? 1 : 0) || X >= Wd - l + (Y >= g.top ? 1 : 0)) continue;
          if (Y < g.top - mound) continue;
          if (inR(X, Y, g.chim) || inR(X, Y, [g.sign[0] - 1, g.sign[1] - 1, g.sign[2] + 2, g.sign[3] + 2])) continue;
          cov[Y * Wd + X] = 1;
        }
      }
      // шапки на трубе и на вывеске
      if (melt > 0.5) for (const [r, hgt] of [[g.chim, 2], [g.sign, 2]]) for (let X = r[0]; X < r[0] + r[2]; X++) for (let k = 1; k <= hgt + (hsh(X, r[1], 63) < 0.4 ? 1 : 0); k++) cov[(r[1] - 2 + k) * Wd + X] = 1;
      for (let Y = 0; Y < Hd; Y++) for (let X = 0; X < Wd; X++) {
        if (!cov[Y * Wd + X]) continue;
        const up = Y > 0 && cov[(Y - 1) * Wd + X], dn = Y + 1 < Hd && cov[(Y + 1) * Wd + X];
        if (melt < 1) put(X, Y, !dn ? [170, 182, 194] : !up ? [236, 241, 245] : [218, 226, 233]); // мокрый весенний снег
        else put(X, Y, !dn ? SND : !up ? SNW : hsh(X, Y, 64) < 0.04 ? SNW : SN);
      }
      // снег на карнизе
      if (melt > 0.5) for (let X = g.ex[0]; X <= g.ex[1]; X++) if (hsh(X >> 1, 7, 65) > 0.2) put(X, g.eave - 2, hsh(X, 1, 66) < 0.5 ? SN : SNW);
    }
    // сосульки под карнизом
    const tips = [];
    for (let X = g.ex[0] + 2; X < g.ex[1] - 2; X += 3 + Math.floor(hsh(X, 9, 67) * 4)) {
      const L = Math.round((2 + Math.floor(hsh(X, 9, 68) * 6)) * f);
      if (L < 1) continue;
      for (let k = 0; k < L; k++) {
        put(X, g.eave + k, k === L - 1 ? SNW : ICE);
        if (k < L - 2 || (L <= 2 && k === 0)) put(X + 1, g.eave + k, ICED);
      }
      tips.push({ x: X, y: g.eave + L, h: hsh(X, 11, 69) });
    }
    // контур вокруг новых пикселей там, где они торчат над пустотой
    const OL = [43, 26, 16];
    for (let Y = 0; Y < Hd; Y++) for (let X = 0; X < Wd; X++) {
      if (!mask[Y * Wd + X]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = X + dx, ny = Y + dy; if (nx < 0 || ny < 0 || nx >= Wd || ny >= Hd) continue;
        const i = (ny * Wd + nx) * 4; if (d[i + 3] === 0) { d[i] = OL[0]; d[i + 1] = OL[1]; d[i + 2] = OL[2]; d[i + 3] = 255; }
      }
    }
    x.putImageData(im, 0, 0);
    return (cache[key] = { img: c, tips, spring: se === 'spring' });
  }
  // весной с сосулек капает: капля набухает на кончике и падает к земле
  function roofDrips(rv, o) {
    if (!rv || !rv.spring) return;
    const fall = o.sy - o.y - 2;
    for (let i = 0; i < rv.tips.length; i += 2) {
      const tp = rv.tips[i], ph = (time * 0.55 + tp.h * 7 + o.x * 0.013) % 1.4;
      const X = Math.round(o.x + tp.x - cam.x);
      if (ph < 0.35) { lx.fillStyle = 'rgba(140,196,236,.9)'; lx.fillRect(X, Math.round(o.y + tp.y - cam.y), 1, 1); continue; }
      if (ph > 1) continue;
      const Y = o.y + tp.y + ((ph - 0.35) / 0.65) ** 2 * (fall - tp.y);
      lx.fillStyle = '#8cc4ec'; lx.fillRect(X, Math.round(Y - cam.y), 1, 2);
    }
  }
  // осенью с деревьев слетают листья: кружатся и падают у ствола
  function leafFall(o) {
    for (let i = 0; i < 3; i++) {
      const h = hsh(Math.round(o.x), Math.round(o.y) + i, 70), ph = (time * (0.14 + h * 0.07) + h * 5 + i * 0.33) % 1;
      const sx = o.x + 1 + hsh(Math.round(o.x), i, 71) * 32, sy = o.y + 16 + h * 12; // слетают с краёв кроны
      const X = sx + Math.sin(time * 2 + h * 9 + i) * 5 * Math.min(1, ph * 3) + (sx < o.x + 17 ? -1 : 1) * ph * 8, Y = sy + ph * (o.sy - sy + 4);
      const col = LEAVES[Math.floor(h * LEAVES.length)], flip = Math.floor(time * 3 + h * 8) % 2;
      lx.globalAlpha = ph > 0.85 ? (1 - ph) / 0.15 : 1;
      const x0 = Math.round(X - cam.x), y0 = Math.round(Y - cam.y);
      lx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; lx.fillRect(x0, y0, 2, 2);
      lx.fillStyle = `rgb(${col[0] * 0.7 | 0},${col[1] * 0.65 | 0},${col[2] * 0.6 | 0})`; lx.fillRect(x0 + (flip ? 1 : 0), y0 + 1, 1, 1);
      lx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; lx.fillRect(x0 + (flip ? -1 : 2), y0 - 1 + flip, 1, 1);
    }
    lx.globalAlpha = 1;
  }
  // пляж у моря — песок, а не дорога: на нём ни снега, ни луж
  function beachTile(tx, ty) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = tx + dx, y = ty + dy; if (x >= 0 && y >= 0 && x < CV.MW && y < CV.MH && W.sea[y * CV.MW + x]) return true; }
    return false;
  }
  // дождь: по лужам расходятся круги
  function puddleRipples(rd) {
    if (!rd || !rd.puddles.length || !CV.life.rain()) return;
    for (const p of rd.puddles) {
      if (p.x - cam.x < -10 || p.x - cam.x > VW + 10 || p.y - cam.y < -10 || p.y - cam.y > VH + 10) continue;
      for (let j = 0; j < 2; j++) {
        const ph = (time * 0.8 + p.h * 17 + j * 0.5) % 1, r = 0.8 + ph * (p.rx - 0.8);
        lx.fillStyle = `rgba(230,244,255,${((1 - ph) * 0.75).toFixed(2)})`;
        for (let a = 0; a < 8; a++) lx.fillRect(Math.round(p.x + Math.cos(a * 0.785) * r - cam.x), Math.round(p.y + Math.sin(a * 0.785) * r * p.ry / p.rx - cam.y), 1, 1);
      }
    }
  }
  function weather(se) {
    if (se === 'summer') return;
    const n = se === 'winter' ? 80 : se === 'autumn' ? 22 : 16;
    const cols = se === 'winter' ? ['#ffffff', '#e4f0ff'] : se === 'autumn' ? ['#e9733a', '#c35824', '#f2b632'] : ['#f7a8c4', '#fbd3e2'];
    for (let i = 0; i < n; i++) {
      const h1 = md(i * 0.6180339 * 7.31, 1), h2 = md(i * 0.4142135 * 5.17, 1);
      const fall = se === 'winter' ? 12 + h2 * 10 : 16 + h1 * 10;
      const drift = se === 'winter' ? 3 : 14;
      const x = md(h2 * (VW + 40) + time * drift + Math.sin(time * 1.3 + i) * 5 - cam.x * 0.9, VW + 40) - 20;
      const y = md(h1 * (VH + 20) + time * fall - cam.y * 0.9, VH + 20) - 10;
      lx.fillStyle = cols[i % cols.length];
      if (se === 'winter') lx.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      else lx.fillRect(Math.round(x), Math.round(y), 2, 1 + (Math.floor(time * 3 + i) % 2));
    }
  }
  function fireflies(a) {
    for (let i = 0; i < 26; i++) {
      const h1 = md(i * 0.6180339 * 3.7, 1), h2 = md(i * 0.4142135 * 9.3, 1);
      const x = md(h2 * 2000 + Math.sin(time * 0.7 + i) * 14 - cam.x, VW + 20) - 10;
      const y = md(h1 * 1400 + Math.cos(time * 0.9 + i * 2) * 10 - cam.y, VH + 20) - 10;
      const g = (Math.sin(time * 2.3 + i * 1.7) + 1) / 2 * a;
      if (g < 0.15) continue;
      lx.fillStyle = `rgba(230,255,120,${g})`; lx.fillRect(Math.round(x), Math.round(y), 1, 1);
      lx.fillStyle = `rgba(230,255,120,${g * 0.3})`; lx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
  }
  function drawMineLights(o) {
    if (CV.life.alert() && Math.floor(time * 4) % 2) { // ночной алерт: мигает красная лампа
      const x = Math.round(o.x + 48 - cam.x), y = Math.round(o.y + 2 - cam.y);
      lx.fillStyle = P.ol; lx.fillRect(x - 3, y - 3, 6, 6); lx.fillStyle = '#ff3b3b'; lx.fillRect(x - 2, y - 2, 4, 4);
      if (glowOn) { gx.fillStyle = '#ff3b3b'; gx.fillRect(x - 6, y - 6, 12, 12); }
    }
    const cols = ['#4ef07a', '#ff5a5a', '#5ac8ff', '#ffd84a'];
    for (let i = 0; i < 9; i++) {
      const on = Math.sin(time * (2 + i % 3) + i * 1.9) > 0;
      if (!on) continue;
      lx.fillStyle = cols[i % 4];
      lx.fillRect(Math.round(o.x + 41 + (i * 5) % 14 - cam.x), Math.round(o.y + 61 + Math.floor(i / 3) * 6 - cam.y), 1, 1);
    }
  }
  function drawTerminal(o, s) {
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y);
    if (Math.floor(time * 2) % 2) { lx.fillStyle = '#7dff9a'; lx.fillRect(x + 6 + (s.codeLevel ? 5 : 0), y + 9, 2, 1); }
    if (s.talked.madina && !s.codeLevel) {
      const by = Math.round(y - 12 + Math.sin(time * 5) * 1.5), bx = x + 9;
      lx.fillStyle = P.ol; lx.fillRect(bx - 3, by - 1, 6, 11);
      lx.fillStyle = P.yellow; lx.fillRect(bx - 2, by, 4, 6); lx.fillRect(bx - 2, by + 7, 4, 2);
    }
  }
  // зимняя ёлка на месте фонтана: гирлянда из мигающих огоньков и звезда; ночью они светятся в слое свечения
  const YOLKA_L = (function () {
    const L = [];
    for (let i = 0; i < 5; i++) { // огоньки по диагонали каждого яруса
      const top = 4 + i * 10, n = 3 + i;
      for (let k = 0; k < n; k++) {
        const r = 5 + Math.round(k / Math.max(1, n - 1) * 9), hw = 3 + i * 4 + (8 + i * 0.5) * r / 16;
        L.push([Math.round(29 - hw * 0.85 + (k / Math.max(1, n - 1)) * hw * 1.7), top + r]);
      }
    }
    return L;
  })();
  function drawYolka(o) {
    const img = CV.spr.yolka, X = Math.round(o.x - cam.x), Y = Math.round(o.y - 32 - cam.y);
    lx.drawImage(img, X, Y);
    if (glowOn) occlude(img, X, Y);
    const C = ['#ff5a5a', '#f2c94c', '#5ac8ff', '#ff8fb1', '#7dff9a'], tick = Math.floor(time * 2.5);
    YOLKA_L.forEach(([lx0, ly0], i) => {
      const c = C[(i + tick) % 5];
      lx.fillStyle = c; lx.fillRect(X + lx0, Y + ly0, 2, 2);
      if (glowOn) { gx.globalCompositeOperation = 'source-over'; gx.fillStyle = c; gx.fillRect(X + lx0, Y + ly0, 2, 2); }
    });
    // звезда на макушке
    const star = (g, c, c2) => { if (g === lx) { g.fillStyle = P.ol; g.fillRect(X + 26, Y - 3, 7, 7); } g.fillStyle = c; g.fillRect(X + 27, Y - 2, 5, 5); g.fillRect(X + 29, Y - 5, 1, 2); g.fillRect(X + 24, Y, 2, 1); g.fillRect(X + 33, Y, 2, 1); g.fillStyle = c2; g.fillRect(X + 28, Y - 1, 2, 2); };
    star(lx, P.yellow, P.yellowL);
    if (glowOn) { gx.globalCompositeOperation = 'source-over'; star(gx, P.yellow, P.yellowL); }
  }
  function drawSpray(o) {
    const cx = o.x + 29 - cam.x, cy = o.y + 19 - cam.y;
    lx.fillStyle = P.waterL;
    for (let i = 0; i < 8; i++) {
      const t = (time * 1.4 + i / 8) % 1, side = i % 2 ? 1 : -1;
      const x = cx + side * (3 + t * 10), y = cy + (-6 * t + 22 * t * t) - 2;
      lx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  function labelPill(text, x, y, color, fs, dark) {
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    const w = ctx.measureText(text).width, pad = fs * 0.7, hgt = fs * 2;
    const X = Math.round(x - w / 2 - pad), Y = Math.round(y - hgt);
    const b = Math.max(2, Math.round(fs / 4));
    ctx.fillStyle = '#2b1a10'; ctx.fillRect(X - b, Y - b, w + pad * 2 + b * 2, hgt + b * 2);
    ctx.fillStyle = dark ? '#3a2718' : '#fbe7b5'; ctx.fillRect(X, Y, w + pad * 2, hgt);
    if (color) { ctx.fillStyle = color; ctx.fillRect(X, Y + hgt - b, w + pad * 2, b); }
    ctx.fillStyle = dark ? '#fbe7b5' : '#2b1a10';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, X + pad, Y + hgt / 2 + 1);
  }

  function renderLabels() {
    const fs = Math.max(8, Math.round(2.6 * S * (CV.dpr > 1 ? 1 : 1)));
    if (cave) {
      const left = cave.ores.filter(o => !o.gone).length;
      const fb = Math.round(Math.max(12 * CV.dpr, 3.2 * S)), touch = document.body.classList.contains('touch');
      // на телефоне снизу кнопки, поэтому подпись яруса — под верхними панелями
      const ref = document.querySelector(touch ? '.hud-time' : '#hotbar'), rr = ref ? ref.getBoundingClientRect() : null;
      const y = touch ? (rr ? rr.bottom * CV.dpr : 0) + fb * 2 + 10 * CV.dpr : (rr ? rr.top * CV.dpr : cv.height) - fb * 0.8 - 8 * CV.dpr;
      labelPill(CV.FLOORS[cave.floor].n + ' · руды: ' + left, cv.width / 2, y, '#b07a4a', fb, true);
    }
    if (home) {
      const fb = Math.round(Math.max(12 * CV.dpr, 3.2 * S));
      labelPill('Твой дом · день ' + CV.state.day, cv.width / 2, Math.max(fb * 3, (-cam.y - 6) * S), P.orange, fb, true);
    }
    for (const l of cave || home ? [] : area ? area.labels : W.labels) {
      if (l.winter && !CV.frozen()) continue; // надпись катка — только зимой
      const x = (l.x - cam.x) * S, y = (l.y - cam.y) * S;
      if (x < -300 || x > cv.width + 300 || y < -50 || y > cv.height + 100) continue;
      labelPill(l.text, x, l.below ? y + fs * 2 : y, l.color, fs);
    }
    const talkers = cave || home ? [] : area ? (area.walkers || []).concat(area.npcs) : NPCS;
    for (const v of talkers) {
      if (v.inside || !(v.sayT > 0)) continue;
      const x = (v.x - cam.x) * S, y = (v.y - (v.act === 'paint' || v.act === 'review' ? 30 : 27) - cam.y) * S - (target && target.npc === v && !CV.paused ? fs * 2.6 : 0);
      if (x < -200 || x > cv.width + 200 || y < -20 || y > cv.height + 200) continue;
      bubble(v.say, x, y, Math.round(Math.max(9 * CV.dpr, fs * 0.95)), Math.min(1, v.sayT / 0.3));
    }
    if (!cave && !home && !area) for (const v of CV.village.list) {
      if (v.inside || v.sayT <= 0) continue;
      const x = (v.x - cam.x) * S, y = (v.y - 27 - cam.y) * S - (target && target.npc === v && !CV.paused ? fs * 2.6 : 0);
      if (x < -200 || x > cv.width + 200 || y < -20 || y > cv.height + 200) continue;
      bubble(v.say, x, y, Math.round(Math.max(9 * CV.dpr, fs * 0.95)), Math.min(1, v.sayT / 0.3));
    }
    for (const f of floats) { // всплывающие «+N» над героем
      if (f.t < 0) continue;
      const k = f.t / 1.3, a = k > 0.7 ? (1 - k) / 0.3 : 1, sz = Math.max(1, Math.round(S * 0.6));
      const ic = CV.icons[f.icon], fsz = Math.round(Math.max(9 * CV.dpr, fs * 0.95));
      ctx.font = `${fsz}px "Press Start 2P", monospace`;
      const tw = ctx.measureText(f.text).width, iw = ic ? ic.width * sz : 0, gap = ic ? fsz * 0.4 : 0;
      const cx = (f.x - cam.x) * S, cy = (f.y - cam.y) * S - Math.sqrt(Math.min(1, k * 1.6)) * 14 * S;
      const x0 = Math.round(cx - (iw + gap + tw) / 2);
      ctx.globalAlpha = a;
      if (ic) ctx.drawImage(ic, x0, Math.round(cy - iw / 2), iw, iw);
      ctx.lineWidth = Math.max(2, fsz / 4); ctx.strokeStyle = '#2b1a10'; ctx.lineJoin = 'round';
      ctx.strokeText(f.text, x0 + iw + gap, Math.round(cy));
      ctx.fillStyle = f.c; ctx.fillText(f.text, x0 + iw + gap, Math.round(cy));
      ctx.globalAlpha = 1;
    }
    if (target && !CV.paused && !pl.act) {
      const lift = target.npc ? 30 : target.plot !== undefined ? 14 : 22;
      labelPill('E — ' + target.label, (target.x - cam.x) * S, (target.y - lift - cam.y) * S, null, fs, true);
    }
  }

  /* ---------- главное меню: сцена ---------- */
  let grassPat = null;
  /* персонаж в меню: гуляет, заходит в дома, машет, если на него нажать.
     Координаты по x — доли ширины экрана, чтобы сцена не ломалась при повороте телефона */
  const DOORS = [0.17, 0.83];
  // небо меню: солнце/луну можно перетащить; если опустить за горизонт — день сменится ночью
  // u — путь по дуге от левого края (восход) до правого (закат)
  const sk = { u: 0.22, x: 0, y: 0, night: false, drag: false, b: 1, ss: 0 };
  const TW = 0.16; // запас пути под горизонтом: сумерки и рассвет (~15 с)
  const SKY_DUR = { day: 90, night: 90 }; // секунд, пока солнце или луна над горизонтом
  const arcX = u => 0.08 + 0.84 * u, arcY = u => 0.72 - 0.62 * Math.sin(Math.PI * u);
  sk.x = arcX(sk.u); sk.y = arcY(sk.u);
  const SKY_DAY = ['#4aa9e6', '#55b1ea', '#62baee', '#70c3f1', '#80cbf3', '#92d4f5'];
  const SKY_SET = ['#4d63b8', '#6f6fb8', '#b07aa8', '#e8907e', '#f6a76a', '#fbc06a'];
  const SKY_NIGHT = ['#0a0f2c', '#0e1535', '#131b40', '#18224c', '#1e2a58', '#263466'];
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const lerpC = (A, B, t) => A.map((v, i) => v + (B[i] - v) * t);
  const rgb = A => `rgb(${A.map(Math.round).join(',')})`;
  const HOME = 0; // его дом — оранжевый, с ростком
  const mp = { f: 0.3, dir: 2, st: 'walk', tf: DOORS[1], go: 1, t: 0, yo: 0, house: -1, wave: 0, dizzy: 0, door: [0, 0], light: [0, 0], dim: [0, 0], asleep: false, waveAfter: false, dizzyAfter: false };
  function menuNext() {
    if (sk.night || sk.u > 0.9) { mp.tf = DOORS[HOME]; mp.go = HOME; mp.st = 'walk'; return; } // пора спать
    // после выхода из дома: чаще к другому дому, иногда погулять и постоять
    const other = mp.house >= 0 ? 1 - mp.house : (mp.f < 0.5 ? 1 : 0);
    if (Math.random() < 0.6) { mp.tf = DOORS[other]; mp.go = other; }
    else { mp.tf = 0.3 + Math.random() * 0.4; mp.go = -1; }
    mp.st = 'walk';
  }
  function updateMenu(dt) {
    const pxs = 22 / Math.max(1, VW);
    // небо
    if (!sk.drag) {
      sk.u += dt / (sk.night ? SKY_DUR.night : SKY_DUR.day);
      if (sk.u >= 1 + TW) { sk.u = -TW; sk.night = !sk.night; sk.x = arcX(-TW); sk.y = arcY(-TW); } // светило ушло — восходит следующее
      const k = Math.min(1, dt * 1.2); // после перетаскивания плавно возвращаемся на дугу
      sk.x += (arcX(sk.u) - sk.x) * k; sk.y += (arcY(sk.u) - sk.y) * k;
    }
    // высота светила: 1 — зенит, 0 — горизонт, меньше нуля — под горизонтом
    const el = (0.72 - sk.y) / 0.62;
    let tb = 0.08, tss = 0;
    if (!sk.night) {
      tb = 0.08 + 0.92 * Math.pow(clamp01((el + 0.3) / 1.3), 0.85);
      tss = 0.85 * (el < 0 ? clamp01(1 + el / 0.3) : clamp01(1 - el / 0.4)); // розовый рассвет и закат
    }
    const kb = Math.min(1, dt * 1.2);
    sk.b += (tb - sk.b) * kb; sk.ss += (tss - sk.ss) * kb;
    // ночь — пора спать: персонаж идёт домой вечером и выходит утром
    const bedtime = sk.night || sk.u > 0.9;
    if (mp.dizzy > 0) { mp.dizzy = Math.max(0, mp.dizzy - dt); return; }
    for (const i of [0, 1]) {
      mp.door[i] = Math.max(0, mp.door[i] - dt);
      const inHere = mp.st === 'inside' && mp.house === i;
      const lit = inHere && !mp.asleep;
      mp.light[i] = Math.max(0, Math.min(1, mp.light[i] + (lit ? dt * 2 : -dt * 1.5)));
      // уснул — через секунду гасит свет
      const sleeping = inHere && mp.asleep && mp.t < -1;
      mp.dim[i] = Math.max(0, Math.min(1, mp.dim[i] + (sleeping ? dt * 0.8 : -dt * 1.2)));
    }
    if (mp.wave > 0) {
      mp.wave -= dt;
      if (mp.wave <= 0) { mp.wave = 0; if (mp.st === 'idle') mp.t = Math.min(mp.t, 0.4); }
      return;
    }
    if (mp.st === 'walk') {
      if (bedtime && mp.go !== HOME) { mp.tf = DOORS[HOME]; mp.go = HOME; }
      const d = mp.tf - mp.f;
      if (Math.abs(d) <= pxs * dt * 1.2) {
        mp.f = mp.tf;
        if (mp.go >= 0) { mp.st = 'up'; mp.house = mp.go; mp.dir = 3; }
        else { mp.st = 'idle'; mp.t = 1.4 + Math.random() * 1.6; mp.dir = 0; }
      } else { mp.f += Math.sign(d) * pxs * dt; mp.dir = d > 0 ? 2 : 1; }
    } else if (mp.st === 'idle') {
      mp.t -= dt;
      if (mp.t < 0.9 && mp.t > 0.5) mp.dir = Math.sin(time * 3) > 0 ? 1 : 2; // осматривается
      else mp.dir = 0;
      if (bedtime) mp.t = 0;
      if (mp.t <= 0) { const h = bedtime ? HOME : mp.f < 0.5 ? 0 : 1; mp.tf = DOORS[h]; mp.go = h; mp.st = 'walk'; }
    } else if (mp.st === 'up') {
      mp.door[mp.house] = 0.5;
      mp.yo -= 16 * dt;
      if (mp.yo <= -16) {
        mp.yo = -16; mp.st = 'inside'; mp.t = 2.2 + Math.random() * 2.5;
        mp.asleep = bedtime && mp.house === HOME; if (mp.asleep) mp.t = 0;
      }
    } else if (mp.st === 'inside') {
      mp.t -= dt;
      if (mp.asleep) {
        // спит до утра; проснувшись, немного собирается и выходит
        if (!bedtime && sk.b > 0.3) { mp.asleep = false; mp.t = 1 + Math.random(); }
      } else if (mp.t <= 0) { mp.st = 'down'; mp.dir = 0; mp.door[mp.house] = 0.6; }
    } else if (mp.st === 'down') {
      mp.door[mp.house] = Math.max(mp.door[mp.house], 0.3);
      mp.yo += 16 * dt;
      if (mp.yo >= 0) {
        mp.yo = 0;
        if (mp.waveAfter) { mp.waveAfter = false; startWave(); }
        if (mp.dizzyAfter) { mp.dizzyAfter = false; mp.dizzy = 2; mp.wave = 0; }
        menuNext();
        if (mp.wave > 0) mp.dir = 0;
      }
    }
  }
  function skyHit(x, y) { return Math.hypot(x - VW * sk.x, y - VH * sk.y) < 34; }
  /* Солнце часто проходит за кнопками меню. Если палец лёг на кнопку поверх солнца и повёл в сторону,
     хватаем солнце, а нажатие кнопки отменяем. Короткое нажатие без движения — обычный клик по кнопке. */
  let skyPend = null, eatClick = false;
  document.addEventListener('pointerdown', e => {
    skyPend = null;
    if (mode !== 'menu' || ui.top() || e.target === cv) return;
    if (skyHit(e.clientX * CV.dpr / S, e.clientY * CV.dpr / S)) skyPend = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, true);
  document.addEventListener('pointermove', e => {
    if (!skyPend || e.pointerId !== skyPend.id || sk.drag) return;
    if (Math.hypot(e.clientX - skyPend.x, e.clientY - skyPend.y) > 8) {
      sk.drag = true; eatClick = true; cv.style.cursor = 'grabbing';
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
      sk.x = Math.max(0.03, Math.min(0.97, e.clientX * CV.dpr / S / VW)); sk.y = Math.max(0.03, Math.min(0.97, e.clientY * CV.dpr / S / VH));
    }
  }, true);
  const endPend = e => {
    if (!skyPend || e.pointerId !== skyPend.id) return;
    skyPend = null;
    if (sk.drag) { dropSky(); setTimeout(() => { eatClick = false; }, 400); }
  };
  document.addEventListener('pointerup', endPend, true);
  document.addEventListener('pointercancel', endPend, true);
  document.addEventListener('click', e => { if (eatClick) { eatClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
  // солнце ставим туда, где его не закрывают заголовок и кнопки меню
  cv.addEventListener('pointermove', e => {
    if (mode !== 'menu') { if (cv.style.cursor) cv.style.cursor = ''; return; }
    if (skyPend && !sk.drag) return;
    const x = e.clientX * CV.dpr / S, y = e.clientY * CV.dpr / S;
    if (sk.drag) { sk.x = Math.max(0.03, Math.min(0.97, x / VW)); sk.y = Math.max(0.03, Math.min(0.97, y / VH)); }
    else cv.style.cursor = skyHit(x, y) ? 'grab' : '';
  });
  function dropSky() {
    if (!sk.drag) return;
    sk.drag = false; cv.style.cursor = '';
    if (sk.y * VH > VH * 0.66 - 6) { // опустили за горизонт — сменить день и ночь
      sk.night = !sk.night;
      sk.u = -TW; sk.x = arcX(-TW); sk.y = arcY(-TW); // следующее светило восходит слева
      CV.sfx(sk.night ? 'sleep' : 'ok');
    } else sk.u = Math.max(0, Math.min(1, (sk.x - 0.08) / 0.84)); // продолжить путь с того места, где отпустили
  }
  cv.addEventListener('pointerup', dropSky);
  cv.addEventListener('pointercancel', dropSky);

  let taps = [];
  function startWave() { mp.wave = 1.8; mp.dir = 0; CV.sfx('ok'); }
  // нажатие на сцену меню
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'menu' || ui.top()) return;
    const x = e.clientX * CV.dpr / S, y = e.clientY * CV.dpr / S;
    if (skyHit(x, y)) { sk.drag = true; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; return; }
    const py = Math.round(VH * 0.84), feet = py + 12 + Math.round(mp.yo);
    const px = VW * mp.f;
    if (mp.st !== 'inside' && Math.abs(x - px) < 14 && y > feet - 30 && y < feet + 6) {
      const now = performance.now();
      taps = taps.filter(t => now - t < 900); taps.push(now);
      if (taps.length >= 3) { taps = []; mp.wave = 0; mp.dizzy = 2; shakeT = 0.3; CV.sfx('bad'); try { if (navigator.vibrate) navigator.vibrate(80); } catch (err) { /* нет вибрации */ } }
      else if (mp.dizzy <= 0) startWave();
      return;
    }
    if (mp.st === 'inside') {
      const hx = VW * DOORS[mp.house];
      if (Math.abs(x - hx) < 50 && y > py - 90 && y < py + 4) { mp.asleep = false; mp.t = 0; mp.waveAfter = true; }
    }
  });
  function renderMenu() {
    lx.imageSmoothingEnabled = false;
    const gy = Math.round(VH * 0.66);
    // небо: день, закат или ночь — зависит от того, где солнце (или луна)
    const bx = Math.round(VW * sk.x), by = Math.round(VH * sk.y);
    const day = clamp01((sk.b - 0.08) / 0.92);
    const ss = sk.ss;
    SKY_DAY.forEach((c, i) => {
      lx.fillStyle = rgb(lerpC(lerpC(hex(SKY_NIGHT[i]), hex(c), day), hex(SKY_SET[i]), ss));
      lx.fillRect(0, Math.floor(gy * i / SKY_DAY.length), VW, Math.ceil(gy / SKY_DAY.length) + 1);
    });
    // звёзды
    const sa = clamp01((0.45 - sk.b) / 0.35);
    if (sa > 0) for (let i = 0; i < 46; i++) {
      const x = Math.round(md(i * 0.6180339 * 977, 1) * VW), y = Math.round(md(i * 0.4142135 * 613, 1) * gy * 0.86);
      const tw = sa * (0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.7));
      lx.fillStyle = `rgba(255,250,220,${tw})`; lx.fillRect(x, y, 1, 1);
      if (i % 7 === 0) { lx.fillStyle = `rgba(255,250,220,${tw * 0.5})`; lx.fillRect(x - 1, y, 3, 1); lx.fillRect(x, y - 1, 1, 3); }
    }
    // солнце или луна (за холмами, если опустить ниже горизонта)
    if (sk.night) drawMoon(bx, by); else drawSun(bx, by, ss);
    // облака
    lx.globalAlpha = 0.25 + 0.75 * day;
    for (let i = 0; i < 5; i++) {
      const w = 34 + (i * 13) % 20, cx = ((i * 97 + time * (4 + i)) % (VW + 80)) - 40, cy = 18 + (i * 37) % Math.max(20, Math.round(gy * 0.45));
      cloud(Math.round(cx), Math.round(cy), w);
    }
    lx.globalAlpha = 1;
    // холмы: темнеют вместе с землёй
    const na = (1 - sk.b) * 0.62;
    const duskC = lerpC([14, 18, 60], [90, 40, 70], clamp01(ss / 0.85));
    hills(gy - 14, rgb(lerpC(hex('#8fd16c'), duskC, na)), 0.018, 10, 0);
    hills(gy - 4, rgb(lerpC(hex('#74c255'), duskC, na)), 0.03, 8, 2);
    // трава
    if (!grassPat) {
      const [c, x] = CV.gfx.mk(64, 64);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) CV.tiles.grass(x, i * 16, j * 16, i * 7 + j * 13 + 1);
      grassPat = lx.createPattern(c, 'repeat');
    }
    lx.fillStyle = grassPat; lx.fillRect(0, gy, VW, VH - gy);
    // тропа
    const py = Math.round(VH * 0.84);
    lx.fillStyle = P.path; lx.fillRect(0, py, VW, 18);
    lx.fillStyle = P.pathD; lx.fillRect(0, py, VW, 1); lx.fillRect(0, py + 17, VW, 1);
    for (let x = 0; x < VW; x += 7) { lx.fillStyle = (x * 13) % 3 ? P.pathL : P.pathD; lx.fillRect(x + (x % 5), py + 3 + (x * 7) % 12, 1, 1); }
    // дома и деревья
    const items = [
      { img: CV.spr.cottage, x: Math.round(VW * 0.17 - 48), y: py - 88 },
      { img: CV.spr.menuLib, x: Math.round(VW * 0.83 - 48), y: py - 88 },
      { img: CV.spr.trees[0], x: Math.round(VW * 0.32 - 17), y: py - 40, sh: 1 },
      { img: CV.spr.trees[1], x: Math.round(VW * 0.62 - 17), y: py - 38, sh: 1 },
      { img: CV.spr.trees[2], x: Math.round(VW * 0.96 - 17), y: py - 44, sh: 1 },
      { img: CV.spr.bushes[0], x: Math.round(VW * 0.03), y: py - 14 },
      { img: CV.spr.bushes[1], x: Math.round(VW * 0.7), y: py - 13 },
    ];
    // свет в окнах и дверях — в отдельном слое, чтобы его не затемняла ночь и закрывали деревья
    glowOn = true;
    if (glowC.width !== VW || glowC.height !== VH) { glowC.width = VW; glowC.height = VH; }
    gx.globalCompositeOperation = 'source-over'; gx.globalAlpha = 1; gx.clearRect(0, 0, VW, VH);
    const nightLight = clamp01((0.62 - sk.b) / 0.3);
    for (const it of items.slice(0, 2)) lx.drawImage(it.img, it.x, it.y);
    for (const i of [0, 1]) {
      const hx = items[i].x, hy = items[i].y;
      if (mp.door[i] > 0) {
        lx.fillStyle = '#2b1a10'; lx.fillRect(hx + 38, hy + 56, 20, 26);
        lx.fillStyle = '#6b4320'; lx.fillRect(hx + 38, hy + 56, 3, 26); lx.fillRect(hx + 55, hy + 56, 3, 26);
        gx.globalAlpha = 0.35 + 0.4 * nightLight; gx.fillStyle = '#ffc864'; gx.fillRect(hx + 41, hy + 66, 14, 16);
      }
      const L = Math.max(mp.light[i], nightLight) * (1 - mp.dim[i]);
      if (L > 0) { gx.globalAlpha = 0.75 * L; gx.fillStyle = '#ffd26e'; for (const wx of [17, 63]) gx.fillRect(hx + wx + 2, hy + 57, 12, 10); }
    }
    gx.globalAlpha = 1;
    for (const it of items.slice(2)) { if (it.sh) shadowAt(it.x + 17, it.y + 38, 12); lx.drawImage(it.img, it.x, it.y); occlude(it.img, it.x, it.y); }
    // персонаж
    if (mp.st !== 'inside') {
      const px = Math.round(VW * mp.f), feet = py + 12 + Math.round(mp.yo);
      const walking = mp.wave <= 0 && mp.dizzy <= 0 && (mp.st === 'walk' || mp.st === 'up' || mp.st === 'down');
      const ch = CV.chars.player;
      let fr, wob = 0;
      if (mp.dizzy > 0) {
        const spin = mp.dizzy > 1.1;
        fr = ch[spin ? [0, 2, 3, 1][Math.floor(time * 12) % 4] : 0][0];
        if (!spin) wob = Math.round(Math.sin(time * 14));
      } else fr = mp.wave > 0 ? ch.wave[Math.floor(time * 6) % 2] : ch[mp.dir][walking ? [1, 0, 2, 0][Math.floor(time * 7) % 4] : 0];
      shadowAt(px, feet, 6);
      lx.drawImage(fr, px - 9 + wob, feet - 25);
      occlude(fr, px - 9 + wob, feet - 25);
      if (mp.dizzy > 0) dizzyStars(px, feet - 28);
    }
    // забор
    const fy = py + 20;
    for (let x = 0; x < VW; x += 16) lx.drawImage(CV.spr.fenceH, x, fy);
    lx.fillStyle = '#5aa63d'; lx.fillRect(0, fy + 18, VW, VH - fy - 18);
    // сумерки и ночь на земле
    if (na > 0.01) { lx.fillStyle = `rgba(${duskC.map(Math.round).join(',')},${na})`; lx.fillRect(0, gy, VW, VH - gy); }
    lx.drawImage(glowC, 0, 0);
    glowOn = false;
    if (mp.st === 'inside' && mp.asleep && mp.dim[mp.house] > 0.3) {
      const h = items[mp.house];
      for (let k = 0; k < 3; k++) {
        const ph = (time * 0.4 + k / 3) % 1, n = 3 + Math.round(ph * 3);
        const zx = Math.round(h.x + 70 + ph * 16 + Math.sin(time * 2 + k * 2) * 2), zy = Math.round(h.y + 30 - ph * 30);
        lx.globalAlpha = Math.min(1, (1 - ph) * 1.6) * Math.min(1, mp.dim[mp.house] * 1.5);
        const z = (ox, oy) => {
          lx.fillRect(zx + ox, zy + oy, n + 1, 1); lx.fillRect(zx + ox, zy + oy + n, n + 1, 1);
          for (let j = 1; j < n; j++) lx.fillRect(zx + ox + n - j, zy + oy + j, 1, 1);
        };
        lx.fillStyle = P.ol; z(1, 1); z(-1, 0); z(1, 0); z(0, -1); z(0, 1);
        lx.fillStyle = '#fff4d6'; z(0, 0);
      }
      lx.globalAlpha = 1;
    }
  }
  function drawSun(cx, cy, ss) {
    if (ss > 0.2) { lx.fillStyle = `rgba(255,170,80,${0.25 * ss})`; lx.beginPath(); lx.arc(cx, cy, 26, 0, 7); lx.fill(); }
    for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) {
      const d = Math.hypot(x, y);
      if (d <= 15) { lx.fillStyle = d > 13.5 ? (ss > 0.4 ? '#e0602a' : '#f0a020') : d > 9 ? (ss > 0.4 ? '#ff9a3c' : '#ffd23f') : '#ffe680'; lx.fillRect(cx + x, cy + y, 1, 1); }
    }
  }
  function drawMoon(cx, cy) {
    lx.fillStyle = 'rgba(220,230,255,.12)'; lx.beginPath(); lx.arc(cx, cy, 22, 0, 7); lx.fill();
    for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
      const d = Math.hypot(x, y);
      if (d <= 12.5) { lx.fillStyle = d > 11.2 ? '#c9c4a0' : '#f3efd6'; lx.fillRect(cx + x, cy + y, 1, 1); }
    }
    lx.fillStyle = '#d9d3b0';
    for (const [x, y, r] of [[-4, -3, 3], [4, 3, 2], [-2, 6, 2], [5, -5, 1]]) { lx.beginPath(); lx.arc(cx + x + 0.5, cy + y + 0.5, r, 0, 7); lx.fill(); }
  }
  function dizzyStars(cx, cy) {
    for (let k = 0; k < 3; k++) {
      const a = time * 6 + k * 2.094, x = Math.round(cx + Math.cos(a) * 8), y = Math.round(cy + Math.sin(a) * 2.5);
      lx.fillStyle = P.ol; lx.fillRect(x - 2, y - 1, 5, 3); lx.fillRect(x - 1, y - 2, 3, 5);
      lx.fillStyle = P.yellow; lx.fillRect(x - 1, y, 3, 1); lx.fillRect(x, y - 1, 1, 3);
    }
  }
  function shadowAt(x, y, w) { lx.fillStyle = 'rgba(30,40,20,.22)'; lx.beginPath(); lx.ellipse(x, y, w, w * 0.38, 0, 0, 7); lx.fill(); }
  function cloud(x, y, w) {
    const h = Math.round(w * 0.32);
    const blobs = [[0.3, 0.55, 0.3], [0.55, 0.4, 0.34], [0.78, 0.6, 0.26]];
    for (let j = -2; j < h + 2; j++) for (let i = -2; i < w + 2; i++) {
      let inside = false, edge = false;
      for (const [bx, by, br] of blobs) {
        const d = Math.hypot((i - bx * w) / (br * w), (j - by * h) / (br * w * 0.8));
        if (d <= 1) inside = true; else if (d <= 1.12) edge = true;
      }
      if (j > h * 0.75 && inside) { lx.fillStyle = '#d8eefa'; lx.fillRect(x + i, y + j, 1, 1); continue; }
      if (inside) { lx.fillStyle = '#ffffff'; lx.fillRect(x + i, y + j, 1, 1); }
      else if (edge && j > h * 0.3) { lx.fillStyle = '#c4e2f4'; lx.fillRect(x + i, y + j, 1, 1); }
    }
  }
  function hills(base, col, f, amp, ph) {
    lx.fillStyle = col;
    for (let x = 0; x < VW; x++) {
      const y = Math.round(base - amp - Math.sin(x * f + ph) * amp - Math.sin(x * f * 2.7 + ph * 3) * amp * 0.4);
      lx.fillRect(x, y, 1, VH);
    }
  }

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
      labelPill(mp.dizzy > 0 ? 'Ой-ой-ой!' : sk.night || sk.u > 0.9 ? 'Спокойной ночи!' : 'Привет!', Math.round(VW * mp.f) * S, (Math.round(VH * 0.84) + 12 + mp.yo - 30) * S, P.orange, fs);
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
      const m = ui.open('ask', `<h3 class="px">Новая игра?</h3><p>Текущий прогресс будет удалён${net.acc ? ' и в аккаунте' : ''}.</p>
        <div class="row2"><button class="btn px" data-n>Отмена</button><button class="btn orange px" data-y>Начать</button></div>`);
      m.el.querySelector('[data-n]').onclick = () => ui.close(m);
      m.el.querySelector('[data-y]').onclick = () => { ui.close(m); CV.clearSave(); go(); };
    } else go();
  }
  // прогресс на устройстве, ещё не привязанный к аккаунту, можно забрать в аккаунт
  function adopt(s) { s.acc = net.uid; s.name = net.acc.nick; startGame(s); }
  // коротко о сохранении: день, очки, монеты и когда играли
  const saveInfo = s => `день ${s.day}, ${s.stars} очков, ${s.coins} монет` + (s.saved ? ` · ${new Date(s.saved).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}` : '');
  function afterAuth(r) {
    refreshMenu();
    if (r.conflict) { // и на устройстве, и в аккаунте есть игра — выбирает игрок
      const { local, remote } = r.conflict;
      const m = ui.open('ask', `<h3 class="px">Какую игру оставить?</h3>
        <p><b>В аккаунте ${CV.esc(net.acc.nick)}:</b> ${CV.esc(saveInfo(remote))}</p>
        <p><b>На этом устройстве:</b> ${CV.esc(saveInfo(local))}</p>
        <p class="hint">Вторая игра будет удалена.</p>
        <div class="row2"><button class="btn px" data-d>С устройства</button><button class="btn orange px" data-a>Из аккаунта</button></div>`, { closable: false });
      m.el.querySelector('[data-a]').onclick = () => { ui.close(m); CV.putSave(remote); startGame(CV.load()); };
      m.el.querySelector('[data-d]').onclick = () => { ui.close(m); adopt(local); };
      return;
    }
    if (r.hasSave) { const s = CV.load(); if (s) return startGame(s); }
    const local = CV.load();
    if (local && !local.acc) {
      const m = ui.open('ask', `<h3 class="px">Прогресс на устройстве</h3>
        <p>Здесь уже есть игра: день ${local.day}, ${local.stars} очков. Перенести её в аккаунт ${CV.esc(net.acc.nick)}?</p>
        <div class="row2"><button class="btn px" data-n>Начать заново</button><button class="btn orange px" data-y>Перенести</button></div>`, { closable: false });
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
    b.textContent = net.acc ? '👤 ' + net.acc.nick : 'Войти';
    $('#btn-continue').disabled = !CV.hasSave();
  }
  net.onChange(refreshMenu);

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
      setTimeout(() => ui.toast('Игра без аккаунта: рекорды не попадут в общую таблицу. Войди в меню → «Войти»', P.yellowD), 1200);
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
  $('#btn-settings').onclick = () => { CV.sfx('click'); ui.settings(); };

  toMenu();
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { /* перерисовка подписей с нужным шрифтом */ });
})();
