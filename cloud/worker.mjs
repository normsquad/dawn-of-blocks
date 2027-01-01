// The online server at Cloudflare: the meeting place for playing together (tools/relay.mjs) and the accounts (tools/accounts.mjs). Everything runs in one
// "Durable Object", a small program with its own storage that Cloudflare starts when somebody connects and stops when everybody is gone.
// Settings (Cloudflare page, this Worker, Settings, Variables and Secrets), all optional: see tools/accounts.mjs, and CONTACT, an address players may write to.
import { DurableObject } from 'cloudflare:workers'; import { relay, okOrigin, MAXMSG } from '../tools/relay.mjs'; import { accounts, paper } from '../tools/accounts.mjs'; import { api, privacy } from '../tools/api.mjs';
export default { fetch(req, env) { const p = new URL(req.url).pathname; if (p === '/ws' || p.startsWith('/api/a/') || /^\/auth\/google(\/back)?$/.test(p)) return env.HUB.get(env.HUB.idFromName('one')).fetch(req); if (p === '/privacy') { const q = paper('Privacy', privacy(env.CONTACT)); return new Response(q.body, { headers: q.head }); } return p === '/' ? new Response('Dawn of Blocks: the meeting place is open.', { headers: { 'content-type': 'text/plain' } }) : new Response('Not found', { status: 404 }); } };
/** Where accounts live: one row each, and one row for every saved game, so a change writes one row and not everything. */
function shelf(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID'); const put = (k, v) => { sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, v); }, all = {}; for (const r of sql.exec("SELECT k, v FROM kv WHERE k >= 'a:' AND k < 'a;'")) all[r.k.slice(2)] = JSON.parse(r.v);
  return { all, put(a) { put('a:' + a.id, JSON.stringify(a)); }, del(id) { sql.exec('DELETE FROM kv WHERE k = ?', 'a:' + id); sql.exec('DELETE FROM kv WHERE k >= ? AND k < ?', `s:${id}:`, `s:${id};`); }, load(id, g) { for (const r of sql.exec('SELECT v FROM kv WHERE k = ?', `s:${id}:${g}`)) return r.v; return ''; }, save(id, g, z) { put(`s:${id}:${g}`, z); }, cut(id, g) { sql.exec('DELETE FROM kv WHERE k = ?', `s:${id}:${g}`); } };
}
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.r = relay(); }
  /** The first visitor tells us our own address, so nobody has to type it in. */
  ready(origin) { if (!this.acc) { this.acc = accounts({ box: shelf(this.ctx.storage.sql), env: { ...this.env, PUBLIC_URL: this.env.PUBLIC_URL || origin } }); this.api = api(this.acc); } }
  /** Codes for new accounts wait in memory. An alarm now and then keeps us awake until they have run out. */
  async alarm() { if (this.acc?.busy()) await this.ctx.storage.setAlarm(Date.now() + 4e4); }
  async fetch(req) {
    const u = new URL(req.url), ip = req.headers.get('cf-connecting-ip') || ''; if (u.pathname !== '/ws') {
      this.ready(u.origin); if (u.pathname.startsWith('/auth/')) { if (req.method !== 'GET') return new Response('', { status: 405 }); const q = await this.acc.page(u, ip); return new Response(q.body, { status: q.status, headers: q.head }); }
      const a = await this.api({ op: u.pathname.slice(7), method: req.method, origin: req.headers.get('origin') || '', auth: req.headers.get('authorization') || '', size: +(req.headers.get('content-length') || 0), text: () => req.text(), ip }); if (this.acc.busy() && !await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + 4e4); return new Response(a.body, { status: a.status, headers: a.head });
    }
    return this.socket(req);
  }
  socket(req) {
    if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('', { status: 400 }); if (!okOrigin(req.headers.get('origin'))) return new Response('', { status: 403 }); if (this.r.people.size >= 400) return new Response('', { status: 503 });
    const { 0: theirs, 1: ws } = new WebSocketPair(); ws.accept(); const p = new this.r.Player({ send(s) { try { ws.send(s); } catch { /* it is closing */ } }, close() { try { ws.close(1000); } catch { /* closed already */ } } });
    ws.addEventListener('message', e => { if (typeof e.data !== 'string' || e.data.length > MAXMSG) return p.drop(); p.said(e.data); }); const end = () => p.drop(); ws.addEventListener('close', end); ws.addEventListener('error', end); return new Response(null, { status: 101, webSocket: theirs });
  }
}
