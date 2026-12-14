/* CapEdu Valley — дружба с жителями. Разговор раз в день: +2, подарок раз в день: +4, любимый: +8.
   10 очков — одно сердечко, всего 5. На 3 сердечках друг дарит ответный подарок, на 5 — лучший друг и редкая вещь. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const MAX = 5, PER = 10;

  // что можно дарить: еда и находки; инструменты и предметы для проектов — нет
  const GIFTS = ['baursak', 'coffee', 'apple', 'samsa', 'nan', 'gem', 'coal', 'copper', 'iron', 'silver', 'gold', 'diamond', 'crystal',
    'kurt', 'shubat', 'beshbarmak', 'sorpa']; // блюда казахской кухни любят все
  const LIKES = {
    aidar: ['coffee', 'apple'], madina: ['crystal', 'apple'], erlan: ['coffee', 'gold'], asel: ['samsa', 'crystal'],
    daniyar: ['baursak', 'coffee'], aigerim: ['diamond', 'coffee'], timur: ['samsa', 'gem'],
    aliya: ['coffee', 'silver'], dana: ['apple', 'baursak'], ruslan: ['samsa', 'iron'], akim: ['baursak', 'gold'], kamila: ['coffee', 'crystal'],
  };
  const DEF_LIKES = ['baursak', 'samsa', 'apple'];
  const likes = id => LIKES[id] || (/^guest/.test(id) ? ['coffee', 'gem'] : DEF_LIKES);

  const st = () => { const s = CV.state; s.friend = s.friend || {}; s.fmet = s.fmet || {}; s.fgift = s.fgift || {}; s.fbonus = s.fbonus || {}; return s; };
  const points = id => (st().friend[id] || 0);
  const level = id => Math.min(MAX, Math.floor(points(id) / PER));
  const hearts = id => '♥'.repeat(level(id)) + '♡'.repeat(MAX - level(id));
  const nameOf = n => n.name.split(' ').pop();

  function add(n, pts) {
    const s = st(), before = level(n.id);
    s.friend[n.id] = Math.min(MAX * PER, points(n.id) + pts);
    const now = level(n.id);
    if (now > before) setTimeout(() => {
      ui.toast(_t("Дружба с {0}: {1}", nameOf(n), hearts(n.id)), P.pink);
      if (now >= 3 && !s.fbonus[n.id + '3']) { s.fbonus[n.id + '3'] = 1; ui.toast(_t("{0} дарит тебе ответный подарок! {1}", nameOf(n), CV.reward({ coins: 30, stars: 20 })), P.pink); }
      if (now >= MAX && !s.fbonus[n.id + '5']) {
        s.fbonus[n.id + '5'] = 1; s.bestFriends = (s.bestFriends || 0) + 1;
        CV.addItem(s.bestFriends % 2 ? 'rareseed' : 'diamond');
        ui.toast(_t("Лучший друг: {0}! Держи редкий подарок — он в рюкзаке. {1}", nameOf(n), CV.reward({ stars: 50 })), P.pink);
        CV.game && CV.game.cheer();
      }
      CV.save();
    }, 700);
  }
  // поговорил — раз в день +2
  function met(n) {
    const s = st();
    if (!n || !n.id || s.fmet[n.id] === s.day) return;
    s.fmet[n.id] = s.day;
    add(n, 2);
  }
  // можно ли подарить то, что сейчас в руке
  function giftable(n) {
    const s = st(), it = s.inv[s.sel];
    if (!n || !n.id || !it || !GIFTS.includes(it.id) || s.fgift[n.id] === s.day) return null;
    return it.id;
  }
  function gift(n, id) {
    const s = st();
    if (!CV.takeItem(id)) return;
    s.fgift[n.id] = s.day;
    const love = likes(n.id).includes(id) || !!(CV.DISHES && CV.DISHES[id]);
    CV.sfx(love ? 'win' : 'coin');
    const item = CV.ITEMS[id].name.toLowerCase();
    add(n, love ? 8 : 4);
    ui.dialog({ who: n.id, name: n.name + ' ' + hearts(n.id), tag: n.tag, bg: n.bg,
      text: love ? _t("Ого, {0}! Это же моё любимое! Спасибо огромное!", item) : _t("Спасибо за {0}! Очень приятно.", item),
      options: [{ t: _t("Пожалуйста!") }] });
    CV.hud.update(); CV.save();
  }

  // в шапке диалога — сердечки дружбы
  const dialog = ui.dialog;
  ui.dialog = function (o) {
    if (o && o.who && CV.state && CV.state.friend && points(o.who) > 0 && !/[♥♡]/.test(o.name || '')) o = Object.assign({}, o, { name: o.name + ' ' + hearts(o.who) });
    return dialog(o);
  };

  // в окне «Друзья» — все знакомые
  function list() {
    const s = st(), ids = Object.keys(s.friend).sort((a, b) => points(b) - points(a));
    const names = Object.assign({}, ...[...(CV.game && CV.game.people ? CV.game.people() : [])].map(n => ({ [n.id]: n.name })));
    const rows = ids.map(id => `<li><b>${CV.esc(names[id] || id)}</b><span class="hearts">${hearts(id)}</span></li>`).join('');
    const m = ui.open('ask friends', `<h3 class="px">${_t("Друзья")}</h3>
      ${rows ? `<ul class="friends">${rows}</ul>` : `<p>${_t("Пока никого. Разговаривай с жителями каждый день и дари подарки: выбери еду или находку и нажми E рядом с человеком.")}</p>`}
      <p class="hint">${_t("Разговор раз в день: ♥ растёт. Подарок раз в день — быстрее, а любимый — вдвойне.")}</p>
      <div class="row2"><button class="btn orange px" data-ok>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-ok]').onclick = () => ui.close(m);
  }

  CV.friends = { met, giftable, gift, level, hearts, points, list, likes };
})();
