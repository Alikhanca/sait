/* CapEdu Valley — дом изнутри, погода, огни, ёлка с подарками и подписи над предметами.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.homeView = function (G) {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P;
  const {
    cam, lx, gx, follow, byDepth, drawPet, drawPlayer, drawParticles, ctx, hsh, LEAVES, md, questMark, occlude, glowRect, pen, cv, NPCS, pl,
  } = G;

  /* ---------- твой дом изнутри ---------- */
  function iceGlint(tx, ty) {
    const ph = Math.sin(G.time * 1.3 + tx * 2.1 + ty * 3.7);
    if (ph < 0.93) return;
    const x = tx * T + 4 + (tx * 7 + ty * 3) % 8 - cam.x, y = ty * T + 5 + (tx + ty * 5) % 6 - cam.y;
    lx.fillStyle = '#ffffff'; lx.fillRect(x, y, 1, 1); if (ph > 0.97) { lx.fillRect(x - 1, y, 3, 1); lx.fillRect(x, y - 1, 1, 3); }
  }
  // каток вечером освещён прожекторами: холодный белый свет на весь лёд
  function floodlight(r) {
    const fx = r.x + r.w / 2 - cam.x, fy = r.y + r.h / 2 - cam.y;
    if (fx < -r.w || fx > G.VW + r.w || fy < -r.h || fy > G.VH + r.h) return;
    gx.save(); gx.globalCompositeOperation = 'source-over';
    gx.setTransform(1, 0, 0, r.h / r.w, fx, fy);
    const g = gx.createRadialGradient(0, 0, 10, 0, 0, r.w * 0.62);
    g.addColorStop(0, 'rgba(225,240,255,.5)'); g.addColorStop(0.7, 'rgba(225,240,255,.32)'); g.addColorStop(1, 'rgba(225,240,255,0)');
    gx.fillStyle = g; gx.fillRect(-r.w, -r.w, r.w * 2, r.w * 2);
    gx.restore();
  }
  // тёплые круги света под фонарями: рисуются в слой свечения до объектов, поэтому всё, что стоит перед фонарём, закрывает свет
  function lampPools(objs) {
    gx.save(); gx.globalCompositeOperation = 'source-over';
    for (const o of objs) {
      if (o.kind !== 'lamp') continue;
      const fx = o.x + 5 - cam.x, fy = o.sy + 1 - cam.y;
      if (fx < -60 || fx > G.VW + 60 || fy < -40 || fy > G.VH + 40) continue;
      gx.setTransform(1, 0, 0, 0.5, fx, fy);
      const g = gx.createRadialGradient(0, 0, 3, 0, 0, 44);
      g.addColorStop(0, 'rgba(255,214,120,.7)'); g.addColorStop(0.55, 'rgba(255,200,100,.28)'); g.addColorStop(1, 'rgba(255,200,100,0)');
      gx.fillStyle = g; gx.fillRect(-44, -44, 88, 88);
    }
    gx.restore();
  }
  function renderHome() {
    const s = CV.state, R = CV.homeRoom, m = s.minutes / 60;
    G.glowOn = false;
    follow(R.w, R.h);
    lx.fillStyle = '#1a120c'; lx.fillRect(0, 0, G.VW, G.VH);
    lx.drawImage(R.img, -cam.x, -cam.y);
    // за окном — небо по времени суток
    const sky = m < 7.5 ? '#f6a76a' : m < 16.5 ? '#92d4f5' : m < 18.5 ? '#f6a76a' : m < 19.5 ? '#6f6fb8' : '#18224c';
    for (const [wx, wy, ww, wh] of [[52, 8, 12, 9], [66, 8, 12, 9], [52, 19, 12, 9], [66, 19, 12, 9]]) {
      lx.fillStyle = sky; lx.fillRect(wx - cam.x, wy - cam.y, ww, wh);
      if (m >= 19.5 && !CV.life.rain()) { lx.fillStyle = '#fff'; lx.fillRect(wx + 3 - cam.x, wy + 2 - cam.y, 1, 1); lx.fillRect(wx + 8 - cam.x, wy + 5 - cam.y, 1, 1); }
      else if (m < 16.5 && m >= 7.5) { lx.fillStyle = '#c9ecff'; lx.fillRect(wx + 1 - cam.x, wy + 1 - cam.y, 3, 1); }
      if (CV.life.rain()) { // за окном дождь: капли бегут по стеклу, в грозу стекло вспыхивает
        if (CV.life.storm() && (G.time % 9) < 0.12) { lx.fillStyle = 'rgba(235,240,255,.8)'; lx.fillRect(wx - cam.x, wy - cam.y, ww, wh); }
        lx.fillStyle = m >= 19.5 || m < 7.5 ? 'rgba(170,190,230,.8)' : 'rgba(90,120,170,.7)';
        for (let i = 0; i < 4; i++) {
          const dx = (i * 5 + wx) % (ww - 1), dy = Math.floor((G.time * 14 + i * 3.7 + wx * 0.3) % (wh + 2)) - 2;
          if (dy >= 0 && dy < wh - 1) lx.fillRect(wx + dx - cam.x, wy + dy - cam.y, 1, 2);
        }
      }
    }
    // кубки на полке — по числу значков
    const n = CV.ACH.filter(a => (s.ach || {})[a.id]).length;
    for (let i = 0; i < Math.min(16, n); i++) {
      const cx = 132 + (i % 8) * 4 - cam.x, cy = (i < 8 ? 11 : 25) - cam.y;
      lx.fillStyle = P.yellow; lx.fillRect(cx, cy, 3, 3); lx.fillStyle = P.yellowD; lx.fillRect(cx + 1, cy + 3, 1, 2); lx.fillRect(cx, cy + 5, 3, 1);
      lx.fillStyle = P.yellowL; lx.fillRect(cx, cy, 1, 1);
    }
    const F = CV.furniture, ft = performance.now() / 1000;
    F.drawWall(lx, cam, ft);
    CV.todo.draw(lx, cam);
    for (const o of byDepth(F.floorItems())) {
      if (o.f) F.drawFloor(lx, cam, ft, o.f);
      else if (o.pet) drawPet();
      else drawPlayer();
    }
    drawParticles();
    if (m > 19) { lx.fillStyle = 'rgba(30,25,80,.22)'; lx.fillRect(0, 0, G.VW, G.VH); }
    if (m >= 17.5 && F.has('lamp')) { // тёплый круг от торшера
      const g = lx.createRadialGradient(46 - cam.x, 92 - cam.y, 2, 46 - cam.x, 100 - cam.y, 34);
      g.addColorStop(0, 'rgba(255,214,120,.38)'); g.addColorStop(1, 'rgba(255,214,120,0)');
      lx.fillStyle = g; lx.fillRect(10 - cam.x, 60 - cam.y, 72, 60);
    }
  }
  // реплика жителя — облачко над головой
  function bubble(text, x, y, fs, alpha) {
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    const words = text.split(' '), lines = [];
    let cur = '';
    for (const w of words) { if ((cur + ' ' + w).trim().length > 18 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
    if (cur) lines.push(cur);
    const lw = Math.max(...lines.map(l => ctx.measureText(l).width)), lh = fs * 1.45, pad = fs * 0.7;
    const w = lw + pad * 2, h = lines.length * lh + pad * 1.2, b = Math.max(2, Math.round(fs / 4));
    const X = Math.round(x - w / 2), Y = Math.round(y - h - fs * 0.8);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#2b1a10';
    ctx.fillRect(X - b, Y - b, w + b * 2, h + b * 2);
    ctx.fillRect(Math.round(x - fs * 0.6) - b, Y + h, Math.round(fs * 1.2) + b * 2, Math.round(fs * 0.5) + b);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(X, Y, w, h);
    ctx.fillRect(Math.round(x - fs * 0.6), Y + h - 1, Math.round(fs * 1.2), Math.round(fs * 0.5));
    ctx.fillStyle = '#2b1a10'; ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, X + pad, Y + pad * 0.6 + lh * (i + 0.5) + 1));
    ctx.globalAlpha = 1;
  }
  // весной с сосулек капает: капля набухает на кончике и падает к земле
  function roofDrips(rv, o) {
    if (!rv || !rv.spring) return;
    const fall = o.sy - o.y - 2;
    for (let i = 0; i < rv.tips.length; i += 2) {
      const tp = rv.tips[i], ph = (G.time * 0.55 + tp.h * 7 + o.x * 0.013) % 1.4;
      const X = Math.round(o.x + tp.x - cam.x);
      if (ph < 0.35) { lx.fillStyle = 'rgba(140,196,236,.9)'; lx.fillRect(X, Math.round(o.y + tp.y - cam.y), 1, 1); continue; }
      if (ph > 1) continue;
      const Y = o.y + tp.y + ((ph - 0.35) / 0.65) ** 2 * (fall - tp.y);
      lx.fillStyle = '#8cc4ec'; lx.fillRect(X, Math.round(Y - cam.y), 1, 2);
    }
  }
  // осенью с деревьев слетают листья: кружатся и падают у ствола
  function leafFall(o) {
    for (let i = 0; i < 3; i++) {
      const h = hsh(Math.round(o.x), Math.round(o.y) + i, 70), ph = (G.time * (0.14 + h * 0.07) + h * 5 + i * 0.33) % 1;
      const sx = o.x + 1 + hsh(Math.round(o.x), i, 71) * 32, sy = o.y + 16 + h * 12; // слетают с краёв кроны
      const X = sx + Math.sin(G.time * 2 + h * 9 + i) * 5 * Math.min(1, ph * 3) + (sx < o.x + 17 ? -1 : 1) * ph * 8, Y = sy + ph * (o.sy - sy + 4);
      const col = LEAVES[Math.floor(h * LEAVES.length)], flip = Math.floor(G.time * 3 + h * 8) % 2;
      lx.globalAlpha = ph > 0.85 ? (1 - ph) / 0.15 : 1;
      const x0 = Math.round(X - cam.x), y0 = Math.round(Y - cam.y);
      lx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; lx.fillRect(x0, y0, 2, 2);
      lx.fillStyle = `rgb(${col[0] * 0.7 | 0},${col[1] * 0.65 | 0},${col[2] * 0.6 | 0})`; lx.fillRect(x0 + (flip ? 1 : 0), y0 + 1, 1, 1);
      lx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`; lx.fillRect(x0 + (flip ? -1 : 2), y0 - 1 + flip, 1, 1);
    }
    lx.globalAlpha = 1;
  }
  // пляж у моря — песок, а не дорога: на нём ни снега, ни луж
  function beachTile(tx, ty) {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = tx + dx, y = ty + dy; if (x >= 0 && y >= 0 && x < CV.MW && y < CV.MH && W.sea[y * CV.MW + x]) return true; }
    return false;
  }
  // дождь: по лужам расходятся круги
  function puddleRipples(rd) {
    if (!rd || !rd.puddles.length || !CV.life.rain()) return;
    for (const p of rd.puddles) {
      if (p.x - cam.x < -10 || p.x - cam.x > G.VW + 10 || p.y - cam.y < -10 || p.y - cam.y > G.VH + 10) continue;
      for (let j = 0; j < 2; j++) {
        const ph = (G.time * 0.8 + p.h * 17 + j * 0.5) % 1, r = 0.8 + ph * (p.rx - 0.8);
        lx.fillStyle = `rgba(230,244,255,${((1 - ph) * 0.75).toFixed(2)})`;
        for (let a = 0; a < 8; a++) lx.fillRect(Math.round(p.x + Math.cos(a * 0.785) * r - cam.x), Math.round(p.y + Math.sin(a * 0.785) * r * p.ry / p.rx - cam.y), 1, 1);
      }
    }
  }
  function weather(se) {
    if (se === 'summer') return;
    const n = se === 'winter' ? 80 : se === 'autumn' ? 22 : 16;
    const cols = se === 'winter' ? ['#ffffff', '#e4f0ff'] : se === 'autumn' ? ['#e9733a', '#c35824', '#f2b632'] : ['#f7a8c4', '#fbd3e2'];
    for (let i = 0; i < n; i++) {
      const h1 = md(i * 0.6180339 * 7.31, 1), h2 = md(i * 0.4142135 * 5.17, 1);
      const fall = se === 'winter' ? 12 + h2 * 10 : 16 + h1 * 10;
      const drift = se === 'winter' ? 3 : 14;
      const x = md(h2 * (G.VW + 40) + G.time * drift + Math.sin(G.time * 1.3 + i) * 5 - cam.x * 0.9, G.VW + 40) - 20;
      const y = md(h1 * (G.VH + 20) + G.time * fall - cam.y * 0.9, G.VH + 20) - 10;
      lx.fillStyle = cols[i % cols.length];
      if (se === 'winter') lx.fillRect(Math.round(x), Math.round(y), i % 5 ? 1 : 2, i % 5 ? 1 : 2);
      else lx.fillRect(Math.round(x), Math.round(y), 2, 1 + (Math.floor(G.time * 3 + i) % 2));
    }
  }
  function fireflies(a) {
    for (let i = 0; i < 26; i++) {
      const h1 = md(i * 0.6180339 * 3.7, 1), h2 = md(i * 0.4142135 * 9.3, 1);
      const x = md(h2 * 2000 + Math.sin(G.time * 0.7 + i) * 14 - cam.x, G.VW + 20) - 10;
      const y = md(h1 * 1400 + Math.cos(G.time * 0.9 + i * 2) * 10 - cam.y, G.VH + 20) - 10;
      const g = (Math.sin(G.time * 2.3 + i * 1.7) + 1) / 2 * a;
      if (g < 0.15) continue;
      lx.fillStyle = `rgba(230,255,120,${g})`; lx.fillRect(Math.round(x), Math.round(y), 1, 1);
      lx.fillStyle = `rgba(230,255,120,${g * 0.3})`; lx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    }
  }
  function drawMineLights(o) {
    if (CV.life.alert() && Math.floor(G.time * 4) % 2) { // ночной алерт: мигает красная лампа
      const x = Math.round(o.x + 48 - cam.x), y = Math.round(o.y + 2 - cam.y);
      lx.fillStyle = P.ol; lx.fillRect(x - 3, y - 3, 6, 6); lx.fillStyle = '#ff3b3b'; lx.fillRect(x - 2, y - 2, 4, 4);
      if (G.glowOn) { gx.fillStyle = '#ff3b3b'; gx.fillRect(x - 6, y - 6, 12, 12); }
    }
    const cols = ['#4ef07a', '#ff5a5a', '#5ac8ff', '#ffd84a'];
    for (let i = 0; i < 9; i++) {
      const on = Math.sin(G.time * (2 + i % 3) + i * 1.9) > 0;
      if (!on) continue;
      lx.fillStyle = cols[i % 4];
      lx.fillRect(Math.round(o.x + 41 + (i * 5) % 14 - cam.x), Math.round(o.y + 61 + Math.floor(i / 3) * 6 - cam.y), 1, 1);
    }
  }
  function drawTerminal(o, s) {
    const x = Math.round(o.x - cam.x), y = Math.round(o.y - cam.y);
    if (Math.floor(G.time * 2) % 2) { lx.fillStyle = '#7dff9a'; lx.fillRect(x + 6 + (s.codeLevel ? 5 : 0), y + 9, 2, 1); }
    if (s.talked.madina && !s.codeLevel) {
      questMark(x + 9, Math.round(y - 12 + Math.sin(G.time * 5) * 1.5));
    }
  }
  // зимняя ёлка на месте фонтана: гирлянда из мигающих огоньков и звезда; ночью они светятся в слое свечения
  const YOLKA_L = (function () {
    const L = [];
    for (let i = 0; i < 5; i++) { // огоньки по диагонали каждого яруса
      const top = 4 + i * 10, n = 3 + i;
      for (let k = 0; k < n; k++) {
        const r = 5 + Math.round(k / Math.max(1, n - 1) * 9), hw = 3 + i * 4 + (8 + i * 0.5) * r / 16;
        L.push([Math.round(29 - hw * 0.85 + (k / Math.max(1, n - 1)) * hw * 1.7), top + r]);
      }
    }
    return L;
  })();
  function drawYolka(o) {
    const img = CV.spr.yolka, X = Math.round(o.x - cam.x), Y = Math.round(o.y - 32 - cam.y);
    lx.drawImage(img, X, Y);
    if (G.glowOn) occlude(img, X, Y);
    const C = ['#ff5a5a', '#f2c94c', '#5ac8ff', '#ff8fb1', '#7dff9a'], tick = Math.floor(G.time * 2.5);
    YOLKA_L.forEach(([lx0, ly0], i) => {
      const c = C[(i + tick) % 5];
      lx.fillStyle = c; lx.fillRect(X + lx0, Y + ly0, 2, 2);
      if (G.glowOn) glowRect(c, X + lx0 + cam.x, Y + ly0 + cam.y, 2, 2);
    });
    // звезда на макушке
    const star = (g, c, c2) => { if (g === lx) { g.fillStyle = P.ol; g.fillRect(X + 26, Y - 3, 7, 7); } g.fillStyle = c; g.fillRect(X + 27, Y - 2, 5, 5); g.fillRect(X + 29, Y - 5, 1, 2); g.fillRect(X + 24, Y, 2, 1); g.fillRect(X + 33, Y, 2, 1); g.fillStyle = c2; g.fillRect(X + 28, Y - 1, 2, 2); };
    star(lx, P.yellow, P.yellowL);
    giftBoxes(X, Y, [[12, 62], [38, 62], [21, 66], [31, 66]], 'winter'); // подарки на снегу под ёлкой
    if (G.glowOn) { gx.globalCompositeOperation = 'source-over'; star(gx, P.yellow, P.yellowL); }
  }
  // подарки за сезонные задания: сколько ждёт — столько коробок; spots — места относительно картинки (X, Y)
  const GIFT_C = {
    winter: [['#e05a5a', P.yellow], ['#5ac8ff', P.white], ['#4caf50', '#e05a5a'], ['#f2c94c', '#9b5de5']],
    spring: [['#ff8fb1', P.white], ['#7dd87a', '#f2c94c'], ['#c8b6ff', P.white], ['#f9cfe0', '#4caf50']],
    summer: [['#f2c94c', '#e05a5a'], ['#5ac8ff', '#f2c94c'], ['#ff8a3a', P.white], ['#4ef07a', '#5ac8ff']],
    autumn: [['#d9622b', '#f2c94c'], ['#a8432a', P.white], ['#e0a030', '#7a3b1e'], ['#8a5a2b', '#e05a5a']],
  };
  function giftBoxes(X, Y, spots, se) {
    const px = pen(X, Y), n = CV.seasonTasks.ready(G.area ? G.area.id : 'valley');
    spots.slice(0, n).forEach(([gx0, gy0], i) => {
      const [c, rib] = GIFT_C[se][i], hop = Math.floor(G.time * 2 + i) % 6 === 0 ? 1 : 0; // коробка иногда подпрыгивает, зовёт открыть
      px(gx0 - 1, gy0 - 1 - hop, 9, 8, P.ol); px(gx0, gy0 - hop, 7, 6, c); px(gx0 + 3, gy0 - hop, 1, 6, rib); px(gx0, gy0 + 2 - hop, 7, 1, rib);
      px(gx0 + 2, gy0 - 2 - hop, 1, 1, rib); px(gx0 + 4, gy0 - 2 - hop, 1, 1, rib);
    });
  }
  // весной, летом и осенью подарки стоят у чаши фонтана
  function fountainGifts(o, se) { if (se !== 'winter') giftBoxes(Math.round(o.x - cam.x), Math.round(o.y - cam.y), [[5, 45], [46, 45], [15, 49], [36, 49]], se); }
  function drawSpray(o) {
    const cx = o.x + 29 - cam.x, cy = o.y + 19 - cam.y;
    lx.fillStyle = P.waterL;
    for (let i = 0; i < 8; i++) {
      const t = (G.time * 1.4 + i / 8) % 1, side = i % 2 ? 1 : -1;
      const x = cx + side * (3 + t * 10), y = cy + (-6 * t + 22 * t * t) - 2;
      lx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  function labelPill(text, x, y, color, fs, dark) {
    ctx.font = `${fs}px "Press Start 2P", monospace`;
    const w = ctx.measureText(text).width, pad = fs * 0.7, hgt = fs * 2;
    const X = Math.round(x - w / 2 - pad), Y = Math.round(y - hgt);
    const b = Math.max(2, Math.round(fs / 4));
    ctx.fillStyle = '#2b1a10'; ctx.fillRect(X - b, Y - b, w + pad * 2 + b * 2, hgt + b * 2);
    ctx.fillStyle = dark ? '#3a2718' : '#fbe7b5'; ctx.fillRect(X, Y, w + pad * 2, hgt);
    if (color) { ctx.fillStyle = color; ctx.fillRect(X, Y + hgt - b, w + pad * 2, b); }
    ctx.fillStyle = dark ? '#fbe7b5' : '#2b1a10';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, X + pad, Y + hgt / 2 + 1);
  }

  function renderLabels() {
    const fs = Math.max(8, Math.round(2.6 * G.S * (CV.dpr > 1 ? 1 : 1)));
    if (G.cave) {
      const left = G.cave.ores.filter(o => !o.gone).length;
      const fb = Math.round(Math.max(12 * CV.dpr, 3.2 * G.S)), touch = document.body.classList.contains('touch');
      // на телефоне снизу кнопки, поэтому подпись яруса — под верхними панелями
      const ref = document.querySelector(touch ? '.hud-time' : '#hotbar'), rr = ref ? ref.getBoundingClientRect() : null;
      const y = touch ? (rr ? rr.bottom * CV.dpr : 0) + fb * 2 + 10 * CV.dpr : (rr ? rr.top * CV.dpr : cv.height) - fb * 0.8 - 8 * CV.dpr;
      labelPill(_t("{0} · руды: {1}", CV.FLOORS[G.cave.floor].n, left), cv.width / 2, y, '#b07a4a', fb, true);
    }
    if (G.home) {
      const fb = Math.round(Math.max(12 * CV.dpr, 3.2 * G.S));
      labelPill(_t("Твой дом · день {0}", CV.state.day), cv.width / 2, Math.max(fb * 3, (-cam.y - 6) * G.S), P.orange, fb, true);
    }
    for (const l of G.cave || G.home ? [] : G.area ? G.area.labels : W.labels) {
      if (l.winter && !CV.frozen()) continue; // надпись катка — только зимой
      const x = (l.x - cam.x) * G.S, y = (l.y - cam.y) * G.S;
      if (x < -300 || x > cv.width + 300 || y < -50 || y > cv.height + 100) continue;
      labelPill(l.text, x, l.below ? y + fs * 2 : y, l.color, fs);
    }
    // облачко поднимается, если над головой уже висит подсказка «E — …»
    const say = (v, head) => {
      if (v.inside || !(v.sayT > 0)) return;
      const x = (v.x - cam.x) * G.S, y = (v.y - head - cam.y) * G.S - (G.target && G.target.npc === v && !CV.paused ? fs * 2.6 : 0);
      if (x < -200 || x > cv.width + 200 || y < -20 || y > cv.height + 200) return;
      bubble(v.say, x, y, Math.round(Math.max(9 * CV.dpr, fs * 0.95)), Math.min(1, v.sayT / 0.3));
    };
    const talkers = G.cave || G.home ? [] : G.area ? (G.area.walkers || []).concat(G.area.npcs) : NPCS;
    for (const v of talkers) say(v, v.act === 'paint' || v.act === 'review' ? 30 : 27); // у мольберта и с планшетом голова выше
    if (!G.cave && !G.home && !G.area) for (const v of CV.village.list) say(v, 27);
    for (const f of G.floats) { // всплывающие «+N» над героем
      if (f.t < 0) continue;
      const k = f.t / 1.3, a = k > 0.7 ? (1 - k) / 0.3 : 1, sz = Math.max(1, Math.round(G.S * 0.6));
      const ic = CV.icons[f.icon], fsz = Math.round(Math.max(9 * CV.dpr, fs * 0.95));
      ctx.font = `${fsz}px "Press Start 2P", monospace`;
      const tw = ctx.measureText(f.text).width, iw = ic ? ic.width * sz : 0, gap = ic ? fsz * 0.4 : 0;
      const cx = (f.x - cam.x) * G.S, cy = (f.y - cam.y) * G.S - Math.sqrt(Math.min(1, k * 1.6)) * 14 * G.S;
      const x0 = Math.round(cx - (iw + gap + tw) / 2);
      ctx.globalAlpha = a;
      if (ic) ctx.drawImage(ic, x0, Math.round(cy - iw / 2), iw, iw);
      ctx.lineWidth = Math.max(2, fsz / 4); ctx.strokeStyle = '#2b1a10'; ctx.lineJoin = 'round';
      ctx.strokeText(f.text, x0 + iw + gap, Math.round(cy));
      ctx.fillStyle = f.c; ctx.fillText(f.text, x0 + iw + gap, Math.round(cy));
      ctx.globalAlpha = 1;
    }
    if (G.target && !CV.paused && !pl.act) {
      const lift = G.target.npc ? 30 : G.target.plot !== undefined ? 14 : 22;
      labelPill('E — ' + G.target.label, (G.target.x - cam.x) * G.S, (G.target.y - lift - cam.y) * G.S, null, fs, true);
    }
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    iceGlint, floodlight, lampPools, renderHome, roofDrips, leafFall, beachTile, puddleRipples, weather, fireflies, drawMineLights, drawTerminal,
    drawYolka, fountainGifts, drawSpray, labelPill, renderLabels,
  });
};
