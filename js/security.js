/* CapEdu Valley — факультатив «Основы безопасности» у почтальона Айдоса.
   Три урока: пароли, фишинг, двухфакторная защита. Каждый урок = конспект → проверка (3 вопроса, нужно 2) → практика:
   собрать надёжный пароль, «Найди фишинг» в почтовом ящике, включить вход по коду. Пароль из практики нигде не сохраняется. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const L = [
    {
      id: 'pass', title: _t("Надёжные пароли"),
      theory: [
        _t("Пароль подбирают программы: они перебирают миллиарды вариантов в секунду и в первую очередь пробуют <b>популярные пароли</b>: 123456, qwerty, password, имена и даты рождения."),
        _t("Сила пароля — в <b>длине</b>. Каждый лишний символ умножает число вариантов. Фраза из четырёх случайных слов надёжнее короткого «P@ss1»."),
        _t("<b>Один пароль — один сайт.</b> Если утечёт пароль от игры, взломщик попробует его на почте и в соцсетях."),
        _t("Запоминать десятки паролей не нужно: для этого есть <b>менеджер паролей</b>. Пароль никому не говорят — даже другу и даже «службе поддержки»."),
      ],
      code: _t("плохо:   aidar2010\nплохо:   qwerty123\nхорошо:  Kurt-Shubat-Tandyr-48!\n         (длинная фраза, цифры и знаки)"),
      quiz: [
        { q: _t("Какой пароль надёжнее всего?"), o: ['Baursak-Kolesa-Gory-71!', 'P@ss1', 'qwerty123', 'aidar2010'], why: _t("Длинная фраза из случайных слов с цифрами и знаками подбирается дольше всего.") },
        { q: _t("Можно ли один пароль использовать на нескольких сайтах?"), o: [_t("Нет: утечка на одном сайте откроет все остальные"), _t("Да, если он длинный"), _t("Да, так удобнее"), _t("Только на двух")] },
        { q: _t("Друг просит твой пароль от игры, чтобы помочь пройти уровень. Что делать?"), o: [_t("Не давать: пароль знаешь только ты"), _t("Дать, он же друг"), _t("Дать и сразу забыть"), _t("Написать пароль на листке")] },
        { q: _t("Где удобно и безопасно хранить много паролей?"), o: [_t("В менеджере паролей"), _t("В заметке на телефоне"), _t("На стикере у монитора"), _t("В сообщении себе в чат")] },
      ],
      practice: _t("Собери надёжный пароль в тренажёре"),
    },
    {
      id: 'phish', title: _t("Фишинг: письма-ловушки"),
      theory: [
        _t("<b>Фишинг</b> (от англ. fishing — рыбалка) — письмо или сообщение, которое притворяется настоящим, чтобы ты сам отдал пароль, код или деньги."),
        _t("Смотри на <b>адрес отправителя</b>: «support@capedu-kz.help» — это не capedu.kz. Хозяин сайта — последние две части адреса перед первым «/»: в «capedu.kz.verify.info» хозяин — verify.info."),
        _t("Тревожные знаки: <b>спешка и страх</b> («аккаунт заблокируют через час»), <b>слишком щедрый приз</b>, просьба прислать <b>пароль, код из SMS или данные карты</b>."),
        _t("Сомневаешься — не нажимай на ссылку в письме. Открой сайт сам через закладку или спроси взрослого."),
      ],
      code: _t("От:  CapEdu <noreply@capedu.kz.verify-account.info>\n      настоящий хозяин адреса: verify-account.info\nТема: СРОЧНО! Аккаунт будет удалён через 1 час\n      спешка и страх — признак фишинга"),
      quiz: [
        { q: _t("Письмо: «Ваш аккаунт заблокирован, введите пароль по ссылке за 1 час». Что это скорее всего?"), o: [_t("Фишинг"), _t("Забота о безопасности"), _t("Обычная рассылка"), _t("Ошибка сервера")] },
        { q: _t("Кому на самом деле принадлежит ссылка https://capedu.kz.login-check.com/?"), o: ['login-check.com', 'capedu.kz', 'capedu.kz.login', _t("Никому")], why: _t("Хозяин домена — последние части перед первым «/»: login-check.com.") },
        { q: _t("Тебе пишут: «Ты выиграл телефон! Оплати только доставку картой». Что делать?"), o: [_t("Не платить и удалить письмо"), _t("Оплатить, доставка ведь дешёвая"), _t("Переслать друзьям"), _t("Ответить и уточнить цвет")] },
        { q: _t("Что безопаснее, если письмо от банка кажется странным?"), o: [_t("Открыть сайт или приложение банка самому, а не по ссылке"), _t("Нажать ссылку и проверить"), _t("Ответить на письмо с паролем"), _t("Позвонить по номеру из письма")] },
      ],
      practice: _t("Пройди «Найди фишинг» у Айдоса: 6 верных из 8"),
    },
    {
      id: 'twofa', title: _t("Двухфакторная защита"),
      theory: [
        _t("<b>Двухфакторная аутентификация (2FA)</b> — вход в два шага: пароль (то, что ты <b>знаешь</b>) и код с телефона (то, что у тебя <b>есть</b>)."),
        _t("Даже если пароль украдут, без твоего телефона войти не получится. Код живёт около 30 секунд и подходит только один раз."),
        _t("<b>Код никому не сообщают.</b> Настоящая поддержка никогда его не спрашивает. Пришёл код, а ты ничего не вводил — кто-то знает твой пароль: смени его."),
        _t("При включении 2FA сайт даёт <b>резервные коды</b>. Их хранят в надёжном месте — на случай, если телефон потеряется."),
      ],
      code: _t("1. логин + пароль       → то, что знаешь\n2. код из приложения    → то, что у тебя есть\n   482 913  (живёт 30 секунд)"),
      quiz: [
        { q: _t("Что даёт двухфакторная аутентификация?"), o: [_t("Без кода с телефона не войти даже с украденным паролем"), _t("Пароль становится не нужен"), _t("Интернет работает быстрее"), _t("Можно не выходить из аккаунта")] },
        { q: _t("Тебе пришёл код входа, но ты ничего не вводил. Что это значит?"), o: [_t("Кто-то знает твой пароль: нужно сменить его"), _t("Ничего страшного"), _t("Сайт сломался"), _t("Код надо переслать другу")] },
        { q: _t("«Сотрудник поддержки» просит продиктовать код из SMS. Как поступить?"), o: [_t("Не сообщать: поддержка никогда не спрашивает код"), _t("Продиктовать — это же поддержка"), _t("Продиктовать половину"), _t("Отправить скриншот")] },
        { q: _t("Зачем нужны резервные коды?"), o: [_t("Чтобы войти, если телефон потерялся"), _t("Чтобы делиться ими с друзьями"), _t("Чтобы пароль был короче"), _t("Они не нужны")] },
      ],
      practice: _t("Включи вход по коду на «телефоне» в тренажёре"),
    },
  ];
  const N = L.length;
  const st = () => { const s = CV.state; s.sec = s.sec || { learned: {}, done: {}, phish: 0, best: 0 }; return s.sec; };
  const score = s => { const c = (s || CV.state).sec; return c ? L.filter(l => c.done[l.id]).length : 0; };
  const cur = () => L.findIndex(l => !st().done[l.id]);

  function finish(l) {
    const c = st();
    if (c.done[l.id]) return;
    c.done[l.id] = CV.state.day;
    const rew = CV.reward({ stars: 40, coins: 20, xp: { cs50: 20 } });
    const all = score() === N;
    setTimeout(() => {
      ui.toast(_t("Урок безопасности «{0}» пройден! {1}", l.title, rew), '#4a7fd0');
      if (all) setTimeout(() => { CV.game.cheer(); ui.toast(_t("Факультатив «Основы безопасности» пройден! Теперь ты цифровой страж долины"), '#4a7fd0'); }, 2400);
    }, 300);
    CV.save();
  }

  /* ---------- конспект и проверка ---------- */
  function card(l, i) {
    const c = st(), learned = !!c.learned[l.id];
    const m = ui.open('lesson', `
      <div class="ls-head"><span class="px ls-n">${_t("Безопасность {0}/{1}", i + 1, N)}</span><span class="tag px" style="background:#4a7fd0">${_t("Айдос")}</span></div>
      <h3 class="px">${esc(l.title)}</h3>
      <ul class="ls-theory">${l.theory.map(t => `<li>${t}</li>`).join('')}</ul>
      <pre class="qcode">${esc(l.code)}</pre>
      <p class="ls-prac">${_t("<b>Практика:</b> {0}", esc(l.practice))}</p>
      <div class="row2">${learned ? `<button class="btn orange px" data-p>${_t("Практика")}</button>` : `<button class="btn orange px" data-q>${_t("Пройти тест")}</button>`}<button class="btn px" data-x>${_t("Позже")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    const q = m.el.querySelector('[data-q]'); if (q) q.onclick = () => { ui.close(m); quiz(l, i); };
    const p = m.el.querySelector('[data-p]'); if (p) p.onclick = () => { ui.close(m); practice(l); };
  }
  function quiz(l, i) {
    CV.mini.quiz({
      title: _t("Безопасность {0}: проверка", i + 1), icon: 'letter', questions: CV.mini.pickQ(l.quiz, 3), cls: 'small',
      done(right, total) {
        const c = st();
        if (right >= 2) {
          const first = !c.learned[l.id];
          c.learned[l.id] = CV.state.day;
          const rew = first ? CV.reward({ stars: 30 + right * 10 }) : '';
          ui.result({ win: true, title: _t("Урок усвоен!"), stats: [[right + '/' + total, _t("верно")]], reward: rew,
            text: _t("<b>Практика:</b> {0}.", esc(l.practice)), onClose: () => practice(l) });
        } else ui.result({ win: false, title: _t("Нужно ещё разок"), stats: [[right + '/' + total, _t("верно")], ['2', _t("нужно")]], text: _t("Перечитай конспект — ответы там. Попробуешь снова?"), retry: () => card(l, i) });
        CV.save();
      },
    });
  }
  const practice = l => (l.id === 'pass' ? password : l.id === 'phish' ? phishing : twofa)();

  /* ---------- практика 1: тренажёр пароля ---------- */
  const COMMON = ['123456', '12345678', 'qwerty', 'password', 'пароль', 'admin', 'capedu', 'iloveyou', '111111', 'abc123', 'йцукен', 'qwerty123', 'baursak'];
  function checks(p) {
    const s = CV.state, low = p.toLowerCase(), name = String(s.name || '').toLowerCase();
    return [
      [p.length >= 12, _t("Не короче 12 символов")],
      [/[a-zа-яё]/.test(p) && /[A-ZА-ЯЁ]/.test(p), _t("Есть заглавные и строчные буквы")],
      [/\d/.test(p), _t("Есть цифра")],
      [/[^\p{L}\d]/u.test(p), _t("Есть знак: - ! ? # и другие")],
      [!!p && !COMMON.some(w => low.includes(w)) && !(name.length > 2 && low.includes(name)), _t("Нет популярных слов и твоего имени")],
      [!!p && !/(.)\1\1/.test(p) && !/(012|123|234|345|456|567|678|789|abc|qwe)/i.test(p), _t("Нет повторов вроде aaa и цепочек 123")],
    ];
  }
  // сколько примерно займёт перебор: 10 миллиардов вариантов в секунду
  function crackTime(p) {
    let set = 0;
    if (/[a-z]/.test(p)) set += 26; if (/[A-Z]/.test(p)) set += 26; if (/[а-яё]/.test(p)) set += 33; if (/[А-ЯЁ]/.test(p)) set += 33;
    if (/\d/.test(p)) set += 10; if (/[^\p{L}\d]/u.test(p)) set += 32;
    const sec = Math.pow(Math.max(set, 1), p.length) / 1e10;
    if (sec < 1) return _t("мгновенно");
    if (sec < 3600) return _t("за минуты");
    if (sec < 86400 * 30) return _t("за дни");
    if (sec < 3.15e7 * 100) return _t("за годы");
    if (sec < 3.15e7 * 1e6) return _t("за тысячи лет");
    return _t("дольше, чем существует Вселенная");
  }
  function password() {
    const m = ui.open('ask secpass', `<h3 class="px">${_t("Тренажёр пароля")}</h3>
      <p class="hint">${_t("Придумай пароль, который выполнит все правила. Не вводи свой настоящий пароль: это тренировка, здесь ничего не сохраняется.")}</p>
      <input data-p autocomplete="off" spellcheck="false" maxlength="64" placeholder="${esc(_t("например, Kurt-Shubat-Tandyr-48!"))}">
      <div class="sp-bar"><i data-bar></i></div><p class="sp-time" data-t></p>
      <ul class="sp-list" data-l></ul>
      <div class="row2"><button class="btn orange px" data-ok disabled>${_t("Готово")}</button><button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    const inp = m.el.querySelector('[data-p]'), ok = m.el.querySelector('[data-ok]');
    const upd = () => {
      const p = inp.value, C = checks(p), n = C.filter(c => c[0]).length;
      m.el.querySelector('[data-l]').innerHTML = C.map(c => `<li class="${c[0] ? 'ok' : ''}">${c[0] ? '✓' : '·'} ${esc(c[1])}</li>`).join('');
      const bar = m.el.querySelector('[data-bar]');
      bar.style.width = (n / C.length * 100) + '%';
      bar.style.background = n === C.length ? '#2f8a4a' : n >= 4 ? '#f2b632' : '#c24470';
      m.el.querySelector('[data-t]').textContent = p ? _t("Программа-взломщик подберёт его {0}", crackTime(p)) : '';
      ok.disabled = n < C.length;
    };
    inp.oninput = upd; upd();
    setTimeout(() => inp.focus(), 50);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    ok.onclick = () => {
      inp.value = ''; ui.close(m); CV.sfx('win');
      const s = st(); s.passOk = 1;
      ui.result({ win: true, title: _t("Надёжный пароль!"), text: _t("Такой пароль программа будет перебирать очень долго. Запомни правила: длина, разные символы, без имени и популярных слов. И свой пароль для каждого сайта.") });
      finish(L[0]);
    };
  }

  /* ---------- практика 2: «Найди фишинг» ---------- */
  // ph — фишинг или нет; why — что выдаёт письмо
  const LETTERS = [
    { ph: 1, from: _t("Поддержка CapEdu"), addr: 'support@capedu-kz.help', subj: _t("Ваш аккаунт заблокирован!"), body: _t("Мы заметили подозрительную активность. Подтвердите пароль в течение 1 часа, иначе аккаунт будет удалён."), link: 'http://capedu-kz.help/login',
      why: _t("Адрес capedu-kz.help — не capedu.kz. Спешка, угроза и просьба ввести пароль.") },
    { ph: 0, from: _t("Ментор Айдар"), addr: 'aidar@capedu.kz', subj: _t("Demo Day в пятницу"), body: _t("Привет! Demo Day в пятницу у фонтана на площади. Приходи с проектом, регистрация не нужна."), link: 'https://capedu.kz/demo',
      why: _t("Настоящий домен capedu.kz, ничего не просят: ни пароля, ни денег.") },
    { ph: 1, from: _t("Банк Долины"), addr: 'bonus@bank-doliny.win', subj: _t("Вы выиграли 500 000 ₸!"), body: _t("Поздравляем! Чтобы получить приз, введите номер карты, срок действия и три цифры с обратной стороны."), link: 'http://bank-doliny.win/prize',
      why: _t("Слишком щедрый приз, о котором ты не просил, и просьба данных карты. Банк никогда так не делает.") },
    { ph: 0, from: _t("Жанар, пекарня"), addr: 'zhanar@capedu.kz', subj: _t("Свежие баурсаки в 9:00"), body: _t("Завтра с утра горячие баурсаки и бешбармак по осеннему рецепту. Заходи!"), link: '',
      why: _t("Знакомый отправитель с настоящего адреса, без ссылок и просьб.") },
    { ph: 1, from: _t("Администратор почты"), addr: 'admin@mail-upgrade-service.com', subj: _t("Ваш ящик переполнен"), body: _t("Ящик заполнен на 99%. Новые письма не будут доставлены. Нажмите на ссылку и войдите, чтобы увеличить место."), link: 'http://192.168.4.7/mail-upgrade',
      why: _t("Ссылка ведёт на набор цифр вместо адреса сайта, а письмо пугает потерей почты.") },
    { ph: 0, from: _t("Git-причал"), addr: 'noreply@git.capedu.kz', subj: _t("Новый вход в аккаунт"), body: _t("Кто-то вошёл в твой аккаунт с Windows, Алматы. Если это был ты — ничего делать не нужно. Если нет — смени пароль в настройках."), link: 'https://git.capedu.kz/settings',
      why: _t("Настоящий поддомен capedu.kz. Письмо ничего не просит прислать и советует зайти в настройки самому.") },
    { ph: 1, from: _t("Айгерим"), addr: 'aigerim.capedu@gmail-secure.co', subj: _t("Срочно, помоги!"), body: _t("Привет! Я случайно указала твой номер при входе. Тебе придёт код из SMS — перешли его мне, пожалуйста, очень надо!"), link: '',
      why: _t("Код из SMS не пересылают никому. Адрес похож на знакомый, но это чужой домен gmail-secure.co.") },
    { ph: 1, from: 'CapEdu', addr: 'noreply@capedu.kz.verify-account.info', subj: _t("Обновите данные профиля"), body: _t("Для продолжения обучения подтвердите логин и пароль на странице проверки."), link: 'https://capedu.kz.verify-account.info',
      why: _t("Хозяин адреса — verify-account.info, а capedu.kz — только приманка в начале. Пароль просят ввести.") },
    { ph: 0, from: _t("Аким города"), addr: 'akim@capedu.kz', subj: _t("Субботник в парке"), body: _t("В субботу в 10:00 сажаем деревья в городском парке. Перчатки и саженцы дадим на месте."), link: 'https://capedu.kz/city',
      why: _t("Обычное приглашение с настоящего адреса, ничего не просят.") },
    { ph: 1, from: _t("Игровой магазин"), addr: 'gift@free-skins-now.ru', subj: _t("Бесплатный скин только сегодня!"), body: _t("Войди через свой игровой аккаунт на нашем сайте и получи редкий скин бесплатно. Акция заканчивается через 10 минут!"), link: 'http://free-skins-now.ru/login',
      why: _t("Бесплатный подарок, таймер и вход чужим сайтом через твой аккаунт — классическая ловушка.") },
  ];
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // как выглядит адрес: настоящий хозяин домена — жирным
  function hostHTML(u) {
    const m = /^(\w+:\/\/)?([^/]+)(.*)$/.exec(u); if (!m) return esc(u);
    const host = m[2], parts = host.split('.'), own = /^\d+(\.\d+){3}$/.test(host) ? host : parts.slice(-2).join('.');
    return esc(m[1] || '') + esc(host.slice(0, host.length - own.length)) + '<b>' + esc(own) + '</b>' + esc(m[3]);
  }
  function phishing() {
    const set = shuffle(LETTERS).slice(0, 8);
    let k = 0, right = 0;
    const m = ui.open('ask phish', '');
    const show = () => {
      const e = set[k], at = e.addr.split('@');
      m.el.innerHTML = `<h3 class="px">${_t("Найди фишинг · письмо {0}/{1}", k + 1, set.length)}</h3>
        <p class="hint">${_t("Настоящее письмо или ловушка? Смотри на адрес, ссылку и на то, что просят.")}</p>
        <div class="ph-mail">
          <div class="ph-row"><span>${_t("От:")}</span><b>${esc(e.from)}</b> <code>&lt;${esc(at[0])}@${hostHTML(at[1])}&gt;</code></div>
          <div class="ph-row"><span>${_t("Тема:")}</span><b>${esc(e.subj)}</b></div>
          <p>${esc(e.body)}</p>
          ${e.link ? `<div class="ph-link">🔗 <code>${hostHTML(e.link)}</code></div>` : ''}
        </div>
        <div class="ph-why" data-why hidden></div>
        <div class="row2" data-ans><button class="btn green px" data-a="0">${_t("Настоящее")}</button><button class="btn red px" data-a="1">${_t("Фишинг")}</button></div>
        <div class="row2" data-next hidden><button class="btn orange px" data-n>${k + 1 < set.length ? _t("Следующее письмо") : _t("Итоги")}</button></div>
        <p class="ph-score px">${_t("Верно: {0}", right)}</p>`;
      m.el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const ok = +b.dataset.a === e.ph;
        if (ok) right++;
        CV.sfx(ok ? 'ok' : 'bad');
        const w = m.el.querySelector('[data-why]');
        w.hidden = false; w.className = 'ph-why ' + (ok ? 'ok' : 'bad');
        w.innerHTML = `<b>${ok ? _t("Верно!") : _t("Не совсем.")} ${e.ph ? _t("Это фишинг.") : _t("Это настоящее письмо.")}</b> ${esc(e.why)}`;
        m.el.querySelector('[data-ans]').hidden = true; m.el.querySelector('[data-next]').hidden = false;
        m.el.querySelector('.ph-score').textContent = _t("Верно: {0}", right);
        m.el.querySelector('[data-n]').focus();
      });
      m.el.querySelector('[data-n]').onclick = () => { k++; if (k < set.length) show(); else end(); };
    };
    const end = () => {
      ui.close(m);
      const c = st(), win = right >= 6;
      c.phish = (c.phish || 0) + 1; c.best = Math.max(c.best || 0, right);
      if (win) c.phishWon = (c.phishWon || 0) + 1;
      const rew = win ? CV.reward({ stars: right * 8, xp: { cs50: 15 } }) : '';
      ui.result({ win, title: win ? _t("Фишинг не пройдёт!") : _t("Почти!"), stats: [[right + '/' + set.length, _t("верно")], ['6', _t("нужно")]], reward: rew,
        text: win ? _t("Ты замечаешь подмену адреса, спешку и просьбы прислать пароль. Так держать!") : _t("Перечитай конспект Айдоса и попробуй ещё раз: письма каждый раз другие."),
        retry: win ? null : phishing });
      if (win) finish(L[1]); else CV.save();
    };
    show();
  }

  /* ---------- практика 3: включить вход по коду ---------- */
  function twofa() {
    const code = () => String(100000 + Math.floor(Math.random() * 900000));
    let c = code(), step = 0;
    const backup = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 6) + '-' + Math.random().toString(36).slice(2, 6));
    const m = ui.open('ask secpass', '');
    const show = () => {
      if (step === 0) {
        m.el.innerHTML = `<h3 class="px">${_t("Вход по коду · шаг 1 из 2")}</h3>
          <p class="hint">${_t("Ты включаешь 2FA в аккаунте долины. Приложение на телефоне показывает код. Введи его, пока он не сменился.")}</p>
          <div class="tf-phone"><span class="px">${_t("Код входа")}</span><b class="px" data-c>${c.slice(0, 3)} ${c.slice(3)}</b><i data-tick></i></div>
          <input data-in inputmode="numeric" maxlength="7" autocomplete="off" placeholder="000000">
          <p class="hint" data-msg></p>
          <div class="row2"><button class="btn orange px" data-ok>${_t("Подтвердить")}</button><button class="btn px" data-x>${_t("Закрыть")}</button></div>`;
        const inp = m.el.querySelector('[data-in]');
        setTimeout(() => inp.focus(), 50);
        // код меняется каждые 30 секунд; в спокойном режиме — нет
        let t = 30;
        const tick = setInterval(() => {
          if (CV.settings.calm) return;
          t--; const el = m.el.querySelector('[data-tick]'); if (el) el.style.width = (t / 30 * 100) + '%';
          if (t <= 0) { t = 30; c = code(); const b = m.el.querySelector('[data-c]'); if (b) b.textContent = c.slice(0, 3) + ' ' + c.slice(3); }
        }, 1000);
        m.cleanup = () => clearInterval(tick);
        const ok = () => {
          if (inp.value.replace(/\D/g, '') !== c) { CV.sfx('bad'); m.el.querySelector('[data-msg]').textContent = _t("Код не совпал. Посмотри на «телефон» и введи шесть цифр."); return; }
          clearInterval(tick); CV.sfx('ok'); step = 1; show();
        };
        m.el.querySelector('[data-ok]').onclick = ok;
        inp.onkeydown = e => { if (e.key === 'Enter') ok(); };
        m.el.querySelector('[data-x]').onclick = () => ui.close(m);
      } else {
        m.el.innerHTML = `<h3 class="px">${_t("Вход по коду · шаг 2 из 2")}</h3>
          <p class="hint">${_t("2FA включена! Вот резервные коды: каждый срабатывает один раз, если телефон потеряется. Где их хранить?")}</p>
          <div class="tf-backup">${backup.map(b => `<code>${b}</code>`).join('')}</div>
          <div class="tf-opts">
            <button class="btn px" data-o="0">${_t("Распечатать и убрать дома в надёжное место")}</button>
            <button class="btn px" data-o="1">${_t("Отправить в общий чат класса")}</button>
            <button class="btn px" data-o="2">${_t("Сфотографировать и выложить в сторис")}</button>
          </div><p class="hint" data-msg></p>`;
        m.el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
          if (b.dataset.o !== '0') { CV.sfx('bad'); m.el.querySelector('[data-msg]').textContent = _t("Так коды увидят чужие люди, и защита пропадёт. Выбери другой вариант."); return; }
          ui.close(m); CV.sfx('win');
          ui.result({ win: true, title: _t("Аккаунт под защитой!"), text: _t("Теперь для входа нужен и пароль, и код с телефона. Код никому не сообщай, а резервные коды храни так же бережно, как ключи от дома.") });
          finish(L[2]);
        });
      }
    };
    show();
  }

  /* ---------- окно факультатива ---------- */
  function open() {
    const c = st(), ci = cur();
    const m = ui.open('lesson plan', `
      <h3 class="px">${_t("Основы безопасности")}</h3>
      <p class="hint">${_t("Факультатив почтальона Айдоса · пройдено {0} из {1}", score(), N)}</p>
      <ol class="ls-plan">${L.map((l, i) => {
        const done = !!c.done[l.id], learned = !!c.learned[l.id], open = done || i <= ci || ci < 0;
        const s = done ? _t("пройден") : i === ci ? (learned ? _t("практика") : _t("сейчас")) : '';
        return `<li class="${done ? 'done' : ''} ${i === ci ? 'cur' : ''} ${open ? '' : 'lock'}" data-i="${i}">
          <span class="px ls-num">${i + 1}</span><span class="ls-t"><b>${esc(l.title)}</b><small>${esc(l.practice)}</small></span><span class="px ls-st">${s}</span></li>`;
      }).join('')}</ol>
      ${c.learned.phish ? `<p class="hint">${_t("«Найди фишинг» можно проходить снова: письма каждый раз другие. Лучший результат: {0}/8", c.best || 0)}</p>` : ''}
      <div class="row2">${c.learned.phish ? `<button class="btn px" data-g>${_t("Найди фишинг")}</button>` : ''}<button class="btn px" data-x>${_t("Закрыть")}</button></div>`);
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    const g = m.el.querySelector('[data-g]'); if (g) g.onclick = () => { ui.close(m); phishing(); };
    m.el.querySelectorAll('.ls-plan li').forEach(li => li.onclick = () => {
      const i = +li.dataset.i, l = L[i];
      if (i <= ci || ci < 0 || c.done[l.id]) { CV.sfx('click'); ui.close(m); card(l, i); }
      else ui.toast(_t("Этот урок откроется после предыдущего"), '#8a7f9a');
    });
  }

  // разговор с Айдосом: предложить урок
  function talk(v, D) {
    const ci = cur();
    const text = ci < 0 ? _t("Ты теперь знаешь про пароли, фишинг и коды больше многих взрослых! Хочешь ещё раз сыграть в «Найди фишинг»?")
      : ci === 0 && !st().learned.pass ? _t("Знаешь, сколько писем-ловушек я вижу каждый день? Хочешь, научу защищать аккаунты? Три коротких урока: пароли, фишинг и вход по коду.")
        : _t("Продолжим уроки безопасности? Следующий: «{0}».", L[ci].title);
    D(text, [
      { t: ci < 0 ? _t("Найди фишинг") : _t("Уроки безопасности"), fn: ci < 0 ? phishing : open },
      { t: _t("Удачи в работе!") },
    ]);
  }

  CV.security = { LESSONS: L, LETTERS, open, talk, score, card, password, phishing, twofa, checks, crackTime, hostHTML };
})();
