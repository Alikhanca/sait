/* CapEdu Valley — город и остров: прохожие, футбол, утки, разговоры на улице и отрисовка этих карт.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.cityView = function (G) {
  const CV = window.CV, T = CV.T, P = CV.P, ui = CV.ui;
  const {
    pl, present, roomAt, dirOf, float, faceOf, cam, lx, follow, looks, ground, roads, waterGlint, glowStart, onScreen, skaters, CITY_SKATERS, ovalOf,
    byDepth, drawPlayer, drawMentor, drawStick, drawChar, drawSkater, stallOpen, dress, occlude, shadow, drawObj, awake, cityBed, workLit, objLight,
    winAt, HUT_WIN, BIG_WIN, drawParticles, frost, rainOr, dusk, windowsGlow,
  } = G;

  /* ---------- город: прохожие, футбол, утки ---------- */
  function cityTick(A, dt) {
    const b = A.ball, f = A.field, r = A.rink, ice = CV.frozen();
    if (A.rinkOn !== ice) { // сезон сменился: футбол ↔ хоккей, счёт заново
      A.rinkOn = ice; A.score = [0, 0]; b.x = f.x + f.w / 2; b.y = f.y + f.h / 2; b.vx = b.vy = b.h = b.vh = 0;
      for (const w of A.walkers) if (w.ice) { if (!w.summer) w.summer = { name: w.name, lines: w.lines }; Object.assign(w, ice ? w.ice : w.summer); }
    }
    A.scoreLabel.text = (ice ? _t("Хоккей · ") : _t("Стадион · ")) + A.score[0] + ':' + A.score[1];
    A.scoreLabel.y = ice ? 2.2 * T : 3 * T; // над бортиком
    // кто стоит на пути: игрок или другой прохожий (если уже касаемся и отходим — не мешает)
    const blockW = (w, nx, ny) => {
      for (const o of [pl, ...A.walkers.filter(present), ...A.npcs.filter(present)]) if (o !== w && CV.bodyBlocks(w.x, w.y, nx, ny, o)) return o;
      return null;
    };
    const freeAt = (w, nx, ny) => roomAt(A.blocked, nx, ny) && !blockW(w, nx, ny);
    const wet = CV.life.rain();
    for (const w of A.walkers) {
      w.inside = (wet && !RAIN_OUT[w.id]) || (w.goalie !== undefined && !ice); // в дождь почти все сидят дома, футбол отменяется; вратари — только в хоккее
      if (w.inside) continue;
      const near = Math.hypot(pl.x - w.x, pl.y - w.y) < 22;
      w.moving = false;
      if (w.goalie !== undefined) { // вратарь ходит по площади ворот вслед за шайбой
        const left = w.goalie === 0, gy = f.y + f.h / 2, hx = left ? f.x + 8 : f.x + f.w - 8;
        const ty = Math.max(gy - 7, Math.min(gy + 9, b.y + 2)), dx = hx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        if (d > 0.5) {
          const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 2) / d;
          if (!blockW(w, w.x + dx * la, w.y + dy * la)) { w.x += dx / d * sp; w.y += dy / d * sp; w.moving = d > 2; w.anim += dt * 4; }
        }
        w.dir = near && !w.moving ? (pl.x < w.x ? 1 : 2) : left ? 2 : 1;
        w.save = Math.max(0, (w.save || 0) - dt);
        if (A.goalT > 0 || w.save) continue;
        const toward = left ? b.vx < -8 : b.vx > 8, close = Math.abs(b.x - w.x) < 7 && Math.abs(b.y + 2 - w.y) < 8;
        if (close && toward) { // бросок по воротам: отбил или пропустил
          w.save = 0.6;
          if (Math.random() < 0.55) {
            b.vx = (left ? 1 : -1) * (45 + Math.random() * 45); b.vy = (Math.random() - 0.5) * 90; b.by = null;
            if (Math.hypot(pl.x - b.x, pl.y - b.y) < 140) CV.sfx('click');
            if (Math.hypot(pl.x - b.x, pl.y - b.y) < 90) sayTo(w, [_t("Сэйв!"), _t("Мимо!"), _t("Не пройдёт!")][Math.floor(Math.random() * 3)], 1.2);
          }
        } else if (close && Math.hypot(b.vx, b.vy) < 15) { // шайба остановилась у ворот — выбивает в поле
          w.save = 0.6; b.vx = (left ? 1 : -1) * 75; b.vy = (Math.random() - 0.5) * 70; b.by = null;
        }
        continue;
      }
      if (w.side !== undefined) { // футболисты бегут за мячом и бьют по чужим воротам
        const gxp = w.side === 0 ? f.x + f.w + 4 : f.x - 4, gy = f.y + f.h / 2;
        const ax = gxp - b.x, ay = gy - b.y, al = Math.hypot(ax, ay) || 1;
        let tx = b.x - ax / al * 7, ty = b.y - ay / al * 7 + 2;
        tx = Math.max(f.x + 4, Math.min(f.x + f.w - 4, tx)); ty = ice ? Math.max(r.y + 8, Math.min(r.y + r.h - 5, ty)) : Math.max(f.y + 6, Math.min(f.y + f.h + 2, ty));
        w.cool = Math.max(0, (w.cool || 0) - dt);
        if (A.goalT > 0) continue;
        const dx = tx - w.x, dy = ty - w.y, d = Math.hypot(dx, dy);
        if (d > 2) {
          const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 3) / d;
          if (blockW(w, w.x + dx * la, w.y + dy * la)) { if (near) faceMe(w); continue; }
          w.x += dx / d * sp; w.y += dy / d * sp; w.moving = true; w.anim += dt * (ice ? 4 : 8);
          w.dir = dirOf(dx, dy);
        }
        if (Math.hypot(b.x - w.x, b.y - w.y) < 12 && !w.cool && b.h < 3) {
          const sp = 80 + Math.random() * 60, tyg = gy + (Math.random() - 0.5) * 50;
          const kx = gxp - b.x, ky = tyg - b.y, kl = Math.hypot(kx, ky) || 1;
          b.vx = kx / kl * sp; b.vy = ky / kl * sp; b.vh = ice ? 0 : 30 + Math.random() * 50; w.cool = 0.7; b.by = null;
          if (Math.hypot(pl.x - b.x, pl.y - b.y) < 140) CV.sfx('click');
        }
        continue;
      }
      if (w.wait > 0) { w.wait -= dt; if (near) faceMe(w); continue; }
      const p = w.pts[w.i], dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy);
      if (d < 1.5) {
        if (w.loop) w.i = (w.i + 1) % w.pts.length;
        else { if (w.i + w.k < 0 || w.i + w.k >= w.pts.length) { w.k = -w.k; w.wait = 1 + Math.random() * 3; } w.i += w.k; }
        if (!w.loop && Math.random() < 0.25) w.wait = 0.5 + Math.random() * 2;
        continue;
      }
      const sp = Math.min(d, w.speed * dt), la = Math.max(sp, 3) / d;
      const blk = blockW(w, w.x + dx * la, w.y + dy * la);
      if (blk) { // упёрся: постоит, потом обойдёт сбоку
        w.bw = (w.bw || 0) + dt;
        if (w.bw < 0.7) { if (blk === pl) faceMe(w); continue; }
        const px = -dy / d, py = dx / d, sg = (blk.x - w.x) * px + (blk.y - w.y) * py > 0 ? -1 : 1, ss = w.speed * dt;
        for (const k of [sg, -sg]) if (freeAt(w, w.x + px * k * ss, w.y + py * k * ss)) {
          w.x += px * k * ss; w.y += py * k * ss; w.moving = true; w.anim += dt * w.speed / 6;
          w.dir = dirOf(px * k, py * k);
          break;
        }
        continue;
      }
      w.bw = 0;
      w.x += dx / d * sp; w.y += dy / d * sp; w.moving = true; w.anim += dt * w.speed / 6;
      w.dir = dirOf(dx, dy);
    }
    // мяч: катится, подпрыгивает, отскакивает от бровки; гол — в центр
    if (A.goalT > 0) { A.goalT -= dt; if (A.goalT <= 0) { b.x = f.x + f.w / 2; b.y = f.y + f.h / 2; b.vx = b.vy = 0; } return; }
    // мяч можно пнуть самому (шайбу — ударить клюшкой): удар стоит 1 энергию, без сил мяч просто откатывается
    pl.kickT = Math.max(0, (pl.kickT || 0) - dt);
    if (b.h < 6 && Math.hypot(b.x - pl.x, b.y - pl.y) < 8) {
      const s = CV.state, kick = pl.moving && !pl.kickT;
      let strong = false;
      if (kick && s.energy >= 1) { s.energy -= 1; CV.hud.update(); strong = true; pl.kickT = 0.3; b.by = 'me'; CV.sfx('click'); }
      else if (kick && !(pl.tiredT > G.time)) { pl.tiredT = G.time + 4; ui.toast(_t("Нет сил на удар. Посиди на лавочке или перекуси"), '#c24470'); }
      const kx = b.x - pl.x, ky = b.y - pl.y, kl = Math.hypot(kx, ky) || 1, sp = strong ? 110 : 40;
      b.vx = kx / kl * sp; b.vy = ky / kl * sp; if (strong && !ice) b.vh = 35;
      b.x = pl.x + kx / kl * 8; b.y = pl.y + ky / kl * 8;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.roll = (b.roll || 0) + Math.hypot(b.vx, b.vy) * dt / 4;
    const fr = Math.max(0, 1 - (ice ? 0.45 : 1.3) * dt); b.vx *= fr; b.vy *= fr; // шайба скользит дольше мяча
    b.vh -= 200 * dt; b.h += b.vh * dt; if (b.h < 0) { b.h = 0; b.vh = Math.abs(b.vh) > 25 ? -b.vh * 0.45 : 0; }
    const gy = f.y + f.h / 2;
    const top = ice ? r.y + 4 : f.y + 3, bot = ice ? r.y + r.h - 2 : f.y + f.h - 1; // шайба отскакивает от бортиков
    if (b.y < top) { b.y = top; b.vy = Math.abs(b.vy); }
    if (b.y > bot) { b.y = bot; b.vy = -Math.abs(b.vy); }
    for (const side of [0, 1]) {
      const out = side === 0 ? b.x > f.x + f.w : b.x < f.x;
      if (!out) continue;
      if (Math.abs(b.y - gy) < 9 && b.h < 8) {
        A.score[side]++; A.goalT = 1.6;
        if (A.score[0] >= 10 || A.score[1] >= 10) A.score = [0, 0];
        if (b.by === 'me') { // гол забил герой: первый за день — +10 энергии
          const s = CV.state;
          if (s.goalDay !== s.day) { s.goalDay = s.day; s.goals = (s.goals || 0) + 1; s.energy = Math.min(100, s.energy + 10); ui.toast(_t("{0} +10 энергии", ice ? _t("Шайба в воротах!") : _t("Гол!")), ice ? '#2f6fd6' : '#4caf50'); CV.hud.update(); CV.save(); }
          else float(null, _t("ГОЛ!"), P.yellowL);
          pl.cheer = 0.9;
        }
        b.by = null;
        G.sparkle(side === 0 ? f.x + f.w + 2 : f.x - 2, gy - 4, [side === 0 ? '#f06060' : '#5ab4f5', '#ffffff', P.yellowL], 14);
        if (Math.hypot(pl.x - b.x, pl.y - b.y) < 160) CV.sfx('coin');
        b.vx = b.vy = 0;
      } else { b.x = side === 0 ? f.x + f.w : f.x; b.vx = -b.vx * 0.6; }
    }
  }
  /* ---------- разговоры: прохожие болтают между собой и здороваются с теми, кто работает ---------- */
  const sayTo = (o, text, t) => { o.say = text; o.sayT = t || Math.min(4.5, 1.8 + text.length * 0.05); };
  const first = o => o.name.split(' ').pop();
  const TALKS = [
    [_t("Привет! Как учёба?"), _t("Потихоньку. Вчера разобрался с промисами!"), _t("Круто! Я до них ещё не дошла.")],
    [_t("Слышал, в кафе новая головоломка?"), _t("Да! Угадал вывод с первого раза."), _t("Везёт! Я ошибся в цикле.")],
    [_t("Куда спешишь?"), _t("На Docker-склад, посылка горит!"), _t("Беги, не задерживаю!")],
    [_t("Видел счёт на стадионе?"), _t("Красные опять ведут!"), _t("Синие отыграются, вот увидишь.")],
    [_t("Ты на хакатон пойдёшь?"), _t("Конечно! Уже собрал команду."), _t("Возьмите меня тестировщиком!")],
    [_t("Какой у тебя любимый язык?"), _t("Python. А у тебя?"), _t("JavaScript — он везде!")],
    [_t("Говорят, в долине растут подсолнухи-компоненты."), _t("Правда? Надо съездить посмотреть.")],
  ];
  const REPLY = {
    aliya: [_t("Привет! Код-ревью ждёт!"), _t("Здравствуй! Не забывай про тесты.")],
    dana: [_t("Заходи на капучино!"), _t("Привет! Сегодня новая головоломка.")],
    ruslan: [_t("Привет! Ящик тяжёлый, посторонись!"), _t("Контейнеры сами себя не отгрузят.")],
    akim: [_t("Добрый день! Как вам наш город?"), _t("Здравствуйте! Заходите в ратушу.")],
    guest: [_t("Здравствуйте! Красивый у вас город."), _t("Привет! Фото на память?")],
    aidar: [_t("Привет! Читаю про алгоритмы."), _t("Доброе утро! Заходи в библиотеку.")],
    madina: [_t("Привет! Смотри, какой макет!"), _t("Здравствуй! Цвет кнопки хорош?")],
    erlan: [_t("Привет! Сервер отвечает 200."), _t("Здорово! Не роняй прод.")],
    asel: [_t("Привет! Тестирую новое приложение."), _t("Хай! Поставь лайк моему приложению.")],
    daniyar: [_t("Привет! Ловлю жука."), _t("Тихо, тихо… баг где-то рядом!")],
    aigerim: [_t("Привет! График растёт."), _t("Здравствуй! Данные не врут.")],
    timur: [_t("Йо-хо! Попутного ветра!"), _t("Привет, юнга!")],
  };
  const HI = [_t("Привет, {n}!"), _t("Здравствуйте, {n}!"), _t("Доброго дня, {n}!"), _t("Как дела, {n}?")];
  const pickL = a => a[Math.floor(Math.random() * a.length)];
  const coolUntil = {};
  const coolOk = (k, ms) => { const now = performance.now(); if ((coolUntil[k] || 0) > now) return false; coolUntil[k] = now + ms; return true; };
  let talks = [];
  // folk — кто ходит (прохожие, жители), workers — кто работает на месте; canStop — можно ли остановить прохожих поболтать
  function chatter(dt, folk, workers, canStop) {
    for (const o of folk.concat(workers)) if (o.sayT > 0 && !o.vil) o.sayT -= dt;
    for (const c of talks) {
      c.t -= dt; if (c.t > 0) continue;
      if (c.i >= c.lines.length) { c.done = true; continue; }
      const sp = c.i % 2 ? c.b : c.a; sayTo(sp, c.lines[c.i], 2.4); c.i++; c.t = 2.2;
    }
    talks = talks.filter(c => !c.done);
    const busy = o => talks.some(c => c.a === o || c.b === o) || o.sayT > 0;
    // двое прохожих встретились — остановятся и поболтают
    if (canStop) for (let i = 0; i < folk.length; i++) for (let j = i + 1; j < folk.length; j++) {
      const a = folk[i], b = folk[j];
      if (busy(a) || busy(b) || Math.hypot(a.x - b.x, a.y - b.y) > 22 || !coolOk(a.id + b.id, 120000)) continue;
      const lines = pickL(TALKS);
      a.wait = b.wait = lines.length * 2.2 + 1.2;
      a.dir = faceOf(a, b); b.dir = faceOf(b, a);
      talks.push({ a, b, lines, i: 0, t: 0.3 });
    }
    // проходит мимо работающего — здороваются на ходу
    for (const a of folk) for (const n of workers) {
      if (!n.act || n.busy || busy(a) || busy(n) || (a.vil && a.chat) || Math.hypot(a.x - n.x, a.y - n.y) > 26 || !coolOk(a.id + n.id, 90000)) continue;
      sayTo(a, pickL(HI).replace('{n}', first(n)), 1.8);
      const r = REPLY[n.id] || REPLY[/^guest/.test(n.id) ? 'guest' : ''];
      if (r) setTimeout(() => { if (!n.inside) sayTo(n, pickL(r), 2.4); }, 900);
    }
  }
  const RAIN_OUT = { cit2: 1, cit4: 1 }; // курьеру надо развозить заказы, а дедушка гуляет в любую погоду
  const faceMe = w => { w.dir = faceOf(w, pl); };
  function drawDucks(pd) {
    for (let k = 0; k < 3; k++) {
      const t = G.time * (0.07 + k * 0.02) * (k === 1 ? -1 : 1) + k * 2.1, rr = 0.35 + k * 0.17;
      const x = Math.round(pd.x + Math.cos(t) * pd.rx * rr - cam.x), y = Math.round(pd.y + Math.sin(t) * pd.ry * rr - cam.y);
      if (x < -10 || x > G.VW + 10 || y < -10 || y > G.VH + 10) continue;
      const left = Math.sin(t) * (k === 1 ? -1 : 1) > 0, bob = Math.round(Math.sin(G.time * 3 + k) * 0.5);
      lx.fillStyle = 'rgba(255,255,255,.35)'; lx.fillRect(x - 4, y + 2, 9, 1);
      const sx = left ? -1 : 1, Y = y + bob;
      lx.fillStyle = P.ol; lx.fillRect(x - 4, Y - 2, 8, 4); lx.fillRect(x + sx * 2 - (sx < 0 ? 1 : 0), Y - 5, 3, 4);
      lx.fillStyle = k === 0 ? '#7a5a3a' : '#f4efe6'; lx.fillRect(x - 3, Y - 1, 6, 2);
      lx.fillStyle = k === 0 ? '#2e7d4f' : '#f4efe6'; lx.fillRect(x + sx * 2, Y - 4, 2, 3);
      lx.fillStyle = P.orange; lx.fillRect(sx > 0 ? x + 4 : x - 5 + 1, Y - 3, 1, 1);
      lx.fillStyle = '#1e1410'; lx.fillRect(x + sx * 2 + (sx > 0 ? 1 : 0), Y - 4, 1, 1);
    }
  }
  /* ---------- город и остров ---------- */
  function renderArea() {
    const A = G.area, m = CV.state.minutes / 60;
    follow(A.w, A.h);
    const seNow = looks(A);
    lx.fillStyle = A.id === 'island' ? '#4a9fd8' : A.id === 'zhibek' ? '#e3bd80' : '#3f8a35'; lx.fillRect(0, 0, G.VW, G.VH);
    const iced = A.ice && seNow === 'winter';
    ground(A.groundCanvas, seNow, iced && A.waterTiles);
    if (A.id === 'city') roads('city', A.get, A.MW, A.MH, seNow, CV.life.puddles());
    const rinkOn = A.rink && seNow === 'winter';
    if (rinkOn) lx.drawImage(A.rinkImg, A.rink.x - 4 - cam.x, A.rink.y - 4 - cam.y); // стадион залит под хоккей
    if (A.skate && seNow === 'winter') lx.drawImage(A.skateImg, A.skate.x - 4 - cam.x, A.skate.y - 4 - cam.y); // городской каток
    for (const [tx, ty] of A.waterTiles) {
      if (iced) G.iceGlint(tx, ty); else waterGlint(tx, ty);
    }
    G.glowOn = m > 17.5;
    if (G.glowOn) {
      glowStart();
      G.lampPools(seNow === 'winter' ? A.objects : A.objects.filter(o => !o.winter));
      if (seNow === 'winter') for (const r of [A.rink, A.skate]) if (r) G.floodlight(r);
    }
    if (A.pond && !iced) drawDucks(A.pond); // зимой утки улетели, пруд — каток
    const list = [];
    for (const o of A.objects) {
      if (!(o.winter && !rinkOn) && onScreen(o)) list.push(o);
    }
    for (const st of A.stalls) list.push({ sy: st.sy, stall: st });
    for (const n of A.npcs) if (n.vis !== 0) list.push({ sy: n.y, anpc: n });
    if (A.walkers) for (const w of A.walkers) if (!w.inside) list.push({ sy: w.y, walker: w });
    if (A.ball) list.push({ sy: A.ball.y, ball: A.ball });
    if (A.skate) for (const k of skaters(CITY_SKATERS, A.skateOval || (A.skateOval = ovalOf(A.skate)))) list.push({ sy: k.y, skater: k });
    if (A.train && A.train.state !== 'away') list.push({ sy: A.train.sy, train: A.train });
    for (const o of byDepth(list)) {
      if (o.player) drawPlayer();
      else if (o.train) CV.rail.draw(lx, o.train, cam);
      else if (o.pet) G.drawPet();
      else if (o.anpc) drawMentor(o.anpc, false);
      else if (o.walker) {
        const w = o.walker, hk = rinkOn && (w.side !== undefined || w.goalie !== undefined); // хоккеисты: шлем и клюшка
        if (hk && w.dir === 3) drawStick(w.x, w.y, 3);
        drawChar(CV.chars[hk && CV.chars[w.id + '_hk'] ? w.id + '_hk' : w.id], w.x, w.y, w.dir, w.moving, w.anim, 0, !hk && G.rainHere());
        if (hk && w.dir !== 3) drawStick(w.x, w.y, w.dir);
        G.umbrella(w);
      }
      else if (o.skater) drawSkater(o.skater);
      else if (o.ball && rinkOn) { // шайба
        const X = Math.round(o.ball.x - cam.x), Y = Math.round(o.ball.y - cam.y);
        lx.fillStyle = P.ol; lx.fillRect(X - 3, Y - 3, 7, 4); lx.fillStyle = '#3a3346'; lx.fillRect(X - 2, Y - 3, 5, 1); lx.fillStyle = '#5c5670'; lx.fillRect(X - 1, Y - 3, 2, 1);
      }
      else if (o.ball) { // мяч: тень на земле, сам мяч подпрыгивает
        const b = o.ball, X = Math.round(b.x - cam.x), Y = Math.round(b.y - cam.y);
        G.shadowAt(X, Y, 3);
        const H = Math.round(b.h), r = Math.floor(b.roll || 0) % 2;
        lx.fillStyle = P.ol; lx.fillRect(X - 2, Y - 5 - H, 5, 5); lx.fillRect(X - 3, Y - 4 - H, 7, 3);
        lx.fillStyle = '#ffffff'; lx.fillRect(X - 2, Y - 4 - H, 5, 3); lx.fillRect(X - 1, Y - 5 - H + 1, 3, 5 - 2);
        lx.fillStyle = '#3a3346'; lx.fillRect(X - 1 + r, Y - 3 - H, 1, 1); lx.fillRect(X + 1 - r, Y - 4 - H + r, 1, 1);
      }
      else if (o.stall) { // прилавок: задняя стенка, продавец, передняя часть
        const st = o.stall;
        lx.drawImage(st.back, Math.round(st.x - cam.x), Math.round(st.y - cam.y));
        if (stallOpen()) {
          const fr = dress(CV.chars[st.seller])[Math.floor(G.time * 0.7) % 5 === 0 ? 1 : 0][0];
          lx.drawImage(fr, Math.round(st.x + 19 - cam.x), Math.round(st.y + 10 + (Math.floor(G.time * 1.5) % 4 === 0 ? 1 : 0) - cam.y));
        }
        lx.drawImage(st.front, Math.round(st.x - cam.x), Math.round(st.y - cam.y));
        occlude(st.front, st.x - cam.x, st.y - cam.y);
      } else {
        if (o.shadow) shadow(o.x + o.img.width / 2 - cam.x, o.sy - 1 - cam.y, o.shadow);
        if (o.kind === 'fountain' && seNow === 'winter') { G.drawYolka(o); continue; }
        const oimg = drawObj(o, seNow);
        if (o.kind === 'tree' && seNow === 'autumn') G.leafFall(o);
        // домик горожанина светится, пока хозяин дома и не спит; большое здание — пока там работают
        const lit = G.glowOn && o.kind === 'bld' && (o.hut ? (!o.owner || (A.npcs.find(n => n.id === o.owner) || {}).inside) && awake(cityBed(o.owner || o.x)) : workLit(o.bld && o.bld.key));
        objLight(o, oimg, lit ? winAt(o, o.hut ? HUT_WIN : BIG_WIN) : null);
        if (o.kind === 'fountain') { G.drawSpray(o); G.fountainGifts(o, seNow); }
      }
    }
    drawParticles();
    frost(seNow);
    if (A.id === 'city') rainOr(seNow);
    else if (A.id === 'zhibek' && seNow === 'winter') G.weather('winter'); // редкий снегопад на юге
    dusk(m);
    windowsGlow(m);
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    cityTick, chatter, renderArea,
  });
};
