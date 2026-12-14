/* CapEdu Valley — процедурная пиксель-графика (все спрайты рисуются кодом) */
(function () {
  const CV = (window.CV = window.CV || {});

  const P = (CV.P = {
    ol: '#2b1a10',
    grass: '#6dbb4a', grassL: '#86cd5e', grassD: '#5aa63d', grassDD: '#478d32',
    leaf: '#3f9443', leafL: '#5db352', leafLL: '#7fca62', leafD: '#2d7536',
    trunk: '#7b4a28', trunkD: '#5a3319', trunkL: '#9a6136',
    path: '#e3bd80', pathL: '#efcf98', pathD: '#c99f63', pathDD: '#a98048',
    stone: '#cfc9bd', stoneL: '#e7e2d8', stoneD: '#a39c8f', stoneDD: '#7f786d',
    water: '#4ea9e6', waterL: '#93d3f7', waterD: '#3a8fd2', waterDD: '#2a6fae',
    soil: '#7a4e2d', soilL: '#8f5f38', soilD: '#5f3b20', soilW: '#5b3a22', soilWD: '#40260f',
    wood: '#c9792f', woodL: '#e29a4f', woodD: '#965622', woodDD: '#6e3e18',
    wall: '#f2ddb0', wallL: '#fbeccb', wallD: '#d6ba86',
    paper: '#fbe7b5', cream: '#fff4d6',
    red: '#d9483b', redD: '#a83429', brick: '#b8503a',
    yellow: '#f7c93c', yellowD: '#e09a1f', yellowL: '#ffe57a',
    purple: '#8b66d4', purpleD: '#6a48b0', purpleL: '#a98ae6',
    teal: '#2fa89a', tealD: '#1f8277', tealL: '#4cc4b4',
    pink: '#e8628f', pinkD: '#c24470', pinkL: '#f28fb0',
    orange: '#ef8a3a', orangeD: '#c96a22', orangeL: '#f7a95f',
    blue: '#4a7fd0', blueD: '#355fa8', glass: '#86ccf2', glassL: '#c9ecff',
    white: '#ffffff', skin: '#f3c49a', skinD: '#d99d70',
  });

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function R(x, X, Y, w, h, c) { x.fillStyle = c; x.fillRect(X, Y, w, h); }

  /* обводка: каждый прозрачный пиксель рядом с непрозрачным красится в цвет контура */
  function outline(c, col) {
    const x = c.getContext('2d');
    const w = c.width, h = c.height;
    const d = x.getImageData(0, 0, w, h).data;
    const op = (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h && d[(Y * w + X) * 4 + 3] > 100;
    x.fillStyle = col || P.ol;
    for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) {
      if (op(X, Y)) continue;
      if (op(X + 1, Y) || op(X - 1, Y) || op(X, Y + 1) || op(X, Y - 1)) x.fillRect(X, Y, 1, 1);
    }
    return c;
  }

  function art(rows, map, w, h) {
    w = w || 16; h = h || 16;
    const [c, x] = mk(w, h);
    const oy = Math.floor((h - rows.length) / 2);
    const ox = Math.floor((w - Math.max(...rows.map(r => r.length))) / 2);
    rows.forEach((r, j) => {
      for (let i = 0; i < r.length; i++) { const col = map[r[i]]; if (col) R(x, ox + i, oy + j, 1, 1, col); }
    });
    return outline(c);
  }

  function mirror(src) {
    const [c, x] = mk(src.width, src.height);
    x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
    return c;
  }

  /* сезонная перекраска: меняет только зелёные пиксели (листва, трава) */
  function seasonize(src, season, ground) {
    const [c, x] = mk(src.width, src.height);
    x.drawImage(src, 0, 0);
    if (season === 'summer') return c;
    const img = x.getImageData(0, 0, c.width, c.height), d = img.data, w = c.width;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (d[i + 3] < 100 || g < r + 12 || g < b + 8) continue;
      const L = (r + g + b) / 3, px = (i / 4) % w, py = Math.floor(i / 4 / w);
      const h = ((px * 73856093) ^ (py * 19349663)) >>> 0;
      let nr, ng, nb;
      if (season === 'autumn') {
        const k = ground ? 0.45 : 1;
        const ar = Math.min(255, L * 1.45 + 35), ag = L * (h % 5 ? 0.95 : 1.25), ab = L * 0.32;
        nr = r + (ar - r) * k; ng = g + (ag - g) * k; nb = b + (ab - b) * k;
      } else if (season === 'winter') {
        if (!ground && L < 72) { nr = L * 0.55; ng = L * 0.85; nb = L * 0.95; }
        else { const v = ground ? 228 + (L % 12) : 205 + L * 0.2; nr = v - 6; ng = v; nb = Math.min(255, v + 14); }
      } else { // весна: светлее, на деревьях розовые цветы
        nr = r * 1.06 + 8; ng = Math.min(255, g * 1.08 + 6); nb = b * 1.04;
        if (!ground && h % 13 === 0 && L > 70) { nr = 247; ng = 168; nb = 196; }
      }
      d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  CV.gfx = { mk, rng, R, outline, art, mirror, seasonize };

  /* ---------- иконки 16×16 ---------- */
  const M = {
    g: P.leafL, G: P.leafD, l: P.leafLL, b: P.soil, B: P.soilD, y: P.yellow, Y: P.yellowD, L: P.yellowL,
    w: P.white, c: P.cream, p: P.purple, P: P.purpleD, s: P.stoneL, S: P.stoneD, u: P.water, U: P.waterD, v: P.waterL,
    n: P.wood, N: P.woodD, r: P.red, R: P.redD, k: P.pink, K: P.pinkD, o: P.orange, d: '#3a3346', e: P.glass, t: P.teal,
  };
  const ICONS = {
    seed: ['..........ll', '...ll....lgGl', '..lggl..lgGl.', '...gGGl.gG..', '.....GgGg...', '.......g....', '.......g....', '.......G....', '...bbbbbbbb.', '..bbBbbbbBbb', '.bbbbbbBbbbbb', '.BBBBBBBBBBBB'],
    drop: ['....u....', '....u....', '...uuu...', '...uvu...', '..uvuuu..', '..uvuuu..', '.uvuuuuu.', '.uvuuuuu.', '.uuuuuuU.', '.uuuuuuU.', '..uuuuU..', '...UUU...'],
    pickaxe: ['..sSSSSSSSSs..', '.sSssssssssSs.', 'sS....NN....Ss', 'S.....nN.....S', '......nN......', '......nN......', '......nN......', '......nN......', '......nN......', '......nN......', '......NN......'],
    chest: ['.nnnnnnnnnnnn.', 'nNNNNNNNNNNNNn', 'nnnnnnnnnnnnnn', 'NNNNNNyyNNNNNN', 'nnnnnnyYnnnnnn', 'nnnnnnnnnnnnnn', 'nnnnnnnnnnnnnn', 'nnnnnnnnnnnnnn', 'NNNNNNNNNNNNNN'],
    book: ['pppppppppp', 'pccccccccp', 'pcPPPPPPcp', 'pccccccccp', 'pcPPPPPccp', 'pccccccccp', 'pcPPPPPPcp', 'pccccccccp', 'pccccccccp', 'pccccccccp', 'pppppppppp'],
    sunflower: ['....yyy....', '..yyYyYyy..', '.yyYBBBYyy.', '.yYBBbBBYy.', '.yyBBBBByy.', '..yyYyYyy..', '....yyy....', '.....g.....', '...lggg....', '..lgGg..ll.', '.....gGgg..', '.....g.....', '...bbbbbb..'],
    phone: ['.kkkkkkkk.', 'kkddddddkk', 'kdeeeeeedk', 'kdevvvvedk', 'kdeeeeeedk', 'kdevvvvedk', 'kdeeeeeedk', 'kdeeeeeedk', 'kkddddddkk', 'kkkkwwkkkk', '.kkkkkkkk.'],
    coin: ['...yyyyyy...', '..yYYYYYYy..', '.yYLLLLLLYy.', '.yYLYYYLLYy.', '.yYLYLLLLYy.', '.yYLYLLLLYy.', '.yYLYYYLLYy.', '.yYLLLLLLYy.', '..yYYYYYYy..', '...yyyyyy...'],
    star: ['.......y.......', '......yyy......', '......yLy......', 'yyyyyyyLyyyyyyy', '.yyyyLLLLLyyyy.', '..yyyyyyyyyyy..', '...yyyyyyyyy...', '...yyyyYyyyy...', '..yyyyY.Yyyyy..', '..yyyY...Yyyy..', '.yyY.......Yyy.', '.y...........y.'],
    bolt: ['.....yy', '....yy.', '...yyy.', '..yyy..', '.yyyyyy', '....yy.', '...yy..', '..yy...', '.yy....', '.y.....'],
    rocket: ['.....r.....', '....rrr....', '....www....', '...wwwww...', '...wuuuw...', '...wuvuw...', '...wwwww...', '...wwwww...', '..rwwwwwr..', '.rrwwwwwrr.', '.rr.ooo.rr.', '.....y.....'],
    bug: ['...d...d...', '....d.d....', '...ddddd...', '.d.rrdrr.d.', '..rrrdrrr..', '.drrrdrrrd.', '..rdrdrdr..', '.drrrdrrrd.', '..rrrdrrr..', '...rrdrr...', '.....d.....'],
    chart: ['.........uu', '.........uu', '....tt...uu', '....tt.yyuu', '.rr.tt.yyuu', '.rr.tt.yyuu', '.rr.tt.yyuu', 'ddddddddddd'],
    gem: ['..ttttt..', '.tvvtttt.', 'tvttttttt', '.ttttttt.', '..ttttt..', '...ttt...', '....t....'],
    fish: ['....uu.......', '..uuuuuu...u.', '.uvwuuuuu.uu.', 'uudvuuuuuuuu.', '.uuuuuuuu.uu.', '..UUUUUU...U.', '....UU.......'],
    axe: ['.ssss.....', 'sSSSSnN...', 'sSSSSnN...', '.ssss.nN..', '......nN..', '.......nN.', '.......nN.', '........nN'],
    baursak: ['....nnnn.....', '...nyLyyn....', '...nyyyyN....', '.nnnnNNNnnnn.', 'nyLyyNnyLyyN.', 'nyyyyNnyyyyN.', 'nyyyNNnyyyNN.', '.NNNN..NNNN..'],
    nan: ['....nnnnn....', '..nnyyyyynn..', '.nyyLyyyLyyn.', 'nyyNyNyNyNyyn', 'nyLyyyyyyyLyn', 'nyyNyNyNyNyyn', '.nyyLyyyLyyn.', '..NNyyyyyNN..', '....NNNNN....'],
    letter: ['wwwwwwwwwwww', 'wSwwwwwwwwSw', 'wwSwwwwwwSww', 'wwwSwwwwSwww', 'wwwwSrrSwwww', 'wwwwwrrwwwww', 'wwwwwwwwwwww', 'SSSSSSSSSSSS'],
  };
  /* руды: кусок породы с вкраплениями своего цвета */
  const ORE_ICON = ['....ssss....', '..sSccSSs...', '.sScCcSSSs..', 'sSSccSSccSs.', 'sSSSSScCcSs.', '.sScSSSccSs.', '..sSSSSSSs..', '...SSSSSS...'];
  const ORE_COL = {
    coal: ['#8a8378', '#5f5850', '#1c1a1e', '#3a3640'], copper: [P.stone, P.stoneD, '#d9733a', '#f2a066'],
    iron: [P.stone, P.stoneD, '#b8a08a', '#e8dccd'], silver: [P.stone, P.stoneD, '#c9d6e3', '#ffffff'],
    gold: [P.stone, P.stoneD, P.yellow, P.yellowL],
  };
  for (const k in ORE_COL) { const [s, S, c, C] = ORE_COL[k]; ICONS[k] = ORE_ICON; M['_' + k] = { s, S, c, C }; }
  ICONS.diamond = ['...wwwww...', '..wvvwvvw..', '.wvvwwwvvw.', 'wwwwwwwwwww', '.wvvvvvvvw.', '..wvvvvvw..', '...wvvvw...', '....wvw....', '.....w.....'];
  // кирки разных уровней: меняется цвет наконечника
  const PICK_COL = { pickaxe1: ['#e8dccd', '#9a8a7a'], pickaxe2: [P.yellowL, P.yellowD], pickaxe3: ['#d6f6ff', '#5ac8ff'] };
  for (const k in PICK_COL) { ICONS[k] = ICONS.pickaxe; M['_' + k] = { s: PICK_COL[k][0], S: PICK_COL[k][1] }; }
  CV.icons = {};
  for (const k in ICONS) CV.icons[k] = art(ICONS[k].map(r => r.replace(/ /g, '.')), M['_' + k] ? Object.assign({}, M, M['_' + k]) : M);
  CV.gfx.M = M;
  CV.iconURL = {};
  for (const k in CV.icons) CV.iconURL[k] = CV.icons[k].toDataURL();

  /* ---------- тайлы ---------- */
  function noise(x, X, Y, w, h, cols, n, r) {
    for (let i = 0; i < n; i++) R(x, X + Math.floor(r() * w), Y + Math.floor(r() * h), 1, 1, cols[Math.floor(r() * cols.length)]);
  }
  CV.tiles = {
    grass(x, X, Y, seed) {
      const r = rng(seed);
      R(x, X, Y, 16, 16, P.grass);
      noise(x, X, Y, 16, 16, [P.grassL, P.grassD], 7, r);
      const v = r();
      if (v < 0.35) { // пучок травы
        const a = X + 2 + Math.floor(r() * 11), b = Y + 3 + Math.floor(r() * 10);
        R(x, a, b, 1, 2, P.grassDD); R(x, a + 2, b - 1, 1, 3, P.grassDD); R(x, a + 1, b + 1, 1, 1, P.grassD);
      } else if (v < 0.43) { // цветочек
        const a = X + 3 + Math.floor(r() * 10), b = Y + 3 + Math.floor(r() * 10);
        const fc = [P.white, P.yellow, P.pinkL, '#b9a6ff'][Math.floor(r() * 4)];
        R(x, a - 1, b, 3, 1, fc); R(x, a, b - 1, 1, 3, fc); R(x, a, b, 1, 1, P.yellowD); R(x, a, b + 2, 1, 1, P.grassDD);
      } else if (v < 0.5) { // светлые стебельки
        const a = X + 2 + Math.floor(r() * 12), b = Y + 3 + Math.floor(r() * 10);
        R(x, a, b, 1, 2, P.grassL); R(x, a + 2, b, 1, 2, P.grassL);
      }
    },
    path(x, X, Y, seed) {
      const r = rng(seed);
      R(x, X, Y, 16, 16, P.path);
      noise(x, X, Y, 16, 16, [P.pathL, P.pathD, P.pathD], 9, r);
    },
    cobble(x, X, Y) {
      R(x, X, Y, 16, 16, P.stoneD);
      const ty = Math.floor(Y / 16), tx = Math.floor(X / 16);
      for (let row = 0; row < 3; row++) {
        const h = row === 2 ? 5 : 5, y0 = Y + row * 5 + (row === 2 ? 1 : 0);
        const off = ((row + ty * 3) % 2) * 4;
        for (let i = -1; i < 3; i++) {
          const x0 = X + i * 8 + off;
          const a = Math.max(X, x0 + 1), b = Math.min(X + 16, x0 + 8);
          if (b - a < 1) continue;
          R(x, a, y0 + 1, b - a, h - 1, P.stone);
          R(x, a, y0 + 1, b - a, 1, P.stoneL);
          R(x, a, y0 + h - 1, b - a, 1, P.stoneD);
          if ((i + row + tx) % 3 === 0) R(x, a + 1, y0 + 2, 1, 1, P.stoneL);
        }
      }
    },
    water(x, X, Y, seed) {
      const r = rng(seed);
      R(x, X, Y, 16, 16, P.water);
      for (let i = 0; i < 2; i++) { const a = X + 2 + Math.floor(r() * 10), b = Y + 3 + Math.floor(r() * 10); R(x, a, b, 3, 1, P.waterL); }
      noise(x, X, Y, 16, 16, [P.waterD], 4, r);
    },
  };

  /* ---------- грядка ---------- */
  function plot(wet) {
    const [c, x] = mk(16, 16);
    R(x, 0, 0, 16, 16, P.ol);
    R(x, 1, 1, 14, 14, wet ? P.soilW : P.soil);
    for (let j = 0; j < 4; j++) {
      R(x, 2, 3 + j * 3, 12, 1, wet ? P.soilWD : P.soilD);
      R(x, 2, 4 + j * 3, 12, 1, wet ? P.soil : P.soilL);
    }
    return c;
  }
  CV.spr = { plotDry: plot(false), plotWet: plot(true) };

  /* ---------- деревья, кусты, камни ---------- */
  function shadeLeaf(t) { return t < -0.6 ? P.leafLL : t < -0.15 ? P.leafL : t < 0.45 ? P.leaf : P.leafD; }
  function makeTree(seed) {
    const [c, x] = mk(34, 42);
    const r = rng(seed);
    R(x, 14, 24, 6, 15, P.trunk); R(x, 18, 24, 2, 15, P.trunkD); R(x, 14, 24, 1, 15, P.trunkL);
    R(x, 12, 37, 3, 2, P.trunk); R(x, 19, 37, 3, 2, P.trunkD);
    const k = r() * 2 - 1;
    const circ = [[17, 14, 12], [9.5 + k, 19, 7.5], [24.5 + k, 19, 7.5], [17, 8, 9], [17, 21, 8.5]];
    for (let Y = 1; Y < 31; Y++) for (let X = 1; X < 33; X++) {
      if (!circ.some(([cx, cy, cr]) => (X - cx) ** 2 + (Y - cy) ** 2 <= cr * cr)) continue;
      let t = ((X - 17) * 0.55 + (Y - 11) * 0.85) / 13 + (r() - 0.5) * 0.45;
      if (Y > 26) t += 0.5;
      R(x, X, Y, 1, 1, shadeLeaf(t));
    }
    // светлые «листики»
    for (let i = 0; i < 9; i++) {
      const a = 7 + Math.floor(r() * 16), b = 4 + Math.floor(r() * 14);
      if ((a - 17) * 0.55 + (b - 11) * 0.85 < 4) { R(x, a, b, 2, 1, P.leafLL); R(x, a + 1, b + 1, 1, 1, P.leafL); }
    }
    return outline(c);
  }
  function makeBush(seed) {
    const [c, x] = mk(18, 15);
    const r = rng(seed);
    const circ = [[9, 7, 5.5], [5, 9.5, 4], [13, 9.5, 4]];
    for (let Y = 1; Y < 14; Y++) for (let X = 1; X < 17; X++) {
      if (!circ.some(([cx, cy, cr]) => (X - cx) ** 2 + (Y - cy) ** 2 <= cr * cr)) continue;
      R(x, X, Y, 1, 1, shadeLeaf(((X - 9) * 0.5 + (Y - 6) * 0.9) / 6 + (r() - 0.5) * 0.4));
    }
    if (r() < 0.5) { R(x, 6, 5, 1, 1, P.red); R(x, 11, 8, 1, 1, P.red); }
    return outline(c);
  }
  function makeRock(seed) {
    const [c, x] = mk(14, 11);
    const r = rng(seed);
    for (let Y = 1; Y < 10; Y++) for (let X = 1; X < 13; X++) {
      const d = ((X - 6.5) / 6) ** 2 + ((Y - 6) / 4.6) ** 2;
      if (d > 1) continue;
      const t = ((X - 6.5) * 0.5 + (Y - 5) * 0.9) / 5 + (r() - 0.5) * 0.3;
      R(x, X, Y, 1, 1, t < -0.4 ? P.stoneL : t < 0.4 ? P.stone : P.stoneD);
    }
    return outline(c);
  }
  CV.spr.trees = [makeTree(3), makeTree(11), makeTree(27)];
  CV.spr.bushes = [makeBush(5), makeBush(9)];
  CV.spr.rocks = [makeRock(4), makeRock(8)];

  /* ---------- здания ---------- */
  function makeHouse(o) {
    const [c, x] = mk(96, 90);
    // труба
    R(x, 69, 4, 10, 16, P.brick); R(x, 67, 3, 14, 3, P.redD); R(x, 70, 7, 2, 10, '#cf6a52');
    // крыша-трапеция с черепицей
    for (let y = 10; y < 47; y++) {
      const t = (y - 10) / 36;
      const l = Math.round(15 - t * 12), rr = 96 - l;
      const band = Math.floor((y - 10) / 6), inb = (y - 10) % 6;
      for (let X = l; X < rr; X++) {
        let col = o.roof;
        if (inb === 0) col = o.roofL;
        if (inb === 5) col = o.roofD;
        if (inb > 0 && (X + (band % 2) * 5) % 10 === 0) col = o.roofD;
        R(x, X, y, 1, 1, col);
      }
    }
    R(x, 3, 45, 90, 2, o.roofD);
    // стена
    if (o.stone) {
      R(x, 10, 47, 76, 35, P.stone);
      for (let j = 0; j < 7; j++) {
        const y = 47 + j * 5;
        R(x, 10, y + 4, 76, 1, P.stoneD);
        for (let X = 10 + (j % 2) * 6; X < 86; X += 12) { R(x, X, y, 1, 4, P.stoneD); R(x, X + 1, y, Math.min(10, 85 - X), 1, P.stoneL); }
      }
    } else {
      R(x, 10, 47, 76, 35, P.wall);
      for (let y = 52; y < 82; y += 6) R(x, 10, y, 76, 1, P.wallD);
      R(x, 10, 47, 76, 2, P.wallD);
    }
    R(x, 8, 80, 80, 4, P.stoneD); R(x, 8, 80, 80, 1, P.stone);
    // окна
    for (const wx of [17, 63]) {
      R(x, wx - 1, 54, 18, 16, P.ol); R(x, wx, 55, 16, 14, P.white);
      R(x, wx + 2, 57, 12, 10, P.glass); R(x, wx + 7, 57, 2, 10, P.white); R(x, wx + 2, 61, 12, 2, P.white);
      R(x, wx + 3, 58, 2, 1, P.glassL); R(x, wx + 3, 59, 1, 1, P.glassL);
      R(x, wx - 1, 70, 18, 2, o.stone ? P.stoneDD : P.woodD);
    }
    // дверь
    R(x, 37, 55, 22, 27, P.ol);
    if (o.mine) {
      R(x, 38, 56, 20, 26, '#191320');
      R(x, 38, 56, 20, 2, P.woodD); R(x, 38, 56, 2, 26, P.woodD); R(x, 56, 56, 2, 26, P.woodD);
    } else {
      R(x, 38, 56, 20, 26, P.woodD);
      for (let X = 38; X < 58; X += 4) R(x, X, 56, 1, 26, P.woodDD);
      R(x, 47, 56, 2, 26, P.ol);
      R(x, 44, 68, 2, 2, P.yellow); R(x, 50, 68, 2, 2, P.yellow);
    }
    R(x, 34, 82, 28, 4, P.stoneL); R(x, 34, 85, 28, 1, P.stoneD);
    // вывеска на крыше
    R(x, 37, 17, 22, 22, P.ol); R(x, 38, 18, 20, 20, P.paper); R(x, 39, 19, 18, 18, P.cream);
    if (o.sign) x.drawImage(o.sign, 40, 20);
    outline(c);
    c.roofKind = 'house'; // зимой на крышу ложится снег и вырастают сосульки (game.js)
    return c;
  }
  CV.gfx.makeHouse = makeHouse;
  CV.spr.library = makeHouse({ roof: P.purple, roofL: P.purpleL, roofD: P.purpleD, sign: CV.icons.book });
  CV.spr.mine = makeHouse({ roof: P.teal, roofL: P.tealL, roofD: P.tealD, sign: CV.icons.pickaxe, stone: true, mine: true });
  CV.spr.workshop = makeHouse({ roof: P.pink, roofL: P.pinkL, roofD: P.pinkD, sign: CV.icons.phone });
  CV.spr.qalab = makeHouse({ roof: '#6aa83a', roofL: '#8cc85a', roofD: '#4c8a24', sign: CV.icons.bug });
  CV.spr.office = makeHouse({ roof: P.blue, roofL: '#79a6e6', roofD: P.blueD, sign: CV.icons.chart, stone: true });
  CV.spr.cottage = makeHouse({ roof: '#e9733a', roofL: '#f6995d', roofD: '#c35824', sign: CV.icons.seed });
  CV.spr.menuLib = makeHouse({ roof: '#8a68d8', roofL: '#a98ae6', roofD: '#6a48b0', sign: CV.icons.book });
  CV.spr.bakery = makeHouse({ roof: '#b5653a', roofL: '#d4875a', roofD: '#8a4622', sign: CV.icons.baursak });

  /* ---------- жилая улица: домики жителей, почтовый ящик, клумбы ---------- */
  // домик 64×64: двускатная крыша, окна по бокам двери, на фронтоне — табличка с профессией
  function makeHut(o) {
    const [c, x] = mk(64, 64);
    R(x, 45, 2, 7, 14, P.brick); R(x, 44, 1, 9, 3, P.redD); R(x, 46, 4, 2, 9, '#cf6a52');
    for (let y = 8; y < 35; y++) {
      const t = (y - 8) / 26, l = Math.round(13 - t * 11), rr = 64 - l;
      const band = Math.floor((y - 8) / 5), inb = (y - 8) % 5;
      for (let X = l; X < rr; X++) {
        let col = o.roof;
        if (inb === 0) col = o.roofL;
        if (inb === 4) col = o.roofD;
        if (inb > 0 && (X + (band % 2) * 4) % 8 === 0) col = o.roofD;
        R(x, X, y, 1, 1, col);
      }
    }
    R(x, 2, 33, 60, 2, o.roofD);
    if (o.logs) { // бревенчатый сруб
      R(x, 6, 35, 52, 24, '#a8693a');
      for (let y = 35; y < 59; y += 4) { R(x, 6, y + 3, 52, 1, '#7a4a28'); R(x, 6, y, 52, 1, '#c4844e'); R(x, 5, y + 1, 2, 2, '#c4844e'); R(x, 57, y + 1, 2, 2, '#c4844e'); }
    } else {
      R(x, 6, 35, 52, 24, o.wall || P.wall);
      for (let y = 39; y < 59; y += 5) R(x, 6, y, 52, 1, o.wallD || P.wallD);
      R(x, 6, 35, 52, 2, o.wallD || P.wallD);
    }
    R(x, 4, 58, 56, 3, P.stoneD); R(x, 4, 58, 56, 1, P.stone);
    for (const wx of [10, 42]) {
      R(x, wx - 1, 40, 14, 12, P.ol); R(x, wx, 41, 12, 10, P.white);
      R(x, wx + 1, 42, 10, 8, P.glass); R(x, wx + 5, 42, 2, 8, P.white); R(x, wx + 1, 45, 10, 1, P.white);
      R(x, wx + 2, 43, 2, 1, P.glassL);
      R(x, wx - 1, 52, 14, 2, P.woodD);
      R(x, wx, 50, 12, 2, o.flower || P.pink); R(x, wx + 2, 50, 2, 1, P.leafL); R(x, wx + 7, 50, 2, 1, P.leafL);
    }
    R(x, 25, 41, 14, 18, P.ol); R(x, 26, 42, 12, 17, o.door || P.woodD);
    for (let X = 26; X < 38; X += 3) R(x, X, 42, 1, 17, P.woodDD);
    R(x, 35, 50, 2, 2, P.yellow);
    R(x, 23, 60, 18, 3, P.stoneL); R(x, 23, 62, 18, 1, P.stoneD);
    // табличка на фронтоне
    R(x, 24, 12, 16, 16, P.ol); R(x, 25, 13, 14, 14, P.paper); R(x, 26, 14, 12, 12, P.cream);
    if (o.sign) x.drawImage(o.sign, 24, 12);
    outline(c);
    c.roofKind = 'hut';
    return c;
  }
  CV.gfx.makeHut = makeHut;
  CV.HUTS = {
    nurlan: { roof: '#3a8fd2', roofL: '#5aaee6', roofD: '#2a6fae', sign: CV.icons.fish, flower: P.yellow },
    serik: { roof: '#6a8a3a', roofL: '#8aaa52', roofD: '#4c6a24', sign: CV.icons.axe, logs: true, door: '#6e3e18', flower: P.orange },
    bauyrzhan: { roof: '#6a6470', roofL: '#8a8490', roofD: '#4a4450', sign: CV.icons.pickaxe, wall: P.stone, wallD: P.stoneD, flower: P.red },
    gulnara: { roof: '#e8628f', roofL: '#f28fb0', roofD: '#c24470', sign: CV.icons.sunflower, flower: '#b9a6ff' },
    aidos: { roof: '#4a7fd0', roofL: '#79a6e6', roofD: '#355fa8', sign: CV.icons.letter, wall: '#f6e6c4', flower: P.pink },
    zhanar: { roof: '#d9a23a', roofL: '#efc060', roofD: '#b07a1f', sign: CV.icons.nan, wall: '#fbeccb', flower: P.red },
  };
  CV.spr.huts = {};
  for (const k in CV.HUTS) CV.spr.huts[k] = makeHut(CV.HUTS[k]);

  // почтовый ящик: флажок поднят, когда пришло письмо
  CV.spr.mailbox = [false, true].map(up => {
    const [c, x] = mk(14, 22);
    R(x, 5, 10, 3, 11, P.woodD); R(x, 5, 10, 1, 11, P.wood);
    R(x, 1, 2, 11, 9, P.blue); R(x, 2, 1, 9, 1, P.blue); R(x, 1, 2, 11, 2, '#79a6e6'); R(x, 1, 9, 11, 2, P.blueD);
    R(x, 2, 5, 3, 3, P.blueD);
    if (up) { R(x, 12, 0, 1, 7, P.stoneDD); R(x, 12, 0, 1, 1, P.stone); R(x, 10, 0, 2, 3, P.red); }
    else { R(x, 12, 6, 1, 4, P.stoneDD); R(x, 10, 9, 3, 1, P.red); }
    return outline(c);
  });
  // клумба: цветы, за которыми ухаживает садовница
  CV.spr.bed = [0, 1, 2].map(v => {
    const [c, x] = mk(20, 14);
    R(x, 1, 6, 18, 7, P.woodD); R(x, 1, 6, 18, 1, P.wood); R(x, 2, 7, 16, 5, P.soil);
    const fl = [[P.pink, P.pinkL], [P.yellow, P.yellowL], ['#b9a6ff', P.white]][v];
    for (let i = 0; i < 5; i++) {
      const fx = 3 + i * 3 + (i % 2), fy = 2 + (i % 2) * 2;
      R(x, fx + 1, fy + 2, 1, 4, P.leafD); R(x, fx + 2, fy + 4, 1, 1, P.leafL);
      R(x, fx, fy, 3, 1, fl[i % 2]); R(x, fx + 1, fy - 1, 1, 3, fl[i % 2]); R(x, fx + 1, fy, 1, 1, P.yellowD);
    }
    return outline(c);
  });

  // пустой ящик клумбы: цветы в нём рисуются отдельно и растут, когда их поливают
  CV.spr.bedBox = (function () {
    const [c, x] = mk(20, 14);
    R(x, 1, 6, 18, 7, P.woodD); R(x, 1, 6, 18, 1, P.wood); R(x, 2, 7, 16, 5, P.soil);
    return outline(c);
  })();

  /* ---------- шахта: вход в холме и обменник ---------- */
  (function () {
    const inE = (X, Y, cx, cy, rx, ry) => ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1;
    // вход: каменный холм, деревянная рама, рельсы
    let [c, x] = mk(84, 62);
    const r = rng(77);
    const RK = ['#c4b8a6', '#a89a88', '#8a7d6d', '#6c6055'];
    for (let Y = 2; Y < 58; Y++) for (let X = 1; X < 83; X++) {
      if (!(inE(X, Y, 42, 44, 40, 30) || inE(X, Y, 24, 38, 19, 18) || inE(X, Y, 60, 36, 20, 20) || inE(X, Y, 42, 22, 22, 16))) continue;
      let t = ((X - 42) * 0.35 + (Y - 24) * 0.9) / 34 + (r() - 0.5) * 0.35;
      const k = t < -0.35 ? 0 : t < 0.15 ? 1 : t < 0.55 ? 2 : 3;
      R(x, X, Y, 1, 1, RK[k]);
    }
    // трещины между валунами
    for (let i = 0; i < 16; i++) {
      let X = 6 + Math.floor(r() * 72), Y = 10 + Math.floor(r() * 44);
      for (let j = 0; j < 5; j++) { if (x.getImageData(X, Y, 1, 1).data[3]) R(x, X, Y, 1, 1, RK[3]); X += r() < 0.5 ? 1 : -1; Y += 1; }
    }
    // травка на макушке
    for (let i = 0; i < 12; i++) {
      const X = 18 + Math.floor(r() * 48), Y = 7 + Math.floor(r() * 6) + Math.abs(X - 42) / 3;
      R(x, X, Y, 1, 2, P.leafL); R(x, X + 1, Y - 1, 1, 2, P.leaf); R(x, X + 2, Y + 1, 1, 1, P.leafD);
    }
    // проём
    for (let Y = 26; Y < 60; Y++) for (let X = 31; X < 53; X++) {
      if (Y < 37 && !inE(X, Y, 41.5, 37, 10.5, 11)) continue;
      R(x, X, Y, 1, 1, Y < 34 ? '#0c0910' : Y < 46 ? '#151019' : '#1e1722');
    }
    R(x, 34, 50, 16, 1, '#2a2230');
    // рельсы уходят в темноту
    for (let Y = 44; Y < 62; Y++) {
      const sp = Math.round(3 + (Y - 44) * 0.35);
      R(x, 42 - sp - 1, Y, 1, 1, '#9aa0a8'); R(x, 42 + sp, Y, 1, 1, '#9aa0a8');
      if (Y % 3 === 0) R(x, 42 - sp - 2, Y, sp * 2 + 4, 1, Y < 50 ? '#3a2a1c' : P.woodD);
    }
    // деревянная рама
    R(x, 27, 30, 4, 32, P.wood); R(x, 27, 30, 1, 32, P.woodL); R(x, 30, 30, 1, 32, P.woodD);
    R(x, 53, 30, 4, 32, P.wood); R(x, 53, 30, 1, 32, P.woodL); R(x, 56, 30, 1, 32, P.woodD);
    R(x, 24, 26, 36, 5, P.wood); R(x, 24, 26, 36, 1, P.woodL); R(x, 24, 30, 36, 1, P.woodDD);
    R(x, 29, 27, 2, 2, P.woodDD); R(x, 53, 27, 2, 2, P.woodDD);
    // фонарь
    R(x, 59, 31, 1, 3, P.ol); R(x, 57, 34, 5, 6, P.ol); R(x, 58, 35, 3, 4, P.yellowL); R(x, 58, 35, 1, 1, P.white);
    // табличка
    R(x, 8, 40, 2, 14, P.woodD); R(x, 3, 33, 14, 9, P.wood); R(x, 3, 33, 14, 1, P.woodL); R(x, 3, 41, 14, 1, P.woodDD);
    R(x, 6, 36, 2, 2, '#d9733a'); R(x, 9, 37, 2, 2, P.yellow); R(x, 12, 36, 2, 2, '#c9d6e3');
    CV.spr.caveEntrance = outline(c);

    // обменник: задняя стенка (за продавцом) и прилавок с навесом
    [c, x] = mk(56, 48);
    R(x, 7, 14, 42, 22, P.woodD);
    for (let X = 7; X < 49; X += 5) R(x, X, 14, 1, 22, P.woodDD);
    R(x, 7, 22, 42, 2, P.wood);
    const jars = ['#d9733a', '#b8a08a', '#c9d6e3', P.yellow, P.teal];
    jars.forEach((col, i) => { const X = 10 + i * 8; R(x, X, 17, 5, 5, P.ol); R(x, X + 1, 18, 3, 4, col); R(x, X + 1, 18, 1, 1, P.white); });
    CV.spr.kioskBack = outline(c);
    [c, x] = mk(56, 48);
    R(x, 4, 8, 3, 32, P.wood); R(x, 4, 8, 1, 32, P.woodL); R(x, 49, 8, 3, 32, P.wood); R(x, 51, 8, 1, 32, P.woodD);
    for (let X = 1; X < 55; X++) {
      const band = Math.floor((X - 1) / 6) % 2, col = band ? P.cream : P.teal, colD = band ? P.wallD : P.tealD;
      R(x, X, 1, 1, 9, col); R(x, X, 1, 1, 1, band ? P.white : P.tealL); R(x, X, 9, 1, 1, colD);
      const sc = (X - 1) % 6; if (sc > 0 && sc < 5) R(x, X, 10, 1, sc === 1 || sc === 4 ? 1 : 2, col);
    }
    // прилавок
    R(x, 2, 30, 52, 16, P.wood);
    for (let X = 2; X < 54; X += 6) R(x, X, 33, 1, 13, P.woodD);
    R(x, 1, 28, 54, 3, P.woodL); R(x, 1, 30, 54, 1, P.woodD); R(x, 2, 45, 52, 1, P.woodDD);
    // весы
    R(x, 11, 19, 1, 9, '#6c6055'); R(x, 6, 19, 11, 1, '#6c6055'); R(x, 9, 27, 5, 1, '#6c6055');
    R(x, 4, 21, 5, 2, P.yellowD); R(x, 4, 20, 5, 1, '#d9733a'); R(x, 14, 21, 5, 2, P.yellowD); R(x, 15, 20, 3, 1, P.yellow);
    // монета на вывеске
    R(x, 21, 34, 14, 10, P.cream); R(x, 21, 34, 14, 1, P.white);
    x.drawImage(CV.icons.coin, 20, 32);
    // мешочек с монетами
    R(x, 40, 22, 7, 6, '#b88a52'); R(x, 41, 21, 5, 1, '#8a6436'); R(x, 42, 20, 3, 1, P.yellow);
    CV.spr.kioskFront = outline(c);
  })();

  /* ---------- шахта изнутри: руда, лестницы, вагонетка ---------- */
  (function () {
    const ORE = {
      coal: ['#1c1a1e', '#4a4650'], copper: ['#d9733a', '#f2a066'], iron: ['#b8a08a', '#efe3d2'],
      silver: ['#c9d6e3', '#ffffff'], gold: [P.yellow, P.yellowL], gem: [P.teal, P.tealL], diamond: ['#8fe0ff', '#ffffff'],
    };
    CV.spr.ore = {};
    let seed = 3;
    for (const k in ORE) {
      const [c, x] = mk(18, 16);
      const r = rng(seed += 7);
      const [oc, oh] = ORE[k];
      for (let Y = 2; Y < 15; Y++) for (let X = 1; X < 17; X++) {
        const d = ((X - 8.5) / 7.6) ** 2 + ((Y - 9) / 6) ** 2;
        if (d > 1) continue;
        const t = ((X - 8.5) * 0.5 + (Y - 7) * 0.9) / 6 + (r() - 0.5) * 0.35;
        R(x, X, Y, 1, 1, t < -0.45 ? '#a2968a' : t < 0.3 ? '#837769' : '#625850');
      }
      const spots = k === 'diamond' || k === 'gem' ? [[5, 6], [10, 5], [8, 10], [12, 9]] : [[4, 7], [9, 5], [12, 8], [7, 10], [11, 12], [4, 11]];
      for (const [a, b] of spots) {
        if (k === 'diamond' || k === 'gem') { R(x, a, b - 1, 2, 4, oc); R(x, a - 1, b, 4, 2, oc); R(x, a, b - 1, 1, 1, oh); }
        else { R(x, a, b, 2, 2, oc); R(x, a, b, 1, 1, oh); }
      }
      CV.spr.ore[k] = outline(c);
    }
    // трещины (стадии добычи)
    CV.spr.crack = [1, 2].map(n => {
      const [c, x] = mk(18, 16);
      const C = '#2a2230';
      R(x, 8, 4, 1, 3, C); R(x, 9, 7, 1, 2, C); R(x, 7, 9, 1, 2, C); R(x, 10, 6, 2, 1, C);
      if (n > 1) { R(x, 4, 8, 3, 1, C); R(x, 3, 9, 1, 2, C); R(x, 12, 10, 1, 3, C); R(x, 13, 9, 1, 1, C); R(x, 6, 11, 1, 2, C); }
      return c;
    });
    // лестница наверх
    let [c, x] = mk(20, 34);
    R(x, 3, 0, 3, 34, P.wood); R(x, 3, 0, 1, 34, P.woodL); R(x, 14, 0, 3, 34, P.wood); R(x, 16, 0, 1, 34, P.woodD);
    for (let Y = 3; Y < 34; Y += 5) { R(x, 6, Y, 8, 2, P.woodL); R(x, 6, Y + 1, 8, 1, P.woodD); }
    CV.spr.ladderUp = outline(c);
    // спуск вниз: тёмная дыра, торчит лестница
    [c, x] = mk(30, 22);
    for (let Y = 4; Y < 22; Y++) for (let X = 1; X < 29; X++) {
      const d = ((X - 14.5) / 13.5) ** 2 + ((Y - 13) / 8.5) ** 2;
      if (d <= 1) R(x, X, Y, 1, 1, d > 0.72 ? (Y < 12 ? '#5e554d' : '#837769') : d > 0.5 ? '#120d16' : '#060409');
    }
    R(x, 9, 0, 2, 16, P.wood); R(x, 18, 0, 2, 16, P.wood); R(x, 9, 0, 1, 16, P.woodL);
    for (let Y = 2; Y < 16; Y += 4) R(x, 11, Y, 7, 1, P.woodL);
    CV.spr.hole = outline(c);
    // вагонетка
    [c, x] = mk(26, 20);
    R(x, 2, 5, 22, 10, '#6e7480'); R(x, 2, 5, 22, 2, '#9aa0a8'); R(x, 3, 14, 20, 1, '#4a4f58');
    for (let X = 6; X < 22; X += 6) R(x, X, 7, 1, 7, '#4a4f58');
    R(x, 4, 2, 6, 4, '#d9733a'); R(x, 9, 1, 6, 5, '#1c1a1e'); R(x, 15, 2, 6, 4, '#b8a08a'); R(x, 10, 2, 2, 1, '#4a4650');
    R(x, 5, 15, 4, 4, '#2a2a30'); R(x, 17, 15, 4, 4, '#2a2a30'); R(x, 6, 16, 1, 1, '#9aa0a8'); R(x, 18, 16, 1, 1, '#9aa0a8');
    CV.spr.cart = outline(c);
    // пустая вагонетка — шахтёр везёт её обратно в шахту
    [c, x] = mk(26, 20);
    R(x, 2, 5, 22, 10, '#6e7480'); R(x, 2, 5, 22, 2, '#9aa0a8'); R(x, 3, 14, 20, 1, '#4a4f58'); R(x, 4, 7, 18, 2, '#3a3e46');
    for (let X = 6; X < 22; X += 6) R(x, X, 9, 1, 5, '#4a4f58');
    R(x, 5, 15, 4, 4, '#2a2a30'); R(x, 17, 15, 4, 4, '#2a2a30'); R(x, 6, 16, 1, 1, '#9aa0a8'); R(x, 18, 16, 1, 1, '#9aa0a8');
    CV.spr.cartEmpty = outline(c);
    // настенный факел (пламя рисуется отдельно)
    [c, x] = mk(8, 14);
    R(x, 3, 5, 2, 8, P.woodD); R(x, 2, 4, 4, 2, '#4a4f58');
    CV.spr.torch = outline(c);
  })();

  /* ---------- фонтан с ракетой ---------- */
  (function () {
    const [c, x] = mk(58, 52);
    const ell = (cx, cy, rx, ry, col) => {
      for (let Y = Math.floor(cy - ry); Y <= cy + ry; Y++) for (let X = Math.floor(cx - rx); X <= cx + rx; X++)
        if (((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1) R(x, X, Y, 1, 1, typeof col === 'function' ? col(X, Y) : col);
    };
    ell(29, 40, 25, 10, (X, Y) => (Y > 43 ? P.stoneD : P.stone));
    ell(29, 38.5, 21, 7, P.stoneDD);
    ell(29, 39, 20, 6.4, (X, Y) => ((X + Y) % 7 === 0 ? P.waterL : P.water));
    R(x, 26, 20, 7, 20, P.stone); R(x, 26, 20, 2, 20, P.stoneL); R(x, 31, 20, 2, 20, P.stoneD);
    ell(29, 21, 9, 3, P.stone); ell(29, 20.5, 7, 1.8, P.water);
    // ракета
    R(x, 26, 5, 7, 13, P.white); R(x, 31, 5, 2, 13, P.stoneL);
    R(x, 27, 2, 5, 3, P.red); R(x, 28, 0, 3, 2, P.red);
    R(x, 28, 8, 3, 3, P.waterD); R(x, 28, 8, 1, 1, P.glassL);
    R(x, 24, 13, 2, 5, P.red); R(x, 33, 13, 2, 5, P.red);
    R(x, 28, 18, 3, 2, P.orange);
    CV.spr.fountain = outline(c);
  })();

  /* ---------- зимой вместо фонтана — большая ёлка (основание того же размера, огни и звезда рисуются в игре) ---------- */
  (function () {
    const [c, x] = mk(58, 84);
    const ell = (cx, cy, rx, ry, col) => {
      for (let Y = Math.floor(cy - ry); Y <= cy + ry; Y++) for (let X = Math.floor(cx - rx); X <= cx + rx; X++)
        if (((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1) R(x, X, Y, 1, 1, typeof col === 'function' ? col(X, Y) : col);
    };
    // каменная чаша фонтана, засыпанная снегом
    ell(29, 72, 25, 10, (X, Y) => (Y > 75 ? P.stoneD : P.stone));
    ell(29, 70.5, 21, 7, '#dfe9f5');
    ell(29, 70, 18, 5, (X, Y) => ((X * 3 + Y) % 11 === 0 ? '#c4d4e8' : '#f4f8ff'));
    R(x, 26, 58, 7, 12, P.woodD); R(x, 26, 58, 2, 12, P.wood);                   // ствол
    // пять ярусов хвои: каждый ниже — шире, слева светлее, справа темнее, по краю снег
    const G = ['#2f8a4f', '#3fa05c', '#256f41', '#1d5a35'];
    for (let i = 4; i >= 0; i--) { // снизу вверх: край верхнего яруса со снегом ложится на нижний
      const top = 4 + i * 10, h = 17, w0 = 3 + i * 4, w1 = 11 + i * 4.5;
      for (let r = 0; r < h; r++) {
        const hw = Math.round(w0 + (w1 - w0) * r / (h - 1)), Y = top + r;
        for (let X = 29 - hw; X <= 29 + hw; X++) {
          const t = (X - 29) / hw;
          R(x, X, Y, 1, 1, t < -0.45 ? G[1] : t < 0.25 ? G[0] : t < 0.7 ? G[2] : G[3]);
        }
        if (r === h - 1 || r === h - 2) for (let X = 29 - hw; X <= 29 + hw; X += 3) R(x, X, Y, 2, 1, r === h - 1 ? '#f4f8ff' : '#dfe9f5'); // снег на ветках
      }
    }
    CV.spr.yolka = outline(c);
  })();

  /* ---------- забор, сундук, доска объявлений ---------- */
  (function () {
    let [c, x] = mk(16, 18);
    for (const px of [1, 9]) { R(x, px, 4, 5, 12, P.wood); R(x, px + 1, 3, 3, 1, P.wood); R(x, px + 4, 4, 1, 12, P.woodD); R(x, px, 4, 1, 12, P.woodL); }
    R(x, 0, 7, 16, 2, P.woodD); R(x, 0, 12, 16, 2, P.woodD);
    CV.spr.fenceH = outline(c);
    [c, x] = mk(16, 18);
    R(x, 6, 2, 5, 15, P.wood); R(x, 7, 1, 3, 1, P.wood); R(x, 10, 2, 1, 15, P.woodD); R(x, 6, 2, 1, 15, P.woodL);
    R(x, 6, 9, 5, 1, P.woodDD);
    CV.spr.fenceV = outline(c);
    [c, x] = mk(20, 18);
    R(x, 2, 4, 16, 12, P.wood); R(x, 2, 4, 16, 3, P.woodL); R(x, 2, 8, 16, 1, P.woodDD); R(x, 2, 13, 16, 1, P.woodD);
    R(x, 8, 7, 4, 4, P.yellow); R(x, 9, 9, 2, 1, P.yellowD);
    CV.spr.chest = outline(c);
    [c, x] = mk(30, 26);
    R(x, 4, 14, 3, 11, P.woodD); R(x, 23, 14, 3, 11, P.woodD);
    R(x, 1, 2, 28, 16, P.wood); R(x, 3, 4, 24, 12, P.woodD);
    R(x, 5, 5, 9, 10, P.cream); R(x, 16, 5, 9, 7, P.paper); R(x, 6, 7, 6, 1, P.stoneD); R(x, 6, 9, 5, 1, P.stoneD); R(x, 17, 7, 6, 1, P.stoneD);
    R(x, 9, 4, 2, 2, P.red); R(x, 19, 4, 2, 2, P.blue);
    CV.spr.board = outline(c);
    [c, x] = mk(20, 26);
    R(x, 8, 14, 4, 11, P.woodD); R(x, 8, 14, 1, 11, P.wood); R(x, 5, 23, 10, 2, P.stoneD);
    R(x, 1, 1, 18, 14, '#3a3346'); R(x, 1, 1, 18, 2, '#4e465c');
    R(x, 3, 4, 14, 9, '#16241c');
    R(x, 4, 5, 4, 1, '#7dff9a'); R(x, 9, 5, 5, 1, '#f7c93c'); R(x, 5, 7, 7, 1, '#7dff9a'); R(x, 5, 9, 3, 1, '#93d3f7'); R(x, 9, 9, 4, 1, '#7dff9a');
    R(x, 14, 13, 2, 1, P.red);
    CV.spr.terminal = outline(c);
  })();

  /* ---------- растения: 5 стадий ---------- */
  CV.spr.crops = (function () {
    const out = [];
    for (let s = 0; s < 5; s++) {
      const [c, x] = mk(16, 26);
      const base = 22;
      if (s === 0) { R(x, 5, base - 2, 6, 2, P.soilD); R(x, 6, base - 3, 1, 1, P.pathL); R(x, 9, base - 3, 1, 1, P.pathL); }
      if (s >= 1) {
        const top = [0, 17, 12, 7, 8][s];
        R(x, 7, top, 2, base - top, P.leafD); R(x, 7, top, 1, base - top, P.leafL);
        const leaf = (lx, ly, dir) => { R(x, lx, ly, 3, 2, P.leafL); R(x, lx + (dir > 0 ? 2 : 0), ly - 1, 1, 1, P.leafLL); R(x, lx, ly + 1, 3, 1, P.leaf); };
        if (s === 1) { leaf(3, 16, -1); leaf(10, 15, 1); }
        if (s >= 2) { leaf(3, base - 4, -1); leaf(10, base - 6, 1); leaf(3, base - 9, -1); }
        if (s >= 3) { leaf(10, base - 11, 1); }
        if (s === 3) { R(x, 6, 4, 4, 4, P.leaf); R(x, 7, 3, 2, 1, P.yellow); R(x, 7, 5, 2, 1, P.leafL); }
        if (s === 4) {
          for (let Y = 0; Y < 13; Y++) for (let X = 1; X < 15; X++) {
            const d = Math.hypot(X - 8, Y - 6.5);
            if (d <= 6.3) R(x, X, Y, 1, 1, d < 2.8 ? ((X + Y) % 2 ? '#7a4a1e' : '#5c3414') : d < 4.5 ? P.yellow : ((X + Y) % 2 ? P.yellowD : P.yellow));
          }
          R(x, 6, 4, 1, 1, '#a0682c');
        }
      }
      out.push(outline(c));
    }
    return out;
  })();

  /* ---------- персонажи ---------- */
  function drawChar(x, dir, fr, p, wave) {
    const o = 1; // отступ под контур
    const r = (X, Y, w, h, c) => R(x, X + o, Y + o, w, h, c);
    const step = fr === 1 ? 1 : fr === 2 ? -1 : 0;
    if (dir === 0 || dir === 3) {
      // ноги
      r(4, 18, 8, 2, p.pants);
      const lL = step === 1 ? 1 : 2, lR = step === -1 ? 1 : 2, leg = p.shorts ? P.skin : p.pants; // летом шорты
      r(4, 20, 3, lL, leg); r(9, 20, 3, lR, leg);
      r(4, 20 + lL, 3, 2, p.boots); r(9, 20 + lR, 3, 2, p.boots);
      if (p.skates) { r(4, 22 + lL, 3, 1, BLADE); r(9, 22 + lR, 3, 1, BLADE); }
      // тело
      r(4, 13, 8, 6, p.shirt); r(4, 17, 8, 1, p.shirtD); r(4, 13, 1, 5, p.shirtL || p.shirt);
      const aL = step === 1 ? -1 : step === -1 ? 1 : 0;
      const sl = p.short ? 1 : 2, hand = p.mitts || P.skin; // короткий рукав летом, варежки зимой
      // зонт держат в ЛЕВОЙ руке: анфас она справа на экране, со спины — слева; рука согнута, кулак у подбородка, сбоку от головы
      const umbR = p.umb && dir === 0, umbL = p.umb && dir === 3, fore = p.short ? P.skin : p.shirt;
      if (umbL) { r(2, 13, 2, 2, p.shirt); r(1, 11, 2, 2, fore); r(0, 9, 2, 2, hand); }
      else { r(2, 14 + aL, 2, sl, p.shirt); r(2, 14 + sl + aL, 2, 4 - sl, P.skin); r(2, 16 + aL, 2, 2, hand); }
      if (umbR) { r(12, 13, 2, 2, p.shirt); r(13, 11, 2, 2, fore); r(14, 9, 2, 2, hand); }
      else if (wave) { // рука поднята и машет
        r(12, 13, 3, 2, p.shirt); r(14, 10, 2, 3, p.shirt);
        if (wave === 1) { r(14, 7, 2, 3, P.skin); r(13, 7, 1, 1, P.skin); }
        else { r(15, 7, 2, 3, P.skin); r(17, 8, 1, 1, P.skin); }
      } else { r(12, 14 - aL, 2, sl, p.shirt); r(12, 14 + sl - aL, 2, 4 - sl, P.skin); r(12, 16 - aL, 2, 2, hand); }
      // голова
      if (dir === 0) {
        r(3, 4, 10, 9, P.skin);
        r(2, 1, 12, 4, p.hair); r(2, 5, 2, p.long ? 9 : 4, p.hair); r(12, 5, 2, p.long ? 9 : 4, p.hair);
        r(4, 5, 3, 1, p.hair); r(9, 5, 2, 1, p.hair); r(3, 1, 10, 1, p.hairL || p.hair);
        r(5, 8, 1, 2, P.ol); r(10, 8, 1, 2, P.ol);
        r(4, 10, 1, 1, '#f0a090'); r(11, 10, 1, 1, '#f0a090');
        r(7, 11, 2, 1, P.skinD);
        r(5, 12, 6, 1, P.skinD);
      } else {
        r(2, 1, 12, 12, p.hair); r(3, 1, 10, 1, p.hairL || p.hair);
        r(4, 4, 1, 6, p.hairD); r(8, 3, 1, 7, p.hairD); r(11, 5, 1, 5, p.hairD);
        if (p.long) r(3, 12, 10, 2, p.hair);
        r(5, 12, 6, 1, P.skinD);
      }
    } else { // в профиль, смотрит влево
      const leg = p.shorts ? P.skin : p.pants;
      if (step === 0) {
        r(5, 18, 6, 2, p.pants); r(6, 20, 4, 2, leg); r(5, 22, 5, 2, p.boots);
        if (p.skates) r(4, 24, 7, 1, BLADE);
      } else {
        r(5, 18, 6, 2, p.pants);
        const a = step === 1;
        r(a ? 4 : 5, 20, 2, 2, leg); r(a ? 9 : 8, 20, 2, 2, leg);
        r(a ? 3 : 4, 22, 3, 2, p.boots); r(a ? 9 : 8, 22, 3, 2, p.boots);
        if (p.skates) { r(a ? 2 : 3, 24, 4, 1, BLADE); r(a ? 9 : 8, 24, 4, 1, BLADE); }
      }
      r(5, 13, 6, 6, p.shirt); r(5, 17, 6, 1, p.shirtD);
      const ax = step === 1 ? 6 : step === -1 ? 8 : 7;
      if (p.umb) { r(2, 13, 4, 2, p.shirtD); if (p.short) r(2, 13, 2, 2, P.skin); r(0, 12, 2, 2, p.mitts || P.skin); } // рука вытянута вперёд, кулак перед подбородком
      else { r(ax, 14, 2, p.short ? 1 : 2, p.shirtD); if (p.short) r(ax, 15, 2, 1, P.skin); r(ax, 16, 2, 2, p.mitts || P.skin); }
      r(3, 3, 10, 10, P.skin);
      r(3, 1, 11, 4, p.hair); r(8, 4, 6, p.long ? 10 : 6, p.hair); r(4, 1, 9, 1, p.hairL || p.hair);
      r(3, 5, 2, 1, p.hair);
      r(4, 8, 1, 2, P.ol); r(2, 9, 1, 1, P.skin); r(4, 11, 1, 1, '#f0a090');
      r(5, 12, 4, 1, P.skinD);
    }
    if (p.beard) {
      if (dir === 0) { r(3, 10, 10, 3, p.beard); r(6, 10, 4, 1, '#c47a5a'); }
      else if (dir !== 3) { r(3, 9, 6, 4, p.beard); r(3, 10, 2, 1, '#c47a5a'); }
    }
    if (p.scarf) { // шарф: осенью и зимой
      const S = p.scarf, SD = p.scarfD || S;
      if (dir === 0) { r(3, 12, 10, 2, S); r(3, 13, 10, 1, SD); r(9, 14, 2, 3, S); r(9, 16, 2, 1, SD); }
      else if (dir === 3) { r(3, 12, 10, 2, S); r(3, 13, 10, 1, SD); }
      else { r(4, 12, 8, 2, S); r(4, 13, 8, 1, SD); r(9, 14, 2, 3, S); r(9, 16, 2, 1, SD); }
    }
    if (p.hat) hat(r, dir === 3 ? 3 : dir === 0 ? 0 : 1, p);
  }
  const BLADE = '#b8c4d0'; // лезвие конька
  /* головные уборы жителей: по ним сразу видно профессию */
  function hat(r, v, p) {
    const side = v === 1;
    const crown = (y0, h, c, cl) => { // купол: верхняя строка уже
      if (side) { r(4, y0, 9, 1, cl || c); r(3, y0 + 1, 11, h - 1, c); }
      else { r(3, y0, 10, 1, cl || c); r(2, y0 + 1, 12, h - 1, c); }
    };
    if (p.hat === 'cap') { // почтальон
      crown(0, 4, p.hatC, p.hatL);
      if (v === 0) { r(2, 4, 12, 1, p.hatD); r(7, 1, 2, 2, P.yellow); }
      else if (side) { r(0, 4, 5, 1, p.hatD); r(5, 1, 2, 2, P.yellow); }
    } else if (p.hat === 'helmet') { // шахтёр
      crown(-1, 5, P.yellow, P.yellowL);
      if (side) r(1, 4, 13, 1, P.yellowD); else r(1, 4, 14, 1, P.yellowD);
      if (v === 0) { r(6, 0, 4, 3, P.white); r(7, 1, 2, 1, P.yellowL); }
      else if (side) { r(2, 1, 2, 2, P.white); }
    } else if (p.hat === 'hockey') { // хоккейный шлем с решёткой
      const G = '#c8ced8';
      crown(-1, 5, p.hatC, p.hatL);
      if (side) r(2, 4, 12, 1, p.hatD); else r(1, 4, 14, 1, p.hatD);
      if (v === 0) { r(3, 7, 10, 1, G); r(4, 10, 8, 1, G); r(4, 5, 1, 6, G); r(11, 5, 1, 6, G); r(8, 7, 1, 4, G); }
      else if (side) { r(1, 5, 1, 6, G); r(1, 7, 4, 1, G); r(1, 10, 5, 1, G); }
    } else if (p.hat === 'straw') { // садовница
      if (side) { r(4, -1, 8, 1, '#f2d27a'); r(3, 0, 10, 3, '#e8c25e'); r(3, 2, 10, 1, P.pink); r(-1, 3, 17, 2, '#d4a842'); }
      else { r(4, -1, 8, 1, '#f2d27a'); r(3, 0, 10, 3, '#e8c25e'); r(3, 2, 10, 1, P.pink); r(0, 3, 16, 2, '#d4a842'); }
      if (v === 0) r(11, 1, 2, 2, P.pinkL);
    } else if (p.hat === 'chef') { // пекарь
      const W = '#ffffff', G = '#e6e0d6';
      if (side) { r(3, -1, 4, 1, W); r(8, -1, 4, 1, W); r(3, 0, 10, 3, W); r(4, 1, 1, 2, G); r(3, 3, 10, 2, G); }
      else { r(3, -1, 4, 1, W); r(9, -1, 4, 1, W); r(2, 0, 12, 3, W); r(5, 1, 1, 2, G); r(10, 1, 1, 2, G); r(2, 3, 12, 2, G); }
    } else if (p.hat === 'beanie') { // лесоруб
      crown(0, 4, p.hatC, p.hatL);
      r(side ? 6 : 7, -1, 2, 1, P.white);
      if (side) r(3, 3, 11, 1, p.hatD); else r(2, 3, 12, 1, p.hatD);
    } else if (p.hat === 'wreath') { // весенний венок из листьев и цветов
      const F = [P.pinkL, P.yellow, P.white, P.pink];
      if (side) { r(3, 1, 11, 2, P.leaf); for (let i = 0; i < 4; i++) r(4 + i * 3, 1, 1, 1, F[i]); }
      else { r(2, 1, 12, 2, P.leaf); r(2, 2, 12, 1, P.leafD); for (let i = 0; i < 5; i++) r(3 + i * 2 + (i > 2 ? 1 : 0), 1, 1, 1, F[i % 4]); }
    } else if (p.hat === 'takiya') { // такия: невысокая шапочка с узором
      crown(0, 3, p.hatC, p.hatL);
      if (side) { r(3, 2, 11, 1, p.hatD); r(5, 1, 1, 1, p.hatD); r(9, 1, 1, 1, p.hatD); }
      else { r(2, 2, 12, 1, p.hatD); for (let X = 4; X < 13; X += 3) r(X, 1, 1, 1, p.hatD); }
    } else if (p.hat === 'phones') { // наушники: дужка через макушку и чашки на ушах
      if (side) { r(4, -1, 8, 1, p.hatC); r(8, 0, 1, 4, p.hatC); r(7, 4, 3, 4, p.hatD); r(8, 5, 1, 2, p.hatL); }
      else { r(3, -1, 10, 1, p.hatC); r(2, 0, 1, 5, p.hatC); r(13, 0, 1, 5, p.hatC); r(1, 5, 2, 4, p.hatD); r(13, 5, 2, 4, p.hatD); r(1, 6, 1, 2, p.hatL); r(14, 6, 1, 2, p.hatL); }
    } else if (p.hat === 'grad') { // шапочка выпускника: квадратная доска и кисточка
      crown(0, 4, p.hatC, p.hatL);
      if (side) { r(1, -1, 14, 2, p.hatC); r(1, -1, 14, 1, p.hatL); r(2, 0, 1, 5, p.hatD); r(2, 5, 1, 1, P.yellowL); }
      else { r(0, -1, 16, 2, p.hatC); r(0, -1, 16, 1, p.hatL); r(8, -1, 1, 1, p.hatD); r(13, 0, 1, 5, p.hatD); r(13, 5, 1, 1, P.yellowL); }
    } else if (p.hat === 'bucket') { // рыбак
      r(4, -1, 8, 1, p.hatL); r(3, 0, 10, 3, p.hatC);
      if (side) r(0, 3, 15, 2, p.hatD); else r(1, 3, 14, 2, p.hatD);
      if (v === 0) r(10, 1, 2, 1, P.orangeL);
    }
  }
  /* котик Байт: два кадра ходьбы, смотрит вправо и влево */
  CV.spr.cat = (function () {
    const m = { a: P.orange, b: '#c35824', w: '#fff4e0', k: P.ol, p: P.pink };
    const body = [
      '.........a...a',
      '.a.......aaaaa',
      'a........akaka',
      'a........aapaa',
      'aaaaaaaaaaaaa.',
      '.abababaaaaaa.',
      '.aaaaaaaaaaaa.',
    ];
    const r = [art(body.concat(['..w.w....w.w..']), m, 16, 12), art(body.concat(['.w...w..w...w.']), m, 16, 12)];
    return { r, l: r.map(mirror) };
  })();
  CV.iconURL.cat = CV.spr.cat.r[0].toDataURL();

  CV.makeCharacter = function (p) {
    const frames = [[], [], [], []];
    for (const d of [0, 1, 3]) for (let f = 0; f < 3; f++) {
      const [c, x] = mk(18, 26);
      drawChar(x, d, f, p);
      frames[d][f] = outline(c);
    }
    for (let f = 0; f < 3; f++) frames[2][f] = mirror(frames[1][f]);
    frames.wave = [1, 2].map(w => { const [c, x] = mk(20, 26); drawChar(x, 0, 0, p, w); return outline(c); });
    { // сидит на лавочке лицом к нам: колени вперёд, ноги свисают, руки на коленях
      const [c, x] = mk(18, 26); drawChar(x, 0, 0, p);
      x.clearRect(0, 20, 18, 6);
      R(x, 5, 20, 8, 1, p.pants); R(x, 5, 20, 3, 1, p.pantsL || p.pants);
      const leg = p.shorts ? P.skin : p.pants;
      R(x, 5, 21, 3, 1, leg); R(x, 10, 21, 3, 1, leg); R(x, 5, 22, 3, 1, p.boots); R(x, 10, 22, 3, 1, p.boots);
      if (p.skates) { R(x, 5, 23, 3, 1, BLADE); R(x, 10, 23, 3, 1, BLADE); }
      R(x, 4, 18, 2, 2, p.mitts || P.skin); R(x, 12, 18, 2, 2, p.mitts || P.skin);
      frames.sit = outline(c);
    }
    frames.pal = p;
    return frames;
  };
  /* одежда по сезону: весной — обычная, летом — футболка и шорты, осенью — шарф, зимой — шапка, шарф, варежки и тёплые ботинки.
     skates — вместо обуви коньки. Профессиональные головные уборы (каска, колпак, кепка…) остаются */
  const SCARVES = [['#d9483b', '#a8352b'], ['#f2c94c', '#c99a1a'], ['#2f6fd6', '#2353a8'], ['#4caf50', '#3a8a3e'], ['#e8628f', '#c94473'], ['#7a5ac8', '#5a3ea0'], ['#f4f4f4', '#c9d0da']];
  CV.wardrobe = function (p, se, skates) {
    const q = Object.assign({}, p, { dressed: true });
    let h = 0; for (const ch of (p.hair || '') + (p.shirt || '') + (p.pants || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    let k = h % SCARVES.length; if (SCARVES[k][0] === p.shirt || SCARVES[k][0] === p.hatC) k = (k + 1) % SCARVES.length;
    const [sc, scD] = SCARVES[k];
    if (se === 'summer') { q.short = true; q.shorts = true; q.boots = '#e8e2d6'; } // футболка, шорты и светлые кеды
    if (se === 'autumn' || se === 'winter') { q.scarf = sc; q.scarfD = scD; }
    if (se === 'winter') {
      q.mitts = sc;
      if (!p.hat || p.hat === 'straw') { const [hc, hd] = SCARVES[(k + 3) % SCARVES.length]; Object.assign(q, { hat: 'beanie', hatC: hc, hatL: hc, hatD: hd }); }
      if (!p.skates) q.boots = '#4a3a34'; // валенки-ботинки
    }
    if (skates) { q.skates = true; q.boots = '#f4f4f4'; }
    return q;
  };
  CV.PALS = {
    player: { hair: '#7a4521', hairL: '#93582c', hairD: '#5a3016', shirt: P.orange, shirtD: P.orangeD, shirtL: P.orangeL, pants: '#3f63b8', boots: '#5a3319' },
    aidar: { hair: '#3a2416', hairL: '#53351f', hairD: '#24150b', shirt: P.purple, shirtD: P.purpleD, shirtL: P.purpleL, pants: '#34508f', boots: '#3d2414' },
    madina: { hair: '#2e1a10', hairL: '#4a2c1a', hairD: '#1a0e07', shirt: '#f2b632', shirtD: '#d08f1a', pants: '#5a7a3a', boots: '#4a2c16', long: true },
    erlan: { hair: '#1f1712', hairL: '#3a2c22', hairD: '#0e0a07', shirt: P.teal, shirtD: P.tealD, shirtL: P.tealL, pants: '#3a3f4f', boots: '#2a1a10' },
    daniyar: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#7cb342', shirtD: '#5a8f2a', shirtL: '#9ccf62', pants: '#3a3f4f', boots: '#2a1a10' },
    aigerim: { hair: '#1f1410', hairL: '#3a281c', hairD: '#0e0906', shirt: P.blue, shirtD: P.blueD, shirtL: '#79a6e6', pants: '#4a3a5a', boots: '#3d2414', long: true },
    trader: { hair: '#4a4a4a', hairL: '#6a6a6a', hairD: '#2e2e2e', shirt: '#b88a52', shirtD: '#8a6436', shirtL: '#d2a874', pants: '#3a3f4f', boots: '#2a1a10' },
    asel: { hair: '#8a4a26', hairL: '#a8643a', hairD: '#63331a', shirt: P.pink, shirtD: P.pinkD, shirtL: P.pinkL, pants: '#46508a', boots: '#4a2c16', long: true },
    // жители долины
    nurlan: { hair: '#3a2a1e', hairL: '#55402e', hairD: '#24180f', shirt: '#4f86a8', shirtD: '#3a6a88', shirtL: '#6fa2c2', pants: '#5a4a3a', boots: '#3a2416', hat: 'bucket', hatC: '#7a8a46', hatL: '#97a65e', hatD: '#5a6a2e' },
    serik: { hair: '#5a3016', hairL: '#74401e', hairD: '#3e200e', shirt: '#c23b3b', shirtD: '#8f2a2a', shirtL: '#e05a5a', pants: '#3f4f6a', boots: '#3a2416', hat: 'beanie', hatC: '#e0b040', hatL: '#f2cc66', hatD: '#b08420', beard: '#5a3016' },
    bauyrzhan: { hair: '#1f1712', hairL: '#3a2c22', hairD: '#0e0a07', shirt: '#5f6b7a', shirtD: '#46505c', shirtL: '#7a8696', pants: '#3a3f4f', boots: '#2a1a10', hat: 'helmet' },
    gulnara: { hair: '#6a3a1e', hairL: '#84502c', hairD: '#4a2612', shirt: '#7cbf6a', shirtD: '#5a9a4a', shirtL: '#9ad688', pants: '#7a5a3a', boots: '#4a2c16', long: true, hat: 'straw' },
    aidos: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#3f6fc0', shirtD: '#2e559a', shirtL: '#5f8ad6', pants: '#2e3a5a', boots: '#1e1410', hat: 'cap', hatC: '#2b4f99', hatL: '#4068b0', hatD: '#1c3670' },
    zhanar: { hair: '#2e1a10', hairL: '#4a2c1a', hairD: '#1a0e07', shirt: '#f4efe6', shirtD: '#d9d2c4', shirtL: '#ffffff', pants: '#8a5a3a', boots: '#4a2c16', long: true, hat: 'chef' },
  };
  CV.chars = {};
  for (const k in CV.PALS) CV.chars[k] = CV.makeCharacter(CV.PALS[k]);
  CV.portraitURL = function (k) {
    const [c, x] = mk(26, 26);
    x.drawImage(CV.chars[k][0][0], 4, 0);
    return c.toDataURL();
  };
})();
