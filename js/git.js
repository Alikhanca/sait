/* CapEdu Valley — Git-причал: капитан Тимур учит Git на лодках.
   Каждая лодка — ветка, пристань — main. Маленькая модель Git: коммиты, ветки, слияние, конфликт, revert. */
(function () {
  const CV = window.CV;
  const ui = CV.ui, $ = ui.$, esc = CV.esc;

  const HASH = ['a1f3c9e', '4b7d2e0', '9c0e8f1', 'e52a7b3', '7f1c6d4', '3d9b0a5', 'c8e4f26', '06ab3d7', 'f2d81c9', '5e7a4b0'];

  /* ---------- модель репозитория ---------- */
  function repo(spec) {
    const R = { commits: [], branches: {}, head: spec.head || 'main', work: 'clean', merging: null, conflict: null, n: 0, out: [] };
    R.add = (msg, parents, lane, extra) => {
      const c = Object.assign({ id: HASH[R.n % HASH.length], i: R.n++, msg, parents, lane }, extra || {});
      R.commits.push(c);
      return c;
    };
    R.get = id => R.commits.find(c => c.id === id);
    R.ancestors = id => { const seen = new Set(), st = [id]; while (st.length) { const x = st.pop(); if (!x || seen.has(x)) continue; seen.add(x); st.push(...R.get(x).parents); } return seen; };
    R.tip = () => R.branches[R.head];
    spec.build(R);
    return R;
  }

  /* ---------- уровни ---------- */
  const LEVELS = [
    {
      title: _t("Первый коммит"),
      task: _t("Капитан просит вписать в README.md имя лодки — «Чайка». Измени файл, подготовь его командой git add и сохрани в истории через git commit."),
      cmds: ['edit', 'status', 'add', 'commit'],
      build(R) { const c = R.add(_t("Начальный проект"), [], 0); R.branches.main = c.id; },
      goal: R => R.commits.length >= 2 && R.work === 'clean' && R.head === 'main',
      why: _t("git add кладёт изменения в «область подготовки», а git commit делает из них снимок в истории. Без add коммитить нечего."),
    },
    {
      title: _t("Своя ветка"),
      task: _t("Нужна новая мачта, но main трогать нельзя: по нему ходят другие лодки. Создай ветку feature, переключись на неё и закоммить там изменение."),
      cmds: ['edit', 'status', 'add', 'commit', 'branch', 'checkoutF', 'checkoutM', 'log'],
      build(R) { const a = R.add(_t("Начальный проект"), [], 0); const b = R.add(_t("Добавил README"), [a.id], 0); R.branches.main = b.id; R.mainStart = b.id; },
      goal: R => R.branches.feature && R.branches.main === R.mainStart && R.branches.feature !== R.mainStart && R.work === 'clean',
      fail: R => R.branches.main !== R.mainStart ? _t("Коммит попал прямо в main. Начни уровень заново и сначала переключись на feature.") : null,
      why: _t("Ветка — это отдельная линия истории. В ней можно спокойно работать, пока main остаётся рабочим."),
    },
    {
      title: _t("Слияние"),
      task: _t("Мачта в ветке feature готова. Перенеси её в main: перейди в ветку main и влей в неё feature."),
      cmds: ['status', 'checkoutF', 'checkoutM', 'merge', 'log'],
      build(R) { const a = R.add(_t("Начальный проект"), [], 0); const b = R.add(_t("Добавил README"), [a.id], 0); const c = R.add(_t("Новая мачта"), [b.id], 1); R.branches.main = b.id; R.branches.feature = c.id; R.head = 'feature'; R.mast = c.id; },
      goal: R => R.ancestors(R.branches.main).has(R.mast),
      why: _t("git merge вливает указанную ветку в ту, где ты сейчас. Поэтому сначала git checkout main, потом git merge feature."),
    },
    {
      title: _t("Конфликт"),
      task: _t("Два матроса покрасили один и тот же парус: в main он красный, в feature — синий. Капитан решил: парус будет синим с красной полосой, чтобы были довольны оба. Влей feature в main и разреши конфликт."),
      cmds: ['status', 'add', 'commit', 'merge', 'log'],
      build(R) { const a = R.add(_t("Начальный проект"), [], 0); const b = R.add(_t("Лодка с парусом"), [a.id], 0); const c = R.add(_t("Парус синий"), [b.id], 1); const d = R.add(_t("Парус красный"), [b.id], 0); R.branches.main = d.id; R.branches.feature = c.id; R.conflictOn = true; },
      goal: R => { const t = R.get(R.branches.main); return t.parents.length === 2 && R.work === 'clean' && t.sail === 'both'; },
      fail: R => { const t = R.get(R.branches.main); return t.parents.length === 2 && t.sail !== 'both' ? _t("Слияние сделано, но парус не тот: капитан просил синий с красной полосой. Начни заново.") : null; },
      why: _t("При конфликте Git ставит метки <<<<<<< и >>>>>>>. Ты сам решаешь, какой вариант оставить, а потом делаешь git add и git commit."),
    },
    {
      title: _t("Откат"),
      task: _t("После одного из коммитов лодка перестала поворачивать. Найди виноватый коммит в git log и отмени его через git revert. Историю переписывать нельзя: коллеги уже скачали эти коммиты."),
      cmds: ['log', 'revert', 'reset', 'status'],
      build(R) { let p = R.add(_t("Корпус лодки"), [], 0); for (const m of [_t("Мачта и парус"), _t("Руль: убрал «лишнее» крепление"), _t("Флаг на корме")]) p = R.add(m, [p.id], 0); R.branches.main = p.id; R.bad = R.commits[2].id; },
      goal: R => R.commits.some(c => c.revertOf === R.bad) && R.get(R.branches.main).revertOf === R.bad,
      fail: R => R.commits.some(c => c.revertOf && c.revertOf !== R.bad) ? _t("Отменён не тот коммит. Прочитай описания в git log внимательнее и начни заново.") : null,
      why: _t("git revert создаёт новый коммит, который отменяет старый. История не переписывается, и у коллег ничего не ломается."),
    },
  ];

  const LABEL = { edit: _t("✏️ Изменить файл"), status: 'git status', add: 'git add .', commit: 'git commit -m "…"', branch: 'git branch feature', checkoutF: 'git checkout feature', checkoutM: 'git checkout main', merge: 'git merge feature', log: 'git log --oneline', revert: 'git revert …', reset: 'git reset --hard HEAD~2' };

  /* ---------- выполнение команд ---------- */
  function exec(R, L, cmd, arg) {
    const o = [];
    const say = t => o.push(t);
    switch (cmd) {
      case 'edit':
        if (R.conflict) { say(_t("Сначала разреши конфликт: выбери вариант паруса справа.")); break; }
        R.work = 'changed'; say(_t("Ты изменил файл {0}.", (L === 0 ? 'README.md' : 'mast.txt')));
        break;
      case 'status':
        say(_t("На ветке {0}", R.head));
        if (R.conflict) say(_t("Конфликт в sail.txt — разреши его, затем git add и git commit."));
        else if (R.merging && R.work === 'staged') say(_t("Конфликт разрешён. Осталось сделать git commit, чтобы закончить слияние."));
        else if (R.work === 'changed') say(_t("Изменения не подготовлены к коммиту:\n  изменён: {0}\n(используй git add)", (R.merging ? 'sail.txt' : L === 0 ? 'README.md' : 'mast.txt')));
        else if (R.work === 'staged') say(_t("Изменения, которые войдут в коммит:\n  изменён: {0}", (L === 0 ? 'README.md' : 'mast.txt')));
        else say('nothing to commit, working tree clean');
        break;
      case 'add':
        if (R.conflict) { say(_t("error: сначала выбери, каким будет парус (справа).")); break; }
        if (R.work === 'changed') { R.work = 'staged'; say(_t("Изменения подготовлены к коммиту.")); } else say(_t("Нечего добавлять: файлы не менялись."));
        break;
      case 'commit':
        if (R.conflict) { say(_t("error: Committing is not possible because you have unmerged files.\nРазреши конфликт.")); break; }
        if (R.work === 'changed') { say('no changes added to commit (use "git add")'); break; }
        if (R.work !== 'staged') { say('nothing to commit, working tree clean'); break; }
        {
          const msg = R.merging ? "Merge branch 'feature'" : L === 0 ? _t("README: лодка «Чайка»") : _t("Новая мачта");
          const c = R.add(msg, R.merging ? [R.tip(), R.merging] : [R.tip()], R.head === 'main' ? 0 : 1, R.merging ? { sail: R.sail } : null);
          R.branches[R.head] = c.id; R.work = 'clean'; R.merging = null;
          say('[' + R.head + ' ' + c.id + '] ' + msg);
        }
        break;
      case 'branch':
        if (R.branches.feature) { say("fatal: A branch named 'feature' already exists."); break; }
        R.branches.feature = R.tip(); say(_t("Создана ветка feature. Ты всё ещё на {0} — чтобы перейти, нужен git checkout feature.", R.head));
        break;
      case 'checkoutF': case 'checkoutM': {
        const b = cmd === 'checkoutF' ? 'feature' : 'main';
        if (!R.branches[b]) { say(_t("error: pathspec '{0}' did not match any branch. Сначала создай её: git branch {1}", b, b)); break; }
        if (R.work !== 'clean') { say(_t("error: незакоммиченные изменения потеряются. Сначала сделай commit.")); break; }
        if (R.head === b) { say("Already on '" + b + "'"); break; }
        R.head = b; say("Switched to branch '" + b + "'");
        break;
      }
      case 'merge': {
        if (R.head === 'feature') { say(_t("Already up to date. Ты в ветке feature — сливать её саму в себя нечего. Перейди в main.")); break; }
        if (!R.branches.feature) { say('merge: feature - not something we can merge'); break; }
        if (R.merging) { say(_t("Слияние уже идёт: разреши конфликт и закоммить.")); break; }
        const f = R.branches.feature, m = R.tip();
        if (R.ancestors(m).has(f)) { say('Already up to date.'); break; }
        if (R.ancestors(f).has(m)) { R.branches.main = f; say(_t("Updating {0}..{1}\nFast-forward\n mast.txt | 12 ++++++\nmain догнал feature: мачта теперь в main.", m, f)); break; }
        if (R.conflictOn) { R.merging = f; R.conflict = true; R.work = 'changed'; say('Auto-merging sail.txt\nCONFLICT (content): Merge conflict in sail.txt\nAutomatic merge failed; fix conflicts and then commit the result.'); break; }
        const c = R.add("Merge branch 'feature'", [m, f], 0); R.branches.main = c.id; say('Merge made by the recursive strategy.');
        break;
      }
      case 'log':
        say(R.commits.filter(c => R.ancestors(R.tip()).has(c.id)).sort((a, b) => b.i - a.i).map(c => c.id + ' ' + c.msg).join('\n'));
        R.logged = true;
        break;
      case 'revert': {
        const c = R.get(arg);
        if (!c) break;
        const n = R.add('Revert "' + c.msg + '"', [R.tip()], 0, { revertOf: c.id });
        R.branches[R.head] = n.id; say('[main ' + n.id + '] Revert "' + c.msg + '"');
        break;
      }
      case 'reset':
        say(_t("Стоп! reset --hard выбросит коммиты из истории, а коллеги уже их скачали — у них всё сломается. Для общего main используй git revert."));
        break;
    }
    return o.join('\n');
  }

  /* ---------- схема веток ---------- */
  function graph(R) {
    const W = Math.max(340, 110 + R.commits.length * 58), lane = l => 48 + l * 64, x = c => 92 + c.i * 58;
    let s = `<svg viewBox="0 0 ${W} 170" width="${W}" height="170" class="git-svg">`;
    s += `<text x="4" y="${lane(0) + 4}" class="gl">main</text><text x="4" y="${lane(1) + 4}" class="gl">feature</text>`;
    for (const c of R.commits) for (const pid of c.parents) {
      const p = R.get(pid);
      s += `<path d="M${x(p)} ${lane(p.lane)} C ${x(p) + 30} ${lane(p.lane)}, ${x(c) - 30} ${lane(c.lane)}, ${x(c)} ${lane(c.lane)}" class="ge ${c.lane ? 'f' : ''}"/>`;
    }
    for (const c of R.commits) {
      const bad = R.bad === c.id && R.logged, rev = !!c.revertOf;
      s += `<circle cx="${x(c)}" cy="${lane(c.lane)}" r="11" class="gc ${c.lane ? 'f' : ''} ${c.parents.length > 1 ? 'm' : ''} ${bad ? 'bad' : ''} ${rev ? 'rev' : ''}"><title>${esc(c.id + ' ' + c.msg)}</title></circle>`;
      s += `<text x="${x(c)}" y="${lane(c.lane) + 28}" class="gh">${c.id.slice(0, 4)}</text>`;
    }
    for (const [b, id] of Object.entries(R.branches)) {
      const c = R.get(id), here = R.head === b;
      s += `<g class="gb ${here ? 'here' : ''} ${b === 'feature' ? 'f' : ''}"><rect x="${x(c) - 26}" y="${lane(c.lane) - (b === 'main' ? 30 : -42) - 10}" width="52" height="16" rx="3"/><text x="${x(c)}" y="${lane(c.lane) - (b === 'main' ? 30 : -42) + 2}">${here ? '★ ' : ''}${b}</text></g>`;
    }
    return s + '</svg>';
  }

  /* ---------- окно причала ---------- */
  function open(start) {
    const s = CV.state;
    s.git = s.git || 0;
    let li = Math.min(start == null ? s.git : start, LEVELS.length - 1, s.git), R, L;
    const m = ui.open('mg mg-git', `
      <div class="mg-head modal-card"><span class="px">${_t("{0} Git-причал", CV.iconHTML('branch', 'sm'))}</span><span class="git-tabs"></span></div>
      <div class="mg-body">
        <div class="modal-card git-left">
          <div class="px git-title"></div>
          <p class="git-task"></p>
          <pre class="git-term"></pre>
          <div class="git-cmds"></div>
          <div class="git-revs hidden"></div>
          <div class="row2"><button class="btn ghost px" data-exit>${_t("Выйти")}</button><button class="btn px" data-reset>${_t("Начать заново")}</button><button class="btn orange px hidden" data-next>${_t("Следующий уровень →")}</button></div>
        </div>
        <div class="git-right">
          <div class="modal-card git-graph"></div>
          <div class="modal-card git-conf hidden">
            <p class="px">sail.txt</p>
            <pre class="git-conf-code">${_t("&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD (main)\nпарус = \"красный\"\n=======\nпарус = \"синий\"\n&gt;&gt;&gt;&gt;&gt;&gt;&gt; feature")}</pre>
            <div class="git-res"><button class="btn" data-s="ours">${_t("Оставить «красный»")}</button><button class="btn" data-s="theirs">${_t("Оставить «синий»")}</button><button class="btn" data-s="both">${_t("«синий с красной полосой»")}</button></div>
          </div>
          <div class="modal-card git-msg"></div>
        </div>
      </div>`, { wrap: 'full pier' });
    const term = $('.git-term', m.el), cmds = $('.git-cmds', m.el), revs = $('.git-revs', m.el), gEl = $('.git-graph', m.el), msg = $('.git-msg', m.el), conf = $('.git-conf', m.el), next = $('[data-next]', m.el);
    function tabs() {
      $('.git-tabs', m.el).innerHTML = LEVELS.map((lv, i) => `<button class="cg-tab px ${i === li ? 'on' : ''} ${s.git > i ? 'done' : ''}" data-l="${i}" ${i > s.git ? 'disabled' : ''}>${s.git > i ? '✓' : i + 1}</button>`).join('');
      m.el.querySelectorAll('.git-tabs .cg-tab').forEach(b => b.onclick = () => { li = +b.dataset.l; CV.sfx('select'); load(); });
    }
    function draw() {
      gEl.innerHTML = graph(R);
      gEl.scrollLeft = gEl.scrollWidth;
      conf.classList.toggle('hidden', !R.conflict);
      revs.classList.toggle('hidden', !(L.cmds.includes('revert') && R.logged));
      if (L.cmds.includes('revert') && R.logged) {
        revs.innerHTML = '<span class="px">git revert</span>' + R.commits.filter(c => !c.revertOf).map(c => `<button class="btn git-rv" data-h="${c.id}"><code>${c.id}</code> ${esc(c.msg)}</button>`).join('');
        revs.querySelectorAll('.git-rv').forEach(b => b.onclick = () => run('revert', b.dataset.h));
      }
    }
    function load() {
      L = LEVELS[li]; R = repo(L);
      tabs();
      $('.git-title', m.el).textContent = _t("Уровень {0}: {1}", (li + 1), L.title);
      $('.git-task', m.el).textContent = L.task;
      term.textContent = '$ _';
      cmds.innerHTML = L.cmds.filter(c => c !== 'revert').map(c => `<button class="btn git-c ${c === 'edit' ? 'edit' : ''}" data-c="${c}"><code>${esc(LABEL[c])}</code></button>`).join('');
      cmds.querySelectorAll('.git-c').forEach(b => b.onclick = () => run(b.dataset.c));
      msg.innerHTML = `<p class="cg-muted">${_t("★ — ветка, на которой ты сейчас (HEAD). Кружки — коммиты, линии — история.")}</p>`;
      next.classList.add('hidden');
      draw();
    }
    function run(cmd, arg) {
      if (R.done) return;
      const out = exec(R, li, cmd, arg);
      term.textContent = '$ ' + (cmd === 'revert' ? 'git revert ' + arg : LABEL[cmd].replace('…', 'msg')) + '\n' + out;
      CV.sfx(/error|fatal|CONFLICT|Стоп/.test(out) ? 'bad' : 'click');
      draw();
      const f = L.fail && L.fail(R);
      if (f) { msg.innerHTML = `<p class="cg-err">${esc(f)}</p>`; CV.sfx('bad'); return; }
      if (L.goal(R)) win();
    }
    conf.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
      R.sail = b.dataset.s; R.conflict = false; R.work = 'changed';
      term.textContent = _t("# sail.txt: {0}\nКонфликт разрешён. Теперь git add . и git commit.", b.textContent);
      CV.sfx('select'); draw();
    });
    function win() {
      R.done = true;
      const first = s.git <= li;
      if (first) s.git = li + 1;
      CV.sfx('win');
      const rew = CV.reward(first ? { stars: 50 + li * 25, coins: 20, xp: { fullstack: 25, backend: 15 } } : { stars: 10 });
      msg.innerHTML = `<p class="cg-ok px">${_t("Уровень пройден!")}</p><p>${esc(L.why)}</p><p class="reward px">${esc(rew)}</p>${(li === 0 && first ? `<p class="cg-ok">${_t("Тимур подогнал лодку к причалу: на ней можно доплыть до острова, где проходит Хакатон недели!")}</p>` : '')}${(li === LEVELS.length - 1 ? `<p class="cg-ok">${_t("Все уровни пройдены — ты капитан Git!")}</p>` : '')}`;
      if (li + 1 < LEVELS.length) next.classList.remove('hidden');
      tabs(); CV.hud.update(); CV.save();
      if (first && li === LEVELS.length - 1) setTimeout(() => CV.game.afterProject('git'), 300);
    }
    next.onclick = () => { li++; CV.sfx('click'); load(); };
    $('[data-reset]', m.el).onclick = () => { CV.sfx('click'); load(); };
    $('[data-exit]', m.el).onclick = () => ui.close(m);
    load();
  }

  function talk() {
    const s = CV.state, lv = s.git || 0;
    ui.dialog({ who: 'timur', name: _t("Капитан Тимур"), tag: 'git', bg: '#d4e6f5',
      text: lv === 0 ? _t("Йо-хо! Я капитан этого причала. У нас каждая лодка — это ветка, а пристань — main. Научу тебя Git: коммиты, ветки, слияние, конфликты и откат. Пройдёшь первый урок — дам лодку до острова, там проходит Хакатон недели.")
        : lv >= LEVELS.length ? _t("Капитан Git на борту! Лодка у причала — плыви на остров, когда захочешь. Можешь и повторить уроки.")
          : _t("Продолжим? Следующий урок: «{0}». Лодка до острова ждёт у причала.", LEVELS[lv].title),
      options: (s.minutes >= 20 * 60 && !CV.life.rain() && s.stargazed !== s.day ? [{ t: _t("Посмотреть на звёзды"), fn: stars }] : [])
        .concat([{ t: lv === 0 ? _t("Учиться Git!") : _t("К урокам"), fn: () => open() }]).concat(lv > 0 ? [{ t: _t("Разрешить конфликт"), fn: () => CV.mini.merge() }] : []).concat(lv > 0 ? [{ t: _t("Плыть на остров"), fn: () => CV.game.enterArea('island') }] : []).concat([{ t: _t("Позже") }]) });
  }

  // ясной ночью капитан показывает созвездия: моряки ориентировались по ним, как мы — по git log
  const SKY = [
    _t("Видишь ковш? Это Большая Медведица. Протяни линию от двух крайних звёзд — упрёшься в Полярную. Она всегда указывает на север, как HEAD — на текущий коммит."),
    _t("Вон там Орион — три звезды пояса в ряд. Свет от них летит к нам сотни лет: мы смотрим в историю неба, как в git log."),
    _t("Млечный Путь — это наша галактика сбоку. В ней сотни миллиардов звёзд. Почти как веток в большом open-source проекте!"),
    _t("Падающая звезда! На самом деле это песчинка сгорает в атмосфере. Загадывай желание — пусть прод сегодня не упадёт."),
  ];
  function stars() {
    const s = CV.state;
    s.stargazed = s.day;
    const r = CV.reward({ stars: 15 });
    ui.dialog({ who: 'timur', name: _t("Капитан Тимур"), tag: 'git', bg: '#d4e6f5', text: SKY[s.day % SKY.length] + ' ' + r, options: [{ t: _t("Красиво!") }] });
    CV.save();
  }

  CV.git = { open, talk, LEVELS, repo, exec };
})();
