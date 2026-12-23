/* CapEdu Valley — деревья, грядки и цветы; жители с инструментами и зонтами.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.natureView = function (G) {
  const CV = window.CV, W = CV.world, P = CV.P;
  const {
    cam, lx, pen, shadow, occlude, drawChar, pl,
  } = G;

  /* ---------- живая природа: деревья качаются, падают и растут; цветы и грядки ---------- */
  const nowS = () => performance.now() / 1000;
  function sparkle(x, y, cols, n) {
    for (let i = 0; i < (n || 10); i++) G.particles.push({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 35, l: 0.7, c: cols[i % cols.length] });
  }
  // true — дерево целое и вырезает свой силуэт из ночного света окон
  // над ментором, у которого сейчас урок курса CapEdu, — синяя книжка
  function courseMark(n) {
    const by = Math.round(n.y - 38 - cam.y + Math.sin(G.time * 5) * 1.5), bx = Math.round(n.x - cam.x);
    lx.fillStyle = P.ol; lx.fillRect(bx - 5, by - 1, 11, 10);
    lx.fillStyle = '#4a7fd0'; lx.fillRect(bx - 4, by, 4, 8); lx.fillRect(bx + 1, by, 4, 8);
    lx.fillStyle = '#f4f0e6'; lx.fillRect(bx - 3, by + 1, 2, 6); lx.fillRect(bx + 2, by + 1, 2, 6);
    lx.fillStyle = P.ol; lx.fillRect(bx, by, 1, 8);
  }
  // кисть: прямоугольник в координатах относительно точки (X, Y)
  function drawTree(o, oimg, tg) {
    const bx = Math.round(o.x + 17 - cam.x), by = Math.round(o.sy - cam.y), X = Math.round(o.x - cam.x), Y = Math.round(o.y - cam.y);
    const px = pen(bx, by);
    const sway = Math.round(Math.sin(G.time * 1.1 + o.x * 0.07) * 0.75);
    const f = o.fall;
    if (tg < 0 && !f) {
      const t = nowS() - (o.hitAt || -9), hit = t < 0.25 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0;
      lx.drawImage(oimg, 0, 0, 34, 16, X + sway + hit, Y, 34, 16);
      lx.drawImage(oimg, 0, 16, 34, 26, X + hit, Y + 16, 34, 26);
      if (hit && !o.leafAt) { o.leafAt = 1; for (let i = 0; i < 3; i++) G.particles.push({ x: o.x + 6 + Math.random() * 22, y: o.y + 8 + Math.random() * 10, vx: (Math.random() - 0.5) * 20, vy: -5, l: 0.9, c: i % 2 ? P.leafL : P.leaf }); }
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
            f.landed = 1; CV.sfx('rock'); G.shakeT = Math.max(G.shakeT, 0.2);
            for (let i = 0; i < 18; i++) G.particles.push({ x: o.x + 17 + f.dir * (8 + Math.random() * 30), y: o.sy - 2, vx: (Math.random() - 0.5) * 50, vy: -10 - Math.random() * 35, l: 0.8, c: i % 3 ? '#cdb88c' : P.leafL });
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
    if (o.gst != null && o.gst !== stage && Math.abs(bx - G.VW / 2) < G.VW) sparkle(o.x + 17, o.sy - 10 - stage * 4, [P.leafL, P.leafLL || P.leafL, P.white], 12);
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
    const px = pen(X, Y);
    const fl = BEDFL[b.v || 0];
    lx.drawImage(CV.spr.bedBox, X, Y);
    for (let i = 0; i < 5; i++) {
      const fx = 3 + i * 3 + (i % 2), fy = 2 + (i % 2) * 2, base = fy + 5;
      const L = Math.max(2, Math.round(4 * Math.min(1, lv / 0.66 + 0.15))), top = Math.min(base - L + 1, 6);
      const sw = Math.round(Math.sin(G.time * 1.7 + o.x * 0.1 + i) * 0.6);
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
    const sw = o.crop >= 2 ? Math.round(Math.sin(G.time * 1.5 + o.x * 0.13) * 0.7) : 0;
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
    const bob = v.moving ? Math.floor(v.anim) % 2 : v.act === 'dump' ? Math.floor(G.time * 10) % 2 : 0;
    lx.drawImage(img, Math.round(v.x + ox - 13 - cam.x), Math.round(v.y + oy - 18 - bob - cam.y));
  }
  /* ---------- зонт в дождь: у каждого своего цвета, держат в левой (поднятой) руке ---------- */
  const rainHere = () => CV.life.rain() && !G.cave && !G.home && (!G.area || G.area.id === 'city');
  function umbrella(o) {
    if (!rainHere()) return;
    let h = 0; for (const ch of String(o.id || 'me')) h = (h * 31 + ch.charCodeAt(0)) % 997;
    const C = [['#e05a5a', '#a83a3a'], ['#4a7fd0', '#355fa8'], ['#f2c94c', '#c99a1a'], ['#2fa89a', '#1f7f74'], ['#c0478a', '#8f2f66'], ['#7a5ad6', '#5a3fb0']][h % 6];
    // ручка выходит из кулака левой руки (поза с зонтом в спрайте): анфас — справа от головы, со спины и в профиль влево — слева
    const d = o.dir == null ? 0 : o.dir, right = d === 0 || d === 2;
    const hx = right ? 7 : -8, fy = d === 1 || d === 2 ? -12 : -15;      // столбец ручки и верх кулака
    const X = Math.round(o.x - cam.x) + (right ? 3 : -2), Y = Math.round(o.y - cam.y); // купол сдвинут к руке
    const px = pen(X, Y);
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
    const px = pen(X, Y);
    const end = Math.round(v.flower.y - 9 - v.y); // до головок цветов
    for (let i = 0; i < 4; i++) { const t = (G.time * 1.8 + i / 4) % 1; px(15 + (i % 2), Math.round(-10 + t * (end + 10)), 1, 2, P.waterL); }
    if (Math.floor(G.time * 6) % 2) { px(12, end, 1, 1, P.waterL); px(18, end - 1, 1, 1, P.waterL); px(15, end + 1, 1, 1, '#ffffff'); } // брызги на лепестках
  }
  function drawVillager(v) {
    if (v.cart) drawCart(v, false);
    drawChar(CV.chars[v.id], v.x, v.y, v.dir, v.moving, v.anim, 0, rainHere());
    umbrella(v);
    if (v.cart) drawCart(v, true);
    if (v.moving || v.faceT > 0) return; // разговаривает с тобой — инструмент опущен
    const X = Math.round(v.x - cam.x), Y = Math.round(v.y - cam.y);
    const px = pen(X, Y);
    const sgn = v.dir === 1 ? -1 : 1; // смотрит влево — инструмент слева
    if (v.act === 'fish') {
      for (let i = 0; i < 12; i++) px(sgn * (5 + i), -12 - Math.round(i * 0.9), 1, 1, i < 4 ? P.woodD : P.wood);
      const tipX = sgn * 16, tipY = -23, dip = v.catch > 0 ? 2 : Math.round(Math.sin(G.time * 2.4) * 0.8);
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
        const fl = Math.floor(G.time * 10) % 2;
        px(fx - 3, fy - 2, 7, 4, P.ol); px(fx - 2, fy - 1, 4, 2, '#c8d4e0'); px(fx - 2, fy - 1, 4, 1, P.white);
        px(fx + (sgn > 0 ? -3 : 2), fy - 1 - fl, 1, 2, '#a9b8c8');
      }
    } else if (v.act === 'chop') {
      const ph = (G.time * 1.6 + v.x * 0.01) % 1, up = ph < 0.55;
      if (up) { px(sgn * 4, -26, 1, 12, P.woodD); px(sgn * 4 - (sgn > 0 ? 0 : 3), -28, 4, 4, P.stoneD); px(sgn * 4 - (sgn > 0 ? 0 : 3), -28, 4, 1, P.stoneL); }
      else { for (let i = 0; i < 10; i++) px(sgn * (6 + i), -14 + Math.round(i * 0.3), 1, 1, P.woodD); px(sgn * 15 - (sgn > 0 ? 0 : 3), -15, 4, 5, P.stoneD); px(sgn * 15 - (sgn > 0 ? 0 : 3), -15, 4, 1, P.stoneL); }
      if (!up && ph < 0.62 && !v.chip) { v.chip = 1; if (v.tree) v.tree.hitAt = nowS(); for (let i = 0; i < 4; i++) G.particles.push({ x: v.x + sgn * 16, y: v.y - 10, vx: sgn * (10 + Math.random() * 30), vy: -20 - Math.random() * 30, l: 0.5, c: i % 2 ? P.woodL : '#e8c07a' }); }
      if (up) v.chip = 0;
    } else if (v.act === 'pick') {
      // кирка: замах вверх — удар по скале, летят искры и крошка
      const ph = (G.time * 1.4 + v.x * 0.01) % 1, up = ph < 0.55, o = sgn > 0 ? 0 : 1;
      if (up) { px(sgn * 4, -27, 1, 13, P.woodD); px(sgn * 4 - 3, -28, 7, 2, '#8a8f99'); px(sgn * 4 - 3, -28, 7, 1, '#c4c9d2'); px(sgn * 4 - 4 + o * 8, -27, 1, 1, '#8a8f99'); }
      else { for (let i = 0; i < 10; i++) px(sgn * (6 + i), -15 + Math.round(i * 0.3), 1, 1, P.woodD); px(sgn * 15 - o, -19, 2, 8, '#8a8f99'); px(sgn * 15 - o, -19, 1, 8, '#c4c9d2'); }
      if (!up && ph < 0.62 && !v.chip) {
        v.chip = 1;
        for (let i = 0; i < 6; i++) G.particles.push({ x: v.x + sgn * 17, y: v.y - 14, vx: -sgn * (10 + Math.random() * 40), vy: -15 - Math.random() * 35, l: 0.45, c: i < 3 ? (i % 2 ? P.yellowL : '#ffffff') : (i % 2 ? '#837769' : '#5e554d') });
        if (Math.abs(v.x - pl.x) < 140 && Math.abs(v.y - pl.y) < 100 && Math.random() < 0.5) CV.sfx('rock');
      }
      if (up) v.chip = 0;
    } else if (v.act === 'water' && v.flower) { // лейка — только у клумбы, на дорогу не льём
      px(6, -13, 6, 5, P.teal); px(6, -13, 6, 1, P.tealL); px(12, -12, 3, 1, P.tealD); px(14, -11, 1, 1, P.tealD);
    } else if (v.act === 'bake') {
      // поднос с горячими баурсаками и пар
      const bob = Math.floor(G.time * 2) % 2;
      px(-7, -13 + bob, 14, 4, P.ol); px(-6, -12 + bob, 12, 2, P.wood); px(-6, -12 + bob, 12, 1, P.woodL);
      for (let i = 0; i < 3; i++) { px(-6 + i * 4, -15 + bob, 4, 3, P.ol); px(-5 + i * 4, -14 + bob, 2, 2, '#e0a040'); px(-5 + i * 4, -14 + bob, 1, 1, '#f6d08a'); }
      for (let i = 0; i < 3; i++) {
        const t = (G.time * 0.7 + i / 3) % 1;
        lx.globalAlpha = 0.8 * (1 - t);
        px(-4 + i * 4 + Math.round(Math.sin(t * 6 + i) * 1.5), -17 - Math.round(t * 12), 1, 2, '#ffffff');
      }
      lx.globalAlpha = 1;
    } else if (v.act === 'post' && v.dir === 3) {
      px(-2, -22, 5, 4, P.white); px(-2, -22, 5, 1, P.stoneD);
    }
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    sparkle, courseMark, drawTree, drawBed, drawCrop, drawOre, rainHere, umbrella, waterStream, drawVillager,
  });
};
