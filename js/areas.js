/* CapEdu Valley — отдельные карты: Город (на севере, по главной дороге) и Остров хакатона (на лодке от Git-причала) */
(function () {
  const CV = window.CV, T = CV.T, P = CV.P;
  const { GRASS, PATH, COBBLE, WATER, DOCK } = CV.TILE;
  const ui = CV.ui;

  /* ---------- общий конструктор карты ---------- */
  function makeArea(id, name, MW, MH, layout) {
    const g = new Uint8Array(MW * MH);
    const A = { id, name, MW, MH, w: MW * T, h: MH * T, objects: [], solids: [], labels: [], buildings: {}, npcs: [], stalls: [], waterTiles: [] };
    const get = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? (A.edge || GRASS) : g[y * MW + x]);
    const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < MW && y < MH) g[y * MW + x] = v; };
    A.get = get;
    const add = o => { A.objects.push(o); return o; };
    const solid = (x, y, w, h) => { const s = { x, y, w, h }; A.solids.push(s); return s; };
    const building = (key, tx, ty, img, label, color) => {
      const x = tx * T, y = ty * T, b = { key, x, y, door: { x: x + 48, y: y + 86 }, label, color };
      A.buildings[key] = b;
      add({ img, x, y, sy: y + 84, kind: 'bld', bld: b });
      solid(x + 8, y + 46, 80, 38); solid(x + 34, y + 82, 28, 3);
      A.labels.push({ text: label, x: x + 48, y: y - 4, color });
      return b;
    };
    const npc = (o) => { o.dir = o.dir || 0; o.home = { x: o.x, y: o.y }; A.npcs.push(o); solid(o.x - 6, o.y - 5, 12, 6); return o; };
    const tree = (px, py, i, img) => { add({ img: img || CV.spr.trees[i % 3], x: px - 17, y: py - 39, sy: py, kind: img ? 'palm' : 'tree', shadow: 12 }); solid(px - 5, py - 6, 10, 6); };
    layout({ A, get, set, add, solid, building, npc, tree });
    const [gc] = CV.paintGround(get, MW, MH);
    A.groundCanvas = gc;
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (get(tx, ty) === WATER) A.waterTiles.push([tx, ty]);
    A.blocked = function (x0, y0, x1, y1) {
      if (x0 < 2 || y0 < 2 || x1 > A.w - 2 || y1 > A.h - 2) return !(A.openEdge && A.openEdge(x0, y0, x1, y1));
      for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++)
        for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++)
          if (get(tx, ty) === WATER) {
            const l = tx * T + (get(tx - 1, ty) === WATER ? 0 : 3), rr = tx * T + (get(tx + 1, ty) === WATER ? 16 : 13);
            const t = ty * T + (get(tx, ty - 1) === WATER ? 0 : 3), b = ty * T + (get(tx, ty + 1) === WATER ? 16 : 13);
            if (x1 > l && x0 < rr && y1 > t && y0 < b) return true;
          }
      for (const s of A.solids) if (x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h) return true;
      return false;
    };
    return A;
  }
  const say = (n, text, options) => ui.dialog({ who: n.id, name: n.name, tag: n.tag, bg: n.bg, text, options });

  /* =====================================================================
     Город: ревью-офис, кафе «console.log», Docker-склад, ярмарка кристаллов
     ===================================================================== */
  function buildCity() {
    return makeArea('city', 'Город', 44, 32, ({ A, set, add, solid, building, npc, tree }) => {
      for (let x = 1; x < 43; x++) { set(x, 15, COBBLE); set(x, 16, COBBLE); }                      // главная улица
      for (let y = 17; y < 32; y++) { set(21, y, PATH); set(22, y, PATH); }                         // дорога в долину
      for (let y = 11; y < 21; y++) for (let x = 17; x < 27; x++) set(x, y, COBBLE);               // площадь
      for (const tx of [5, 13, 29]) { set(tx, 14, COBBLE); set(tx + 1, 14, COBBLE); }              // к дверям
      for (let y = 17; y < 20; y++) { set(33, y, COBBLE); set(34, y, COBBLE); }                    // к ярмарке
      A.edge = PATH;
      // дорога на юг открыта: туда можно уйти в долину
      A.openEdge = (x0, y0, x1, y1) => y1 > A.h - 2 && x0 > 21 * T && x1 < 23 * T;
      building('review', 3, 8, CV.spr.reviewHouse, 'Ревью-офис', '#9b5de5');
      building('cafe', 11, 8, CV.spr.cafe, 'Кафе «console.log»', '#8a5634');
      building('docker', 27, 8, CV.spr.dockerHouse, 'Docker-склад', '#2496ed');
      add({ img: CV.spr.containers, x: 34 * T + 4, y: 10 * T + 12, sy: 12 * T + 14, kind: 'deco' }); solid(34 * T + 6, 11 * T + 14, 48, 16);
      add({ img: CV.spr.containers, x: 38 * T, y: 11 * T + 6, sy: 13 * T + 8, kind: 'deco' }); solid(38 * T + 2, 12 * T + 8, 48, 16);
      // ярмарка кристаллов: прилавок, за ним торговка
      A.fair = { x: 34 * T, y: 23 * T };
      A.stalls.push({ x: A.fair.x - 28, y: A.fair.y - 46, sy: A.fair.y, back: CV.spr.fairBack, front: CV.spr.fairFront, seller: 'saule' });
      solid(A.fair.x - 26, A.fair.y - 18, 52, 18);
      A.labels.push({ text: 'Ярмарка кристаллов', x: A.fair.x, y: A.fair.y - 50, color: P.purple });
      A.labels.push({ text: 'Дорога в долину', x: 22 * T, y: 30 * T, color: P.leafD, below: true });
      // фонари, скамейки и зелень
      for (const [tx, ty] of [[2, 17], [10, 17], [17, 10], [27, 10], [17, 21], [27, 21], [36, 17], [42, 17], [20, 28], [24, 28]]) {
        const x = tx * T + 3, y = ty * T + 2;
        add({ img: CV.spr.lamp, x, y: y - 24, sy: y + 8, kind: 'lamp', shadow: 4 }); solid(x + 2, y + 4, 6, 4);
      }
      for (const [tx, ty] of [[19, 19], [23, 19]]) { add({ img: CV.spr.bench, x: tx * T, y: ty * T, sy: ty * T + 14, kind: 'deco' }); solid(tx * T + 1, ty * T + 4, 28, 8); }
      add({ img: CV.spr.fountain, x: 22 * T - 29, y: 15 * T - 32, sy: 15 * T + 14, kind: 'fountain' }); solid(22 * T - 24, 15 * T - 2, 48, 18);
      let i = 0;
      for (let x = 1; x < 44; x += 2) if (x < 19 || x > 24) tree(x * T + 8, 1 * T + 12, i++);
      for (let y = 3; y < 30; y += 2) { if (y < 14 || y > 17) { tree(8, y * T + 12, i++); tree(43 * T + 8, y * T + 12, i++); } }
      for (const [tx, ty] of [[4, 20], [8, 24], [13, 21], [5, 27], [14, 28], [17, 25], [27, 26], [30, 29], [40, 21], [41, 27], [37, 27], [26, 30], [10, 30], [3, 23]]) tree(tx * T + 8, ty * T + 12, i++);
      for (const [tx, ty] of [[20, 3], [24, 4], [26, 6]]) tree(tx * T + 8, ty * T + 12, i++);
      // жители города
      npc({ id: 'aliya', name: 'Тимлид Алия', tag: 'review', bg: '#e6d6fb', x: 3 * T + 80, y: 14 * T + 8, talk: n => say(n,
        CV.prog().review ? 'Пулреквесты сами себя не проверят. Возьмёшь ещё три?' : 'Я тимлид. Перед тем как код попадёт в main, его читает коллега. Это и есть ревью: найти проблему и вежливо объяснить, как исправить. Попробуешь?', [
        { t: 'Ревьюить!', fn: () => CV.mini.review() }, { t: 'Позже' }]) });
      npc({ id: 'dana', name: 'Бариста Дана', tag: null, bg: '#ead2bd', x: 11 * T + 80, y: 14 * T + 8, talk: n => say(n,
        'Добро пожаловать в «console.log»! У нас игра: показываю кусочек кода, а ты угадываешь, что он выведет. Угадаешь 4 из 5 — кофе за счёт заведения. Кофе даёт +30 энергии.', [
        { t: 'Играю!', fn: () => CV.mini.guess() }, { t: 'Просто зашёл' }]) });
      npc({ id: 'ruslan', name: 'DevOps Руслан', tag: 'docker', bg: '#cfe8fa', x: 27 * T + 16, y: 14 * T + 8, talk: n => say(n,
        CV.prog().docker ? 'Новые заказы на отгрузку. Соберёшь ещё пару образов?' : 'На складе мы упаковываем приложения в контейнеры. Dockerfile — это рецепт: базовый образ, зависимости, код и команда запуска. Ошибёшься в порядке — сборка упадёт.', [
        { t: 'Собираю!', fn: () => CV.mini.docker() }, { t: 'Позже' }]) });
      // гость недели у фонтана: каждую неделю новый
      const gst = CV.life.guest();
      npc(Object.assign(gst, { x: 25 * T + 10, y: 17 * T + 4 }));
      A.labels.push({ text: 'Гость недели', x: 25 * T + 10, y: 17 * T - 26, color: '#4caf50' });
      A.spawn = { x: 22 * T, y: 30 * T, dir: 3 };
    });
  }

  // ярмарка: кристаллы → редкие семена, кристальные цветы → монеты
  function fair() {
    const s = CV.state, gems = CV.count('gem'), fl = CV.count('crystal');
    const n = { id: 'saule', name: 'Торговка Сауле', bg: '#cdeee9' };
    const opts = [];
    if (gems >= 1) opts.push({ t: 'Обменять кристалл на редкое семя', fn: () => { CV.takeItem('gem'); CV.addItem('rareseed'); CV.game.float('rareseed', '+1', P.tealL); CV.sfx('coin'); CV.save(); fair(); } });
    if (gems >= 3) opts.push({ t: 'Обменять 3 кристалла на 4 семени', fn: () => { CV.takeItem('gem', 3); CV.addItem('rareseed', 4); CV.game.float('rareseed', '+4', P.tealL); CV.sfx('coin'); CV.save(); fair(); } });
    if (fl >= 1) opts.push({ t: 'Продать кристальные цветы: ' + fl + ' × 120', fn: () => { CV.takeItem('crystal', fl); s.fairSold = (s.fairSold || 0) + fl; CV.reward({ coins: fl * 120, stars: fl * 20 }); CV.sfx('coin'); CV.save(); fair(); } });
    opts.push({ t: 'Уйти' });
    say(n, (gems || fl ? '' : 'Кристаллов у тебя пока нет. Их находят в камнях, в шахте и в тайнике. ') +
      'Меняю кристаллы на редкие семена. Посади такое семя в саду, полей — и вырастет кристальный цветок. Цветок я покупаю за 120 монет! Сейчас у тебя кристаллов: ' + gems + ', цветов: ' + fl + '.', opts);
  }

  /* =====================================================================
     Остров хакатона: сцена, табло и организатор
     ===================================================================== */
  function buildIsland() {
    return makeArea('island', 'Остров хакатона', 30, 22, ({ A, get, set, add, solid, npc, tree }) => {
      A.edge = WATER;
      for (let y = 0; y < 22; y++) for (let x = 0; x < 30; x++) {
        const d = ((x + 0.5 - 15) / 11.5) ** 2 + ((y + 0.5 - 9.5) / 7.6) ** 2;
        set(x, y, d <= 1 ? (d > 0.72 ? PATH : GRASS) : WATER);
      }
      for (let y = 16; y < 21; y++) { set(14, y, DOCK); set(15, y, DOCK); }                       // причал
      for (let y = 11; y < 16; y++) { set(14, y, PATH); set(15, y, PATH); }
      for (let x = 9; x < 21; x++) { set(x, 10, PATH); set(x, 11, PATH); }
      void get;
      // сцена с экраном и табло рекордов
      const sx = 10 * T, sy = 2 * T + 4;
      add({ img: CV.spr.stage, x: sx, y: sy, sy: sy + 64, kind: 'stage' }); solid(sx + 2, sy + 44, 92, 20);
      A.board = { x: 21 * T + 8, y: 9 * T + 4 };
      add({ img: CV.spr.scoreboard, x: A.board.x - 15, y: A.board.y - 30, sy: A.board.y, kind: 'deco', shadow: 8 }); solid(A.board.x - 12, A.board.y - 5, 24, 5);
      A.boat = { x: 15 * T, y: 20 * T + 6 };
      add({ img: CV.spr.boat, x: A.boat.x - 20, y: A.boat.y - 14, sy: A.boat.y + 12, kind: 'boat' });
      let i = 0;
      for (const [tx, ty] of [[6, 5], [5, 10], [8, 14], [23, 5], [24, 11], [21, 14], [11, 15], [18, 15], [4, 7], [25, 8]]) tree(tx * T + 8, ty * T + 12, i++, CV.spr.palm);
      for (const [tx, ty] of [[8, 9], [9, 6]]) { add({ img: CV.spr.lamp, x: tx * T + 3, y: ty * T - 22, sy: ty * T + 10, kind: 'lamp', shadow: 4 }); solid(tx * T + 5, ty * T + 6, 6, 4); }
      A.labels.push({ text: 'Хакатон недели', x: sx + 48, y: sy - 4, color: '#e0457b' });
      npc({ id: 'kamila', name: 'Организатор Камила', tag: 'hack', bg: '#fbd3e2', x: 13 * T, y: 9 * T + 4, talk: () => CV.hack.talk() });
      A.spawn = { x: 15 * T, y: 17 * T, dir: 3 };
    });
  }

  const cache = {};
  CV.areas = {
    get(id) { return cache[id] || (cache[id] = id === 'city' ? buildCity() : buildIsland()); },
    // точки интереса текущей карты (для подсказки «E — …»)
    targets(A, pl) {
      const L = [];
      for (const n of A.npcs) L.push({ x: n.x, y: n.y - 4, r: 16, label: 'Говорить: ' + n.name.split(' ').pop(), npc: n, act: () => {
        n.dir = Math.abs(pl.x - n.x) > Math.abs(pl.y - n.y) ? (pl.x < n.x ? 1 : 2) : (pl.y < n.y ? 3 : 0);
        CV.state.talked[n.id] = true; n.talk(n);
      } });
      if (A.id === 'city') {
        const B = A.buildings;
        L.push({ x: B.review.door.x, y: B.review.door.y, r: 18, label: 'Ревью-офис: читать PR', act: () => CV.mini.review() });
        L.push({ x: B.cafe.door.x, y: B.cafe.door.y, r: 18, label: 'Кафе: угадай вывод', act: () => CV.mini.guess() });
        L.push({ x: B.docker.door.x, y: B.docker.door.y, r: 18, label: 'Склад: собрать Dockerfile', act: () => CV.mini.docker() });
        L.push({ x: A.fair.x, y: A.fair.y + 2, r: 18, label: 'Ярмарка кристаллов', act: fair });
      } else {
        L.push({ x: A.board.x, y: A.board.y, r: 16, label: 'Табло хакатона', act: () => CV.hack.board() });
        L.push({ x: A.boat.x, y: A.boat.y - 12, r: 18, label: 'Плыть обратно на причал', act: () => CV.game.leaveArea() });
      }
      return L;
    },
    fair,
  };
})();
