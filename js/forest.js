/* CapEdu Valley — «Лесная перепись» у лесоруба Серика. Вечером Серик планирует завтрашнюю рубку и просит
   написать функцию chooseTrees(trees): она получает массив деревьев и возвращает номера тех, что можно срубить.
   Три уровня: условие (возраст), сортировка и лимит (не больше трёх), исключения (гнёзда). Код работает в Web Worker. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;

  // возраст в годах, row — ряд, nest — на дереве гнездо
  const T = (ages, nests) => ages.map((age, i) => ({ id: i + 1, age, row: Math.floor(i / 5) + 1, nest: !!(nests && nests.includes(i + 1)) }));
  const LEVELS = [
    {
      id: 1, title: _t("Старые деревья"),
      goal: _t("Серик рубит только старые деревья: возраст 60 лет и больше. Верни массив номеров (t.id) таких деревьев. Молодые трогать нельзя!"),
      trees: T([12, 64, 35, 80, 59, 61, 8, 72, 44, 60]),
      ref: ts => ts.filter(t => t.age >= 60).map(t => t.id),
      starter: _t("function chooseTrees(trees) {\n  const cut = [];\n  for (const t of trees) {\n    // t.id — номер, t.age — возраст в годах\n    // если дерево старое, добавь номер: cut.push(t.id)\n  }\n  return cut;\n}\n"),
      hint: "function chooseTrees(trees) {\n  const cut = [];\n  for (const t of trees) {\n    if (t.age >= 60) cut.push(t.id);\n  }\n  return cut;\n}\n",
    },
    {
      id: 2, title: _t("Не больше трёх"),
      goal: _t("Лес должен успевать вырасти: за день — не больше трёх деревьев. Выбери три самых старых из тех, кому 60 и больше. Пригодится сортировка: trees.slice().sort((a, b) => b.age - a.age)."),
      trees: T([66, 15, 90, 61, 30, 75, 102, 48, 63, 20]),
      ref: ts => ts.filter(t => t.age >= 60).sort((a, b) => b.age - a.age).slice(0, 3).map(t => t.id),
      starter: _t("function chooseTrees(trees) {\n  const cut = [];\n  for (const t of trees) {\n    if (t.age >= 60) cut.push(t.id);\n  }\n  // сейчас тут все старые деревья, а нужно только три самых старых\n  return cut;\n}\n"),
      hint: "function chooseTrees(trees) {\n  const old = trees.filter(t => t.age >= 60);\n  old.sort((a, b) => b.age - a.age);\n  return old.slice(0, 3).map(t => t.id);\n}\n",
    },
    {
      id: 3, title: _t("Птичьи гнёзда"),
      goal: _t("Весной на некоторых деревьях гнёзда (t.nest === true). Такие деревья не рубим, даже старые. Правила прежние: возраст от 60, не больше трёх, сначала самые старые."),
      trees: T([95, 70, 18, 88, 62, 40, 110, 66, 25, 81], [7, 1, 4]),
      ref: ts => ts.filter(t => t.age >= 60 && !t.nest).sort((a, b) => b.age - a.age).slice(0, 3).map(t => t.id),
      starter: _t("function chooseTrees(trees) {\n  const old = trees.filter(t => t.age >= 60);\n  old.sort((a, b) => b.age - a.age);\n  // t.nest — на дереве гнездо: его оставляем\n  return old.slice(0, 3).map(t => t.id);\n}\n"),
      hint: "function chooseTrees(trees) {\n  const old = trees.filter(t => t.age >= 60 && !t.nest);\n  old.sort((a, b) => b.age - a.age);\n  return old.slice(0, 3).map(t => t.id);\n}\n",
    },
  ];

  /* ---------- запуск кода в отдельном потоке ---------- */
  function run(code, trees) {
    return new Promise(resolve => {
      let w, url, done = false;
      const fin = r => { if (done) return; done = true; clearTimeout(t); try { w && w.terminate(); } catch (e) { /* */ } if (url) URL.revokeObjectURL(url); resolve(r); };
      const noFn = _t("Не нашёл функцию chooseTrees(trees). Объяви её: function chooseTrees(trees) { ... }");
      const src = '"use strict";\n' + code + '\n;\nonmessage = function (e) { if (typeof chooseTrees !== "function") { postMessage({ error: ' + JSON.stringify(noFn) + ' }); return; } try { postMessage({ out: chooseTrees(e.data) }); } catch (err) { postMessage({ error: String(err && err.message || err) }); } };';
      try { url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(url); }
      catch (e) { fin({ error: _t("Браузер не дал запустить код: {0}", e.message) }); return; }
      const t = setTimeout(() => fin({ error: _t("Код работает слишком долго. Возможно, в нём бесконечный цикл.") }), 1500);
      w.onmessage = e => fin(e.data);
      w.onerror = e => { e.preventDefault(); fin({ error: (e.message || _t("Ошибка в коде")).replace(/^Uncaught /, '') }); };
      w.postMessage(trees.map(t => Object.assign({}, t)));
    });
  }
  // разбор ответа: что лишнее, что пропущено
  function check(lv, out) {
    if (!Array.isArray(out)) return { errs: [_t("Функция должна вернуть массив номеров, например [2, 4, 8]. Сейчас вернула: {0}", JSON.stringify(out === undefined ? null : out).slice(0, 40))] };
    const ref = lv.ref(lv.trees.map(t => Object.assign({}, t))), errs = [], ids = [...new Set(out.map(Number))];
    const byId = id => lv.trees.find(t => t.id === id);
    for (const id of ids) {
      const t = byId(id);
      if (!t) errs.push(_t("Дерева №{0} нет в лесу", id));
      else if (!ref.includes(id)) errs.push(t.age < 60 ? _t("№{0} ещё молодое: возраст {1}", id, t.age) : t.nest ? _t("На №{0} гнездо — его оставляем", id) : _t("№{0} (возраст {1}) лишнее: есть деревья старше, а рубим не больше трёх", id, t.age));
    }
    for (const id of ref) if (!ids.includes(id)) errs.push(_t("Пропущено старое дерево №{0} (возраст {1})", id, byId(id).age));
    return { errs, ids, ref };
  }

  /* ---------- окно ---------- */
  let IMG = null;
  const imgs = () => IMG || (IMG = CV.spr.trees.map(c => c.toDataURL()));
  function open(start) {
    const s = CV.state;
    s.forest = s.forest || { lvl: 0, code: {} };
    const F = s.forest;
    let li = Math.min(start == null ? F.lvl : start, LEVELS.length - 1, F.lvl), busy = false;
    const m = ui.open('mg mg-code forest', `
      <div class="mg-head modal-card"><span class="px">${CV.iconHTML('axe', 'sm')} ${_t("Лесная перепись Серика")}</span><span class="cg-tabs"></span></div>
      <div class="mg-body">
        <div class="modal-card cg-left">
          <div class="px cg-title"></div>
          <p class="cg-goal"></p>
          <div class="cg-editor"><pre class="cg-lines" aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(_t("Код функции chooseTrees"))}"></textarea></div>
          <div class="cg-btns">
            <button class="btn green px" data-run>${_t("▶ Запустить")}</button>
            <button class="btn px" data-hint>${_t("Подсказка (−10 энергии)")}</button>
            <button class="btn px" data-reset>${_t("Сбросить")}</button>
            <button class="btn ghost px" data-exit>${_t("Выйти")}</button>
          </div>
        </div>
        <div class="cg-right">
          <div class="modal-card"><p class="fr-cap">${_t("Под деревом — его возраст в годах. 🪺 — гнездо.")}</p><div class="fr-forest"></div></div>
          <div class="cg-log"></div>
        </div>
      </div>`, { wrap: 'full garden', onKey: e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { go(); return true; }
        if (e.target && e.target.tagName === 'TEXTAREA' && e.key !== 'Escape') return true;
        return false;
      } });
    const q = x => m.el.querySelector(x);
    const ta = q('textarea'), lines = q('.cg-lines'), forest = q('.fr-forest'), log = q('.cg-log');
    const sync = () => { lines.textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); lines.scrollTop = ta.scrollTop; };
    ta.addEventListener('input', () => { F.code[LEVELS[li].id] = ta.value; sync(); });
    ta.addEventListener('scroll', () => { lines.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Tab') { e.preventDefault(); const a = ta.selectionStart; ta.value = ta.value.slice(0, a) + '  ' + ta.value.slice(ta.selectionEnd); ta.selectionStart = ta.selectionEnd = a + 2; ta.dispatchEvent(new Event('input')); }
      else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
        const a = ta.selectionStart, line = ta.value.slice(0, a).split('\n').pop();
        let ind = (line.match(/^\s*/) || [''])[0]; if (/\{\s*$/.test(line)) ind += '  ';
        e.preventDefault(); ta.value = ta.value.slice(0, a) + '\n' + ind + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = a + 1 + ind.length; ta.dispatchEvent(new Event('input'));
      }
    });
    function draw(lv, mark) {
      const im = imgs();
      forest.innerHTML = lv.trees.map((t, i) => {
        const st = mark ? mark[t.id] : '';
        return `<div class="fr-tree ${st || ''}" title="${esc(_t("№{0}: возраст {1}", t.id, t.age))}">
          <img src="${im[i % im.length]}" alt="">${t.nest ? '<i class="fr-nest"></i>' : ''}
          <b class="px">№${t.id}</b><span>${t.age}</span></div>`;
      }).join('');
    }
    function tabs() {
      q('.cg-tabs').innerHTML = LEVELS.map((lv, i) => `<button class="cg-tab px ${i === li ? 'on' : ''} ${F.lvl > i ? 'done' : ''}" data-l="${i}" ${i > F.lvl ? 'disabled' : ''}>${F.lvl > i ? '✓' : i + 1}</button>`).join('');
      m.el.querySelectorAll('.cg-tab').forEach(b => b.onclick = () => { if (busy) return; li = +b.dataset.l; CV.sfx('select'); load(); });
    }
    function load() {
      const lv = LEVELS[li];
      tabs();
      q('.cg-title').textContent = _t("Уровень {0}: {1}", lv.id, lv.title);
      q('.cg-goal').textContent = lv.goal;
      ta.value = F.code[lv.id] != null ? F.code[lv.id] : lv.starter; sync();
      draw(lv);
      log.innerHTML = `<p class="cg-muted">${_t("Напиши функцию и нажми «Запустить» (или Ctrl+Enter). Отмеченные деревья Серик срубит завтра.")}</p>`;
    }
    async function go() {
      if (busy) return;
      if (!CV.useEnergy(3)) return;
      busy = true; q('[data-run]').disabled = true;
      const lv = LEVELS[li];
      log.innerHTML = `<p class="cg-muted">${_t("Запускаю…")}</p>`;
      const r = await run(ta.value, lv.trees);
      busy = false; if (!m.wrap.isConnected) return;
      q('[data-run]').disabled = false;
      if (r.error) { CV.sfx('bad'); log.innerHTML = `<p class="cg-err">${esc(r.error)}</p>`; return; }
      const c = check(lv, r.out);
      if (c.ids) {
        const mark = {};
        for (const id of c.ids) mark[id] = c.ref.includes(id) ? 'cut' : 'bad';
        for (const id of c.ref) if (!c.ids.includes(id)) mark[id] = 'miss';
        draw(lv, mark);
      }
      if (c.errs.length) {
        CV.sfx('bad');
        log.innerHTML = `<p class="cg-err px">${_t("Серик качает головой:")}</p>${c.errs.slice(0, 4).map(x => `<p class="cg-err">✕ ${esc(x)}</p>`).join('')}`;
        return;
      }
      const first = F.lvl <= li;
      if (first) F.lvl = li + 1;
      const rew = CV.reward(first ? { stars: 50 + li * 25, coins: 20, xp: { cs50: 25, backend: 15 } } : { stars: 10 });
      CV.sfx('win');
      log.innerHTML = `<p class="cg-ok px">${_t("Верно! Завтра Серик срубит: №{0}", c.ref.join(', №'))}</p><p class="reward px">${esc(rew)}</p>
        ${li + 1 < LEVELS.length ? `<button class="btn orange px" data-next>${_t("Следующий уровень →")}</button>` : `<p class="cg-ok">${_t("Все задачи Серика решены! Лес под присмотром.")}</p>`}`;
      tabs();
      const nx = q('[data-next]'); if (nx) nx.onclick = () => { li++; CV.sfx('click'); load(); };
      CV.hud.update(); CV.save();
    }
    q('[data-run]').onclick = go;
    q('[data-hint]').onclick = () => { if (busy || !CV.useEnergy(10)) return; ta.value = LEVELS[li].hint; ta.dispatchEvent(new Event('input')); CV.sfx('select'); ui.toast(_t("Подсказка в редакторе. Разберись, почему это работает, и запусти")); };
    q('[data-reset]').onclick = () => { if (busy) return; ta.value = LEVELS[li].starter; ta.dispatchEvent(new Event('input')); CV.sfx('click'); };
    q('[data-exit]').onclick = () => ui.close(m);
    load();
    setTimeout(() => ta.focus(), 60);
  }

  // разговор с Сериком: с 17:00 он планирует завтрашнюю рубку и просит помощи
  const EVENING = 17 * 60;
  function talk(v, D) {
    const s = CV.state, F = s.forest || { lvl: 0 };
    if (s.minutes < EVENING) return false;
    const all = F.lvl >= LEVELS.length;
    D(all ? _t("Вечер — время планировать рубку. Твой код уже выбирает деревья лучше меня! Хочешь перерешать задачи?")
      : F.lvl ? _t("Добрый вечер! Готов к следующей задаче? Чем умнее план, тем здоровее лес.")
        : _t("Вечером я планирую, какие деревья рубить завтра. Считать возраст каждого дерева долго… Поможешь написать программу? Функция получит список деревьев, а вернёт номера тех, что пора рубить."),
    [{ t: all ? _t("Открыть задачи") : _t("Помочь с планом рубки"), fn: () => open() }, { t: _t("Не сегодня") }]);
    return true;
  }
  const done = s => ((s || CV.state).forest || {}).lvl || 0;

  CV.forest = { LEVELS, open, talk, run, check, done };
})();
