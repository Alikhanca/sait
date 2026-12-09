/* CapEdu Valley — общая таблица лидеров.
   Работает, когда игра открыта как артефакт Claude с базой данных (db).
   В остальных случаях (GitHub Pages, файл с диска) таблица остаётся локальной. */
(function () {
  const CV = window.CV;
  const net = (CV.net = { ready: false, rows: [], uid: null, listeners: [] });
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

  setTimeout(init, 0);
})();
