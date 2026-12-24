/* CapEdu Valley — Хакатон недели на острове: 3 минуты, вопросы из всех направлений, серия ответов умножает очки.
   Рекорд недели попадает на табло; неделя — настоящая календарная, таблица обнуляется в понедельник. */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc;
  const MG = CV.mini;
  const LIMIT = 180, COST = 15;

  // номер недели по ISO: 2026-W50
  CV.weekId = function (d) {
    d = d || new Date();
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const wd = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - wd);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y0) / 864e5 + 1) / 7)).padStart(2, '0');
  };
  const st = () => {
    const s = CV.state; s.hack = s.hack || { week: '', best: 0, allBest: 0, runs: 0 };
    if (s.hack.week !== CV.weekId()) { s.hack.week = CV.weekId(); s.hack.best = 0; }
    return s.hack;
  };

  // вопросы-блиц по темам второго этапа
  const EXTRA = [
    { q: _t("Какая команда сохраняет изменения в истории Git?"), o: ['git commit', 'git save', 'git push', 'git add'], why: _t("git add только готовит файлы, а commit записывает их в историю.") },
    { q: _t("Как создать новую ветку feature?"), o: ['git branch feature', 'git new feature', 'git checkout main', 'git merge feature'] },
    { q: _t("Что делает git merge feature?"), o: [_t("Вливает ветку feature в текущую"), _t("Удаляет ветку feature"), _t("Создаёт ветку feature"), _t("Отправляет код на сервер")] },
    { q: _t("Какая инструкция Dockerfile задаёт базовый образ?"), o: ['FROM', 'RUN', 'CMD', 'BASE'] },
    { q: _t("Что делает EXPOSE 3000 в Dockerfile?"), o: [_t("Сообщает, что приложение слушает порт 3000"), _t("Удаляет порт 3000"), _t("Запускает сервер"), _t("Скачивает Node.js")] },
    { q: _t("Какой шаблон подходит только под строки из цифр?"), o: ['^\\d+$', '\\d', '^\\w+$', '.*'] },
    { q: _t("Что лучше написать в ревью?"), o: [_t("«Здесь пароль попадает в логи — давай уберём»"), _t("«Плохой код»"), _t("«Перепиши всё»"), _t("Ничего, просто нажать Approve")] },
    { q: _t("Что выведет console.log(typeof [])?"), o: ['object', 'array', 'list', 'undefined'], why: _t("Массив в JavaScript — это объект. Проверить массив можно через Array.isArray().") },
    { q: _t("SQL: как оставить только первые 3 строки?"), o: ['LIMIT 3', 'TOP 3 ROWS', 'FIRST 3', 'WHERE 3'] },
    { q: _t("Как отменить коммит, который уже в main, не переписывая историю?"), o: ['git revert', 'git reset --hard', _t("Удалить папку .git"), 'git delete'] },
  ];
  function start(practice) {
    if (!CV.useEnergy(practice ? 5 : COST)) return;
    const B = MG.banks;
    const bank = B.FULL.concat(B.FRONT, B.BACK, EXTRA, MG.guess.data);
    if (practice) return run(true, bank, null);
    CV.net.withQuiz('hack', bank, round => run(false, bank, round));
  }

  function run(practice, bank, round) {
    const qs = round ? round.questions : MG.pickQ(bank, bank.length);
    let k = 0, score = 0, combo = 1, bestCombo = 1, right = 0, wrong = 0, left = LIMIT, locked = false, over = false;
    const m = ui.open('mg mg-hack', `
      <div class="mg-head modal-card hk-head">
        <span class="px">${CV.iconHTML('rocket', 'sm')} ${practice ? _t("Тренировка") : _t("Хакатон недели")}</span>
        <span class="px hk-time">3:00</span><span class="px hk-score">0</span><span class="px hk-combo">×1</span>
      </div>
      <div class="mg-body"><div class="modal-card quiz hk-card">
        <div class="qtime"><i></i></div>
        <p class="q"></p><pre class="qcode hidden"></pre>
        <div class="opts"></div>
        <p class="why"></p>
        <button class="btn ghost px" data-exit>${_t("Сдать работу досрочно")}</button>
      </div></div>`, { wrap: 'full stage', closable: false, onKey: e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= 4) { answer(n - 1); return true; } return false; } });
    const qEl = $('.q', m.el), code = $('.qcode', m.el), oEl = $('.opts', m.el), why = $('.why', m.el), bar = $('.qtime i', m.el);
    const mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    function hud() {
      $('.hk-time', m.el).textContent = mmss(Math.max(0, left));
      $('.hk-score', m.el).textContent = _t("{0} очков", score);
      $('.hk-combo', m.el).textContent = '×' + combo;
      $('.hk-combo', m.el).classList.toggle('hot', combo >= 3);
      bar.style.width = Math.max(0, left / LIMIT * 100) + '%';
    }
    function show() {
      const q = qs[k % qs.length];
      locked = false; why.textContent = '';
      qEl.textContent = q.q;
      code.textContent = q.code || ''; code.classList.toggle('hidden', !q.code);
      oEl.innerHTML = q.o.map((x, i) => `<button class="btn opt"><span class="px">${i + 1}</span> ${esc(x)}</button>`).join('');
      oEl.querySelectorAll('.opt').forEach((b, i) => b.onclick = () => answer(i));
    }
    function answer(i) {
      if (locked || over) return;
      locked = true;
      if (round) round.answers.push(i);
      const q = qs[k % qs.length], ok = i === q.a;
      oEl.querySelectorAll('.opt').forEach((b, j) => { if (j === q.a) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
      if (ok) { right++; score += 100 * combo; combo = Math.min(5, combo + 1); bestCombo = Math.max(bestCombo, combo); CV.sfx('ok'); }
      else { wrong++; combo = 1; left -= 10; CV.sfx('bad'); why.textContent = _t("−10 секунд. {0}", (q.why || '')); }
      hud();
      setTimeout(() => { if (over) return; k++; if (round && k === qs.length) finish(); else show(); }, ok ? 350 : (q.why ? 1800 : 900));
    }
    const iv = setInterval(() => { if (over) return; left -= 0.1; hud(); if (left <= 0) finish(); }, 100);
    m.cleanup = () => clearInterval(iv);
    $('[data-exit]', m.el).onclick = finish;
    function finish() {
      if (over) return;
      over = true; clearInterval(iv);
      ui.close(m);
      const h = st();
      h.runs++;
      const rec = !practice && score > h.best;
      if (!practice) { h.best = Math.max(h.best, score); h.allBest = Math.max(h.allBest, score); }
      const first = !practice && score >= 500 && !CV.prog().hack;
      if (!practice && score >= 500) CV.prog().hack = (CV.prog().hack || 0) + 1;
      const rew = practice ? CV.reward({ xp: { fullstack: Math.round(right * 2) } })
        : CV.reward({ stars: Math.round(score / 5), coins: Math.round(score / 25), xp: { fullstack: 20 + right * 3 } });
      if (round) round.finish();
      if (!practice && CV.net?.mode === 'claude') CV.net.hackSubmit(CV.state.name, score, h.week);
      CV.save();
      ui.result({ win: score >= 500, title: practice ? _t("Тренировка окончена") : rec ? _t("Новый рекорд недели!") : _t("Хакатон окончен"),
        stats: [[String(score), _t("очков")], [right + '/' + (right + wrong), _t("верно")], ['×' + bestCombo, _t("лучшая серия")]],
        text: practice ? _t("На тренировке очки не идут в таблицу. Настоящий хакатон — у Камилы, когда будешь готов.")
          : score >= 500 ? _t("Отличная работа под таймером! Рекорд недели: {0}. Загляни на табло — кто впереди?", h.best) : _t("Набери хотя бы 500 очков, чтобы попасть в число участников с наградой. Серия верных ответов умножает очки до ×5."),
        reward: rew, onClose: first ? () => CV.game.afterProject('hack') : null });
    }
    hud(); show();
  }

  function talk() {
    const h = st();
    ui.dialog({ who: 'kamila', name: _t("Организатор Камила"), tag: 'hack', bg: '#fbd3e2',
      text: _t("Добро пожаловать на Хакатон недели! У тебя 3 минуты: вопросы по фронтенду, бэкенду, Git, Docker и коду. Каждый верный ответ подряд увеличивает множитель до ×5, ошибка сбрасывает его и отнимает 10 секунд. Лучший результат недели попадает на табло, а в понедельник таблица начинается заново.{0}", (h.best ? _t(" Твой рекорд этой недели: {0}.", h.best) : '')),
      options: [{ t: _t("Старт! (−{0} энергии)", COST), fn: () => start(false) }, { t: _t("Тренировка (−5 энергии)"), fn: () => start(true) }, { t: _t("Табло"), fn: board }, { t: _t("Позже") }] });
  }

  const BOTS = [[_t("Команда «Баг-хантеры»"), 2900], [_t("Нуржан"), 2350], ['Team Async', 1800], [_t("Алина"), 1300], [_t("Гости из Астаны"), 900]];
  function rowsHTML() {
    const h = st(), me = CV.state.name;
    let rows;
    if (CV.net && CV.net.hackReady) {
      rows = CV.net.hackRows.filter(r => CV.net.mode === 'supa' || r.week === h.week).map(r => ({ n: r.nick, s: r.score, me: r.id === CV.net.uid }));
    } else {
      rows = BOTS.map(([n, s]) => ({ n, s }));
      if (h.best) rows.push({ n: me, s: h.best, me: true });
    }
    rows.sort((a, b) => b.s - a.s);
    if (!rows.length) return `<p class="hint">${_t("На этой неделе ещё никто не участвовал. Будь первым!")}</p>`;
    return rows.slice(0, 10).map((r, i) => `<div class="lead ${i === 0 ? 'gold' : ''} ${r.me ? 'me' : ''}"><span>${i + 1} · ${esc(r.n)}</span><b class="px">${CV.fmt(r.s)}</b></div>`).join('');
  }
  function board() {
    const h = st();
    const m = ui.open('leaders', `<h3 class="px">${_t("{0} Хакатон {1}", CV.iconHTML('trophy', 'sm'), esc(h.week))}</h3><div class="lead-list hk-list">${rowsHTML()}</div>
      <p class="hint">${_t("{0} Обнуляется каждый понедельник.", CV.net && CV.net.hackReady ? (CV.net.mode === 'supa' ? _t("Ответы проверены сервером. Неделя по времени Алматы.") : _t("Общая таблица без проверки сервером.")) : _t("Таблица хранится на этом устройстве. В опубликованной игре она общая."))}</p>
      <button class="btn green px" data-x>${_t("Закрыть")}</button>`);
    $('[data-x]', m.el).onclick = () => ui.close(m);
  }
  if (CV.net) CV.net.onChange(() => document.querySelectorAll('.hk-list').forEach(el => { el.innerHTML = rowsHTML(); }));

  CV.hack = { talk, board, start, state: st, EXTRA };
})();
