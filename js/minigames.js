/* CapEdu Valley — мини-игры зон: CS50, Frontend, Backend, Mobile, Fullstack */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$;
  const esc = CV.esc;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const mmss = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const MG = (CV.mini = {});
  const COST = 10;

  /* =====================================================================
     CS50 · Библиотека: пузырьковая сортировка книг
     ===================================================================== */
  MG.sort = function () {
    if (!CV.useEnergy(COST)) return;
    const s = CV.state;
    const n = s.projects.cs50 === 0 ? 6 : Math.min(8, 6 + s.projects.cs50);
    let a;
    do { a = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, 9)).slice(0, n); } while (inversions(a) < n - 1);
    const inv0 = inversions(a);
    let pair = 0, moves = 0, t = 0, hintPair = -1, finished = false;
    const colors = ['#2fa89a', '#2fa89a', '#ef8a3a', '#ef8a3a', '#8b66d4', '#8b66d4', '#e8628f', '#e8628f', '#f2b632'];
    const m = ui.open('mg mg-sort', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Расставь книги по возрастанию", CV.iconHTML('book', 'sm'))}</span><span class="px timer"></span></div>
      <div class="mg-body">
        <div class="modal-card shelf-card">
          <div class="shelf"></div>
          <p class="mg-tip">${_t("Выбери пару соседних книг и нажми «Поменять». Меньше ходов — больше очков.<br><small>Клавиши: ← → выбрать пару · Пробел — поменять</small>")}</p>
        </div>
        <div class="side">
          <div class="code"><div class="fname">bubble_sort.c</div>
<pre><span data-l="0">for (i = 0; i &lt; n; i++)</span>
<span data-l="1">  for (j = 0; j &lt; n-1; j++)</span>
<span data-l="2">    if (a[j] &gt; a[j+1])</span>
<span data-l="3">      swap(a[j], a[j+1]);</span></pre>
            <p class="cmp"></p></div>
          <button class="btn orange big px" data-swap>${_t("Поменять")}</button>
          <button class="btn px" data-hint>${_t("Подсказка (−10 энергии)")}</button>
          <button class="btn ghost px" data-exit>${_t("Выйти")}</button>
        </div>
      </div>`, { wrap: 'full library', onKey: e => {
        if (finished) return false;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { pair = Math.max(0, pair - 1); CV.sfx('select'); render(); return true; }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { pair = Math.min(n - 2, pair + 1); CV.sfx('select'); render(); return true; }
        if (e.key === ' ' || e.key === 'Enter') { swap(); return true; }
        return false;
      } });
    const shelf = $('.shelf', m.el), cmp = $('.cmp', m.el), timer = $('.timer', m.el);
    function inversions(arr) { let c = 0; for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) if (arr[i] > arr[j]) c++; return c; }
    function render() {
      shelf.innerHTML = a.map((v, i) => `<button class="bookbar ${i === pair || i === pair + 1 ? 'sel' : ''} ${i === hintPair || i === hintPair + 1 ? 'hint' : ''}" data-i="${i}"
        style="height:${18 + v * 9}%;background:${colors[v - 1]}"><b class="px">${v}</b></button>`).join('');
      shelf.querySelectorAll('.bookbar').forEach(b => b.onclick = () => { const i = +b.dataset.i; pair = Math.min(i, n - 2); CV.sfx('select'); render(); });
      const l = a[pair], r = a[pair + 1];
      m.el.querySelectorAll('[data-l]').forEach(x => x.classList.toggle('on', x.dataset.l === '2' || (x.dataset.l === '3' && l > r)));
      cmp.innerHTML = `a[${pair}] = ${l}, a[${pair + 1}] = ${r} → ${l > r ? `<b class="yes">${_t("меняем")}</b>` : `<b class="no">${_t("уже по порядку")}</b>`}`;
      timer.textContent = _t("{0} · ходов {1}", mmss(t), moves);
    }
    function swap() {
      if (finished) return;
      [a[pair], a[pair + 1]] = [a[pair + 1], a[pair]];
      moves++; hintPair = -1; CV.sfx('swap');
      render();
      if (a.every((v, i) => i === 0 || a[i - 1] <= v)) win();
    }
    function win() {
      finished = true;
      const extra = moves - inv0;
      const stars = Math.max(40, 220 - extra * 20 - Math.floor(t / 4)) + (n - 6) * 30;
      const first = s.projects.cs50 === 0;
      s.projects.cs50++;
      const rew = CV.reward({ stars, coins: 25, xp: { cs50: first ? 90 : 50 } });
      setTimeout(() => {
        ui.close(m);
        ui.result({
          win: true, title: _t("Книги отсортированы!"),
          stats: [[String(moves), _t("ходов")], [String(inv0), _t("минимум")], [mmss(t), _t("время")]],
          text: _t("Минимальное число обменов соседей равно числу <b>инверсий</b> — пар, стоящих не по порядку. Здесь их было {0}. Именно столько обменов делает пузырьковая сортировка.", inv0),
          reward: rew, onClose: () => CV.game.afterProject('cs50'),
        });
      }, 500);
    }
    $('[data-swap]', m.el).onclick = swap;
    $('[data-hint]', m.el).onclick = () => {
      if (finished) return;
      const i = a.findIndex((v, k) => k < n - 1 && v > a[k + 1]);
      if (i < 0 || !CV.useEnergy(10)) return;
      hintPair = i; pair = i; CV.sfx('select'); render();
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    const iv = setInterval(() => { if (!finished) { t++; timer.textContent = _t("{0} · ходов {1}", mmss(t), moves); } }, 1000);
    m.cleanup = () => clearInterval(iv);
    render();
  };

  /* =====================================================================
     Универсальная викторина (сад, шахта, Demo Day)
     ===================================================================== */
  function pickQ(bank, k) { return shuffle(bank).slice(0, k).map(q => { const ok = q.o[0]; const o = shuffle(q.o); return { q: q.q, code: q.code, o, a: o.indexOf(ok), why: q.why }; }); }

  const FRONT = [
    { q: _t("Какой тег создаёт ссылку?"), o: ['<a>', '<link>', '<href>', '<url>'], why: `<a href="..."> ${_t("— ссылка.")} <link> ${_t("подключает CSS.")}` },
    { q: _t("Какое CSS-свойство меняет цвет текста?"), o: ['color', 'font-color', 'text-color', 'background'] },
    { q: _t("Как в CSS выбрать элемент с id=\"app\"?"), o: ['#app', '.app', 'app', '*app'], why: _t("# — id, точка — класс.") },
    { q: _t("Что делает display: flex?"), o: [_t("Раскладывает детей в ряд или колонку"), _t("Прячет элемент"), _t("Делает текст жирным"), _t("Включает анимацию")] },
    { q: _t("Какой тег — для главного заголовка страницы?"), o: ['<h1>', '<head>', '<title>', '<h6>'] },
    { q: _t("Как объявить переменную в JS, которую нельзя переназначить?"), o: ['const', 'let', 'var', 'static'] },
    { q: _t("Что вернёт typeof 42 в JavaScript?"), o: ['"number"', '"integer"', '"int"', '"float"'] },
    { q: _t("Какое событие срабатывает при нажатии на кнопку?"), o: ['click', 'press', 'tap', 'hover'] },
    { q: `${_t("Какой атрибут задаёт адрес картинки в")} <img>?`, o: ['src', 'href', 'alt', 'link'], why: _t("alt — текстовое описание для тех, кто не видит картинку.") },
    { q: _t("Что такое DOM?"), o: [_t("Дерево элементов страницы"), _t("База данных"), _t("Язык стилей"), _t("Веб-сервер")] },
    { q: _t("Какое свойство задаёт внутренний отступ блока?"), o: ['padding', 'margin', 'border', 'gap'], why: _t("margin — внешний отступ, padding — внутренний.") },
    { q: _t("Какая единица зависит от размера шрифта корня страницы?"), o: ['rem', 'px', 'vh', '%'] },
    { q: _t("Какой метод добавляет элемент в конец массива?"), o: ['push', 'pop', 'shift', 'add'] },
    { q: _t("Как сделать сайт удобным на телефоне?"), o: [_t("Адаптивная вёрстка и media-запросы"), _t("Увеличить картинки"), _t("Убрать CSS"), _t("Писать только на HTML")] },
    { q: _t("Что выведет console.log(2 + \"2\")?"), o: ['"22"', '4', 'NaN', _t("Ошибку")], why: _t("Число склеивается со строкой.") },
  ];
  const BACK = [
    { q: _t("Пользователь открыл страницу, которой нет. Какой статус?"), o: ['404', '200', '500', '301'] },
    { q: _t("Новый пользователь успешно создан. Какой статус?"), o: ['201', '200', '204', '400'] },
    { q: _t("Запрос в личный кабинет без токена. Какой статус?"), o: ['401', '403', '404', '500'], why: _t("401 — не авторизован, 403 — авторизован, но нет прав.") },
    { q: _t("Сервер упал из-за ошибки в коде. Какой статус?"), o: ['500', '404', '200', '418'] },
    { q: _t("Всё хорошо, данные отданы. Какой статус?"), o: ['200', '201', '302', '500'] },
    { q: _t("Нужно получить список товаров. Какой метод?"), o: ['GET', 'POST', 'PUT', 'DELETE'] },
    { q: _t("Нужно создать новый заказ. Какой метод?"), o: ['POST', 'GET', 'DELETE', 'HEAD'] },
    { q: _t("Нужно удалить комментарий. Какой метод?"), o: ['DELETE', 'GET', 'POST', 'PATCH'] },
    { q: _t("Какой SQL-запрос читает данные из таблицы?"), o: ['SELECT', 'INSERT', 'UPDATE', 'DROP'] },
    { q: _t("В форме не заполнено обязательное поле. Какой статус?"), o: ['400', '200', '500', '404'] },
    { q: _t("Пользователь вошёл, но он не админ. Какой статус?"), o: ['403', '401', '200', '404'] },
    { q: _t("Как хранить пароли пользователей?"), o: [_t("Хэшем в базе"), _t("Открытым текстом"), _t("В cookies"), _t("В localStorage")] },
    { q: _t("В каком формате API чаще всего отдаёт данные?"), o: ['JSON', 'PNG', 'MP3', 'DOCX'] },
    { q: _t("Что такое индекс в базе данных?"), o: [_t("Структура для быстрого поиска"), _t("Номер версии"), _t("Пароль базы"), _t("Резервная копия")] },
    { q: _t("Сервер долго считает одно и то же. Что поможет?"), o: [_t("Кэширование"), _t("Больше логов"), _t("Удалить базу"), _t("Перезапуск раз в минуту")] },
  ];
  const FULL = [
    { q: _t("Что из этого — фронтенд, бэкенд и база данных?"), o: ['React, Node.js, PostgreSQL', 'PostgreSQL, React, Figma', 'Node.js, CSS, HTML', 'Python, Java, C'] },
    { q: _t("Как фронтенд обычно общается с бэкендом?"), o: [_t("HTTP-запросами к API"), _t("Через общую папку"), _t("По почте"), _t("Никак")] },
    { q: _t("Что нужно сделать перед Demo Day?"), o: [_t("Проверить, что всё работает, и задеплоить"), _t("Удалить тесты"), _t("Поменять стек"), _t("Ничего")] },
    { q: _t("Где хранить общий код команды?"), o: [_t("В Git-репозитории"), _t("На флешке"), _t("В чате"), _t("В голове")] },
  ];

  MG.quiz = function (o) {
    const qs = o.questions;
    let k = 0, right = 0, t = 0, locked = false;
    const m = ui.open('mg mg-quiz ' + (o.cls || ''), `
      <div class="modal-card quiz">
        <div class="quiz-head"><span class="px">${o.icon ? CV.iconHTML(o.icon, 'sm') : ''} ${esc(o.title)}</span><span class="px qn"></span></div>
        ${o.visual || ''}
        ${o.limit && !CV.settings.calm ? '<div class="qtime"><i></i></div>' : ''}
        <p class="q"></p>
        <pre class="qcode hidden"></pre>
        <div class="opts"></div>
        <p class="why"></p>
        ${o.exit === false ? '' : `<button class="btn ghost px" data-exit>${_t("Выйти")}</button>`}
      </div>`, { wrap: o.wrap || '', closable: o.exit !== false, onKey: e => {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= 4) { answer(n - 1); return true; }
        return false;
      } });
    const qEl = $('.q', m.el), oEl = $('.opts', m.el), why = $('.why', m.el), qn = $('.qn', m.el), bar = $('.qtime i', m.el);
    function show() {
      const q = qs[k];
      locked = false; t = 0; why.textContent = '';
      qn.textContent = (k + 1) + '/' + qs.length;
      qEl.textContent = q.q;
      const qc = $('.qcode', m.el); qc.textContent = q.code || ''; qc.classList.toggle('hidden', !q.code);
      oEl.innerHTML = q.o.map((x, i) => `<button class="btn opt"><span class="px">${i + 1}</span> ${esc(x)}</button>`).join('');
      oEl.querySelectorAll('.opt').forEach((b, i) => b.onclick = () => answer(i));
      if (o.onShow) o.onShow(k, m.el);
    }
    function answer(i) {
      if (locked) return;
      locked = true;
      const q = qs[k], ok = i === q.a;
      if (ok) right++;
      CV.sfx(ok ? 'ok' : 'bad');
      const bs = oEl.querySelectorAll('.opt');
      bs.forEach((b, j) => { if (j === q.a) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
      if (!ok && q.why) why.textContent = q.why;
      if (o.onAnswer) o.onAnswer(k, ok, m.el, i);
      setTimeout(() => {
        k++;
        if (k < qs.length) show();
        else { ui.close(m); o.done(right, qs.length); }
      }, ok ? 700 : (q.why ? 2200 : 1300));
    }
    let iv = null;
    if (o.limit && !CV.settings.calm) iv = setInterval(() => { // в спокойном режиме — без таймера
      if (locked) return;
      t += 0.1;
      bar.style.width = Math.max(0, 100 - t / o.limit * 100) + '%';
      if (t >= o.limit) answer(-1);
    }, 100);
    m.cleanup = () => iv && clearInterval(iv);
    const ex = $('[data-exit]', m.el); if (ex) ex.onclick = () => ui.close(m);
    show();
  };

  /* ---------- Frontend: полив = вопрос ---------- */
  MG.water = function (plot, idx) {
    if (!CV.useEnergy(4)) return;
    MG.quiz({
      title: _t("Полей идею: вопрос по фронтенду"), icon: 'drop', questions: pickQ(FRONT, 1), cls: 'small',
      done(right) {
        if (right) {
          plot.s = Math.min(4, plot.s + 1); plot.wet = true;
          CV.game.animate('water');
          CV.sfx('water');
          CV.game.burst(idx, '#93d3f7');
          const r = CV.reward({ xp: { frontend: 15 }, stars: 10 });
          ui.toast(plot.s >= 4 ? _t("Подсолнух вырос! Нажми E, чтобы собрать. {0}", r) : _t("Идея подросла. {0}", r));
        } else ui.toast(_t("Не тот ответ — вода ушла в песок. Попробуй ещё раз!"), '#c24470');
        CV.save();
      },
    });
  };

  /* =====================================================================
     Backend · Шахта: почини сервер
     ===================================================================== */
  MG.server = function () {
    if (!CV.useEnergy(COST)) return;
    const N = 6;
    const qs = pickQ(BACK, N);
    const rack = `<div class="rack">${Array.from({ length: N }, (_, i) => `<div class="unit" data-u="${i}"><i></i><i></i><i></i><span class="px">srv-${i + 1}</span><b></b></div>`).join('')}</div>`;
    MG.quiz({
      title: _t("Почини сервер: ответь на запросы"), icon: 'pickaxe', questions: qs, limit: 12, wrap: 'full mine', visual: rack,
      onShow(k, el) { el.querySelectorAll('.unit').forEach((u, i) => u.classList.toggle('active', i === k)); },
      onAnswer(k, ok, el) { const u = el.querySelector(`[data-u="${k}"]`); u.classList.remove('active'); u.classList.add(ok ? 'ok' : 'bad'); },
      done(right, total) {
        const s = CV.state;
        if (right >= 4) {
          const first = s.projects.backend === 0;
          s.projects.backend++;
          if (first) CV.addItem('chest');
          const rew = CV.reward({ stars: right * 35, coins: 30, xp: { backend: first ? 90 : 50 } });
          ui.result({ win: true, title: _t("Сервер снова отвечает 200 OK!"), stats: [[right + '/' + total, _t("верно")], ['200', _t("статус")]], text: _t("Ты разобрался со статусами HTTP, методами и базой. Это и есть повседневная работа бэкенд-разработчика."), reward: rew, onClose: () => CV.game.afterProject('backend') });
        } else {
          const rew = CV.reward({ stars: right * 10, xp: { backend: right * 5 } });
          ui.result({ win: false, title: _t("Сервер всё ещё лежит…"), stats: [[right + '/' + total, _t("верно")], ['4', _t("нужно")]], text: _t("Чтобы починить сервер, нужно правильно ответить хотя бы на 4 запроса из 6."), reward: rew, retry: MG.server });
        }
      },
    });
  };

  /* =====================================================================
     Mobile · Мастерская: собери экран приложения
     ===================================================================== */
  const C = {
    status: { t: _t("Статус-бар"), v: '<div class="c-status"><span>9:41</span><span>▮▮▮</span></div>' },
    logo: { t: _t("Логотип"), v: '<div class="c-logo">◆ CapEdu</div>' },
    email: { t: _t("Поле «Email»"), v: '<div class="c-input">email@mail.kz</div>' },
    pass: { t: _t("Поле «Пароль»"), v: '<div class="c-input">••••••••</div>' },
    login: { t: _t("Кнопка «Войти»"), v: `<div class="c-btn">${_t("Войти")}</div>` },
    headFeed: { t: _t("Шапка «Лента»"), v: `<div class="c-head">${_t("Лента")}</div>` },
    headProf: { t: _t("Шапка «Профиль»"), v: `<div class="c-head">${_t("Профиль")}</div>` },
    stories: { t: _t("Сторис"), v: '<div class="c-stories"><i></i><i></i><i></i><i></i></div>' },
    posts: { t: _t("Список постов"), v: '<div class="c-list"><i></i><i></i></div>' },
    tabbar: { t: _t("Таб-бар"), v: '<div class="c-tab"><i></i><i></i><i></i><i></i></div>' },
    avatar: { t: _t("Аватар и имя"), v: `<div class="c-avatar">${_t("<i></i>Айгерим")}</div>` },
    edit: { t: _t("Кнопка «Редактировать»"), v: `<div class="c-btn alt">${_t("Редактировать")}</div>` },
    search: { t: _t("Поиск"), v: `<div class="c-input">${_t("🔍 Поиск")}</div>` },
    banner: { t: _t("Баннер акции"), v: '<div class="c-banner">−20%</div>' },
    grid: { t: _t("Сетка товаров"), v: '<div class="c-grid"><i></i><i></i><i></i><i></i></div>' },
  };
  const SCREENS = [
    { name: _t("Экран входа"), brief: _t("Сверху статус-бар, под ним логотип, потом поля email и пароля, внизу кнопка входа."), parts: ['status', 'logo', 'email', 'pass', 'login'] },
    { name: _t("Лента новостей"), brief: _t("Статус-бар, шапка «Лента», под ней кружки сторис, дальше посты, а внизу навигация по разделам."), parts: ['status', 'headFeed', 'stories', 'posts', 'tabbar'] },
    { name: _t("Профиль"), brief: _t("Статус-бар, шапка «Профиль», аватар с именем, под ним кнопка редактирования и нижняя навигация."), parts: ['status', 'headProf', 'avatar', 'edit', 'tabbar'] },
    { name: _t("Магазин"), brief: _t("Статус-бар, сразу под ним поиск, потом баннер со скидкой, сетка товаров и навигация снизу."), parts: ['status', 'search', 'banner', 'grid', 'tabbar'] },
  ];
  MG.app = function () {
    if (!CV.useEnergy(COST)) return;
    const s = CV.state;
    const sc = SCREENS[(s.projects.mobile + Math.floor(Math.random() * 2)) % SCREENS.length];
    const extra = shuffle(Object.keys(C).filter(k => !sc.parts.includes(k)))[0];
    const pal = shuffle(sc.parts.concat(extra));
    let built = [], mistakes = 0, t = 0, done = false;
    const m = ui.open('mg mg-app', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Собери экран: {1}", CV.iconHTML('phone', 'sm'), esc(sc.name))}</span><span class="px timer"></span></div>
      <div class="mg-body">
        <div class="modal-card brief">
          <div class="px small">${_t("Макет от дизайнера")}</div>
          <p>${esc(sc.brief)}</p>
          <div class="px small">${_t("Компоненты")}</div>
          <div class="palette"></div>
          <p class="mg-tip">${_t("Нажимай на компоненты сверху вниз. Нажми на блок в телефоне, чтобы убрать его. Один компонент лишний.")}</p>
        </div>
        <div class="phone-wrap">
          <div class="phone"><div class="notch"></div><div class="screen"></div></div>
          <button class="btn green big px" data-check>${_t("Проверить")}</button>
          <button class="btn ghost px" data-exit>${_t("Выйти")}</button>
        </div>
      </div>`, { wrap: 'full workshop' });
    const paletteEl = $('.palette', m.el), screen = $('.screen', m.el), timer = $('.timer', m.el);
    function render(bad) {
      paletteEl.innerHTML = pal.map((k, i) => `<button class="btn comp ${built.includes(i) ? 'used' : ''}" data-i="${i}">${esc(C[k].t)}</button>`).join('');
      paletteEl.querySelectorAll('.comp').forEach(b => b.onclick = () => {
        const i = +b.dataset.i;
        if (built.includes(i) || done) return;
        built.push(i); CV.sfx('select'); render();
      });
      screen.innerHTML = built.map((i, j) => `<div class="cblock ${bad === j ? 'bad' : ''}" data-j="${j}" title="${_t("Убрать")}">${C[pal[i]].v}</div>`).join('') || `<div class="empty">${_t("Пустой экран")}</div>`;
      screen.querySelectorAll('.cblock').forEach(b => b.onclick = () => { if (done) return; built.splice(+b.dataset.j, 1); CV.sfx('click'); render(); });
      timer.textContent = _t("{0} · ошибок {1}", mmss(t), mistakes);
    }
    $('[data-check]', m.el).onclick = () => {
      if (done) return;
      const keys = built.map(i => pal[i]);
      let bad = -1;
      for (let j = 0; j < sc.parts.length; j++) if (keys[j] !== sc.parts[j]) { bad = j; break; }
      if (bad < 0 && keys.length !== sc.parts.length) bad = sc.parts.length;
      if (bad < 0) {
        done = true;
        const first = s.projects.mobile === 0;
        s.projects.mobile++;
        if (first) CV.addItem('phone');
        const rew = CV.reward({ stars: Math.max(60, 200 - mistakes * 35 - Math.floor(t / 3)), coins: 30, xp: { mobile: first ? 90 : 50 } });
        CV.sfx('ok');
        setTimeout(() => {
          ui.close(m);
          ui.result({ win: true, title: _t("Приложение готово к релизу!"), stats: [[String(mistakes), _t("ошибок")], [mmss(t), _t("время")]], text: _t("Мобильный экран — это стопка компонентов: статус-бар, шапка, контент и навигация. Порядок решает удобство."), reward: rew, onClose: () => CV.game.afterProject('mobile') });
        }, 600);
      } else {
        mistakes++;
        CV.sfx('bad');
        ui.toast(bad >= built.length ? _t("Экран ещё не собран до конца") : _t("Блок №{0} не на своём месте", bad + 1), '#c24470');
        render(bad < built.length ? bad : -1);
      }
    };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    const iv = setInterval(() => { if (!done) { t++; timer.textContent = _t("{0} · ошибок {1}", mmss(t), mistakes); } }, 1000);
    m.cleanup = () => clearInterval(iv);
    render();
  };

  /* =====================================================================
     Fullstack · Площадь: Demo Day
     ===================================================================== */
  MG.pickQ = pickQ; MG.banks = { FRONT, BACK, FULL };
  MG.demo = function () {
    const s = CV.state;
    if (s.demoDone || !CV.fullstackOpen()) return;
    CV.net.withQuiz('demo', FULL, round => MG.quiz({
      title: _t("Demo Day · нужно 2 из 3"), icon: 'rocket', questions: round ? round.questions : pickQ(FULL, 3), exit: false, wrap: 'full night',
      onAnswer(k, ok, el, i) { if (round) round.answers.push(i); },
      done(right) {
        if (s !== CV.state || s.demoDone) return;
        if (round) round.finish();
        s.demoAttempts = (s.demoAttempts || 0) + 1;
        s.demoBest = Math.max(s.demoBest || 0, right);
        if (right < 2) {
          CV.save();
          return ui.result({ win: false, title: _t("Demo Day не пройден"), stats: [[right + '/3', _t("верно")]],
            text: _t("Для зачёта нужно хотя бы два верных ответа. Попробуй ещё раз."), retry: MG.demo });
        }
        s.demoDone = true;
        CV.reward({ stars: 150 + right * 60, coins: 50, xp: { fullstack: 100 + right * 30 } });
        CV.save();
        CV.ui.finale();
      },
    }));
  };
})();
