// relay.mjs — the meeting place for playing together. It hands out room codes and passes messages on; it knows nothing about the game and keeps nothing.
// The same code runs at Cloudflare (cloud/worker.mjs) and on a normal computer (node tools/relay.mjs [port]).
//   first message of a connection: {"t":"host"} or {"t":"join","c":"ABCDE"}; after that every message is "<to>|<text>", to 0 = everybody, and arrives as "<from>|<text>"
export const MAXMSG = 60000, ROOM = 8, ROOMS = 300; const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const okOrigin = o => { if (!o || o === 'null') return true; try { const u = new URL(o); return u.protocol === 'dob:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname); } catch { return false; } };
export function relay({ rnd = Math.random, now = Date.now } = {}) {
  const rooms = new Map(), people = new Set(); const code = () => { for (;;) { let c = ''; for (let i = 0; i < 5; i++) c += ABC[Math.floor(rnd() * ABC.length)]; if (!rooms.has(c)) return c; } };
  class Player { // wire: { send(text), close() }
    constructor(wire) { this.wire = wire; this.room = null; this.id = 0; this.n = 150; this.b = 8e6; this.at = now(); this.tries = 0; this.dead = false; people.add(this); }
    tell(o) { this.wire.send(JSON.stringify(o)); }
    // a bucket for messages and one for size: enough for a whole world when somebody joins, not enough to flood anybody
    fine(l) { const t = now(), d = Math.max(0, t - this.at); this.at = t; this.n = Math.min(200, this.n + d * .06); this.b = Math.min(8e6, this.b + d * 400); this.n--; this.b -= l; return this.n > 0 && this.b > 0; }
    said(s) {
      if (this.dead) return; if (typeof s !== 'string' || s.length > MAXMSG || !this.fine(s.length)) return this.drop(); if (s === '.') return this.wire.send('.');
      if (!this.room) return this.enter(s); const i = s.indexOf('|'); if (i < 1 || i > 3) return; const to = +s.slice(0, i); if (!Number.isInteger(to)) return; const m = this.id + s.slice(i); if (to) this.room.l.get(to)?.wire.send(m); else for (const p of this.room.l.values()) if (p !== this) p.wire.send(m);
    }
    enter(s) {
      let q; try { q = JSON.parse(s); } catch { return this.drop(); } if (!q || typeof q !== 'object') return this.drop();
      if (q.t === 'host') { if (rooms.size >= ROOMS) return this.tell({ t: 'no', why: 'full' }); const r = this.room = { c: code(), l: new Map([[1, this]]), next: 2 }; this.id = 1; rooms.set(r.c, r); return this.tell({ t: 'room', c: r.c, id: 1 }); }
      if (q.t === 'join') { if (++this.tries > 8) return this.drop(); const r = rooms.get(String(q.c || '').toUpperCase().slice(0, 5)); if (!r) return this.tell({ t: 'no', why: 'code' }); if (r.l.size >= ROOM) return this.tell({ t: 'no', why: 'room' }); this.id = r.next++; if (this.id > 999) return this.tell({ t: 'no', why: 'room' }); this.room = r; const l = [...r.l.keys()]; for (const p of r.l.values()) p.tell({ t: '+', id: this.id }); r.l.set(this.id, this); return this.tell({ t: 'in', id: this.id, l }); } this.drop();
    }
    drop() { this.end(); this.wire.close(); }
    end() { if (this.dead) return; this.dead = true; people.delete(this); const r = this.room; if (!r) return; r.l.delete(this.id); for (const p of r.l.values()) p.tell({ t: '-', id: this.id }); if (this.id === 1) { rooms.delete(r.c); for (const p of [...r.l.values()]) p.drop(); } }
  }
  return { Player, rooms, people };
}
// --- on a normal computer --------------------------------------------------------------------------------------------------------------------------------
export async function serveRelay(port = 8787, host = '127.0.0.1') {
  const [{ createServer }, { createHash }] = await Promise.all([import('node:http'), import('node:crypto')]); const R = relay(), { accounts } = await import('./accounts.mjs'), { api } = await import('./api.mjs'), games = new Map(), box = { all: {}, put() { }, del(id) { for (const k of games.keys()) if (k.startsWith(id)) games.delete(k); }, load: (id, g) => games.get(id + g), save: (id, g, z) => { games.set(id + g, z); }, cut: (id, g) => { games.delete(id + g); } }, acc = accounts({ box, env: process.env }), ask = api(acc); // accounts live in memory here: this server is for trying things out
  const srv = createServer(async (q, a) => { if (q.url.startsWith('/api/a/')) { const r = await ask({ op: q.url.slice(7), method: q.method, origin: q.headers.origin || '', auth: q.headers.authorization || '', size: +(q.headers['content-length'] || 0), text: async () => { let s = '', n = 0; q.setEncoding('utf8'); for await (const d of q) { n += d.length; if (n < 2e6) s += d; } return s; }, ip: q.socket.remoteAddress || '' }); a.writeHead(r.status, r.head); return a.end(r.body); } a.writeHead(200, { 'content-type': 'text/plain' }); a.end('Dawn of Blocks: the meeting place is open.'); });
  class Wire {
    constructor(s) { this.s = s; this.buf = Buffer.alloc(0); this.parts = []; this.size = 0; s.setNoDelay(true); s.on('data', d => this.data(d)); s.on('close', () => this.end()); s.on('error', () => this.end()); this.p = new R.Player(this); }
    frame(op, b) { if (this.s.destroyed || this.s.writableLength > 2e7) return; const l = b.length, h = l < 126 ? Buffer.from([128 | op, l]) : l < 65536 ? Buffer.from([128 | op, 126, l >> 8, l & 255]) : (() => { const q = Buffer.alloc(10); q[0] = 128 | op; q[1] = 127; q.writeBigUInt64BE(BigInt(l), 2); return q; })(); this.s.write(h); this.s.write(b); }
    send(t) { this.frame(1, Buffer.from(t)); }
    close() { this.frame(8, Buffer.from([3, 232])); this.s.end(); }
    data(d) { this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d; for (;;) { const b = this.buf; if (b.length < 2) return; const fin = b[0] & 128, op = b[0] & 15; let l = b[1] & 127, o = 2; if (l === 126) { if (b.length < 4) return; l = b.readUInt16BE(2); o = 4; } else if (l === 127) { if (b.length < 10) return; l = Number(b.readBigUInt64BE(2)); o = 10; } if (!(b[1] & 128) || l > MAXMSG * 3) return this.p.drop(); if (b.length < o + 4 + l) return; const m = b.subarray(o, o + 4), p = Buffer.from(b.subarray(o + 4, o + 4 + l)); for (let i = 0; i < l; i++) p[i] ^= m[i & 3]; this.buf = b.subarray(o + 4 + l); if (op === 8) return this.p.drop(); if (op === 9) { this.frame(10, p); continue; } if (op === 10) continue; this.parts.push(p); this.size += l; if (this.size > MAXMSG * 3) return this.p.drop(); if (!fin) continue; const s = Buffer.concat(this.parts).toString(); this.parts = []; this.size = 0; this.p.said(s); } }
    end() { this.p.end(); this.s.destroy(); }
  }
  srv.on('upgrade', (q, s) => { const key = q.headers['sec-websocket-key']; if (!key || !okOrigin(q.headers.origin)) return s.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); new Wire(s); });
  await new Promise(ok => srv.listen(port, host, ok)); return { port: srv.address().port, close: () => srv.close(), relay: R };
}
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('relay.mjs')) serveRelay(+(process.argv[2] || 8787), process.argv[3] || '127.0.0.1').then(s => console.log(`Meeting place: ws://127.0.0.1:${s.port}/ws`));
