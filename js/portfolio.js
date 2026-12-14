/* CapEdu Valley — портфолио: навыки, проекты, стажировки, значки и рекорды на одной странице.
   Открывается из меню паузы или клавишей O. Резюме можно скопировать текстом. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc, icon = CV.iconHTML;

  // все проекты и мини-игры: название, где, сколько раз и что это показывает работодателю
  function projects(s) {
    const p = s.prog || {}, P = s.projects || {}, L = [];
    const add = (n, where, k, skill, extra) => { if (k) L.push({ n, where, k, skill, extra }); };
    add(_t("Сортировка книг"), _t("Библиотека"), P.cs50, _t("алгоритмы, пузырьковая сортировка"));
    add(_t("Сад интерфейсов"), _t("Сад"), P.frontend, 'HTML, CSS, JavaScript');
    add(_t("Дежурство на сервере"), _t("Шахта"), P.backend, _t("HTTP-коды, отладка сервера"));
    add(_t("Мобильное приложение"), _t("Мастерская"), P.mobile, _t("вёрстка экранов"));
    if (s.demoDone) add('Demo Day', _t("Площадь"), 1, _t("презентация fullstack-продукта"));
    if (s.codeLevel) add(_t("Код-сад"), _t("Дом и сад"), s.codeLevel, _t("программа полива на JavaScript"), _t("уровней {0}/{1}", s.codeLevel, CV.codeGarden.LEVELS.length));
    if (s.git) add(_t("Уроки Git"), _t("Причал"), s.git, _t("коммиты, ветки, слияние"), _t("уроков {0}/{1}", s.git, CV.git.LEVELS.length));
    const MG = [['guess', _t("Угадай вывод"), _t("Кафе"), _t("чтение кода")], ['assemble', _t("Сборка строки"), _t("Шахта"), _t("порядок выполнения")],
      ['regex', _t("Регулярка-ловушка"), _t("Q-лаборатория"), _t("регулярные выражения")], ['review', _t("Ревью кода"), _t("Город"), _t("код-ревью")],
      ['docker', _t("Docker-склад"), _t("Город"), _t("Dockerfile и контейнеры")], ['merge', _t("Конфликт слияния"), _t("Причал"), 'git merge'],
      ['layout', _t("Вёрстка по макету"), _t("Сад"), _t("Flexbox и Grid")], ['outlier', _t("Найди выброс"), _t("Офис аналитики"), _t("чистка данных, медиана")]];
    for (const [id, n, w, sk] of MG) add(n, w, p[id], sk);
    if ((s.bonus || {}).qa) add(_t("Поиск багов"), _t("Q-лаборатория"), s.bonus.qa, _t("тестирование"));
    if ((s.bonus || {}).sql) add(_t("SQL-запросы"), _t("Офис аналитики"), s.bonus.sql, 'SELECT, WHERE, ORDER BY');
    if (s.hack && s.hack.runs) add(_t("Хакатон недели"), _t("Остров"), s.hack.runs, _t("работа под дедлайн"), _t("лучший счёт {0}", (s.hack.allBest || 0)));
    return L;
  }
  function records(s) {
    const m = s.mine || {};
    return [
      [_t("Дней в долине"), s.day], [_t("Урожай"), s.harvested || 0], [_t("Руды добыто"), m.ores || 0], [_t("Глубина шахты"), _t("ярус {0}", (m.deep || 1))],
      [_t("Серия поручений"), _t("{0} дн.", s.streak || 0)], [_t("Лучших друзей"), s.bestFriends || 0], [_t("Фото снято"), s.photos || 0], [_t("Очки"), s.stars],
    ];
  }
  const KEYS = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'];

  function open() {
    const s = CV.state, got = s.ach || {}, ach = CV.ACH.filter(a => got[a.id]);
    const jobs = (CV.life.JOBS || []).filter(j => (s.jobs || {})[j.id]);
    const pr = projects(s);
    const top = KEYS.slice().sort((a, b) => s.xp[b] - s.xp[a])[0];
    const m = ui.open('ask portfolio', `
      <h3 class="px">${_t("Портфолио · {0}", esc(s.name))}</h3>
      <p class="hint">${s.xp[top] ? _t("Сильная сторона: <b>{0}</b>", CV.DIRS[top].name) : _t("Портфолио только начинается — выполни первый проект!")}</p>
      <div class="pf-sec"><b class="px">${_t("Навыки")}</b><div class="pf-skills">${KEYS.map(k => { const d = CV.DIRS[k], xp = s.xp[k] || 0;
        return `<div class="skill"><div class="sk-top"><span>${icon(d.icon, 'sm')} ${d.name}</span><span>${_t("ур. {0} · {1} XP", CV.level(xp), xp)}</span></div><div class="sk-bar"><i style="width:${xp % 100}%;background:${d.color}"></i></div></div>`; }).join('')}</div></div>
      <div class="pf-sec"><b class="px">${_t("Проекты · {0}", pr.length)}</b>${pr.length ? `<ul class="pf-list">${pr.map(p => `<li><div><b>${esc(p.n)}</b> <span class="hint">· ${esc(p.where)}</span><br><small>${esc(p.skill)}${p.extra ? ' · ' + esc(p.extra) : ''}</small></div><span class="px pf-k">${p.extra ? '✓' : '×' + p.k}</span></li>`).join('')}</ul>` : `<p class="hint">${_t("Пока пусто. Поговори с менторами — у каждого есть задача.")}</p>`}</div>
      ${jobs.length ? `<div class="pf-sec"><b class="px">${_t("Стажировки")}</b><ul class="pf-list">${jobs.map(j => `<li><div><b>${esc(j.n)}</b><br><small>${esc(j.co)}</small></div><span class="px pf-k">${_t("день {0}", s.jobs[j.id])}</span></li>`).join('')}</ul></div>` : ''}
      <div class="pf-sec"><b class="px">${_t("Значки · {0}/{1}", ach.length, CV.ACH.length)}</b><div class="pf-badges">${ach.length ? ach.map(a => `<span title="${esc(a.n + ': ' + a.d)}">${icon(a.icon, 'sm')}</span>`).join('') : `<span class="hint">${_t("ещё нет")}</span>`}</div></div>
      <div class="pf-sec"><b class="px">${_t("Рекорды")}</b><div class="pf-rec">${records(s).map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(String(v))}</b></div>`).join('')}</div></div>
      <div class="row2"><button class="btn px" data-copy>${_t("Скопировать резюме")}</button><button class="btn orange px" data-x>${_t("Закрыть · O")}</button></div>`, {
      onKey: e => { if (e.code === 'KeyO') { ui.close(m); return true; } } });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelector('[data-copy]').onclick = () => {
      const txt = resume(s, pr, jobs, ach);
      const ok = () => { CV.sfx('ok'); ui.toast(_t("Резюме скопировано — вставь его куда хочешь"), '#2f8a4a'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => fallback(txt, ok));
      else fallback(txt, ok);
    };
  }
  function fallback(txt, ok) {
    const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); ok(); } catch (e) { ui.toast(_t("Не получилось скопировать"), '#c24470'); }
    t.remove();
  }
  function resume(s, pr, jobs, ach) {
    const out = [_t("{0} — портфолио CapEdu Valley", s.name), '', _t("Навыки:")];
    for (const k of KEYS) if (s.xp[k]) out.push(_t("• {0}: уровень {1}", CV.DIRS[k].name, CV.level(s.xp[k])));
    if (CV.course && CV.course.doneCount()) out.push('', _t("Курс CapEdu «Путь разработчика»: {0} из {1} модулей", CV.course.doneCount(), CV.course.LESSONS.length));
    if (pr.length) { out.push('', _t("Проекты:")); for (const p of pr) out.push('• ' + p.n + ' (' + p.skill + ')' + (p.extra ? ', ' + p.extra : p.k > 1 ? ' ×' + p.k : '')); }
    if (jobs.length) { out.push('', _t("Стажировки:")); for (const j of jobs) out.push('• ' + j.n + ', ' + j.co); }
    out.push('', _t("Значки: {0} из {1}", ach.length, CV.ACH.length), _t("Дней в долине: {0}", s.day), '', 'capedu.kz');
    return out.join('\n');
  }

  CV.portfolio = { open, projects, records };
})();
