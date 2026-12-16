/* CapEdu Valley — железная дорога: вокзал на востоке Города и поезд в Жибек-Жолы, город на Шёлковом пути.
   Билет покупаешь в кассе вокзала, поезд подходит к перрону, садишься в вагон — и едешь. В пути проводник Ержан
   даёт задачу на Python, а в Жибек-Жолы ждут ещё четверо жителей со своими задачами (см. expedition.js). */
(function () {
  const CV = window.CV, T = CV.T, P = CV.P, ui = CV.ui, esc = CV.esc;
  const { GRASS, PATH, COBBLE, WATER } = CV.TILE;
  const { mk, R, outline } = CV.gfx;

  /* ---------- кассир и билет ---------- */
  CV.PALS.gulmira = { hair: '#2a1a10', hairL: '#44301f', hairD: '#140c06', shirt: '#2b4f99', shirtD: '#1c3670', shirtL: '#4068b0', pants: '#26324f', boots: '#1e1410', long: true, hat: 'cap', hatC: '#2b4f99', hatL: '#4068b0', hatD: '#c0392b' };
  CV.chars.gulmira = CV.makeCharacter(CV.PALS.gulmira);
  const ICONS = {
    ticket: ['.yyyyyyyyyyyy.', 'yLLLLLLLLLLLLy', 'yLdddLLyLLLLLy', '.LLLLLLyLuuuL.', '.LdddddyLuuuL.', 'yLLLLLLyLLLLLy', 'yLLLLLLLLLLLLy', '.yyyyyyyyyyyy.'],
    carpet: ['rrrrrrrrrrrr', 'ryyyyyyyyyyr', 'ryRRRyyRRRyr', 'ryRwRyyRwRyr', 'ryRRRyyRRRyr', 'ryyyyRRyyyyr', 'ryyyyRRyyyyr', 'ryRRRyyRRRyr', 'ryRwRyyRwRyr', 'ryRRRyyRRRyr', 'ryyyyyyyyyyr', 'rrrrrrrrrrrr'],
  };
  for (const k in ICONS) { CV.icons[k] = CV.gfx.art(ICONS[k], CV.gfx.M); CV.iconURL[k] = CV.icons[k].toDataURL(); }
  CV.ITEMS.ticket = { name: _t("Билет на поезд"), desc: _t("Поезд «Город — Жибек-Жолы». Подойди к двери вагона на перроне и нажми E.") };

  /* ---------- спрайты ---------- */
  const disc = (x, cx, cy, r, col, top) => { for (let Y = -r; Y <= (top ? 0 : r); Y++) for (let X = -r; X <= r; X++) if (X * X + Y * Y <= r * r + r) R(x, cx + X, cy + Y, 1, 1, col); };
  // вокзал: крыша с черепицей, башня с часами, арочные окна и большой вход
  function makeStation(o) {
    const [c, x] = mk(128, 104), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    for (let y = 26; y < 46; y++) {
      const t = (y - 26) / 19, l = Math.round(16 - t * 12), band = Math.floor((y - 26) / 5), inb = (y - 26) % 5;
      for (let X = l; X < 128 - l; X++) r(X, y, 1, 1, inb === 0 ? o.roofL : inb === 4 || (X + band * 4) % 9 === 0 ? o.roofD : o.roof);
    }
    r(2, 45, 124, 3, o.roofD);
    r(8, 48, 112, 46, o.wall); r(8, 48, 112, 2, o.wallD);
    for (let y = 56; y < 94; y += 7) r(8, y, 112, 1, o.wallD);
    for (const X of [8, 44, 80, 116]) { r(X, 50, 4, 44, o.wallL); r(X + 3, 50, 1, 44, o.wallD); }
    for (const wx of [16, 30, 88, 102]) { // арочные окна
      disc(x, wx + 5, 64, 6, P.ol, true); r(wx - 1, 64, 12, 18, P.ol);
      disc(x, wx + 5, 64, 5, P.white, true); r(wx, 64, 10, 17, P.white);
      disc(x, wx + 5, 65, 3, P.glass, true); r(wx + 2, 65, 6, 14, P.glass); r(wx + 4, 61, 2, 18, P.white); r(wx + 2, 70, 6, 1, P.white);
      r(wx + 2, 66, 1, 3, P.glassL); r(wx - 1, 81, 12, 2, o.wallD);
    }
    // большой вход с арочным верхом: стеклянные двери
    disc(x, 64, 66, 14, P.ol, true); r(49, 66, 31, 28, P.ol);
    disc(x, 64, 66, 13, o.trim, true); r(50, 66, 29, 28, o.trim);
    disc(x, 64, 67, 10, '#35506e', true); r(54, 67, 21, 27, '#35506e');
    r(64, 57, 1, 37, o.trim); r(54, 75, 21, 1, o.trim);
    r(56, 69, 2, 8, '#86ccf2'); r(67, 69, 2, 8, '#86ccf2'); r(61, 82, 2, 2, P.yellow); r(66, 82, 2, 2, P.yellow);
    // башня с часами
    r(50, 10, 28, 40, o.wall); r(50, 10, 2, 40, o.wallL); r(76, 10, 2, 40, o.wallD); r(50, 10, 28, 2, o.wallD);
    for (let y = 0; y < 10; y++) { const l = 50 + Math.round((10 - y) * 1.3); r(Math.min(l, 63), y, Math.max(2, 128 - 2 * Math.min(l, 63) - 0), 1, y % 3 === 0 ? o.roofL : o.roof); }
    r(48, 9, 32, 2, o.roofD);
    disc(x, 64, 25, 9, P.ol); disc(x, 64, 25, 8, P.white); disc(x, 64, 25, 6, '#fffaf0');
    r(64, 19, 1, 7, P.ol); r(64, 25, 5, 1, P.ol); r(63, 24, 3, 3, o.roofD);
    for (const [X, Y] of [[64, 18], [71, 25], [64, 32], [57, 25]]) r(X, Y, 1, 1, P.ol);
    // табличка с поездом над входом
    r(52, 38, 24, 9, P.ol); r(53, 39, 22, 7, o.trim);
    r(56, 40, 14, 4, '#2b4f99'); r(56, 40, 14, 1, '#c0392b'); r(58, 41, 2, 2, '#9fd6f2'); r(62, 41, 2, 2, '#9fd6f2'); r(66, 41, 2, 2, '#9fd6f2'); r(57, 44, 2, 1, P.ol); r(66, 44, 2, 1, P.ol);
    // цоколь и ступени
    r(6, 94, 116, 4, P.stoneD); r(6, 94, 116, 1, P.stone);
    r(46, 97, 36, 3, P.stoneL); r(44, 100, 40, 3, P.stone); r(44, 102, 40, 1, P.stoneD);
    return outline(c);
  }
  // электропоезд из трёх вагонов, кабины с обеих сторон: open — двери открыты, lit — вечером горят окна
  function makeTrain(open, lit) {
    const [c, x] = mk(240, 54), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    const glass = lit ? '#ffd26e' : '#35506e', glassL = lit ? '#ffe9a0' : '#86ccf2';
    for (let k = 0; k < 3; k++) {
      const X = k * 80;
      r(X + 1, 9, 78, 4, '#c9ced6'); r(X + 1, 9, 78, 1, '#e8ecf0'); r(X + 1, 12, 78, 1, '#9aa4b0');
      r(X + 1, 13, 78, 16, '#f4f4f0');
      r(X + 1, 29, 78, 3, '#c0392b');
      r(X + 1, 32, 78, 12, '#2b4f99'); r(X + 1, 32, 78, 1, '#4068b0'); r(X + 1, 43, 78, 1, '#1c3670');
      for (let wx = X + 5; wx < X + 74; wx += 11) {
        if (wx + 8 > X + 33 && wx < X + 47) continue;
        if ((k === 0 && wx < X + 12) || (k === 2 && wx + 8 > X + 68)) continue;
        r(wx, 16, 8, 9, glass); r(wx, 16, 8, 2, glassL); r(wx + 1, 18, 1, 3, glassL);
      }
      if (open) { r(X + 35, 15, 10, 29, '#1e2433'); r(X + 35, 15, 10, 2, '#3a3346'); r(X + 36, 41, 8, 3, '#5a6472'); }
      else { r(X + 35, 15, 10, 29, '#e2e2dc'); r(X + 39, 15, 1, 29, '#9aa4b0'); r(X + 36, 18, 3, 8, glass); r(X + 41, 18, 3, 8, glass); }
      r(X + 34, 15, 1, 29, '#9aa4b0'); r(X + 45, 15, 1, 29, '#9aa4b0');
      r(X + 2, 44, 76, 3, '#2a2a33');
      for (const bx of [X + 7, X + 57]) {
        r(bx, 46, 16, 2, '#3a3346');
        for (const wx of [bx + 1, bx + 10]) { r(wx, 47, 5, 5, '#3a3346'); r(wx + 2, 49, 1, 1, '#9aa4b0'); }
      }
      if (k < 2) r(X + 79, 15, 2, 28, '#3a3346');
    }
    // кабины: скошенное лобовое стекло и фары
    for (const [wx, hx, cx] of [[1, 2, 0], [232, 235, 236]]) {
      r(wx, 14, 7, 11, '#1e2433'); r(wx + 1, 15, 2, 4, '#86ccf2');
      r(hx, 36, 3, 2, lit ? '#fff6c0' : '#ffe9a0');
      x.clearRect(cx, 9, 4, 3); x.clearRect(cx + (cx ? 2 : 0), 12, 2, 2);
    }
    // токоприёмник на среднем вагоне
    r(108, 7, 24, 2, '#3a3346');
    for (let i = 0; i < 7; i++) { r(111 + i, 7 - i, 1, 1, '#3a3346'); r(128 - i, 7 - i, 1, 1, '#3a3346'); }
    r(113, 0, 14, 1, '#3a3346');
    return outline(c);
  }
  const TRAIN = { closed: makeTrain(false, false), open: makeTrain(true, false), closedLit: makeTrain(false, true), openLit: makeTrain(true, true) };
  // тупиковый упор в конце путей
  const BUF = (function () {
    const [c, x] = mk(14, 22), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    r(2, 12, 2, 9, '#3a3346'); r(10, 12, 2, 9, '#3a3346');
    r(1, 8, 12, 5, '#f4f4f4'); for (let i = 0; i < 3; i++) r(1 + i * 4, 8, 2, 5, '#c0392b');
    r(6, 2, 2, 6, '#3a3346'); r(5, 0, 4, 3, '#c0392b');
    return outline(c);
  })();
  // караван-сарай: стены из сырцового кирпича, ворота-портал с бирюзовой плиткой и куполом
  const CARAVAN = (function () {
    const [c, x] = mk(160, 96), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    const sand = '#d9b07a', sandD = '#c99a5e', sandL = '#e8c896', tq = '#2aa0a0', tqD = '#1e7a7a', tqL = '#5ac8c8';
    r(0, 30, 160, 60, sand);
    for (let y = 34; y < 90; y += 6) { r(0, y, 160, 1, sandD); for (let X = (y / 6 % 2) * 6; X < 160; X += 12) r(X, y - 5, 1, 5, sandD); }
    for (let X = 0; X < 160; X += 7) r(X, 26, 4, 4, sand);
    for (const X of [0, 142]) { // угловые башни
      r(X, 18, 18, 72, sandL); r(X + 16, 18, 2, 72, sandD); for (let i = 0; i < 3; i++) r(X + i * 7, 14, 4, 4, sandL);
      r(X + 6, 40, 6, 10, '#7a4a2a'); disc(x, X + 9, 40, 3, '#7a4a2a', true);
    }
    for (const X of [28, 42, 110, 124]) { r(X, 52, 8, 16, '#a8794a'); disc(x, X + 4, 52, 4, '#a8794a', true); r(X, 66, 8, 2, sandD); }
    r(56, 18, 48, 72, sand); r(56, 18, 48, 2, sandD);
    r(60, 26, 40, 64, tqD); r(62, 28, 36, 62, tq);
    for (let X = 62; X < 98; X += 6) for (let Y = 28; Y < 90; Y += 6) if ((X + Y) % 12 === 0) r(X + 2, Y + 2, 2, 2, tqL);
    disc(x, 80, 50, 12, P.ol, true); r(68, 50, 25, 40, P.ol);
    disc(x, 80, 50, 11, '#8a5530', true); r(69, 50, 23, 40, '#8a5530');
    r(80, 40, 1, 50, '#5a3420'); for (let Y = 52; Y < 88; Y += 8) for (const X of [72, 76, 84, 88]) r(X, Y, 1, 1, P.yellow);
    r(66, 10, 28, 9, sand); r(66, 10, 28, 1, sandD);
    disc(x, 80, 10, 12, tq, true); disc(x, 77, 6, 4, tqL, true); r(68, 9, 25, 1, tqD);
    r(79, 0, 2, 3, P.yellow);
    r(0, 90, 160, 6, '#b08858'); r(0, 90, 160, 1, sandD);
    return outline(c);
  })();
  // обсерватория: барабан, серебристый купол со щелью и телескоп
  const OBSERV = (function () {
    const [c, x] = mk(96, 110), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    r(14, 50, 68, 52, '#e9d4b0'); for (let y = 58; y < 102; y += 8) r(14, y, 68, 1, '#d4b88a'); r(14, 50, 68, 3, '#c9a878');
    disc(x, 48, 50, 34, '#c9d6e3', true); disc(x, 40, 42, 18, '#e8eef4', true);
    for (let Y = 16; Y <= 50; Y++) for (let X = 56; X <= 82; X++) if ((X - 48) ** 2 + (Y - 50) ** 2 <= 34 * 34 + 34 && X - 48 > 10) r(X, Y, 1, 1, '#9aa8b8');
    r(44, 17, 9, 34, '#2e2a36');
    for (let i = 0; i < 14; i++) r(48 + i, 26 - Math.round(i * 0.7), 4, 4, i > 10 ? P.yellowD : '#b07a4a');
    r(22, 66, 9, 11, P.ol); r(23, 67, 7, 9, P.glass); r(65, 66, 9, 11, P.ol); r(66, 67, 7, 9, P.glass);
    disc(x, 48, 84, 8, P.ol, true); r(40, 84, 17, 18, P.ol); disc(x, 48, 84, 7, P.woodD, true); r(41, 84, 15, 18, P.woodD); r(48, 77, 1, 25, P.woodDD);
    r(10, 102, 76, 4, P.stoneD); r(10, 102, 76, 1, P.stone); r(36, 105, 24, 5, P.stoneL); r(36, 109, 24, 1, P.stoneD);
    return outline(c);
  })();
  // ковры сушатся на верёвке
  const RUGLINE = (function () {
    const [c, x] = mk(64, 36), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    r(2, 3, 3, 32, P.woodD); r(59, 3, 3, 32, P.woodD); r(3, 4, 58, 1, '#c9b48a');
    const rug = (X, w, h, a, b, cc) => {
      r(X, 5, w, h, a); r(X + 2, 7, w - 4, h - 4, b);
      for (let i = 0; i < 2; i++) { const cy = 11 + i * 10; r(X + w / 2 - 4, cy, 8, 2, cc); r(X + w / 2 - 1, cy - 3, 2, 8, cc); }
      for (let i = X + 1; i < X + w - 1; i += 3) r(i, 5 + h, 1, 2, a);
    };
    rug(8, 22, 26, '#8f2a2a', '#c23b3b', '#f2c94c'); rug(34, 22, 22, '#1c3670', '#2b4f99', '#f4efe6');
    return outline(c);
  })();
  // верблюд у караван-сарая
  const CAMEL = (function () {
    const [c, x] = mk(34, 28), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    const b = '#d29a5a', d = '#a8743e';
    for (const X of [8, 12, 21, 25]) { r(X, 18, 2, 9, X % 2 ? d : b); r(X, 26, 2, 1, '#6a4a2e'); }
    r(6, 11, 22, 8, b); r(6, 17, 22, 2, d); r(11, 7, 10, 5, b); r(13, 5, 6, 3, b);
    r(10, 10, 12, 4, '#c0392b'); r(10, 12, 12, 1, P.yellow);
    r(26, 6, 3, 9, b); r(27, 2, 6, 4, b); r(32, 4, 1, 1, d); r(28, 1, 1, 1, d); r(30, 3, 1, 1, P.ol);
    r(5, 12, 1, 5, d);
    return outline(c);
  })();
  // прилавок на базаре: полосатый навес, на прилавке курага, изюм и орехи
  function makeStall(a, b) {
    const [c, x] = mk(48, 40), r = (X, Y, w, h, col) => R(x, X, Y, w, h, col);
    r(3, 10, 2, 28, P.woodD); r(43, 10, 2, 28, P.woodD);
    for (let i = 0; i < 48; i += 6) r(i, 2, 6, 9, (i / 6) % 2 ? a : b);
    for (let i = 0; i < 48; i += 6) r(i + 1, 11, 4, 2, (i / 6) % 2 ? a : b);
    r(2, 26, 44, 12, P.wood); r(2, 26, 44, 2, P.woodL); r(2, 37, 44, 1, P.woodDD);
    for (let i = 0; i < 5; i++) { r(5 + i * 8, 21, 7, 5, P.woodD); r(6 + i * 8, 20, 5, 3, ['#f2a066', '#7a3a5a', '#d9733a', '#c9a060', '#e8d070'][i]); }
    return outline(c);
  }
  const STALLS = [makeStall('#c0392b', '#f2c94c'), makeStall('#2b4f99', '#f4efe6')];
  const ST_CITY = makeStation({ roof: '#c0392b', roofL: '#e05a4a', roofD: '#8f2a20', wall: '#f1e3c8', wallL: '#fbf1dc', wallD: '#d9c4a0', trim: '#7a4a2a' });
  const ST_ZH = makeStation({ roof: '#2aa0a0', roofL: '#5ac8c8', roofD: '#1e7a7a', wall: '#e9d4b0', wallL: '#f4e4c4', wallD: '#c9a878', trim: '#1e5a46' });
  const CARPET_HOUSE = CV.gfx.makeHouse({ roof: '#c23b3b', roofL: '#e05a5a', roofD: '#8f2a2a', sign: CV.icons.carpet });
  Object.assign(CV.spr, { station: ST_CITY, stationZh: ST_ZH, train: TRAIN.closed, caravanserai: CARAVAN, observatory: OBSERV, camel: CAMEL });

  /* ---------- пути, перрон и вокзал на карте ---------- */
  // пути идут по рядам row и row+1 от упора x0 до восточного края, ниже — перрон в две клетки
  function track(A, set, add, solid, x0, x1, row) {
    for (let x = x0; x <= x1; x++) { set(x, row, PATH); set(x, row + 1, PATH); set(x, row + 2, COBBLE); set(x, row + 3, COBBLE); }
    const y0 = row * T, X0 = x0 * T, X1 = (x1 + 1) * T, railY = y0 + 28, prev = A.paint;
    A.paint = gx => {
      if (prev) prev(gx);
      gx.fillStyle = '#8a8378'; gx.fillRect(X0, y0 + 5, X1 - X0, 25);
      gx.fillStyle = '#a39c90'; for (let X = X0; X < X1; X += 3) gx.fillRect(X, y0 + 6 + (X * 7) % 22, 1, 1);
      gx.fillStyle = '#6a4a2e'; for (let X = X0 + 3; X < X1; X += 8) gx.fillRect(X, y0 + 8, 4, 20);
      gx.fillStyle = '#4a4a55'; gx.fillRect(X0, y0 + 11, X1 - X0, 3); gx.fillRect(X0, y0 + 24, X1 - X0, 3);
      gx.fillStyle = '#c9d6e3'; gx.fillRect(X0, y0 + 11, X1 - X0, 1); gx.fillRect(X0, y0 + 24, X1 - X0, 1);
      gx.fillStyle = '#d9d2c4'; gx.fillRect(X0, y0 + 32, X1 - X0, 3); // край перрона: белая и жёлтая полосы
      gx.fillStyle = '#f2c94c'; gx.fillRect(X0, y0 + 35, X1 - X0, 2);
    };
    solid(X0 - 4, y0, X1 - X0 + 4, 32);
    add({ img: BUF, x: X0 - 6, y: railY - 20, sy: railY - 1, kind: 'deco' });
    A.train = { state: 'away', x: A.w + 40, v: 0, stopX: X0 + 12, railY, sy: railY, doors: [40, 120, 200], platY: y0 + 44, wait: 8, stand: 0, open: 0 };
    A.rail = true;
  }
  function station(A, add, solid, tx, ty, img, label, color) {
    const x = tx * T, y = ty * T;
    add({ img, x, y, sy: y + 98, kind: 'deco' });
    solid(x + 4, y + 16, 120, 82);
    A.station = { x: x + 64, y: y + 102 };
    A.labels.push({ text: label, x: x + 64, y: y - 6, color });
  }
  const lamp = (add, solid, tx, ty) => { const x = tx * T + 3, y = ty * T + 2; add({ img: CV.spr.lamp, x, y: y - 24, sy: y + 8, kind: 'lamp', shadow: 4 }); solid(x + 2, y + 4, 6, 4); };

  // Город: пути на севере восточного квартала, за ними перрон, ниже — здание вокзала фасадом на главную улицу
  function layCity({ A, add, set, solid, fill }) {
    track(A, set, add, solid, 68, 89, 8);
    fill(73, 12, 74, 20, COBBLE); fill(83, 12, 84, 20, COBBLE); fill(73, 19, 84, 20, COBBLE); // обходы вокруг вокзала и привокзальная площадь
    station(A, add, solid, 75, 12, ST_CITY, _t("Вокзал"), '#c0392b');
    for (const [tx, ty] of [[69, 11], [78, 11], [87, 11], [76, 19], [81, 19]]) lamp(add, solid, tx, ty);
  }

  /* ---------- поезд ---------- */
  const G = () => CV.game, me = () => CV.game.player;
  const DEST = { city: 'zhibek', zhibek: 'city' };
  const destName = A => A.id === 'city' ? _t("Жибек-Жолы") : _t("Города");
  const hasTicket = () => CV.count('ticket') > 0;
  function arrive(A) {
    const t = A.train;
    t.state = 'in'; t.x = A.w + 20; t.v = 150; t.open = 0;
    if (G().area === A) CV.sfx('horn');
  }
  function depart(A) { const t = A.train; t.state = 'out'; t.v = 0; t.open = 0; }
  function tick(A, dt) {
    const t = A.train, pl = me();
    if (t.state === 'away') {
      if (hasTicket()) t.wait = Math.min(t.wait, 2); // с билетом в кармане поезд скоро подойдёт
      if ((t.wait -= dt) <= 0) arrive(A);
    } else if (t.state === 'in') {
      const d = t.x - t.stopX;
      t.v = Math.max(16, Math.min(150, d * 0.9));
      t.x -= t.v * dt;
      if (t.x <= t.stopX) { t.x = t.stopX; t.state = 'stop'; t.stand = 0; }
    } else if (t.state === 'stop') {
      t.open = Math.min(1, t.open + dt * 2);
      t.stand += dt;
      if (t.stand > 12 && !hasTicket()) depart(A); // без пассажиров постоит и уедет; с билетом — ждёт тебя
    } else if (t.state === 'out') {
      t.v = Math.min(220, t.v + 60 * dt);
      t.x += t.v * dt;
      const r = pl.ride;
      if (r && r.A === A) {
        pl.x = Math.min(t.x + r.off, A.w - 8); pl.y = t.platY; r.t += dt;
        if (r.t > 2.6 && !r.open) { r.open = true; ride(r); }
      }
      if (t.x > A.w + 40 && !(r && r.A === A)) { t.state = 'away'; t.wait = 35 + Math.random() * 25; }
    }
  }
  // при входе на карту: приехал поездом — состав стоит у перрона; с билетом — тоже ждёт
  function enter(A, how) {
    const t = A.train;
    if (how === 'train') {
      Object.assign(t, { state: 'stop', x: t.stopX, open: 1, stand: 0 });
      return { x: t.stopX + t.doors[1], y: t.platY + 4, dir: 0 };
    }
    if (hasTicket()) Object.assign(t, { state: 'stop', x: t.stopX, open: 1, stand: 0 });
    else if (t.state !== 'stop') Object.assign(t, { state: 'away', wait: 6 + Math.random() * 10 });
    return null;
  }
  function draw(lx, t, cam) {
    const m = CV.state.minutes, lit = m >= 18.5 * 60 || m < 7 * 60;
    const img = t.open > 0.5 ? (lit ? TRAIN.openLit : TRAIN.open) : (lit ? TRAIN.closedLit : TRAIN.closed);
    const X = Math.round(t.x - cam.x), Y = Math.round(t.railY - 52 - cam.y);
    lx.fillStyle = 'rgba(20,15,30,.28)'; lx.fillRect(X + 4, Y + 50, 232, 3);
    lx.drawImage(img, X, Y);
  }

  /* ---------- касса ---------- */
  function kassa(A) {
    const s = CV.state, city = A.id === 'city', price = city ? 30 : 15, n = city ? 2 : 1, have = CV.count('ticket');
    const who = city ? { who: 'gulmira', name: _t("Кассир Гульмира"), bg: '#d4e6f5' } : { who: 'meiram', name: _t("Мейрам · начальник вокзала"), bg: '#f3d0cb' };
    const text = (city
      ? _t("Добро пожаловать на вокзал! Поезд в Жибек-Жолы ходит весь день, дорога — около 40 минут. Билет туда и обратно — {0} монет.", price)
      : _t("Обратный билет до Города — {0} монет. Не хватает монет? Для гостей экспедиции у нас есть бесплатный.", price))
      + (have ? ' ' + _t("Билетов у тебя: {0}.", have) : '');
    const buy = () => {
      if (s.coins < price) {
        if (!city) { CV.addItem('ticket'); CV.sfx('coin'); ui.toast(_t("Мейрам выдал бесплатный билет до Города"), '#2b4f99'); CV.save(); CV.hud.update(); callTrain(A); return; }
        CV.sfx('bad'); return ui.toast(_t("Не хватает монет: нужно {0}", price), '#c24470');
      }
      s.coins -= price; CV.addItem('ticket', n); CV.sfx('coin'); G().float('ticket', '+' + n);
      ui.toast(city ? _t("Билеты в рюкзаке: туда и обратно. Поезд подходит к перрону — он за вокзалом!") : _t("Билет в рюкзаке. Поезд ждёт у перрона!"), '#2b4f99');
      CV.save(); CV.hud.update(); callTrain(A);
    };
    ui.dialog(Object.assign(who, { text, options: [
      { t: city ? _t("Билет туда и обратно · {0} монет", price) : _t("Билет до Города · {0} монет", price), fn: buy },
      { t: _t("Как идёт экспедиция?"), fn: () => CV.expedition.progress() },
      { t: _t("Не сейчас") }] }));
  }
  function callTrain(A) {
    const t = A.train;
    if (t.state === 'away') { t.wait = 0; }
    else if (t.state === 'out') { t.wait = 3; }
    else if (t.state === 'stop') t.stand = 0;
  }

  /* ---------- посадка и поездка ---------- */
  function board(A, off) {
    const pl = me();
    if (!hasTicket()) { CV.sfx('bad'); return ui.toast(_t("Нужен билет. Купи его в кассе вокзала"), '#c24470'); }
    CV.takeItem('ticket'); CV.hud.update();
    pl.ride = { A, off, t: 0, prog: 0, dest: DEST[A.id] };
    pl.moving = false; pl.x = A.train.x + off; pl.y = A.train.platY;
    CV.sfx('horn');
    ui.toast(_t("Двери закрываются. Следующая остановка — {0}", A.id === 'city' ? _t("Жибек-Жолы") : _t("Город")), '#2b4f99');
    A.train.open = 0;
    setTimeout(() => { if (A.train.state === 'stop') depart(A); }, 600);
    CV.save();
  }
  function ride(r) {
    const toZh = r.dest === 'zhibek', E = CV.expedition, S = E.STOPS[0], got = E.has('train');
    const title = toZh ? _t("Поезд «Город — Жибек-Жолы»") : _t("Поезд «Жибек-Жолы — Город»");
    const talk = got ? (toZh ? _t("Чаю? Скоро Жибек-Жолы. Там тебя ждут Мейрам, Самат, Айым и Ұлдана — у каждого своя задача.") : _t("Возвращаемся в Город. Приезжай ещё — дорога по Шёлковому пути всегда интересная!"))
      : S.text;
    const m = ui.open('ask trip ride', `
      <div class="tr-head"><span class="px">${esc(title)}</span><span class="px tr-n" data-st>${_t("в пути")}</span></div>
      <canvas class="tr-scene" width="240" height="120"></canvas>
      <div class="rd-bar"><i></i><span>${toZh ? _t("Город") : _t("Жибек-Жолы")}</span><span>${toZh ? _t("Жибек-Жолы") : _t("Город")}</span></div>
      <div class="tr-talk"><img src="${CV.portraitURL('erzhan')}" alt=""><div><b>${esc(S.name)}</b><p>${esc(talk)}</p></div></div>
      <div class="row2">${got ? '' : `<button class="btn orange px" data-q>${_t("Задача от проводника")}</button>`}<button class="btn px" data-x disabled>${_t("Едем…")}</button></div>`,
    { closable: false, onKey: e => { if ((e.key === 'Enter' || e.key === ' ') && r.prog >= 1) { out(); return true; } } });
    const cv = m.el.querySelector('canvas'), g = cv.getContext('2d'), bar = m.el.querySelector('.rd-bar i'), bx = m.el.querySelector('[data-x]');
    let t0 = null, p0 = r.prog, raf = 0, ready = false;
    const loop = ts => {
      if (!m.wrap.isConnected) return;
      if (t0 === null) t0 = ts;
      const sec = (ts - t0) / 1000;
      r.prog = Math.min(1, p0 + sec / 7);
      g.drawImage(E.paint('train', r.prog >= 1 ? 0 : (r.sceneT || 0) + sec), 0, 0);
      bar.style.width = Math.round(r.prog * 100) + '%';
      if (r.prog >= 1 && !ready) {
        ready = true; bx.disabled = false; bx.className = 'btn green px'; bx.textContent = _t("Выйти на перрон");
        m.el.querySelector('[data-st]').textContent = _t("прибыли");
        CV.sfx('horn');
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    m.cleanup = () => cancelAnimationFrame(raf);
    bx.onclick = out;
    const q = m.el.querySelector('[data-q]');
    if (q) q.onclick = () => { ui.close(m); E.quiz(0, () => ride(r)); };
    function out() { CV.sfx('click'); ui.close(m); arriveWith(r); }
  }
  function arriveWith(r) {
    const pl = me();
    pl.ride = null;
    const A = r.A; A.train.state = 'away'; A.train.wait = 30 + Math.random() * 20;
    CV.state.minutes += 40;
    G().enterArea(r.dest, 'train');
  }

  // точки интереса: касса и двери поезда
  function targets(A, pl, L) {
    if (A.station) L.push({ x: A.station.x, y: A.station.y, r: 18, label: A.id === 'city' ? _t("Вокзал: касса") : _t("Касса: билет до Города"), act: () => kassa(A) });
    const t = A.train;
    if (t && t.state === 'stop' && t.open >= 1 && !pl.ride) {
      const label = hasTicket() ? _t("Сесть в поезд до {0}", destName(A)) : _t("Поезд до {0}: нужен билет", destName(A));
      for (const off of t.doors) L.push({ x: t.x + off, y: t.railY + 8, r: 18, label, act: () => board(A, off) });
    }
  }

  /* =====================================================================
     Жибек-Жолы: вокзал, базар у караван-сарая, оазис, ковровая мастерская и обсерватория на холме
     ===================================================================== */
  function buildZhibek() {
    return CV.areas.make('zhibek', _t("Жибек-Жолы"), 56, 36, ({ A, set, add, solid, building, npc, tree }) => {
      const fill = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
      fill(0, 0, 55, 35, PATH);
      A.edge = PATH;
      fill(43, 19, 54, 33, GRASS);                                  // холм обсерватории
      fill(20, 20, 35, 30, GRASS); fill(24, 22, 31, 27, WATER);     // оазис с прудом
      for (const [x, y] of [[24, 22], [31, 22], [24, 27], [31, 27]]) set(x, y, GRASS);
      track(A, set, add, solid, 18, 55, 3);
      fill(22, 7, 23, 15, COBBLE); fill(32, 7, 33, 15, COBBLE); fill(22, 14, 33, 15, COBBLE);
      station(A, add, solid, 24, 7, ST_ZH, _t("Вокзал Жибек-Жолы"), '#1e7a7a');
      fill(2, 16, 53, 18, COBBLE);                                  // главная улица
      fill(2, 26, 17, 31, COBBLE);                                  // базарная площадь
      fill(13, 19, 14, 25, COBBLE);                                 // проход к базару мимо караван-сарая

      // караван-сарай и базар перед ним
      const cx = 2 * T, cy = 19 * T;
      add({ img: CARAVAN, x: cx, y: cy - 6, sy: cy + 88, kind: 'deco' }); solid(cx + 2, cy + 20, 156, 70);
      A.gate = { x: cx + 80, y: cy + 92 };
      A.labels.push({ text: _t("Караван-сарай"), x: cx + 80, y: cy - 10, color: '#1e7a7a' });
      STALLS.forEach((img, i) => { const x = (3 + i * 9) * T, y = 27 * T; add({ img, x, y, sy: y + 38, kind: 'deco' }); solid(x + 2, y + 26, 44, 12); });
      A.labels.push({ text: _t("Базар"), x: 10 * T, y: 26 * T + 4, color: '#c0392b' });
      add({ img: CAMEL, x: 15 * T, y: 22 * T, sy: 22 * T + 27, kind: 'deco' }); solid(15 * T + 6, 22 * T + 20, 22, 7);
      add({ img: CV.gfx.mirror(CAMEL), x: 16 * T, y: 24 * T + 8, sy: 24 * T + 35, kind: 'deco' }); solid(16 * T + 6, 24 * T + 28, 22, 7);

      // ковровая мастерская и ковры на верёвке
      building('carpets', 36, 20, CARPET_HOUSE, _t("Ковровая мастерская"), '#c23b3b');
      add({ img: RUGLINE, x: 42 * T + 2, y: 22 * T, sy: 22 * T + 35, kind: 'deco' }); solid(42 * T + 4, 22 * T + 30, 4, 5); solid(42 * T + 61, 22 * T + 30, 4, 5);
      // обсерватория на холме
      const ox = 46 * T, oy = 19 * T;
      add({ img: OBSERV, x: ox, y: oy, sy: oy + 106, kind: 'deco' }); solid(ox + 12, oy + 40, 72, 66);
      A.observ = { x: ox + 48, y: oy + 112 };
      A.labels.push({ text: _t("Обсерватория"), x: ox + 48, y: oy - 4, color: '#5a3a8a' });
      // домики жителей на северо-западе
      for (const [hx, hy, k] of [[3, 8, 1], [10, 8, 3]]) {
        const x = hx * T, y = hy * T;
        add({ img: CV.spr.cityHuts[k % CV.spr.cityHuts.length], x, y, sy: y + 60, kind: 'bld', hut: true });
        solid(x + 4, y + 34, 56, 25);
      }
      A.labels.push({ text: _t("Оазис"), x: 28 * T, y: 20 * T, color: '#2a7a5e' });

      // пальмы по краю и у пруда, фонари и скамейки
      const palm = CV.spr.palm;
      let i = 0;
      for (let x = 1; x < 56; x += 2) { tree(x * T + 8, 1 * T + 12, i++, palm); tree(x * T + 8, 34 * T + 12, i++, palm); }
      for (let y = 3; y < 34; y += 2) { tree(8, y * T + 12, i++, palm); if (y > 7) tree(55 * T + 8, y * T + 12, i++, palm); }
      for (const [tx, ty] of [[21, 21], [34, 21], [21, 29], [34, 29], [22, 25], [33, 24], [44, 31], [53, 21], [52, 31], [14, 13], [2, 14], [17, 7]]) tree(tx * T + 8, ty * T + 12, i++, palm);
      for (const [tx, ty] of [[5, 15], [13, 15], [21, 13], [34, 13], [41, 15], [49, 15], [36, 28]]) lamp(add, solid, tx, ty);
      const bench = (px, py) => { add({ img: CV.spr.bench, x: px, y: py, sy: py + 14, kind: 'deco' }); solid(px + 1, py + 4, 28, 8); };
      for (const [tx, ty] of [[25, 28], [29, 28], [25, 20], [29, 20]]) bench(tx * T, ty * T + 4);

      // жители: у каждого задача на Python (expedition.js)
      const E = id => n => CV.expedition.talk(id, n);
      npc({ id: 'meiram', name: _t("Мейрам · начальник вокзала"), bg: '#f3d0cb', x: 37 * T, y: 6 * T + 6, talk: E('station') });
      npc({ id: 'samat', name: _t("Самат · купец"), bg: '#fbe3c4', x: 8 * T + 8, y: 30 * T + 8, talk: E('bazaar') });
      npc({ id: 'ayim', name: _t("Айым · астроном"), bg: '#d8ccf5', x: 50 * T, y: 28 * T, talk: E('observatory') });
      npc({ id: 'uldana', name: _t("Ұлдана · мастерица"), bg: '#f5d0c6', x: 44 * T - 4, y: 25 * T + 12, talk: E('carpets') });
      A.spawn = { x: A.train.stopX + 120, y: A.train.platY + 4, dir: 0 };

      // истории мест: ворота караван-сарая, дверь обсерватории и мастерской
      A.extraTargets = L => {
        L.push({ x: A.gate.x, y: A.gate.y, r: 18, label: _t("Караван-сарай"), act: () => fact('samat', _t("Самат · купец"), '#fbe3c4', _t("Караван-сараи строили вдоль Шёлкового пути через каждые 30–40 километров — ровно день пути каравана. Внутри — двор для верблюдов, комнаты для купцов и склады для товаров.")) });
        L.push({ x: A.observ.x, y: A.observ.y - 6, r: 18, label: _t("Обсерватория"), act: () => fact('ayim', _t("Айым · астроном"), '#d8ccf5', _t("Почти 600 лет назад Улугбек построил в Самарканде обсерваторию и составил каталог больше чем из тысячи звёзд. А ещё раньше Аль-Фараби из Отрара писал о математике и устройстве мира.")) });
        L.push({ x: A.buildings.carpets.door.x, y: A.buildings.carpets.door.y, r: 18, label: _t("Ковровая мастерская"), act: () => fact('uldana', _t("Ұлдана · мастерица"), '#f5d0c6', _t("Текемет — войлочный ковёр: шерсть раскладывают узором, поливают горячей водой и катают. Сырмак — мозаика из кусочков войлока. Узоры повторяются, как циклы в программе.")) });
      };
    });
  }
  const fact = (who, name, bg, text) => ui.dialog({ who, name, bg, text, options: [{ t: _t("Интересно!") }] });
  CV.areas.register('zhibek', buildZhibek);

  CV.rail = { layCity, tick, enter, draw, targets, board, kassa };
})();
