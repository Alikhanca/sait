/* CapEdu Valley — общая таблица лидеров.
   1) Игра открыта как артефакт Claude — база артефакта (db).
   2) Игра на GitHub Pages и в js/config.js заданы url и key Supabase — база Supabase.
   3) Иначе (файл с диска, ключей нет) таблица остаётся локальной. */
(function () {
  const CV = window.CV;
  const net = (CV.net = { ready: false, rows: [], uid: null, listeners: [], hackReady: false, hackRows: [], ghostRows: [] });
  let db = null;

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
    for (const k of ['1', '2', '3', '4']) {
      const g = x.levels[k];
      if (g && Number.isFinite(g.len) && Number.isFinite(g.h) && Array.isArray(g.acts) && g.acts.length <= 8 && g.acts.every(a => typeof a === 'string' && /^[wph.x]{12}$/.test(a))) levels[k] = { len: Math.max(1, Math.round(g.len)), h: Math.round(g.h), acts: g.acts };
    }
    return { id, nick: x.nick.trim().slice(0, 16) || 'Игрок', levels };
  }

  /* ---------- Supabase (GitHub Pages) ---------- */
  function supa(cfg) {
    const base = cfg.url.replace(/\/+$/, '') + '/rest/v1/';
    // новый publishable-ключ (sb_publishable_…) передаётся только в apikey; старый JWT-ключ — ещё и в Authorization
    const H = { apikey: cfg.key, 'Content-Type': 'application/json' };
    if (!/^sb_publishable_/.test(cfg.key)) H.Authorization = 'Bearer ' + cfg.key;
    // свой id (виден в таблице, чтобы подсветить «тебя») и секрет (знает только это устройство)
    const rnd = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
    let id = localStorage.getItem('cv-net-id'), secret = localStorage.getItem('cv-net-secret');
    if (!id || !/^[0-9a-f-]{36}$/.test(id)) { id = rnd(); localStorage.setItem('cv-net-id', id); }
    if (!secret || secret.length < 16) { secret = rnd() + rnd(); localStorage.setItem('cv-net-secret', secret); }
    net.uid = id;
    const get = async path => { const r = await fetch(base + path, { headers: H, cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const rpc = async (fn, body) => { const r = await fetch(base + 'rpc/' + fn, { method: 'POST', headers: H, body: JSON.stringify(body) }); if (!r.ok) throw new Error(r.status); return true; };
    async function pull() {
      try {
        const [sc, hk, gh] = await Promise.all([
          get('scores_public?select=id,nick,score,dir&order=score.desc&limit=30'),
          get('hack_public?select=id,nick,score,week&order=score.desc&limit=60'),
          get('ghosts_public?select=id,nick,levels&limit=60'),
        ]);
        net.rows = sc.map(d => { const c = clean(d); return c && Object.assign({ id: d.id }, c); }).filter(Boolean);
        net.hackRows = hk.map(d => { const c = clean(d); return c && typeof d.week === 'string' ? { id: d.id, nick: c.nick, score: c.score, week: d.week.slice(0, 10) } : null; }).filter(Boolean);
        net.ghostRows = gh.map(d => ghost(d.id, d)).filter(Boolean);
        net.ready = net.hackReady = true;
        emit();
      } catch (e) { /* нет сети — остаётся то, что уже загружено, или локальная таблица */ }
    }
    pull();
    setInterval(() => { if (!document.hidden) pull(); }, 30000);
    const send = (fn, body) => rpc(fn, Object.assign({ p_id: id, p_secret: secret }, body)).then(() => { setTimeout(pull, 300); return true; }, () => false);
    net.submit = (nick, score, dir) => send('submit_score', { p_nick: String(nick).slice(0, 16), p_score: Math.round(score), p_dir: String(dir || '') });
    net.hackSubmit = (nick, score, week) => send('submit_hack', { p_nick: String(nick).slice(0, 16), p_score: Math.min(Math.round(score), 1e6), p_week: week });
    net.ghostSubmit = (nick, levels) => send('submit_ghost', { p_nick: String(nick).slice(0, 16), p_levels: JSON.parse(JSON.stringify(levels)) });
  }

  async function init() {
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

  setTimeout(init, 0);
})();
