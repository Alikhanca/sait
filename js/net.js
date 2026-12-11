/* CapEdu Valley — общая таблица лидеров.
   Работает, когда игра открыта как артефакт Claude с базой данных (db).
   В остальных случаях (GitHub Pages, файл с диска) таблица остаётся локальной. */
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

  async function init() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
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
        net.ghostRows = snap.docs.map(d => {
          const x = d.data();
          if (!x || typeof x.nick !== 'string' || !x.levels || typeof x.levels !== 'object') return null;
          const levels = {};
          for (const k of ['1', '2', '3', '4']) {
            const g = x.levels[k];
            if (g && Number.isFinite(g.len) && Number.isFinite(g.h) && Array.isArray(g.acts) && g.acts.length <= 8 && g.acts.every(a => typeof a === 'string' && /^[wph.x]{12}$/.test(a))) levels[k] = { len: Math.max(1, Math.round(g.len)), h: Math.round(g.h), acts: g.acts };
          }
          return { id: d.id, nick: x.nick.trim().slice(0, 16) || 'Игрок', levels };
        }).filter(Boolean);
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
