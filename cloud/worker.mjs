// The meeting place for playing together, at Cloudflare. All rooms live in one "Durable Object", a small program that Cloudflare starts when somebody
// connects and stops when everybody is gone. It passes messages on (tools/relay.mjs) and stores nothing.
import { DurableObject } from 'cloudflare:workers'; import { relay, okOrigin, MAXMSG } from '../tools/relay.mjs';
export default { fetch(req, env) { const p = new URL(req.url).pathname; if (p === '/ws') return env.HUB.get(env.HUB.idFromName('one')).fetch(req); return p === '/' ? new Response('Dawn of Blocks: the meeting place is open.', { headers: { 'content-type': 'text/plain' } }) : new Response('Not found', { status: 404 }); } };
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.r = relay(); }
  fetch(req) {
    if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('', { status: 400 }); if (!okOrigin(req.headers.get('origin'))) return new Response('', { status: 403 }); if (this.r.people.size >= 400) return new Response('', { status: 503 });
    const { 0: theirs, 1: ws } = new WebSocketPair(); ws.accept(); const p = new this.r.Player({ send(s) { try { ws.send(s); } catch { /* it is closing */ } }, close() { try { ws.close(1000); } catch { /* closed already */ } } });
    ws.addEventListener('message', e => { if (typeof e.data !== 'string' || e.data.length > MAXMSG) return p.drop(); p.said(e.data); }); const end = () => p.drop(); ws.addEventListener('close', end); ws.addEventListener('error', end); return new Response(null, { status: 101, webSocket: theirs });
  }
}
