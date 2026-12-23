/* CapEdu Valley — каток, лавочки и стритбол на «Медеу»: кто катается, броски, скольжение, посидеть и отдохнуть.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.leisure = function (G) {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P, ui = CV.ui;
  const {
    cam, dirOf, pl, roomAt, float, faceOf, lx, faceTo, DIRV,
  } = G;

  /* ---------- шаги и действия героя ---------- */
  // зимой ребята катаются на «Медеу» днём и вечером при прожекторах, в другие сезоны играют там в стритбол (просто для красоты: не мешают и не разговаривают)
  const SKATERS = [
    { id: 'skater1', ph: 0, sp: 0.55, r: 0.62, pal: { hair: '#2a1a10', hairL: '#44301f', hairD: '#140c06', shirt: '#d9483b', shirtD: '#a8352b', shirtL: '#f07060', pants: '#3a3f5a', boots: '#f4f4f4', skates: true, long: true, hat: 'beanie', hatC: '#ffffff', hatL: '#ffffff', hatD: '#d0d8e0' } },
    { id: 'skater2', ph: 3.1, sp: -0.42, r: 0.55, pal: { hair: '#3a2416', hairL: '#583a24', hairD: '#1e120a', shirt: '#2f6fd6', shirtD: '#2353a8', shirtL: '#5a90ea', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#f2c94c', hatL: '#ffe57a', hatD: '#c99a1a' } },
    { id: 'skater3', ph: 3.3, sp: 0.62, r: 1, pal: { hair: '#1a1410', hairL: '#2e241c', hairD: '#0c0806', shirt: '#4caf50', shirtD: '#3a8a3e', shirtL: '#72c776', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#d9483b', hatL: '#f07060', hatD: '#a8352b' } },
  ];
  // середина дорожки «Медеу» — между двумя красными линиями
  const RINK = { x: W.medeu.x + W.medeu.w / 2, y: W.medeu.y + W.medeu.h / 2 + 2, rx: W.medeu.w / 2 - 17, ry: W.medeu.h / 2 - 16 };
  // на городском катке свои ребята
  const CITY_SKATERS = [
    { id: 'skater4', ph: 1.2, sp: 0.5, r: 0.9, pal: { hair: '#5a3a22', hairL: '#74502e', hairD: '#3e2614', shirt: '#e8628f', shirtD: '#c94473', shirtL: '#f28fb0', pants: '#3a3f5a', boots: '#f4f4f4', skates: true, long: true, hat: 'beanie', hatC: '#ffffff', hatL: '#ffffff', hatD: '#d0d8e0' } },
    { id: 'skater5', ph: 4.0, sp: -0.6, r: 0.6, pal: { hair: '#1a1410', hairL: '#2e241c', hairD: '#0c0806', shirt: '#f08a3a', shirtD: '#c96a1e', shirtL: '#ffb070', pants: '#2e3442', boots: '#f4f4f4', skates: true, hat: 'beanie', hatC: '#2f6fd6', hatL: '#5a90ea', hatD: '#2353a8' } },
    { id: 'skater6', ph: 2.2, sp: 0.38, r: 1, pal: { hair: '#8a8a8a', hairL: '#b0b0b0', hairD: '#5a5a5a', shirt: '#7a5ac8', shirtD: '#5a3ea0', shirtL: '#9a7ae0', pants: '#33334f', boots: '#f4f4f4', skates: true, beard: '#9a9a9a', hat: 'beanie', hatC: '#4caf50', hatL: '#72c776', hatD: '#3a8a3e' } },
  ];
  const ovalOf = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 + 2, rx: r.w / 2 - 17, ry: r.h / 2 - 16 });
  // катающиеся едут по кругу; герой для них препятствие: объезжают сбоку, а если некуда — тормозят
  const playTime = () => { const m = CV.state.minutes / 60; return m >= 10 && m <= 21 && !CV.life.rain(); }; // ребята на «Медеу»: с 10 до 21, не в дождь
  const skatersOn = () => CV.frozen() && playTime();
  const skPos = (k, R, t, off) => ({ x: R.x + Math.cos(t) * R.rx * (k.r + off), y: R.y + Math.sin(t) * R.ry * (k.r + off) });
  /* ребята не появляются из воздуха: приходят по дороге из-за края экрана через вход, вечером уходят тем же путём.
     Если вход и каток не видны — просто оказываются на месте (или исчезают) */
  const crewSeen = (x, y) => x > cam.x - 14 && x < cam.x + G.VW + 14 && y > cam.y - 30 && y < cam.y + G.VH + 12;
  function crewSpawn(R0) { // точка на дороге за краем экрана
    if (!crewSeen(R0.x, R0.y)) return { x: R0.x, y: R0.y };
    const mw = G.area ? G.area.w : CV.MW * T, L = cam.x - 16, Rr = cam.x + G.VW + 16;
    const x = (L > 8 && (R0.x - L < Rr - R0.x || Rr > mw - 8)) ? L : Rr;
    return { x: Math.max(8, Math.min(mw - 8, x)), y: R0.y };
  }
  function crewWalk(k, dt, sp) { // шаг к следующей точке пути; герой на пути — ждёт
    const p = k.path[0];
    if (!p) return true;
    const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { k.path.shift(); k.moving = false; return !k.path.length; }
    const st = Math.min(d, sp * dt), nx = k.x + dx / d * st, ny = k.y + dy / d * st;
    k.dir = dirOf(dx, dy);
    let mx = nx, my = ny;
    if (CV.bodyBlocks(k.x, k.y, nx, ny, pl)) { // обходит героя сбоку
      const side = [1, -1].map(g => [k.x - dy / d * st * g, k.y + dx / d * st * g]).find(([sx, sy]) => !CV.bodyBlocks(k.x, k.y, sx, sy, pl));
      if (!side) { k.moving = false; return false; }
      [mx, my] = side;
    }
    k.x = mx; k.y = my; k.moving = true; k.anim = (k.anim || 0) + dt * 7;
    return false;
  }
  function crewLeave(k) { // ушёл за край экрана — пропал; ещё виден — идёт дальше по дороге
    if (!crewSeen(k.x, k.y)) return true;
    const mw = G.area ? G.area.w : CV.MW * T;
    if (k.x <= 10 || k.x >= mw - 10) return true;
    k.path = [{ x: k.x + (k.x < cam.x + G.VW / 2 ? -120 : 120), y: k.y }];
    return false;
  }
  // вход на каток: точка на дороге и точка сразу за бортиком
  const crewGate = () => G.area ? { R0: { x: 286, y: 22 * T }, G: { x: 286, y: G.area.skate.y + G.area.skate.h - 12 } }
    : { R0: { x: 56.5 * T, y: 16.6 * T }, G: { x: 56.5 * T, y: W.medeu.y + 14 } };
  const needChar = (id, pal) => CV.chars[id] || (CV.chars[id] = CV.makeCharacter(pal));
  const skaterInit = k => { if (k.t === undefined) { k.t = k.ph; k.off = 0; k.mode = 'away'; } };
  function skaters(list, R) {
    list = list || SKATERS; R = R || RINK;
    const out = [];
    for (const k of list) {
      needChar(k.id, k.pal); skaterInit(k);
      if (k.mode === 'away') continue;
      if (k.mode !== 'on') { // идёт по земле — в ботинках, коньки в руках
        const wid = k.id + '_walk';
        if (!CV.chars[wid]) needChar(wid, Object.assign({}, k.pal, { skates: false, boots: '#3a2a20' }));
        out.push({ id: wid, x: k.x, y: k.y, dir: k.dir || 0, anim: k.anim || 0, moving: !!k.moving });
        continue;
      }
      const t = k.t, { x, y } = skPos(k, R, t, k.off);
      const vx = -Math.sin(t) * k.sp, vy = Math.cos(t) * k.sp, anim = k.stop ? 0 : Math.floor(G.time * 1.5 + k.ph) % 2 ? 0.5 : 0;
      out.push({ id: k.id, x, y, dir: Math.abs(vx) > Math.abs(vy) * 0.8 ? (vx < 0 ? 1 : 2) : (vy < 0 ? 3 : 0), anim, moving: anim > 0 });
    }
    return out;
  }
  function tickSkaters(dt) {
    if (G.cave || G.home || (G.area && !G.area.skate)) return;
    const list = G.area ? CITY_SKATERS : SKATERS, R = G.area ? (G.area.skateOval || (G.area.skateOval = ovalOf(G.area.skate))) : RINK;
    const want = skatersOn(), gate = crewGate();
    list.forEach((k, i) => {
      skaterInit(k);
      if (want && k.mode === 'away') { // пора кататься: идут с дороги
        const tg = skPos(k, R, k.t, k.off);
        if (!crewSeen(gate.G.x, gate.G.y) && !crewSeen(tg.x, tg.y) && !crewSeen(gate.R0.x, gate.R0.y)) k.mode = 'on';
        else { const sp = crewSpawn(gate.R0); Object.assign(k, { mode: 'in', x: sp.x, y: sp.y, path: [gate.R0, gate.G, tg], wait: i * 1.6, dir: 0, anim: 0, moving: false }); }
      } else if (!want && (k.mode === 'on' || k.mode === 'in')) { // вечер: уходят домой
        if (k.mode === 'on') { const p = skPos(k, R, k.t, k.off); k.x = p.x; k.y = p.y; k.dir = 3; k.anim = 0; k.moving = false; }
        Object.assign(k, { mode: 'out', path: [gate.G, gate.R0, crewSpawn(gate.R0)], wait: i * 0.8 });
      }
      if (k.mode === 'in' || k.mode === 'out') {
        if (k.wait > 0) { k.wait -= dt; return; }
        if (crewWalk(k, dt, 40)) { if (k.mode === 'in') k.mode = 'on'; else if (crewLeave(k)) k.mode = 'away'; }
        return;
      }
      if (k.mode !== 'on') return;
      const cur = skPos(k, R, k.t, k.off), nt = k.t + k.sp * 0.5 * dt;
      const ok = off => k.r + off > 0.4 && k.r + off < 1.08 && (() => { const n = skPos(k, R, nt, off); return !CV.bodyBlocks(cur.x, cur.y, n.x, n.y, pl); })();
      const back = k.off * Math.max(0, 1 - dt * 0.6), side = 1.4 * dt * (k.r > 0.75 ? -1 : 1);
      const off = [back, k.off, k.off + side, k.off - side].find(ok);
      if (off === undefined) { k.stop = true; return; } // упёрся в героя — ждёт
      k.stop = false; k.t = nt; k.off = off;
    });
  }
  // тела катающихся и ребят на площадке: сквозь них не пройти
  function rinkBodies() {
    if (G.cave || G.home) return [];
    if (G.area) return G.area.skate ? skaters(CITY_SKATERS, G.area.skateOval || (G.area.skateOval = ovalOf(G.area.skate))) : [];
    return skaters().concat(court.kids ? court.kids.filter(k => k.mode !== 'away') : []);
  }
  function onIce() {
    if (G.cave || G.home) return false;
    const tx = Math.floor(pl.x / T), ty = Math.floor((pl.y - 2) / T);
    return G.area ? !!(G.area.isIce && G.area.isIce(tx, ty)) : W.isIce(tx, ty);
  }
  function shavings() { // ледяная крошка из-под коньков
    for (let i = 0; i < 3; i++) G.particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y, vx: (Math.random() - 0.5) * 22 - (pl.vx || 0) * 0.15, vy: -8 - Math.random() * 8, l: 0.3, c: i ? '#ffffff' : '#cfe8f7' });
  }
  // покатался на катке — раз в день +10 энергии
  let skateD = 0;
  function skated(d) {
    const s = CV.state;
    if (s.skateDay === s.day) return;
    skateD += d;
    if (skateD < 350) return;
    skateD = 0; s.skateDay = s.day; s.skates = (s.skates || 0) + 1;
    s.energy = Math.min(100, s.energy + 10);
    ui.toast(_t("Покатался на катке! +10 энергии"), '#5ac8ff'); CV.sfx('ok');
    CV.hud.update(); CV.save();
  }
  /* ---------- лавочки: можно посидеть и отдохнуть ---------- */
  function sitOn(b) {
    pl.sit = { b, area: G.area, t: 0, back: { x: pl.x, y: pl.y } };
    pl.x = b.x + (pl.x < b.x + 15 ? 9 : 21); pl.y = b.sy + 1; // левое или правое место — какое ближе
    pl.dir = 0; pl.vx = pl.vy = 0; pl.moving = false; pl.anim = 0;
    CV.sfx('click');
    if (!CV.state.sitHint) { CV.state.sitHint = 1; ui.toast(_t("Присел на лавочку: энергия понемногу восстанавливается. Встать — E или шаг в сторону"), '#8a5634'); }
  }
  function standUp(dir) {
    const st = pl.sit, b = st.b; pl.sit = null;
    const free = (x, y) => roomAt(G.area ? G.area.blocked : W.blocked, x, y);
    const opts = [[pl.x, b.sy + 7], [b.x - 7, b.sy + 2], [b.x + 37, b.sy + 2], [pl.x, b.y + 1]];
    if (dir === 3) opts.unshift(opts.pop()); // шагнул вверх — встаёшь за лавочкой
    const p = opts.find(([x, y]) => free(x, y)) || [st.back.x, st.back.y];
    pl.x = p[0]; pl.y = p[1]; pl.dir = dir;
  }
  // катки, открытые сейчас на этой карте (только зимой): без коньков на лёд не пускают
  function rinks() {
    if (!CV.frozen() || G.cave || G.home) return [];
    return G.area ? [G.area.rink, G.area.skate].filter(Boolean) : [W.medeu];
  }
  const rinkAt = (x, y) => rinks().some(r => CV.rink.inside(r, x, y));
  function nearRink(b) {
    const cx = b.x + 15, cy = b.sy - 6;
    const M = 64; // лавочки вокруг катка, в том числе у дороги над «Медеу»
    return rinks().some(r => cx > r.x - M && cx < r.x + r.w + M && cy > r.y - M && cy < r.y + r.h + M);
  }
  const SHOE_T = 10; // переобуться — 10 секунд
  function startShoe(on) {
    pl.sit.shoe = { on, t: 0 }; CV.sfx('click');
    ui.toast(on ? _t("Шнуруешь коньки… (10 секунд)") : _t("Снимаешь коньки… (10 секунд)"), '#5ac8ff');
  }
  function tickSit(dt, moved) {
    const st = pl.sit;
    if (st.area !== G.area || G.cave || G.home || G.tr) { pl.sit = null; return; }
    if (moved >= 0) { if (st.shoe) ui.toast(_t("Переобуться не успел"), '#c24470'); return standUp(moved); }
    if (st.shoe) {
      st.shoe.t += dt;
      if (Math.floor(st.shoe.t * 3) !== Math.floor((st.shoe.t - dt) * 3)) CV.sfx('click'); // шнурки
      if (st.shoe.t >= SHOE_T) {
        const s = CV.state; s.onSkates = st.shoe.on; st.shoe = null; CV.save(); CV.sfx('ok');
        ui.toast(s.onSkates ? _t("Коньки надеты! Можно выходить на лёд") : _t("Снова в ботинках"), '#5ac8ff');
      }
    }
    st.t += dt;
    if (st.t >= 4) { // отдых: +1 энергии каждые 4 секунды, пока энергии меньше 60
      st.t = 0; const s = CV.state;
      if (s.energy < 60) { s.energy++; CV.hud.update(); float('bolt', '+1'); }
    }
  }

  /* ---------- «Медеу» вне зимы: стритбол ---------- */
  // те же ребята, только без зимних шапок и в кроссовках; у одного кепка
  const BALLERS = SKATERS.map((k, i) => ({ id: 'baller' + (i + 1), pal: Object.assign({}, k.pal, i === 1 ? { hat: 'cap', hatC: '#2f6fd6', hatL: '#5a90ea', hatD: '#2353a8', skates: false } : { hat: undefined, skates: false }) }));
  const court = { kids: null, ball: { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0 }, holder: 0, hoop: 0, phase: 'loose', t: 0 };
  const courtOn = () => !CV.frozen() && playTime();
  function courtTick(dt) {
    const r = W.medeu, C = court, b = C.ball, H = W.hoops, cx = r.x + r.w / 2, on = courtOn();
    if (G.area || G.cave || G.home) { if (!on) C.kids = null; return; } // пока героя нет в долине, вечером ребята просто расходятся
    const gate = crewGate();
    if (on && !C.kids) { // пришли поиграть: с дороги через северный вход (или уже на месте, если никто не видит)
      const unseen = !crewSeen(gate.G.x, gate.G.y) && !crewSeen(gate.R0.x, gate.R0.y) && !crewSeen(cx, r.y + r.h / 2);
      C.kids = BALLERS.map((k, i) => {
        needChar(k.id, k.pal);
        const tg = { x: r.x + 52 + i * 36, y: r.y + 44 + (i % 2) * 40 }, sp = crewSpawn(gate.R0);
        return unseen ? { id: k.id, x: tg.x, y: tg.y, dir: 0, anim: 0, moving: false, mode: 'play' }
          : { id: k.id, x: sp.x, y: sp.y, dir: 0, anim: 0, moving: false, mode: 'in', path: [gate.R0, gate.G, tg], wait: i * 1.4 };
      });
      b.x = cx; b.y = r.y + r.h / 2 + 10; b.vx = b.vy = b.h = b.vh = 0; C.phase = 'loose'; C.t = 0;
    }
    if (!C.kids) return;
    const walkers = C.kids.filter(k => k.mode === 'in' || k.mode === 'out');
    if (!on) for (const k of C.kids) if (k.mode === 'play' || k.mode === 'in') { k.mode = 'out'; k.path = [gate.G, gate.R0, crewSpawn(gate.R0)]; k.wait = C.kids.indexOf(k) * 0.8; walkers.push(k); }
    for (const k of new Set(walkers)) {
      if (k.wait > 0) { k.wait -= dt; continue; }
      if (crewWalk(k, dt, 40)) { if (k.mode === 'in') k.mode = 'play'; else if (crewLeave(k)) k.mode = 'away'; }
    }
    if (!on) { if (C.kids.every(k => k.mode === 'away')) C.kids = null; return; }
    if (C.kids.some(k => k.mode !== 'play')) return; // играть начинают, когда все в сборе
    const go = (k, tx, ty, sp) => {
      tx = Math.max(r.x + 8, Math.min(r.x + r.w - 8, tx)); ty = Math.max(r.y + 10, Math.min(r.y + r.h - 6, ty));
      const dx = tx - k.x, dy = ty - k.y, d = Math.hypot(dx, dy);
      if (d < 2) { k.moving = false; return true; }
      const st = Math.min(d, sp * dt);
      if (CV.bodyBlocks(k.x, k.y, k.x + dx / d * Math.max(st, 2), k.y + dy / d * Math.max(st, 2), pl)) { k.moving = false; k.bt = (k.bt || 0) + dt; k.dir = faceOf(k, pl); return false; } // герой мешает — ждёт
      k.x += dx / d * st; k.y += dy / d * st; k.moving = true; k.anim += dt * 8; k.bt = 0;
      k.dir = dirOf(dx, dy);
      return false;
    };
    const near = Math.hypot(pl.x - b.x, pl.y - b.y) < 160;
    C.t += dt;
    if (C.phase === 'dribble') { // ведёт мяч к кольцу, остальные опекают
      const h = C.kids[C.holder], hp = H[C.hoop];
      C.kids.forEach((k, i) => {
        if (i === C.holder) return;
        if (i === (C.holder + 1) % 3) go(k, (h.x + hp.x) / 2, (h.y + hp.y) / 2 + 6, 40); // защитник между игроком и кольцом
        else go(k, hp.x + hp.dir * 44, hp.y + (h.y < hp.y ? 30 : -30), 34);             // третий ждёт подбора
      });
      if (go(h, C.spot.x, C.spot.y, 44) || h.bt > 0.8 || C.t > 5) { // не дошёл до точки (мешают) — бросает издалека
        h.dir = hp.x < h.x ? 1 : 2; h.moving = false;
        C.phase = 'shot'; C.t = 0; C.from = { x: h.x, y: h.y, h: 16 }; C.made = Math.random() < 0.6;
      } else { b.x = h.x + (h.dir === 1 ? -6 : h.dir === 2 ? 6 : 5); b.y = h.y + 1; b.h = Math.abs(Math.sin(C.t * 9)) * 9; }
    } else if (C.phase === 'shot') {
      const hp = H[C.hoop], f = C.from, p = Math.min(1, C.t / 0.85);
      b.x = f.x + (hp.x - f.x) * p; b.y = f.y + (hp.y - f.y) * p; b.h = f.h + (hp.h - f.h) * p + Math.sin(p * Math.PI) * 26;
      if (p >= 1) {
        if (C.made) { b.vx = b.vy = b.vh = 0; b.h = hp.h - 3; G.sparkle(hp.x, hp.y - hp.h, ['#f08a3a', '#ffffff', P.yellowL], 10); if (near) CV.sfx('coin'); }
        else { b.vx = hp.dir * (30 + Math.random() * 30); b.vy = (Math.random() - 0.5) * 50; b.vh = 45; if (near) CV.sfx('click'); }
        C.phase = 'loose'; C.t = 0;
      }
    } else { // мяч ничей: все бегут подбирать
      b.x += b.vx * dt; b.y += b.vy * dt;
      const fr = Math.max(0, 1 - 1.4 * dt); b.vx *= fr; b.vy *= fr;
      b.vh -= 220 * dt; b.h += b.vh * dt; if (b.h < 0) { b.h = 0; b.vh = Math.abs(b.vh) > 20 ? -b.vh * 0.55 : 0; }
      if (b.x < r.x + 4 || b.x > r.x + r.w - 4) { b.x = Math.max(r.x + 4, Math.min(r.x + r.w - 4, b.x)); b.vx = -b.vx * 0.5; }
      if (b.y < r.y + 6 || b.y > r.y + r.h - 3) { b.y = Math.max(r.y + 6, Math.min(r.y + r.h - 3, b.y)); b.vy = -b.vy * 0.5; }
      const hd = Math.hypot(b.x - pl.x, b.y - pl.y);
      if (C.t > 1.5 && hd < 14 && b.h < 2 && Math.hypot(b.vx, b.vy) < 10) { // мяч под ногами у героя — выкатывается к ребятам
        const ax = (b.x - pl.x) || (cx - pl.x) || 1, ay = (b.y - pl.y) || 1, al = Math.hypot(ax, ay);
        b.vx = ax / al * 60; b.vy = ay / al * 60; C.t = 0.4;
      }
      let best = -1, bd = 1e9;
      C.kids.forEach((k, i) => { const d = Math.hypot(k.x - b.x, k.y - b.y); if (d < bd) { bd = d; best = i; } go(k, b.x, b.y + 2, i === best ? 46 : 30); });
      if (C.t > 0.4 && bd < 7 && b.h < 8) { // подобрал — атакует дальнее кольцо
        C.holder = best; C.hoop = b.x < cx ? 1 : 0; C.phase = 'dribble'; C.t = 0;
        const hp = H[C.hoop]; C.spot = { x: hp.x + hp.dir * (34 + Math.random() * 30), y: hp.y + (Math.random() - 0.5) * 56 };
      }
    }
  }
  function drawBasketball(X, Y, H) { // мяч: тень на земле, сам мяч на высоте H
    G.shadowAt(X, Y, 3);
    lx.fillStyle = P.ol; lx.fillRect(X - 2, Y - 6 - H, 5, 6); lx.fillRect(X - 3, Y - 5 - H, 7, 4);
    lx.fillStyle = '#f08a3a'; lx.fillRect(X - 2, Y - 5 - H, 5, 4); lx.fillRect(X - 1, Y - 6 - H + 1, 3, 4);
    lx.fillStyle = '#8a3a10'; lx.fillRect(X, Y - 5 - H, 1, 4); lx.fillRect(X - 2, Y - 3 - H, 5, 1);
    lx.fillStyle = '#ffb070'; lx.fillRect(X - 1, Y - 5 - H, 1, 1);
  }
  // бросок героя: мяч летит дугой к кольцу; первое попадание за день — +10 энергии
  function throwBall(hp) {
    if (pl.shot || !CV.useEnergy(1)) return; // бросок стоит 1 энергию
    faceTo(hp);
    pl.shot = { hp, t: 0, from: { x: pl.x + (hp.x < pl.x ? -4 : 4), y: pl.y, h: 16 }, made: Math.random() < 0.55 };
    CV.sfx('click');
  }
  function shotPos(sh) {
    const hp = sh.hp, f = sh.from, p = Math.min(1, sh.t / 0.85);
    if (sh.t < 0.85) return { x: f.x + (hp.x - f.x) * p, y: f.y + (hp.y - f.y) * p, h: f.h + (hp.h - f.h) * p + Math.sin(p * Math.PI) * 26 };
    const q = Math.min(1, (sh.t - 0.85) / 0.45);
    if (sh.made) return { x: hp.x, y: hp.y, h: Math.max(0, (hp.h - 3) * (1 - q * q)) };              // проскочил сквозь сетку
    return { x: hp.x + hp.dir * 26 * q, y: hp.y + 6 * q, h: Math.max(0, hp.h + Math.sin(q * Math.PI) * 10 - hp.h * q) }; // отскочил от дужки
  }
  function tickShot(dt) {
    const sh = pl.shot, t0 = sh.t; sh.t += dt;
    if (t0 < 0.85 && sh.t >= 0.85) {
      const s = CV.state, hp = sh.hp;
      if (!sh.made) { CV.sfx('click'); float(null, _t("Мимо!"), '#ffffff'); }
      else {
        G.sparkle(hp.x, hp.y - hp.h, ['#f08a3a', '#ffffff', P.yellowL], 12); CV.sfx('coin');
        if (s.hoopDay !== s.day) { s.hoopDay = s.day; s.hoops = (s.hoops || 0) + 1; s.energy = Math.min(100, s.energy + 10); ui.toast(_t("Попал в кольцо! +10 энергии"), '#f08a3a'); CV.hud.update(); CV.save(); }
        else float(null, _t("Попал!"), P.yellowL);
      }
    }
    if (sh.t >= 1.3 || G.area || G.cave || G.home) pl.shot = null;
  }
  function dust() { // облачко пыли из-под ног: на улице — земля или снег, дома — опилки, в шахте — каменная крошка
    const c = G.home ? '#e9c39a' : G.cave ? '#9a8e80' : CV.season().id === 'winter' ? '#ffffff' : '#d8c49a';
    for (let i = 0; i < 2; i++) G.particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y, vx: (Math.random() - 0.5) * 16 - DIRV[pl.dir][0] * 10, vy: -12 - Math.random() * 10, l: 0.28, c });
  }
  function tickAct(dt) {
    const a = pl.act, p0 = a.t / a.d;
    a.t += dt;
    const p = a.t / a.d;
    if (a.k === 'eat') { // три укуса: хруст и крошки
      for (const b of [0.36, 0.56, 0.76]) if (p0 < b && p >= b) {
        a.b++; CV.sfx('click');
        const col = a.item === 'nan' ? '#e8b060' : '#f2c45a';
        for (let i = 0; i < 5; i++) G.particles.push({ x: pl.x + (Math.random() - 0.5) * 6, y: pl.y - 13, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 25, l: 0.5, c: i % 2 ? col : '#c98a3a' });
      }
      if (p0 < 0.86 && p >= 0.86) for (let i = 0; i < 6; i++) G.particles.push({ x: pl.x + (Math.random() - 0.5) * 14, y: pl.y - 22, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 20, l: 0.6, c: i % 2 ? P.yellowL : P.pinkL });
    }
    if (a.k === 'water' && Math.floor(a.t * 20) !== Math.floor((a.t - dt) * 20) && p > 0.2 && p < 0.85) {
      const d = DIRV[pl.dir];
      G.particles.push({ x: pl.x + d[0] * 15 + (d[0] ? 0 : 7), y: pl.y - 7 + d[1] * 6, vx: d[0] * 12 + (Math.random() - 0.5) * 8, vy: 10, l: 0.35, c: Math.random() < 0.5 ? P.waterL : '#93d3f7' });
    }
    if (a.t >= a.d) { pl.act = null; if (a.end) a.end(); }
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    CITY_SKATERS, ovalOf, skaters, tickSkaters, rinkBodies, onIce, shavings, skated, sitOn, standUp, rinkAt, nearRink, SHOE_T, startShoe, tickSit,
    court, courtOn, courtTick, drawBasketball, throwBall, shotPos, tickShot, dust, tickAct,
  });
};
