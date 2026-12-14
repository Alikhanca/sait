/* CapEdu Valley — «Найди Байта». В некоторые дни Байт убегает гулять и прячется где-то в долине.
   Подсказка говорит, где искать; подойди к нему — найдёшь, получишь очки и монеты. К 20:00 он возвращается сам. */
(function () {
  const CV = window.CV, ui = CV.ui;

  const W = () => CV.world;
  const SPOTS = [
    { k: 'mailbox', hint: _t("ждёт письмо у почтового ящика на Жилой улице"), at: () => ({ x: W().mailbox.x + 14, y: W().mailbox.y + 8 }) },
    { k: 'pier', hint: _t("учуял рыбу: он у Git-причала на восточном берегу"), at: () => ({ x: W().pierSign.x, y: W().pierSign.y + 16 }) },
    { k: 'cave', hint: _t("заглядывает в темноту у входа в шахту"), at: () => ({ x: W().cave.x + 22, y: W().cave.y + 10 }) },
    { k: 'kiosk', hint: _t("греется на солнышке у обменника"), at: () => ({ x: W().kiosk.x + 18, y: W().kiosk.y + 12 }) },
    { k: 'medeu', hint: _t("смотрит, как играют на «Медеу»"), at: () => { const m = W().medeu; return { x: m.x + m.w + 14, y: m.y + m.h / 2 }; } },
    { k: 'chest', hint: _t("сторожит сундук у сада"), at: () => ({ x: W().chest.x + 16, y: W().chest.y + 10 }) },
    { k: 'board', hint: _t("читает доску объявлений у площади"), at: () => ({ x: W().board.x + 18, y: W().board.y + 14 }) },
    { k: 'terminal', hint: _t("сидит у старого терминала на западе долины"), at: () => ({ x: W().terminal.x + 16, y: W().terminal.y + 10 }) },
    { k: 'secret', hint: _t("забрёл в лес на юго-востоке, к тайнику"), at: () => ({ x: W().secret.x, y: W().secret.y + 16 }) },
  ];
  // ближайшее к точке место, где кот может стоять
  function free(p) {
    const ok = (x, y) => !W().blocked(x - 5, y - 4, x + 5, y + 1);
    if (ok(p.x, p.y)) return p;
    for (let r = 4; r < 60; r += 4) for (let a = 0; a < 16; a++) {
      const x = Math.round(p.x + Math.cos(a / 8 * Math.PI) * r), y = Math.round(p.y + Math.sin(a / 8 * Math.PI) * r);
      if (ok(x, y)) return { x, y };
    }
    return p;
  }
  const hash = d => { let h = Math.imul(d ^ 0x5bd1e995, 2654435761) >>> 0; h ^= h >>> 15; return h >>> 0; };
  const on = () => { const s = CV.state; return !!(s && s.hide && s.hide.day === s.day && !s.hide.found); };
  const spot = () => { const h = CV.state.hide; return h && free(SPOTS.find(x => x.k === h.spot).at()); };
  const hint = () => _t("Байт {0}", SPOTS.find(x => x.k === CV.state.hide.spot).hint);

  // каждый кадр: outside — герой на улице в долине; pl — герой, pet — кот
  function tick(outside, pl, pet) {
    const s = CV.state;
    if (!s.pet || s.day < 3) return;
    if (!on()) {
      if (!outside || (s.hide && s.hide.day === s.day) || s.minutes < 10 * 60 || s.minutes > 16 * 60 || hash(s.day) % 3 === 0) return;
      const sp = SPOTS[hash(s.day * 7 + 1) % SPOTS.length];
      s.hide = { day: s.day, spot: sp.k, found: false };
      const p = spot(); pet.x = p.x; pet.y = p.y; pet.moving = false;
      CV.sfx('click');
      ui.toast(_t("Байт убежал гулять и спрятался! Подсказка: {0}. Найди его!", hint()), '#e08a3a');
      CV.save();
      return;
    }
    const p = spot();
    pet.x = p.x; pet.y = p.y; pet.moving = false; pet.face = pl.x > p.x ? 1 : -1;
    if (s.minutes >= 20 * 60) { s.hide.found = true; ui.toast(_t("Байт нагулялся и сам вернулся к тебе"), '#e08a3a'); return; }
    if (outside && Math.hypot(pl.x - p.x, pl.y - p.y) < 24) {
      s.hide.found = true;
      s.hideFound = (s.hideFound || 0) + 1;
      pet.heart = 1.4; pet.jump = 0.5;
      CV.sfx('win'); CV.game.cheer();
      ui.toast(_t("Нашёл Байта! Он мурчит от радости. {0}", CV.reward({ stars: 15, coins: 10 })), '#e08a3a');
      CV.checkAch(); CV.save();
    }
  }
  // строка в панели заданий
  const line = () => on() ? { t: _t("🐾 Найди Байта: {0}", hint().replace(/^Байт /, '')) } : null;

  CV.ACH.push({ id: 'seeker', icon: 'cat', n: _t("Следопыт"), d: _t("Найди спрятавшегося Байта 5 раз"), t: s => (s.hideFound || 0) >= 5 });
  CV.hide = { SPOTS, on, tick, line, spot, free };
})();
