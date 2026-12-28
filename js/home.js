/* Garden Knights — 첫 화면 */
(function () {
  'use strict';
  const { $, esc, pop, store, garden, screen, LOGO, stage } = window.GK_UI;
  const HOURS = 4 * 3600e3, recent = (o) => (o && Date.now() - o.at < HOURS ? o : null);

  function show(code) {
    const a = recent(store.get('admin')), p = recent(store.get('player'));
    screen('home', `<div class="back"><div class="stage">${stage}</div><div class="stage">${stage}</div></div>
      <div class="center">${LOGO}
        <div class="win enter"><header>코드로 입장하기</header><form class="body" data-f="join"><label>방 코드<input name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" value="${esc(code || '')}" class="num"></label><label>팀 이름 <small>안 적어도 돼요</small><input name="name" maxlength="10" autocomplete="off" placeholder="예: 3조"></label><button class="btn">선수로 입장</button>
          ${p ? `<button type="button" class="btn grey" data-back>아까 하던 경기로 돌아가기 (${esc(p.code)})</button>` : ''}</form></div>
        <div class="win enter adm"><header>관리자</header><form class="body" data-f="open"><label>쓸 코드 <small>숫자 4자리</small><input name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" value="${1000 + Math.floor(Math.random() * 9000)}" class="num"></label><button class="btn green">관리자로 방 열기</button>
          ${a ? `<button type="button" class="btn grey" data-resume>열려 있던 방 이어서 하기 (${esc(a.code)})</button>` : ''}<small class="tip">관리자는 큰 화면(컴퓨터)에서 열어 주세요</small></form></div>
      </div>`);
    const s = document.querySelectorAll('.back .stage'); [['A', 150], ['B', 260]].forEach(([k, n], i) => garden(s[i], k, null, i === 1).set({ score: n, battle: true }));
    const num = (f) => { const c = f.code.value.trim(); if (!/^\d{4}$/.test(c)) { pop('숫자 4자리 코드를 넣어 주세요.'); f.code.focus(); return null; } return c; };
    $('[data-f=join]').addEventListener('submit', (e) => { e.preventDefault(); const c = num(e.target); if (c) window.GK_PLAYER.join({ code: c, name: e.target.name.value }); });
    $('[data-f=open]').addEventListener('submit', (e) => { e.preventDefault(); const c = num(e.target); if (c) { store.del('admin'); window.GK_ADMIN.open(c); store.set('role', 'admin', sessionStorage); } });
    if (a) $('[data-resume]').addEventListener('click', () => { window.GK_ADMIN.open(a.code, true); store.set('role', 'admin', sessionStorage); });
    if (p) $('[data-back]').addEventListener('click', () => window.GK_PLAYER.join(p));
  }
  window.GK_HOME = { show: (c) => { store.del('role', sessionStorage); show(c); } };

  // 새로 고침하면 하던 화면으로 바로 돌아가요
  const mine = recent(store.get('player', sessionStorage)), room = recent(store.get('admin'));
  if (store.get('role', sessionStorage) === 'admin' && room) window.GK_ADMIN.open(room.code, true);
  else if (mine) window.GK_PLAYER.join(mine);
  else show();
})();
