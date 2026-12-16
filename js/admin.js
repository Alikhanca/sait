/* CapEdu Valley — админ-панель для онлайн-версии (Supabase). Открывается из окна аккаунта в меню и из паузы в игре.
   Права выдаёт владелец базы (supabase/admin.sql), а сервер проверяет их при каждом действии:
   подделать кнопку в браузере бесполезно. С аккаунтами других админов ничего сделать нельзя.
   Игроки: бан и разбан с причиной, мут на время (ник пропадает из таблиц, рекорды не принимаются), пароль, ник, удаление.
   Мир: время, сезон и погода — у себя или у всех игроков. Время «у всех» включает общие часы мира: у всех игроков
   одно время, и идёт оно одинаково (день с 7:00 до 2:00, потом у всех сразу утро), пока админ их не выключит.
   Сезон «у всех» держится, пока админ не вернёт сезоны по календарю. Погоду «у всех» получают все, кто в игре
   или зайдёт в ближайшие 30 минут. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;
  const ERR = () => ({
    denied: _t("Нет прав админа. Попроси владельца базы выдать их"),
    not_found: _t("Игрок не найден"),
    protected: _t("Это админ: его можно изменить только в базе"),
    bad_pass: _t("Пароль: от 4 до 64 символов"),
    bad_nick: _t("Такой ник нельзя: 2–14 символов, буквы, цифры, пробел, . _ -"),
    bad_time: _t("Неверное время"),
    bad_act: _t("Такое действие недоступно. Обнови supabase/admin.sql в базе"),
    taken: _t("Этот ник уже занят"),
    net: _t("Нет связи с сервером. Проверь интернет"),
  });
  const err = r => ERR()[r && r.err] || ERR().net;
  const LOC = () => ({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' })[document.documentElement.lang] || 'ru-RU';
  const day = t => t ? new Date(t).toLocaleDateString(LOC()) : '—';
  const when = t => new Date(t).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const hm = m => Math.floor(m / 60) % 24 + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  const DONE = () => ({ clear: _t("Рекорды убраны"), ban: _t("Игрок заблокирован"), unban: _t("Игрок разблокирован"), mute: _t("Мут выдан"), unmute: _t("Мут снят"), pass: _t("Пароль изменён"), nick: _t("Ник изменён"), delete: _t("Аккаунт удалён") });
  const ACT = () => ({ clear: _t("убрал рекорды"), ban: _t("заблокировал"), unban: _t("разблокировал"), mute: _t("выдал мут"), unmute: _t("снял мут"), pass: _t("сменил пароль"), nick: _t("сменил ник"), delete: _t("удалил аккаунт") });
  const LABEL = () => ({ clear: _t("Убрать рекорды"), ban: _t("Заблокировать"), unban: _t("Разблокировать"), mute: _t("Мут"), unmute: _t("Снять мут"), pass: _t("Новый пароль"), nick: _t("Сменить ник"), delete: _t("Удалить аккаунт") });
  const MUTES = () => [[15, _t("15 минут")], [60, _t("1 час")], [1440, _t("1 день")], [10080, _t("1 неделя")]];
  const WEATHER = () => ({ clear: _t("Ясно"), rain: _t("Дождь"), storm: _t("Гроза"), rainbow: _t("Радуга") });
  const TIMES = () => [[8 * 60, _t("Утро")], [13 * 60, _t("День")], [18 * 60, _t("Вечер")], [21.5 * 60, _t("Ночь")]];
  const SEASON = () => Object.assign({}, ...CV.SEASONS.map(x => ({ [x.id]: x.n })));

  /* ---------- общие часы мира ---------- */
  // игровой день у всех идёт с 7:00 до 2:00 (26:00), 2 игровые минуты в секунду, потом у всех сразу наступает утро
  const DAY0 = 7 * 60, DAYLEN = 19 * 60;
  let W = null, skew = 0; // последнее состояние мира с сервера и разница часов сервера и компьютера
  function clock(at) {
    if (!W || !W.clock_on || W.clock_min == null || !W.clock_ms) return null;
    const now = at || Date.now() + skew;
    const e = W.clock_min - DAY0 + Math.max(0, now - W.clock_ms) / 1000 * 2, d = Math.floor(e / DAYLEN);
    return { m: DAY0 + e - d * DAYLEN, d: (W.clock_day || 0) + d, id: W.clock_id }; // d — номер дня мира, общий у всех
  }
  CV.clock = clock;
  CV.worldDay = () => { const c = clock(); return c ? c.d : null; }; // общий календарь: сезоны, праздники и погода у всех одни
  CV.worldSeason = () => W && W.season || null; // сезон, который админ поставил у всех

  /* ---------- погода и время в своей игре ---------- */
  const inGame = () => CV.game && CV.game.mode === 'game' && CV.state;
  function setWeather(w, hours, at) {
    const s = CV.state, m = Math.floor(at == null ? s.minutes : at);
    const wd = CV.worldDay(); // при общих часах погода привязана к дню мира
    if (w === 'rainbow') { // радуга — сразу после дождя, и только днём
      if (m < 8 * 60 || m >= 19 * 60) return _t("Радуга бывает только днём, с 8:00 до 19:00");
      s.weather = { day: s.day, wd, w: 'rain', v: 3, why: '', from: m - 60, to: m, watered: s.day };
    } else if (w === 'clear') s.weather = { day: s.day, wd, w: 'clear', v: 3, why: '' };
    else s.weather = { day: s.day, wd, w, v: 3, why: '', from: m, to: Math.min(26 * 60, m + hours * 60) };
    CV.save();
    return '';
  }
  function setTime(min) {
    const s = CV.state;
    s.minutes = Math.max(7 * 60, Math.min(23 * 60 + 50, min));
    CV.hud.update(); CV.save();
  }
  // сезон у себя («только у меня»): хранится в сохранении; сезон у всех приходит с сервера и главнее
  function setSeason(id) {
    const s = CV.state;
    if (id === 'auto') delete s.seasonFix; else s.seasonFix = id;
    seasonChanged(); CV.save();
  }
  function seasonChanged() {
    if (!inGame()) return;
    CV.game.unstick(); // лёд растаял под ногами — герой выходит на берег
    CV.hud.update();
  }
  // состояние мира с сервера: общие часы и сезон действуют постоянно, погода — разовая команда
  let toldSeason, toldClock = null; // о чём игрок уже знает: сообщаем об изменениях один раз
  function world(row) {
    const before = inGame() ? CV.season().id : null;
    W = row; if (row.now_ms) skew = row.now_ms - Date.now();
    const se = row.season || null;
    const c = clock();
    if (!inGame()) return; // остальное — когда игрок зайдёт в игру
    const after = CV.season().id;
    if (after !== before) seasonChanged(); // сезон сменился на ходу (админ или общий календарь)
    if (se !== toldSeason) {
      if (se || toldSeason) ui.toast(se ? _t("Админ поставил сезон у всех: {0}", SEASON()[se]) : _t("Сезоны снова идут по календарю"), '#5a6ad0');
      toldSeason = se;
    } else if (after !== before) { const x = CV.season(); ui.toast(x.msg, x.c); }
    if (c && c.id !== toldClock) ui.toast(_t("Общие часы мира: у всех сейчас {0}", hm(c.m)), '#5a6ad0');
    if (!c && toldClock) ui.toast(_t("Общие часы выключены: время снова идёт у каждого своё"), '#5a6ad0');
    toldClock = c ? c.id : null;
    if (!row.weather_id || !WEATHER()[row.weather]) return;
    let done = {};
    try { done = JSON.parse(localStorage.getItem('cv-world')) || {}; } catch (e) { done = {}; }
    if (done.w === row.weather_id) return;
    done.w = row.weather_id; localStorage.setItem('cv-world', JSON.stringify(done));
    // при общих часах дождь идёт у всех в одни и те же часы: от момента команды, если тот же игровой день
    let at = null;
    if (c) {
      const c0 = clock(row.weather_ms);
      if (row.weather_ms >= W.clock_ms) { // команда дана при этих же часах
        if (!c0 || c0.d !== c.d) return; // команда была во вчерашнем дне мира
        at = c0.m;
      }
      const end = row.weather === 'rainbow' ? at + 60 : row.weather === 'clear' ? Infinity : at + (row.weather_hours || 3) * 60;
      if (at !== null && c.m >= end) return; // уже закончилось
    }
    if (!setWeather(row.weather, row.weather_hours || 3, at)) ui.toast(_t("Админ изменил погоду: {0}", WEATHER()[row.weather]), '#5a6ad0');
  }
  // игрока заблокировали или сменили ему пароль — он вышел из аккаунта
  function kicked(why, reason) {
    const text = why === 'banned' ? _t("Твой аккаунт заблокирован админом игры") + (reason ? '. ' + _t("Причина: {0}", reason) : '') : _t("Вход сброшен: пароль аккаунта сменили. Войди снова");
    ui.closeAll();
    if (CV.game && CV.game.mode === 'game') CV.game.toMenu();
    setTimeout(() => ui.toast(text, '#c24470'), 300);
  }
  // мут: сообщаем один раз за каждый новый мут
  let toldMute = '';
  function muted(mt) {
    if (!mt || toldMute === mt.until) return;
    toldMute = mt.until;
    ui.toast(_t("Тебе выдан мут до {0}: ник скрыт из таблиц, рекорды пока не засчитываются.", when(mt.until)) + (mt.reason ? ' ' + _t("Причина: {0}", mt.reason) : ''), '#c24470');
  }

  /* ---------- окно ---------- */
  function open() {
    const net = CV.net, solo = !!CV.solo; // одиночная сборка: без сервера, права не нужны
    if (!solo && (!net.admin || !net.acc || !net.acc.admin)) return ui.toast(ERR().denied, '#c24470');
    const m = ui.open('ask admin', `
      <h3 class="px">${_t("Админ-панель")}</h3>
      <div class="tabs2"><button class="btn orange px" data-t="pl">${_t("Игроки")}</button><button class="btn px" data-t="world">${_t("Мир")}</button><button class="btn px" data-t="log">${_t("Журнал")}</button></div>
      <div class="adm-tab" data-p="pl">
        <div class="adm-find"><input class="px" maxlength="14" placeholder="${_t("Поиск по нику")}"><button class="btn px" data-find>${_t("Найти")}</button></div>
        <div class="adm-list"><p class="hint">${_t("Загрузка…")}</p></div>
      </div>
      <div class="adm-tab adm-world hidden" data-p="world">
        <div class="tabs2 adm-where"><button class="btn orange px" data-where="all">${_t("У всех игроков")}</button><button class="btn px" data-where="me">${_t("Только у меня")}</button></div>
        <h4 class="px">${_t("Погода")}</h4>
        <div class="adm-opts">${Object.entries(WEATHER()).map(([k, n]) => `<button class="btn px" data-w="${k}">${esc(n)}</button>`).join('')}</div>
        <label class="adm-line">${_t("Дождь или гроза идут:")} <select data-hours>${[[1, _t("1 час")], [3, _t("3 часа")], [6, _t("6 часов")], [20, _t("до утра")]].map(([h, n]) => `<option value="${h}"${h === 3 ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
        <h4 class="px">${_t("Время суток")}</h4>
        <p class="adm-now" data-now></p>
        <div class="adm-opts">${TIMES().map(([t, n]) => `<button class="btn px" data-time="${t}">${esc(n)} · ${hm(t)}</button>`).join('')}</div>
        <label class="adm-line">${_t("Или точно:")} <select data-hh>${Array.from({ length: 17 }, (_, i) => i + 7).map(h => `<option value="${h}"${h === 12 ? ' selected' : ''}>${h}:00</option>`).join('')}</select><button class="btn px" data-settime>${_t("Поставить")}</button><button class="btn px" data-clockoff>${_t("Выключить общие часы")}</button></label>
        <h4 class="px">${_t("Сезон")}</h4>
        <div class="adm-opts">${CV.SEASONS.map(x => `<button class="btn px" data-se="${x.id}">${esc(x.n)}</button>`).join('')}</div>
        <label class="adm-line"><button class="btn px" data-se="auto">${_t("Сезоны по календарю")}</button></label>
        <p class="hint">${_t("Время «у всех» включает общие часы мира: у всех игроков одно время, и идёт оно одинаково. День длится с 7:00 до 2:00, потом у всех сразу наступает утро; кто лёг спать раньше, ждёт утра вместе со всеми. При общих часах у всех один календарь: день, сезон, праздники и погода одинаковые. Сезон «у всех» держится, пока его не вернут на календарь. Погоду «у всех» получат те, кто сейчас в игре или зайдёт в ближайшие 30 минут.")}</p>
      </div>
      <div class="adm-tab adm-log hidden" data-p="log"></div>
      <p class="hint">${_t("Все действия записываются в журнал, его видят все админы.")}</p>
      <div class="row2"><button class="btn green px" data-x>${_t("Закрыть")}</button></div>`);
    const $ = s => m.el.querySelector(s);
    const list = $('.adm-list'), inp = $('.adm-find input'), logEl = $('.adm-log');
    let rows = [], openId = null, ask = null, where = 'all';
    $('[data-x]').onclick = () => { CV.sfx('click'); ui.close(m); };
    $('[data-find]').onclick = load;
    inp.onkeydown = e => { if (e.key === 'Enter') { load(); e.stopPropagation(); } };
    m.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      CV.sfx('click');
      m.el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('orange', x === b));
      m.el.querySelectorAll('.adm-tab').forEach(p => p.classList.toggle('hidden', p.dataset.p !== b.dataset.t));
      if (b.dataset.t === 'log') journal();
    });

    /* --- мир --- */
    m.el.querySelectorAll('[data-where]').forEach(b => b.onclick = () => { CV.sfx('click'); where = b.dataset.where; m.el.querySelectorAll('[data-where]').forEach(x => x.classList.toggle('orange', x === b)); });
    // что сейчас действует у всех: общие часы и сезон
    function now() {
      const c = clock(), el = $('[data-now]');
      if (!el || !m.wrap.isConnected) return;
      el.textContent = (c ? _t("Общие часы включены: у всех {0}", hm(c.m)) : _t("Общие часы выключены: у каждого игрока своё время")) + ' · ' + (CV.worldSeason() ? _t("сезон у всех: {0}", SEASON()[CV.worldSeason()]) : c ? _t("общий календарь: день {0}, {1}", c.d + 1, CV.SEASONS[Math.floor(c.d / 7) % 4].n) : _t("сезоны по календарю"));
      $('[data-clockoff]').classList.toggle('hidden', !c);
      setTimeout(now, 1000);
    }
    now();
    async function worldCmd(kind, val, text) {
      const hours = +$('[data-hours]').value;
      if (where === 'me') {
        if (!inGame()) { CV.sfx('bad'); return ui.toast(_t("Сначала зайди в игру — тогда можно менять погоду, время и сезон у себя"), '#c24470'); }
        if (kind === 'time' && clock()) { CV.sfx('bad'); return ui.toast(_t("Сейчас включены общие часы — время меняется только у всех сразу"), '#c24470'); }
        if (kind === 'season' && CV.worldSeason()) { CV.sfx('bad'); return ui.toast(_t("Сейчас сезон стоит у всех — сначала верни сезоны по календарю"), '#c24470'); }
        const bad = kind === 'weather' ? setWeather(val, hours) : kind === 'season' ? (setSeason(val), '') : (setTime(val), '');
        if (bad) { CV.sfx('bad'); return ui.toast(bad, '#c24470'); }
        CV.sfx('ok'); return ui.toast(_t("У тебя: {0}", text), '#3d8a2a');
      }
      m.el.querySelectorAll('.adm-world button').forEach(b => b.disabled = true);
      const r = await net.admin.world(kind, val, hours);
      m.el.querySelectorAll('.adm-world button').forEach(b => b.disabled = false);
      if (!r || !r.ok) { CV.sfx('bad'); return ui.toast(err(r), '#c24470'); }
      CV.sfx('ok'); ui.toast(_t("У всех игроков: {0}", text), '#3d8a2a');
    }
    m.el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => worldCmd('weather', b.dataset.w, WEATHER()[b.dataset.w]));
    m.el.querySelectorAll('[data-time]').forEach(b => b.onclick = () => worldCmd('time', +b.dataset.time, hm(+b.dataset.time)));
    $('[data-settime]').onclick = () => { const t = +$('[data-hh]').value * 60; worldCmd('time', t, hm(t)); };
    $('[data-clockoff]').onclick = () => { where = 'all'; m.el.querySelectorAll('[data-where]').forEach(x => x.classList.toggle('orange', x.dataset.where === 'all')); worldCmd('clock', 'off', _t("общие часы выключены")); };
    m.el.querySelectorAll('[data-se]').forEach(b => b.onclick = () => worldCmd('season', b.dataset.se, b.dataset.se === 'auto' ? _t("сезоны по календарю") : SEASON()[b.dataset.se]));

    /* --- игроки --- */
    async function load() {
      list.innerHTML = `<p class="hint">${_t("Загрузка…")}</p>`;
      const r = await net.admin.players(inp.value.trim());
      if (!m.wrap.isConnected) return;
      if (!r || !r.ok) { list.innerHTML = `<p class="hint">${esc(err(r))}</p>`; return; }
      rows = r.rows || []; draw();
    }
    function draw() {
      if (!rows.length) { list.innerHTML = `<p class="hint">${_t("Никого не нашлось")}</p>`; return; }
      list.innerHTML = rows.map(p => `
        <div class="adm-row${p.banned ? ' ban' : ''}${openId === p.id ? ' open' : ''}" data-id="${esc(p.id)}">
          <div class="adm-head"><b class="px">${esc(p.nick)}</b>${p.admin ? `<span class="adm-tag">${_t("админ")}</span>` : ''}${p.banned ? `<span class="adm-tag red">${_t("бан")}</span>` : ''}${p.muted_until ? `<span class="adm-tag orange">${_t("мут до {0}", esc(when(p.muted_until)))}</span>` : ''}
            <small>${_t("рекорд {0} · хакатон {1} · с {2} · игра {3}", p.score == null ? '—' : p.score, p.hack == null ? '—' : p.hack, day(p.ts), day(p.save_ts))}${p.banned && p.ban_reason ? ' · ' + esc(_t("Причина: {0}", p.ban_reason)) : ''}${p.muted_until && p.mute_reason ? ' · ' + esc(_t("Причина: {0}", p.mute_reason)) : ''}</small></div>
          ${openId === p.id && !p.admin ? acts(p) : ''}
        </div>`).join('');
      list.querySelectorAll('.adm-head').forEach(h => h.onclick = () => { const id = h.parentNode.dataset.id; openId = openId === id ? null : id; ask = null; draw(); });
      list.querySelectorAll('[data-a]').forEach(b => b.onclick = () => step(b.dataset.a));
      const f = list.querySelector('.adm-ask input'); if (f) { f.focus(); f.onkeydown = e => { if (e.key === 'Enter') { step(ask); e.stopPropagation(); } }; }
    }
    function acts(p) {
      const L = LABEL(), ok = `<button class="btn orange px" data-a="${ask}">${ask === 'pass' || ask === 'nick' ? _t("Сохранить") : _t("Да")}</button><button class="btn px" data-a="cancel">${_t("Отмена")}</button>`;
      if (ask === 'pass' || ask === 'nick') return `<div class="adm-ask"><input class="px" data-v maxlength="${ask === 'pass' ? 64 : 14}" placeholder="${ask === 'pass' ? _t("Новый пароль") : _t("Новый ник")}" value="${ask === 'nick' ? esc(p.nick) : ''}">${ok}</div>`;
      if (ask === 'mute') return `<div class="adm-ask"><select data-min>${MUTES().map(([v, n]) => `<option value="${v}"${v === 60 ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select><input class="px" data-why maxlength="120" placeholder="${_t("Причина (видна игроку)")}">${ok}</div>`;
      if (ask === 'ban') return `<div class="adm-ask"><input class="px" data-why maxlength="120" placeholder="${_t("Причина (видна игроку)")}">${ok}</div>`;
      if (ask) return `<div class="adm-ask"><span>${_t("Точно? «{0}» для {1}", esc(L[ask]), esc(p.nick))}</span>${ok}</div>`;
      return `<div class="adm-acts">
        <button class="btn px" data-a="${p.banned ? 'unban' : 'ban'}">${esc(L[p.banned ? 'unban' : 'ban'])}</button>
        <button class="btn px" data-a="${p.muted_until ? 'unmute' : 'mute'}">${esc(L[p.muted_until ? 'unmute' : 'mute'])}</button>
        <button class="btn px" data-a="clear">${esc(L.clear)}</button>
        <button class="btn px" data-a="pass">${esc(L.pass)}</button>
        <button class="btn px" data-a="nick">${esc(L.nick)}</button>
        <button class="btn px adm-del" data-a="delete">${esc(L.delete)}</button></div>`;
    }
    async function step(a) {
      CV.sfx('click');
      if (a === 'cancel') { ask = null; return draw(); }
      if (ask !== a) { ask = a; return draw(); } // первый раз — спросить подтверждение, срок или значение
      const p = rows.find(x => x.id === openId);
      const v = list.querySelector('[data-v]'), mn = list.querySelector('[data-min]'), why = list.querySelector('[data-why]');
      const arg = v ? v.value : mn ? mn.value : null;
      list.querySelectorAll('button').forEach(b => b.disabled = true);
      const r = await net.admin.act(p.id, a, arg, why ? why.value.trim() : null);
      if (!m.wrap.isConnected) return;
      if (!r || !r.ok) { CV.sfx('bad'); ui.toast(err(r), '#c24470'); list.querySelectorAll('button').forEach(b => b.disabled = false); return; }
      CV.sfx('ok'); ui.toast(DONE()[a] + (a === 'pass' ? ': ' + arg : ''), '#3d8a2a');
      ask = null; if (a === 'delete') openId = null;
      load();
    }
    async function journal() {
      logEl.innerHTML = `<p class="hint">${_t("Загрузка…")}</p>`;
      const r = await net.admin.journal();
      if (!m.wrap.isConnected) return;
      if (!r || !r.ok) { logEl.innerHTML = `<p class="hint">${esc(err(r))}</p>`; return; }
      const L = r.rows || [];
      logEl.innerHTML = L.length ? `<ul class="adm-journal">${L.map(x => `<li><small>${esc(when(x.ts))}</small> <b>${esc(x.admin_nick || '?')}</b> ${line(x)}</li>`).join('')}</ul>` : `<p class="hint">${_t("Пока пусто")}</p>`;
    }
    // запись журнала: «ban · причина», «mute 60 · причина», «nick → Новый», «world weather rain 3», «world time 1260»
    function line(x) {
      const a = String(x.act || ''), [head, why] = a.split(' · '), w = head.split(' ');
      if (w[0] === 'world') return esc(w[1] === 'time' ? _t("поставил общие часы: {0}", hm(+w[2])) : w[1] === 'clock' ? _t("выключил общие часы") : w[1] === 'season' ? (w[2] === 'auto' ? _t("вернул сезоны по календарю") : _t("поставил сезон у всех: {0}", SEASON()[w[2]] || w[2])) : _t("поменял погоду у всех: {0}", WEATHER()[w[2]] || w[2]));
      let t = esc(ACT()[w[0]] || head) + ' <b>' + esc(x.target_nick || '') + '</b>';
      if (w[0] === 'nick') t += ' → ' + esc(head.slice(7));
      if (w[0] === 'mute') t += ' · ' + esc((MUTES().find(([v]) => v === +w[1]) || [0, _t("{0} мин", w[1])])[1]);
      if (why) t += ' · ' + esc(why);
      return t;
    }
    if (solo) {
      // одиночная сборка: только мир у себя — игроков, журнала и «у всех» нет
      ['pl', 'log'].forEach(p => { const b = m.el.querySelector(`[data-t="${p}"]`), pn = m.el.querySelector(`[data-p="${p}"]`); if (b) b.remove(); if (pn) pn.remove(); });
      const all = m.el.querySelector('[data-where="all"]'); if (all) all.remove();
      m.el.querySelectorAll('.hint').forEach(h => { if (/журнал|у всех/.test(h.textContent)) h.remove(); });
      const nowEl = m.el.querySelector('[data-now]'); if (nowEl) nowEl.remove();
      const clk = m.el.querySelector('[data-clockoff]'); if (clk) clk.remove();
      where = 'me';
      const me = m.el.querySelector('[data-where="me"]'); if (me) me.classList.add('orange');
      m.el.querySelector('[data-t="world"]').click();
      return;
    }
    load();
  }
  CV.admin = { open, world, kicked, muted, setWeather, setTime, setSeason, clock };
})();
