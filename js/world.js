/* CapEdu Valley — карта кампуса, объекты и столкновения */
(function () {
  const CV = window.CV;
  const { mk, rng } = CV.gfx;
  const T = (CV.T = 16);
  const MW = (CV.MW = 50), MH = (CV.MH = 34);
  const GRASS = 0, PATH = 1, COBBLE = 2, WATER = 3;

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
  for (let y = 1; y < MH - 1; y++) { set(24, y, PATH); set(25, y, PATH); }          // главная вертикальная тропа
  for (let x = 2; x < MW - 2; x++) { set(x, 16, PATH); set(x, 17, PATH); }         // главная горизонтальная
  for (let y = 13; y < 16; y++) { set(9, y, PATH); set(10, y, PATH); set(38, y, PATH); set(39, y, PATH); } // к библиотеке и шахте
  for (let x = 26; x < 46; x++) { set(x, 25, PATH); set(x, 26, PATH); }            // нижняя тропа к мастерской
  for (let y = 18; y < 28; y++) { set(10, y, PATH); set(11, y, PATH); }            // тропа в сад
  // площадь рисуется отдельно — ровным пиксельным кругом поверх тайлов
  const PLAZA = { x: 25 * T, y: 17 * T, r: 76 };
  // пруд
  for (let y = 24; y < 31; y++) for (let x = 16; x < 25; x++)
    if (((x + 0.5 - 20) / 2.9) ** 2 + ((y + 0.5 - 27.5) / 2.0) ** 2 <= 1) set(x, y, WATER);
  // озерцо у шахты
  for (let y = 3; y < 8; y++) for (let x = 42; x < 48; x++)
    if (((x + 0.5 - 45) / 2.3) ** 2 + ((y + 0.5 - 5) / 1.6) ** 2 <= 1) set(x, y, WATER);

  /* ---------- пререндер земли ---------- */
  const [gc, gx] = mk(MW * T, MH * T);
  W.groundCanvas = gc;
  const P = CV.P;
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) {
    const t = get(tx, ty), X = tx * T, Y = ty * T, seed = tx * 131 + ty * 977 + 7;
    if (t === GRASS) CV.tiles.grass(gx, X, Y, seed);
    else if (t === PATH) CV.tiles.path(gx, X, Y, seed);
    else if (t === COBBLE) CV.tiles.cobble(gx, X, Y);
    else if (t === WATER) CV.tiles.water(gx, X, Y, seed);
    if (t === GRASS) continue;
    const same = t === PATH ? v => v === PATH || v === COBBLE : v => v === t;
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
  building('library', 7, 7, CV.spr.library, 'Библиотека · CS50', P.purple);
  building('mine', 36, 7, CV.spr.mine, 'Шахта-серверная · Backend', P.teal);
  building('workshop', 36, 19, CV.spr.workshop, 'Мастерская · Mobile', P.pink);
  W.labels.push({ text: 'Сад · Frontend', x: 10.9 * T, y: 18.6 * T - 4, color: P.orange });
  W.labels.push({ text: 'Площадь · Fullstack', x: 25 * T, y: 22.3 * T, color: P.yellowD, below: true });

  // фонтан
  W.fountain = { x: 25 * T, y: 17 * T + 10 };
  addObj({ img: CV.spr.fountain, x: 25 * T - 29, y: 17 * T - 32, sy: 17 * T + 14, kind: 'fountain' });
  solid(25 * T - 24, 17 * T - 2, 48, 18);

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
  const occupied = (tx, ty, rad) => {
    for (let y = ty - rad; y <= ty + rad; y++) for (let x = tx - rad; x <= tx + rad; x++) if (get(x, y) !== GRASS) return true;
    for (const b of Object.values(W.buildings)) if (tx * T > b.x - 24 && tx * T < b.x + 120 && ty * T > b.y - 8 && ty * T < b.y + 120) return true;
    if (tx >= fx0 - 1 && tx <= fx1 + 1 && ty >= fy0 - 1 && ty <= fy1 + 1) return true;
    if (Math.abs(tx - 21) < 3 && Math.abs(ty - 13) < 2) return true;
    return false;
  };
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
    if (get(tx, ty) !== GRASS && !(tx === 24 || tx === 25)) continue;
    if (tx === 24 || tx === 25) continue; // проход на тропу
    treeAt(tx * T + 8 + Math.floor(r() * 6 - 3), ty * T + 12, ti++);
  }
  const inner = [[4, 5], [15, 5], [19, 8], [30, 8], [33, 12], [4, 12], [16, 12], [46, 12], [20, 21], [30, 21], [33, 29], [44, 30], [3, 24], [27, 31], [20, 3], [31, 3], [46, 20], [14, 31], [8, 31], [40, 29], [47, 9]];
  for (const [tx, ty] of inner) if (!occupied(tx, ty, 1)) treeAt(tx * T + 8, ty * T + 12, ti++);
  // кусты
  const bushes = [[13, 11], [34, 14], [22, 9], [28, 9], [17, 14], [3, 18], [34, 23], [22, 31], [46, 27], [29, 30], [5, 8], [44, 15]];
  bushes.forEach(([tx, ty], i) => {
    if (occupied(tx, ty, 0)) return;
    addObj({ img: CV.spr.bushes[i % 2], x: tx * T - 1, y: ty * T, sy: ty * T + 14, kind: 'bush', shadow: 8 });
    solid(tx * T + 2, ty * T + 8, 12, 6);
  });
  // камни (можно разбить киркой)
  const rocks = [[12, 14], [33, 16], [42, 18], [19, 19], [29, 28], [45, 23], [17, 7], [27, 6], [6, 15], [35, 29]];
  rocks.forEach(([tx, ty], i) => {
    if (get(tx, ty) !== GRASS) return;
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
        if (get(tx, ty) === WATER) {
          const l = tx * T + (get(tx - 1, ty) === WATER ? 0 : 3), rr = tx * T + (get(tx + 1, ty) === WATER ? 16 : 13);
          const t = ty * T + (get(tx, ty - 1) === WATER ? 0 : 3), b = ty * T + (get(tx, ty + 1) === WATER ? 16 : 13);
          if (x1 > l && x0 < rr && y1 > t && y0 < b) return true;
        }
    for (const s of W.solids) {
      if (s.off || s === ignore) continue;
      if (x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h) return true;
    }
    return false;
  };
  W.isWater = (tx, ty) => get(tx, ty) === WATER;
  W.waterTiles = [];
  for (let ty = 0; ty < MH; ty++) for (let tx = 0; tx < MW; tx++) if (get(tx, ty) === WATER) W.waterTiles.push([tx, ty]);
})();
