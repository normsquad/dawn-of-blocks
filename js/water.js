// water.js — water and lava that run downhill, spread a few blocks and dry up again when their source is gone.
import { G, on } from './g.js'; import { B, SHAPE, SH, blocks, FLW, FLL, liqKind, liqLevel, isWat } from './blocks.js'; import { sfx } from './audio.js'; import { dropBlock, puff } from './fx.js';
const SIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]], key = (x, y, z) => x + ',' + y + ',' + z; let act = new Map(), t = 0, slow = 0; const REACH = [0, 7, 4], BASE = [0, FLW, FLL];
// a cell a liquid may run into: air, plants and torches
const open = id => !id || SHAPE[id] === SH.CROSS || SHAPE[id] === SH.CROP || blocks[id]?.name === 'torch';
export function wake(x, y, z) { for (const [i, j, k] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const a = x + i, b = y + j, c = z + k; if (b > 0 && b < 158 && (i || j || k ? liqKind[G.W.get(a, b, c)] : 1)) act.set(key(a, b, c), [a, b, c]); } }
// how full a cell should be from what stands around it: 8 falling, 7..1 spreading, 0 dry
function want(W, x, y, z, k) { if (liqKind[W.get(x, y + 1, z)] === k) return 8; let m = 0; for (const [i, j] of SIDE) { const id = W.get(x + i, y, z + j); if (liqKind[id] !== k) continue; const l = liqLevel[id]; if (l < 9 && open(W.get(x + i, y - 1, z + j))) continue; if (l < 9 && liqKind[W.get(x + i, y - 1, z + j)] === k && l !== 8) continue; m = Math.max(m, Math.min(8, l) - 1 - (l === 8 && k === 2 ? 3 : 0)); } if (k === 2 && m > 0 && m < 8 - REACH[2]) m = 0; return m; }
function step(k0) {
  const W = G.W, now = act, out = []; act = new Map(); let n = 0; const put = (x, y, z, id) => { const o = W.get(x, y, z); if (o === id) return; if (o && open(o)) dropBlock(x, y, z, o); out.push(x, y, z, id); W.setLocal(x, y, z, id); wake(x, y, z); };
  for (const [q, [x, y, z]] of now) {
    if (++n > 420) { act.set(q, [x, y, z]); continue; } if (!W.chunkAt(x, z)) continue; const id = W.get(x, y, z), k = liqKind[id]; if (k === 2 && !k0) { act.set(q, [x, y, z]); continue; }
    if (k === 3) continue; if (k) { let l = liqLevel[id]; if (l < 9) { const w = want(W, x, y, z, k); if (!w) { put(x, y, z, 0); continue; } if (w !== l) { put(x, y, z, BASE[k] + w); l = w; } }
      const dn = W.get(x, y - 1, z); if (k === 2 && liqKind[dn] === 1 || k === 1 && liqKind[dn] === 2) { put(x, y - 1, z, B.basalt); puff('smoke', x + .5, y, z + .5, 6, .4); sfx('splash', { x, y, z }); continue; }
      if (y > 1 && (open(dn) || liqKind[dn] === k && liqLevel[dn] < 8)) { put(x, y - 1, z, BASE[k] + 8); if (l < 9) continue; } if (liqKind[dn] === k && l < 9) continue; const r = Math.min(8, l) - 1; if (r <= 8 - 1 - REACH[k] || r < 1) continue;
      const go = SIDE.filter(([i, j]) => { const a = W.get(x + i, y, z + j); if (k === 1 && liqKind[a] === 2 || k === 2 && liqKind[a] === 1) { put(x + i, y, z + j, B.basalt); return false; } return open(a) || liqKind[a] === k && liqLevel[a] < r; }), fall = l < 9 ? go.filter(([i, j]) => open(W.get(x + i, y - 1, z + j))) : []; for (const [i, j] of fall.length ? fall : go) put(x + i, y, z + j, BASE[k] + r);
    } else if (open(id)) { for (const kk of [1, 2]) { const w = want(W, x, y, z, kk); if (w) { put(x, y, z, BASE[kk] + w); break; } } }
  } if (out.length) W.setMany(out);
}
export function tickWater(dt) { t += dt; if (t < .22) return; t = 0; if (act.size) step((slow = (slow + 1) % 4) === 0); }
on('mined', (id, x, y, z) => wake(x, y, z)); on('placed', (id, x, y, z) => wake(x, y, z)); on('blocks', a => { for (let i = 0; i < a.length; i += 4) wake(a[i], a[i + 1], a[i + 2]); }); on('begin', () => { act = new Map(); }); export const flowing = () => act.size; void isWat;
