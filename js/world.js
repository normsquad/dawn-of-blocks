// world.js — the page's copy of the world: chunk store, block access, ray casting, collision, structures and edits. Talks to the terrain worker.
import { G } from './g.js'; import { B, CH, SEA, SH, SHAPE, SOLID, OPAQUE, BOXES, LIGHT, LAYERS, TINT, blocks, liqKind, liqLevel } from './blocks.js';
import { ck, TerrainServer } from './terrain.js';
import { WorldGen, BIOMES } from './worldgen.js';
import { template, setupBuildingBlocks, passable } from './buildings.js';

const FULL = [[0, 0, 0, 16, 16, 16]], FENCE = [[5, 0, 5, 11, 24, 11]], PLANT = [[2, 0, 2, 14, 13, 14]];
export class World {
  constructor(colors, on) { this.colors = colors; this.on = on; this.chunks = new Map(); this.epoch = 0; this.edits = new Map(); this.structs = new Map(); this.sgrid = new Map(); this.cities = []; this.bridges = []; this.local = null; this.hello = false; this.queue = []; this.view = null; this.gen = null; this.meshed = 0; setupBuildingBlocks(); this.boot(); }
  boot() {
    const fall = why => { if (this.local || this.hello) return; console.warn('terrain: running on the page', why || ''); if (this.worker) { try { this.worker.terminate(); } catch { } this.worker = null; } this.local = new TerrainServer(m => this.recv({ ...m, e: this.local.epoch })); for (const m of this.queue) this.local.msg(m); this.queue = []; };
    try { this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = e => { if (e.data.t === 'hello') { this.hello = true; for (const m of this.queue) this.worker.postMessage(m); this.queue = []; return; } this.recv(e.data); }; this.worker.onerror = e => { e.preventDefault && e.preventDefault(); fall(e.message || 'worker error'); }; setTimeout(() => fall('worker silent'), 8000); } catch (e) { fall(e.message); }
  }
  send(m) { if (this.local) this.local.msg(m); else if (this.hello) this.worker.postMessage(m); else this.queue.push(m); }
  start(cfg, save = {}) {
    for (const c of this.chunks.values()) this.on.drop(c); this.chunks.clear(); this.epoch++; this.cfg = cfg; this.gen = new WorldGen(cfg); this.edits = new Map((save.edits || []).map(([k, a]) => [k, new Map(a)])); this.structs.clear(); this.sgrid.clear(); this.meshed = 0; this.view = null; for (const s of save.structs || []) this.index(s); this.cities = save.cities || []; this.bridges = save.bridges || [];
    this.send({ t: 'init', cfg, colors: this.colors, epoch: this.epoch, edits: [...this.edits].map(([k, m]) => [k, [...m]]), structs: [...this.structs.values()].map(s => ({ ...s })), cities: this.cities, bridges: this.bridges });
  }
  recv(m) {
    if (m.e !== this.epoch) return; switch (m.t) {
      case 'chunk': { const k = ck(m.cx, m.cz); let c = this.chunks.get(k); const n = !c; if (n) { c = { cx: m.cx, cz: m.cz, k, light: null, mesh: null }; this.chunks.set(k, c); } c.blocks = new Uint16Array(m.blocks); c.hs = new Int16Array(m.hs); c.bio = new Uint8Array(m.bio); c.reg = new Int8Array(m.reg); c.map = new Uint8Array(m.map); c.maxY = m.maxY; this.on.chunk(c, n); break; }
      case 'mesh': { const c = this.chunks.get(ck(m.cx, m.cz)); if (!c) return; c.light = new Uint8Array(m.light); c.maxY = Math.max(m.maxY, c.maxY); if (!c.meshed) { c.meshed = true; this.meshed++; } this.on.mesh(c, new Uint32Array(m.buf), m.s, m.d, m.tr); break; }
      case 'drop': { const k = ck(m.cx, m.cz), c = this.chunks.get(k); if (c) { this.chunks.delete(k); if (c.meshed) this.meshed--; this.on.drop(c); } break; }
      case 'cells': { const d = new Int32Array(m.d); for (let i = 0; i < d.length; i += 4) this.setLocal(d[i], d[i + 1], d[i + 2], d[i + 3]); this.on.cells && this.on.cells(d, m.sid); break; }
      case 'lod': this.on.lod(m); break; case 'unlod': this.on.unlod(m.k); break; case 'map': this.on.map && this.on.map(m); break;
    }
  }
  tick(ms) { if (this.local) this.local.tick(ms); }
  setView(x, z, r, lod, fx, fz) { const cx = x >> 4, cz = z >> 4, v = this.view; if (v && v.cx === cx && v.cz === cz && v.r === r && v.lod === lod && Math.abs(v.fx - fx) + Math.abs(v.fz - fz) < .5) return; this.view = { cx, cz, r, lod, fx, fz }; this.send({ t: 'view', ...this.view }); }
  // --- blocks ------------------------------------------------------------
  chunkAt(x, z) { return this.chunks.get(ck(x >> 4, z >> 4)); }
  get(x, y, z) { if (y < 0) return B.bedrock; if (y >= CH) return 0; const c = this.lc && this.lc.cx === x >> 4 && this.lc.cz === z >> 4 && !this.lc.dead ? this.lc : (this.lc = this.chunks.get(ck(x >> 4, z >> 4))); return c ? c.blocks[((x & 15) + (z & 15) * 16) * CH + y] : 0; }
  lightAt(x, y, z) { if (y >= CH) return 0xf0; if (y < 0) return 0; const c = this.chunkAt(x, z); return c && c.light ? c.light[((x & 15) + (z & 15) * 16) * CH + y] : 0xf0; }
  setLocal(x, y, z, id) { const c = this.chunkAt(x, z); if (!c || y < 0 || y >= CH) return; c.blocks[((x & 15) + (z & 15) * 16) * CH + y] = id; if (id && y >= c.maxY) c.maxY = Math.min(CH - 1, y + 1); }
  set(x, y, z, id, save = true) { this.setMany([x, y, z, id], save); }
  setMany(a, save = true) { if (save && G.still && G.guest) return; G.wop?.('b', a, save); for (let i = 0; i < a.length; i += 4) { const x = a[i], y = a[i + 1], z = a[i + 2], id = a[i + 3]; if (y < 1 || y >= CH) continue; if (save) { const k = ck(x >> 4, z >> 4); let e = this.edits.get(k); if (!e) this.edits.set(k, e = new Map()); e.set(((x & 15) + (z & 15) * 16) * CH + y, id); } this.setLocal(x, y, z, id); } this.send({ t: 'set', d: Int32Array.from(a), save }); }
  biomeAt(x, z) { const c = this.chunkAt(x | 0, z | 0); if (c) return BIOMES[c.bio[((x | 0) & 15) + ((z | 0) & 15) * 16]]; this.gen.sample(x, z); return BIOMES[this.gen.bi]; }
  regionAt(x, z) { const c = this.chunkAt(x | 0, z | 0); if (c) return c.reg[((x | 0) & 15) + ((z | 0) & 15) * 16]; const h = this.gen.sample(x, z); return h >= SEA - 6 && this.gen.land > 0 ? this.gen.ri : -1; }
  // highest place to stand in a column (y of the feet)
  top(x, z, from = CH - 3) { x = Math.floor(x); z = Math.floor(z); const c = this.chunkAt(x, z); if (!c) return Math.max(SEA + 1, Math.floor(this.gen.sample(x, z)) + 1); const o = ((x & 15) + (z & 15) * 16) * CH; for (let y = Math.floor(Math.min(from, c.maxY + 1)); y > 0; y--) { const id = c.blocks[o + y]; if (id === B.water || id === B.lava || (id && SOLID[id])) return y + 1; } return 1; }
  ground(x, z) { x = Math.floor(x); z = Math.floor(z); const c = this.chunkAt(x, z); if (c) return c.hs[(x & 15) + (z & 15) * 16] + 1; return Math.floor(this.gen.sample(x, z)) + 1; } // natural height
  isWater(x, y, z) { const id = this.get(Math.floor(x), Math.floor(y), Math.floor(z)), k = liqKind[id]; return (k === 1 || k === 3) && (liqLevel[id] > 7 || y - Math.floor(y) < .06 + liqLevel[id] * .106); }
  // --- collision ---------------------------------------------------------
  boxesOf(id) { const s = SHAPE[id]; return !id || !SOLID[id] ? null : s === SH.CUBE ? FULL : s === SH.FENCE ? FENCE : BOXES[id] || FULL; }
  hits(x0, y0, z0, x1, y1, z1) { for (let y = Math.floor(y0 - .5); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) { const bs = this.boxesOf(this.get(x, y, z)); if (!bs) continue; for (const b of bs) if (x + b[0] / 16 < x1 && x + b[3] / 16 > x0 && y + b[1] / 16 < y1 && y + b[4] / 16 > y0 && z + b[2] / 16 < z1 && z + b[5] / 16 > z0) return true; } return false; }
  // move an entity {x,y,z,w (half width),h}; returns flags. step = height it can walk up
  move(e, dx, dy, dz, step = 0) {
    const w = e.w, h = e.h, L = this.tmp || (this.tmp = []); L.length = 0; const x0 = e.x - w + Math.min(0, dx) - .01, x1 = e.x + w + Math.max(0, dx) + .01, y0 = e.y + Math.min(0, dy) - .01, y1 = e.y + h + Math.max(step, dy) + .01, z0 = e.z - w + Math.min(0, dz) - .01, z1 = e.z + w + Math.max(0, dz) + .01;
    for (let y = Math.floor(y0 - .5); y <= Math.floor(y1); y++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) { const bs = this.boxesOf(this.get(x, y, z)); if (bs) for (const b of bs) L.push([x + b[0] / 16, y + b[1] / 16, z + b[2] / 16, x + b[3] / 16, y + b[4] / 16, z + b[5] / 16]); }
    const slide = (px, py, pz, ax, d) => { const m = [px - w, py, pz - w, px + w, py + h, pz + w]; for (const b of L) { const i = (ax + 1) % 3, j = (ax + 2) % 3; if (b[i] >= m[i + 3] - 1e-7 || b[i + 3] <= m[i] + 1e-7 || b[j] >= m[j + 3] - 1e-7 || b[j + 3] <= m[j] + 1e-7) continue; if (d > 0 && b[ax] >= m[ax + 3] - 1e-7) d = Math.min(d, b[ax] - m[ax + 3]); else if (d < 0 && b[ax + 3] <= m[ax] + 1e-7) d = Math.max(d, b[ax + 3] - m[ax]); } return d; };
    let X = e.x, Y = e.y, Z = e.z; const ry = slide(X, Y, Z, 1, dy); const ground = dy <= 0 && ry > dy + 1e-9; Y += ry; let mx = slide(X, Y, Z, 0, dx); let X1 = X + mx, mz = slide(X1, Y, Z, 2, dz), Z1 = Z + mz; const blocked = Math.abs(mx - dx) > 1e-9 || Math.abs(mz - dz) > 1e-9;
    if (blocked && step > 0 && (ground || e.ground)) { const up = slide(X, Y, Z, 1, step), ax = slide(X, Y + up, Z, 0, dx), az = slide(X + ax, Y + up, Z, 2, dz); if (ax * ax + az * az > mx * mx + mz * mz + 1e-9) { const dn = slide(X + ax, Y + up, Z + az, 1, -up); X1 = X + ax; Z1 = Z + az; Y = Y + up + dn; mx = ax; mz = az; } }
    e.x = X1; e.y = Y; e.z = Z1; e.ground = ground; e.hitX = Math.abs(mx - dx) > 1e-9; e.hitZ = Math.abs(mz - dz) > 1e-9; e.hitY = Math.abs(ry - dy) > 1e-9; return e;
  }
  // first block hit by a ray: {x,y,z,id,f(face),t,px,py,pz}
  raycast(ox, oy, oz, dx, dy, dz, max, o = {}) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, tx = Math.abs(1 / dx), ty = Math.abs(1 / dy), tz = Math.abs(1 / dz); let ax = (dx > 0 ? x + 1 - ox : ox - x) * tx, ay = (dy > 0 ? y + 1 - oy : oy - y) * ty, az = (dz > 0 ? z + 1 - oz : oz - z) * tz, t = 0;
    for (let i = 0; i < 400 && t <= max; i++) { const id = this.get(x, y, z); if (id) { const s = SHAPE[id]; const liq = s === SH.LIQUID; if (liq ? o.liquid : o.solid ? SOLID[id] : true) { const bs = liq ? FULL : s === SH.CUBE ? FULL : s === SH.CROSS || s === SH.CROP ? PLANT : s === SH.FENCE ? [[5, 0, 5, 11, 16, 11]] : BOXES[id] || FULL; let bt = 1e9, bf = 0; for (const b of bs) { const r = rayBox(ox, oy, oz, dx, dy, dz, x + b[0] / 16, y + b[1] / 16, z + b[2] / 16, x + b[3] / 16, y + b[4] / 16, z + b[5] / 16); if (r && r.t < bt) { bt = r.t; bf = r.f; } } if (bt <= max) return { x, y, z, id, f: bf, t: bt, px: ox + dx * bt, py: oy + dy * bt, pz: oz + dz * bt }; } } if (ax < ay && ax < az) { x += sx; t = ax; ax += tx; } else if (ay < az) { y += sy; t = ay; ay += ty; } else { z += sz; t = az; az += tz; } } return null;
  }
  // --- structures ---------------------------------------------------------
  index(s) { this.unindex(this.structs.get(s.id)); const t = template(s.b, s.r); s.w = t.w; s.d = t.d; s.h = t.h; this.structs.set(s.id, s); for (let cz = s.z >> 4; cz <= (s.z + s.d - 1) >> 4; cz++) for (let cx = s.x >> 4; cx <= (s.x + s.w - 1) >> 4; cx++) { const k = ck(cx, cz); let l = this.sgrid.get(k); if (!l) this.sgrid.set(k, l = []); l.push(s); } }
  unindex(s) { if (!s) return; this.structs.delete(s.id); for (let cz = s.z >> 4; cz <= (s.z + s.d - 1) >> 4; cz++) for (let cx = s.x >> 4; cx <= (s.x + s.w - 1) >> 4; cx++) { const l = this.sgrid.get(ck(cx, cz)), i = l ? l.indexOf(s) : -1; if (i >= 0) l.splice(i, 1); } }
  addStructs(list) { G.wop?.('s', list); for (const s of list) { this.index(s); for (let cz = s.z >> 4; cz <= (s.z + s.d - 1) >> 4; cz++) for (let cx = s.x >> 4; cx <= (s.x + s.w - 1) >> 4; cx++) { const e = this.edits.get(ck(cx, cz)); if (e) for (const i of [...e.keys()]) { const y = i % CH, q = (i / CH) | 0, x = cx * 16 + (q & 15), z = cz * 16 + (q >> 4); if (x >= s.x && z >= s.z && x < s.x + s.w && z < s.z + s.d && y >= s.y - 1) e.delete(i); } } } this.send({ t: 'struct', list: list.map(s => ({ id: s.id, b: s.b, r: s.r, x: s.x, y: s.y, z: s.z, p: s.p })) }); }
  removeStructs(ids, keep) { G.wop?.('r', ids, keep); for (const id of ids) this.unindex(this.structs.get(id)); this.send({ t: 'unstruct', ids, keep }); }
  progress(id, p) { const s = this.structs.get(id); if (!s) return; s.p = p; G.wop?.('q', id, p); this.send({ t: 'progress', id, p }); }
  structAt(x, z, y) { const l = this.sgrid.get(ck(x >> 4, z >> 4)); if (l) for (const s of l) if (x >= s.x && z >= s.z && x < s.x + s.w && z < s.z + s.d && (y === undefined || (y >= s.y - 1 && y < s.y + s.h))) return s; return null; }
  structsNear(x, z, r) { const out = new Set(); for (let cz = (z - r) >> 4; cz <= (z + r) >> 4; cz++) for (let cx = (x - r) >> 4; cx <= (x + r) >> 4; cx++) { const l = this.sgrid.get(ck(cx, cz)); if (l) for (const s of l) if (Math.max(s.x - x, x - s.x - s.w, s.z - z, z - s.z - s.d) < r) out.add(s); } return out; }
  areaFree(x0, z0, x1, z1, pad = 0) { for (let cz = (z0 - pad) >> 4; cz <= (z1 + pad) >> 4; cz++) for (let cx = (x0 - pad) >> 4; cx <= (x1 + pad) >> 4; cx++) { const l = this.sgrid.get(ck(cx, cz)); if (l) for (const s of l) if (x0 - pad < s.x + s.w && x1 + pad >= s.x && z0 - pad < s.z + s.d && z1 + pad >= s.z) return false; } return true; }
  setCities(l) { G.wop?.('c', l); this.cities = l; this.send({ t: 'cities', list: l }); }
  setBridges(l, a) { G.wop?.('B', l, a); this.bridges = l; this.send({ t: 'bridges', list: l, x0: a[0], z0: a[1], x1: a[2], z1: a[3] }); }
  unlock(n) { G.wop?.('u', n); this.cfg.unlocked = n; this.gen.unlocked = n; this.gen.treeCache.clear(); this.send({ t: 'unlock', n }); }
  // can someone stand here? (walkers: feet cell and head cell free, something solid or water below)
  walk(x, y, z) { return passable(this.get(x, y, z)) && passable(this.get(x, y + 1, z)); }
  save() { return { edits: [...this.edits].filter(e => e[1].size).map(([k, m]) => [k, [...m]]), structs: [...this.structs.values()].map(s => { const o = { ...s }; delete o.w; delete o.d; delete o.h; return o; }), cities: this.cities, bridges: this.bridges }; }
}
export function rayBox(ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
  let t0 = -1e9, t1 = 1e9, f = 0; const ax = (x0 - ox) / dx, bx = (x1 - ox) / dx; if (dx !== 0) { const a = Math.min(ax, bx), b = Math.max(ax, bx); if (a > t0) { t0 = a; f = dx > 0 ? 2 : 3; } if (b < t1) t1 = b; } else if (ox < x0 || ox > x1) return null;
  if (dy !== 0) { const a = (y0 - oy) / dy, b = (y1 - oy) / dy, m = Math.min(a, b), M = Math.max(a, b); if (m > t0) { t0 = m; f = dy > 0 ? 5 : 4; } if (M < t1) t1 = M; } else if (oy < y0 || oy > y1) return null;
  if (dz !== 0) { const a = (z0 - oz) / dz, b = (z1 - oz) / dz, m = Math.min(a, b), M = Math.max(a, b); if (m > t0) { t0 = m; f = dz > 0 ? 0 : 1; } if (M < t1) t1 = M; } else if (oz < z0 || oz > z1) return null;
  return t1 >= t0 && t1 > 0 ? { t: Math.max(0, t0), f } : null;
}
export { ck };
