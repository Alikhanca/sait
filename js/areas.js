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
    // жители ходят по своим делам (см. setupWorkers в game.js), поэтому они не стенка, а тела, как прохожие
    const npc = (o) => { o.dir = o.dir || 0; o.home = { x: o.x, y: o.y }; A.npcs.push(o); return o; };
    const tree = (px, py, i, img) => { add({ img: img || CV.spr.trees[i % 3], x: px - 17, y: py - 39, sy: py, kind: img ? 'palm' : 'tree', shadow: 12 }); solid(px - 5, py - 6, 10, 6); };
    layout({ A, get, set, add, solid, building, npc, tree });
    const [gc] = CV.paintGround(get, MW, MH);
    A.groundCanvas = gc;
    if (A.paint) A.paint(gc.getContext('2d'));
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (get(tx, ty) === WATER) A.waterTiles.push([tx, ty]);
    // лёд: зимой — замёрзший пруд и каток на месте стадиона
    A.isIce = (tx, ty) => CV.frozen() && ((!!A.ice && get(tx, ty) === WATER) || [A.rink, A.skate].some(r => r && CV.rink.inside(r, tx * T + 8, ty * T + 8)));
    A.blocked = function (x0, y0, x1, y1) {
      if (x0 < 2 || y0 < 2 || x1 > A.w - 2 || y1 > A.h - 2) return !(A.openEdge && A.openEdge(x0, y0, x1, y1));
      for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++)
        for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++)
          if (get(tx, ty) === WATER && !(A.ice && CV.frozen())) { // пруд в парке зимой — каток
            const l = tx * T + (get(tx - 1, ty) === WATER ? 0 : 3), rr = tx * T + (get(tx + 1, ty) === WATER ? 16 : 13);
            const t = ty * T + (get(tx, ty - 1) === WATER ? 0 : 3), b = ty * T + (get(tx, ty + 1) === WATER ? 16 : 13);
            if (x1 > l && x0 < rr && y1 > t && y0 < b) return true;
          }
      for (const s of A.solids) {
        if (s.winter && !CV.frozen()) continue; // бортики катка стоят только зимой
        if (x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h) return true;
      }
      return false;
    };
    return A;
  }
  const say = (n, text, options) => ui.dialog({ who: n.id, name: n.name, tag: n.tag, bg: n.bg, text, options });

  /* =====================================================================
     Город: ревью-офис, кафе «console.log», Docker-склад, ярмарка кристаллов
     ===================================================================== */
  function buildCity() {
    return makeArea('city', _t("Город"), 90, 52, ({ A, get, set, add, solid, building, npc, tree }) => {
      const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
      fill(1, 21, 86, 24, COBBLE);                                   // главная улица: 4 клетки, на востоке — вокзал
      fill(34, 9, 37, 20, COBBLE); fill(31, 9, 40, 10, COBBLE);        // проспект к ратуше
      fill(29, 17, 42, 30, COBBLE);                                  // площадь с фонтаном
      fill(34, 31, 37, 51, PATH);                                    // дорога в долину
      fill(3, 35, 33, 37, COBBLE);                                   // Жилая улица: 3 клетки
      fill(5, 38, 19, 46, COBBLE);                                   // рынок
      fill(42, 29, 49, 34, COBBLE);                                  // к ярмарке
      for (const tx of [6, 14, 49]) fill(tx, 20, tx + 1, 20, COBBLE); // к дверям
      for (const hx of [19, 24, 62, 66]) fill(hx + 1, 20, hx + 2, 20, COBBLE);
      // парк: пруд и дорожка вокруг
      const PX = 55.5, PY = 42;
      fill(46, 35, 64, 37, PATH); fill(46, 46, 64, 48, PATH); fill(46, 35, 48, 48, PATH); fill(62, 35, 64, 48, PATH);
      fill(50, 39, 60, 44, WATER);
      for (const [x, y] of [[50, 39], [60, 39], [50, 44], [60, 44]]) set(x, y, GRASS);
      fill(54, 25, 56, 34, PATH);
      // дорожка вокруг городского катка и проход к нему с главной улицы: к лавочкам можно подойти со всех сторон
      fill(14, 3, 27, 13, PATH); fill(15, 4, 26, 10, GRASS); fill(17, 14, 18, 20, PATH);
      A.pond = { x: PX * T, y: PY * T, rx: 5.5 * T, ry: 3 * T };
      A.ice = true; // зимой пруд замерзает
      A.edge = PATH;
      // дорога на юг открыта: туда можно уйти в долину
      A.openEdge = (x0, y0, x1, y1) => y1 > A.h - 2 && x0 > 34 * T && x1 < 38 * T;

      // здания у главной улицы
      building('review', 3, 14, CV.spr.reviewHouse, _t("Ревью-офис"), '#9b5de5');
      building('cafe', 11, 14, CV.spr.cafe, _t("Кафе «console.log»"), '#8a5634');
      building('docker', 46, 14, CV.spr.dockerHouse, _t("Docker-склад"), '#2496ed');
      building('townhall', 33, 3, CV.spr.townhall, _t("Ратуша"), '#c0392b');
      add({ img: CV.spr.containers, x: 53 * T + 4, y: 16 * T + 12, sy: 18 * T + 14, kind: 'deco' }); solid(53 * T + 6, 17 * T + 14, 48, 16);
      add({ img: CV.spr.containers, x: 57 * T, y: 17 * T + 6, sy: 19 * T + 8, kind: 'deco' }); solid(57 * T + 2, 18 * T + 8, 48, 16);
      // жилые дома горожан
      // в первых четырёх живут Алия, Дана, Руслан и аким: свет там горит, когда хозяин вернулся с работы
      const OWNERS = ['aliya', 'dana', 'ruslan', 'akim'];
      const hut = (hx, hy, i) => {
        const x = hx * T, y = hy * T;
        add({ img: CV.spr.cityHuts[i % CV.spr.cityHuts.length], x, y, sy: y + 60, kind: 'bld', hut: true, owner: OWNERS[i] });
        solid(x + 4, y + 34, 56, 25);
      };
      [[19, 16], [24, 16], [62, 16], [66, 16]].forEach(([x, y], i) => hut(x, y, i));
      [[4, 31], [10, 31], [16, 31], [22, 31]].forEach(([x, y], i) => hut(x, y, i + 2));
      A.labels.push({ text: _t("Жилая улица"), x: 29 * T, y: 34 * T + 4, color: '#5f8ad6' });

      // ярмарка кристаллов: прилавок, за ним торговка
      A.fair = { x: 46 * T, y: 32 * T };
      const stall = (x, y, back, front, seller, label, color) => {
        A.stalls.push({ x: x - 28, y: y - 46, sy: y, back, front, seller });
        solid(x - 26, y - 18, 52, 18);
        A.labels.push({ text: label, x, y: y - 50, color });
      };
      stall(A.fair.x, A.fair.y, CV.spr.fairBack, CV.spr.fairFront, 'saule', _t("Ярмарка кристаллов"), P.purple);
      // рынок: фрукты и самса
      A.market = { fruit: { x: 9 * T, y: 43 * T }, samsa: { x: 16 * T, y: 43 * T } };
      stall(A.market.fruit.x, A.market.fruit.y, CV.spr.fruitBack, CV.spr.fruitFront, 'fruitSeller', _t("Фрукты"), '#4caf50');
      stall(A.market.samsa.x, A.market.samsa.y, CV.spr.samsaBack, CV.spr.samsaFront, 'samsaSeller', _t("Самса"), '#e07a2a');
      A.labels.push({ text: _t("Городской парк"), x: PX * T, y: 32 * T + 4, color: P.leafD });
      A.labels.push({ text: _t("Дорога в долину"), x: 36 * T, y: 50 * T, color: P.leafD, below: true });

      // фонари, скамейки и зелень
      for (const [tx, ty] of [[2, 19], [10, 19], [18, 19], [44, 19], [6, 25], [14, 25], [22, 25], [46, 25], [58, 25], [66, 25],
        [30, 16], [41, 16], [30, 10], [41, 10], [33, 33], [38, 33], [33, 41], [38, 41], [33, 48], [38, 48], [4, 39], [20, 39]]) {
        const x = tx * T + 3, y = ty * T + 2;
        add({ img: CV.spr.lamp, x, y: y - 24, sy: y + 8, kind: 'lamp', shadow: 4 }); solid(x + 2, y + 4, 6, 4);
      }
      const bench = (px, py) => { add({ img: CV.spr.bench, x: px, y: py, sy: py + 14, kind: 'deco' }); solid(px + 1, py + 4, 28, 8); };
      for (const [tx, ty] of [[31, 27], [39, 27], [50, 33], [58, 33], [49, 12], [55, 12], [61, 12], [20, 12], [24, 12]]) bench(tx * T, ty * T);
      add({ img: CV.spr.fountain, x: 36 * T - 29, y: 23 * T - 32, sy: 23 * T + 14, kind: 'fountain' }); solid(36 * T - 24, 23 * T - 2, 48, 18);
      // стадион: разметка поля и ворота рисуются прямо на земле
      A.field = { x: 48 * T, y: 4 * T, w: 18 * T, h: 7 * T };
      A.paint = gx => {
        const f = A.field;
        for (let i = 0; i < 9; i++) { gx.fillStyle = i % 2 ? '#5aa84a' : '#4f9b40'; gx.fillRect(f.x + i * f.w / 9, f.y, f.w / 9, f.h); }
        gx.fillStyle = '#f4f4f4';
        gx.fillRect(f.x, f.y, f.w, 1); gx.fillRect(f.x, f.y + f.h - 1, f.w, 1); gx.fillRect(f.x, f.y, 1, f.h); gx.fillRect(f.x + f.w - 1, f.y, 1, f.h);
        gx.fillRect(f.x + f.w / 2, f.y, 1, f.h);
        for (let a = 0; a < 40; a++) gx.fillRect(Math.round(f.x + f.w / 2 + Math.cos(a / 40 * 6.283) * 14), Math.round(f.y + f.h / 2 + Math.sin(a / 40 * 6.283) * 14), 1, 1);
        for (const gxp of [f.x, f.x + f.w - 18]) { gx.fillRect(gxp, f.y + f.h / 2 - 20, 18, 1); gx.fillRect(gxp, f.y + f.h / 2 + 20, 18, 1); gx.fillRect(gxp === f.x ? gxp + 18 : gxp, f.y + f.h / 2 - 20, 1, 41); }
        gx.fillStyle = '#ffffff'; // ворота с сеткой
        for (const gxp of [f.x - 3, f.x + f.w]) {
          gx.fillRect(gxp, f.y + f.h / 2 - 9, 4, 1); gx.fillRect(gxp, f.y + f.h / 2 + 9, 4, 1); gx.fillRect(gxp === f.x - 3 ? gxp : gxp + 3, f.y + f.h / 2 - 9, 1, 19);
          gx.fillStyle = 'rgba(255,255,255,.45)'; for (let k = -8; k < 9; k += 2) gx.fillRect(gxp, f.y + f.h / 2 + k, 4, 1); gx.fillStyle = '#ffffff';
        }
      };
      // зимой (до конца месяца) поле заливают под хоккей: бортики, разметка, ворота с сеткой, вратари; мяч становится шайбой
      A.rink = { x: 47 * T, y: 3 * T, w: 20 * T, h: 9 * T };
      {
        const r = A.rink, gaps = { s: [924, 962] }, f = A.field, gy = f.y + f.h / 2;
        A.rinkImg = CV.rink.overlay(r, 'hockey', gaps);
        const pc = CV.rink.pieces(r, gaps);
        for (const o of pc.objs) add(Object.assign(o, { winter: true }));
        for (const so of pc.solids) A.solids.push(Object.assign(so, { winter: true }));
        // ворота стоят на линии ворот: шайба влетает в них, обойти можно только сзади
        add({ img: CV.spr.hgoal, x: f.x - 12, y: gy - 19, sy: gy + 10, kind: 'goal', winter: true });
        add({ img: CV.spr.hgoalR, x: f.x + f.w, y: gy - 19, sy: gy + 10, kind: 'goal', winter: true });
        A.solids.push({ x: f.x - 11, y: gy - 9, w: 11, h: 19, winter: true }, { x: f.x + f.w, y: gy - 9, w: 11, h: 19, winter: true });
      }
      // городской каток на лужайке за кафе: зимой заливают, летом тут просто трава
      A.skate = { x: 15 * T, y: 4 * T, w: 12 * T, h: 7 * T };
      {
        const r = A.skate, gaps = { s: [266, 306], w: [104, 136] };
        A.skateImg = CV.rink.overlay(r, 'medeu', gaps);
        const pc = CV.rink.pieces(r, gaps);
        for (const o of pc.objs) add(Object.assign(o, { winter: true }));
        for (const so of pc.solids) A.solids.push(Object.assign(so, { winter: true }));
        for (const [px, py] of [[r.x - 10, r.y - 6], [r.x + r.w + 10, r.y - 6], [r.x - 10, r.y + r.h + 10], [r.x + r.w + 10, r.y + r.h + 10]]) {
          add({ img: CV.spr.lamp, x: px - 5, y: py - 33, sy: py - 1, kind: 'lamp', shadow: 4, winter: true });
          A.solids.push({ x: px - 3, y: py - 5, w: 6, h: 4, winter: true });
        }
        A.labels.push({ text: _t("Городской каток"), x: r.x + r.w / 2, y: r.y - 12, color: '#2f6fd6', winter: true });
      }
      A.ball = { x: A.field.x + A.field.w / 2, y: A.field.y + A.field.h / 2, vx: 0, vy: 0, h: 0, vh: 0 };
      A.score = [0, 0];
      A.scoreLabel = { text: _t("Стадион · 0:0"), x: 57 * T, y: 3 * T, color: '#3a8fd2' };
      A.labels.push(A.scoreLabel);

      let i = 0;
      for (let x = 1; x < 90; x += 2) tree(x * T + 8, 1 * T + 12, i++);
      for (let y = 3; y < 50; y += 2) { if (y < 18 || y > 27) tree(8, y * T + 12, i++); if (y < 5 || y > 12) tree(89 * T + 8, y * T + 12, i++); }
      for (let x = 1; x < 90; x += 2) if (x < 33 || x > 38) tree(x * T + 8, 50 * T + 12, i++);
      for (const [tx, ty] of [
        [4, 4], [8, 7], [12, 4], [12, 9], [29, 8], [28, 5], [6, 11], [12, 12], [29, 12], [42, 4], [44, 8], [68, 4],
        [4, 27], [9, 28], [14, 27], [19, 28], [24, 27], [27, 30], [60, 28], [64, 30], [51, 29], [66, 33],
        // восточный квартал у вокзала
        [73, 4], [81, 4], [77, 3], [85, 4], [72, 15], [87, 15], [87, 19],
        [70, 31], [74, 33], [79, 31], [84, 33], [72, 38], [77, 41], [82, 37], [86, 42], [73, 46], [80, 47], [86, 47], [70, 43],
        [24, 40], [28, 40], [31, 43], [23, 46], [27, 47], [31, 48], [4, 48], [9, 48], [15, 48],
        [44, 38], [43, 44], [44, 49], [67, 38], [68, 44], [67, 49],
      ]) tree(tx * T + 8, ty * T + 12, i++);

      // жители города
      npc({ id: 'aliya', name: _t("Тимлид Алия"), tag: 'review', bg: '#e6d6fb', x: 3 * T + 80, y: 20 * T + 8, talk: n => say(n,
        CV.prog().review ? _t("Пулреквесты сами себя не проверят. Возьмёшь ещё три?") : _t("Я тимлид. Перед тем как код попадёт в main, его читает коллега. Это и есть ревью: найти проблему и вежливо объяснить, как исправить. Попробуешь?"), [
        { t: _t("Ревьюить!"), fn: () => CV.mini.review() }, { t: _t("Позже") }]) });
      npc({ id: 'dana', name: _t("Бариста Дана"), tag: null, bg: '#ead2bd', x: 11 * T + 80, y: 20 * T + 8, talk: n => say(n,
        _t("Добро пожаловать в «console.log»! У нас игра: показываю кусочек кода, а ты угадываешь, что он выведет. Угадаешь 4 из 5 — кофе за счёт заведения. Кофе даёт +30 энергии."), [
        { t: _t("Играю!"), fn: () => CV.mini.guess() }, { t: _t("Просто зашёл") }]) });
      npc({ id: 'ruslan', name: _t("DevOps-инженер Руслан"), tag: 'docker', bg: '#cfe8fa', x: 46 * T + 16, y: 20 * T + 8, talk: n => say(n,
        CV.prog().docker ? _t("Новые заказы на отгрузку. Соберёшь ещё пару образов?") : _t("На складе мы упаковываем приложения в контейнеры. Dockerfile — это рецепт: базовый образ, зависимости, код и команда запуска. Ошибёшься в порядке — сборка упадёт."), [
        { t: _t("Собираю!"), fn: () => CV.mini.docker() }, { t: _t("Позже") }]) });
      npc({ id: 'akim', name: _t("Аким Бекзат"), tag: null, bg: '#f3d0cb', x: 39 * T + 8, y: 10 * T + 6, talk: akim });
      // гость недели у фонтана: каждую неделю новый
      const gst = CV.life.guest();
      npc(Object.assign(gst, { x: 40 * T + 8, y: 19 * T + 8 }));
      A.labels.push({ text: _t("Гость недели"), x: 40 * T + 8, y: 19 * T - 22, color: '#4caf50' });

      // прохожие: гуляют по своим маршрутам, с ними можно поболтать
      const W = (id, name, bg, pts, speed, lines, loop) => ({ id, name, bg, pts: pts.map(([x, y]) => ({ x: x * T, y: y * T })), speed, lines, loop, i: 0, k: 1, x: pts[0][0] * T, y: pts[0][1] * T, dir: 0, anim: 0, wait: Math.random() * 2 });
      const ring = [[47.5, 36.5], [63.5, 36.5], [63.5, 47.5], [47.5, 47.5]];
      A.walkers = [
        W('cit1', _t("Студентка Айжан"), '#fbe7b0', [[4, 23], [29.5, 23], [29.5, 29.5], [42.5, 29.5], [42.5, 23], [69, 23]], 30, [
          _t("Бегу на пары! Сегодня в CapEdu разбираем async/await."), _t("Я перешла на третий курс. Главное — каждый день писать хоть немного кода."),
          _t("В кафе «console.log» лучший капучино. И головоломки!"), _t("Ты тоже из долины? Говорят, там растут подсолнухи-компоненты!")]),
        W('cit2', _t("Курьер Даурен"), '#dde3ea', [[36, 11], [36, 16], [30.5, 17.5], [30.5, 30.5], [36, 31], [36, 48]], 42, [
          _t("Доставляю посылки по всему городу. Маршрут как алгоритм: короче путь — быстрее доставка!"), _t("Некогда болтать, у меня заказ на Docker-склад!"),
          _t("Знаешь, какой самый короткий путь из долины? По главной дороге на север!")]),
        W('cit3', _t("Соседка Мадина"), '#fbd3e2', [[4, 36], [33, 36], [35.5, 36], [35.5, 32]], 26, [
          _t("Я живу на Жилой улице. Тут тихо, и до рынка два шага."), _t("Самса на рынке горячая с утра до вечера. Очень советую!"),
          _t("Мой сын учится в CapEdu на мобильной разработке. Уже сделал своё первое приложение!")]),
        W('cit4', _t("Дедушка Ахмет"), '#e2ecd0', ring, 16, [
          _t("Каждое утро гуляю вокруг пруда. Утки тут меня уже знают!"), _t("В моё время программы писали на перфокартах. А теперь — смотри, какая молодёжь умная!"),
          _t("Не спеши, внучок. Хороший код, как и хорошая прогулка, любит спокойствие.")], true),
        Object.assign(W('cit5', _t("Футболист Санжар"), '#fbd0d0', [[52, 7.5]], 44, [
          _t("Мы играем до десяти голов! Красные пока ведут… или нет?"), _t("После тренировки пойду решать задачки на CapEdu. Футбол и код — оба про командную игру!")]), { side: 0,
          ice: { name: _t("Хоккеист Санжар"), lines: [_t("Зимой стадион заливают, и до конца месяца мы играем в хоккей!"), _t("Шайба скользит быстрее мяча. Как код без лишних циклов!"), _t("Бери клюшку и выходи на лёд! Забьёшь — получишь заряд бодрости.")] } }),
        Object.assign(W('cit6', _t("Футболист Ерасыл"), '#d0e4fb', [[62, 7.5]], 44, [
          _t("Синие всегда отыгрываются!"), _t("Я вратарь и нападающий одновременно. Как фулстек-разработчик!")]), { side: 1,
          ice: { name: _t("Хоккеист Ерасыл"), lines: [_t("Летом футбол, зимой хоккей. Главное — команда!"), _t("Наши вратари берут почти всё. Попробуй их обыграть!"), _t("Просто покататься — это на городской каток за кафе. А в долине зимой открывают «Медеу».")] } }),
        // вратари выходят только зимой, когда на стадионе хоккей
        Object.assign(W('cit7', _t("Вратарь Алмас"), '#f6d4d4', [[49.5, 7.5]], 46, [
          _t("Моя задача — не пропустить ни одной шайбы. Как тесты: ловят ошибки до продакшена!"), _t("Бросай сильнее, я готов!"), _t("Вратарь видит всю площадку. Как архитектор — весь проект.")]), { goalie: 0 }),
        Object.assign(W('cit8', _t("Вратарь Нурбол"), '#d4e6f6', [[64.5, 7.5]], 46, [
          _t("Сегодня я сухой! Ну… почти."), _t("Шайба летит быстро, но реакция — дело тренировки. Как набор кода вслепую!"), _t("Подойди поближе к воротам — и бей в угол.")]), { goalie: 1 }),
      ];
      A.spawn = { x: 36 * T, y: 49 * T, dir: 3 };
      // вокзал на востоке: касса, платформа и пути, поезд в Жибек-Жолы
      CV.rail.layCity({ A, set, add, solid, fill });
    });
  }

  // аким: в первый раз дарит подарок от города, потом рассказывает новости
  function akim(n) {
    const s = CV.state;
    if (!s.cityGift) {
      return say(n, _t("Добро пожаловать в наш город! Я аким, слежу, чтобы всем тут было хорошо. Город растёт: у нас есть рынок, парк с прудом, стадион, кафе и даже Docker-склад. Держи подарок от города новым жителям!"), [
        { t: _t("Спасибо! (+50 монет)"), fn: () => { s.cityGift = 1; CV.reward({ coins: 50, stars: 10 }); CV.sfx('coin'); CV.save(); } }]);
    }
    const g = CV.life.guest();
    const news = [
      _t("На этой неделе к нам приехал {0}. Найдёшь гостя у фонтана — он задаст вопрос.", g.name.replace(/^Гост(ь|ья) /, '')),
      _t("На рынке Жилой улицы продают яблоки и самсу. Еда возвращает энергию!"),
      _t("Торговка Сауле на ярмарке меняет кристаллы на редкие семена. Кристаллы ищи в шахте."),
      _t("Вечером в городе зажигаются фонари. Очень красиво, приходи посмотреть!"),
      _t("Дедушка Ахмет каждый день кормит уток в парке. Говорит, что они понимают по-казахски."),
      _t("Мы мечтаем построить в городе свою IT-школу. А пока лучшие учатся в CapEdu Valley!"),
      _t("На востоке города открылся вокзал! Поезд ходит в Жибек-Жолы — город на Шёлковом пути. Билет продают в кассе."),
    ];
    say(n, news[(s.day + Math.floor(s.minutes / 120)) % news.length], [...(CV.expedition ? [CV.expedition.option()] : []), { t: _t("Буду знать!") }]);
  }

  // рынок: фрукты и самса за монеты
  function market(kind) {
    const s = CV.state;
    const info = kind === 'fruit'
      ? { who: 'fruitSeller', name: _t("Продавщица Гаухар"), bg: '#d6efc0', id: 'apple', price: 8, text: _t("Яблоки из садов у гор! Сладкие, хрустящие. Одно яблоко — +{0} энергии.", CV.FOOD.apple) }
      : { who: 'samsaSeller', name: _t("Повар Тимур-ага"), bg: '#fbe3c4', id: 'samsa', price: 22, text: _t("Самса прямо из тандыра, с мясом и луком! Одна самса — +{0} энергии.", CV.FOOD.samsa) };
    const buy = n => () => {
      const cost = info.price * n;
      if (s.coins < cost) { CV.sfx('bad'); return CV.ui.toast(_t("Не хватает монет: нужно {0}", cost), '#c24470'); }
      s.coins -= cost; CV.addItem(info.id, n); CV.sfx('coin'); CV.game.float(CV.itemIcon(info.id), '+' + n);
      CV.ui.toast(_t("{0} в рюкзаке. Выбери и нажми E, чтобы съесть", CV.ITEMS[info.id].name), '#b5653a');
      CV.save(); CV.hud.update();
    };
    ui.dialog({ who: info.who, name: info.name, bg: info.bg, text: info.text, options: [
      { t: _t("{0} · {1} монет", CV.ITEMS[info.id].name, info.price), fn: buy(1) },
      { t: _t("3 шт. · {0} монет", info.price * 3), fn: buy(3) },
      kind === 'fruit' ? { t: _t("Молоко · 6 монет (для курта и шұбата)"), fn: () => CV.kitchen.buy('milk', 6) }
        : { t: _t("Мясо · 15 монет (для бешбармака и сорпы)"), fn: () => CV.kitchen.buy('meat', 15) },
      { t: _t("Пока ничего") }] });
  }

  // ярмарка: кристаллы → редкие семена, кристальные цветы → монеты
  function fair() {
    const s = CV.state, gems = CV.count('gem'), fl = CV.count('crystal');
    const n = { id: 'saule', name: _t("Торговка Сауле"), bg: '#cdeee9' };
    const opts = [];
    if (gems >= 1) opts.push({ t: _t("Обменять кристалл на редкое семя"), fn: () => { CV.takeItem('gem'); CV.addItem('rareseed'); CV.game.float('rareseed', '+1', P.tealL); CV.sfx('coin'); CV.save(); fair(); } });
    if (gems >= 3) opts.push({ t: _t("Обменять 3 кристалла на 4 семени"), fn: () => { CV.takeItem('gem', 3); CV.addItem('rareseed', 4); CV.game.float('rareseed', '+4', P.tealL); CV.sfx('coin'); CV.save(); fair(); } });
    if (fl >= 1) opts.push({ t: _t("Продать кристальные цветы: {0} × 120", fl), fn: () => { CV.takeItem('crystal', fl); s.fairSold = (s.fairSold || 0) + fl; CV.reward({ coins: fl * 120, stars: fl * 20 }); CV.sfx('coin'); CV.save(); fair(); } });
    opts.push({ t: _t("Уйти") });
    say(n, _t("{0}Меняю кристаллы на редкие семена. Посади такое семя в саду, полей — и вырастет кристальный цветок. Цветок я покупаю за 120 монет! Сейчас у тебя кристаллов: {1}, цветов: {2}.", gems || fl ? '' : _t("Кристаллов у тебя пока нет. Их находят в камнях, в шахте и в тайнике. "), gems, fl), opts);
  }

  /* =====================================================================
     Остров хакатона: сцена, табло и организатор
     ===================================================================== */
  function buildIsland() {
    return makeArea('island', _t("Остров хакатона"), 30, 22, ({ A, get, set, add, solid, npc, tree }) => {
      A.edge = WATER;
      for (let y = 0; y < 22; y++) for (let x = 0; x < 30; x++) {
        const d = ((x + 0.5 - 15) / 11.5) ** 2 + ((y + 0.5 - 9.5) / 7.6) ** 2;
        set(x, y, d <= 1 ? (d > 0.72 ? PATH : GRASS) : WATER);
      }
      for (let y = 16; y < 21; y++) { set(14, y, DOCK); set(15, y, DOCK); }                       // причал
      for (let y = 11; y < 16; y++) for (let x = 13; x <= 16; x++) set(x, y, PATH);           // дорожка от причала: 4 клетки
      for (let x = 8; x < 22; x++) for (let y = 10; y <= 12; y++) set(x, y, PATH);           // к сцене и табло: 3 клетки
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
      A.labels.push({ text: _t("Хакатон недели"), x: sx + 48, y: sy - 4, color: '#e0457b' });
      npc({ id: 'kamila', name: _t("Организатор Камила"), tag: 'hack', bg: '#fbd3e2', x: 13 * T, y: 9 * T + 4, talk: () => CV.hack.talk() });
      A.spawn = { x: 15 * T, y: 17 * T, dir: 3 };
    });
  }

  const cache = {}, BUILD = { city: buildCity, island: buildIsland };
  CV.areas = {
    make: makeArea, say,
    register(id, fn) { BUILD[id] = fn; },
    get(id) { return cache[id] || (cache[id] = BUILD[id]()); },
    // точки интереса текущей карты (для подсказки «E — …»)
    targets(A, pl) {
      const L = [];
      for (const n of A.npcs) if (!n.inside) L.push({ x: n.x, y: n.y - 4, r: 16, label: _t("Говорить: {0}", n.name.split(' ').pop()), npc: n, act: () => {
        n.dir = Math.abs(pl.x - n.x) > Math.abs(pl.y - n.y) ? (pl.x < n.x ? 1 : 2) : (pl.y < n.y ? 3 : 0);
        CV.state.talked[n.id] = true; CV.friends.met(n); if (!CV.course.talk(n, () => n.talk(n))) n.talk(n);
      } });
      if (A.id === 'city') {
        const B = A.buildings;
        // после смены двери закрыты: свет погас — внутри никого
        const door = (key, label, fn, name) => CV.workLit(key)
          ? L.push({ x: B[key].door.x, y: B[key].door.y, r: 18, label, act: fn })
          : L.push({ x: B[key].door.x, y: B[key].door.y, r: 18, label: _t("{0}: закрыто до утра", name), act: () => ui.toast(_t("{0} открывается в 7:00. Приходи завтра!", name), P.yellowD) });
        door('review', _t("Ревью-офис: читать PR"), () => CV.mini.review(), _t("Ревью-офис"));
        door('cafe', _t("Кафе: угадай вывод"), () => CV.mini.guess(), _t("Кафе"));
        door('docker', _t("Склад: собрать Dockerfile"), () => CV.mini.docker(), _t("Склад"));
        door('townhall', _t("Ратуша: к акиму"), () => akim(A.npcs.find(n => n.id === 'akim')), _t("Ратуша"));
        // прилавки работают с 8:00 до 20:00, потом продавцы уходят домой
        const shop = (p, label, fn) => CV.stallOpen()
          ? L.push({ x: p.x, y: p.y + 2, r: 18, label, act: fn })
          : L.push({ x: p.x, y: p.y + 2, r: 18, label: _t("{0}: закрыто", label), act: () => ui.toast(_t("Продавец ушёл домой. Прилавки работают с 8:00 до 20:00"), P.yellowD) });
        shop(A.fair, _t("Ярмарка кристаллов"), fair);
        shop(A.market.fruit, _t("Рынок: фрукты"), () => market('fruit'));
        shop(A.market.samsa, _t("Рынок: самса"), () => market('samsa'));
        for (const w of A.walkers) if (!w.inside) L.push({ npc: w, x: w.x, y: w.y - 4, r: 16, label: _t("Говорить: {0}", w.name.split(' ').pop()), act: () => {
          w.dir = Math.abs(pl.x - w.x) > Math.abs(pl.y - w.y) ? (pl.x < w.x ? 1 : 2) : (pl.y < w.y ? 3 : 0); w.wait = Math.max(w.wait, 3); CV.friends.met(w);
          ui.dialog({ who: w.id, name: w.name, bg: w.bg, text: w.lines[Math.floor(Math.random() * w.lines.length)], options: [{ t: _t("Хорошего дня!") }] });
        } });
      } else if (A.id === 'island') {
        L.push({ x: A.board.x, y: A.board.y, r: 16, label: _t("Табло хакатона"), act: () => CV.hack.board() });
        L.push({ x: A.boat.x, y: A.boat.y - 12, r: 18, label: _t("Плыть обратно на причал"), act: () => CV.game.leaveArea() });
      }
      if (A.rail) CV.rail.targets(A, pl, L); // касса вокзала и двери поезда
      if (A.extraTargets) A.extraTargets(L, pl);
      return L;
    },
    fair,
  };
})();
