/* CapEdu Valley — мини-игры второго этапа:
   «Угадай вывод», «Сборка строки», «Регулярка-ловушка», «Ревью кода», «Docker-склад» */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc;
  const MG = CV.mini;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // прогресс по новым активностям: сколько раз пройдено
  CV.prog = () => { const s = CV.state; s.prog = s.prog || {}; return s.prog; };
  const passed = id => { const p = CV.prog(); const first = !p[id]; p[id] = (p[id] || 0) + 1; return first; };

  /* =====================================================================
     Угадай вывод: что напечатает код на JavaScript или Python
     ===================================================================== */
  const JS = _t("Что выведет этот код на JavaScript?"), PY = _t("Что выведет этот код на Python?");
  const GUESS = [
    { q: JS, code: 'let a = [1, 2, 3];\nlet b = a;\nb.push(4);\nconsole.log(a.length);', o: ['4', '3', 'undefined', _t("Ошибка")], why: _t("b и a — две ссылки на один и тот же массив. Добавили через b — изменился и a.") },
    { q: JS, code: "console.log('5' * 2);", o: ['10', '52', 'NaN', '55'], why: _t("Умножение превращает строку в число. Склеивает строки только +.") },
    { q: JS, code: 'console.log(0.1 + 0.2 === 0.3);', o: ['false', 'true', 'undefined', '0.3'], why: _t("Дробные числа хранятся неточно: 0.1 + 0.2 = 0.30000000000000004.") },
    { q: JS, code: "console.log('CapEdu'.toUpperCase());", o: ['CAPEDU', 'CapEdu', 'capedu', _t("Ошибка")] },
    { q: JS, code: 'let x = 10;\nif (x > 5) {\n  x = x * 2;\n}\nconsole.log(x);', o: ['20', '10', '5', 'true'] },
    { q: JS, code: 'console.log([3, 1, 10, 2].sort());', o: ['[1, 10, 2, 3]', '[1, 2, 3, 10]', '[10, 3, 2, 1]', _t("Ошибка")], why: _t("Без функции сравнения sort сравнивает элементы как строки, а \"10\" < \"2\". Для чисел пиши sort((a, b) => a - b).") },
    { q: JS, code: 'const nums = [1, 2, 3];\nconsole.log(nums.map(n => n * 2));', o: ['[2, 4, 6]', '[1, 2, 3]', '12', '[2, 4, 6, 8]'] },
    { q: JS, code: 'console.log(typeof null);', o: ['object', 'null', 'undefined', _t("Ошибка")], why: _t("Это старая ошибка JavaScript, которую оставили ради совместимости: typeof null — \"object\".") },
    { q: JS, code: "let n = 5;\nn += '1';\nconsole.log(n);", o: ['51', '6', 'NaN', _t("Ошибка")], why: _t("Число плюс строка — это склейка строк.") },
    { q: JS, code: "console.log(Boolean(''), Boolean('0'));", o: ['false true', 'false false', 'true true', 'true false'], why: _t("Пустая строка — ложь, а \"0\" — непустая строка, значит истина.") },
    { q: PY, code: 'print(7 // 2)', o: ['3', '3.5', '4', _t("Ошибка")], why: _t("// — деление нацело, дробная часть отбрасывается.") },
    { q: PY, code: 'a = [1, 2, 3]\nprint(a[-1])', o: ['3', '1', _t("Ошибка"), 'None'], why: _t("Отрицательный индекс считает с конца: a[-1] — последний элемент.") },
    { q: PY, code: "print('ha' * 3)", o: ['hahaha', 'ha3', 'ha ha ha', _t("Ошибка")] },
    { q: PY, code: 'x = 5\ndef f():\n    return x * 2\nprint(f() + 1)', o: ['11', '10', '12', _t("Ошибка")] },
    { q: PY, code: _t("print(len('Алматы'))"), o: ['6', '5', '7', '12'] },
    { q: PY, code: 'nums = [4, 1, 3]\nnums.sort()\nprint(nums)', o: ['[1, 3, 4]', '[4, 1, 3]', '[4, 3, 1]', 'None'] },
    { q: PY, code: 'print(10 % 3)', o: ['1', '3', '3.33', '0'], why: _t("% — остаток от деления: 10 = 3·3 + 1.") },
  ];
  MG.guess = function () {
    if (!CV.useEnergy(6)) return;
    MG.quiz({
      title: _t("Угадай вывод"), icon: 'bolt', questions: MG.pickQ(GUESS, 5), cls: 'guess', wrap: 'full cafe',
      done(right, total) {
        if (right >= 4) {
          const first = passed('guess');
          const rew = CV.reward({ stars: right * 25, coins: 20, xp: { frontend: first ? 50 : 25 } });
          CV.addItem('coffee');
          ui.result({ win: true, title: _t("Ты читаешь код как компилятор!"), stats: [[right + '/' + total, _t("верно")]], text: _t("Умение предсказать вывод программы экономит часы отладки: ошибку видно ещё до запуска. Бариста угощает тебя кофе (+30 энергии, лежит в рюкзаке)."), reward: rew });
        } else {
          const rew = CV.reward({ stars: right * 8 });
          ui.result({ win: false, title: _t("Код хитрее, чем кажется"), stats: [[right + '/' + total, _t("верно")], ['4', _t("нужно")]], text: _t("Читай построчно и держи в голове значения переменных."), reward: rew, retry: MG.guess });
        }
      },
    });
  };
  MG.guess.data = GUESS;

  /* =====================================================================
     Порядок строк: общий конструктор для «Сборки строки» и Docker
     ===================================================================== */
  function orderBoard(box, pieces, onChange) {
    const st = { pool: pieces.map((t, i) => ({ t, i })), built: [] };
    function draw() {
      box.innerHTML = `<div class="ob-col"><b class="px">${_t("Куски")}</b><div class="ob-pool"></div></div>
        <div class="ob-col"><b class="px">${_t("Твой код")}</b><div class="ob-built"></div></div>`;
      const pool = $('.ob-pool', box), built = $('.ob-built', box);
      pool.innerHTML = st.pool.map((p, k) => `<button class="ob-piece" data-k="${k}"><code>${esc(p.t)}</code></button>`).join('') || `<p class="hint">${_t("Все куски использованы")}</p>`;
      built.innerHTML = st.built.map((p, k) => `<button class="ob-piece in" data-k="${k}"><span>${k + 1}</span><code>${esc(p.t)}</code></button>`).join('') || `<p class="hint">${_t("Нажимай на куски по порядку")}</p>`;
      pool.querySelectorAll('.ob-piece').forEach(b => b.onclick = () => { st.built.push(st.pool.splice(+b.dataset.k, 1)[0]); CV.sfx('click'); draw(); onChange && onChange(); });
      built.querySelectorAll('.ob-piece').forEach(b => b.onclick = () => { st.pool.push(st.built.splice(+b.dataset.k, 1)[0]); CV.sfx('click'); draw(); onChange && onChange(); });
    }
    draw();
    return {
      lines: () => st.built.map(p => p.t),
      mark(i, cls) { const el = box.querySelectorAll('.ob-built .ob-piece')[i]; if (el) el.classList.add(cls); },
      reset(list) { st.pool = list.map((t, i) => ({ t, i })); st.built = []; draw(); },
    };
  }

  /* =====================================================================
     Сборка строки: расставь строки функции по порядку (в шахте)
     ===================================================================== */
  const ASM = [
    { task: _t("Функция складывает все числа массива."), out: 'sum([2, 3, 5]) → 10',
      code: ['function sum(arr) {', '  let total = 0;', '  for (const x of arr) {', '    total += x;', '  }', '  return total;', '}'] },
    { task: _t("Функция на Python: можно ли голосовать в этом возрасте."), out: 'True',
      code: ['def can_vote(age):', '    if age >= 18:', '        return True', '    return False', 'print(can_vote(20))'] },
    { task: _t("Обратный отсчёт перед запуском ракеты."), out: _t("3, 2, 1, Старт!"),
      code: ['let n = 3;', 'while (n > 0) {', '  console.log(n);', '  n--;', '}', _t("console.log('Старт!');")] },
    { task: _t("Python: напечатать для чисел 1–5, чётное оно или нет."), out: _t("1 нечётное, 2 чётное, … 5 нечётное"),
      code: ['for i in range(1, 6):', '    if i % 2 == 0:', _t("        print(i, 'чётное')"), '    else:', _t("        print(i, 'нечётное')")] },
    { task: _t("Функция ищет самое длинное слово."), out: _t("longest(['код', 'капедю', 'js']) → 'капедю'"),
      code: ['function longest(words) {', '  let best = words[0];', '  for (const w of words) {', '    if (w.length > best.length) best = w;', '  }', '  return best;', '}'] },
  ];
  MG.assemble = function () {
    if (!CV.useEnergy(6)) return;
    const rounds = shuffle(ASM).slice(0, 3);
    let k = 0, ok = 0, tries = 0, board;
    const m = ui.open('mg mg-asm', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Сборка строки", CV.iconHTML('pickaxe', 'sm'))}</span><span class="px asm-n"></span></div>
      <div class="mg-body"><div class="modal-card asm-card">
        <p class="asm-task"></p><p class="asm-out"></p>
        <div class="ob"></div>
        <p class="qa-why"></p>
        <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn green px" data-check>${_t("Запустить ▶")}</button><button class="btn orange px hidden" data-next>${_t("Дальше →")}</button></div>
      </div></div>`, { wrap: 'full minebg' });
    const why = $('.qa-why', m.el), check = $('[data-check]', m.el), next = $('[data-next]', m.el);
    function show() {
      const r = rounds[k]; tries = 0;
      $('.asm-n', m.el).textContent = (k + 1) + '/' + rounds.length;
      $('.asm-task', m.el).textContent = r.task;
      $('.asm-out', m.el).innerHTML = _t("Ожидаемый результат: <code>{0}</code>", esc(r.out));
      board = orderBoard($('.ob', m.el), shuffle(r.code), () => { why.textContent = ''; why.className = 'qa-why'; });
      why.textContent = ''; why.className = 'qa-why';
      check.classList.remove('hidden'); next.classList.add('hidden');
    }
    check.onclick = () => {
      const r = rounds[k], got = board.lines();
      if (got.length < r.code.length) { why.className = 'qa-why bad'; why.textContent = _t("Использованы не все куски: в функции {0} строк.", r.code.length); CV.sfx('bad'); return; }
      const bad = got.findIndex((t, i) => t !== r.code[i]);
      if (bad < 0) {
        ok++; CV.sfx('ok');
        got.forEach((_, i) => board.mark(i, 'right'));
        why.className = 'qa-why ok'; why.textContent = _t("Работает! Вывод: {0}", r.out);
        check.classList.add('hidden'); next.classList.remove('hidden'); next.focus();
      } else {
        tries++; CV.sfx('bad');
        board.mark(bad, 'wrong');
        why.className = 'qa-why bad';
        why.textContent = tries >= 3 ? _t("Правильный порядок: {0}", r.code.map(s => s.trim()).join(' ⏎ ')) : _t("Строка {0} стоит не на своём месте. Подумай, что должно выполниться раньше.", (bad + 1));
        if (tries >= 3) { check.classList.add('hidden'); next.classList.remove('hidden'); }
      }
    };
    next.onclick = () => {
      k++;
      if (k < rounds.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      if (ok >= 2) {
        const first = passed('assemble');
        const rew = CV.reward({ stars: ok * 40, coins: 25, xp: { backend: first ? 40 : 20, cs50: 15 } });
        ui.result({ win: true, title: _t("Код собран и запущен!"), stats: [[ok + '/' + rounds.length, _t("функций")]], text: _t("Порядок строк — это и есть алгоритм: сначала подготовка, потом цикл, потом результат."), reward: rew });
      } else ui.result({ win: false, title: _t("Программа не собралась"), stats: [[ok + '/' + rounds.length, _t("функций")], ['2', _t("нужно")]], text: _t("Начинай с объявления функции и переменных, а return ставь в самом конце."), retry: MG.assemble });
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };
  MG.assemble.data = ASM;

  /* =====================================================================
     Регулярка-ловушка: отметь строки, которые подходят под шаблон (QA)
     ===================================================================== */
  const RX = [
    { re: /^\d{3}-\d{2}-\d{2}$/, d: _t("Телефон в формате 777-12-34"), s: ['777-12-34', '77-123-45', '777-1234', '700-00-00', 'abc-12-34', '777-12-345'],
      why: _t("\\d{{3}} — ровно три цифры, ^ и $ — начало и конец строки, лишних символов быть не может.") },
    { re: /^[A-Z][a-z]+$/, d: _t("Имя латиницей с большой буквы"), s: ['Aidar', 'aidar', 'AIDAR', 'Madina', 'A', 'Erlan2'],
      why: _t("Первая буква заглавная [A-Z], дальше хотя бы одна строчная [a-z]+, и больше ничего.") },
    { re: /^\w+@\w+\.kz$/, d: _t("Почта в зоне .kz"), s: ['info@capedu.kz', 'info@capedu.com', 'test@mail.kz', '@capedu.kz', 'a.b@capedu.kz', 'user@kz'],
      why: _t("\\w — буква, цифра или _, но не точка. \\. — именно точка, а не «любой символ».") },
    { re: /^#[0-9a-f]{6}$/i, d: _t("Цвет в CSS из шести знаков (регистр не важен, флаг i)"), s: ['#ff8800', '#FFF', '#12ab9Z', 'ff8800', '#00AAff', '#1234567'],
      why: _t("Ровно шесть шестнадцатеричных знаков после #. Флаг i разрешает заглавные буквы.") },
    { re: /cat|dog/, d: _t("Где-то внутри есть cat или dog"), s: ['concatenate', 'hotdog', 'CAT', 'c-a-t', 'my dog', 'dig'],
      why: _t("Без ^ и $ шаблон ищет совпадение в любом месте строки, а без флага i регистр важен.") },
    { re: /^\d+$/, d: _t("Только цифры, хотя бы одна"), s: ['2024', '20 24', '12a', '007', '-5', '3.14'],
      why: _t("Пробел, минус и точка — не цифры, поэтому строка с ними не подходит целиком.") },
    { re: /^.{8,}$/, d: _t("Пароль не короче 8 символов"), s: ['qwerty', 'qwerty12', 'P@ss', _t("длинныйпароль"), '1234567', '        '],
      why: _t(". — любой символ, даже пробел. {8,} — восемь и больше.") },
  ];
  MG.regex = function () {
    if (!CV.useEnergy(8)) return;
    const rounds = shuffle(RX).slice(0, 4);
    let k = 0, perfect = 0, miss = 0, picked;
    const m = ui.open('mg mg-rx', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Регулярка-ловушка", CV.iconHTML('bug', 'sm'))}</span><span class="px rx-n"></span></div>
      <div class="mg-body"><div class="modal-card qa-card">
        <p class="qa-task">${_t("Отметь строки, которые подходят под шаблон целиком. Осторожно: некоторые очень похожи!")}</p>
        <div class="rx-pat"><code></code><span></span></div>
        <div class="rx-list"></div>
        <p class="qa-why"></p>
        <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn green px" data-check>${_t("Проверить")}</button><button class="btn orange px hidden" data-next>${_t("Дальше →")}</button></div>
      </div></div>`, { wrap: 'full lab' });
    const list = $('.rx-list', m.el), why = $('.qa-why', m.el), check = $('[data-check]', m.el), next = $('[data-next]', m.el);
    function show() {
      const r = rounds[k]; picked = new Set();
      $('.rx-n', m.el).textContent = _t("{0}/{1} · ошибок {2}", (k + 1), rounds.length, miss);
      $('.rx-pat code', m.el).textContent = String(r.re);
      $('.rx-pat span', m.el).textContent = r.d;
      const strs = shuffle(r.s);
      list.innerHTML = strs.map((x, i) => `<button class="rx-s" data-i="${i}"><code>${esc(x === '        ' ? '␣␣␣␣␣␣␣␣' : x)}</code></button>`).join('');
      list.querySelectorAll('.rx-s').forEach(b => { b.dataset.v = strs[+b.dataset.i]; b.onclick = () => { if (b.disabled) return; b.classList.toggle('on'); picked[b.classList.contains('on') ? 'add' : 'delete'](b.dataset.v); CV.sfx('click'); }; });
      why.textContent = ''; why.className = 'qa-why';
      check.classList.remove('hidden'); next.classList.add('hidden');
    }
    check.onclick = () => {
      const r = rounds[k];
      let errs = 0;
      list.querySelectorAll('.rx-s').forEach(b => {
        const good = r.re.test(b.dataset.v), on = picked.has(b.dataset.v);
        b.disabled = true;
        b.classList.add(good ? 'match' : 'nomatch');
        if (good !== on) { errs++; b.classList.add('err'); }
      });
      miss += errs;
      if (!errs) perfect++;
      CV.sfx(errs ? 'bad' : 'ok');
      why.className = 'qa-why ' + (errs ? 'bad' : 'ok');
      why.textContent = (errs ? _t("Ошибок: {0}. ", errs) : _t("Ни одной ошибки! ")) + r.why;
      $('.rx-n', m.el).textContent = _t("{0}/{1} · ошибок {2}", (k + 1), rounds.length, miss);
      check.classList.add('hidden'); next.classList.remove('hidden'); next.focus();
    };
    next.onclick = () => {
      k++;
      if (k < rounds.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      if (miss <= 3) {
        const first = passed('regex');
        const rew = CV.reward({ stars: 60 + perfect * 30, coins: 20, xp: { cs50: first ? 50 : 25 } });
        ui.result({ win: true, title: _t("Ловушки обезврежены!"), stats: [[String(perfect), _t("без ошибок")], [String(miss), _t("ошибок")]], text: _t("Регулярные выражения проверяют формы, ищут в логах и чистят данные. Тестировщик знает, на каких строках они ломаются."), reward: rew });
      } else ui.result({ win: false, title: _t("Ловушки сработали"), stats: [[String(miss), _t("ошибок")], ['3', _t("максимум")]], text: _t("Смотри на ^ и $: без них шаблон ищет совпадение в любом месте строки."), retry: MG.regex });
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };
  MG.regex.data = RX;

  /* =====================================================================
     Ревью кода: найди строки с проблемами и оставь правильный комментарий
     ===================================================================== */
  const NOISE = [_t("Добавь побольше пустых строк"), _t("Переименуй функцию в doIt2"), _t("Перепиши всё на Python"), _t("Поставь точку с запятой в конце файла")];
  const PRS = [
    { title: _t("Вход в личный кабинет"), file: 'auth.js', code: ['function login(user, pass) {', _t("  console.log('пароль:', pass);"), '  const u = db.find(user);', '  if (u.pass === pass) {', '    return true;', '  }', '  return false;', '}'],
      issues: { 1: _t("Пароль нельзя писать в логи: его увидит любой, у кого есть доступ к серверу"), 3: _t("Пароль хранится открытым текстом. Храни и сравнивай хэш") } },
    { title: _t("Скидка в корзине"), file: 'cart.js', code: ['function total(cart) {', '  let t = 0;', '  for (let i = 0; i < cart.length; i++) {', '    t += cart[i].price * cart[i].qty;', '  }', '  if (t > 10000) t = t - t * 0.1;', '  if (t > 10000) t = t - t * 0.1;', '  return t;', '}'],
      issues: { 1: _t("Имя t ничего не говорит. Назови переменную sum"), 6: _t("Строка повторяется: скидка применится дважды") } },
    { title: _t("Загрузка списка студентов"), file: 'students.js', code: ['async function loadStudents() {', "  const res = await fetch('/api/students');", '  const data = await res.json();', '  setInterval(() => render(data), 1000);', '  return data;', '}'],
      issues: { 2: _t("Нет проверки res.ok: при ответе 500 код упадёт"), 3: _t("Таймер никогда не останавливается: утечка, перерисовка каждую секунду") } },
    { title: _t("Кнопка «Купить»"), file: 'buy.js', code: ["const btn = document.querySelector('#buy');", "btn.addEventListener('click', () => {", _t("  const n = prompt('Сколько штук?');"), '  order(n);', '});', "btn.addEventListener('click', () => order(1));"],
      issues: { 2: _t("prompt возвращает строку. Преврати её в число через Number()"), 5: _t("Второй обработчик на ту же кнопку: заказ уйдёт дважды") } },
    { title: _t("Средний и лучший балл"), file: 'scores.py', code: ['def average(scores):', '    return sum(scores) / len(scores)', '', 'def best(scores):', '    s = sorted(scores)', '    return s[0]'],
      issues: { 1: _t("Если список пустой, будет деление на ноль. Проверь длину"), 5: _t("sorted сортирует по возрастанию, s[0] — худший балл. Нужен max(scores)") } },
  ];
  MG.review = function () {
    if (!CV.useEnergy(10)) return;
    const rounds = shuffle(PRS).slice(0, 3);
    let k = 0, points = 0, found, extra, wrongs;
    const m = ui.open('mg mg-rv', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Ревью кода", CV.iconHTML('book', 'sm'))}</span><span class="px rv-n"></span></div>
      <div class="mg-body"><div class="modal-card qa-card">
        <p class="qa-task">${_t("Коллега прислал пулреквест. Найди строки с проблемами и оставь к ним комментарий.")}</p>
        <div class="rv-pr"><b class="px"></b><span></span></div>
        <div class="qa-code rv-code"></div>
        <p class="qa-why"></p>
        <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn px" data-skip>${_t("Сдаюсь")}</button><button class="btn orange px hidden" data-next>Request changes →</button></div>
      </div></div>`, { wrap: 'full office' });
    const codeEl = $('.rv-code', m.el), why = $('.qa-why', m.el), next = $('[data-next]', m.el), skip = $('[data-skip]', m.el);
    function head() { $('.rv-n', m.el).textContent = _t("PR {0}/{1} · найдено {2}/{3}", (k + 1), rounds.length, found.size, Object.keys(rounds[k].issues).length); }
    function show() {
      const r = rounds[k]; found = new Set(); extra = 0; wrongs = 0;
      $('.rv-pr b', m.el).textContent = '#' + (40 + k * 7) + ' ' + r.title;
      $('.rv-pr span', m.el).textContent = r.file;
      codeEl.innerHTML = r.code.map((l, i) => `<div class="rv-row" data-i="${i}"><button class="qa-line"><span>${i + 1}</span><code>${esc(l) || ' '}</code></button><div class="rv-opts hidden"></div></div>`).join('');
      codeEl.querySelectorAll('.rv-row').forEach(row => { $('.qa-line', row).onclick = () => pick(+row.dataset.i, row); });
      why.textContent = ''; why.className = 'qa-why';
      next.classList.add('hidden'); skip.classList.remove('hidden');
      head();
    }
    function pick(i, row) {
      const r = rounds[k], line = $('.qa-line', row);
      if (found.has(i) || line.classList.contains('wrong')) return;
      codeEl.querySelectorAll('.rv-opts').forEach(o => { if (!o.querySelector('.rv-done')) o.classList.add('hidden'); });
      if (!r.issues[i]) { extra++; points -= 10; line.classList.add('wrong'); CV.sfx('bad'); why.className = 'qa-why bad'; why.textContent = _t("Здесь всё в порядке. Лишние придирки тоже замедляют команду."); return; }
      const opts = shuffle([r.issues[i]].concat(shuffle(NOISE).slice(0, 2)));
      const box = $('.rv-opts', row);
      box.innerHTML = opts.map(t => `<button class="btn rv-c">💬 ${esc(t)}</button>`).join('');
      box.classList.remove('hidden');
      box.querySelectorAll('.rv-c').forEach((b, j) => b.onclick = () => {
        if (opts[j] === r.issues[i]) {
          found.add(i); points += wrongs ? 30 : 50; CV.sfx('ok');
          line.classList.add('right');
          box.innerHTML = `<p class="rv-done">💬 ${esc(opts[j])}</p>`;
          why.className = 'qa-why ok'; why.textContent = _t("Точный комментарий!");
          head();
          if (found.size === Object.keys(r.issues).length) { next.classList.remove('hidden'); skip.classList.add('hidden'); next.focus(); why.textContent = _t("Все проблемы найдены. Отправляй ревью!"); }
        } else { wrongs++; b.disabled = true; b.classList.add('wrong'); CV.sfx('bad'); why.className = 'qa-why bad'; why.textContent = _t("Строка верная, но комментарий не по делу. Объясни, в чём проблема."); }
      });
    }
    skip.onclick = () => {
      const r = rounds[k];
      codeEl.querySelectorAll('.rv-row').forEach(row => {
        const i = +row.dataset.i;
        if (r.issues[i] && !found.has(i)) { $('.qa-line', row).classList.add('right'); const b = $('.rv-opts', row); b.innerHTML = `<p class="rv-done miss">💬 ${esc(r.issues[i])}</p>`; b.classList.remove('hidden'); }
      });
      why.className = 'qa-why bad'; why.textContent = _t("Вот что нужно было заметить.");
      skip.classList.add('hidden'); next.classList.remove('hidden');
    };
    let total = 0;
    next.onclick = () => {
      total += found.size;
      k++;
      if (k < rounds.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      if (total >= 4) {
        const first = passed('review');
        const rew = CV.reward({ stars: Math.max(40, points), coins: 30, xp: { fullstack: first ? 50 : 25, backend: 20 } });
        ui.result({ win: true, title: _t("Ревью принято командой!"), stats: [[total + '/6', _t("проблем")], [String(Math.max(0, points)), _t("очков")]], text: _t("Хорошее ревью находит баги до релиза и объясняет, как исправить. Так в командах учатся друг у друга."), reward: rew, onClose: () => CV.game.afterProject('review') });
      } else ui.result({ win: false, title: _t("Баги проскочили в main"), stats: [[total + '/6', _t("проблем")], ['4', _t("нужно")]], text: _t("Ищи пароли в логах, дубли строк, проверки ошибок и таймеры, которые никто не останавливает."), retry: MG.review });
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };
  MG.review.data = PRS;

  /* =====================================================================
     Docker-склад: собери Dockerfile, чтобы контейнер запустился
     ===================================================================== */
  const DOCK = [
    { name: _t("API на Node.js"), desc: _t("Сервер в server.js слушает порт 3000, зависимости описаны в package.json."),
      good: ['FROM node:20-alpine', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm install', 'COPY . .', 'EXPOSE 3000', 'CMD ["node", "server.js"]'],
      bad: { 'FROM python:3.12-slim': _t("npm: command not found — в образе Python нет Node.js"), 'RUN pip install -r requirements.txt': _t("requirements.txt не найден: это проект на Node.js"), 'EXPOSE 22': _t("Порт 22 — это SSH. Сервер слушает 3000") },
      order: [['COPY package*.json ./', 'RUN npm install', _t("npm ERR! Could not read package.json — сначала скопируй его в образ")], ['WORKDIR /app', 'COPY package*.json ./', _t("Файлы скопировались не в /app: WORKDIR нужен до COPY")]] },
    { name: _t("Сайт на Flask"), desc: _t("Приложение app.py на Python, библиотеки в requirements.txt, порт 5000."),
      good: ['FROM python:3.12-slim', 'WORKDIR /app', 'COPY requirements.txt .', 'RUN pip install -r requirements.txt', 'COPY . .', 'EXPOSE 5000', 'CMD ["python", "app.py"]'],
      bad: { 'RUN npm install': _t("npm: command not found — это проект на Python"), 'CMD ["node", "server.js"]': _t("node: not found — запускать нужно python app.py"), 'FROM node:20-alpine': _t("pip: not found — в образе Node нет Python") },
      order: [['COPY requirements.txt .', 'RUN pip install -r requirements.txt', _t("ERROR: Could not open requirements file — скопируй его до установки")], ['WORKDIR /app', 'COPY requirements.txt .', _t("Файлы скопировались не в /app: WORKDIR нужен до COPY")]] },
    { name: _t("Статичный сайт на nginx"), desc: _t("Готовые HTML и CSS лежат в папке site. nginx отдаёт файлы из /usr/share/nginx/html на порту 80."),
      good: ['FROM nginx:alpine', 'COPY ./site /usr/share/nginx/html', 'EXPOSE 80'],
      bad: { 'RUN npm start': _t("npm: not found — статичному сайту не нужен Node.js"), 'EXPOSE 3000': _t("nginx слушает 80, на порту 3000 никого нет"), 'COPY ./site /app': _t("nginx не видит /app и показывает свою заглушку") },
      order: [] },
  ];
  MG.docker = function () {
    if (!CV.useEnergy(10)) return;
    let k = 0, ok = 0, tries = 0, board;
    const m = ui.open('mg mg-dk', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Docker-склад", CV.iconHTML('chest', 'sm'))}</span><span class="px dk-n"></span></div>
      <div class="mg-body"><div class="modal-card asm-card">
        <p class="asm-task"></p>
        <div class="ob"></div>
        <pre class="dk-log"></pre>
        <div class="dk-ship hidden"><i></i><i></i><i></i><b class="px">${_t("контейнер запущен")}</b></div>
        <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn green px" data-check>docker build ▶</button><button class="btn orange px hidden" data-next>${_t("Дальше →")}</button></div>
      </div></div>`, { wrap: 'full dock' });
    const log = $('.dk-log', m.el), ship = $('.dk-ship', m.el), check = $('[data-check]', m.el), next = $('[data-next]', m.el);
    function show() {
      const r = DOCK[k]; tries = 0;
      $('.dk-n', m.el).textContent = (k + 1) + '/' + DOCK.length;
      $('.asm-task', m.el).innerHTML = _t("<b>{0}.</b> {1} Собери Dockerfile из нужных инструкций. Лишние не бери!", esc(r.name), esc(r.desc));
      board = orderBoard($('.ob', m.el), shuffle(r.good.concat(Object.keys(r.bad))), () => { log.textContent = ''; });
      log.textContent = '$ _'; ship.classList.add('hidden');
      check.classList.remove('hidden'); next.classList.add('hidden');
    }
    // имитация сборки: шаг за шагом, первая ошибка останавливает build
    function build(r, lines) {
      const out = [];
      if (!lines.length) return { out: [_t("ERROR: Dockerfile пустой")], fail: true };
      if (!lines[0].startsWith('FROM')) return { out: [_t("ERROR: Dockerfile должен начинаться с FROM — это базовый образ")], fail: true, at: 0 };
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        out.push('Step ' + (i + 1) + '/' + lines.length + ' : ' + l);
        if (r.bad[l]) { out.push('  ✕ ' + r.bad[l]); return { out, fail: true, at: i }; }
        for (const [a, b, msg] of r.order) if (l === b && !lines.slice(0, i).includes(a)) { out.push('  ✕ ' + msg); return { out, fail: true, at: i }; }
        out.push('  ✓ ok');
      }
      const miss = r.good.find(g => !lines.includes(g));
      if (miss) return { out: out.concat(['', '$ docker run', _t("  ✕ Контейнер не работает: не хватает инструкции {0}", miss)]), fail: true };
      if (r.good.some(g => g.startsWith('CMD')) && !lines[lines.length - 1].startsWith('CMD')) return { out: out.concat(['', _t("  ✕ CMD должна быть последней: это команда запуска контейнера")]), fail: true, at: lines.length - 1 };
      const port = (r.good.find(g => g.startsWith('EXPOSE')) || 'EXPOSE 80').split(' ')[1];
      return { out: out.concat(['', 'Successfully built ' + Math.random().toString(16).slice(2, 14), '$ docker run -p ' + port + ':' + port + ' app', _t("  ✓ контейнер запущен, приложение отвечает на порту {0}", port)]), fail: false };
    }
    check.onclick = () => {
      const r = DOCK[k], res = build(r, board.lines());
      log.textContent = res.out.join('\n');
      log.scrollTop = log.scrollHeight;
      if (!res.fail) {
        ok++; CV.sfx('win'); ship.classList.remove('hidden');
        board.lines().forEach((_, i) => board.mark(i, 'right'));
        check.classList.add('hidden'); next.classList.remove('hidden'); next.focus();
      } else {
        tries++; CV.sfx('bad');
        if (res.at !== undefined) board.mark(res.at, 'wrong');
        if (tries >= 4) { log.textContent += _t("\n\nПодсказка, правильный Dockerfile:\n{0}", r.good.join('\n')); check.classList.add('hidden'); next.classList.remove('hidden'); }
      }
    };
    next.onclick = () => {
      k++;
      if (k < DOCK.length) { CV.sfx('click'); show(); return; }
      ui.close(m);
      if (ok >= 2) {
        const first = passed('docker');
        const rew = CV.reward({ stars: ok * 50, coins: 35, xp: { backend: first ? 60 : 30 } });
        ui.result({ win: true, title: _t("Контейнеры отгружены!"), stats: [[ok + '/' + DOCK.length, _t("образов")]], text: _t("Docker упаковывает приложение вместе со всем, что ему нужно. Такой контейнер одинаково запускается у тебя, у коллеги и на сервере."), reward: rew, onClose: () => CV.game.afterProject('docker') });
      } else ui.result({ win: false, title: _t("Склад не принял груз"), stats: [[ok + '/' + DOCK.length, _t("образов")], ['2', _t("нужно")]], text: _t("Порядок: базовый образ (FROM), папка (WORKDIR), зависимости, код, порт, команда запуска (CMD)."), retry: MG.docker });
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    show();
  };
  MG.docker.data = DOCK;
})();
