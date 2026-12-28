/* Garden Knights — 답 판정과 자동완성 */
(function (G) {
  'use strict';
  const ORDER = ['c', 'x', 's', 'r', 'd', 'l'];
  const RANK = { c: 0, x: 1, s: 2, r: 3, d: 4, l: 5 };
  // 마음의 정원을 어지럽히는 것(괴물)과, 그것을 이기는 마음
  const TIERS = {
    c: { name: '아멘', pts: 10, foe: '근심 물방울', virtue: '화평', hits: 1 },
    x: { name: '찬양', pts: 15, foe: '게으름 늘보', virtue: '충성', hits: 1 },
    s: { name: '할렐루야', pts: 30, foe: '시기 가시덩굴', virtue: '사랑', hits: 2 },
    r: { name: '영광', pts: 60, foe: '분노 고추', virtue: '온유', hits: 3 },
    d: { name: '기적', pts: 85, foe: '탐욕 꽃', virtue: '절제', hits: 4 },
    l: { name: '계시', pts: 100, foe: '교만의 용', virtue: '겸손', hits: 5 },
  };

  const PUNCT = /[\s.,·・‧'"“”‘’`\-_()[\]{}!?~:;/\\]/g;
  const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(PUNCT, '');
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
  const initials = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch; }).join('');
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let low = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < low) low = cur[j];
      }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }

  const cache = new Map();
  function index(q) {
    if (cache.has(q.id)) return cache.get(q.id);
    const sfx = (q.sfx || []).map(norm), entries = [], exact = new Map();
    for (const t of ORDER) for (const raw of (q[t] || '').split('|')) {
      const parts = raw.split('/').map((p) => p.trim()).filter(Boolean);
      if (!parts.length) continue;
      const e = { name: parts.find((p) => p[0] !== '~') || parts[0].slice(1), tier: t, kws: [], keys: [] };
      for (const p of parts) {
        if (p[0] === '~') { e.kws.push(norm(p.slice(1))); continue; }
        const a = norm(p), vs = [a];
        for (const x of sfx) if (a.endsWith(x) && a.length > x.length) vs.push(a.slice(0, -x.length));
        for (const v of vs) if (!exact.has(v)) { exact.set(v, e); e.keys.push(v); }
      }
      entries.push(e);
    }
    const nope = new Map(Object.entries(q.nope || {}).map(([k, v]) => [norm(k), v]));
    const idx = { entries, exact, sfx, nope };
    cache.set(q.id, idx);
    return idx;
  }

  // 결과: { kind: 'empty' | 'nope' | 'miss' | 'hit', name, tier, msg, fixed }
  // auto = 자동완성 어드밴티지. 비슷한 답을 알아서 고쳐 줘요.
  function judge(q, raw, auto) {
    const n = norm(raw);
    if (!n) return { kind: 'empty' };
    const idx = index(q), hit = (e, fixed) => ({ kind: 'hit', name: e.name, tier: e.tier, fixed: !!fixed });
    const cands = [n];
    for (const x of idx.sfx) if (n.endsWith(x) && n.length > x.length) cands.push(n.slice(0, -x.length));
    for (const c of cands) if (idx.exact.has(c)) return hit(idx.exact.get(c));
    if (idx.nope.has(n)) return { kind: 'nope', msg: idx.nope.get(n) };
    let best = null;
    for (const e of idx.entries) for (const k of e.kws) {
      if (n.includes(k) && (!best || k.length > best.k.length || (k.length === best.k.length && RANK[e.tier] > RANK[best.e.tier]))) best = { e, k };
    }
    if (best) return hit(best.e);
    if (auto) {
      const nj = jamo(n), tol = nj.length >= 12 ? 3 : nj.length >= 8 ? 2 : nj.length >= 4 ? 1 : 0;
      let d0 = tol + 1, found = new Set();
      if (tol) for (const [k, e] of idx.exact) {
        const d = lev(nj, jamo(k), tol);
        if (d < d0) { d0 = d; found = new Set([e]); } else if (d === d0 && d <= tol) found.add(e);
      }
      if (d0 <= tol && found.size === 1) return hit([...found][0], true);
    }
    return { kind: 'miss' };
  }

  // 입력하는 동안 보여 줄 비슷한 답 (희귀도가 드러나지 않게 가나다순)
  function suggest(q, raw, max) {
    const n = norm(raw);
    if (!n) return [];
    const nj = jamo(n), onlyCho = /^[ㄱ-ㅎ]+$/.test(n), tol = nj.length >= 8 ? 2 : nj.length >= 5 ? 1 : 0;
    const out = [];
    for (const e of index(q).entries) {
      const keys = e.keys.length ? e.keys.concat(norm(e.name)) : [norm(e.name)];
      let r = 9;
      for (const k of keys) {
        if (onlyCho) { if (initials(k).startsWith(n)) r = Math.min(r, 0); continue; }
        const kj = jamo(k);
        if (kj.startsWith(nj)) r = Math.min(r, 0);
        else if (k.includes(n)) r = Math.min(r, 1);
        else if (tol && (lev(nj, kj, tol) <= tol || lev(nj, kj.slice(0, nj.length), tol) <= tol)) r = Math.min(r, 2);
      }
      if (r < 9) out.push({ r, name: e.name });
    }
    return out.sort((a, b) => a.r - b.r || a.name.localeCompare(b.name, 'ko')).slice(0, max || 5).map((o) => o.name);
  }

  G.GK_JUDGE = { judge, suggest, entries: (q) => index(q).entries, TIERS, ORDER, RANK, norm };
})(globalThis);
