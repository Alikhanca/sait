/* CapEdu Valley — отчёт для учителя: что прошёл ученик. Модули курса с днём закрытия и результатами проверок,
   опыт по направлениям, проекты и мини-игры, время в игре, сезонные задания. Можно скачать CSV (открывается в Excel)
   или скопировать текстом. Всё считается из сохранения на этом устройстве, никуда не отправляется. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;
  const KEYS = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'];
  const hm = sec => { const m = Math.round((sec || 0) / 60); return Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'; };

  // все строки отчёта: [раздел, показатель, значение]
  function rows() {
    const s = CV.state, c = s.course || { done: {}, learned: {} }, tr = c.tries || {}, R = [];
    const add = (a, b, v) => R.push([a, b, v == null ? '' : String(v)]);
    add('Ученик', 'Имя', s.name);
    add('Ученик', 'Дней в игре', s.day);
    add('Ученик', 'Время в игре', hm(s.playSec));
    add('Ученик', 'Очки', s.stars);
    add('Курс', 'Модулей закрыто', CV.course.doneCount() + ' из ' + CV.course.LESSONS.length);
    CV.course.LESSONS.forEach((l, i) => {
      const t = tr[l.id];
      const st = c.done[l.id] ? 'закрыт (день ' + c.done[l.id] + ')' : c.learned[l.id] ? 'теория сдана, ждёт практику' : 'не начат';
      add('Курс', (i + 1) + '. ' + l.title, st + (t ? ' · проверка: попыток ' + t[0] + ', лучший ' + t[1] + '/' + t[2] : ''));
    });
    for (const k of KEYS) add('Опыт', CV.DIRS[k].name, (s.xp[k] || 0) + ' XP, уровень ' + CV.level(s.xp[k] || 0));
    const P = s.projects || {}, p = s.prog || {};
    add('Проекты', 'Сортировка книг (CS50)', P.cs50 || 0);
    add('Проекты', 'Сад интерфейсов (Frontend)', P.frontend || 0);
    add('Проекты', 'Дежурство на сервере (Backend)', P.backend || 0);
    add('Проекты', 'Мобильное приложение (Mobile)', P.mobile || 0);
    add('Проекты', 'Demo Day', s.demoDone ? 'выступил' : 'нет');
    add('Практика', 'Код-сад: уровней', (s.codeLevel || 0) + ' из ' + CV.codeGarden.LEVELS.length);
    add('Практика', 'Уроки Git', (s.git || 0) + ' из ' + CV.git.LEVELS.length);
    for (const [id, n] of [['guess', 'Угадай вывод'], ['assemble', 'Сборка строки'], ['regex', 'Регулярка-ловушка'], ['review', 'Ревью кода'], ['docker', 'Docker-склад'], ['merge', 'Конфликт слияния'], ['layout', 'Вёрстка по макету'], ['outlier', 'Найди выброс']])
      add('Практика', n, p[id] ? 'пройдено ' + p[id] + ' раз' : 'нет');
    add('Практика', 'Хакатон: игр / лучший счёт', s.hack ? (s.hack.runs || 0) + ' / ' + (s.hack.allBest || 0) : '0 / 0');
    add('Привычки', 'Поручений дня выполнено', s.dailyDone || 0);
    add('Привычки', 'Лучшая серия поручений', (s.streak || 0) + ' дн.');
    add('Привычки', 'Досок дел выполнено', s.todoDone || 0);
    const log = Object.values(s.seasonLog || {});
    add('Сезоны', 'Сезонных заданий выполнено', log.reduce((n, e) => n + (e.valley ? e.valley[0] : 0) + (e.city ? e.city[0] : 0), 0));
    add('Сезоны', 'Главных подарков', log.reduce((n, e) => n + (e.valley && e.valley[1] ? 1 : 0) + (e.city && e.city[1] ? 1 : 0), 0));
    const got = s.ach || {};
    add('Значки', 'Получено', CV.ACH.filter(a => got[a.id]).length + ' из ' + CV.ACH.length);
    return R;
  }

  // CSV: точка с запятой и BOM — так русский Excel открывает файл без вопросов
  const cell = v => /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  const csv = () => '﻿' + [['Раздел', 'Показатель', 'Значение']].concat(rows()).map(r => r.map(cell).join(';')).join('\r\n');
  const text = () => 'Отчёт CapEdu Valley\n' + rows().map(r => r[0] + ' · ' + r[1] + ': ' + r[2]).join('\n');

  function download() {
    const s = CV.state, lat = String(s.name || '').replace(/[^a-z0-9-]+/gi, ''); // кириллицу в имени файла браузеры иногда теряют
    const name = 'capedu-otchet-' + (lat ? lat + '-' : '') + 'den' + s.day + '.csv';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    CV.sfx('ok'); ui.toast('Файл ' + name + ' скачан. Его можно открыть в Excel или Google Таблицах', '#2f8a4a');
  }

  function open() {
    const R = rows();
    let sec = '', html = '';
    for (const [a, b, v] of R) {
      if (a !== sec) { html += (sec ? '</tbody></table>' : '') + `<h4 class="px">${esc(a)}</h4><table class="rep"><tbody>`; sec = a; }
      html += `<tr><td>${esc(b)}</td><td>${esc(v)}</td></tr>`;
    }
    const m = ui.open('ask report', `<h3 class="px">Отчёт для учителя</h3>
      <p class="hint">Что прошёл ученик в этом сохранении. Данные хранятся только на этом устройстве.</p>
      <div class="rep-wrap">${html}</tbody></table></div>
      <div class="row2"><button class="btn px" data-copy>Скопировать</button><button class="btn orange px" data-csv>Скачать CSV</button></div>
      <div class="row2"><button class="btn px" data-x>Закрыть</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    m.el.querySelector('[data-csv]').onclick = download;
    m.el.querySelector('[data-copy]').onclick = () => {
      const ok = () => { CV.sfx('ok'); ui.toast('Отчёт скопирован текстом', '#2f8a4a'); };
      const t = text();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => ui.toast('Не удалось скопировать — скачай CSV', '#c24470'));
      else ui.toast('Не удалось скопировать — скачай CSV', '#c24470');
    };
  }

  CV.report = { rows, csv, text, open };
})();
