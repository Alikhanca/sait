/* CapEdu Valley — звуки окружения на WebAudio, без файлов:
   дождь и гром в грозу, птицы по утрам, сверчки ночью, гул кафе в городе и капли в шахте. */
(function () {
  const CV = window.CV;
  let master = null, rain = null, cafe = null, noise = null;
  const next = { bird: 0, cricket: 0, clink: 0, drip: 0, thunder: 0 };
  let seenFlash = 0, thunderAt = 0;

  // буфер белого шума на 2 секунды — из него делаются дождь и гул голосов
  function noiseBuf(a) {
    if (noise) return noise;
    noise = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }
  // постоянный шумовой слой: источник → фильтр → громкость → общий выход
  function bed(a, type, freq, q) {
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf(a); src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7;
    g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    return { g, f };
  }
  function setup(a) {
    master = a.createGain(); master.gain.value = 1; master.connect(a.destination);
    rain = bed(a, 'lowpass', 1400);
    cafe = bed(a, 'bandpass', 480, 1.2);
  }
  // плавно меняет громкость слоя
  const fade = (a, layer, v) => layer.g.gain.setTargetAtTime(v, a.currentTime, 0.6);
  function blip(a, f, f2, t0, dur, vol, type) {
    const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t0;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + dur * 0.2); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + dur + 0.02);
  }
  // птица: 2–4 коротких свиста с разной высотой
  function bird(a) {
    const base = 2200 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) blip(a, base * (1 + Math.random() * 0.25), base * (1.3 + Math.random() * 0.4), i * 0.11, 0.08, 0.012);
  }
  // сверчок: пачка частых высоких щелчков
  function cricket(a) {
    const f = 4200 + Math.random() * 500;
    for (let i = 0; i < 3; i++) blip(a, f, 0, i * 0.045, 0.03, 0.005, 'triangle');
  }
  const clink = a => { blip(a, 2600 + Math.random() * 600, 0, 0, 0.12, 0.006); blip(a, 3900, 0, 0.02, 0.08, 0.003); };
  const drip = a => blip(a, 1300 + Math.random() * 500, 500, 0, 0.12, 0.012);
  // гром: треск (высокий шум, коротко) и долгий низкий раскат, который затихает 2–3 секунды
  function thunder(a, vol) {
    const t = a.currentTime + 0.02, dur = 2.2 + Math.random() * 1.2;
    const layer = (type, freq, peak, len, att) => {
      const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuf(a); src.loop = true; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f); f.connect(g); g.connect(master); src.start(t, Math.random()); src.stop(t + len + 0.05);
      return f;
    };
    layer('highpass', 1800, 0.05 * vol, 0.25, 0.01);
    const low = layer('lowpass', 220, 0.45 * vol, dur, 0.12);
    low.frequency.setValueAtTime(320, t); low.frequency.exponentialRampToValueAtTime(90, t + dur);
    // второй перекат чуть позже
    setTimeout(() => { if (master) blip(a, 55, 40, 0, 1.2, 0.08 * vol, 'sine'); }, 350);
  }

  // где сейчас игрок: снаружи, дома, в шахте; и как далеко кафе
  function where() {
    const G = CV.game;
    if (!G || G.mode !== 'game' || !CV.state) return null;
    const A = G.area;
    let cafeD = Infinity;
    if (A && A.id === 'city') {
      const c = A.objects.find(o => o.bld && o.bld.key === 'cafe');
      if (c) cafeD = Math.hypot(G.player.x - (c.x + 48), G.player.y - (c.y + 90));
    }
    return { home: G.home, cave: !!G.cave, out: !G.home && !G.cave, cafeD };
  }

  function tick() {
    const a = CV.audioCtx && CV.audioCtx(false);
    if (!a) return;
    if (!master) setup(a);
    const on = CV.settings && CV.settings.sound && !document.hidden, w = on && where();
    master.gain.setTargetAtTime(w ? CV.volume() : 0, a.currentTime, 0.3);
    if (!w) return;
    const s = CV.state, m = s.minutes / 60, wet = CV.life.rain(), winter = CV.season().id === 'winter', now = a.currentTime;
    // дождь: снаружи громко, дома глуше, в шахте не слышно
    fade(a, rain, wet ? (w.out ? 0.05 : w.home ? 0.015 : 0) : 0);
    rain.f.frequency.setTargetAtTime(w.out ? 1400 : 600, now, 0.5);
    // кафе: гул голосов в часы работы, чем ближе — тем громче
    const cafeOpen = m >= 8 && m < 21;
    const cv = cafeOpen && w.cafeD < 160 ? 0.035 * (1 - w.cafeD / 160) : 0;
    fade(a, cafe, cv);
    if (cv > 0.008 && now > next.clink) { clink(a); next.clink = now + 2 + Math.random() * 5; }
    // птицы утром и днём, сверчки ночью — только снаружи и без дождя
    if (w.out && !wet) {
      if (m >= 5.5 && m < 11 && !winter && now > next.bird) { bird(a); next.bird = now + 1.5 + Math.random() * (m < 8 ? 3 : 6); }
      if ((m >= 20 || m < 4.5) && !winter && now > next.cricket) { cricket(a); next.cricket = now + 0.35 + Math.random() * 1.1; }
    }
    // гроза: гром через 0.5–2.5 с после каждой вспышки; дома вспышек не видно, но гром слышно (тише)
    if (CV.life.storm && CV.life.storm() && !w.cave) {
      const L = CV.life.lightning;
      if (w.out && L.n !== seenFlash) { seenFlash = L.n; thunderAt = now + 0.5 + Math.random() * 2; }
      if (w.home && now > next.thunder) { next.thunder = now + 8 + Math.random() * 10; thunderAt = now + 0.1; }
      if (thunderAt && now >= thunderAt) { thunderAt = 0; thunder(a, w.home ? 0.35 : 1); }
    }
    if (w.cave && now > next.drip) { drip(a); next.drip = now + 2.5 + Math.random() * 5; }
  }
  setInterval(() => { try { tick(); } catch (e) { /* звук не должен ломать игру */ } }, 200);
  CV.ambient = { tick, levels: () => master ? { master: master.gain.value, rain: rain.g.gain.value, cafe: cafe.g.gain.value } : null };
})();
