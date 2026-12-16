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
     Погода. Утром решается, будет ли сегодня дождь, и если да — в какие часы:
     с утра до обеда, короткий ливень после обеда, вечерний или ночной дождь, а весной и осенью иногда весь день.
     Лето в основном ясное: дождь или гроза примерно раз в неделю и не два дня подряд.
     Весной и осенью дождь чаще, но не больше двух дней подряд. Гроза — летом и в конце весны, обычно днём.
     Забросил сад на пару дней — дождь вероятнее; много сделал вчера — с утра радуга.
     ===================================================================== */
  const WET = { spring: 0.3, summer: 0.16, autumn: 0.35 };
  const rnd = (d, k) => { const x = (Math.sin(d * 12.9898 + k * 78.233) * 43758.5453) % 1; return x < 0 ? x + 1 : x; };
  const NIGHT_END = 26 * 60; // до 2:00 ночи — дальше герой всё равно спит
  const fmt = m => Math.floor(m / 60) % 24 + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  const span = (from, to) => _t("с {0}{1}", fmt(from), (to >= NIGHT_END ? _t(" и до утра") : _t(" до {0}", fmt(to))));
  // окно дождя по случайным числам R(): возвращает [начало, конец] в минутах
  function rainWindow(se, w, R) {
    const at = (a, b) => Math.round((a + R() * (b - a)) / 10) * 10; // с шагом 10 минут
    if (w === 'storm') { // гроза — чаще днём, иногда вечером или ночью, 1–2.5 часа
      const k = R(), from = k < 0.6 ? at(13 * 60, 17 * 60) : k < 0.8 ? at(18 * 60, 20 * 60) : at(21.5 * 60, 23.5 * 60);
      return [from, from + at(60, 150)];
    }
    const k = R(), allDay = se === 'summer' ? 0 : 0.15;
    if (k < allDay) return [6 * 60, NIGHT_END];                                                      // весь день и ночь
    if (k < allDay + 0.3) return [at(6 * 60, 8 * 60), at(11 * 60, 13.5 * 60)];                       // с утра до обеда
    if (k < allDay + 0.55) { const from = at(12 * 60, 15 * 60); return [from, from + at(90, 180)]; } // после обеда
    if (k < allDay + 0.7) return [at(16.5 * 60, 19 * 60), NIGHT_END];                               // с вечера до утра
    const from = at(20.5 * 60, 23.5 * 60);                                                           // ночной дождь
    return [from, R() < 0.5 ? NIGHT_END : Math.min(NIGHT_END, from + at(90, 180))];
  }
  // общая погода мира: при общих часах погода дня одна у всех — она считается только из номера дня мира D
  // (летом не бывает двух мокрых дней подряд, весной и осенью — трёх)
  function shared(D) {
    const s = CV.state, se = (CV.worldSeason && CV.worldSeason()) || CV.SEASONS[Math.floor(D / 7) % 4].id, base = WET[se] || 0; // сезон мира, а не свой
    const raw = d => {
      if (!base || rnd(d * 7 + 1, 11) >= base) return null;
      const share = se === 'summer' ? 0.45 : se === 'spring' && d % 7 >= 4 ? 0.3 : 0;
      return rnd(d * 7 + 2, 13) < share ? 'storm' : 'rain';
    };
    let w = raw(D) || 'clear';
    if (w !== 'clear' && raw(D - 1) && (se === 'summer' || raw(D - 2))) w = 'clear';
    const out = { day: s.day, wd: D, w, v: 3, why: '' };
    if (w !== 'clear') { let k = 20; [out.from, out.to] = rainWindow(se, w, () => rnd(D * 7 + 3, k++)); }
    return out;
  }
  const worldDay = () => CV.worldDay ? CV.worldDay() : null;
  function morning() {
    const s = CV.state, se = CV.season().id, R = Math.random;
    if (worldDay() != null) { // общие часы: погода дня одна у всех
      s.today = 0; s.weather = shared(worldDay());
      const wd = s.weather;
      if (wd.from != null) setTimeout(() => ui.toast(_t("Прогноз на сегодня: {0} {1}{2}", wd.w === 'storm' ? _t("гроза") : _t("дождь"), span(wd.from, wd.to), ''), P.water), 3200);
      return;
    }
    const busy = s.today || 0, neglect = s.day - (s.lastGarden || s.day) >= 3;
    s.today = 0;
    const yWet = s.weather && s.weather.day === s.day - 1 && (s.weather.w === 'rain' || s.weather.w === 'storm');
    s.rainRun = yWet ? (s.rainRun || 1) : 0;
    const base = WET[se] || 0, chance = base + (neglect ? (se === 'summer' ? 0.1 : 0.25) : 0);
    let w = 'clear';
    if (busy >= 6) w = 'rainbow';
    else if (base && s.rainRun < (se === 'summer' ? 1 : 2) && R() < chance) {
      const late = (s.day - 1) % 7 >= 4, stormShare = se === 'summer' ? 0.45 : se === 'spring' && late ? 0.3 : 0;
      w = R() < stormShare ? 'storm' : 'rain';
    }
    if (w === 'rain' || w === 'storm') s.rainRun++;
    s.weather = { day: s.day, w, v: 3, why: (w === 'rain' || w === 'storm') && neglect ? 'sad' : w === 'rainbow' ? 'happy' : '' };
    if (w === 'rain' || w === 'storm') {
      [s.weather.from, s.weather.to] = rainWindow(se, w, R);
      const wd = s.weather, what = w === 'storm' ? _t("гроза") : _t("дождь");
      setTimeout(() => ui.toast(_t("Прогноз на сегодня: {0} {1}{2}", what, span(wd.from, wd.to), (neglect ? _t(". Долина скучает по тебе") : '')), P.water), 3200);
    } else if (w === 'rainbow') {
      setTimeout(() => { ui.toast(_t("Вчера ты здорово поработал — над долиной радуга! +20 очков"), P.yellowD); CV.reward({ stars: 20 }); s.today = 0; }, 3200);
    }
  }
  // старые сохранения: погоду дня пересчитываем по новым правилам (одинаково при каждой загрузке этого дня)
  function migrate(s) {
    const d = s.day, se = CV.season(d).id;
    let w = s.weather.w;
    if (!s.weather.v) { // самые старые правила: дождь почти каждый день
      const b = WET[se] || 0, p1 = d > 1 && rnd(d - 1, 1) < b;
      w = w === 'rainbow' ? 'rainbow' : b && rnd(d, 1) < b && !(p1 && se === 'summer') ? (rnd(d, 2) < (se === 'summer' ? 0.45 : 0) ? 'storm' : 'rain') : 'clear';
    }
    let k = 3; const R = () => rnd(d, k++);
    s.weather = { day: d, w, v: 3, why: '' };
    if (w === 'rain' || w === 'storm') [s.weather.from, s.weather.to] = rainWindow(se, w, R);
  }
  const today = () => {
    const s = CV.state, D = worldDay(); if (!s) return null;
    if (D != null && (!s.weather || s.weather.wd !== D || s.weather.day !== s.day)) s.weather = shared(D); // день мира сменился или игрок только зашёл
    if (!s.weather || s.weather.day !== s.day) return null; if ((s.weather.v || 0) < 3) migrate(s); return s.weather; };
  const weatherNow = () => { const t = today(); return t ? t.w : 'clear'; };
  const wetDay = () => { const t = today(); return !!t && (t.w === 'rain' || t.w === 'storm'); };
  const rain = () => { if (!wetDay()) return false; const t = CV.state.weather, m = CV.state.minutes; return m >= t.from && m < t.to; };
  const storm = () => rain() && CV.state.weather.w === 'storm';
  // лужи держатся ещё 2.5 часа после дождя
  const puddles = () => rain() || (wetDay() && CV.state.minutes >= CV.state.weather.to && CV.state.minutes < CV.state.weather.to + 150);
  // радуга: утром после удачного дня или на час после дневного дождя
  const rainbow = () => {
    const m = CV.state && CV.state.minutes;
    if (weatherNow() === 'rainbow') return m < 13 * 60;
    if (!wetDay()) return false;
    const t = CV.state.weather; return t.to < 19 * 60 && m >= t.to && m < t.to + 60 && m >= 8 * 60;
  };
  const forecast = () => { const t = today(); if (!t || !wetDay()) return ''; return (t.w === 'storm' ? _t("гроза") : _t("дождь")) + ' ' + span(t.from, t.to); };
  // смена погоды в течение дня: пошёл дождь — грядки поливаются сами; закончился — сообщаем
  let wasRaining = null;
  function weatherTick() {
    const s = CV.state; if (!s) return;
    const now = rain();
    if (wasRaining === null || (CV.game && CV.game.mode !== 'game')) { wasRaining = now; }
    if (now) {
      const t = s.weather;
      if (t.watered !== s.day) {
        t.watered = s.day; let n = 0;
        s.plots.forEach(p => { if (p.s >= 0 && p.s < 4 && !p.wet) { p.wet = true; n++; } });
        if (wasRaining === false) ui.toast((t.w === 'storm' ? _t("Началась гроза!") : _t("Пошёл дождь.")) + (n ? _t(" Грядки политы сами: {0} шт.", n) : ''), P.water);
      }
    } else if (wasRaining === true) ui.toast(rainbow() ? _t("Дождь закончился — над прудом радуга!") : _t("Дождь закончился"), P.yellowD);
    wasRaining = now;
  }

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
    weatherTick();
    if (alert() && alertShown !== s.day) {
      alertShown = s.day;
      CV.sfx('bad');
      ui.toast(_t("Ночной алерт! В серверной упал прод. Беги к зданию шахты, пока не лёг спать"), '#e04040');
    }
  }
  const NIGHT = [
    { q: _t("Сайт отдаёт 502 Bad Gateway. Что проверить первым?"), o: [_t("Запущен ли сервер приложения за nginx"), _t("Цвет кнопок"), _t("Шрифт в README"), _t("Размер логотипа")] },
    { q: _t("После деплоя всё сломалось. Самый быстрый способ вернуть работу?"), o: [_t("Откатиться на прошлую рабочую версию"), _t("Переписать проект с нуля"), _t("Ждать до утра"), _t("Удалить базу данных")] },
    { q: _t("Где искать, почему сервер падает?"), o: [_t("В логах приложения"), _t("В корзине"), _t("В истории браузера"), _t("В настройках монитора")] },
    { q: _t("Диск сервера заполнен на 100%. Что, скорее всего, его забило?"), o: [_t("Старые логи, которые никто не чистит"), _t("CSS-файлы"), _t("Пароль администратора"), _t("Комментарии в коде")] },
    { q: _t("База отвечает медленно на поиск по email. Что поможет?"), o: [_t("Индекс на колонке email"), _t("Больше пробелов в SQL"), _t("Переименовать таблицу"), _t("Перезагрузить браузер")] },
    { q: _t("Что сделать после того, как пожар потушен?"), o: [_t("Записать, что случилось и как не допустить снова"), _t("Сделать вид, что ничего не было"), _t("Удалить логи"), _t("Обвинить коллегу")] },
  ];
  function nightDuty() {
    const s = CV.state;
    if (!CV.useEnergy(5)) return;
    CV.mini.quiz({
      title: _t("Ночное дежурство"), icon: 'bolt', cls: 'night-duty', wrap: 'full night', questions: CV.mini.pickQ(NIGHT, 4),
      done(right, total) {
        if (right >= 3) {
          s.nightDay = s.day; s.nightDuty = (s.nightDuty || 0) + 1;
          const rew = CV.reward({ stars: 40 + right * 10, coins: 30, xp: { backend: 40 } });
          ui.result({ win: true, title: _t("Прод снова в строю!"), stats: [[right + '/' + total, _t("верно")]], text: _t("Ночные дежурства — часть работы бэкендера: логи, откат и спокойствие. Теперь можно спать."), reward: rew });
        } else {
          const rew = CV.reward({ stars: right * 5 });
          ui.result({ win: false, title: _t("Прод всё ещё лежит"), stats: [[right + '/' + total, _t("верно")], ['3', _t("нужно")]], text: _t("Сначала логи, потом откат. Попробуй ещё раз, пока не наступила ночь."), reward: rew, retry: nightDuty });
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
    if (g.cave) return _t("Шахта");
    if (g.home) return _t("Дом");
    return _t("Долина");
  }
  // фото-задания: особые кадры, за первый такой снимок — очки и отметка в альбоме
  function nearFriend() {
    const g = CV.game, P = g.player;
    let L;
    if (g.area) L = g.area.npcs.concat(g.area.walkers || []);
    else if (!g.home && !g.cave) { const far = new Set(['city', 'island', 'zhibek'].flatMap(id => { const A = CV.areas.get(id); return A.npcs.concat(A.walkers || []); })); L = g.people().filter(n => !far.has(n)); }
    else return null;
    return L.find(n => !n.inside && n.vis !== 0 && Math.hypot(n.x - P.x, n.y - P.y) < 40) || null;
  }
  const SHOTS = [
    { id: 'friend', n: _t("Селфи с жителем"), t: () => !!nearFriend() },
    { id: 'fest', n: _t("Праздник в долине"), t: g => !!CV.holiday() && !g.area && !g.home && !g.cave },
    { id: 'rainbow', n: _t("Радуга"), t: g => rainbow() && !g.home && !g.cave },
    { id: 'rain', n: _t("Дождливый день"), t: g => rain() && !g.home && !g.cave },
    { id: 'night', n: _t("Ночные фонари"), t: g => CV.state.minutes >= 20 * 60 && !g.home && !g.cave },
    { id: 'winter', n: _t("Зимняя долина"), t: g => CV.season().id === 'winter' && !g.area && !g.home && !g.cave },
    { id: 'skate', n: _t("На катке"), t: g => g.onIce },
    { id: 'island', n: _t("Остров хакатона"), t: g => !!g.area && g.area.id === 'island' },
    { id: 'silk', n: _t("На Шёлковом пути"), t: g => !!g.area && g.area.id === 'zhibek' },
    { id: 'cave', n: _t("В глубине шахты"), t: g => !!g.cave },
    { id: 'cozy', n: _t("Уютный дом"), t: g => g.home && CV.furniture && CV.furniture.ITEMS.filter(i => CV.furniture.has(i.id)).length >= 3 },
  ];
  function shotsDone() { const s = CV.state; s.shots = s.shots || {}; return s.shots; }
  function checkShots() {
    const g = CV.game, done = shotsDone(), got = [];
    for (const q of SHOTS) if (!done[q.id]) { try { if (q.t(g)) { done[q.id] = CV.state.day; got.push(q.n); } } catch (e) { /* пропустить */ } }
    if (got.length) setTimeout(() => ui.toast(_t("Фото-задание: {0}! {1}", got.join(', '), CV.reward({ stars: 20 * got.length })), P.pink), 900);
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
    const hh = String(Math.floor(s.minutes / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(s.minutes % 60)).padStart(2, '0');
    const hol = CV.holiday && CV.holiday(), fr = nearFriend();
    const left = s.name + (fr ? _t(" и {0}", fr.name.split(' ').pop()) : '') + ' · ' + place() + (hol ? ' · ' + hol.name : '');
    const right = _t("День {0} · {1} · {2}", s.day, CV.season().n, hh);
    // длинная подпись — шрифт поменьше, чтобы левая часть не наезжала на дату
    for (const fs of [12, 10, 8, 7]) { x.font = fs + 'px "Press Start 2P", monospace'; if (x.measureText(left + right).width + 40 <= w) break; }
    x.fillText(left, 12, h + strip / 2 + 1);
    x.fillText(right, w - 12 - x.measureText(right).width, h + strip / 2 + 1);
    let url;
    try { url = c.toDataURL('image/jpeg', 0.82); } catch (e) { ui.toast(_t("Не получилось сделать снимок"), '#c24470'); return; }
    const list = loadPhotos();
    list.unshift({ url, day: s.day, place: place() + (hol ? ' · ' + hol.name : ''), t: Date.now() });
    while (list.length > MAX_PHOTOS) list.pop();
    try { localStorage.setItem(PHOTOS, JSON.stringify(list)); }
    catch (e) { list.pop(); try { localStorage.setItem(PHOTOS, JSON.stringify(list)); } catch (e2) { ui.toast(_t("В альбоме нет места: удали старые снимки"), '#c24470'); return; } }
    s.photos = (s.photos || 0) + 1;
    checkShots();
    CV.save();
    const f = document.createElement('div'); f.className = 'photo-flash'; document.body.appendChild(f);
    setTimeout(() => f.remove(), 450);
    CV.sfx('select');
    ui.toast(_t("Снимок в фотоальбоме ({0}/{1}). Альбом: Esc → Фотоальбом", list.length, MAX_PHOTOS), P.blue);
  }
  function album() {
    const list = loadPhotos();
    const m = ui.open('album', `<h3 class="px">${_t("{0} Фотоальбом · {1}/{2}", CV.iconHTML('camera', 'sm'), list.length, MAX_PHOTOS)}</h3>
      ${list.length ? '<div class="al-grid">' + list.map((p, i) => `<button class="al-ph" data-i="${i}"><img src="${p.url}" alt=""><span>${_t("День {0} · {1}", p.day, esc(p.place))}</span></button>`).join('') + '</div>'
        : `<p class="hint">${_t("Пока пусто. Нажми P в игре (или «Снимок» ниже), чтобы сфотографировать долину.")}</p>`}
      <details class="al-tasks"><summary class="px">${_t("Фото-задания · {0}/{1}", SHOTS.filter(q => shotsDone()[q.id]).length, SHOTS.length)}</summary>
        <ul>${SHOTS.map(q => `<li class="${shotsDone()[q.id] ? 'ok' : ''}">${shotsDone()[q.id] ? '✓' : '☐'} ${esc(q.n)}</li>`).join('')}</ul>
        <p class="hint">${_t("Сделай особый кадр — получишь +20 очков за каждый.")}</p></details>
      <div class="al-view hidden"><img alt=""><div class="row2"><a class="btn px" data-dl download="capedu-valley.jpg">${_t("Скачать")}</a><button class="btn ghost px" data-del>${_t("Удалить")}</button><button class="btn px" data-back>${_t("Назад")}</button></div></div>
      <div class="row2"><button class="btn orange px" data-shot>${_t("Снимок")}</button><button class="btn green px" data-x>${_t("Закрыть")}</button></div>`);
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
    { id: 'guest1', name: _t("Гость Арман"), role: _t("Senior-разработчик из Алматы"), bg: '#d6efc0',
      text: _t("Привет! Я пишу бэкенд уже десять лет. Главный совет: читай чужой код. На ревью и в open source я научился большему, чем на курсах. Вот вопрос от меня, если хочешь:"),
      q: { q: _t("Что важнее всего в названии переменной?"), o: [_t("Чтобы было понятно, что в ней лежит"), _t("Чтобы было коротко: a, b, c"), _t("Чтобы было на латыни"), _t("Чтобы было смешно")] } },
    { id: 'guest2', name: _t("Гостья Жанель"), role: _t("Продуктовый дизайнер"), bg: '#ffd8c8',
      text: _t("Здравствуй! Я делаю интерфейсы для банков. Совет: прежде чем рисовать экран, поговори с тем, кто будет им пользоваться. Проверим твою интуицию?"),
      q: { q: _t("Пользователи не находят кнопку «Оплатить». Что сделать первым?"), o: [_t("Посмотреть, как люди пользуются экраном, и сделать кнопку заметнее"), _t("Добавить ещё десять кнопок"), _t("Спрятать кнопку в меню"), _t("Ничего, сами разберутся")] } },
    { id: 'guest3', name: _t("Гость Ерболат"), role: _t("Основатель стартапа"), bg: '#d6dcf5',
      text: _t("Салем! Свой первый продукт я собрал на хакатоне за выходные. Совет: делай маленькую версию и показывай людям как можно раньше. Ответишь на вопрос?"),
      q: { q: _t("Что такое MVP?"), o: [_t("Минимальная версия продукта, чтобы проверить идею"), _t("Самый ценный игрок"), _t("Полностью готовый продукт"), _t("Язык программирования")] } },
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
      text: met ? _t("Рад снова видеть! Я в городе до конца недели. В понедельник у фонтана будет другой гость.") : g.role + '. ' + g.text,
      options: met ? [{ t: _t("Спасибо за совет!") }] : [{ t: _t("Ответить на вопрос"), fn: () => CV.mini.quiz({
        title: _t("Вопрос гостя"), icon: 'chat', questions: CV.mini.pickQ([g.q], 1),
        done(right) {
          s.guests[g.id] = s.day;
          const rew = CV.reward(right ? { stars: 40, coins: 25, xp: { fullstack: 20 } } : { stars: 10 });
          ui.result({ win: !!right, title: right ? _t("Гость доволен!") : _t("Почти!"), text: right ? _t("{0} пожал тебе руку и оставил визитку.", g.name) : _t("Гость объяснил ответ и всё равно рад знакомству."), reward: rew });
        } }) }, { t: _t("Просто послушаю") }] });
  }

  /* =====================================================================
     Доска объявлений: новости, вакансии и события — открываются по прогрессу.
     ===================================================================== */
  const JOBS = [
    { id: 'jfront', n: _t("Стажёр Frontend"), co: _t("Студия «Пиксель»"), need: s => CV.level(s.xp.frontend) >= 3, req: _t("Frontend 3 ур."), rew: { stars: 60, coins: 40 } },
    { id: 'jback', n: 'Junior Backend', co: _t("Финтех-стартап «Тенге»"), need: s => CV.level(s.xp.backend) >= 3, req: _t("Backend 3 ур."), rew: { stars: 60, coins: 40 } },
    { id: 'jdevops', n: _t("DevOps-стажёр"), co: _t("Облако «Тянь-Шань»"), need: s => !!(s.prog && s.prog.docker) && (s.git || 0) >= 3, req: _t("Docker-склад и 3 урока Git"), rew: { stars: 80, coins: 50 } },
    { id: 'jfull', n: _t("Fullstack-разработчик"), co: 'CapEdu Labs', need: s => s.demoDone, req: 'Demo Day', rew: { stars: 120, coins: 80 } },
  ];
  function news() {
    const s = CV.state, out = [];
    const se = CV.season();
    out.push(CV.seasonLeft() === null ? _t("<b>{0}.</b> {1}. Сезон закрепил админ.", se.n, se.msg) : _t("<b>{0}.</b> {1}. До смены сезона: {2} дн.", se.n, se.msg, CV.seasonLeft()));
    const hol = CV.holiday && CV.holiday(), nx = CV.holiday && !hol && CV.holiday(s.day + 1);
    if (hol) out.push(_t("<b>Праздник!</b> {0}", hol.news));
    else if (nx) out.push(_t("<b>Завтра праздник:</b> {0}. Приходи на площадь к фонтану!", nx.name));
    const w = weatherNow();
    if (w === 'rain') out.push(_t("<b>Прогноз:</b> {0}. В дождь грядки поливаются сами, а в Код-саде можно не тратить воду.", forecast()));
    if (w === 'storm') out.push(_t("<b>Прогноз:</b> {0}. Будет греметь и сверкать, жители после смены посидят по домам. Грядки польёт сам.", forecast()));
    if (w === 'rainbow') out.push(_t("<b>Погода:</b> радуга над долиной — так долина радуется твоим успехам."));
    out.push(_t("<b>Город:</b> по северной дороге — ревью-офис, кафе «console.log», Docker-склад и ярмарка кристаллов."));
    const g = guest();
    out.push(_t("<b>Гость недели:</b> {0} ждёт у фонтана в городе.", esc(g.name)));
    out.push(s.git ? _t("<b>Хакатон недели</b> идёт на острове. Твой рекорд: {0}.", ((s.hack && s.hack.week === CV.weekId() && s.hack.best) || 0)) : _t("<b>Git-причал:</b> капитан Тимур на восточном берегу учит Git и катает на остров хакатона."));
    if (s.projects.backend > 0) out.push(_t("<b>Серверная:</b> после 20:00 иногда падает прод. Нужен ночной дежурный!"));
    else out.push(_t("<b>Шахта:</b> почини сервер — и тебе начнут доверять ночные дежурства."));
    return out.map(t => `<li>${t}</li>`).join('');
  }
  function board() {
    const s = CV.state; s.jobs = s.jobs || {};
    const m = ui.open('board', `<h3 class="px">${_t("Доска объявлений")}</h3>
      <div class="notes">
        <div class="note-card"><b class="px">${_t("Новости долины")}</b><ul class="bd-news">${news()}</ul></div>
        <div class="note-card"><b class="px">${_t("Вакансии")}</b><div class="bd-jobs">${JOBS.map(j => {
          const ok = j.need(s), got = s.jobs[j.id];
          return `<div class="bd-job ${ok ? 'ok' : ''}"><div>${_t("<b>{0}</b><small>{1} · нужно: {2}</small>", esc(j.n), esc(j.co), esc(j.req))}</div>${got ? `<span class="tag" style="background:#6aa83a">${_t("Оффер!")}</span>` : ok ? `<button class="btn orange" data-j="${j.id}">${_t("Откликнуться")}</button>` : `<span class="tag" style="background:#9a8a78">${_t("рано")}</span>`}</div>`;
        }).join('')}</div></div>
        <div class="note-card"><b class="px">${_t("Управление")}</b><p>${_t("WASD / стрелки — ходить<br>E / Пробел — действие<br>1–8 — предмет, I — рюкзак<br>M — карта, B — значки<br>P — фото, Esc — меню")}</p><p class="hint">${_t("Задачи тратят энергию. Энергия восстанавливается во сне.")}</p></div>
      </div>
      <button class="btn green px" data-x>${_t("Понятно")}</button>`);
    m.el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => {
      const j = JOBS.find(x => x.id === b.dataset.j);
      s.jobs[j.id] = s.day;
      const rew = CV.reward(j.rew);
      CV.sfx('win'); CV.game.cheer();
      ui.close(m);
      ui.result({ win: true, title: _t("Оффер от «{0}»!", j.co), text: _t("Тебя пригласили на позицию «{0}». Портфолио из долины сработало.", j.n), reward: rew });
    });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  CV.life = { SHOTS, morning, rain, storm, puddles, wetDay, forecast, lightning, weather: weatherNow, rainbow, drawRain, drawRainbow, alert, tick, nightDuty, photo, album, guest, board, GUESTS, JOBS, NIGHT };
})();
