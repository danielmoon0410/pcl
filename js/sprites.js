/* 깊은 숲 — 픽셀 그림 (캐릭터·괴물). 모두 코드로 그려요. */
(function () {
  'use strict';

  const OUT = '#16122a';

  // 작은 픽셀 붓
  class P {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); }
    ell(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x + 0.5 - cx) / (rx + 0.01), dy = (y + 0.5 - cy) / (ry + 0.01);
          if (dx * dx + dy * dy <= 1) this.px(x, y, c);
        }
    }
    tri(ax, ay, bx, by, cx, cy, c) {
      const minx = Math.floor(Math.min(ax, bx, cx)), maxx = Math.ceil(Math.max(ax, bx, cx));
      const miny = Math.floor(Math.min(ay, by, cy)), maxy = Math.ceil(Math.max(ay, by, cy));
      const s = (px, py, x1, y1, x2, y2) => (px - x2) * (y1 - y2) - (x1 - x2) * (py - y2);
      for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
        const qx = x + 0.5, qy = y + 0.5;
        const d1 = s(qx, qy, ax, ay, bx, by), d2 = s(qx, qy, bx, by, cx, cy), d3 = s(qx, qy, cx, cy, ax, ay);
        const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(neg && pos)) this.px(x, y, c);
      }
    }
    line(x0, y0, x1, y1, c) {
      x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) { this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    }
    // 이미 칠해진 곳만 다시 칠하기
    tint(fn) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.get(x, y); if (c) { const n = fn(x, y, c); if (n) this.d[y * this.w + x] = n; } } }
    canvas(outline = OUT) {
      const pad = outline ? 1 : 0, cv = document.createElement('canvas');
      cv.width = this.w + pad * 2; cv.height = this.h + pad * 2;
      const g = cv.getContext('2d');
      if (outline) {
        g.fillStyle = outline;
        for (let y = -1; y <= this.h; y++) for (let x = -1; x <= this.w; x++) {
          if (this.get(x, y)) continue;
          if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) g.fillRect(x + pad, y + pad, 1, 1);
        }
      }
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const c = this.get(x, y);
        if (c) { g.fillStyle = c; g.fillRect(x + pad, y + pad, 1, 1); }
      }
      return cv;
    }
  }

  // ---------- 사람 캐릭터 (오른쪽을 봐요) ----------
  // frame: 0 서 있기, 1·2 걷기, 3 공격
  const SKIN = { l: '#f4cfa6', d: '#d39b74' }, SKIN2 = { l: '#d9a77c', d: '#a9744f' };

  function human(o, frame) {
    const p = new P(22, 24);
    const sk = o.skin || SKIN, oy = o.short ? 3 : 0, X = 3;
    const hair = o.hair || '#4a2f22', hairD = o.hairD || '#2e1d16';
    const robe = o.robe, robeD = o.robeD, belt = o.belt || '#6b4a2b';
    const atk = frame === 3;

    // 날개 (뒤)
    if (o.wings) {
      const wc = o.wings, wd = o.wingsD || '#c9d6ea';
      p.ell(X + 1, 9 + oy, 3, 6, wc); p.ell(X + 0, 12 + oy, 2.5, 5, wc);
      p.line(X + 0, 5 + oy, X + 2, 16 + oy, wd); p.px(X - 1, 8 + oy, wc); p.px(X - 1, 11 + oy, wc);
    }
    // 망토 (뒤)
    if (o.cape) { p.rect(X + 1, 9 + oy, 3, 11 - oy, o.cape); p.rect(X + 1, 9 + oy, 1, 11 - oy, o.capeD || o.cape); }

    // 다리·발
    const legC = o.legs || '#3a3450', shoe = o.shoe || '#3b2a20';
    const feet = frame === 1 ? [[X + 2, X + 8]] : frame === 2 ? [[X + 4, X + 6]] : atk ? [[X + 1, X + 8]] : [[X + 3, X + 7]];
    const [fa, fb] = feet[0];
    if (o.body === 'tunic' || o.body === 'armor') { p.rect(fa, 17 + oy - (o.short ? 1 : 0), 2, 5 - oy + (o.short ? 1 : 0), legC); p.rect(fb, 17 + oy - (o.short ? 1 : 0), 2, 5 - oy + (o.short ? 1 : 0), legC); }
    else { p.rect(fa, 20, 2, 2, legC); p.rect(fb, 20, 2, 2, legC); }
    p.rect(fa - 0, 22, 3, 1, shoe); p.rect(fb, 22, 3, 1, shoe); p.px(fa + 2, 21, shoe); p.px(fb + 2, 21, shoe);

    // 몸통
    const top = 9 + oy, hem = o.body === 'robe' ? 19 : 16;
    for (let y = top; y <= hem; y++) {
      const wid = y === top ? 6 : y < top + 3 ? 8 : 8 + (y > hem - 3 && o.body === 'robe' ? 1 : 0);
      const x0 = X + 2 + (y === top ? 1 : 0) - (wid > 8 ? 1 : 0);
      p.rect(x0, y, wid, 1, robe);
      p.px(x0, y, robeD);
    }
    p.rect(X + 2, hem, 8 + (o.body === 'robe' ? 1 : 0), 1, robeD);
    if (o.body === 'armor') {
      p.rect(X + 3, top + 1, 6, 5, o.metal || '#dfe6ee'); p.rect(X + 3, top + 1, 1, 5, o.metalD || '#8f9bb0');
      p.rect(X + 4, top + 2, 4, 1, o.trim || '#f2c14e'); p.rect(X + 5, top + 1, 2, 4, o.trim || '#f2c14e');
    }
    if (o.stripes) { const st = o.stripes; for (let y = top + 1; y <= hem; y++) for (let x = X + 2; x <= X + 9; x++) if (p.get(x, y)) p.px(x, y, st[(x + y) % st.length]); }
    if (!o.noBelt) p.rect(X + 2, 13 + oy, 8, 1, belt);
    if (o.fur) p.tint((x, y, c) => (c === robe && (x + y * 3) % 5 === 0 ? robeD : null));

    // 방패 (뒤쪽 팔)
    if (o.shield) {
      const sc = o.shield;
      p.ell(X + 1.5, 13 + oy, 2.6, 3.6, sc); p.rect(X + 1, 11 + oy, 1, 5, o.shieldT || '#f2c14e'); p.rect(X, 12 + oy, 3, 1, o.shieldT || '#f2c14e');
    }

    // 머리
    const hx = X + 3, hy = 2 + oy;
    p.rect(hx, hy + 1, 6, 6, sk.l); p.rect(hx + 1, hy + 7, 4, 1, sk.l); p.px(hx + 6, hy + 4, sk.l);
    p.rect(hx, hy + 1, 1, 6, sk.d);
    p.px(hx + 5, hy + 6, sk.d);
    const eye = o.eye || '#1d1a2c';
    p.px(hx + 3, hy + 3, eye); p.px(hx + 5, hy + 3, eye);
    if (o.blush) { p.px(hx + 2, hy + 5, '#f29a9a'); }

    // 머리 모양
    const style = o.style || 'short';
    if (style === 'short' || style === 'curly' || style === 'crown') {
      p.rect(hx, hy, 6, 2, hair); p.rect(hx - 1, hy + 1, 2, 5, hair); p.px(hx + 6, hy + 1, hair); p.rect(hx - 1, hy + 5, 1, 1, hairD);
      if (style === 'curly') { p.px(hx, hy - 1, hair); p.px(hx + 2, hy - 1, hair); p.px(hx + 4, hy - 1, hair); p.px(hx - 2, hy + 3, hair); p.px(hx - 1, hy + 6, hair); }
      p.px(hx + 1, hy + 1, hairD);
    }
    if (style === 'long') {
      p.rect(hx, hy, 6, 2, hair); p.rect(hx - 2, hy + 1, 3, 10, hair); p.rect(hx - 2, hy + 1, 1, 10, hairD);
      for (let k = 0; k < 4; k++) p.px(hx - 2 + (k % 2), hy + 11 + (k > 1 ? 1 : 0), hair);
      p.px(hx + 6, hy + 1, hair);
    }
    if (style === 'veil' || style === 'tiara') {
      const v = o.veil, vd = o.veilD || v;
      p.rect(hx - 1, hy - 1, 8, 3, v); p.rect(hx - 2, hy + 1, 3, 10, v); p.rect(hx - 2, hy + 1, 1, 10, vd); p.px(hx + 6, hy + 2, v);
      p.rect(hx + 1, hy + 2, 4, 1, hair);
    }
    if (style === 'turban') {
      const v = o.veil, vd = o.veilD || v;
      p.rect(hx - 1, hy - 1, 8, 3, v); p.line(hx - 1, hy + 1, hx + 6, hy - 1, vd); p.rect(hx - 1, hy + 2, 2, 3, hair);
      p.px(hx + 3, hy - 2, o.gem || '#ff6f9c');
    }
    if (style === 'helmet') {
      const m = o.metal || '#dfe6ee', md = o.metalD || '#8f9bb0';
      p.rect(hx - 1, hy - 1, 8, 3, m); p.rect(hx - 1, hy + 1, 2, 6, m); p.rect(hx - 1, hy + 1, 1, 6, md); p.px(hx + 6, hy + 1, m);
      p.rect(hx, hy - 1, 6, 1, md);
      p.rect(hx + 2, hy - 3, 2, 2, o.plume || '#e04848'); p.px(hx + 1, hy - 4, o.plume || '#e04848'); p.px(hx, hy - 4, o.plume || '#e04848');
    }
    if (style === 'hood') {
      const v = o.veil, vd = o.veilD || v;
      p.rect(hx - 1, hy - 1, 8, 2, v); p.rect(hx - 2, hy, 3, 9, v); p.rect(hx - 2, hy, 1, 9, vd); p.px(hx + 6, hy + 1, v); p.px(hx + 6, hy, v);
    }
    if (style === 'crown' || style === 'tiara') {
      const g = '#f2c14e';
      if (style === 'crown') { p.rect(hx, hy - 1, 6, 1, g); p.px(hx, hy - 2, g); p.px(hx + 2, hy - 2, g); p.px(hx + 4, hy - 2, g); p.px(hx + 2, hy - 1, '#e04848'); }
      else { p.rect(hx + 1, hy - 1, 4, 1, g); p.px(hx + 3, hy - 2, g); p.px(hx + 3, hy - 1, '#5fd4ff'); }
    }
    if (o.halo) { p.rect(hx + 1, hy - 3, 4, 1, '#ffe07a'); }
    // 수염
    if (o.beard) {
      const b = o.beard;
      if (o.beardLen === 'long') { p.rect(hx + 1, hy + 5, 6, 3, b); p.rect(hx + 2, hy + 8, 4, 2, b); p.px(hx + 3, hy + 10, b); p.px(hx + 4, hy + 5, sk.d); }
      else { p.rect(hx + 1, hy + 5, 6, 2, b); p.rect(hx + 2, hy + 7, 4, 1, b); p.px(hx + 4, hy + 5, sk.d); }
    }

    // 앞팔 + 들고 있는 것
    const ac = o.arm || robe;
    if (atk) {
      p.rect(X + 8, 10 + oy, 5, 2, ac); p.px(X + 13, 10 + oy, sk.l); p.px(X + 13, 11 + oy, sk.l);
      drawItem(p, o.item, X + 13, 10 + oy, true, o);
    } else {
      p.rect(X + 8, 10 + oy, 2, 4, ac); p.px(X + 8, 10 + oy, robeD);
      p.px(X + 10, 13 + oy, sk.l); p.px(X + 9, 14 + oy, sk.l);
      drawItem(p, o.item, X + 10, 13 + oy, false, o);
    }
    return p;
  }

  function drawItem(p, it, hx, hy, atk, o) {
    if (!it) return;
    const wood = '#8a5a34', woodD = '#5e3b22', steel = '#e8eef6', steelD = '#9aa6ba', gold = '#f2c14e', goldD = '#b8862b';
    switch (it) {
      case 'sword': case 'flame':
        if (atk) {
          const b = it === 'flame' ? ['#ffe07a', '#ff9a3c', '#ff5a3c'] : [steel, steelD];
          p.rect(hx + 1, hy - 1, 1, 3, gold);
          for (let i = 0; i < 7; i++) { p.px(hx + 2 + i, hy, b[i % b.length]); p.px(hx + 2 + i, hy + 1, it === 'flame' ? b[(i + 1) % 3] : steelD); }
          if (it === 'flame') { p.px(hx + 4, hy - 1, '#ffe07a'); p.px(hx + 7, hy - 1, '#ff9a3c'); }
        } else {
          p.rect(hx - 1, hy - 1, 3, 1, gold);
          const b = it === 'flame' ? ['#ffe07a', '#ff9a3c', '#ff5a3c'] : null;
          for (let i = 0; i < 8; i++) { p.px(hx, hy - 2 - i, b ? b[i % 3] : steel); p.px(hx + 1, hy - 2 - i, b ? b[(i + 1) % 3] : steelD); }
          if (b) { p.px(hx - 1, hy - 6, '#ffe07a'); p.px(hx + 2, hy - 8, '#ff9a3c'); }
        }
        break;
      case 'staff':
        if (atk) { p.line(hx, hy + 1, hx + 8, hy - 1, wood); p.px(hx + 8, hy - 2, wood); }
        else { p.rect(hx + 1, hy - 11, 1, 20 - (hy - 13), wood); p.px(hx, hy - 11, wood); p.px(hx - 1, hy - 10, wood); p.px(hx + 1, hy - 11, woodD); }
        break;
      case 'sling':
        if (atk) { p.line(hx, hy, hx + 5, hy - 1, '#c9a46a'); p.rect(hx + 6, hy - 2, 2, 2, '#8d93a3'); }
        else { p.line(hx, hy, hx, hy + 4, '#c9a46a'); p.rect(hx - 1, hy + 4, 2, 2, '#8d93a3'); }
        break;
      case 'tablets':
        p.rect(hx - 6, hy - 4, 5, 5, '#b9c1cc'); p.rect(hx - 6, hy - 4, 1, 5, '#8a93a1'); p.px(hx - 4, hy - 3, '#6d7584'); p.px(hx - 2, hy - 3, '#6d7584'); p.px(hx - 4, hy - 1, '#6d7584'); p.px(hx - 2, hy - 1, '#6d7584');
        drawItem(p, 'staff', hx, hy, atk, o); break;
      case 'scroll':
        p.rect(hx, hy - 1, 2, 4, '#f3e6c4'); p.px(hx, hy - 1, '#c8a86a'); p.px(hx + 1, hy + 2, '#c8a86a'); break;
      case 'dove':
        if (atk) { p.ell(hx + 4, hy - 2, 2, 1.2, '#ffffff'); p.px(hx + 3, hy - 4, '#ffffff'); p.px(hx + 6, hy - 2, '#f2a33c'); }
        else { p.ell(hx + 1, hy - 2, 2, 1.3, '#ffffff'); p.px(hx, hy - 4, '#ffffff'); p.px(hx + 3, hy - 2, '#f2a33c'); p.px(hx + 2, hy - 3, OUT); }
        break;
      case 'sheaves':
        for (let i = 0; i < 4; i++) p.line(hx - 1 + i, hy + 3, hx - 2 + i * 2, hy - 6, i % 2 ? '#e0b64a' : '#f6d77a');
        p.rect(hx - 1, hy, 4, 1, '#a0742f'); break;
      case 'fish':
        p.line(hx, hy, hx, hy + 2, '#c9a46a'); p.ell(hx, hy + 4.5, 1.6, 2.6, '#b8d4ec'); p.px(hx - 1, hy + 7, '#b8d4ec'); p.px(hx + 1, hy + 7, '#b8d4ec'); p.px(hx, hy + 3, OUT); break;
      case 'bag':
        p.ell(hx + 0.5, hy + 2, 2, 2, '#9a6a3a'); p.px(hx, hy, '#f2c14e'); p.px(hx + 1, hy + 2, '#f2c14e'); break;
      case 'cloth':
        p.rect(hx - 1, hy - 1, 3, 5, '#8e44c9'); p.rect(hx - 1, hy - 1, 1, 5, '#5f2a8f'); p.px(hx + 1, hy + 4, '#8e44c9'); break;
      case 'palm':
        p.line(hx, hy + 2, hx + 1, hy - 8, '#3f8f45'); for (let i = 0; i < 4; i++) { p.px(hx + 2, hy - 6 + i * 2, '#5fbf5a'); p.px(hx - 1, hy - 5 + i * 2, '#5fbf5a'); }
        break;
      case 'scepter':
        if (atk) { p.line(hx, hy, hx + 6, hy - 1, gold); p.rect(hx + 6, hy - 3, 2, 2, gold); }
        else { p.rect(hx, hy - 7, 1, 10, goldD); p.rect(hx - 1, hy - 9, 3, 2, gold); p.px(hx, hy - 9, '#ff6f9c'); }
        break;
      case 'trumpet':
        p.line(hx - 2, hy - 7, hx + 4, hy - 9, gold); p.rect(hx + 4, hy - 11, 2, 4, gold); p.px(hx + 4, hy - 10, goldD); break;
      case 'jaw':
        if (atk) { p.line(hx, hy, hx + 6, hy - 2, '#f1ead8'); p.px(hx + 6, hy - 3, '#f1ead8'); p.px(hx + 3, hy - 2, '#f1ead8'); }
        else { p.line(hx, hy - 5, hx + 1, hy + 2, '#f1ead8'); p.px(hx + 2, hy - 5, '#f1ead8'); p.px(hx + 2, hy - 4, '#f1ead8'); }
        break;
    }
  }

  // ---------- 동물·사물 캐릭터 ----------
  function lamb(frame, grey) {
    const p = new P(20, 16), w = grey ? '#c9ccd6' : '#fbfbf5', wd = grey ? '#9a9fb0' : '#d9d6c8', face = grey ? '#5d6070' : '#3b3340';
    const lg = frame === 1 ? [3, 13] : frame === 2 ? [5, 11] : [4, 12];
    p.rect(lg[0], 11, 2, 4, face); p.rect(lg[0] + 3, 11, 2, 4, face); p.rect(lg[1] - 3, 11, 2, 4, face); p.rect(lg[1], 11, 2, 4, face);
    p.ell(9, 8, 7, 4.5, w); for (let i = 0; i < 6; i++) p.ell(4 + i * 2.2, 4.6 + (i % 2), 1.8, 1.6, w);
    p.tint((x, y, c) => (y > 10 && c === w ? wd : null));
    const hx = frame === 3 ? 16 : 15;
    p.ell(hx, 6, 2.6, 3, face); p.ell(hx - 1, 3.5, 2, 1.5, w); p.px(hx - 3, 5, face); p.rect(hx - 4, 5, 2, 1, face);
    p.px(hx + 1, 6, '#ffffff'); p.px(hx + 1, 6, grey ? '#ffffff' : '#ffffff');
    if (grey) { p.rect(5, 6, 4, 1, '#f2f2f2'); p.px(6, 5, '#e05b5b'); p.px(hx + 1, 8, '#7fc8ff'); }
    else p.rect(8, 2, 3, 1, '#ffe07a');
    return p;
  }
  function raven(frame) {
    const p = new P(18, 16), b = '#2b2b40', bd = '#1b1b2b', hl = '#4a4f78';
    const up = frame === 1 || frame === 3;
    p.ell(8, 9, 5, 3.5, b); p.ell(13, 6, 3, 2.6, b); p.tri(15, 5, 18, 6, 15, 7.4, '#f2a33c');
    p.px(13, 5, '#ffffff'); p.tri(4, 9, 0, 7, 0, 11, bd);
    if (up) p.tri(6, 8, 10, 8, 7, 1, hl); else p.tri(5, 9, 11, 9, 8, 14, hl);
    p.rect(8, 12, 1, 3, '#f2a33c'); p.rect(10, 12, 1, 3, '#f2a33c');
    p.rect(16, 7, 2, 2, '#e6c07a');
    return p;
  }
  function bush(frame) {
    const p = new P(18, 24), f = ['#ffe07a', '#ffb347', '#ff7a3c', '#ff5a3c'];
    const sh = frame % 2;
    p.ell(9, 17, 7, 5, '#4c7a3a'); p.ell(5, 15, 3, 3, '#5f9a48'); p.ell(13, 15, 3, 3, '#5f9a48');
    p.rect(8, 21, 2, 3, '#6b4a2b');
    for (let i = 0; i < 5; i++) {
      const x = 3 + i * 3, h = 6 + ((i * 7 + sh * 3) % 5);
      p.tri(x - 2, 16, x + 2, 16, x + (sh ? 1 : -1) * (i % 2 ? 1 : 0), 16 - h, f[(i + sh) % 4]);
      p.tri(x - 1, 16, x + 1, 16, x, 16 - h + 3, f[0]);
    }
    return p;
  }
  function lion(frame) {
    const p = new P(26, 20), y = '#e9b44c', yd = '#b9822e', m = '#a5552a', md = '#7a3a1e';
    const lg = frame === 1 ? [5, 17] : frame === 2 ? [8, 14] : [6, 16];
    p.rect(lg[0], 14, 3, 5, yd); p.rect(lg[0] + 4, 14, 3, 5, y); p.rect(lg[1] - 3, 14, 3, 5, yd); p.rect(lg[1], 14, 3, 5, y);
    p.ell(11, 12, 8, 4, y); p.line(2, 10, 4, 12, y); p.ell(1.5, 8.5, 1.5, 2, m);
    p.ell(19, 9.5, 5.5, 6, m); p.ell(18, 9, 4.5, 5, md);
    p.ell(21, 10, 3.3, 3.3, y); p.rect(22, 11, 3, 2, '#f3d38a'); p.px(24, 11, '#3b2a20'); p.px(21, 9, '#3b2a20');
    p.rect(17, 2, 5, 1, '#f2c14e'); p.px(17, 1, '#f2c14e'); p.px(19, 1, '#f2c14e'); p.px(21, 1, '#f2c14e'); p.px(19, 2, '#e04848');
    if (frame === 3) { p.px(25, 13, '#ffffff'); p.px(23, 13, '#ffffff'); }
    return p;
  }
  function donkey(frame) {
    const p = new P(24, 20), g = '#9b97a8', gd = '#6f6b7e', b = '#e6e2ee';
    const lg = frame === 1 ? [5, 16] : frame === 2 ? [8, 13] : [6, 15];
    p.rect(lg[0], 12, 2, 7, gd); p.rect(lg[0] + 3, 12, 2, 7, g); p.rect(lg[1] - 2, 12, 2, 7, gd); p.rect(lg[1] + 1, 12, 2, 7, g);
    p.ell(11, 10, 8, 4, g); p.rect(5, 11, 13, 2, b); p.line(3, 8, 1, 13, gd);
    p.tri(16, 9, 19, 3, 21, 9, g); p.ell(20, 8, 3, 2.5, g); p.rect(20, 8, 4, 3, g); p.rect(22, 9, 2, 2, b);
    p.tri(17, 4, 16, -2, 18.5, 3, g); p.tri(19, 3, 19.5, -3, 21, 3, gd);
    p.px(21, 7, '#1d1a2c'); p.rect(9, 6, 5, 2, '#c23a3a'); p.px(11, 6, '#f2c14e');
    return p;
  }
  function whale(frame) {
    const p = new P(28, 16), b = '#4a7fd1', bd = '#335fa6', w = '#dbe9ff';
    const t = frame === 1 || frame === 3 ? -1 : 1;
    p.ell(14, 9, 11, 5.5, b); p.tri(3, 9, 0, 4 + t, 0, 14 + t, b); p.ell(16, 12, 8, 2.5, w);
    p.px(21, 7, '#1d1a2c'); p.px(22, 7, '#ffffff');
    p.line(18, 11, 25, 11, bd); p.tri(11, 12, 14, 12, 12, 16, bd);
    p.rect(15, 1, 1, 3, '#9fd6ff'); p.px(14, 0, '#9fd6ff'); p.px(16, 0, '#9fd6ff');
    return p;
  }

  // ---------- 괴물 (왼쪽을 봐요) ----------
  const MON = {
    c: (f) => { // 눈 슬라임
      const p = new P(18, 13), w = '#f4f9ff', s = '#b7cde8';
      const sq = f === 1 ? 1 : 0;
      p.ell(9, 9 + sq * 0.5, 8 + sq, 6 - sq, w); p.rect(0, 12, 18, 1, null);
      p.tint((x, y, c) => (y >= 10 ? s : null));
      p.ell(6, 6, 1.5, 1, '#ffffff');
      p.rect(5, 6 + sq, 1, 2, '#1d2340'); p.rect(8, 6 + sq, 1, 2, '#1d2340'); p.px(4, 9, '#ffb3c7'); p.px(9, 9, '#ffb3c7');
      p.px(6, 9, '#5b6b8c'); p.px(7, 9, '#5b6b8c');
      p.tri(10, 4 + sq, 12, 4 + sq, 11, 0 + sq, '#8fe3ff'); p.px(11, 2 + sq, '#e6fbff');
      return p;
    },
    x: (f) => { // 꾀 많은 눈여우
      const p = new P(24, 15), o = '#f08a3c', od = '#b85a22', w = '#fff4e6';
      const lg = f === 1 ? 1 : 0;
      p.ell(19, 6, 4, 3, o); p.ell(21, 4, 2.2, 2.2, w);
      p.ell(12, 9, 6.5, 3.2, o); p.ell(12, 11, 4.5, 1.2, w);
      p.rect(7 + lg, 11, 2, 3, od); p.rect(10 - lg, 11, 2, 3, o); p.rect(14 + lg, 11, 2, 3, od); p.rect(17 - lg, 11, 2, 3, o);
      p.rect(7 + lg, 14, 2, 1, w); p.rect(10 - lg, 14, 2, 1, w); p.rect(14 + lg, 14, 2, 1, w); p.rect(17 - lg, 14, 2, 1, w);
      p.ell(5.5, 6.5, 3.4, 3, o); p.tri(0, 8, 4, 6, 5, 9.5, w); p.px(0, 8, '#1d1a2c');
      p.tri(3, 4, 4, 0, 6, 4, o); p.tri(6, 4, 8, 0.5, 9, 5, od); p.px(4, 2, '#3b2030');
      p.rect(3, 6, 2, 1, '#1d1a2c'); p.px(4, 5, '#fff4e6');
      return p;
    },
    s: (f) => { // 서리 늑대
      const p = new P(30, 19), g = '#a9b8d6', gd = '#6e7fa6', m = '#dbe6f7', e = '#5fe8ff';
      const lg = f === 1 ? 1 : 0;
      p.ell(25, 8, 4.5, 2.2, g); p.ell(28, 6, 2, 1.8, m);
      p.ell(16, 10, 8.5, 4.2, g); p.tint((x, y, c) => (y >= 12 && c === g ? gd : null));
      p.rect(9 + lg, 12, 3, 6, gd); p.rect(13 - lg, 12, 3, 6, g); p.rect(19 + lg, 12, 3, 6, gd); p.rect(22 - lg, 12, 3, 6, g);
      p.ell(9, 8, 4.5, 5.5, m);
      p.ell(6, 6, 3.6, 3.4, g); p.rect(0, 6, 5, 3, g); p.rect(0, 8, 5, 1, m); p.px(0, 6, '#1d1a2c');
      p.px(1, 9, '#ffffff'); p.px(3, 9, '#ffffff');
      p.tri(5, 3, 6, -1, 8, 3, g); p.tri(8, 3, 10, 0, 10, 5, gd);
      p.rect(4, 5, 2, 1, e); p.px(5, 4, '#1d1a2c');
      for (let i = 0; i < 4; i++) p.tri(12 + i * 3, 6.5, 14 + i * 3, 6.5, 13 + i * 3, 4.5, '#d7f4ff');
      return p;
    },
    r: (f) => { // 얼음 곰
      const p = new P(34, 24), w = '#eef3fb', wd = '#b4c3da', e = '#ff4d5e';
      const lg = f === 1 ? 1 : 0;
      p.ell(19, 12, 12.5, 8, w); p.ell(22, 7, 7, 4, w);
      p.tint((x, y, c) => (y >= 16 ? wd : null));
      p.rect(9 + lg, 16, 5, 7, wd); p.rect(15 - lg, 17, 5, 6, w); p.rect(23 + lg, 16, 5, 7, wd); p.rect(28 - lg, 17, 4, 6, w);
      for (const x of [9 + lg, 15 - lg, 23 + lg, 28 - lg]) { p.px(x, 23, '#3b3a50'); p.px(x + 2, 23, '#3b3a50'); }
      p.ell(7, 12, 6, 5, w); p.ell(3, 14, 3.5, 2.5, w); p.px(0, 13, '#1d1a2c'); p.px(1, 13, '#1d1a2c');
      p.ell(6, 7.5, 1.6, 1.6, w); p.ell(10, 7.5, 1.6, 1.6, wd);
      p.rect(4, 11, 2, 1, e); p.px(5, 10, '#ffb3bb');
      p.px(2, 16, '#ffffff'); p.px(4, 16, '#ffffff');
      for (let i = 0; i < 5; i++) p.tri(14 + i * 3.5, 4.5 - (i % 2), 16.5 + i * 3.5, 4.5 - (i % 2), 15.2 + i * 3.5, 0.5 + (i % 2), i % 2 ? '#9fe6ff' : '#d7f7ff');
      return p;
    },
    d: (f) => { // 얼음 거인
      const p = new P(30, 36), ic = '#9fd0f2', icd = '#5f8fc4', icl = '#e3f5ff', v = '#b38cff';
      const sw = f === 1 ? 1 : 0;
      p.rect(9, 25, 6, 11, icd); p.rect(17, 25, 6, 11, ic); p.rect(8, 33, 8, 3, icd); p.rect(16, 33, 8, 3, ic);
      p.rect(6, 12, 20, 14, ic); p.rect(6, 12, 3, 14, icd); p.ell(16, 13, 10, 3, ic);
      p.tri(8, 12, 12, 12, 9, 5, v); p.tri(21, 12, 25, 12, 24, 4, v); p.tri(14, 12, 17, 12, 16, 7, '#d8c4ff');
      p.rect(10, 3, 10, 9, ic); p.rect(10, 3, 2, 9, icd); p.rect(9, 5, 12, 2, icd);
      p.rect(11, 7, 2, 1, v); p.rect(15, 7, 2, 1, v); p.px(11, 7, '#ffffff'); p.px(15, 7, '#ffffff');
      p.rect(12, 10, 5, 1, '#3b4a78');
      p.rect(0, 13 - sw * 3, 6, 6, ic); p.rect(0, 19 - sw * 3, 5, 9, icd); p.rect(-1, 27 - sw * 3, 7, 4, ic);
      p.rect(24, 14, 5, 13, icd); p.rect(24, 26, 6, 4, ic);
      p.tint((x, y, c) => ((x * 7 + y * 3) % 11 === 0 && c === ic ? icl : null));
      p.rect(13, 16, 5, 5, v); p.rect(14, 17, 3, 3, '#e8dcff');
      return p;
    },
    l: (f) => { // 서리 용
      const p = new P(54, 40), b = '#8fd3ff', bd = '#4d8fd1', be = '#e6f7ff', wm = '#bfe6ff', g = '#ffd45e';
      const fl = f === 1 ? 2 : 0;
      // 날개
      p.tri(26, 20, 22, 0 + fl, 44, 3 + fl, wm); p.tri(26, 20, 44, 3 + fl, 50, 16 + fl, wm);
      p.line(26, 20, 22, 0 + fl, bd); p.line(26, 20, 44, 3 + fl, bd); p.line(26, 20, 50, 16 + fl, bd);
      p.line(33, 13, 36, 2 + fl, '#9cc8ee'); p.line(38, 16, 47, 9 + fl, '#9cc8ee');
      // 꼬리
      p.ell(43, 30, 5, 3.4, b); p.ell(48, 27, 3.2, 2.4, b); p.ell(51, 23.5, 2, 2, b); p.tri(50, 22, 54, 18, 53, 23, g);
      // 몸
      p.ell(31, 27, 12.5, 7.5, b); p.ell(31, 31, 9, 3, be);
      p.rect(23, 31, 5, 8, bd); p.rect(34, 31, 5, 8, b); p.px(23, 38, g); p.px(25, 38, g); p.px(34, 38, g); p.px(36, 38, g);
      // 목
      p.ell(21, 21, 4.5, 5, b); p.ell(17, 16, 4, 4.5, b); p.ell(14, 12, 3.6, 3.8, b); p.ell(19, 20, 2.2, 4, be);
      // 머리
      p.ell(9, 10, 6, 4.6, b); p.rect(0, 10, 8, 4, b); p.rect(0, 13, 7, 1, be); p.px(0, 10, '#1d2a4a'); p.px(1, 10, bd);
      p.px(2, 14, '#ffffff'); p.px(4, 14, '#ffffff'); p.px(6, 14, '#ffffff');
      p.rect(7, 8, 3, 1, g); p.px(8, 7, '#fff6c9');
      p.line(11, 7, 17, 1, be); p.line(12, 7, 18, 2, be); p.line(9, 6, 12, 0, be);
      for (let i = 0; i < 6; i++) p.tri(19 + i * 4, 20 - (i < 2 ? 3 - i : 0), 21 + i * 4, 20 - (i < 2 ? 3 - i : 0), 20 + i * 4, 16.5 - (i < 2 ? 3 - i : 0), g);
      p.tint((x, y, c) => (c === b && y > 30 && x > 22 ? bd : null));
      return p;
    },
  };

  // ---------- 캐릭터 목록 ----------
  const H = (o) => (f) => human(o, f);
  const CHARS = [
    { id: 'knight', name: '기사', cat: 'start', cond: '처음부터', test: () => true,
      draw: H({ body: 'armor', style: 'helmet', robe: '#3b6fd8', robeD: '#29509e', cape: '#e04848', capeD: '#a82e3a', legs: '#3b3f5c', item: 'sword', shield: '#3b6fd8', arm: '#dfe6ee' }) },
    { id: 'shepherd', name: '목동 다윗', cat: 'start', cond: '처음부터', test: () => true,
      draw: H({ body: 'tunic', style: 'curly', hair: '#a5552a', hairD: '#7a3a1e', robe: '#c9a46a', robeD: '#9a7a46', belt: '#6b4a2b', legs: SKIN.l, item: 'sling', blush: true }) },
    { id: 'lydia', name: '루디아', cat: 'start', cond: '첫 여정 마치기', test: (s) => s.daysPlayed >= 1,
      draw: H({ body: 'robe', style: 'veil', veil: '#b06ad9', veilD: '#7e43a8', robe: '#8e44c9', robeD: '#5f2a8f', belt: '#f2c14e', item: 'cloth' }) },

    { id: 'lamb', name: '어린양', cat: 'days', cond: '2일 참여', test: (s) => s.daysPlayed >= 2, draw: (f) => lamb(f) },
    { id: 'raven', name: '엘리야의 까마귀', cat: 'days', cond: '5일 참여', test: (s) => s.daysPlayed >= 5, draw: raven },
    { id: 'bush', name: '떨기나무 불꽃', cat: 'days', cond: '10일 참여', test: (s) => s.daysPlayed >= 10, draw: bush },
    { id: 'noah', name: '노아', cat: 'days', cond: '40일 참여', test: (s) => s.daysPlayed >= 40,
      draw: H({ body: 'robe', style: 'short', hair: '#e8e6ef', hairD: '#b9b6c6', beard: '#f2f1f6', beardLen: 'long', robe: '#7a5a3a', robeD: '#57402a', item: 'dove' }) },

    { id: 'zacchaeus', name: '삭개오', cat: 'streak', cond: '3일 연속', test: (s) => s.bestStreak >= 3,
      draw: H({ body: 'robe', short: true, style: 'short', hair: '#2b2333', robe: '#3f9a5a', robeD: '#2a6e3f', belt: '#f2c14e', item: 'bag' }) },
    { id: 'angel', name: '천사', cat: 'streak', cond: '7일 연속', test: (s) => s.bestStreak >= 7,
      draw: H({ body: 'robe', style: 'short', hair: '#f6d77a', hairD: '#d6a83e', robe: '#f6f8ff', robeD: '#c9d3ea', belt: '#f2c14e', wings: '#ffffff', halo: true, item: 'trumpet' }) },
    { id: 'samson', name: '삼손', cat: 'streak', cond: '14일 연속', test: (s) => s.bestStreak >= 14,
      draw: H({ body: 'tunic', style: 'long', hair: '#2b2333', hairD: '#17121f', robe: '#a0662f', robeD: '#74461e', legs: SKIN2.l, skin: SKIN2, item: 'jaw', noBelt: false }) },
    { id: 'joseph', name: '요셉', cat: 'streak', cond: '21일 연속', test: (s) => s.bestStreak >= 21,
      draw: H({ body: 'robe', style: 'short', hair: '#2b2333', robe: '#e04848', robeD: '#a82e3a', stripes: ['#e04848', '#f2c14e', '#3f9a5a', '#3b6fd8', '#8e44c9'], belt: '#6b4a2b', item: 'scroll' }) },
    { id: 'lion', name: '유다의 사자', cat: 'streak', cond: '30일 연속', test: (s) => s.bestStreak >= 30, draw: lion },
    { id: 'elijah', name: '엘리야', cat: 'streak', cond: '50일 연속', test: (s) => s.bestStreak >= 50,
      draw: H({ body: 'robe', style: 'hood', veil: '#8a5a34', veilD: '#5e3b22', beard: '#d9d6e2', beardLen: 'long', robe: '#8a5a34', robeD: '#5e3b22', fur: true, belt: '#3b2a20', item: 'staff' }) },

    { id: 'lostsheep', name: '길 잃은 양', cat: 'score', cond: '60점 밑으로 마치기', test: (s) => s.lowRun, draw: (f) => lamb(f, true) },
    { id: 'deborah', name: '드보라', cat: 'score', cond: '400점 넘기기', test: (s) => s.best >= 400,
      draw: H({ body: 'robe', style: 'veil', veil: '#3f9a5a', veilD: '#2a6e3f', robe: '#e9d9b0', robeD: '#b9a67a', belt: '#3f9a5a', item: 'palm' }) },
    { id: 'solomon', name: '솔로몬', cat: 'score', cond: '500점 넘기기', test: (s) => s.best >= 500,
      draw: H({ body: 'robe', style: 'crown', hair: '#2b2333', beard: '#2b2333', robe: '#c23a3a', robeD: '#8e2430', belt: '#f2c14e', item: 'scepter' }) },

    { id: 'ruth', name: '룻', cat: 'rare', cond: '할렐루야 이상 5개', test: (s) => s.hplus >= 5,
      draw: H({ body: 'robe', style: 'veil', veil: '#e9b44c', veilD: '#b9822e', robe: '#a5552a', robeD: '#7a3a1e', belt: '#e9d9b0', item: 'sheaves' }) },
    { id: 'esther', name: '에스더', cat: 'rare', cond: '할렐루야 이상 25개', test: (s) => s.hplus >= 25,
      draw: H({ body: 'robe', style: 'tiara', veil: '#5fa9ff', veilD: '#3b6fd8', robe: '#3b6fd8', robeD: '#29509e', belt: '#f2c14e', item: 'scepter' }) },
    { id: 'daniel', name: '다니엘', cat: 'rare', cond: '영광 이상 5개', test: (s) => s.gplus >= 5,
      draw: H({ body: 'robe', style: 'turban', veil: '#f3e6c4', veilD: '#c8a86a', hair: '#2b2333', robe: '#2f7f8f', robeD: '#1f5a66', belt: '#f2c14e', item: 'scroll' }) },
    { id: 'moses', name: '모세', cat: 'rare', cond: '기적 이상 5개', test: (s) => s.mplus >= 5,
      draw: H({ body: 'robe', style: 'hood', veil: '#c23a3a', veilD: '#8e2430', beard: '#f2f1f6', beardLen: 'long', robe: '#e9d9b0', robeD: '#b9a67a', belt: '#c23a3a', item: 'tablets' }) },
    { id: 'donkey', name: '발람의 나귀', cat: 'rare', cond: '계시 3개', test: (s) => s.rev >= 3, draw: donkey },
    { id: 'whale', name: '요나의 큰 물고기', cat: 'rare', cond: '계시 10개', test: (s) => s.rev >= 10, draw: whale },

    { id: 'peter', name: '어부 베드로', cat: 'friends', cond: '파티 10번', test: (s) => s.party >= 10,
      draw: H({ body: 'tunic', style: 'short', hair: '#5a3b2a', beard: '#5a3b2a', robe: '#4a6a8a', robeD: '#33506e', legs: SKIN2.l, skin: SKIN2, item: 'fish' }) },
    { id: 'cherub', name: '그룹 (케루빔)', cat: 'friends', cond: '???', hint: '숲 가장 깊은 곳에 숨어 있어요', test: (s) => s.heart,
      draw: H({ body: 'armor', style: 'short', hair: '#f6d77a', hairD: '#d6a83e', robe: '#f2c14e', robeD: '#b8862b', metal: '#ffe9a6', metalD: '#d6a83e', trim: '#ffffff', wings: '#fff3c4', wingsD: '#f2c14e', legs: '#b8862b', item: 'flame', halo: true }) },
  ];
  const CATS = [
    ['start', '처음 동료'], ['days', '참여한 날'], ['streak', '연속 기록'], ['score', '점수'], ['rare', '희귀한 답'], ['friends', '친구와 비밀'],
  ];

  // ---------- 캐시 ----------
  const cache = new Map();
  function sprite(key, make) { if (!cache.has(key)) cache.set(key, make().canvas()); return cache.get(key); }
  function charSprite(id, frame) {
    const ch = CHARS.find((c) => c.id === id) || CHARS[0];
    return sprite('ch:' + ch.id + ':' + frame, () => ch.draw(frame));
  }
  function monsterSprite(t, frame) { return sprite('m:' + t + ':' + frame, () => MON[t](frame)); }
  // 잠긴 캐릭터는 실루엣
  function silhouette(id) {
    return sprite('sil:' + id, () => {
      const ch = CHARS.find((c) => c.id === id); const p = ch.draw(0);
      p.tint(() => '#2a2440'); return p;
    });
  }

  window.PCL_SPRITES = { P, CHARS, CATS, charSprite, monsterSprite, silhouette };
})();
