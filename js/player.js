/* Garden Knights — 선수(팀) 화면. 우리 팀 기사와 문제, 답 입력만 보여요. */
(function () {
  'use strict';
  const { $, esc, put, cls, pop, store, garden, screen, keepAwake, BRAND, clock, stage, paint } = window.GK_UI;
  const { Room, rid } = window.GK_NET, J = window.GK_JUDGE, Q = window.GK_Q, AU = window.GK_AUDIO, TEAM = window.GK_ART.TEAM, ZONES = window.GK_ART.ZONES;
  const ADV = { auto: '자동완성', dbl: '점수 2배', pause: '시간 멈춤' };
  let P = null;

  // o: { code, name, k(팀), tok }
  function join(o) {
    if (P) leave();
    const me = (P = { code: o.code, name: (o.name || '').trim().slice(0, 10), k: o.k || null, tok: o.tok || rid(14), n: Date.now(), a: null, v: null, sq: 0, rm: null, heard: 0, up: 0, slots: null, shown: null, qi: -1, last: performance.now(), busy: false, t0: Date.now(), sent: 0 });
    me.room = new Room(o.code, ['all', 'A', 'B'], recv, (n) => { if (P !== me) return; me.up = n; say(true); });
    AU.mus = false; AU.sfx = store.get('sfx') !== false;
    keepAwake(true); if (me.k) lay(); else pick(); me.timer = setInterval(tick, 100);
  }
  function leave(tell) {
    if (!P) return; const me = P; P = null; clearInterval(me.timer); keepAwake(false);
    if (tell) { me.room.send('admin', { t: 'bye', tok: me.tok }); store.del('player'); store.del('player', sessionStorage); }
    setTimeout(() => me.room.close(), 400);
  }
  const quit = (msg) => { leave(true); window.GK_HOME.show(); if (msg) pop(msg, 4500); };
  const keep = () => { const d = { code: P.code, name: P.name, k: P.k, tok: P.tok, at: Date.now() }; store.set('player', d); store.set('player', d, sessionStorage); };

  // ───────── 통신 ─────────
  function say(ask) { if (!P) return; P.sent = Date.now(); if (P.k) P.room.send('admin', { t: 'p', tok: P.tok, k: P.k, name: P.name, a: P.a, ask: ask ? 1 : 0 }); else P.room.send('admin', { t: 'hi' }); }
  function recv(where, m) {
    if (!P) return;
    if (where === 'all') {
      if (m.t === 'b') { P.heard = Date.now(); if (!P.k) { P.slots = { A: m.A, B: m.B }; pick(); } }
      else if (m.t === 'end' && P.heard) quit('관리자가 방을 닫았어요.');
      else if (m.tok === P.tok && m.t === 'no') { P.k = null; P.v = null; store.del('player'); store.del('player', sessionStorage); pick(); pop('그 팀에는 이미 다른 기기가 있어요. 다른 팀을 골라 주세요.', 3600); }
      else if (m.tok === P.tok && m.t === 'kick') quit('관리자가 이 기기를 내보냈어요.');
      return;
    }
    if (where !== P.k || m.t !== 's' || m.tok !== P.tok || !m.v) return;
    if (m.rm === P.rm && m.sq <= P.sq) return;
    const first = !P.v || m.rm !== P.rm; P.rm = m.rm; P.sq = m.sq; P.heard = Date.now(); P.title = m.name;
    const old = P.v, v = (P.v = m.v); P.left = v.left; P.pause = v.pause; P.last = performance.now();
    if (first) keep();
    const g = P.g; if (!g) return;
    g.max = v.max || 1000;
    if (v.qi !== P.qi || (old && old.ph === 'lobby' && v.ph !== 'lobby')) { P.qi = v.qi; P.a = null; P.done = null; const i = $('#ans'); if (i) i.value = ''; tip([]); msg('', ''); }
    if (first || v.ph === 'lobby' || v.ph === 'ready') { if (v.ph === 'lobby' || (v.ph === 'ready' && v.qi < 0 && (!old || old.ph !== 'ready'))) g.calmDown(); g.score = -1; g.set({ score: v.score }); P.shown = v.rid; P.busy = false; }
    if (v.ph === 'question') { if (!old || old.ph !== 'question') { AU.play('quest'); if (!matchMedia('(pointer: coarse)').matches) setTimeout(() => { const i = $('#ans'); if (i) i.focus(); }, 60); } if (v.ans) P.done = v.ans;
      if (old && old.ph === 'question') for (const a of ['auto', 'dbl']) if (v[a] && !old[a]) gift(a); if (v.pause > 0 && !(old && old.pause > 0)) gift('pause'); if ((!old || old.ph !== 'question') && !first) for (const a of ['dbl', 'auto']) if (v[a]) gift(a); }
    if (v.ph === 'closing' && old && old.ph === 'question') { AU.play('timeup'); lastCall(); }
    if (v.ph === 'reveal' && v.rid !== P.shown) reveal(v);
    else if (v.ph === 'reveal' && !P.busy) g.set({ score: v.score, glide: true });
    if (v.ph === 'final' && P.shown !== 'f' + v.rid) { P.shown = 'f' + v.rid; g.set({ score: v.score }); g.cheer(v.res); AU.play(v.res === 'lose' ? 'up' : 'fanfare'); }
    if (v.ph !== 'final' && g.party) g.calmDown();
    draw();
  }
  function gift(a) { AU.play('buff'); if (P.g) P.g.sparkle(); pop(`어드밴티지! <b>${ADV[a]}</b>${a === 'pause' ? ' · 우리 팀 시계만 1분 멈춰요' : a === 'auto' ? ' · 비슷한 답을 찾아 줘요' : ' · 이번 문제 점수가 두 배'}`, 3200); }
  async function reveal(v) {
    const me = P; P.shown = v.rid; P.busy = true; $('#ans').value = ''; draw();
    await P.g.reveal(v.last); if (P !== me) return; P.busy = false; if (P.v.ph !== 'final') P.g.set({ score: P.v.score }); draw();
  }
  function tick() {
    if (!P) return; const n = performance.now(), dt = n - P.last; P.last = n;
    if (P.v && P.v.ph === 'question') {
      const s0 = Math.ceil(P.left / 1000), l0 = P.left; let d = dt; if (P.pause > 0) { const u = Math.min(P.pause, d); P.pause -= u; d -= u; } P.left = Math.max(0, P.left - d);
      const s1 = Math.ceil(P.left / 1000); if (s1 !== s0 && s1 <= 5 && s1 > 0) AU.play('tick'); if (l0 > 0 && P.left <= 0) { lastCall(); draw(); }
    }
    if (Date.now() - P.sent > 2000) say(!P.heard || Date.now() - P.heard > 3000);
    clockUp();
  }

  // ───────── 답 ─────────
  const open = () => P && P.v && P.v.ph === 'question' && P.left > 0;
  function send(text) { P.a = { qi: P.v.qi, text, n: (P.n = Math.max(P.n + 1, Date.now())) }; say(); }
  function submit(e) {
    if (e) e.preventDefault(); if (!open()) return;
    const i = $('#ans'), r = J.judge(Q[P.v.q.id], i.value, P.v.auto);
    if (r.kind === 'empty') { i.focus(); return; }
    if (r.kind !== 'hit') { AU.play('error'); msg(r.kind === 'nope' ? esc(r.msg) : `‘${esc(i.value.trim())}’ 답은 목록에 없어요. 맞춤법을 살피거나 다른 답을 내 보세요.`, 'bad'); const b = $('.answer'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
    AU.play('submit'); if (r.fixed) i.value = r.name; P.done = r.name; tip([]); send(i.value); i.blur();
    msg(`<b>‘${esc(r.name)}’</b> 제출했어요! 시간 안에는 바꿀 수 있어요.`, 'good'); draw();
  }
  // 시간이 끝났을 때: 아직 낸 답이 없고, 적어 둔 답이 맞는 답이면 대신 내 줘요
  function lastCall() { const i = $('#ans'); if (!i || !P.v.q || P.done) return; const r = J.judge(Q[P.v.q.id], i.value, P.v.auto); if (r.kind === 'hit') { P.done = r.name; send(i.value); msg(`적어 둔 <b>‘${esc(r.name)}’</b> 답을 대신 냈어요.`, 'good'); } }
  function typing() { if (!open()) return; const t = $('#ans').value; tip(P.v.auto ? J.suggest(Q[P.v.q.id], t, 4) : []); if (P.done && J.norm(t) !== J.norm(P.done)) msg(`지금 낸 답은 <b>‘${esc(P.done)}’</b>. 바꾸려면 제출을 눌러요.`, ''); }
  const tip = (xs) => { const t = $('.tips'); if (t) put(t, xs.map((x) => `<button type="button" data-tip="${esc(x)}">${esc(x)}</button>`).join('')); };
  const msg = (h, c) => { const m = $('.msg'); if (m) { put(m, h); m.className = 'msg ' + c; } };

  // ───────── 화면 ─────────
  function pick() { // 팀 고르기
    if (!$('.pick')) {
      screen('pick', `<div class="center"><div class="win pick"><header>팀 고르기 · 코드 ${esc(P.code)}</header><div class="body"><p class="wait"></p><div class="cards">${['A', 'B'].map((k) => `<button class="card c${k}" data-k="${k}"><i data-knight="${k}" data-pose="happy"></i><b>${TEAM[k].name}</b><small></small></button>`).join('')}</div><button class="btn grey" data-quit>돌아가기</button></div></div></div>`);
      $('.pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if ('quit' in b.dataset) { quit(); return; } if (b.dataset.k && !b.disabled) { P.k = b.dataset.k; P.v = null; lay(); say(true); } });
    }
    const late = !P.slots && Date.now() - P.t0 > 7000;
    put($('.wait'), P.slots ? '우리 팀의 기사를 골라 주세요!' : late ? '방을 찾지 못했어요. 코드가 맞는지, 관리자가 방을 열었는지 확인해 주세요.' : '방을 찾는 중…');
    for (const k of 'AB') { const b = $(`[data-k=${k}]`), n = P.slots ? P.slots[k] : -1; b.disabled = !P.slots || n === 2; put($('small', b), !P.slots ? '' : n === 2 ? '다른 기기가 있어요' : n === 1 ? '자리 비움 · 이어서 하기' : '고르기'); }
  }
  function lay() {
    screen('play', `<header class="top">${BRAND}<nav><button class="mini" data-sfx></button><button class="mini" data-quit>나가기</button></nav></header>
      <main class="half h${P.k} solo"><div class="stage">${stage}</div><div class="hud"><div class="plate"><span class="tm"></span><span class="sc"><b>0</b>점</span><span class="zn"></span></div><div class="time hide"><b></b><small></small></div><div class="badges"></div></div><div class="out"></div><div class="mid"></div><div class="lost hide">관리자 화면과 연결이 끊겼어요. 다시 연결하는 중…</div></main>
      <footer class="answer"><div class="tips"></div><form><input id="ans" type="text" enterkeyhint="send" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="40" aria-label="답"><button class="btn" type="submit">제출</button></form><div class="msg"></div></footer>`);
    P.g = garden($('.stage'), P.k, (n, a) => AU.play(n, a)); P.g.set({ score: 0 });
    $('form').addEventListener('submit', submit); $('#ans').addEventListener('input', typing);
    $('.tips').addEventListener('click', (e) => { const b = e.target.closest('[data-tip]'); if (b) { $('#ans').value = b.dataset.tip; submit(); } });
    $('[data-quit]').addEventListener('click', () => { if (confirm('경기에서 나갈까요?')) quit(); });
    $('[data-sfx]').addEventListener('click', () => { AU.sfx = !AU.sfx; store.set('sfx', AU.sfx); draw(); });
    draw();
  }
  function draw() {
    if (!P || !$('.answer')) return; const v = P.v, p = v ? v.ph : 'wait', on = open(), i = $('#ans');
    document.body.dataset.ph = p; if (P.g) P.g.set({ battle: p === 'question' });
    put($('[data-sfx]'), `소리 ${AU.sfx ? '켬' : '끔'}`); put($('.tm'), esc(P.title || P.name || TEAM[P.k].name));
    put($('.badges'), v && (p === 'question' || p === 'closing' || p === 'ready' || (p === 'reveal' && !P.busy)) ? ['dbl', 'auto'].filter((a) => v[a]).map((a) => `<span class="badge"><i data-icon="${a}"></i>${ADV[a]}</span>`).join('') : ''); paint($('.badges'));
    i.disabled = !on; $('form .btn').disabled = !on; i.placeholder = on ? '답을 입력하세요' : p === 'question' ? '시간이 끝났어요' : '문제를 기다리는 중';
    if (!on) tip([]); if (p !== 'question' && p !== 'closing') msg('', '');
    cls($('.answer'), 'off', !on);
    const l = v && v.last;
    put($('.out'), p === 'reveal' && !P.busy && l ? (l.tier ? `<div class="res r-${l.tier}"><em>${J.TIERS[l.tier].name}</em><b>${esc(l.name)}</b><span>+${l.pts}점${l.dbl ? ' (2배)' : ''}</span></div>` : '<div class="res none"><b>답 없음</b><span>+0점</span></div>') : '');
    let h = '';
    if (!v) h = `<div class="win quest slim"><header>연결 중</header><div class="body"><h3>관리자 화면을 찾는 중…</h3></div></div>`;
    else if (p === 'lobby') h = '<div class="win quest slim"><header>로비</header><div class="body"><h3>입장했어요! 관리자가 경기를 시작하면 바로 이어져요.</h3></div></div>';
    else if (p === 'ready') h = '<div class="win quest slim"><header>준비</header><div class="body"><h3>곧 첫 문제가 나와요!</h3></div></div>';
    else if (p === 'question' || p === 'closing') h = `<div class="win quest"><header>문제 ${v.qi + 1} / ${v.total}</header><div class="body"><h2>${esc(v.q.text)}</h2>${p === 'closing' || P.left <= 0 ? '<p class="over">시간 끝!</p>' : ''}</div></div>`;
    else if (p === 'reveal') h = `<div class="win quest slim"><header>문제 ${v.qi + 1} / ${v.total} 결과</header><div class="body"><h3>${esc(v.q.text)}</h3></div></div>`;
    else if (p === 'final') h = `<div class="win final"><header>최종 결과</header><div class="body"><h2 class="champ c${v.res === 'win' ? P.k : ''}">${v.res === 'win' ? '우리 팀 승리!' : v.res === 'draw' ? '무승부!' : '끝까지 잘 싸웠어요!'}</h2><div class="total"><span class="t${P.k}">우리 팀 점수<b>${v.score}</b></span></div><table>${(v.log || []).map((a, n) => `<tr><th>${n + 1}</th><td>${a.tier ? esc(a.name) : '<span class="dim">답 없음</span>'}</td><td><b>+${a.pts}</b></td></tr>`).join('')}${((d) => (d ? `<tr><th></th><td>심판 조정</td><td><b>${d > 0 ? '+' : '−'}${Math.abs(d)}</b></td></tr>` : ''))(v.score - (v.log || []).reduce((n, a) => n + a.pts, 0))}</table></div></div>`;
    put($('.mid'), h); clockUp();
  }
  function clockUp() {
    if (!P) return; if (!$('.answer')) { if (!P.slots && $('.pick')) pick(); return; }
    const on = P.v && P.v.ph === 'question', el = $('.time'); cls(el, 'hide', !on); cls(el, 'low', on && P.left <= 10000 && !(P.pause > 0)); cls(el, 'frozen', P.pause > 0); cls($('.stage'), 'frozen', on && P.pause > 0);
    if (on) { put($('b', el), clock(P.left)); put($('small', el), P.pause > 0 ? `멈춤 ${Math.ceil(P.pause / 1000)}초` : '남은 시간'); }
    if (P.g) { const s = Math.max(0, P.g.score); put($('.sc b'), String(s)); put($('.zn'), ZONES[P.g.zoneOf(s)].name); }
    cls($('.lost'), 'hide', !(P.v && Date.now() - P.heard > 7000));
  }
  window.GK_PLAYER = { join, leave, get s() { return P; } };
})();
