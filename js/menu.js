/* CapEdu Valley — главное меню: живая сцена с двумя домиками.
   Персонаж гуляет и заходит в дома, солнце и луну можно перетащить, ночью в окнах горит свет.
   game.js передаёт сюда G — общий холст, камеру и текущие размеры экрана и время. */
CV.menuScene = function (G) {
  const P = CV.P, ui = CV.ui, $ = ui.$, md = CV.art.md;
  const { lx, gx, glowC, cv, occlude, glowStart } = G;
  let grassPat = null;
  const shadeC = new Map(); // тёмные силуэты домов и деревьев для ночи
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
    const pxs = 22 / Math.max(1, G.VW);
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
      if (mp.t < 0.9 && mp.t > 0.5) mp.dir = Math.sin(G.time * 3) > 0 ? 1 : 2; // осматривается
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
  function skyHit(x, y) { return Math.hypot(x - G.VW * sk.x, y - G.VH * sk.y) < 34; }
  /* Солнце часто проходит за кнопками меню. Если палец лёг на кнопку поверх солнца и повёл в сторону,
     хватаем солнце, а нажатие кнопки отменяем. Короткое нажатие без движения — обычный клик по кнопке. */
  let skyPend = null, eatClick = false;
  document.addEventListener('pointerdown', e => {
    skyPend = null;
    if (G.mode !== 'menu' || ui.top() || e.target === cv) return;
    if (skyHit(e.clientX * CV.dpr / G.S, e.clientY * CV.dpr / G.S)) skyPend = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }, true);
  document.addEventListener('pointermove', e => {
    if (!skyPend || e.pointerId !== skyPend.id || sk.drag) return;
    if (Math.hypot(e.clientX - skyPend.x, e.clientY - skyPend.y) > 8) {
      sk.drag = true; eatClick = true; cv.style.cursor = 'grabbing';
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
      sk.x = Math.max(0.03, Math.min(0.97, e.clientX * CV.dpr / G.S / G.VW)); sk.y = Math.max(0.03, Math.min(0.97, e.clientY * CV.dpr / G.S / G.VH));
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
    if (G.mode !== 'menu') { if (cv.style.cursor) cv.style.cursor = ''; return; }
    if (skyPend && !sk.drag) return;
    const x = e.clientX * CV.dpr / G.S, y = e.clientY * CV.dpr / G.S;
    if (sk.drag) { sk.x = Math.max(0.03, Math.min(0.97, x / G.VW)); sk.y = Math.max(0.03, Math.min(0.97, y / G.VH)); }
    else cv.style.cursor = skyHit(x, y) ? 'grab' : '';
  });
  function dropSky() {
    if (!sk.drag) return;
    sk.drag = false; cv.style.cursor = '';
    if (sk.y * G.VH > G.VH * 0.66 - 6) { // опустили за горизонт — сменить день и ночь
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
    if (G.mode !== 'menu' || ui.top()) return;
    const x = e.clientX * CV.dpr / G.S, y = e.clientY * CV.dpr / G.S;
    if (skyHit(x, y)) { sk.drag = true; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; return; }
    const py = Math.round(G.VH * 0.84), feet = py + 12 + Math.round(mp.yo);
    const px = G.VW * mp.f;
    if (mp.st !== 'inside' && Math.abs(x - px) < 14 && y > feet - 30 && y < feet + 6) {
      const now = performance.now();
      taps = taps.filter(t => now - t < 900); taps.push(now);
      if (taps.length >= 3) { taps = []; mp.wave = 0; mp.dizzy = 2; G.shakeT = 0.3; CV.sfx('bad'); try { if (navigator.vibrate) navigator.vibrate(80); } catch (err) { /* нет вибрации */ } }
      else if (mp.dizzy <= 0) startWave();
      return;
    }
    if (mp.st === 'inside') {
      const hx = G.VW * DOORS[mp.house];
      if (Math.abs(x - hx) < 50 && y > py - 90 && y < py + 4) { mp.asleep = false; mp.t = 0; mp.waveAfter = true; }
    }
  });
  function renderMenu() {
    lx.imageSmoothingEnabled = false;
    const gy = Math.round(G.VH * 0.66);
    // небо: день, закат или ночь — зависит от того, где солнце (или луна)
    const bx = Math.round(G.VW * sk.x), by = Math.round(G.VH * sk.y);
    const day = clamp01((sk.b - 0.08) / 0.92);
    const ss = sk.ss;
    SKY_DAY.forEach((c, i) => {
      lx.fillStyle = rgb(lerpC(lerpC(hex(SKY_NIGHT[i]), hex(c), day), hex(SKY_SET[i]), ss));
      lx.fillRect(0, Math.floor(gy * i / SKY_DAY.length), G.VW, Math.ceil(gy / SKY_DAY.length) + 1);
    });
    // звёзды
    const sa = clamp01((0.45 - sk.b) / 0.35);
    if (sa > 0) for (let i = 0; i < 46; i++) {
      const x = Math.round(md(i * 0.6180339 * 977, 1) * G.VW), y = Math.round(md(i * 0.4142135 * 613, 1) * gy * 0.86);
      const tw = sa * (0.5 + 0.5 * Math.sin(G.time * 2.2 + i * 1.7));
      lx.fillStyle = `rgba(255,250,220,${tw})`; lx.fillRect(x, y, 1, 1);
      if (i % 7 === 0) { lx.fillStyle = `rgba(255,250,220,${tw * 0.5})`; lx.fillRect(x - 1, y, 3, 1); lx.fillRect(x, y - 1, 1, 3); }
    }
    // солнце или луна (за холмами, если опустить ниже горизонта)
    if (sk.night) drawMoon(bx, by); else drawSun(bx, by, ss);
    // облака
    lx.globalAlpha = 0.25 + 0.75 * day;
    for (let i = 0; i < 5; i++) {
      const w = 34 + (i * 13) % 20, cx = ((i * 97 + G.time * (4 + i)) % (G.VW + 80)) - 40, cy = 18 + (i * 37) % Math.max(20, Math.round(gy * 0.45));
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
    lx.fillStyle = grassPat; lx.fillRect(0, gy, G.VW, G.VH - gy);
    // тропа
    const py = Math.round(G.VH * 0.84);
    lx.fillStyle = P.path; lx.fillRect(0, py, G.VW, 18);
    lx.fillStyle = P.pathD; lx.fillRect(0, py, G.VW, 1); lx.fillRect(0, py + 17, G.VW, 1);
    for (let x = 0; x < G.VW; x += 7) { lx.fillStyle = (x * 13) % 3 ? P.pathL : P.pathD; lx.fillRect(x + (x % 5), py + 3 + (x * 7) % 12, 1, 1); }
    // дома и деревья
    const items = [
      { img: CV.spr.cottage, x: Math.round(G.VW * 0.17 - 48), y: py - 88 },
      { img: CV.spr.menuLib, x: Math.round(G.VW * 0.83 - 48), y: py - 88 },
      { img: CV.spr.trees[0], x: Math.round(G.VW * 0.32 - 17), y: py - 40, sh: 1 },
      { img: CV.spr.trees[1], x: Math.round(G.VW * 0.62 - 17), y: py - 38, sh: 1 },
      { img: CV.spr.trees[2], x: Math.round(G.VW * 0.96 - 17), y: py - 44, sh: 1 },
      { img: CV.spr.bushes[0], x: Math.round(G.VW * 0.03), y: py - 14 },
      { img: CV.spr.bushes[1], x: Math.round(G.VW * 0.7), y: py - 13 },
    ];
    // свет в окнах и дверях — в отдельном слое, чтобы его не затемняла ночь и закрывали деревья
    G.glowOn = true;
    glowStart();
    const nightLight = clamp01((0.62 - sk.b) / 0.3);
    // ночь затемняет землю ниже горизонта; то, что поднимается выше (крыши, кроны), затемняем отдельно — по силуэту
    const shade = it => {
      if (na <= 0.01 || it.y >= gy) return;
      let c = shadeC.get(it.img);
      if (!c) { c = CV.gfx.mk(it.img.width, it.img.height); shadeC.set(it.img, c); }
      const [sc, sx] = c, col = rgb(duskC);
      if (sc.col !== col) {
        sc.col = col; sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, sc.width, sc.height); sx.drawImage(it.img, 0, 0);
        sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = col; sx.fillRect(0, 0, sc.width, sc.height);
      }
      lx.save(); lx.beginPath(); lx.rect(0, 0, G.VW, gy); lx.clip(); lx.globalAlpha = na; lx.drawImage(sc, it.x, it.y); lx.restore();
    };
    for (const it of items.slice(0, 2)) { lx.drawImage(it.img, it.x, it.y); shade(it); }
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
    for (const it of items.slice(2)) { if (it.sh) shadowAt(it.x + 17, it.y + 38, 12); lx.drawImage(it.img, it.x, it.y); shade(it); occlude(it.img, it.x, it.y); }
    // персонаж
    if (mp.st !== 'inside') {
      const px = Math.round(G.VW * mp.f), feet = py + 12 + Math.round(mp.yo);
      const walking = mp.wave <= 0 && mp.dizzy <= 0 && (mp.st === 'walk' || mp.st === 'up' || mp.st === 'down');
      const ch = CV.clothes.frames(); // в той одежде, что выбрана в шкафу
      let fr, wob = 0;
      if (mp.dizzy > 0) {
        const spin = mp.dizzy > 1.1;
        fr = ch[spin ? [0, 2, 3, 1][Math.floor(G.time * 12) % 4] : 0][0];
        if (!spin) wob = Math.round(Math.sin(G.time * 14));
      } else fr = mp.wave > 0 ? ch.wave[Math.floor(G.time * 6) % 2] : ch[mp.dir][walking ? [1, 0, 2, 0][Math.floor(G.time * 7) % 4] : 0];
      shadowAt(px, feet, 6);
      lx.drawImage(fr, px - 9 + wob, feet - 25);
      occlude(fr, px - 9 + wob, feet - 25);
      if (mp.dizzy > 0) dizzyStars(px, feet - 28);
    }
    // забор
    const fy = py + 20;
    for (let x = 0; x < G.VW; x += 16) lx.drawImage(CV.spr.fenceH, x, fy);
    lx.fillStyle = '#5aa63d'; lx.fillRect(0, fy + 18, G.VW, G.VH - fy - 18);
    // сумерки и ночь на земле
    if (na > 0.01) { lx.fillStyle = `rgba(${duskC.map(Math.round).join(',')},${na})`; lx.fillRect(0, gy, G.VW, G.VH - gy); }
    lx.drawImage(glowC, 0, 0);
    G.glowOn = false;
    if (mp.st === 'inside' && mp.asleep && mp.dim[mp.house] > 0.3) {
      const h = items[mp.house];
      for (let k = 0; k < 3; k++) {
        const ph = (G.time * 0.4 + k / 3) % 1, n = 3 + Math.round(ph * 3);
        const zx = Math.round(h.x + 70 + ph * 16 + Math.sin(G.time * 2 + k * 2) * 2), zy = Math.round(h.y + 30 - ph * 30);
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
      const a = G.time * 6 + k * 2.094, x = Math.round(cx + Math.cos(a) * 8), y = Math.round(cy + Math.sin(a) * 2.5);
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
    for (let x = 0; x < G.VW; x++) {
      const y = Math.round(base - amp - Math.sin(x * f + ph) * amp - Math.sin(x * f * 2.7 + ph * 3) * amp * 0.4);
      lx.fillRect(x, y, 1, G.VH);
    }
  }

  return { mp, sk, updateMenu, renderMenu, dizzyStars, shadowAt, rgb };
};
