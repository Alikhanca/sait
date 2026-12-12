/* CapEdu Valley — спрайты второго этапа: город, Git-причал, остров хакатона, новые жители */
(function () {
  const CV = window.CV, P = CV.P;
  const { mk, R, outline, art, M, makeHouse } = CV.gfx;

  /* ---------- иконки ---------- */
  const ICONS = {
    branch: ['..rr......', '..rr......', '..r.......', '..r....oo.', '..r....oo.', '..r...o...', '..r..o....', '..r.o.....', '..rr......', '..rr......', '..r.......', '.rrr......'],
    cup: ['..s..s....', '...s..s...', '..........', 'wwwwwwwww.', 'wnnnnnnnwww', 'wnNNnnnnw.w', 'wnnnnnnnw.w', 'wnnnnnnnwww', '.wnnnnnw...', '..wwwww...', 'sssssssss.'],
    chat: ['.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwSSwSSSwwww', 'wwwwwwwwwwww', 'wwSSSSwSSwww', 'wwwwwwwwwwww', '.wwwwwwwwww.', '..ww........', '.w..........'],
    camera: ['....ddd.....', 'dddddddddddd', 'dsssssssssrd', 'dss.ddd.sssd', 'dss.dvd.sssd', 'dss.ddd.sssd', 'dssssssssssd', 'dddddddddddd'],
    rareseed: ['....t....', '...tvt...', '..tvvtt..', '.tvttttt.', '.ttttttt.', '..ttttt..', '...ttt...', '....t....'],
    crystal: ['....kkk....', '..kkKkKkk..', '.kkKttKkk..', '.kKtvvtKk..', '.kkKttKkk..', '..kkKkKkk..', '....kkk....', '.....g.....', '...lggg....', '..lgGg..ll.', '.....gGgg..', '.....g.....', '...bbbbbb..'],
    trophy: ['yyyyyyyyy', 'yLLyyyyyY', '.yLyyyyY.', '.yyyyyyY.', '..yyyyY..', '...yyY...', '....y....', '...YYY...', '..YYYYY..'],
    apple: ['.....N....', '....Ng.ll.', '...rrNrlg.', '..rrrrrrr.', '.rwrrrrrrr', '.rwrrrrrrR', '.rrrrrrrrR', '.rrrrrrrRR', '..rrrrrRR.', '...RRRRR..'],
    samsa: ['.....oo.....', '....oLLo....', '...oLoLLo...', '..oLLLLoLo..', '.oLoLLLLLLo.', 'oLLLLLoLLLLo', 'oYYYYYYYYYYo', '.oooooooooo.'],
    boat: ['......w.....', '......ww....', '......www...', '......wwww..', '......n.....', 'nnnnnnnnnnnn', '.NnnnnnnnnN.', '..NNNNNNNN..'],
  };
  for (const k in ICONS) { CV.icons[k] = art(ICONS[k], M); CV.iconURL[k] = CV.icons[k].toDataURL(); }

  /* ---------- новые персонажи ---------- */
  const PALS = {
    timur: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#f4efe6', shirtD: '#c9c2b4', shirtL: '#ffffff', pants: '#1f3a6a', boots: '#1e1410', hat: 'cap', hatC: '#ffffff', hatL: '#ffffff', hatD: '#1f2a44', beard: '#2a1d14' },
    aliya: { hair: '#1f1410', hairL: '#3a281c', hairD: '#0e0906', shirt: '#9b5de5', shirtD: '#7a3fc4', shirtL: '#b98af0', pants: '#33334f', boots: '#2a1a10', long: true },
    ruslan: { hair: '#3a2416', hairL: '#53351f', hairD: '#24150b', shirt: '#2496ed', shirtD: '#1b72b8', shirtL: '#5ab4f5', pants: '#2e3a5a', boots: '#1e1410', hat: 'beanie', hatC: '#2b2b38', hatL: '#45455a', hatD: '#16161f' },
    dana: { hair: '#8a4a26', hairL: '#a8643a', hairD: '#63331a', shirt: '#6b3f22', shirtD: '#4e2c16', shirtL: '#8a5634', pants: '#2e2e3a', boots: '#2a1a10', long: true },
    saule: { hair: '#4a2c16', hairL: '#64401f', hairD: '#30190a', shirt: '#2fa89a', shirtD: '#1f7f74', shirtL: '#5ac8ba', pants: '#5a3a6a', boots: '#3d2414', long: true, hat: 'straw' },
    kamila: { hair: '#1f1410', hairL: '#3a281c', hairD: '#0e0906', shirt: '#e0457b', shirtD: '#b52e5e', shirtL: '#f07aa0', pants: '#26324f', boots: '#1e1410', long: true, hat: 'cap', hatC: '#26324f', hatL: '#3a4a70', hatD: '#141c30' },
    // горожане
    akim: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#33334f', shirtD: '#22223a', shirtL: '#4a4a6a', pants: '#26324f', boots: '#1e1410', beard: '#2a1d14' },
    cit1: { hair: '#5a3a22', hairL: '#74502e', hairD: '#3e2614', shirt: '#f2b632', shirtD: '#d99a1a', shirtL: '#f8cd62', pants: '#3a4a6a', boots: '#2a1a10', long: true },
    cit2: { hair: '#1a1a1a', hairL: '#333333', hairD: '#0a0a0a', shirt: '#7a8a9a', shirtD: '#5a6a7a', shirtL: '#9aaaba', pants: '#2e2e3a', boots: '#1e1410', hat: 'cap', hatC: '#e04040', hatL: '#f06060', hatD: '#a02020' },
    cit3: { hair: '#c9a06a', hairL: '#e0bc88', hairD: '#a07a48', shirt: '#e8628f', shirtD: '#c94473', shirtL: '#f28fb0', pants: '#4a3a5a', boots: '#2a1a10', long: true },
    cit4: { hair: '#8a8a8a', hairL: '#b0b0b0', hairD: '#5a5a5a', shirt: '#6a8a3a', shirtD: '#4c6a24', shirtL: '#8aaa52', pants: '#4a3a2a', boots: '#2a1a10', beard: '#9a9a9a', hat: 'straw' },
    cit5: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#e04040', shirtD: '#a02020', shirtL: '#f06060', pants: '#f4efe6', boots: '#1e1410' },
    cit6: { hair: '#6a3a1e', hairL: '#84502c', hairD: '#4a2612', shirt: '#2496ed', shirtD: '#1b72b8', shirtL: '#5ab4f5', pants: '#f4efe6', boots: '#1e1410' },
    fruitSeller: { hair: '#3a2416', hairL: '#53351f', hairD: '#24150b', shirt: '#4caf50', shirtD: '#357a38', shirtL: '#7bc67e', pants: '#3a3f4f', boots: '#2a1a10', long: true },
    samsaSeller: { hair: '#2a1d14', hairL: '#45301f', hairD: '#150d08', shirt: '#ffffff', shirtD: '#d8d0c4', shirtL: '#ffffff', pants: '#33334f', boots: '#1e1410', hat: 'cap', hatC: '#ffffff', hatL: '#ffffff', hatD: '#c9c2b4' },
    // гости долины
    guest1: { hair: '#c9a06a', hairL: '#e0bc88', hairD: '#a07a48', shirt: '#4caf50', shirtD: '#357a38', shirtL: '#7bc67e', pants: '#3a3f4f', boots: '#2a1a10' },
    guest2: { hair: '#1a1a1a', hairL: '#333333', hairD: '#0a0a0a', shirt: '#ff7043', shirtD: '#d84f2a', shirtL: '#ff9a76', pants: '#4a3a2a', boots: '#2a1a10', long: true },
    guest3: { hair: '#6a3a1e', hairL: '#84502c', hairD: '#4a2612', shirt: '#5c6bc0', shirtD: '#3f4da0', shirtL: '#8090d8', pants: '#2e2e3a', boots: '#1e1410', hat: 'beanie', hatC: '#e04040', hatL: '#f06060', hatD: '#a02020' },
  };
  // зимние вратари городской хоккейной команды: белые маски
  PALS.cit7 = Object.assign({}, PALS.cit5, { hair: '#1a1410', hairL: '#2e241c', hairD: '#0c0806', shirt: '#b83030', shirtD: '#861c1c', shirtL: '#d85050', hat: 'hockey', hatC: '#f4f4f4', hatL: '#ffffff', hatD: '#c9d0da', skates: true, boots: '#f4f4f4' });
  PALS.cit8 = Object.assign({}, PALS.cit6, { hair: '#3a2416', hairL: '#53351f', hairD: '#24150b', shirt: '#1b72b8', shirtD: '#13568c', shirtL: '#3f92d8', hat: 'hockey', hatC: '#f4f4f4', hatL: '#ffffff', hatD: '#c9d0da', skates: true, boots: '#f4f4f4' });
  for (const k in PALS) { CV.PALS[k] = PALS[k]; CV.chars[k] = CV.makeCharacter(PALS[k]); }
  // зимой футболисты играют в хоккей — в шлемах цвета команды
  CV.chars.cit5_hk = CV.makeCharacter(Object.assign({}, PALS.cit5, { hat: 'hockey', hatC: '#e04040', hatL: '#f06060', hatD: '#a02020', skates: true, boots: '#f4f4f4' }));
  CV.chars.cit6_hk = CV.makeCharacter(Object.assign({}, PALS.cit6, { hat: 'hockey', hatC: '#2496ed', hatL: '#5ab4f5', hatD: '#1b72b8', skates: true, boots: '#f4f4f4' }));

  /* ---------- здания города ---------- */
  CV.spr.reviewHouse = makeHouse({ roof: '#9b5de5', roofL: '#b98af0', roofD: '#7a3fc4', sign: CV.icons.chat });
  CV.spr.dockerHouse = makeHouse({ roof: '#2496ed', roofL: '#5ab4f5', roofD: '#1b72b8', sign: CV.icons.chest, stone: true });
  CV.spr.cafe = makeHouse({ roof: '#6b3f22', roofL: '#8a5634', roofD: '#4e2c16', sign: CV.icons.cup });
  CV.spr.townhall = makeHouse({ roof: '#c0392b', roofL: '#e05a4a', roofD: '#8f2a20', sign: CV.icons.trophy, stone: true });

  // перекраска готового спрайта: замена цветов по таблице
  function recolor(src, map) {
    const [c, x] = mk(src.width, src.height);
    x.drawImage(src, 0, 0);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const pairs = Object.entries(map).map(([a, b]) => [hex(a), hex(b)]);
    for (let i = 0; i < d.length; i += 4) for (const [a, b] of pairs) if (d[i] === a[0] && d[i + 1] === a[1] && d[i + 2] === a[2]) { d[i] = b[0]; d[i + 1] = b[1]; d[i + 2] = b[2]; break; }
    x.putImageData(im, 0, 0);
    return c;
  }
  CV.gfx.recolor = recolor;
  // ярмарка кристаллов: прилавок обменника с фиолетовым навесом и кристаллами
  CV.spr.fairFront = (function () {
    const c = recolor(CV.spr.kioskFront, { [P.teal]: P.purple, [P.tealD]: P.purpleD, [P.tealL]: P.purpleL });
    const x = c.getContext('2d');
    R(x, 21, 34, 14, 10, P.cream); x.drawImage(CV.icons.gem, 20, 32);
    return c;
  })();
  CV.spr.fairBack = (function () {
    const [c, x] = mk(56, 48);
    R(x, 7, 14, 42, 22, P.purpleD);
    for (let X = 7; X < 49; X += 5) R(x, X, 14, 1, 22, '#4a2c7a');
    R(x, 7, 22, 42, 2, P.purple);
    [P.tealL, '#8fe0ff', P.pinkL, P.yellowL, P.tealL].forEach((col, i) => { const X = 10 + i * 8; R(x, X + 1, 16, 3, 1, col); R(x, X, 17, 5, 3, col); R(x, X + 1, 20, 3, 1, col); R(x, X + 1, 17, 1, 1, '#fff'); });
    return outline(c);
  })();

  // рынок: прилавки с фруктами и самсой
  function stall(col, colD, colL, icon, goods) {
    const f = recolor(CV.spr.kioskFront, { [P.teal]: col, [P.tealD]: colD, [P.tealL]: colL });
    const fx = f.getContext('2d');
    R(fx, 21, 34, 14, 10, P.cream); fx.drawImage(icon, 23, 34, Math.min(10, icon.width), Math.min(10, icon.height));
    const [c, x] = mk(56, 48);
    R(x, 7, 14, 42, 22, '#6e3e18');
    for (let X = 7; X < 49; X += 5) R(x, X, 14, 1, 22, '#55300f');
    R(x, 7, 22, 42, 2, P.wood);
    goods.forEach((g, i) => { const X = 10 + i * 8; R(x, X + 1, 16, 3, 1, g); R(x, X, 17, 5, 3, g); R(x, X + 1, 20, 3, 1, g); R(x, X + 1, 17, 1, 1, '#ffffff99'); });
    return { front: f, back: outline(c) };
  }
  const fruit = stall('#4caf50', '#357a38', '#7bc67e', CV.icons.apple, [P.red, P.yellow, P.orange, P.leafL, P.red]);
  CV.spr.fruitFront = fruit.front; CV.spr.fruitBack = fruit.back;
  const samsa = stall('#e07a2a', '#b85a14', '#f29a52', CV.icons.samsa, [P.yellowD, P.orange, P.yellowD, P.orange, P.yellowD]);
  CV.spr.samsaFront = samsa.front; CV.spr.samsaBack = samsa.back;
  // жилые дома горожан
  CV.spr.cityHuts = [
    CV.gfx.makeHut({ roof: '#c0392b', roofL: '#e05a4a', roofD: '#8f2a20', sign: CV.icons.book, flower: P.yellow }),
    CV.gfx.makeHut({ roof: '#2fa89a', roofL: '#5ac8ba', roofD: '#1f7f74', sign: CV.icons.phone, wall: '#f6e6c4', flower: P.pink }),
    CV.gfx.makeHut({ roof: '#9b5de5', roofL: '#b98af0', roofD: '#7a3fc4', sign: CV.icons.chart, flower: P.red }),
    CV.gfx.makeHut({ roof: '#d9a23a', roofL: '#efc060', roofD: '#b07a1f', sign: CV.icons.letter, wall: P.stone, wallD: P.stoneD, flower: '#b9a6ff' }),
    CV.gfx.makeHut({ roof: '#4a7fd0', roofL: '#79a6e6', roofD: '#355fa8', sign: CV.icons.coin, flower: P.orange }),
    CV.gfx.makeHut({ roof: '#6a8a3a', roofL: '#8aaa52', roofD: '#4c6a24', sign: CV.icons.bug, logs: true, door: '#6e3e18', flower: P.yellow }),
  ];
  // контейнеры у Docker-склада
  CV.spr.containers = (function () {
    const [c, x] = mk(52, 34);
    const box = (X, Y, col, colD) => {
      R(x, X, Y, 24, 14, col);
      for (let k = 2; k < 24; k += 3) R(x, X + k, Y + 1, 1, 12, colD);
      R(x, X, Y, 24, 1, '#ffffff55'); R(x, X, Y + 13, 24, 1, colD);
    };
    box(1, 19, '#2496ed', '#1b72b8'); box(27, 19, '#e8628f', '#c94473'); box(14, 4, '#f2b632', '#d99a1a');
    return outline(c);
  })();
  // фонарь
  CV.spr.lamp = (function () {
    const [c, x] = mk(10, 34);
    R(x, 4, 8, 2, 25, '#3a3346'); R(x, 2, 31, 6, 2, '#3a3346');
    R(x, 1, 2, 8, 7, '#3a3346'); R(x, 2, 3, 6, 5, P.yellowL); R(x, 2, 3, 2, 2, '#fff'); R(x, 3, 0, 4, 2, '#3a3346');
    return outline(c);
  })();
  // скамейка
  CV.spr.bench = (function () {
    const [c, x] = mk(30, 16);
    R(x, 1, 2, 28, 3, P.wood); R(x, 1, 2, 28, 1, P.woodL); R(x, 1, 7, 28, 3, P.wood); R(x, 1, 7, 28, 1, P.woodL);
    R(x, 3, 10, 2, 5, '#3a3346'); R(x, 25, 10, 2, 5, '#3a3346'); R(x, 3, 5, 2, 2, '#3a3346'); R(x, 25, 5, 2, 2, '#3a3346');
    return outline(c);
  })();
  // лодка у причала
  CV.spr.boat = (function () {
    const [c, x] = mk(40, 28);
    R(x, 19, 1, 2, 17, P.woodD);
    for (let i = 0; i < 12; i++) R(x, 21, 2 + i, Math.max(1, 12 - i), 1, i % 4 === 0 ? '#f0e8d8' : '#ffffff');
    R(x, 4, 17, 32, 3, P.woodL); R(x, 2, 18, 36, 1, P.woodL);
    R(x, 4, 20, 32, 4, P.wood); R(x, 7, 24, 26, 2, P.woodD); R(x, 4, 21, 32, 1, '#d9483b');
    return outline(c);
  })();
  // сцена хакатона на острове
  CV.spr.stage = (function () {
    const [c, x] = mk(96, 70);
    // экран с таймером
    R(x, 18, 4, 60, 34, '#1e2433'); R(x, 20, 6, 56, 30, '#16241c');
    R(x, 26, 12, 16, 2, '#7dff9a'); R(x, 26, 17, 30, 2, '#f7c93c'); R(x, 26, 22, 22, 2, '#93d3f7'); R(x, 26, 27, 34, 2, '#7dff9a');
    R(x, 62, 10, 10, 10, '#e0457b'); R(x, 64, 12, 6, 6, '#ffffff'); R(x, 66, 13, 1, 3, '#1e2433'); R(x, 66, 15, 3, 1, '#1e2433');
    R(x, 24, 38, 4, 10, '#3a3346'); R(x, 68, 38, 4, 10, '#3a3346');
    // помост
    R(x, 2, 46, 92, 18, P.wood);
    for (let X = 2; X < 94; X += 8) R(x, X, 47, 1, 17, P.woodD);
    R(x, 2, 46, 92, 2, P.woodL); R(x, 2, 63, 92, 2, P.woodDD);
    // флажки
    for (let i = 0; i < 11; i++) { const X = 4 + i * 8; R(x, X, 41 + (i % 2), 5, 4, ['#e0457b', P.yellow, '#2496ed', P.leafL][i % 4]); }
    return outline(c);
  })();
  // табло рекордов
  CV.spr.scoreboard = (function () {
    const [c, x] = mk(30, 32);
    R(x, 4, 18, 2, 13, P.woodD); R(x, 24, 18, 2, 13, P.woodD);
    R(x, 1, 1, 28, 19, '#1e2433'); R(x, 2, 2, 26, 17, '#16241c');
    x.drawImage(CV.icons.trophy, 3, 2);
    R(x, 16, 5, 9, 1, P.yellowL); R(x, 16, 9, 7, 1, '#ffffff'); R(x, 16, 13, 8, 1, '#ffffff');
    return outline(c);
  })();
  // пальма и шатёр для острова
  CV.spr.palm = (function () {
    const [c, x] = mk(34, 44);
    for (let i = 0; i < 26; i++) R(x, 15 + Math.round(Math.sin(i / 8) * 2), 16 + i, 4, 1, i % 4 === 0 ? P.woodD : P.wood);
    const leaf = (dx, dy) => { for (let i = 0; i < 12; i++) R(x, 17 + Math.round(dx * i), 15 + Math.round(dy * i + i * i * 0.04), 3, 2, i % 3 ? P.leafL : P.leaf); };
    leaf(1.2, -0.4); leaf(-1.2, -0.4); leaf(1, 0.3); leaf(-1, 0.3); leaf(0.2, -0.9);
    R(x, 15, 16, 4, 3, '#6b3f22');
    return outline(c);
  })();
  // табличка у причала
  CV.spr.sign = (function () {
    const [c, x] = mk(22, 26);
    R(x, 10, 12, 2, 13, P.woodD); R(x, 1, 1, 20, 13, P.wood); R(x, 1, 1, 20, 1, P.woodL); R(x, 1, 13, 20, 1, P.woodDD);
    x.drawImage(CV.icons.branch, 3, -1);
    return outline(c);
  })();

  // редкий урожай: кристальный цветок (стадии как у подсолнуха, но с бирюзовым бутоном)
  CV.spr.cropsRare = CV.spr.crops.map((img, s) => s < 3 ? img : recolor(img, { [P.yellow]: P.pink, [P.yellowD]: P.pinkD, '#7a4a1e': P.tealL, '#5c3414': P.teal, '#a0682c': '#ffffff' }));

  /* ---------- каток: лёд с разметкой и бортики ----------
     r — прямоугольник льда {x, y, w, h}; бортики стоят вплотную снаружи (4px).
     Боковые бортики рисуются на земле, верхний и нижний — объектами, чтобы закрывать ноги стоящих за ними.
     gaps: проходы {n:[x0,x1], s:[x0,x1], w:[y0,y1], e:[y0,y1]} */
  const ICE = ['#d7edf9', '#d0e8f6', '#dcf0fa', '#cfe6f5'], ASPH = ['#636d7b', '#5a6472', '#6b7583', '#5f6977'];
  // бортики катка — бело-синие; забор спортплощадки — зелёный
  const KIT = {
    ice: { ol: '#2a3550', rail: '#2f6fd6', railL: '#5a90ea', panel: '#f2f6fa', panelD: '#c9d6e2', ad: ['#d9483b', '#f2c94c', '#2f6fd6', '#4caf50'] },
    court: { ol: '#1f3a26', rail: '#2e6b3a', railL: '#6fbf7a', panel: '#4f9a5a', panelD: '#3a7a45', ad: ['#f08a3a', '#ffffff', '#f2c94c', '#ffffff'] },
  };
  const cut = (a0, a1, gap) => gap ? [[a0, gap[0]], [gap[1], a1]].filter(([a, b]) => b - a > 2) : [[a0, a1]];
  const boards = {};
  function boardH(L, kit) { // бортик вдоль: перила, панели с рекламой
    const key = L + kit;
    if (boards[key]) return boards[key];
    const K = KIT[kit], [c, x] = mk(L, 9);
    R(x, 0, 0, L, 1, K.ol); R(x, 0, 1, L, 1, K.railL); R(x, 0, 2, L, 1, K.rail); R(x, 0, 3, L, 4, K.panel); R(x, 0, 7, L, 1, K.panelD); R(x, 0, 8, L, 1, K.ol);
    for (let k = 6, i = 0; k + 12 < L; k += 26, i++) { R(x, k, 4, 12, 2, K.ad[i % 4]); R(x, k + 1, 4, 3, 1, '#ffffff88'); }
    for (let k = 0; k < L; k += 26) R(x, k, 3, 1, 5, K.panelD);
    R(x, 0, 0, 1, 9, K.ol); R(x, L - 1, 0, 1, 9, K.ol);
    return (boards[key] = c);
  }
  function plot(x, px, py, col) { x.fillStyle = col; x.fillRect(Math.round(px), Math.round(py), 1, 1); }
  function ellipse(x, cx, cy, rx, ry, col, th) {
    const n = Math.ceil((rx + ry) * 4);
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832; for (let t = 0; t < (th || 1); t++) plot(x, cx + Math.cos(a) * (rx - t), cy + Math.sin(a) * (ry - t), col); }
  }
  CV.rink = {
    // лёд, разметка и боковые бортики прямо на холсте земли
    paint(x, r, style, gaps) {
      gaps = gaps || {};
      const rnd = CV.gfx.rng(r.x * 7 + r.y), court = style === 'court', K = KIT[court ? 'court' : 'ice'];
      for (let py = r.y; py < r.y + r.h; py++) for (let px = r.x; px < r.x + r.w; px++) {
        if (court) { const n = ((px * 73856093) ^ (py * 19349663)) >>> 0; plot(x, px, py, ASPH[n % 7 < 4 ? 0 : 1 + n % 3]); continue; } // асфальт с крапинками
        const n = ((Math.floor(px / 5) * 73856093) ^ (Math.floor(py / 3) * 19349663)) >>> 0;
        plot(x, px, py, ICE[n % 4 === 0 ? 1 + (n >> 3) % 3 : 0]);
      }
      x.save(); x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip();
      for (let i = 0; i < (court ? 0 : r.w * r.h / 900); i++) { // царапины от коньков: плавные дуги
        let px = r.x + rnd() * r.w, py = r.y + rnd() * r.h, a = rnd() * 6.28;
        const len = 8 + rnd() * 26, bend = (rnd() - 0.5) * 0.12;
        for (let k = 0; k < len; k++) { plot(x, px, py, '#eef8fd'); px += Math.cos(a); py += Math.sin(a) * 0.6; a += bend; }
      }
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      if (style === 'hockey') {
        const RED = '#d9483b', BLUE = '#2f6fd6', gl = 16;
        x.fillStyle = RED; x.fillRect(Math.round(cx) - 1, r.y, 2, r.h);
        x.fillStyle = BLUE; for (const k of [-1, 1]) x.fillRect(Math.round(cx + k * r.w * 0.18), r.y, 2, r.h);
        ellipse(x, cx, cy, 15, 15, BLUE); x.fillStyle = BLUE; x.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3);
        for (const gx of [r.x + gl, r.x + r.w - gl]) {
          x.fillStyle = RED; x.fillRect(gx - (gx > cx ? 1 : 0), r.y, 1, r.h);
          const dir = gx > cx ? -1 : 1; // площадь вратаря — полукруг перед воротами
          for (let yy = -9; yy <= 9; yy++) for (let xx = 0; xx <= 9; xx++) if (xx * xx + yy * yy <= 81) plot(x, gx + dir * xx, cy + yy, xx * xx + yy * yy > 64 ? RED : '#9fd0f2');
          for (const fy of [0.28, 0.72]) { const fx = gx + dir * 34; ellipse(x, fx, r.y + r.h * fy, 9, 9, RED); x.fillStyle = RED; x.fillRect(Math.round(fx) - 1, Math.round(r.y + r.h * fy) - 1, 2, 2); }
        }
      } else if (court) { // стритбол: разметка, «краска» под кольцами, трёхочковые дуги
        const L = '#e8ecef', KEY = '#b8553a', ins = 6;
        x.fillStyle = L; x.fillRect(r.x + ins, r.y + ins, r.w - ins * 2, 1); x.fillRect(r.x + ins, r.y + r.h - ins - 1, r.w - ins * 2, 1);
        x.fillRect(r.x + ins, r.y + ins, 1, r.h - ins * 2); x.fillRect(r.x + r.w - ins - 1, r.y + ins, 1, r.h - ins * 2);
        x.fillRect(Math.round(cx), r.y + ins, 1, r.h - ins * 2);
        ellipse(x, cx, cy, 14, 14, L); ellipse(x, cx, cy, 13, 13, '#f08a3a');
        for (const s of [-1, 1]) {
          const ex = s < 0 ? r.x + ins : r.x + r.w - ins, kw = 32, kh = 34;
          x.fillStyle = KEY; x.fillRect(s < 0 ? ex + 1 : ex - kw, Math.round(cy - kh / 2), kw - 1, kh);
          x.fillStyle = L; x.fillRect(s < 0 ? ex : ex - kw, Math.round(cy - kh / 2), kw, 1); x.fillRect(s < 0 ? ex : ex - kw, Math.round(cy + kh / 2), kw, 1);
          x.fillRect(ex - s * kw, Math.round(cy - kh / 2), 1, kh);
          for (let a = -1.5708; a <= 1.5708; a += 0.02) { plot(x, ex - s * (kw + Math.cos(a) * 12), cy + Math.sin(a) * 12, L); } // штрафной полукруг
          for (let a = -1.35; a <= 1.35; a += 0.01) plot(x, ex - s * Math.cos(a) * 56, cy + Math.sin(a) * (r.h / 2 - ins - 4), L); // трёхочковая
        }
      } else { // «Медеу»: дорожка для конькобежцев и снежинка в центре
        ellipse(x, cx, cy, r.w / 2 - 10, r.h / 2 - 10, '#e07070');
        ellipse(x, cx, cy, r.w / 2 - 24, r.h / 2 - 22, '#e07070');
        for (let a = 0; a < 6; a++) {
          const ca = Math.cos(a * 1.0472), sa = Math.sin(a * 1.0472);
          for (let k = 0; k < 16; k++) plot(x, cx + ca * k, cy + sa * k * 0.8, '#8fc4e8');
          for (const s of [-1, 1]) for (let k = 0; k < 5; k++) plot(x, cx + ca * 10 + Math.cos(a * 1.0472 + s * 0.8) * k, cy + (sa * 10 + Math.sin(a * 1.0472 + s * 0.8) * k) * 0.8, '#8fc4e8');
        }
      }
      x.restore();
      // боковые бортики: сверху видны только перила
      for (const [side, bx] of [['w', r.x - 4], ['e', r.x + r.w]]) for (const [a, b] of cut(r.y - 4, r.y + r.h + 4, gaps[side])) {
        R(x, bx, a, 4, b - a, K.panel); R(x, bx, a, 1, b - a, K.ol); R(x, bx + 3, a, 1, b - a, K.ol); R(x, bx + 1, a, 1, b - a, K.rail);
        R(x, bx, a, 4, 1, K.ol); R(x, bx, b - 1, 4, 1, K.ol);
      }
    },
    // холст размером с площадку и бортики: рисуется поверх земли (каток и площадка меняются по сезонам)
    overlay(r, style, gaps) {
      const [c, x] = mk(r.w + 8, r.h + 8), sh = {};
      for (const k in gaps || {}) sh[k] = gaps[k].map(v => v - (k === 'n' || k === 's' ? r.x : r.y) + 4);
      CV.rink.paint(x, { x: 4, y: 4, w: r.w, h: r.h }, style, sh);
      return c;
    },
    // верхний и нижний бортики-объекты и все стенки для столкновений
    pieces(r, gaps, kit) {
      gaps = gaps || {}; kit = kit || 'ice';
      const objs = [], solids = [];
      for (const [a, b] of cut(r.x - 4, r.x + r.w + 4, gaps.n)) {
        objs.push({ img: boardH(Math.round(b - a), kit), x: a, y: r.y - 8, sy: r.y - 1, kind: 'board' });
        solids.push({ x: a, y: r.y - 4, w: b - a, h: 4 });
      }
      for (const [a, b] of cut(r.x - 4, r.x + r.w + 4, gaps.s)) {
        objs.push({ img: boardH(Math.round(b - a), kit), x: a, y: r.y + r.h - 4, sy: r.y + r.h + 3, kind: 'board' });
        solids.push({ x: a, y: r.y + r.h - 3, w: b - a, h: 6 });
      }
      for (const [side, bx] of [['w', r.x - 4], ['e', r.x + r.w]]) for (const [a, b] of cut(r.y - 4, r.y + r.h + 4, gaps[side])) solids.push({ x: bx, y: a, w: 4, h: b - a });
      return { objs, solids };
    },
    inside: (r, px, py) => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h,
  };
  // баскетбольное кольцо на стойке (смотрит вправо; для правого края — зеркальное). Основание стойки — нижний край
  CV.spr.hoop = (function () {
    const [c, x] = mk(24, 44);
    R(x, 2, 12, 3, 30, '#4a5260'); R(x, 2, 12, 1, 30, '#6a7280'); R(x, 0, 40, 7, 3, '#3a3346');   // стойка и опора
    R(x, 4, 12, 6, 2, '#4a5260');                                                          // вылет
    R(x, 9, 2, 4, 18, '#ffffff'); R(x, 9, 2, 4, 1, '#c9d6e2'); R(x, 12, 2, 1, 18, '#c9d6e2'); R(x, 10, 7, 2, 7, '#d9483b');  // щит
    R(x, 13, 13, 9, 1, '#f08a3a'); R(x, 13, 16, 9, 1, '#d06a1a'); R(x, 13, 13, 1, 4, '#f08a3a'); R(x, 21, 13, 1, 4, '#d06a1a'); // кольцо
    for (let k = 0; k < 4; k++) R(x, 14 + k % 2 + k, 17 + k, 6 - k, 1, k % 2 ? '#ffffffaa' : '#ffffff');                   // сетка
    return outline(c);
  })();
  CV.spr.hoopR = CV.gfx.mirror(CV.spr.hoop);
  // хоккейные ворота (стоят у левого края, смотрят вправо; правые — зеркальные).
  // Нижний край спрайта — дальняя от зрителя штанга на льду, линия ворот — правый край
  CV.spr.hgoal = (function () {
    const [c, x] = mk(12, 30), RED = '#d9483b', RD = '#a8352b';
    // силуэт сетки: от перекладины (высота 9) к низкой задней раме
    const inNet = (px, py) => (py >= 1 + Math.max(0, (9 - px)) * 0.6 && py <= 28 && px >= 0 && px <= 10 && (px >= 2 || py >= 6));
    for (let py = 0; py < 30; py++) for (let px = 0; px < 11; px++) if (inNet(px, py)) {
      const roof = py < 19 && py < 10 + (10 - px) * 0.5;
      R(x, px, py, 1, 1, (px + py) % 2 ? (roof ? '#e8f0f6' : '#cfdbe4') : (roof ? '#ffffffcc' : '#9aaebe'));
    }
    R(x, 0, 27, 11, 2, '#f4f4f4'); R(x, 0, 10, 1, 18, '#f4f4f4');                  // рама на льду
    for (let k = 0; k <= 8; k++) R(x, 10 - k, 1 + Math.round(k * 0.6), 1, 1, RED);   // верхняя дуга рамы
    for (let k = 0; k <= 8; k++) R(x, 10 - k, 19 + Math.round(k * 0.6), 1, 1, RD);
    R(x, 10, 1, 2, 28, RED); R(x, 11, 1, 1, 28, RD);                                  // штанги и перекладина
    return outline(c);
  })();
  CV.spr.hgoalR = CV.gfx.mirror(CV.spr.hgoal);
})();
