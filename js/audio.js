/* Garden Knights — 소리. 배경 음악과 효과음을 모두 브라우저에서 바로 연주해요 (직접 만든 곡). */
(function () {
  'use strict';
  let ac = null, out, echo, sfxOn = true, musOn = false, song = null, want = null, pos = 0, next = 0, timer = 0, fast = 1;
  function boot(ctx) {
    const c = ctx, comp = c.createDynamicsCompressor(), m = c.createGain(); m.gain.value = 0.85; m.connect(comp); comp.connect(c.destination);
    const d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(), wet = c.createGain(); d.delayTime.value = 0.27; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 2600; wet.gain.value = 0.3;
    wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(m);
    return { m, wet };
  }
  function ctx() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ac = new C(); const b = boot(ac); out = b.m; echo = b.wet; }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  const HZ = (n) => 440 * 2 ** ((n - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (s) => NOTE[s[0]] + (s.includes('#') ? 1 : 0) + 12 * (Number(s[s.length - 1]) + 1);
  function env(t, a, d, v, e) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); if (e) { const s = ac.createGain(); s.gain.value = e; g.connect(s); s.connect(echo); } return g; }
  function osc(type, f, t, d, g, to) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.05); return o; }
  let nz = null;
  function noise(t, d, v, type, f, q) { if (!nz || nz.sampleRate !== ac.sampleRate) { nz = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = nz.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), fl = ac.createBiquadFilter(); s.buffer = nz; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.8; s.connect(fl); fl.connect(env(t, 0.003, d, v)); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05); }
  // 악기
  const I = {
    pluck(n, t, d, v) { const g = env(t, 0.004, Math.max(0.22, d * 1.3), v, 0.5); osc('triangle', HZ(n), t, d * 1.4 + 0.2, g); const h = env(t, 0.002, 0.09, v * 0.45); osc('square', HZ(n + 12), t, 0.1, h); },
    flute(n, t, d, v) { const g = env(t, 0.035, d * 1.15, v, 0.7), o = osc('sine', HZ(n), t, d * 1.2, g), l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.6; lg.gain.value = HZ(n) * 0.007; l.connect(lg); lg.connect(o.frequency); l.start(t + 0.08); l.stop(t + d * 1.2 + 0.05); osc('triangle', HZ(n), t, d * 1.2, env(t, 0.03, d, v * 0.35)); },
    bell(n, t, d, v) { osc('sine', HZ(n), t, 0.6, env(t, 0.002, 0.5, v, 0.8)); osc('sine', HZ(n) * 3.98, t, 0.15, env(t, 0.001, 0.12, v * 0.35)); },
    bass(n, t, d, v) { osc('triangle', HZ(n), t, d + 0.1, env(t, 0.006, d, v)); osc('sine', HZ(n), t, d + 0.1, env(t, 0.006, d, v * 0.6)); },
    kick(t, v) { osc('sine', 130, t, 0.13, env(t, 0.002, 0.13, v), 48); }, hat(t, v) { noise(t, 0.035, v, 'highpass', 7500); }, clap(t, v) { noise(t, 0.09, v, 'bandpass', 1700, 1.1); },
  };
  // 노래: 한 마디 = 8분음표 8개
  const SONGS = {
    town: { bpm: 116, swing: 0.16, lead: 'flute',
      ch: ['C3', 'A2', 'F2', 'G2', 'C3', 'E3', 'F2', 'G2', 'F2', 'G2', 'E3', 'A2', 'D3', 'G2', 'C3', 'C3'], mi: '0100010001011000',
      mel: `G4 . C5 D5 E5 . G5 .|E5 . D5 C5 A4 . C5 .|A4 . C5 F5 E5 . D5 C5|D5 . B4 . G4 . . .|G4 . C5 D5 E5 . C6 .|B5 . G5 . E5 . G5 .|A5 . G5 F5 E5 . D5 .|D5 E5 F5 . G5 . . .|A5 . A5 G5 A5 . C6 .|B5 . A5 . G5 . . .|G5 . G5 F5 G5 . B5 .|A5 . G5 . E5 . . .|F5 . E5 F5 A5 . F5 .|G5 . F5 E5 D5 . B4 .|C5 . E5 . G5 . E5 .|C5 . . . G4 . . .` },
    battle: { bpm: 142, swing: 0, lead: 'pluck', drive: true,
      ch: ['A2', 'G2', 'F2', 'E2', 'A2', 'G2', 'F2', 'G2'], mi: '10000000',
      mel: `A4 C5 E5 C5 A5 . E5 .|G5 . D5 B4 D5 . G5 .|F5 . C5 A4 C5 . F5 .|E5 . B4 G#4 B4 . E5 .|A5 . G5 . E5 . C5 .|B4 . D5 . G5 . D5 .|A5 G5 F5 . C5 . F5 .|G5 . A5 . B5 . . .` },
  };
  for (const s of Object.values(SONGS)) s.seq = s.mel.split('|').flatMap((b) => b.trim().split(/\s+/));
  function playStep(s, i, t, sp) {
    const bar = Math.floor(i / 8) % s.ch.length, k = i % 8, root = midi(s.ch[bar]), minor = s.mi[bar] === '1', tri = [0, minor ? 3 : 4, 7, 12], n = s.seq[i % s.seq.length];
    const tt = t + (k % 2 ? sp * s.swing : 0);
    if (n !== '.') { let len = 1; while (s.seq[(i + len) % s.seq.length] === '.' && len < 6) len++; I[s.lead](midi(n), tt, sp * len * 0.92, s.lead === 'flute' ? 0.17 : 0.13); if (s.drive) I.bell(midi(n) + 12, tt, sp, 0.035); }
    if (k === 0 || k === 4 || (s.drive && k % 2 === 0)) I.bass(root - (root > 47 ? 12 : 0) + (k === 4 ? 7 : 0), tt, sp * (s.drive ? 0.9 : 1.8), 0.22);
    I.pluck(root + 12 + tri[[0, 2, 1, 2, 3, 2, 1, 2][k]], tt, sp, s.drive ? 0.045 : 0.06);
    if (!s.drive && i % 32 === 28) I.bell(root + 36, tt, sp, 0.06);
    I.hat(tt, k % 2 ? 0.03 : 0.018); if (k === 0 || (s.drive && k === 5)) I.kick(tt, 0.3); if (k === 4) I.clap(tt, s.drive ? 0.12 : 0.06);
  }
  function pump() { if (!ac || !musOn || !song) return; while (next < ac.currentTime + 0.35) { const sp = 60 / (song.bpm * fast) / 2; playStep(song, pos++, next, sp); next += sp; } }
  function start() { clearInterval(timer); song = musOn && want ? SONGS[want] : null; if (!song || !ctx()) return; pos = 0; next = ac.currentTime + 0.12; timer = setInterval(pump, 90); }

  const arp = (ns, gap, ins, v, d) => ns.forEach((n, i) => I[ins](n, ac.currentTime + i * gap, d || 0.25, v));
  const FX = {
    click() { const t = ac.currentTime; osc('triangle', 900, t, 0.05, env(t, 0.002, 0.05, 0.25), 1300); },
    join() { arp([72, 76, 79, 84], 0.07, 'bell', 0.16); },
    quest() { arp([67, 72, 76], 0.075, 'pluck', 0.18); arp([79, 84], 0.12, 'bell', 0.14); },
    submit() { arp([76, 83], 0.07, 'bell', 0.18); }, error() { const t = ac.currentTime; osc('square', 210, t, 0.1, env(t, 0.004, 0.1, 0.07)); osc('square', 170, t + 0.11, 0.14, env(t + 0.11, 0.004, 0.14, 0.07)); },
    tick() { const t = ac.currentTime; osc('sine', 1250, t, 0.05, env(t, 0.001, 0.05, 0.14)); }, timeup() { arp([88, 84, 88, 84], 0.12, 'bell', 0.2); },
    cast() { const t = ac.currentTime; osc('sine', 620, t, 0.18, env(t, 0.01, 0.2, 0.24, 0.6), 1800); }, hit(i) { const t = ac.currentTime; osc('square', 260 + (i || 0) * 45, t, 0.09, env(t, 0.002, 0.11, 0.34), 90); noise(t, 0.09, 0.6, 'bandpass', 1400, 0.7); I.bell(76 + (i || 0) * 2, t, 0.2, 0.2); },
    pop() { const t = ac.currentTime; osc('sine', 480, t, 0.08, env(t, 0.002, 0.09, 0.3), 980); }, jump() { const t = ac.currentTime; osc('triangle', 360, t, 0.11, env(t, 0.004, 0.12, 0.3), 760); },
    land() { const t = ac.currentTime; osc('sine', 120, t, 0.2, env(t, 0.002, 0.24, 0.9), 45); noise(t, 0.14, 0.5, 'lowpass', 500); },
    defeat(r) { arp([60, 64, 67, 72, 76, 79].slice(0, 3 + Math.min(3, r || 0)).map((n) => n + 7), 0.055, 'pluck', 0.16); }, buff() { arp([79, 83, 86, 91], 0.05, 'bell', 0.15); },
    up() { arp([72, 76, 79, 84, 88, 91], 0.06, 'bell', 0.17); arp([60, 67, 72], 0.12, 'flute', 0.12, 0.5); }, fail() { arp([67, 66, 65, 64], 0.16, 'flute', 0.14, 0.2); },
    fanfare() { arp([67, 67, 67, 72], 0.13, 'pluck', 0.2, 0.3); setTimeout(() => ac && [72, 76, 79, 84].forEach((n) => I.flute(n, ac.currentTime, 1.3, 0.12)), 520); setTimeout(() => ac && arp([84, 88, 91, 96, 91, 96], 0.09, 'bell', 0.14), 700); },
  };
  window.GK_AUDIO = {
    play(n, a) { if (!sfxOn || !FX[n]) return; try { if (ctx()) FX[n](a); } catch (e) { /* 소리 없이 계속 */ } },
    music(n) { if (want === n) return; want = n; start(); }, hurry(v) { fast = v ? 1.14 : 1; },
    set sfx(v) { sfxOn = v; }, get sfx() { return sfxOn; }, set mus(v) { musOn = v; start(); }, get mus() { return musOn; }, unlock() { ctx(); },
    // 소리 크기 점검용: 노래를 화면 밖에서 미리 연주해 봐요
    async render(name, secs) { const keep = [ac, out, echo, nz], C = new OfflineAudioContext(1, 44100 * secs, 44100); ac = C; nz = null; const b = boot(C); out = b.m; echo = b.wet; if (SONGS[name]) { const s = SONGS[name], sp = 60 / s.bpm / 2; for (let i = 0, t = 0.05; t < secs - 0.5; i++, t += sp) playStep(s, i, t, sp); } else FX[name](4); [ac, out, echo, nz] = keep; return (await C.startRendering()).getChannelData(0); },
  };
})();
