/* CapEdu Valley — чат игроков. Открывается клавишей T или из паузы «Чат игроков».
   Сообщения хранятся на сервере (supabase/chat.sql). Пока окно открыто, список обновляется раз в 4 секунды.
   В одиночном режиме и без входа в аккаунт чат не работает: сообщения нужны аккаунту, а не устройству. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;

  const ERR = {
    wrong: _t("Войди в аккаунт, чтобы писать в чат"),
    banned: _t("Аккаунт заблокирован, чат недоступен"),
    muted: _t("Тебя временно заглушили в чате"),
    slow: _t("Подожди пару секунд перед следующим сообщением"),
    bad_text: _t("Сообщение пустое или длиннее 200 символов"),
    net: _t("Нет связи с сервером. Проверь интернет"),
  };
  const LIMIT = 80; // сколько сообщений держим в окне

  let m = null, timer = 0, msgs = [];

  const fmt = ts => { const d = new Date(ts); return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };

  function render() {
    if (!m) return;
    const box = m.el.querySelector('[data-list]');
    const me = CV.net.acc && CV.net.acc.nick;
    box.innerHTML = msgs.length
      ? msgs.map(x => `<li class="${x.nick === me ? 'me' : ''}"><b>${esc(x.nick)}</b> <small>${esc(fmt(x.ts))}</small><p>${esc(x.body)}</p></li>`).join('')
      : `<li class="empty">${_t("Пока тихо. Напиши первым!")}</li>`;
    box.scrollTop = box.scrollHeight;
  }

  async function load() {
    const r = await CV.net.chatList();
    if (!m || !Array.isArray(r)) return;
    msgs = r.slice().reverse().slice(-LIMIT); // сервер отдаёт новые первыми
    render();
  }

  function stop() { clearInterval(timer); timer = 0; m = null; msgs = []; }

  function open() {
    if (m) return;
    if (!CV.net || CV.net.mode !== 'supa') {
      ui.toast(_t("Чат работает в мультиплеере: выбери режим в настройках"), '#b5653a');
      return;
    }
    m = ui.open('chat', `
      <h3 class="px">${_t("Чат игроков")}</h3>
      <ul class="chat-list" data-list></ul>
      <form class="chat-form" data-form>
        <input data-in maxlength="200" autocomplete="off" placeholder="${_t("Напиши сообщение…")}">
        <button class="btn orange px" type="submit">${_t("Отправить")}</button>
      </form>
      <p class="hint" data-note></p>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`, { onClose: stop });

    const form = m.el.querySelector('[data-form]');
    const inp = m.el.querySelector('[data-in]');
    const note = m.el.querySelector('[data-note]');
    if (!CV.net.acc) { inp.disabled = true; note.textContent = ERR.wrong; }

    form.onsubmit = async e => {
      e.preventDefault();
      const text = inp.value.trim();
      if (!text || !CV.net.acc) return;
      inp.disabled = true;
      const r = await CV.net.chatSend(text);
      if (!m) return;
      inp.disabled = !CV.net.acc;
      if (r && r.ok) { inp.value = ''; note.textContent = ''; load(); }
      else note.textContent = ERR[r && r.err] || ERR.net;
      inp.focus();
    };
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    setTimeout(() => inp.focus(), 0);

    load();
    timer = setInterval(() => { if (!document.hidden) load(); }, 4000);
  }

  CV.chat = { open };
})();
