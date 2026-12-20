/* 깊은 숲 — 리그 (교회·소그룹·가족). 월요일부터 일요일까지 하루 점수를 더해요. */
(function () {
  'use strict';
  const CFG = window.PCL_CONFIG, ST = window.PCL_STORE;
  const DB = (CFG.leagueDb || '').replace(/\/$/, '');
  const APP = () => window.PCL_APP;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from({ length: 6 }, () => CH[Math.floor(Math.random() * CH.length)]).join('');
  const link = (code) => `${CFG.siteUrl}#league=${code}`;
  const cleanName = (s) => (s || '').trim().slice(0, 12) || '기사';

  async function api(path, method, body) {
    const r = await fetch(`${DB}/${path}.json`, { method: method || 'GET', headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error('server ' + r.status);
    return r.json();
  }
  function frame(title, html) { $('modal-title').textContent = title; $('modal-body').innerHTML = html; $('modal').hidden = false; }
  const msg = (t) => { const m = $('lg-msg'); if (m) m.textContent = t; };

  // 이번 주 (월~일)
  function weekDays(offset) {
    const t = ST.parse(ST.today()), dow = (t.getDay() + 6) % 7;
    const mon = ST.addDays(ST.today(), -dow + offset * 7);
    return Array.from({ length: 7 }, (_, i) => ST.addDays(mon, i));
  }

  function open(arg) {
    if (!DB) {
      frame('리그', `<p>교회, 소그룹, 가족과 함께 해요. 각자 편한 시간에 하루 여정을 하면, <b>월요일부터 일요일까지</b> 점수가 한 판에 쌓여요.</p><p class="muted">리그는 점수를 모아 둘 서버가 필요해서 아직 준비 중이에요. 그동안은 <b>파티</b>로 함께 할 수 있어요.</p><button class="gold" id="lg-party">파티 열기</button>`);
      $('lg-party').addEventListener('click', () => APP().openModal('party'));
      return;
    }
    const mine = ST.s.leagues || [];
    if (arg && arg.code && !mine.find((l) => l.code === arg.code)) { entry(arg.code); return; }
    if (mine.length && !(arg && arg.entry)) { board((arg && arg.code) || mine[0].code, 0); return; }
    entry('');
  }
  function entry(code) {
    frame('리그', `<p>교회, 소그룹, 가족과 함께 해요. 각자 편한 시간에 하루 여정을 하면, <b>월요일부터 일요일까지</b> 점수가 한 판에 쌓여요.</p>
      <label class="field"><span>순위표에 보일 내 이름</span><input id="lg-name" maxlength="12" value="${esc(ST.s.name || '')}"></label>
      <div class="join-row"><input id="lg-code" maxlength="6" placeholder="리그 코드" value="${esc(code || '')}" autocomplete="off"><button class="gold" id="lg-join">참여</button></div>
      <div class="or">또는 새로 만들기</div>
      <label class="field"><span>리그 이름</span><input id="lg-title" maxlength="20" placeholder="예: 청년부 3조"></label>
      <button class="gold" id="lg-make">리그 만들기</button>
      <p class="muted" id="lg-msg" style="margin-top:10px"></p>
      ${(ST.s.leagues || []).length ? '<p><button class="parch-btn" id="lg-back">← 내 리그로</button></p>' : ''}`);
    $('lg-join').addEventListener('click', () => join($('lg-code').value.trim().toUpperCase(), cleanName($('lg-name').value)));
    $('lg-make').addEventListener('click', () => make(($('lg-title').value || '').trim().slice(0, 20), cleanName($('lg-name').value)));
    const back = $('lg-back'); if (back) back.addEventListener('click', () => open());
  }
  async function make(title, name) {
    if (!title) { msg('리그 이름을 적어 주세요.'); return; }
    msg('만드는 중…');
    try {
      let code = newCode();
      for (let k = 0; k < 4 && (await api(`leagues/${code}/meta`)); k++) code = newCode();
      await api(`leagues/${code}/meta`, 'PUT', { name: title, created: Date.now() });
      await join(code, name);
    } catch (e) { msg('리그 서버에 연결하지 못했어요.'); }
  }
  async function join(code, name) {
    if (!/^[A-Z0-9]{6}$/.test(code)) { msg('리그 코드 6자리를 입력해 주세요.'); return; }
    msg('참여하는 중…');
    try {
      const meta = await api(`leagues/${code}/meta`);
      if (!meta) { msg('리그를 찾지 못했어요. 코드를 확인해 주세요.'); return; }
      ST.s.name = name;
      await api(`leagues/${code}/members/${ST.s.pid}`, 'PUT', { name, joined: Date.now() });
      ST.s.leagues = (ST.s.leagues || []).filter((l) => l.code !== code).concat([{ code, name: meta.name }]); ST.save();
      // 이번 주에 이미 한 날 점수도 올려요
      for (const d of weekDays(0)) { const r = ST.s.days[d]; if (r && r.live) await api(`leagues/${code}/scores/${ST.s.pid}/${d}`, 'PUT', r.s); }
      board(code, 0);
    } catch (e) { msg('리그 서버에 연결하지 못했어요.'); }
  }
  async function board(code, week) {
    const L = (ST.s.leagues || []).find((l) => l.code === code) || { code, name: '' };
    frame('리그', '<p class="muted">순위표를 불러오는 중…</p>');
    let data;
    try { data = await api(`leagues/${code}`); } catch (e) { frame('리그', '<p>리그 서버에 연결하지 못했어요. 잠시 뒤에 다시 해 주세요.</p>'); return; }
    if (!data || !data.meta) { frame('리그', '<p>리그를 찾지 못했어요.</p>'); return; }
    const days = weekDays(week), members = data.members || {}, scores = data.scores || {};
    const rows = Object.entries(members).map(([pid, m]) => {
      const per = days.map((d) => (scores[pid] && scores[pid][d]) || null);
      return { pid, name: m.name, per, tot: per.reduce((a, v) => a + (v || 0), 0) };
    }).sort((a, b) => b.tot - a.tot);
    const others = (ST.s.leagues || []).filter((l) => l.code !== code);
    const fmtD = (s) => { const d = ST.parse(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
    frame(esc(data.meta.name || L.name || '리그'), `
      <div class="cal-nav"><button data-w="-1" aria-label="지난주">◀</button><b>${fmtD(days[0])} – ${fmtD(days[6])}</b><button data-w="1" aria-label="다음 주" ${week >= 0 ? 'disabled' : ''}>▶</button></div>
      <table class="board"><thead><tr><th style="text-align:left">이름</th>${'월화수목금토일'.split('').map((d) => `<th>${d}</th>`).join('')}<th>합계</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr class="${r.pid === ST.s.pid ? 'me' : ''}"><td class="nm">${i + 1}. ${esc(r.name)}</td>${r.per.map((v) => `<td>${v == null ? '·' : v}</td>`).join('')}<td class="tot">${r.tot}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">아직 아무도 없어요</td></tr>'}</tbody></table>
      <p class="muted" style="margin-top:12px">리그 코드 <b style="color:#ecbd4f;letter-spacing:3px">${esc(code)}</b> · 오늘의 여정을 마치면 점수가 자동으로 올라가요.</p>
      <button class="gold" id="lg-invite">초대 링크 복사</button>
      ${others.length ? `<div class="or">내 다른 리그</div><div class="menu-list">${others.map((l) => `<button class="parch-btn" data-l="${l.code}">${esc(l.name)}</button>`).join('')}</div>` : ''}
      <div class="row2" style="margin-top:10px"><button class="outline-btn" id="lg-more">다른 리그 참여·만들기</button><button class="outline-btn" id="lg-leave">이 리그 나가기</button></div>`);
    $('modal-body').querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => board(code, week + Number(b.dataset.w))));
    $('modal-body').querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => board(b.dataset.l, 0)));
    $('lg-invite').addEventListener('click', async () => { try { await navigator.clipboard.writeText(`깊은 숲 리그 “${data.meta.name}”에 함께해요! ${link(code)}`); APP().pop('초대 링크를 복사했어요'); } catch (e) { APP().openModal('text', { title: '초대 링크', text: link(code) }); } });
    $('lg-more').addEventListener('click', () => open({ entry: true }));
    $('lg-leave').addEventListener('click', async () => {
      if (!confirm('이 리그에서 나갈까요? 순위표에서 내 이름이 빠져요.')) return;
      try { await api(`leagues/${code}/members/${ST.s.pid}`, 'DELETE'); } catch (e) { /* 그래도 목록에서는 빼요 */ }
      ST.s.leagues = (ST.s.leagues || []).filter((l) => l.code !== code); ST.save(); open();
    });
  }
  // 오늘의 여정을 마치면 불러요
  async function submit(date, score) {
    if (!DB) return;
    for (const l of ST.s.leagues || []) {
      try { await api(`leagues/${l.code}/scores/${ST.s.pid}/${date}`, 'PUT', score); await api(`leagues/${l.code}/members/${ST.s.pid}/name`, 'PUT', ST.s.name || '기사'); } catch (e) { /* 다음에 다시 */ }
    }
  }
  window.PCL_LEAGUE = { open, submit, get enabled() { return !!DB; } };
})();
