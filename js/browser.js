/* CapEdu Valley — браузер на ноутбуке дома и поисковик «Найди».
   Интернета в игре нет, поэтому поиск идёт по «местному интернету»: справочник по программированию,
   страницы о жителях, предметах, уроках курса, живой прогноз погоды и калькулятор. */
(function () {
  const CV = window.CV, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const strip = h => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const hm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const LOGO = '<span class="nd-logo px"><b style="color:#4285f4">Н</b><b style="color:#ea4335">а</b><b style="color:#fbbc05">й</b><b style="color:#4285f4">д</b><b style="color:#34a853">и</b></span>';

  /* ---------- справочник: статьи о программировании и о долине ---------- */
  const WIKI = [
    ['html', 'HTML — язык разметки', 'html разметка тег теги страница сайт вёрстка', [
      '<b>HTML</b> описывает, <i>что</i> есть на странице: заголовки, абзацы, картинки, кнопки, ссылки. Каждый элемент — это тег в угловых скобках.',
      'Пример: <code>&lt;h1&gt;Привет!&lt;/h1&gt;</code> — заголовок, <code>&lt;a href="…"&gt;</code> — ссылка, <code>&lt;img src="…"&gt;</code> — картинка.',
      'HTML отвечает за смысл и структуру, CSS — за внешний вид, JavaScript — за поведение.']],
    ['css', 'CSS — стили страницы', 'css стиль стили цвет шрифт flex grid вёрстка дизайн', [
      '<b>CSS</b> говорит браузеру, <i>как</i> выглядит страница: цвета, шрифты, отступы, расположение блоков.',
      'Правило состоит из селектора и свойств: <code>h1 { color: orange; font-size: 32px; }</code>.',
      '<b>Flexbox</b> выстраивает блоки в строку или столбец, <b>Grid</b> — в сетку. Их можно потренировать в мини-игре «Вёрстка по макету» у Кайрата.']],
    ['js', 'JavaScript', 'javascript js джаваскрипт скрипт функция браузер код-сад', [
      '<b>JavaScript</b> — язык, который оживляет страницы: реагирует на нажатия, меняет текст, считает, рисует. На нём написана и эта игра.',
      'Переменные: <code>let coins = 10;</code>. Функция: <code>function add(a, b) { return a + b; }</code>.',
      'В <b>Код-саде</b> на этом ноутбуке ты пишешь на JavaScript функцию <code>tick</code>, которая каждый день решает, что делать с грядкой.']],
    ['python', 'Python', 'python питон пайтон print range отступы', [
      '<b>Python</b> — простой и популярный язык. Его учат первым, на нём пишут бэкенд, анализ данных и нейросети.',
      'Блоки кода выделяются отступами: всё, что сдвинуто под <code>if</code> или <code>for</code>, относится к нему.',
      '<code>for i in range(3): print(i)</code> выведет 0, 1 и 2.']],
    ['var', 'Переменная', 'переменная переменные значение коробка присваивание let const', [
      '<b>Переменная</b> — именованная «коробка» для значения. <code>coins = 10</code> кладёт в коробку coins число 10.',
      'Значение можно менять: <code>coins = coins + 5</code> — теперь там 15.']],
    ['if', 'Условия: if и else', 'условие условия if else если иначе ветвление', [
      '<b>Условие</b> выбирает, какую ветку кода выполнить. <code>if</code> — если выражение истинно, <code>else</code> — иначе.',
      '<code>if (energy &lt; 20) sleep(); else work();</code>']],
    ['loop', 'Циклы: for и while', 'цикл циклы for while повтор повторять итерация', [
      '<b>Цикл</b> повторяет действие много раз. <code>for</code> — заданное число раз, <code>while</code> — пока условие истинно.',
      'Осторожно с бесконечным циклом: если условие никогда не станет ложным, программа зависнет.']],
    ['fn', 'Функция', 'функция функции function return аргумент параметр вызов', [
      '<b>Функция</b> — именованный кусок кода, который можно вызывать много раз. Она принимает аргументы и возвращает результат через <code>return</code>.',
      'Хорошая функция делает одну вещь и называется глаголом: <code>water()</code>, <code>countCoins()</code>.']],
    ['arr', 'Массивы и объекты', 'массив массивы список объект объекты json ключ индекс', [
      '<b>Массив</b> — упорядоченный список: <code>[3, 1, 2]</code>. Элементы нумеруются с нуля: <code>a[0]</code> — первый.',
      '<b>Объект</b> хранит пары «ключ — значение»: <code>{ name: "Байт", type: "кот" }</code>. Так же устроен формат <b>JSON</b>.']],
    ['algo', 'Алгоритмы и сортировка', 'алгоритм алгоритмы сортировка пузырьковая бинарный поиск сложность', [
      '<b>Алгоритм</b> — точная последовательность шагов, которая из входных данных получает результат.',
      '<b>Пузырьковая сортировка</b> сравнивает соседей и меняет их местами, если левый больше. <b>Бинарный поиск</b> делит отсортированный список пополам и находит элемент среди 1000 примерно за 10 шагов.',
      'Попрактиковаться можно в библиотеке у Айдара: там нужно отсортировать книги.']],
    ['git', 'Git — контроль версий', 'git гит коммит commit ветка branch merge push github', [
      '<b>Git</b> запоминает историю изменений кода. Каждый снимок — это <b>коммит</b> с сообщением, что поменялось.',
      '<b>Ветка</b> — отдельная линия работы: можно пробовать новое, не ломая основной код, а потом слить ветки (<code>merge</code>).',
      'Команды: <code>git add</code>, <code>git commit -m "…"</code>, <code>git push</code>.']],
    ['http', 'HTTP и коды ответа', 'http https запрос ответ сервер 200 404 500 api код ответа', [
      'Браузер отправляет серверу <b>запрос</b>, сервер присылает <b>ответ</b> с кодом.',
      '<b>200</b> — всё хорошо, <b>404</b> — страница не найдена, <b>500</b> — ошибка на сервере. Сервер в шахте после починки отвечает 200 OK.']],
    ['api', 'API', 'api апи интерфейс запрос эндпоинт rest json бэкенд', [
      '<b>API</b> — договорённость, как одна программа просит что-то у другой. Например, приложение погоды спрашивает у сервера: «Какая погода в Алматы?» и получает ответ в JSON.']],
    ['sql', 'SQL и базы данных', 'sql база данных бд таблица select запрос postgres', [
      '<b>База данных</b> хранит информацию в таблицах. Язык <b>SQL</b> достаёт из них нужное:',
      '<code>SELECT name FROM players WHERE coins &gt; 100;</code> — имена игроков, у которых больше 100 монет.']],
    ['docker', 'Docker', 'docker докер контейнер devops деплой сервер', [
      '<b>Docker</b> упаковывает программу вместе со всем, что ей нужно, в <b>контейнер</b>. Контейнер одинаково запускается на ноутбуке и на сервере — больше никаких «а у меня работает».',
      'Про DevOps в городе расскажет DevOps-инженер Руслан.']],
    ['front', 'Фронтенд и бэкенд', 'фронтенд бэкенд frontend backend fullstack разработчик профессия', [
      '<b>Фронтенд</b> — всё, что видит пользователь: страницы, кнопки, анимации (HTML, CSS, JavaScript).',
      '<b>Бэкенд</b> — то, что работает на сервере: хранит данные, проверяет пароли, отвечает на запросы (Python, Java, Go, Node.js).',
      '<b>Fullstack</b>-разработчик умеет и то, и другое.']],
    ['bug', 'Баги и отладка', 'баг баги ошибка отладка debug тест тестирование qa', [
      '<b>Баг</b> — ошибка в программе. Искать её помогают <code>console.log</code>, отладчик и <b>тесты</b> — маленькие программы, которые проверяют, что код работает правильно.',
      'Охотиться на баги можно в QA-лаборатории.']],
    ['capedu', 'CapEdu', 'capedu капеду школа курс обучение программирование', [
      '<b>CapEdu</b> — школа, где учат программированию. Эта долина — её игровой кампус: менторы ведут курс «Путь разработчика» из 12 модулей, а в мини-играх можно потренироваться.',
      'Сайт школы — capedu.kz.']],
    // о самой долине
    ['sleep', 'Как лечь спать', 'сон спать кровать ночь энергия устал отдых', [
      'Лечь спать можно в своей кровати с 21:00. В 22:00 и в полночь придёт напоминание.',
      'Ляжешь до полуночи — утром 100 энергии, после полуночи — 80. Если не дойти до кровати к 2:00, уснёшь прямо на улице и проснёшься дома с 50 энергии.']],
    ['weatherhelp', 'Как устроена погода', 'погода дождь гроза радуга зонт зонтик лужи прогноз', [
      'Погода меняется каждый день и зависит от сезона: летом почти всегда ясно, весной и осенью чаще дожди. Дождь идёт не весь день, а в своё время — утром, днём, вечером или ночью.',
      'В дождь грядки поливаются сами, а с зонтиком в руке можно гулять не промокнув. После грозы бывает радуга.']],
    ['mine', 'Шахта', 'шахта руда кирка уголь медь железо золото алмаз ярус шахтёр', [
      'В шахте пять ярусов. Чем глубже, тем ценнее руда: уголь, медь, железо, серебро, золото и алмазы. Руду меняют на монеты в обменнике у входа.',
      'Новую кирку можно выковать из руды — она бьёт быстрее и пробивает твёрдые породы. На первом ярусе днём работает шахтёр Бауыржан.']],
    ['market', 'Рынок и ярмарка', 'рынок ярмарка магазин купить продать прилавок продавец часы работы', [
      'Прилавки в городе и на ярмарке работают с 8:00 до 20:00, в Ночь кода — до 22:00. Вечером продавцы уходят домой.']],
    ['codegarden', 'Код-сад', 'код-сад кодсад грядки полив программа tick', [
      'Код-сад — игра на этом ноутбуке: ты пишешь функцию <code>tick</code> на JavaScript, и она каждый день решает, что делать с каждой грядкой — сажать, поливать или собирать урожай.',
      '<a data-app="code">Открыть Код-сад →</a>']],
  ].map(([id, t, kw, body]) => ({ id, t, kw, url: (id === 'capedu' ? 'capedu.kz' : 'wiki.dolina.kz/' + id), body: () => body.map(p => '<p>' + p + '</p>').join('') }));

  /* ---------- живые страницы: из состояния игры ---------- */
  function livePages() {
    const s = CV.state, out = [];
    const se = CV.season(), hol = CV.holiday && CV.holiday();
    out.push({ id: 'pogoda', t: 'Погода в долине на сегодня', kw: 'погода прогноз дождь гроза солнце ясно сегодня завтра температура', url: 'pogoda.dolina.kz', live: true, body: () => {
      const L = CV.life, w = L.weather(), f = L.forecast();
      const now = L.storm() ? 'гроза ⛈' : L.rain() ? 'идёт дождь 🌧' : L.rainbow() ? 'радуга над прудом 🌈' : 'ясно ☀';
      return `<div class="nd-card"><div class="nd-big">${now}</div><p>${esc(se.n)}, день ${s.day}, сейчас ${hm(s.minutes)}</p>
        <p>${f ? 'Прогноз: <b>' + esc(f) + '</b>.' : (w === 'rainbow' ? 'Утром была радуга, дальше весь день ясно.' : 'Весь день без осадков.')}</p></div>`;
    } });
    out.push({ id: 'time', t: 'Который час', kw: 'время час часы который дата день сезон сегодня', url: 'time.dolina.kz', live: true, body: () =>
      `<div class="nd-card"><div class="nd-big">${hm(s.minutes)}</div><p>День ${s.day}, ${esc(se.n)}. До конца сезона: ${CV.seasonLeft()} дн.</p></div>` });
    out.push({ id: 'news', t: 'Новости долины', kw: 'новости праздник событие сегодня афиша наурыз фестиваль ночь кода новый год', url: 'news.dolina.kz', live: true, body: () => {
      const L = CV.life, f = L.forecast(), items = [];
      if (hol) items.push(hol.news); else items.push('Праздников сегодня нет. Следующий — на 4-й день сезона.');
      items.push(f ? 'Синоптики обещают: ' + esc(f) + '.' : 'Осадков сегодня не ждут.');
      items.push('Рынок работает до ' + (hol && hol.late ? '22:00' : '20:00') + '.');
      return '<ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>';
    } });
    for (const v of CV.village.list) out.push({ id: 'v-' + v.id, t: v.name + ' — ' + v.job, kw: 'житель жители соседи ' + v.name + ' ' + v.job + ' ' + v.work, url: 'dolina.kz/people/' + v.id, body: () =>
      `<p><b>${esc(v.name)}</b> — ${esc(v.job)} нашей долины.</p><p>Выходит из дома в ${hm(v.wake)}, работает до ${hm(v.off)}, ложится спать около ${hm(v.bed)}. Ночью, когда ${esc(v.name)} спит, свет в доме не горит.</p>` +
      `<p>${v.inside === 'home' ? 'Сейчас дома.' : v.inside ? 'Сейчас на работе.' : 'Сейчас где-то в долине.'}</p>` });
    for (const id in CV.ITEMS) { const it = CV.ITEMS[id]; if (!it || !it.name) continue; out.push({ id: 'i-' + id, t: it.name, kw: 'предмет ' + it.name, url: 'wiki.dolina.kz/item/' + id, body: () => '<p>' + esc(it.desc || '') + '</p>' }); }
    if (CV.course) CV.course.LESSONS.forEach((l, i) => out.push({ id: 'c-' + l.id, t: 'Урок ' + (i + 1) + '. ' + l.title, kw: 'урок курс модуль ' + l.title + ' ' + l.short, url: 'capedu.kz/course/' + (i + 1), body: () =>
      `<p>Ведёт: <b>${esc(l.short)}</b> (${esc(l.where)}).</p>` + l.theory.map(p => '<p>' + p + '</p>').join('') + (l.code ? '<pre class="nd-code">' + esc(l.code) + '</pre>' : '') }));
    return out;
  }

  /* ---------- поиск ---------- */
  const norm = q => q.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9+\-#. ]+/g, ' ').trim();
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
          <button class="lp-nav" data-back title="Назад">‹</button>
          <button class="lp-nav" data-home title="Домой">⌂</button>
          <div class="lp-url"></div>
          <button class="lp-nav lp-x" data-x title="Закрыть ноутбук">✕</button>
        </div>
        <div class="lp-marks">
          <a data-go="home">${LOGO.replace('nd-logo', 'nd-logo sm')}</a><a data-go="pogoda">Погода</a><a data-go="news">Новости</a><a data-q="урок">Курс CapEdu</a><a data-app="code">🌱 Код-сад</a>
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
      return `<form class="nd-form ${big ? 'big' : ''}"><input class="nd-in" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Найдётся всё… что есть в долине" value="${esc(q || '')}">` +
        `<button class="nd-btn" type="submit" aria-label="Искать">🔍</button></form>`;
    }
    function render() {
      page.scrollTop = 0;
      if (cur.k === 'home') {
        url.textContent = 'naidi.kz';
        const tips = ['погода', 'git', 'как лечь спать', 'шахта', 'цикл for', '2+2*2'];
        page.innerHTML = `<div class="nd-home">${LOGO.replace('nd-logo', 'nd-logo big')}${searchBox('', true)}
          <div class="nd-btns"><button class="btn px" data-search>Найти</button><button class="btn px" data-lucky>Мне повезёт</button></div>
          <p class="nd-tips">Часто ищут: ${tips.map(t => `<a data-q="${esc(t)}">${esc(t)}</a>`).join(' · ')}</p></div>`;
      } else if (cur.k === 'q') {
        url.textContent = 'naidi.kz/search?q=' + cur.q;
        const r = search(cur.q), c = calc(cur.q);
        page.innerHTML = `<div class="nd-top">${LOGO}${searchBox(cur.q)}</div><div class="nd-res">` +
          `<p class="nd-meta">${c != null ? '' : 'Результатов: ' + r.length}</p>` +
          (c != null ? `<div class="nd-card"><small>${esc(cur.q)} =</small><div class="nd-big">${c}</div></div>` : '') +
          (r.length ? r.slice(0, 12).map(p => `<div class="nd-item"><small>${esc(p.url)}</small><a data-p="${p.id}">${esc(p.t)}</a><p>${esc(snippet(p))}</p></div>`).join('')
            : c != null ? '' : `<div class="nd-none"><p>По запросу <b>${esc(cur.q)}</b> ничего не найдено.</p><p>Интернет в долине маленький: попробуй «погода», «git», «javascript», имя соседа или название урока.</p></div>`) + '</div>';
      } else if (cur.k === 'p') {
        const p = WIKI.concat(livePages()).find(x => x.id === cur.id);
        url.textContent = p ? p.url : 'naidi.kz/404';
        page.innerHTML = p ? `<article class="nd-art"><h2>${esc(p.t)}</h2>${p.body()}</article>` : '<div class="nd-none"><h2>404</h2><p>Страница не найдена.</p></div>';
      }
      const f = page.querySelector('.nd-form');
      if (f) {
        const inp = f.querySelector('input');
        f.onsubmit = e => { e.preventDefault(); go(inp.value); };
        if (cur.k === 'home' && !matchMedia('(pointer: coarse)').matches) setTimeout(() => inp.focus(), 30);
        const sb = page.querySelector('[data-search]'); if (sb) sb.onclick = () => go(inp.value);
        const lk = page.querySelector('[data-lucky]'); if (lk) lk.onclick = () => { const r = search(inp.value || 'долина'); CV.sfx('click'); if (r.length) show({ k: 'p', id: r[0].id }); else go(inp.value); };
      }
    }
    function go(q) {
      q = String(q || '').trim(); if (!q) return;
      CV.sfx('click');
      if (!s.web.n++) ui.toast('Первый запрос в «Найди»! Интернет в долине маленький, но полезный', '#4285f4');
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
