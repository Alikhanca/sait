/* CapEdu Valley — админ-панель для онлайн-версии (Supabase). Открывается из окна аккаунта, если аккаунт — админ.
   Права выдаёт владелец базы (supabase/admin.sql), а сервер проверяет их при каждом действии:
   подделать кнопку в браузере бесполезно. С аккаунтами других админов ничего сделать нельзя. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;
  const ERR = () => ({
    denied: _t("Нет прав админа. Попроси владельца базы выдать их"),
    not_found: _t("Игрок не найден"),
    protected: _t("Это админ: его можно изменить только в базе"),
    bad_pass: _t("Пароль: от 4 до 64 символов"),
    bad_nick: _t("Такой ник нельзя: 2–14 символов, буквы, цифры, пробел, . _ -"),
    taken: _t("Этот ник уже занят"),
    net: _t("Нет связи с сервером. Проверь интернет"),
  });
  const err = r => ERR()[r && r.err] || ERR().net;
  const LOC = () => ({ ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' })[document.documentElement.lang] || 'ru-RU';
  const day = t => t ? new Date(t).toLocaleDateString(LOC()) : '—';
  const DONE = () => ({ clear: _t("Рекорды убраны"), ban: _t("Игрок заблокирован"), unban: _t("Игрок разблокирован"), pass: _t("Пароль изменён"), nick: _t("Ник изменён"), delete: _t("Аккаунт удалён") });
  const ACT = () => ({ clear: _t("убрал рекорды"), ban: _t("заблокировал"), unban: _t("разблокировал"), pass: _t("сменил пароль"), nick: _t("сменил ник"), delete: _t("удалил аккаунт") });

  function open() {
    const net = CV.net;
    if (!net.admin || !net.acc || !net.acc.admin) return ui.toast(ERR().denied, '#c24470');
    const m = ui.open('ask admin', `
      <h3 class="px">${_t("Админ-панель")}</h3>
      <div class="tabs2"><button class="btn orange px" data-t="pl">${_t("Игроки")}</button><button class="btn px" data-t="log">${_t("Журнал")}</button></div>
      <div class="adm-pl">
        <div class="adm-find"><input class="px" maxlength="14" placeholder="${_t("Поиск по нику")}"><button class="btn px" data-find>${_t("Найти")}</button></div>
        <div class="adm-list"><p class="hint">${_t("Загрузка…")}</p></div>
      </div>
      <div class="adm-log hidden"></div>
      <p class="hint">${_t("Все действия записываются в журнал, его видят все админы.")}</p>
      <div class="row2"><button class="btn green px" data-x>${_t("Закрыть")}</button></div>`);
    const $ = s => m.el.querySelector(s);
    const list = $('.adm-list'), inp = $('.adm-find input'), logEl = $('.adm-log');
    let rows = [], openId = null, ask = null;
    $('[data-x]').onclick = () => { CV.sfx('click'); ui.close(m); };
    $('[data-find]').onclick = load;
    inp.onkeydown = e => { if (e.key === 'Enter') { load(); e.stopPropagation(); } };
    m.el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const log = b.dataset.t === 'log';
      m.el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('orange', x === b));
      $('.adm-pl').classList.toggle('hidden', log); logEl.classList.toggle('hidden', !log);
      if (log) journal();
    });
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
          <div class="adm-head"><b class="px">${esc(p.nick)}</b>${p.admin ? `<span class="adm-tag">${_t("админ")}</span>` : ''}${p.banned ? `<span class="adm-tag red">${_t("бан")}</span>` : ''}
            <small>${_t("рекорд {0} · хакатон {1} · с {2} · игра {3}", p.score == null ? '—' : p.score, p.hack == null ? '—' : p.hack, day(p.ts), day(p.save_ts))}</small></div>
          ${openId === p.id && !p.admin ? acts(p) : ''}
        </div>`).join('');
      list.querySelectorAll('.adm-head').forEach(h => h.onclick = () => { const id = h.parentNode.dataset.id; openId = openId === id ? null : id; ask = null; draw(); });
      list.querySelectorAll('[data-a]').forEach(b => b.onclick = () => step(b.dataset.a));
      const f = list.querySelector('.adm-ask input'); if (f) { f.focus(); f.onkeydown = e => { if (e.key === 'Enter') { step(ask); e.stopPropagation(); } }; }
    }
    function acts(p) {
      if (ask === 'pass' || ask === 'nick') return `<div class="adm-ask"><input class="px" maxlength="${ask === 'pass' ? 64 : 14}" placeholder="${ask === 'pass' ? _t("Новый пароль") : _t("Новый ник")}" value="${ask === 'nick' ? esc(p.nick) : ''}"><button class="btn orange px" data-a="${ask}">${_t("Сохранить")}</button><button class="btn px" data-a="cancel">${_t("Отмена")}</button></div>`;
      if (ask) return `<div class="adm-ask"><span>${_t("Точно? «{0}» для {1}", esc(label(ask)), esc(p.nick))}</span><button class="btn orange px" data-a="${ask}">${_t("Да")}</button><button class="btn px" data-a="cancel">${_t("Нет")}</button></div>`;
      return `<div class="adm-acts">
        <button class="btn px" data-a="clear">${esc(label('clear'))}</button>
        <button class="btn px" data-a="${p.banned ? 'unban' : 'ban'}">${esc(label(p.banned ? 'unban' : 'ban'))}</button>
        <button class="btn px" data-a="pass">${esc(label('pass'))}</button>
        <button class="btn px" data-a="nick">${esc(label('nick'))}</button>
        <button class="btn px adm-del" data-a="delete">${esc(label('delete'))}</button></div>`;
    }
    function label(a) { return { clear: _t("Убрать рекорды"), ban: _t("Заблокировать"), unban: _t("Разблокировать"), pass: _t("Новый пароль"), nick: _t("Сменить ник"), delete: _t("Удалить аккаунт") }[a]; }
    async function step(a) {
      CV.sfx('click');
      if (a === 'cancel') { ask = null; return draw(); }
      if (ask !== a) { ask = a; return draw(); } // первый раз — спросить подтверждение или значение
      const p = rows.find(x => x.id === openId);
      const f = list.querySelector('.adm-ask input'), arg = f ? f.value : null;
      list.querySelectorAll('button').forEach(b => b.disabled = true);
      const r = await net.admin.act(p.id, a, arg);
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
      logEl.innerHTML = L.length ? `<ul class="adm-journal">${L.map(x => `<li><small>${esc(new Date(x.ts).toLocaleString(LOC(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small> <b>${esc(x.admin_nick || '?')}</b> ${esc(ACT()[String(x.act).split(' ')[0]] || x.act)} <b>${esc(x.target_nick || '')}</b>${/^nick → /.test(x.act) ? ' → ' + esc(x.act.slice(7)) : ''}</li>`).join('')}</ul>` : `<p class="hint">${_t("Пока пусто")}</p>`;
    }
    load();
  }
  CV.admin = { open };
})();
