/* CapEdu Valley — 8-битные звуки на WebAudio, без файлов */
(function () {
  const CV = window.CV;
  let ac = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, t0, dur, type, vol, f2) {
    const a = ctx(); if (!a) return;
    const o = a.createOscillator(), gn = a.createGain();
    o.type = type || 'square';
    const s = a.currentTime + t0;
    o.frequency.setValueAtTime(f, s);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    gn.gain.setValueAtTime(Math.max(0.0002, (vol || 0.05) * CV.volume()), s); // громкость из настроек
    gn.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(gn); gn.connect(a.destination);
    o.start(s); o.stop(s + dur + 0.02);
  }
  const SFX = {
    click: () => tone(660, 0, 0.06, 'square', 0.03),
    select: () => tone(880, 0, 0.05, 'square', 0.025),
    talk: () => { tone(520, 0, 0.04, 'triangle', 0.05); tone(700, 0.05, 0.04, 'triangle', 0.04); },
    ok: () => { tone(523, 0, 0.08); tone(659, 0.08, 0.08); tone(784, 0.16, 0.14); },
    bad: () => { tone(220, 0, 0.12, 'sawtooth', 0.04); tone(165, 0.1, 0.18, 'sawtooth', 0.04); },
    coin: () => { tone(988, 0, 0.06); tone(1319, 0.06, 0.16); },
    plant: () => tone(300, 0, 0.12, 'triangle', 0.08, 180),
    water: () => { for (let i = 0; i < 4; i++) tone(900 + Math.random() * 500, i * 0.05, 0.05, 'sine', 0.03); },
    rock: () => { tone(140, 0, 0.1, 'square', 0.06, 70); tone(90, 0.06, 0.1, 'triangle', 0.06); },
    swap: () => { tone(440, 0, 0.05, 'square', 0.03); tone(587, 0.05, 0.06, 'square', 0.03); },
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.16, 'square', 0.045)),
    sleep: () => [523, 392, 330, 262].forEach((f, i) => tone(f, i * 0.18, 0.25, 'triangle', 0.06)),
    horn: () => { tone(330, 0, 0.32, 'square', 0.035); tone(262, 0.36, 0.5, 'square', 0.035); }, // гудок поезда
    boom: () => tone(200 + Math.random() * 200, 0, 0.3, 'triangle', 0.03, 60),
  };
  // общий контекст для звуков окружения; без create — только если игрок уже что-то нажал
  CV.audioCtx = create => (ac || create ? ctx() : null);
  CV.sfx = function (name) {
    if (!CV.settings || !CV.volume()) return;
    try { SFX[name] && SFX[name](); } catch (e) { /* ignore */ }
  };
})();
