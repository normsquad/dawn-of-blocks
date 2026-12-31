// buildings.js — turns the building list into voxel templates (cached, 4 rotations). Shared by the page and the terrain worker. No DOM.
import { DEFS } from './bdefs.js';
import { G, HMAX, NAT } from './voxkit.js';
import { A } from './arch1.js';
import './arch2.js'; import './arch3.js'; import './arch4.js';
import { B, ROT, SOLID, BOXES, OPAQUE, registerBuildingBlocks, bblock, liqKind } from './blocks.js';
import { RNG } from './util.js';

export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const BUILDINGS = DEFS.map((d, i) => ({ ...d, i, key: slug(d.name), size: Math.max(d.w, d.d) <= 9 ? 0 : Math.max(d.w, d.d) <= 20 ? 1 : 2 }));
export const bIndex = {}; for (const b of BUILDINGS) bIndex[b.key] = b.i;
export const ERA_BUILDINGS = [0, 1, 2, 3, 4, 5, 6].map(e => BUILDINGS.filter(b => b.era === e && !b.o.uniq));

const HARD = [.5, .9, 1.2, 1.4, 1.6, 2, 2.2], SND = { hide: 'wool', wool: 'wool', thatch: 'grass', leafroof: 'grass', woven: 'grass', wattle: 'wood', logs: 'wood', planks: 'wood', bark: 'wood', timber: 'wood', siding: 'wood', mud: 'dirt', curtain: 'glass', crystal: 'glass', glow: 'glass', corrugated: 'metal', rivet: 'metal', hull: 'metal', hex: 'metal', panel: 'metal', copper: 'metal' };
let ready = false;
export function setupBuildingBlocks() {
  if (ready) return; ready = true;
  registerBuildingBlocks(BUILDINGS.length, i => { const b = BUILDINGS[i], m = String(b.o.W || '').split(':')[0]; const wood = SND[m] === 'wood'; return { name: b.name, hard: HARD[b.era], tool: wood ? 'axe' : SND[m] === 'wool' || SND[m] === 'grass' ? 'any' : 'pick', drop: wood ? 'oak_planks' : SND[m] === 'wool' ? 'hide_block' : SND[m] === 'grass' ? 'thatch' : ['cobble', 'cobble', 'sandstone', 'stonebrick', 'brick', 'concrete', 'hull'][b.era], snd: SND[m] || 'stone', wallGlow: m === 'curtain', crestGlow: b.era >= 5 }; });
}
// blocks a walking person can pass through (air, plants, carpets, open torches)
const passC = new Map(); export const passable = id => { if (!id || id === NAT) return true; let p = passC.get(id); if (p === undefined) { p = !SOLID[id] || (BOXES[id] && BOXES[id].every(b => b[4] <= 4)); if (liqKind[id]) p = false; passC.set(id, p); } return p; };

