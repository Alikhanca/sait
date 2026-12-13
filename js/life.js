/* CapEdu Valley — жизнь долины: доска объявлений, ночной дежурный, погода по настроению,
   фотоальбом и гости недели в городе. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui, $ = ui.$, esc = CV.esc;
  const PHOTOS = 'capedu-valley-photos-v1', MAX_PHOTOS = 12;

  /* ---------- дневная активность: считаем награды за день ---------- */
  const reward = CV.reward;
  CV.reward = function (o) {
    const s = CV.state;
    if (s && o && (o.stars || o.coins)) s.today = (s.today || 0) + 1;
    return reward(o);
  };

  /* =====================================================================
     Погода по настроению. Решается утром по тому, как прошёл вчерашний день:
     забросил сад на пару дней — долина грустит и идёт дождь (он сам поливает грядки);
     много сделал — солнце и радуга. Иногда дождь просто так.
     ===================================================================== */
  // Погода дня решается от номера дня, поэтому у одного дня всегда одна и та же погода.
  // Лето в основном ясное: дождь или гроза примерно раз в неделю и никогда два дня подряд.
  // Весной и осенью дождь чаще, но не больше двух дней подряд. Гроза бывает летом и в конце весны.
  const WET = { spring: 0.3, summer: 0.16, autumn: 0.35 };
  const rnd = (d, k) => { const x = (Math.sin(d * 12.9898 + k * 78.233) * 43758.5453) % 1; return x < 0 ? x + 1 : x; };
  const rawWet = (d, extra) => { const se = CV.season(d).id, b = WET[se] || 0; return b > 0 && rnd(d, 1) < b + (extra || 0); };
  function rollWeather(d, neglect) {
    const se = CV.season(d).id;
    const extra = neglect ? (se === 'summer' ? 0.1 : 0.25) : 0; // заброшенный сад — дождь вероятнее, но не каждый день
    if (!rawWet(d, extra)) return 'clear';
    const p1 = d > 1 && rawWet(d - 1), p2 = d > 2 && rawWet(d - 2);
    if (p1 && (se === 'summer' || p2)) return 'clear';           // летом не два дня подряд, в остальное время не три
    const late = (d - 1) % 7 >= 4;                                // последние дни весны — уже почти лето
    const stormShare = se === 'summer' ? 0.45 : se === 'spring' && late ? 0.3 : 0;
    return rnd(d, 2) < stormShare ? 'storm' : 'rain';
  }
  function morning() {
    const s = CV.state;
    const busy = s.today || 0, neglect = s.day - (s.lastGarden || s.day) >= 3;
    s.today = 0;
    let w = busy >= 6 ? 'rainbow' : rollWeather(s.day, neglect);
    s.weather = { day: s.day, w, v: 2, why: w !== 'clear' && w !== 'rainbow' && neglect ? 'sad' : w === 'rainbow' ? 'happy' : '' };
    if (w === 'rain' || w === 'storm') {
      let n = 0;
      s.plots.forEach(p => { if (p.s >= 0 && p.s < 4) { p.wet = true; n++; } });
      const what = w === 'storm' ? 'Сегодня гроза: гремит и сверкает. ' : neglect ? 'Долина заскучала без тебя — с утра дождь. ' : 'Сегодня дождь. ';
      setTimeout(() => ui.toast(what + (n ? 'Грядки политы сами: ' + n + ' шт.' : 'Грядкам будет хорошо'), P.water), 3200);
    } else if (w === 'rainbow') {
      setTimeout(() => { ui.toast('Вчера ты здорово поработал — над долиной радуга! +20 очков', P.yellowD); CV.reward({ stars: 20 }); s.today = 0; }, 3200);
    }
  }
  const weatherNow = () => {
    const s = CV.state;
    if (!s || !s.weather || s.weather.day !== s.day) return 'clear';
    // погода из старых сохранений (по прежним правилам дождь шёл почти каждый день) пересчитывается по новым
    if (!s.weather.v) s.weather = { day: s.day, w: s.weather.w === 'rainbow' ? 'rainbow' : rollWeather(s.day, false), v: 2, why: '' };
    return s.weather.w;
  };
  const rain = () => { const w = weatherNow(); return w === 'rain' || w === 'storm'; };
  const storm = () => weatherNow() === 'storm';
  const rainbow = () => weatherNow() === 'rainbow' && CV.state.minutes < 13 * 60;

  // рисование: дождь поверх мира и радуга на утреннем небе
  // гроза: каждые 6–16 секунд вспышка молнии (иногда с видимым разрядом), через 0.5–2.5 с — гром
  const flash = { next: 0, t: -9, x: 0, seed: 0 };
  function drawRain(lx, VW, VH, time, cam) {
    const st = storm();
    lx.fillStyle = st ? 'rgba(25,35,60,.32)' : 'rgba(40,60,90,.18)'; lx.fillRect(0, 0, VW, VH);
    lx.fillStyle = 'rgba(200,225,255,.55)';
    const md = (a, n) => ((a % n) + n) % n, N = st ? 190 : 110, wind = st ? 110 : 40;
    for (let i = 0; i < N; i++) {
      const h1 = md(i * 0.6180339 * 7.31, 1), h2 = md(i * 0.4142135 * 5.17, 1);
      const x = md(h2 * (VW + 60) - time * wind - cam.x * 0.9, VW + 60) - 30;
      const y = md(h1 * (VH + 20) + time * (st ? 300 : 220) - cam.y * 0.9, VH + 20) - 10;
      if (st) { lx.fillRect(Math.round(x), Math.round(y), 1, 3); lx.fillRect(Math.round(x) - 1, Math.round(y) + 3, 1, 3); }
      else lx.fillRect(Math.round(x), Math.round(y), 1, 4);
      if (i % 9 === 0) { lx.fillRect(Math.round(x) - 1, Math.round(y) + 5, 1, 1); lx.fillRect(Math.round(x) + 1, Math.round(y) + 5, 1, 1); }
    }
    if (!st) return;
    if (time > flash.next || time < flash.t) {
      flash.t = time; flash.next = time + 6 + Math.random() * 10;
      flash.x = 30 + Math.random() * (VW - 60); flash.seed = Math.random() * 1000; flash.bolt = Math.random() < 0.6;
      lightning.n++; lightning.at = performance.now();
    }
    const dt = time - flash.t;
    if (dt < 0.6) {
      // двойная вспышка: яркая, пауза, слабее
      const a = dt < 0.08 ? 0.55 : dt < 0.16 ? 0.1 : dt < 0.26 ? 0.35 : Math.max(0, 0.35 * (1 - (dt - 0.26) / 0.34));
      lx.fillStyle = `rgba(235,240,255,${a.toFixed(3)})`; lx.fillRect(0, 0, VW, VH);
      if (flash.bolt && dt < 0.3) { // зигзаг разряда от верха экрана
        let x = flash.x, y = 0, k = 0;
        const end = VH * (0.35 + md(flash.seed, 1) * 0.25);
        lx.fillStyle = dt < 0.08 || dt > 0.16 ? '#ffffff' : '#c8d4ff';
        while (y < end) {
          const r = md(Math.sin(flash.seed + k * 12.3) * 9999, 1), len = 5 + Math.floor(r * 7), dx = r < 0.5 ? -1 : 1;
          for (let i = 0; i < len && y < end; i++) { lx.fillRect(Math.round(x), Math.round(y), 2, 2); y += 2; x += dx * (i % 2); }
          if (k % 3 === 1) { let bx = x, by = y; for (let i = 0; i < 6; i++) { lx.fillRect(Math.round(bx), Math.round(by), 1, 1); bx -= dx; by += 2; } } // веточка
          k++;
        }
      }
    }
  }
  const lightning = { n: 0, at: 0 }; // для грома в ambient.js
  function drawRainbow(lx, VW, VH, cam) {
    const cols = ['#ff5a5a', '#ff9a3a', '#ffd84a', '#6ad06a', '#5ac8ff', '#8b66d4'];
    // радуга стоит на месте — аркой над прудом у площади (центр пруда — тайл 20; 27.5)
    const T = CV.T, cx = Math.round(20 * T - cam.x), cy = Math.round(28.6 * T - cam.y), R = 4.6 * T;
    if (cx + R < -10 || cx - R > VW + 10 || cy - R > VH + 10 || cy < -10) return;
    lx.save(); lx.globalAlpha = 0.4; lx.lineWidth = 3;
    cols.forEach((c, i) => { lx.strokeStyle = c; lx.beginPath(); lx.arc(cx, cy, R - i * 3, Math.PI * 1.04, Math.PI * 1.96); lx.stroke(); });
    lx.restore();
  }

  /* =====================================================================
     Ночной дежурный: с 20:00 в серверной (здание шахты) срабатывает алерт.
     Успеешь до сна ответить на вопросы — прод спасён.
     ===================================================================== */
  const alert = () => { const s = CV.state; return !!s && s.minutes >= 20 * 60 && s.nightDay !== s.day && s.projects.backend > 0; };
  let alertShown = -1;
  function tick() {
    const s = CV.state;
    if (alert() && alertShown !== s.day) {
      alertShown = s.day;
      CV.sfx('bad');
      ui.toast('Ночной алерт! В серверной упал прод. Беги к зданию шахты, пока не лёг спать', '#e04040');
    }
  }
  const NIGHT = [
    { q: 'Сайт отдаёт 502 Bad Gateway. Что проверить первым?', o: ['Запущен ли сервер приложения за nginx', 'Цвет кнопок', 'Шрифт в README', 'Размер логотипа'] },
    { q: 'После деплоя всё сломалось. Самый быстрый способ вернуть работу?', o: ['Откатиться на прошлую рабочую версию', 'Переписать проект с нуля', 'Ждать до утра', 'Удалить базу данных'] },
    { q: 'Где искать, почему сервер падает?', o: ['В логах приложения', 'В корзине', 'В истории браузера', 'В настройках монитора'] },
    { q: 'Диск сервера заполнен на 100%. Что, скорее всего, его забило?', o: ['Старые логи, которые никто не чистит', 'CSS-файлы', 'Пароль администратора', 'Комментарии в коде'] },
    { q: 'База отвечает медленно на поиск по email. Что поможет?', o: ['Индекс на колонке email', 'Больше пробелов в SQL', 'Переименовать таблицу', 'Перезагрузить браузер'] },
    { q: 'Что сделать после того, как пожар потушен?', o: ['Записать, что случилось и как не допустить снова', 'Сделать вид, что ничего не было', 'Удалить логи', 'Обвинить коллегу'] },
  ];
  function nightDuty() {
    const s = CV.state;
    if (!CV.useEnergy(5)) return;
    CV.mini.quiz({
      title: 'Ночное дежурство', icon: 'bolt', cls: 'night-duty', wrap: 'full night', questions: CV.mini.pickQ(NIGHT, 4),
      done(right, total) {
        if (right >= 3) {
          s.nightDay = s.day; s.nightDuty = (s.nightDuty || 0) + 1;
          const rew = CV.reward({ stars: 40 + right * 10, coins: 30, xp: { backend: 40 } });
          ui.result({ win: true, title: 'Прод снова в строю!', stats: [[right + '/' + total, 'верно']], text: 'Ночные дежурства — часть работы бэкендера: логи, откат и спокойствие. Теперь можно спать.', reward: rew });
        } else {
          const rew = CV.reward({ stars: right * 5 });
          ui.result({ win: false, title: 'Прод всё ещё лежит', stats: [[right + '/' + total, 'верно'], ['3', 'нужно']], text: 'Сначала логи, потом откат. Попробуй ещё раз, пока не наступила ночь.', reward: rew, retry: nightDuty });
        }
      },
    });
  }

  /* =====================================================================
     Фотоальбом: клавиша P или кнопка в паузе. Снимок кадра с подписью.
     ===================================================================== */
  const loadPhotos = () => { try { return JSON.parse(localStorage.getItem(PHOTOS) || '[]'); } catch (e) { return []; } };
  function place() {
    const g = CV.game;
    if (g.area) return g.area.name;
    if (g.cave) return 'Шахта';
    if (g.home) return 'Дом';
    return 'Долина';
  }
  // фото-задания: особые кадры, за первый такой снимок — очки и отметка в альбоме
  function nearFriend() {
    const g = CV.game, P = g.player;
    let L;
    if (g.area) L = g.area.npcs.concat(g.area.walkers || []);
    else if (!g.home && !g.cave) { const far = new Set(['city', 'island'].flatMap(id => { const A = CV.areas.get(id); return A.npcs.concat(A.walkers || []); })); L = g.people().filter(n => !far.has(n)); }
    else return null;
    return L.find(n => !n.inside && n.vis !== 0 && Math.hypot(n.x - P.x, n.y - P.y) < 40) || null;
  }
  const SHOTS = [
    { id: 'friend', n: 'Селфи с жителем', t: () => !!nearFriend() },
    { id: 'fest', n: 'Праздник в долине', t: g => !!CV.holiday() && !g.area && !g.home && !g.cave },
    { id: 'rainbow', n: 'Радуга', t: g => rainbow() && !g.home && !g.cave },
    { id: 'rain', n: 'Дождливый день', t: g => rain() && !g.home && !g.cave },
    { id: 'night', n: 'Ночные фонари', t: g => CV.state.minutes >= 20 * 60 && !g.home && !g.cave },
    { id: 'winter', n: 'Зимняя долина', t: g => CV.season().id === 'winter' && !g.area && !g.home && !g.cave },
    { id: 'skate', n: 'На катке', t: g => g.onIce },
    { id: 'island', n: 'Остров хакатона', t: g => !!g.area && g.area.id === 'island' },
    { id: 'cave', n: 'В глубине шахты', t: g => !!g.cave },
    { id: 'cozy', n: 'Уютный дом', t: g => g.home && CV.furniture && CV.furniture.ITEMS.filter(i => CV.furniture.has(i.id)).length >= 3 },
  ];
  function shotsDone() { const s = CV.state; s.shots = s.shots || {}; return s.shots; }
  function checkShots() {
    const g = CV.game, done = shotsDone(), got = [];
    for (const q of SHOTS) if (!done[q.id]) { try { if (q.t(g)) { done[q.id] = CV.state.day; got.push(q.n); } } catch (e) { /* пропустить */ } }
    if (got.length) setTimeout(() => ui.toast('Фото-задание: ' + got.join(', ') + '! ' + CV.reward({ stars: 20 * got.length }), P.pink), 900);
  }
  function photo() {
    const s = CV.state, src = document.getElementById('game');
    if (!s || !src) return;
    const w = 640, h = Math.round(src.height / src.width * w), strip = 34;
    const c = document.createElement('canvas'); c.width = w; c.height = h + strip;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0, w, h);
    x.fillStyle = '#fbe7b5'; x.fillRect(0, h, w, strip);
    x.fillStyle = '#2b1a10'; x.fillRect(0, h, w, 3);
    x.font = '12px "Press Start 2P", monospace'; x.textBaseline = 'middle';
    const hh = String(Math.floor(s.minutes / 60)).padStart(2, '0') + ':' + String(Math.floor(s.minutes % 60)).padStart(2, '0');
    const hol = CV.holiday && CV.holiday(), fr = nearFriend();
    const left = s.name + (fr ? ' и ' + fr.name.split(' ').pop() : '') + ' · ' + place() + (hol ? ' · ' + hol.name : '');
    const right = 'День ' + s.day + ' · ' + CV.season().n + ' · ' + hh;
    // длинная подпись — шрифт поменьше, чтобы левая часть не наезжала на дату
    for (const fs of [12, 10, 8, 7]) { x.font = fs + 'px "Press Start 2P", monospace'; if (x.measureText(left + right).width + 40 <= w) break; }
    x.fillText(left, 12, h + strip / 2 + 1);
    x.fillText(right, w - 12 - x.measureText(right).width, h + strip / 2 + 1);
    let url;
    try { url = c.toDataURL('image/jpeg', 0.82); } catch (e) { ui.toast('Не получилось сделать снимок', '#c24470'); return; }
    const list = loadPhotos();
    list.unshift({ url, day: s.day, place: place() + (hol ? ' · ' + hol.name : ''), t: Date.now() });
    while (list.length > MAX_PHOTOS) list.pop();
    try { localStorage.setItem(PHOTOS, JSON.stringify(list)); }
    catch (e) { list.pop(); try { localStorage.setItem(PHOTOS, JSON.stringify(list)); } catch (e2) { ui.toast('В альбоме нет места: удали старые снимки', '#c24470'); return; } }
    s.photos = (s.photos || 0) + 1;
    checkShots();
    CV.save();
    const f = document.createElement('div'); f.className = 'photo-flash'; document.body.appendChild(f);
    setTimeout(() => f.remove(), 450);
    CV.sfx('select');
    ui.toast('Снимок в фотоальбоме (' + list.length + '/' + MAX_PHOTOS + '). Альбом: Esc → Фотоальбом', P.blue);
  }
  function album() {
    const list = loadPhotos();
    const m = ui.open('album', `<h3 class="px">${CV.iconHTML('camera', 'sm')} Фотоальбом · ${list.length}/${MAX_PHOTOS}</h3>
      ${list.length ? '<div class="al-grid">' + list.map((p, i) => `<button class="al-ph" data-i="${i}"><img src="${p.url}" alt=""><span>День ${p.day} · ${esc(p.place)}</span></button>`).join('') + '</div>'
        : '<p class="hint">Пока пусто. Нажми P в игре (или «Снимок» ниже), чтобы сфотографировать долину.</p>'}
      <details class="al-tasks"><summary class="px">Фото-задания · ${SHOTS.filter(q => shotsDone()[q.id]).length}/${SHOTS.length}</summary>
        <ul>${SHOTS.map(q => `<li class="${shotsDone()[q.id] ? 'ok' : ''}">${shotsDone()[q.id] ? '✓' : '☐'} ${esc(q.n)}</li>`).join('')}</ul>
        <p class="hint">Сделай особый кадр — получишь +20 очков за каждый.</p></details>
      <div class="al-view hidden"><img alt=""><div class="row2"><a class="btn px" data-dl download="capedu-valley.jpg">Скачать</a><button class="btn ghost px" data-del>Удалить</button><button class="btn px" data-back>Назад</button></div></div>
      <div class="row2"><button class="btn orange px" data-shot>Снимок</button><button class="btn green px" data-x>Закрыть</button></div>`);
    const view = $('.al-view', m.el), grid = $('.al-grid', m.el);
    let cur = -1;
    m.el.querySelectorAll('.al-ph').forEach(b => b.onclick = () => {
      cur = +b.dataset.i; const p = list[cur];
      $('img', view).src = p.url; $('[data-dl]', view).href = p.url; $('[data-dl]', view).download = 'capedu-valley-day' + p.day + '.jpg';
      view.classList.remove('hidden'); grid.classList.add('hidden'); CV.sfx('click');
    });
    $('[data-back]', m.el).onclick = () => { view.classList.add('hidden'); grid && grid.classList.remove('hidden'); };
    $('[data-del]', m.el).onclick = () => { list.splice(cur, 1); localStorage.setItem(PHOTOS, JSON.stringify(list)); ui.close(m); album(); };
    $('[data-shot]', m.el).onclick = () => { ui.closeAll(); setTimeout(photo, 120); };
    $('[data-x]', m.el).onclick = () => ui.close(m);
  }

  /* =====================================================================
     Гости недели: каждую неделю у фонтана в городе стоит приглашённый гость.
     ===================================================================== */
  const GUESTS = [
    { id: 'guest1', name: 'Гость Арман', role: 'Senior-разработчик из Алматы', bg: '#d6efc0',
      text: 'Привет! Я пишу бэкенд уже десять лет. Главный совет: читай чужой код. На ревью и в open source я научился большему, чем на курсах. Вот вопрос от меня, если хочешь:',
      q: { q: 'Что важнее всего в названии переменной?', o: ['Чтобы было понятно, что в ней лежит', 'Чтобы было коротко: a, b, c', 'Чтобы было на латыни', 'Чтобы было смешно'] } },
    { id: 'guest2', name: 'Гостья Жанель', role: 'Продуктовый дизайнер', bg: '#ffd8c8',
      text: 'Здравствуй! Я делаю интерфейсы для банков. Совет: прежде чем рисовать экран, поговори с тем, кто будет им пользоваться. Проверим твою интуицию?',
      q: { q: 'Пользователи не находят кнопку «Оплатить». Что сделать первым?', o: ['Посмотреть, как люди пользуются экраном, и сделать кнопку заметнее', 'Добавить ещё десять кнопок', 'Спрятать кнопку в меню', 'Ничего, сами разберутся'] } },
    { id: 'guest3', name: 'Гость Ерболат', role: 'Основатель стартапа', bg: '#d6dcf5',
      text: 'Салем! Свой первый продукт я собрал на хакатоне за выходные. Совет: делай маленькую версию и показывай людям как можно раньше. Ответишь на вопрос?',
      q: { q: 'Что такое MVP?', o: ['Минимальная версия продукта, чтобы проверить идею', 'Самый ценный игрок', 'Полностью готовый продукт', 'Язык программирования'] } },
  ];
  function guest() {
    const n = parseInt(String(CV.weekId()).split('W')[1], 10) || 0;
    const g = GUESTS[n % GUESTS.length];
    return { id: g.id, name: g.name, tag: null, bg: g.bg, talk: npc => guestTalk(npc, g) };
  }
  function guestTalk(npc, g) {
    const s = CV.state; s.guests = s.guests || {};
    const met = s.guests[g.id];
    ui.dialog({ who: g.id, name: g.name, tag: null, bg: g.bg,
      text: met ? 'Рад снова видеть! Я в городе до конца недели. В понедельник у фонтана будет другой гость.' : g.role + '. ' + g.text,
      options: met ? [{ t: 'Спасибо за совет!' }] : [{ t: 'Ответить на вопрос', fn: () => CV.mini.quiz({
        title: 'Вопрос гостя', icon: 'chat', questions: CV.mini.pickQ([g.q], 1),
        done(right) {
          s.guests[g.id] = s.day;
          const rew = CV.reward(right ? { stars: 40, coins: 25, xp: { fullstack: 20 } } : { stars: 10 });
          ui.result({ win: !!right, title: right ? 'Гость доволен!' : 'Почти!', text: right ? g.name + ' пожал тебе руку и оставил визитку.' : 'Гость объяснил ответ и всё равно рад знакомству.', reward: rew });
        } }) }, { t: 'Просто послушаю' }] });
  }

  /* =====================================================================
     Доска объявлений: новости, вакансии и события — открываются по прогрессу.
     ===================================================================== */
  const JOBS = [
    { id: 'jfront', n: 'Стажёр Frontend', co: 'Студия «Пиксель»', need: s => CV.level(s.xp.frontend) >= 3, req: 'Frontend 3 ур.', rew: { stars: 60, coins: 40 } },
    { id: 'jback', n: 'Junior Backend', co: 'Финтех-стартап «Тенге»', need: s => CV.level(s.xp.backend) >= 3, req: 'Backend 3 ур.', rew: { stars: 60, coins: 40 } },
    { id: 'jdevops', n: 'DevOps-стажёр', co: 'Облако «Тянь-Шань»', need: s => !!(s.prog && s.prog.docker) && (s.git || 0) >= 3, req: 'Docker-склад и 3 урока Git', rew: { stars: 80, coins: 50 } },
    { id: 'jfull', n: 'Fullstack-разработчик', co: 'CapEdu Labs', need: s => s.demoDone, req: 'Demo Day', rew: { stars: 120, coins: 80 } },
  ];
  function news() {
    const s = CV.state, out = [];
    const se = CV.season();
    out.push(`<b>${se.n}.</b> ` + se.msg + '. До смены сезона: ' + CV.seasonLeft() + ' дн.');
    const hol = CV.holiday && CV.holiday(), nx = CV.holiday && !hol && CV.holiday(s.day + 1);
    if (hol) out.push('<b>Праздник!</b> ' + hol.news);
    else if (nx) out.push('<b>Завтра праздник:</b> ' + nx.name + '. Приходи на площадь к фонтану!');
    const w = weatherNow();
    if (w === 'rain') out.push('<b>Погода:</b> дождь. Грядки поливаются сами, а в Код-саде можно не тратить воду.');
    if (w === 'storm') out.push('<b>Погода:</b> гроза! Гремит и сверкает, жители после смены сидят по домам. Грядки поливаются сами.');
    if (w === 'rainbow') out.push('<b>Погода:</b> радуга над долиной — так долина радуется твоим успехам.');
    out.push('<b>Город:</b> по северной дороге — ревью-офис, кафе «console.log», Docker-склад и ярмарка кристаллов.');
    const g = guest();
    out.push(`<b>Гость недели:</b> ${esc(g.name)} ждёт у фонтана в городе.`);
    out.push(s.git ? '<b>Хакатон недели</b> идёт на острове. Твой рекорд: ' + ((s.hack && s.hack.week === CV.weekId() && s.hack.best) || 0) + '.' : '<b>Git-причал:</b> капитан Тимур на восточном берегу учит Git и катает на остров хакатона.');
    if (s.projects.backend > 0) out.push('<b>Серверная:</b> после 20:00 иногда падает прод. Нужен ночной дежурный!');
    else out.push('<b>Шахта:</b> почини сервер — и тебе начнут доверять ночные дежурства.');
    return out.map(t => `<li>${t}</li>`).join('');
  }
  function board() {
    const s = CV.state; s.jobs = s.jobs || {};
    const m = ui.open('board', `<h3 class="px">Доска объявлений</h3>
      <div class="notes">
        <div class="note-card"><b class="px">Новости долины</b><ul class="bd-news">${news()}</ul></div>
        <div class="note-card"><b class="px">Вакансии</b><div class="bd-jobs">${JOBS.map(j => {
          const ok = j.need(s), got = s.jobs[j.id];
          return `<div class="bd-job ${ok ? 'ok' : ''}"><div><b>${esc(j.n)}</b><small>${esc(j.co)} · нужно: ${esc(j.req)}</small></div>${got ? '<span class="tag" style="background:#6aa83a">Оффер!</span>' : ok ? `<button class="btn orange" data-j="${j.id}">Откликнуться</button>` : '<span class="tag" style="background:#9a8a78">рано</span>'}</div>`;
        }).join('')}</div></div>
        <div class="note-card"><b class="px">Управление</b><p>WASD / стрелки — ходить<br>E / Пробел — действие<br>1–8 — предмет, I — рюкзак<br>M — карта, B — значки<br>P — фото, Esc — меню</p><p class="hint">Задачи тратят энергию. Энергия восстанавливается во сне.</p></div>
      </div>
      <button class="btn green px" data-x>Понятно</button>`);
    m.el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
      const j = JOBS.find(x => x.id === b.dataset.j);
      s.jobs[j.id] = s.day;
      const rew = CV.reward(j.rew);
      CV.sfx('win'); CV.game.cheer();
      ui.close(m);
      ui.result({ win: true, title: 'Оффер от «' + j.co + '»!', text: 'Тебя пригласили на позицию «' + j.n + '». Портфолио из долины сработало.', reward: rew });
    });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  CV.life = { SHOTS, morning, rain, storm, lightning, weather: weatherNow, rainbow, drawRain, drawRainbow, alert, tick, nightDuty, photo, album, guest, board, GUESTS, JOBS, NIGHT };
})();
