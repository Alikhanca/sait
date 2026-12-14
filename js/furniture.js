/* CapEdu Valley — мебель для дома. Каталог лежит на коврике; купленная вещь сразу встаёт на место.
   Часть вещей полезна: книжный шкаф даёт утром опыт CS50, аквариум — очки, на диване можно отдохнуть, на домбыре — сыграть. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, esc = CV.esc;

  const ITEMS = [
    { id: 'clock', name: _t("Часы"), price: 40, desc: _t("Над кроватью. Стрелки показывают время в долине.") },
    { id: 'poster', name: _t("Постер «Hello, World!»"), price: 60, desc: _t("Над столом. С этой строки начинал каждый программист.") },
    { id: 'books', name: _t("Книжный шкаф"), price: 90, desc: _t("Каждое утро: +5 XP CS50 — читаешь перед завтраком."), solid: { x: 44, y: 44, w: 12, h: 24 } },
    { id: 'lamp', name: _t("Торшер"), price: 50, desc: _t("Вечером даёт тёплый свет — в доме уютно."), solid: { x: 40, y: 108, w: 8, h: 6 } },
    { id: 'aqua', name: _t("Аквариум"), price: 150, desc: _t("Рыбки плавают и радуют: каждое утро +5 очков."), solid: { x: 119, y: 104, w: 28, h: 10 } },
    { id: 'cactus', name: _t("Кактус"), price: 25, desc: _t("На подоконнике. Не требует полива — как хороший код, который просто работает.") },
    { id: 'garland', name: _t("Гирлянда"), price: 45, desc: _t("Под потолком. Вечером огоньки мигают разными цветами.") },
    { id: 'dombra', name: _t("Домбыра"), price: 100, desc: _t("Висит на стене у кровати. Подойди и нажми E — сыграешь кюй: раз в день +10 очков.") },
    { id: 'syrmak', name: _t("Сырмак"), price: 90, desc: _t("Казахский войлочный ковёр с узором «кошкар мүйіз» — в уголке у шкафа.") },
    { id: 'sofa', name: _t("Диван"), price: 140, desc: _t("Под доской дел. Посиди на нём: раз в день +20 энергии."), solid: { x: 202, y: 44, w: 32, h: 12 } },
    { id: 'monitor', name: _t("Второй монитор"), price: 110, desc: _t("На столе рядом с ноутбуком. Каждое утро +5 XP Backend: логи на втором экране.") },
    { id: 'beanbag', name: _t("Кресло-мешок"), price: 70, desc: _t("Мягкое и большое: в нём удобно читать конспекты. Каждое утро +3 XP CS50."), solid: { x: 181, y: 108, w: 15, h: 8 } },
    { id: 'cattower', name: _t("Домик для Байта"), price: 80, desc: _t("Когтеточка с домиком. Байт доволен: каждое утро +3 очка."), solid: { x: 203, y: 108, w: 17, h: 10 } },
    { id: 'ficus', name: _t("Фикус"), price: 60, desc: _t("Большое растение в углу. С ним в доме свежо и зелено."), solid: { x: 224, y: 110, w: 10, h: 8 } },
  ];
  const has = id => !!((CV.state && CV.state.furn) || {})[id];
  const spot = { x: 64, y: 96 }; // каталог на коврике

  // твёрдая мебель — для проверки проходимости в доме
  const solids = () => ITEMS.filter(i => i.solid && has(i.id)).map(i => i.solid);

  function shop() {
    const s = CV.state; s.furn = s.furn || {};
    const rows = ITEMS.map(i => `<li><div><b>${esc(i.name)}</b><br><span class="hint">${esc(i.desc)}</span></div>
      ${has(i.id) ? `<span class="px owned">${_t("Есть")}</span>` : `<button class="btn px ${s.coins >= i.price ? 'orange' : ''}" data-buy="${i.id}">${_t("{0} мон.", i.price)}</button>`}</li>`).join('');
    const m = ui.open('ask shop', `<h3 class="px">${_t("Каталог мебели")}</h3><p class="hint">${_t("У тебя {0} монет", s.coins)}</p><ul class="furn">${rows}</ul>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const it = ITEMS.find(i => i.id === b.dataset.buy);
      if (s.coins < it.price) { CV.sfx('bad'); return ui.toast(_t("Не хватает монет: нужно {0}", it.price), '#c24470'); }
      s.coins -= it.price; s.furn[it.id] = s.day;
      CV.sfx('coin'); CV.game.cheer(); CV.hud.update(); CV.save();
      ui.close(m); ui.toast(_t("{0} — теперь в твоём доме!", it.name), P.yellowD);
    });
  }
  // утренние бонусы от мебели
  function morning() {
    const r = [];
    if (has('books')) r.push(CV.reward({ xp: { cs50: 5 } }));
    if (has('aqua')) r.push(CV.reward({ stars: 5 }));
    if (has('monitor')) r.push(CV.reward({ xp: { backend: 5 } }));
    if (has('cattower')) r.push(CV.reward({ stars: 3 }));
    if (has('beanbag')) r.push(CV.reward({ xp: { cs50: 3 } }));
    if (r.length) setTimeout(() => ui.toast(_t("Дом радует: {0}", r.join(' · ')), '#b5653a'), 8000);
  }

  // мебель, с которой можно что-то сделать: диван и домбыра
  function targets(L) {
    const s = CV.state;
    if (has('sofa')) L.push({ x: 212, y: 50, r: 10, label: s.sofaDay === s.day ? _t("Диван (ты уже отдохнул)") : _t("Посидеть на диване"), act: () => {
      if (s.sofaDay === s.day) return ui.toast(_t("Сегодня ты уже отдыхал на диване. Завтра снова"), '#b5653a');
      s.sofaDay = s.day; s.energy = Math.min(100, s.energy + 20);
      CV.sfx('ok'); CV.hud.update(); CV.save(); ui.toast(_t("Отдохнул на диване: +20 энергии"), '#b5653a');
    } });
    if (has('dombra')) L.push({ x: 51, y: 60, r: 10, label: _t("Сыграть на домбыре"), act: () => {
      CV.sfx('select'); [180, 360, 560, 760].forEach(t => setTimeout(() => CV.sfx(t % 400 ? 'click' : 'select'), t));
      strum = performance.now() / 1000;
      if (s.dombraDay === s.day) return ui.toast(_t("Звучит кюй «Адай». Красиво!"), '#b5653a');
      s.dombraDay = s.day;
      ui.toast(_t("Ты сыграл кюй «Адай»! {0}", CV.reward({ stars: 10 })), '#b5653a'); CV.save();
    } });
  }
  let strum = -9;

  /* ---------- рисование ---------- */
  // на стене: рисуется сразу после комнаты
  function drawWall(lx, cam, time) {
    const s = CV.state, px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(x - cam.x, y - cam.y, w, h); };
    if (has('clock')) {
      px(19, 3, 14, 14, P.ol); px(20, 4, 12, 12, P.woodD); px(21, 5, 10, 10, P.white);
      const m = s.minutes, cx = 26, cy = 10;
      const hand = (a, L, c) => { for (let i = 1; i <= L; i++) px(Math.round(cx + Math.sin(a) * i), Math.round(cy - Math.cos(a) * i), 1, 1, c); };
      hand((m % 60) / 60 * Math.PI * 2, 4, P.ol); hand(((m / 60) % 12) / 12 * Math.PI * 2, 2, P.red); px(cx, cy, 1, 1, P.ol);
    }
    if (has('syrmak')) { // ковёр на полу: красное поле, жёлтые рога-завитки, синяя кайма
      px(176, 66, 52, 26, P.ol); px(177, 67, 50, 24, '#2b4f99'); px(179, 69, 46, 20, '#c23b3b');
      for (let i = 0; i < 3; i++) {
        const X = 184 + i * 14, Y = 74;
        px(X, Y, 6, 2, '#f2c94c'); px(X + 2, Y + 2, 2, 4, '#f2c94c'); px(X - 1, Y - 2, 2, 2, '#f2c94c'); px(X + 5, Y - 2, 2, 2, '#f2c94c');
        px(X - 1, Y + 6, 2, 2, '#f2c94c'); px(X + 5, Y + 6, 2, 2, '#f2c94c'); px(X, Y + 8, 6, 1, '#f2c94c');
      }
      for (let X = 178; X < 226; X += 4) { px(X, 67, 2, 1, '#f4f4f4'); px(X + 2, 90, 2, 1, '#f4f4f4'); }
    }
    if (has('garland')) { // провод с лампочками вдоль потолка
      const night = s.minutes >= 18 * 60 || s.minutes < 7 * 60, C = ['#ff5a5a', '#f2c94c', '#5ac8ff', '#7dff9a', '#ff8fb1'];
      for (let X = 8; X < 232; X += 2) px(X, 2 + Math.round(Math.sin(X / 9) * 1.2), 2, 1, '#3a3346');
      for (let i = 0, X = 12; X < 230; X += 9, i++) {
        const on = night ? (Math.floor(time * 2) + i) % 3 !== 0 : false;
        px(X, 3 + Math.round(Math.sin(X / 9) * 1.2), 2, 2, on ? C[i % 5] : '#8a8296');
      }
    }
    if (has('dombra')) { // домбыра на стене: грушевидный корпус и длинный гриф
      const sw = time - strum < 1.2 ? Math.round(Math.sin((time - strum) * 30)) : 0;
      const X = 42 + sw;
      px(X - 1, 1, 3, 19, P.ol); px(X, 2, 1, 18, '#a86a3c'); px(X - 2, 0, 5, 3, P.woodDD);
      [4, 6, 8, 8, 10, 10, 10, 8, 6].forEach((w, i) => { px(X - w / 2 - 1, 18 + i, w + 3, 1, P.ol); });
      [2, 4, 6, 6, 8, 8, 8, 6, 4].forEach((w, i) => { px(X - w / 2, 19 + i, w + 1, 1, i < 3 ? '#dba46a' : '#c98f55'); });
      px(X - 1, 22, 3, 3, P.woodDD); px(X, 3, 1, 22, '#f4f1ea');
    }
    if (has('cactus')) { px(71, 24, 6, 6, P.ol); px(72, 26, 4, 3, P.brick); px(73, 20, 2, 6, P.leafD); px(73, 20, 1, 6, P.leaf); px(71, 22, 2, 1, P.leaf); px(75, 21, 1, 2, P.leaf); px(74, 19, 1, 1, P.pinkL); }
    if (has('monitor')) { px(88, 19, 8, 10, P.ol); px(89, 20, 6, 7, '#16241c'); px(90, 21, 3, 1, '#f7c93c'); px(90, 23, 4, 1, '#93d3f7'); px(90, 25, 2, 1, '#ff8fb1'); px(91, 28, 2, 2, '#3a3346'); }
    if (has('poster')) {
      px(90, 3, 30, 14, P.ol); px(91, 4, 28, 12, '#1d2433');
      px(93, 6, 3, 1, '#7dff9a'); px(97, 6, 8, 1, '#f7c93c'); px(93, 9, 14, 1, '#93d3f7'); px(93, 12, 10, 1, '#ff8fb1');
      if (Math.floor(time * 2) % 2) px(104, 12, 2, 1, P.white);
    }
  }
  // на полу: участвует в сортировке по глубине
  function floorItems() {
    const L = [];
    if (has('books')) L.push({ sy: 66, f: 'books' });
    if (has('lamp')) L.push({ sy: 113, f: 'lamp' });
    if (has('aqua')) L.push({ sy: 114, f: 'aqua' });
    for (const [id, sy] of [['sofa', 56], ['beanbag', 116], ['cattower', 118], ['ficus', 118]]) if (has(id)) L.push({ sy, f: id });
    L.push({ sy: spot.y + 2, f: 'catalog' });
    return L;
  }
  function drawFloor(lx, cam, time, f) {
    const px = (x, y, w, h, c) => { lx.fillStyle = c; lx.fillRect(x - cam.x, y - cam.y, w, h); };
    if (f === 'books') {
      px(44, 38, 12, 30, P.ol); px(45, 39, 10, 28, P.woodD);
      const C = [P.purple, P.teal, P.red, P.blue, P.yellow, P.pink];
      for (const [y, k] of [[40, 0], [49, 2], [58, 4]]) { px(45, y + 7, 10, 1, P.wood); for (let i = 0; i < 4; i++) px(46 + i * 2, y + 1, 2, 6 - (i % 2), C[(k + i) % 6]); }
    } else if (f === 'lamp') {
      px(43, 112, 6, 2, P.ol); px(45, 92, 2, 20, P.ol);
      px(39, 84, 14, 9, P.ol); px(40, 85, 12, 7, '#f2c94c'); px(40, 85, 12, 1, '#ffe9a0');
      if (CV.state.minutes >= 17.5 * 60) px(40, 85, 12, 7, '#ffe9a0');
    } else if (f === 'aqua') {
      px(119, 107, 28, 8, P.ol); px(120, 108, 26, 6, P.woodD); px(120, 108, 26, 1, P.wood);
      px(119, 90, 28, 18, P.ol); px(120, 91, 26, 16, '#5ac8ff'); px(120, 91, 26, 2, '#9be3ff');
      px(120, 104, 26, 3, '#e0c080'); px(123, 97, 2, 7, P.leaf); px(141, 95, 2, 9, P.leafD);
      for (let k = 0; k < 3; k++) {
        const t = time * (0.35 + k * 0.12) + k * 2, x = 122 + Math.round((Math.sin(t) * 0.5 + 0.5) * 19), y = 94 + k * 3, dir = Math.cos(t) > 0;
        px(x, y, 3, 2, [P.orange, P.yellow, P.pink][k]); px(dir ? x - 1 : x + 3, y, 1, 2, [P.orangeD, P.yellowD, P.red][k]);
      }
      if (Math.floor(time * 1.5) % 3 === 0) px(133, 94 - Math.floor(time * 4) % 3, 1, 1, P.white);
    } else if (f === 'sofa') { // спинка у стены, сиденье, подлокотники и подушки
      px(202, 32, 32, 25, P.ol); px(203, 33, 30, 11, '#4f86a8'); px(203, 33, 30, 1, '#6fa2c2');
      px(203, 44, 30, 11, '#3a6a88'); px(203, 44, 30, 1, '#6fa2c2'); px(217, 45, 1, 9, '#2e5570');
      px(202, 40, 4, 16, '#2e5570'); px(230, 40, 4, 16, '#2e5570'); px(203, 40, 2, 1, '#6fa2c2'); px(231, 40, 2, 1, '#6fa2c2');
      px(207, 37, 7, 6, '#f2c94c'); px(222, 37, 7, 6, '#e05a5a'); px(207, 37, 7, 1, '#ffe9a0'); px(222, 37, 7, 1, '#ff8a8a');
      px(204, 55, 2, 2, P.woodDD); px(230, 55, 2, 2, P.woodDD);
    } else if (f === 'beanbag') {
      px(180, 101, 18, 16, P.ol); px(181, 103, 16, 13, '#e8628f'); px(182, 102, 12, 2, '#e8628f'); px(183, 104, 8, 3, '#f59ab8'); px(181, 113, 16, 3, '#c94473');
    } else if (f === 'cattower') { // домик с круглым входом, столбик с канатом, полочка сверху
      px(202, 99, 18, 19, P.ol); px(203, 100, 16, 17, '#8a5a3a'); px(203, 100, 16, 2, '#a8703c');
      px(208, 106, 6, 8, '#3a2416'); px(207, 107, 8, 6, '#3a2416');
      px(208, 86, 6, 14, P.ol); px(209, 86, 4, 13, '#e0c39a'); for (let Y = 88; Y < 99; Y += 3) px(209, Y, 4, 1, '#b08e5a');
      px(202, 82, 18, 5, P.ol); px(203, 83, 16, 3, '#c9a77a'); px(203, 83, 16, 1, '#e0c39a');
    } else if (f === 'ficus') { // кадка и пышная крона
      px(223, 106, 12, 12, P.ol); px(224, 107, 10, 10, '#c66a3a'); px(224, 107, 10, 2, '#e08a5a');
      px(228, 96, 2, 11, P.woodD);
      for (const [X, Y, w, h, c] of [[221, 86, 9, 8, P.leaf], [227, 82, 9, 9, P.leafL], [222, 93, 8, 6, P.leafD], [229, 91, 7, 7, P.leaf], [225, 79, 6, 5, P.leafLL || P.leafL]]) { px(X - 1, Y - 1, w + 2, h + 2, P.ol); }
      for (const [X, Y, w, h, c] of [[221, 86, 9, 8, P.leaf], [227, 82, 9, 9, P.leafL], [222, 93, 8, 6, P.leafD], [229, 91, 7, 7, P.leaf], [225, 79, 6, 5, P.leafLL || P.leafL]]) px(X, Y, w, h, c);
    } else if (f === 'catalog') {
      px(spot.x - 5, spot.y - 4, 10, 7, P.ol); px(spot.x - 4, spot.y - 3, 8, 5, '#fff4d6'); px(spot.x - 3, spot.y - 2, 4, 1, P.red); px(spot.x - 3, spot.y, 6, 1, '#b9a98a');
    }
  }

  CV.furniture = { ITEMS, has, spot, solids, shop, morning, drawWall, floorItems, drawFloor, targets };
})();
