import { TerrainServer, ck } from '../js/terrain.js'; import { B, CH, blocks, SHAPE, OPAQUE, SEA } from '../js/blocks.js'; import { BUILDINGS, bIndex, template } from '../js/buildings.js';
let bad = 0; const ok = (c, ...m) => { if (!c) { bad++; console.log('FAIL', ...m); } else console.log('ok', ...m); };
const msgs = {}; let last = {}; const S = new TerrainServer((m) => { msgs[m.t] = (msgs[m.t] || 0) + 1; last[m.t] = m; if (m.t === 'mesh') { tris += m.s + m.d + m.tr; bytes += m.buf.byteLength; } if (m.t === 'lod') { lq += m.n; lb += m.buf ? m.buf.byteLength : 0; } }); let tris = 0, bytes = 0, lq = 0, lb = 0;
const planet = +(process.argv[2] || 0); S.msg({ t: 'init', cfg: { seed: 7, planet, unlocked: 3 }, colors: new Uint8Array(3 * 2000).fill(128), epoch: 1, edits: [], structs: [], cities: [], bridges: [] });
const home = S.gen.regions[0]; console.log('home', home.sx, home.sz, home.sy); const run = () => { const t = performance.now(); while (S.tick(50)); return performance.now() - t; };
S.msg({ t: 'view', cx: home.sx >> 4, cz: home.sz >> 4, r: 8, lod: 1500 }); let t = run(); console.log('initial', t | 0, 'ms', msgs, 'quads', tris, (bytes / 1e6).toFixed(1) + 'MB', 'lod quads', lq, (lb / 1e6).toFixed(1) + 'MB');
ok(msgs.mesh > 150, 'meshes', msgs.mesh); ok(msgs.chunk > 200, 'chunks');
// surface light at home
const at = (x, y, z) => { const c = S.chunks.get(ck(x >> 4, z >> 4)); const i = ((x & 15) + (z & 15) * 16) * CH + y; return [c.blocks[i], c.light[i]]; };
const hx = home.sx | 0, hz = home.sz | 0, hy = home.sy; ok(at(hx, hy + 30, hz)[1] >> 4 === 15, 'sky light above home');
// hut with a roof: inside should be darker
const b = bIndex.stone_hut, T = template(b, 0); S.msg({ t: 'struct', list: [{ id: 1, b, r: 0, x: hx, y: hy, z: hz }] }); const m0 = msgs.mesh; t = run(); console.log('struct', t | 0, 'ms, remeshed', msgs.mesh - m0); const [ix, iy, iz] = T.spots[0]; console.log('inside light', at(hx + ix, hy + iy, hz + iz)[1].toString(16), 'spot', T.spots[0], 'door', T.door);
ok(at(hx + 1, hy + 0, hz + 1)[0] !== 0, 'floor stamped');
// place a torch: block light spreads; remove: goes away
const px = hx - 8, pz = hz - 8; let y = hy + 1; const col = S.chunks.get(ck(px >> 4, pz >> 4)); while (at(px, y, pz)[0]) y++; const b0 = at(px + 2, y, pz)[1] & 15; t = performance.now(); S.msg({ t: 'set', d: Int32Array.of(px, y, pz, B.torch), save: true }); console.log('set', (performance.now() - t).toFixed(2), 'ms'); ok((at(px + 2, y, pz)[1] & 15) > b0, 'torch light', at(px + 2, y, pz)[1] & 15); S.msg({ t: 'set', d: Int32Array.of(px, y, pz, 0), save: true }); ok((at(px + 2, y, pz)[1] & 15) === b0, 'torch light removed');
// dig a covered hole: sky light must vanish under cover then come back
S.msg({ t: 'set', d: Int32Array.of(px, y - 1, pz, 0, px, y - 2, pz, 0, px, y - 3, pz, 0), save: true }); const op = at(px, y - 3, pz)[1] >> 4; S.msg({ t: 'set', d: Int32Array.of(px, y - 1, pz, B.stone), save: true }); const cl = at(px, y - 3, pz)[1] >> 4; S.msg({ t: 'set', d: Int32Array.of(px, y - 1, pz, 0), save: true }); ok(op === 15 && cl === 0 && at(px, y - 3, pz)[1] >> 4 === 15, 'hole light', op, cl, at(px, y - 3, pz)[1] >> 4);
// compare incremental light against a full relight
{ const c = S.chunks.get(ck(px >> 4, pz >> 4)); const before = c.light.slice(); S.relightMany(new Set([c])); let diff = 0; for (let i = 0; i < before.length; i++) if (before[i] !== c.light[i]) diff++; ok(diff === 0, 'incremental light equals full light, diff', diff); }
run();
// progressive construction
const b2 = bIndex.timber_house, T2 = template(b2, 1); S.msg({ t: 'struct', list: [{ id: 2, b: b2, r: 1, x: hx + 14, y: hy, z: hz, p: 0 }] }); run(); for (let p = .1; p <= 1.001; p += .1) S.msg({ t: 'progress', id: 2, p }); let miss = 0; for (let z = 0; z < T2.d; z++) for (let x = 0; x < T2.w; x++) for (let q = 1; q < T2.h; q++) { const id = T2.v[(x + z * T2.w) * T2.h + q], w = at(hx + 14 + x, hy + q, hz + z)[0]; if (id && id !== 0xffff && w !== id) miss++; } ok(miss === 0, 'construction finished, missing', miss);
// city roads
S.msg({ t: 'cities', list: [{ id: 1, x: hx, z: hz, era: 3, rad: 2, sb: ['0,0', '1,0', '0,1'] }] }); t = run(); console.log('city', t | 0, 'ms'); S.msg({ t: 'map', x0: -900, z0: -900, w: 100, h: 100, st: 18, tag: 'x' }); ok(last.map && last.map.reg.byteLength === 10000, 'map tile');
console.log(bad ? bad + ' FAILURES' : 'OK'); process.exit(bad ? 1 : 0);
