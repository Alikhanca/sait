/* CapEdu Valley — рудная шахта: подземные ярусы, руда, свет и обменник */
(function () {
  const CV = window.CV, T = CV.T, P = CV.P;
  const { mk, rng } = CV.gfx;
  const CW = 36, CH = 24;           // размер яруса в тайлах
  const ORDER = ['coal', 'copper', 'iron', 'silver', 'gold', 'gem', 'diamond'];

  // цвета ярусов: чем глубже, тем холоднее камень
  const PAL = [null,
    { fl: '#6a5644', flL: '#7a6450', flD: '#574536', top: '#2b2129', topL: '#382b33', face: '#6e5b4b', faceL: '#83705d', faceD: '#54443a', gem: '#d9733a' },
    { fl: '#565b69', flL: '#656b7a', flD: '#474b57', top: '#1f2230', topL: '#2a2e3e', face: '#5d6475', faceL: '#737b8e', faceD: '#474d5c', gem: '#c9d6e3' },
    { fl: '#574a6a', flL: '#66587c', flD: '#463b56', top: '#1d1626', topL: '#2a2036', face: '#5f4f78', faceL: '#76639a', faceD: '#493c5c', gem: '#8fe0ff' },
  ];

  const levels = {};

  function build(floor) {
    const r = rng(500 + floor * 131);
    let g = new Uint8Array(CW * CH);
    const at = (gr, x, y) => (x < 0 || y < 0 || x >= CW || y >= CH ? 1 : gr[y * CW + x]);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) g[y * CW + x] = x < 1 || y < 1 || x >= CW - 1 || y >= CH - 1 ? 1 : r() < 0.43 ? 1 : 0;
    for (let it = 0; it < 5; it++) {
      const n2 = new Uint8Array(CW * CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        let n = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) n += at(g, x + i, y + j);
        n2[y * CW + x] = n >= 5 ? 1 : 0;
      }
      g = n2;
    }
    const carve = (cx, cy, rad) => {
      for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
        if (x > 0 && y > 0 && x < CW - 1 && y < CH - 1 && (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) g[y * CW + x] = 0;
    };
    const entry = { tx: Math.floor(CW / 2), ty: CH - 5 };
    carve(entry.tx, entry.ty + 1, 2.8);
    const down = floor < 3 ? { tx: floor === 1 ? CW - 7 : 6, ty: 4 } : null;
    if (down) carve(down.tx, down.ty + 1, 2.4);
    // извилистый туннель шириной в два тайла: вход связан со спуском и с дальними углами
    const walk = (x, y, tx, ty, wob) => {
      let k = 0;
      while ((Math.abs(x - tx) > 0 || Math.abs(y - ty) > 0) && k++ < 400) {
        if (r() < wob) { if (r() < 0.5) x += r() < 0.5 ? 1 : -1; else y += r() < 0.5 ? 1 : -1; }
        else if (Math.abs(x - tx) > Math.abs(y - ty)) x += Math.sign(tx - x); else y += Math.sign(ty - y);
        x = Math.max(2, Math.min(CW - 3, x)); y = Math.max(2, Math.min(CH - 3, y));
        carve(x, y, 1.2);
      }
    };
    walk(entry.tx, entry.ty, down ? down.tx : 6, down ? down.ty : 4, 0.35);
    walk(entry.tx, entry.ty, floor === 1 ? 5 : CW - 6, CH - 6, 0.4);
    walk(entry.tx, entry.ty, floor === 2 ? CW - 5 : 8, 8, 0.4);
    if (floor === 3) walk(entry.tx, entry.ty, CW - 6, 5, 0.4);
    // всё, куда не дойти от входа, — снова камень
    const seen = new Uint8Array(CW * CH), q = [[entry.tx, entry.ty]];
    seen[entry.ty * CW + entry.tx] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (at(g, nx, ny) || seen[ny * CW + nx]) continue;
        seen[ny * CW + nx] = 1; q.push([nx, ny]);
      }
    }
    for (let i = 0; i < g.length; i++) if (!seen[i]) g[i] = 1;

    const L = { floor, g, w: CW * T, h: CH * T, at: (x, y) => at(g, x, y), pal: PAL[floor] };
    L.up = { x: entry.tx * T + 8, y: entry.ty * T + 14 };            // лестница наверх
    L.spawn = { x: entry.tx * T + 8, y: entry.ty * T + 30 };
    if (down) { L.down = { x: down.tx * T + 8, y: down.ty * T + 12 }; L.downSpawn = { x: down.tx * T + 8, y: down.ty * T + 34 }; }
    // факелы на стенах, повёрнутых к проходу
    L.torches = [];
    const cand = [];
    for (let y = 1; y < CH - 1; y++) for (let x = 1; x < CW - 1; x++) if (at(g, x, y) && !at(g, x, y + 1) && !at(g, x, y + 2)) cand.push([x, y]);
    cand.sort(() => r() - 0.5);
    for (const [x, y] of cand) {
      if (L.torches.length >= 7) break;
      if (L.torches.some(t => Math.abs(t.tx - x) + Math.abs(t.ty - y) < 7)) continue;
      L.torches.push({ tx: x, ty: y, x: x * T + 8, y: y * T + 9, ph: r() * 6 });
    }
    // свободные клетки для руды и украшений
    L.free = [];
    for (let y = 2; y < CH - 2; y++) for (let x = 2; x < CW - 2; x++) {
      if (at(g, x, y)) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => at(g, x + dx, y + dy)).length;
      if (near > 2) continue; // тупики оставляем пустыми, чтобы руда не загородила проход
      const far = Math.hypot(x - entry.tx, y - entry.ty) > 3.5 && (!down || Math.hypot(x - down.tx, y - down.ty) > 2.8);
      if (far && !L.torches.some(t => t.tx === x && t.ty === y - 1)) L.free.push([x, y, near]);
    }
    L.deco = [];
    if (floor === 1 && !at(g, entry.tx + 3, entry.ty + 1) && !at(g, entry.tx + 4, entry.ty + 1)) {
      const cx = (entry.tx + 3) * T + 12, cy = (entry.ty + 1) * T + 14;
      L.deco.push({ img: CV.spr.cart, x: cx - 13, y: cy - 18, sy: cy, solid: { x: cx - 11, y: cy - 6, w: 22, h: 6 } });
      L.free = L.free.filter(([x, y]) => Math.abs(x - entry.tx - 3.5) > 1.5 || Math.abs(y - entry.ty - 1) > 1);
    }
    // старый терминал у входа: мини-игра «Сборка строки»
    if (floor === 1) {
      const tx = entry.tx - 3, ty = entry.ty;
      if (!at(g, tx, ty) && !at(g, tx, ty + 1)) {
        const x = tx * T + 8, y = ty * T + 13;
        L.term = { x, y };
        L.deco.push({ img: CV.spr.terminal, x: x - 9, y: y - 23, sy: y, solid: { x: x - 7, y: y - 5, w: 14, h: 5 } });
        L.free = L.free.filter(([fx, fy]) => Math.abs(fx - tx) > 1 || Math.abs(fy - ty) > 1);
      }
    }
    // место шахтёра Бауыржана на первом ярусе: недалеко от входа, сбоку от стены — он долбит её киркой, сзади вагонетка
    if (floor === 1) {
      let best = null;
      const busy = (x, y) => L.deco.some(d => d.solid && Math.abs(d.solid.x + d.solid.w / 2 - (x * T + 8)) < 30 && Math.abs(d.solid.y - (y * T + 8)) < 20);
      for (let y = 3; y < CH - 3; y++) for (let x = 3; x < CW - 3; x++) {
        if (at(g, x, y)) continue;
        const wallL = at(g, x - 1, y) && !at(g, x + 1, y) && !at(g, x + 2, y), wallR = at(g, x + 1, y) && !at(g, x - 1, y) && !at(g, x - 2, y);
        if (!wallL && !wallR) continue;
        const d = Math.hypot(x - entry.tx, y - entry.ty);
        if (d < 3.5 || d > 10 || busy(x, y)) continue;
        if (!best || Math.abs(d - 5) < Math.abs(best.d - 5)) best = { d, x, y, dir: wallL ? 1 : 2 };
      }
      if (best) {
        const px = best.x * T + 8 + (best.dir === 1 ? -2 : 2), py = best.y * T + 13;
        L.miner = { x: px, y: py, dir: best.dir, solid: { x: px - 6, y: py - 5, w: 12, h: 5 } };
        L.free = L.free.filter(([fx, fy]) => Math.abs(fx - best.x) > 2 || Math.abs(fy - best.y) > 1);
      }
    }
    L.canvas = paint(L);
    return L;
  }

  /* ---------- пререндер камня и пола ---------- */
  function paint(L) {
    const [c, x] = mk(L.w, L.h);
    const pl = L.pal, r = rng(77 + L.floor);
    const R = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
    for (let ty = 0; ty < CH; ty++) for (let tx = 0; tx < CW; tx++) {
      const X = tx * T, Y = ty * T;
      if (!L.at(tx, ty)) {
        R(X, Y, T, T, pl.fl);
        for (let i = 0; i < 8; i++) R(X + Math.floor(r() * 16), Y + Math.floor(r() * 16), 1, 1, r() < 0.5 ? pl.flL : pl.flD);
        if (r() < 0.25) { const a = X + 3 + Math.floor(r() * 9), b = Y + 3 + Math.floor(r() * 9); R(a, b, 3, 2, pl.flD); R(a, b, 2, 1, pl.flL); }
        if (L.at(tx, ty - 1)) { R(X, Y, T, 3, 'rgba(0,0,0,.35)'); R(X, Y + 3, T, 1, 'rgba(0,0,0,.15)'); }
        if (L.at(tx - 1, ty)) R(X, Y, 2, T, 'rgba(0,0,0,.25)');
        if (L.at(tx + 1, ty)) R(X + 14, Y, 2, T, 'rgba(0,0,0,.25)');
        continue;
      }
      const front = !L.at(tx, ty + 1);
      R(X, Y, T, T, pl.top);
      for (let i = 0; i < 5; i++) R(X + Math.floor(r() * 15), Y + Math.floor(r() * 15), 2, 1, pl.topL);
      if (front) { // лицевая сторона скалы
        R(X, Y + 5, T, 11, pl.face);
        R(X, Y + 5, T, 1, pl.faceL);
        for (let k = 0; k < 3; k++) { const yy = Y + 8 + k * 3 + Math.floor(r() * 2); R(X + Math.floor(r() * 6), yy, 6 + Math.floor(r() * 8), 1, pl.faceD); }
        for (let i = 0; i < 4; i++) R(X + Math.floor(r() * 15), Y + 6 + Math.floor(r() * 9), 1, 1, pl.faceL);
        if (r() < 0.12) { const a = X + 4 + Math.floor(r() * 8), b = Y + 8 + Math.floor(r() * 5); R(a, b, 2, 2, pl.gem); R(a, b, 1, 1, '#fff'); }
        R(X, Y + 15, T, 1, pl.faceD);
      }
      // светлый кант там, где камень граничит с проходом
      if (!L.at(tx, ty - 1)) R(X, Y, T, 1, pl.topL);
      if (!L.at(tx - 1, ty)) R(X, Y, 1, front ? 5 : T, pl.topL);
      if (!L.at(tx + 1, ty)) R(X + 15, Y, 1, front ? 5 : T, pl.topL);
    }
    return c;
  }

  /* ---------- руда на сегодня ---------- */
  function spawn(L) {
    const ms = CV.mineState();
    const r = rng(CV.state.day * 97 + L.floor * 13 + 5);
    const mined = ms.mined[L.floor] || [];
    const pool = L.free.slice().sort(() => r() - 0.5);
    const want = 15 + L.floor * 3, mix = CV.FLOORS[L.floor].mix;
    const tot = Object.values(mix).reduce((a, b) => a + b, 0);
    L.ores = [];
    for (const [tx, ty, near] of pool) {
      if (L.ores.length >= want) break;
      if (near === 0 && r() < 0.6) continue; // руда чаще прижимается к стенам
      if (L.ores.some(o => Math.max(Math.abs(o.tx - tx), Math.abs(o.ty - ty)) < 2)) continue;
      let v = r() * tot, k = 'coal';
      for (const id in mix) { v -= mix[id]; if (v <= 0) { k = id; break; } }
      const id = L.ores.length;
      const o = { id, k, tx, ty, x: tx * T + 8, y: ty * T + 13, hit: 0, shake: 0 };
      o.solid = { x: o.x - 6, y: o.y - 5, w: 12, h: 5 };
      o.gone = mined.includes(id);
      L.ores.push(o);
    }
    L.day = CV.state.day;
  }

  function level(floor) {
    const L = levels[floor] || (levels[floor] = build(floor));
    if (L.day !== CV.state.day || !L.ores) spawn(L);
    return L;
  }

  function blocked(L, x0, y0, x1, y1) {
    if (x0 < 0 || y0 < 0 || x1 > L.w || y1 > L.h) return true;
    for (let ty = Math.floor(y0 / T); ty <= Math.floor(y1 / T); ty++)
      for (let tx = Math.floor(x0 / T); tx <= Math.floor(x1 / T); tx++) if (L.at(tx, ty)) return true;
    const hit = s => x1 > s.x && x0 < s.x + s.w && y1 > s.y && y0 < s.y + s.h;
    for (const o of L.ores) if (!o.gone && hit(o.solid)) return true;
    for (const d of L.deco) if (d.solid && hit(d.solid)) return true;
    if (L.miner && L.miner.on && hit(L.miner.solid)) return true; // шахтёр за работой
    if (hit({ x: L.up.x - 9, y: L.up.y - 10, w: 18, h: 9 })) return true;
    return false;
  }

  /* удары: сколько раз бить и сколько энергии тратить */
  const hitsFor = k => Math.max(1, CV.ORES[k].h - CV.pickLevel());
  const energyFor = () => (CV.pickLevel() >= 3 ? 1 : 2);

  /* ---------- темнота и свет ---------- */
  const [dc, dx] = mk(1, 1);
  function darkness(lx, VW, VH, lights, amb) {
    if (dc.width !== VW || dc.height !== VH) { dc.width = VW; dc.height = VH; }
    dx.globalCompositeOperation = 'source-over';
    dx.clearRect(0, 0, VW, VH);
    dx.fillStyle = `rgba(8,5,14,${amb})`; dx.fillRect(0, 0, VW, VH);
    dx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      if (l.x < -l.r || l.y < -l.r || l.x > VW + l.r || l.y > VH + l.r) continue;
      const gr = dx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      // ступенчатый свет — как в пиксельных играх
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.5, 'rgba(0,0,0,1)');
      gr.addColorStop(0.51, 'rgba(0,0,0,.72)'); gr.addColorStop(0.75, 'rgba(0,0,0,.72)');
      gr.addColorStop(0.76, 'rgba(0,0,0,.35)'); gr.addColorStop(0.99, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dx.fillStyle = gr; dx.fillRect(Math.floor(l.x - l.r), Math.floor(l.y - l.r), Math.ceil(l.r * 2), Math.ceil(l.r * 2));
    }
    lx.drawImage(dc, 0, 0);
  }

  /* ---------- обменник ---------- */
  function exchange() {
    const s = CV.state, ui = CV.ui, ms = CV.mineState();
    const m = ui.open('exch', `<div class="exch-head"><div class="portrait" style="background:#f3dcb4"><img src="${CV.portraitURL('trader')}" alt=""></div>
      <div><h3 class="px">${_t("Обменник")}</h3><p class="exch-say"></p></div></div><div class="exch-body"></div>`);
    const say = m.el.querySelector('.exch-say'), body = m.el.querySelector('.exch-body');
    const hot = CV.hotOre();
    say.textContent = _t("Торговец Бахыт: «Несёшь руду? Плачу честно. Сегодня особый спрос на {0} — даю в полтора раза больше!»", { coal: _t("уголь"), copper: _t("медь"), iron: _t("железо"), silver: _t("серебро"), gold: _t("золото") }[hot]);
    const coin = CV.iconHTML('coin', 'xs');
    function sell(ids) {
      let got = 0, n = 0;
      for (const id of ids) { const c = CV.count(id); if (!c) continue; CV.takeItem(id, c); got += c * CV.orePrice(id); n += c; }
      if (!n) return;
      s.coins += got; ms.sold += n; ms.earned += got;
      CV.sfx('coin'); ui.toast(_t("Продано: {0} шт. · +{1} монет", n, got), P.yellowD);
      CV.hud.update(); CV.save(); render();
    }
    function render() {
      const have = ORDER.filter(id => CV.count(id) > 0);
      const total = have.reduce((a, id) => a + CV.count(id) * CV.orePrice(id), 0);
      const lv = CV.pickLevel(), next = CV.PICKS[lv + 1];
      let pick = `<div class="exch-pick"><div class="px t">${CV.iconHTML('pickaxe', 'sm')} ${CV.esc(CV.PICKS[lv].n)}</div>`;
      if (next) {
        const parts = Object.entries(next.cost).map(([id, n]) => {
          const ok = id === 'coins' ? s.coins >= n : CV.count(id) >= n;
          return `<span class="${ok ? 'ok' : 'no'}">${CV.iconHTML(id === 'coins' ? 'coin' : id, 'xs')} ${id === 'coins' ? n : CV.count(id) + '/' + n}</span>`;
        }).join('');
        const can = Object.entries(next.cost).every(([id, n]) => (id === 'coins' ? s.coins >= n : CV.count(id) >= n));
        pick += `<p>${_t("Следующая: <b>{0}</b>. {1}", CV.esc(next.n), CV.esc(next.d))}</p><div class="exch-cost">${parts}</div>
          <button class="btn orange px wide" data-up ${can ? '' : 'disabled'}>${_t("Улучшить кирку")}</button>`;
      } else pick += `<p>${_t("У тебя лучшая кирка в долине!")}</p>`;
      pick += '</div>';
      body.innerHTML = `<div class="exch-list">${ORDER.map(id => {
        const c = CV.count(id);
        return `<div class="exch-row ${c ? '' : 'empty'}"><span class="i">${CV.iconHTML(id, 'sm')}</span>
          <span class="nm">${_t("{0}{1}<small>у тебя: {2}</small>", CV.esc(CV.ITEMS[id].name), id === hot ? ` <span class="tag px hot">${_t("спрос ×1.5")}</span>` : '', c)}</span>
          <span class="pr px">${CV.orePrice(id)} ${coin}</span>
          <button class="btn px sm" data-sell="${id}" ${c ? '' : 'disabled'}>${_t("Продать")}</button></div>`;
      }).join('')}</div>
        <div class="exch-side"><button class="btn green px wide" data-all ${total ? '' : 'disabled'}>${_t("Продать всё · {0} {1}", total, coin)}</button>
        ${pick}<button class="btn ghost px wide" data-x>${_t("Закрыть · Esc")}</button></div>`;
      body.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => sell([b.dataset.sell]));
      body.querySelector('[data-all]').onclick = () => sell(ORDER);
      body.querySelector('[data-x]').onclick = () => ui.close(m);
      const up = body.querySelector('[data-up]');
      if (up) up.onclick = () => {
        for (const [id, n] of Object.entries(next.cost)) { if (id === 'coins') s.coins -= n; else CV.takeItem(id, n); }
        ms.pick = lv + 1;
        CV.sfx('win');
        ui.toast(next.n + '! ' + (ms.pick < 3 ? _t("Открыт ярус {0} шахты", (ms.pick + 1)) : _t("Руда колется в один-два удара")), P.yellowD);
        say.textContent = _t("Торговец Бахыт: «Отличная кирка! С ней и камень мягче кажется.»");
        CV.hud.update(); CV.save(); render();
      };
    }
    render();
    return m;
  }

  CV.cave = { level, blocked, hitsFor, energyFor, darkness, exchange, ORDER };
})();
