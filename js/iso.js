// iso.js — tiny software isometric renderer: building thumbnails for the build menu and block icons for the inventory. No DOM.
import { B, SHAPE, OPAQUE, BOXES, LAYERS, TINT, SH, FLAGS, FL } from './blocks.js';
const FULL = [[0, 0, 0, 16, 16, 16]], FENCE = [[6, 0, 6, 10, 16, 10], [0, 12, 7, 16, 15, 9], [0, 6, 7, 16, 9, 9]], LIQ = [[0, 0, 0, 16, 14, 16]];
// m: {w,h,d,get(x,y,z)}; tex(layer) -> Uint8 rgba 16x16; u: half width of a block in pixels
export function isoRender(m, tex, u, o = {}) {
  const { w, h, d } = m, uh = u * 1.18, W = Math.ceil((w + d) * u) + 2, H = Math.ceil((w + d) * u / 2 + h * uh) + 2, out = new Uint8ClampedArray(W * H * 4), ox = d * u + 1, oy = h * uh + 1; const tg = o.tint || [.5, .85, .33], ground = o.ground;
  const face = (kind, b, X, Y, Z, layer, sh, id) => {
    const T = tex(layer), tn = TINT[id], x0 = X + b[0] / 16, y0 = Y + b[1] / 16, z0 = Z + b[2] / 16, x1 = X + b[3] / 16, y1 = Y + b[4] / 16, z1 = Z + b[5] / 16, cut = FLAGS[id] & FL.CUT, tm = FLAGS[id] & FL.TMASK; let ax, bx, ay, by;
    if (kind === 0) { ax = (x0 - z1) * u; bx = (x1 - z0) * u; ay = (x0 + z0) * u / 2 - y1 * uh; by = (x1 + z1) * u / 2 - y1 * uh; } else if (kind === 1) { ax = (x0 - z1) * u; bx = (x1 - z1) * u; ay = (x0 + z1) * u / 2 - y1 * uh; by = (x1 + z1) * u / 2 - y0 * uh; } else { ax = (x1 - z1) * u; bx = (x1 - z0) * u; ay = (x1 + z0) * u / 2 - y1 * uh; by = (x1 + z1) * u / 2 - y0 * uh; }
    for (let py = Math.max(0, Math.floor(ay + oy)); py <= by + oy && py < H; py++) for (let px = Math.max(0, Math.floor(ax + ox)); px <= bx + ox && px < W; px++) {
      const sx = px + .5 - ox, sy = py + .5 - oy; let U, V; if (kind === 0) { const a = sx / u, c = 2 * (sy + y1 * uh) / u, x = (a + c) / 2, z = (c - a) / 2; if (x < x0 || x >= x1 || z < z0 || z >= z1) continue; U = (x - X) * 16; V = (z - Z) * 16; } else if (kind === 1) { const x = sx / u + z1, y = ((x + z1) * u / 2 - sy) / uh; if (x < x0 || x >= x1 || y < y0 || y >= y1) continue; U = (x - X) * 16; V = 16 - (y - Y) * 16; } else { const z = x1 - sx / u, y = ((x1 + z) * u / 2 - sy) / uh; if (z < z0 || z >= z1 || y < y0 || y >= y1) continue; U = 16 - (z - Z) * 16; V = 16 - (y - Y) * 16; }
      const q = ((Math.min(15, V | 0) * 16) + Math.min(15, U | 0)) * 4, a = T[q + 3]; if (cut && a < 100) continue; const p = (py * W + px) * 4, k = sh, tt = tn === 1 || tn === 2 ? (tm && kind !== 0 && a > 127 ? null : tg) : null; const r = T[q] * k * (tt ? tt[0] : 1), g = T[q + 1] * k * (tt ? tt[1] : 1), bl = T[q + 2] * k * (tt ? tt[2] : 1); if (SHAPE[id] === SH.LIQUID || (id >= B.glass_white && id <= B.glass_pink)) { const e = out[p + 3] ? .55 : 1; out[p] = out[p] * (1 - e) + r * e; out[p + 1] = out[p + 1] * (1 - e) + g * e; out[p + 2] = out[p + 2] * (1 - e) + bl * e; } else { out[p] = r; out[p + 1] = g; out[p + 2] = bl; } out[p + 3] = 255; }
  };
  const g = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d ? 0 : m.get(x, y, z);
  for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
    let id = g(x, y, z); if (id === 0xffff) { if (!ground) continue; id = ground; } if (!id) continue; const s = SHAPE[id], L = id * 6;
    if (s === SH.CROSS || s === SH.CROP) { const T = tex(LAYERS[L]), cx = (x - z) * u + ox, cy = (x + z + 1) * u / 2 - y * uh + oy, S = u * 1.5, tn = TINT[id]; for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) { const q = (((py / S * 16) | 0) * 16 + ((px / S * 16) | 0)) * 4; if (T[q + 3] < 100) continue; const X = Math.round(cx - S / 2 + px), Y = Math.round(cy - S + py + u * .2); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const p = (Y * W + X) * 4; for (let k = 0; k < 3; k++) out[p + k] = T[q + k] * (tn ? tg[k] : 1); out[p + 3] = 255; } continue; }
    const bs = s === SH.CUBE ? FULL : s === SH.LIQUID ? LIQ : s === SH.FENCE ? FENCE : BOXES[id], cube = s === SH.CUBE; const nT = OPAQUE[g(x, y + 1, z)], nS = OPAQUE[g(x, y, z + 1)], nE = OPAQUE[g(x + 1, y, z)]; if (cube && nT && nS && nE) continue;
    for (const b of bs) { if (!(b[4] === 16 && nT)) face(0, b, x, y, z, LAYERS[L + 4], 1, id); if (!(b[5] === 16 && nS)) face(1, b, x, y, z, LAYERS[L + 1], .84, id); if (!(b[3] === 16 && nE)) face(2, b, x, y, z, LAYERS[L + 3], .66, id); }
  }
  return { w: W, h: H, d: out };
}
