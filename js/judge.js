/* 깊은 숲 — 답 판정 */
(function () {
  'use strict';
  const ORDER = ['c', 'x', 's', 'r', 'd', 'l'];
  const RANK = { c: 0, x: 1, s: 2, r: 3, d: 4, l: 5 };
  const TIERS = {
    c: { name: '아멘', pts: 10, mon: '눈 슬라임', flavor: '대부분이 떠올린 답이에요.', emoji: '⬜' },
    x: { name: '찬양', pts: 15, mon: '꾀 많은 눈여우', flavor: '깊어 보이지만 다들 떠올리는 답이에요.', emoji: '🟧' },
    s: { name: '할렐루야', pts: 30, mon: '서리 늑대', flavor: '많은 사람이 떠올리진 못해요.', emoji: '🟦' },
    r: { name: '영광', pts: 60, mon: '얼음 곰', flavor: '몇몇 사람만 찾는 답이에요.', emoji: '🟥' },
    d: { name: '기적', pts: 85, mon: '얼음 거인', flavor: '아주 소수만 찾는 답이에요.', emoji: '🟪' },
    l: { name: '계시', pts: 100, mon: '서리 용', flavor: '거의 아무도 못 찾는 답이에요!', emoji: '🟨' },
  };

  const PUNCT = /[\s.,·・‧'"“”‘’`\-_()[\]{}!?~:;/\\]/g;
  const norm = (s) => s.normalize('NFC').toLowerCase().replace(PUNCT, '');

  function jamo(s) {
    let out = '';
    for (const ch of s) {
      const c = ch.charCodeAt(0);
      if (c >= 0xac00 && c <= 0xd7a3) {
        const i = c - 0xac00;
        out += String.fromCharCode(0x1100 + Math.floor(i / 588), 0x1161 + Math.floor((i % 588) / 28));
        if (i % 28) out += String.fromCharCode(0x11a7 + (i % 28));
      } else out += ch;
    }
    return out;
  }
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function initials(s) {
    let out = '';
    for (const ch of s) { const c = ch.charCodeAt(0); out += c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch; }
    return out;
  }

  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let rowMin = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  const cache = new Map();
  function indexFor(q) {
    if (cache.has(q.id)) return cache.get(q.id);
    const sfx = (q.sfx || []).map(norm);
    const entries = [], exact = new Map(), jam = new Map();
    for (const t of ORDER) {
      if (!q[t]) continue;
      for (const raw of q[t].split('|')) {
        const parts = raw.split('/').map((p) => p.trim()).filter(Boolean);
        if (!parts.length) continue;
        const name = parts.find((p) => !p.startsWith('~')) || parts[0].slice(1);
        const e = { name, tier: t, kws: [] };
        for (const p of parts) {
          if (p.startsWith('~')) { e.kws.push(norm(p.slice(1))); continue; }
          const a = norm(p), vs = [a];
          for (const s of sfx) if (a.endsWith(s) && a.length > s.length) vs.push(a.slice(0, -s.length));
          for (const v of vs) if (!exact.has(v)) { exact.set(v, e); jam.set(v, jamo(v)); }
        }
        entries.push(e);
      }
    }
    const nope = new Map(Object.entries(q.nope || {}).map(([k, v]) => [norm(k), v]));
    const idx = { entries, exact, jam, sfx, nope };
    cache.set(q.id, idx);
    return idx;
  }

  // kind: empty | nope | hit | suggest | miss
  function judge(q, raw) {
    const n = norm(raw);
    if (!n) return { kind: 'empty' };
    const idx = indexFor(q);
    if (idx.nope.has(n)) return { kind: 'nope', msg: idx.nope.get(n) };
    const cands = [n];
    for (const s of idx.sfx) if (n.endsWith(s) && n.length > s.length) cands.push(n.slice(0, -s.length));
    for (const c of cands) { const e = idx.exact.get(c); if (e) return { kind: 'hit', entry: e }; }
    let best = null;
    for (const e of idx.entries) for (const k of e.kws) {
      if (k && n.includes(k) && (!best || k.length > best.k.length || (k.length === best.k.length && RANK[e.tier] > RANK[best.e.tier]))) best = { e, k };
    }
    if (best) return { kind: 'hit', entry: best.e };
    const nj = jamo(n);
    const tol = nj.length >= 11 ? 2 : nj.length >= 5 ? 1 : 0;
    if (tol) {
      let bestD = tol + 1, hits = new Set();
      for (const [alias, e] of idx.exact) {
        const d = lev(nj, idx.jam.get(alias), tol);
        if (d < bestD) { bestD = d; hits = new Set([e]); } else if (d === bestD) hits.add(e);
      }
      if (bestD <= tol && hits.size === 1) return { kind: 'suggest', entry: [...hits][0] };
    }
    return { kind: 'miss' };
  }

  // 💡 초성 힌트: 영광·기적 답 중 하나 (계시는 알려 주지 않아요)
  function hint(q, avoid) {
    const es = indexFor(q).entries;
    let pool = es.filter((e) => (e.tier === 'r' || e.tier === 'd') && !(avoid || []).includes(e.name));
    if (!pool.length) pool = es.filter((e) => e.tier === 's');
    if (!pool.length) return null;
    const e = pool[Math.floor(Math.random() * pool.length)];
    return { tier: e.tier, name: e.name, text: initials(e.name) };
  }

  window.PCL_JUDGE = { judge, hint, entries: (q) => indexFor(q).entries, TIERS, ORDER, RANK, norm, initials };
})();
