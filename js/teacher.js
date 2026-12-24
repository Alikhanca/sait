/* CapEdu Valley — режим «Учитель»: классы и сводная таблица.
   Ученик в отчёте указывает класс и отдаёт учителю файл или короткий код (кнопки в «Отчёте для учителя»).
   Учитель в главном меню («Для учителя») заводит класс, вписывает список учеников и загружает их файлы или коды,
   а ещё может добавить сохранение с этого компьютера. Получается таблица по классу и общий CSV.
   Всё хранится только в этом браузере, ничего никуда не отправляется. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;
  const KEY = 'capedu-valley-classes-v1';
  const KEYS = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'];
  const norm = n => String(n || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
  const hm = sec => { const m = Math.round((sec || 0) / 60); return _t("{0} ч {1} мин", Math.floor(m / 60), m % 60); };

  /* ---------- сводка одного ученика (из сохранения) ---------- */
  function summary(s) {
    const c = s.course || { done: {} }, got = s.ach || {}, P = s.projects || {}, xp = s.xp || {};
    return {
      capedu: 1, studentId: s.acc || s.studentId, name: s.name || '', klass: s.klass || '', day: s.day || 1, sec: Math.round(s.playSec || 0), stars: s.stars || 0,
      les: CV.course.LESSONS.map(l => (c.done && c.done[l.id]) || 0),
      xp: KEYS.map(k => xp[k] || 0),
      hints: Object.keys(s.gardenHints || {}).length, demoBest: s.demoBest, attempts: s.demoAttempts,
      code: s.codeLevel || 0, git: s.git || 0,
      proj: (P.cs50 || 0) + (P.frontend || 0) + (P.backend || 0) + (P.mobile || 0) + (s.demoDone ? 1 : 0),
      ach: CV.ACH.filter(a => got[a.id]).length,
      sec2: CV.security ? CV.security.score(s) : 0,
      at: Date.now(),
    };
  }
  // короткий код для учителя: JSON → base64 (кириллица через UTF-8)
  const toCode = o => 'CV1-' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  // Reject malformed imports. A well-formed file is still a self-report.
  function validSummary(o) {
    const count = x => Number.isSafeInteger(x) && x >= 0;
    return o?.capedu === 1 && typeof o.name === 'string' && !!o.name.trim() &&
      (!o.klass || typeof o.klass === 'string') &&
      Array.isArray(o.les) && o.les.length === CV.course.LESSONS.length && o.les.every(count) &&
      Array.isArray(o.xp) && o.xp.length === KEYS.length && o.xp.every(count) &&
      [o.code,o.git,o.proj,o.ach,o.day,o.stars,o.at].every(count) && o.code <= CV.codeGarden.LEVELS.length &&
      o.git <= CV.git.LEVELS.length && Number.isFinite(o.sec) && o.sec >= 0 &&
      [o.sec2,o.hints,o.demoBest,o.attempts].every(n=>n == null || count(n)) &&
      (o.hints ?? 0) <= CV.codeGarden.LEVELS.length && (o.demoBest ?? 0) <= 3;
  }
  function fromText(t) {
    t = String(t || '').trim();
    try {
      const o = t.startsWith('CV1-') ? JSON.parse(decodeURIComponent(escape(atob(t.slice(4).replace(/\s+/g, ''))))) : JSON.parse(t);
      if (validSummary(o)) return o;
      if (CV.validSave(o)) {
        const row = summary(o);
        if (validSummary(row)) return row;
      } // целое сохранение тоже подойдёт
    } catch (e) { /* не код */ }
    return null;
  }

  /* ---------- классы ---------- */
  function db() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.classes)) d = { classes: [], cur: '' };
    d.classes = d.classes.filter(k=>k && typeof k.name==='string' && typeof k.id==='string' &&
      Array.isArray(k.students) && k.students.every(n=>typeof n==='string') && k.res && typeof k.res==='object');
    for (const k of d.classes) {
      k.res = Object.fromEntries(Object.entries(k.res).filter(([,o])=>validSummary(o)));
    }
    return d;
  }
  const put = d => localStorage.setItem(KEY, JSON.stringify(d));
  function current(d) { return d.classes.find(k => k.id === d.cur) || d.classes[0] || null; }
  function newClass(d, name) {
    const k = { id: 'k' + Date.now().toString(36), name: name || _t("Мой класс"), students: [], res: {} };
    d.classes.push(k); d.cur = k.id; return k;
  }
  // добавить результат ученика: если его нет в списке — дописать в конец; старый результат не затирает новый
  function addResult(k, o) {
    const id = norm(o.name);
    if (!id || !validSummary(o)) return false;
    const uid = typeof o.studentId === 'string' && /^[a-f0-9-]{36}$/i.test(o.studentId) ? o.studentId : null;
    // Legacy files have no identity. Only an identical reimport is a duplicate.
    const match = Object.keys(k.res).find(key => uid ? k.res[key].studentId === uid :
      JSON.stringify(k.res[key]) === JSON.stringify(o));
    let key = match || id;
    if (!match) {
      let label = o.name.trim(), suffix = 2;
      while (Object.hasOwn(k.res,key)) {
        label = o.name.trim() + ' (' + suffix++ + ')';
        key = norm(label);
      }
      if (!k.students.some(n => norm(n) === key)) k.students.push(label);
    } else if (!k.students.some(n => norm(n) === key)) {
      k.students.push(key);
    }
    if (match && k.res[key].at > o.at) return true;
    Object.defineProperty(k.res, key, { value: o, configurable: true, enumerable: true, writable: true });
    return true;
  }

  /* ---------- CSV класса ---------- */
  const cell = v => { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  function classRows(k) {
    const L = CV.course.LESSONS;
    const head = [_t("Ученик"), _t("Класс"), _t("Модулей"), ...L.map((l, i) => (i + 1) + '. ' + l.title), ...KEYS.map(x => 'XP ' + CV.DIRS[x].name),
      _t("Код-сад"), _t("Уроки Git"), _t("Проекты"), _t("Безопасность"), _t("Значки"), _t("Дней в игре"), _t("Время в игре"), _t("Очки"), _t("Обновлено"), _t("Уровней с подсказкой"), _t("Demo Day · лучший из 3"), _t("Попыток"), _t("Источник")];
    const R = [head];
    for (const n of k.students) {
      const o = Object.hasOwn(k.res,norm(n)) ? k.res[norm(n)] : null;
      if (!o) { R.push([n, k.name, _t("нет данных")]); continue; }
      R.push([n, o.klass || k.name, o.les.filter(Boolean).length, ...o.les.map(d => (d ? _t("день {0}", d) : '')), ...o.xp,
        o.code, o.git, o.proj, o.sec2 || 0, o.ach, o.day, hm(o.sec), o.stars, new Date(o.at).toLocaleDateString(),
        o.hints ?? '—', o.demoBest ?? '—', o.attempts ?? '—', _t("Локальный отчёт без проверки сервером")]);
    }
    return R;
  }
  function download(k) {
    const name = 'capedu-klass-' + (String(k.name).replace(/[^a-z0-9-]+/gi, '') || 'klass') + '.csv';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + classRows(k).map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    CV.sfx('ok'); ui.toast(_t("Файл {0} скачан. Его можно открыть в Excel или Google Таблицах", name), '#2f8a4a');
  }

  /* ---------- окно учителя ---------- */
  function open() {
    const d = db();
    let k = current(d);
    const L = CV.course.LESSONS;
    const table = () => {
      if (!k.students.length) return `<p class="hint">${_t("Список пуст. Впиши имена учеников или загрузи их файлы — имена добавятся сами.")}</p>`;
      const rows = k.students.map((n, i) => {
        const o = Object.hasOwn(k.res,norm(n)) ? k.res[norm(n)] : null;
        if (!o) return `<tr class="none"><td>${i + 1}</td><td>${esc(n)}</td><td colspan="6">${_t("нет данных")}</td><td><button class="tc-del" data-del="${i}" title="${esc(_t("Убрать из списка"))}">×</button></td></tr>`;
        const done = o.les.filter(Boolean).length, xp = o.xp.reduce((a, b) => a + b, 0);
        const dots = o.les.map((x, j) => `<i class="${x ? 'on' : ''}" title="${esc((j + 1) + '. ' + L[j].title + (x ? ' · ' + _t("день {0}", x) : ''))}"></i>`).join('');
        return `<tr><td>${i + 1}</td><td>${esc(n)}</td><td><b>${done}/${L.length}</b><div class="tc-dots">${dots}</div></td><td>${xp}</td>
          <td>${o.code}/${CV.codeGarden.LEVELS.length} · ${_t("подсказок")} ${esc(String(o.hints ?? '—'))}</td><td>${o.git}/${CV.git.LEVELS.length}</td><td>${o.ach}</td><td>${esc(hm(o.sec))}</td>
          <td><button class="tc-del" data-del="${i}" title="${esc(_t("Убрать из списка"))}">×</button></td></tr>`;
      }).join('');
      const withData = k.students.filter(n => Object.hasOwn(k.res,norm(n)));
      const avg = withData.length ? (withData.reduce((a, n) => a + k.res[norm(n)].les.filter(Boolean).length, 0) / withData.length).toFixed(1) : '—';
      return `<p class="tc-sum">${_t("Учеников: {0} · с данными: {1} · в среднем модулей: {2}", k.students.length, withData.length, avg)}</p>
        <div class="tc-wrap"><table class="tc"><thead><tr><th>#</th><th>${_t("Ученик")}</th><th>${_t("Курс")}</th><th>XP</th><th>${_t("Код-сад")}</th><th>Git</th><th>${_t("Значки")}</th><th>${_t("Время")}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
    };
    const render = () => {
      if (!k) k = newClass(d), put(d);
      m.el.innerHTML = `<h3 class="px">${_t("Режим учителя")}</h3>
        <p class="hint">${_t("Ученик открывает в игре «Меню → Отчёт для учителя», вписывает класс и нажимает «Файл для учителя» или «Код для учителя». Здесь ты собираешь результаты всего класса. Данные хранятся только в этом браузере.")}</p>
        <p class="hint"><b>${_t("Локальные отчёты можно изменить. Сервер не подтверждает оценки и авторство.")}</b></p>
        ${CV.net?.mode === 'supa' && CV.net.ready ? `<details class="tc-box"><summary>Demo Day · ${_t("Лидеры")}</summary><p class="hint">${esc(ui.leadersNote())}</p>${ui.leadersHTML()}</details>` : ''}
        <div class="tc-bar"><select data-k>${d.classes.map(c => `<option value="${c.id}" ${c.id === k.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          <button class="btn px" data-new>${_t("Новый класс")}</button><button class="btn px" data-ren>${_t("Переименовать")}</button><button class="btn px" data-rm>${_t("Удалить")}</button></div>
        ${table()}
        <details class="tc-box"><summary class="px">${_t("Список учеников")}</summary>
          <p class="hint">${_t("По одному имени в строке, как ученики подписывают сохранение.")}</p>
          <textarea data-list rows="6">${esc(k.students.join('\n'))}</textarea>
          <button class="btn px" data-save>${_t("Сохранить список")}</button></details>
        <details class="tc-box" open><summary class="px">${_t("Добавить результаты")}</summary>
          <label class="btn px tc-file">${_t("Загрузить файлы учеников")}<input type="file" accept=".json,.txt,application/json" multiple data-file hidden></label>
          ${CV.hasSave() ? `<button class="btn px" data-here>${_t("Сохранение с этого компьютера")}</button>` : ''}
          <textarea data-codes rows="3" placeholder="${esc(_t("Или вставь коды учеников (CV1-…), каждый с новой строки"))}"></textarea>
          <button class="btn px" data-add>${_t("Добавить коды")}</button></details>
        <div class="row2"><button class="btn orange px" data-csv>${_t("Скачать CSV класса")}</button><button class="btn px" data-proj>${_t("Показать урок на проекторе")}</button></div>
        <div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`;
      const q = s => m.el.querySelector(s);
      q('[data-x]').onclick = () => ui.close(m);
      q('[data-k]').onchange = e => { d.cur = e.target.value; k = current(d); put(d); render(); };
      q('[data-new]').onclick = () => { const n = prompt(_t("Название класса, например 7А"), ''); if (n === null) return; k = newClass(d, n.trim()); put(d); render(); };
      q('[data-ren]').onclick = () => { const n = prompt(_t("Новое название класса"), k.name); if (!n) return; k.name = n.trim(); put(d); render(); };
      q('[data-rm]').onclick = () => {
        if (!confirm(_t("Удалить класс «{0}» вместе с результатами?", k.name))) return;
        d.classes = d.classes.filter(c => c !== k); k = current(d); d.cur = k ? k.id : ''; put(d); render();
      };
      q('[data-save]').onclick = () => {
        const names = q('[data-list]').value.split('\n').map(x => x.trim()).filter(Boolean);
        const taken = new Set();
        k.students = names.map(n => {
          let label = n, i = 2;
          while (taken.has(norm(label))) label = n + ' (' + i++ + ')';
          taken.add(norm(label));
          return label;
        });
        put(d); CV.sfx('ok'); render();
      };
      m.el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const n = k.students[+b.dataset.del]; k.students.splice(+b.dataset.del, 1); delete k.res[norm(n)]; put(d); render(); });
      const took = (ok, bad) => { put(d); CV.sfx(ok ? 'ok' : 'bad'); ui.toast(bad ? _t("Добавлено: {0}, не удалось прочитать: {1}", ok, bad) : _t("Добавлено результатов: {0}", ok), ok ? '#2f8a4a' : '#c24470'); render(); };
      q('[data-add]').onclick = () => {
        let ok = 0, bad = 0;
        for (const line of q('[data-codes]').value.split('\n').map(x => x.trim()).filter(Boolean)) { const o = fromText(line); if (o && addResult(k, o)) ok++; else bad++; }
        took(ok, bad);
      };
      const here = q('[data-here]');
      if (here) here.onclick = () => { const s = CV.load(); took(s && addResult(k, summary(s)) ? 1 : 0, s ? 0 : 1); };
      q('[data-file]').onchange = async e => {
        let ok = 0, bad = 0;
        for (const f of e.target.files) { const o = fromText(await f.text()); if (o && addResult(k, o)) ok++; else bad++; }
        took(ok, bad);
      };
      q('[data-csv]').onclick = () => download(k);
      q('[data-proj]').onclick = () => CV.projector.open();
    };
    const m = ui.open('ask teacher', '');
    render();
  }

  /* ---------- сторона ученика: класс, файл и код для учителя ---------- */
  function studentFile() {
    const s = CV.state, o = summary(s);
    const lat = String(s.name || '').replace(/[^a-z0-9-]+/gi, '');
    const name = 'capedu-' + (lat || 'uchenik') + (s.klass ? '-' + String(s.klass).replace(/[^a-z0-9-]+/gi, '') : '') + '.json';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    CV.sfx('ok'); ui.toast(_t("Файл {0} скачан. Отдай его учителю", name), '#2f8a4a');
  }
  function studentCode() {
    const t = toCode(summary(CV.state));
    const ok = () => { CV.sfx('ok'); ui.toast(_t("Код скопирован. Отправь его учителю"), '#2f8a4a'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => showCode(t));
    else showCode(t);
  }
  function showCode(t) {
    const m = ui.open('ask', `<h3 class="px">${_t("Код для учителя")}</h3><p class="hint">${_t("Скопируй этот код и отправь учителю.")}</p>
      <textarea class="tc-code" readonly rows="5">${esc(t)}</textarea><div class="row2"><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('textarea').select();
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  }

  CV.teacher = { open, summary, addResult, toCode, fromText, studentFile, studentCode, classRows, db, norm };
})();
