/* CapEdu Valley — поручение дня. Каждое утро один из знакомых менторов даёт маленькое задание.
   Выполнил — награда и серия дней подряд: чем длиннее серия, тем больше очков, каждые 7 дней — бонус. */
(function () {
  const CV = window.CV, P = CV.P, ui = CV.ui;

  const TASKS = [
    { id: 'cs50', who: 'aidar', t: _t("Получи опыт CS50 (библиотека, Код-сад)"), kind: 'xp', dir: 'cs50', need: 15 },
    { id: 'front', who: 'madina', t: _t("Получи опыт Frontend (сад, Код-сад)"), kind: 'xp', dir: 'frontend', need: 15 },
    { id: 'back', who: 'erlan', t: _t("Получи опыт Backend (серверная)"), kind: 'xp', dir: 'backend', need: 15 },
    { id: 'mob', who: 'asel', t: _t("Получи опыт Mobile (мастерская)"), kind: 'xp', dir: 'mobile', need: 15 },
    { id: 'harvest', who: 'madina', t: _t("Собери 2 урожая в саду"), kind: 'harvest', need: 2 },
    { id: 'coins', who: 'aigerim', t: _t("Заработай 40 монет"), kind: 'coins', need: 40 },
    { id: 'stars', who: 'daniyar', t: _t("Набери 60 очков за задания"), kind: 'stars', need: 60 },
  ];
  const NAMES = { aidar: _t("Айдар"), madina: _t("Мадина"), erlan: _t("Амир"), asel: _t("Асель"), daniyar: _t("Данияр"), aigerim: _t("Айгерим") };

  // поручение на сегодня: выбирается по номеру дня из тех, чьих менторов игрок уже знает
  function today() {
    const s = CV.state; if (!s) return null;
    if (!s.daily || s.daily.day !== s.day) {
      const ok = TASKS.filter(t => t.kind !== 'xp' ? (t.who === 'madina' ? s.talked.madina : true) : s.talked[t.who]);
      const list = ok.length ? ok : TASKS.filter(t => t.kind === 'coins' || t.kind === 'stars');
      const t = list[(s.day * 7 + 3) % list.length];
      s.daily = { day: s.day, id: t.id, prog: 0, h0: s.harvested || 0, done: false };
    }
    return TASKS.find(t => t.id === s.daily.id);
  }
  const progress = t => {
    const s = CV.state, d = s.daily;
    return t.kind === 'harvest' ? Math.max(0, (s.harvested || 0) - d.h0) : d.prog;
  };

  let paying = false;
  function check() {
    const s = CV.state, t = today();
    if (!t || s.daily.done || progress(t) < t.need || paying) return;
    s.daily.done = true;
    s.streak = s.lastDaily === s.day - 1 ? (s.streak || 0) + 1 : 1;
    s.lastDaily = s.day;
    s.dailyDone = (s.dailyDone || 0) + 1;
    paying = true;
    const bonus = s.streak % 7 === 0;
    const r = CV.reward({ stars: 20 + 10 * Math.min(s.streak, 5), coins: 15 + (bonus ? 50 : 0) });
    paying = false;
    CV.sfx('win'); CV.game && CV.game.cheer();
    setTimeout(() => ui.toast(_t("Поручение дня выполнено! Серия: {0} дн.{1} {2}", s.streak, (bonus ? _t(" Неделя подряд — бонус!") : ''), r), P.yellowD), 600);
  }

  // считаем, что заработано за день: опыт по направлениям, монеты, очки
  const reward = CV.reward;
  CV.reward = function (o) {
    const s = CV.state, t = !paying && today();
    if (t && o && !s.daily.done) {
      if (t.kind === 'xp' && o.xp && o.xp[t.dir] > 0) s.daily.prog += o.xp[t.dir];
      if (t.kind === 'coins' && o.coins > 0) s.daily.prog += o.coins;
      if (t.kind === 'stars' && o.stars > 0) s.daily.prog += o.stars;
    }
    const r = reward(o);
    if (t) setTimeout(check, 0);
    return r;
  };

  // строка в панели заданий
  function line() {
    const s = CV.state, t = today();
    if (!t) return null;
    check();
    if (s.daily.done) return { t: _t("✓ Поручение дня выполнено · серия {0} дн.", (s.streak || 1)), done: true };
    return { t: '★ ' + NAMES[t.who] + ': ' + t.t + ' — ' + Math.min(t.need, progress(t)) + '/' + t.need, done: false };
  }
  function announce() {
    const t = today(); if (!t) return;
    const s = CV.state, keep = s.lastDaily === s.day - 1 ? _t(" Серия: {0} дн. — не прерывай!", (s.streak || 0)) : '';
    setTimeout(() => ui.toast(_t("Поручение дня от ментора {0}: {1}.{2}", NAMES[t.who], t.t.replace(/ \(.*\)/, ''), keep), '#5f8ad6'), 6200);
  }

  CV.daily = { TASKS, today, line, check, announce, progress };
})();
