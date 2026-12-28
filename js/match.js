/*
  Garden Knights — 경기 규칙 (관리자 기기에서만 돌아가요. 화면·소리·통신과는 따로예요)

  lobby → ready(문제를 내기 전) → question → closing(마지막 답을 모으는 1.5초) → reveal → question … → final
*/
(function (G) {
  'use strict';
  const J = G.GK_JUDGE, MODES = G.GK_MODES, Q = G.GK_Q;
  const PAUSE_MS = 60000, CLOSE_MS = 1500;
  const team = () => ({ score: 0, left: 0, pause: 0, auto: false, dbl: false, ans: null, last: null, log: [] });

  class Match {
    constructor(saved) {
      this.s = saved || { mode: null, phase: 'lobby', qi: -1, close: 0, rid: 0, A: team(), B: team() };
    }
    get mode() { return MODES[this.s.mode] || null; }
    get total() { return this.mode ? this.mode.qs.length : 0; }
    get q() { return this.mode && this.s.qi >= 0 ? Q[this.mode.qs[this.s.qi]] : null; }
    get max() { return this.total * 100; }
    get isLast() { return this.s.qi >= this.total - 1; }

    begin(mode) {
      if (!MODES[mode] || (this.s.phase !== 'lobby' && this.s.phase !== 'final')) return false;
      Object.assign(this.s, { mode, phase: 'ready', qi: -1, close: 0, A: team(), B: team() });
      return true;
    }
    // 다음 문제를 두 팀에게 내요
    release() {
      const s = this.s;
      if (!(s.phase === 'ready' || s.phase === 'reveal') || this.isLast) return false;
      s.qi++; s.phase = 'question';
      for (const k of 'AB') Object.assign(s[k], { left: this.mode.secs * 1000, pause: 0, ans: null, last: null });
      return true;
    }
    tick(ms) {
      const s = this.s;
      if (s.phase === 'question') {
        for (const k of 'AB') {
          const t = s[k]; let d = ms;
          if (t.pause > 0) { const u = Math.min(t.pause, d); t.pause -= u; d -= u; }
          t.left = Math.max(0, t.left - d);
        }
        if (s.A.left <= 0 && s.B.left <= 0) this.closeNow();
      } else if (s.phase === 'closing') { s.close -= ms; if (s.close <= 0) this.reveal(); }
    }
    closeNow() {
      if (this.s.phase !== 'question') return false;
      this.s.phase = 'closing'; this.s.close = CLOSE_MS; this.s.A.pause = this.s.B.pause = 0;
      return true;
    }
    // 팀이 낸 답. 시간 안에는 바꿀 수 있고, 마지막에 낸 답이 남아요. late = 방금 0초가 된 팀의 마지막 답
    submit(k, qi, text) {
      const s = this.s, t = s[k];
      if (qi !== s.qi || !(s.phase === 'question' || s.phase === 'closing')) return false;
      const r = J.judge(this.q, String(text).slice(0, 40), t.auto);
      if (r.kind !== 'hit') return false;
      if (t.ans && t.ans.name === r.name) return false;
      t.ans = { name: r.name, tier: r.tier };
      return true;
    }
    reveal() {
      const s = this.s;
      for (const k of 'AB') {
        const t = s[k], pts = t.ans ? J.TIERS[t.ans.tier].pts * (t.dbl ? 2 : 1) : 0;
        t.last = { name: t.ans ? t.ans.name : '', tier: t.ans ? t.ans.tier : null, pts, dbl: t.dbl, from: t.score };
        t.score += pts;
        t.log.push({ qi: s.qi, name: t.last.name, tier: t.last.tier, pts, dbl: t.dbl });
        t.auto = t.dbl = false; t.left = t.pause = 0;
      }
      s.phase = 'reveal'; s.rid++;
    }
    finish() {
      if (this.s.phase !== 'reveal' || !this.isLast) return false;
      this.s.phase = 'final';
      return true;
    }
    toLobby() { Object.assign(this.s, { phase: 'lobby', mode: null, qi: -1, close: 0, A: team(), B: team() }); }

    // 어드밴티지: pause(1분 멈춤) · auto(비슷한 답 자동완성) · dbl(이번 문제 점수 2배)
    canAdv(k, kind) {
      const s = this.s, t = s[k];
      if (kind === 'pause') return s.phase === 'question' && t.left > 0 && t.pause <= 0;
      return s.phase === 'question' || ((s.phase === 'ready' || s.phase === 'reveal') && !this.isLast);
    }
    adv(k, kind) {
      if (!this.canAdv(k, kind)) return false;
      const t = this.s[k];
      if (kind === 'pause') t.pause = PAUSE_MS; else if (kind === 'auto' || kind === 'dbl') t[kind] = !t[kind]; else return false;
      return true;
    }
    // 심판의 점수 조정
    adjust(k, d) {
      const s = this.s;
      if (s.phase !== 'ready' && s.phase !== 'reveal' && s.phase !== 'final') return false;
      s[k].score = Math.max(0, s[k].score + d);
      return true;
    }
    winner() { const { A, B } = this.s; return A.score === B.score ? 'draw' : A.score > B.score ? 'A' : 'B'; }

    // 팀에게 보내는 화면 정보. 상대 팀 정보는 절대 넣지 않아요.
    view(k) {
      const s = this.s, t = s[k], open = s.phase === 'question' || s.phase === 'closing' || s.phase === 'reveal';
      return {
        ph: s.phase, mode: s.mode, qi: s.qi, total: this.total, max: this.max, rid: s.rid,
        q: open && this.q ? { id: this.q.id, text: this.q.q } : null, secs: this.mode ? this.mode.secs : 0,
        left: Math.round(t.left), pause: Math.round(t.pause), auto: t.auto, dbl: t.dbl,
        score: t.score, ans: t.ans ? t.ans.name : null, last: s.phase === 'reveal' ? t.last : null,
        log: s.phase === 'final' ? t.log : null,
        res: s.phase === 'final' ? (this.winner() === 'draw' ? 'draw' : this.winner() === k ? 'win' : 'lose') : null,
      };
    }
  }
  G.GK_Match = Match;
})(globalThis);
