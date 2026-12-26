// First-run hints only. No assessment or timing data.
(function (C) {
  const lang = document.documentElement.lang;
  const t = (ru,en,kk) => lang === 'en' ? en : lang === 'kk' ? kk : ru;
  function guide(s) {
    if (s.talked.aidar || s.course?.done?.algo) return '';
    if (C.game.home) return t('1/2 · Иди вниз к двери и нажми E. Стрелки или джойстик.','1/2 · Move down to the door with arrows or joystick, then press E.','1/2 · Жебелермен не джойстикпен төмендегі есікке бар да E бас.');
    if (C.game.cave || C.game.area) return '';
    return t('2/2 · Найди Айдара у фиолетовой библиотеки. Нажми E рядом.','2/2 · Find Aidar at the purple library. Press E nearby.','2/2 · Күлгін кітапхана жанынан Айдарды тап. E бас.');
  }
  C.learning={guide};
})(window.CV);
