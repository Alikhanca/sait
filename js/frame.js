window.CV.drawFrame = function ({ ctx, cv, low, S, VW, VH, mode, shakeT, tr, mp, sk, P, renderMenu, renderWorld, renderLabels, labelPill }) {
  if (mode === 'menu') renderMenu(); else renderWorld();
  ctx.imageSmoothingEnabled = false;
  const sh = shakeT > 0 ? S * 2 : 0;
  ctx.drawImage(low, sh ? Math.round((Math.random() - 0.5) * 2 * sh) : 0, sh ? Math.round((Math.random() - 0.5) * 2 * sh) : 0, VW * S, VH * S);
  if (mode === 'game') renderLabels();
  if (tr) {
    const a = tr.t < 0.28 ? tr.t / 0.28 : Math.max(0, 1 - (tr.t - 0.28) / 0.28);
    ctx.fillStyle = `rgba(10,6,16,${a})`; ctx.fillRect(0, 0, cv.width, cv.height);
  }
  else if (mode === 'menu' && (mp.wave > 0 || mp.dizzy > 0) && mp.st !== 'inside') {
    const fs = Math.max(11, Math.round(3.4 * S));
    labelPill(mp.dizzy > 0 ? _t("Ой-ой-ой!") : sk.night || sk.u > 0.9 ? _t("Спокойной ночи!") : _t("Привет!"), Math.round(VW * mp.f) * S, (Math.round(VH * 0.84) + 12 + mp.yo - 30) * S, P.orange, fs);
  }
};
