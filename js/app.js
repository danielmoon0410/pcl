/* 깊은 숲 — 게임 진행과 화면 */
(function () {
  'use strict';
  const ST = window.PCL_STORE, J = window.PCL_JUDGE, SC = window.PCL_SCENE, AU = window.PCL_AUDIO, SP = window.PCL_SPRITES, CFG = window.PCL_CONFIG;
  const T = J.TIERS, RANK = J.RANK;
  const ROUND_MS = 25000, N_Q = 7;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fmtN = (n) => Math.round(n).toLocaleString('ko-KR');
  // 받침에 따라 을/를
  const eul = (w) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? '을' : '를'); };
  const S = () => ST.s;
  const app = $('app');

  // ---------- 작은 알림 ----------
  let popT = 0;
  function pop(html, ms) { const p = $('pop'); p.innerHTML = html; p.hidden = false; clearTimeout(popT); popT = setTimeout(() => { p.hidden = true; }, ms || 2600); }

  // ---------- 설정 적용 ----------
  function applySettings() {
    const st = S().settings;
    AU.setSfx(st.sound);
    SC.setReducedMotion(st.reduced);
    app.classList.toggle('rm', !!st.reduced);
    app.classList.toggle('hc', !!st.contrast);
    $('btn-music').classList.toggle('off', !st.music);
  }

  // ---------- 화면 크기 (휴대폰 키보드 대응) ----------
  function fitViewport() {
    const vv = window.visualViewport;
    const h = vv ? vv.height : innerHeight;
    document.documentElement.style.setProperty('--app-h', h + 'px');
    app.style.top = (vv ? vv.offsetTop : 0) + 'px';
    reground();
  }
  function placeGround() {
    const H = app.clientHeight || innerHeight;
    let y = H * 0.7;
    if (cur === 'home') { const r = document.querySelector('.home-actions').getBoundingClientRect(); y = r.top - app.getBoundingClientRect().top - 6; y = Math.min(Math.max(y, H * 0.42), H * 0.78); }
    else if (cur === 'play') { const r = $('bar').getBoundingClientRect(), r2 = $('btn-next').getBoundingClientRect(); const top = Math.min(r.height ? r.top : 1e9, r2.height ? r2.top : 1e9, $('toast').hidden ? 1e9 : $('toast').getBoundingClientRect().top); y = (top < 1e9 ? top - app.getBoundingClientRect().top : H * 0.88) - 26; y = Math.min(Math.max(y, H * 0.5), H * 0.86); }
    SC.layout({ groundFrac: y / H });
  }
  function reground() { placeGround(); requestAnimationFrame(placeGround); }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fitViewport); visualViewport.addEventListener('scroll', fitViewport); }
  addEventListener('resize', fitViewport);

  // ---------- 화면 전환 ----------
  let cur = 'home';
  function show(name) {
    cur = name;
    for (const n of ['home', 'play', 'results']) $('screen-' + n).classList.toggle('on', n === name);
    app.classList.toggle('at-home', name === 'home');
    app.classList.toggle('at-results', name === 'results');
    reground();
  }

  // ---------- 위쪽 표시 ----------
  function hud() {
    $('hud-depth').querySelector('b').textContent = fmtN(G.depth) + 'm';
    $('hud-score').querySelector('b').textContent = fmtN(G.score);
    const pips = $('pips'); pips.innerHTML = '';
    for (let i = 0; i < (G.qs.length || N_Q); i++) {
      const el = document.createElement('i'); const pk = G.picks[i];
      if (pk) el.className = pk.t || 'm'; else if (i === G.i && G.phase !== 'idle') el.className = 'now';
      pips.appendChild(el);
    }
  }

  // ---------- 괴물 아이콘 ----------
  function monIcon(t, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    if (t) drawIcon(c, t);
    return c;
  }
  function drawIcon(c, t) {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    if (!t) return;
    const sp = SP.monsterSprite(t, 0), k = Math.max(1, Math.floor(Math.min(c.width / sp.width, c.height / sp.height)));
    const sc = Math.min(c.width / sp.width, c.height / sp.height) < 1 ? Math.min(c.width / sp.width, c.height / sp.height) : k;
    const w = sp.width * sc, h = sp.height * sc;
    g.drawImage(sp, Math.round((c.width - w) / 2), Math.round(c.height - h), w, h);
  }
  function charIcon(id, w, h, locked) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const sp = locked ? SP.silhouette(id) : SP.charSprite(id, 0);
    const k = Math.min(w / sp.width, h / sp.height);
    g.drawImage(sp, Math.round((w - sp.width * k) / 2), Math.round(h - sp.height * k), sp.width * k, sp.height * k);
    return c;
  }

  // ---------- 한 판 ----------
  const G = { mode: null, date: null, qs: [], i: 0, picks: [], score: 0, depth: 0, phase: 'idle', deadline: 0, timer: 0, hints: 2, hintNow: null, sugg: null, fast: false, party: null, busy: false, lastTick: 0 };

  function resetRun(mode, qs, extra) {
    Object.assign(G, { mode, qs, i: 0, picks: [], score: 0, depth: 0, phase: 'idle', hints: 2, hintNow: null, sugg: null, fast: false, party: null, date: null }, extra || {});
    SC.setDepth(0); SC.clearMarks(); SC.lurk(false);
  }

  function startDaily(date, mode) {
    date = date || ST.today(); mode = mode || (date === ST.today() ? 'daily' : 'past');
    const done = S().days[date];
    if (done) { showStoredResult(date); return; }
    const qs = ST.dailyQs(date);
    resetRun(mode, qs, { date });
    const pg = S().prog;
    if (pg && pg.date === date && pg.mode === mode) {
      G.picks = pg.picks.slice(); G.hints = pg.hints ?? 2; G.i = pg.i;
      if (pg.started === pg.i && G.i < N_Q) { G.picks.push({ t: null, a: '', p: 0, timeout: true }); G.i++; }
      G.score = G.picks.reduce((a, p) => a + (p.p || 0), 0); G.depth = G.score * 10; SC.setDepth(G.depth);
    }
    saveProg();
    beginPlay();
  }
  function startPractice() {
    const ex = ST.dailyQs(ST.today()).map((q) => q.id).concat(S().recent || []);
    const qs = ST.randomQs(N_Q, ex);
    S().recent = (S().recent || []).concat(qs.map((q) => q.id)).slice(-35); ST.save();
    resetRun('practice', qs);
    beginPlay();
  }
  function beginPlay() {
    closeModal();
    show('play');
    $('room').hidden = !G.party;
    hud();
    if (G.i >= G.qs.length) { finish(); return; }
    if (G.party) { waitForParty(); return; }
    nextPrompt();
  }
  function saveProg() {
    if (G.mode !== 'daily' && G.mode !== 'past') return;
    S().prog = { date: G.date, mode: G.mode, i: G.i, picks: G.picks, hints: G.hints, started: G.phase === 'answer' || G.phase === 'ready' ? G.i : -1 };
    ST.save();
  }

  function setBar(on) { $('bar').hidden = !on; $('answer').disabled = !on; }
  function clearOverlays() { $('result').hidden = true; $('say').hidden = true; $('banner').hidden = true; $('btn-next').hidden = true; $('skip').hidden = true; $('toast').hidden = true; $('ready').hidden = true; }

  async function nextPrompt() {
    const q = G.qs[G.i];
    clearOverlays();
    G.phase = 'ready'; G.sugg = null; G.hintNow = null; G.fast = false;
    saveProg();
    $('qnum').textContent = `문제 ${G.i + 1} / ${G.qs.length}`;
    $('prompt').textContent = q.q;
    $('card').classList.remove('dim');
    $('answer').value = '';
    setBar(true);
    $('answer').disabled = true;
    $('btn-go').disabled = true;
    $('btn-hint').disabled = true;
    updHint();
    timerDraw(1, 25);
    SC.lurk(true);
    hud();
    $('ready').hidden = false; $('ready-n').textContent = '1';
    AU.play('ready');
    await sleep(S().settings.reduced ? 300 : 900);
    $('ready').hidden = true;
    G.phase = 'answer';
    G.deadline = performance.now() + ROUND_MS;
    $('answer').disabled = false; $('btn-go').disabled = false; updHint();
    if (!(G.party && G.party.spectator)) $('answer').focus({ preventScroll: true });
    clearInterval(G.timer); G.lastTick = 26;
    G.timer = setInterval(tick, 100);
    reground();
  }
  function timerDraw(frac, secs) {
    $('timer-arc').style.strokeDashoffset = String(119.4 * (1 - frac));
    $('timer-n').textContent = String(secs);
    $('timer').classList.toggle('low', secs <= 5);
  }
  function tick() {
    if (G.phase !== 'answer') { clearInterval(G.timer); return; }
    const left = G.deadline - performance.now();
    const secs = Math.max(0, Math.ceil(left / 1000));
    timerDraw(Math.max(0, left / ROUND_MS), secs);
    if (secs <= 5 && secs < G.lastTick && secs > 0) AU.play('tick');
    G.lastTick = secs;
    if (left <= 0) { clearInterval(G.timer); onTimeout(); }
  }
  function updHint() {
    $('hint-n').textContent = String(G.hints);
    $('btn-hint').disabled = G.phase !== 'answer' || G.hints <= 0 || !!G.hintNow;
  }
  function toast(html, cls) { const t = $('toast'); t.className = 'toast' + (cls ? ' ' + cls : ''); t.innerHTML = html; t.hidden = false; reground(); }

  function onHint() {
    if (G.phase !== 'answer' || G.hints <= 0 || G.hintNow) return;
    const h = J.hint(G.qs[G.i]);
    if (!h) { toast('이 문제에는 힌트가 없어요'); return; }
    G.hints--; G.hintNow = h; updHint(); AU.play('hint');
    toast(`💡 초성 힌트 · <b>${esc(h.text)}</b> <br><small>(${T[h.tier].name} 답 · 이 문제는 10점 빠져요)</small>`, 'hint');
    saveProg();
    $('answer').focus({ preventScroll: true });
  }

  function onSubmit(e) {
    e && e.preventDefault();
    if (G.phase !== 'answer') return;
    const raw = $('answer').value;
    const q = G.qs[G.i];
    let res = J.judge(q, raw);
    if (G.sugg && J.norm(raw) === J.norm(G.sugg.name)) res = { kind: 'hit', entry: G.sugg };
    if (res.kind === 'empty') { $('bar').classList.remove('shake'); void $('bar').offsetWidth; $('bar').classList.add('shake'); return; }
    if (res.kind === 'nope') { AU.play('miss'); toast(esc(res.msg)); afterMiss(); return; }
    if (res.kind === 'miss') { AU.play('miss'); toast(`‘${esc(raw.trim())}’ — 목록에 없어요. 다시 해 봐요.`); afterMiss(); return; }
    if (res.kind === 'suggest') {
      if (S().settings.corrections) {
        G.sugg = res.entry; $('answer').value = res.entry.name;
        toast(`혹시 <b>‘${esc(res.entry.name)}’</b>?<br><small>전진을 누르면 이걸로 낼게요 · 아니면 계속 입력</small>`);
        AU.play('click');
        return;
      }
      res = { kind: 'hit', entry: res.entry };
    }
    accept(res.entry);
  }
  function afterMiss() {
    G.sugg = null;
    if (S().settings.clearWrong) $('answer').value = '';
    $('answer').focus({ preventScroll: true });
  }

  function accept(entry) {
    G.phase = 'reveal'; clearInterval(G.timer);
    AU.play('submit');
    const base = T[entry.tier].pts, hinted = !!G.hintNow;
    const pick = { t: entry.tier, a: entry.name, p: Math.max(0, base - (hinted ? 10 : 0)), h: hinted };
    if (G.party) { G.party.answer(G.i, pick); waitReveal(pick); return; }
    G.picks.push(pick); G.i++; saveProg();
    reveal(pick);
  }
  function onTimeout() {
    if (G.phase !== 'answer') return;
    G.phase = 'reveal';
    const pick = { t: null, a: '', p: 0, timeout: true };
    if (G.party) { if (!G.party.spectator) G.party.answer(G.i, pick); waitReveal(pick); return; }
    G.picks.push(pick); G.i++; saveProg();
    reveal(pick);
  }

  // 파티: 다른 사람을 기다려요
  function waitReveal(pick) {
    setBar(false); $('toast').hidden = true;
    if (G.party && G.party.spectator) { $('card').classList.add('dim'); return; }
    $('card').classList.add('dim');
    if (!(G.party && G.party.spectator)) { $('say').hidden = false; $('say').textContent = pick.t ? `“${pick.a}” — 다른 기사들을 기다리는 중…` : '시간이 다 됐어요 — 기다리는 중…'; }
  }

  const QUIPS = {
    c: ['좋아.', '오케이!', '계속 가자.', '알겠어.'], x: ['하하, 다들 그 답이지.', '아깝다, 영리했는데!', '역시 그거지!'],
    s: ['오!', '좋아!', '날카로운데.'], r: ['와우!', '깊은 답이다!', '대단해.'], d: ['엄청 희귀해!', '누가 알았겠어?', '와!'], l: ['말도 안 돼!', '전설이다!', '계시가 임했다!'],
    m: ['앗.', '흠.', '다음 문제.', '아깝다.', '계속 가자.'],
  };
  const QP = { c: 0.3, x: 1, s: 0.7, r: 1, d: 1, l: 1, m: 0.6 };
  const quip = (k) => (Math.random() < QP[k] ? QUIPS[k][Math.floor(Math.random() * QUIPS[k].length)] : '');

  // 결과 연출: 걸어 들어가서 괴물과 싸워요
  async function reveal(pick, bonus) {
    G.busy = true; G.fast = false;
    $('result').hidden = true; $('btn-next').hidden = true;
    setBar(false); $('toast').hidden = true; $('card').classList.add('dim'); SC.lurk(false);
    const last = G.party ? G.i >= G.qs.length - 1 : G.i >= G.qs.length;
    const total = pick.p + (bonus || 0);
    if (!pick.t) {
      AU.play('timeout');
      $('skip').hidden = true;
      await SC.stumble();
      SC.say(quip('m') || '앗.', 1600);
      showResult(null, pick, 0);
    } else {
      $('say').hidden = false; $('say').textContent = `“${pick.a}” ▶`;
      $('skip').hidden = false;
      const from = G.depth, to = G.depth + total * 10;
      SC.setMarks(['c', 's', 'r', 'd', 'l'].map((t) => ({ m: from + T[t].pts * 10, label: `${T[t].name} · ${T[t].pts}`, color: getComputedStyle(app).getPropertyValue('--t-' + t).trim() || '#fff' })));
      SC.spawn(pick.t, to);
      const steps = setInterval(() => AU.play('step'), 260);
      const dur = Math.min(3200, 900 + (to - from) * 1.7);
      await anim(() => SC.walkTo(to, dur, () => AU.play('pass')));
      clearInterval(steps);
      $('say').hidden = true;
      await anim(() => SC.fight(pick.t, () => { AU.play('slash'); setTimeout(() => AU.play('hit'), 40); }));
      AU.play('defeat', RANK[pick.t]);
      SC.clearMarks();
      G.depth = to; G.score += total;
      const q = quip(pick.t); if (q) SC.say(q, 1800);
      showResult(pick.t, pick, bonus || 0);
    }
    $('skip').hidden = true;
    hud();
    G.busy = false;
    if (G.party) { partyAfterReveal(last); return; }
    $('btn-next').textContent = last ? '결과 보기 ▶' : '더 깊이 ▶';
    $('btn-next').hidden = false;
    if (last) { $('banner').hidden = false; $('banner').textContent = '여정 완료'; AU.play('complete'); }
    reground();
    $('btn-next').focus({ preventScroll: true });
  }
  function anim(fn) { const p = fn(); if (G.fast) SC.skip(); return p; }
  function showResult(t, pick, bonus) {
    const r = $('result'); r.hidden = false;
    const col = t ? `var(--t-${t})` : 'var(--t-m)';
    r.style.setProperty('--tc', col);
    drawIcon($('result-icon'), t);
    $('result-icon').style.visibility = t ? 'visible' : 'hidden';
    $('result-tier').textContent = t ? T[t].name : '전진 실패';
    $('result-ans').textContent = t ? `“${pick.a}”` : '';
    if (t) {
      const extra = [pick.h ? '힌트 −10' : '', bonus ? `유일한 답 +${bonus}` : ''].filter(Boolean).join(' · ');
      $('result-pts').innerHTML = `<b>+${pick.p + (bonus || 0)}점</b> · ${fmtN((pick.p + (bonus || 0)) * 10)}m 전진${extra ? `<br><small>${extra}</small>` : ''}`;
      $('result-flavor').textContent = `${eul(T[t].mon)} 물리쳤어요 · ${T[t].flavor}`;
    } else { $('result-pts').innerHTML = '+0점'; $('result-flavor').textContent = '시간이 다 됐어요.'; }
  }
  function onNext() {
    if (G.busy || $('btn-next').hidden) return;
    AU.play('click');
    $('result').hidden = true; $('banner').hidden = true; $('btn-next').hidden = true;
    if (G.party) { G.party.next(); return; }
    if (G.i >= G.qs.length) finish(); else nextPrompt();
  }

  // ---------- 끝 ----------
  function finish() {
    G.phase = 'done'; clearInterval(G.timer);
    const run = { mode: G.mode, date: G.date, qs: G.qs, picks: G.picks, score: G.score, party: G.party ? G.party.summary() : null };
    const fresh = ST.record(run);
    if (G.mode === 'daily' && window.PCL_LEAGUE) window.PCL_LEAGUE.submit(G.date, G.score);
    if (fresh.length) setTimeout(() => AU.play('unlock'), 500);
    renderResults(run, fresh);
  }
  function showStoredResult(date) {
    const d = S().days[date]; if (!d) return;
    const bank = window.PCL_BANK;
    let qs = (d.ids || []).map((id) => bank.find((q) => q.id === id)).filter(Boolean);
    if (qs.length !== d.p.length) qs = ST.dailyQs(date);
    const run = { mode: d.live ? 'daily' : 'past', date, qs, picks: d.p, score: d.s };
    resetRun(run.mode, qs, { date }); G.picks = d.p; G.score = d.s; G.depth = d.s * 10; SC.setDepth(G.depth);
    closeModal();
    renderResults(run, []);
  }

  // 점수 분포 (추정): 감마 분포 k=3, θ=60
  const dens = (x) => (x * x * Math.exp(-x / 60)) / (2 * 216000);
  const cdf = (x) => { const u = x / 60; return 1 - Math.exp(-u) * (1 + u + (u * u) / 2); };
  const dateKo = (s) => { const d = ST.parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

  function renderResults(run, fresh) {
    show('results');
    const box = $('res'); box.innerHTML = '';
    $('screen-results').scrollTop = 0;
    const kind = run.mode === 'daily' ? '오늘의 여정 완료' : run.mode === 'past' ? `${dateKo(run.date)} 여정` : run.mode === 'party' ? '파티 완료' : '연습 완료';
    const zi = SC.zoneAtScore(run.score), Z = SC.ZONES;
    const best = run.picks.reduce((b, p) => (p.t && (!b || RANK[p.t] > RANK[b]) ? p.t : b), null);
    const h = [];
    h.push(`<div class="res-head"><span class="brand">깊은 숲</span><span class="kind">${kind}</span></div>`);
    h.push(`<div class="big-score">${fmtN(run.score)}<small>점</small></div>`);
    h.push('<div class="tiles" id="tiles"></div>');
    h.push(`<div class="rarest" style="--tc:${best ? `var(--t-${best})` : '#cfd8ea'}"><b>${best ? T[best].name : '—'}</b><small>${best ? `가장 희귀한 답 · ${T[best].mon}` : '아직 괴물을 만나지 못했어요'}</small></div>`);
    if (fresh && fresh.length) for (const id of fresh) { const ch = SP.CHARS.find((c) => c.id === id); h.push(`<div class="unlocks" data-ch="${id}"><span class="ic"></span><div><b>새 동료 · ${esc(ch.name)}</b><br><small>옷장에서 입을 수 있어요</small></div></div>`); }
    if (run.mode === 'party' && run.party) h.push(partyStandingsHtml(run.party));
    if (run.mode !== 'party') {
      const pct = Math.round(cdf(run.score) * 100);
      h.push(`<div class="curve">${curveSvg(run.score)}<p>추정 · 다른 기사들 약 ${pct}%보다 깊이 들어갔어요</p><div class="dep">▶ ${fmtN(run.score * 10)}m 전진 · ${Z[zi].name}</div></div>`);
    }
    h.push(`<button class="gold big" id="btn-share">결과 공유하기 ↗</button>`);
    const go = run.qs.find((q) => q.go);
    h.push(`<div class="sec"><div class="sec-h">더 깊이 묵상하기</div><div class="deeper">${go ? `오늘의 길은 <span class="go-ref">${esc(go.go)}</span> 말씀을 지나갔어요.<br>오늘 이 말씀을 천천히 소리 내어 읽어 보세요.` : `<span class="go-ref">시편 147편 16절</span><br>눈을 양털같이 내리시는 하나님을 생각하며, 오늘 만난 말씀 하나를 붙잡아 보세요.`}</div></div>`);
    h.push('<div class="sec"><div class="sec-h">내 답 <em>눌러서 모든 답 보기</em></div><div id="ans-list"></div></div>');
    h.push(`<div class="sec climb"><div class="sec-h">나의 여정 <em>높을수록 높은 점수</em></div>${climbSvg(run.picks)}</div>`);
    if (run.mode === 'party') h.push('<button class="parch-btn wide" id="btn-again">홈으로</button>');
    else h.push('<button class="parch-btn wide" id="btn-again">계속하기 · 연습</button>');
    h.push('<div class="row2"><button class="outline-btn" id="btn-home2">⌂ 홈</button><button class="outline-btn" id="btn-past2">지난 날들</button></div>');
    h.push('<div class="sec zones"><div class="sec-h">숲의 구역</div>' + Z.map((z, i) => { const p = SC.palette(z.at + 1).c; const sw = `linear-gradient(rgb(${p.top.map((v) => v | 0)}), rgb(${p.bot.map((v) => v | 0)}) 60%, rgb(${p.snow.map((v) => v | 0)}) 60%)`; return `<div class="z${i === zi ? ' on' : ''}"><span class="sw" style="background:${sw}"></span><span>${z.icon} ${z.name}${i === zi ? ' ◀ 나' : ''}</span><span class="rng">${z.min}–${z.max}</span></div>`; }).join('') + '</div>');
    box.innerHTML = h.join('');
    // 타일
    const tiles = $('tiles');
    run.picks.forEach((p) => {
      const d = document.createElement('div'); d.className = 'tile' + (p.t ? '' : ' m');
      if (p.t) { d.style.setProperty('--tc', `var(--t-${p.t})`); d.appendChild(monIcon(p.t, 30, 24)); d.appendChild(document.createTextNode(String(p.p + (p.b || 0)))); }
      else d.innerHTML = '✕<span style="font-size:10px">—</span>';
      tiles.appendChild(d);
    });
    box.querySelectorAll('.unlocks').forEach((u) => u.querySelector('.ic').appendChild(charIcon(u.dataset.ch, 40, 44)));
    // 답 목록
    const list = $('ans-list');
    run.qs.forEach((q, i) => {
      const p = run.picks[i] || { t: null, p: 0 };
      const row = document.createElement('div'); row.className = 'ans'; row.style.setProperty('--tc', p.t ? `var(--t-${p.t})` : 'var(--t-m)');
      const b = document.createElement('button'); b.setAttribute('aria-expanded', 'false');
      b.innerHTML = `<span class="n">${i + 1}</span><span class="ic"></span><span><span class="q">${esc(q.q)}</span><span class="a">${p.t ? esc(p.a) : '답 없음'}</span><span class="t">${p.t ? T[p.t].name : '시간 초과'}${p.h ? ' · 💡' : ''}${p.b ? ` · 유일한 답 +${p.b}` : ''}</span></span><span class="p">+${(p.p || 0) + (p.b || 0)}</span><span class="plus">+</span>`;
      b.querySelector('.ic').appendChild(monIcon(p.t, 34, 26));
      const all = document.createElement('div'); all.className = 'all'; all.hidden = true;
      b.addEventListener('click', () => {
        if (!all.innerHTML) {
          const es = J.entries(q);
          all.innerHTML = J.ORDER.map((t) => { const xs = es.filter((e) => e.tier === t); if (!xs.length) return ''; return `<div class="tg" style="--tc:var(--t-${t})"><b>${T[t].name} ${T[t].pts}</b>${xs.map((e) => `<span class="${p.t && e.name === p.a ? 'mine' : ''}">${esc(e.name)}</span>`).join(' · ')}</div>`; }).join('') + (q.note ? `<div class="tg note">✦ ${esc(q.note)}</div>` : '');
        }
        all.hidden = !all.hidden; b.setAttribute('aria-expanded', String(!all.hidden)); b.querySelector('.plus').textContent = all.hidden ? '+' : '−';
      });
      row.append(b, all); list.appendChild(row);
    });
    $('btn-share').addEventListener('click', () => share(run));
    $('btn-again').addEventListener('click', () => { if (run.mode === 'party') goHome(); else startPractice(); });
    $('btn-home2').addEventListener('click', goHome);
    $('btn-past2').addEventListener('click', () => openModal('past'));
  }
  function curveSvg(score) {
    const W = 320, H = 110, X = (x) => 8 + (x / 700) * (W - 16), mx = dens(120);
    let d = `M${X(0)},${H - 18}`;
    for (let x = 0; x <= 700; x += 10) d += ` L${X(x).toFixed(1)},${(H - 18 - (dens(x) / mx) * 70).toFixed(1)}`;
    const ux = X(Math.min(700, score)), uy = H - 18 - (dens(score) / mx) * 70;
    let fill = `M${X(0)},${H - 18}`; for (let x = 0; x <= Math.min(700, score); x += 5) fill += ` L${X(x).toFixed(1)},${(H - 18 - (dens(x) / mx) * 70).toFixed(1)}`; fill += ` L${ux.toFixed(1)},${H - 18} Z`;
    const ticks = [0, 100, 200, 300, 400, 500, 600, 700].map((v) => `<text x="${X(v)}" y="${H - 4}" font-size="9" fill="#cfd8ea" text-anchor="middle">${v}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="예상 점수 분포에서 내 위치"><path d="${fill}" fill="rgba(236,189,79,.22)"/><path d="${d}" fill="none" stroke="#ecbd4f" stroke-width="1.5"/><line x1="${X(0)}" y1="${H - 18}" x2="${X(700)}" y2="${H - 18}" stroke="#cfd8ea" stroke-width="1"/><line x1="${ux}" y1="${uy}" x2="${ux}" y2="${H - 18}" stroke="#ff8fa3" stroke-width="1.5"/><rect x="${ux - 2.5}" y="${uy - 2.5}" width="5" height="5" fill="#ff8fa3"/><text x="${ux}" y="${(uy - 6).toFixed(1)}" font-size="10" fill="#ff8fa3" text-anchor="middle">나</text>${ticks}</svg>`;
  }
  function climbSvg(picks) {
    const W = 320, H = 150, L = 26, B = H - 18, Y = (v) => B - (v / 125) * (B - 8);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="문제별 점수">`;
    for (const v of [0, 25, 50, 75, 100]) s += `<line x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(255,255,255,.12)" stroke-dasharray="3 3"/><text x="4" y="${Y(v) + 3}" font-size="9" fill="#8f9bbd">${v}</text>`;
    picks.forEach((p, i) => {
      const x = L + 18 + i * ((W - L - 30) / 6), v = (p.p || 0) + (p.b || 0);
      s += `<text x="${x}" y="${H - 4}" font-size="9" fill="#8f9bbd" text-anchor="middle">${i + 1}</text>`;
      if (!p.t) { s += `<text x="${x}" y="${B - 2}" font-size="11" fill="#ff7b7b" text-anchor="middle">✕</text>`; return; }
      const c = getComputedStyle(app).getPropertyValue('--t-' + p.t).trim();
      s += `<line x1="${x}" x2="${x}" y1="${B}" y2="${Y(v)}" stroke="${c}" stroke-width="2"/><rect x="${x - 4}" y="${Y(v) - 4}" width="8" height="8" fill="${c}"/>`;
    });
    return s + '</svg>';
  }

  async function share(run) {
    const head = run.mode === 'daily' || run.mode === 'past' ? `깊은 숲 🌲 ${dateKo(run.date)}` : run.mode === 'party' ? '깊은 숲 🌲 파티' : '깊은 숲 🌲 연습';
    const sq = run.picks.map((p) => (p.t ? T[p.t].emoji : '✖️')).join('');
    const zi = SC.zoneAtScore(run.score);
    let txt = `${head}\n${fmtN(run.score)}점 · ${fmtN(run.score * 10)}m · ${SC.ZONES[zi].name}\n${sq}`;
    if (run.party && run.party.rank) txt += `\n${run.party.rank}등 / ${run.party.count}명`;
    if (S().settings.shareLink) txt += `\n${CFG.siteUrl}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: txt }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(txt); pop('결과를 복사했어요. 붙여 넣어 공유하세요!'); }
    catch (e) { openModal('text', { title: '결과 공유', text: txt }); }
  }

  // ---------- 홈 ----------
  let cdT = 0;
  function goHome() {
    if (G.party) { try { G.party.leave(); } catch (e) { /* 무시 */ } G.party = null; }
    clearInterval(G.timer); G.phase = 'idle'; SC.setDepth(0); SC.clearMarks(); SC.lurk(false); SC.say(''); app.classList.remove('spec');
    clearOverlays(); closeModal();
    show('home'); renderHome();
  }
  function renderHome() {
    const t = ST.today(), done = S().days[t], pg = S().prog;
    const b = $('btn-daily');
    if (done) b.textContent = `오늘의 결과 보기 · ${done.s}점`;
    else if (pg && pg.date === t && pg.mode === 'daily' && pg.i > 0) b.textContent = '▶ 이어서 들어가기 ◀';
    else b.textContent = '▶ 숲으로 들어가기 ◀';
    const sk = ST.streak();
    $('home-streak').hidden = !sk; $('home-streak').textContent = `🔥 ${sk}일 연속`;
    clearInterval(cdT);
    $('next-in').hidden = !done;
    if (done) { const upd = () => { const n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); const s = Math.max(0, Math.floor((m - n) / 1000)); $('next-in').textContent = `다음 여정까지 ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; if (ST.today() !== t) renderHome(); }; upd(); cdT = setInterval(upd, 1000); }
    reground();
  }

  // ---------- 창 ----------
  let modalName = null;
  function closeModal() { $('modal').hidden = true; modalName = null; }
  function frame(title, html) { $('modal-title').textContent = title; $('modal-body').innerHTML = html; $('modal').hidden = false; $('modal-body').scrollTop = 0; }
  function openModal(name, arg) {
    modalName = name;
    AU.play('click');
    const M = MODALS[name]; if (M) M(arg);
  }
  const MODALS = {
    menu() {
      const items = [['home', '홈'], ['daily', '오늘의 여정'], ['practice', '연습 ∞'], ['party', '파티'], ['league', '리그'], ['past', '지난 날들'], ['wardrobe', '옷장'], ['reminder', '매일 알림'], ['transfer', '기록 옮기기'], ['settings', '설정'], ['howto', '플레이 방법'], ['privacy', '개인정보']];
      frame('메뉴', `<div class="menu-list">${items.map(([k, v]) => `<button class="parch-btn" data-m="${k}">${v}</button>`).join('')}</div>`);
      $('modal-body').querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.m;
        if ((k === 'home' || k === 'daily' || k === 'practice' || k === 'party') && inRun() && !confirm('지금 여정을 멈출까요? 오늘의 여정은 다음에 이어서 할 수 있어요.')) return;
        if (k === 'home') goHome(); else if (k === 'daily') { leaveRun(); startDaily(); } else if (k === 'practice') { leaveRun(); startPractice(); } else openModal(k);
      }));
    },
    settings() {
      const st = S().settings;
      const rows = [['sound', '효과음', '버튼과 전투 소리'], ['reduced', '움직임 줄이기', '흔들림과 눈송이 없이'], ['contrast', '고대비 티어 색', '티어 색을 더 밝게'], ['corrections', '오타 물어보기', '켜면 “혹시 ○○?” 하고 물어봐요. 끄면 바로 고쳐요.'], ['clearWrong', '틀린 답 지우기', '목록에 없는 답이면 입력칸을 비워요'], ['shareLink', '공유할 때 링크 넣기', '결과를 공유하면 게임 주소를 붙여요']];
      frame('설정', rows.map(([k, a, b]) => `<div class="set-row"><div><b>${a}</b><small>${b}</small></div><button class="tog" role="switch" aria-checked="${!!st[k]}" data-k="${k}" aria-label="${a}"></button></div>`).join('') + '<p style="margin-top:14px"><button class="parch-btn" data-back>← 메뉴로</button></p>');
      $('modal-body').querySelectorAll('.tog').forEach((t) => t.addEventListener('click', () => { const k = t.dataset.k; st[k] = !st[k]; t.setAttribute('aria-checked', String(st[k])); ST.save(); applySettings(); AU.play('click'); }));
      backBtn();
    },
    howto() {
      frame('플레이 방법', `<p>매일 모두에게 똑같은 7문제가 나와요. 문제마다 25초 안에 답을 입력하세요. 목록에 없는 답이면 시간 안에 몇 번이든 다시 낼 수 있어요.</p>
        <p><b>남들이 떠올리지 못한 답일수록</b> 점수가 높고, 기사가 겨울 숲 더 깊은 곳까지 나아가 더 큰 괴물을 물리쳐요. (1점 = 10m)</p>
        <div class="sec-h">티어</div>${J.ORDER.map((t) => `<div class="set-row" style="--tc:var(--t-${t})"><div><b style="color:var(--tc)">${T[t].name} · ${T[t].pts}점</b><small>${T[t].mon} — ${T[t].flavor}</small></div><span class="ic" data-t="${t}"></span></div>`).join('')}
        <p style="margin-top:12px">💡 <b>초성 힌트</b>는 한 판에 2번. 영광·기적 답 하나의 초성을 보여 주고, 그 문제는 10점이 빠져요.</p>
        <p>🔥 하루 한 번 여정을 마치면 연속 기록이 쌓여요. 일주일에 하루 빠지는 건 괜찮아요.</p>
        <p class="muted">Faithillion(faithillion.com)에서 영감을 받아 새로 만든 한국어 게임이에요. 문제와 답의 희귀도는 직접 정한 값이에요.</p><p><button class="parch-btn" data-back>← 메뉴로</button></p>`);
      $('modal-body').querySelectorAll('.ic[data-t]').forEach((s) => s.appendChild(monIcon(s.dataset.t, 54, 36)));
      backBtn();
    },
    privacy() {
      frame('개인정보', `<p>광고도, 추적 쿠키도 없어요.</p><p>연속 기록·캐릭터·점수는 <b>이 기기의 브라우저에만</b> 저장돼요. 다른 기기로 옮기려면 메뉴의 ‘기록 옮기기’를 쓰세요.</p><p><b>파티</b>: 방에 있는 동안 내 이름과 답이 같은 방 사람들에게 전달돼요. 연결을 위해 PeerJS 공개 서버를 거치고, 파티 기록은 어디에도 저장되지 않아요.</p><p><b>리그</b>: 리그에 들어가면 내가 정한 이름과 날짜별 점수가 리그 서버에 저장되고, 같은 리그 사람들이 볼 수 있어요.</p><p><button class="parch-btn" data-back>← 메뉴로</button></p>`);
      backBtn();
    },
    wardrobe() {
      const s = ST.stats(), have = new Set(ST.unlockedIds());
      let h = `<p class="ward-top">${have.size} / ${SP.CHARS.length} 획득 · 매일 하면 더 많이 모여요</p>`;
      for (const [cat, title] of SP.CATS) {
        h += `<div class="ward-cat">${title}</div><div class="ward-grid">`;
        for (const ch of SP.CHARS.filter((c) => c.cat === cat)) {
          const on = S().char === ch.id, got = have.has(ch.id);
          h += `<button class="wcard${got ? '' : ' lock'}${on ? ' on' : ''}" data-id="${ch.id}" ${got ? '' : 'aria-disabled="true"'}><span class="ic"></span><span>${got || ch.cond !== '???' ? esc(ch.name) : '???'}</span><small>${on ? '입는 중' : got ? '입기' : '🔒 ' + esc(ch.cond === '???' ? ch.hint : ch.cond)}</small></button>`;
        }
        h += '</div>';
      }
      h += `<p class="muted" style="margin-top:12px">최고 연속 ${s.bestStreak}일 · 참여 ${s.daysPlayed}일 · 할렐루야 이상 ${s.hplus} · 영광 이상 ${s.gplus} · 기적 이상 ${s.mplus} · 계시 ${s.rev} · 파티 ${s.party}번</p>`;
      frame('옷장', h);
      $('modal-body').querySelectorAll('.wcard').forEach((b) => {
        const got = have.has(b.dataset.id), ch = SP.CHARS.find((c) => c.id === b.dataset.id);
        b.querySelector('.ic').appendChild(charIcon(b.dataset.id, 48, 48, !got && ch.cond === '???' ? true : !got));
        b.addEventListener('click', () => { if (!got) return; S().char = b.dataset.id; ST.save(); SC.setChar(b.dataset.id); SC.hop(); AU.play('unlock'); MODALS.wardrobe(); });
      });
    },
    past() {
      let view = MODALS._pastView || ST.today().slice(0, 7);
      const render = () => {
        const [y, m] = view.split('-').map(Number);
        const first = new Date(y, m - 1, 1), days = new Date(y, m, 0).getDate(), t = ST.today();
        let h = `<div class="cal-nav"><button data-nav="-1" aria-label="이전 달">◀</button><b>${y}년 ${m}월</b><button data-nav="1" aria-label="다음 달">▶</button></div><div class="cal">`;
        h += '일월화수목금토'.split('').map((d) => `<span class="dow">${d}</span>`).join('');
        for (let i = 0; i < first.getDay(); i++) h += '<span></span>';
        let any = false;
        for (let d = 1; d <= days; d++) {
          const ds = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const rec = S().days[ds], ok = ST.dayIndex(ds) >= 0 && ds <= t;
          if (rec) { any = true; const p = SC.palette(rec.s * 10 + 1).c; h += `<button class="d done${ds === t ? ' today' : ''}" data-d="${ds}" style="background:rgb(${p.mt.map((v) => v | 0)})">${d}<small>${rec.s}</small></button>`; }
          else if (ok) h += `<button class="d can${ds === t ? ' today' : ''}" data-d="${ds}">${d}</button>`;
          else h += `<span class="d">${d}</span>`;
        }
        h += `</div>${any ? '' : '<p class="muted" style="margin-top:8px">이번 달에는 아직 기록이 없어요.</p>'}<p class="muted" style="margin-top:8px">놓친 날의 ▶를 누르면 그날 여정을 할 수 있어요. 연속 기록에는 영향이 없어요.</p>`;
        h += `<div class="legend">${SC.ZONES.map((z) => { const p = SC.palette(z.at + 1).c; return `<span><i style="background:rgb(${p.mt.map((v) => v | 0)})"></i>${z.name}</span>`; }).join('')}</div><p class="muted" style="margin-top:8px">이 기기에 저장돼요.</p>`;
        frame('지난 날들', h);
        $('modal-body').querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => { const d = new Date(y, m - 1 + Number(b.dataset.nav), 1); view = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; MODALS._pastView = view; render(); }));
        $('modal-body').querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { const ds = b.dataset.d; if (S().days[ds]) showStoredResult(ds); else startDaily(ds, ds === ST.today() ? 'daily' : 'past'); }));
      };
      render();
    },
    reminder() {
      frame('매일 알림', `<p>매일 새 여정이 열려요. 캘린더에 매일 알림을 넣고 연속 기록을 이어 가세요. 일주일에 하루 빠지는 건 괜찮아요.</p><div class="menu-list"><button class="parch-btn" data-h="8">아침 · 8시</button><button class="parch-btn" data-h="12">점심 · 12시</button><button class="parch-btn" data-h="19">저녁 · 7시</button></div><p class="muted" style="margin-top:10px">캘린더 앱이 열려요. 알림은 언제든 캘린더에서 지울 수 있어요.</p><p id="gcal" class="muted"></p><p><button class="parch-btn" data-back>← 메뉴로</button></p>`);
      $('modal-body').querySelectorAll('[data-h]').forEach((b) => b.addEventListener('click', () => reminderIcs(Number(b.dataset.h))));
      backBtn();
    },
    transfer() {
      frame('기록 옮기기', `<p>이 기기의 연속 기록·캐릭터·점수를 다른 기기로 옮겨요.</p><label class="field"><span>이 기기의 코드</span><textarea readonly id="tx-out">${esc(ST.exportCode())}</textarea></label><button class="gold" id="tx-copy">코드 복사</button><div class="or">다른 기기에서 가져오기</div><label class="field"><span>코드 붙여넣기</span><textarea id="tx-in" placeholder="여기에 코드를 붙여 넣어요"></textarea></label><button class="parch-btn" id="tx-load">불러오기</button><p class="muted" style="margin-top:8px">불러오면 이 기기의 기록이 그 코드의 기록으로 바뀌어요.</p><p><button class="parch-btn" data-back>← 메뉴로</button></p>`);
      $('tx-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('tx-out').value); pop('코드를 복사했어요'); } catch (e) { $('tx-out').select(); } });
      $('tx-load').addEventListener('click', () => {
        const v = $('tx-in').value.trim(); if (!v) return;
        if (!confirm('이 기기의 기록을 불러온 기록으로 바꿀까요?')) return;
        try { ST.importCode(v); applySettings(); SC.setChar(S().char); pop('기록을 불러왔어요'); goHome(); } catch (e) { pop('코드를 읽지 못했어요. 다시 확인해 주세요.'); }
      });
      backBtn();
    },
    text(o) { frame(o.title, `<label class="field"><textarea readonly style="height:130px;font-size:13px">${esc(o.text)}</textarea></label><p class="muted">길게 눌러 복사하세요.</p>`); },
    party(arg) { window.PCL_PARTY.open(arg); },
    league(arg) { window.PCL_LEAGUE.open(arg); },
  };
  function backBtn() { const b = $('modal-body').querySelector('[data-back]'); if (b) b.addEventListener('click', () => openModal('menu')); }

  function reminderIcs(hour) {
    const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + (n.getHours() >= hour ? 1 : 0), hour, 0, 0);
    const p2 = (x) => String(x).padStart(2, '0'), ymd = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PCL//Deep Forest//KO', 'BEGIN:VEVENT', `UID:deep-forest-${hour}-${Date.now()}@danielmoon0410.github.io`, `DTSTAMP:${stamp}`, `DTSTART:${ymd}T${p2(hour)}0000`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY', 'SUMMARY:깊은 숲 🌲 오늘의 여정', `DESCRIPTION:7문제 · 25초. 오늘도 숲으로! ${CFG.siteUrl}`, `URL:${CFG.siteUrl}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:깊은 숲 오늘의 여정', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = 'deep-forest-reminder.ics'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    const g = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent('깊은 숲 🌲 오늘의 여정')}&details=${encodeURIComponent(CFG.siteUrl)}&recur=${encodeURIComponent('RRULE:FREQ=DAILY')}&dates=${ymd}T${p2(hour)}0000/${ymd}T${p2(hour)}1000`;
    $('gcal').innerHTML = `구글 캘린더를 쓴다면 <a href="${g}" target="_blank" rel="noopener" style="color:#ecbd4f">여기를 눌러 추가</a>하세요.`;
  }

  function inRun() { return cur === 'play' && G.phase !== 'idle' && G.phase !== 'done'; }
  function leaveRun() { clearInterval(G.timer); if (G.party) { try { G.party.leave(); } catch (e) { /* 무시 */ } G.party = null; } G.phase = 'idle'; }

  // ---------- 파티와 연결 ----------
  function waitForParty() {
    clearOverlays(); setBar(false); $('card').classList.add('dim');
    $('say').hidden = false; $('say').textContent = '곧 시작해요…';
  }
  function partyAfterReveal(last) {
    const P = G.party;
    if (P.isHost) { $('btn-next').hidden = false; $('btn-next').textContent = last ? '최종 순위 ▶' : '다음 문제 ▶'; }
    else { $('skip').hidden = false; $('skip').textContent = last ? '방장이 최종 순위를 열 때까지 기다려요' : '방장이 다음 문제를 열 때까지 기다려요'; }
    if (last) { $('banner').hidden = false; $('banner').textContent = '여정 완료'; }
    reground();
  }
  function partyStandingsHtml(p) {
    return `<div class="room" style="margin:0 0 6px"><h4>파티 순위 · ${p.count}명</h4><ol>${p.standings.map((r, i) => `<li class="${r.me ? 'me' : ''}"><span class="nm">${i + 1}. ${esc(r.name)}</span><span class="an">${r.dragons ? '🐉'.repeat(Math.min(5, r.dragons)) : ''}</span><span class="pt">${r.total}점</span></li>`).join('')}</ol></div>`;
  }
  const PARTY_API = {
    // party.js가 불러요
    start(ctrl, qs) {
      resetRun('party', qs, { party: ctrl });
      app.classList.toggle('spec', !!ctrl.spectator);
      G.hints = 2;
      beginPlay();
    },
    prompt(i) { if (!G.party) return; G.i = i; $('room').hidden = false; nextPrompt(); },
    reveal(i, rows, extra) {
      if (!G.party) return;
      clearInterval(G.timer);
      if (G.phase === 'answer') { G.phase = 'reveal'; }
      const mine = rows.find((r) => r.id === G.party.me);
      $('say').hidden = true; setBar(false);
      if (extra && extra.hintTo && extra.hintTo.includes(G.party.me)) { G.hints++; pop('⏳ 역전 찬스! 초성 힌트 1번이 더 생겼어요'); }
      G.picks[i] = mine ? { t: mine.t, a: mine.a, p: mine.p, h: mine.h, b: mine.bonus } : { t: null, a: '', p: 0 };
      G.i = i;
      if (G.party.spectator) {
        G.score = 0; clearOverlays(); $('card').classList.add('dim');
        partyAfterReveal(i >= G.qs.length - 1); hud(); return;
      }
      reveal(G.picks[i], mine ? mine.bonus : 0);
    },
    room(html) { $('room').innerHTML = html; },
    end(summary) {
      if (!G.party) return;
      G.party.done = true;
      const run = { mode: 'party', qs: G.qs, picks: G.picks.map((p) => p || { t: null, p: 0 }), score: G.party.spectator ? 0 : G.picks.reduce((a, p) => a + ((p && p.p) || 0) + ((p && p.b) || 0), 0), party: summary };
      const fresh = G.party.spectator ? [] : ST.record(run);
      G.phase = 'done';
      renderResults(run, fresh);
    },
    lost(msg) { pop(msg || '방과 연결이 끊겼어요', 3600); G.party = null; goHome(); },
    get phase() { return G.phase; },
  };

  // ---------- 이벤트 ----------
  $('bar').addEventListener('submit', onSubmit);
  $('answer').addEventListener('input', () => { if (G.sugg && J.norm($('answer').value) !== J.norm(G.sugg.name)) G.sugg = null; AU.play('key'); });
  $('btn-hint').addEventListener('click', onHint);
  $('btn-next').addEventListener('click', onNext);
  $('screen-play').addEventListener('pointerdown', (e) => {
    if (!G.busy || e.target.closest('button, input, form')) return;
    G.fast = true; SC.skip();
  });
  $('btn-daily').addEventListener('click', () => { AU.unlock(); AU.play('click'); startDaily(); });
  $('btn-practice').addEventListener('click', () => { AU.unlock(); AU.play('click'); startPractice(); });
  $('btn-howto').addEventListener('click', () => { const h = $('howto'); h.hidden = !h.hidden; $('btn-howto').textContent = h.hidden ? '플레이 방법 ▾' : '플레이 방법 ▴'; $('btn-howto').setAttribute('aria-expanded', String(!h.hidden)); reground(); });
  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { AU.unlock(); openModal(b.dataset.open); }));
  $('btn-menu').addEventListener('click', () => { AU.unlock(); openModal('menu'); });
  $('btn-music').addEventListener('click', () => { AU.unlock(); S().settings.music = !S().settings.music; ST.save(); AU.setMusic(S().settings.music); applySettings(); });
  $('modal-x').addEventListener('click', closeModal);
  $('modal').addEventListener('pointerdown', (e) => { if (e.target === $('modal')) closeModal(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('modal').hidden) closeModal();
    else if (e.key === 'Enter' && cur === 'play' && !$('btn-next').hidden && document.activeElement !== $('answer') && $('modal').hidden) { e.preventDefault(); onNext(); }
  });
  document.addEventListener('pointerdown', () => { if (S().settings.music && !AU.musicOn) AU.setMusic(true); }, { once: true });

  // ---------- 시작 ----------
  window.PCL_APP = { pop, openModal, closeModal, goHome, monIcon, charIcon, esc, party: PARTY_API, get mode() { return G.mode; }, inRun, _g: G };
  applySettings();
  SC.setChar(S().char);
  fitViewport();
  renderHome();
  const hm = location.hash.match(/^#(party|league)=([A-Za-z0-9]+)/);
  if (hm) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => openModal(hm[1], { code: hm[2].toUpperCase() }), 200); }
})();
