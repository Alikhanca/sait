/* CapEdu Valley — одежда героя и шкаф в доме.
   В шкафу можно выбрать верх, низ, головной убор, обувь и причёску. Часть вещей есть сразу, часть покупается
   за монеты, а особые вещи дают за успехи: главный подарок сезона, модули курса, хакатон.
   Сезонная одежда (шарф, шапка, шорты) надевается поверх выбранной, если это не выключено в шкафу. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // need: условие получения (функция и текст); season: даётся главным подарком сезона; price: покупка в шкафу
  const CAT = [
    { id: 'top', name: _t("Верх"), items: [
      { id: 'orange', name: _t("Оранжевая футболка"), p: { shirt: P.orange, shirtD: P.orangeD, shirtL: P.orangeL }, price: 0 },
      { id: 'green', name: _t("Зелёная рубашка"), p: { shirt: '#5aa84a', shirtD: '#3f8034', shirtL: '#7cc86a' }, price: 60 },
      { id: 'blue', name: _t("Синяя толстовка"), p: { shirt: '#3f6fc0', shirtD: '#2e559a', shirtL: '#5f8ad6' }, price: 80 },
      { id: 'white', name: _t("Белая рубашка"), p: { shirt: '#f4f1ea', shirtD: '#cfc8ba', shirtL: '#ffffff' }, price: 70 },
      { id: 'red', name: _t("Красный свитер"), p: { shirt: '#d9483b', shirtD: '#a8352b', shirtL: '#f06a5a' }, price: 90 },
      { id: 'black', name: _t("Чёрное худи хакера"), p: { shirt: '#2e2a36', shirtD: '#1a1720', shirtL: '#4a4456' }, price: 120 },
      { id: 'capedu', name: _t("Худи CapEdu"), p: { shirt: P.purple, shirtD: P.purpleD, shirtL: P.purpleL }, need: [s => CV.course.doneCount(s) >= 3, _t("Пройди 3 модуля курса")] },
      { id: 'deer', name: _t("Свитер с оленями"), p: { shirt: '#c23b3b', shirtD: '#f4f4f4', shirtL: '#e05a5a' }, season: 'winter' },
      { id: 'chapan', name: _t("Чапан"), p: { shirt: '#2b4f99', shirtD: '#f2c94c', shirtL: '#f2c94c' }, season: 'autumn' },
    ] },
    { id: 'pants', name: _t("Низ"), items: [
      { id: 'jeans', name: _t("Джинсы"), p: { pants: '#3f63b8' }, price: 0 },
      { id: 'grey', name: _t("Серые брюки"), p: { pants: '#6a6e7a' }, price: 40 },
      { id: 'khaki', name: _t("Брюки хаки"), p: { pants: '#7a7a46' }, price: 50 },
      { id: 'blackp', name: _t("Чёрные брюки"), p: { pants: '#2a2a32' }, price: 50 },
      { id: 'redp', name: _t("Красные брюки"), p: { pants: '#a8352b' }, price: 70 },
    ] },
    { id: 'hat', name: _t("Голова"), items: [
      { id: 'nohat', name: _t("Без головного убора"), p: { hat: null }, price: 0 },
      { id: 'cap', name: _t("Кепка"), p: { hat: 'cap', hatC: '#d9483b', hatL: '#f06a5a', hatD: '#a8352b' }, price: 50 },
      { id: 'beanie', name: _t("Вязаная шапка"), p: { hat: 'beanie', hatC: '#4caf50', hatL: '#6ccf70', hatD: '#3a8a3e' }, price: 40 },
      { id: 'takiya', name: _t("Такия"), p: { hat: 'takiya', hatC: '#1e5a46', hatL: '#2a7a5e', hatD: '#f2c94c' }, price: 80 },
      { id: 'phones', name: _t("Наушники"), p: { hat: 'phones', hatC: '#2e2a36', hatL: '#e0457b', hatD: '#1a1720' }, price: 100 },
      { id: 'wreath', name: _t("Весенний венок"), p: { hat: 'wreath' }, season: 'spring' },
      { id: 'panama', name: _t("Летняя панама"), p: { hat: 'bucket', hatC: '#f2d27a', hatL: '#ffe9a0', hatD: '#d4a842' }, season: 'summer' },
      { id: 'hackcap', name: _t("Кепка хакатона"), p: { hat: 'cap', hatC: '#e0457b', hatL: '#f06a96', hatD: '#a82e5a' }, need: [s => !!(s.hack && s.hack.runs), _t("Сыграй в хакатон на острове")] },
      { id: 'tripcap', name: _t("Тюбетейка путешественника"), p: { hat: 'takiya', hatC: '#7a2a4a', hatL: '#9a3a5e', hatD: '#f2c94c' }, need: [s => !!(s.trip && s.trip.done), _t("Съезди в экспедицию в Жибек-Жолы")] },
      { id: 'grad', name: _t("Шапочка выпускника"), p: { hat: 'grad', hatC: '#24202c', hatL: '#3a3446', hatD: P.yellow }, need: [s => CV.course.doneCount(s) >= CV.course.LESSONS.length, _t("Пройди весь курс CapEdu")] },
    ] },
    { id: 'shoes', name: _t("Обувь"), items: [
      { id: 'brown', name: _t("Коричневые ботинки"), p: { boots: '#5a3319' }, price: 0 },
      { id: 'sneak', name: _t("Белые кеды"), p: { boots: '#ecebe6' }, price: 40 },
      { id: 'redsn', name: _t("Красные кроссовки"), p: { boots: '#d9483b' }, price: 60 },
      { id: 'blacksh', name: _t("Чёрные ботинки"), p: { boots: '#24202a' }, price: 50 },
    ] },
    { id: 'hair', name: _t("Причёска"), items: [
      { id: 'h_chest', name: _t("Каштановые, короткие"), p: { hair: '#7a4521', hairL: '#93582c', hairD: '#5a3016', long: false }, price: 0 },
      { id: 'h_chestL', name: _t("Каштановые, длинные"), p: { hair: '#7a4521', hairL: '#93582c', hairD: '#5a3016', long: true }, price: 0 },
      { id: 'h_black', name: _t("Чёрные, короткие"), p: { hair: '#24180f', hairL: '#3a2a1e', hairD: '#120b06', long: false }, price: 0 },
      { id: 'h_blackL', name: _t("Чёрные, длинные"), p: { hair: '#24180f', hairL: '#3a2a1e', hairD: '#120b06', long: true }, price: 0 },
      { id: 'h_ginger', name: _t("Рыжие"), p: { hair: '#c0602a', hairL: '#d87a3e', hairD: '#94461c', long: false }, price: 30 },
      { id: 'h_blond', name: _t("Светлые, длинные"), p: { hair: '#d8b46a', hairL: '#ecd08c', hairD: '#b08e4a', long: true }, price: 30 },
    ] },
  ];
  const DEF = { top: 'orange', pants: 'jeans', hat: 'nohat', shoes: 'brown', hair: 'h_chest' };
  const SEASON_ITEM = { winter: 'deer', spring: 'wreath', summer: 'panama', autumn: 'chapan' };
  const SEASON_NAME = { winter: _t("зимы"), spring: _t("весны"), summer: _t("лета"), autumn: _t("осени") };
  const item = id => { for (const c of CAT) for (const i of c.items) if (i.id === id) return i; return null; };

  function st() {
    const s = CV.state;
    s.look = Object.assign({}, DEF, { season: true }, s.look || {});
    s.clothes = s.clothes || {};
    return s;
  }
  const owned = (s, it) => it.price === 0 || !!s.clothes[it.id] || (it.need && it.need[0](s));
  // палитра героя: базовая + выбранные вещи; noSeason — сезонная одежда сверху не надевается
  function pal(look) {
    const q = Object.assign({}, CV.PALS.player);
    for (const k in DEF) { const it = item(look[k]); if (it) Object.assign(q, it.p); }
    if (!q.hat) delete q.hat;
    if (look.season === false) q.noSeason = true;
    return q;
  }
  const cache = {};
  function frames() {
    if (!CV.state) return CV.chars.player;
    const L = st().look, key = JSON.stringify(L);
    return cache[key] || (cache[key] = CV.makeCharacter(pal(L)));
  }

  // главный подарок сезона приносит сезонную вещь (если её ещё нет)
  function seasonGift(se) {
    const s = st(), id = SEASON_ITEM[se];
    if (!id || s.clothes[id]) return '';
    s.clothes[id] = true;
    return _t("{0} (в шкафу)", item(id).name);
  }

  // окно шкафа: слева герой в выбранной одежде, справа вещи выбранного раздела
  let tab = 'top';
  function open() {
    const s = st();
    const m = ui.open('ask closet', '');
    const draw = () => {
      const c = CAT.find(c => c.id === tab), cur = s.look[tab];
      const rows = c.items.map(it => {
        const ok = owned(s, it), on = cur === it.id;
        const how = ok ? '' : it.season ? _t("Главный подарок {0} у фонтана{1}", SEASON_NAME[it.season], it.season === 'winter' ? _t(" (ёлки)") : '') : it.need ? it.need[1] : '';
        const btn = on ? `<span class="px owned">${_t("Надето")}</span>` : ok ? `<button class="btn px" data-on="${it.id}">${_t("Надеть")}</button>`
          : it.price ? `<button class="btn px ${s.coins >= it.price ? 'orange' : ''}" data-buy="${it.id}">${_t("{0} мон.", it.price)}</button>` : '<span class="px lock">🔒</span>';
        return `<li class="${on ? 'on' : ''}"><i class="sw" style="background:${it.p.shirt || it.p.pants || it.p.hatC || it.p.boots || it.p.hair || (it.p.hat === 'wreath' ? '#7cc86a' : '#e9c9a0')}"></i>
          <div><b>${esc(it.name)}</b>${how ? `<br><span class="hint">${esc(how)}</span>` : ''}</div>${btn}</li>`;
      }).join('');
      m.el.innerHTML = `<h3 class="px">${_t("Шкаф")}</h3>
        <div class="closet-wrap"><canvas class="closet-hero" width="18" height="26"></canvas>
          <div class="closet-side"><div class="tabs">${CAT.map(c => `<button class="btn px ${c.id === tab ? 'orange' : ''}" data-tab="${c.id}">${c.name}</button>`).join('')}</div>
          <ul class="furn closet-list">${rows}</ul></div></div>
        <label class="closet-season"><input type="checkbox" ${s.look.season ? 'checked' : ''} data-se> ${_t("Одеваться по сезону: летом шорты, осенью шарф, зимой шапка и варежки")}</label>
        <p class="hint">${_t("У тебя {0} монет", s.coins)}</p>
        <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`;
      const cv = m.el.querySelector('canvas'), g = cv.getContext('2d');
      g.drawImage(frames()[0][0], 0, 0);
      m.el.querySelector('[data-x]').onclick = () => ui.close(m);
      m.el.querySelector('[data-se]').onchange = e => { s.look.season = e.target.checked; CV.save(); draw(); };
      m.el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; CV.sfx('select'); draw(); });
      m.el.querySelectorAll('[data-on]').forEach(b => b.onclick = () => { s.look[tab] = b.dataset.on; CV.sfx('select'); CV.save(); draw(); });
      m.el.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
        const it = item(b.dataset.buy);
        if (s.coins < it.price) { ui.toast(_t("Не хватает монет: нужно {0}", it.price), '#c24470'); CV.sfx('bad'); return; }
        s.coins -= it.price; s.clothes[it.id] = true; s.look[tab] = it.id;
        CV.sfx('coin'); CV.hud.update(); CV.save(); draw();
        ui.toast(_t("{0} — теперь в шкафу и на тебе!", it.name), P.yellowD);
      });
    };
    draw();
  }

  CV.clothes = { CAT, DEF, SEASON_ITEM, item, pal, frames, open, seasonGift, owned: id => owned(st(), item(id)) };
})();
