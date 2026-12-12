/* CapEdu Valley — мебель для дома. Каталог лежит на коврике; купленная вещь сразу встаёт на место.
   Часть вещей полезна: книжный шкаф даёт утром опыт CS50, аквариум — очки. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, esc = CV.esc;

  const ITEMS = [
    { id: 'clock', name: 'Часы', price: 40, desc: 'Над кроватью. Стрелки показывают время в долине.' },
    { id: 'poster', name: 'Постер «Hello, World!»', price: 60, desc: 'Над столом. С этой строки начинал каждый программист.' },
    { id: 'books', name: 'Книжный шкаф', price: 90, desc: 'Каждое утро: +5 XP CS50 — читаешь перед завтраком.', solid: { x: 44, y: 44, w: 12, h: 24 } },
    { id: 'lamp', name: 'Торшер', price: 50, desc: 'Вечером даёт тёплый свет — в доме уютно.', solid: { x: 40, y: 108, w: 8, h: 6 } },
    { id: 'aqua', name: 'Аквариум', price: 150, desc: 'Рыбки плавают и радуют: каждое утро +5 очков.', solid: { x: 119, y: 104, w: 28, h: 10 } },
  ];
  const has = id => !!((CV.state && CV.state.furn) || {})[id];
  const spot = { x: 64, y: 96 }; // каталог на коврике

  // твёрдая мебель — для проверки проходимости в доме
  const solids = () => ITEMS.filter(i => i.solid && has(i.id)).map(i => i.solid);

  function shop() {
    const s = CV.state; s.furn = s.furn || {};
    const rows = ITEMS.map(i => `<li><div><b>${esc(i.name)}</b><br><span class="hint">${esc(i.desc)}</span></div>
      ${has(i.id) ? '<span class="px owned">Есть</span>' : `<button class="btn px ${s.coins >= i.price ? 'orange' : ''}" data-buy="${i.id}">${i.price} мон.</button>`}</li>`).join('');
    const m = ui.open('ask shop', `<h3 class="px">Каталог мебели</h3><p class="hint">У тебя ${s.coins} монет</p><ul class="furn">${rows}</ul>
      <div class="row2"><button class="btn px" data-x>Закрыть</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const it = ITEMS.find(i => i.id === b.dataset.buy);
      if (s.coins < it.price) { CV.sfx('bad'); return ui.toast('Не хватает монет: нужно ' + it.price, '#c24470'); }
      s.coins -= it.price; s.furn[it.id] = s.day;
      CV.sfx('coin'); CV.game.cheer(); CV.hud.update(); CV.save();
      ui.close(m); ui.toast(it.name + ' — теперь в твоём доме!', P.yellowD);
    });
  }
  // утренние бонусы от мебели
  function morning() {
    const r = [];
    if (has('books')) r.push(CV.reward({ xp: { cs50: 5 } }));
    if (has('aqua')) r.push(CV.reward({ stars: 5 }));
    if (r.length) setTimeout(() => ui.toast('Дом радует: ' + r.join(' · '), '#b5653a'), 8000);
  }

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
    } else if (f === 'catalog') {
      px(spot.x - 5, spot.y - 4, 10, 7, P.ol); px(spot.x - 4, spot.y - 3, 8, 5, '#fff4d6'); px(spot.x - 3, spot.y - 2, 4, 1, P.red); px(spot.x - 3, spot.y, 6, 1, '#b9a98a');
    }
  }

  CV.furniture = { ITEMS, has, spot, solids, shop, morning, drawWall, floorItems, drawFloor };
})();
