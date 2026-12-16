/* CapEdu Valley — экспедиция в Жибек-Жолы. Билет продают в кассе вокзала в Городе (railway.js), едешь на настоящем поезде.
   Пять жителей с задачами по Python (что выведет код): проводник Ержан в поезде, начальник вокзала Мейрам, купец Самат на базаре,
   астроном Айым у обсерватории и мастерица Ұлдана у ковровой мастерской. Нужно 2 верных из 3 — и отметка в путевом листе.
   Собрал все пять отметок — экспедиция пройдена. Порядок любой, прогресс сохраняется. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, esc = CV.esc;
  const PY = _t("Что выведет этот код на Python?");

  /* ---------- новые персонажи ---------- */
  const PALS = {
    erzhan: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#2b4f99', shirtD: '#1c3670', shirtL: '#4068b0', pants: '#1f2a44', boots: '#1e1410', hat: 'cap', hatC: '#c0392b', hatL: '#e05a4a', hatD: '#1c3670' },
    meiram: { hair: '#8a8a8a', hairL: '#b0b0b0', hairD: '#5a5a5a', shirt: '#33334f', shirtD: '#22223a', shirtL: '#4a4a6a', pants: '#26324f', boots: '#1e1410', beard: '#9a9a9a', hat: 'cap', hatC: '#c0392b', hatL: '#e05a4a', hatD: '#8f2a20' },
    samat: { hair: '#1f1410', hairL: '#3a281c', hairD: '#0e0906', shirt: '#2b4f99', shirtD: '#f2c94c', shirtL: '#f2c94c', pants: '#3a2a1e', boots: '#2a1a10', beard: '#1f1410', hat: 'takiya', hatC: '#1e5a46', hatL: '#2a7a5e', hatD: '#f2c94c' },
    ayim: { hair: '#1f1410', hairL: '#3a281c', hairD: '#0e0906', shirt: '#5a3a8a', shirtD: '#3e2866', shirtL: '#7a5aaa', pants: '#26324f', boots: '#1e1410', long: true },
    uldana: { hair: '#4a2c16', hairL: '#64401f', hairD: '#30190a', shirt: '#c23b3b', shirtD: '#8f2a2a', shirtL: '#e05a5a', pants: '#5a3a6a', boots: '#3d2414', long: true, hat: 'straw' },
  };
  for (const k in PALS) { CV.PALS[k] = PALS[k]; CV.chars[k] = CV.makeCharacter(PALS[k]); }

  /* ---------- остановки ---------- */
  const STOPS = [
    { id: 'train', who: 'erzhan', name: _t("Ержан · проводник"), place: _t("Вагон №4"), bg: '#d6e4f7', scene: 'train',
      text: _t("Добро пожаловать в поезд «Город — Жибек-Жолы»! Я Ержан, проводник. Пока едем, помоги мне посчитать вагоны и места — я как раз учу Python."),
      q: [
        { q: PY, code: _t("wagons = ['А', 'Б', 'В', 'Г']\nprint(len(wagons))"), o: ['4', '3', '5', _t("Ошибка")], why: _t("len() возвращает количество элементов списка.") },
        { q: PY, code: 'seat = 17\nwagon = seat // 10 + 1\nprint(wagon)', o: ['2', '1', '1.7', '3'], why: _t("17 // 10 = 1 (деление нацело), плюс 1 — второй вагон.") },
        { q: PY, code: "for w in range(1, 4):\n    print(w, end=' ')", o: ['1 2 3', '1 2 3 4', '0 1 2 3', '0 1 2'], why: _t("range(1, 4) — числа от 1 до 3: правая граница не входит.") },
      ] },
    { id: 'station', who: 'meiram', name: _t("Мейрам · начальник вокзала"), place: _t("Вокзал Жибек-Жолы"), bg: '#f3d0cb', scene: 'station',
      text: _t("Добро пожаловать в Жибек-Жолы! Я Мейрам, начальник вокзала. Расписание поездов у нас хранится в словаре: название города — время отправления. Проверим, как ты в нём разбираешься."),
      q: [
        { q: PY, code: _t("trains = {'Алматы': '08:15', 'Туркестан': '14:40'}\nprint(trains['Туркестан'])"), o: ['14:40', '08:15', _t("Туркестан"), _t("Ошибка")], why: _t("По ключу словаря получаем его значение.") },
        { q: PY, code: _t("trains = {'Алматы': '08:15'}\ntrains['Шымкент'] = '19:05'\nprint(len(trains))"), o: ['2', '1', '3', _t("Ошибка")], why: _t("Присваивание по новому ключу добавляет пару в словарь.") },
        { q: PY, code: _t("late = 25\nif late > 30:\n    print('опоздание')\nelse:\n    print('по расписанию')"), o: [_t("по расписанию"), _t("опоздание"), '25', _t("Ошибка")], why: _t("25 > 30 — ложь, поэтому выполняется ветка else.") },
      ] },
    { id: 'bazaar', who: 'samat', name: _t("Самат · купец"), place: _t("Базар у караван-сарая"), bg: '#fbe3c4', scene: 'bazaar',
      text: _t("Салем, путешественник! Здесь когда-то останавливались караваны Шёлкового пути. Я Самат, торгую курагой и изюмом. Поможешь посчитать выручку?"),
      q: [
        { q: PY, code: 'prices = [300, 450, 120]\nprint(sum(prices))', o: ['870', '3', '450', _t("Ошибка")], why: _t("sum() складывает все числа списка.") },
        { q: PY, code: _t("fruit = 'урюк'\nprint(fruit.upper())"), o: [_t("УРЮК"), _t("урюк"), _t("Урюк"), _t("Ошибка")], why: _t("upper() делает все буквы заглавными.") },
        { q: PY, code: _t("basket = ['курага', 'изюм']\nbasket.append('орехи')\nprint(basket[-1])"), o: [_t("орехи"), _t("изюм"), _t("курага"), _t("Ошибка")], why: _t("append() добавляет в конец, а [-1] — последний элемент.") },
      ] },
    { id: 'observatory', who: 'ayim', name: _t("Айым · астроном"), place: _t("Обсерватория на холме"), bg: '#d8ccf5', scene: 'observatory',
      text: _t("Я Айым, астроном. Великие учёные Востока наблюдали звёзды ещё тысячу лет назад, а мы считаем их с помощью программ. Посмотрим на мой код?"),
      q: [
        { q: PY, code: 'def minutes(hours):\n    return hours * 60\nprint(minutes(3))', o: ['180', '3', '60', _t("Ошибка")], why: _t("Функция возвращает часы, умноженные на 60.") },
        { q: PY, code: 'stars = [5, 12, 3, 20]\nbright = [s for s in stars if s > 10]\nprint(bright)', o: ['[12, 20]', '[5, 3]', '[5, 12, 3, 20]', '2'], why: _t("Генератор списка оставляет только элементы, где условие истинно.") },
        { q: PY, code: _t("planet = 'Марс'\nprint(planet[0])"), o: [_t("М"), _t("Марс"), _t("с"), _t("Ошибка")], why: _t("Индексы в Python начинаются с нуля: [0] — первая буква.") },
      ] },
    { id: 'carpets', who: 'uldana', name: _t("Ұлдана · мастерица"), place: _t("Ковровая мастерская"), bg: '#f5d0c6', scene: 'carpets',
      text: _t("Я Ұлдана, тку текеметы и сырмаки. Узор ковра — это тот же цикл: повторяй мотив ряд за рядом. Поможешь с моим кодом?"),
      q: [
        { q: PY, code: "for i in range(1, 4):\n    print('*' * i, end=' ')", o: ['* ** ***', '*** ** *', '1 2 3', '* * *'], why: _t("Строку можно умножить на число: '*' * 3 — это '***'.") },
        { q: PY, code: _t("colors = ['красный', 'синий']\nfor c in colors:\n    print(c[0], end='')"), o: [_t("кс"), _t("красныйсиний"), _t("к с"), _t("Ошибка")], why: _t("Для каждого цвета печатаем первую букву без перевода строки.") },
        { q: PY, code: 'rows = 4\ncols = 5\nprint(rows * cols)', o: ['20', '9', '45', _t("Ошибка")], why: _t("4 ряда по 5 узоров — 20 узоров.") },
      ] },
  ];

  /* ---------- картинки остановок (240×120) ---------- */
  const W = 240, H = 120;
  function paint(kind, t) {
    const [c, x] = CV.gfx.mk(W, H);
    const r = (X, Y, w, h, col) => { x.fillStyle = col; x.fillRect(X, Y, w, h); };
    const sky = (a, b) => { for (let i = 0; i < 6; i++) r(0, i * 12, W, 12, i < 3 ? a : b); };
    const hills = (col, y, amp, ph) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let X = 0; X <= W; X += 4) x.lineTo(X, y - Math.abs(Math.sin(X / 40 + ph)) * amp); x.lineTo(W, H); x.fill(); };
    const person = (k, X, Y) => { const im = CV.chars[k][0][0]; x.drawImage(im, X, Y - im.height); };
    if (kind === 'train') {
      sky('#9fd6f2', '#c8ecff');
      const sh = (t || 0) * 30 % W; // горы бегут за окном
      x.save(); x.translate(-sh, 0); hills('#8fb8a0', 70, 22, 0); x.restore();
      x.save(); x.translate(W - sh, 0); hills('#8fb8a0', 70, 22, 0); x.restore();
      r(0, 70, W, 50, '#d9c08a');
      // интерьер вагона: стена с окнами, сиденья
      r(0, 0, W, 14, '#6a3a24'); r(0, 54, W, 66, '#8a5530'); r(0, 54, W, 3, '#a86a3c');
      for (let X = 0; X < W; X += 80) { r(X, 14, 8, 40, '#6a3a24'); r(X + 72, 14, 8, 40, '#6a3a24'); }
      for (let X = 14; X < W; X += 80) { r(X, 78, 52, 22, '#2b4f99'); r(X, 78, 52, 4, '#4068b0'); r(X + 2, 100, 4, 12, '#3a2416'); r(X + 46, 100, 4, 12, '#3a2416'); }
      r(0, 112, W, 8, '#5a3420');
      person('erzhan', 150, 112);
    } else if (kind === 'station') {
      sky('#f7c98a', '#fde4b8');
      hills('#d4a56a', 76, 10, 1);
      r(30, 30, 120, 56, '#e9d4b0'); r(26, 24, 128, 8, '#c0392b'); r(80, 10, 20, 16, '#c0392b');
      r(84, 13, 12, 10, '#fff'); r(89, 15, 1, 4, '#2b1a10'); r(89, 18, 4, 1, '#2b1a10'); // часы
      for (let X = 40; X < 140; X += 24) { r(X, 42, 14, 20, '#5a8fc0'); r(X, 42, 14, 2, '#3a6a98'); }
      r(82, 60, 16, 26, '#6a3a24');
      r(0, 86, W, 8, '#a8a8a8'); r(0, 94, W, 26, '#8a8378');
      for (let X = 0; X < W; X += 10) r(X, 104, 6, 3, '#5a3420');
      r(0, 102, W, 2, '#c9d6e3'); r(0, 110, W, 2, '#c9d6e3');
      // поезд справа
      r(160, 52, 80, 40, '#2b4f99'); r(160, 52, 80, 6, '#c0392b'); for (let X = 168; X < 236; X += 18) r(X, 62, 12, 12, '#9fd6f2');
      person('meiram', 110, 98);
    } else if (kind === 'bazaar') {
      sky('#9fd6f2', '#d8f0ff');
      r(0, 40, W, 50, '#d9b07a'); for (let X = 0; X < W; X += 12) r(X, 40, 6, 4, '#c99a5e'); // стена караван-сарая
      r(96, 16, 48, 50, '#d9b07a'); x.fillStyle = '#2aa0a0'; x.beginPath(); x.arc(120, 18, 18, Math.PI, 0); x.fill(); // ворота с бирюзовым куполом
      r(108, 40, 24, 26, '#6a3a24');
      for (const [X, a, b] of [[8, '#c0392b', '#f2c94c'], [168, '#2b4f99', '#f4efe6']]) {
        for (let i = 0; i < 64; i += 8) r(X + i, 56, 8, 10, (i / 8) % 2 ? a : b);
        r(X + 2, 66, 2, 24, '#5a3420'); r(X + 58, 66, 2, 24, '#5a3420');
        r(X + 6, 80, 52, 10, '#8a5530');
        for (let i = 0; i < 6; i++) r(X + 9 + i * 8, 76, 6, 4, ['#f2a066', '#7a3a5a', '#d9733a'][i % 3]);
      }
      r(0, 90, W, 30, '#c9b08a');
      person('samat', 80, 110);
    } else if (kind === 'observatory') {
      for (let i = 0; i < 6; i++) r(0, i * 14, W, 14, ['#14143a', '#1c1c4a', '#24245a', '#2e2e6a', '#3a3a7a', '#4a4a8a'][i]);
      for (let i = 0; i < 40; i++) r((i * 53) % W, (i * 29) % 70, 1, 1, i % 5 ? '#fff' : '#ffd84a');
      hills('#2a3a2a', 92, 14, 2);
      r(120, 50, 60, 42, '#e9d4b0'); x.fillStyle = '#c9d6e3'; x.beginPath(); x.arc(150, 50, 30, Math.PI, 0); x.fill();
      r(146, 22, 8, 28, '#2e2a36'); r(150, 18, 18, 6, '#5a6a7a'); // щель купола и телескоп
      r(142, 70, 16, 22, '#6a3a24');
      r(0, 92, W, 28, '#2a3a2a');
      person('ayim', 90, 110);
    } else {
      r(0, 0, W, H, '#e9c9a0'); r(0, 90, W, 30, '#a86a3c'); for (let X = 0; X < W; X += 16) r(X, 90, 1, 30, '#8a5530');
      const rug = (X, Y, w, h, a, b, c2) => {
        r(X, Y, w, h, a); r(X + 3, Y + 3, w - 6, h - 6, b);
        for (let i = 0; i < 3; i++) { const cx = X + w / 2, cy = Y + 10 + i * ((h - 20) / 2); r(cx - 6, cy - 2, 12, 4, c2); r(cx - 2, cy - 6, 4, 12, c2); }
        for (let i = X + 4; i < X + w - 4; i += 6) { r(i, Y + 1, 3, 1, c2); r(i, Y + h - 2, 3, 1, c2); }
      };
      rug(14, 10, 50, 70, '#8f2a2a', '#c23b3b', '#f2c94c'); rug(76, 14, 44, 60, '#1c3670', '#2b4f99', '#f4efe6'); rug(176, 10, 50, 70, '#1e5a46', '#2a7a5e', '#f2c94c');
      r(130, 60, 36, 30, '#6a3a24'); for (let i = 0; i < 6; i++) r(132 + i * 6, 46, 2, 14, '#f2c94c'); // станок
      person('uldana', 150, 110);
    }
    return c;
  }

  // прогресс: got — у кого из жителей уже есть отметка; старое сохранение (stop — номер остановки) переводится
  const st = () => {
    const s = CV.state; s.trip = s.trip || { done: 0, runs: 0 };
    const tr = s.trip;
    if (!tr.got) { tr.got = {}; for (let i = 0; i < Math.min(tr.done ? STOPS.length : tr.stop || 0, STOPS.length); i++) tr.got[STOPS[i].id] = 1; delete tr.stop; }
    return tr;
  };
  const has = id => !!st().got[id];
  const gotCount = () => STOPS.filter(S => has(S.id)).length;

  // разговор с жителем: его задача или ещё одна, если отметка уже есть
  function talk(id, n) {
    const i = STOPS.findIndex(S => S.id === id), S = STOPS[i], got = has(id);
    ui.dialog({ who: S.who, name: S.name, bg: (n && n.bg) || S.bg, text: got ? _t("Рад снова видеть! Отметка в путевом листе у тебя уже есть. Хочешь ещё задачку на Python?") : S.text, options: [
      { t: got ? _t("Ещё задачку") : _t("Решить задачу (2 из 3)"), fn: () => quiz(i) },
      { t: _t("Путевой лист ({0}/{1})", gotCount(), STOPS.length), fn: progress },
      { t: _t("Позже") }] });
  }
  function quiz(i, after) {
    const S = STOPS[i];
    CV.mini.quiz({
      title: S.place, icon: 'book', questions: CV.mini.pickQ(S.q, 3), cls: 'small',
      done(right, total) {
        const tr = st();
        if (right >= 2) {
          const first = !tr.got[S.id];
          tr.got[S.id] = 1;
          const rew = first ? CV.reward({ stars: 30 + right * 10, xp: { cs50: 15, fullstack: 10 } }) : CV.reward({ stars: 10 });
          CV.save();
          if (first && gotCount() === STOPS.length && !tr.done) return finale(after);
          ui.result({ win: true, title: _t("Отлично!"), stats: [[right + '/' + total, _t("верно")], [gotCount() + '/' + STOPS.length, _t("отметок")]], reward: rew,
            text: gotCount() < STOPS.length ? _t("Отметка в путевом листе! Осталось: {0}", esc(STOPS.filter(x => !tr.got[x.id]).map(x => x.name.split(' · ')[0]).join(', '))) : _t("Все отметки собраны. Спасибо, что помогаешь жителям!"),
            onClose: after });
        } else ui.result({ win: false, title: _t("Ещё попытка"), stats: [[right + '/' + total, _t("верно")], ['2', _t("нужно")]], text: _t("Посмотри внимательно на код и попробуй снова."), retry: () => quiz(i, after), onClose: after });
      },
    });
  }
  function finale(after) {
    const s = CV.state, tr = st();
    tr.done = s.day; tr.runs = (tr.runs || 0) + 1;
    const rew = CV.reward({ stars: 200, coins: 100, xp: { fullstack: 60 } });
    CV.game.cheer && CV.game.cheer();
    ui.result({ win: true, title: _t("Экспедиция завершена!"), stats: [[STOPS.length + '/' + STOPS.length, _t("отметок")]], reward: rew,
      text: _t("Ты проехал по Шёлковому пути с Python в рюкзаке: списки, словари, условия, функции и циклы. В шкафу дома ждёт тюбетейка путешественника!"), onClose: after });
    CV.save();
  }
  // путевой лист: кто где живёт и у кого уже есть отметка
  function progress() {
    const tr = st();
    const m = ui.open('ask trip tr-sheet', `
      <div class="tr-head"><span class="px">${_t("Путевой лист · Жибек-Жолы")}</span><span class="px tr-n">${gotCount()}/${STOPS.length}</span></div>
      <canvas class="tr-scene" width="${W}" height="${H}"></canvas>
      <ul class="tr-list">${STOPS.map(S => `<li class="${tr.got[S.id] ? 'on' : ''}"><img src="${CV.portraitURL(S.who)}" alt=""><div><b>${esc(S.name)}</b><small>${esc(S.place)}</small></div><i>${tr.got[S.id] ? '✓' : ''}</i></li>`).join('')}</ul>
      <p class="hint">${tr.done ? _t("Экспедиция пройдена! К жителям можно приезжать за новыми задачками.") : _t("Билет — в кассе вокзала на востоке Города. Туда и обратно — 30 монет.")}</p>
      <div class="row2"><button class="btn green px" data-x>${_t("Понятно")}</button></div>`);
    m.el.querySelector('canvas').getContext('2d').drawImage(paint('station', 0), 0, 0);
    m.el.querySelector('[data-x]').onclick = () => { CV.sfx('click'); ui.close(m); };
  }
  // строка в разговоре с акимом
  function option() {
    return { t: _t("Как попасть в Жибек-Жолы?"), fn: () => ui.dialog({ who: 'akim', name: _t("Аким Бекзат"), bg: '#f3d0cb',
      text: _t("Вокзал — на востоке города, в конце главной улицы. Купи билет в кассе, выйди на перрон за вокзалом и садись в поезд. В Жибек-Жолы тебя ждут пять задач по Python: проводник Ержан, начальник вокзала Мейрам, купец Самат, астроном Айым и мастерица Ұлдана."),
      options: [{ t: _t("Путевой лист ({0}/{1})", gotCount(), STOPS.length), fn: progress }, { t: _t("Спасибо!") }] }) };
  }

  CV.expedition = { STOPS, talk, quiz, progress, option, paint, has, gotCount, open: progress };
})();
