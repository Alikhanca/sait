window.CV.bindInput = function ({ keys, joy, act, showMap, inGame }) {
  const CV = window.CV, ui = CV.ui, $ = ui.$;
  addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) { if (ui.top()) ui.key(e); return; }
    if (ui.top()) { ui.key(e); if (e.key !== 'F5' && e.key !== 'F12') e.preventDefault(); return; }
    if (!inGame()) return;
    if (e.code === 'KeyL' && !e.repeat && !CV.paused) { ui.study(); return; }
    keys.add(e.code);
    const c = e.code;
    if (c === 'KeyE' || c === 'Space' || c === 'Enter') { act(); e.preventDefault(); }
    else if (c === 'KeyI' || c === 'Tab') { ui.inventory(); CV.sfx('click'); e.preventDefault(); }
    else if (c === 'Escape') { ui.pause(); CV.sfx('click'); }
    else if (c === 'KeyM') { showMap(); CV.sfx('click'); }
    else if (c === 'KeyT') { CV.chat.open(); CV.sfx('click'); }
    else if (c === 'KeyB') { ui.badges(); CV.sfx('click'); }
    else if (c === 'KeyP') CV.life.photo();
    else if (c === 'KeyO') { CV.portfolio.open(); CV.sfx('click'); }
    else if (/^Digit[1-8]$/.test(c)) { CV.state.sel = +c.slice(5) - 1; CV.sfx('select'); CV.hud.update(); }
    else if (c.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('wheel', e => {
    if (!inGame() || ui.top()) return;
    const s = CV.state; s.sel = (s.sel + (e.deltaY > 0 ? 1 : 7)) % 8; CV.hud.update();
  }, { passive: true });

  // сенсорное управление
  (function () {
    const pad = $('#joy'), knob = $('#joy i');
    let id = null, ox = 0, oy = 0;
    pad.addEventListener('pointerdown', e => { id = e.pointerId; const r = pad.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; pad.setPointerCapture(id); move(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    const end = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    function move(e) {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const L = Math.hypot(dx, dy), max = 40;
      if (L > max) { dx = dx / L * max; dy = dy / L * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      joy.x = Math.abs(dx) > 8 ? dx / max : 0; joy.y = Math.abs(dy) > 8 ? dy / max : 0;
    }
    $('#t-act').addEventListener('pointerdown', e => { e.preventDefault(); if (!ui.top()) act(); });
    $('#t-bag').addEventListener('pointerdown', e => { e.preventDefault(); if (!ui.top()) ui.inventory(); });
  })();
};
