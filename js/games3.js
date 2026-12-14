/* CapEdu Valley — мини-игры третьего этапа:
   «Конфликт слияния» (Тимур, Git), «Вёрстка по макету» (Мадина, Frontend), «Найди выброс» (Айгерим, данные) */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc, MG = CV.mini;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const passed = id => { const p = CV.prog(); const first = !p[id]; p[id] = (p[id] || 0) + 1; return first; };
  const ROUNDS = 4;

  // общая рамка: заголовок, задание, рабочая область, пояснение и кнопки
  function frame(cls, icon, title, wrap) {
    const m = ui.open('mg ' + cls, `
      <div class="mg-head modal-card"><span class="px">${CV.iconHTML(icon, 'sm')} ${esc(title)}</span><span class="px g3-n"></span></div>
      <div class="mg-body"><div class="modal-card qa-card">
        <p class="qa-task"></p>
        <div class="g3-work"></div>
        <p class="qa-why"></p>
        <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn orange px hidden" data-next>${_t("Дальше →")}</button></div>
      </div></div>`, { wrap });
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    return { m, task: $('.qa-task', m.el), work: $('.g3-work', m.el), why: $('.qa-why', m.el), next: $('[data-next]', m.el), n: $('.g3-n', m.el) };
  }
  function say(f, ok, text) { f.why.className = 'qa-why ' + (ok ? 'ok' : 'bad'); f.why.innerHTML = text; }

  /* =====================================================================
     Git: конфликт слияния. Прочитай задачу и реши, какую версию оставить
     ===================================================================== */
  const MERGE = [
    { file: 'shopping.md', task: _t("Обе ветки добавили по пункту в список покупок. Нужны оба пункта."),
      ours: [_t("- молоко")], theirs: [_t("- хлеб")], ok: 'both', why: _t("Изменения не спорят друг с другом — просто оставляем обе строки и убираем маркеры.") },
    { file: 'server.js', task: _t("В main порт поменяли на 8080, в ветке feature — на 3000. Команда договорилась: сервер слушает 3000."),
      ours: ['const PORT = 8080;'], theirs: ['const PORT = 3000;'], ok: 'theirs', why: _t("Обе строки сразу оставить нельзя — переменная объявится дважды. Выбираем версию из feature.") },
    { file: 'users.js', task: _t("В main исправили баг: совершеннолетним считается тот, кому 18 и больше. В feature осталась старая проверка."),
      ours: ['if (age >= 18) allow();'], theirs: ['if (age > 18) allow();'], ok: 'ours', why: _t("В HEAD — исправленная версия. Старая проверка не пускала тех, кому ровно 18.") },
    { file: 'App.jsx', task: _t("В main подключили React, в feature — библиотеку axios для запросов. Файлу нужны обе."),
      ours: ["import React from 'react';"], theirs: ["import axios from 'axios';"], ok: 'both', why: _t("Два разных импорта прекрасно уживаются в одном файле.") },
    { file: 'config.js', task: _t("В feature тайм-аут увеличили до 30 секунд, чтобы медленный интернет успевал. В main его не меняли по смыслу — только отформатировали."),
      ours: ['timeout: 5000,'], theirs: ['timeout: 30000,'], ok: 'theirs', why: _t("Нужное изменение — в feature. Форматирование из main тут ничего не решает.") },
    { file: 'README.md', task: _t("В main обновили ссылку на сайт на capedu.kz, а в feature поправили опечатку в старой, уже мёртвой ссылке."),
      ours: [_t("Сайт: https://capedu.kz")], theirs: [_t("Сайт: https://old.capedu.kz")], ok: 'ours', why: _t("Исправлять опечатку в устаревшей ссылке нет смысла — оставляем актуальную из main.") },
    { file: 'styles.css', task: _t("В main кнопку сделали синей, в feature — круглой. Дизайнер хочет синюю круглую кнопку."),
      ours: ['  background: #2f6fd6;'], theirs: ['  border-radius: 50%;'], ok: 'both', why: _t("Это разные CSS-свойства, им не тесно в одном правиле.") },
  ];
  const CHOICE = { ours: _t("Оставить HEAD (main)"), theirs: _t("Оставить feature"), both: _t("Оставить обе") };
  MG.merge = function () {
    if (!CV.useEnergy(8)) return;
    const R = shuffle(MERGE).slice(0, ROUNDS), f = frame('mg-merge', 'bolt', _t("Конфликт слияния"), 'full pier');
    let k = 0, right = 0;
    function show() {
      const r = R[k];
      f.n.textContent = (k + 1) + '/' + R.length;
      f.task.innerHTML = _t("<b>git merge feature</b> → CONFLICT в <code>{0}</code>. {1}", esc(r.file), esc(r.task));
      const lines = [['<<<<<<< HEAD', 'mk'], ...r.ours.map(l => [l, 'us']), ['=======', 'mk'], ...r.theirs.map(l => [l, 'them']), ['>>>>>>> feature', 'mk']];
      f.work.innerHTML = `<div class="qa-code g3-code">${lines.map(([l, c]) => `<div class="g3-l ${c}"><code>${esc(l)}</code></div>`).join('')}</div>
        <div class="g3-opts">${Object.keys(CHOICE).map(c => `<button class="btn px" data-c="${c}">${CHOICE[c]}</button>`).join('')}</div>`;
      f.why.textContent = ''; f.why.className = 'qa-why'; f.next.classList.add('hidden');
      f.work.querySelectorAll('[data-c]').forEach(b => b.onclick = () => pick(b.dataset.c));
    }
    function pick(c) {
      const r = R[k], ok = c === r.ok;
      if (ok) right++;
      CV.sfx(ok ? 'ok' : 'bad');
      f.work.querySelectorAll('[data-c]').forEach(b => { b.disabled = true; b.classList.toggle('right', b.dataset.c === r.ok); b.classList.toggle('wrong', b.dataset.c === c && !ok); });
      const res = r.ok === 'ours' ? r.ours : r.ok === 'theirs' ? r.theirs : r.ours.concat(r.theirs);
      $('.g3-code', f.work).innerHTML = res.map(l => `<div class="g3-l ok"><code>${esc(l)}</code></div>`).join('');
      say(f, ok, _t("{0} Дальше — <code>git add {1}</code> и <code>git commit</code>.", ((ok ? _t("Верно! ") : _t("Не то. ")) + esc(r.why)), esc(r.file)));
      f.next.classList.remove('hidden'); f.next.focus();
    }
    f.next.onclick = () => {
      k++;
      if (k < R.length) { CV.sfx('click'); return show(); }
      ui.close(f.m);
      if (right >= 3) {
        const first = passed('merge');
        const rew = CV.reward({ stars: right * 30, coins: 25, xp: { fullstack: first ? 50 : 25 } });
        ui.result({ win: true, title: _t("Ветки слиты без потерь!"), stats: [[right + '/' + R.length, _t("конфликтов")]], text: _t("Git не знает, какая версия правильная, — это решает человек. Читай обе стороны, помни задачу и не забывай удалить маркеры &lt;&lt;&lt; === &gt;&gt;&gt;."), reward: rew });
      } else ui.result({ win: false, title: _t("В main попал не тот код"), stats: [[right + '/' + R.length, _t("конфликтов")], ['3', _t("нужно")]], text: _t("HEAD — твоя текущая ветка, ниже ======= — вливаемая. Иногда правы обе."), retry: MG.merge });
    };
    show();
  };
  MG.merge.data = MERGE;

  /* =====================================================================
     Frontend: вёрстка по макету — выбери CSS, чтобы страница совпала с макетом
     ===================================================================== */
  const CSS = [
    'display: flex;\njustify-content: flex-start;',
    'display: flex;\njustify-content: center;',
    'display: flex;\njustify-content: flex-end;',
    'display: flex;\njustify-content: space-between;',
    'display: flex;\nflex-direction: column;\nalign-items: center;',
    'display: flex;\nflex-direction: column;\nalign-items: flex-end;',
    'display: grid;\ngrid-template-columns: 1fr 1fr;',
    'display: flex;\njustify-content: center;\nalign-items: flex-end;',
  ];
  const TIP = [
    _t("flex-start — элементы прижаты к началу строки."), _t("justify-content: center собирает элементы по центру главной оси."),
    _t("flex-end прижимает элементы к концу строки."), _t("space-between расставляет крайние элементы по краям, а свободное место делит между ними."),
    _t("flex-direction: column ставит элементы столбиком, align-items: center — по центру поперёк."), _t("В столбике align-items: flex-end прижимает элементы вправо."),
    _t("grid-template-columns: 1fr 1fr — две равные колонки, элементы переносятся на новую строку."), _t("align-items: flex-end опускает элементы к низу контейнера."),
  ];
  const BLOCKS = ['#e8628f', '#2fa89a', '#f2b632'];
  const box = css => `<div class="g3-page" style="${css.replace(/\n/g, ' ')}">${BLOCKS.map(c => `<i style="background:${c}"></i>`).join('')}</div>`;
  MG.layout = function () {
    if (!CV.useEnergy(8)) return;
    const R = shuffle(CSS.map((_, i) => i)).slice(0, ROUNDS), f = frame('mg-layout', 'seed', _t("Вёрстка по макету"), 'full garden');
    let k = 0, right = 0, tries = 0;
    function show() {
      const t = R[k], opts = shuffle([t].concat(shuffle(CSS.map((_, i) => i).filter(i => i !== t)).slice(0, 3)));
      tries = 0;
      f.n.textContent = (k + 1) + '/' + R.length;
      f.task.textContent = _t("Дизайнер прислал макет. Выбери CSS для контейнера .page, чтобы твоя страница выглядела так же.");
      f.work.innerHTML = `<div class="g3-two"><div><p class="px g3-cap">${_t("Макет")}</p>${box(CSS[t])}</div><div><p class="px g3-cap">${_t("Твоя страница")}</p><div class="g3-mine"><div class="g3-page g3-empty">?</div></div></div></div>
        <div class="g3-css">${opts.map(i => `<button class="btn g3-c" data-i="${i}"><code>.page {<br>${esc(CSS[i]).split('\n').map(l => '&nbsp;&nbsp;' + l).join('<br>')}<br>}</code></button>`).join('')}</div>`;
      f.why.textContent = ''; f.why.className = 'qa-why'; f.next.classList.add('hidden');
      f.work.querySelectorAll('[data-i]').forEach(b => b.onclick = () => pick(+b.dataset.i, b));
    }
    function pick(i, b) {
      const t = R[k];
      $('.g3-mine', f.work).innerHTML = box(CSS[i]);
      if (i === t) {
        if (!tries) right++;
        CV.sfx('ok'); b.classList.add('right');
        f.work.querySelectorAll('[data-i]').forEach(x => x.disabled = true);
        say(f, true, (tries ? _t("Совпало! ") : _t("С первой попытки! ")) + esc(TIP[t]));
        f.next.classList.remove('hidden'); f.next.focus();
      } else {
        tries++; CV.sfx('bad'); b.classList.add('wrong'); b.disabled = true;
        say(f, false, _t("Посмотри на свою страницу — она отличается от макета. {0}", esc(TIP[i])));
      }
    }
    f.next.onclick = () => {
      k++;
      if (k < R.length) { CV.sfx('click'); return show(); }
      ui.close(f.m);
      if (right >= 3) {
        const first = passed('layout');
        const rew = CV.reward({ stars: right * 30, coins: 25, xp: { frontend: first ? 50 : 25 } });
        ui.result({ win: true, title: _t("Пиксель в пиксель!"), stats: [[right + '/' + R.length, _t("с первой попытки")]], text: _t("Flexbox и Grid — главные инструменты вёрстки. Запомни: justify-content двигает элементы вдоль главной оси, align-items — поперёк."), reward: rew });
      } else ui.result({ win: false, title: _t("Дизайнер просит поправить"), stats: [[right + '/' + R.length, _t("с первой попытки")], ['3', _t("нужно")]], text: _t("Сначала определи направление: строка или столбик. Потом — куда прижаты элементы."), retry: MG.layout });
    };
    show();
  };

  /* =====================================================================
     Данные: найди выброс на графике и узнай, как он портит среднее
     ===================================================================== */
  const DATA = [
    { t: _t("Посещения сайта CapEdu по дням"), base: 120, spread: 25, odd: v => v * 10, u: '', why: _t("Кто-то при вводе добавил лишний ноль.") },
    { t: _t("Температура в Алматы днём, °C"), base: 22, spread: 3, odd: () => 85, u: '°', why: _t("Датчик повесили на солнце, и он раскалился.") },
    { t: _t("Шаги за день у студента"), base: 8000, spread: 1800, odd: () => 0, u: '', why: _t("В этот день студент забыл телефон дома — шагомер ничего не насчитал.") },
    { t: _t("Время ответа сервера, мс"), base: 120, spread: 20, odd: () => 2400, u: '', why: _t("Сервер в этот момент перезапускался.") },
    { t: _t("Баллы за тест (из 100)"), base: 74, spread: 10, odd: v => Math.round(v / 10), u: '', why: _t("Опечатка: потеряли ноль, и 70 превратилось в 7.") },
    { t: _t("Цена кофе в кафе, ₸"), base: 900, spread: 120, odd: () => 9, u: '', why: _t("Цену записали в тысячах тенге, а не в тенге.") },
  ];
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const median = a => { const b = a.slice().sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
  const fmt = v => Math.abs(v) >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
  MG.outlier = function () {
    if (!CV.useEnergy(8)) return;
    const R = shuffle(DATA).slice(0, ROUNDS), f = frame('mg-outlier', 'chest', _t("Найди выброс"), 'full office');
    let k = 0, right = 0, vals, bad, tries;
    function show() {
      const r = R[k], n = 10;
      vals = Array.from({ length: n }, () => Math.max(1, Math.round(r.base + (Math.random() * 2 - 1) * r.spread)));
      bad = 1 + Math.floor(Math.random() * (n - 2)); vals[bad] = r.odd(vals[bad]); tries = 0;
      const hi = Math.max(...vals);
      f.n.textContent = (k + 1) + '/' + R.length;
      f.task.innerHTML = _t("<b>{0}</b> за 10 дней. Одно значение — ошибка в данных. Нажми на него.", esc(r.t));
      f.work.innerHTML = `<div class="g3-chart">${vals.map((v, i) => `<button class="g3-bar" data-i="${i}" title="${v}"><span class="g3-v">${fmt(v)}${r.u}</span><i style="height:${Math.max(3, v / hi * 100)}%"></i><b>${i + 1}</b></button>`).join('')}</div>`;
      f.why.textContent = ''; f.why.className = 'qa-why'; f.next.classList.add('hidden');
      f.work.querySelectorAll('[data-i]').forEach(b => b.onclick = () => pick(+b.dataset.i, b));
    }
    function pick(i, b) {
      const r = R[k];
      if (i !== bad) { tries++; CV.sfx('bad'); b.classList.add('wrong'); b.disabled = true; return say(f, false, _t("Это обычный день: значение похоже на соседей. Ищи то, что сильно выбивается.")); }
      if (!tries) right++;
      CV.sfx('ok'); b.classList.add('right');
      f.work.querySelectorAll('[data-i]').forEach(x => x.disabled = true);
      const clean = vals.filter((_, j) => j !== bad);
      say(f, true, _t("{0}<br>Среднее с выбросом: <b>{1}</b>, без него: <b>{2}</b>. Медиана: <b>{3}</b> — она почти не заметила ошибку.", esc(r.why), fmt(mean(vals)), fmt(mean(clean)), fmt(median(vals))));
      f.next.classList.remove('hidden'); f.next.focus();
    }
    f.next.onclick = () => {
      k++;
      if (k < R.length) { CV.sfx('click'); return show(); }
      ui.close(f.m);
      if (right >= 3) {
        const first = passed('outlier');
        const rew = CV.reward({ stars: right * 30, coins: 30, xp: { backend: first ? 40 : 20, fullstack: 15 } });
        ui.result({ win: true, title: _t("Данные чистые!"), stats: [[right + '/' + R.length, _t("с первой попытки")]], text: _t("Один выброс может сильно сдвинуть среднее. Аналитики сначала чистят данные, а для «грязных» данных берут медиану — она устойчивее."), reward: rew });
      } else ui.result({ win: false, title: _t("Ошибка попала в отчёт"), stats: [[right + '/' + R.length, _t("с первой попытки")], ['3', _t("нужно")]], text: _t("Выброс — значение, которое сильно отличается от остальных: в разы больше или почти ноль."), retry: MG.outlier });
    };
    show();
  };
  MG.outlier.data = DATA;
})();
