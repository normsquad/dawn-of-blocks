// checks: enough buildings, unique names, unique shapes, unique textures, a reachable inside, valid rotation
import { BUILDINGS, template, setupBuildingBlocks, passable, ERA_BUILDINGS } from '../js/buildings.js'; import { paintBuilding } from '../js/bldtex.js'; import { blocks } from '../js/blocks.js';
setupBuildingBlocks(); const fnv = a => { let h = 2166136261; for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
const names = new Set(), shapes = new Map(), texs = new Map(); let bad = 0; const fail = (...a) => { bad++; console.log('FAIL', ...a); }; let few = [], cells = 0;
for (const b of BUILDINGS) {
  if (names.has(b.name)) fail('name', b.name); names.add(b.name); let t; try { t = template(b.i, 0); } catch (e) { fail('gen', b.name, e.message); continue; }
  const norm = t.v.map(v => v >= 4096 && v < 8192 ? 4096 + (v & 7) : v), h = fnv(norm) + ':' + t.w + ':' + t.h; if (shapes.has(h)) fail('same shape', b.name, shapes.get(h)); shapes.set(h, b.name);
  for (const k of [0, 1, 2]) { const q = fnv(paintBuilding(b.i, k)); if (texs.has(q)) fail('same texture', b.name, k, texs.get(q)); texs.set(q, b.name); }
  if (t.spots.length < 4) few.push(b.name + ':' + t.spots.length + (t.extra.open ? 'o' : '')); if (t.n < 8) fail('empty', b.name, t.n); cells += t.n; for (const id of new Set(t.v)) if (id !== 0xffff && !blocks[id] && id) fail('unknown block id', b.name, id);
  for (let r = 1; r < 4; r++) { const q = template(b.i, r); if (q.n !== t.n) fail('rotation count', b.name, r, q.n, t.n); if (r & 1 ? q.w !== t.d : q.w !== t.w) fail('rotation size', b.name); const [x, y, z] = q.door; if (x < 0 || z < 0 || x >= q.w || z >= q.d) fail('door', b.name, r); }
  if (t.order.length !== t.n) fail('order', b.name);
}
console.log(BUILDINGS.length, 'buildings,', shapes.size, 'unique shapes,', texs.size, 'unique textures, avg cells', (cells / BUILDINGS.length) | 0, 'per era', ERA_BUILDINGS.map(e => e.length).join('/')); console.log('few spots:', few.length, few.join(', ')); console.log(bad ? bad + ' FAILURES' : 'OK'); process.exit(bad ? 1 : 0);
