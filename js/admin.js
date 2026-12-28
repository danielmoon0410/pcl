/* Garden Knights — 관리자(심판) 화면. 경기의 모든 판단은 이 기기에서 해요. */
(function () {
  'use strict';
  const { $, $$, esc, put, cls, pop, store, garden, screen, keepAwake, BRAND, clock, stage } = window.GK_UI;
  const { Room, rid } = window.GK_NET, Match = window.GK_Match, J = window.GK_JUDGE, AU = window.GK_AUDIO, TEAM = window.GK_ART.TEAM, MODES = window.GK_MODES, ZONES = window.GK_ART.ZONES;
  const ADV = [['pause', '시간 멈춤', '그 팀 시계만 1분 멈춰요'], ['auto', '자동완성', '비슷한 답을 찾아 줘요'], ['dbl', '점수 2배', '이번 문제만 두 배']];
  const other = (k) => (k === 'A' ? 'B' : 'A');
  let S = null; // 지금 열려 있는 방

  const free = () => ({ tok: null, name: '', seen: 0, n: 0, on: false });

  async function open(code, resume) {
    const saved = resume ? store.get('admin') : null;
    if (S) close();
    const me = (S = { code, rm: saved ? saved.rm : rid(8), sq: 0, m: new Match(saved && saved.m), slot: saved ? saved.slot : { A: free(), B: free() }, up: 0, last: performance.now(), t0: 0, ans: false, shown: saved ? saved.m.rid : 0, anim: 0, clash: false });
    for (const k of 'AB') me.slot[k].seen = 0;
    me.room = new Room(code, ['admin', 'all'], recv, (n) => { if (S !== me) return; me.up = n; draw(); });
    AU.mus = store.get('mus') !== false; AU.sfx = store.get('sfx') !== false;
    keepAwake(true); layout(); me.timer = setInterval(tick, 100);
  }
  function close(bye) {
    if (!S) return; const me = S; S = null;
    clearInterval(me.timer); clearTimeout(me.saveT); keepAwake(false);
    if (bye) { me.room.send('all', { t: 'end', rm: me.rm }); store.del('admin'); }
    setTimeout(() => me.room.close(), 500);
  }
  const persist = () => { if (S) store.set('admin', { code: S.code, rm: S.rm, m: S.m.s, slot: S.slot, at: Date.now() }); };

  // ───────── 통신 ─────────
  function recv(where, m) {
    if (!S) return;
    if (where === 'all') { // 같은 코드로 열린 다른 방이 있는지 살펴요
      if (m.t === 'b' && m.rm !== S.rm && !S.clash && S.m.s.phase === 'lobby') { S.clash = true; const c = S.code; close(); window.GK_HOME.show(); pop(`코드 ${c}번 방이 이미 열려 있어요. 다른 번호로 열어 주세요.`, 4500); }
      return;
    }
    const now = Date.now(), tok = typeof m.tok === 'string' ? m.tok.slice(0, 24) : '';
    if (m.t === 'hi') { beacon(); return; }
    if (!tok) return;
    if (m.t === 'bye') { for (const k of 'AB') if (S.slot[k].tok === tok) S.slot[k] = S.m.s.phase === 'lobby' ? free() : { ...S.slot[k], on: false, seen: 0 }; changed(); return; }
    if (m.t !== 'p' || (m.k !== 'A' && m.k !== 'B')) return;
    const k = m.k, s = S.slot[k];
    if (s.tok !== tok) {
      if (s.tok && s.on) { S.room.send('all', { t: 'no', tok, k }); return; }
      if (S.slot[other(k)].tok === tok) { if (S.m.s.phase !== 'lobby') return; S.slot[other(k)] = free(); }
      S.slot[k] = { ...free(), tok };
    }
    const c = S.slot[k], fresh = !c.on; c.seen = now; c.on = true;
    const name = String(m.name || '').trim().slice(0, 10); if (name !== c.name) { c.name = name; draw(); }
    if (m.a && typeof m.a.n === 'number' && m.a.n > c.n) { c.n = m.a.n; if (S.m.submit(k, m.a.qi, m.a.text)) { AU.play('submit'); changed(); } }
    if (fresh) { AU.play('join'); changed(); } else if (m.ask) sendTo(k);
  }
  function beacon() { const f = (s) => (s.tok ? (s.on ? 2 : 1) : 0); S.room.send('all', { t: 'b', rm: S.rm, ph: S.m.s.phase, A: f(S.slot.A), B: f(S.slot.B) }); }
  function sendTo(k) { const s = S.slot[k]; S.sq = Math.max(S.sq + 1, Date.now()); S.room.send(k, { t: 's', rm: S.rm, sq: S.sq, tok: s.tok, name: nameOf(k), v: S.m.view(k) }); }
  function push() { for (const k of 'AB') if (S.slot[k].tok) sendTo(k); beacon(); S.t0 = Date.now(); }
  function changed() { push(); persist(); draw(); }
  const nameOf = (k) => S.slot[k].name || TEAM[k].name;

  function tick() {
    if (!S) return;
    const n = performance.now(), dt = n - S.last, m = S.m, before = m.s.phase, secs = 'AB'.split('').map((k) => Math.ceil(m.s[k].left / 1000)); S.last = n;
    m.tick(dt);
    if (m.s.phase === 'question') {
      'AB'.split('').forEach((k, i) => { const s = Math.ceil(m.s[k].left / 1000); if (s !== secs[i] && s <= 5 && s > 0) AU.play('tick'); });
      AU.hurry('AB'.split('').some((k) => m.s[k].left > 0 && m.s[k].left <= 10000 && !m.s[k].pause));
    }
    for (const k of 'AB') { const s = S.slot[k]; if (s.on && Date.now() - s.seen > 7000) { s.on = false; draw(); } }
    if (m.s.phase !== before) { if (m.s.phase === 'closing') AU.play('timeup'); changed(); }
    else if (Date.now() - S.t0 > (m.s.phase === 'question' ? 1000 : 2000)) { push(); persist(); }
    paintClock();
  }

  // ───────── 관리자 동작 ─────────
  const act = {
    begin(mode) { if (!S.slot.A.tok || !S.slot.B.tok) return; if (S.m.begin(mode)) { S.ans = false; resetGardens(); changed(); } },
    main() {
      const m = S.m, p = m.s.phase; S.ans = false;
      if (p === 'question') m.closeNow() && AU.play('timeup');
      else if (p === 'ready' || p === 'reveal') { if (S.busy) return; if (m.isLast && p === 'reveal') { m.finish(); AU.play('fanfare'); } else { m.release(); AU.play('quest'); } }
      else if (p === 'final') { m.toLobby(); resetGardens(); }
      changed();
    },
    adv(k, kind) { const t = S.m.s[k], had = kind === 'pause' ? false : t[kind]; if (S.m.adv(k, kind)) { if (!had) { AU.play('buff'); const g = S.g[k]; if (g) g.sparkle(); } changed(); } },
    adjust(k, d) { if (S.busy) return; if (S.m.adjust(k, d)) { AU.play(d > 0 ? 'up' : 'land'); S.g[k].set({ score: S.m.s[k].score, glide: true }); changed(); } },
    answers() { S.ans = !S.ans; draw(); },
    exit() { if (!confirm('방을 닫을까요? 두 팀의 연결도 함께 끊겨요.')) return; close(true); window.GK_HOME.show(); },
    kick(k) { if (confirm(`${nameOf(k)} 기기를 내보낼까요? 점수는 그대로 남고, 다른 기기가 들어올 수 있어요.`)) { S.room.send('all', { t: 'kick', tok: S.slot[k].tok }); S.slot[k] = free(); changed(); } },
    mus() { AU.mus = !AU.mus; store.set('mus', AU.mus); draw(); }, sfx() { AU.sfx = !AU.sfx; store.set('sfx', AU.sfx); draw(); },
    full() { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); },
  };

  // ───────── 화면 ─────────
  function layout() {
    const half = (k) => `<section class="half h${k}"><div class="stage">${stage}</div><div class="hud"><div class="plate"><span class="tm"></span><span class="sc"><b>0</b>점</span><span class="zn"></span></div><div class="time"><b></b><small></small></div><div class="badges"></div></div><div class="out"></div></section>`;
    const pan = (k) => `<div class="team t${k}"><header><span class="dot"></span><b class="nm"></b><span class="st"></span><button class="mini kick" data-kick="${k}" title="이 기기 내보내기">내보내기</button></header>
      <div class="advs">${ADV.map(([id, n, d]) => `<button class="adv" data-adv="${k}:${id}"><i data-icon="${id}"></i><span><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <div class="adj"><span>심판 점수 조정</span><button class="mini" data-adj="${k}:-10">−10</button><button class="mini" data-adj="${k}:10">+10</button></div></div>`;
    screen('admin', `<header class="top">${BRAND}<span class="info"></span><nav><span class="net"></span><span class="code"></span><button class="mini" data-do="mus"></button><button class="mini" data-do="sfx"></button><button class="mini" data-do="full">전체 화면</button><button class="mini" data-do="exit">나가기</button></nav></header>
      <main class="split">${half('A')}${half('B')}<div class="pillar"></div><div class="mid"></div></main>
      <footer class="dash">${pan('A')}<div class="ctl"><div class="note"></div><button class="btn main" data-do="main"></button><button class="btn sub" data-do="answers"></button></div>${pan('B')}</footer>`);
    S.g = {}; for (const k of 'AB') { S.g[k] = garden($(`.h${k} .stage`), k, (n, a) => AU.play(n, a), k === 'B'); }
    resetGardens(); S.last = performance.now(); draw();
  }
  function resetGardens() { S.busy = false; S.anim++; S.shown = S.m.s.rid; for (const k of 'AB') { const g = S.g[k]; g.calmDown(); g.max = S.m.max || 1000; g.score = -1; g.set({ score: S.m.s[k].score, battle: false }); } }

  window.GK_APP_CLICK = null;
  document.addEventListener('click', (e) => {
    if (!S) return; const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.do) act[d.do](); else if (d.mode) act.begin(d.mode); else if (d.adv) act.adv(...d.adv.split(':')); else if (d.adj) { const [k, v] = d.adj.split(':'); act.adjust(k, Number(v)); } else if (d.kick) act.kick(d.kick);
  });

  async function runReveal() {
    const id = ++S.anim, me = S; S.shown = S.m.s.rid; S.busy = true; draw();
    await Promise.all(['A', 'B'].map((k) => me.g[k].reveal(me.m.s[k].last)));
    if (S !== me || id !== me.anim) return;
    S.busy = false; for (const k of 'AB') S.g[k].set({ score: S.m.s[k].score }); draw();
  }

  function draw() {
    if (!S || !$('.dash')) return;
    const m = S.m, s = m.s, p = s.phase;
    if (p === 'reveal' && S.shown !== s.rid) { runReveal(); return; }
    const busy = S.busy && p === 'reveal', both = S.slot.A.on && S.slot.B.on;
    AU.music(p === 'question' || p === 'closing' || busy ? 'battle' : 'town'); if (p !== 'question') AU.hurry(false);
    document.body.dataset.ph = p;
    put($('.info'), m.mode ? `<b>${m.mode.name}</b> ${s.qi >= 0 ? `문제 ${s.qi + 1} / ${m.total}` : `${m.total}문제 · ${m.mode.secs}초`}` : '로비');
    put($('.code'), `코드 <b>${S.code}</b>`); put($('.net'), S.up ? '' : '연결 중…');
    put($('[data-do=mus]'), `음악 ${AU.mus ? '켬' : '끔'}`); put($('[data-do=sfx]'), `효과음 ${AU.sfx ? '켬' : '끔'}`);
    for (const k of 'AB') {
      const t = s[k], c = S.slot[k], h = $('.split > .h' + k), d = $('.dash .t' + k), g = S.g[k];
      put($('.tm', h), esc(nameOf(k))); put($('.nm', d), esc(nameOf(k)));
      cls(d, 'on', c.on); cls(d, 'none', !c.tok);
      put($('.st', d), !c.tok ? '아직 안 들어왔어요' : !c.on ? '연결 끊김 · 다시 연결하는 중' : p === 'question' ? (t.ans ? '제출 완료' : t.left <= 0 ? '시간 끝' : '고민 중') : '연결됨'); cls($('.st', d), 'good', p === 'question' && t.ans);
      cls($('.kick', d), 'hide', !c.tok);
      put($('.badges', h), p === 'lobby' || p === 'final' ? '' : [t.dbl && 'dbl', t.auto && 'auto'].filter(Boolean).map((a) => `<span class="badge"><i data-icon="${a}"></i>${ADV.find((x) => x[0] === a)[1]}</span>`).join('') + (p === 'question' && t.ans ? '<span class="badge ok">제출 완료!</span>' : '')); window.GK_UI.paint(h);
      for (const [id] of ADV) { const b = $(`[data-adv="${k}:${id}"]`); b.disabled = !m.canAdv(k, id) || busy; cls(b, 'act', id === 'pause' ? t.pause > 0 : t[id]); }
      $$('[data-adj]', d).forEach((b) => { b.disabled = busy || !(p === 'ready' || p === 'reveal' || p === 'final'); });
      put($('.out', h), p === 'reveal' && !busy && !S.ans ? result(t.last) : '');
      g.max = m.max || 1000; g.set({ battle: p === 'question' });
      if (p === 'final' && !g.party && g.cheered !== s.rid) { g.cheered = s.rid; const w = m.winner(); g.cheer(w === 'draw' ? 'draw' : w === k ? 'win' : 'lose'); }
      if (p !== 'final') { g.cheered = null; if (g.party) g.calmDown(); }
    }
    put($('.mid'), middle(p, busy, both));
    const main = $('[data-do=main]'), sub = $('[data-do=answers]'), nx = s.qi + 2;
    const label = p === 'ready' ? '문제 1 내기' : p === 'question' ? '지금 마감하기' : p === 'closing' ? '답을 모으는 중…' : p === 'reveal' ? (busy ? '결과 발표 중…' : m.isLast ? '최종 결과 발표' : `문제 ${nx} 내기`) : p === 'final' ? '로비로 돌아가기' : '';
    put(main, label); cls(main, 'hide', p === 'lobby'); main.disabled = busy || p === 'closing'; cls(main, 'warn', p === 'question');
    cls(sub, 'hide', p !== 'reveal' || busy); put(sub, S.ans ? '답안 닫기' : '답안 보기');
    const allIn = s.A.ans && s.B.ans;
    put($('.note'), p === 'lobby' ? (both ? '두 팀이 모두 모였어요. 경기 방식을 골라 주세요.' : '두 팀을 기다리고 있어요.') : p === 'ready' ? '준비되면 첫 문제를 내 주세요. 자동완성과 점수 2배는 미리 줄 수도 있어요.' : p === 'question' ? (allIn ? '두 팀 모두 답을 냈어요!' : '시간이 다 되면 저절로 마감돼요.') : p === 'reveal' && !busy ? (m.isLast ? '마지막 문제까지 끝났어요.' : '다음 문제에 줄 어드밴티지를 미리 고를 수 있어요.') : p === 'final' ? '수고했어요!' : '');
    cls($('.ctl'), 'ping', p === 'question' && allIn);
    paintClock();
  }
  function paintClock() {
    if (!S) return; const s = S.m.s;
    for (const k of 'AB') {
      const t = s[k], h = $('.split > .h' + k), el = $('.time', h); if (!el) return;
      const on = s.phase === 'question'; cls(el, 'hide', !on); cls(el, 'low', on && t.left <= 10000 && !t.pause); cls(el, 'frozen', t.pause > 0); cls($('.stage', h), 'frozen', on && t.pause > 0);
      if (on) { put($('b', el), clock(t.left)); put($('small', el), t.pause > 0 ? `멈춤 ${Math.ceil(t.pause / 1000)}초` : '남은 시간'); }
      put($('.sc b', h), String(S.g[k].score)); put($('.zn', h), ZONES[S.g[k].zoneOf(S.g[k].score)].name);
    }
  }
  const result = (l) => (l.tier ? `<div class="res r-${l.tier}"><em>${J.TIERS[l.tier].name}</em><b>${esc(l.name)}</b><span>+${l.pts}점${l.dbl ? ' (2배)' : ''}</span></div>` : '<div class="res none"><b>답 없음</b><span>+0점</span></div>');

  function middle(p, busy, both) {
    const m = S.m, s = m.s, q = m.q;
    if (p === 'lobby') {
      const seat = (k) => `<div class="seat s${k} ${S.slot[k].on ? 'on' : ''}"><i data-knight="${k}"></i><b>${esc(nameOf(k))}</b><small>${S.slot[k].on ? '입장 완료!' : S.slot[k].tok ? '다시 연결하는 중…' : '기다리는 중…'}</small></div>`;
      setTimeout(() => S && window.GK_UI.paint($('.mid')), 0);
      return `<div class="win lobby"><header>로비</header><div class="body"><p class="how">휴대폰으로 <b>danielmoon0410.github.io/pcl</b> 에 들어가 코드를 입력하세요</p><div class="bigcode">${[...S.code].map((d) => `<span>${d}</span>`).join('')}</div>
        <div class="seats">${seat('A')}${seat('B')}</div>
        <div class="modes">${Object.entries(MODES).map(([id, o]) => `<button class="btn ${id === 'practice' ? 'green' : ''}" data-mode="${id}" ${both ? '' : 'disabled'}><b>${o.name}</b><small>${o.qs.length}문제 · ${o.secs}초</small></button>`).join('')}</div></div></div>`;
    }
    if (p === 'ready') return `<div class="win quest wait"><header>${m.mode.name} · ${m.total}문제</header><div class="body"><p>기사들이 정원 문 앞에 섰어요.<br>곧 첫 문제가 나와요!</p></div></div>`;
    if (p === 'question' || p === 'closing') return `<div class="win quest"><header>문제 ${s.qi + 1} / ${m.total}</header><div class="body"><h2>${esc(q.q)}</h2>${p === 'closing' ? '<p class="over">시간 끝!</p>' : ''}</div></div>`;
    if (p === 'reveal') {
      if (S.ans) return `<div class="win answers"><header>답안 · ${esc(q.q)}</header><div class="body">${J.ORDER.slice().reverse().map((t) => `<div class="row r-${t}"><em>${J.TIERS[t].name} ${J.TIERS[t].pts}</em><p>${J.entries(q).filter((e) => e.tier === t).map((e) => { const by = ['A', 'B'].filter((k) => s[k].last.name === e.name && s[k].last.tier); return by.length ? `<mark class="m${by.join('')}">${esc(e.name)}</mark>` : esc(e.name); }).join(', ')}</p></div>`).join('')}<p class="memo">${esc(q.note)}</p></div></div>`;
      return `<div class="win quest slim"><header>문제 ${s.qi + 1} / ${m.total} 결과</header><div class="body"><h3>${esc(q.q)}</h3></div></div>`;
    }
    const adj = (k) => s[k].score - s[k].log.reduce((n, l) => n + l.pts, 0), sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
    const w = m.winner(), cell = (l) => (l ? `${l.tier ? `${esc(l.name)} <b>+${l.pts}</b>` : '<span class="dim">답 없음</span>'}` : '');
    return `<div class="win final${m.total > 6 ? ' long' : ''}"><header>최종 결과</header><div class="body"><h2 class="champ c${w}">${w === 'draw' ? '무승부! 두 팀 모두 훌륭해요' : `${esc(nameOf(w))} 승리!`}</h2><div class="total"><span class="tA">${esc(nameOf('A'))}<b>${s.A.score}</b></span><span class="tB">${esc(nameOf('B'))}<b>${s.B.score}</b></span></div>
      <table>${s.A.log.map((a, i) => `<tr><td>${cell(a)}</td><th>${i + 1}</th><td>${cell(s.B.log[i])}</td></tr>`).join('')}${adj('A') || adj('B') ? `<tr><td>심판 조정 <b>${sg(adj('A'))}</b></td><th></th><td>심판 조정 <b>${sg(adj('B'))}</b></td></tr>` : ''}</table></div></div>`;
  }

  window.GK_ADMIN = { open, close, get s() { return S; }, act };
})();
