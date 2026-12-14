/* CapEdu Valley — режим для показа на уроке.
   1) Презентация модуля: учитель выводит на проектор любой модуль курса (или урок безопасности) крупными слайдами —
      история ментора, конспект по пунктам, код, вопросы проверки (ответ открывается кнопкой) и практика в игре.
      Кнопка «Следующий шаг →» (или → / Пробел), «←» — назад, F — во весь экран, Esc — выход.
   2) Игра на проекторе (настройка): крупный текст, без панели заданий и подсказок, чтобы класс видел только мир. */
(function () {
  const CV = window.CV, ui = CV.ui, esc = CV.esc;

  // все колоды: 12 модулей курса и уроки безопасности
  function decks() {
    const D = CV.course.LESSONS.map((l, i) => ({ key: 'c' + i, label: _t("Модуль {0}: {1}", i + 1, l.title), l, who: l.short + ' · ' + l.where, color: CV.DIRS[l.xp].color }));
    if (CV.security) CV.security.LESSONS.forEach((l, i) => D.push({ key: 's' + i, label: _t("Безопасность {0}: {1}", i + 1, l.title), l, who: _t("Айдос · почтальон"), color: '#4a7fd0' }));
    return D;
  }
  // колода → слайды
  function slides(d) {
    const l = d.l, S = [];
    S.push({ k: 'title', h: d.label, sub: d.who });
    if (l.story) S.push({ k: 'story', h: _t("История"), html: esc(l.story) });
    l.theory.forEach((t, i) => S.push({ k: 'theory', h: _t("Конспект · {0}/{1}", i + 1, l.theory.length), html: t }));
    if (l.code) S.push({ k: 'code', h: _t("Пример"), code: l.code });
    l.quiz.forEach((q, i) => S.push({ k: 'quiz', h: _t("Вопрос {0}/{1}", i + 1, l.quiz.length), q }));
    S.push({ k: 'practice', h: _t("Теперь — в игре"), html: esc(l.practice || '') + (d.key[0] === 'c' ? '<br><br>' + _t("Найдите в долине: {0}", esc(d.who)) : '') });
    return S;
  }

  function open(startKey) {
    const D = decks();
    let di = Math.max(0, D.findIndex(d => d.key === startKey)), si = 0, S = slides(D[di]), shown = false;
    const m = ui.open('proj', '', { wrap: 'full proj-wrap', onKey: e => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter' || e.key === 'PageDown') { next(); return true; }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') { prev(); return true; }
      if (e.key === 'f' || e.key === 'F' || e.key === 'а' || e.key === 'А') { full(); return true; }
      return false;
    } });
    const full = () => { const el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen && document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); };
    function next() {
      const s = S[si];
      if (s.k === 'quiz' && !shown) { shown = true; return render(); } // сначала класс думает, потом — ответ
      if (si < S.length - 1) { si++; shown = false; CV.sfx('click'); render(); }
      else if (di < D.length - 1) { di++; S = slides(D[di]); si = 0; shown = false; CV.sfx('click'); render(); }
    }
    function prev() { if (si > 0) { si--; shown = false; CV.sfx('click'); render(); } }
    function body(s) {
      if (s.k === 'title') return `<div class="pj-title"><span class="pj-dot" style="background:${D[di].color}"></span><h1>${esc(s.h)}</h1><p>${esc(s.sub)}</p></div>`;
      if (s.k === 'code') return `<h2>${esc(s.h)}</h2><pre class="pj-code">${esc(s.code)}</pre>`;
      if (s.k === 'quiz') {
        const q = s.q;
        return `<h2>${esc(s.h)}</h2><p class="pj-q">${esc(q.q)}</p>${q.code ? `<pre class="pj-code">${esc(q.code)}</pre>` : ''}
          <ol class="pj-opts">${quizOrder(q).map(o => `<li class="${shown && o === q.o[0] ? 'right' : ''}">${esc(o)}</li>`).join('')}</ol>
          ${shown && q.why ? `<p class="pj-why">${esc(q.why)}</p>` : ''}`;
      }
      return `<h2>${esc(s.h)}</h2><p class="pj-text">${s.html}</p>`;
    }
    // варианты ответа в постоянном перемешанном порядке (правильный — не всегда первый)
    function quizOrder(q) {
      const o = q.o.slice(); let h = 0; for (const c of q.q) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      for (let i = o.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [o[i], o[j]] = [o[j], o[i]]; }
      return o;
    }
    function render() {
      const s = S[si], last = si === S.length - 1 && di === D.length - 1;
      m.el.innerHTML = `<div class="pj-top">
          <select data-d>${D.map((d, i) => `<option value="${i}" ${i === di ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}</select>
          <span class="pj-n">${si + 1} / ${S.length}</span>
          <button class="btn px" data-f title="F">${_t("Во весь экран")}</button><button class="btn px" data-x>${_t("Выход")}</button></div>
        <div class="pj-slide pj-${s.k}">${body(s)}</div>
        <div class="pj-bar"><i style="width:${(si + 1) / S.length * 100}%;background:${D[di].color}"></i></div>
        <div class="pj-nav"><button class="btn px" data-p ${si ? '' : 'disabled'}>${_t("← Назад")}</button>
          <button class="btn orange px" data-n ${last && (s.k !== 'quiz' || shown) ? 'disabled' : ''}>${s.k === 'quiz' && !shown ? _t("Показать ответ") : si === S.length - 1 ? _t("Следующий модуль →") : _t("Следующий шаг →")}</button></div>`;
      const q = x => m.el.querySelector(x);
      q('[data-n]').onclick = next; q('[data-p]').onclick = prev; q('[data-f]').onclick = full;
      q('[data-x]').onclick = () => { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); ui.close(m); };
      q('[data-d]').onchange = e => { di = +e.target.value; S = slides(D[di]); si = 0; shown = false; render(); };
    }
    render();
  }

  /* ---------- игра на проекторе: минимальный HUD и крупный текст ---------- */
  CV.settings.projector = !!CV.settings.projector;
  const apply = () => document.documentElement.classList.toggle('projector-ui', !!CV.settings.projector);
  const saveSettings = CV.saveSettings;
  CV.saveSettings = function () { saveSettings(); apply(); };
  apply();
  function toggle(v) { CV.settings.projector = v == null ? !CV.settings.projector : !!v; CV.saveSettings(); }

  CV.projector = { open, decks, slides, toggle };
})();
