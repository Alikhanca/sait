/* CapEdu Valley — портфолио: навыки, проекты, стажировки, значки и рекорды на одной странице.
   Открывается из меню паузы или клавишей O. Резюме можно скопировать текстом. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc, icon = CV.iconHTML;

  // все проекты и мини-игры: название, где, сколько раз и что это показывает работодателю
  function projects(s) {
    const p = s.prog || {}, P = s.projects || {}, L = [];
    const add = (n, where, k, skill, extra) => { if (k) L.push({ n, where, k, skill, extra }); };
    add('Сортировка книг', 'Библиотека', P.cs50, 'алгоритмы, пузырьковая сортировка');
    add('Сад интерфейсов', 'Сад', P.frontend, 'HTML, CSS, JavaScript');
    add('Дежурство на сервере', 'Шахта', P.backend, 'HTTP-коды, отладка сервера');
    add('Мобильное приложение', 'Мастерская', P.mobile, 'вёрстка экранов');
    if (s.demoDone) add('Demo Day', 'Площадь', 1, 'презентация fullstack-продукта');
    if (s.codeLevel) add('Код-сад', 'Дом и сад', s.codeLevel, 'программа полива на JavaScript', `уровней ${s.codeLevel}/${CV.codeGarden.LEVELS.length}`);
    if (s.git) add('Уроки Git', 'Причал', s.git, 'коммиты, ветки, слияние', `уроков ${s.git}/${CV.git.LEVELS.length}`);
    const MG = [['guess', 'Угадай вывод', 'Кафе', 'чтение кода'], ['assemble', 'Сборка строки', 'Шахта', 'порядок выполнения'],
      ['regex', 'Регулярка-ловушка', 'Q-лаборатория', 'регулярные выражения'], ['review', 'Ревью кода', 'Город', 'код-ревью'],
      ['docker', 'Docker-склад', 'Город', 'Dockerfile и контейнеры'], ['merge', 'Конфликт слияния', 'Причал', 'git merge'],
      ['layout', 'Вёрстка по макету', 'Сад', 'Flexbox и Grid'], ['outlier', 'Найди выброс', 'Офис аналитики', 'чистка данных, медиана']];
    for (const [id, n, w, sk] of MG) add(n, w, p[id], sk);
    if ((s.bonus || {}).qa) add('Поиск багов', 'Q-лаборатория', s.bonus.qa, 'тестирование');
    if ((s.bonus || {}).sql) add('SQL-запросы', 'Офис аналитики', s.bonus.sql, 'SELECT, WHERE, ORDER BY');
    if (s.hack && s.hack.runs) add('Хакатон недели', 'Остров', s.hack.runs, 'работа под дедлайн', 'лучший счёт ' + (s.hack.allBest || 0));
    return L;
  }
  function records(s) {
    const m = s.mine || {};
    return [
      ['Дней в долине', s.day], ['Урожай', s.harvested || 0], ['Руды добыто', m.ores || 0], ['Глубина шахты', 'ярус ' + (m.deep || 1)],
      ['Серия поручений', (s.streak || 0) + ' дн.'], ['Лучших друзей', s.bestFriends || 0], ['Фото снято', s.photos || 0], ['Очки', s.stars],
    ];
  }
  const KEYS = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'];

  function open() {
    const s = CV.state, got = s.ach || {}, ach = CV.ACH.filter(a => got[a.id]);
    const jobs = (CV.life.JOBS || []).filter(j => (s.jobs || {})[j.id]);
    const pr = projects(s);
    const top = KEYS.slice().sort((a, b) => s.xp[b] - s.xp[a])[0];
    const m = ui.open('ask portfolio', `
      <h3 class="px">Портфолио · ${esc(s.name)}</h3>
      <p class="hint">${s.xp[top] ? 'Сильная сторона: <b>' + CV.DIRS[top].name + '</b>' : 'Портфолио только начинается — выполни первый проект!'}</p>
      <div class="pf-sec"><b class="px">Навыки</b><div class="pf-skills">${KEYS.map(k => { const d = CV.DIRS[k], xp = s.xp[k] || 0;
        return `<div class="skill"><div class="sk-top"><span>${icon(d.icon, 'sm')} ${d.name}</span><span>ур. ${CV.level(xp)} · ${xp} XP</span></div><div class="sk-bar"><i style="width:${xp % 100}%;background:${d.color}"></i></div></div>`; }).join('')}</div></div>
      <div class="pf-sec"><b class="px">Проекты · ${pr.length}</b>${pr.length ? `<ul class="pf-list">${pr.map(p => `<li><div><b>${esc(p.n)}</b> <span class="hint">· ${esc(p.where)}</span><br><small>${esc(p.skill)}${p.extra ? ' · ' + esc(p.extra) : ''}</small></div><span class="px pf-k">${p.extra ? '✓' : '×' + p.k}</span></li>`).join('')}</ul>` : '<p class="hint">Пока пусто. Поговори с менторами — у каждого есть задача.</p>'}</div>
      ${jobs.length ? `<div class="pf-sec"><b class="px">Стажировки</b><ul class="pf-list">${jobs.map(j => `<li><div><b>${esc(j.n)}</b><br><small>${esc(j.co)}</small></div><span class="px pf-k">день ${s.jobs[j.id]}</span></li>`).join('')}</ul></div>` : ''}
      <div class="pf-sec"><b class="px">Значки · ${ach.length}/${CV.ACH.length}</b><div class="pf-badges">${ach.length ? ach.map(a => `<span title="${esc(a.n + ': ' + a.d)}">${icon(a.icon, 'sm')}</span>`).join('') : '<span class="hint">ещё нет</span>'}</div></div>
      <div class="pf-sec"><b class="px">Рекорды</b><div class="pf-rec">${records(s).map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(String(v))}</b></div>`).join('')}</div></div>
      <div class="row2"><button class="btn px" data-copy>Скопировать резюме</button><button class="btn orange px" data-x>Закрыть · O</button></div>`, {
      onKey: e => { if (e.code === 'KeyO') { ui.close(m); return true; } } });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelector('[data-copy]').onclick = () => {
      const txt = resume(s, pr, jobs, ach);
      const ok = () => { CV.sfx('ok'); ui.toast('Резюме скопировано — вставь его куда хочешь', '#2f8a4a'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => fallback(txt, ok));
      else fallback(txt, ok);
    };
  }
  function fallback(txt, ok) {
    const t = document.createElement('textarea'); t.value = txt; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); ok(); } catch (e) { ui.toast('Не получилось скопировать', '#c24470'); }
    t.remove();
  }
  function resume(s, pr, jobs, ach) {
    const out = [s.name + ' — портфолио CapEdu Valley', '', 'Навыки:'];
    for (const k of KEYS) if (s.xp[k]) out.push('• ' + CV.DIRS[k].name + ': уровень ' + CV.level(s.xp[k]));
    if (CV.course && CV.course.doneCount()) out.push('', 'Курс CapEdu «Путь разработчика»: ' + CV.course.doneCount() + ' из ' + CV.course.LESSONS.length + ' модулей');
    if (pr.length) { out.push('', 'Проекты:'); for (const p of pr) out.push('• ' + p.n + ' (' + p.skill + ')' + (p.extra ? ', ' + p.extra : p.k > 1 ? ' ×' + p.k : '')); }
    if (jobs.length) { out.push('', 'Стажировки:'); for (const j of jobs) out.push('• ' + j.n + ', ' + j.co); }
    out.push('', 'Значки: ' + ach.length + ' из ' + CV.ACH.length, 'Дней в долине: ' + s.day, '', 'capedu.kz');
    return out.join('\n');
  }

  CV.portfolio = { open, projects, records };
})();
