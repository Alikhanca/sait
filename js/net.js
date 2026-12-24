/* CapEdu Valley — аккаунты и общая таблица лидеров.
   1) Игра открыта как артефакт Claude — база артефакта (db), аккаунт = аккаунт Claude.
   2) Игра на GitHub Pages и в js/config.js заданы url и key Supabase — аккаунты с ником и паролем.
   3) Иначе (файл с диска, ключей нет) всё остаётся на этом устройстве.
   Ник у каждого аккаунта свой: второй аккаунт с таким же ником создать нельзя. */
(function () {
  const CV = window.CV;
  const net = (CV.net = { mode: 'local', ready: false, rows: [], uid: null, acc: null, canLogin: false, listeners: [], hackReady: false, hackRows: [], ghostRows: [] });
  let db = null;
  net.withQuiz = (kind, bank, play) => play(null);

  const clean = d => {
    const nick = typeof d.nick === 'string' ? d.nick.trim().slice(0, 16) : '';
    const score = Number(d.score);
    if (!nick || !Number.isFinite(score) || score < 0) return null;
    return { nick, score: Math.min(Math.round(score), 1e7), dir: typeof d.dir === 'string' ? d.dir : '' };
  };
  const emit = () => net.listeners.forEach(f => { try { f(); } catch (e) { /* */ } });
  net.onChange = f => net.listeners.push(f);

  function ghost(id, x) {
    if (!x || typeof x.nick !== 'string' || !x.levels || typeof x.levels !== 'object') return null;
    const levels = {};
    for (const level of CV.codeGarden?.LEVELS || []) {
      const g = x.levels[level.id];
      if (CV.codeGarden.validGhost(level, g)) levels[level.id] = { len:g.len, h:g.h, acts:g.acts };
    }
    return { id, nick: x.nick.trim().slice(0, 16) || _t("Игрок"), levels };
  }

  net.parseGhost = ghost;

  /* ---------- ник: те же правила, что в supabase/accounts.sql ---------- */
  net.normNick = n => String(n || '').trim().replace(/\s+/g, ' ');
  // ключ уникальности: без регистра, похожие кириллические буквы приравнены к латинским (А/A, К/K, О/O …)
  const FROM = 'аеорсхувкмнтіёһ', TO = 'aeopcxybkmhtieh';
  net.nickKey = n => [...net.normNick(n).toLowerCase()].map(c => { const i = FROM.indexOf(c); return i < 0 ? c : TO[i]; }).join('');
  const RESERVED = ['ментор', 'mentor', 'капитан', 'аким', 'игрок'].map(net.nickKey);
  net.nickErr = function (raw) {
    const n = net.normNick(raw);
    if (n.length < 2) return _t("Ник слишком короткий: нужно хотя бы 2 символа");
    if (n.length > 14) return _t("Ник слишком длинный: не больше 14 символов");
    if (!/^[A-Za-z0-9А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі _.-]+$/.test(n)) return _t("В нике можно буквы, цифры, пробел, точку, _ и -");
    if (/^[ _.-]|[ _.-]$/.test(n)) return _t("Ник не может начинаться или заканчиваться знаком");
    const k = net.nickKey(n);
    if (RESERVED.some(r => k.startsWith(r)) || k === net.nickKey('ты')) return _t("Этот ник занят игрой, выбери другой");
    return '';
  };

  /* ---------- прогресс в аккаунте: отправка не чаще раза в 15 секунд ---------- */
  function saver(write) {
    let pend = null, tmr = 0, last = '';
    const flush = keep => {
      clearTimeout(tmr); tmr = 0;
      if (!pend) return Promise.resolve();
      const body = JSON.stringify(pend); pend = null;
      if (body === last) return Promise.resolve();
      last = body;
      return write(body, keep).catch(() => { last = ''; });
    };
    addEventListener('pagehide', () => flush(true));
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });
    return {
      push(st) { pend = st; if (!tmr) tmr = setTimeout(flush, 15000); },
      flush, reset() { pend = null; last = ''; clearTimeout(tmr); tmr = 0; },
    };
  }
  // из двух сохранений берётся более позднее; локальное, привязанное к другому аккаунту, не считается
  function newer(remote, uid) {
    if (!CV.validSave(remote)) return null;
    const local = CV.load();
    if (local && local.acc === uid && (local.saved || 0) >= (remote.saved || 0)) return null;
    remote.acc = uid;
    CV.putSave(remote);
    return remote;
  }

  /* ---------- Supabase (GitHub Pages) ---------- */
  function supa(cfg) {
    net.mode = 'supa'; net.canLogin = true;
    const base = cfg.url.replace(/\/+$/, '') + '/rest/v1/';
    // новый publishable-ключ (sb_publishable_…) передаётся только в apikey; старый JWT-ключ — ещё и в Authorization
    const H = { apikey: cfg.key, 'Content-Type': 'application/json' };
    if (!/^sb_publishable_/.test(cfg.key)) H.Authorization = 'Bearer ' + cfg.key;
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
    // аккаунт: id (виден в таблице, чтобы подсветить «тебя») и секрет (выдаёт сервер после входа)
    let acc = null;
    try { acc = JSON.parse(localStorage.getItem('cv-acc')); } catch (e) { acc = null; }
    if (!acc || !UUID.test(acc.id || '') || typeof acc.secret !== 'string' || typeof acc.nick !== 'string') acc = null;
    const setAcc = a => {
      acc = a;
      if (a) localStorage.setItem('cv-acc', JSON.stringify(a)); else localStorage.removeItem('cv-acc');
      net.acc = a ? { nick: a.nick, admin: !!a.admin } : null; net.uid = a ? a.id : null;
      emit();
    };
    net.acc = acc ? { nick: acc.nick, admin: !!acc.admin } : null; net.uid = acc ? acc.id : null;

    const get = async path => { const r = await fetch(base + path, { headers: H, cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const call = async (fn, body, keepalive, signal) => {
      const r = await fetch(base + 'rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body), keepalive: !!keepalive, signal });
      if (!r.ok) throw new Error(r.status);
      const t = await r.text();
      return t ? JSON.parse(t) : null;
    };
    async function pull() {
      try {
        const [sc, hk, gh] = await Promise.all([
          get('verified_scores?select=id,nick,score,dir&order=score.desc&limit=30'),
          get('verified_hack?select=id,nick,score,week&order=score.desc&limit=60'),
          get('ghosts_public?select=id,nick,levels&limit=60'),
        ]);
        net.rows = sc.map(d => { const c = clean(d); return c && Object.assign({ id: d.id }, c); }).filter(Boolean);
        net.hackRows = hk.map(d => { const c = clean(d); return c && typeof d.week === 'string' ? { id: d.id, nick: c.nick, score: c.score, week: d.week.slice(0, 10) } : null; }).filter(Boolean);
        net.ghostRows = gh.map(d => ghost(d.id, d)).filter(Boolean);
        net.ready = net.hackReady = true;
        emit();
      } catch (e) { /* нет сети — остаётся то, что уже загружено, или локальная таблица */ }
    }
    // статус аккаунта (админ, мут, бан) и состояние мира от админов: общие часы, сезон и погода у всех игроков
    async function watch() {
      try { const w = await get('world_public?select=*'); if (w && w[0] && CV.admin) CV.admin.world(w[0]); } catch (e) { /* admin.sql не установлен */ }
      if (!acc) return;
      let r = null;
      try { r = await call('my_status', { p_id: acc.id, p_secret: acc.secret }); } catch (e) { return; }
      if (!r || !acc) return;
      if (r.err === 'banned' || r.err === 'wrong') { // заблокирован или пароль сменили — выходим из аккаунта
        S.reset(); setAcc(null); CV.clearSave();
        if (CV.admin) CV.admin.kicked(r.err, r.reason);
        return;
      }
      if (!r.ok) return;
      if (!!r.admin !== !!acc.admin) setAcc(Object.assign({}, acc, { admin: !!r.admin }));
      net.mute = r.muted_until ? { until: r.muted_until, reason: r.mute_reason || '' } : null;
      if (CV.admin) CV.admin.muted(net.mute);
    }
    pull(); watch();
    setInterval(() => { if (!document.hidden) { pull(); watch(); } }, 30000);

    const ERR = {
      taken: _t("Этот ник уже занят. Если это твой аккаунт — нажми «Войти»"),
      bad_nick: _t("Такой ник нельзя: 2–14 символов, буквы, цифры, пробел, . _ -"),
      bad_pass: _t("Пароль: от 4 до 64 символов"),
      wrong: _t("Неверный ник или пароль"),
      locked: _t("Слишком много неверных паролей. Подожди 5 минут"),
      banned: _t("Этот аккаунт заблокирован админом игры"),
      reason: _t("Причина: {0}"),
      net: _t("Нет связи с сервером. Проверь интернет"),
      bad_email: _t("Почта не похожа на адрес: например, name@mail.ru"),
      code: _t("Неверный код. Проверь письмо и попробуй ещё раз"),
      expired: _t("Код истёк. Запроси новый"),
      tries: _t("Слишком много неверных кодов. Запроси новый через минуту"),
    };
    const S = saver((body, keep) => acc ? call('save_progress', { p_id: acc.id, p_secret: acc.secret, p_save: JSON.parse(body) }, keep).then(ok => {
      if (!ok) { CV.ui.toast(_t("Сервер отклонил сохранение. Проверь прогресс.")); throw Error('save rejected'); }
    }) : Promise.resolve());

    net.register = async function (nick, pass) {
      const bad = net.nickErr(nick); if (bad) return { err: bad };
      if (String(pass || '').length < 4) return { err: ERR.bad_pass };
      // старый id этого устройства: его прежний рекорд перейдёт в новый аккаунт
      const oid = localStorage.getItem('cv-net-id'), osec = localStorage.getItem('cv-net-secret');
      try {
        const r = await call('register', Object.assign({ p_nick: net.normNick(nick), p_pass: String(pass) }, UUID.test(oid || '') && osec ? { p_old_id: oid, p_old_secret: osec } : {}));
        if (!r || !r.ok) return { err: ERR[r && r.err] || ERR.net };
        localStorage.removeItem('cv-net-id'); localStorage.removeItem('cv-net-secret');
        S.reset(); setAcc({ id: r.id, secret: r.secret, nick: r.nick });
        setTimeout(pull, 300);
        return { ok: true, nick: r.nick };
      } catch (e) { return { err: ERR.net }; }
    };
    net.login = async function (nick, pass) {
      if (!net.normNick(nick) || !pass) return { err: ERR.wrong };
      try {
        const r = await call('login', { p_nick: net.normNick(nick), p_pass: String(pass) });
        if (r && r.err === 'banned' && r.reason) return { err: ERR.banned + '. ' + ERR.reason.replace('{0}', r.reason) };
        if (!r || !r.ok) return { err: ERR[r && r.err] || ERR.net };
        S.reset(); setAcc({ id: r.id, secret: r.secret, nick: r.nick, admin: !!r.admin });
        const rs = CV.validSave(r.save) ? Object.assign(r.save, { acc: r.id, name: r.nick }) : null, l = CV.load();
        // на устройстве игра без аккаунта, а в аккаунте своя: молча не затираем — пусть игрок выберет
        if (rs && l && !l.acc) return { ok: true, nick: r.nick, hasSave: true, conflict: { local: l, remote: rs } };
        if (rs) { if (!(l && l.acc === r.id && (l.saved || 0) >= (rs.saved || 0))) CV.putSave(rs); } // своё более свежее — оставляем
        else if (l && l.acc && l.acc !== r.id) CV.clearSave();
        return { ok: true, nick: r.nick, hasSave: !!rs };
      } catch (e) { return { err: ERR.net }; }
    };
    net.logout = async function () {
      await S.flush();
      S.reset(); setAcc(null); CV.clearSave();
    };
    net.pushSave = st => { if (acc && st && st.acc === acc.id) S.push(st); };
    net.flushSave = () => S.flush();
    // перед «Продолжить»: если на другом устройстве игра ушла дальше — берём то сохранение
    net.syncSave = async function () {
      if (!acc) return null;
      try {
        const r = await Promise.race([call('load_progress', { p_id: acc.id, p_secret: acc.secret }), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
        if (r && r.err === 'wrong') { setAcc(null); return null; } // аккаунт удалён или секрет устарел
        if (r && r.ok && r.nick !== acc.nick) setAcc(Object.assign({}, acc, { nick: r.nick }));
        return r && r.ok ? newer(r.save, acc.id) : null;
      } catch (e) { return null; }
    };
    // админ игры: права выдаёт владелец базы (supabase/admin.sql), сервер проверяет их при каждом действии
    const asAdmin = async (fn, body) => {
      if (!acc) return { err: 'denied' };
      try { return (await call(fn, Object.assign({ p_id: acc.id, p_secret: acc.secret }, body))) || { err: 'net' }; } catch (e) { return { err: 'net' }; }
    };
    net.admin = {
      players: q => asAdmin('admin_players', { p_q: String(q || '') }),
      act: (target, act, arg, reason) => asAdmin('admin_action', { p_target: target, p_act: act, p_arg: arg == null ? null : String(arg), p_reason: reason || null }).then(r => { if (r && r.ok) setTimeout(pull, 300); return r; }),
      world: (kind, val, hours) => asAdmin('admin_world', { p_kind: kind, p_val: String(val), p_hours: hours || 3 }).then(r => { if (r && r.ok) setTimeout(watch, 300); return r; }),
      journal: () => asAdmin('admin_journal', {}),
    };
    // почта для восстановления: её указывает сам игрок, наружу уходит только маска (a***@mail.ru)
    net.setEmail = async function (email) {
      if (!acc) return { err: 'wrong' };
      try {
        const r = await call('set_email', { p_id: acc.id, p_secret: acc.secret, p_email: String(email || '') });
        if (!r || !r.ok) return { err: ERR[r && r.err] || ERR.net };
        return { ok: true, has_email: !!r.has_email, masked: r.masked || null };
      } catch (e) { return { err: ERR.net }; }
    };
    net.accountEmail = async function () {
      if (!acc) return null;
      try { const r = await call('account_email', { p_id: acc.id, p_secret: acc.secret }); return r && r.ok ? r : null; } catch (e) { return null; }
    };
    // код на почту: отвечаем одинаково, есть такой игрок или нет (ответ всегда ok)
    net.recoverRequest = async function (nick) {
      const n = net.normNick(nick);
      if (!n) return { err: ERR.wrong };
      try {
        const r = await fetch(cfg.url.replace(/\/+$/, '') + '/functions/v1/recovery', { method: 'POST', headers: H, body: JSON.stringify({ nick: n }) });
        return r.ok ? { ok: true } : { err: ERR.net };
      } catch (e) { return { err: ERR.net }; }
    };
    net.recoverReset = async function (nick, code, pass) {
      const n = net.normNick(nick);
      if (!n || !String(code || '').trim()) return { err: ERR.code };
      if (String(pass || '').length < 4) return { err: ERR.bad_pass };
      try {
        const r = await call('recovery_reset', { p_nick: n, p_code: String(code).trim(), p_pass: String(pass) });
        return r && r.ok ? { ok: true } : { err: ERR[r && r.err] || ERR.net };
      } catch (e) { return { err: ERR.net }; }
    };
    const send = (fn, body) => acc ? call(fn, Object.assign({ p_id: acc.id, p_secret: acc.secret }, body)).then(() => { setTimeout(pull, 300); return true; }, () => false) : Promise.resolve(false);
    // The RPC accepts ordered choices only. No save, total, nickname or client clock.
    net.withQuiz = async (kind, bank, play) => {
      if (!acc) return play(null);
      const user = acc, state = CV.state, ui = CV.ui;
      const auth = { p_id: user.id, p_secret: user.secret };
      const loading = ui.open('ask', '<p>' + _t("Загружаем вопросы…") + '</p>', { closable: false });
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6500);
      let round = null;
      try {
        const data = await call('start_quiz', { ...auth, p_kind: kind }, false, ctrl.signal);
        if (data?.err === 'slow') {
          ui.toast(({ en:'Too many attempts. Try again in a minute.', kk:'Әрекет тым көп. Бір минуттан кейін қайталаңыз.' })[document.documentElement.lang] || 'Слишком много попыток. Повтори через минуту.');
          return;
        }
        if (!data || !data.id || data.deck.length !== (kind === 'demo' ? 3 : bank.length)) throw Error('deck');
        const questions = data.deck.map(({ idx, opts }) => {
          const q = bank[idx], o = opts.map(x => _t(x));
          if (o.length !== q.o.length || !q.o.every(x => o.includes(x))) throw Error('bank mismatch');
          return { ...q, o, a: o.indexOf(q.o[0]) };
        });
        const answers = [];
        let sent = false;
        round = { questions, answers, async finish() {
          if (sent || acc !== user || !answers.length) return;
          sent = true;
          try {
            const result = await call('finish_quiz', { ...auth, p_round: data.id, p_answers: answers });
            if (!result?.ok) throw Error('round');
            await pull();
          } catch {
            ui.toast(_t("Сервер не подтвердил результат. Он остался на устройстве."));
          }
        } };
      } catch {
        ui.toast(_t("Сервер недоступен. Играем без записи в рейтинг."));
      } finally {
        clearTimeout(timer);
        ui.close(loading);
      }
      if (user === acc && state === CV.state) play(round);
    };
    net.ghostSubmit = (nick, levels) => send('submit_ghost', { p_nick: String(nick).slice(0, 16), p_levels: JSON.parse(JSON.stringify(levels)) });
    // чат: отправка от имени аккаунта, чтение последних 50 сообщений (supabase/chat.sql)
    net.chatSend = async function (text) {
      if (!acc) return { err: 'wrong' };
      try { return (await call('chat_send', { p_id: acc.id, p_secret: acc.secret, p_text: String(text || '') })) || { err: 'net' }; } catch (e) { return { err: 'net' }; }
    };
    net.chatList = async function () {
      try { return await get('chat_public?select=id,nick,body,ts&order=id.desc&limit=50'); } catch (e) { return null; }
    };
    emit();
  }

  /* ---------- артефакт Claude: аккаунт = аккаунт Claude, ник занимается в players/{uid} ---------- */
  let S2 = null;
  async function claudeAcc() {
    net.mode = 'claude';
    try {
      const me = await db.collection('players').doc(net.uid).get();
      const d = me.exists ? me.data() : null;
      if (d && typeof d.nick === 'string') net.acc = { nick: d.nick };
    } catch (e) { /* */ }
    const saveRef = db.collection('data/users/' + net.uid).doc('save');
    S2 = saver(body => saveRef.set({ s: body, ts: Date.now() }));
    net.pushSave = st => { if (st && st.acc === net.uid) S2.push(st); };
    net.flushSave = () => S2.flush();
    net.syncSave = async function () {
      try {
        const snap = await saveRef.get();
        if (!snap.exists) return null;
        return newer(JSON.parse(snap.data().s), net.uid);
      } catch (e) { return null; }
    };
    emit();
    if (!CV.hasSave()) net.syncSave().then(s => { if (s) emit(); });
  }
  // занять ник за этим аккаунтом; если он уже чужой — отказ
  net.claim = async function (raw) {
    const bad = net.nickErr(raw); if (bad) return { err: bad };
    const nick = net.normNick(raw);
    if (net.mode !== 'claude') return { ok: true, nick };
    const key = net.nickKey(nick);
    try {
      const q = await db.collection('players').where('key', '==', key).limit(5).get();
      if (q.docs.some(d => d.id !== net.uid)) return { err: _t("Этот ник уже занят другим игроком") };
      await db.collection('players').doc(net.uid).set({ nick, key, ts: Date.now() });
      net.acc = { nick }; emit();
      return { ok: true, nick };
    } catch (e) { return { err: _t("Нет связи с базой. Попробуй ещё раз") }; }
  };

  async function init() {
    if (CV.solo) return; // одиночная игра: сервер не нужен, всё хранится на устройстве
    if (!window.claude || typeof window.claude.use !== 'function') {
      const cfg = CV.SUPABASE;
      if (cfg && /^https:\/\/[^/]+/.test(cfg.url || '') && cfg.key) supa(cfg);
      return;
    }
    try {
      db = await window.claude.use('db');
      const user = await window.claude.use('user');
      if (!db || !user) return;
      net.uid = await user.id();
      claudeAcc();
      const failSafe = setTimeout(() => { /* нет ответа — остаёмся на локальной таблице */ }, 10000);
      db.collection('scores').orderBy('score', 'desc').limit(30).onSnapshot(snap => {
        clearTimeout(failSafe);
        net.rows = snap.docs.map(d => { const c = clean(d.data()); return c && Object.assign({ id: d.id }, c); }).filter(Boolean);
        net.ready = true;
        emit();
      }, () => { clearTimeout(failSafe); });
      // хакатон недели: лучший результат игрока за неделю
      db.collection('hack').orderBy('score', 'desc').limit(60).onSnapshot(snap => {
        net.hackRows = snap.docs.map(d => {
          const x = d.data(), c = clean(x);
          return c && typeof x.week === 'string' ? { id: d.id, nick: c.nick, score: c.score, week: x.week.slice(0, 10) } : null;
        }).filter(Boolean);
        net.hackReady = true; emit();
      }, () => {});
      // призраки Код-сада: лучшие забеги игроков по уровням
      db.collection('ghosts').limit(60).onSnapshot(snap => {
        net.ghostRows = snap.docs.map(d => ghost(d.id, d.data())).filter(Boolean);
        emit();
      }, () => {});
    } catch (e) { /* остаёмся на локальной таблице */ }
  }

  /* лучший результат игрока: один документ на человека, перезаписывается только рекордом */
  net.submit = async function (nick, score, dir) {
    if (!db || !net.uid) return false;
    try {
      const ref = db.collection('scores').doc(net.uid);
      const snap = await ref.get();
      const old = snap.exists ? clean(snap.data()) : null;
      if (old && old.score >= score && old.nick === nick) return true;
      await ref.set({ nick: String(nick).slice(0, 16), score: Math.max(score, old ? old.score : 0), dir: String(dir || ''), ts: Date.now() });
      return true;
    } catch (e) { return false; }
  };

  net.hackSubmit = async function (nick, score, week) {
    if (!db || !net.uid) return false;
    try {
      const ref = db.collection('hack').doc(net.uid);
      const snap = await ref.get();
      const old = snap.exists ? snap.data() : null;
      if (old && old.week === week && Number(old.score) >= score) return true;
      await ref.set({ nick: String(nick).slice(0, 16), score: Math.min(Math.round(score), 1e6), week, ts: Date.now() });
      return true;
    } catch (e) { return false; }
  };
  net.ghostSubmit = async function (nick, levels) {
    if (!db || !net.uid) return false;
    try { await db.collection('ghosts').doc(net.uid).set({ nick: String(nick).slice(0, 16), levels: JSON.parse(JSON.stringify(levels)), ts: Date.now() }); return true; } catch (e) { return false; }
  };
  // без сервера ник проверяется только по правилам, прогресс хранится на устройстве
  net.pushSave = () => {};
  net.flushSave = () => Promise.resolve();
  net.syncSave = () => Promise.resolve(null);

  CV.saveReady.then(() => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true });
    else init();
  });
})();