export class Template {
  constructor(w, h, d, v, b, door, spots, extra) {
    this.w = w; this.h = h; this.d = d; this.v = v; this.b = b; this.era = BUILDINGS[b].era; this.wall = bblock(b, 0); this.door = door; this.spots = spots; this.smoke = extra.smoke; this.extra = extra;
    this.top = new Uint8Array(w * d); let n = 0; for (let c = 0; c < w * d; c++) { let t = 0; for (let y = 0; y < h; y++) { const id = v[c * h + y]; if (id && id !== NAT) { n++; t = y; } } this.top[c] = t; } this.n = n;
  }
  build() { const { w, h, d, v } = this, o = new Int32Array(this.n), rk = new Int32Array(v.length).fill(-1); let k = 0; for (let y = 0; y < h; y++) for (let c = 0; c < w * d; c++) { const i = c * h + y, id = v[i]; if (id && id !== NAT) { rk[i] = k; o[k++] = i; } } this._o = o; this._r = rk; }
  get order() { if (!this._o) this.build(); return this._o; }
  get rank() { if (!this._r) this.build(); return this._r; }
}
const cache = new Map();
function generate(b) {
  setupBuildingBlocks(); const def = BUILDINGS[b], g = new G(def, b), f = A[def.arch]; if (!f) throw new Error('no generator ' + def.arch); f(g, def.o);
  const { w, d } = def, v0 = g.v; let h = 2; for (let c = 0; c < w * d; c++) for (let y = HMAX - 1; y >= h; y--) if (v0[c * HMAX + y]) { h = y + 1; break; }
  const v = new Uint16Array(w * d * h); for (let c = 0; c < w * d; c++) v.set(v0.subarray(c * HMAX, c * HMAX + h), c * h);
  const get = (x, y, z) => x < 0 || z < 0 || x >= w || z >= d || y >= h ? 0 : y < 0 ? 1 : v[(x + z * w) * h + y]; let door = g.doorAt || [w >> 1, 1, d - 1]; door = [Math.max(0, Math.min(w - 1, Math.round(door[0]))), door[1], Math.max(0, Math.min(d - 1, Math.round(door[2])))];
  let { spots, open } = findSpots(get, w, h, d, door); const q = bench(def, b, v, get, w, h, d, door, spots, open); if (q) ({ spots, open } = q); return new Template(w, h, d, v, b, door, spots, { smoke: g.smoke.filter(s => s[1] < 97), open, sails: g.sails, wheel: g.wheel, pad: g.pad });
}
// a workbench inside: in every workshop, and in some of the other houses
function bench(def, b, v, get, w, h, d, door, spots, open) { if (def.era > 5 || def.cat === 'cult' || !spots.length || (def.cat !== 'work' && (open || def.era > 4 || b % (def.cat === 'home' ? 2 : 3)))) return null; if (v.includes(B.workbench)) return null; const wall = (x, y, z) => { const i = get(x, y, z); return i && i !== NAT && SOLID[i] ? 1 : 0; }; const L = spots.map(s => [s, wall(s[0] - 1, s[1], s[2]) + wall(s[0] + 1, s[1], s[2]) + wall(s[0], s[1], s[2] - 1) + wall(s[0], s[1], s[2] + 1) - s[1] * .2]).sort((a, c) => c[1] - a[1]); for (const [s] of L) { const i = (s[0] + s[2] * w) * h + s[1]; if (v[i] || Math.abs(s[0] - door[0]) + Math.abs(s[2] - door[2]) < 2) continue; v[i] = B.workbench; const q = findSpots(get, w, h, d, door); if (q.open === open && q.spots.length >= Math.min(spots.length - 1, 27) && q.spots.length) return q; v[i] = 0; } return null; }
// flood fill from the front door over floor a person can stand on; prefer spots with a roof overhead
export function findSpots(get, w, h, d, door) {
  const seen = new Set(), q = [], inn = [], out = []; const stand = (x, y, z) => passable(get(x, y, z)) && passable(get(x, y + 1, z)) && !(y > 1 && passable(get(x, y - 1, z)) && !SOLID[get(x, y - 1, z)]); const push = (x, y, z) => { const k = x + z * 64 + y * 4096; if (seen.has(k)) return; seen.add(k); q.push([x, y, z]); };
  let sy = door[1]; if (!stand(door[0], sy, door[2])) for (const y of [1, 2, 3]) if (stand(door[0], y, door[2])) { sy = y; break; } push(door[0], sy, door[2]);
  while (q.length && seen.size < 6000) { const [x, y, z] = q.shift(); let roof = false; for (let k = y + 2; k < h; k++) { const id = get(x, k, z); if (id && SOLID[id]) { roof = true; break; } } (roof ? inn : out).push([x, y, z]); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + c; if (X < 0 || Z < 0 || X >= w || Z >= d) continue; if (stand(X, y, Z)) push(X, y, Z); else if (stand(X, y + 1, Z) && passable(get(x, y + 2, z))) push(X, y + 1, Z); else if (passable(get(X, y, Z)) && passable(get(X, y + 1, Z))) { for (let k = 1; k <= 3; k++) if (y - k >= 1 && stand(X, y - k, Z)) { push(X, y - k, Z); break; } } } }
  const src = inn.filter(s => Math.abs(s[0] - door[0]) + Math.abs(s[2] - door[2]) > 1); const use = src.length >= 2 ? src : out.length ? out : inn; const r = new RNG(w * 31 + d * 7 + use.length); const a = r.shuffle(use.slice()).slice(0, 28); return { spots: a.length ? a : [door], open: src.length < 2 };
}
export function template(b, r = 0) {
  const k = b * 4 + (r & 3); let t = cache.get(k); if (t) return t; if (!(r & 3)) { t = generate(b); cache.set(k, t); return t; }
  const s = template(b, (r & 3) - 1), w = s.d, d = s.w, h = s.h, v = new Uint16Array(s.v.length); // 90 degrees clockwise: x' = d-1-z, z' = x
  for (let z = 0; z < s.d; z++) for (let x = 0; x < s.w; x++) { const so = (x + z * s.w) * h, o = ((s.d - 1 - z) + x * w) * h; for (let y = 0; y < h; y++) { const id = s.v[so + y]; v[o + y] = id === NAT ? NAT : ROT[id]; } }
  const R = p => [s.d - 1 - p[2], p[1], p[0]]; t = new Template(w, h, d, v, b, R(s.door), s.spots.map(R), { ...s.extra, smoke: s.smoke.map(R) }); cache.set(k, t); return t;
}
export const doorFacing = r => [[0, 1], [-1, 0], [0, -1], [1, 0]][r & 3]; // outward direction of the front door after rotation
export { bblock, OPAQUE };
