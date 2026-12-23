/* CapEdu Valley — отрисовка шахты, удара киркой и котика Байта.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.caveView = function (G) {
  const CV = window.CV, T = CV.T, P = CV.P;
  const {
    DIRV, follow, lx, cam, byDepth, drawPlayer, shadow, drawParticles, pl, pet, occlude,
  } = G;

  /* ---------- шахта изнутри ---------- */
  const GLINT = { gold: 1, gem: 1, diamond: 1, silver: 1 };
  // шахтёр под землёй: пока он «в шахте», на первом ярусе он долбит стену киркой у своей вагонетки
  function minerHere() {
    const C = G.cave, M = C && C.miner;
    const v = CV.village.list.find(v => v.work === 'mine');
    const on = !!(M && v && v.inside === 'mine' && v.mode === 'work');
    if (M && M.on && !on && M.v && !M.leave) { // смена кончилась у тебя на глазах — катит вагонетку к лестнице
      const mv = M.v;
      M.leave = { path: minerPath(C, mv), climb: 0, name: v.name };
      mv.act = ''; mv.faceT = 0; mv.cart = 'full';
    }
    if (M) M.on = on;
    if (M && M.leave) return M.v;
    if (!on) return null;
    if (!M.v) M.v = { id: v.id, x: M.x, y: M.y, dir: M.dir, moving: false, anim: 0, act: 'pick', cart: 'full' };
    const mv = M.v;
    if (mv.faceT > 0 && !CV.paused) { mv.faceT -= 1 / 60; if (mv.faceT <= 0) mv.dir = M.dir; } // поговорили — снова к стене
    return mv;
  }
  // путь шахтёра к лестнице по клеткам пола: в обход стен, руды и ящиков (если так не пройти — только в обход стен)
  function minerPath(C, from) {
    const cw = Math.round(C.w / T), ch = Math.round(C.h / T), tile = (x, y) => [Math.floor(x / T), Math.floor((y - 5) / T)];
    const goal = { x: C.up.x, y: C.up.y + 16 }, [gx, gy] = tile(goal.x, goal.y), [sx, sy] = tile(from.x, from.y);
    const stuff = new Set();
    for (const o of C.ores) if (!o.gone) { const [x, y] = tile(o.x, o.y); stuff.add(y * cw + x); }
    for (const d of C.deco) if (d.solid) for (let y = Math.floor(d.solid.y / T); y <= Math.floor((d.solid.y + d.solid.h) / T); y++) for (let x = Math.floor(d.solid.x / T); x <= Math.floor((d.solid.x + d.solid.w) / T); x++) stuff.add(y * cw + x);
    const bfs = avoid => {
      const prev = new Map([[sy * cw + sx, -1]]), q = [sy * cw + sx];
      while (q.length) {
        const k = q.shift(), x = k % cw, y = (k - x) / cw;
        if (x === gx && y === gy) { const out = []; for (let c = k; c !== -1; c = prev.get(c)) out.unshift({ x: (c % cw) * T + 8, y: Math.floor(c / cw) * T + 13 }); return out; }
        for (const [dx, dy] of DIRV) {
          const nx = x + dx, ny = y + dy, nk = ny * cw + nx;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch || prev.has(nk) || C.at(nx, ny)) continue;
          if (avoid && stuff.has(nk) && !(nx === gx && ny === gy)) continue;
          prev.set(nk, k); q.push(nk);
        }
      }
      return null;
    };
    const path = (bfs(true) || bfs(false) || []).slice(1);
    path.push(goal, { x: C.up.x, y: C.up.y + 3 }); // к подножию лестницы
    return path;
  }
  function minerLeaveTick(dt) {
    const M = G.cave && G.cave.miner, L = M && M.leave, v = M && M.v;
    if (!L) return;
    if (!v) { M.leave = null; return; }
    if (L.path.length) {
      const n = L.path[0], dx = n.x - v.x, dy = n.y - v.y, d = Math.hypot(dx, dy), sp = 32 * dt;
      if (d <= sp) { v.x = n.x; v.y = n.y; L.path.shift(); } else { v.x += dx / d * sp; v.y += dy / d * sp; }
      if (d > 0.01) v.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      v.moving = true; v.anim += dt * 6;
      if (!L.path.length) CV.sfx('click');
    } else { // поднимается по лестнице вместе с вагонеткой и растворяется в темноте
      v.dir = 3; v.moving = true; v.anim += dt * 4;
      L.climb += dt; v.y -= 14 * dt;
      if (L.climb >= 1) { M.v = null; M.leave = null; CV.ui.toast(_t("{0} закончил смену и поднялся наверх", L.name), '#8a6436'); }
    }
  }
  function renderCave() {
    const C = G.cave;
    follow(C.w, C.h);
    G.glowOn = false;
    lx.fillStyle = C.pal.top; lx.fillRect(0, 0, G.VW, G.VH);
    lx.drawImage(C.canvas, -cam.x, -cam.y);
    if (C.down) lx.drawImage(CV.spr.hole, C.down.x - 15 - cam.x, C.down.y - 12 - cam.y);
    const list = [];
    for (const t of C.torches) list.push({ sy: t.y - 8, torch: t });
    for (const d of C.deco) list.push({ sy: d.sy, img: d.img, x: d.x, y: d.y });
    list.push({ sy: C.up.y, img: CV.spr.ladderUp, x: C.up.x - 10, y: C.up.y - 31 });
    for (const o of C.ores) if (!o.gone) list.push({ sy: o.y, ore: o });
    const mv = minerHere();
    if (mv) list.push({ sy: mv.y, vil: mv });
    for (const o of byDepth(list)) {
      if (o.player) drawPlayer();
      else if (o.pet) drawPet();
      else if (o.vil) { const L = C.miner && C.miner.leave; if (L) lx.globalAlpha = Math.max(0, 1 - L.climb); G.drawVillager(o.vil); lx.globalAlpha = 1; }
      else if (o.torch) lx.drawImage(CV.spr.torch, o.torch.x - 4 - cam.x, o.torch.y - 4 - cam.y);
      else if (o.ore) {
        const r = o.ore, ox = r.shake > 0 ? Math.round(Math.sin(G.time * 70)) : 0;
        shadow(r.x - cam.x, r.y - 1 - cam.y, 7);
        lx.drawImage(CV.spr.ore[r.k], Math.round(r.x - 9 + ox - cam.x), Math.round(r.y - 14 - cam.y));
        const max = CV.cave.hitsFor(r.k);
        if (r.hit > 0 && max > 1) lx.drawImage(CV.spr.crack[Math.min(1, Math.floor(r.hit / max * 2) - (max > 2 ? 0 : 1))], Math.round(r.x - 9 + ox - cam.x), Math.round(r.y - 14 - cam.y));
      } else lx.drawImage(o.img, Math.round(o.x - cam.x), Math.round(o.y - cam.y));
    }
    drawParticles();
    // темнота: свет от фонаря героя, факелов и лаза наверх
    const lights = [{ x: pl.x - cam.x, y: pl.y - 10 - cam.y, r: 66 + CV.pickLevel() * 6 + Math.sin(G.time * 9) * 0.8 }];
    for (const t of C.torches) lights.push({ x: t.x - cam.x, y: t.y + 4 - cam.y, r: 50 + Math.sin(G.time * 7 + t.ph) * 1.5 + Math.sin(G.time * 13 + t.ph) });
    lights.push({ x: C.up.x - cam.x, y: C.up.y - 14 - cam.y, r: C.floor === 1 ? 46 : 30 });
    if (mv) lights.push({ x: mv.x - cam.x, y: mv.y - 18 - cam.y, r: 40 + Math.sin(G.time * 8) * 0.8 }); // фонарь на каске шахтёра
    for (const o of C.ores) if (!o.gone && GLINT[o.k]) lights.push({ x: o.x - cam.x, y: o.y - 6 - cam.y, r: o.k === 'silver' ? 10 : 14 });
    CV.cave.darkness(lx, G.VW, G.VH, lights, 0.7 + C.floor * 0.05);
    // тёплый отсвет и пламя поверх темноты
    lx.globalCompositeOperation = 'lighter';
    for (const t of C.torches) {
      const fx = t.x - cam.x, fy = t.y - 6 - cam.y;
      if (fx < -50 || fy < -50 || fx > G.VW + 50 || fy > G.VH + 50) continue;
      lx.fillStyle = 'rgba(255,140,40,.10)'; lx.beginPath(); lx.arc(fx, fy + 10, 22, 0, 7); lx.fill();
    }
    lx.globalCompositeOperation = 'source-over';
    for (const t of C.torches) {
      const fx = Math.round(t.x - cam.x), fy = Math.round(t.y - 6 - cam.y), f = Math.floor(G.time * 10 + t.ph) % 3;
      lx.fillStyle = '#e9533a'; lx.fillRect(fx - 2, fy - 1, 4, 3);
      lx.fillStyle = P.orange; lx.fillRect(fx - 1 - (f === 1 ? 1 : 0), fy - 3, 3, 3);
      lx.fillStyle = P.yellowL; lx.fillRect(fx - (f === 2 ? 1 : 0), fy - 4 + (f === 0 ? 1 : 0), 1 + (f === 1 ? 1 : 0), 3);
    }
    // искры редкой руды заметны даже в темноте
    for (const o of C.ores) {
      if (o.gone || !GLINT[o.k]) continue;
      const ph = (G.time * 1.3 + o.id * 0.37) % 2.2;
      if (ph > 0.35) continue;
      const sx = Math.round(o.x - 4 + (o.id * 5) % 8 - cam.x), sy = Math.round(o.y - 10 + (o.id * 3) % 5 - cam.y), k = ph < 0.12 || ph > 0.24 ? 1 : 2;
      lx.fillStyle = '#ffffff'; lx.fillRect(sx - k, sy, k * 2 + 1, 1); lx.fillRect(sx, sy - k, 1, k * 2 + 1);
    }
  }
  function drawSwing() { // взмах киркой в сторону взгляда
    const d = DIRV[pl.dir], k = pl.swing / 0.22;
    const ic = CV.icons[CV.itemIcon('pickaxe')];
    const px = Math.round(pl.x + d[0] * 9 - 8 - cam.x), py = Math.round(pl.y - 16 + d[1] * 6 - (1 - k) * -4 - cam.y);
    lx.save();
    lx.translate(px + 8, py + 8);
    lx.rotate((pl.dir === 1 ? -1 : 1) * (k - 0.5) * 1.6);
    lx.drawImage(ic, -8, -8);
    lx.restore();
  }
  function drawPet() {
    if (pl.ride) return; // Байт едет с тобой в рюкзаке
    shadow(pet.x - cam.x, pet.y - cam.y, 5);
    const fr = CV.spr.cat[pet.face > 0 ? 'r' : 'l'][pet.moving ? Math.floor(pet.anim) % 2 : 0];
    const bob = (!pet.moving && Math.floor(G.time * 1.5) % 4 === 0 ? 1 : 0) - Math.round(Math.sin(Math.max(0, pet.jump || 0) / 0.5 * Math.PI) * 6); // дышит, подпрыгивает
    lx.drawImage(fr, Math.round(pet.x - 8 - cam.x), Math.round(pet.y - 11 - cam.y + bob));
    occlude(fr, pet.x - 8 - cam.x, pet.y - 11 - cam.y + bob);
    if (pet.heart > 0) {
      const hx = Math.round(pet.x - cam.x) - 2, hy = Math.round(pet.y - 20 - cam.y - (1.4 - pet.heart) * 6);
      lx.fillStyle = P.ol; lx.fillRect(hx - 1, hy - 1, 7, 6);
      lx.fillStyle = P.pink;
      lx.fillRect(hx, hy, 2, 1); lx.fillRect(hx + 3, hy, 2, 1); lx.fillRect(hx, hy + 1, 5, 1); lx.fillRect(hx + 1, hy + 2, 3, 1); lx.fillRect(hx + 2, hy + 3, 1, 1);
    }
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    minerLeaveTick, renderCave, drawSwing, drawPet,
  });
};
