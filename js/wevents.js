/* CapEdu Valley — погодные события с подарками в долине.
   Радуга: у её правого конца у пруда стоит горшочек с монетами — успей дойти, пока она не погасла.
   Первый снег: в первое зимнее утро в воздухе кружат большие снежинки — поймай все шесть.
   Осенний туман: в некоторые осенние утра долину затягивает туманом, а в нём вырастают грибы — собери все четыре. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, T = CV.T;
  const W = () => CV.world;
  const hash = d => { let h = Math.imul(d ^ 0x27d4eb2d, 2654435761) >>> 0; h ^= h >>> 13; return h >>> 0; };

  /* ---------- когда что идёт ---------- */
  const firstSnow = () => { const s = CV.state; return CV.season().id === 'winter' && (CV.calDay() - 1) % 7 === 0 && s.minutes >= 8 * 60 && s.minutes < 14 * 60; };
  const fogDay = () => { const s = CV.state; return CV.season().id === 'autumn' && !CV.life.wetDay() && hash(CV.calDay()) % 2 === 0; };
  const fog = () => fogDay() && CV.state.minutes >= 6 * 60 && CV.state.minutes < 10 * 60;
  const mushrooms = () => fogDay() && CV.state.minutes >= 6 * 60 && CV.state.minutes < 12 * 60; // грибы стоят до полудня
  const potPos = () => CV.hide.free({ x: Math.round(24.4 * T), y: Math.round(28.4 * T) });   // правый конец радуги над прудом

  function st() {
    const s = CV.state;
    if (!s.wev || s.wev.day !== s.day) s.wev = { day: s.day, pot: false, flakes: [], shrooms: [], told: {} };
    return s.wev;
  }
  const MUSH_AT = () => [[W().secret.x - 30, W().secret.y + 30], [17 * T, 31 * T], [W().terminal.x + 30, W().terminal.y + 40], [W().cave.x - 40, W().cave.y + 30]];
  const shroomSpots = () => MUSH_AT().map(([x, y]) => CV.hide.free({ x, y }));

  // снежинки летают вокруг героя: у каждой свой сдвиг и фаза
  let flakes = [];
  function spawnFlakes(pl) {
    const w = st();
    flakes = [];
    for (let i = 0; i < 6; i++) if (!w.flakes.includes(i)) flakes.push({ i, x: pl.x + (hash(i * 31 + CV.state.day) % 240) - 120, y: pl.y - 60 - (hash(i * 17) % 80), ph: i * 1.3 });
  }

  function tell(k, text) { const w = st(); if (w.told[k]) return; w.told[k] = true; ui.toast(text, '#5a8ad6'); }

  function tick(outside, pl, dt, time) {
    const s = CV.state; if (!s || !outside) return;
    const w = st();
    // радуга и горшочек
    if (CV.life.rainbow() && !w.pot) {
      tell('rb', _t("Радуга над прудом! Говорят, у её правого конца спрятан горшочек с монетами"));
      const p = potPos();
      if (Math.hypot(pl.x - p.x, pl.y - p.y) < 16) {
        w.pot = true; s.potFound = (s.potFound || 0) + 1;
        CV.addItem('gem'); CV.sfx('win'); CV.game.cheer(); CV.game.sparkle(p.x, p.y - 6, ['#ffd84a', '#ff5a5a', '#5ac8ff'], 16);
        ui.toast(_t("Горшочек у конца радуги! {0} · Кристалл", CV.reward({ coins: 40 })), P.yellowD); CV.checkAch(); CV.save();
      }
    }
    // первый снег: ловим снежинки
    if (firstSnow() && w.flakes.length < 6) {
      tell('snow', _t("Первый снег! В воздухе кружат большие снежинки — поймай все шесть"));
      if (!flakes.length || flakes.some(f => Math.hypot(f.x - pl.x, f.y - pl.y) > 260)) spawnFlakes(pl);
      for (const f of flakes) {
        f.y += dt * 8; f.x += Math.sin(time * 1.3 + f.ph) * dt * 10;
        if (f.y > pl.y + 90) f.y = pl.y - 90;
        if (Math.hypot(f.x - pl.x, f.y - (pl.y - 8)) < 12) {
          w.flakes.push(f.i); f.gone = true; CV.sfx('coin');
          CV.game.sparkle(f.x, f.y, [P.white, '#c9ecff'], 8);
          const all = w.flakes.length >= 6;
          ui.toast(all ? _t("Все шесть снежинок! {0}", CV.reward({ stars: 5, coins: 30 })) : _t("Снежинка {0}/6 · {1}", w.flakes.length, CV.reward({ stars: 5 })), '#5ac8ff');
          if (all) { s.snowCaught = (s.snowCaught || 0) + 1; CV.game.cheer(); CV.checkAch(); }
          CV.save();
        }
      }
      flakes = flakes.filter(f => !f.gone);
    }
    // осенний туман и грибы
    if (mushrooms() && w.shrooms.length < 4) {
      if (fog()) tell('fog', _t("Долину затянуло туманом. После тумана в лесу и у пруда вырастают грибы — собери все четыре до полудня"));
      shroomSpots().forEach((p, i) => {
        if (w.shrooms.includes(i) || Math.hypot(pl.x - p.x, pl.y - p.y) > 14) return;
        w.shrooms.push(i); CV.sfx('plant');
        s.energy = Math.min(100, s.energy + 5);
        const all = w.shrooms.length >= 4;
        ui.toast((all ? _t("Все четыре гриба! {0}", CV.reward({ stars: 5, coins: 25 })) : _t("Гриб {0}/4 · +5 энергии · {1}", w.shrooms.length, CV.reward({ stars: 5 }))), '#b5653a');
        if (all) { s.shroomDays = (s.shroomDays || 0) + 1; CV.checkAch(); }
        CV.hud.update(); CV.save();
      });
    }
  }

  /* ---------- рисование (долина, поверх объектов) ---------- */
  function draw(lx, cam, time, VW, VH) {
    const s = CV.state; if (!s) return;
    const w = st(), px = (x, y, ww, h, c) => { lx.fillStyle = c; lx.fillRect(Math.round(x - cam.x), Math.round(y - cam.y), ww, h); };
    if (CV.life.rainbow() && !w.pot) { // горшочек с монетами
      const p = potPos(), b = Math.floor(time * 3) % 2;
      px(p.x - 5, p.y - 8, 11, 9, P.ol); px(p.x - 4, p.y - 7, 9, 7, '#3a3346'); px(p.x - 5, p.y - 8, 11, 2, '#2a2430');
      px(p.x - 3, p.y - 10, 7, 3, P.ol); px(p.x - 2, p.y - 10, 5, 2, P.yellow); px(p.x - 1, p.y - 11, 2, 1, P.yellowL);
      if (b) { px(p.x + 3, p.y - 13, 1, 1, P.white); px(p.x - 4, p.y - 12, 1, 1, P.yellowL); }
    }
    if (firstSnow()) for (const f of flakes) { // большие снежинки-звёздочки
      const X = f.x, Y = f.y, c = Math.floor(time * 4 + f.ph) % 2 ? P.white : '#c9ecff', o = '#5a8ad6';
      px(X - 4, Y - 1, 9, 3, o); px(X - 1, Y - 4, 3, 9, o);
      px(X - 4, Y, 9, 1, c); px(X, Y - 4, 1, 9, c); px(X - 2, Y - 2, 1, 1, c); px(X + 2, Y - 2, 1, 1, c); px(X - 2, Y + 2, 1, 1, c); px(X + 2, Y + 2, 1, 1, c); px(X - 1, Y - 1, 3, 3, c);
    }
    if (mushrooms()) shroomSpots().forEach((p, i) => { // грибы: красная шляпка в белую крапинку
      if (w.shrooms.includes(i)) return;
      px(p.x - 4, p.y - 7, 9, 5, P.ol); px(p.x - 3, p.y - 6, 7, 3, '#d9483b'); px(p.x - 2, p.y - 6, 1, 1, P.white); px(p.x + 1, p.y - 5, 1, 1, P.white);
      px(p.x - 2, p.y - 3, 5, 4, P.ol); px(p.x - 1, p.y - 3, 3, 3, '#f4f1ea');
    });
    if (fog()) { // туман: гуще утром, к 10:00 рассеивается; полосы медленно плывут
      const k = Math.min(1, (10 * 60 - s.minutes) / 90);
      lx.fillStyle = `rgba(226,230,236,${0.32 * k})`; lx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 5; i++) {
        const y = ((i * 53 + time * 3) % (VH + 40)) - 20, x = Math.sin(time * 0.2 + i) * 30 - 30;
        lx.fillStyle = `rgba(240,242,246,${0.22 * k})`; lx.fillRect(Math.round(x), Math.round(y), VW + 60, 14);
      }
    }
  }

  CV.ACH.push({ id: 'weather', icon: 'drop', n: _t("Погодный охотник"), d: _t("Найди горшочек у радуги, поймай снежинки первого снега или собери грибы после тумана"), t: s => (s.potFound || 0) + (s.snowCaught || 0) + (s.shroomDays || 0) > 0 });
  CV.wevents = { get flakes() { return flakes; }, tick, draw, fog, firstSnow, mushrooms, potPos, shroomSpots };
})();
