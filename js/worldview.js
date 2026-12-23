/* CapEdu Valley — отрисовка долины: персонажи, предметы, дороги, свет в окнах, сумерки.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.worldView = function (G) {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P, ui = CV.ui;
  const {
    pl, cam, lx, gx, occlude, SHOE_T, DIRV, pet, glowC, seasonal, icy, roadDecor, roofVar, NPCS, skaters, court, courtOn, shotPos, drawBasketball,
    awake, workLit,
  } = G;

  /* ---------- отрисовка мира ---------- */
  const shadow = (x, y, w) => G.shadowAt(Math.round(x), Math.round(y), w);
  // yo — подпрыгнул (отрицательное) или присел (положительное): при приседании спрайт сжимается, ноги остаются на земле
  // одежда по сезону (дома — домашняя): готовые наряды кешируются прямо на наборе кадров
  function dress(fr, skates) {
    if (!fr || !fr.pal || fr.pal.dressed || G.home) return fr;
    const se = fr.pal.noSeason ? 'spring' : CV.season().id; // в шкафу можно выключить сезонную одежду
    if (se === 'spring' && !skates) return fr;
    const key = '_w' + se + (skates ? 'S' : '');
    return fr[key] || (fr[key] = CV.makeCharacter(CV.wardrobe(fr.pal, se, skates)));
  }
  const heroFrames = () => dress(CV.clothes.frames(), !!CV.state.onSkates); // одежда из шкафа
  function rinkGate() { // без коньков на каток не пускают
    if (!(pl.gateT > G.time)) { pl.gateT = G.time + 3; ui.toast(_t("На лёд — только в коньках. Переобуйся на лавочке у катка"), '#5ac8ff'); }
    return true;
  }
  // поза с зонтом: левая рука поднята и держит ручку (кадры строятся один раз на персонажа и сезон)
  const umbFrames = fr => fr._umb || (fr._umb = CV.makeCharacter(Object.assign({}, fr.pal, { umb: true })));
  function drawChar(frames, x, y, dir, moving, anim, yo, umb) {
    frames = dress(frames);
    if (umb && frames.pal) frames = umbFrames(frames);
    const f = moving ? [1, 0, 2, 0][Math.floor(anim) % 4] : 0, img = frames[dir][f];
    yo = Math.round(yo || 0);
    shadow(x - cam.x, y - cam.y, yo < 0 ? 6 + yo / 3 : 6);
    const X = Math.round(x - 9 - cam.x), Y = Math.round(y - 25 - cam.y);
    if (yo > 0) { lx.drawImage(img, X, Y + yo, img.width, img.height - yo); if (G.glowOn) { gx.globalCompositeOperation = 'destination-out'; gx.drawImage(img, X, Y + yo, img.width, img.height - yo); } return; }
    lx.drawImage(img, X, Y + yo);
    occlude(img, X, Y + yo);
  }
  // хоккейная клюшка в руках: древко от рук к льду, крюк с чёрной обмоткой (для взгляда вверх рисуется за спиной)
  function drawStick(x, y, dir) {
    const X = Math.round(x - cam.x), Y = Math.round(y - cam.y);
    const [ax, ay, bx, by, hx, hw] = dir === 2 ? [4, -12, 9, -1, 9, 5] : dir === 1 ? [-4, -12, -9, -1, -13, 5] : dir === 0 ? [5, -12, 6, 1, 3, 5] : [-5, -13, -6, -3, -9, 5];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let i = 0; i <= n; i++) {
      const px = X + Math.round(ax + (bx - ax) * i / n), py = Y + Math.round(ay + (by - ay) * i / n);
      lx.fillStyle = P.ol; lx.fillRect(px - 1, py, 3, 1);
      lx.fillStyle = i < 3 ? '#2b2b38' : '#d8a860'; lx.fillRect(px, py, 1, 1);
    }
    lx.fillStyle = P.ol; lx.fillRect(X + hx - 1, Y + by - 1, hw + 2, 3);
    lx.fillStyle = '#2b2b38'; lx.fillRect(X + hx, Y + by, hw, 1);
  }
  function drawPlayer() {
    if (pl.ride) return; // сидит в вагоне
    const a = pl.act, dz = pl.dizzy > 0;
    if (a && a.k === 'sleep') return drawSleep(a);
    if (pl.sit) { // сидит на лавочке
      const img = heroFrames().sit, X = Math.round(pl.x - 9 - cam.x), Y = Math.round(pl.y - 26 - cam.y); // таз на сиденье, ноги свисают
      lx.drawImage(img, X, Y); occlude(img, X, Y);
      const sh = pl.sit.shoe;
      if (sh) { // переобувается: полоска над головой и руки к ботинкам
        const k = Math.min(1, sh.t / SHOE_T), bx = X - 1, by = Y - 6;
        lx.fillStyle = P.ol; lx.fillRect(bx, by, 20, 4);
        lx.fillStyle = '#3a3346'; lx.fillRect(bx + 1, by + 1, 18, 2);
        lx.fillStyle = '#5ac8ff'; lx.fillRect(bx + 1, by + 1, Math.round(18 * k), 2);
        if (Math.floor(G.time * 4) % 2) { lx.fillStyle = '#f4f4f4'; lx.fillRect(X + 6, Y + 23, 2, 1); lx.fillRect(X + 11, Y + 23, 2, 1); } // шнурки мелькают
      }
      return;
    }
    let dir = dz && pl.dizzy > 0.7 ? [0, 2, 3, 1][Math.floor(G.time * 12) % 4] : pl.dir, yo = 0;
    const p = a ? Math.min(1, a.t / a.d) : 0;
    if (a && (a.k === 'eat' || a.k === 'lift')) dir = 0;
    if (a && a.k === 'eat' && p > 0.3 && p < 0.85) yo = Math.floor(G.time * 12) % 2; // жуёт
    if (a && a.k === 'plant') yo = Math.round(Math.sin(p * Math.PI) * 4);         // присел к земле
    if (a && a.k === 'water') yo = p > 0.15 && p < 0.85 ? 1 : 0;
    if (a && a.k === 'lift') yo = p < 0.3 ? -Math.round(Math.sin(p / 0.3 * Math.PI) * 4) : 0;
    if (pl.cheer > 0) yo -= Math.abs(Math.sin((0.9 - pl.cheer) / 0.9 * Math.PI * 2)) * 6; // два прыжка от радости
    // лейку держим в руке сбоку, поэтому когда смотрим вверх — рисуем её до героя
    if (a && a.k === 'water' && pl.dir === 3) drawActTool(a, p);
    const stick = !a && G.area && G.area.rink && CV.frozen() && CV.rink.inside(G.area.rink, pl.x, pl.y); // на хоккейной площадке у героя клюшка
    if (stick && dir === 3) drawStick(pl.x, pl.y + yo, 3);
    const umbMe = !a && !pl.swing && yo === 0 && !stick && G.rainHere();
    drawChar(heroFrames(), pl.x, pl.y, dir, pl.moving, pl.anim, yo, umbMe);
    if (stick && dir !== 3) drawStick(pl.x, pl.y + Math.min(0, yo), dir);
    if (umbMe) G.umbrella({ id: 'me', x: pl.x, y: pl.y, dir });
    if (a && !(a.k === 'water' && pl.dir === 3)) drawActTool(a, p, yo);
    if (pl.swing > 0) G.drawSwing();
    if (dz) G.dizzyStars(pl.x - cam.x, pl.y - 30 - cam.y);
    if (pl.cheer > 0) {
      const k = 0.9 - pl.cheer;
      for (let i = 0; i < 6; i++) {
        const an = i / 6 * Math.PI * 2 + k * 4, r = 8 + k * 12;
        lx.fillStyle = i % 2 ? P.yellowL : P.white;
        lx.fillRect(Math.round(pl.x + Math.cos(an) * r - cam.x), Math.round(pl.y - 14 + Math.sin(an) * r * 0.7 - cam.y), 1, 1);
      }
    }
  }
  function drawActTool(a, p, yo) {
    const X = Math.round(pl.x - cam.x), Y = Math.round(pl.y - cam.y) + (yo > 0 ? yo : 0), d = DIRV[pl.dir];
    if (a.k === 'eat') {
      const ic = CV.icons[CV.itemIcon(a.item)];
      if (p > 0.88) return;
      const rise = Math.min(1, p / 0.22), y = Math.round(Y - 6 - rise * 9 + (yo > 0 ? -yo : 0));
      const sw = Math.round(ic.width * (1 - a.b * 0.22)); // каждый укус откусывает правый край
      lx.drawImage(ic, 0, 0, sw, ic.height, X - 6, y - 2, Math.round(sw * 0.75), 12);
    } else if (a.k === 'plant' && !a.pat) {
      const fx = X + d[0] * 9 + (d[0] ? 0 : 4), gy = Y + d[1] * 5;
      for (let i = 0; i < 3; i++) {
        const t = (p - 0.25 - i * 0.12) / 0.3;
        if (t < 0 || t > 1) continue;
        lx.fillStyle = i % 2 ? P.woodD : '#e8c07a';
        lx.fillRect(fx + i * 2 - 2, Math.round(gy - 11 + t * t * 12), 1, 1);
      }
    } else if (a.k === 'water') {
      // лейка в руке сбоку, носиком вперёд; при наклоне носик опускается, из него капает
      const side = pl.dir === 1 ? -1 : 1, tilt = p > 0.15 && p < 0.85 ? 2 : 0;
      const cx = X + (pl.dir === 1 ? -11 : pl.dir === 2 ? 5 : side * 6), cy = Y - 12;
      const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(side > 0 ? cx + x : cx + 6 - x - w, cy + y, w, h); };
      px(-1, -1, 8, 8, P.ol); px(0, 0, 6, 6, P.teal); px(0, 0, 6, 1, P.tealL); px(0, 5, 6, 1, P.tealD);
      px(1, -3, 4, 1, P.ol); px(1, -3, 1, 3, P.ol); px(4, -3, 1, 3, P.ol);             // ручка
      px(6, 1, 2, 2, P.tealD); px(8, 0 + tilt, 2, 2, P.tealD); px(10, -1 + tilt * 2, 1, 2, P.tealL); // носик
    } else if (a.k === 'lift') {
      const ic = CV.icons[CV.itemIcon(a.item)], rise = Math.min(1, p / 0.25);
      const y = Math.round(Y - 25 - 4 - rise * 12) + (yo < 0 ? yo : 0);
      lx.globalAlpha = p > 0.85 ? (1 - p) / 0.15 : 1;
      lx.drawImage(ic, X - 8, y);
      lx.globalAlpha = 1;
      if (p > 0.25 && p < 0.9) for (let i = 0; i < 4; i++) { // искорки вокруг находки
        const an = i * Math.PI / 2 + G.time * 3, r = 11 + Math.sin(G.time * 9 + i) * 1.5;
        lx.fillStyle = i % 2 ? P.yellowL : P.white;
        lx.fillRect(Math.round(X + Math.cos(an) * r), Math.round(y + 8 + Math.sin(an) * r), 1, 1);
      }
    }
  }
  function drawSleep(a) { // голова на подушке, одеяло, улетающие «z»
    const p = a.t / a.d, img = CV.clothes.frames()[0][0];
    if (G.home) {
      lx.drawImage(img, 0, 0, img.width, 11, 17 - cam.x, 30 - cam.y, img.width, 11);
      lx.fillStyle = P.orange; lx.fillRect(11 - cam.x, 41 - cam.y, 30, 3); lx.fillStyle = P.orangeL; lx.fillRect(11 - cam.x, 41 - cam.y, 30, 1);
      lx.fillStyle = P.ol; lx.fillRect(11 - cam.x, 40 - cam.y, 30, 1);
    } else drawChar(heroFrames(), pl.x, pl.y, 0, false, 0);
    const bx = G.home ? 34 : pl.x + 4, by = G.home ? 28 : pl.y - 26;
    for (let i = 0; i < 3; i++) {
      const t = p * 1.6 - i * 0.35;
      if (t < 0 || t > 1) continue;
      const z = 3 + i, x = Math.round(bx + i * 5 + Math.sin(t * 6) * 2 - cam.x), y = Math.round(by - t * 14 - i * 3 - cam.y);
      for (const [o, c] of [[1, P.ol], [0, '#fff']]) { // буква «z» с тенью
        lx.fillStyle = c;
        lx.fillRect(x + o, y + o, z, 1); lx.fillRect(x + o, y + z - 1 + o, z, 1);
        for (let k = 1; k < z - 1; k++) lx.fillRect(x + z - 1 - k + o, y + k + o, 1, 1);
      }
    }
  }

  /* общие части всех сцен */
  // камера идёт за героем; если карта меньше экрана — карта стоит по центру
  function follow(w, h) {
    cam.x = Math.round(G.VW >= w ? (w - G.VW) / 2 : Math.max(0, Math.min(w - G.VW, pl.x - G.VW / 2)));
    cam.y = Math.round(G.VH >= h ? (h - G.VH) / 2 : Math.max(0, Math.min(h - G.VH, pl.y - 10 - G.VH / 2)));
  }
  // герой и Байт встают в очередь отрисовки; очередь сортируется по глубине (чем ниже на экране, тем позже)
  function byDepth(list) {
    list.push({ sy: pl.y, player: true });
    if (CV.state.pet && (!CV.hide.on() || (!G.cave && !G.home && !G.area))) list.push({ sy: pet.y, pet: true }); // спрятавшийся Байт — только в долине
    return list.sort((a, b) => a.sy - b.sy);
  }
  const drawParticles = () => { for (const p of G.particles) { lx.fillStyle = p.c; lx.fillRect(Math.round(p.x - cam.x), Math.round(p.y - cam.y), 1, 1); } };
  // блик на воде: вспыхивает и гаснет у каждой клетки в свой момент
  function waterGlint(tx, ty) {
    const ph = Math.sin(G.time * 2 + tx * 1.7 + ty * 2.3);
    if (ph > 0.6) { lx.fillStyle = P.waterL; lx.fillRect(tx * T + 5 + (ty % 3) * 2 - cam.x, ty * T + 7 - cam.y, ph > 0.85 ? 3 : 2, 1); }
  }
  // объект (с запасом в 4 пикселя) попадает на экран; зимняя ёлка выше фонтана на 36 пикселей
  const onScreen = o => !(o.x - cam.x > G.VW + 4 || o.x + o.img.width - cam.x < -4 || o.y - (o.kind === 'fountain' ? 36 : 0) - cam.y > G.VH + 4 || o.y + o.img.height - cam.y < -4);
  // слой ночного света: чистый, размером с экран
  function glowStart() {
    if (glowC.width !== G.VW || glowC.height !== G.VH) { glowC.width = G.VW; glowC.height = G.VH; }
    gx.globalCompositeOperation = 'source-over'; gx.globalAlpha = 1; gx.clearRect(0, 0, G.VW, G.VH);
  }
  const WARM = '#ffd26e', LAMP = '#ffe9a0';
  const glowRect = (c, x, y, w, h) => { gx.globalCompositeOperation = 'source-over'; gx.fillStyle = c; gx.fillRect(Math.round(x - cam.x), Math.round(y - cam.y), w, h); };
  // окна домов относительно левого верхнего угла картинки: [x, y, ширина, высота]
  const BIG_WIN = [[19, 57, 12, 10], [65, 57, 12, 10]], HUT_WIN = [[11, 42, 10, 8], [43, 42, 10, 8]];
  const winAt = (o, rects) => rects.map(([x, y, w, h]) => [o.x + x, o.y + y, w, h]);
  // ночью горят окна wins и фонари; всё остальное заслоняет собой свет позади
  function objLight(o, oimg, wins) {
    if (G.glowOn && wins) for (const [x, y, w, h] of wins) glowRect(WARM, x, y, w, h);
    else if (G.glowOn && o.kind === 'lamp') glowRect(LAMP, o.x + 2, o.y + 3, 6, 5);
    else occlude(oimg, o.x - cam.x, o.y - cam.y);
  }
  // жёлтый «!» над тем, кто ждёт героя (bx, by — уже на экране)
  function questMark(bx, by) {
    lx.fillStyle = P.ol; lx.fillRect(bx - 3, by - 1, 6, 11);
    lx.fillStyle = P.yellow; lx.fillRect(bx - 2, by, 4, 6); lx.fillRect(bx - 2, by + 7, 4, 2);
  }
  // ментор: полупрозрачный, когда уходит домой; за работой; с зонтом в дождь; с меткой урока или «!»
  function drawMentor(n, need) {
    lx.globalAlpha = n.vis == null ? 1 : n.vis;
    drawChar(CV.chars[n.id], n.x, n.y, n.dir, n.moving, n.anim, 0, G.rainHere());
    if (!n.moving && !n.busy) G.drawMentorJob(n);
    G.umbrella(n);
    if (CV.course.wants(n.id)) G.courseMark(n);
    else if (need) questMark(Math.round(n.x - cam.x), Math.round(n.y - 36 - cam.y + Math.sin(G.time * 5) * 1.5));
    lx.globalAlpha = 1;
  }
  // земля карты в своём сезоне; ice — клетки воды, которые зимой замерзают
  function ground(img, se, ice) { const g = seasonal(img, se, true); lx.drawImage(ice ? icy(g, ice) : g, -cam.x, -cam.y); }
  // дороги: снег, листва, лужи (в дождь по ним идут круги)
  function roads(...a) { const rd = roadDecor(...a); if (rd) { lx.drawImage(rd.img, -cam.x, -cam.y); G.puddleRipples(rd); } }
  const rainOr = se => CV.life.rain() ? CV.life.drawRain(lx, G.VW, G.VH, G.time, cam) : G.weather(se); // дождь или погода сезона
  // обычный предмет карты в своём сезоне: снег и сосульки на крыше, весной капель; лодка качается на волнах
  const SEASONAL = { tree: 1, bush: 1, cave: 1 };
  function drawObj(o, se) {
    const rv = o.img.roofKind ? roofVar(o.img, se) : null;
    const img = rv ? rv.img : SEASONAL[o.kind] ? seasonal(o.img, se) : o.img;
    lx.drawImage(img, Math.round(o.x - cam.x), Math.round(o.y - cam.y) + (o.kind === 'boat' ? Math.round(Math.sin(G.time * 1.6)) : 0));
    G.roofDrips(rv, o);
    return img;
  }
  const drawSkater = k => drawChar(CV.chars[k.id], k.x, k.y, k.dir, k.moving !== undefined ? k.moving : k.anim > 0, k.anim);
  // зимой всё чуть голубее
  const frost = se => { if (se === 'winter') { lx.fillStyle = 'rgba(200,220,255,.10)'; lx.fillRect(0, 0, G.VW, G.VH); } };
  // сумерки с 16:30 (гуще к ночи) и предрассветная синева до 7:30
  function dusk(m) {
    let a = 0;
    if (m > 16.5) a = Math.min(0.55, (m - 16.5) / 5.5 * 0.55);
    if (m < 7.5) a = Math.max(0, (7.5 - m) / 1.5 * 0.25);
    if (a > 0) { lx.fillStyle = `rgba(30,25,80,${a})`; lx.fillRect(0, 0, G.VW, G.VH); }
  }
  // тёплые окна поверх темноты — разгораются с 17:30
  const windowsGlow = m => { if (m > 17.5) { lx.globalAlpha = Math.min(0.75, (m - 17.5) / 2); lx.drawImage(glowC, 0, 0); lx.globalAlpha = 1; } };

  function renderWorld() {
    if (G.area) return G.renderArea();
    if (G.cave) return G.renderCave();
    if (G.home) return G.renderHome();
    const s = CV.state;
    follow(CV.MW * T, CV.MH * T);
    lx.fillStyle = '#3f8a35'; lx.fillRect(0, 0, G.VW, G.VH);
    const seNow = CV.season().id;
    ground(W.groundCanvas, seNow, seNow === 'winter' && W.pondTiles);
    roads('valley', W.tileAt, CV.MW, CV.MH, seNow, CV.life.puddles(), G.beachTile, W.plaza);
    // «Медеу»: зимой каток, в остальные сезоны — стритбольная площадка
    lx.drawImage(W.medeuImg[seNow === 'winter' ? 'winter' : 'warm'], W.medeu.x - 4 - cam.x, W.medeu.y - 4 - cam.y);
    W.medeuLabel.text = seNow === 'winter' ? _t("Каток «Медеу»") : _t("«Медеу» · стритбол");
    W.medeuLabel.color = seNow === 'winter' ? '#2f6fd6' : '#d06a1a';
    // блики на воде (на льду — редкие искры)
    const vx0 = cam.x / T - 1, vx1 = (cam.x + G.VW) / T + 1, vy0 = cam.y / T - 1, vy1 = (cam.y + G.VH) / T + 1;
    for (const [tx, ty] of W.waterTiles) {
      if (tx < vx0 || tx > vx1 || ty < vy0 || ty > vy1) continue;
      if (seNow === 'winter' && !W.sea[ty * CV.MW + tx]) G.iceGlint(tx, ty); else waterGlint(tx, ty);
    }
    if (seNow === 'winter') for (let ty = W.medeu.y / T; ty < (W.medeu.y + W.medeu.h) / T; ty++) for (let tx = W.medeu.x / T; tx < (W.medeu.x + W.medeu.w) / T; tx++) if (tx > vx0 && tx < vx1 && ty > vy0 && ty < vy1) G.iceGlint(tx, ty);
    // прибой: пена набегает на пляж и откатывается
    for (const [tx, ty, side] of W.surf) {
      if (tx < vx0 || tx > vx1 || ty < vy0 || ty > vy1) continue;
      const w = Math.sin(G.time * 1.3 + (side ? tx : ty) * 0.5), off = Math.round((w + 1) * 2.5);
      lx.fillStyle = `rgba(255,255,255,${0.35 + w * 0.25})`;
      if (side === 0) { lx.fillRect(tx * T + 3 + off - cam.x, ty * T - cam.y, 1, T); if (w > 0.3) lx.fillRect(tx * T + 5 + off - cam.x, ty * T + 4 - cam.y, 1, 8); }
      else { lx.fillRect(tx * T - cam.x, ty * T + 12 - off - cam.y, T, 1); if (w > 0.3) lx.fillRect(tx * T + 4 - cam.x, ty * T + 10 - off - cam.y, 8, 1); }
    }
    // грядки
    W.plots.forEach((p, i) => lx.drawImage(s.plots[i].wet ? CV.spr.plotWet : CV.spr.plotDry, p.tx * T - cam.x, p.ty * T - cam.y));
    // объекты по глубине
    const list = [];
    for (const o of W.objects) {
      if (o.kind === 'rock') { const rk = W.rocks.find(r => r.obj === o); if (rk && rk.broken) continue; }
      if (o.kind === 'boat' && !s.git) continue;
      if ((o.winter && seNow !== 'winter') || (o.warm && seNow === 'winter')) continue; // бортики катка или забор площадки
      if (onScreen(o)) list.push(o);
    }
    W.plots.forEach((p, i) => { const st = s.plots[i]; if (st.s >= 0) list.push({ img: (st.k === 'rare' ? CV.spr.cropsRare : CV.spr.crops)[st.s], x: p.tx * T, y: p.ty * T - 10, sy: p.ty * T + 13, crop: st.s }); });
    G.glowOn = s.minutes / 60 > 17.5;
    if (G.glowOn) { glowStart(); G.lampPools(W.objects); G.floodlight(W.medeu); }
    for (const n of NPCS) if (n.vis !== 0) list.push({ sy: n.y, npc: n });
    const fh = CV.holiday(); if (fh) list.push({ sy: CV.fest.spot().y, fest: fh });
    for (const v of CV.village.list) if (!v.inside && v.x - cam.x > -30 && v.x - cam.x < G.VW + 30 && v.y - cam.y > -10 && v.y - cam.y < G.VH + 40) { list.push({ sy: v.y, vil: v }); if (v.act === 'water' && v.flower) list.push({ sy: v.flower.y + 1, stream: v }); } // струя поверх клумбы
    if (W.orePile && W.orePile.n > 0) list.push({ sy: W.orePile.y, ore: true });
    for (const k of skaters()) list.push({ sy: k.y, skater: k });
    if (court.kids) for (const k of court.kids) if (k.mode !== 'away') list.push({ sy: k.y, skater: k });
    if (courtOn() && court.kids) list.push({ sy: court.ball.y + 0.5, bball: court.ball });
    if (pl.shot) { const b = shotPos(pl.shot); list.push({ sy: b.y + 0.5, bball: b }); }
    for (const o of byDepth(list)) {
      if (o.player) drawPlayer();
      else if (o.pet) G.drawPet();
      else if (o.vil) G.drawVillager(o.vil);
      else if (o.stream) G.waterStream(o.stream);
      else if (o.ore) G.drawOre();
      else if (o.skater) drawSkater(o.skater);
      else if (o.bball) drawBasketball(Math.round(o.bball.x - cam.x), Math.round(o.bball.y - cam.y), Math.round(o.bball.h));
      else if (o.fest) CV.fest.prop(lx, cam, G.time, o.fest);
      else if (o.npc) { // «!» — к ментору пора подойти: сначала к Айдару, потом к остальным
        const n = o.npc;
        drawMentor(n, n.id === 'aidar' ? (!s.talked.aidar || (CV.fullstackOpen() && !s.demoDone)) : (s.talked.aidar && !s.talked[n.id]));
      } else {
        const tg = o.kind === 'tree' ? CV.village.treeGrow(o) : -1;
        if (o.shadow && tg < 0 && !o.fall) shadow(o.x + o.img.width / 2 - cam.x, o.sy - 1 - cam.y, o.shadow);
        if (o.kind === 'kiosk') { // за прилавком стоит торговец Бахыт
          lx.drawImage(CV.spr.kioskBack, Math.round(o.x - cam.x), Math.round(o.y - cam.y));
          occlude(CV.spr.kioskBack, o.x - cam.x, o.y - cam.y);
          const near = Math.hypot(pl.x - W.kiosk.x, pl.y - W.kiosk.y) < 50;
          const fr = near && Math.floor(G.time * 3) % 6 < 3 ? dress(CV.chars.trader).wave[Math.floor(G.time * 6) % 2] : dress(CV.chars.trader)[0][0];
          lx.drawImage(fr, Math.round(o.x + 19 - cam.x), Math.round(o.y + 10 + (Math.floor(G.time * 1.5) % 4 === 0 ? 1 : 0) - cam.y));
        }
        let oimg;
        if (o.kind === 'tree') { oimg = seasonal(o.img, seNow); if (!G.drawTree(o, oimg, tg)) continue; if (seNow === 'autumn' && tg < 0 && !o.fall) G.leafFall(o); }
        else if (o.bed) { G.drawBed(o); continue; }
        else if (o.crop != null) { G.drawCrop(o); continue; }
        else if (o.kind === 'fountain' && seNow === 'winter') { G.drawYolka(o); continue; }
        else oimg = drawObj(o, seNow);
        // окна светятся, пока хозяин дома и не спит; у больших зданий — пока там работают
        const bld = W.buildings[o.kind];
        const owner = o.hut && CV.village.list.find(v => v.id === o.hut.id);
        objLight(o, oimg, owner && owner.inside === 'home' && awake(owner.bed) ? o.hut.win
          : bld && bld.x === o.x && bld.y === o.y && workLit(o.kind) ? winAt(o, BIG_WIN) : null);
        if (G.glowOn && o.kind === 'cave') glowRect(WARM, o.x + 56, o.y + 33, 7, 8);
        if (o.kind === 'mine') G.drawMineLights(o);
        if (o.kind === 'fountain') { G.drawSpray(o); G.fountainGifts(o, seNow); }
        if (o.kind === 'terminal') G.drawTerminal(o, s);
      }
    }
    if (fh) CV.fest.overlay(lx, cam, G.time, fh, G.VW, G.VH); // флажки над фонтаном и салют
    drawParticles();
    // сезон: оттенок и погода
    const se = CV.season().id, m = s.minutes / 60;
    frost(se);
    rainOr(se);
    if (CV.life.rainbow()) CV.life.drawRainbow(lx, G.VW, G.VH, cam);
    if (CV.herbarium) CV.herbarium.draw(lx, cam, G.time);
    CV.wevents.draw(lx, cam, G.time, G.VW, G.VH);
    // время суток
    dusk(m);
    if (se === 'summer' && m > 18.5) G.fireflies(Math.min(1, (m - 18.5) / 1.5));
    windowsGlow(m);
    if (fh) CV.fest.fireworks(lx, cam, G.time, fh); // салют — поверх вечерней темноты, он светится
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    shadow, dress, rinkGate, drawChar, drawStick, drawPlayer, follow, byDepth, drawParticles, waterGlint, onScreen, glowStart, glowRect, BIG_WIN,
    HUT_WIN, winAt, objLight, questMark, drawMentor, ground, roads, rainOr, drawObj, drawSkater, frost, dusk, windowsGlow, renderWorld,
  });
};
