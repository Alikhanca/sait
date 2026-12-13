/* CapEdu Valley — сезонная графика: картинки один раз перекрашиваются под сезон и кэшируются.
   Зимой — лёд на прудах, снег на дорогах и крышах, сосульки; осенью — листва; весной — талый снег и лужи.
   Здесь только расчёт картинок, рисует их на экран game.js. */
(function () {
  const CV = window.CV, T = CV.T;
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

  CV.art = { icy, seasonal, roadDecor, roofVar, hsh, LEAVES, md };
})();
