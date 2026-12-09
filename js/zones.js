/* CapEdu Valley — бонусные зоны: Лаборатория тестов (найди баг) и Офис аналитики (SQL) */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc;
  const MG = CV.mini;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* =====================================================================
     QA · Лаборатория тестов: найди строку с багом
     ===================================================================== */
  const BUGS = [
    { name: 'sum', task: 'Функция складывает все числа массива.', test: 'sum([1, 2, 3]) → ждали 6, получили 5',
      code: ['function sum(a) {', '  let s = 0;', '  for (let i = 1; i < a.length; i++) {', '    s += a[i];', '  }', '  return s;', '}'],
      bug: [2], why: 'Цикл начинается с 1 и пропускает первый элемент. Индексы массива начинаются с 0: let i = 0.' },
    { name: 'max', task: 'Функция ищет самое большое число.', test: 'max([-5, -2, -9]) → ждали -2, получили 0',
      code: ['function max(a) {', '  let m = 0;', '  for (const x of a) {', '    if (x > m) m = x;', '  }', '  return m;', '}'],
      bug: [1], why: 'Начальное значение 0 больше всех отрицательных чисел. Начинать нужно с первого элемента: let m = a[0].' },
    { name: 'isEven', task: 'Функция проверяет, чётное ли число.', test: 'isEven(4) → ждали true, получили false',
      code: ['function isEven(n) {', '  return n % 2 === 1;', '}'],
      bug: [1], why: 'Чётное число делится на 2 без остатка: n % 2 === 0.' },
    { name: 'last', task: 'Функция возвращает последний элемент.', test: 'last([7, 8, 9]) → ждали 9, получили undefined',
      code: ['function last(a) {', '  if (a.length === 0) return null;', '  return a[a.length];', '}'],
      bug: [2], why: 'Последний индекс массива — a.length - 1, а a[a.length] выходит за его границу.' },
    { name: 'countdown', task: 'Обратный отсчёт: 3, 2, 1, Старт!', test: 'countdown(3) → программа зависла',
      code: ['function countdown(n) {', '  while (n > 0) {', '    console.log(n);', '    n++;', '  }', "  console.log('Старт!');", '}'],
      bug: [3], why: 'n растёт, и условие n > 0 всегда истинно — бесконечный цикл. Нужно уменьшать: n--.' },
    { name: 'check', task: 'Функция пускает только с паролем 1234.', test: "check('0000') → ждали 'Неверный пароль', получили 'Доступ открыт'",
      code: ['function check(password) {', "  if (password = '1234') {", "    return 'Доступ открыт';", '  }', "  return 'Неверный пароль';", '}'],
      bug: [1], why: 'Один знак = — это присваивание, и условие всегда истинно. Для сравнения нужно ===.' },
    { name: 'withDiscount', task: 'Цена товара со скидкой 20%.', test: 'withDiscount(1000) → ждали 800, получили 200',
      code: ['function withDiscount(price) {', '  const discount = price * 20 / 100;', '  return discount;', '}'],
      bug: [2], why: 'Функция возвращает размер скидки, а нужна цена после неё: return price - discount.' },
    { name: 'isPalindrome', task: 'Проверяет, читается ли слово одинаково с обеих сторон.', test: "isPalindrome('шалаш') → ждали true, получили false",
      code: ['function isPalindrome(s) {', "  const r = s.split('').reverse();", '  return r === s;', '}'],
      bug: [1, 2], why: "reverse() возвращает массив, а сравнивается он со строкой. Нужно собрать обратно: .reverse().join('')." },
    { name: 'average', task: 'Среднее арифметическое массива.', test: 'average([2, 4, 6]) → ждали 4, получили 3',
      code: ['function average(a) {', '  let s = 0;', '  for (const x of a) s += x;', '  return s / a.length - 1;', '}'],
      bug: [3], why: 'Лишнее «- 1»: среднее — это сумма, делённая на количество, s / a.length.' },
    { name: 'greet', task: 'Приветствие по имени.', test: "greet('Айдар') → ждали 'Привет, Айдар!', получили 'Привет, name!'",
      code: ['function greet(name) {', "  const text = 'Привет, ' + 'name' + '!';", '  return text;', '}'],
      bug: [1], why: "'name' в кавычках — это просто текст, а не переменная. Нужно 'Привет, ' + name + '!'." },
  ];

  MG.bug = function () {
    if (!CV.useEnergy(10)) return;
    const rounds = shuffle(BUGS).slice(0, 4);
    let k = 0, points = 0, found = 0, tries = 0, locked = false;
    const m = ui.open('mg mg-bug', `
      <div class="mg-head modal-card"><span class="px">${CV.iconHTML('bug', 'sm')} Найди баг</span><span class="px qa-n"></span></div>
      <div class="mg-body">
        <div class="modal-card qa-card">
          <p class="qa-task"></p>
          <div class="qa-test"><b class="px">✕ Тест упал</b><span></span></div>
          <div class="qa-code"></div>
          <p class="qa-why"></p>
          <div class="row2"><button class="btn ghost px" data-exit>Выйти</button><button class="btn orange px hidden" data-next>Дальше →</button></div>
        </div>
      </div>`, { wrap: 'full lab' });
    const codeEl = $('.qa-code', m.el), why = $('.qa-why', m.el), next = $('[data-next]', m.el);
    function show() {
      const r = rounds[k];
      locked = false; tries = 0;
      $('.qa-n', m.el).textContent = (k + 1) + '/' + rounds.length + ' · найдено ' + found;
      $('.qa-task', m.el).textContent = r.task + ' Нажми на строку, в которой ошибка.';
      $('.qa-test span', m.el).textContent = r.test;
      codeEl.innerHTML = r.code.map((l, i) => `<button class="qa-line" data-i="${i}"><span>${i + 1}</span><code>${esc(l)}</code></button>`).join('');
      codeEl.querySelectorAll('.qa-line').forEach(b => b.onclick = () => pick(+b.dataset.i, b));
      why.textContent = ''; why.className = 'qa-why';
      next.classList.add('hidden');
    }
    function pick(i, b) {
      if (locked) return;
      const r = rounds[k];
      if (r.bug.includes(i)) {
        locked = true;
        const p = tries === 0 ? 60 : tries === 1 ? 30 : 10;
        points += p; found++;
        b.classList.add('right'); CV.sfx('ok');
        why.className = 'qa-why ok'; why.textContent = 'Баг найден! ' + r.why;
        $('.qa-n', m.el).textContent = (k + 1) + '/' + rounds.length + ' · найдено ' + found;
        next.classList.remove('hidden'); next.focus();
      } else {
        tries++;
        b.classList.add('wrong'); CV.sfx('bad');
        if (tries >= 3) {
          locked = true;
          codeEl.querySelectorAll('.qa-line').forEach((x, j) => { if (r.bug.includes(j)) x.classList.add('right'); });
          why.className = 'qa-why bad'; why.textContent = 'Ошибка была здесь. ' + r.why;
          next.classList.remove('hidden');
        } else { why.className = 'qa-why bad'; why.textContent = 'Эта строка в порядке. Сравни, что ждали и что получили.'; }
      }
    }
    next.onclick = () => {
      k++;
      if (k < rounds.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      const b = CV.bonus();
      if (found >= 3) {
        const first = b.qa === 0;
        b.qa++;
        const rew = CV.reward({ stars: points + (first ? 40 : 0), coins: 25, xp: { cs50: first ? 70 : 40 } });
        ui.result({ win: true, title: 'Баги пойманы!', stats: [[found + '/' + rounds.length, 'найдено'], [String(points), 'очков']], text: 'Тестировщик сравнивает ожидаемый и реальный результат и сужает поиск до одной строки. Так же работает отладка в CS50.', reward: rew, onClose: () => CV.game.afterProject('qa') });
      } else {
        const rew = CV.reward({ stars: Math.round(points / 3), xp: { cs50: found * 10 } });
        ui.result({ win: false, title: 'Часть багов ускользнула', stats: [[found + '/' + rounds.length, 'найдено'], ['3', 'нужно']], text: 'Читай тест внимательно: что ждали и что получили. Разница подсказывает, где искать.', reward: rew, retry: MG.bug });
      }
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };

  /* =====================================================================
     SQL · Офис аналитики: собери запрос
     ===================================================================== */
  const STUDENTS = [
    { name: 'Айдар', course: 'CS50', score: 92, city: 'Алматы' },
    { name: 'Мадина', course: 'Frontend', score: 78, city: 'Астана' },
    { name: 'Ерлан', course: 'Backend', score: 85, city: 'Алматы' },
    { name: 'Асель', course: 'Mobile', score: 64, city: 'Шымкент' },
    { name: 'Данияр', course: 'Frontend', score: 88, city: 'Алматы' },
    { name: 'Айгерим', course: 'CS50', score: 71, city: 'Астана' },
    { name: 'Тимур', course: 'Backend', score: 59, city: 'Шымкент' },
    { name: 'Жанна', course: 'Mobile', score: 95, city: 'Алматы' },
  ];
  const COLS = ['name', 'course', 'score', 'city'];
  const SEL = ['*', 'name', 'name, score', 'name, city', 'COUNT(*)'];
  const WHERE = [
    ['', '(без условия)', () => true],
    ["city = 'Алматы'", null, r => r.city === 'Алматы'],
    ['score > 80', null, r => r.score > 80],
    ['score < 70', null, r => r.score < 70],
    ["course = 'Frontend'", null, r => r.course === 'Frontend'],
    ["city = 'Алматы' AND score > 80", null, r => r.city === 'Алматы' && r.score > 80],
    ["course = 'Backend' OR course = 'Mobile'", null, r => r.course === 'Backend' || r.course === 'Mobile'],
  ];
  const ORDER = [['', '(без сортировки)'], ['score DESC'], ['score ASC'], ['name ASC']];
  const LIMIT = [['', '(все)'], ['1'], ['3']];
  const TASKS = [
    { text: 'Покажи имена всех студентов из Алматы.', q: [1, 1, 0, 0], ordered: false },
    { text: 'Кто набрал больше 80 баллов? Нужны имя и балл.', q: [2, 2, 0, 0], ordered: false },
    { text: 'Топ-3 студента по баллам: имя и балл, от лучшего к худшему.', q: [2, 0, 1, 2], ordered: true },
    { text: 'Сколько студентов учатся на Frontend?', q: [4, 4, 0, 0], ordered: false },
    { text: 'Лучший студент из Алматы с баллом выше 80. Только имя.', q: [1, 5, 1, 1], ordered: true },
    { text: 'Кому нужна помощь ментора? Имена и города студентов с баллом ниже 70.', q: [3, 3, 0, 0], ordered: false },
    { text: 'Покажи имена студентов Backend и Mobile по алфавиту.', q: [1, 6, 3, 0], ordered: true },
  ];

  function runSQL(q) {
    let rows = STUDENTS.filter(WHERE[q[1]][2]);
    const ord = ORDER[q[2]][0];
    if (ord) {
      const [col, dir] = ord.split(' ');
      rows = rows.slice().sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'DESC' ? -1 : 1));
    }
    if (SEL[q[0]] === 'COUNT(*)') return { cols: ['COUNT(*)'], rows: [[rows.length]] };
    const lim = LIMIT[q[3]][0];
    if (lim) rows = rows.slice(0, +lim);
    const cols = SEL[q[0]] === '*' ? COLS : SEL[q[0]].split(', ');
    return { cols, rows: rows.map(r => cols.map(c => r[c])) };
  }
  function sameResult(a, b, ordered) {
    if (a.cols.join() !== b.cols.join()) return false;
    const key = r => JSON.stringify(r);
    const ra = a.rows.map(key), rb = b.rows.map(key);
    if (!ordered) { ra.sort(); rb.sort(); }
    return ra.join('|') === rb.join('|');
  }
  const tableHTML = (res, cap) => `<table class="sql-t"><caption>${esc(cap)}</caption><thead><tr>${res.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead>
    <tbody>${res.rows.length ? res.rows.map(r => `<tr>${r.map(v => `<td class="${typeof v === 'number' ? 'num' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${res.cols.length}" class="empty">0 строк</td></tr>`}</tbody></table>`;
  const opt = (list, lab) => list.map((x, i) => `<option value="${i}">${esc(Array.isArray(x) ? (x[1] || x[0]) : x)}</option>`).join('');

  MG.sql = function () {
    if (!CV.useEnergy(10)) return;
    const tasks = shuffle(TASKS.filter(t => !t.ordered)).slice(0, 2).concat(shuffle(TASKS.filter(t => t.ordered)).slice(0, 1));
    let k = 0, mistakes = 0, solved = false;
    const m = ui.open('mg mg-sql', `
      <div class="mg-head modal-card"><span class="px">${CV.iconHTML('chart', 'sm')} Офис аналитики</span><span class="px sql-n"></span></div>
      <div class="mg-body">
        <div class="modal-card sql-left">
          <p class="sql-task"></p>
          <div class="sql-q">
            <div><b>SELECT</b> <select data-c="0">${opt(SEL)}</select></div>
            <div><b>FROM</b> <span class="tbl">students</span></div>
            <div><b>WHERE</b> <select data-c="1">${opt(WHERE)}</select></div>
            <div><b>ORDER BY</b> <select data-c="2">${opt(ORDER)}</select></div>
            <div><b>LIMIT</b> <select data-c="3">${opt(LIMIT)}</select></div>
          </div>
          <div class="row2"><button class="btn ghost px" data-exit>Выйти</button><button class="btn green px" data-run>▶ Выполнить</button></div>
          <p class="sql-msg"></p>
          <button class="btn orange px hidden" data-next>Следующий вопрос →</button>
        </div>
        <div class="sql-right">
          <div class="modal-card sql-data">${tableHTML({ cols: COLS, rows: STUDENTS.map(r => COLS.map(c => r[c])) }, 'Таблица students')}</div>
          <div class="modal-card sql-res hidden"></div>
        </div>
      </div>`, { wrap: 'full office' });
    const sels = [...m.el.querySelectorAll('select[data-c]')], msg = $('.sql-msg', m.el), resEl = $('.sql-res', m.el), next = $('[data-next]', m.el);
    function show() {
      solved = false;
      $('.sql-n', m.el).textContent = 'Вопрос ' + (k + 1) + '/' + tasks.length;
      $('.sql-task', m.el).textContent = tasks[k].text;
      sels.forEach(s => { s.value = '0'; s.disabled = false; });
      msg.textContent = ''; msg.className = 'sql-msg';
      resEl.classList.add('hidden');
      next.classList.add('hidden');
    }
    $('[data-run]', m.el).onclick = () => {
      if (solved) return;
      const q = sels.map(s => +s.value);
      const got = runSQL(q), want = runSQL(tasks[k].q);
      resEl.innerHTML = tableHTML(got, 'Результат запроса');
      resEl.classList.remove('hidden');
      if (sameResult(got, want, tasks[k].ordered)) {
        solved = true; CV.sfx('ok');
        sels.forEach(s => { s.disabled = true; });
        msg.className = 'sql-msg ok'; msg.textContent = 'Верно! Именно эти данные и были нужны.';
        next.classList.remove('hidden'); next.textContent = k + 1 < tasks.length ? 'Следующий вопрос →' : 'Готово →';
      } else {
        mistakes++; CV.sfx('bad');
        msg.className = 'sql-msg bad';
        msg.textContent = got.cols.join() !== want.cols.join() ? 'Данные похожи, но столбцы не те. Проверь SELECT.'
          : got.rows.length !== want.rows.length ? 'Строк получилось ' + got.rows.length + ', а нужно ' + want.rows.length + '. Проверь WHERE и LIMIT.'
          : 'Строки те, но порядок не тот. Проверь ORDER BY.';
      }
    };
    next.onclick = () => {
      k++;
      if (k < tasks.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      const b = CV.bonus(), first = b.sql === 0;
      b.sql++;
      const rew = CV.reward({ stars: Math.max(60, 210 - mistakes * 25) + (first ? 40 : 0), coins: 25, xp: { backend: first ? 70 : 40 } });
      ui.result({ win: true, title: 'Отчёт готов!', stats: [[String(tasks.length), 'запроса'], [String(mistakes), 'ошибок']], text: 'SELECT выбирает столбцы, WHERE — строки, ORDER BY — порядок, LIMIT — сколько показать. Аналитики и бэкенд-разработчики пишут такие запросы каждый день.', reward: rew, onClose: () => CV.game.afterProject('data') });
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };
  MG.bug.data = BUGS; MG.sql.data = TASKS; // для автотестов
})();
