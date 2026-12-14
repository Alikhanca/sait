/* CapEdu Valley — жители долины: дома, работа, распорядок дня, разговоры, почта и твой дом */
(function () {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P;
  const MW = CV.MW, MH = CV.MH;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- кто живёт в долине ---------- */
  // wake — во сколько выходит из дома, off — конец смены, bed — когда идёт спать (в минутах от полуночи)
  const LIST = [
    { id: 'nurlan', name: _t("Нурлан"), job: _t("рыбак"), work: 'fish', bg: '#cfe4f2', wake: 7 * 60 + 10, off: 15 * 60 + 30, bed: 21 * 60 },
    { id: 'zhanar', name: _t("Жанар"), job: _t("пекарь"), work: 'bake', bg: '#fbe3c4', wake: 7 * 60 + 5, off: 17 * 60 + 30, bed: 21 * 60 + 10 },
    { id: 'aidos', name: _t("Айдос"), job: _t("почтальон"), work: 'post', bg: '#cfdcf5', wake: 7 * 60 + 50, off: 15 * 60 + 40, bed: 21 * 60 },
    { id: 'gulnara', name: _t("Гульнара"), job: _t("садовница"), work: 'garden', bg: '#d6efc0', wake: 7 * 60 + 40, off: 15 * 60, bed: 20 * 60 + 30 },
    { id: 'bauyrzhan', name: _t("Бауыржан"), job: _t("шахтёр"), work: 'mine', bg: '#ddd8e2', wake: 7 * 60 + 20, off: 16 * 60 + 30, bed: 20 * 60 + 40 },
    { id: 'serik', name: _t("Серик"), job: _t("лесоруб"), work: 'chop', bg: '#f5d0c6', wake: 7 * 60 + 30, off: 16 * 60, bed: 20 * 60 + 50 },
  ];
  const BY = {};
  for (const d of LIST) BY[d.id] = d;

  /* ---------- сетка проходимости и поиск пути ---------- */
  let free = null, reach = null, ready = false;
  const idx = (tx, ty) => ty * MW + tx;
  const center = (tx, ty) => ({ x: tx * T + 8, y: ty * T + 11 });
  const tileOf = (x, y) => [Math.floor(x / T), Math.floor((y - 3) / T)];
  const boxFree = (x, y) => !W.blocked(x - 5, y - 4, x + 5, y + 1);
  const ok = (tx, ty) => tx >= 0 && ty >= 0 && tx < MW && ty < MH && free[idx(tx, ty)] && reach[idx(tx, ty)];
  function buildGrid() {
    free = new Uint8Array(MW * MH); reach = new Uint8Array(MW * MH);
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) { const c = center(tx, ty); free[idx(tx, ty)] = boxFree(c.x, c.y) ? 1 : 0; }
    for (const [tx, ty] of W.pondTiles) free[idx(tx, ty)] = 0; // зимой пруд — лёд, но маршруты жителей его обходят в любой сезон
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (W.inMedeu(tx, ty)) free[idx(tx, ty)] = 0; // по катку жители не срезают
    const st = [[25, 23]]; reach[idx(25, 23)] = 1;
    while (st.length) {
      const [x, y] = st.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH || reach[idx(nx, ny)] || !free[idx(nx, ny)]) continue;
        reach[idx(nx, ny)] = 1; st.push([nx, ny]);
      }
    }
  }
  function nearestOk(tx, ty) {
    if (ok(tx, ty)) return [tx, ty];
    for (let r = 1; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++)
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(tx + dx, ty + dy)) return [tx + dx, ty + dy];
    return null;
  }
  // A* по клеткам: по тропинкам идти дешевле, чем по траве
  function findPath(sx, sy, gx, gy, av) {
    const s = nearestOk(sx, sy), g = nearestOk(gx, gy);
    if (!s || !g) return null;
    const N = MW * MH, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1);
    const heap = [];
    const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } }
      return top;
    };
    const si = idx(s[0], s[1]), gi = idx(g[0], g[1]);
    cost[si] = 0; push(si, 0);
    while (heap.length) {
      const [, i] = pop();
      if (i === gi) break;
      const x = i % MW, y = (i / MW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!ok(nx, ny)) continue;
        const t = W.tileAt(nx, ny), ni = idx(nx, ny);
        if (av && av.has(ni)) continue;
        const c = cost[i] + (t === 1 || t === 2 || t === 4 ? 1 : 2.4);
        if (c < cost[ni]) { cost[ni] = c; from[ni] = i; push(ni, c + Math.abs(nx - g[0]) + Math.abs(ny - g[1])); }
      }
    }
    if (from[gi] < 0 && gi !== si) return null;
    const out = [];
    for (let i = gi; i !== si; i = from[i]) out.push(center(i % MW, (i / MW) | 0));
    return out.reverse();
  }

  /* ---------- рабочие места и места для прогулок ---------- */
  const SPOT = {};
  function buildSpots() {
    const B = W.buildings, tileSpot = (x, y, dir) => { const t = nearestOk(...tileOf(x, y)); return t ? Object.assign(center(t[0], t[1]), { dir }) : null; };
    SPOT.fish = Object.assign(center(72, 16), { dir: 2 });
    SPOT.bake = Object.assign(center(30, 13), { dir: 0 });
    SPOT.mine = Object.assign(center(38, 39), { dir: 3 });
    // шахтёр: куча руды у обменника и скала у входа, которую он долбит киркой
    const cv = W.cave;
    W.orePile = { x: cv.x - 62, y: cv.y + 30, n: 0 };
    SPOT.pile = tileSpot(W.orePile.x + 36, W.orePile.y, 1);
    if (SPOT.pile) { SPOT.pile.dir = SPOT.pile.x < W.orePile.x ? 2 : 1; }
    SPOT.pick = [tileSpot(cv.x + 52, cv.y - 8, 1)].filter(s => s && Math.abs(s.y - (cv.y - 8)) < 12 && Math.abs(Math.abs(s.x - cv.x) - 52) < 10);
    for (const s of SPOT.pick) { s.dir = s.x < cv.x ? 2 : 1; s.hx = s.dir === 1 ? cv.x + 47 : cv.x - 47; if (!boxFree(s.hx, s.y)) s.hx = s.x; } // вплотную к скале
    SPOT.beds = W.beds.map(b => Object.assign(center(Math.floor(b.x / T), W.streetRow + 2), { dir: 0, bed: b }));
    // лесоруб: деревья на опушке леса, к которым можно подойти сбоку
    const trees = [];
    for (const o of W.objects) {
      if (o.kind !== 'tree') continue;
      const px = o.x + 17, py = o.sy;
      if (px < 48 * T || py < 31 * T) continue;
      for (const [dx, dir] of [[-13, 2], [13, 1]]) {
        const x = px + dx, y = py;
        if (!boxFree(x, y)) continue;
        // лесоруба должно быть видно: перед ним не стоит другое дерево
        if (W.objects.some(o2 => o2 !== o && o2.kind === 'tree' && o2.sy > y + 1 && o2.sy < y + 42 && Math.abs(o2.x + 17 - x) < 26)) continue;
        const t = tileOf(x, y);
        if (!ok(t[0], t[1])) continue;
        trees.push({ x, y, dir, tree: o, d: Math.hypot(px - 64 * T, py - W.streetRow * T) });
        break;
      }
    }
    trees.sort((a, b) => a.d - b.d);
    SPOT.chop = trees.slice(0, 8);
    // почтальон: доска объявлений → двери → твой почтовый ящик → обратно
    const door = (b, dir) => tileSpot(b.door.x, b.door.y + 8, dir == null ? 3 : dir);
    const H = W.huts;
    SPOT.post = [
      Object.assign(tileSpot(W.board.x, W.board.y + 14, 3), { say: _t("Так, что у нас сегодня…") }),
      door(B.bakery), door(B.mine), door(B.qalab), door(B.workshop),
      door(H.serik), door(H.bauyrzhan), door(H.gulnara), door(H.aidos), door(H.zhanar), door(H.nurlan),
      Object.assign(center(22, W.streetRow), { dir: 3, mailbox: true }),
      door(B.office), door(B.library),
    ].filter(Boolean);
    // куда ходят вечером
    SPOT.social = [
      [360, 302], [440, 302], [400, 314], [344, 262], [456, 262],    // у фонтана
      [1064, 267], [1040, 282],                                       // начало причала
      [470, 224], [500, 224],                                         // у пекарни
      [W.kiosk.x - 6, W.kiosk.y + 16], [W.board.x - 10, W.board.y + 16],
      [232, 860], [420, 939], [600, 955], [740, 939], [880, 955], [1040, 140], [1380, 668], // луг, улица, морской берег и пляж
      [190, 280], [610, 300],
    ].map(([x, y]) => tileSpot(x, y, 0)).filter(Boolean);
  }

  /* ---------- разговоры ---------- */
  // строки: [кто говорит — 0 или 1, текст]; {a}/{b} — имена, {me} — имя игрока
  const CHATS = [
    [[0, _t("Слышал, новенький учится программировать?")], [1, _t("Ага! Вчера видел, как {me} чинил сервер.")], [0, _t("Молодец. Долина растёт!")]],
    [[0, _t("Как день прошёл, {b}?")], [1, _t("Без багов! Ну, почти.")], [0, _t("Почти — это уже успех.")]],
    [[0, _t("Пойдём завтра на Demo Day смотреть?")], [1, _t("Конечно! Там всегда весело.")]],
    [[0, _t("Ты видел, как светится море вечером?")], [1, _t("Видел. Красота!")], [0, _t("Как монитор в тёмной теме.")]],
    [[0, _t("Говорят, в шахте нашли алмаз.")], [1, _t("Бауыржан опять хвастается?")], [0, _t("Нет, это был {me}!")]],
    [[0, _t("Чай с баурсаками — лучший ужин.")], [1, _t("Согласен. Особенно у Жанар.")]],
    [[0, _t("Я начал учить Python.")], [1, _t("И как?")], [0, _t("print(\"Привет\") уже работает!")], [1, _t("Отличное начало!")]],
    [[0, _t("Котика Байта сегодня видел?")], [1, _t("Он ходит за {me} хвостиком.")]],
    [[0, _t("Что такое «рекурсия»?")], [1, _t("Спроси меня ещё раз, что такое «рекурсия».")], [0, _t("Ха-ха, понял!")]],
    [[0, _t("Хороший вечер, {b}.")], [1, _t("Тихий. Даже ветра нет.")]],
    [[0, _t("Айдар говорит, главное — не бояться ошибок.")], [1, _t("Ошибки — это подсказки.")]],
    [[0, _t("Сколько у нас в долине жителей?")], [1, _t("Шесть соседей, менторы и {me}.")], [0, _t("И Байт!")]],
    [[0, _t("Завтра снова на работу.")], [1, _t("Зато любимую!")]],
    [[0, _t("Мне приснилось, что я — переменная.")], [1, _t("И какое у тебя было значение?")], [0, 'undefined…']],
  ];
  const PAIR = {
    'serik|zhanar': [[0, _t("Жанар, дрова для тандыра привёз!")], [1, _t("Спасибо, Серик! Держи баурсак.")]],
    'nurlan|zhanar': [[0, _t("Сегодня поймал трёх окуней!")], [1, _t("Испечём пирог с рыбой?")], [0, _t("Давай!")]],
    'aidos|zhanar': [[0, _t("Тебе письмо из города!")], [1, _t("Наверное, заказ на лепёшки.")]],
    'bauyrzhan|serik': [[0, _t("В шахте нужны крепкие подпорки.")], [1, _t("Будут! Сухой дуб — самое то.")]],
    'gulnara|serik': [[0, _t("Серик, опять дерево срубил?")], [1, _t("Старое! И саженец уже посадил.")], [0, _t("Тогда ладно. Полью его завтра.")]],
    'aidos|nurlan': [[0, _t("Нурлан, тебе журнал «Рыбалка»!")], [1, _t("О, свежий выпуск!")]],
    'bauyrzhan|gulnara': [[0, _t("Нашёл в шахте красивый кристалл.")], [1, _t("Положу в клумбу — будет блестеть!")]],
    'aidos|gulnara': [[0, _t("Гульнара, тебе семена по почте.")], [1, _t("Ура, весной посажу!")]],
    'bauyrzhan|nurlan': [[0, _t("Под землёй тоже есть озеро.")], [1, _t("А рыба там есть?")], [0, _t("Только слепая!")]],
    'aidos|bauyrzhan': [[0, _t("В шахту письма не ношу — там темно!")], [1, _t("Оставляй у входа.")]],
  };
  const SEASON_CHAT = {
    winter: [[0, _t("Ну и снег сегодня!")], [1, _t("Зато в пекарне тепло.")]],
    spring: [[0, _t("Деревья зацвели!")], [1, _t("Весна — время новых проектов.")]],
    summer: [[0, _t("Вечером опять светлячки.")], [1, _t("Как пиксели на экране!")]],
    autumn: [[0, _t("Листья летят прямо в лицо!")], [1, _t("Осень — время учиться.")]],
  };
  const HELLO = [[_t("Привет, {b}!"), _t("Привет-привет!")], [_t("Доброе утро, {b}!"), _t("И тебе!")], [_t("Как дела, {b}?"), _t("Отлично!")], [_t("{b}, привет!"), _t("Хорошего дня!")]];
  const HELLO_ME = [_t("Привет, {me}!"), _t("О, {me}! Хорошего дня!"), _t("Здравствуй, {me}!"), _t("{me}, как учёба?")];

  const fill = (t, a, b) => t.replace(/\{a\}/g, a ? a.name : '').replace(/\{b\}/g, b ? b.name : '').replace(/\{me\}/g, (CV.state && CV.state.name) || _t("новичок"));
  function say(v, text, t) { v.say = text; v.sayT = t || Math.min(4.5, 1.8 + text.length * 0.05); }

  /* ---------- состояние жителей ---------- */
  const vs = LIST.map(d => Object.assign({ x: 0, y: 0, dir: 0, moving: false, anim: 0, inside: 'home', path: [], task: null, mode: '', say: '', sayT: 0, chat: null, cool: 0, wait: 0, act: '', actT: 0, ci: 0 }, d));
  const greetCool = {};
  let chats = [];
  const home = v => W.huts[v.id];
  const doorStep = v => ({ x: home(v).door.x, y: home(v).door.y + 2 });

  function mode(v, m) {
    if (m < v.wake || m >= v.bed) return 'home';
    if (m < v.off) return 'work';
    return CV.life.rain() ? 'home' : 'free'; // в дождь после работы — сразу домой
  }
  function goTo(v, spot, then, tail) {
    const [sx, sy] = tileOf(v.x, v.y), [gx, gy] = tileOf(spot.x, spot.y);
    const p = findPath(sx, sy, gx, gy);
    if (!p) { v.task = { t: 'stay', time: 3 }; return false; }
    if (tail) p.push(...tail);
    v.path = p; v.task = { t: 'go', then }; return true;
  }
  // кто стоит на пути: игрок или другой житель (если уже касаемся и отходим — не мешает)
  function blocker(v, ax, ay, pl) {
    // менторы тоже ходят у своих домов — их обходим так же, как жителей
    for (const o of (pl ? [pl, ...vs] : vs).concat((CV.village.bodies || []).filter(b => !b.inside))) {
      if (o === v || o.inside || (o !== pl && v.ghostT > 0)) continue;
      if (CV.bodyBlocks(v.x, v.y, ax, ay, o)) return o;
    }
    return null;
  }
  // обход: новый путь до той же цели, клетки под препятствием считаются занятыми
  function detour(v, blk) {
    const dest = v.path[v.path.length - 1];
    if (!dest) return;
    const av = new Set();
    for (const [ox, oy] of [[-6, 0], [6, 0], [0, -4], [0, 2]]) { const [tx, ty] = tileOf(blk.x + ox, blk.y + oy); av.add(idx(tx, ty)); }
    const [sx, sy] = tileOf(v.x, v.y);
    av.delete(idx(sx, sy));
    const [gx, gy] = tileOf(dest.x, dest.y);
    if (av.has(idx(gx, gy))) return; // цель занята — просто подождём
    const p = findPath(sx, sy, gx, gy, av);
    if (!p) return;
    while (p.length && CV.bodyHit(p[0].x, p[0].y, blk.x, blk.y)) p.shift();
    const c = p[p.length - 1];
    if (!c || c.x !== dest.x || c.y !== dest.y) p.push(dest);
    v.path = p;
  }
  function stay(v, time, act, dir, done) { v.task = { t: 'stay', time, done, dir }; v.act = act || ''; if (dir != null) v.dir = dir; }

  /* ---------- деревья растут: срубленное дерево → пень → саженец → взрослое ---------- */
  // время в игровых минутах с начала игры; в state.trees хранится, когда срубили дерево
  const STUMP = 240, GROW = 2160; // 4 часа пень, потом саженец растёт полтора игровых дня
  const now = () => CV.state.day * 1440 + CV.state.minutes;
  const tkey = o => Math.round(o.x) + ':' + Math.round(o.sy);
  function treeAge(o) { const t = CV.state && CV.state.trees && CV.state.trees[tkey(o)]; return t == null ? -1 : now() - t; }
  // насколько дерево выросло: -1 — взрослое, 0 — пень, 0..1 — саженец растёт
  function treeGrow(o) {
    const a = treeAge(o);
    if (a < 0) return -1;
    if (a < STUMP) return 0;
    const g = (a - STUMP) / GROW;
    if (g >= 1) { delete CV.state.trees[tkey(o)]; return -1; }
    return Math.max(0.01, g);
  }
  function fell(v, s) {
    const st = CV.state;
    st.trees = st.trees || {};
    st.trees[tkey(s.tree)] = now();
    s.tree.fall = { at: performance.now() / 1000, dir: s.dir === 1 ? -1 : 1 };
    st.felled = (st.felled || 0) + 1;
    say(v, _t("Береги-и-ись!"), 2);
    v.tree = null;
    stay(v, 4, 'idle', s.dir, () => {
      say(v, pick([_t("Срубил одно — посажу новое!"), _t("Старое дерево — в дрова, на его месте вырастет новое."), _t("Отличные брёвна для тандыра!")]));
      stay(v, 3, 'idle');
    });
  }
  // клумбы: цветы подрастают, когда их поливают, и понемногу вянут без воды
  let bedClock = 0;
  function bedsTick() {
    const t = now(), d = bedClock ? t - bedClock : 0;
    bedClock = t;
    if (d <= 0) return;
    for (const b of W.beds) { if (b.lv == null) b.lv = 0.75; b.lv = Math.max(0, b.lv - d / 1200); }
  }
  function leave(v) { // выходит из дома или из шахты
    const p = v.inside === 'mine' ? { x: W.cave.x, y: W.cave.y + 6 } : doorStep(v);
    v.x = p.x; v.y = p.y; v.inside = null; v.dir = 0;
  }
  function endChat(c) {
    chats = chats.filter(x => x !== c);
    for (const v of [c.a, c.b]) { v.chat = null; v.task = null; v.cool = rnd(14, 30); v.act = ''; }
  }

  // выбрать следующее дело
  function think(v) {
    v.act = '';
    if (v.mode === 'home') {
      return goTo(v, center(Math.floor(home(v).door.x / T), W.streetRow), () => { v.inside = 'home'; v.task = null; }, [doorStep(v)]);
    }
    if (v.mode === 'work') {
      const w = v.work;
      if (w === 'fish') return goTo(v, SPOT.fish, () => stay(v, rnd(25, 50), 'fish', SPOT.fish.dir));
      if (w === 'bake') return goTo(v, SPOT.bake, () => stay(v, rnd(20, 40), 'bake', SPOT.bake.dir));
      if (w === 'mine') {
        // полная вагонетка — к куче у обменника; иногда долбит скалу у входа; потом снова в шахту
        if (v.cart === 'full' && SPOT.pile) return goTo(v, SPOT.pile, () => stay(v, 2.4, 'dump', SPOT.pile.dir, () => dump(v)));
        if (v.cart && SPOT.pick.length && v.ci++ % 2 === 0) {
          const s = pick(SPOT.pick);
          return goTo(v, s, () => stay(v, rnd(9, 14), 'pick', s.dir, () => { if (Math.random() < 0.5) say(v, pick([_t("Крепкая порода!"), _t("Тут жила серебра, точно!"), _t("Уф, обратно под землю.")])); }), [{ x: s.hx, y: s.y }]);
        }
        return goTo(v, SPOT.mine, () => { v.inside = 'mine'; v.inT = rnd(18, 30); v.task = null; v.cart = null; }, [{ x: W.cave.x, y: W.cave.y + 22 }, { x: W.cave.x, y: W.cave.y + 4 }]); // ко входу — снизу, спиной к нам
      }
      if (w === 'chop' && SPOT.chop.length) {
        // рубит только взрослые деревья, и не больше трёх за раз: лес должен успевать вырасти
        const grown = SPOT.chop.filter(c => treeGrow(c.tree) < 0);
        const cut = SPOT.chop.length - grown.length;
        if (!grown.length) return goTo(v, pick(SPOT.social), () => stay(v, rnd(6, 10), 'idle'));
        const s = grown[v.ci++ % grown.length];
        const big = cut < 3 && Math.random() < 0.6;
        return goTo(v, s, () => {
          if (treeGrow(s.tree) >= 0) return stay(v, 2, 'idle');
          v.tree = s.tree;
          stay(v, rnd(14, 22), 'chop', s.dir, () => { if (big) fell(v, s); else v.tree = null; });
        });
      }
      if (w === 'garden') {
        const s = SPOT.beds[v.ci++ % SPOT.beds.length];
        // встаёт чуть левее клумбы: лейка в правой руке, струя из носика падает прямо на цветы
        return goTo(v, s, () => { v.flower = s.bed; stay(v, rnd(6, 9), 'water', s.dir, () => { v.flower = null; v.act = ''; }); }, [{ x: s.bed.x - 14, y: s.y }]);
      }
      if (w === 'post') {
        const s = SPOT.post[v.ci++ % SPOT.post.length];
        return goTo(v, s, () => {
          stay(v, 2.6, 'post', s.dir);
          if (s.mailbox) deliver(v); else if (s.say) say(v, s.say); else if (Math.random() < 0.35) say(v, pick([_t("Почта!"), _t("Вам письмо!"), _t("Распишитесь!"), _t("Свежая газета!")]));
        });
      }
    }
    // свободное время: позвать кого-нибудь поболтать или погулять
    const mates = vs.filter(o => o !== v && o.mode === 'free' && !o.inside && !o.chat && o.cool <= 0 && !(o.task && o.task.t === 'wait') && Math.hypot(o.x - v.x, o.y - v.y) < 900);
    if (v.cool <= 0 && mates.length && Math.random() < 0.7) {
      const o = pick(mates);
      o.task = { t: 'wait', time: 30, who: v }; o.path = [];
      v.task = null;
      if (goTo(v, o, null)) { v.task.meet = o; return; }
      o.task = null;
    }
    // чаще идут туда, где уже кто-то гуляет: так и встречаются
    const near = vs.filter(o => o !== v && o.mode === 'free' && !o.inside);
    const f = pick(near.length ? near : vs);
    const s = near.length && Math.random() < 0.5 ? SPOT.social.slice().sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[Math.floor(Math.random() * 2)] : pick(SPOT.social);
    return goTo(v, s, () => stay(v, rnd(4, 9), 'idle'));
  }

  function dump(v) {
    const p = W.orePile;
    v.cart = 'empty';
    p.n = Math.min(10, p.n + 1);
    p.at = performance.now() / 1000;
    if (CV.game.sparkle) CV.game.sparkle(p.x, p.y - 6, ['#2a2630', '#d9733a', '#b8a08a', '#d8dde6', P.yellow], 14);
    CV.sfx && Math.hypot(CV.game.player.x - p.x, CV.game.player.y - p.y) < 160 && CV.sfx('rock');
    say(v, pick([_t("Бахыт, принимай руду!"), _t("Ещё вагонетка!"), _t("Медь, железо и немного золота."), _t("Куча растёт!")]));
  }

  function startChat(a, b, lines) {
    if (a.chat || b.chat) return;
    if (!lines) {
      const k = [a.id, b.id].sort().join('|');
      const se = CV.season().id;
      lines = PAIR[k] && Math.random() < 0.6 ? PAIR[k] : Math.random() < 0.2 ? SEASON_CHAT[se] : pick(CHATS);
      if (PAIR[k] && lines === PAIR[k] && k.split('|')[0] !== a.id) [a, b] = [b, a];
    }
    const c = { a, b, lines, i: -1, t: 0 };
    a.chat = b.chat = c; a.path = []; b.path = [];
    a.task = b.task = { t: 'chat' }; a.act = b.act = 'talk';
    face(a, b); face(b, a);
    chats.push(c);
  }
  function face(v, o) { v.dir = Math.abs(o.x - v.x) > Math.abs(o.y - v.y) ? (o.x < v.x ? 1 : 2) : (o.y < v.y ? 3 : 0); }

  /* ---------- шаг симуляции ---------- */
  function update(dt, m, pl) {
    if (!ready || !CV.state) return;
    bedsTick();
    for (const v of vs) {
      v.sayT = Math.max(0, v.sayT - dt); v.cool = Math.max(0, v.cool - dt); v.actT += dt;
      if (v.faceT > 0 && (v.faceT -= dt) <= 0 && v.task && v.task.t === 'stay' && v.task.dir != null) v.dir = v.task.dir; // поговорили — снова к скале, клумбе, дереву
      const want = mode(v, m);
      if (want !== v.mode) {
        const was = v.mode;
        v.mode = want;
        if (v.chat) endChat(v.chat);
        v.task = null; v.path = []; v.cart = null;
        if (v.inside && !(want === 'home' && v.inside === 'home')) leave(v);
        if (was === 'work' && want === 'free' && !v.inside) say(v, pick([_t("Смена окончена!"), _t("Ух, поработали!"), _t("Пора отдохнуть.")]));
        if (want === 'home' && !v.inside) say(v, pick([_t("Пора спать!"), _t("Доброй ночи!"), _t("Домой, домой…")]));
      }
      if (v.inside) {
        v.moving = false;
        // шахтёр через время выкатывает из шахты полную вагонетку
        if (v.inside === 'mine' && v.mode === 'work' && !CV.village.underground && (v.inT = (v.inT || 0) - dt) <= 0) { leave(v); v.cart = 'full'; v.task = null; v.dir = 0; say(v, pick([_t("Вагонетка полная!"), _t("Свежая руда!"), _t("Посторонись!")])); }
        continue;
      }
      const tk = v.task;
      if (!tk) { think(v); continue; }
      if (tk.t === 'go') {
        if (tk.meet && (tk.meet.chat || tk.meet.inside || tk.meet.mode !== 'free')) { v.task = null; continue; }
        if (tk.meet && Math.hypot(tk.meet.x - v.x, tk.meet.y - v.y) < 20) { startChat(v, tk.meet); continue; }
        const n = v.path[0];
        if (!n) { v.moving = false; const f = tk.then; v.task = null; if (f) f(); continue; }
        const dx = n.x - v.x, dy = n.y - v.y, d = Math.hypot(dx, dy);
        const sp = (v.work === 'post' && v.mode === 'work' ? 36 : 30) * dt;
        // хитбоксы: не проходит сквозь игрока и других жителей — останавливается, потом обходит
        v.detT = Math.max(0, (v.detT || 0) - dt); v.ghostT = Math.max(0, (v.ghostT || 0) - dt);
        const la = Math.min(d, 4) / (d || 1), blk = blocker(v, v.x + dx * la, v.y + dy * la, pl);
        if (blk) {
          v.wait += dt; v.moving = false;
          if (Math.hypot(blk.x - v.x, blk.y - v.y) < 30) face(v, blk);
          if (blk === pl && v.wait > 0.8 && v.wait - (v.askW == null ? -99 : v.askW) > 8 && v.sayT <= 0) { v.askW = v.wait; say(v, pick([_t("Можно пройти?"), _t("Ой, извини!"), _t("Посторонись, пожалуйста!"), _t("Пропустишь?")]), 1.8); }
          if (v.wait > 0.9 && !v.detT) { v.detT = 2; detour(v, blk); }
          if (blk !== pl && v.wait > 6) { v.ghostT = 1.5; v.wait = 0; } // крайний случай: два жителя застряли лоб в лоб
          continue;
        }
        v.wait = 0; v.askW = null;
        if (d <= sp) { v.x = n.x; v.y = n.y; v.path.shift(); } else { v.x += dx / d * sp; v.y += dy / d * sp; }
        if (d > 0.01) v.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
        v.moving = true; v.anim += dt * 6;
        continue;
      }
      v.moving = false;
      if (tk.t === 'stay') { tk.time -= dt; if (tk.time <= 0) { v.task = null; if (tk.done) tk.done(); } else workTick(v, dt); }
      else if (tk.t === 'wait') { tk.time -= dt; if (tk.who) face(v, tk.who); if (tk.time <= 0 || !tk.who || tk.who.mode !== 'free') v.task = null; }
    }
    // разговоры по ролям
    for (const c of chats.slice()) {
      c.t -= dt;
      if (c.t > 0) continue;
      c.i++;
      if (c.i >= c.lines.length) { endChat(c); continue; }
      const [who, text] = c.lines[c.i], sp = who ? c.b : c.a, other = who ? c.a : c.b;
      say(sp, fill(text, sp, other));
      c.t = sp.sayT + 0.25;
    }
    // встретились на дороге — здороваются, не останавливаясь
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const a = vs[i], b = vs[j];
      if (a.inside || b.inside || a.chat || b.chat || a.sayT > 0 || b.sayT > 0) continue;
      if (Math.hypot(a.x - b.x, a.y - b.y) > 24) continue;
      // вечером, если оба свободны, — остановятся поболтать
      if (a.mode === 'free' && b.mode === 'free' && a.cool <= 0 && b.cool <= 0) { startChat(a, b); continue; }
      const k = a.id + b.id;
      if ((greetCool[k] || 0) > performance.now()) continue;
      greetCool[k] = performance.now() + 90000;
      const [l1, l2] = pick(HELLO);
      say(a, fill(l1, a, b), 1.8);
      setTimeout(() => say(b, fill(l2, b, a), 1.8), 900);
    }
    // здороваются с тобой
    if (pl) for (const v of vs) {
      if (v.inside || v.chat || v.sayT > 0 || Math.hypot(pl.x - v.x, pl.y - v.y) > 44) continue;
      if ((v.helloT || 0) > performance.now()) continue;
      v.helloT = performance.now() + 120000;
      say(v, fill(v.work === 'bake' && v.mode === 'work' ? _t("Свежие баурсаки, {me}!") : pick(HELLO_ME), v));
    }
    // флажок почтового ящика
    W.mailboxObj.img = CV.spr.mailbox[hasMail() ? 1 : 0];
  }
  // за работой: изредка что-то говорят и показывают результат
  function workTick(v, dt) {
    if (v.act === 'fish' && v.actT > 9 && Math.random() < dt * 0.08) {
      v.actT = 0; v.catch = 1.2; v.got = Math.random() < 0.65;
      if (v.got) v.fishN = (v.fishN || 0) + 1;
      if (Math.random() < 0.6) say(v, v.got ? pick([_t("Есть!"), _t("Ого, какой окунь!"), _t("Клюёт!"), _t("В ведро его!")]) : pick([_t("Эх, сорвалась…"), _t("Ушла, хитрая!")]));
    }
    if (v.catch) v.catch = Math.max(0, v.catch - dt);
    // садовница поливает — цветы подрастают на глазах
    if (v.act === 'water' && v.flower) {
      const b = v.flower, was = b.lv == null ? 0.75 : b.lv;
      b.lv = Math.min(1, was + dt * 0.12);
      if (was < 0.66 && b.lv >= 0.66 && CV.game.sparkle) CV.game.sparkle(b.x, b.y - 8, [P.pinkL, P.yellowL, P.white], 10);
    }
    if (v.act === 'chop' && v.actT > 14 && Math.random() < dt * 0.06) { v.actT = 0; say(v, pick([_t("Тук-тук!"), _t("Отличные дрова будут."), _t("Ещё пара ударов…")])); }
    if (v.act === 'water' && v.actT > 8 && Math.random() < dt * 0.05) { v.actT = 0; say(v, pick([_t("Пейте, цветочки!"), _t("Красота растёт!"), _t("Ещё немного воды…")])); }
    if (v.act === 'bake' && v.actT > 16 && Math.random() < dt * 0.05) { v.actT = 0; say(v, pick([_t("Горячие баурсаки!"), _t("Лепёшки из тандыра!"), _t("Заходите в пекарню!")])); }
  }

  /* ---------- расстановка по распорядку (загрузка, утро) ---------- */
  function reset() {
    if (!W.huts) return;
    if (!ready) { buildGrid(); buildSpots(); ready = true; }
    const m = CV.state.minutes;
    chats = [];
    // за ночь Бахыт увозит руду, утром куча пустая; днём её успели немного насыпать
    if (W.orePile) W.orePile.n = m > 8 * 60 ? Math.min(10, Math.floor((Math.min(m, 16.5 * 60) - 8 * 60) / 50)) : 0;
    const used = new Set();
    for (const v of vs) {
      Object.assign(v, { mode: mode(v, m), task: null, path: [], chat: null, say: '', sayT: 0, act: '', cool: rnd(5, 20), wait: 0, moving: false, ci: Math.floor(Math.random() * 20), tree: null, flower: null, fishN: 0, catch: 0, cart: null });
      v.inside = null;
      let s = null;
      if (v.mode === 'home') { v.inside = 'home'; Object.assign(v, doorStep(v)); continue; }
      if (v.mode === 'work') {
        if (v.work === 'mine') { v.inside = 'mine'; v.inT = rnd(3, 15); Object.assign(v, doorStep(v)); continue; }
        s = v.work === 'fish' ? SPOT.fish : v.work === 'bake' ? SPOT.bake
          : v.work === 'chop' ? SPOT.chop[v.ci % SPOT.chop.length] : v.work === 'garden' ? SPOT.beds[v.ci % SPOT.beds.length] : SPOT.post[v.ci % SPOT.post.length];
        v.x = s.bed ? s.bed.x - 14 : s.x; v.y = s.y; // садовница — левее клумбы, чтобы струя падала на цветы
        if (s.bed) v.flower = s.bed;
        stay(v, rnd(3, 10), { fish: 'fish', bake: 'bake', chop: 'chop', garden: 'water', post: 'post' }[v.work], s.dir, s.bed ? () => { v.flower = null; v.act = ''; } : undefined);
        continue;
      }
      do { s = pick(SPOT.social); } while (used.has(s) && used.size < SPOT.social.length);
      used.add(s); v.x = s.x; v.y = s.y; stay(v, rnd(2, 6), 'idle');
    }
  }

  /* ---------- почта ---------- */
  const LETTERS = [
    { who: 'aidar', from: _t("Ментор Айдар"), text: _t("Совет дня: прежде чем писать код, опиши решение словами. Это называется псевдокод. Держи пару семян на удачу!"), gift: { item: 'seed', n: 2 } },
    { who: 'zhanar', from: _t("Жанар, пекарня"), text: _t("Сосед, заходи в пекарню у площади! Этот баурсак — за мой счёт. Выбери его в рюкзаке и нажми E."), gift: { item: 'baursak', n: 1 } },
    { who: 'trader', from: _t("Бахыт, обменник"), text: () => _t("В обменнике сегодня особый спрос на {0}. Неси — заплачу в полтора раза больше!", { coal: _t("уголь"), copper: _t("медь"), iron: _t("железо"), silver: _t("серебро"), gold: _t("золото") }[CV.hotOre()]), gift: { coins: 5 } },
    { who: 'madina', from: _t("Ментор Мадина"), text: _t("CSS — это Cascading Style Sheets. Каскад значит, что правила наследуются и перекрывают друг друга. Держи семечко!"), gift: { item: 'seed', n: 1 } },
    { who: 'nurlan', from: _t("Нурлан, рыбак"), text: _t("Продал вчерашний улов и делюсь с соседями. Рыбалка учит терпению, а терпение пригодится в отладке!"), gift: { coins: 12 } },
    { who: 'aigerim', from: _t("Ментор Айгерим"), text: _t("SQL-лайфхак: ORDER BY score DESC LIMIT 3 — и вот тебе тройка лидеров. Попробуй в Офисе аналитики!"), gift: { coins: 10 } },
    { who: 'serik', from: _t("Серик, лесоруб"), text: _t("Нашёл в лесу под корнями кристалл. Мне он ни к чему, а тебе пригодится!"), gift: { item: 'gem', n: 1 } },
    { who: 'erlan', from: _t("Ментор Амир"), text: _t("Шпаргалка: 200 — всё хорошо, 404 — не найдено, 500 — ошибка на сервере. Запомни, пригодится в шахте-серверной."), gift: { coins: 10 } },
    { who: 'gulnara', from: _t("Гульнара, садовница"), text: _t("Цветы растут медленно, а навыки — с каждым днём. Вот тебе семена, посади в саду!"), gift: { item: 'seed', n: 2 } },
    { who: 'asel', from: _t("Ментор Асель"), text: _t("В мобильных приложениях кнопки делают крупными — не меньше 44 точек, чтобы палец не промахнулся."), gift: { coins: 10 } },
    { who: 'daniyar', from: _t("Ментор Данияр"), text: _t("Тест, который никогда не падает, ничего не проверяет. Хороший тест обязательно может упасть!"), gift: { coins: 10 } },
    { who: 'bauyrzhan', from: _t("Бауыржан, шахтёр"), text: _t("На нижних ярусах руда богаче, но без крепкой кирки туда не пробиться. Держи кусок меди — для начала."), gift: { item: 'copper', n: 2 } },
  ];
  function mail() { const s = CV.state; s.mail = s.mail || { day: 0, unread: 0, n: 0 }; return s.mail; }
  function hasMail() { return !!(CV.state && CV.state.mail && CV.state.mail.unread); }
  function deliver(v) {
    const ml = mail(), s = CV.state;
    if (ml.day === s.day) return;
    ml.day = s.day; ml.unread = 1;
    say(v, _t("Тебе письмо, {0}!", s.name), 3);
  }
  function readMail() {
    const ml = mail(), s = CV.state;
    if (!ml.unread) {
      const ai = vs.find(v => v.id === 'aidos');
      const when = s.minutes < ai.off && ml.day !== s.day ? _t("Айдос ещё разносит почту — загляни попозже.") : _t("Новые письма приходят каждый день. Айдос приносит их утром.");
      return CV.ui.toast(_t("Ящик пуст. {0}", when), '#4a7fd0');
    }
    const L = LETTERS[ml.n % LETTERS.length];
    ml.unread = 0; ml.n++;
    const text = typeof L.text === 'function' ? L.text() : L.text;
    let gift = '';
    if (L.gift.coins) gift = CV.reward({ coins: L.gift.coins });
    else { CV.addItem(L.gift.item, L.gift.n); CV.game.float(CV.itemIcon(L.gift.item), '+' + L.gift.n); gift = _t("В конверте: {0}{1}", CV.ITEMS[L.gift.item].name.toLowerCase(), (L.gift.n > 1 ? ' ×' + L.gift.n : '')); }
    CV.save();
    CV.sfx('coin');
    CV.ui.dialog({ who: L.who, name: _t("Письмо · {0}", L.from), bg: '#fbe7b5', text, options: [{ t: _t("Спасибо!"), fn: () => CV.ui.toast(gift, P.yellowD) }] });
  }

  /* ---------- разговор с жителем ---------- */
  const INTRO = {
    nurlan: _t("Здравствуй! Я Нурлан, рыбачу на причале с рассвета. Рыбалка как отладка: сидишь тихо, ждёшь — и раз, поймал! Рыбу, конечно."),
    zhanar: _t("Я Жанар, пекарь! Утром горячие баурсаки, днём лепёшки из тандыра. Проголодаешься — приходи в пекарню у площади, еда быстро возвращает силы."),
    aidos: _t("Айдос, почтальон долины! Разношу письма от менторов и соседей. У твоего дома стоит синий почтовый ящик: когда флажок поднят, там письмо."),
    gulnara: _t("Привет! Я Гульнара, садовница. Клумбы у заборчика на нашей улице — мои. Твои грядки в саду — твои, я туда не лезу!"),
    bauyrzhan: _t("Бауыржан, шахтёр. Двадцать лет под землёй! Если пойдёшь в шахту, следи за энергией и улучшай кирку у Бахыта."),
    serik: _t("О, новый сосед! Я Серик, лесоруб. Рублю только старые деревья, а на их месте сразу сажаю саженец. Через пару дней там снова шумит дерево. Лес надо беречь, как продакшен-сервер."),
  };
  const WORK = {
    fish: [_t("Тсс, клюёт…"), _t("Лучшая рыба — та, что ещё в море."), _t("Сегодня окунь капризничает. Как старый код без тестов.")],
    chop: [_t("Дрова для пекарни Жанар — моя забота."), _t("Тук-тук! Это не дятел, это я."), _t("Видишь пеньки? Там уже растут саженцы. Срубил одно — посади новое!"), _t("Отойди подальше: дерево падает в сторону, противоположную мне."), _t("Загляни ко мне вечером, после пяти: есть задачка для программиста.")],
    water: [_t("Слишком много воды — тоже плохо. Как и слишком много кода."), _t("Эти фиалки я посадила ещё весной."), _t("Поливаю клумбы по кругу, как цикл for.")],
    pick: [_t("Слышишь, как звенит? Это медь. Уголь звучит глуше."), _t("Двадцать лет с киркой — и каждый день что-то новое в породе."), _t("Не стой близко: крошка летит во все стороны!"), _t("Первый ярус — уголь да медь. Глубже — железо, серебро, а там и золото.")],
    post: [_t("Письма сами себя не доставят!"), _t("Сортирую письма по улицам — почти как сортировка массива."), _t("Знаешь, что e-mail тоже ходит по маршруту? Только быстрее.")],
  };
  const FREE = [_t("Рабочий день позади. Хорошо!"), _t("Вечером в долине тихо и красиво."), _t("Ты сегодня что-нибудь выучил? Расскажешь?"), _t("Пойду к фонтану, там все собираются.")];
  function talk(v) {
    const s = CV.state, pl = CV.game.player;
    s.met = s.met || {};
    const first = !s.met[v.id];
    s.met[v.id] = true;
    if (v.task && v.task.t === 'stay') v.task.time += 4; // постоит, пока говорите
    face(v, pl); v.faceT = 2; // пока говорим и ещё 2 секунды — смотрит на тебя и не работает, потом возвращается к делу
    const D = (text, options) => CV.ui.dialog({ who: v.id, name: v.name + ' · ' + v.job, bg: v.bg, text, options });
    if (first) { CV.save(); CV.hud.update(); }
    if (v.work === 'bake' && v.mode === 'work') return bakery(first ? INTRO.zhanar : null);
    if (first) return D(INTRO[v.id], [{ t: _t("Приятно познакомиться!") }]);
    if (v.work === 'post' && hasMail()) return D(_t("Тебе уже пришло письмо! Загляни в синий ящик у своего дома."), [{ t: _t("Бегу!") }]);
    if (v.work === 'garden' && v.mode === 'work' && CV.kitchen && CV.kitchen.herbs(v)) return;
    if (v.id === 'aidos' && v.mode !== 'home' && CV.security) return CV.security.talk(v, D);
    if (v.id === 'serik' && CV.forest && CV.state.minutes < v.bed && CV.forest.talk(v, D)) return;
    if (v.mode === 'work') return D(pick(WORK[v.act] || FREE), [{ t: _t("Удачи в работе!") }]);
    if (v.mode === 'home') {
      const m = s.minutes;
      if (m < v.wake) return D(_t("Доброе утро! Я ещё собираюсь, скоро выйду на работу."), [{ t: _t("Жду!") }]);
      if (m < v.bed) return D(_t("Смена закончилась, а тут дождь. Пережду дома с чаем. Заходи, как распогодится!"), [{ t: _t("Не промокни!") }]);
      return D(_t("Уже поздно, я иду спать. И тебе пора!"), [{ t: _t("Доброй ночи!") }]);
    }
    return D(pick(FREE), [{ t: _t("Хорошего вечера!") }]);
  }

  /* ---------- пекарня ---------- */
  function bakery(intro) {
    const s = CV.state, z = vs.find(v => v.id === 'zhanar');
    if (!(z.mode === 'work' && !z.inside)) {
      return CV.ui.toast(s.minutes < z.wake ? _t("Пекарня откроется утром, когда придёт Жанар") : _t("Пекарня закрыта: Жанар уже ушла домой"), '#b5653a');
    }
    const buy = (id, price) => () => {
      if (s.coins < price) { CV.sfx('bad'); return CV.ui.toast(_t("Не хватает монет: нужно {0}", price), '#c24470'); }
      s.coins -= price; CV.addItem(id); CV.sfx('coin'); CV.game.float(CV.itemIcon(id), '+1');
      CV.ui.toast(_t("{0} в рюкзаке. Выбери и нажми E, чтобы съесть", CV.ITEMS[id].name), '#b5653a');
      CV.save(); CV.hud.update();
    };
    CV.ui.dialog({ who: 'zhanar', name: _t("Жанар · пекарь"), bg: '#fbe3c4',
      text: intro || pick([_t("Баурсаки только из котла! Что возьмёшь?"), _t("Лепёшка из тандыра — то, что нужно перед шахтой. Что возьмёшь?"), _t("Проголодался? Еда возвращает энергию!")]),
      options: [
        { t: _t("Баурсак · 10 монет (+{0} энергии)", CV.FOOD.baursak), fn: buy('baursak', 10) },
        { t: _t("Лепёшка · 20 монет (+{0} энергии)", CV.FOOD.nan), fn: buy('nan', 20) },
        { t: _t("Казахская кухня: приготовить блюдо"), fn: () => CV.kitchen.open() },
        { t: _t("Мука · 5 монет (для бешбармака)"), fn: () => CV.kitchen.buy('flour', 5) },
        { t: _t("Пока ничего") },
      ] });
  }

  /* ---------- постучать в дверь ---------- */
  function knock(id) {
    const v = vs.find(o => o.id === id);
    CV.sfx('select');
    if (id === 'serik' && v.inside === 'home' && CV.forest && CV.state.minutes < v.bed && CV.state.minutes >= v.wake) {
      const D = (text, options) => CV.ui.dialog({ who: v.id, name: v.name + ' · ' + v.job, bg: v.bg, text, options });
      if (CV.forest.talk(v, D)) return;
    }
    if (v.inside === 'home') return CV.ui.toast(CV.state.minutes >= v.bed ? _t("{0} уже спит. Тсс!", v.name) : CV.state.minutes < v.wake ? _t("{0} ещё собирается на работу", v.name) : _t("{0} дома, пережидает дождь", v.name), '#8a6436');
    const where = v.mode === 'work' ? { fish: _t("на причале"), bake: _t("в пекарне"), post: _t("разносит почту"), garden: _t("у клумб"), mine: _t("в шахте"), chop: _t("в лесу") }[v.work] : _t("гуляет по долине");
    CV.ui.toast(_t("Дома никого: {0} {1}", v.name, where), '#8a6436');
  }

  /* ---------- твой дом изнутри ---------- */
  const HW = 240, HH = 128; // справа от полки — уголок со шкафом для одежды и доской дел
  const room = (function () {
    const { mk, R, outline } = CV.gfx;
    const [c, x] = mk(HW, HH);
    const r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    r(0, 0, HW, HH, '#2b1a10');
    // задняя стена с обоями и панелями
    r(6, 0, HW - 12, 44, '#e9c9a0');
    for (let X = 8; X < HW - 6; X += 8) r(X, 0, 2, 32, '#dcb58a');
    r(6, 32, HW - 12, 12, P.wood); r(6, 32, HW - 12, 1, P.woodL); r(6, 43, HW - 12, 1, P.woodDD);
    for (let X = 10; X < HW - 6; X += 12) r(X, 34, 1, 9, P.woodD);
    // пол
    for (let Y = 44; Y < 120; Y += 6) {
      r(6, Y, HW - 12, 6, (Y / 6) % 2 ? P.woodL : '#dda060');
      r(6, Y + 5, HW - 12, 1, P.wood);
      for (let X = 6 + ((Y / 6) % 3) * 13; X < HW - 6; X += 38) r(X, Y, 1, 5, P.wood);
    }
    // боковые стены и нижняя с дверным проёмом
    r(0, 0, 6, HH, P.woodDD); r(HW - 6, 0, 6, HH, P.woodDD); r(5, 0, 1, HH, P.woodD); r(HW - 6, 0, 1, HH, P.woodD);
    r(0, 120, HW, 8, P.woodDD); r(0, 120, HW, 1, P.woodD);
    r(76, 118, 24, 10, '#d9483b'); r(78, 120, 20, 6, '#f08a5a'); r(80, 122, 16, 2, '#d9483b');
    // кровать
    r(9, 20, 34, 12, P.woodD); r(10, 21, 32, 2, P.wood);
    r(10, 30, 32, 40, P.woodD); r(11, 31, 30, 36, P.white);
    r(13, 32, 26, 8, '#fff4d6'); r(13, 39, 26, 1, '#e6dcc2');
    r(11, 42, 30, 25, P.orange); r(11, 42, 30, 2, P.orangeL); for (let Y = 47; Y < 66; Y += 5) r(11, Y, 30, 1, P.orangeD);
    r(10, 66, 32, 4, P.woodD);
    // окно (стекло рисуется отдельно по времени суток)
    r(50, 6, 30, 24, P.woodD); r(52, 8, 26, 20, '#9fd6f2'); r(64, 8, 2, 20, P.woodD); r(52, 17, 26, 2, P.woodD);
    r(47, 4, 6, 28, P.red); r(77, 4, 6, 28, P.red); r(47, 4, 36, 2, P.redD);
    // стол с ноутбуком
    r(88, 30, 34, 6, P.wood); r(88, 30, 34, 1, P.woodL); r(88, 36, 34, 2, P.woodD);
    r(90, 38, 3, 14, P.woodD); r(117, 38, 3, 14, P.woodD);
    r(96, 18, 18, 12, '#3a3346'); r(97, 19, 16, 9, '#16241c');
    r(98, 20, 6, 1, '#7dff9a'); r(99, 22, 9, 1, '#f7c93c'); r(98, 24, 5, 1, '#93d3f7'); r(104, 24, 6, 1, '#7dff9a');
    r(94, 29, 22, 2, '#5a5468');
    r(116, 25, 4, 5, P.white); r(117, 24, 2, 1, P.white); // кружка
    // полка для значков
    r(128, 4, 38, 46, P.woodD); r(130, 6, 34, 42, '#7a4a28');
    for (const Y of [18, 32, 46]) { r(129, Y, 36, 2, P.wood); r(129, Y, 36, 1, P.woodL); }
    const bc = [P.purple, P.teal, P.red, P.blue, P.yellow];
    for (let i = 0; i < 5; i++) r(132 + i * 3, 37, 2, 9, bc[i]);
    // коврик
    for (let Y = 72; Y < 102; Y++) for (let X = 56; X < 120; X++) {
      const d = ((X - 88) / 32) ** 2 + ((Y - 87) / 15) ** 2;
      if (d <= 1) r(X, Y, 1, 1, d > 0.8 ? P.purpleD : d > 0.55 ? P.pinkL : d > 0.3 ? P.purpleL : P.pink);
    }
    // цветок в горшке и лежанка Байта
    r(152, 100, 12, 10, P.brick); r(151, 99, 14, 2, P.redD);
    r(157, 88, 2, 12, P.leafD); r(152, 90, 5, 4, P.leafL); r(159, 86, 5, 5, P.leaf); r(153, 84, 4, 4, P.leafL);
    r(12, 100, 24, 12, P.woodD); r(14, 101, 20, 9, '#d9483b'); r(16, 103, 16, 5, '#f08a5a');
    // шкаф для одежды: две створки с ручками, сверху коробка
    r(170, 6, 28, 50, P.woodDD); r(171, 7, 26, 48, '#8a5530'); r(171, 7, 26, 1, '#a86a3c');
    r(183, 8, 2, 46, P.woodDD); r(172, 50, 24, 5, '#6e4024'); r(172, 50, 24, 1, P.woodDD);
    for (const X of [173, 186]) { r(X, 10, 10, 37, '#9a6238'); r(X, 10, 10, 1, '#b57a48'); r(X, 46, 10, 1, '#6e4024'); }
    r(180, 26, 2, 5, P.yellow); r(186, 26, 2, 5, P.yellow); r(180, 26, 1, 1, P.yellowL); r(186, 26, 1, 1, P.yellowL);
    r(174, 1, 14, 5, '#c9a77a'); r(174, 1, 14, 1, '#e0c39a'); r(178, 3, 6, 1, '#a8865a');
    // пробковая доска дел (листки рисуются в игре)
    r(204, 4, 30, 24, P.woodD); r(205, 5, 28, 22, '#c98f55'); r(205, 5, 28, 1, '#dba46a');
    for (let i = 0; i < 9; i++) r(206 + (i * 7) % 26, 7 + (i * 5) % 18, 1, 1, '#a8703c');
    outline(c);
    return c;
  })();
  const HSOLID = [
    { x: 0, y: 0, w: HW, h: 46 }, { x: 0, y: 0, w: 10, h: HH }, { x: HW - 10, y: 0, w: 10, h: HH },
    { x: 0, y: 120, w: 76, h: 8 }, { x: 100, y: 120, w: 76, h: 8 },
    { x: 8, y: 20, w: 36, h: 52 }, { x: 86, y: 28, w: 38, h: 26 }, { x: 126, y: 0, w: 42, h: 52 }, { x: 148, y: 94, w: 20, h: 18 },
    { x: 168, y: 0, w: 32, h: 58 },
  ];
  CV.homeRoom = {
    img: room, w: HW, h: HH,
    door: { x: 88, y: 112 }, bed: { x: 26, y: 76 }, laptop: { x: 104, y: 58 }, shelf: { x: 146, y: 58 }, catBed: { x: 24, y: 108 }, closet: { x: 184, y: 62 }, board: { x: 226, y: 50 },
    blocked(x0, y0, x1, y1) {
      if (y1 > HH - 2) return true;
      for (const s of HSOLID.concat(CV.furniture ? CV.furniture.solids() : [])) if (x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h) return true;
      return false;
    },
  };

  CV.village = {
    list: vs, reset, update, talk, knock, bakery, readMail, hasMail, treeGrow, treeAge, fell, get spots() { return SPOT; },
    get ready() { return ready; },
    findPath: (a, b) => findPath(...tileOf(a.x, a.y), ...tileOf(b.x, b.y)),
  };
})();
