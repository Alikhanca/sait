/* CapEdu Valley — карта мира (клавиша M): долина, город, остров и Жибек-Жолы.
   Часть игрового цикла (js/game.js): G — общая сцена, через неё видны холсты, камера и живые значения. */
window.CV.worldMap = function (G) {
  const CV = window.CV, W = CV.world, T = CV.T, P = CV.P, ui = CV.ui;
  const {
    NPCS, savePos, pl,
  } = G;

  /* ---------- карта мира ---------- */
  // окно карты: холст, точки на ней и моргающая метка «ты здесь»
  function openMap(title, w, h, k, below) {
    const m = ui.open('worldmap', `<h3 class="px">${title}</h3><canvas class="map-cv" width="${w}" height="${h}"></canvas>
      ${below}<button class="btn px" data-x>${_t("Закрыть · M")}</button>`, { onKey: e => { if (e.code === 'KeyM') { ui.close(m); return true; } } });
    m.el.querySelector('[data-x]').onclick = () => ui.close(m);
    const c = m.el.querySelector('canvas'), x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    const dot = (px, py, col, r) => { x.fillStyle = P.ol; x.fillRect(px / T * k - r - 1, py / T * k - r - 1, r * 2 + 2, r * 2 + 2); x.fillStyle = col; x.fillRect(px / T * k - r, py / T * k - r, r * 2, r * 2); };
    const blinkMe = (me, r) => {
      let blink = true;
      const draw = () => { if (!m.wrap.isConnected) return; dot(me.x, me.y - 6, blink ? '#ff3b3b' : '#ffffff', r); blink = !blink; };
      draw(); const iv = setInterval(draw, 400);
      m.cleanup = () => clearInterval(iv);
    };
    return { m, c, x, dot, blinkMe };
  }
  function showMap() {
    if (G.mode !== 'game') return;
    if (G.area) return showAreaMap();
    const s = CV.state, k = 4;
    const { m, c, x, dot, blinkMe } = openMap(_t("Карта долины"), CV.MW * k, CV.MH * k, k, '<div class="map-legend"></div>');
    x.drawImage(W.groundCanvas, 0, 0, c.width, c.height);
    for (const o of W.objects) if (o.kind === 'tree') { x.fillStyle = 'rgba(45,117,54,.85)'; x.fillRect(Math.round((o.x + 11) / T * k), Math.round((o.y + 20) / T * k), 3, 3); }
    const zones = [
      ['library', 'CS50', P.purple], ['mine', 'Backend', P.teal], ['workshop', 'Mobile', P.pink],
      ['qalab', 'QA', '#6aa83a'], ['office', 'SQL', P.blue], ['bakery', _t("Пекарня"), '#b5653a'], ['home', _t("Дом"), P.orange],
    ];
    for (const [key, , col] of zones) {
      const b = W.buildings[key];
      x.fillStyle = P.ol; x.fillRect(b.x / T * k + 1, b.y / T * k + 9, 22, 14);
      x.fillStyle = col; x.fillRect(b.x / T * k + 2, b.y / T * k + 10, 20, 12);
    }
    x.strokeStyle = P.orange; x.lineWidth = 2; x.strokeRect(6 * k, 20 * k, 10 * k, 7 * k);
    if (!s.secret && CV.bonus().qa + CV.bonus().sql > 0) dot(W.secret.x, W.secret.y, '#ffffff', 2);
    for (const n of NPCS) if (!s.talked[n.id] && !n.inside) dot(n.x, n.y - 8, P.yellow, 2);
    dot(W.cave.x, W.cave.y - 16, '#b07a4a', 4); dot(W.kiosk.x, W.kiosk.y - 10, P.yellowD, 3);
    for (const h of Object.values(W.huts)) { x.fillStyle = P.ol; x.fillRect(h.x / T * k + 1, h.y / T * k + 6, 14, 11); x.fillStyle = CV.HUTS[h.id].roof; x.fillRect(h.x / T * k + 2, h.y / T * k + 7, 12, 9); }
    for (const v of CV.village.list) if (!v.inside) dot(v.x, v.y - 6, CV.PALS[v.id].shirt, 2);
    blinkMe(savePos(), 3);
    m.el.querySelector('.map-legend').innerHTML = `${zones.map(([key, n, col]) => `<span><i style="background:${col}"></i>${CV.esc(W.buildings[key].label)}</span>`).join('')}<span><i style="background:${P.orange}"></i>${_t("Сад · Frontend")}</span><span><i style="background:#b07a4a"></i>${_t("Шахта · руда")}</span><span><i style="background:${P.yellowD}"></i>${_t("Обменник")}</span><span><i style="background:#5f8ad6"></i>${_t("Домики и жители улицы")}</span><span><i style="background:${P.yellow}"></i>${_t("Ментор, с которым ты ещё не говорил")}</span><span><i style="background:#ff3b3b"></i>${_t("Ты здесь")}</span>${(!s.secret && CV.bonus().qa + CV.bonus().sql > 0 ? `<span><i style="background:#fff"></i>${_t("Что-то спрятано в лесу…")}</span>` : '')}`;
  }

  function showAreaMap() {
    const A = G.area, k = 6;
    const hint = A.id === 'city' ? _t("Дорога в долину — на юге, по проспекту вниз. Рынок — на Жилой улице, парк с прудом — на юго-востоке, стадион — на севере, вокзал — на востоке.")
      : A.id === 'zhibek' ? _t("Вокзал и перрон — на севере. Базар у караван-сарая — на западе, оазис — в центре, ковровая мастерская и обсерватория на холме — на востоке.")
      : _t("Лодка до Git-причала ждёт на южном мостике.");
    const { c, x, dot, blinkMe } = openMap(CV.esc(A.name), A.MW * k, A.MH * k, k, `<p class="hint">${hint}</p>`);
    x.drawImage(A.groundCanvas, 0, 0, c.width, c.height);
    for (const o of [...A.objects].sort((a, b) => a.sy - b.sy)) x.drawImage(o.img, o.x / T * k, o.y / T * k, o.img.width / T * k, o.img.height / T * k);
    for (const n of A.npcs) if (!n.inside) dot(n.x, n.y - 8, CV.PALS[n.id].shirt, 3);
    if (A.walkers) for (const w of A.walkers) if (!w.inside) dot(w.x, w.y - 8, CV.PALS[w.id].shirt, 2);
    blinkMe(pl, 4);
  }

  // эти функции нужны игре и другим частям
  return Object.assign(G, {
    showMap,
  });
};
