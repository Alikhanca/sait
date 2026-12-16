/* CapEdu Valley — браузер на ноутбуке дома и поисковик «Найди».
   Интернета в игре нет, поэтому поиск идёт по «местному интернету»: справочник по программированию,
   страницы о жителях, предметах, уроках курса, живой прогноз погоды и калькулятор. */
(function () {
  const CV = window.CV, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const LOGO = (() => { // название поисковика по буквам разными цветами (на любом языке)
    const C = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853'];
    return `<span class="nd-logo px">${[..._t("Найди")].map((ch, i) => `<b style="color:${C[i % 5]}">${ch}</b>`).join('')}</span>`;
  })();

  /* ---------- справочник: статьи о программировании и о долине ---------- */
  const WIKI = [
    ['html', _t("HTML — язык разметки"), _t("html разметка тег теги страница сайт вёрстка"), [
      _t("<b>HTML</b> описывает, <i>что</i> есть на странице: заголовки, абзацы, картинки, кнопки, ссылки. Каждый элемент — это тег в угловых скобках."),
      _t("Пример: <code>&lt;h1&gt;Привет!&lt;/h1&gt;</code> — заголовок, <code>&lt;a href=\"…\"&gt;</code> — ссылка, <code>&lt;img src=\"…\"&gt;</code> — картинка."),
      _t("HTML отвечает за смысл и структуру, CSS — за внешний вид, JavaScript — за поведение.")]],
    ['css', _t("CSS — стили страницы"), _t("css стиль стили цвет шрифт flex grid вёрстка дизайн"), [
      _t("<b>CSS</b> говорит браузеру, <i>как</i> выглядит страница: цвета, шрифты, отступы, расположение блоков."),
      _t("Правило состоит из селектора и свойств: <code>h1 { color: orange; font-size: 32px; }</code>."),
      _t("<b>Flexbox</b> выстраивает блоки в строку или столбец, <b>Grid</b> — в сетку. Их можно потренировать в мини-игре «Вёрстка по макету» у Кайрата.")]],
    ['js', 'JavaScript', _t("javascript js джаваскрипт скрипт функция браузер код-сад"), [
      _t("<b>JavaScript</b> — язык, который оживляет страницы: реагирует на нажатия, меняет текст, считает, рисует. На нём написана и эта игра."),
      _t("Переменные: <code>let coins = 10;</code>. Функция: <code>function add(a, b) { return a + b; }</code>."),
      _t("В <b>Код-саде</b> на этом ноутбуке ты пишешь на JavaScript функцию <code>tick</code>, которая каждый день решает, что делать с грядкой.")]],
    ['python', 'Python', _t("python питон пайтон print range отступы"), [
      _t("<b>Python</b> — простой и популярный язык. Его учат первым, на нём пишут бэкенд, анализ данных и нейросети."),
      _t("Блоки кода выделяются отступами: всё, что сдвинуто под <code>if</code> или <code>for</code>, относится к нему."),
      _t("<code>for i in range(3): print(i)</code> выведет 0, 1 и 2.")]],
    ['var', _t("Переменная"), _t("переменная переменные значение коробка присваивание let const"), [
      _t("<b>Переменная</b> — именованная «коробка» для значения. <code>coins = 10</code> кладёт в коробку coins число 10."),
      _t("Значение можно менять: <code>coins = coins + 5</code> — теперь там 15.")]],
    ['if', _t("Условия: if и else"), _t("условие условия if else если иначе ветвление"), [
      _t("<b>Условие</b> выбирает, какую ветку кода выполнить. <code>if</code> — если выражение истинно, <code>else</code> — иначе."),
      '<code>if (energy &lt; 20) sleep(); else work();</code>']],
    ['loop', _t("Циклы: for и while"), _t("цикл циклы for while повтор повторять итерация"), [
      _t("<b>Цикл</b> повторяет действие много раз. <code>for</code> — заданное число раз, <code>while</code> — пока условие истинно."),
      _t("Осторожно с бесконечным циклом: если условие никогда не станет ложным, программа зависнет.")]],
    ['fn', _t("Функция"), _t("функция функции function return аргумент параметр вызов"), [
      _t("<b>Функция</b> — именованный кусок кода, который можно вызывать много раз. Она принимает аргументы и возвращает результат через <code>return</code>."),
      _t("Хорошая функция делает одну вещь и называется глаголом: <code>water()</code>, <code>countCoins()</code>.")]],
    ['arr', _t("Массивы и объекты"), _t("массив массивы список объект объекты json ключ индекс"), [
      _t("<b>Массив</b> — упорядоченный список: <code>[3, 1, 2]</code>. Элементы нумеруются с нуля: <code>a[0]</code> — первый."),
      _t("<b>Объект</b> хранит пары «ключ — значение»: <code>{ name: \"Байт\", type: \"кот\" }</code>. Так же устроен формат <b>JSON</b>.")]],
    ['algo', _t("Алгоритмы и сортировка"), _t("алгоритм алгоритмы сортировка пузырьковая бинарный поиск сложность"), [
      _t("<b>Алгоритм</b> — точная последовательность шагов, которая из входных данных получает результат."),
      _t("<b>Пузырьковая сортировка</b> сравнивает соседей и меняет их местами, если левый больше. <b>Бинарный поиск</b> делит отсортированный список пополам и находит элемент среди 1000 примерно за 10 шагов."),
      _t("Попрактиковаться можно в библиотеке у Айдара: там нужно отсортировать книги.")]],
    ['git', _t("Git — контроль версий"), _t("git гит коммит commit ветка branch merge push github"), [
      _t("<b>Git</b> запоминает историю изменений кода. Каждый снимок — это <b>коммит</b> с сообщением, что поменялось."),
      _t("<b>Ветка</b> — отдельная линия работы: можно пробовать новое, не ломая основной код, а потом слить ветки (<code>merge</code>)."),
      _t("Команды: <code>git add</code>, <code>git commit -m \"…\"</code>, <code>git push</code>.")]],
    ['http', _t("HTTP и коды ответа"), _t("http https запрос ответ сервер 200 404 500 api код ответа"), [
      _t("Браузер отправляет серверу <b>запрос</b>, сервер присылает <b>ответ</b> с кодом."),
      _t("<b>200</b> — всё хорошо, <b>404</b> — страница не найдена, <b>500</b> — ошибка на сервере. Сервер в шахте после починки отвечает 200 OK.")]],
    ['api', 'API', _t("api апи интерфейс запрос эндпоинт rest json бэкенд"), [
      _t("<b>API</b> — договорённость, как одна программа просит что-то у другой. Например, приложение погоды спрашивает у сервера: «Какая погода в Алматы?» и получает ответ в JSON.")]],
    ['sql', _t("SQL и базы данных"), _t("sql база данных бд таблица select запрос postgres"), [
      _t("<b>База данных</b> хранит информацию в таблицах. Язык <b>SQL</b> достаёт из них нужное:"),
      _t("<code>SELECT name FROM players WHERE coins &gt; 100;</code> — имена игроков, у которых больше 100 монет.")]],
    ['docker', 'Docker', _t("docker докер контейнер devops деплой сервер"), [
      _t("<b>Docker</b> упаковывает программу вместе со всем, что ей нужно, в <b>контейнер</b>. Контейнер одинаково запускается на ноутбуке и на сервере — больше никаких «а у меня работает»."),
      _t("Про DevOps в городе расскажет DevOps-инженер Руслан.")]],
    ['front', _t("Фронтенд и бэкенд"), _t("фронтенд бэкенд frontend backend fullstack разработчик профессия"), [
      _t("<b>Фронтенд</b> — всё, что видит пользователь: страницы, кнопки, анимации (HTML, CSS, JavaScript)."),
      _t("<b>Бэкенд</b> — то, что работает на сервере: хранит данные, проверяет пароли, отвечает на запросы (Python, Java, Go, Node.js)."),
      _t("<b>Fullstack</b>-разработчик умеет и то, и другое.")]],
    ['bug', _t("Баги и отладка"), _t("баг баги ошибка отладка debug тест тестирование qa"), [
      _t("<b>Баг</b> — ошибка в программе. Искать её помогают <code>console.log</code>, отладчик и <b>тесты</b> — маленькие программы, которые проверяют, что код работает правильно."),
      _t("Охотиться на баги можно в QA-лаборатории.")]],
    ['capedu', 'CapEdu', _t("capedu капеду школа курс обучение программирование"), [
      _t("<b>CapEdu</b> — школа, где учат программированию. Эта долина — её игровой кампус: менторы ведут курс «Путь разработчика» из 12 модулей, а в мини-играх можно потренироваться."),
      _t("Сайт школы — capedu.kz.")]],
    // о самой долине
    ['sleep', _t("Как лечь спать"), _t("сон спать кровать ночь энергия устал отдых"), [
      _t("Лечь спать можно в своей кровати с 21:00. В 22:00 и в полночь придёт напоминание."),
      _t("Ляжешь до полуночи — утром 100 энергии, после полуночи — 80. Если не дойти до кровати к 2:00, уснёшь прямо на улице и проснёшься дома с 50 энергии.")]],
    ['weatherhelp', _t("Как устроена погода"), _t("погода дождь гроза радуга зонт зонтик лужи прогноз"), [
      _t("Погода меняется каждый день и зависит от сезона: летом почти всегда ясно, весной и осенью чаще дожди. Дождь идёт не весь день, а в своё время — утром, днём, вечером или ночью."),
      _t("В дождь грядки поливаются сами, а с зонтиком в руке можно гулять не промокнув. После грозы бывает радуга.")]],
    ['mine', _t("Шахта"), _t("шахта руда кирка уголь медь железо золото алмаз ярус шахтёр"), [
      _t("В шахте пять ярусов. Чем глубже, тем ценнее руда: уголь, медь, железо, серебро, золото и алмазы. Руду меняют на монеты в обменнике у входа."),
      _t("Новую кирку можно выковать из руды — она бьёт быстрее и пробивает твёрдые породы. На первом ярусе днём работает шахтёр Бауыржан.")]],
    ['market', _t("Рынок и ярмарка"), _t("рынок ярмарка магазин купить продать прилавок продавец часы работы"), [
      _t("Прилавки в городе и на ярмарке работают с 8:00 до 20:00, в Ночь кода — до 22:00. Вечером продавцы уходят домой.")]],
    ['codegarden', _t("Код-сад"), _t("код-сад кодсад грядки полив программа tick"), [
      _t("Код-сад — игра на этом ноутбуке: ты пишешь функцию <code>tick</code> на JavaScript, и она каждый день решает, что делать с каждой грядкой — сажать, поливать или собирать урожай."),
      `<a data-app="code">${_t("Открыть Код-сад →")}</a>`]],
  ].map(([id, t, kw, body]) => ({ id, t, kw, url: (id === 'capedu' ? 'capedu.kz' : 'wiki.dolina.kz/' + id), body: () => body.map(p => '<p>' + p + '</p>').join('') }));

  /* ---------- живые страницы: из состояния игры ---------- */
  function livePages() {
    const s = CV.state, out = [];
    const se = CV.season(), hol = CV.holiday && CV.holiday();
    out.push({ id: 'pogoda', t: _t("Погода в долине на сегодня"), kw: _t("погода прогноз дождь гроза солнце ясно сегодня завтра температура"), url: 'pogoda.dolina.kz', live: true, body: () => {
      const L = CV.life, w = L.weather(), f = L.forecast();
      const now = L.storm() ? _t("гроза ⛈") : L.rain() ? _t("идёт дождь 🌧") : L.rainbow() ? _t("радуга над прудом 🌈") : _t("ясно ☀");
      return `<div class="nd-card"><div class="nd-big">${now}</div><p>${_t("{0}, день {1}, сейчас {2}", esc(se.n), s.day, hm(s.minutes))}</p>
        <p>${f ? _t("Прогноз: <b>{0}</b>.", esc(f)) : (w === 'rainbow' ? _t("Утром была радуга, дальше весь день ясно.") : _t("Весь день без осадков."))}</p></div>`;
    } });
    out.push({ id: 'time', t: _t("Который час"), kw: _t("время час часы который дата день сезон сегодня"), url: 'time.dolina.kz', live: true, body: () =>
      `<div class="nd-card"><div class="nd-big">${hm(s.minutes)}</div><p>${CV.seasonLeft() === null ? _t("День {0}, {1}. Сезон закрепил админ.", s.day, esc(se.n)) : _t("День {0}, {1}. До конца сезона: {2} дн.", s.day, esc(se.n), CV.seasonLeft())}</p></div>` });
    out.push({ id: 'news', t: _t("Новости долины"), kw: _t("новости праздник событие сегодня афиша наурыз фестиваль ночь кода новый год"), url: 'news.dolina.kz', live: true, body: () => {
      const L = CV.life, f = L.forecast(), items = [];
      if (hol) items.push(hol.news); else items.push(_t("Праздников сегодня нет. Следующий — на 4-й день сезона."));
      items.push(f ? _t("Синоптики обещают: {0}.", esc(f)) : _t("Осадков сегодня не ждут."));
      items.push(_t("Рынок работает до {0}.", (hol && hol.late ? '22:00' : '20:00')));
      return '<ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>';
    } });
    for (const v of CV.village.list) out.push({ id: 'v-' + v.id, t: v.name + ' — ' + v.job, kw: _t("житель жители соседи {0} {1} {2}", v.name, v.job, v.work), url: 'dolina.kz/people/' + v.id, body: () =>
      `<p>${_t("<b>{0}</b> — {1} нашей долины.", esc(v.name), esc(v.job))}</p><p>${_t("Выходит из дома в {0}, работает до {1}, ложится спать около {2}. Ночью, когда {3} спит, свет в доме не горит.", hm(v.wake), hm(v.off), hm(v.bed), esc(v.name))}</p><p>${v.inside === 'home' ? _t("Сейчас дома.") : v.inside ? _t("Сейчас на работе.") : _t("Сейчас где-то в долине.")}</p>` });
    for (const id in CV.ITEMS) { const it = CV.ITEMS[id]; if (!it || !it.name) continue; out.push({ id: 'i-' + id, t: it.name, kw: _t("предмет {0}", it.name), url: 'wiki.dolina.kz/item/' + id, body: () => '<p>' + esc(it.desc || '') + '</p>' }); }
    if (CV.course) CV.course.LESSONS.forEach((l, i) => out.push({ id: 'c-' + l.id, t: _t("Урок {0}. {1}", (i + 1), l.title), kw: _t("урок курс модуль {0} {1}", l.title, l.short), url: 'capedu.kz/course/' + (i + 1), body: () =>
      `<p>${_t("Ведёт: <b>{0}</b> ({1}).", esc(l.short), esc(l.where))}</p>${l.theory.map(p => '<p>' + p + '</p>').join('')}${(l.code ? '<pre class="nd-code">' + esc(l.code) + '</pre>' : '')}` }));
    return out;
  }

  /* ---------- поиск ---------- */
  const norm = q => q.toLowerCase().replace(/ё/g, '\u0435').replace(/[^\p{L}0-9+\-#. ]+/gu, ' ').trim(); // любые буквы: русские, казахские, латинские
  const stem = w => w.length > 5 ? w.slice(0, w.length > 7 ? 6 : 5) : w; // грубая «морфология»: дожди → дожд, погоду → погод
  function search(q) {
    const words = norm(q).split(/\s+/).filter(w => w.length > 1).map(stem);
    if (!words.length) return [];
    const all = WIKI.concat(livePages());
    const res = [];
    for (const p of all) {
      const T = norm(p.t), K = norm(p.kw), B = norm(strip(p.body()));
      let sc = 0, hit = 0;
      for (const w of words) {
        const t = T.includes(w) ? 6 : 0, k = K.includes(w) ? 3 : 0, b = B.includes(w) ? 1 : 0;
        if (t || k || b) hit++;
        sc += t + k + b;
      }
      if (hit) res.push({ p, sc: sc * hit / words.length + (p.live ? 2 : 0) + (T === norm(q) ? 20 : 0) });
    }
    return res.sort((a, b) => b.sc - a.sc).map(r => r.p);
  }
  // калькулятор: «2+2*2», «15% от 300» не умеем — только арифметика
  function calc(q) {
    const e = q.replace(/,/g, '.').replace(/[x×]/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
    if (!/^[0-9.+\-*/()]+$/.test(e) || !/[+\-*/]/.test(e) || !/\d/.test(e)) return null;
    try { const r = Function('"use strict";return (' + e + ')')(); return Number.isFinite(r) ? Math.round(r * 1e8) / 1e8 : null; } catch (_) { return null; }
  }
  const snippet = p => { const t = strip(p.body()).replace(/\s+/g, ' ').trim(); return t.length > 150 ? t.slice(0, 150) + '…' : t; };

  /* ---------- окно ноутбука ---------- */
  function open() {
    const s = CV.state;
    s.web = s.web || { n: 0 };
    const m = ui.open('laptop', `
      <div class="lp-frame">
        <div class="lp-bar">
          <span class="lp-dots"><i></i><i></i><i></i></span>
          <button class="lp-nav" data-back title="${_t("Назад")}">‹</button>
          <button class="lp-nav" data-home title="${_t("Домой")}">⌂</button>
          <div class="lp-url"></div>
          <button class="lp-nav lp-x" data-x title="${_t("Закрыть ноутбук")}">✕</button>
        </div>
        <div class="lp-marks">
          <a data-go="home">${LOGO.replace('nd-logo', 'nd-logo sm')}</a><a data-go="pogoda">${_t("Погода")}</a><a data-go="news">${_t("Новости")}</a><a data-q="${_t("урок")}">${_t("Курс CapEdu")}</a><a data-app="code">${_t("🌱 Код-сад")}</a>
        </div>
        <div class="lp-page"></div>
      </div>`, { onKey: e => {
        if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Escape') { ui.close(m); return true; } return e.key !== 'Enter' ? true : false; }
        return false;
      } });
    const $ = q => m.el.querySelector(q);
    const page = $('.lp-page'), url = $('.lp-url');
    const hist = [];
    const show = (st, push) => { if (push !== false && cur) hist.push(cur); cur = st; render(); };
    let cur = null;

    function searchBox(q, big) {
      return `<form class="nd-form ${big ? 'big' : ''}"><input class="nd-in" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="${_t("Найдётся всё… что есть в долине")}" value="${esc(q || '')}"><button class="nd-btn" type="submit" aria-label="${_t("Искать")}">🔍</button></form>`;
    }
    function render() {
      page.scrollTop = 0;
      if (cur.k === 'home') {
        url.textContent = 'naidi.kz';
        const tips = [_t("погода"), 'git', _t("как лечь спать"), _t("шахта"), _t("цикл for"), '2+2*2'];
        page.innerHTML = `<div class="nd-home">${LOGO.replace('nd-logo', 'nd-logo big')}${searchBox('', true)}
          <div class="nd-btns"><button class="btn px" data-search>${_t("Найти")}</button><button class="btn px" data-lucky>${_t("Мне повезёт")}</button></div>
          <p class="nd-tips">${_t("Часто ищут: {0}", tips.map(t => `<a data-q="${esc(t)}">${esc(t)}</a>`).join(' · '))}</p></div>`;
      } else if (cur.k === 'q') {
        url.textContent = 'naidi.kz/search?q=' + cur.q;
        const r = search(cur.q), c = calc(cur.q);
        page.innerHTML = `<div class="nd-top">${LOGO}${searchBox(cur.q)}</div><div class="nd-res">` +
          `<p class="nd-meta">${c != null ? '' : _t("Результатов: {0}", r.length)}</p>` +
          (c != null ? `<div class="nd-card"><small>${esc(cur.q)} =</small><div class="nd-big">${c}</div></div>` : '') +
          (r.length ? r.slice(0, 12).map(p => `<div class="nd-item"><small>${esc(p.url)}</small><a data-p="${p.id}">${esc(p.t)}</a><p>${esc(snippet(p))}</p></div>`).join('')
            : c != null ? '' : `<div class="nd-none"><p>${_t("По запросу <b>{0}</b> ничего не найдено.", esc(cur.q))}</p><p>${_t("Интернет в долине маленький: попробуй «погода», «git», «javascript», имя соседа или название урока.")}</p></div>`) + '</div>';
      } else if (cur.k === 'p') {
        const p = WIKI.concat(livePages()).find(x => x.id === cur.id);
        url.textContent = p ? p.url : 'naidi.kz/404';
        page.innerHTML = p ? `<article class="nd-art"><h2>${esc(p.t)}</h2>${p.body()}</article>` : `<div class="nd-none"><h2>404</h2><p>${_t("Страница не найдена.")}</p></div>`;
      }
      const f = page.querySelector('.nd-form');
      if (f) {
        const inp = f.querySelector('input');
        f.onsubmit = e => { e.preventDefault(); go(inp.value); };
        if (cur.k === 'home' && !matchMedia('(pointer: coarse)').matches) setTimeout(() => inp.focus(), 30);
        const sb = page.querySelector('[data-search]'); if (sb) sb.onclick = () => go(inp.value);
        const lk = page.querySelector('[data-lucky]'); if (lk) lk.onclick = () => { const r = search(inp.value || _t("долина")); CV.sfx('click'); if (r.length) show({ k: 'p', id: r[0].id }); else go(inp.value); };
      }
    }
    function go(q) {
      q = String(q || '').trim(); if (!q) return;
      CV.sfx('click');
      if (!s.web.n++) ui.toast(_t("Первый запрос в «Найди»! Интернет в долине маленький, но полезный"), '#4285f4');
      show({ k: 'q', q });
    }
    m.el.addEventListener('click', e => {
      const a = e.target.closest('[data-p],[data-q],[data-go],[data-app],[data-back],[data-home],[data-x]');
      if (!a) return;
      e.preventDefault();
      if (a.dataset.p) { CV.sfx('click'); show({ k: 'p', id: a.dataset.p }); }
      else if (a.dataset.q) go(a.dataset.q);
      else if (a.dataset.go) { CV.sfx('click'); show(a.dataset.go === 'home' ? { k: 'home' } : { k: 'p', id: a.dataset.go }); }
      else if (a.dataset.app === 'code') { ui.close(m); CV.codeGarden.open(); }
      else if ('back' in a.dataset) { if (hist.length) { CV.sfx('click'); cur = hist.pop(); render(); } }
      else if ('home' in a.dataset) { CV.sfx('click'); show({ k: 'home' }); }
      else if ('x' in a.dataset) ui.close(m);
    });
    show({ k: 'home' }, false);
    CV.sfx('click');
    return m;
  }

  CV.browser = { open, search, calc };
})();
