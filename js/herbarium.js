/* CapEdu Valley — сезонные растения и гербарий. В каждом сезоне в долине растут три своих растения
   (всего 12, все встречаются в Казахстане). Подойди к растению — оно попадёт в гербарий вместе с фактом о нём.
   Гербарий открывается из меню паузы и из портфолио. Три растения сезона — награда, все двенадцать — значок «Ботаник». */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, T = CV.T, esc = CV.esc;
  const W = () => CV.world;

  /* ---------- иконки растений (палитра M плюс свои цвета) ---------- */
  const ART = {
    tulip: [['.r.r.r.', '.rrrrr.', '.rRrRr.', '..rrr..', '...g...', 'l..g..l', '.l.g.l.', '..lgl..', '...g...'], {}],
    snowdrop: [['...g...', '..gg...', '..g.g..', '.www.g.', 'wwvww..', '.w.w...', '...g...', '..lgl..', '..lgl..'], {}],
    lily: [['..g....', '.gw....', '..gw...', '...gw..', '..g.w..', 'l.g....', 'll.g...', 'lll.g..', '.ll.g..'], {}],
    edelweiss: [['...w...', '.w.w.w.', '..wyw..', 'wwyyyww', '..wyw..', '.w.w.w.', '...s...', '..ss...', '...s...'], { s: '#9aa89a' }],
    chamomile: [['.w.w.w.', 'w.wyw.w', '.wyyyw.', 'w.wyw.w', '.w.w.w.', '...g...', '..lg...', '...gl..', '...g...'], {}],
    wormwood: [['.s..s..', 's.s.s.s', '.s.ss..', 's.s.s.s', '.ssss..', '..sSs..', '...S...', '..sSs..', '...S...'], { s: '#b8c4b0', S: '#7a8a72' }],
    rosehip: [['..N.N..', '.N.N.N.', 'rN.rN..', 'Rr.Rr.N', '..N..rN', '.rN..Rr', '.Rr.N..', '...N...', '..N....'], {}],
    seabuckthorn: [['...N...', '.ooNoo.', '.oONOo.', '..oNo..', '.ooNoo.', '.oONOo.', '..oNo..', '...N...', '..N....'], { O: '#c96a1a' }],
    barberry: [['...N...', '..NgN..', '.rN.Nr.', '.R.N.R.', 'r..N..r', 'R.lNl.R', '...N...', '..N....', '..N....'], {}],
    juniper: [['...t...', '..tUt..', '.tUttt.', '.ttUtU.', 'tUtttUt', 'ttUtttt', '..NNN..', '...N...', '...N...'], { t: '#4a7a6a', U: '#5a6ad0' }],
    spruce: [['...N...', '..nNn..', '.nNnNn.', '.NnNnN.', 'nNnNnNn', '.NnNnN.', '.nNnNn.', '..NnN..', '...N...'], {}],
    rowan: [['..N....', '.N.N.w.', 'rrNrrw.', 'RrrRrr.', '.rRrr..', '..wN...', '.wwN...', '...N...', '..N....'], {}],
  };
  const M = CV.gfx.M;
  for (const k in ART) { CV.icons['hb_' + k] = CV.gfx.art(ART[k][0], Object.assign({}, M, ART[k][1])); CV.iconURL['hb_' + k] = CV.icons['hb_' + k].toDataURL(); }

  /* ---------- растения и где они растут ---------- */
  const at = (key, dx, dy) => () => { const o = W()[key]; return { x: o.x + dx, y: o.y + dy }; };
  const PLANTS = [
    { id: 'tulip', season: 'spring', name: _t("Тюльпан Грейга"), where: at('board', -34, 26),
      fact: _t("Дикий тюльпан Грейга растёт в горах и степях Казахстана. Многие садовые тюльпаны мира — его далёкие потомки.") },
    { id: 'snowdrop', season: 'spring', name: _t("Подснежник"), where: at('secret', -40, 10),
      fact: _t("Подснежник распускается одним из первых, иногда прямо сквозь тающий снег.") },
    { id: 'lily', season: 'spring', name: _t("Ландыш"), where: at('terminal', 34, 30),
      fact: _t("Ландыш пахнет чудесно, но он ядовит: им любуются, а не пробуют на вкус.") },
    { id: 'edelweiss', season: 'summer', name: _t("Эдельвейс"), where: at('cave', 46, 20),
      fact: _t("Эдельвейс растёт высоко в горах Заилийского Алатау. Белый пушок на лепестках защищает его от солнца и холода.") },
    { id: 'chamomile', season: 'summer', name: _t("Ромашка"), where: at('chest', 34, 24),
      fact: _t("Жёлтая серединка ромашки — это сотни крошечных цветков. Из ромашки заваривают успокаивающий чай.") },
    { id: 'wormwood', season: 'summer', name: _t("Полынь (жусан)"), where: at('kiosk', -30, 30),
      fact: _t("Жусан — так по-казахски называют полынь. Её горький запах — запах степи, о нём сложено много песен.") },
    { id: 'rosehip', season: 'autumn', name: _t("Шиповник"), where: at('pierSign', -20, 30),
      fact: _t("В ягодах шиповника витамина C больше, чем в лимоне. Осенью их сушат для чая.") },
    { id: 'seabuckthorn', season: 'autumn', name: _t("Облепиха"), where: at('mailbox', 40, 26),
      fact: _t("Ягоды облепихи так плотно облепляют ветки, что отсюда и пошло её название.") },
    { id: 'barberry', season: 'autumn', name: _t("Барбарис"), where: at('terminal', -10, 44),
      fact: _t("Кислые ягоды барбариса сушат и добавляют в плов — так его готовят во многих семьях Казахстана.") },
    { id: 'juniper', season: 'winter', name: _t("Арча"), where: at('cave', -46, 26),
      fact: _t("Арчой называют горный можжевельник. Он растёт очень медленно и может жить сотни лет.") },
    { id: 'spruce', season: 'winter', name: _t("Шишка тянь-шанской ели"), where: at('secret', 30, 34),
      fact: _t("Тянь-шанская ель растёт только в горах Средней Азии и бывает выше пятидесяти метров.") },
    { id: 'rowan', season: 'winter', name: _t("Рябина"), where: at('board', 40, 34),
      fact: _t("После морозов ягоды рябины становятся слаще — зимой их с удовольствием клюют птицы.") },
  ];
  const spot = p => CV.hide.free(p.where());
  const got = () => { const s = CV.state; s.herb = s.herb || {}; return s.herb; };
  const visible = () => PLANTS.filter(p => p.season === CV.season().id && !got()[p.id]);
  const count = s => Object.keys((s || CV.state).herb || {}).filter(k => PLANTS.some(p => p.id === k)).length;

  function collect(p) {
    const s = CV.state, H = got();
    H[p.id] = s.day;
    CV.sfx('plant');
    const seasonAll = PLANTS.filter(x => x.season === p.season).every(x => H[x.id]);
    let rew = CV.reward({ stars: 15, xp: { cs50: 5 } });
    if (seasonAll) rew += ' · ' + CV.reward({ coins: 40, stars: 30 });
    CV.game.sparkle && CV.game.sparkle(CV.game.player.x, CV.game.player.y - 10, ['#9ad688', '#fff', '#f7a8c4'], 10);
    ui.dialog({ who: 'gulnara', name: _t("Гербарий · {0}/{1}", count(), PLANTS.length), bg: '#d6efc0',
      text: _t("Новое растение: {0}! {1}", p.name, p.fact) + (seasonAll ? ' ' + _t("Все растения этого сезона собраны!") : ''),
      options: [{ t: _t("В гербарий! ({0})", rew) }] });
    CV.checkAch(); CV.save();
  }

  // каждый кадр снаружи в долине: подошёл к растению — собрал
  function tick(outside, pl) {
    const s = CV.state; if (!s || !outside || ui.top()) return;
    for (const p of visible()) { const q = spot(p); if (Math.hypot(pl.x - q.x, pl.y - q.y) < 12) { collect(p); break; } }
  }
  function draw(lx, cam, time) {
    if (!CV.state) return;
    for (const p of visible()) {
      const q = spot(p), im = CV.icons['hb_' + p.id];
      const X = Math.round(q.x - im.width / 2 - cam.x), Y = Math.round(q.y - im.height + 1 - cam.y);
      lx.drawImage(im, X, Y);
      if (Math.floor(time * 2 + p.id.length) % 3 === 0) { lx.fillStyle = '#fff'; lx.fillRect(X + im.width, Y - 1, 1, 1); lx.fillRect(X - 1, Y + 3, 1, 1); } // искорка, чтобы заметить
    }
  }

  /* ---------- окно гербария ---------- */
  function open() {
    const H = got(), cur = CV.season().id;
    const sec = CV.SEASONS.map(se => {
      const L = PLANTS.filter(p => p.season === se.id);
      return `<h4 class="px" style="color:${se.c}">${esc(se.n)} · ${L.filter(p => H[p.id]).length}/${L.length}${se.id === cur ? ' · ' + _t("сейчас") : ''}</h4>
        <ul class="hb-list">${L.map(p => H[p.id]
          ? `<li class="got"><img src="${CV.iconURL['hb_' + p.id]}" alt=""><div><b>${esc(p.name)}</b><small>${_t("день {0}", H[p.id])}</small><p>${esc(p.fact)}</p></div></li>`
          : `<li><img class="hb-unknown" src="${CV.iconURL['hb_' + p.id]}" alt=""><div><b>???</b><p>${se.id === cur ? _t("Растёт где-то в долине этим сезоном — ищи искорку на траве.") : _t("Появится в сезон «{0}».", se.n)}</p></div></li>`).join('')}</ul>`;
    }).join('');
    const m = ui.open('ask herbarium', `<h3 class="px">${_t("Гербарий · {0}/{1}", count(), PLANTS.length)}</h3>
      <p class="hint">${_t("Каждый сезон в долине растут три своих растения. Подойди к ним — и они попадут сюда.")}</p>
      ${sec}<div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  CV.ACH.push({ id: 'botanist', icon: 'seed', n: _t("Ботаник"), d: _t("Собери в гербарий все 12 растений четырёх сезонов"), t: s => count(s) >= PLANTS.length });
  CV.herbarium = { PLANTS, open, tick, draw, count, visible, spot, collect };
})();
