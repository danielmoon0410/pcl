/* Garden Knights — 픽셀 그림. 기사, 괴물, 정원을 모두 코드로 그려요. */
(function () {
  'use strict';
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const darkMemo = new Map();
  const dark = (c) => { if (!darkMemo.has(c)) { const [r, g, b] = hex(c); darkMemo.set(c, toHex([r * 0.36 + 6, g * 0.32 + 4, b * 0.38 + 18])); } return darkMemo.get(c); };
  function hash(n, s) { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(s | 0, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return ((x >>> 0) % 100000) / 100000; }

  class P {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    px(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; return this; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
    // 빛을 받는 둥근 덩어리. ramp는 어두운 색 → 밝은 색
    ball(cx, cy, rx, ry, ramp) {
      if (typeof ramp === 'string') ramp = [ramp];
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const l = -0.42 * nx - 0.62 * ny + 0.62 * Math.sqrt(1 - r2);
        this.px(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(((l + 0.42) / 1.36) * ramp.length)))]);
      }
      return this;
    }
    // 다각형 (세로 방향으로 ramp를 입혀요)
    poly(pts, ramp) {
      if (typeof ramp === 'string') ramp = [ramp];
      const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let y = Math.floor(y0); y <= y1; y++) {
        const xs = [];
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], yy = y + 0.5; if ((a[1] <= yy) !== (b[1] <= yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
        xs.sort((a, b) => a - b);
        const c = ramp[Math.min(ramp.length - 1, Math.max(0, Math.floor((1 - (y - y0) / (y1 - y0 + 1)) * ramp.length)))];
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.px(x, y, c);
      }
      return this;
    }
    line(x0, y0, x1, y1, c, t) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), t || 1, t || 1, c); return this; }
    // 글자 그림: rows의 글자를 pal 색으로
    map(ox, oy, rows, pal) { rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) this.px(ox + x, oy + y, pal[ch]); })); return this; }
    outline() {
      const add = [];
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        const n = this.get(x, y + 1) || this.get(x + 1, y) || this.get(x - 1, y) || this.get(x, y - 1);
        if (n) add.push([x, y, dark(n)]);
      }
      for (const [x, y, c] of add) this.px(x, y, c);
      return this;
    }
    // 한 부분을 따로 그리고 테두리를 두른 뒤 겹쳐요
    part(fn, noLine) { const q = new P(this.w, this.h); fn(q); if (!noLine) q.outline(); q.d.forEach((c, i) => { if (c) this.d[i] = c; }); return this; }
    canvas() {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      const g = cv.getContext('2d'), im = g.createImageData(this.w, this.h);
      this.d.forEach((c, i) => { if (!c) return; const [r, gg, b] = hex(c); im.data.set([r, gg, b, 255], i * 4); });
      g.putImageData(im, 0, 0);
      return cv;
    }
  }

  // ───────── 기사 ─────────
  const TEAM = {
    A: { name: '백기사팀', arm: ['#8798c4', '#b4c3e2', '#dbe6f7', '#f3f8ff', '#ffffff'], trim: ['#b8862b', '#f2c14e', '#ffe99a'], cape: ['#2748a0', '#3a6fd6', '#6ba4f5'], hair: ['#6b3f24', '#9a6236', '#c48a4e'], cross: '#3a6fd6', wing: ['#9fb4dc', '#dfe9fb', '#ffffff'], glow: '#bfe2ff' },
    B: { name: '황금기사팀', arm: ['#a8580f', '#dd8c1a', '#f8b92c', '#ffdd62', '#fff6b8'], trim: ['#9c2330', '#d83a48', '#ff8086'], cape: ['#8c1b2f', '#cc2f43', '#f0606c'], hair: ['#3a2a3e', '#5b4560', '#84688a'], cross: '#cc2f43', wing: ['#d98a1c', '#ffd24f', '#fff0a8'], glow: '#ffe08a' },
  };
  const SKIN = ['#e09a78', '#f6c4a0', '#ffe0c4', '#ffeedb'];
  const GOLD = ['#a86a14', '#e0a02a', '#ffd451', '#fff3b0'];

  // pose: 'idle0' 'idle1' 'blink' 'walk0' 'walk1' 'jump' 'cast0' 'cast1' 'happy' 'hurt'
  function knight(team, pose) {
    const K = TEAM[team], p = new P(52, 54), cast = pose.startsWith('cast'), up = pose === 'jump' || pose === 'happy';
    const b = pose === 'idle1' || pose === 'walk1' ? 1 : pose === 'cast1' ? -1 : 0; // 숨쉬기
    const X = 3, Y = 5 + b, G = 5;
    // 망토
    p.part((q) => {
      if (up) q.poly([[X + 14, Y + 28], [X - 2, Y + 24], [X, Y + 34], [X + 5, Y + 40], [X + 16, Y + 39]], K.cape);
      else q.poly([[X + 14, Y + 27], [X + 3, Y + 33], [X - 2 - (b ? 1 : 0), G + 42], [X + 4, G + 41], [X + 9, G + 45], [X + 14, G + 42], [X + 20, G + 41], [X + 22, Y + 28]], K.cape);
    });
    // 투구 장식 깃털
    p.part((q) => { q.ball(X + 13, Y + 3, 5, 3, K.cape); q.ball(X + 8, Y + 5.5, 4, 2.6, K.cape); q.ball(X + 5, Y + 9, 2.4, 2.4, K.cape); });
    // 다리
    const F = { walk0: [[15, 43], [26, 43]], walk1: [[19, 43], [23, 42]], jump: [[14, 41], [26, 39]], happy: [[15, 42], [26, 42]], hurt: [[14, 43], [27, 43]] }[pose] || [[16.5, 43], [25, 43]];
    for (const [fx, fy] of F) p.part((q) => { q.rect(X + fx - 2, G + fy - 5, 4, 4, K.arm[1]); q.ball(X + fx + 0.6, G + fy - 0.4, 3.8, 2.7, K.arm); });
    // 몸
    p.part((q) => { q.ball(X + 21, Y + 33, 7.6, 6.8, K.arm); });
    p.part((q) => { q.rect(X + 14, Y + 37, 14, 2, K.trim[1]); q.rect(X + 14, Y + 37, 14, 1, K.trim[2]); }, true);
    p.part((q) => { q.rect(X + 22, Y + 29, 2, 7, K.cross); q.rect(X + 20, Y + 31, 6, 2, K.cross); }, true);
    // 십자가 지팡이 (앞손)
    const sx = X + (cast ? 38 : up ? 37 : 36), sy = Y + (cast ? 8 : up ? 6 : 14);
    p.part((q) => {
      q.rect(sx, sy, 2, (cast || up ? 32 : 31) - (cast || up ? 0 : 0), GOLD[1]); q.rect(sx, sy, 1, 31, GOLD[2]);
      q.rect(sx - 1, sy, 4, 12, GOLD[2]); q.rect(sx - 5, sy + 3, 12, 4, GOLD[2]);
      q.rect(sx - 1, sy, 1, 12, GOLD[3]); q.rect(sx - 5, sy + 3, 12, 1, GOLD[3]); q.rect(sx + 2, sy + 7, 1, 5, GOLD[1]); q.rect(sx - 5, sy + 6, 4, 1, GOLD[1]); q.rect(sx + 3, sy + 6, 4, 1, GOLD[1]);
      q.rect(sx, sy + 4, 2, 2, '#ffffff');
    });
    const hy = cast || up ? Y + 27 : Y + 34;
    p.part((q) => { q.line(X + 27, Y + 31, sx - 2, hy, K.arm[2], 3); q.ball(sx + 0.5, hy + 1.5, 2.9, 2.7, K.arm); });
    // 머리
    p.part((q) => q.ball(X + 21, Y + 16, 13, 12, K.arm));
    p.part((q) => { q.ball(X + 24.5, Y + 19.5, 9.4, 7.6, SKIN); }, true);
    // 얼굴 테두리 (투구 안쪽 그림자)
    for (let a = 0; a < 200; a++) { const t = (a / 200) * Math.PI * 2, x = X + 24.5 + Math.cos(t) * 9.9, y = Y + 19.5 + Math.sin(t) * 8.1; p.px(x, y, x < X + 33 ? K.arm[0] : K.arm[1]); }
    // 앞머리
    p.part((q) => q.poly([[X + 16, Y + 13], [X + 33, Y + 13], [X + 32, Y + 16.5], [X + 30, Y + 15], [X + 28.5, Y + 18], [X + 26, Y + 15], [X + 23, Y + 18.5], [X + 20.5, Y + 15.5], [X + 17, Y + 20], [X + 15.5, Y + 17]], K.hair), true);
    // 눈·볼·입
    const ink = '#43263a';
    if (pose === 'blink' || pose === 'happy') { for (const ex of [21, 28]) { if (pose === 'happy') { p.px(X + ex, Y + 21, ink); p.px(X + ex + 1, Y + 20, ink); p.px(X + ex + 2, Y + 21, ink); } else p.rect(X + ex, Y + 21, 3, 1, ink); } }
    else if (pose === 'hurt') { for (const ex of [21, 28]) { p.px(X + ex, Y + 19, ink).px(X + ex + 2, Y + 19, ink).px(X + ex + 1, Y + 20, ink).px(X + ex, Y + 21, ink).px(X + ex + 2, Y + 21, ink); } }
    else for (const ex of [20, 28]) { p.rect(X + ex, Y + 18, 4, 5, ink); p.px(X + ex, Y + 18, SKIN[2]); p.px(X + ex + 3, Y + 18, SKIN[2]); p.rect(X + ex + 1, Y + 18, 1, 2, '#ffffff'); p.px(X + ex, Y + 19, '#ffffff'); p.rect(X + ex + 1, Y + 22, 2, 1, team === 'A' ? '#5a7fd0' : '#b0703a'); p.px(X + ex + 2, Y + 21, team === 'A' ? '#4a5f9a' : '#7d4a35'); }
    p.rect(X + 17, Y + 23, 3, 1, '#ff9a96'); p.rect(X + 31, Y + 23, 2, 1, '#ff9a96');
    if (pose === 'happy' || cast) { p.rect(X + 25, Y + 23, 3, 2, '#b5414a'); p.px(X + 26, Y + 24, '#ff8f8f'); } else if (pose === 'hurt') p.rect(X + 25, Y + 24, 3, 1, '#b5414a'); else p.rect(X + 25, Y + 24, 2, 1, '#b5544e');
    // 투구 테와 이마 보석
    p.part((q) => { q.rect(X + 24, Y + 6, 3, 6, K.trim[1]); q.rect(X + 22, Y + 8, 7, 2, K.trim[1]); q.rect(X + 24, Y + 6, 1, 6, K.trim[2]); q.rect(X + 22, Y + 8, 7, 1, K.trim[2]); });
    // 귀 옆 날개
    p.part((q) => { q.ball(X + 10, Y + 12, 6, 2, K.wing); q.ball(X + 9, Y + 15.5, 5.4, 2, K.wing); q.ball(X + 10.5, Y + 18.6, 4, 1.8, K.wing); q.ball(X + 14.5, Y + 15.5, 2.4, 2.8, K.trim); });
    // 어깨와 뒷손 + 성경
    p.part((q) => q.ball(X + 14.5, Y + 30.5, 4.4, 3.8, K.arm));
    if (cast) {
      p.part((q) => { // 펼친 성경
        q.poly([[X + 4, Y + 33], [X + 12, Y + 35], [X + 20, Y + 33], [X + 20, Y + 41], [X + 12, Y + 43], [X + 4, Y + 41]], ['#5a1f2c']);
        q.poly([[X + 5, Y + 31], [X + 12, Y + 33], [X + 12, Y + 41], [X + 5, Y + 39]], ['#e9dfc2', '#fffbe9', '#ffffff']);
        q.poly([[X + 12, Y + 33], [X + 19, Y + 31], [X + 19, Y + 39], [X + 12, Y + 41]], ['#d9ccaa', '#fff6dc', '#ffffff']);
        for (let i = 0; i < 3; i++) { q.rect(X + 6, Y + 34 + i * 2, 4, 1, '#c5b48e'); q.rect(X + 14, Y + 34 + i * 2, 4, 1, '#c5b48e'); }
      });
      p.part((q) => q.ball(X + 12, Y + 42, 2.8, 2.4, K.arm));
    } else {
      const by = up ? Y + 27 : Y + 31;
      p.part((q) => { q.rect(X + 6, by, 10, 11, '#8a2f3f'); q.rect(X + 6, by, 10, 1, '#b64c5c'); q.rect(X + 6, by, 1, 11, '#5f1d2b'); q.rect(X + 7, by + 10, 9, 1, '#fff3d2'); q.rect(X + 11, by + 2, 1, 7, '#ffd451'); q.rect(X + 9, by + 4, 5, 1, '#ffd451'); });
      p.part((q) => q.ball(X + 15.5, by + 7, 2.8, 2.6, K.arm));
    }
    return p;
  }

  // ───────── 괴물 (왼쪽을 봐요) ─────────
  const eye = (p, x, y, w, h, look) => { p.rect(x, y, w, h, '#ffffff'); p.rect(x + (look || 0), y + 1, Math.max(2, w - 2), h - 1, '#33203a'); p.px(x + (look || 0), y + 1, '#ffffff'); };
  const MON = {
    weed(f) { // 작은 잡초
      const p = new P(24, 26), g = ['#4c5a2e', '#6f8438', '#98ad4a', '#c4d06c'];
      p.part((q) => { q.poly([[11, 13], [3, 3 + f], [8, 4], [12, 11]], g); q.poly([[12, 13], [21, 2 + f], [16, 4], [11, 11]], g); q.poly([[10, 13], [12, 0 + f], [14, 13]], g); });
      p.part((q) => q.ball(12, 18 + f * 0.5, 8.5, 6.6 - f * 0.5, ['#6d5236', '#937047', '#b98f5e', '#d9b480']));
      p.rect(7, 17 + f, 2, 3, '#33203a'); p.rect(13, 17 + f, 2, 3, '#33203a'); p.px(6, 16 + f, '#33203a'); p.px(15, 16 + f, '#33203a'); p.rect(10, 21, 2, 1, '#33203a');
      return p;
    },
    c(f) { // 근심 물방울
      const p = new P(40, 46), b = ['#2f6fc4', '#4b97e6', '#79bdf8', '#aadcff', '#e4f6ff'];
      p.part((q) => { q.poly([[20, 4 - f], [30, 24], [10, 24]], b.slice(1, 4)); q.ball(20, 29 + f, 15, 13 - f, b); });
      p.ball(13, 23 + f, 3, 3.6, '#ffffff'); p.rect(20, 7, 1, 5, '#e4f6ff');
      eye(p, 11, 28 + f, 5, 6, 0); eye(p, 21, 28 + f, 5, 6, 0);
      p.line(10, 26 + f, 14, 24 + f, '#1f3f7a'); p.line(23, 24 + f, 27, 26 + f, '#1f3f7a');
      p.px(16, 37 + f, '#1f3f7a').px(17, 36 + f, '#1f3f7a').px(18, 36 + f, '#1f3f7a').px(19, 37 + f, '#1f3f7a').px(20, 36 + f, '#1f3f7a');
      p.rect(8, 35 + f, 2, 1, '#ff9ab0'); p.rect(27, 35 + f, 2, 1, '#ff9ab0');
      p.part((q) => q.ball(33, 12 + f * 2, 2, 3, b));
      return p;
    },
    x(f) { // 게으름 늘보
      const p = new P(54, 46), b = ['#6b4a34', '#8f6848', '#b38a62', '#d3ae84'], m = ['#d8b98c', '#f0dab2', '#fff3d8'];
      p.part((q) => q.ball(33, 32, 17, 11 + f * 0.6, b));
      p.part((q) => { q.ball(14, 41, 6, 3, b); q.ball(40, 41, 6, 3, b); });
      for (const x of [9, 12, 15]) p.rect(x, 42, 1, 2, '#fff3d8');
      p.part((q) => q.ball(20, 25 + f, 13.5, 11.5, b));
      p.part((q) => q.ball(17, 27 + f, 10, 7.6, m), true);
      p.ball(11.5, 27 + f, 3.4, 2.2, '#7a553c'); p.ball(22.5, 27 + f, 3.4, 2.2, '#7a553c');
      p.rect(9, 27 + f, 4, 1, '#2d1a20'); p.rect(21, 27 + f, 4, 1, '#2d1a20');
      p.part((q) => q.ball(16.5, 30 + f, 2.4, 1.6, '#4a2e2a'), true); p.rect(15, 33 + f, 4, 1, '#8a4a3c'); p.px(19, 34 + f, '#a8dcff'); p.px(19, 35 + f, '#a8dcff');
      p.part((q) => { q.poly([[20, 14 + f], [28, 6 + f], [31, 11 + f], [24, 15 + f]], ['#3f8a3a', '#6fc24e', '#a4e26c']); });
      p.map(f ? 38 : 36, f ? 4 : 7, ['zzzz', '..z.', '.z..', 'zzzz'], { z: '#5a7bd8' }); p.map(43, f ? 0 : 2, ['zzz', '.z.', 'zzz'], { z: '#8ca6ee' });
      return p;
    },
    s(f) { // 시기 가시덩굴
      const p = new P(60, 58), g = ['#24603c', '#358a4a', '#58b558', '#93dc74'], v = ['#5b2f7c', '#8248a6', '#ad72cf', '#dba9ef'];
      p.part((q) => { q.line(16, 46, 4, 36 - f * 2, g[2], 4); q.line(4, 36 - f * 2, 9, 24 - f * 2, g[2], 4); q.line(42, 46, 55, 34 + f * 2, g[1], 4); q.line(55, 34 + f * 2, 50, 21 + f * 2, g[1], 4); });
      for (const [x, y] of [[2, 38], [9, 30], [1, 29], [57, 38], [52, 28], [58, 27]]) p.part((q) => q.poly([[x, y], [x + 2, y - 3], [x + 4, y]], ['#e9d7a0', '#fff6d8']));
      p.part((q) => { for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.2, x = 30 + Math.cos(a) * 19, y = 36 + Math.sin(a) * 16; q.poly([[30 + Math.cos(a - 0.22) * 14, 36 + Math.sin(a - 0.22) * 12], [x + Math.cos(a) * 6, y + Math.sin(a) * 6], [30 + Math.cos(a + 0.22) * 14, 36 + Math.sin(a + 0.22) * 12]], ['#caa95c', '#fff2c0']); } });
      p.part((q) => q.ball(30, 36, 18.5, 16.5, v));
      p.part((q) => { q.ball(21, 21, 6, 3.4, g); q.ball(33, 19, 7, 3.6, g); q.ball(42, 23, 5, 3, g); });
      p.rect(17, 31, 9, 8, '#d8ff9a'); p.rect(31, 31, 9, 8, '#d8ff9a'); p.rect(17, 34, 4, 5, '#33203a'); p.rect(31, 34, 4, 5, '#33203a'); p.px(18, 35, '#ffffff'); p.px(32, 35, '#ffffff');
      p.line(16, 29, 25, 32, '#3a1c50', 2); p.line(32, 32, 41, 29, '#3a1c50', 2);
      p.map(21, 43, ['k.......k', '.kkwkwkk.', '..kkkkk..'], { k: '#3a1c50', w: '#ffffff' });
      return p;
    },
    r(f) { // 분노 고추
      const p = new P(56, 68), r = ['#971a22', '#cf2b2b', '#f2503f', '#ff8a68', '#ffc9ae'], g = ['#2d6b32', '#4b9a3e', '#83cc56'];
      const fl = f ? 2 : 0;
      p.part((q) => { q.poly([[28, 0 + fl], [38, 14], [34, 22], [20, 22], [17, 12 + fl], [22, 14]], ['#ff6a1f', '#ff9a2e', '#ffc63f']); });
      p.poly([[28, 8 + fl], [32, 17], [28, 22], [23, 17]], ['#ffe978', '#fff8cf']);
      p.part((q) => { q.line(12, 38, 4, 30 + f * 3, r[1], 4); q.ball(5, 29 + f * 3, 4, 4, r); q.line(42, 38, 50, 32 - f * 3, r[1], 4); q.ball(51, 31 - f * 3, 4, 4, r); });
      p.part((q) => { q.ball(21, 63, 5, 3, g); q.ball(35, 63, 5, 3, g); });
      p.part((q) => { q.ball(28, 38, 16.5, 17, r); q.ball(29, 52, 11, 11, r); });
      p.part((q) => { q.poly([[14, 25], [20, 20], [28, 18], [37, 20], [43, 25], [37, 27], [33, 24], [28, 28], [23, 24], [19, 28]], g); });
      p.ball(17, 34, 2, 4, '#ffd9c6');
      eye(p, 15, 36, 8, 8, 0); eye(p, 29, 36, 8, 8, 0);
      p.line(13, 32, 23, 37, '#5a0d18', 3); p.line(29, 37, 39, 32, '#5a0d18', 3);
      p.map(19, 47, ['kkkkkkkkkkkkkk', 'kwwkwwkwwkwwkk', 'kkkkkkkkkkkkkk', 'kwwkwwkwwkwwkk', '.kkkkkkkkkkkk.'], { k: '#5a0d18', w: '#ffffff' });
      return p;
    },
    d(f) { // 탐욕 꽃
      const p = new P(78, 82), pk = ['#a3246c', '#d8428c', '#f679b0', '#ffb5d2', '#ffe3ee'], g = ['#23623b', '#3a9148', '#6bc458', '#aee57c'], Y = f;
      p.part((q) => { q.line(40, 76, 38, 48, g[2], 6); q.line(40, 76, 38, 48, g[3], 2); });
      p.part((q) => { q.poly([[38, 68], [18, 58 + f], [8, 62 + f], [16, 72], [34, 74]], g); q.poly([[42, 68], [60, 56 - f], [71, 60 - f], [62, 71], [46, 74]], g); });
      p.part((q) => { q.ball(14, 60 + f, 4.5, 4.5, GOLD); q.ball(66, 58 - f, 4.5, 4.5, GOLD); });
      p.part((q) => { q.ball(40, 78, 22, 4, GOLD); for (let i = 0; i < 7; i++) q.ball(23 + i * 6, 76 - (i % 2) * 3, 4, 3, GOLD); });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; p.part((q) => q.ball(39 + Math.cos(a) * 22, 30 + Y + Math.sin(a) * 19, 10.5, 9.5, pk)); }
      p.part((q) => q.ball(39, 30 + Y, 21, 18, ['#7a1d6b', '#a4308c', '#cb55ad', '#ec90cf']));
      eye(p, 23, 17 + Y, 10, 9, 0); eye(p, 39, 17 + Y, 10, 9, 0); p.px(25, 20 + Y, '#ffd451').px(41, 20 + Y, '#ffd451');
      p.line(21, 13 + Y, 32, 17 + Y, '#48103f', 2); p.line(40, 17 + Y, 51, 13 + Y, '#48103f', 2);
      p.part((q) => q.ball(37, 36 + Y, 15, 8.5, ['#4a0f2c', '#6b1736']));
      for (let i = 0; i < 6; i++) { p.poly([[25 + i * 4, 30 + Y], [29 + i * 4, 30 + Y], [27 + i * 4, 35 + Y]], '#ffffff'); if (i < 5) p.poly([[27 + i * 4, 44 + Y], [31 + i * 4, 44 + Y], [29 + i * 4, 39 + Y]], '#ffffff'); }
      p.ball(39, 41 + Y, 6, 2.6, ['#e85a7a', '#ff8fa3']);
      return p;
    },
    l(f) { // 교만의 용
      const p = new P(104, 96), b = ['#4a2a8c', '#6a42bd', '#8f67e0', '#b795f7', '#e3d2ff'], be = ['#e0a85a', '#ffd793', '#fff0c8'], w = ['#a02a5c', '#d64a80', '#f984a8'], Y = f, fl = f * 4;
      p.part((q) => { q.poly([[60, 46], [66, 8 + fl], [78, 20 + fl], [88, 14 + fl], [90, 28 + fl], [101, 30 + fl], [92, 44], [74, 58]], w); q.line(60, 46, 66, 9 + fl, b[1], 2); q.line(62, 46, 88, 16 + fl, b[1], 2); q.line(64, 48, 99, 31 + fl, b[1], 2); });
      p.part((q) => { q.ball(78, 78, 13, 8, b); q.ball(90, 72, 8, 6, b); q.ball(96, 64, 5, 5, b); }); p.part((q) => q.poly([[92, 62], [97, 50], [102, 62]], w));
      p.part((q) => { q.ball(40, 88, 9, 5.4, b); q.ball(68, 88, 9, 5.4, b); }); for (const x of [33, 37, 41, 61, 65, 69]) p.rect(x, 90, 2, 3, '#fff6e0');
      p.part((q) => q.ball(54, 68, 23, 22, b)); p.part((q) => q.ball(48, 71, 14.5, 16, be), true); for (let i = 0; i < 4; i++) p.rect(37, 63 + i * 6, 22, 1, '#e0a85a');
      p.part((q) => { q.line(33, 62, 22, 58 + Y * 2, b[2], 6); q.ball(21, 59 + Y * 2, 4.4, 4.2, b); });
      p.part((q) => { q.ball(41, 34 + Y, 23, 19, b); q.ball(23, 38 + Y, 14, 11, b); });
      p.part((q) => { q.poly([[54, 20 + Y], [66, 6 + Y], [62, 24 + Y]], be); q.poly([[34, 16 + Y], [36, 14 + Y], [40, 16 + Y]], be); });
      for (const [x, y] of [[62, 32], [64, 42], [62, 52]]) p.part((q) => q.poly([[x, y + Y - 5], [x + 9, y + Y], [x, y + Y + 5]], w));
      p.rect(12, 35 + Y, 3, 3, '#33184f'); p.rect(20, 33 + Y, 3, 3, '#33184f');
      // 거만한 눈
      p.rect(28, 25 + Y, 9, 8, '#ffffff'); p.rect(44, 25 + Y, 9, 8, '#ffffff'); p.rect(28, 29 + Y, 5, 4, '#33184f'); p.rect(44, 29 + Y, 5, 4, '#33184f'); p.px(29, 30 + Y, '#fff').px(45, 30 + Y, '#ffffff'); p.d.forEach((c, i) => { if (c === '#fff') p.d[i] = '#ffffff'; });
      p.rect(27, 24 + Y, 11, 4, b[1]); p.rect(43, 24 + Y, 11, 4, b[1]); p.rect(27, 28 + Y, 11, 1, '#33184f'); p.rect(43, 28 + Y, 11, 1, '#33184f');
      p.line(12, 45 + Y, 34, 47 + Y, '#33184f'); p.line(34, 47 + Y, 40, 42 + Y, '#33184f'); p.poly([[15, 46 + Y], [19, 46 + Y], [17, 50 + Y]], '#ffffff'); p.poly([[27, 47 + Y], [31, 47 + Y], [29, 51 + Y]], '#ffffff');
      p.ball(46, 39 + Y, 3, 1.6, '#ff9ac2');
      // 왕관
      p.part((q) => { q.poly([[31, 17 + Y], [28, 3 + Y], [35, 9 + Y], [40, 0 + Y], [45, 9 + Y], [52, 3 + Y], [50, 17 + Y]], GOLD); q.rect(31, 14 + Y, 19, 3, GOLD[1]); }); p.rect(39, 13 + Y, 3, 3, '#ff4d6d'); p.rect(33, 14 + Y, 2, 2, '#5fd4ff'); p.rect(46, 14 + Y, 2, 2, '#5fd4ff');
      return p;
    },
  };

  // ───────── 정원 ─────────
  const ZONES = [
    { name: '가시덤불 문', at: 0, top: '#7fb0c8', bot: '#e8efd0', far: '#a3c3b4', far2: '#7fa890', grass: ['#4f7a34', '#74a544', '#9fcb5c', '#d0e98a'], soil: ['#6b4a34', '#8f6646', '#b5895f'], fl: ['#fff3c4', '#ffd451', '#ff9a96'] },
    { name: '이슬 꽃밭', at: 0.08, top: '#4fb0f7', bot: '#dcf5ff', far: '#9fd6c4', far2: '#6fbd8f', grass: ['#2f8a3c', '#52b848', '#8add5a', '#c8f58c'], soil: ['#7a4f34', '#a36f47', '#cb9864'], fl: ['#ff7fa8', '#ffd451', '#ffffff'] },
    { name: '버들 시냇가', at: 0.2, top: '#35a6d8', bot: '#c6f7e6', far: '#7fd0c4', far2: '#4aae9c', grass: ['#1f7f62', '#36ab78', '#6bd898', '#b6f7be'], soil: ['#5f5a52', '#857d6c', '#b0a68c'], fl: ['#7fd4ff', '#ffffff', '#b9a0ff'] },
    { name: '구름 포도원', at: 0.35, top: '#7a94f5', bot: '#ffdff0', far: '#c7b4ee', far2: '#a58ade', grass: ['#5a7a2f', '#82a83c', '#b0d356', '#e2f290'], soil: ['#7c4a5e', '#a86a7c', '#d3939c'], fl: ['#8a4fd0', '#b67cf0', '#ff9ac8'] },
    { name: '별빛 백합 언덕', at: 0.55, top: '#1f2468', bot: '#8d74dc', far: '#4b4aa0', far2: '#38388a', grass: ['#235f7a', '#358f9a', '#5cc4b4', '#aaf5d6'], soil: ['#43407c', '#625da6', '#8d86cf'], fl: ['#ffffff', '#ffe99a', '#c8d8ff'] },
    { name: '생명나무 동산', at: 0.8, top: '#ff9f57', bot: '#fff7cf', far: '#ffd694', far2: '#f7b866', grass: ['#6a9a2c', '#98c93a', '#cdee5c', '#f6ffa8'], soil: ['#96602c', '#c98d3f', '#f2c25e'], fl: ['#ffffff', '#ff8fae', '#ffd451'] },
  ];
  const DEAD = { grass: ['#4b3f5c', '#665578', '#846f94', '#a892b4'], soil: ['#453a50', '#5d4f69', '#7b6a86'] };

  function flower(p, x, y, c, k) {
    const st = '#3f8a3a';
    if (k === 0) { p.rect(x, y - 4, 1, 4, st); p.map(x - 1, y - 8, ['.c.', 'cyc', '.c.'], { c, y: '#ffe27a' }); }
    else if (k === 1) { p.rect(x, y - 5, 1, 5, st); p.px(x + 1, y - 2, st); p.map(x - 2, y - 9, ['c.c.c', 'ccccc', '.ccc.'], { c }); }
    else if (k === 2) { p.rect(x, y - 2, 1, 2, st); p.px(x - 1, y - 3, c).px(x + 1, y - 3, c).px(x, y - 4, c).px(x, y - 3, '#ffe27a'); }
    else { p.rect(x - 1, y - 3, 1, 3, st).rect(x + 1, y - 5, 1, 5, st).rect(x, y - 2, 1, 2, '#6fc24e'); }
  }
  // 떠 있는 발판. bloom=false면 시든 모습
  function platform(w, z, bloom, seed) {
    const Z = bloom ? ZONES[z] : DEAD, H = 22, T = 14, p = new P(w + 4, T + H + 6), x0 = 2;
    p.part((q) => {
      for (let x = 0; x < w; x++) { const u = (x + 0.5) / w * 2 - 1, d = Math.round((H - 6) * Math.pow(1 - u * u, 0.45) + hash(x >> 2, seed) * 4); for (let y = 0; y < d; y++) { const v = (y / d) * 1.5 + Math.abs(u) * 0.55 + hash(x * 31 + y, seed) * 0.28; q.px(x0 + x, T + 4 + y, Z.soil[v < 0.62 ? 2 : v < 1.25 ? 1 : 0]); } }
      for (let i = 0; i < w / 14; i++) { const x = x0 + 5 + hash(i, seed + 3) * (w - 12), y = T + 9 + hash(i, seed + 4) * 5; q.rect(x, y, 3, 2, Z.soil[0]); q.rect(x, y, 2, 1, Z.soil[2]); }
    });
    p.part((q) => {
      for (let x = -1; x < w + 1; x++) { const k = ((x + 1000) % 7), dr = 4 + [1, 2, 3, 3, 2, 1, 0][k] + (hash(Math.floor((x + 1000) / 7), seed + 1) > 0.55 ? 2 : 0) * (k > 0 && k < 5 ? 1 : 0); for (let y = 0; y < dr; y++) q.px(x0 + x, T + y, Z.grass[y < 1 ? 3 : y < 3 ? 2 : y < dr - 1 ? 1 : 0]); }
    });
    if (bloom) for (let i = 0; i < w / 9; i++) { const x = x0 + 3 + hash(i, seed + 7) * (w - 7); flower(p, Math.round(x), T, ZONES[z].fl[Math.floor(hash(i, seed + 8) * 3)], Math.floor(hash(i, seed + 9) * 4)); }
    else for (let i = 0; i < w / 13; i++) { const x = Math.round(x0 + 4 + hash(i, seed + 7) * (w - 10)); p.rect(x, T - 4, 1, 4, '#4b3f5c').px(x - 1, T - 3, '#4b3f5c').px(x + 1, T - 5, '#4b3f5c').px(x + 2, T - 2, '#665578'); }
    return p;
  }
  // 바닥 땅 (맨 아래)
  function ground(w, bloom) {
    const Z = bloom ? ZONES[0] : DEAD, T = 14, p = new P(w, 90);
    for (let x = 0; x < w; x++) for (let y = 0; y < 72; y++) { const v = y / 60 + hash(x * 7 + y * 131, 5) * 0.3 + Math.sin(x * 0.11 + y * 0.2) * 0.1; p.px(x, T + 4 + y, Z.soil[v < 0.4 ? 2 : v < 0.85 ? 1 : 0]); }
    for (let i = 0; i < w / 9; i++) { const x = hash(i, 61) * w, y = T + 14 + hash(i, 62) * 50; p.ball(x, y, 3.4, 2.2, [Z.soil[0], Z.soil[1], Z.soil[2]]); }
    p.part((q) => { for (let x = 0; x < w; x++) { const k = x % 8, dr = 6 + [0, 1, 2, 3, 3, 2, 1, 0][k] + (hash(Math.floor(x / 8), 71) > 0.5 && k > 1 && k < 6 ? 2 : 0); for (let y = 0; y < dr; y++) q.px(x, T + y, Z.grass[y < 1 ? 3 : y < 4 ? 2 : y < dr - 1 ? 1 : 0]); } });
    if (bloom) for (let i = 0; i < w / 10; i++) flower(p, Math.round(hash(i, 81) * w), T, Z.fl[i % 3], Math.floor(hash(i, 82) * 4));
    else for (let i = 0; i < w / 16; i++) { const x = Math.round(hash(i, 81) * w); p.rect(x, T - 5, 1, 5, '#4b3f5c').px(x - 1, T - 4, '#4b3f5c').px(x + 1, T - 6, '#4b3f5c'); }
    return p;
  }
  function cloud(w, tint) {
    const h = Math.round(w * 0.5), p = new P(w, h), r = [mix(tint, '#a9bce0', 0.25), mix(tint, '#d8e4f6', 0.3), mix(tint, '#ffffff', 0.55), '#ffffff'];
    p.ball(w * 0.28, h * 0.66, w * 0.24, h * 0.32, r).ball(w * 0.72, h * 0.68, w * 0.24, h * 0.3, r).ball(w * 0.5, h * 0.48, w * 0.27, h * 0.45, r);
    p.rect(w * 0.12, h * 0.72, w * 0.76, h * 0.2, r[1]); p.rect(w * 0.16, h * 0.9, w * 0.68, h * 0.07, r[0]);
    return p;
  }
  function tree(z, big) {
    const Z = ZONES[z], s = big ? 1.5 : 1, p = new P(Math.round(58 * s), Math.round(68 * s)), t = ['#5b3a24', '#84583a', '#ac7c50'];
    const lf = z === 3 ? ['#7a3f9a', '#a35fc4', '#cb8be6', '#f0c4ff'] : z === 5 ? ['#c98a1c', '#f2b936', '#ffdf6c', '#fff8bd'] : z === 4 ? ['#2f4f9a', '#4a7fcb', '#7fb8f0', '#d0f0ff'] : Z.grass;
    p.part((q) => { q.poly([[25 * s, 66 * s], [27 * s, 36 * s], [32 * s, 36 * s], [35 * s, 66 * s]], t); q.line(29 * s, 46 * s, 40 * s, 36 * s, t[1], 2); });
    p.part((q) => { q.ball(17 * s, 30 * s, 14 * s, 11 * s, lf); q.ball(42 * s, 30 * s, 14 * s, 11 * s, lf); q.ball(29 * s, 18 * s, 17 * s, 15 * s, lf); });
    for (let i = 0; i < 9 * s; i++) { const x = (8 + hash(i, z + 11) * 42) * s, y = (10 + hash(i, z + 12) * 26) * s; p.part((q) => q.ball(x, y, 2, 2, z === 3 ? ['#5b2a8c', '#8a4fd0', '#c79bff'] : z === 5 ? ['#c4283a', '#ff5a5a', '#ffb8a0'] : [Z.fl[0], '#ffffff'])); }
    return p;
  }
  // 멀리 떠 있는 섬
  function island(z, seed) {
    const Z = ZONES[z], w = 70, p = new P(w, 74), a = Z.far2, b = Z.far, lt = mix(b, '#ffffff', 0.35);
    for (let x = 0; x < w; x++) { const u = (x / w) * 2 - 1, d = Math.round(28 * Math.pow(Math.max(0, 1 - u * u), 0.9) + hash(x >> 2, seed) * 5); for (let y = 0; y < d; y++) p.px(x, 40 + y, y < 3 ? lt : y < d * 0.5 ? b : a); }
    const tx = 20 + hash(seed, 1) * 30; p.rect(tx, 26, 3, 14, a).ball(tx + 1.5, 20, 11, 10, [a, b, lt]).ball(tx + 13, 27, 7, 6, [a, b, lt]);
    if (hash(seed, 2) > 0.4) { const wx = 12 + hash(seed, 3) * 10; p.rect(wx, 40, 4, 34, mix(lt, '#ffffff', 0.5)).rect(wx + 1, 40, 1, 34, '#ffffff'); }
    return p;
  }
  // 맨 아래 배경: 언덕과 담장 문
  function hills(w, h) {
    const Z = ZONES[0], p = new P(w, h);
    for (let x = 0; x < w; x++) { const y1 = h * 0.45 - Math.sin(x * 0.021) * h * 0.18 - Math.sin(x * 0.05 + 2) * h * 0.07, y2 = h * 0.7 - Math.sin(x * 0.03 + 2.2) * h * 0.13; for (let y = Math.max(0, Math.floor(y1)); y < h; y++) p.px(x, y, y < y1 + 2 ? mix(Z.far, '#ffffff', 0.4) : Z.far); for (let y = Math.floor(y2); y < h; y++) p.px(x, y, y < y2 + 2 ? mix(Z.far2, '#ffffff', 0.3) : Z.far2); }
    for (let i = 0; i < w / 26; i++) { const x = i * 26 + hash(i, 91) * 14, y = h * 0.72 - Math.sin(x * 0.03 + 2.2) * h * 0.13; p.rect(x, y - 6, 2, 8, '#6b8f78').ball(x + 1, y - 11, 6, 7, ['#5f957a', '#74a98a', '#93c4a0']); }
    return p;
  }

  // ───────── 어드밴티지 아이콘 ─────────
  const ICON = {
    pause() { const p = new P(20, 20); p.part((q) => q.ball(10, 10.5, 8, 8, ['#4b97e6', '#79bdf8', '#aadcff', '#e4f6ff'])); p.ball(10, 10.5, 6, 6, '#ffffff'); p.rect(7, 7, 2, 7, '#2f5fae').rect(11, 7, 2, 7, '#2f5fae'); p.rect(8, 0, 4, 2, '#2f5fae'); return p; },
    auto() { const p = new P(20, 20); p.part((q) => { q.poly([[3, 3], [15, 3], [15, 18], [3, 18]], ['#e9dfc2', '#fffbe9', '#ffffff']); }); p.rect(5, 6, 7, 1, '#c5b48e').rect(5, 9, 5, 1, '#c5b48e').rect(5, 12, 4, 1, '#c5b48e'); p.part((q) => { q.line(17, 5, 10, 13, '#52b848', 3); q.poly([[8, 17], [9, 12], [13, 15]], ['#7a4f34', '#e0a02a']); }); return p; },
    dbl() { const p = new P(20, 20); p.part((q) => q.poly([[10, 0], [13, 6.4], [20, 7.4], [15, 12.2], [16.4, 19], [10, 15.8], [3.6, 19], [5, 12.2], [0, 7.4], [7, 6.4]], ['#e0902a', '#ffc63f', '#fff0a0'])); p.map(5, 7, ['k.k.kkk', 'k.k...k', '.k..kkk', 'k.k.k..', 'k.k.kkk'], { k: '#8c3a12' }); return p; },
  };

  // ───────── 캐시 ─────────
  const cache = new Map();
  const get = (k, mk) => { let c = cache.get(k); if (!c) { c = mk().canvas(); cache.set(k, c); } return c; };
  window.GK_ART = {
    P, TEAM, ZONES, GOLD, hash, mix, hex,
    knight: (t, pose) => get(`k${t}${pose}`, () => knight(t, pose)),
    monster: (t, f) => get(`m${t}${f}`, () => MON[t](f)),
    platform: (w, z, bloom, seed) => get(`p${w},${z},${bloom},${seed}`, () => platform(w, z, bloom, seed)),
    ground: (w, bloom) => get(`g${w}${bloom}`, () => ground(w, bloom)),
    cloud: (w, tint) => get(`c${w}${tint}`, () => cloud(w, tint)),
    tree: (z, big) => get(`t${z}${big}`, () => tree(z, big)),
    island: (z, s) => get(`i${z},${s}`, () => island(z, s)),
    icon: (n) => get('i' + n, () => ICON[n]()),
    hills: (w, h) => get(`h${w},${h}`, () => hills(w, h)),
  };
})();
