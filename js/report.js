/* CapEdu Valley — отчёт для учителя: что прошёл ученик. Модули курса с днём закрытия и результатами проверок,
   опыт по направлениям, проекты и мини-игры, время в игре, сезонные задания. Можно скачать CSV (открывается в Excel)
   или скопировать текстом. Всё считается из сохранения на этом устройстве, никуда не отправляется. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;
  const KEYS = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'];
  const hm = sec => { const m = Math.round((sec || 0) / 60); return _t("{0} ч {1} мин", Math.floor(m / 60), m % 60); };

  // все строки отчёта: [раздел, показатель, значение]
  function rows() {
    const s = CV.state, c = s.course || { done: {}, learned: {} }, tr = c.tries || {}, R = [];
    const add = (a, b, v) => R.push([a, b, v == null ? '' : String(v)]);
    add(_t("Ученик"), _t("Источник"), _t("Локальный отчёт без проверки сервером"));
    add(_t("Ученик"), _t("Имя"), s.name);
    if (s.klass) add(_t("Ученик"), _t("Класс"), s.klass);
    add(_t("Ученик"), _t("Дней в игре"), s.day);
    add(_t("Ученик"), _t("Время в игре"), hm(s.playSec));
    add(_t("Ученик"), _t("Очки"), s.stars);
    add(_t("Курс"), _t("Модулей закрыто"), _t("{0} из {1}", CV.course.doneCount(), CV.course.LESSONS.length));
    CV.course.LESSONS.forEach((l, i) => {
      const t = tr[l.id];
      const st = c.done[l.id] ? _t("закрыт (день {0})", c.done[l.id]) : c.learned[l.id] ? _t("теория сдана, ждёт практику") : _t("не начат");
      add(_t("Курс"), (i + 1) + '. ' + l.title, st + (t ? _t(" · проверка: попыток {0}, лучший {1}/{2}", t[0], t[1], t[2]) : ''));
    });
    for (const k of KEYS) add(_t("Опыт"), CV.DIRS[k].name, _t("{0} XP, уровень {1}", s.xp[k] || 0, CV.level(s.xp[k] || 0)));
    const P = s.projects || {}, p = s.prog || {};
    add(_t("Проекты"), _t("Сортировка книг (CS50)"), P.cs50 || 0);
    add(_t("Проекты"), _t("Сад интерфейсов (Frontend)"), P.frontend || 0);
    add(_t("Проекты"), _t("Дежурство на сервере (Backend)"), P.backend || 0);
    add(_t("Проекты"), _t("Мобильное приложение (Mobile)"), P.mobile || 0);
    add(_t("Проекты"), 'Demo Day', s.demoDone ? _t("выступил") : _t("нет"));
    if (s.demoAttempts) add(_t("Проекты"), 'Demo Day', _t("Попыток {0}, лучший результат {1}/3", s.demoAttempts, s.demoBest));
    add(_t("Практика"), _t("Код-сад · уровни с подсказкой"), Object.keys(s.gardenHints || {}).join(', ') || '—');
    add(_t("Практика"), _t("Код-сад: уровней"), _t("{0} из {1}", s.codeLevel || 0, CV.codeGarden.LEVELS.length));
    if (CV.forest) add(_t("Практика"), _t("Лесная перепись: задач"), _t("{0} из {1}", CV.forest.done(s), CV.forest.LEVELS.length));
    add(_t("Практика"), _t("Экспедиция в Жибек-Жолы"), s.trip && s.trip.done ? _t("пройдена (день {0})", s.trip.done) : CV.expedition && CV.expedition.gotCount() ? _t("отметок {0} из 5", CV.expedition.gotCount()) : _t("нет"));
    add(_t("Практика"), _t("Уроки Git"), _t("{0} из {1}", s.git || 0, CV.git.LEVELS.length));
    for (const [id, n] of [['guess', _t("Угадай вывод")], ['assemble', _t("Сборка строки")], ['regex', _t("Регулярка-ловушка")], ['review', _t("Ревью кода")], ['docker', _t("Docker-склад")], ['merge', _t("Конфликт слияния")], ['layout', _t("Вёрстка по макету")], ['outlier', _t("Найди выброс")]])
      add(_t("Практика"), n, p[id] ? _t("пройдено {0} раз", p[id]) : _t("нет"));
    if (CV.security) {
      const sc = s.sec || { done: {} };
      add(_t("Безопасность"), _t("Уроков пройдено"), _t("{0} из {1}", CV.security.score(s), CV.security.LESSONS.length));
      add(_t("Безопасность"), _t("«Найди фишинг»: игр / лучший"), (sc.phish || 0) + ' / ' + (sc.best || 0) + '/8');
    }
    add(_t("Практика"), _t("Хакатон: игр / лучший счёт"), s.hack ? (s.hack.runs || 0) + ' / ' + (s.hack.allBest || 0) : '0 / 0');
    add(_t("Привычки"), _t("Поручений дня выполнено"), s.dailyDone || 0);
    add(_t("Привычки"), _t("Лучшая серия поручений"), _t("{0} дн.", s.streak || 0));
    add(_t("Привычки"), _t("Досок дел выполнено"), s.todoDone || 0);
    const log = Object.values(s.seasonLog || {});
    add(_t("Сезоны"), _t("Сезонных заданий выполнено"), log.reduce((n, e) => n + (e.valley ? e.valley[0] : 0) + (e.city ? e.city[0] : 0), 0));
    add(_t("Сезоны"), _t("Главных подарков"), log.reduce((n, e) => n + (e.valley && e.valley[1] ? 1 : 0) + (e.city && e.city[1] ? 1 : 0), 0));
    if (CV.herbarium) add(_t("Сезоны"), _t("Растений в гербарии"), _t("{0} из {1}", CV.herbarium.count(s), CV.herbarium.PLANTS.length));
    const got = s.ach || {};
    add(_t("Значки"), _t("Получено"), _t("{0} из {1}", CV.ACH.filter(a => got[a.id]).length, CV.ACH.length));
    for (const [label,value] of CV.learning.rows(s)) add(CV.learning.title,label,value);
    return R;
  }

  // CSV: точка с запятой и BOM — так русский Excel открывает файл без вопросов
  const cell = v => /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const csv = () => '﻿' + [[_t("Раздел"), _t("Показатель"), _t("Значение")]].concat(rows()).map(r => r.map(cell).join(';')).join('\r\n');
  const text = () => _t("Отчёт CapEdu Valley\n{0}", rows().map(r => r[0] + ' · ' + r[1] + ': ' + r[2]).join('\n'));

  function download() {
    const s = CV.state, lat = String(s.name || '').replace(/[^a-z0-9-]+/gi, ''); // кириллицу в имени файла браузеры иногда теряют
    const name = 'capedu-otchet-' + (lat ? lat + '-' : '') + 'den' + s.day + '.csv';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    CV.sfx('ok'); ui.toast(_t("Файл {0} скачан. Его можно открыть в Excel или Google Таблицах", name), '#2f8a4a');
  }

  function open() {
    const R = rows();
    let sec = '', html = '';
    for (const [a, b, v] of R) {
      if (a !== sec) { html += (sec ? '</tbody></table>' : '') + `<h4 class="px">${esc(a)}</h4><table class="rep"><tbody>`; sec = a; }
      html += `<tr><td>${esc(b)}</td><td>${esc(v)}</td></tr>`;
    }
    const m = ui.open('ask report', `<h3 class="px">${_t("Отчёт для учителя")}</h3>
      <p class="hint">${_t("Что прошёл ученик в этом сохранении. Данные хранятся только на этом устройстве.")}</p>
      <div class="rep-wrap">${html}</tbody></table></div>
      <label class="rep-klass"><span>${_t("Класс")}</span><input data-klass maxlength="20" placeholder="${esc(_t("например, 7А"))}" value="${esc(CV.state.klass || '')}"></label>
      <div class="row2"><button class="btn px" data-tfile>${_t("Файл для учителя")}</button><button class="btn px" data-tcode>${_t("Код для учителя")}</button></div>
      <div class="row2"><button class="btn px" data-copy>${_t("Скопировать")}</button><button class="btn orange px" data-csv>${_t("Скачать CSV")}</button></div>
      <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelector('[data-csv]').onclick = download;
    const kl = m.el.querySelector('[data-klass]');
    kl.onchange = () => { CV.state.klass = kl.value.trim(); CV.save(); };
    m.el.querySelector('[data-tfile]').onclick = () => { kl.onchange(); CV.teacher.studentFile(); };
    m.el.querySelector('[data-tcode]').onclick = () => { kl.onchange(); CV.teacher.studentCode(); };
    m.el.querySelector('[data-copy]').onclick = () => {
      const ok = () => { CV.sfx('ok'); ui.toast(_t("Отчёт скопирован текстом"), '#2f8a4a'); };
      const t = text();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => ui.toast(_t("Не удалось скопировать — скачай CSV"), '#c24470'));
      else ui.toast(_t("Не удалось скопировать — скачай CSV"), '#c24470');
    };
  }

  CV.report = { rows, csv, text, open };
})();
