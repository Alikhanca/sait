/* CapEdu Valley — казахская кухня у Жанар. Четыре блюда, по одному на сезон: курт, шұбат, бешбармак, сорпа.
   Продукты собираются по всей долине: мука — в пекарне, мясо и молоко — на городском рынке,
   соль — в шахте (иногда выпадает вместе с рудой), зелень — у садовницы Гульнары.
   Жанар готовит из твоих продуктов. Блюдо своего сезона даёт лишнюю порцию.
   Блюда сытнее обычной еды, а соседи любят их как подарок. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- иконки ---------- */
  const ICONS = {
    flour: ['...SSSS...', '..cwwwwc..', '..cSSSSc..', '.cwwwwwwc.', 'cwwwwwwwwc', 'cwwccwwwwc', 'cwwwwwccwc', 'cwwwwwwwwc', '.cccccccc.'],
    meat: ['...rrrr....', '.rrkkrrrr..', 'rrkkrrrrrr.', 'rrrrrkkrrww', '.rrrrrrrrww', '..RRRRRR.ww', '.........w.'],
    milk: ['...SSS...', '...www...', '..wwwww..', '.wwwwwww.', '.wvvvvvw.', '.wvuuuvw.', '.wvvvvvw.', '.wwwwwww.', '..SSSSS..'],
    salt: ['.....w.....', '....wkw....', '..wwwkww.w.', '.wkwwwwkwkw', 'wwwkwwwwwww', '.sssssssss.', '..SSSSSSS..'],
    herb: ['.g...g...g.', 'gGg.gGg.gGg', '.g...g...g.', '..g..g..g..', '...g.g.g...', '....ggg....', '....rrr....', '....ggg....', '....g.g....'],
    beshbarmak: ['....rNr.....', '...rRrRr....', '..ccrrrcccc.', '.cyycyycyyc.', 'wcyyccyycyyw', 'wwwwwwwwwwww', '.SSSSSSSSSS.'],
    kurt: ['..ww...ww..', '.wcww.wcww.', '.wwwc.wwwc.', '..cc...cc..', '....ww.....', '...wcww....', '...wwwc....', '....cc.....'],
    shubat: ['..........', 'wwwwwwwwww', 'tcccccccct', 'tttttttttt', '.ttwttwtt.', '..tttttt..', '...tttt...'],
    sorpa: ['..s....s..', '...s..s...', '..s....s..', 'nnnnnnnnnn', 'NyoyyyyoyN', 'nnnnnnnnnn', '.NnnnnnnN.', '..NNNNNN..'],
  };
  for (const k in ICONS) { CV.icons[k] = CV.gfx.art(ICONS[k], CV.gfx.M); CV.iconURL[k] = CV.icons[k].toDataURL(); }

  /* ---------- продукты ---------- */
  const ING = {
    flour: { name: _t("Мука"), where: _t("в пекарне у Жанар"), desc: _t("Мешочек муки. Продаёт Жанар в пекарне. Нужна для бешбармака.") },
    meat: { name: _t("Мясо"), where: _t("на рынке в городе, у Тимура-аги"), desc: _t("Свежее мясо с городского рынка (лавка самсы). Нужно для бешбармака и сорпы.") },
    milk: { name: _t("Молоко"), where: _t("на рынке в городе, у Гаухар"), desc: _t("Молоко с городского рынка (фруктовая лавка). Из него делают курт и шұбат.") },
    salt: { name: _t("Соль"), where: _t("в шахте: иногда выпадает вместе с рудой"), desc: _t("Каменная соль из шахты. Попадается, когда добываешь руду.") },
    herb: { name: _t("Зелень"), where: _t("у Гульнары: поговори с ней у клумб"), desc: _t("Пучок укропа и лука от садовницы Гульнары. Она делится им раз в день.") },
  };
  /* ---------- блюда: season — когда это блюдо готовят, need — продукты, n — сколько порций ---------- */
  const DISHES = {
    kurt: { name: _t("Курт"), season: 'spring', food: 20, n: 3, need: { milk: 2, salt: 1 },
      desc: _t("Солёные шарики из сушёного кисломолочного сыра. Весной их сушат на солнце и берут в дорогу.") },
    shubat: { name: _t("Шұбат"), season: 'summer', food: 35, n: 2, need: { milk: 2, herb: 1 },
      desc: _t("Прохладный напиток из верблюжьего молока. Летом лучше всего утоляет жажду.") },
    beshbarmak: { name: _t("Бешбармак"), season: 'autumn', food: 80, n: 1, need: { flour: 1, meat: 1, herb: 1, salt: 1 },
      desc: _t("Главное блюдо дастархана: мясо и тонкое тесто. «Бес бармақ» значит «пять пальцев»: раньше его ели руками.") },
    sorpa: { name: _t("Сорпа"), season: 'winter', food: 45, n: 2, need: { meat: 1, herb: 1, salt: 1 },
      desc: _t("Горячий мясной бульон. Зимой согревает лучше любой шапки.") },
  };
  for (const k in ING) CV.ITEMS[k] = { name: ING[k].name, desc: ING[k].desc };
  for (const k in DISHES) {
    const d = DISHES[k];
    CV.ITEMS[k] = { name: d.name, desc: _t("{0} Выбери и нажми E: +{1} энергии.", d.desc, d.food) };
    CV.FOOD[k] = d.food;
  }
  CV.DISHES = DISHES;

  const st = () => { const s = CV.state; s.cook = s.cook || {}; s.herbDay = s.herbDay || 0; return s; };
  const seasonName = id => (CV.SEASONS.find(x => x.id === id) || {}).n || '';
  const canCook = id => Object.entries(DISHES[id].need).every(([k, n]) => CV.count(k) >= n);
  const cookedKinds = s => Object.keys((s || CV.state).cook || {}).filter(k => DISHES[k]).length;

  function cook(id, after) {
    const s = st(), d = DISHES[id];
    if (!canCook(id)) { CV.sfx('bad'); return ui.toast(_t("Не хватает продуктов для блюда «{0}»", d.name), '#c24470'); }
    for (const [k, n] of Object.entries(d.need)) CV.takeItem(k, n);
    const seasonal = CV.season().id === d.season;
    const n = d.n + (seasonal ? 1 : 0);
    const first = !s.cook[id];
    s.cook[id] = (s.cook[id] || 0) + 1;
    s.cooked = (s.cooked || 0) + 1;
    CV.addItem(id, n);
    CV.game.float(id, '+' + n, P.yellowL);
    CV.sfx('win');
    let msg = _t("Жанар приготовила: {0} ×{1}", d.name, n);
    if (seasonal) msg += _t(" (блюдо сезона: +1 порция)");
    if (first) msg += ' · ' + CV.reward({ stars: 20 });
    else CV.save();
    ui.toast(msg, '#b5653a');
    if (first && cookedKinds() === Object.keys(DISHES).length) setTimeout(() => { CV.game.cheer(); ui.toast(_t("Все четыре блюда приготовлены! Ты настоящий хозяин дастархана"), '#b5653a'); }, 1200);
    CV.hud.update();
    if (after) after();
  }

  // книга рецептов у Жанар: все четыре блюда, блюдо сезона сверху
  function open() {
    const s = st(), cur = CV.season().id;
    const order = Object.keys(DISHES).sort((a, b) => (DISHES[b].season === cur) - (DISHES[a].season === cur));
    const row = id => {
      const d = DISHES[id], ok = canCook(id), seasonal = d.season === cur;
      const need = Object.entries(d.need).map(([k, n]) => {
        const have = CV.count(k);
        return `<span class="kt-ing ${have >= n ? 'ok' : ''}" title="${esc(_t("Где взять: {0}", ING[k].where))}">${CV.iconHTML(k, 'sm')}${esc(ING[k].name)} ${Math.min(have, n)}/${n}</span>`;
      }).join('');
      return `<li class="${seasonal ? 'season' : ''}">
        <div class="kt-head">${CV.iconHTML(id)}<b>${esc(d.name)}</b><span class="kt-tag px">${seasonal ? _t("блюдо сезона") : esc(seasonName(d.season))}</span>${s.cook[id] ? `<span class="kt-done">✓ ×${s.cook[id]}</span>` : ''}</div>
        <p>${esc(d.desc)} <i>${_t("+{0} энергии, порций: {1}", d.food, d.n + (seasonal ? 1 : 0))}</i></p>
        <div class="kt-need">${need}</div>
        <button class="btn ${ok ? 'orange' : ''} px" data-c="${id}" ${ok ? '' : 'disabled'}>${_t("Приготовить")}</button></li>`;
    };
    const where = Object.keys(ING).map(k => `<li>${CV.iconHTML(k, 'sm')}<b>${esc(ING[k].name)}</b> — ${esc(ING[k].where)}</li>`).join('');
    const m = ui.open('ask kitchen', `<h3 class="px">${_t("Казахская кухня")}</h3>
      <p class="hint">${_t("Принеси продукты — Жанар приготовит. Блюдо сезона даёт лишнюю порцию. Соседи очень любят такие подарки.")}</p>
      <ul class="kt-list">${order.map(row).join('')}</ul>
      <h4 class="px">${_t("Где взять продукты")}</h4>
      <ul class="kt-where">${where}</ul>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => cook(b.dataset.c, () => { ui.close(m); open(); }));
  }

  // соль из шахты: с каждой добытой рудой шанс 1 к 5
  function mined() {
    if (Math.random() >= 0.2) return;
    CV.addItem('salt');
    setTimeout(() => { CV.game.float('salt', '+1', '#fff'); ui.toast(_t("В породе нашлась соль! +1 · для казахской кухни"), '#b07a4a'); }, 500);
  }
  // зелень от Гульнары: раз в день, когда она работает у клумб
  function herbs(v) {
    const s = st();
    if (s.herbDay === s.day) return false;
    s.herbDay = s.day;
    CV.addItem('herb', 2);
    CV.game.float('herb', '+2', P.leafL);
    CV.save();
    ui.dialog({ who: v.id, name: v.name + ' · ' + v.job, bg: v.bg,
      text: _t("Укроп и лук с моей грядки — держи пучок! Жанар как раз варит из зелени казахские блюда. Завтра дам ещё."),
      options: [{ t: _t("Рахмет!") }] });
    return true;
  }
  // продукты в лавках: мука у Жанар, мясо и молоко на рынке
  function buy(id, price, n) {
    n = n || 1;
    const s = CV.state, cost = price * n;
    if (s.coins < cost) { CV.sfx('bad'); return ui.toast(_t("Не хватает монет: нужно {0}", cost), '#c24470'); }
    s.coins -= cost; CV.addItem(id, n); CV.sfx('coin'); CV.game.float(id, '+' + n);
    ui.toast(_t("{0} ×{1} в рюкзаке. Отнеси Жанар в пекарню — она приготовит блюдо", ING[id].name, n), '#b5653a');
    CV.save(); CV.hud.update();
  }

  CV.kitchen = { ING, DISHES, open, cook, canCook, mined, herbs, buy, cookedKinds };
})();
