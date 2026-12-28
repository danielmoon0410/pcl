/*
  Garden Knights — 기기 연결
  무료 공개 중계 서버(MQTT) 세 곳에 한꺼번에 연결해서, 한 곳이 막히거나 끊겨도 경기가 이어져요.
  같은 메시지가 여러 번 와도 한 번만 처리하고, 상태를 계속 다시 보내니 잠깐 끊겨도 스스로 따라잡아요.
*/
(function () {
  'use strict';
  const SERVERS = [
    { url: 'wss://broker.emqx.io:8084/mqtt' },
    { url: 'wss://broker.hivemq.com:8884/mqtt' },
    { url: 'wss://public.cloud.shiftr.io:443', user: 'public', pass: 'public' },
  ];
  const BASE = 'pcl-garden-knights/2/';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const rid = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n || 8)), (b) => (b % 36).toString(36)).join('');
  const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return new Uint8Array([head, ...len, ...body]); };

  class Link {
    constructor(srv, topics, onMsg, onChange) { Object.assign(this, { srv, topics, onMsg, onChange, up: false, tries: 0, dead: false, buf: new Uint8Array(0) }); this.open(); }
    open() {
      if (this.dead) return;
      let ws; try { ws = new WebSocket(this.srv.url, 'mqtt'); } catch (e) { this.retry(); return; }
      this.ws = ws; ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
      const giveUp = setTimeout(() => { if (!this.up) ws.close(); }, 9000);
      ws.onopen = () => { const s = this.srv; ws.send(packet(0x10, [...str('MQTT'), 4, 2 | (s.user ? 0xc0 : 0), 0, 30, ...str('gk-' + rid(14)), ...(s.user ? [...str(s.user), ...str(s.pass)] : [])])); };
      ws.onmessage = (e) => { if (ws === this.ws) this.feed(new Uint8Array(e.data)); };
      ws.onclose = ws.onerror = () => { clearTimeout(giveUp); if (ws !== this.ws) return; this.ws = null; clearInterval(this.ping); if (this.up) { this.up = false; this.onChange(); } this.retry(); };
    }
    retry() { if (this.dead) return; clearTimeout(this.again); this.again = setTimeout(() => this.open(), Math.min(8000, 800 * 2 ** this.tries++)); }
    feed(chunk) {
      const b = new Uint8Array(this.buf.length + chunk.length); b.set(this.buf); b.set(chunk, this.buf.length); let i = 0;
      for (;;) {
        if (i + 2 > b.length) break;
        let len = 0, mul = 1, j = i + 1, d; do { if (j >= b.length) { this.buf = b.slice(i); return; } d = b[j++]; len += (d & 127) * mul; mul *= 128; } while (d & 128);
        if (j + len > b.length) break;
        this.handle(b[i], b.subarray(j, j + len)); i = j + len;
      }
      this.buf = b.slice(i);
    }
    handle(head, p) {
      const type = head >> 4;
      if (type === 2) { if (p[1] !== 0) { this.ws.close(); return; } this.ws.send(packet(0x82, [0, 1, ...this.topics.flatMap((t) => [...str(t), 0])])); }
      else if (type === 9) { this.up = true; this.tries = 0; this.seen = Date.now(); clearInterval(this.ping); this.ping = setInterval(() => { if (Date.now() - this.seen > 45000) { this.ws && this.ws.close(); return; } this.raw(new Uint8Array([0xc0, 0])); }, 12000); this.onChange(); }
      else if (type === 3) { this.seen = Date.now(); const n = (p[0] << 8) | p[1], off = 2 + n + ((head >> 1) & 3 ? 2 : 0); if (p.length - off < 6000) this.onMsg(dec.decode(p.subarray(2, 2 + n)), dec.decode(p.subarray(off))); }
      else this.seen = Date.now();
    }
    raw(u8) { if (this.ws && this.ws.readyState === 1) try { this.ws.send(u8); return true; } catch (e) { /* 곧 다시 연결돼요 */ } return false; }
    pub(topic, text) { return this.up && this.raw(packet(0x30, [...str(topic), ...enc.encode(text)])); }
    poke() { if (!this.up && !this.dead && !this.ws) { this.tries = 0; clearTimeout(this.again); this.open(); } }
    close() { this.dead = true; clearTimeout(this.again); clearInterval(this.ping); if (this.ws) { this.raw(new Uint8Array([0xe0, 0])); this.ws.close(); } }
  }

  class Room {
    // names: 들을 주소들. onMsg(주소, 내용), onStat(연결된 서버 수)
    constructor(code, names, onMsg, onStat) {
      this.base = BASE + code + '/'; this.ids = []; this.seen = new Set();
      this.links = SERVERS.map((s) => new Link(s, names.map((n) => this.base + n), (topic, text) => {
        let m; try { m = JSON.parse(text); } catch (e) { return; }
        if (!m || typeof m !== 'object' || typeof m.i !== 'string' || this.seen.has(m.i)) return;
        this.seen.add(m.i); this.ids.push(m.i); if (this.ids.length > 400) this.seen.delete(this.ids.shift());
        onMsg(topic.slice(this.base.length), m);
      }, () => onStat && onStat(this.up)));
      this.wake = () => { if (document.visibilityState === 'visible') this.links.forEach((l) => l.poke()); };
      document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake);
    }
    get up() { return this.links.filter((l) => l.up).length; }
    send(name, obj) { const text = JSON.stringify({ ...obj, i: rid(10) }); return this.links.map((l) => l.pub(this.base + name, text)).some(Boolean); }
    close() { this.links.forEach((l) => l.close()); document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); }
  }
  window.GK_NET = { Room, rid };
})();
