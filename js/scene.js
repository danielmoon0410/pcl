/* 깊은 숲 — 겨울 숲 장면 (캔버스). 깊이 들어갈수록 숲이 바뀌어요. */
(function () {
  'use strict';
  const S = window.PCL_SPRITES;
  const PXM = 0.6; // 1m = 0.6 저해상도 픽셀

  // 숲의 구역 (점수 = 깊이/10)
  const ZONES = [
    { at: 0, min: 0, max: 49, name: '숲 어귀', sub: '여정이 시작돼요', icon: '🌲',
      pal: { top: '#7fb2e8', bot: '#dcEEfc', orb: '#fff4c9', far: '#b4cbe6', ft: '#8fb1cf', mt: '#5f86a8', nt: '#3d6280', trunk: '#6b5a50', snow: '#f4f8ff', snowD: '#c9d8ee', path: '#dbe5f2', lake: '#a9cdef', mist: '#ffffff' } },
    { at: 500, min: 50, max: 129, name: '눈꽃 오솔길', sub: '가지마다 눈꽃이 피었어요', icon: '❄️',
      pal: { top: '#8a90c6', bot: '#dedbf1', orb: '#f7f2ff', far: '#a7aad4', ft: '#7f86b8', mt: '#57608f', nt: '#3a4170', trunk: '#5a4a58', snow: '#eef0fb', snowD: '#c2c4e4', path: '#d5d6ee', lake: '#b9c3ee', mist: '#f2f0ff' } },
    { at: 1300, min: 130, max: 239, name: '얼어붙은 호수', sub: '발밑에서 얼음이 울려요', icon: '🧊',
      pal: { top: '#3c4f8f', bot: '#f2a7a0', orb: '#ffcf8a', far: '#6b6aa0', ft: '#4c5488', mt: '#333c6e', nt: '#222a52', trunk: '#3a2f45', snow: '#e2e6f6', snowD: '#a9b0d6', path: '#c9cde8', lake: '#9fc4e8', mist: '#ffd6cf' } },
    { at: 2400, min: 240, max: 359, name: '깊은 침엽수림', sub: '빛이 거의 닿지 않아요', icon: '🌑',
      pal: { top: '#0b1230', bot: '#22305e', orb: '#e8eefc', far: '#1c2850', ft: '#16203f', mt: '#101a33', nt: '#0b1226', trunk: '#1a1626', snow: '#b9c4e6', snowD: '#7a86b3', path: '#a2aed4', lake: '#3d5a8f', mist: '#8fa3d6' } },
    { at: 3600, min: 360, max: 549, name: '오로라 골짜기', sub: '하늘이 춤을 춰요', icon: '🌌',
      pal: { top: '#061826', bot: '#14415a', orb: '#dffcf4', far: '#163847', ft: '#0f2a36', mt: '#0b2029', nt: '#07161d', trunk: '#10181c', snow: '#cfe9f0', snowD: '#87b3c2', path: '#b0d3dc', lake: '#2f6a80', mist: '#7fe6c8' } },
    { at: 5500, min: 550, max: 700, name: '생명나무 숲', sub: '숲의 가장 깊은 곳', icon: '🌳',
      pal: { top: '#2b1d4a', bot: '#f6c56a', orb: '#fff1b8', far: '#6b4a7a', ft: '#4b3a6a', mt: '#3a2c55', nt: '#2a1f40', trunk: '#3b2a30', snow: '#fff3d6', snowD: '#e5c99a', path: '#f4e2b8', lake: '#f6d99a', mist: '#ffe9a6' } },
  ];
  const zoneAtScore = (pts) => { let k = 0; ZONES.forEach((z, i) => { if (pts >= z.min) k = i; }); return k; };

  // 색 섞기
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rgb = (a) => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const PALS = ZONES.map((z) => Object.fromEntries(Object.entries(z.pal).map(([k, v]) => [k, hex(v)])));
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function paletteAt(m) {
    let k = 0;
    for (let i = 0; i < ZONES.length; i++) if (m >= ZONES[i].at - 300) k = i;
    const z = ZONES[k], prev = PALS[Math.max(0, k - 1)], cur = PALS[k];
    const t = k === 0 ? 1 : Math.min(1, Math.max(0, (m - (z.at - 300)) / 300));
    const out = {};
    for (const key in cur) out[key] = mix(prev[key], cur[key], t);
    const w = ZONES.map(() => 0); w[k] += t; if (k > 0) w[k - 1] += 1 - t;
    return { c: out, w };
  }

  // 결정적 난수
  function hash(n, s) { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(s | 0, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; return ((x >>> 0) % 100000) / 100000; }

  const cv = document.getElementById('world');
  const g = cv.getContext('2d');
  const labels = document.getElementById('labels');
  let W = 200, H = 300, SC = 2, groundFrac = 0.74, GY = 220;
  let RM = false;

  const st = {
    heroX: 0, camX: 0, char: 'knight', frame: 0, walking: false, attack: false, hurt: 0, lunge: 0, bob: 0,
    mons: [], parts: [], snow: [], marks: [], posts: [], shake: 0, t: 0, lurk: false, flashA: 0,
  };
  const heroScreenX = () => Math.round(W * (W < 260 ? 0.26 : 0.3));
  const worldX = (m) => m * PXM;

  function layout(opts) {
    if (opts && opts.groundFrac) groundFrac = opts.groundFrac;
    const cw = cv.clientWidth || innerWidth, ch = cv.clientHeight || innerHeight;
    SC = Math.max(2, Math.min(4, Math.round(cw / 170)));
    W = Math.ceil(cw / SC); H = Math.ceil(ch / SC);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    GY = Math.round(H * groundFrac);
    const n = RM ? 0 : Math.round((W * H) / 260);
    while (st.snow.length < n) st.snow.push(newFlake(true));
    st.snow.length = n;
  }
  function newFlake(anyY) { return { x: Math.random() * W, y: anyY ? Math.random() * H : -2, v: 0.08 + Math.random() * 0.22, s: Math.random() < 0.15 ? 2 : 1, ph: Math.random() * 6 }; }

  // ---------- 그리기 도우미 ----------
  function pine(x, base, h, col, snow, trunk) {
    x = Math.round(x); base = Math.round(base);
    const w = Math.max(3, Math.round(h * 0.42));
    if (trunk) { g.fillStyle = trunk; g.fillRect(x - 1, base - Math.max(2, h * 0.12), 2, Math.max(2, h * 0.12)); }
    const tiers = h > 26 ? 4 : h > 14 ? 3 : 2;
    const top = base - h;
    for (let k = 0; k < tiers; k++) {
      const ty = top + (k * h * 0.72) / tiers, by = top + ((k + 1) * h * 0.86) / tiers + 2;
      const ww = w * (0.45 + (0.55 * (k + 1)) / tiers);
      for (let y = Math.floor(ty); y < by; y++) {
        const f = (y - ty) / (by - ty), hw = Math.max(0.5, ww * f);
        g.fillStyle = col; g.fillRect(Math.round(x - hw), y, Math.round(hw * 2), 1);
        if (snow && f < 0.35 && y > ty) { g.fillStyle = snow; g.fillRect(Math.round(x - hw * 0.8), y, Math.max(1, Math.round(hw * 0.9)), 1); }
      }
    }
  }
  function disk(cx, cy, r, col) { for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillStyle = col; g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); } }

  // ---------- 매 프레임 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last); last = now; st.t += dt / 1000;
    tickTimeline(now);
    const hx = heroScreenX();
    st.camX = st.heroX - hx;
    const depthM = st.heroX / PXM;
    const { c, w } = paletteAt(depthM);
    const night = w[3] + w[4] * 0.9, aur = w[4], gold = w[5], lake = w[2];
    let sx = 0, sy = 0;
    if (st.shake > 0 && !RM) { sx = Math.round((Math.random() - 0.5) * st.shake); sy = Math.round((Math.random() - 0.5) * st.shake); st.shake *= 0.86; if (st.shake < 0.3) st.shake = 0; }
    g.setTransform(1, 0, 0, 1, sx, sy);

    // 하늘
    const bands = 14;
    for (let i = 0; i < bands; i++) { g.fillStyle = rgb(mix(c.top, c.bot, i / (bands - 1))); g.fillRect(-2, Math.floor((i * GY) / bands) - 1, W + 4, Math.ceil(GY / bands) + 2); }
    // 별
    if (night > 0.05) {
      for (let i = 0; i < 60; i++) {
        const x = hash(i, 7) * W, y = hash(i, 8) * GY * 0.7, tw = 0.5 + 0.5 * Math.sin(st.t * (1 + hash(i, 9) * 2) + i);
        g.fillStyle = `rgba(255,255,255,${(night * (0.35 + 0.65 * tw)).toFixed(2)})`; g.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    // 해·달
    const ox = W * 0.78, oy = Math.max(10, GY * 0.18);
    g.fillStyle = `rgba(${c.orb.map((v) => v | 0).join(',')},.18)`; disk(ox, oy, 11, g.fillStyle);
    disk(ox, oy, 7, rgb(c.orb));
    if (night > 0.3) { g.fillStyle = 'rgba(120,130,170,.35)'; g.fillRect(Math.round(ox - 3), Math.round(oy - 2), 2, 2); g.fillRect(Math.round(ox + 2), Math.round(oy + 2), 2, 1); }
    // 오로라
    if (aur > 0.02) {
      const cols = [[95, 255, 190], [80, 200, 255], [190, 120, 255]];
      for (let k = 0; k < 3; k++) for (let x = 0; x < W; x++) {
        const y = GY * (0.18 + k * 0.08) + Math.sin(x * 0.045 + st.t * 0.6 + k * 2) * 6 + Math.sin(x * 0.012 + st.t * 0.25 + k) * 10;
        for (let j = 0; j < 14; j++) { g.fillStyle = `rgba(${cols[k].join(',')},${(aur * 0.22 * (1 - j / 14)).toFixed(3)})`; g.fillRect(x, Math.round(y - j), 1, 1); }
      }
    }
    // 먼 산
    const farBase = GY - Math.round(H * 0.06);
    for (let x = -1; x <= W; x++) {
      const u = st.camX * 0.05 + x;
      const h = 18 + Math.sin(u * 0.03) * 9 + Math.sin(u * 0.071 + 1.3) * 5 + Math.sin(u * 0.17) * 2;
      const top = Math.round(farBase - h);
      g.fillStyle = rgb(c.far); g.fillRect(x, top, 1, GY - top + 1);
      g.fillStyle = rgb(mix(c.far, [255, 255, 255], 0.55)); g.fillRect(x, top, 1, Math.max(1, Math.round(h * 0.12)));
    }
    // 먼 숲
    layerTrees(0.18, 6, farBase + 6, 8, 16, rgb(c.ft), null, null, 1);
    // 호수
    if (lake > 0.02) {
      const ly = GY - 9;
      g.fillStyle = rgb(mix(c.ft, c.lake, lake)); g.fillRect(0, ly, W, 7);
      for (let i = 0; i < 18; i++) { const x = ((hash(i, 3) * W * 3 - st.camX * 0.3) % W + W) % W; g.fillStyle = `rgba(255,255,255,${(0.45 * lake).toFixed(2)})`; g.fillRect(Math.round(x), ly + 1 + (i % 5), 4 + (i % 3) * 2, 1); }
    }
    // 생명나무 (멀리서도 보이는 큰 나무)
    if (gold > 0.01) {
      const tx = worldX(6100) * 0.42 - st.camX * 0.42 + hx * 0.58;
      treeOfLife(tx, GY - 2, gold);
    }
    // 중간 숲
    layerTrees(0.42, 10, GY - 1, 18, 34, rgb(c.mt), rgb(mix(c.mt, c.snow, 0.75)), rgb(c.trunk), lake > 0.5 ? 0.45 : 0.85);
    // 숲 속의 눈 (어두운 곳)
    if (st.lurk && night > 0.4) eyes(night);
    // 땅
    g.fillStyle = rgb(c.snowD); g.fillRect(-2, GY - 3, W + 4, H - GY + 6);
    for (let x = -1; x <= W; x++) { const u = st.camX + x; const b = Math.round(1.5 + Math.sin(u * 0.09) * 1.2 + Math.sin(u * 0.023) * 1.5); g.fillStyle = rgb(c.snow); g.fillRect(x, GY - 2 - b, 1, b + 2); }
    g.fillStyle = rgb(c.path); g.fillRect(-2, GY, W + 4, 4);
    g.fillStyle = rgb(c.snow); g.fillRect(-2, GY + 4, W + 4, H - GY);
    for (let i = 0, n = 5; i < n; i++) { const y0 = GY + 4 + Math.round(((H - GY) * (i + 1)) / (n + 1.5)); g.fillStyle = rgb(mix(c.snow, c.snowD, 0.12 + i * 0.07)); g.fillRect(-2, y0, W + 4, H - y0); }
    // 길 아래 덤불과 돌
    for (let k = Math.floor((st.camX * 1.1 - 20) / 19); k <= Math.ceil((st.camX * 1.1 + W + 20) / 19); k++) {
      if (hash(k, 51) > 0.45) continue;
      const x = Math.round(k * 19 - st.camX * 1.1 + hash(k, 52) * 10), y = Math.round(GY + 8 + hash(k, 53) * Math.max(4, (H - GY) * 0.55));
      if (hash(k, 54) < 0.5) { g.fillStyle = rgb(mix(c.nt, c.snowD, 0.35)); g.fillRect(x, y - 3, 6, 3); g.fillRect(x + 1, y - 4, 4, 1); g.fillStyle = rgb(c.snow); g.fillRect(x + 1, y - 5, 4, 1); g.fillRect(x, y - 4, 2, 1); }
      else { g.fillStyle = rgb(mix(c.far, [70, 70, 90], 0.4)); g.fillRect(x, y - 2, 5, 2); g.fillRect(x + 1, y - 3, 3, 1); g.fillStyle = rgb(c.snow); g.fillRect(x + 1, y - 3, 3, 1); }
    }
    g.fillStyle = rgb(c.snowD);
    for (let i = 0; i < 40; i++) { const u = Math.floor((st.camX + i * 23) / 23) * 23; const x = u - st.camX + hash(u, 2) * 12; const y = GY + 7 + hash(u, 4) * (H - GY - 10); g.fillRect(Math.round(x), Math.round(y), 3 + Math.round(hash(u, 5) * 6), 1); }
    // 발자국
    g.fillStyle = rgb(mix(c.path, [60, 60, 90], 0.25));
    for (let u = Math.ceil((st.camX - 4) / 7) * 7; u < st.heroX - 4; u += 7) { const x = u - st.camX; if (x < -2) continue; g.fillRect(Math.round(x), GY + 1 + ((u / 7) % 2 ? 1 : 0), 2, 1); }
    // 가까운 나무 (길 뒤)
    nearTrees(c);
    // 이정표
    posts(c);
    // 티어 선
    for (const mk of st.marks) {
      const x = Math.round(worldX(mk.m) - st.camX);
      if (x < -4 || x > W + 4) continue;
      g.fillStyle = mk.passed ? mk.color : 'rgba(255,255,255,.5)';
      for (let y = Math.round(GY - H * 0.38); y < GY; y += 3) g.fillRect(x, y, 1, 2);
    }
    // 괴물
    for (const mo of st.mons) drawMonster(mo);
    // 주인공
    drawHero();
    // 조각들
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.life -= dt; if (p.life <= 0) { st.parts.splice(i, 1); continue; }
      p.vy += (p.gr ?? 0.0006) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      g.globalAlpha = Math.min(1, p.life / 300); g.fillStyle = p.c; g.fillRect(Math.round(p.x - st.camX), Math.round(p.y), p.s, p.s); g.globalAlpha = 1;
    }
    // 베기 효과
    if (st.slash > 0) {
      const a = st.slash; st.slash -= dt / 180;
      const x = Math.round(st.slashX - st.camX), y = GY - 12;
      g.fillStyle = `rgba(255,255,255,${Math.max(0, a).toFixed(2)})`;
      for (let i = -6; i <= 6; i++) g.fillRect(x + Math.round(i * 0.7), y + i + Math.round(Math.abs(i) * 0.3), 2, 1);
    }
    // 앞쪽 눈더미
    for (let i = -1; i < 8; i++) {
      const u = Math.floor((st.camX * 1.35) / 90) * 90 + i * 90; const x = u - st.camX * 1.35;
      if (hash(u, 11) < 0.5) continue;
      g.fillStyle = rgb(mix(c.snow, [255, 255, 255], 0.3)); const r = 6 + hash(u, 12) * 8;
      for (let yy = 0; yy < r; yy++) { const ww = Math.sqrt(r * r - yy * yy) * 2.2; g.fillRect(Math.round(x - ww / 2), H - yy, Math.round(ww), 1); }
    }
    // 눈송이 / 빛가루
    const fl = mix([255, 255, 255], [255, 220, 120], gold);
    const camV = st.camV || 0;
    for (const f of st.snow) {
      f.y += f.v * dt * 0.06; f.x += Math.sin(st.t + f.ph) * 0.02 * dt * 0.06 - camV * 0.8 * f.v * 4;
      if (f.y > H) Object.assign(f, newFlake(false)); if (f.x < -2) f.x += W + 4; if (f.x > W + 2) f.x -= W + 4;
      g.fillStyle = `rgba(${fl.map((v) => v | 0).join(',')},${(0.55 + f.v).toFixed(2)})`; g.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s);
    }
    // 어둠 / 금빛
    if (night > 0.05) { const gr = g.createRadialGradient(hx, GY - 10, 10, hx, GY - 10, Math.max(W, H) * 0.8); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(2,4,14,${(0.55 * w[3] + 0.3 * w[4]).toFixed(2)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (gold > 0.02) { g.fillStyle = `rgba(255,214,120,${(0.08 * gold).toFixed(3)})`; for (let i = 0; i < 4; i++) { const x0 = (i * W) / 3 + Math.sin(st.t * 0.3 + i) * 10; g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + 12, 0); g.lineTo(x0 - 30, GY); g.lineTo(x0 - 42, GY); g.fill(); } }
    if (st.flashA > 0) { g.fillStyle = `rgba(255,255,255,${st.flashA.toFixed(2)})`; g.fillRect(0, 0, W, H); st.flashA = Math.max(0, st.flashA - dt / 400); }

    st.camV = 0;
    updateLabels(c);
    requestAnimationFrame(frame);
  }

  function layerTrees(par, spacing, base, hMin, hMax, col, snow, trunk, dens) {
    const off = st.camX * par;
    const k0 = Math.floor((off - 30) / spacing), k1 = Math.ceil((off + W + 30) / spacing);
    for (let k = k0; k <= k1; k++) {
      if (hash(k, Math.round(par * 100)) > dens) continue;
      const x = k * spacing - off + (hash(k, 5 + par * 10) - 0.5) * spacing;
      const h = hMin + hash(k, 3 + par * 10) * (hMax - hMin);
      pine(x, base + hash(k, 9) * 2, h, col, snow, trunk);
    }
  }
  function nearTrees(c) {
    const sp = 26, k0 = Math.floor((st.camX - 40) / sp), k1 = Math.ceil((st.camX + W + 40) / sp);
    for (let k = k0; k <= k1; k++) {
      const r = hash(k, 21); if (r > 0.5) continue;
      const x = k * sp - st.camX + hash(k, 22) * 14;
      const h = 36 + hash(k, 23) * 34;
      pine(x, GY - 2, h, rgb(c.nt), rgb(mix(c.nt, c.snow, 0.8)), rgb(c.trunk));
    }
  }
  function posts(c) {
    const step = 100, a = Math.floor(st.camX / PXM / step) * step, b = (st.camX + W) / PXM + step;
    st.posts = [];
    for (let m = Math.max(0, a); m <= b; m += step) {
      const x = Math.round(worldX(m) - st.camX) + 8;
      if (x < -8 || x > W + 8) continue;
      g.fillStyle = '#5e3b22'; g.fillRect(x, GY - 9, 2, 10);
      g.fillStyle = '#8a5a34'; g.fillRect(x - 3, GY - 11, 8, 4);
      g.fillStyle = rgb(c.snow); g.fillRect(x - 3, GY - 12, 8, 1);
      st.posts.push({ m, x });
    }
  }
  function eyes(night) {
    for (let i = 0; i < 5; i++) {
      const k = Math.floor(st.camX / 60) + i; const x = k * 60 - st.camX * 0.42 + hash(k, 31) * 40;
      const blink = Math.sin(st.t * 1.3 + k * 3) > -0.9;
      if (!blink || hash(k, 32) < 0.4) continue;
      const y = GY - 14 - hash(k, 33) * 16;
      g.fillStyle = `rgba(255,236,120,${(0.9 * night).toFixed(2)})`; g.fillRect(Math.round(x), Math.round(y), 1, 1); g.fillRect(Math.round(x + 3), Math.round(y), 1, 1);
    }
  }
  function treeOfLife(x, base, a) {
    g.globalAlpha = Math.min(1, a * 1.2);
    g.fillStyle = 'rgba(255,230,150,.25)'; disk(x, base - 46, 34, g.fillStyle);
    g.fillStyle = '#6b4a2b'; g.fillRect(Math.round(x - 4), base - 34, 8, 34); g.fillRect(Math.round(x - 8), base - 4, 16, 4);
    g.fillStyle = '#8a6a3a'; g.fillRect(Math.round(x - 1), base - 34, 2, 30);
    const cols = ['#ffd45e', '#ffe9a6', '#f6b84a', '#fff6d6'];
    for (let i = 0; i < 26; i++) { const ang = hash(i, 41) * Math.PI * 2, r = hash(i, 42) * 20; disk(x + Math.cos(ang) * r * 1.3, base - 46 + Math.sin(ang) * r * 0.7, 5 + hash(i, 43) * 5, cols[i % 4]); }
    for (let i = 0; i < 12; i++) { const yy = base - 70 + ((st.t * 6 + i * 9) % 70); g.fillStyle = '#fff6d6'; g.fillRect(Math.round(x - 30 + hash(i, 44) * 60), Math.round(yy), 1, 1); }
    g.globalAlpha = 1;
  }

  function drawHero() {
    let f = 0;
    if (st.attack) f = 3; else if (st.walking) f = Math.floor(st.t * 8) % 2 ? 1 : 2;
    const sp = S.charSprite(st.char, f);
    const bob = st.walking ? (Math.floor(st.t * 8) % 2) : 0;
    const x = Math.round(st.heroX - st.camX + st.lunge - sp.width / 2), y = GY + 2 - sp.height - bob - Math.round(st.bob);
    if (st.hurt > 0) { g.globalAlpha = 0.6 + 0.4 * Math.sin(st.t * 40); }
    g.fillStyle = 'rgba(40,50,90,.25)'; g.fillRect(x + 3, GY + 1, sp.width - 6, 2);
    g.drawImage(sp, x, y); g.globalAlpha = 1;
    st.heroTop = y; st.heroSX = x + sp.width / 2;
  }
  function drawMonster(mo) {
    const sp = S.monsterSprite(mo.t, Math.floor(st.t * 3 + mo.ph) % 2);
    const x = Math.round(worldX(mo.m) - st.camX + mo.dx - sp.width / 2);
    const y = GY + 2 - sp.height + Math.round(mo.dy);
    if (mo.flash > 0) { mo.flash -= 16; g.globalAlpha = 0.5; }
    g.globalAlpha *= mo.a;
    g.fillStyle = 'rgba(40,50,90,.25)'; g.fillRect(x + 4, GY + 1, sp.width - 8, 2);
    g.save(); g.beginPath(); g.rect(x - 2, -50, sp.width + 4, GY + 53); g.clip();
    g.drawImage(sp, x, y);
    g.restore();
    g.globalAlpha = 1;
    mo.top = y; mo.sx = x + sp.width / 2;
  }

  // ---------- 글자 (DOM) ----------
  const pool = [];
  function label(i) { if (!pool[i]) { const d = document.createElement('div'); d.className = 'lbl'; labels.appendChild(d); pool[i] = d; } return pool[i]; }
  const bubble = document.createElement('div'); bubble.className = 'bubble'; labels.appendChild(bubble);
  let bubbleUntil = 0;
  function updateLabels() {
    let i = 0;
    for (const p of st.posts) { const d = label(i++); d.className = 'lbl post'; d.textContent = p.m.toLocaleString() + 'm'; d.style.transform = `translate(${(p.x + 1) * SC}px, ${(GY - 13) * SC}px) translate(-50%,-100%)`; d.style.display = ''; }
    for (const mk of st.marks) {
      const x = worldX(mk.m) - st.camX; if (x < -20 || x > W + 20) continue;
      const d = label(i++); d.className = 'lbl mark' + (mk.passed ? ' on' : ''); d.style.setProperty('--c', mk.color);
      d.textContent = mk.label; d.style.transform = `translate(${x * SC}px, ${(GY - H * 0.38) * SC}px) translate(-50%,-110%)`; d.style.display = '';
    }
    for (; i < pool.length; i++) pool[i].style.display = 'none';
    if (performance.now() < bubbleUntil && st.heroSX != null) {
      bubble.style.display = ''; bubble.style.transform = `translate(${st.heroSX * SC}px, ${(st.heroTop - 3) * SC}px) translate(-30%,-100%)`;
    } else bubble.style.display = 'none';
  }

  // ---------- 타임라인 ----------
  let tl = null;
  function run(steps) {
    return new Promise((res) => { tl = { steps, i: 0, t0: performance.now(), res, started: false }; });
  }
  function tickTimeline(now) {
    if (!tl) return;
    const s = tl.steps[tl.i];
    if (!tl.started) { tl.started = true; tl.t0 = now; s.start && s.start(); }
    const dur = (RM ? 0.35 : 1) * (s.dur || 0);
    const t = dur ? Math.min(1, (now - tl.t0) / dur) : 1;
    s.update && s.update(t);
    if (t >= 1) { s.end && s.end(); tl.i++; tl.started = false; if (tl.i >= tl.steps.length) { const r = tl.res; tl = null; r(); } }
  }
  function skip() {
    if (!tl) return;
    const cur = tl;
    tl = null;
    for (let i = cur.i; i < cur.steps.length; i++) { const s = cur.steps[i]; if (!(i === cur.i && cur.started)) s.start && s.start(); s.update && s.update(1); s.end && s.end(); }
    cur.res();
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- 효과 ----------
  function burst(x, y, cols, n, spd) {
    if (RM) n = Math.min(n, 6);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (0.02 + Math.random() * 0.06) * (spd || 1); st.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.04, life: 500 + Math.random() * 500, c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 }); }
  }
  const TIER_COLS = { c: ['#ffffff', '#cfe3ff'], x: ['#ff9f50', '#ffd8b0', '#ffffff'], s: ['#5fd4ff', '#d6f6ff', '#ffffff'], r: ['#ff5d6c', '#ffd1d6', '#ffffff'], d: ['#a68bff', '#e4dbff', '#ffffff'], l: ['#ffd45e', '#fff3c4', '#8fd3ff', '#ffffff'] };
  const HITS = { c: 1, x: 1, s: 2, r: 2, d: 3, l: 3 };

  // ---------- 바깥에서 쓰는 기능 ----------
  const API = {
    ZONES, zoneAtScore, PXM,
    layout, skip,
    get depth() { return st.heroX / PXM; },
    setChar(id) { st.char = id; },
    setReducedMotion(v) { RM = !!v; layout(); },
    setDepth(m) { st.heroX = worldX(m); st.mons = []; st.marks = []; st.parts = []; st.walking = false; st.attack = false; st.lunge = 0; st.bob = 0; },
    lurk(v) { st.lurk = !!v; },
    say(text, ms) { bubble.textContent = text; bubbleUntil = text ? performance.now() + (ms || 1800) : 0; },
    flash() { if (!RM) st.flashA = 0.7; },
    shake(n) { st.shake = n; },
    setMarks(list) { st.marks = list.map((m) => ({ ...m, passed: false })); },
    clearMarks() { st.marks = []; },
    spawn(t, m) {
      const w = S.monsterSprite(t, 0).width;
      const mo = { t, m: m + (10 + w / 2) / PXM, dx: 0, dy: S.monsterSprite(t, 0).height + 2, a: 1, ph: Math.random() * 2, flash: 0 };
      st.mons = [mo];
      return mo;
    },
    // 걸어서 m미터까지
    walkTo(m, dur, onPass) {
      const from = st.heroX, to = worldX(m);
      return run([{
        dur, start() { st.walking = true; },
        update(t) {
          const prev = st.heroX; st.heroX = from + (to - from) * ease(t); st.camV = st.heroX - prev;
          for (const mk of st.marks) if (!mk.passed && st.heroX >= worldX(mk.m) - 0.01 && worldX(mk.m) <= to + 0.01) { mk.passed = true; onPass && onPass(mk); }
          const mo = st.mons[0]; if (mo && mo.dy > 0) { const ahead = worldX(mo.m) - st.heroX; if (ahead < W * 0.75 || t > 0.6) mo.dy = Math.max(0, mo.dy - 1.5); }
        },
        end() { st.walking = false; st.heroX = to; if (st.mons[0]) st.mons[0].dy = 0; },
      }]);
    },
    // 괴물과 싸우기
    fight(t, onHit) {
      const mo = st.mons[0]; if (!mo) return Promise.resolve();
      const steps = [];
      const n = HITS[t] || 1;
      const reach = worldX(mo.m) - st.heroX - 12;
      for (let i = 0; i < n; i++) {
        steps.push({ dur: 140, start() { st.attack = true; }, update(k) { st.lunge = reach * ease(k); } });
        steps.push({ dur: 60, start() {
          st.slash = 1; st.slashX = st.heroX + reach + 10; mo.flash = 120; mo.dx = 4;
          burst(st.heroX + reach + 12, GY - 10, ['#ffffff', '#e6f2ff'], 8, 1);
          if (i === n - 1 && (t === 'd' || t === 'l')) { st.shake = t === 'l' ? 7 : 4; }
          onHit && onHit(i, n);
        }, end() { mo.dx = 0; } });
        steps.push({ dur: 170, update(k) { st.lunge = reach * (1 - ease(k)); }, end() { st.attack = false; st.lunge = 0; } });
      }
      steps.push({ dur: 380, start() {
        burst(worldX(mo.m), GY - 12, TIER_COLS[t] || ['#fff'], 26 + n * 8, 1.2);
        if (t === 'l') API.flash();
      }, update(k) { mo.a = 1 - k; mo.dy = -k * 4; }, end() { st.mons = []; } });
      steps.push({ dur: 260, update(k) { st.bob = Math.sin(k * Math.PI) * 4; }, end() { st.bob = 0; } });
      return run(steps);
    },
    // 시간 초과로 넘어짐
    stumble() {
      return run([
        { dur: 160, start() { st.hurt = 1; }, update(k) { st.lunge = -6 * ease(k); } },
        { dur: 500, update(k) { st.bob = -Math.sin(k * Math.PI) * 1.5; }, end() { st.hurt = 0; st.lunge = 0; st.bob = 0; } },
      ]);
    },
    hop() { return run([{ dur: 300, update(k) { st.bob = Math.sin(k * Math.PI) * 3; }, end() { st.bob = 0; } }]); },
    palette: (m) => paletteAt(m),
    zoneOfDepth(m) { let k = 0; ZONES.forEach((z, i) => { if (m >= z.at) k = i; }); return k; },
  };

  addEventListener('resize', () => layout());
  layout();
  requestAnimationFrame(frame);
  // 화면이 가려져 그리기가 멈춰도 연출은 끝나도록
  setInterval(() => tickTimeline(performance.now()), 120);
  window.PCL_SCENE = API;
})();
