/* Garden Knights — 화면에서 함께 쓰는 도구 */
(function () {
  'use strict';
  const A = window.GK_ART, AU = window.GK_AUDIO;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  // 바뀐 때만 다시 그려요
  const put = (el, html) => { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } };
  const cls = (el, name, on) => el && el.classList.toggle(name, !!on);
  let popT; const pop = (html, ms) => { const p = $('#pop'); p.innerHTML = html; p.className = 'on'; clearTimeout(popT); popT = setTimeout(() => { p.className = ''; }, ms || 2600); };

  const store = {
    get(k, box) { try { return JSON.parse((box || localStorage).getItem('gk-' + k)); } catch (e) { return null; } },
    set(k, v, box) { try { (box || localStorage).setItem('gk-' + k, JSON.stringify(v)); } catch (e) { /* 이번 방문만 기억해요 */ } },
    del(k, box) { try { (box || localStorage).removeItem('gk-' + k); } catch (e) { /* 무시 */ } },
  };

  const gardens = [];
  function garden(stage, team, sfx, flip) { const g = new window.GK_Garden($('canvas', stage), $('.fx', stage), team, sfx, flip); gardens.push(g); return g; }
  let off = null;
  // 화면 바꾸기. leave: 이 화면을 떠날 때 할 일
  function screen(name, html, leave) {
    if (off) { const f = off; off = null; f(); }
    gardens.splice(0).forEach((g) => g.destroy());
    document.body.className = 's-' + name; app.innerHTML = html; off = leave || null;
    paint(app); fit();
  }
  // <i data-icon="pause">, <i data-knight="A"> 자리에 픽셀 그림 넣기
  function paint(root) {
    $$('[data-icon],[data-knight],[data-mon]', root).forEach((el) => {
      if (el._p) return; el._p = 1;
      const src = el.dataset.icon ? A.icon(el.dataset.icon) : el.dataset.knight ? A.knight(el.dataset.knight, el.dataset.pose || 'idle0') : A.monster(el.dataset.mon, 0);
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); el.appendChild(c);
    });
  }
  function fit() { const v = window.visualViewport, h = v ? v.height : innerHeight; document.documentElement.style.setProperty('--h', h + 'px'); app.style.transform = v && v.offsetTop ? `translateY(${v.offsetTop}px)` : ''; cls(document.body, 'short', h < 520); }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); } addEventListener('resize', fit);

  // 화면이 꺼지지 않게
  let lock = null, awake = false;
  async function keepAwake(on) { awake = on; try { if (on && navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); else if (!on && lock) { await lock.release(); lock = null; } } catch (e) { /* 지원하지 않는 기기 */ } }
  document.addEventListener('visibilitychange', () => { if (awake && document.visibilityState === 'visible') keepAwake(true); });

  const LOGO = '<h1 class="logo" aria-label="Garden Knights - 마음의 정원을 정화하라"><span class="big" data-t="Garden Knights">Garden Knights</span><span class="sub">마음의 정원을 정화하라</span></h1>';
  const BRAND = '<span class="brand"><b>Garden Knights</b><i>마음의 정원을 정화하라</i></span>';
  const clock = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s); };
  document.addEventListener('pointerdown', (e) => { AU.unlock(); if (e.target.closest('button')) AU.play('click'); });

  window.GK_UI = { $, $$, esc, app, put, cls, pop, store, garden, screen, paint, keepAwake, LOGO, BRAND, clock, stage: '<canvas></canvas><div class="fx"></div>' };
})();
