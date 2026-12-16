/* CapEdu Valley — праздники. Каждый сезон длится 7 дней, на 4-й день — праздник:
   весной Наурыз, летом Фестиваль кода, осенью Ночь кода, зимой Новый год.
   На площади у фонтана появляется угощение или подарок, над фонтаном — флажки, вечером салют. */
(function () {
  const CV = window.CV, P = CV.P, T = CV.T, ui = CV.ui;

  const H = {
    spring: {
      id: 'nauryz', name: _t("Наурыз"), c: '#4caf50', prop: 'kazan', label: _t("Наурыз-коже: угоститься"),
      msg: _t("Сегодня Наурыз! У фонтана варят наурыз-коже — загляни угоститься"),
      news: _t("Сегодня <b>Наурыз</b> — праздник весны и обновления. У фонтана угощают наурыз-коже из семи ингредиентов."),
      gift: s => { s.energy = 100; return CV.reward({ stars: 30 }); },
      text: _t("Наурыз-коже варят из семи ингредиентов: вода, мясо, соль, молоко, пшено, рис и сюзьма. Семь — к удаче в новом году! Энергия полная."),
      flags: ['#4caf50', '#f2c94c', '#5ac8ff', '#e05a5a'],
    },
    summer: {
      id: 'fest', name: _t("Фестиваль кода"), c: '#f2b632', prop: 'tent', label: _t("Шатёр фестиваля: сувенир"), fireworks: true,
      msg: _t("Сегодня Фестиваль кода! На площади шатёр с сувенирами, а вечером — салют"),
      news: _t("Сегодня <b>Фестиваль кода</b>: шатёр с сувенирами у фонтана, а после 20:00 — салют над площадью."),
      gift: () => CV.reward({ coins: 40, stars: 20 }),
      text: _t("Держи фестивальную футболку с надписью «It works on my machine». И немного монет на лимонад!"),
      flags: ['#f2b632', '#e07a2a', '#c0478a', '#5ac8ff'],
    },
    autumn: {
      id: 'codenight', name: _t("Ночь кода"), c: '#7a5ad6', prop: 'screen', label: _t("Табло Ночи кода"), double: true, late: true,
      msg: _t("Сегодня Ночь кода! Все очки ×2, а менторы работают до 22:00"),
      news: _t("Сегодня <b>Ночь кода</b>: все очки за задания ×2, а менторы и офисы работают до 22:00."),
      gift: () => { CV.addItem('coffee'); return CV.reward({ stars: 10 }); },
      text: _t("Ночь кода! До 22:00 все очки удваиваются, а менторы не уходят домой. Вот кофе, чтобы не уснуть: он в рюкзаке."),
      flags: ['#7a5ad6', '#5ac8ff', '#4ef07a', '#ff8fb1'],
    },
    winter: {
      id: 'newyear', name: _t("Новый год"), c: '#5ac8ff', prop: 'gifts', label: _t("Подарки под ёлкой"), fireworks: true,
      msg: _t("С Новым годом! Под большой ёлкой на площади лежит подарок для тебя"),
      news: _t("Сегодня <b>Новый год</b>: под большой ёлкой на площади подарки, а в полночь… то есть в 20:00 — салют."),
      gift: () => CV.reward({ coins: 60, stars: 20 }),
      text: _t("Под ёлкой коробка с твоим ником. Внутри — монеты и открытка: «Пусть в новом году все тесты будут зелёными!»"),
      flags: ['#e05a5a', '#f2c94c', '#4caf50', '#5ac8ff'],
    },
  };

  // праздник сегодня (или в указанный день)
  CV.holiday = day => {
    const s = CV.state; if (!s) return null;
    const d = CV.calDay() + ((day || s.day) - s.day); // при общих часах праздник у всех в один день мира
    return (d - 1) % 7 === 3 ? H[CV.season(day).id] : null;
  };

  // Ночь кода: все очки ×2
  const reward = CV.reward;
  CV.reward = function (o) {
    const h = CV.holiday();
    if (h && h.double && o && o.stars) o = Object.assign({}, o, { stars: o.stars * 2 });
    return reward(o);
  };

  const spot = () => ({ x: CV.world.fountain.x + 52, y: CV.world.fountain.y + 22 });

  function announce() {
    const h = CV.holiday();
    if (h) setTimeout(() => ui.toast(h.msg, h.c), 4400);
  }
  // подарок — раз за праздник
  function visit() {
    const s = CV.state, h = CV.holiday();
    if (!h) return;
    if (s.festDay === s.day) return ui.dialog({ who: 'akim', name: _t("Аким Бекзат · {0}", h.name), bg: '#f3d0cb', text: _t("Ты уже получил подарок. С праздником! Загляни вечером: будет красиво."), options: [{ t: _t("Спасибо!") }] });
    s.festDay = s.day;
    s.fests = (s.fests || 0) + 1;
    const r = h.gift(s);
    CV.sfx('coin'); CV.game.cheer(); CV.save(); CV.hud.update();
    ui.dialog({ who: 'akim', name: _t("Аким Бекзат · {0}", h.name), bg: '#f3d0cb', text: h.text + ' ' + (r || ''), options: [{ t: _t("С праздником!") }] });
  }

  /* ---------- рисование ---------- */
  // угощение или подарок у фонтана (рисуется в общем порядке по глубине)
  function prop(lx, cam, time, h) {
    const p = spot(), X = Math.round(p.x - cam.x), Y = Math.round(p.y - cam.y);
    const px = (x, y, w, hh, c) => { lx.fillStyle = c; lx.fillRect(X + x, Y + y, w, hh); };
    lx.fillStyle = 'rgba(0,0,0,.18)'; lx.fillRect(X - 12, Y - 1, 24, 3);
    if (h.prop === 'kazan') { // казан на треноге, под ним огонь, сверху пар
      px(-11, -16, 2, 16, P.ol); px(9, -16, 2, 16, P.ol); px(-1, -16, 2, 14, P.ol);
      px(-10, -14, 20, 9, P.ol); px(-9, -13, 18, 7, '#3a3346'); px(-9, -13, 18, 1, '#5a5266'); px(-8, -12, 16, 1, '#e8d8b0');
      const f = Math.floor(time * 8) % 3;
      px(-5, -4, 10, 3, '#e05a5a'); px(-3 - f, -5, 3, 2, P.orange); px(1 + f, -5, 3, 2, P.yellow);
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.5 + i / 3) % 1; lx.globalAlpha = 0.7 * (1 - t);
        px(-5 + i * 5 + Math.round(Math.sin(t * 6 + i) * 1.5), -16 - Math.round(t * 14), 2, 2, P.white);
      }
      lx.globalAlpha = 1;
    } else if (h.prop === 'tent') { // полосатый шатёр с флажком и шариками
      for (let i = 0; i < 6; i++) px(-12 + i * 4, -22, 4, 8, i % 2 ? P.white : '#e07a2a');
      px(-13, -23, 26, 1, P.ol); px(-13, -14, 26, 1, P.ol); px(-12, -14, 1, 14, P.woodD); px(11, -14, 1, 14, P.woodD);
      px(-10, -8, 20, 8, P.ol); px(-9, -7, 18, 6, P.wood); px(-6, -11, 4, 3, '#5ac8ff'); px(2, -11, 4, 3, P.pink); // футболки
      px(0, -30, 1, 8, P.ol); px(1, -30, 4, 3, '#e05a5a');
      const b = Math.round(Math.sin(time * 2) * 1.5);
      for (const [x, c] of [[-16, '#e05a5a'], [15, '#5ac8ff']]) { px(x, -14, 1, 12, '#888'); px(x - 2, -21 + b, 5, 6, P.ol); px(x - 1, -20 + b, 3, 4, c); }
    } else if (h.prop === 'screen') { // светящееся табло «NIGHT OF CODE»
      px(-12, -26, 24, 16, P.ol); px(-11, -25, 22, 14, '#1d2433');
      const C = ['#7ad7ff', '#4ef07a', '#ff8fb1', '#f2c94c'];
      for (let i = 0; i < 4; i++) px(-9, -23 + i * 3, 4 + ((Math.floor(time * 3) + i * 3) % 12), 1, C[i]);
      px(-1, -10, 2, 10, P.ol); px(-5, -1, 10, 1, P.ol);
      px(8, -14, 2, 2, Math.floor(time * 2) % 2 ? '#ff5a5a' : '#4ef07a');
    } else if (h.prop === 'gifts') { // ёлка стоит на месте фонтана, рядом — гора подарков и мешок
      const box = (x, y, w, hh, c, rib) => { px(x - 1, y - 1, w + 2, hh + 2, P.ol); px(x, y, w, hh, c); px(x + (w >> 1), y, 1, hh, rib); px(x, y + (hh >> 1), w, 1, rib); };
      px(-15, -12, 11, 12, P.ol); px(-14, -11, 9, 11, '#c0392b'); px(-14, -11, 9, 2, '#e05a5a'); px(-11, -14, 3, 3, P.ol); px(-10, -13, 1, 1, P.yellow); // мешок
      box(-3, -7, 9, 7, '#5ac8ff', P.white); box(7, -6, 7, 6, '#e05a5a', P.yellow); box(0, -14, 7, 6, '#4caf50', '#e05a5a');
      if (Math.floor(time * 2) % 3 === 0) px(4, -17, 1, 1, P.white);
    }
  }
  // флажки от шпиля фонтана к земле и салют вечером
  function overlay(lx, cam, time, h, VW, VH) {
    const f = CV.world.fountain, top = { x: f.x, y: f.y - (CV.season().id === 'winter' ? 70 : 44) }; // зимой гирлянды идут от звезды ёлки
    const ends = [[-74, -4], [74, -4], [-40, 46], [36, 48], [-36, -42], [36, -42]]; // столбики не задевают угощение
    for (const [ex, ey] of ends) {
      const ax = f.x + ex, ay = f.y + ey;
      lx.fillStyle = P.woodD; lx.fillRect(Math.round(ax - cam.x), Math.round(ay - 22 - cam.y), 1, 22); // столбик
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n, sag = Math.sin(t * Math.PI) * 8;
        const x = Math.round(top.x + (ax - top.x) * t - cam.x), y = Math.round(top.y + (ay - 22 - top.y) * t + sag - cam.y);
        lx.fillStyle = '#5a4a3a'; lx.fillRect(x, y, 1, 1);
        if (i > 0 && i < n) { lx.fillStyle = h.flags[(i + ex) & 3]; lx.fillRect(x - 1, y + 1, 3, 2); lx.fillRect(x, y + 3, 1, 1); }
      }
    }
  }
  function fireworks(lx, cam, time, h) {
    const f = CV.world.fountain;
    if (h.fireworks && CV.state.minutes >= 20 * 60) {
      for (let k = 0; k < 3; k++) {
        const per = 2.4, t0 = time + k * 0.8, cyc = Math.floor(t0 / per), ph = (t0 % per) / per;
        const rx = Math.sin(cyc * 12.9898 + k) * 43758.5453, r1 = rx - Math.floor(rx);
        const cx = f.x - 90 + r1 * 180 - cam.x, cy = f.y - 50 - r1 * 40 - cam.y;
        const col = ['#ff5a5a', '#f2c94c', '#5ac8ff', '#4ef07a', '#ff8fb1'][(cyc + k) % 5];
        if (ph < 0.3) { lx.fillStyle = P.yellowL; lx.fillRect(Math.round(cx), Math.round(cy + (0.3 - ph) / 0.3 * 80), 2, 4); continue; } // летит вверх
        const e = (ph - 0.3) / 0.7; lx.globalAlpha = 1 - e;
        for (let i = 0; i < 18; i++) { // искры разлетаются кругом и чуть оседают
          const a = i / 18 * Math.PI * 2, R = 5 + e * 28, x = Math.round(cx + Math.cos(a) * R), y = Math.round(cy + Math.sin(a) * R + e * e * 10);
          lx.fillStyle = i % 3 ? col : P.white; lx.fillRect(x, y, 2, 2);
          lx.fillStyle = col; lx.fillRect(Math.round(cx + Math.cos(a) * R * 0.6), Math.round(cy + Math.sin(a) * R * 0.6 + e * e * 6), 1, 1);
        }
        lx.globalAlpha = 1;
      }
    }
  }

  CV.fest = { H, spot, announce, visit, prop, overlay, fireworks };
})();
