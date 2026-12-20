/* 깊은 숲 — 파티 (같은 시간에 같은 7문제). PeerJS로 방장 기기와 직접 연결해요. */
(function () {
  'use strict';
  const CFG = window.PCL_CONFIG, ST = window.PCL_STORE, J = window.PCL_JUDGE;
  const T = J.TIERS;
  const APP = () => window.PCL_APP;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 5 }, () => CH[Math.floor(Math.random() * CH.length)]).join('');
  const ANSWER_WAIT = 25000 + 900 + 2500;

  let peer = null, hostConn = null, ctrl = null;
  // 방장 상태
  let H = null;
  // 손님이 보는 상태
  let lobby = { code: '', players: [], started: false };

  function loadPeer() {
    return new Promise((res, rej) => {
      if (window.Peer) return res();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
      s.onload = () => res(); s.onerror = () => rej(new Error('PeerJS를 불러오지 못했어요'));
      document.head.appendChild(s);
    });
  }
  const cleanName = (s) => (s || '').trim().slice(0, 12) || '기사';
  const link = (code) => `${CFG.siteUrl}#party=${code}`;

  // ---------- 창 ----------
  function frame(title, html) { $('modal-title').textContent = title; $('modal-body').innerHTML = html; $('modal').hidden = false; }
  function open(arg) {
    if (ctrl && !ctrl.done && (H ? !H.started : !lobby.started)) { renderLobby(); return; }
    const s = ST.s;
    frame('파티', `<p>친구들과 같은 시간에 같은 7문제를 풀어요. 희귀한 답일수록 높은 점수, <b>방에서 나만 낸 답은 +25점</b>!</p>
      <label class="field"><span>내 이름 (조 이름)</span><input id="pt-name" maxlength="12" value="${esc(s.name || '')}" placeholder="예: 3조 · 다니엘"></label>
      <button class="gold" id="pt-make">방 만들기</button>
      <label class="check"><input type="checkbox" id="pt-spec"> 진행자 화면으로만 쓰기 (나는 문제를 풀지 않아요)</label>
      <div class="or">또는 참여하기</div>
      <div class="join-row"><input id="pt-code" maxlength="5" placeholder="방 코드" value="${esc((arg && arg.code) || '')}" autocomplete="off"><button class="gold" id="pt-join">참여</button></div>
      <p class="muted" id="pt-msg" style="margin-top:10px"></p>`);
    $('pt-make').addEventListener('click', () => create(cleanName($('pt-name').value), $('pt-spec').checked));
    $('pt-join').addEventListener('click', () => join(cleanName($('pt-name').value), $('pt-code').value.trim().toUpperCase()));
    $('pt-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('pt-join').click(); });
    if (arg && arg.code) $('pt-name').focus();
  }
  const msg = (t) => { const m = $('pt-msg'); if (m) m.textContent = t; };

  function renderLobby() {
    const code = H ? H.code : lobby.code;
    const players = H ? [...H.players.values()].map((p) => ({ id: p.id, name: p.name })) : lobby.players;
    const isHost = !!H;
    frame('파티 방', `<p class="muted" style="text-align:center;margin:0">방 코드</p><div class="code-big">${esc(code)}</div>
      <p style="text-align:center"><button class="linkish" id="pt-copy">참여 링크 복사</button></p>
      <ul class="players">${players.map((p) => `<li><span>${esc(p.name)}${ctrl && p.id === ctrl.me ? ' (나)' : ''}</span><span class="ok">✓</span></li>`).join('') || '<li class="muted">아직 아무도 없어요</li>'}</ul>
      ${isHost && H.spectator ? '<p class="muted">이 화면은 진행자 화면이에요. 문제와 답 공개만 보여 줘요.</p>' : ''}
      ${isHost ? `<button class="gold" id="pt-start" ${players.length ? '' : 'disabled'}>시작 (${players.length}명)</button>` : '<p style="text-align:center">방장이 시작하기를 기다리는 중…</p>'}
      <p style="margin-top:10px"><button class="parch-btn" id="pt-leave">방 나가기</button></p>`);
    $('pt-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(link(code)); APP().pop('참여 링크를 복사했어요'); } catch (e) { APP().openModal('text', { title: '참여 링크', text: link(code) }); } });
    $('pt-leave').addEventListener('click', () => { leave(); APP().closeModal(); });
    if (isHost) $('pt-start').addEventListener('click', hostStart);
  }

  // ---------- 컨트롤러 (게임 화면이 써요) ----------
  function makeCtrl(me, isHost, spectator) {
    return {
      me, isHost, spectator, done: false,
      answer(i, pick) {
        const p = { t: pick.t, a: pick.a, p: pick.p, h: pick.h ? 1 : 0 };
        if (isHost) hostAnswer(me, i, p); else if (hostConn) hostConn.send({ t: 'ans', i, pick: p });
      },
      next() { if (isHost) hostNext(); },
      leave() { leave(); },
      summary() { return ctrl && ctrl.final; },
    };
  }

  // ---------- 방장 ----------
  async function create(name, spectator) {
    ST.s.name = name; ST.save();
    msg('방을 만드는 중…');
    try { await loadPeer(); } catch (e) { msg(e.message); return; }
    leave();
    const tryOpen = (n) => {
      const code = newCode();
      const p = new window.Peer(CFG.peerPrefix + code, { debug: 0 });
      p.on('open', (id) => {
        peer = p;
        H = { code, spectator, players: new Map(), started: false, i: -1, answers: new Map(), done: new Set(), timer: 0, ids: [] };
        ctrl = makeCtrl(id, true, spectator);
        if (!spectator) H.players.set(id, { id, name, total: 0, dragons: 0, conn: null });
        renderLobby();
      });
      p.on('connection', (conn) => {
        conn.on('data', (m) => hostHandle(conn, m));
        conn.on('close', () => { if (H && H.players.has(conn.peer)) { H.players.delete(conn.peer); hostLobbyBroadcast(); if (H.started) hostMaybeFinish(); } });
      });
      p.on('error', (e) => {
        if (e.type === 'unavailable-id' && n < 4) { p.destroy(); tryOpen(n + 1); return; }
        if (!H) msg('방을 만들지 못했어요. 인터넷 연결을 확인해 주세요.');
      });
      p.on('disconnected', () => { try { p.reconnect(); } catch (e) { /* 무시 */ } });
    };
    tryOpen(0);
  }
  function send(conn, m) { try { conn.open && conn.send(m); } catch (e) { /* 무시 */ } }
  function bcast(m) { for (const p of H.players.values()) if (p.conn) send(p.conn, m); }
  function playersPublic() { return [...H.players.values()].map((p) => ({ id: p.id, name: p.name })); }
  function hostLobbyBroadcast() { bcast({ t: 'lobby', code: H.code, players: playersPublic() }); if (!H.started && !$('modal').hidden) renderLobby(); }
  function hostHandle(conn, m) {
    if (!H || !m) return;
    if (m.t === 'hello') {
      if (H.started) { send(conn, { t: 'deny', msg: '이미 시작한 방이에요. 다음 판을 기다려 주세요.' }); setTimeout(() => conn.close(), 500); return; }
      if (H.players.size >= 30) { send(conn, { t: 'deny', msg: '방이 꽉 찼어요.' }); return; }
      H.players.set(conn.peer, { id: conn.peer, name: cleanName(m.name), total: 0, dragons: 0, conn });
      hostLobbyBroadcast();
    } else if (m.t === 'ans') hostAnswer(conn.peer, m.i, m.pick);
  }
  function hostStart() {
    if (!H || H.started || !H.players.size) return;
    const today = ST.dailyQs(ST.today()).map((q) => q.id);
    const qs = ST.randomQs(7, today);
    H.started = true; H.ids = qs.map((q) => q.id); H.i = -1;
    for (const p of H.players.values()) { p.total = 0; p.dragons = 0; }
    bcast({ t: 'start', ids: H.ids });
    APP().party.start(ctrl, qs);
    setTimeout(() => hostQ(0), 1200);
  }
  function hostQ(i) {
    H.i = i; H.answers = new Map();
    bcast({ t: 'q', i });
    APP().party.prompt(i);
    clearTimeout(H.timer); H.timer = setTimeout(() => hostFinishQ(i), ANSWER_WAIT);
    hostStatus();
  }
  function hostAnswer(id, i, pick) {
    if (!H || i !== H.i || H.done.has(i) || H.answers.has(id) || !H.players.has(id)) return;
    H.answers.set(id, pick);
    hostStatus();
    hostMaybeFinish();
  }
  function hostMaybeFinish() { if (H && H.started && !H.done.has(H.i) && H.answers.size >= H.players.size) hostFinishQ(H.i); }
  function hostStatus() {
    const answered = [...H.answers.keys()];
    const st = { t: 'status', i: H.i, players: playersPublic(), answered };
    bcast(st); statusPanel(st);
  }
  function hostFinishQ(i) {
    if (!H || H.done.has(i)) return;
    H.done.add(i); clearTimeout(H.timer);
    const list = [...H.players.values()];
    const count = new Map();
    for (const p of list) { const a = H.answers.get(p.id); if (a && a.t) count.set(J.norm(a.a), (count.get(J.norm(a.a)) || 0) + 1); }
    const rows = list.map((p) => {
      const a = H.answers.get(p.id) || { t: null, a: '', p: 0, h: 0 };
      const bonus = a.t && list.length > 1 && count.get(J.norm(a.a)) === 1 ? 25 : 0;
      p.total += (a.p || 0) + bonus; if (a.t === 'l') p.dragons++;
      return { id: p.id, name: p.name, t: a.t, a: a.a, p: a.p || 0, h: a.h, bonus, total: p.total };
    }).sort((x, y) => (y.p + y.bonus) - (x.p + x.bonus));
    let hintTo = [];
    if (i === 3 && list.length > 1) { const low = Math.min(...list.map((p) => p.total)); hintTo = list.filter((p) => p.total === low).map((p) => p.id); }
    const m = { t: 'rev', i, rows, hintTo };
    bcast(m); revPanel(m);
    APP().party.reveal(i, rows, { hintTo });
  }
  function hostNext() {
    if (!H) return;
    if (H.i < H.ids.length - 1) hostQ(H.i + 1);
    else {
      const standings = [...H.players.values()].map((p) => ({ id: p.id, name: p.name, total: p.total, dragons: p.dragons })).sort((a, b) => b.total - a.total);
      bcast({ t: 'end', standings });
      finalize(standings);
      H.started = false; H.done = new Set();
    }
  }
  function finalize(standings) {
    const me = ctrl.me;
    ctrl.final = { count: standings.length, rank: standings.findIndex((s) => s.id === me) + 1 || null, standings: standings.map((s) => ({ name: s.name, total: s.total, dragons: s.dragons, me: s.id === me })) };
    APP().party.end(ctrl.final);
  }

  // ---------- 손님 ----------
  async function join(name, code) {
    if (!/^[A-Z0-9]{5}$/.test(code)) { msg('방 코드 5자리를 입력해 주세요.'); return; }
    ST.s.name = name; ST.save();
    msg('방을 찾는 중…');
    try { await loadPeer(); } catch (e) { msg(e.message); return; }
    leave();
    const p = new window.Peer({ debug: 0 });
    peer = p;
    p.on('open', (id) => {
      ctrl = makeCtrl(id, false, false);
      lobby = { code, players: [], started: false };
      const c = p.connect(CFG.peerPrefix + code, { reliable: true });
      hostConn = c;
      const to = setTimeout(() => { if (!lobby.players.length) msg('방을 찾지 못했어요. 코드를 확인해 주세요.'); }, 9000);
      c.on('open', () => { c.send({ t: 'hello', name }); });
      c.on('data', (m) => { clearTimeout(to); guestHandle(m); });
      c.on('close', () => { if (ctrl && !ctrl.done && hostConn === c) { const was = lobby.started; leave(); if (was) APP().party.lost('방장과 연결이 끊겼어요'); else msg('방과 연결이 끊겼어요.'); } });
    });
    p.on('error', (e) => { if (e.type === 'peer-unavailable') msg('방을 찾지 못했어요. 코드를 확인해 주세요.'); else msg('연결하지 못했어요. 인터넷을 확인해 주세요.'); });
  }
  function guestHandle(m) {
    if (!m || !ctrl) return;
    switch (m.t) {
      case 'lobby': lobby.players = m.players; lobby.code = m.code; if (!lobby.started) renderLobby(); break;
      case 'deny': msg(m.msg); leave(); break;
      case 'start': {
        lobby.started = true; ctrl.done = false;
        const bank = window.PCL_BANK;
        const qs = m.ids.map((id) => bank.find((q) => q.id === id)).filter(Boolean);
        if (qs.length !== m.ids.length) { APP().party.lost('문제 목록이 달라요. 새로 고침한 뒤 다시 참여해 주세요.'); leave(); return; }
        APP().party.start(ctrl, qs);
        break;
      }
      case 'q': APP().party.prompt(m.i); break;
      case 'status': statusPanel(m); break;
      case 'rev': revPanel(m); APP().party.reveal(m.i, m.rows, { hintTo: m.hintTo }); break;
      case 'end': finalize(m.standings); lobby.started = false; break;
      case 'close': if (lobby.started) APP().party.lost('방장이 방을 닫았어요'); leave(); break;
    }
  }

  // ---------- 방 표시 ----------
  function statusPanel(m) {
    const set = new Set(m.answered);
    APP().party.room(`<h4>문제 ${m.i + 1} · 답을 낸 기사 ${set.size} / ${m.players.length}</h4><ol>${m.players.map((p) => `<li class="${ctrl && p.id === ctrl.me ? 'me' : ''}"><span class="nm">${esc(p.name)}</span><span class="an">${set.has(p.id) ? '✓ 제출' : '…'}</span></li>`).join('')}</ol>`);
  }
  function revPanel(m) {
    APP().party.room(`<h4>문제 ${m.i + 1} · 방 안의 답</h4><ol>${m.rows.map((r) => `<li class="${ctrl && r.id === ctrl.me ? 'me' : ''}"><span class="nm">${esc(r.name)}</span><span class="an" style="color:${r.t ? `var(--t-${r.t})` : 'var(--t-m)'}">${r.t ? esc(r.a) + ' · ' + T[r.t].name : '시간 초과'}${r.bonus ? ' <span class="uniq">유일 +25</span>' : ''}</span><span class="pt">+${r.p + r.bonus} <small style="color:#8f9bbd">(${r.total})</small></span></li>`).join('')}</ol>`);
  }

  function leave() {
    if (H) { try { bcast({ t: 'close' }); } catch (e) { /* 무시 */ } clearTimeout(H.timer); }
    const p = peer;
    H = null; hostConn = null; peer = null;
    if (ctrl) ctrl.done = true;
    ctrl = null; lobby = { code: '', players: [], started: false };
    if (p) setTimeout(() => { try { p.destroy(); } catch (e) { /* 무시 */ } }, 300);
  }
  addEventListener('beforeunload', () => leave());

  window.PCL_PARTY = { open, leave };
})();
