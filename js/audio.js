/* 깊은 숲 — 소리 (효과음과 배경 음악을 브라우저에서 바로 만들어요) */
(function () {
  'use strict';
  let ac = null, master = null, sfxOn = true, musicOn = false, musicTimer = 0, nextNote = 0, step = 0;

  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, t0, dur, type, vol, slideTo) {
    const a = ctx(); if (!a) return;
    const o = a.createOscillator(), gn = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(t0, dur, vol, freq, q) {
    const a = ctx(); if (!a) return;
    const len = Math.max(1, Math.floor(a.sampleRate * dur)), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), gn = a.createGain();
    s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1200; f.Q.value = q || 1;
    gn.gain.value = vol || 0.2; s.connect(f); f.connect(gn); gn.connect(master); s.start(t0);
  }
  const now = () => (ctx() ? ac.currentTime : 0);
  const N = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const SFX = {
    click() { tone(880, now(), 0.05, 'square', 0.05); },
    key() { tone(1400 + Math.random() * 300, now(), 0.025, 'triangle', 0.025); },
    submit() { const t = now(); tone(520, t, 0.08, 'square', 0.07); tone(780, t + 0.06, 0.1, 'square', 0.07); },
    miss() { const t = now(); tone(220, t, 0.12, 'square', 0.07, 160); tone(180, t + 0.1, 0.16, 'square', 0.06, 120); },
    tick() { tone(1000, now(), 0.04, 'square', 0.04); },
    step() { noise(now(), 0.06, 0.12, 900 + Math.random() * 400, 0.8); },
    pass() { tone(1320, now(), 0.06, 'triangle', 0.05); },
    slash() { const t = now(); noise(t, 0.12, 0.25, 3000, 0.7); tone(900, t, 0.08, 'sawtooth', 0.03, 300); },
    hit() { const t = now(); tone(140, t, 0.12, 'square', 0.12, 70); noise(t, 0.08, 0.2, 600, 1); },
    defeat(level) {
      const t = now(), base = [60, 62, 64, 67, 69, 72][level] || 60;
      const seq = [0, 4, 7, 12, 16, 19].slice(0, 3 + Math.min(3, level));
      seq.forEach((s, i) => tone(N(base + s), t + i * 0.07, 0.18, 'square', 0.07));
      if (level >= 5) { [0, 7, 12, 19, 24].forEach((s, i) => tone(N(72 + s), t + 0.45 + i * 0.06, 0.3, 'triangle', 0.08)); }
    },
    timeout() { const t = now(); tone(330, t, 0.2, 'triangle', 0.08, 196); tone(196, t + 0.18, 0.35, 'triangle', 0.08, 147); },
    ready() { tone(660, now(), 0.08, 'square', 0.05); },
    complete() { const t = now(); [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(N(67 + s), t + i * 0.09, 0.2, 'square', 0.06)); },
    unlock() { const t = now(); [0, 5, 9, 12].forEach((s, i) => tone(N(72 + s), t + i * 0.08, 0.25, 'triangle', 0.08)); },
    hint() { const t = now(); tone(1046, t, 0.1, 'triangle', 0.06); tone(1568, t + 0.08, 0.16, 'triangle', 0.05); },
  };

  // 오르골 같은 겨울 노래 (D 도리안)
  const MEL = [74, 0, 77, 0, 81, 79, 77, 0, 76, 0, 74, 72, 74, 0, 0, 0, 69, 0, 72, 0, 74, 76, 77, 0, 76, 74, 72, 0, 74, 0, 0, 0];
  const BASS = [50, 50, 53, 53, 48, 48, 50, 50];
  function schedule() {
    const a = ctx(); if (!a || !musicOn) return;
    const spb = 60 / 84 / 2;
    while (nextNote < a.currentTime + 0.25) {
      const m = MEL[step % MEL.length];
      if (m) tone(N(m), nextNote, spb * 1.8, 'triangle', 0.035);
      if (step % 4 === 0) tone(N(BASS[(step / 4) % BASS.length]), nextNote, spb * 3.6, 'sine', 0.05);
      if (step % 8 === 4) tone(N(MEL[(step + 8) % MEL.length] || 81) + 0, nextNote, spb, 'sine', 0.012);
      nextNote += spb; step++;
    }
  }

  window.PCL_AUDIO = {
    play(name, arg) { if (!sfxOn) return; try { SFX[name] && SFX[name](arg); } catch (e) { /* 소리 없이 계속 */ } },
    setSfx(v) { sfxOn = !!v; },
    setMusic(v) {
      musicOn = !!v;
      clearInterval(musicTimer);
      if (musicOn) { const a = ctx(); if (!a) return; nextNote = a.currentTime + 0.1; musicTimer = setInterval(schedule, 100); }
    },
    unlock() { ctx(); },
    get musicOn() { return musicOn; },
  };
})();
