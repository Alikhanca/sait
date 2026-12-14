/* CapEdu Valley — карта кампуса, объекты и столкновения */
(function () {
  const CV = window.CV;
  const { mk, rng } = CV.gfx;
  const T = (CV.T = 16);
  const MW = (CV.MW = 92), MH = (CV.MH = 70);
  const GRASS = 0, PATH = 1, COBBLE = 2, WATER = 3, DOCK = 4;

  const W = (CV.world = {
    ground: new Uint8Array(MW * MH),
    objects: [],   // статичные объекты для отрисовки {x,y,sy,img,ox,oy,kind}
    solids: [],    // прямоугольники столкновений {x,y,w,h}
    plots: [],     // грядки {tx,ty}
    rocks: [],
    buildings: {},
    labels: [],
  });
  const g = W.ground;
  const get = (x, y) => (x < 0 || y < 0 || x >= MW || y >= MH ? GRASS : g[y * MW + x]);
  const set = (x, y, v) => { if (x >= 0 && y >= 0 && x < MW && y < MH) g[y * MW + x] = v; };
  W.tileAt = get;

  /* ---------- раскладка ---------- */
  for (let y = 1; y < MH - 1; y++) for (let x = 23; x <= 26; x++) set(x, y, PATH);  // главная вертикальная дорога: 4 клетки
  for (let x = 2; x < 67; x++) { if (x < 64) set(x, 15, PATH); set(x, 16, PATH); set(x, 17, PATH); } // главная горизонтальная, до причала: 3 клетки
  for (let y = 13; y < 16; y++) { set(9, y, PATH); set(10, y, PATH); set(38, y, PATH); set(39, y, PATH); } // к библиотеке и шахте
  for (let x = 26; x < 49; x++) { set(x, 25, PATH); set(x, 26, PATH); set(x, 27, PATH); } // нижняя тропа к мастерской: 3 клетки
  for (let y = 18; y < 28; y++) { set(10, y, PATH); set(11, y, PATH); }            // тропа в сад
  // площадь рисуется отдельно — ровным пиксельным кругом поверх тайлов
  const PLAZA = (W.plaza = { x: 25 * T, y: 17 * T, r: 76 });
  // пруд
  for (let y = 24; y < 31; y++) for (let x = 16; x < 25; x++)
    if (((x + 0.5 - 20) / 2.9) ** 2 + ((y + 0.5 - 27.5) / 2.0) ** 2 <= 1) set(x, y, WATER);
  // --- новые земли: восток и юг ---
  for (let y = 13; y < 16; y++) { set(58, y, PATH); set(59, y, PATH); }            // к лаборатории тестов
  for (let x = 4; x < 68; x++) { set(x, 44, PATH); set(x, 45, PATH); set(x, 46, PATH); } // южная тропа, уходит в лес: 3 клетки
  for (let y = 42; y < 44; y++) { set(14, y, PATH); set(15, y, PATH); }            // к офису аналитики
  for (let y = 27; y < 44; y++) { set(46, y, PATH); set(47, y, PATH); set(48, y, PATH); } // от мастерской на юг: 3 клетки
  // пруд на лугу
  for (let y = 46; y < 55; y++) for (let x = 4; x < 15; x++)
    if (((x + 0.5 - 9) / 3.2) ** 2 + ((y + 0.5 - 50.5) / 2.1) ** 2 <= 1) set(x, y, WATER);
  // озерцо у шахты
  for (let y = 3; y < 8; y++) for (let x = 42; x < 48; x++)
    if (((x + 0.5 - 45) / 2.3) ** 2 + ((y + 0.5 - 5) / 1.6) ** 2 <= 1) set(x, y, WATER);

  // рудная шахта на юге: тропа от южной дороги к входу и к обменнику
  for (let y = 39; y < 44; y++) { set(37, y, PATH); set(38, y, PATH); }
  for (let x = 39; x < 45; x++) { set(x, 42, PATH); set(x, 43, PATH); }

  // жилая улица на юге: дома жителей, твой дом и пекарня у площади
  const SR = (W.streetRow = 58);
  for (let x = 14; x < 88; x++) { set(x, SR, PATH); set(x, SR + 1, PATH); set(x, SR + 2, PATH); } // улица: 3 клетки
  for (let y = 46; y < SR; y++) { set(46, y, PATH); set(47, y, PATH); set(48, y, PATH); } // от южной тропы к улице
  set(18, SR - 1, PATH); set(19, SR - 1, PATH);                                      // к твоему дому
  // лесная тропа к пляжу на берегу моря
  for (let y = 15; y < SR + 3; y++) { set(85, y, PATH); set(86, y, PATH); set(87, y, PATH); }
  for (let x = 81; x < 86; x++) { set(x, 15, PATH); set(x, 16, PATH); set(x, 17, PATH); }
  for (let y = 13; y < 16; y++) { set(29, y, PATH); set(30, y, PATH); }            // к пекарне
  // «Медеу» к востоку от мастерской: зимой каток, в остальные сезоны — стритбольная площадка; вокруг дорожка, входы с главной дороги и с нижней тропы
  const MEDEU = (W.medeu = { x: 51 * T, y: 22 * T, w: 11 * T, h: 8 * T });
  const MEDEU_GAPS = { n: [55 * T, 58 * T], w: [25 * T, 28 * T] };
  for (let y = 21; y <= 33; y++) for (let x = 50; x <= 62; x++) set(x, y, PATH); // снизу — площадка у лавочек для зрителей, лес отступает
  for (let y = 18; y < 21; y++) for (let x = 55; x < 58; x++) set(x, y, PATH);
  for (let y = 25; y < 28; y++) set(49, y, PATH);

  // море на востоке: берег петляет, на юге уходит за край карты; вдоль берега песчаный пляж
  const coast = y => y < 34 ? 67 + Math.round(Math.sin(y * 0.45) * 1.2 + (y < 12 ? (12 - y) * 0.2 : 0)) : 67 + 0.55 * (y - 34) ** 2;
  const SEA = (W.sea = new Uint8Array(MW * MH));
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (x >= coast(y)) { set(x, y, WATER); SEA[y * MW + x] = 1; }
  for (let y = 0; y < MH; y++) for (let x = 56; x < MW; x++) {
    if (get(x, y) !== GRASS) continue;
    let near = false;
    for (let dy = -2; dy <= 2 && !near; dy++) for (let dx = -2; dx <= 2; dx++) if (SEA[(y + dy) * MW + x + dx] && y + dy >= 0 && y + dy < MH && x + dx < MW) { near = true; break; }
    if (near) set(x, y, PATH);
  }
  // причал заходит в море
  for (let x = 67; x < 73; x++) { set(x, 16, DOCK); set(x, 17, DOCK); }
  const CLEARING = { tx: 70, ty: 45 };       // тайная поляна в лесу
  const MEADOW = { x0: 2, y0: 46, x1: 23, y1: 54 };

  /* ---------- пререндер земли: общий для долины, города и острова ---------- */
  const P = CV.P;
  CV.TILE = { GRASS, PATH, COBBLE, WATER, DOCK };
  CV.paintGround = function (get, MW, MH, meadow) {
    const [gc, gx] = mk(MW * T, MH * T);
    for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
      const t = get(tx, ty), X = tx * T, Y = ty * T, seed = tx * 131 + ty * 977 + 7;
      if (t === GRASS) CV.tiles.grass(gx, X, Y, seed);
      else if (t === PATH) CV.tiles.path(gx, X, Y, seed);
      else if (t === COBBLE) CV.tiles.cobble(gx, X, Y);
      else if (t === WATER) CV.tiles.water(gx, X, Y, seed);
      else if (t === DOCK) {
        gx.fillStyle = P.wood; gx.fillRect(X, Y, 16, 16);
        for (let k = 0; k < 16; k += 4) { gx.fillStyle = P.woodD; gx.fillRect(X + k, Y, 1, 16); gx.fillStyle = P.woodL; gx.fillRect(X + k + 1, Y, 1, 16); }
        const topD = get(tx, ty - 1) !== DOCK;
        gx.fillStyle = P.woodDD; gx.fillRect(X, Y + (topD ? 0 : 15), 16, 1);
        if (tx % 3 === 0) { gx.fillStyle = P.woodDD; gx.fillRect(X + 1, Y + (topD ? 1 : 13), 3, 2); }
        continue;
      }
      if (t === GRASS) {
        if (meadow && meadow(tx, ty)) { // луг: больше цветов
          const fr = rng(seed + 5);
          for (let k = 0; k < 2; k++) {
            const a = X + 2 + Math.floor(fr() * 12), b = Y + 2 + Math.floor(fr() * 12);
            const fc = [P.white, P.yellow, P.pinkL, '#b9a6ff', P.orangeL][Math.floor(fr() * 5)];
            gx.fillStyle = fc; gx.fillRect(a - 1, b, 3, 1); gx.fillRect(a, b - 1, 1, 3);
            gx.fillStyle = P.yellowD; gx.fillRect(a, b, 1, 1);
          }
        }
        continue;
      }
      const same = t === PATH ? v => v === PATH || v === COBBLE : t === WATER ? v => v === WATER || v === DOCK : v => v === t;
      const top = !same(get(tx, ty - 1)), bot = !same(get(tx, ty + 1)), lef = !same(get(tx - 1, ty)), rig = !same(get(tx + 1, ty));
      const R = (a, b, w, h, c) => { gx.fillStyle = c; gx.fillRect(X + a, Y + b, w, h); };
      if (t === WATER) {
        if (top) { R(0, 0, 16, 3, P.path); R(0, 3, 16, 1, P.waterL); }
        if (bot) { R(0, 13, 16, 3, P.path); R(0, 12, 16, 1, P.waterD); }
        if (lef) { R(0, 0, 3, 16, P.path); R(3, 0, 1, 16, P.waterL); }
        if (rig) { R(13, 0, 3, 16, P.path); R(12, 0, 1, 16, P.waterD); }
      } else {
        const ec = t === PATH ? P.pathD : P.stoneDD;
        if (top) R(0, 0, 16, 1, ec);
        if (bot) R(0, 15, 16, 1, ec);
        if (lef) R(0, 0, 1, 16, ec);
        if (rig) R(15, 0, 1, 16, ec);
      }
      const corner = (cx, cy, sx, sy) => { // скругление внешнего угла
        R(cx, cy, 1, 1, P.grass); R(cx + sx, cy, 1, 1, P.grass); R(cx, cy + sy, 1, 1, P.grass);
        R(cx + sx, cy + sy, 1, 1, t === WATER ? P.path : t === PATH ? P.pathD : P.stoneDD);
        if (t === WATER) { R(cx + 2 * sx, cy, 1, 1, P.grass); R(cx, cy + 2 * sy, 1, 1, P.grass); }
      };
      const grassy = (dx, dy) => get(tx + dx, ty + dy) === GRASS;
      if (top && lef && grassy(-1, -1)) corner(0, 0, 1, 1);
      if (top && rig && grassy(1, -1)) corner(15, 0, -1, 1);
      if (bot && lef && grassy(-1, 1)) corner(0, 15, 1, -1);
      if (bot && rig && grassy(1, 1)) corner(15, 15, -1, -1);
    }
    return [gc, gx];
  };
  const [gc, gx] = CV.paintGround(get, MW, MH, (tx, ty) => tx >= MEADOW.x0 && tx <= MEADOW.x1 && ty >= MEADOW.y0 && ty <= MEADOW.y1);
  W.groundCanvas = gc;
  W.medeuImg = { winter: CV.rink.overlay(MEDEU, 'medeu', MEDEU_GAPS), warm: CV.rink.overlay(MEDEU, 'court', MEDEU_GAPS) };

  (function plaza() {
    const [pc, px] = mk(32, 32);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) CV.tiles.cobble(px, i * 16, j * 16);
    const pat = px.getImageData(0, 0, 32, 32).data;
    const x0 = PLAZA.x - PLAZA.r - 2, y0 = PLAZA.y - PLAZA.r - 2, sz = PLAZA.r * 2 + 4;
    const img = gx.getImageData(x0, y0, sz, sz), d = img.data;
    const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const rim = hex(P.stoneDD), rim2 = hex(P.stoneD), sh = hex(P.grassDD);
    for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) {
      const dist = Math.hypot(x0 + x + 0.5 - PLAZA.x, y0 + y + 0.5 - PLAZA.y);
      const i = (y * sz + x) * 4;
      let c = null;
      if (dist <= PLAZA.r - 2) { const k = (((y0 + y) % 32) * 32 + ((x0 + x) % 32)) * 4; c = [pat[k], pat[k + 1], pat[k + 2]]; }
      else if (dist <= PLAZA.r - 1) c = rim2;
      else if (dist <= PLAZA.r) c = rim;
      else if (dist <= PLAZA.r + 1 && y0 + y > PLAZA.y && get(Math.floor((x0 + x) / T), Math.floor((y0 + y) / T)) === GRASS) c = sh;
      if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
    }
    gx.putImageData(img, x0, y0);
  })();

  /* ---------- объекты ---------- */
  function addObj(o) { W.objects.push(o); return o; }
  function solid(x, y, w, h) { W.solids.push({ x, y, w, h }); }
  function building(key, tx, ty, img, label, color) {
    const x = tx * T, y = ty * T;
    const b = { key, x, y, door: { x: x + 48, y: y + 86 }, label, color };
    W.buildings[key] = b;
    addObj({ img, x, y, sy: y + 84, kind: key });
    solid(x + 8, y + 46, 80, 38);
    solid(x + 34, y + 82, 28, 3);
    W.labels.push({ text: label, x: x + 48, y: y - 4, color });
    return b;
  }
  building('library', 7, 7, CV.spr.library, _t("Библиотека · CS50"), P.purple);
  building('mine', 36, 7, CV.spr.mine, _t("Шахта-серверная · Backend"), P.teal);
  building('workshop', 36, 19, CV.spr.workshop, _t("Мастерская · Mobile"), P.pink);
  building('qalab', 56, 7, CV.spr.qalab, _t("Лаборатория тестов · QA"), '#6aa83a');
  building('office', 12, 37, CV.spr.office, _t("Офис аналитики · SQL"), P.blue);
  building('bakery', 27, 7, CV.spr.bakery, _t("Пекарня"), '#b5653a');
  building('home', 16, SR - 6, CV.spr.cottage, _t("Твой дом"), P.orange);
  // почтовый ящик у твоего дома
  W.mailbox = { x: 352, y: SR * T - 6 };
  W.mailboxObj = addObj({ img: CV.spr.mailbox[0], x: W.mailbox.x - 7, y: W.mailbox.y - 22, sy: W.mailbox.y, kind: 'mailbox', shadow: 5 });
  solid(W.mailbox.x - 5, W.mailbox.y - 5, 10, 5);
  // домики жителей вдоль улицы; дверь выходит прямо на улицу
  W.huts = {};
  [['nurlan', 28], ['zhanar', 34], ['aidos', 40], ['gulnara', 50], ['bauyrzhan', 56], ['serik', 62]].forEach(([id, tx]) => {
    const x = tx * T, y = SR * T - 66;
    const h = (W.huts[id] = { id, x, y, door: { x: x + 32, y: y + 64 }, win: [[x + 11, y + 42, 10, 8], [x + 43, y + 42, 10, 8]] });
    h.obj = addObj({ img: CV.spr.huts[id], x, y, sy: y + 60, kind: 'hut', hut: h });
    solid(x + 5, y + 38, 54, 22);
  });
  W.labels.push({ text: _t("Жилая улица"), x: 25 * T, y: (SR - 3) * T, color: P.orange });
  W.labels.push({ text: _t("Пляж"), x: 86 * T, y: 40 * T, color: '#d9a23a' });
  // клумбы перед заборчиком: за ними ухаживает садовница
  W.beds = [];
  [272, 336].concat(Object.values(W.huts).map(h => h.x + 32)).forEach((bx, i) => {
    const b = { x: bx, y: (SR + 3) * T + 13, v: i % 3 };
    W.beds.push(b);
    addObj({ img: CV.spr.bed[i % 3], x: bx - 10, y: b.y - 14, sy: b.y, kind: 'bed', bed: b });
    solid(bx - 9, b.y - 7, 18, 7);
  });
  W.labels.push({ text: _t("Море"), x: 80 * T, y: 9 * T, color: P.water });
  W.labels.push({ text: _t("Лес"), x: 60 * T, y: 36 * T, color: P.leafD });
  W.labels.push({ text: _t("Луг"), x: 18 * T, y: 49 * T, color: P.pink });
  W.labels.push({ text: _t("Сад · Frontend"), x: 10.9 * T, y: 20.4 * T, color: P.orange }); // за калиткой, чтобы не закрывать Мадину
  W.labels.push({ text: _t("Площадь · Fullstack"), x: 25 * T, y: 22.3 * T, color: P.yellowD, below: true });

  // рудная шахта: вход в холме и обменник рядом
  W.cave = { x: 38 * T, y: 39 * T };
  {
    const c = W.cave;
    addObj({ img: CV.spr.caveEntrance, x: c.x - 42, y: c.y - 54, sy: c.y + 2, kind: 'cave' });
    solid(c.x - 40, c.y - 22, 28, 24); solid(c.x + 11, c.y - 22, 29, 24); solid(c.x - 12, c.y - 22, 23, 14);
    W.labels.push({ text: _t("Шахта · руда"), x: c.x, y: c.y - 54, color: '#b07a4a' });
  }
  W.kiosk = { x: 43 * T, y: 42 * T };
  {
    const k = W.kiosk;
    addObj({ img: CV.spr.kioskFront, x: k.x - 28, y: k.y - 46, sy: k.y, kind: 'kiosk' });
    solid(k.x - 26, k.y - 18, 52, 18);
    W.labels.push({ text: _t("Обменник"), x: k.x, y: k.y - 50, color: P.yellowD });
  }
  W.clearZone = { x0: W.cave.x - 60, y0: W.cave.y - 72, x1: W.kiosk.x + 40, y1: W.kiosk.y + 8 };

  // фонтан
  W.fountain = { x: 25 * T, y: 17 * T + 10 };
  addObj({ img: CV.spr.fountain, x: 25 * T - 29, y: 17 * T - 32, sy: 17 * T + 14, kind: 'fountain' });
  solid(25 * T - 24, 17 * T - 2, 48, 18);

  // «Медеу»: бортики катка зимой, забор и кольца площадки летом, прожекторы по углам и скамейки для зрителей
  {
    const r = MEDEU, cy = r.y + r.h / 2;
    for (const [kit, flag] of [['ice', 'winter'], ['court', 'warm']]) {
      const pc = CV.rink.pieces(r, MEDEU_GAPS, kit);
      for (const o of pc.objs) addObj(Object.assign(o, { [flag]: true }));
      if (flag === 'winter') W.solids.push(...pc.solids); // стенки у катка и забора одинаковые
    }
    W.hoops = [{ x: r.x + 19, y: cy + 2, h: 28, dir: 1 }, { x: r.x + r.w - 19, y: cy + 2, h: 28, dir: -1 }];
    addObj({ img: CV.spr.hoop, x: r.x + 2, y: cy - 41, sy: cy + 2, kind: 'hoop', warm: true });
    addObj({ img: CV.spr.hoopR, x: r.x + r.w - 26, y: cy - 41, sy: cy + 2, kind: 'hoop', warm: true });
    W.solids.push({ x: r.x + 2, y: cy - 1, w: 7, h: 3, warm: true }, { x: r.x + r.w - 9, y: cy - 1, w: 7, h: 3, warm: true });
    for (const [px, py] of [[r.x - 10, r.y - 6], [r.x + r.w + 10, r.y - 6], [r.x - 10, r.y + r.h + 10], [r.x + r.w + 10, r.y + r.h + 10]]) {
      addObj({ img: CV.spr.lamp, x: px - 5, y: py - 33, sy: py - 1, kind: 'lamp', shadow: 4, lx: px, ly: py });
      solid(px - 3, py - 5, 6, 4);
    }
    for (const bx of [r.x + 22, r.x + r.w - 52]) { addObj({ img: CV.spr.bench, x: bx, y: r.y + r.h + 12, sy: r.y + r.h + 26, kind: 'deco' }); solid(bx + 1, r.y + r.h + 16, 28, 8); } // за лавочками остаётся проход вдоль бортика
    W.medeuLabel = { text: _t("Каток «Медеу»"), x: r.x + r.w / 2, y: r.y - 12, color: '#2f6fd6' }; // надпись меняется по сезону (game.js)
    W.labels.push(W.medeuLabel);
  }

  // Git-причал: табличка, лодка до острова хакатона (появляется после первого урока)
  W.pierSign = { x: 1046, y: 252 };
  addObj({ img: CV.spr.sign, x: W.pierSign.x - 11, y: W.pierSign.y - 25, sy: W.pierSign.y, kind: 'sign', shadow: 6 });
  solid(W.pierSign.x - 3, W.pierSign.y - 4, 6, 4);
  W.labels.push({ text: _t("Git-причал"), x: W.pierSign.x, y: W.pierSign.y - 30, color: '#f05033' });
  W.boat = { x: 70 * T + 8, y: 19 * T + 2 };
  addObj({ img: CV.spr.boat, x: W.boat.x - 20, y: W.boat.y - 22, sy: W.boat.y, kind: 'boat' });
  // северная дорога уходит в город
  W.labels.push({ text: _t("Город ↑"), x: 25 * T, y: 3.4 * T, color: '#9b5de5', below: true });

  // доска объявлений и сундук с семенами
  W.board = { x: 21 * T + 15, y: 13 * T + 8 };
  addObj({ img: CV.spr.board, x: W.board.x - 15, y: W.board.y - 24, sy: W.board.y, kind: 'board' });
  solid(W.board.x - 12, W.board.y - 5, 24, 5);
  W.chest = { x: 13 * T + 8, y: 18 * T + 6 };
  addObj({ img: CV.spr.chest, x: W.chest.x - 10, y: W.chest.y - 15, sy: W.chest.y, kind: 'chest' });
  solid(W.chest.x - 8, W.chest.y - 8, 16, 7);

  // пульт Код-сада у ворот сада
  W.terminal = { x: 7 * T + 9, y: 18 * T + 12 };
  addObj({ img: CV.spr.terminal, x: W.terminal.x - 9, y: W.terminal.y - 23, sy: W.terminal.y, kind: 'terminal', shadow: 7 });
  solid(W.terminal.x - 7, W.terminal.y - 5, 14, 5);

  // тайник на лесной поляне
  W.secret = { x: (CLEARING.tx + 1) * T + 8, y: CLEARING.ty * T + 6 };
  addObj({ img: CV.spr.chest, x: W.secret.x - 10, y: W.secret.y - 15, sy: W.secret.y, kind: 'secret' });
  solid(W.secret.x - 8, W.secret.y - 8, 16, 7);

  // сад: забор и грядки
  const fx0 = 5, fx1 = 16, fy0 = 19, fy1 = 28;
  for (let x = fx0; x <= fx1; x++) for (const y of [fy0, fy1]) {
    if (y === fy0 && (x === 10 || x === 11)) continue;
    addObj({ img: CV.spr.fenceH, x: x * T, y: y * T - 2, sy: y * T + 14 });
    solid(x * T, y * T + 8, 16, 6);
  }
  for (let y = fy0 + 1; y < fy1; y++) for (const x of [fx0, fx1]) {
    addObj({ img: CV.spr.fenceV, x: x * T, y: y * T - 2, sy: y * T + 14 });
    solid(x * T + 5, y * T, 6, 16);
  }
  for (const ty of [21, 23, 25]) for (const tx of [7, 8, 13, 14]) W.plots.push({ tx, ty });

  // деревья: кайма по краям + несколько внутри
  const r = rng(42);
  const KEEP = [[198, 216], [146, 298], [662, 216], [588, 416], [978, 216], [274, 696], [1032, 316], [1046, 252]];
  const occupied = (tx, ty, rad) => {
    for (let y = ty - rad; y <= ty + rad; y++) for (let x = tx - rad; x <= tx + rad; x++) if (get(x, y) !== GRASS) return true;
    for (const b of Object.values(W.buildings)) if (tx * T > b.x - 24 && tx * T < b.x + 120 && ty * T > b.y - 8 && ty * T < b.y + 120) return true;
    if (tx >= fx0 - 1 && tx <= fx1 + 1 && ty >= fy0 - 1 && ty <= fy1 + 1) return true;
    if (Math.abs(tx - 21) < 3 && Math.abs(ty - 13) < 2) return true;
    if (Math.abs(tx - 7) < 2 && Math.abs(ty - 18) < 2) return true;                       // пульт Код-сада
    if (Math.hypot(tx - CLEARING.tx, ty - CLEARING.ty) < 4.5) return true;                // поляна
    const z = W.clearZone, px = tx * T + 8, py = ty * T + 12;
    if (px > z.x0 - 10 && px < z.x1 + 10 && py > z.y0 && py < z.y1 + 40) return true;     // шахта и обменник
    if (KEEP.some(([kx, ky]) => Math.abs(tx * T + 8 - kx) < 28 && Math.abs(ty * T + 8 - ky) < 28)) return true; // менторы
    if (inHut(tx * T + 8, ty * T + 12)) return true;
    if (ty >= SR - 8 && ty <= SR + 4 && tx >= 13 && tx < 69) return true;                // улица и клумбы
    return false;
  };
  function inHut(px, py) {
    for (const h of Object.values(W.huts)) if (px > h.x - 20 && px < h.x + 84 && py > h.y - 6 && py < h.y + 80) return true;
    for (const b of Object.values(W.buildings)) if (px > b.x - 6 && px < b.x + 102 && py > b.y - 4 && py < b.y + 96) return true;
    return false;
  }
  const treeAt = (px, py, i) => {
    const img = CV.spr.trees[i % CV.spr.trees.length];
    addObj({ img, x: px - 17, y: py - 39, sy: py, kind: 'tree', shadow: 12 });
    solid(px - 5, py - 6, 10, 6);
  };
  let ti = 0;
  const border = [];
  for (let x = 0; x < MW; x += 2) { border.push([x, 1]); border.push([x + 1, MH - 1]); }
  for (let y = 3; y < MH - 1; y += 2) { border.push([0, y]); border.push([MW - 1, y + 1]); }
  for (const [tx, ty] of border) {
    if (tx >= 23 && tx <= 26) continue; // проход на дорогу
    if (get(tx, ty) !== GRASS) continue;
    treeAt(tx * T + 8 + Math.floor(r() * 6 - 3), ty * T + 12, ti++);
  }
  const inner = [[4, 5], [15, 5], [19, 8], [30, 8], [33, 12], [4, 12], [16, 12], [46, 12], [20, 21], [30, 21], [33, 29], [44, 30], [3, 24], [27, 31], [20, 3], [31, 3], [46, 20], [14, 31], [8, 31], [40, 29], [47, 9]];
  for (const [tx, ty] of inner) if (!occupied(tx, ty, 1)) treeAt(tx * T + 8, ty * T + 12, ti++);
  // новые земли: густой лес на юго-востоке и редкие деревья по остальным краям
  for (let ty = 32; ty < MH - 2; ty += 2) for (let tx = 48; tx < MW - 1; tx += 2) {
    const jx = Math.floor(r() * 3) - 1, jy = Math.floor(r() * 2);
    if (r() < 0.86 && !occupied(tx + jx, ty + jy, 1)) treeAt((tx + jx) * T + 8 + Math.floor(r() * 6 - 3), (ty + jy) * T + 12, ti++);
  }
  const sparse = [[50, 2, 64, 31], [27, 28, 46, 43], [2, 31, 47, MH - 1], [82, 2, MW - 1, 31]];
  for (const [x0, y0, x1, y1] of sparse)
    for (let ty = y0; ty < y1; ty += 3) for (let tx = x0; tx < x1; tx += 3) {
      const jx = Math.floor(r() * 3) - 1, jy = Math.floor(r() * 3) - 1;
      if (r() < 0.3 && !occupied(tx + jx, ty + jy, 1)) treeAt((tx + jx) * T + 8, (ty + jy) * T + 12, ti++);
    }
  // кусты
  const bushes = [[13, 11], [34, 14], [22, 9], [28, 9], [17, 14], [3, 18], [34, 23], [22, 31], [46, 27], [29, 30], [5, 8], [44, 15],
    [53, 12], [62, 11], [52, 22], [63, 27], [20, 40], [32, 47], [40, 38], [6, 41], [26, 52], [16, 47], [44, 52], [36, 33],
    [84, 8], [89, 21], [83, 27], [10, 64], [31, 66], [41, 63], [6, 58], [90, 12]];
  bushes.forEach(([tx, ty], i) => {
    if (occupied(tx, ty, 0)) return;
    addObj({ img: CV.spr.bushes[i % 2], x: tx * T - 1, y: ty * T, sy: ty * T + 14, kind: 'bush', shadow: 8 });
    solid(tx * T + 2, ty * T + 8, 12, 6);
  });
  // фонари вдоль дорог и на площади: ставятся только на свободную траву
  const lampAt = (px, py) => {
    const tx = Math.floor(px / T), ty = Math.floor(py / T), b = { x: px - 6, y: py - 8, w: 12, h: 10 };
    if (get(tx, ty) !== GRASS && Math.hypot(px - PLAZA.x, py - PLAZA.y) > PLAZA.r - 6) return;
    if (inHut(px, py) || W.solids.some(s => b.x < s.x + s.w + 4 && b.x + b.w + 4 > s.x && b.y < s.y + s.h + 4 && b.y + b.h + 4 > s.y)) return;
    if (W.objects.some(o => o.kind === 'lamp' && Math.hypot(o.lx - px, o.ly - py) < 60)) return;
    addObj({ img: CV.spr.lamp, x: px - 5, y: py - 33, sy: py - 1, kind: 'lamp', shadow: 4, lx: px, ly: py });
    solid(px - 3, py - 5, 6, 4);
  };
  for (const [dx, dy] of [[-66, -26], [66, -26], [-62, 40]]) lampAt(PLAZA.x + dx, PLAZA.y + dy);
  for (const tx of [6, 14, 34, 44, 52, 62]) lampAt(tx * T + 8, 14 * T + 12);
  for (const tx of [18, 32, 40, 56]) lampAt(tx * T + 8, 18 * T + 12);
  for (const ty of [6, 10, 22, 30, 36, 40, 50, 54]) { lampAt(22 * T + 8, ty * T + 12); lampAt(27 * T + 8, ty * T + 12); }
  for (const tx of [8, 22, 30, 56]) lampAt(tx * T + 8, 43 * T + 12);
  for (const tx of [20, 40]) lampAt(tx * T + 8, 47 * T + 12);
  for (const tx of [20, 30, 40, 52, 62, 72, 82]) lampAt(tx * T + 8, (SR + 3) * T + 12);
  // лавочки у прудов, у причала и у пекарни: на них можно присесть (ставятся только на свободное место)
  const benchAt = (px, py) => {
    const bx = { x: px + 1, y: py + 4, w: 28, h: 8 };
    if (W.solids.some(s => bx.x < s.x + s.w + 3 && bx.x + bx.w + 3 > s.x && bx.y < s.y + s.h + 3 && bx.y + bx.h + 3 > s.y)) return;
    for (let x = px; x <= px + 30; x += 15) if (get(Math.floor(x / T), Math.floor((py + 10) / T)) === WATER) return;
    addObj({ img: CV.spr.bench, x: px, y: py, sy: py + 14, kind: 'deco' }); solid(px + 1, py + 4, 28, 8);
  };
  for (const [px, py] of [[300, 372], [96, 716], [150, 716], [934, 296], [440, 120], [330, 120]]) benchAt(px, py);

  // камни (можно разбить киркой)
  const rocks = [[12, 14], [33, 16], [42, 18], [19, 19], [29, 28], [45, 23], [17, 7], [27, 6], [6, 15], [35, 29],
    [54, 19], [61, 24], [51, 9], [30, 39], [9, 38], [38, 48], [20, 53], [57, 41], [64, 49], [3, 30],
    [88, 9], [83, 23], [20, 64], [36, 65], [12, 61], [90, 27]];
  rocks.forEach(([tx, ty], i) => {
    if (get(tx, ty) !== GRASS || inHut(tx * T + 8, ty * T + 12)) return;
    const rk = { id: i, x: tx * T + 8, y: ty * T + 12 };
    rk.obj = addObj({ img: CV.spr.rocks[i % 2], x: rk.x - 7, y: rk.y - 10, sy: rk.y, kind: 'rock', shadow: 6 });
    rk.solid = { x: rk.x - 6, y: rk.y - 5, w: 12, h: 5 };
    W.solids.push(rk.solid);
    W.rocks.push(rk);
  });

  /* ---------- столкновения ---------- */
  W.blocked = function (x0, y0, x1, y1, ignore) {
    if (x0 < 4 || y0 < 4 || x1 > MW * T - 4 || y1 > MH * T - 4) return true;
    for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++)
      for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++)
        // кромка берега (3px песка) проходима
        if (get(tx, ty) === WATER && !(SEA[ty * MW + tx] === 0 && CV.frozen())) { // зимой пруды замерзают — по льду можно ходить, море не замерзает
          const l = tx * T + (get(tx - 1, ty) === WATER ? 0 : 3), rr = tx * T + (get(tx + 1, ty) === WATER ? 16 : 13);
          const t = ty * T + (get(tx, ty - 1) === WATER ? 0 : 3), b = ty * T + (get(tx, ty + 1) === WATER ? 16 : 13);
          if (x1 > l && x0 < rr && y1 > t && y0 < b) return true;
        }
    for (const s of W.solids) {
      if (s.off || s === ignore || (s.warm && CV.frozen())) continue;
      if (x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h) return true;
    }
    return false;
  };
  W.isWater = (tx, ty) => get(tx, ty) === WATER;
  W.inMedeu = (tx, ty) => CV.rink.inside(MEDEU, tx * T + 8, ty * T + 8);
  W.isIce = (tx, ty) => CV.frozen() && (W.inMedeu(tx, ty) || (get(tx, ty) === WATER && SEA[ty * MW + tx] === 0));
  W.waterTiles = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (get(tx, ty) === WATER) W.waterTiles.push([tx, ty]);
  W.pondTiles = W.waterTiles.filter(([tx, ty]) => !SEA[ty * MW + tx]);
  // полоса прибоя: клетки моря, у которых слева или снизу суша
  W.surf = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (SEA[ty * MW + tx]) {
    if (get(tx - 1, ty) !== WATER && get(tx - 1, ty) !== DOCK) W.surf.push([tx, ty, 0]);
    if (ty + 1 < MH && get(tx, ty + 1) !== WATER && get(tx, ty + 1) !== DOCK) W.surf.push([tx, ty, 1]);
  }
})();
