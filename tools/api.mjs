// api.mjs — what the accounts answer over the web: POST /api/a/<what>. Used by cloud/worker.mjs and by the test server in relay.mjs.
import { okOrigin } from './relay.mjs';
const MAX = 1.7e6;
export function api(acc) {
  const hits = new Map(); let hitT = 0;
  return async ({ op, method, origin, auth, size, text, ip }) => {
    const ok = !origin || okOrigin(origin), cors = origin && ok ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '600', vary: 'origin' } : {}, send = (status, o) => ({ status, head: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' }, body: o === null ? null : JSON.stringify(o) });
    if (!ok) return send(403, { error: 'This page may not use the accounts.' }); if (method === 'OPTIONS') return send(204, null); if (method !== 'POST') return send(405, { error: 'no' });
    const now = Date.now(); if (now - hitT > 6e4) { hits.clear(); hitT = now; } const n = (hits.get(ip) || 0) + 1; hits.set(ip, n); if (n > 240) return send(429, { error: 'Too much at once. Please wait a minute.' });
    if (size > MAX) return send(413, { error: 'That is too big.' }); const b = await text(); if (b.length > MAX) return send(413, { error: 'That is too big.' }); return send(...await acc.ask(op, auth, b, ip));
  };
}
export const privacy = contact => { const c = String(contact || '').replace(/[<>&"]/g, ''); return `<p>What this server keeps when you make an account for Dawn of Blocks:</p><ul><li>Your e-mail address, the name you chose, and a scrambled password that cannot be turned back.</li><li>If you sign in with Google: your Google account number. Nothing else from Google.</li><li>Your friends and blocked players, your achievements, up to 8 saved games, and when you were last online.</li></ul><p>It is used only to run the game. It is not sold and there are no ads. The server runs at Cloudflare. Your friends see your name, whether you are playing, and the code of your world while it is open.</p><p>You can delete your account and all of this in the game: Friends, Account, Delete account. You need to be 13 or older to make one.</p>${c ? `<p>Questions: ${c}</p>` : ''}`; };
