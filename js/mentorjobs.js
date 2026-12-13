/* CapEdu Valley — менторы за работой: у каждого своё дело в руках, нарисованное попиксельно.
   Айдар читает, Мадина рисует макет, Амир пишет код, Асель тестирует приложение, Данияр ловит жука,
   Айгерим строит график, Тимур смотрит в подзорную трубу; в городе тимлид правит код, DevOps-инженер носит контейнеры. */
CV.mentorJobs = function (G) {
  const P = CV.P, { lx, cam, pen } = G;
  function drawMentorJob(n) {
    if (!n.act) return;
    const X = Math.round(n.x - cam.x), Y = Math.round(n.y - cam.y);
    const px = pen(X, Y);
    const k = n.x * 0.013; // у каждого свой ритм
    if (n.act === 'read') {
      // раскрытая книга в руках, строчки, иногда переворачивается страница
      const ph = (G.time * 0.33 + k) % 1;
      px(-7, -15, 14, 7, P.ol); px(-6, -14, 6, 5, P.white); px(1, -14, 5, 5, '#f4ecd8'); px(0, -14, 1, 5, P.purple);
      for (let i = 0; i < 3; i++) { px(-5, -13 + i * 2, 4, 1, '#b9b2c8'); px(2, -13 + i * 2, 3, 1, '#b9b2c8'); }
      if (ph > 0.85) { const t = (ph - 0.85) / 0.15, w = Math.max(1, Math.round(5 * (1 - Math.abs(t * 2 - 1)))); px(t < 0.5 ? 1 : 1 - w, -15, w, 5, P.white); }
      if (ph > 0.4 && ph < 0.55) { px(4, -31, 3, 3, P.ol); px(5, -30, 1, 1, P.yellow); } // мысль: «ага!»
    } else if (n.act === 'laptop') {
      // ноутбук в руках (ниже лица): на экране бегут строки кода, иногда сверху всплывает «200»
      px(-6, -15, 12, 7, P.ol); px(-5, -14, 10, 5, '#1d2433');
      const off = Math.floor(G.time * 3 + k * 10);
      const C = ['#7ad7ff', '#f2c94c', '#9be38a', '#ff8fb1', '#c8b6ff'];
      for (let i = 0; i < 2; i++) { const r = off + i; px(-4 + (r % 2), -13 + i * 2, 2 + ((r * 7) % 5), 1, C[r % 5]); }
      if (Math.floor(G.time * 2) % 2) px(-4 + ((off + 1) % 2) + 2 + (((off + 1) * 7) % 5), -11, 1, 1, P.white); // курсор
      px(-7, -8, 14, 2, P.ol); px(-6, -8, 12, 1, '#b8bcc6');
      const ph = (G.time * 0.25 + k) % 1;
      if (ph > 0.75) { const up = Math.round((ph - 0.75) * 40); lx.globalAlpha = 1 - (ph - 0.75) * 4; px(-6, -34 - up, 13, 7, P.ol); px(-5, -33 - up, 11, 5, '#3d8a2a'); px(-4, -31 - up, 9, 1, '#d6ffcf'); lx.globalAlpha = 1; }
    } else if (n.act === 'phone') {
      // телефон: экран меняет цвет (листает), иногда вылетает сердечко-лайк
      const scr = ['#7ad7ff', '#ffd27a', '#ff9ec7', '#9be38a'][Math.floor(G.time * 0.8 + k) % 4];
      const bob = Math.floor(G.time * 3 + k) % 4 === 0 ? 1 : 0;
      px(4, -17 + bob, 6, 9, P.ol); px(5, -16 + bob, 4, 6, scr); px(5, -16 + bob, 4, 1, P.white); px(6, -9 + bob, 2, 1, '#888');
      const ph = (G.time * 0.4 + k) % 1;
      if (ph > 0.7) {
        const t = (ph - 0.7) / 0.3, hx = 7 + Math.round(Math.sin(t * 6) * 2), hy = -20 - Math.round(t * 14);
        lx.globalAlpha = 1 - t; px(hx - 2, hy, 2, 2, P.pink); px(hx + 1, hy, 2, 2, P.pink); px(hx - 2, hy + 1, 5, 2, P.pink); px(hx - 1, hy + 3, 3, 1, P.pink); px(hx, hy + 4, 1, 1, P.pink); lx.globalAlpha = 1;
      }
    } else if (n.act === 'bug') {
      // жук бегает кругами у ног, тестировщик водит за ним лупой; иногда ловит — зелёная галочка
      const ph = (G.time * 0.2 + k) % 1, caught = ph > 0.85;
      const a = G.time * 2.2 + k * 5, bx = Math.round(Math.cos(a) * 9), by = 4 + Math.round(Math.sin(a) * 3);
      if (!caught) { px(bx - 2, by - 1, 4, 3, P.ol); px(bx - 1, by - 1, 2, 2, '#c0392b'); px(bx - 1, by - 1, 1, 1, '#ff8a7a'); px(bx + (Math.cos(a + 1.6) > 0 ? 2 : -3), by, 1, 1, P.ol); }
      const lx0 = Math.round(bx * 0.6), ly0 = -8 + Math.round(by * 0.3);
      px(lx0 + 3, ly0 + 3, 1, 1, P.woodD); px(lx0 + 4, ly0 + 4, 2, 2, P.woodD); px(4, -12, 2, 2, P.woodD);
      px(lx0 - 3, ly0 - 3, 7, 7, P.ol); px(lx0 - 2, ly0 - 2, 5, 5, '#bfe6ff'); px(lx0 - 2, ly0 - 2, 2, 1, P.white);
      if (caught) { const t = (ph - 0.85) / 0.15; px(-3, -34 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(-1, -33 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(1, -35 - Math.round(t * 6), 2, 2, '#3d8a2a'); px(3, -37 - Math.round(t * 6), 2, 2, '#3d8a2a'); }
    } else if (n.act === 'chart') {
      // планшет с графиком (ниже лица): столбики растут, карандаш постукивает
      px(-6, -15, 12, 10, P.ol); px(-5, -14, 10, 8, P.white); px(-5, -14, 10, 1, '#5f8ad6');
      const H = [2, 4, 3, 5];
      for (let i = 0; i < 4; i++) { const h = Math.max(1, Math.round(H[i] * (0.55 + 0.45 * Math.sin(G.time * 0.9 + i * 1.3 + k)))); px(-4 + i * 2, -7 - h, 1, h, ['#5f8ad6', '#3d8a2a', P.orange, P.purple][i]); }
      const tap = Math.floor(G.time * 4 + k) % 2;
      px(6, -14 + tap, 1, 6, P.yellowD); px(6, -8 + tap, 1, 1, P.ol);
    } else if (n.act === 'scope') {
      // подзорная труба на море; ночью — на звёзды
      const up = CV.state.minutes >= 19.5 * 60 ? -4 : 0, sgn = n.dir === 1 ? -1 : 1;
      for (let i = 0; i < 12; i++) px(sgn * (4 + i) - (sgn > 0 ? 0 : 1), -21 + up * i / 12 - (i > 7 ? 1 : 0), 1, i > 7 ? 4 : 3, P.ol);
      for (let i = 0; i < 11; i++) px(sgn * (4 + i) - (sgn > 0 ? 0 : 1), -20 + up * i / 12 - (i > 7 ? 1 : 0), 1, i > 7 ? 2 : 1, i > 7 ? P.yellowD : '#b07a4a');
      if (Math.floor(G.time * 0.5 + k) % 3 === 0) { px(sgn * 18 - (sgn > 0 ? 0 : 1), -23 + up, 1, 1, P.white); }
    } else if (n.act === 'review') {
      // распечатка кода (ниже лица): ручка ходит по строкам и подчёркивает; иногда — комментарий «…»
      px(-5, -13, 10, 10, P.ol); px(-4, -12, 8, 8, P.white);
      const ph = (G.time * 0.3 + k) % 1, line = Math.floor(ph * 4), LW = [5, 3, 6, 4];
      for (let i = 0; i < 3; i++) {
        px(-3, -11 + i * 2, LW[i], 1, '#9aa3b5');
        if (i < line) px(-3, -10 + i * 2, LW[i], 1, i === 1 ? '#3d8a2a' : '#e05050'); // проверенные строки подчёркнуты
      }
      const pxp = -3 + Math.round(((G.time * 2.5) % 1) * 5), py0 = -10 + Math.min(2, line) * 2;
      px(pxp + 1, py0 - 3, 1, 3, '#c0392b'); px(pxp, py0, 1, 1, P.ol);
      if (ph > 0.88) { px(-2, -32, 9, 6, P.ol); px(-1, -31, 7, 4, P.white); px(0, -29, 1, 1, P.ol); px(2, -29, 1, 1, P.ol); px(4, -29, 1, 1, P.ol); px(0, -26, 2, 1, P.ol); }
    } else if (n.act === 'coffee') {
      // чашка кофе в руках (ниже лица), ложечка мешает, сверху пар
      px(-4, -10, 8, 6, P.ol); px(-3, -9, 6, 4, P.white); px(-3, -9, 6, 1, '#6b3e1f'); px(4, -8, 2, 2, P.ol);
      const st = Math.round(Math.sin(G.time * 6 + k) * 1.5);
      px(st, -12, 1, 3, '#b8bcc6');
      for (let i = 0; i < 3; i++) {
        const t = (G.time * 0.6 + i / 3 + k) % 1;
        lx.globalAlpha = 0.6 * (1 - t);
        px(-2 + i * 2 + Math.round(Math.sin(t * 7 + i)), -11 - Math.round(t * 4), 1, 1, P.white); // пар невысокий, лицо не закрывает
      }
      lx.globalAlpha = 1;
    } else if (n.act === 'crate') {
      // несёт ящик-контейнер; каждые несколько секунд «отгружает» его и берёт следующий
      const cyc = Math.floor(G.time * 0.25 + k), ph = (G.time * 0.25 + k) % 1, bob = Math.floor(G.time * 3) % 2;
      const C = [['#e07a2a', '#a8541a'], ['#2fa89a', '#1f7f74'], ['#c0478a', '#8f2f66']][cyc % 3];
      if (ph < 0.8) {
        px(-9, -12 + bob, 18, 10, P.ol); px(-8, -11 + bob, 16, 8, C[0]); px(-8, -11 + bob, 16, 1, C[1]); px(-8, -4 + bob, 16, 1, C[1]);
        for (let i = 0; i < 5; i++) px(-6 + i * 3, -10 + bob, 1, 6, C[1]);
        px(-2, -9 + bob, 4, 3, P.white); px(-1, -10 + bob, 1, 1, P.white); // «кит» на ящике
        px(-10, -9 + bob, 2, 2, P.skin); px(8, -9 + bob, 2, 2, P.skin);  // руки держат ящик
      } else { // отгрузил: зелёная стрелка вверх — push
        const t = (ph - 0.8) / 0.2, y = -30 - Math.round(t * 6);
        lx.globalAlpha = 1 - t; px(-1, y, 2, 5, '#3d8a2a'); px(-3, y + 1, 6, 1, '#3d8a2a'); px(-2, y, 4, 1, '#3d8a2a'); lx.globalAlpha = 1;
      }
    } else if (n.act === 'stamp') {
      // указ в руке и печать (ниже лица): бах — и на бумаге красный оттиск
      px(-8, -11, 9, 10, P.ol); px(-7, -10, 7, 8, '#f4ecd8');
      for (let i = 0; i < 3; i++) px(-6, -9 + i * 2, 5, 1, '#b9a98a');
      const ph = (G.time * 0.5 + k) % 1, up = ph < 0.6 ? Math.round(Math.sin(ph / 0.6 * Math.PI) * 3) : 0;
      if (ph >= 0.45) { px(-5, -4, 3, 2, '#c0392b'); px(-4, -5, 1, 1, '#c0392b'); }
      const sx = ph < 0.6 ? 2 : -5; // печать переносится на бумагу и обратно
      px(sx, -8 - up, 5, 3, '#7a4a1e'); px(sx + 1, -11 - up, 3, 3, '#5c3414'); px(sx, -5 - up, 5, 1, '#c0392b');
    } else if (n.act === 'mic') {
      // объявляет в микрофон: от него расходятся волны
      px(3, -14, 2, 5, P.ol); px(2, -16, 4, 3, '#555a66'); px(3, -15, 2, 1, '#9aa3b5');
      const ph = (G.time * 1.5 + k) % 1;
      lx.globalAlpha = 1 - ph;
      const r = 3 + Math.round(ph * 5);
      px(4 + r, -18, 1, 4, P.pink); px(5 + r, -17, 1, 2, P.pink);
      px(7 + r, -20, 1, 7, P.pink);
      lx.globalAlpha = 1;
    } else if (n.act === 'camera') {
      // фотографирует: фотоаппарат у груди, иногда вспышка
      px(-6, -12, 12, 8, P.ol); px(-5, -11, 10, 6, '#3a3346'); px(-2, -10, 4, 4, '#7ad7ff'); px(-1, -10, 1, 1, P.white); px(3, -13, 2, 1, P.ol);
      const ph = (G.time * 0.35 + k) % 1;
      if (ph > 0.9) {
        lx.globalAlpha = 1 - (ph - 0.9) * 10;
        px(-2, -10, 4, 4, P.white); // вспышка: объектив светится, лучи в стороны от фотоаппарата
        px(-10, -8, 3, 1, P.yellowL); px(7, -8, 3, 1, P.yellowL); px(-9, -12, 2, 1, P.yellowL); px(7, -12, 2, 1, P.yellowL); px(-9, -4, 2, 1, P.yellowL); px(7, -4, 2, 1, P.yellowL);
        lx.globalAlpha = 1;
      }
    } else if (n.act === 'paint') {
      // мольберт перед ней: рука с кистью водит по холсту, и под кистью проявляется макет страницы
      const sgn = n.dir === 1 ? -1 : 1, ex = sgn > 0 ? 5 : -15, cx = ex + 1, cy = -20; // холст 8×12
      px(ex + 1, -8, 1, 9, P.woodD); px(ex + 8, -8, 1, 9, P.woodD); px(ex + 4, -7, 2, 7, P.wood);
      px(ex, -21, 10, 14, P.ol); px(cx, cy, 8, 12, P.white);
      const EL = [ // [цвет, ...прямоугольники x,y,w,h на холсте]
        [P.orange, [0, 0, 8, 2]],                   // шапка
        ['#7ad7ff', [1, 3, 3, 3]],                  // картинка
        ['#8a8a8a', [5, 3, 2, 1], [5, 5, 2, 1]],    // текст
        ['#3d8a2a', [2, 8, 4, 2]],                  // кнопка
        [P.purple, [0, 11, 8, 1]],                  // подвал
      ];
      const T6 = (G.time * 0.45 + k) % 6, st = Math.floor(T6), pr = T6 - st;
      let tip = null;
      EL.forEach(([c, ...rs], i) => {
        if (i > st) return;
        let x0 = 9, x1 = 0, y0 = 99, y1 = 0;
        for (const [x, y, w, h] of rs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + h); }
        const edge = i < st ? 99 : x0 + (x1 - x0) * pr; // докрашено до этой колонки
        for (const [x, y, w, h] of rs) { const ww = Math.min(w, Math.ceil(edge - x)); if (ww > 0) px(cx + x, cy + y, ww, h, c); }
        if (i === st) tip = { x: cx + Math.min(x1 - 1, Math.floor(edge)), y: cy + y0 + Math.round((y1 - y0 - 1) * (0.5 + 0.5 * Math.sin(G.time * 16))), c };
      });
      if (tip) {
        // своя рука опущена — закрываем её рукавом (цвета кофты Мадины) и рисуем поднятую
        px(-1, -8, 2, 1, '#f2b632'); px(-1, -7, 2, 1, '#d08f1a');
        // всё считаем «вперёд» (u) и переводим в экранный x с учётом стороны
        const U = (u, w) => sgn > 0 ? u : -u - w;
        const tu = sgn > 0 ? tip.x : -tip.x - 1;
        const S = { u: 0.5, v: -9.5 }, L1 = 6, L2 = 6;
        let hx = tu - 2, hy = tip.y + 2, dx = hx - S.u, dy = hy - S.v, d = Math.hypot(dx, dy);
        if (d > L1 + L2 - 0.5) { const f = (L1 + L2 - 0.5) / d; hx = S.u + dx * f; hy = S.v + dy * f; dx *= f; dy *= f; d = L1 + L2 - 0.5; }
        const a = (d * d + L1 * L1 - L2 * L2) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
        let qx = -dy / d, qy = dx / d; if (qy < 0) { qx = -qx; qy = -qy; }     // локоть — вперёд и вниз, мимо лица
        const E = { u: S.u + dx / d * a + qx * hh, v: S.v + dy / d * a + qy * hh };
        const seg = (A, B, c) => { const n = Math.max(1, Math.ceil(Math.hypot(B.u - A.u, B.v - A.v))); for (let i = 0; i <= n; i++) { const t = i / n; px(U(Math.round(A.u + (B.u - A.u) * t - 1), 2), Math.round(A.v + (B.v - A.v) * t - 1), 2, 2, c); } };
        // кисть: от кулака к кончику на холсте
        { const n = Math.max(1, Math.ceil(Math.hypot(tu - hx, tip.y - hy))); for (let i = 0; i < n; i++) { const t = i / n; px(U(Math.round(hx + (tu - hx) * t), 1), Math.round(hy + (tip.y - hy) * t), 1, 1, P.woodD); } }
        px(tip.x, tip.y, 1, 1, tip.c);
        seg(S, E, '#d08f1a'); seg(E, { u: hx, v: hy }, '#f2b632');
        px(U(Math.round(hx - 1), 2), Math.round(hy - 1), 2, 2, P.skin);
      } else {
        // готово: отошла полюбоваться — над холстом звёздочка
        const sy = cy - 5 - Math.round(pr * 5);
        lx.globalAlpha = 1 - pr; px(cx + 3, sy, 2, 4, P.yellow); px(cx + 2, sy + 1, 4, 2, P.yellow); lx.globalAlpha = 1;
      }
    }
  }
  return drawMentorJob;
};
