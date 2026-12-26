/* CapEdu Valley — интерфейс: HUD, окна, диалоги, рюкзак, меню, финал */
(function () {
  const CV = window.CV;
  const $ = (s, r) => (r || document).querySelector(s);
  const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const icon = (id, cls) => `<img class="ico ${cls || ''}" src="${CV.iconURL[CV.itemIcon(id)]}" alt="">`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  CV.fmt = fmt; CV.esc = esc; CV.iconHTML = icon;

  const ui = (CV.ui = { stack: [] });

  /* ---------- окна ---------- */
  ui.open = function (cls, html, opts) {
    opts = opts || {};
    const ov = $('#overlay');
    const el = h(`<div class="modal ${cls}">${html}</div>`);
    const wrap = h(`<div class="modal-wrap ${opts.wrap || ''}"></div>`);
    wrap.appendChild(el);
    ov.appendChild(wrap);
    ov.classList.remove('hidden');
    const m = { el, wrap, onKey: opts.onKey, closable: opts.closable !== false, onClose: opts.onClose };
    ui.stack.push(m);
    CV.paused = true;
    return m;
  };
  ui.close = function (m) {
    m = m || ui.stack[ui.stack.length - 1];
    if (!m) return;
    const i = ui.stack.indexOf(m);
    if (i < 0) return;
    ui.stack.splice(i, 1);
    m.wrap.remove();
    if (m.cleanup) m.cleanup();
    if (!ui.stack.length) { $('#overlay').classList.add('hidden'); CV.paused = false; }
    if (m.onClose) m.onClose();
  };
  ui.closeAll = () => { while (ui.stack.length) ui.close(); };
  ui.top = () => ui.stack[ui.stack.length - 1];
  ui.key = function (e) {
    const m = ui.top();
    if (!m) return false;
    if (m.onKey && m.onKey(e) === true) return true;
    if (e.key === 'Escape' && m.closable) { ui.close(m); CV.sfx('click'); }
    return true;
  };

  ui.toast = function (msg, color) {
    const box = $('#toasts');
    const t = h(`<div class="toast px">${esc(msg)}</div>`);
    if (color) t.style.borderColor = color;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    const long = CV.settings.big || CV.settings.calm ? 2600 : 0; // крупный текст и спокойный режим — сообщения висят дольше
    setTimeout(() => t.classList.add('out'), 2600 + long);
    setTimeout(() => t.remove(), 3100 + long);
  };

  /* ---------- HUD ---------- */
  CV.hud = {
    build() {
      const el = $('#hud');
      el.innerHTML = `
        <div class="panel hud-time">
          <div class="hud-top"><span class="season-chip px" id="h-season"></span><span class="hud-day px" id="h-day"></span><span class="hud-clock px" id="h-clock"></span></div>
          <div class="energy" title="${_t("Энергия")}"><img class="ico sm" src="${CV.iconURL.bolt}" alt=""><div class="bar"><i id="h-energy"></i><b class="px" id="h-en"></b></div></div>
        </div>
        <div class="hud-right">
          <div class="panel hud-money"><span>${icon('coin', 'sm')}<b class="px" id="h-coins"></b></span><span>${icon('star', 'sm')}<b class="px" id="h-stars"></b></span></div>
          <div class="panel hud-quests" id="h-qpanel"><h4 class="px">${_t("Задание")}</h4><ul id="h-quests"></ul></div>
        </div>
        <div class="hud-bottom"><div class="panel hotbar" id="hotbar"></div></div>
        <div class="hud-buttons">
          <button class="hbtn px" id="btn-map" title="${_t("Карта (M)")}">M</button>
          <button class="hbtn" id="btn-bag" title="${_t("Рюкзак (I)")}">${icon('chest')}</button>
          <button class="hbtn px" id="btn-pause" title="${_t("Меню (Esc)")}">II</button>
        </div>`;
      $('#btn-bag').onclick = () => { CV.sfx('click'); ui.inventory(); };
      $('#btn-map').onclick = () => { CV.sfx('click'); CV.game.showMap(); };
      $('#btn-pause').onclick = () => { CV.sfx('click'); ui.pause(); };
      $('#h-qpanel').onclick = () => $('#h-qpanel').classList.toggle('collapsed');
      if (!this.rz) { this.rz = true; addEventListener('resize', () => this.layout()); document.fonts && document.fonts.ready.then(() => this.layout()); }
      this.update();
    },
    // если время и монеты не помещаются в одну строку — монеты уходят под время
    layout() {
      const hud = $('#hud'), t = $('.hud-time'), m = $('.hud-money');
      if (!hud || !t || !m || hud.classList.contains('hidden')) return;
      const tw = t.getBoundingClientRect().width, mw = m.getBoundingClientRect().width;
      const gap = parseFloat(getComputedStyle(t).left) || 10;
      const stack = tw + mw + gap * 3 > innerWidth;
      hud.classList.toggle('stack', stack);
      hud.style.setProperty('--stack-top', Math.round(t.getBoundingClientRect().bottom + 8) + 'px');
      // крупный системный шрифт на телефоне (Android увеличивает текст, а не панели) — раздвигаем то, что налезло
      const q = $('.hud-quests'), btns = $('.hud-buttons');
      if (q) q.style.marginTop = '';
      if (btns) btns.style.top = '';
      const R = el => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none' ? el.getBoundingClientRect() : null;
      const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const below = (el, rs, prop) => { // сдвинуть el ниже всех панелей rs, с которыми он пересекается
        for (let k = 0; k < 4; k++) {
          const r = R(el); if (!r) return;
          const lo = Math.max(...rs.filter(x => hit(r, x)).map(x => x.bottom), -1);
          if (lo < 0) return;
          if (prop === 'top') el.style.top = Math.round(lo + 6) + 'px';
          else el.style.marginTop = Math.round(lo + 6 - r.top + (parseFloat(el.style.marginTop) || 0)) + 'px';
        }
      };
      below(btns, [R(t)], 'top');
      below(q, [R(t), R(btns)], 'margin');
      below(btns, [R(t), R(m), R(q)], 'top');
      const toasts = $('#toasts');
      if (toasts) toasts.style.top = stack ? Math.round(m.getBoundingClientRect().bottom + 12) + 'px' : '';
    },
    update() {
      const s = CV.state; if (!s || !$('#h-day')) return;
      $('#h-day').textContent = _t("День {0}", s.day);
      const se = CV.season(), left = CV.seasonLeft();
      const chip = $('#h-season');
      chip.style.background = se.c;
      chip.innerHTML = `${se.n}<small>${left === null ? _t("от админа") : left === 1 ? _t("посл. день") : _t("ещё {0} дн.", left)}</small>`;
      chip.title = se.n + ': ' + (left === null ? _t("сезон закрепил админ") : left === 1 ? _t("последний день сезона") : _t("до конца сезона {0} дн.", left));
      const hh = Math.floor(s.minutes / 60) % 24, mm = Math.floor(s.minutes % 60 / 10) * 10;
      $('#h-clock').textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      const e = $('#h-energy');
      e.style.width = s.energy + '%';
      e.className = s.energy < 25 ? 'low' : '';
      $('#h-en').textContent = Math.round(s.energy);
      $('#h-coins').textContent = fmt(s.coins);
      $('#h-stars').textContent = fmt(s.stars);
      this.layout();
      const q = CV.quests(), todo = q.filter(x => !x.d && !x.course), done = q.filter(x => x.d).length; // курс — отдельной строкой сверху
      const dl = CV.daily && CV.daily.line(); // поручение дня — первой строкой
      const hl = CV.hide && CV.hide.line(); // Байт спрятался
      const cl = CV.course && CV.course.line(); // учебный курс CapEdu — главная строка
      $('#h-quests').innerHTML = `${((cl ? `<li class="course ${cl.done ? 'ok' : ''}" title="${_t("Учебный план")}">${icon('book', 'xs')}<span>${esc(cl.t)}</span></li>` : '') + (hl ? `<li class="daily">${esc(hl.t)}</li>` : '') + (dl ? `<li class="daily ${dl.done ? 'ok' : ''}">${esc(dl.t)}</li>` : '') + todo.slice(0, cl ? 1 : 2).map(x => `<li class="${x.lock ? 'lock' : ''} ${x.extra ? 'extra' : ''}"><i></i>${esc(x.t)}</li>`).join('')
        + (todo.length > (cl ? 1 : 2) ? `<li class="more">${_t("и ещё {0}…", todo.length - (cl ? 1 : 2))}</li>` : ''))}<li class="count">${_t("Выполнено: {0} из {1}", done, q.length)}</li>`;
      const guide = CV.learning.guide(s);
      if (guide) {
        $('#h-quests').innerHTML = '<li class="course"><span>' + esc(guide) + '</span></li>';
      }
      const cli = $('#h-quests .course'); if (cli) cli.onclick = e => { e.stopPropagation(); if (guide) ui.study(); else CV.course.plan(); };
      CV.course && CV.course.check();
      const hb = $('#hotbar');
      let html = '';
      for (let i = 0; i < 8; i++) {
        const it = s.inv[i];
        html += `<button class="slot ${i === s.sel ? 'sel' : ''}" data-i="${i}" title="${it ? esc(CV.ITEMS[it.id].name) : ''}">
          <span class="key px">${i + 1}</span>${it ? icon(it.id) + (it.n > 1 || it.id === 'seed' ? `<span class="n px">${it.n}</span>` : '') : ''}</button>`;
      }
      hb.innerHTML = html;
      hb.querySelectorAll('.slot').forEach(b => b.onclick = () => {
        const i = +b.dataset.i, it = s.inv[i];
        if (i === s.sel && it && CV.FOOD[it.id]) { CV.eat(it.id); return; } // второе нажатие на еду — съесть
        s.sel = i; CV.sfx('select'); this.update();
      });
    },
  };

  /* ---------- диалог с ментором ---------- */
  ui.dialog = function (o) {
    const dir = o.tag ? CV.DIRS[o.tag] : null;
    const m = ui.open('dialog', `
      <div class="portrait" style="background:${o.bg || '#d8ccf5'}"><img src="${CV.portraitURL(o.who)}" alt=""></div>
      <div class="dlg-body">
        <div class="dlg-name px">${esc(o.name)} ${dir ? `<span class="tag px" style="background:${dir.color}">${dir.name}</span>` : ''}</div>
        <p class="dlg-text"></p>
        <div class="dlg-opts"></div>
      </div>`, { wrap: 'bottom', onKey: e => {
        const n = parseInt(e.key, 10);
        if (!done) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'у' || e.key === 'У') { finish(); return true; } return false; }
        if (n >= 1 && n <= opts.length) { pick(n - 1); return true; }
        if (e.key === 'Enter' || e.key === ' ') { pick(0); return true; }
        return false;
      } });
    const opts = o.options || [{ t: _t("Понятно") }];
    const tx = $('.dlg-text', m.el), oc = $('.dlg-opts', m.el);
    let i = 0, done = false;
    const full = o.text;
    const timer = setInterval(() => { i += 2; tx.textContent = full.slice(0, i); if (i % 8 === 0) CV.sfx('talk'); if (i >= full.length) finish(); }, 22);
    function finish() {
      clearInterval(timer); tx.textContent = full; if (done) return; done = true;
      oc.innerHTML = opts.map((x, j) => `<button class="btn ${j === 0 ? 'orange' : ''} px">${j + 1} · ${esc(x.t)}</button>`).join('');
      oc.querySelectorAll('button').forEach((b, j) => b.onclick = () => pick(j));
    }
    function pick(j) { CV.sfx('click'); ui.close(m); if (opts[j].fn) opts[j].fn(); }
    m.cleanup = () => clearInterval(timer);
    m.el.onclick = e => { if (!done && e.target.tagName !== 'BUTTON') finish(); };
    return m;
  };

  /* ---------- рюкзак и навыки ---------- */
  ui.inventory = function () {
    const s = CV.state;
    let cur = s.sel;
    const m = ui.open('inventory', `
      <div class="inv-left">
        <h3 class="px">${_t("Рюкзак")}</h3>
        <div class="inv-grid"></div>
        <div class="inv-desc panel-in"></div>
      </div>
      <div class="inv-right">
        <h3 class="px">${_t("Навыки")}</h3>
        <div class="skills"></div>
        <p class="note px"></p>
        <button class="btn wide px" data-close>${_t("Закрыть · Esc")}</button>
      </div>`, { onKey: e => { if (e.key === 'i' || e.key === 'I' || e.key === 'ш' || e.key === 'Ш' || e.key === 'Tab') { ui.close(m); return true; } } });
    const grid = $('.inv-grid', m.el), desc = $('.inv-desc', m.el);
    let moving = -1; // «Переместить»: следующая нажатая ячейка — куда положить
    function swap(a, b) {
      if (a === b || a < 0 || b < 0) return;
      const t = s.inv[a]; s.inv[a] = s.inv[b]; s.inv[b] = t;
      cur = b; if (b < 8) s.sel = b;
      CV.sfx('select'); CV.save(); CV.hud.update(); render();
    }
    function eat(i) {
      const it = s.inv[i];
      if (!it || !CV.FOOD[it.id]) return;
      if (s.energy >= 100) { CV.ui.toast(_t("Ты и так полон сил — оставь на потом"), '#b5653a'); return; }
      ui.close(m); CV.eat(it.id);
    }
    function pick(i) {
      if (moving >= 0) { const a = moving; moving = -1; if (a !== i) return swap(a, i); }
      else if (i === cur && s.inv[i] && CV.FOOD[s.inv[i].id]) return eat(i); // второе нажатие на еду — съесть
      cur = i; if (cur < 8) { s.sel = cur; CV.hud.update(); } CV.sfx('select'); render();
    }
    // перетаскивание мышью и пальцем: схватил предмет — отпустил над другой ячейкой
    let drag = null, dropped = false; // dropped — проглотить клик, который браузер шлёт после перетаскивания
    grid.addEventListener('pointerdown', e => {
      dropped = false;
      const b = e.target.closest('.slot'); if (!b || !s.inv[+b.dataset.i]) return;
      drag = { i: +b.dataset.i, x: e.clientX, y: e.clientY, on: false, ghost: null, id: e.pointerId };
    });
    const dragMove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
        drag.on = true;
        const src = grid.querySelector(`[data-i="${drag.i}"]`), r = src.getBoundingClientRect();
        drag.ghost = src.cloneNode(true); drag.ghost.className = 'slot inv-ghost';
        drag.ghost.style.width = r.width + 'px'; drag.ghost.style.height = r.height + 'px';
        document.body.appendChild(drag.ghost); src.classList.add('dragging');
      }
      if (drag.on) {
        e.preventDefault();
        drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
        grid.querySelectorAll('.slot.over').forEach(x => x.classList.remove('over'));
        drag.ghost.style.display = 'none';
        const t = document.elementFromPoint(e.clientX, e.clientY);
        drag.ghost.style.display = '';
        const o = t && t.closest('.inv-grid .slot'); if (o) o.classList.add('over');
      }
    };
    const dragEnd = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      if (!d.on) return;
      d.ghost.remove();
      const t = document.elementFromPoint(e.clientX, e.clientY), o = t && t.closest('.inv-grid .slot');
      dropped = true;
      if (o && e.type === 'pointerup') swap(d.i, +o.dataset.i); else render();
    };
    window.addEventListener('pointermove', dragMove, { passive: false });
    window.addEventListener('pointerup', dragEnd);
    window.addEventListener('pointercancel', dragEnd);
    const prevCleanup = m.cleanup;
    m.cleanup = () => {
      if (prevCleanup) prevCleanup();
      if (drag && drag.ghost) drag.ghost.remove();
      window.removeEventListener('pointermove', dragMove); window.removeEventListener('pointerup', dragEnd); window.removeEventListener('pointercancel', dragEnd);
    };
    function render() {
      grid.innerHTML = s.inv.map((it, i) => `<button class="slot ${i === cur ? 'sel' : ''} ${i === moving ? 'moving' : ''}" data-i="${i}">${i < 8 ? `<span class="key px">${i + 1}</span>` : ''}${it ? icon(it.id) + (it.n > 1 || it.id === 'seed' ? `<span class="n px">${it.n}</span>` : '') : ''}</button>`).join('');
      grid.classList.toggle('pick', moving >= 0);
      grid.querySelectorAll('.slot').forEach(b => b.onclick = () => {
        if (dropped) { dropped = false; return; } // клик сразу после перетаскивания не считаем
        pick(+b.dataset.i);
      });
      const it = s.inv[cur], food = it && CV.FOOD[it.id];
      desc.innerHTML = moving >= 0 ? `<p class="hint">${_t("Нажми на ячейку, куда положить предмет.")}</p><div class="inv-acts"><button class="btn px" data-m="cancel">${_t("Отмена")}</button></div>`
        : it ? `<div class="px t">${icon(it.id, 'sm')} ${esc(CV.ITEMS[it.id].name)}</div><p>${esc(CV.ITEMS[it.id].desc)}</p>
          <div class="inv-acts">${food ? `<button class="btn orange px" data-m="eat">${_t("Съесть · +{0} энергии", food)}</button>` : ''}<button class="btn px" data-m="move">${_t("Переместить")}</button></div>
          ${cur >= 8 ? `<p class="hint">${_t("Предметы из первых 8 ячеек попадают на панель быстрого доступа.")}</p>` : ''}
          <p class="hint">${_t("Предметы можно перетаскивать между ячейками.")}</p>`
        : `<p class="hint">${_t("Пустая ячейка. Выбери предмет, чтобы прочитать описание.")}</p>`;
      desc.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
        const a = b.dataset.m; CV.sfx('click');
        if (a === 'eat') eat(cur);
        else if (a === 'move') { moving = cur; render(); }
        else { moving = -1; render(); }
      });
    }
    render();
    const open = CV.fullstackOpen();
    $('.skills', m.el).innerHTML = ['cs50', 'frontend', 'backend', 'mobile', 'fullstack'].map(k => {
      const d = CV.DIRS[k], xp = s.xp[k];
      const locked = k === 'fullstack' && !open && !xp;
      return `<div class="skill"><div class="sk-top"><span>${icon(d.icon, 'sm')} ${d.name}</span><span>${locked ? _t("закрыто") : _t("ур. {0}", CV.level(xp))}</span></div>
        <div class="sk-bar"><i style="width:${locked ? 0 : xp % 100}%;background:${d.color}"></i></div></div>`;
    }).join('');
    $('.note', m.el).textContent = open ? _t("Fullstack открыт! Иди к фонтану на площади — там Demo Day.") : _t("Fullstack откроется, когда соберёшь проект в каждой зоне");
    $('[data-close]', m.el).onclick = () => ui.close(m);
  };

  /* ---------- пауза ---------- */
  const studyLabels = ({
    en:['Study mode','Current lesson','Course plan','Code Garden','Find the bug','Back to the valley'],
    kk:['Оқу режимі','Ағымдағы сабақ','Оқу жоспары','Код бағы','Қатені тап','Алқапқа оралу']
  })[document.documentElement.lang] || ['Учебный режим','Текущий урок','Учебный план','Код-сад','Найди ошибку','Вернуться в долину'];
  ui.study = function () {
    const [title, lesson, plan, garden, bugs, back] = studyLabels;
    const actions = [
      [lesson, CV.course.study], [plan, CV.course.plan], [garden, () => CV.codeGarden.open()],
      ['SQL', () => CV.mini.sql()], [bugs, () => CV.mini.bug()]
    ];
    const m = ui.open('pause study', `
      <h3 class="px">${title} · ${CV.course.doneCount()}/${CV.course.LESSONS.length}</h3>
      ${actions.map(([name],i)=>`<button class="btn px ${i?'':'orange'}" data-study="${i}">${name}</button>`).join('')}
      <button class="btn px" data-measure>${CV.learning.title}</button>
      <button class="btn px" data-x>${back}</button>`);
    m.el.querySelector('[data-measure]').onclick = CV.learning.open;
    m.el.querySelectorAll('[data-study]').forEach(b => b.onclick = () => actions[b.dataset.study][1]());
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  };

  ui.pause = function () {
    const m = ui.open('pause', `
      <h3 class="px">${_t("Пауза")}</h3>
      <button class="btn orange px" data-a="go">${_t("Продолжить")}</button>
      <button class="btn px" data-a="study">${studyLabels[0]} · L</button>
      <button class="btn px" data-a="bag">${_t("Рюкзак и навыки")}</button>
      <button class="btn px" data-a="ach">${_t("Значки · {0}/{1}", CV.ACH.filter(a => (CV.state.ach || {})[a.id]).length, CV.ACH.length)}</button>
      <button class="btn px" data-a="plan">${_t("Учебный план · {0}/{1}", CV.course.doneCount(), CV.course.LESSONS.length)}</button>
      <button class="btn px" data-a="pf">${_t("Портфолио")}</button>
      <button class="btn px" data-a="friends">${_t("Друзья")}</button>
      <button class="btn px" data-a="chat">${_t("Чат игроков")}</button>
      <button class="btn px" data-a="album">${_t("Фотоальбом")}</button>
      <button class="btn px" data-a="salbum">${_t("Альбом сезонов")}</button>
      <button class="btn px" data-a="herb">${_t("Гербарий · {0}/{1}", CV.herbarium ? CV.herbarium.count() : 0, CV.herbarium ? CV.herbarium.PLANTS.length : 12)}</button>
      <button class="btn px" data-a="report">${_t("Отчёт для учителя")}</button>
      ${((CV.net && CV.net.acc && CV.net.acc.admin) || CV.solo) && CV.admin ? `<button class="btn orange px" data-a="admin">${_t("Админ-панель")}</button>` : ''}
      <button class="btn px" data-a="set">${_t("Настройки")}</button>
      <button class="btn px" data-a="menu">${_t("Выйти в меню")}</button>
      <p class="hint">${_t("Прогресс сохраняется автоматически")}</p>`);
    m.el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      CV.sfx('click');
      const a = b.dataset.a;
      if (a === 'study') { ui.close(m); ui.study(); }
      if (a === 'go') ui.close(m);
      if (a === 'bag') { ui.close(m); ui.inventory(); }
      if (a === 'ach') { ui.close(m); ui.badges(); }
      if (a === 'album') { ui.close(m); CV.life.album(); }
      if (a === 'salbum') { ui.close(m); CV.seasonTasks.album(); }
      if (a === 'herb') { ui.close(m); CV.herbarium.open(); }
      if (a === 'report') { ui.close(m); CV.report.open(); }
      if (a === 'friends') { ui.close(m); CV.friends.list(); }
      if (a === 'chat') { ui.close(m); CV.chat.open(); }
      if (a === 'pf') { ui.close(m); CV.portfolio.open(); }
      if (a === 'plan') { ui.close(m); CV.course.plan(); }
      if (a === 'set') ui.settings();
      if (a === 'admin') { ui.close(m); CV.admin.open(); }
      if (a === 'menu') { CV.save(); ui.closeAll(); CV.game.toMenu(); }
    });
  };

  ui.badges = function () {
    const s = CV.state, got = s.ach || {};
    const n = CV.ACH.filter(a => got[a.id]).length;
    const m = ui.open('badges', `<h3 class="px">${_t("Значки · {0}/{1}", n, CV.ACH.length)}</h3>
      <div class="badge-grid">${CV.ACH.map(a => `<div class="badge ${got[a.id] ? 'got' : ''}">${icon(a.icon)}<b>${esc(a.n)}</b><span>${esc(a.d)}</span>${got[a.id] ? `<small class="px">${_t("день {0}", got[a.id])}</small>` : ''}</div>`).join('')}</div>
      <p class="hint">${_t("За каждый значок +25 очков")}</p>
      <button class="btn wide px" data-x>${_t("Закрыть · B")}</button>`, { onKey: e => { if (e.code === 'KeyB') { ui.close(m); return true; } } });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
  };

  ui.settings = function () {
    const st = CV.settings;
    const m = ui.open('settings', `
      <h3 class="px">${_t("Настройки")}</h3>
      <label class="row"><span>${_t("Язык")}</span><button class="btn px" data-s="lang">${CV.i18n.LANGS[CV.i18n.lang]}</button></label>
      <label class="row"><span>${_t("Звук")}</span><button class="btn px" data-s="sound"></button></label>
      <label class="row"><span>${_t("Громкость")}</span><input type="range" min="0" max="100" step="5" data-s="vol"></label>
      <label class="row"><span>${_t("Режим")}</span><button class="btn px" data-s="mode"></button></label>
      <label class="row"><span>${_t("Крупный текст")}</span><button class="btn px" data-s="big"></button></label>
      <label class="row"><span>${_t("Игра на проекторе<small>Крупный текст, без панели заданий и лишних кнопок — классу виден только мир</small>")}</span><button class="btn px" data-s="proj"></button></label>
      <label class="row"><span>${_t("Спокойный режим<small>День идёт вдвое медленнее, в викторинах нет таймера, сообщения висят дольше</small>")}</span><button class="btn px" data-s="calm"></button></label>
      <label class="row"><span>${_t("Сенсорное управление")}</span><button class="btn px" data-s="touch"></button></label>
      <label class="row"><span>${_t("Прогресс")}</span><button class="btn px danger" data-s="reset">${_t("Сбросить")}</button></label>
      <div class="keys"><b class="px">${_t("Управление")}</b>
        <p>${_t("<kbd>WASD</kbd>/<kbd>стрелки</kbd> — ходить · <kbd>E</kbd>/<kbd>Пробел</kbd> — действие · <kbd>1–8</kbd> — предмет · <kbd>I</kbd> — рюкзак · <kbd>M</kbd> — карта · <kbd>B</kbd> — значки · <kbd>O</kbd> — портфолио · <kbd>Esc</kbd> — меню")}</p></div>
      <button class="btn green px" data-close>${_t("Готово")}</button>`);
    const sync = () => {
      $('[data-s=sound]', m.el).textContent = st.sound ? _t("Вкл") : _t("Выкл");
      $('[data-s=touch]', m.el).textContent = { auto: _t("Авто"), on: _t("Вкл"), off: _t("Выкл") }[st.touch];
      $('[data-s=big]', m.el).textContent = st.big ? _t("Вкл") : _t("Выкл");
      $('[data-s=mode]', m.el).textContent = CV.solo ? _t("Одиночная") : _t("Мультиплеер");
      $('[data-s=calm]', m.el).textContent = st.calm ? _t("Вкл") : _t("Выкл");
      $('[data-s=proj]', m.el).textContent = st.projector ? _t("Вкл") : _t("Выкл");
      $('[data-s=vol]', m.el).value = st.vol == null ? 100 : st.vol;
    };
    sync();
    $('[data-s=sound]', m.el).onclick = () => { st.sound = !st.sound; CV.saveSettings(); sync(); CV.sfx('click'); };
    $('[data-s=mode]', m.el).onclick = () => { CV.sfx('click'); ui.close(m); CV.askMode(false); };
    $('[data-s=lang]', m.el).onclick = () => { const L = Object.keys(CV.i18n.LANGS); CV.i18n.set(L[(L.indexOf(CV.i18n.lang) + 1) % L.length]); };
    $('[data-s=vol]', m.el).oninput = e => { st.vol = +e.target.value; CV.saveSettings(); };
    $('[data-s=vol]', m.el).onchange = () => CV.sfx('coin');
    $('[data-s=big]', m.el).onclick = () => { st.big = !st.big; CV.saveSettings(); sync(); CV.sfx('click'); };
    $('[data-s=calm]', m.el).onclick = () => { st.calm = !st.calm; CV.saveSettings(); sync(); CV.sfx('click'); };
    $('[data-s=proj]', m.el).onclick = () => { CV.projector.toggle(); sync(); CV.sfx('click'); };
    $('[data-s=touch]', m.el).onclick = () => { st.touch = { auto: 'on', on: 'off', off: 'auto' }[st.touch]; CV.saveSettings(); sync(); CV.game.updateTouch(); CV.sfx('click'); };
    $('[data-s=reset]', m.el).onclick = () => {
      CV.sfx('click');
      const c = ui.open('ask', `<h3 class="px">${_t("Сбросить прогресс?")}</h3><p>${_t("Сохранение будет удалено, игра начнётся заново.")}</p>
        <div class="row2"><button class="btn px" data-n>${_t("Отмена")}</button><button class="btn danger px" data-y>${_t("Сбросить")}</button></div>`);
      $('[data-n]', c.el).onclick = () => ui.close(c);
      $('[data-y]', c.el).onclick = () => { CV.clearSave(); CV.state = null; ui.closeAll(); CV.game.toMenu(); };
    };
    $('[data-close]', m.el).onclick = () => ui.close(m);
  };

  /* ---------- лидеры ---------- */
  const shared = () => CV.net && CV.net.ready;
  ui.leadersHTML = function (hiId) {
    if (shared()) {
      const L = CV.net.rows.slice(0, 8);
      if (!L.length) return `<p class="hint">${_t("Пока никого. Пройди Demo Day первым!")}</p>`;
      return L.map((x, i) => `<div class="lead ${i === 0 ? 'gold' : ''} ${x.id === CV.net.uid ? 'me' : ''}"><span>${i + 1} · ${esc(x.nick)}</span><b class="px">${fmt(x.score)}</b></div>`).join('');
    }
    const L = CV.leaders().slice(0, 8);
    return L.map((x, i) => `<div class="lead ${i === 0 ? 'gold' : ''} ${x.id && String(x.id) === String(hiId) ? 'me' : ''}"><span>${i + 1} · ${esc(x.n)}</span><b class="px">${fmt(x.s)}</b></div>`).join('');
  };
  ui.leadersNote = () => shared()
    ? (CV.net.mode === 'supa' ? _t("Demo Day · сервер оценил ответы. Игровые звёзды сюда не входят.") : _t("Общая таблица без проверки сервером."))
    : _t("Таблица хранится на этом устройстве. Игроки А–Д — пример для сравнения.");
  if (CV.net) CV.net.onChange(() => {
    document.querySelectorAll('.lead-list:not(.hk-list)').forEach(el => { el.innerHTML = ui.leadersHTML(el.dataset.hi); });
    document.querySelectorAll('.lead-note').forEach(el => { el.textContent = ui.leadersNote(); });
  });
  ui.leaders = function () {
    const m = ui.open('leaders', `<h3 class="px">${_t("{0} Лидеры", icon('star', 'sm'))}</h3><div class="lead-list">${ui.leadersHTML()}</div>
      <p class="hint lead-note">${esc(ui.leadersNote())}</p>
      <button class="btn px" data-close>${_t("Назад")}</button>`);
    $('[data-close]', m.el).onclick = () => ui.close(m);
  };

  /* ---------- новое имя ---------- */
  // без сервера — любое имя; в артефакте Claude ник занимается за аккаунтом и должен быть свободен
  ui.askName = function (cb, preset) {
    const net = CV.net, shared = net && net.mode === 'claude';
    const m = ui.open('ask', `<h3 class="px">${_t("Как тебя зовут?")}</h3>
      <input class="px" maxlength="14" placeholder="${_t("Ник")}" value="${esc(shared && net.acc ? net.acc.nick : preset && preset !== _t("Ты") ? preset : '')}">
      <p class="hint err" hidden></p>
      <p class="hint">${shared ? _t("Ник уникален: у другого игрока такого же не будет.") : _t("Имя появится в таблице лидеров")}</p>
      <div class="row2"><button class="btn px" data-b>${_t("Назад")}</button><button class="btn orange px" data-go>${_t("Играть")}</button></div>`, {
      onKey: e => { if (e.key === 'Enter') { go(); return true; } return e.key !== 'Escape'; } });
    const inp = $('input', m.el), err = $('.err', m.el), btn = $('[data-go]', m.el);
    setTimeout(() => inp.focus(), 50);
    let busy = false;
    async function go() {
      if (busy) return;
      if (!shared) { const n = inp.value.trim() || _t("Ты"); ui.close(m); cb(n); return; }
      busy = true; btn.disabled = true; err.hidden = true;
      const r = await net.claim(inp.value);
      busy = false; btn.disabled = false;
      if (r.err) { err.textContent = r.err; err.hidden = false; CV.sfx('bad'); return; }
      ui.close(m); cb(r.nick);
    }
    btn.onclick = go;
    $('[data-b]', m.el).onclick = () => ui.close(m);
  };

  /* ---------- аккаунт (GitHub Pages): новый игрок или вход ---------- */
  ui.account = function (done, tab) {
    const net = CV.net;
    let reg = tab !== 'in';
    const m = ui.open('ask account', `<h3 class="px">${_t("Аккаунт")}</h3>
      <div class="tabs2"><button class="btn px" data-t="reg">${_t("Новый игрок")}</button><button class="btn px" data-t="in">${_t("Войти")}</button></div>
      <input class="px" data-nick maxlength="14" placeholder="${_t("Ник")}" autocomplete="username" autocapitalize="off" spellcheck="false">
      <input class="px" data-pass type="password" maxlength="64" placeholder="${_t("Пароль")}" autocomplete="current-password">
      <input class="px" data-pass2 type="password" maxlength="64" placeholder="${_t("Повтори пароль")}" autocomplete="new-password">
      <input class="px" data-email type="email" maxlength="120" placeholder="${_t("Почта для восстановления (необязательно)")}" autocomplete="email" autocapitalize="off">
      <p class="hint err" hidden></p>
      <p class="hint" data-about></p>
      <button class="btn px" data-forgot>${_t("Забыли пароль?")}</button>
      <div class="row2"><button class="btn px" data-b>${_t("Назад")}</button><button class="btn orange px" data-go></button></div>`, {
      onKey: e => { if (e.key === 'Enter') { go(); return true; } return e.key !== 'Escape'; } });
    const $n = $('[data-nick]', m.el), $p = $('[data-pass]', m.el), $p2 = $('[data-pass2]', m.el), $e = $('[data-email]', m.el);
    $('[data-forgot]', m.el).onclick = () => { CV.sfx('click'); ui.close(m); ui.recover($n.value); };
    const err = $('.err', m.el), btn = $('[data-go]', m.el);
    const show = t => { err.textContent = t; err.hidden = !t; if (t) CV.sfx('bad'); };
    function paint() {
      m.el.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('orange', (b.dataset.t === 'reg') === reg));
      $p2.hidden = !reg; $e.hidden = !reg; $('[data-forgot]', m.el).hidden = reg;
      $p.autocomplete = reg ? 'new-password' : 'current-password';
      btn.textContent = reg ? _t("Создать") : _t("Войти");
      $('[data-about]', m.el).textContent = reg
        ? _t("Ник уникален: второго аккаунта с таким ником не будет. Запомни пароль — с ним можно войти на любом устройстве, прогресс сохранится.")
        : _t("Войди своим ником и паролем — прогресс загрузится с сервера.");
      show('');
    }
    m.el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { reg = b.dataset.t === 'reg'; paint(); $n.focus(); }; });
    paint();
    setTimeout(() => $n.focus(), 50);
    let busy = false;
    async function go() {
      if (busy) return;
      const nick = $n.value, pass = $p.value;
      if (reg) {
        const bad = net.nickErr(nick); if (bad) return show(bad);
        if (pass.length < 4) return show(_t("Пароль: хотя бы 4 символа"));
        if (pass !== $p2.value) return show(_t("Пароли не совпадают"));
        if ($e.value.trim() && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test($e.value.trim())) return show(_t("Почта не похожа на адрес: например, name@mail.ru"));
      } else if (!nick.trim() || !pass) return show(_t("Введи ник и пароль"));
      busy = true; btn.disabled = true; show('');
      const r = reg ? await net.register(nick, pass) : await net.login(nick, pass);
      if (!r.err && reg && $e.value.trim()) { const e = await net.setEmail($e.value.trim()); if (e.err) ui.toast(e.err, '#c24470'); }
      busy = false; btn.disabled = false;
      if (r.err) return show(r.err);
      CV.sfx('coin');
      ui.close(m);
      ui.toast((reg ? _t("Аккаунт создан: ") : _t("С возвращением, ")) + r.nick + '!', '#3d8a2a');
      if (done) done(Object.assign({ reg }, r));
    }
    btn.onclick = go;
    $('[data-b]', m.el).onclick = () => ui.close(m);
  };
  /* ---------- восстановление пароля по почте ---------- */
  ui.recover = function (nick) {
    const net = CV.net;
    let stage = 'nick', who = '';
    const m = ui.open('ask recover', `<h3 class="px">${_t("Восстановление пароля")}</h3>
      <div data-s1>
        <input class="px" data-rnick maxlength="14" placeholder="${_t("Ник")}" autocomplete="username" autocapitalize="off" value="${esc(nick || '')}">
        <p class="hint">${_t("Пришлём 6-значный код на почту, которую ты указал в аккаунте. Почта нужна заранее: без неё восстановить пароль нельзя.")}</p>
      </div>
      <div data-s2 hidden>
        <p class="hint" data-sent></p>
        <input class="px" data-code inputmode="numeric" maxlength="6" placeholder="${_t("Код из письма")}" autocomplete="one-time-code">
        <input class="px" data-rpass type="password" maxlength="64" placeholder="${_t("Новый пароль")}" autocomplete="new-password">
        <input class="px" data-rpass2 type="password" maxlength="64" placeholder="${_t("Повтори пароль")}" autocomplete="new-password">
        <button class="btn px" data-again>${_t("Отправить код снова")}</button>
      </div>
      <p class="hint err" hidden></p>
      <div class="row2"><button class="btn px" data-b>${_t("Назад")}</button><button class="btn orange px" data-go>${_t("Отправить код")}</button></div>`, {
      onKey: e => { if (e.key === 'Enter') { go(); return true; } return e.key !== 'Escape'; } });
    const $ = s => m.el.querySelector(s);
    const err = $('.err'), btn = $('[data-go]');
    const show = t => { err.textContent = t; err.hidden = !t; if (t) CV.sfx('bad'); };
    let busy = false;
    async function send() {
      busy = true; show('');
      const r = await net.recoverRequest(who);
      busy = false;
      if (r.err) return show(r.err);
      stage = 'code';
      $('[data-s1]').hidden = true; $('[data-s2]').hidden = false;
      $('[data-sent]').textContent = _t("Если у аккаунта «{0}» есть почта, код придёт на неё за минуту. Проверь папку «Спам». Код действует 15 минут.", who);
      btn.textContent = _t("Сменить пароль");
      $('[data-code]').focus();
    }
    async function reset() {
      const code = $('[data-code]').value.trim(), pass = $('[data-rpass]').value, pass2 = $('[data-rpass2]').value;
      if (!/^\d{6}$/.test(code)) return show(_t("Введи 6 цифр из письма"));
      if (pass.length < 4) return show(_t("Пароль: хотя бы 4 символа"));
      if (pass !== pass2) return show(_t("Пароли не совпадают"));
      busy = true; show('');
      const r = await net.recoverReset(who, code, pass);
      busy = false;
      if (r.err) return show(r.err);
      CV.sfx('coin'); ui.close(m);
      ui.toast(_t("Пароль изменён. Войди с новым паролем"), '#3d8a2a');
      ui.account(null, 'in');
    }
    async function go() {
      if (busy) return;
      if (stage === 'nick') {
        who = net.normNick($('[data-rnick]').value);
        const bad = net.nickErr(who); if (bad) return show(bad);
        return send();
      }
      return reset();
    }
    $('[data-again]').onclick = () => { if (!busy) { CV.sfx('click'); send(); } };
    btn.onclick = go;
    $('[data-b]').onclick = () => { CV.sfx('click'); ui.close(m); ui.account(null, 'in'); };
    setTimeout(() => $(stage === 'nick' ? '[data-rnick]' : '[data-code]').focus(), 50);
  };
  ui.accountInfo = function (onOut) {
    const net = CV.net;
    const m = ui.open('ask account', `<h3 class="px">${_t("Аккаунт")}</h3>
      <p>${_t("Ты вошёл как")} <b class="px">${esc(net.acc.nick)}</b></p>
      <p class="hint">${_t("Прогресс сохраняется в аккаунте. На другом устройстве войди тем же ником и паролем.")}</p>
      <p class="hint">${_t("Почта для восстановления пароля:")} <b data-mailtxt>…</b></p>
      <div class="adm-ask" data-mailform hidden><input class="px" data-mailin type="email" maxlength="120" placeholder="name@mail.ru" autocapitalize="off"><button class="btn orange px" data-mailsave>${_t("Сохранить")}</button></div>
      <p class="hint err" data-mailerr hidden></p>
      <button class="btn px" data-mail>${_t("Указать почту")}</button>
      ${(net.acc.admin || CV.solo) && CV.admin ? `<button class="btn orange px" data-adm>${_t("Админ-панель")}</button>` : ''}
      <div class="row2"><button class="btn px" data-b>${_t("Назад")}</button><button class="btn px" data-out>${_t("Выйти")}</button></div>`);
    const mailTxt = $('[data-mailtxt]', m.el), mailBtn = $('[data-mail]', m.el), mailForm = $('[data-mailform]', m.el), mailIn = $('[data-mailin]', m.el), mailErr = $('[data-mailerr]', m.el);
    const paintMail = st => { mailTxt.textContent = st && st.has_email ? st.masked : _t("не указана"); mailBtn.textContent = st && st.has_email ? _t("Сменить почту") : _t("Указать почту"); };
    net.accountEmail().then(st => { if (m.wrap.isConnected) paintMail(st); });
    mailBtn.onclick = () => { CV.sfx('click'); mailForm.hidden = !mailForm.hidden; if (!mailForm.hidden) mailIn.focus(); };
    $('[data-mailsave]', m.el).onclick = async () => {
      const v = mailIn.value.trim();
      if (v && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) { mailErr.textContent = _t("Почта не похожа на адрес: например, name@mail.ru"); mailErr.hidden = false; CV.sfx('bad'); return; }
      const r = await net.setEmail(v);
      if (r.err) { mailErr.textContent = r.err; mailErr.hidden = false; CV.sfx('bad'); return; }
      mailErr.hidden = true; mailForm.hidden = true; mailIn.value = ''; CV.sfx('ok');
      paintMail(r); ui.toast(r.has_email ? _t("Почта сохранена") : _t("Почта удалена из аккаунта"), '#3d8a2a');
    };
    $('[data-b]', m.el).onclick = () => ui.close(m);
    if ($('[data-adm]', m.el)) $('[data-adm]', m.el).onclick = () => { CV.sfx('click'); ui.close(m); CV.admin.open(); };
    $('[data-out]', m.el).onclick = async () => {
      const b = $('[data-out]', m.el); b.disabled = true;
      await net.logout();
      ui.close(m); ui.toast(_t("Ты вышел из аккаунта"));
      if (onOut) onOut();
    };
  };

  /* ---------- результат мини-игры ---------- */
  ui.result = function (o) {
    CV.sfx(o.win ? 'win' : 'bad');
    const m = ui.open('result', `
      <h3 class="px" style="color:${o.win ? '#3d8a2a' : '#c24470'}">${esc(o.title)}</h3>
      ${o.stats ? `<div class="stats">${o.stats.map(s => `<div class="stat"><b class="px">${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('')}</div>` : ''}
      ${o.text ? `<p>${o.text}</p>` : ''}
      ${o.reward ? `<p class="reward px">${esc(o.reward)}</p>` : ''}
      <div class="row2">${o.retry ? `<button class="btn px" data-r>${_t("Ещё раз")}</button>` : ''}<button class="btn green px" data-ok>${_t("Готово")}</button></div>`,
    { onKey: e => { if (e.key === 'Enter' || e.key === ' ') { ok(); return true; } }, onClose: o.onClose });
    function ok() { CV.sfx('click'); ui.close(m); }
    $('[data-ok]', m.el).onclick = ok;
    if (o.retry) $('[data-r]', m.el).onclick = () => { ui.close(m); o.retry(); };
  };

  /* ---------- финал: Demo Day ---------- */
  ui.finale = function () {
    const s = CV.state;
    const best = CV.strongest(), d = CV.DIRS[best];
    const score = s.stars;
    const id = CV.addLeader(s.name, score);
    if (CV.net?.mode === 'claude') CV.net.submit(s.name, score, best);
    CV.sfx('win');
    const m = ui.open('finale', `
      <canvas class="fireworks"></canvas>
      <h1 class="px title-gold">${_t("Demo Day пройден!")}</h1>
      <div class="fin-cols">
        <div class="modal-card fin-main">
          <div class="px small">${_t("Твоё сильнейшее направление")}</div>
          <div class="fin-dir"><div class="fin-ico" style="background:${d.color}">${icon(d.icon)}</div>
            <div><div class="px big" style="color:${d.color}">${d.name}</div><p>${esc(d.desc)}</p></div></div>
          <div class="stats">
            <div class="stat"><b class="px">${fmt(score)}</b><span>${_t("очков")}</span></div>
            <div class="stat"><b class="px">${CV.totalProjects()}</b><span>${_t("проектов")}</span></div>
            <div class="stat"><b class="px">${_t("{0} дн.", s.day)}</b><span>${_t("в долине")}</span></div>
          </div>
          <a class="btn orange wide px" href="https://capedu.kz" target="_blank" rel="noopener">${_t("Записаться в capedu.kz")}</a>
          <div class="row2"><button class="btn px" data-share>${_t("Поделиться")}</button><button class="btn px" data-again>${_t("Играть ещё")}</button></div>
          <button class="btn ghost px" data-cont>${_t("Остаться в долине")}</button>
        </div>
        <div class="modal-card fin-lead"><h3 class="px">${_t("{0} Лидеры", icon('star', 'sm'))}</h3><div class="lead-list" data-hi="${id}">${ui.leadersHTML(id)}</div><p class="hint lead-note">${esc(ui.leadersNote())}</p></div>
      </div>`, { wrap: 'full night', closable: false });
    const text = _t("Я прошёл Demo Day в CapEdu Valley: {0} очков, моё направление — {1}! capedu.kz", fmt(score), d.name);
    $('[data-share]', m.el).onclick = async () => {
      CV.sfx('click');
      try {
        if (navigator.share) await navigator.share({ title: 'CapEdu Valley', text, url: location.href });
        else { await navigator.clipboard.writeText(text + ' ' + location.href); ui.toast(_t("Ссылка скопирована!")); }
      } catch (e) { /* отменено */ }
    };
    $('[data-again]', m.el).onclick = () => { CV.sfx('click'); CV.clearSave(); ui.closeAll(); CV.game.toMenu(); };
    $('[data-cont]', m.el).onclick = () => { CV.sfx('click'); ui.close(m); };
    m.cleanup = CV.fireworks($('canvas', m.el));
  };

  CV.fireworks = function (cv) {
    const x = cv.getContext('2d');
    let parts = [], stars = [], raf, t = 0, alive = true;
    function size() { cv.width = Math.ceil(cv.clientWidth / 4); cv.height = Math.ceil(cv.clientHeight / 4); stars = Array.from({ length: 60 }, () => [Math.random() * cv.width, Math.random() * cv.height * 0.7, Math.random()]); }
    size();
    const cols = ['#e8628f', '#4cc4b4', '#f7c93c', '#a98ae6', '#ef8a3a', '#ffffff'];
    function burst() {
      const cx = 10 + Math.random() * (cv.width - 20), cy = 8 + Math.random() * cv.height * 0.45, c = cols[Math.floor(Math.random() * cols.length)];
      for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, v = 12 + Math.random() * 10; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c }); }
      CV.sfx('boom');
    }
    let last = performance.now();
    function frame(now) {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (cv.width !== Math.ceil(cv.clientWidth / 4)) size();
      x.clearRect(0, 0, cv.width, cv.height);
      for (const s of stars) { x.fillStyle = `rgba(255,250,220,${0.4 + 0.6 * Math.abs(Math.sin(t * 2 + s[2] * 9))})`; x.fillRect(Math.floor(s[0]), Math.floor(s[1]), 1, 1); }
      x.fillStyle = '#fff2c4'; x.beginPath(); x.arc(cv.width - 30, 22, 9, 0, 7); x.fill();
      if (Math.random() < dt * 1.3) burst();
      parts = parts.filter(p => p.l > 0);
      for (const p of parts) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 10 * dt; p.vx *= 0.985; p.l -= dt * 0.7;
        x.globalAlpha = Math.max(0, p.l); x.fillStyle = p.c; x.fillRect(Math.floor(p.x), Math.floor(p.y), 1, 1);
      }
      x.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    burst();
    raf = requestAnimationFrame(frame);
    return () => { alive = false; cancelAnimationFrame(raf); };
  };

  ui.h = h; ui.$ = $;
})();
