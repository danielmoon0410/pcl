/* Garden Knights — 정원 장면. 기사가 발판을 딛고 위로 올라가며 시든 정원을 꽃피워요. */
(function () {
  'use strict';
  const A = window.GK_ART, TIERS = window.GK_JUDGE.TIERS, Z = A.ZONES, hash = A.hash;
  const STEP = 44;                       // 10점 = 발판 한 칸
  const yOf = (score) => (score / 10) * STEP;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const rgb = (a) => `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})`;
  const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const RGB = Z.map((z) => ({ top: A.hex(z.top), bot: A.hex(z.bot) }));
  const josaRo = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00, f = c % 28; return w + (f === 0 || f === 8 ? '로' : '으로'); };
  const josaEul = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const all = new Set();
  let last = performance.now();
  function step(now) { const dt = Math.min(1000, now - last); last = now; for (const g of all) g.update(dt); }
  function frame(now) { step(now); for (const g of all) g.draw(); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
  // 화면이 가려져 있어도 연출은 끝까지 진행돼요
  setInterval(() => { const n = performance.now(); if (n - last > 220) step(n); }, 100);

  class Garden {
    constructor(canvas, fx, team, sfx, flip) {
      this.flip = !!flip; canvas.style.transform = flip ? 'scaleX(-1)' : '';
      Object.assign(this, { cv: canvas, g: canvas.getContext('2d'), fx, team, sfx: sfx || (() => {}) });
      this.W = 200; this.H = 200; this.sc = 1; this.lift = 0; this.t = Math.random() * 9; this.score = 0; this.max = 1000; this.h = 0; this.jump = 0; this.px = 0.3; this.cam = 0; this.pose = null; this.battle = false;
      this.rests = [0]; this.bloom = 0; this.tweens = []; this.parts = []; this.mobs = []; this.bolts = []; this.boss = null; this.px2 = new Map(); this.pillar = 0; this.busy = false; this.spawnIn = 700; this.kshake = 0; this.zone = 0; this.run = 0;
      this.petals = Array.from({ length: calm ? 0 : 16 }, (_, i) => ({ x: hash(i, 1), y: hash(i, 2), s: 0.5 + hash(i, 3), p: hash(i, 4) * 6 }));
      this.resize(); all.add(this);
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement);
    }
    destroy() { all.delete(this); this.ro.disconnect(); this.fx.innerHTML = ''; }
    resize() {
      const r = this.cv.parentElement.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      if (r.width < 4 || r.height < 4) return;
      this.sc = Math.max(1 / d, Math.floor(Math.min(r.width / 180, r.height / 158) * d) / d);
      this.W = Math.ceil(r.width / this.sc); this.H = Math.ceil(r.height / this.sc);
      this.cv.width = this.W; this.cv.height = this.H;
      this.cv.style.width = this.W * this.sc + 'px'; this.cv.style.height = this.H * this.sc + 'px';
      this.g.imageSmoothingEnabled = false;
    }
    frac(score) { return this.max ? Math.min(1, score / this.max) : 0; }
    zoneOf(score) { const f = this.frac(score); let k = 0; Z.forEach((z, i) => { if (f >= z.at) k = i; }); return k; }
    // 곧바로 이 점수 자리에 세우기
    set(o) {
      if (o.max) this.max = o.max;
      if (o.score != null && !this.busy && o.score !== this.score) {
        const up = o.score > this.score && o.glide;
        this.score = o.score; this.rests = [o.score]; this.bloom = o.score; this.zone = this.zoneOf(o.score);
        if (o.glide) this.tween(500, (k, a) => { this.h = a + (yOf(o.score) - a) * ease(k); this.jump = Math.sin(k * Math.PI) * 14; }, this.h).then(() => { this.jump = 0; if (up) this.sparkle(); });
        else { this.h = yOf(o.score); this.cam = this.h; }
      }
      if (o.battle != null) { this.battle = o.battle; if (!o.battle) this.mobs = this.mobs.filter((m) => m.dead); }
    }
    tween(ms, fn, arg) { return new Promise((res) => this.tweens.push({ t: 0, ms: calm ? ms * 0.5 : ms, fn, arg, res })); }
    wait(ms) { return this.tween(ms, () => {}); }
    // ── 좌표 ──
    sy(h) { return this.H * 0.8 + (this.cam - h) + this.lift; }
    platX(k) { // 발판의 가로 자리. 쉬는 곳 바로 위 발판은 가장자리로 비켜요
      const near = this.rests.some((r) => k * 10 > r && k * 10 - r <= 20);
      const to = near ? (k % 2 ? 0.1 : 0.9) : [0.26, 0.55, 0.8, 0.48][k % 4] + (hash(k, 5) - 0.5) * 0.08;
      const c = this.px2.get(k); const v = c == null ? to : c + (to - c) * 0.12;
      this.px2.set(k, v); return v;
    }
    text(cls, html, x, y, ms) {
      const d = document.createElement('div'); d.className = 'ft ' + cls; d.innerHTML = html;
      d.style.left = (this.flip ? this.cv.parentElement.clientWidth - x * this.sc : x * this.sc) + 'px'; d.style.top = y * this.sc + 'px'; this.fx.appendChild(d);
      setTimeout(() => d.remove(), ms || 1200); return d;
    }
    burst(x, h, cols, n, sp) { for (let i = 0; i < (calm ? n / 3 : n); i++) { const a = Math.random() * 6.28, v = (0.3 + Math.random()) * (sp || 0.07); this.parts.push({ x, h, vx: Math.cos(a) * v, vh: Math.sin(a) * v + 0.05, l: 500 + Math.random() * 500, c: cols[i % cols.length], k: Math.random() < 0.35 ? 1 : 0 }); } }
    sparkle() { this.burst(this.px * this.W, this.h + 24, ['#ffffff', '#ffe99a', A.TEAM[this.team].glow], 22, 0.06); }
    say(html, ms) { this.text('say', html, this.W * 0.5, Math.max(20, this.sy(this.h) - 74), ms || 2200); }

    // ── 결과 연출 ── last = { name, tier, pts, dbl, from }
    async reveal(last) {
      const run = ++this.run, live = () => run === this.run;
      this.busy = true; this.battle = false; this.bolts = [];
      for (const m of this.mobs) m.dead = m.dead || 1;
      this.score = last.from; this.h = yOf(last.from); if (!this.rests.includes(last.from)) this.rests.push(last.from);
      await this.wait(250);
      if (!last.tier) {
        this.pose = 'hurt'; this.sfx('fail'); this.say('답을 내지 못했어요', 2400);
        await this.tween(500, (k) => { this.kshake = Math.sin(k * 30) * 3 * (1 - k); }); await this.wait(1100);
        if (live()) { this.pose = null; this.busy = false; } return;
      }
      const T = TIERS[last.tier], b = (this.boss = { t: last.tier, dy: this.H, dx: 0, a: 1, fl: 0, s: 1 });
      this.text('name', T.foe, this.W * 0.7, this.sy(this.h) + 9, 1500 + T.hits * 560);
      await this.tween(420, (k) => { b.dy = this.H * (1 - k * k); }); b.dy = 0; this.sfx('land'); if (last.tier === 'l' || last.tier === 'd') this.quake = 6;
      await this.tween(160, (k) => { b.s = 1 - Math.sin(k * Math.PI) * 0.12; });
      if (last.dbl) { this.text('dbl', '점수 2배!', this.W * 0.3, this.sy(this.h) - 66, 1500); this.sfx('buff'); await this.wait(350); }
      let shown = 0;
      for (let i = 0; i < T.hits; i++) {
        const cut = Math.round((last.pts * (i + 1)) / T.hits) - shown; shown += cut;
        await this.shoot(this.W * 0.7, 26);
        const mh = A.monster(b.t, 0).height;
        this.sfx('hit', i); b.fl = 130; this.text(last.dbl ? 'dmg x2' : 'dmg', cut, this.W * (0.7 + (hash(i, 9) - 0.5) * 0.12), this.sy(this.h) - mh * 0.72 - i * 5, 950);
        this.burst(this.W * 0.7, this.h + mh * 0.45, ['#ffffff', '#ffe99a', '#ffd451'], 12, 0.09);
        await this.tween(170, (k) => { b.dx = Math.sin(k * 18) * 4 * (1 - k); }); b.dx = 0;
      }
      this.pose = null;
      this.sfx('defeat', window.GK_JUDGE.RANK[last.tier]);
      const foe = T.foe.split(' ')[0].replace(/의$/, '');
      this.say(`<b>${josaRo(T.virtue)}</b> ${josaEul(foe)} 이겼어요!`, 2300);
      this.burst(this.W * 0.7, this.h + 30, [...Z[this.zone].fl, '#ffffff'], 34, 0.1);
      await this.tween(380, (k) => { b.a = 1 - k; b.s = 1 - k * 0.5; }); this.boss = null;
      if (live()) await this.climb(last.from + last.pts, live);
      if (!live()) return;
      this.pose = 'happy'; this.pillar = 1; this.sfx('up');
      const z = this.zoneOf(this.score); if (z !== this.zone) { this.zone = z; this.text('zone', Z[z].name, this.W * 0.5, this.H * 0.34, 2400); }
      await this.wait(900); if (live()) { this.pose = null; this.busy = false; }
    }
    async shoot(x, up) {
      this.pose = 'cast0'; this.sfx('cast');
      await this.wait(130); this.pose = 'cast1';
      const b = { x: this.px * this.W + 16, h: this.h + 34, k: 0 }; this.bolts.push(b); const x0 = b.x, h0 = b.h;
      await this.tween(150, (k) => { b.k = k; b.x = x0 + (x - x0) * k; b.h = h0 + (this.h + up - h0) * k; });
      this.bolts.splice(this.bolts.indexOf(b), 1);
    }
    async climb(to, live) {
      const from = this.score, stops = [];
      for (let s = Math.floor(from / 10) * 10 + 10; s < to; s += 10) stops.push(s);
      stops.push(to); if (!this.rests.includes(to)) this.rests.push(to); if (this.rests.length > 4) this.rests.shift();
      const ms = Math.max(115, Math.min(330, 3000 / stops.length)); this.bloom = Math.max(this.bloom, from); this.climbing = true;
      for (const s of stops) {
        if (!live()) return;
        const x0 = this.px, h0 = this.h, x1 = s === to ? 0.3 : this.platX(s / 10), h1 = yOf(s); this.pose = 'jump'; this.sfx('jump');
        await this.tween(ms, (k) => { this.px = x0 + (x1 - x0) * k; this.h = h0 + (h1 - h0) * k; this.jump = Math.sin(k * Math.PI) * 13; });
        this.jump = 0; this.score = s; this.bloom = s; this.burst(this.px * this.W, h1 + 3, Z[this.zoneOf(s)].fl, 7, 0.05);
      }
      this.climbing = false; this.pose = null;
    }
    cheer(kind) { this.battle = false; this.mobs = []; this.pose = kind === 'lose' ? null : 'happy'; this.party = kind !== 'lose'; if (this.party) this.pillar = 1; }
    calmDown() { this.party = false; this.pose = null; this.run++; this.busy = false; this.boss = null; this.climbing = false; }

    update(dt) {
      this.t += dt / 1000;
      for (const w of this.tweens.slice()) { w.t += dt; const k = Math.min(1, w.t / w.ms); w.fn(k, w.arg); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.res(); } }
      this.lift = (this.lift || 0) + ((this.climbing ? -this.H * 0.14 : 0) - (this.lift || 0)) * Math.min(1, dt / 220);
      this.cam += (this.h - this.cam) * Math.min(1, dt / (this.climbing ? 110 : 160));
      if (this.quake) this.quake = Math.max(0, this.quake - dt / 60);
      this.pillar = Math.max(0, this.pillar - dt / 1100);
      for (let i = this.parts.length - 1; i >= 0; i--) { const p = this.parts[i]; p.l -= dt; p.vh -= 0.00016 * dt; p.x += p.vx * dt; p.h += p.vh * dt; if (p.l <= 0) this.parts.splice(i, 1); }
      if (this.boss && this.boss.fl > 0) this.boss.fl -= dt;
      if (this.party && Math.random() < dt / 260) this.burst(Math.random() * this.W, this.h + 40 + Math.random() * 90, ['#ffd451', '#ff8fae', '#7fd4ff', '#ffffff', '#a4e26c'], 10, 0.07);
      // 문제를 푸는 동안: 잡초를 하나씩 물리쳐요
      if (this.battle && !this.busy) {
        this.spawnIn -= dt;
        if (this.spawnIn <= 0 && !this.mobs.some((m) => !m.dead)) { this.mobs.push({ x: 0.62 + Math.random() * 0.24, up: 0, f: Math.random() * 9 }); this.spawnIn = 1500 + Math.random() * 1300; }
      }
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        if (m.dead) { m.dead += dt; if (m.dead > 260) this.mobs.splice(i, 1); continue; }
        m.up = Math.min(1, m.up + dt / 300); m.f += dt / 160; if (m.up >= 1) m.x -= dt * 0.00007;
        if (m.up >= 1 && !m.aim && !this.busy) { m.aim = 1; this.wait(350 + Math.random() * 500).then(() => { if (this.busy || m.dead) return; return this.shoot(m.x * this.W, 12).then(() => { if (!this.busy) this.pose = null; if (m.dead) return; m.dead = 1; this.sfx('pop'); this.burst(m.x * this.W, this.h + 14, ['#a4e26c', '#ffffff', '#ffd451', '#ff9ac8'], 12, 0.06); }); }); }
      }
    }

    draw() {
      const { g, W, H } = this; if (!W) return;
      const f = this.frac((this.cam / STEP) * 10), T = this.team;
      g.setTransform(1, 0, 0, 1, 0, this.quake ? Math.round(Math.sin(this.t * 70) * this.quake) : 0);
      // 하늘
      let k = 0; Z.forEach((z, i) => { if (f >= z.at - 0.035) k = i; });
      const mixT = k ? Math.min(1, (f - (Z[k].at - 0.035)) / 0.07) : 1, a = RGB[Math.max(0, k - 1)], b = RGB[k], top = lerp3(a.top, b.top, mixT), bot = lerp3(a.bot, b.bot, mixT);
      const bands = 22; for (let i = 0; i < bands; i++) { g.fillStyle = rgb(lerp3(top, bot, i / (bands - 1))); g.fillRect(0, Math.floor((i * H) / bands) - 7, W, Math.ceil(H / bands) + 14); }
      const night = k === 4 ? mixT : k === 5 ? 1 - mixT : 0, holy = k === 5 ? mixT : 0;
      if (night > 0) { for (let i = 0; i < 46; i++) { g.globalAlpha = night * (0.4 + 0.6 * Math.abs(Math.sin(this.t * (0.6 + hash(i, 3)) + i))); g.fillStyle = i % 5 ? '#ffffff' : '#ffe99a'; const x = Math.floor(hash(i, 1) * W), y = Math.floor(hash(i, 2) * H * 0.8); g.fillRect(x, y, 1, 1); if (i % 7 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } } g.globalAlpha = night; g.fillStyle = '#fff6d2'; this.disk(W * 0.8, H * 0.18, 13); g.fillStyle = rgb(top); this.disk(W * 0.8 + 6, H * 0.18 - 3, 11); g.globalAlpha = 1; }
      else { g.globalAlpha = 0.35 + holy * 0.2; g.fillStyle = '#ffffff'; this.disk(W * 0.82, H * 0.16, 17); g.globalAlpha = 0.9 - 0 * holy; g.fillStyle = holy > 0.3 ? '#fff9d0' : '#fff6b8'; this.disk(W * 0.82, H * 0.16, 12); g.globalAlpha = 1; }
      if (holy > 0.05) for (let i = 0; i < 6; i++) { g.globalAlpha = holy * 0.16; g.fillStyle = '#ffffff'; const x = W * 0.82, s = Math.sin(this.t * 0.2 + i) * 0.05, an = 1.7 + i * 0.27 + s; g.beginPath(); g.moveTo(x, H * 0.16); g.lineTo(x + Math.cos(an) * H * 1.6, H * 0.16 + Math.sin(an) * H * 1.6); g.lineTo(x + Math.cos(an + 0.1) * H * 1.6, H * 0.16 + Math.sin(an + 0.1) * H * 1.6); g.fill(); g.globalAlpha = 1; }
      // 언덕, 섬, 구름
      const hl = A.hills(320, 120), hyy = H * 0.8 - 92 + this.cam * 0.28; if (hyy < H) for (let x = 0; x < W; x += 320) g.drawImage(hl, x, Math.round(hyy));
      this.loop(0.22, 118, (i, y) => { if (hash(i, 21) < 0.25) return; const z = Math.max(0, Math.min(5, k)); g.globalAlpha = 0.75; g.drawImage(A.island(z, (i % 4) + 1), Math.round(hash(i, 22) * (W + 20) - 40), y); g.globalAlpha = 1; }, 120);
      this.loop(0.42, 64, (i, y) => { const w = [44, 62, 84][Math.floor(hash(i, 31) * 3)], sp = 2 + hash(i, 33) * 4, x = ((hash(i, 32) * (W + 90) + this.t * sp) % (W + 100)) - 90; g.globalAlpha = night ? 0.45 : 0.9; g.drawImage(A.cloud(w, Z[k].bot), Math.round(x), y); g.globalAlpha = 1; }, 30);
      // 땅
      const gy = Math.round(this.sy(0)); if (gy < H + 16) { g.drawImage(A.ground(Math.min(960, Math.ceil(W / 64) * 64), this.bloom > 0 || this.score > 0), 0, gy - 14); if (gy + 70 < H) { g.fillStyle = '#4a3326'; g.fillRect(0, gy + 70, W, H); } g.drawImage(A.tree(0, false), Math.round(W * 0.5 - 24), gy - 64); }
      // 발판
      const k0 = Math.max(1, Math.floor((this.cam - H) / STEP)), k1 = Math.ceil((this.cam + H) / STEP) + 1;
      for (let i = k0; i <= k1; i++) { if (this.rests.includes(i * 10)) continue; const w = [44, 52, 60][Math.floor(hash(i, 41) * 3)], s = A.platform(w, this.zoneOf(i * 10), i * 10 <= this.bloom, (i % 5) + 1), y = Math.round(this.sy(i * STEP)); g.drawImage(s, Math.round(this.platX(i) * W - s.width / 2), y - 14); }
      for (const r of this.rests) if (r > 0) { const y = Math.round(this.sy(yOf(r))), z = this.zoneOf(r), w = Math.min(W - 14, 172), on = r <= this.bloom || r === this.score; if (y > -30 && y < H + 70) { if (on) g.drawImage(A.tree(z, false), Math.round(W * 0.5 - 26), y - 64); g.drawImage(A.platform(w, z, on, 7), Math.round(W / 2 - w / 2 - 2), y - 14); } }
      const fy = this.sy(this.h);
      // 빛기둥
      if (this.pillar > 0) { const x = this.px * W, p = this.pillar; for (let i = 0; i < 3; i++) { g.globalAlpha = p * [0.25, 0.35, 0.6][i]; g.fillStyle = [A.TEAM[T].glow, '#fff3b0', '#ffffff'][i]; const w = [44, 28, 12][i] * (0.5 + p * 0.5); g.fillRect(Math.round(x - w / 2), 0, Math.round(w), Math.round(fy)); } g.globalAlpha = 1; }
      // 괴물
      for (const m of this.mobs) { const s = A.monster('weed', Math.floor(m.f) % 2), x = Math.round(m.x * W - s.width / 2), hh = Math.round(s.height * m.up); g.globalAlpha = m.dead ? Math.max(0, 1 - m.dead / 260) : 1; g.drawImage(s, 0, 0, s.width, hh, x, Math.round(fy) - hh + 1 - (m.dead ? Math.round(m.dead / 18) : 0), s.width, hh); g.globalAlpha = 1; }
      if (this.boss) { const o = this.boss, s = A.monster(o.t, Math.floor(this.t * 3) % 2), w = s.width * (2 - o.s), h = s.height * o.s, x = W * 0.7 + o.dx - w / 2, y = fy + 1 - h - o.dy; this.shadow(W * 0.7, fy, s.width * 0.4); g.globalAlpha = Math.max(0, o.a); g.drawImage(o.fl > 0 ? this.white(s) : s, Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.globalAlpha = 1; }
      this.drawKnight(fy);
      for (const o of this.bolts) this.cross(o.x, this.sy(o.h), 5 + Math.sin(o.k * 3.14) * 3);
      for (const p of this.parts) { const x = Math.round(p.x), y = Math.round(this.sy(p.h)); g.globalAlpha = Math.min(1, p.l / 300); g.fillStyle = p.c; if (p.k) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } else g.fillRect(x, y, 2, 2); } g.globalAlpha = 1;
      for (const p of this.petals) { const x = ((p.x + this.t * 0.012 * p.s + Math.sin(this.t + p.p) * 0.012) % 1) * W, y = (((p.y + this.t * 0.03 * p.s + (this.cam / H) * 0.9) % 1) + 1) % 1 * H; g.fillStyle = Z[k].fl[p.s > 1 ? 0 : 2]; g.fillRect(Math.round(x), Math.round(y), Math.sin(this.t * 3 + p.p) > 0 ? 2 : 1, 2); }
    }
    loop(par, gap, fn, pad) { const off = this.cam * par, i0 = Math.floor((off - pad) / gap), i1 = Math.ceil((off + this.H + pad) / gap); for (let i = Math.max(1, i0); i <= i1; i++) fn(i, Math.round(this.H * 0.7 + off - i * gap)); }
    disk(cx, cy, r) { for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); this.g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1); } }
    shadow(x, y, w) { const g = this.g; g.fillStyle = 'rgba(30,40,60,.28)'; g.fillRect(Math.round(x - w), Math.round(y), Math.round(w * 2), 2); g.fillRect(Math.round(x - w + 3), Math.round(y) - 1, Math.round(w * 2 - 6), 4); }
    white(s) { const c = this.tmp || (this.tmp = document.createElement('canvas')); c.width = s.width; c.height = s.height; const g = c.getContext('2d'); g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; return c; }
    cross(x, y, r) { const g = this.g; g.globalAlpha = 0.4; g.fillStyle = '#ffe99a'; this.disk(x, y, r + 5); g.globalAlpha = 1; g.fillStyle = '#ffd451'; g.fillRect(Math.round(x - 2), Math.round(y - r - 1), 5, Math.round(r * 2.4) + 2); g.fillRect(Math.round(x - r), Math.round(y - 3), Math.round(r * 2) + 1, 5); g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - 1), Math.round(y - r), 3, Math.round(r * 2.4)); g.fillRect(Math.round(x - r + 1), Math.round(y - 2), Math.round(r * 2) - 1, 3); }
    drawKnight(fy) {
      const { g, W, t, team } = this, x = this.px * W + this.kshake, blink = (t * 1000 + (team === 'B' ? 900 : 0)) % 3400 < 130;
      let pose = this.pose || (blink ? 'blink' : Math.floor(t * 2.2) % 2 ? 'idle1' : 'idle0');
      const hop = pose === 'happy' ? Math.abs(Math.sin(t * 6)) * (this.party ? 9 : 5) : 0, s = A.knight(team, pose), y = fy + 3 - s.height - this.jump - hop;
      if (!this.jump) this.shadow(x - 1, fy, 13);
      if (pose.startsWith('cast')) { g.globalAlpha = 0.35; g.fillStyle = '#fff3b0'; this.disk(x - 11, y + 36, 13); g.globalAlpha = 1; }
      const c = this.kc || (this.kc = document.createElement('canvas')); c.width = s.width; c.height = s.height; const q = c.getContext('2d'); q.drawImage(s, 0, 0);
      // 갑옷이 번쩍!
      const gl = ((t + (team === 'B' ? 1.3 : 0)) % 2.8) / 0.55;
      if (gl < 1) { q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(255,255,255,.7)'; const bx = -20 + gl * 90; q.beginPath(); q.moveTo(bx, 0); q.lineTo(bx + 7, 0); q.lineTo(bx - 13, 54); q.lineTo(bx - 20, 54); q.fill(); q.globalCompositeOperation = 'source-over'; }
      const kx = Math.round(x - s.width / 2 + 2), ky = Math.round(y); g.drawImage(c, kx, ky);
      const st = ((t * 0.9 + (team === 'B' ? 0.5 : 0)) % 1.7); if (st < 0.5) { const i = Math.floor(t * 0.9 / 1.7) % 4, [ax, ay] = [[10, 14], [33, 12], [16, 33], [27, 40]][i], r = Math.round(Math.sin(st * 6.28) * 4); if (r > 0) { g.fillStyle = '#ffffff'; g.fillRect(kx + ax - r, ky + ay, r * 2 + 1, 1); g.fillRect(kx + ax, ky + ay - r, 1, r * 2 + 1); if (r > 1) g.fillRect(kx + ax - 1, ky + ay - 1, 3, 3); } }
    }
  }
  window.GK_Garden = Garden;
})();
