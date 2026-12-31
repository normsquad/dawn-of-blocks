// worker.js — runs the TerrainServer off the main thread
import { TerrainServer, TRANSFER } from './terrain.js';
const srv = new TerrainServer((m, k) => self.postMessage({ ...m, e: srv.epoch }, k ? TRANSFER[k](m) : []));
const ch = new MessageChannel(); let running = false;
const loop = () => { if (srv.tick(8)) ch.port2.postMessage(0); else running = false; };
ch.port1.onmessage = loop;
self.onmessage = e => { const m = e.data; if (Array.isArray(m)) for (const x of m) srv.msg(x); else srv.msg(m); if (!running) { running = true; ch.port2.postMessage(0); } };
self.postMessage({ t: 'hello' });
