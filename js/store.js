/* 깊은 숲 — 기록 저장 (이 기기의 브라우저에만 저장돼요) */
(function () {
  'use strict';
  const KEY = 'pcl-deep-forest-v1';
  const EPOCH = '2026-12-01';
  const SP = window.PCL_SPRITES;

  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => fmt(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return fmt(d); };
  const dayIndex = (s) => { const [y, m, d] = s.split('-').map(Number), [a, b, c] = EPOCH.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(a, b - 1, c)) / 864e5); };

  // 씨앗이 있는 난수
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function dailyQs(date) {
    const bank = window.PCL_BANK, N = bank.length, D = Math.floor(N / 7);
    const idx = dayIndex(date), k = Math.floor(idx / D), j = ((idx % D) + D) % D;
    const perm = shuffle([...Array(N).keys()], seeded('pcl-deep-forest-' + k));
    return perm.slice(j * 7, j * 7 + 7).map((i) => bank[i]);
  }
  function randomQs(n, exclude) {
    const bank = window.PCL_BANK, ex = new Set(exclude || []);
    let pool = bank.filter((q) => !ex.has(q.id));
    if (pool.length < n) pool = bank.slice();
    return shuffle(pool, Math.random).slice(0, n);
  }

  const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const reduceDefault = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function blank() {
    return {
      v: 1, pid: rid(),
      settings: { sound: true, music: false, reduced: reduceDefault(), contrast: false, corrections: true, clearWrong: false, shareLink: true },
      char: 'knight', days: {}, prog: null,
      counts: { hplus: 0, gplus: 0, mplus: 0, rev: 0, party: 0 },
      best: 0, lowRun: false, heart: false, bestStreak: 0, practice: 0, recent: [],
      name: '', leagues: [], seen: ['knight', 'shepherd'],
    };
  }
  let S = blank();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const o = JSON.parse(raw); if (o && o.v === 1) { const b = blank(); S = { ...b, ...o, settings: { ...b.settings, ...o.settings }, counts: { ...b.counts, ...o.counts } }; } }
    } catch (e) { /* 저장소를 못 쓰면 이번 방문만 기억해요 */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ } }

  // 연속 기록: 일주일에 하루 빠지는 건 괜찮아요
  function streak() {
    let d = today();
    if (!(S.days[d] && S.days[d].live)) d = addDays(d, -1);
    let n = 0, lastMiss = null;
    while (dayIndex(d) >= 0) {
      if (S.days[d] && S.days[d].live) n++;
      else { if (lastMiss !== null && dayIndex(lastMiss) - dayIndex(d) < 7) break; lastMiss = d; }
      d = addDays(d, -1);
    }
    return n;
  }
  function stats() {
    const dates = Object.keys(S.days);
    return { daysPlayed: dates.length, streak: streak(), bestStreak: Math.max(S.bestStreak, streak()), best: S.best, lowRun: S.lowRun, heart: S.heart, ...S.counts };
  }
  const unlockedIds = () => { const s = stats(); return SP.CHARS.filter((c) => c.test(s)).map((c) => c.id); };

  const RANK = { c: 0, x: 1, s: 2, r: 3, d: 4, l: 5 };
  function countRare(picks) {
    for (const p of picks) {
      if (!p || !p.t) continue;
      const r = RANK[p.t];
      if (r >= 2) S.counts.hplus++;
      if (r >= 3) S.counts.gplus++;
      if (r >= 4) S.counts.mplus++;
      if (r === 5) S.counts.rev++;
    }
  }
  // 한 판을 마치면 기록하고, 새로 얻은 캐릭터를 돌려줘요
  function record(run) {
    const before = new Set(unlockedIds());
    const picks = run.picks.map((p) => ({ t: p.t || null, a: p.a || '', p: p.p || 0, h: p.h ? 1 : 0 }));
    if (run.mode === 'daily' || run.mode === 'past') {
      if (!S.days[run.date]) {
        S.days[run.date] = { s: run.score, p: picks, ids: run.qs.map((q) => q.id), live: run.mode === 'daily' };
        countRare(picks);
      }
    } else if (run.mode === 'party') { S.counts.party++; countRare(picks); }
    else S.practice++;
    S.best = Math.max(S.best, run.score);
    if (run.score < 60) S.lowRun = true;
    if (run.score >= 550) S.heart = true;
    S.bestStreak = Math.max(S.bestStreak, streak());
    S.prog = null;
    save();
    return unlockedIds().filter((id) => !before.has(id));
  }

  function exportCode() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
  function importCode(code) {
    const o = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (!o || o.v !== 1 || typeof o.days !== 'object') throw new Error('bad');
    const b = blank(); S = { ...b, ...o, settings: { ...b.settings, ...o.settings }, counts: { ...b.counts, ...o.counts } }; save();
  }

  load();
  window.PCL_STORE = {
    get s() { return S; }, save, load, today, addDays, dayIndex, parse, fmt, EPOCH,
    dailyQs, randomQs, shuffle, seeded, streak, stats, unlockedIds, record, exportCode, importCode, rid,
  };
})();
