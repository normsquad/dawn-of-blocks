// rig.js — box models: bones, texture packing, painting skins from 3D coordinates, posing and drawing.
import { clamp } from './util.js';
export const ID = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
// world placement: position, yaw, optional pitch/roll, scale (blocks per pixel = s/16)
export function place(o, x, y, z, yaw, s, pitch = 0, roll = 0, sy = s) {
  const c = Math.cos(yaw), n = Math.sin(yaw), k = s / 16, ky = sy / 16; if (!pitch && !roll) { o[0] = c * k; o[1] = 0; o[2] = n * k; o[3] = x; o[4] = 0; o[5] = ky; o[6] = 0; o[7] = y; o[8] = -n * k; o[9] = 0; o[10] = c * k; o[11] = z; return o; }
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll); // Ry * Rx * Rz
  const a = [c * cr + n * sp * sr, -c * sr + n * sp * cr, n * cp, cp * sr, cp * cr, -sp, -n * cr + c * sp * sr, n * sr + c * sp * cr, c * cp]; for (let i = 0; i < 3; i++) { o[i * 4] = a[i * 3] * k; o[i * 4 + 1] = a[i * 3 + 1] * ky; o[i * 4 + 2] = a[i * 3 + 2] * k; } o[3] = x; o[7] = y; o[11] = z; return o;
}
// o = p * T(x,y,z) * Ry * Rx * Rz
export function joint(o, p, x, y, z, rx, ry, rz) {
  const tx = p[0] * x + p[1] * y + p[2] * z + p[3], ty = p[4] * x + p[5] * y + p[6] * z + p[7], tz = p[8] * x + p[9] * y + p[10] * z + p[11]; if (!rx && !ry && !rz) { for (let i = 0; i < 12; i++) o[i] = p[i]; o[3] = tx; o[7] = ty; o[11] = tz; return o; }
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), a0 = cy * cz + sy * sx * sz, a1 = -cy * sz + sy * sx * cz, a2 = sy * cx, b0 = cx * sz, b1 = cx * cz, b2 = -sx, c0 = -sy * cz + cy * sx * sz, c1 = sy * sz + cy * sx * cz, c2 = cy * cx;
  for (let r = 0; r < 12; r += 4) { const u = p[r], v = p[r + 1], w = p[r + 2]; o[r] = u * a0 + v * b0 + w * c0; o[r + 1] = u * a1 + v * b1 + w * c1; o[r + 2] = u * a2 + v * b2 + w * c2; } o[3] = tx; o[7] = ty; o[11] = tz; return o;
}
const BM = new Float64Array(12);
export function boxM(o, p, x, y, z, w, h, d) { for (let r = 0; r < 12; r += 4) { const a = p[r], b = p[r + 1], c = p[r + 2]; o[r] = a * w; o[r + 1] = b * h; o[r + 2] = c * d; o[r + 3] = a * x + b * y + c * z + p[r + 3]; } return o; }
export const xf = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];

// A rig is a list of bones; a bone has a pivot, a rest rotation and boxes (offsets relative to the pivot, in pixels)
export class Rig {
  constructor() { this.bones = []; this.ix = {}; this.size = 64; this.mats = []; }
  bone(name, parent, x, y, z, rx = 0, ry = 0, rz = 0) { const b = { name, i: this.bones.length, p: parent === null || parent === undefined ? -1 : this.ix[parent], x, y, z, rx, ry, rz, boxes: [] }; this.bones.push(b); this.ix[name] = b.i; this.mats.push(new Float64Array(12)); return b; }
  // o: {u,v fixed texture origin, tag, inf inflate, den texel density, hide}
  box(bone, x, y, z, w, h, d, o = {}) { const b = this.bones[this.ix[bone]], q = { x, y, z, w, h, d, tag: o.tag || bone, inf: o.inf || 0, u: o.u, v: o.v, mode: o.mode || 0, layer: o.layer || 0, col: o.col || [1, 1, 1], show: true, bone, share: o.share, a: o.a ?? 1 }; b.boxes.push(q); return q; }
  all() { const l = []; for (const b of this.bones) for (const q of b.boxes) l.push(q); return l; }
  // choose a texture density so that all boxes fit, then place them on shelves
  pack(max = 128) {
    const bs = this.all().filter(b => !b.mode && !b.share); for (const [size, den] of [[64, 1], [128, 1], [128, .75], [128, .5], [128, .35], [128, .25], [128, .16]]) { if (size > max) continue; for (const b of bs) { b.tw = Math.max(1, Math.round(b.w * den)); b.th = Math.max(1, Math.round(b.h * den)); b.td = Math.max(1, Math.round(b.d * den)); } const l = [...bs].sort((a, b) => (b.th + b.td) - (a.th + a.td)); let x = 0, y = 0, rh = 0, ok = true; for (const b of l) { const w = 2 * (b.tw + b.td), h = b.th + b.td; if (w > size) { ok = false; break; } if (x + w > size) { x = 0; y += rh; rh = 0; } if (y + h > size) { ok = false; break; } b.u = x; b.v = y; x += w; rh = Math.max(rh, h); } if (ok) { this.size = size; this.den = den; for (const b of this.all()) if (b.share) for (const k of ['u', 'v', 'tw', 'th', 'td']) b[k] = b.share[k]; return this; } } throw new Error('rig does not fit');
  }
  fixed() { for (const b of this.all()) if (!b.mode && b.tw === undefined) { b.tw = Math.round(b.w); b.th = Math.round(b.h); b.td = Math.max(1, Math.round(b.d)); } return this; }
  // rest-pose model coordinates of each bone, used for painting patterns that flow across boxes
  rest() { if (this._rest) return this._rest; const out = []; for (const b of this.bones) out.push(joint(new Float64Array(12), b.p < 0 ? ID() : out[b.p], b.x, b.y, b.z, b.rx, b.ry, b.rz)); return this._rest = out; }
  // fn({b:box, f:face, x,y,z model coords, i,j texel, w,h face size, u,v 0..1 on the face}) -> [r,g,b,(a)]
  paint(fn) {
    const S = this.size, out = new Uint8ClampedArray(S * S * 4), R = this.rest(), done = new Set(); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const b of this.bones) for (const q of b.boxes) for (const k of [0, 1]) { const p = xf(R[b.i], q.x + q.w * k, q.y + q.h * k, q.z + q.d * k); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } } this.lo = lo; this.hi = hi;
    for (const bn of this.bones) for (const b of bn.boxes) { if (b.mode || b.share) continue; const { tw, th, td, u, v } = b, F = [[td, td, tw, th], [2 * td + tw, td, tw, th], [td + tw, td, td, th], [0, td, td, th], [td, 0, tw, td], [td + tw, 0, tw, td]];
      for (let f = 0; f < 6; f++) { const [ou, ov, w, h] = F[f]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (i + .5) / w, t = (j + .5) / h; let X, Y, Z; if (f === 0) { X = 1 - s; Y = 1 - t; Z = 0; } else if (f === 1) { X = s; Y = 1 - t; Z = 1; } else if (f === 2) { X = 0; Y = 1 - t; Z = s; } else if (f === 3) { X = 1; Y = 1 - t; Z = 1 - s; } else { X = s; Y = f === 4 ? 1 : 0; Z = t; } const p = xf(R[bn.i], b.x + X * b.w, b.y + Y * b.h, b.z + Z * b.d); const c = fn({ b, f, x: p[0], y: p[1], z: p[2], lx: X, ly: Y, lz: Z, i, j, w, h, u: s, v: t }); if (!c) continue; const o = ((v + ov + j) * S + u + ou + i) * 4; if (o < 0 || o >= out.length) continue; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = c[3] ?? 255; } } } return out;
  }
  // pose: {bone: [rx,ry,rz, ox,oy,oz]} ; L: {sky,blk,flash,a,tint}
  draw(batch, M, pose, skin, L) {
    const ms = this.mats, bs = this.bones; const t = L.tint || WH; for (let i = 0; i < bs.length; i++) { const b = bs[i], q = pose && pose[b.name]; const P = b.p < 0 ? M : ms[b.p]; if (q) joint(ms[i], P, b.x + (q[3] || 0), b.y + (q[4] || 0), b.z + (q[5] || 0), b.rx + q[0], b.ry + q[1], b.rz + q[2]); else joint(ms[i], P, b.x, b.y, b.z, b.rx, b.ry, b.rz); if (b.hide || (q && q[6])) continue; for (const x of b.boxes) { if (!x.show) continue; const n = x.inf; boxM(BM, ms[i], x.x - n, x.y - n, x.z - n, x.w + n * 2, x.h + n * 2, x.d + n * 2); if (x.mode) batch.box(BM, 0, 0, x.layer, x.mode, x.w, x.h, x.d, x.top ?? -1, x.col[0] * t[0], x.col[1] * t[1], x.col[2] * t[2], x.a * (L.a ?? 1), L.sky, L.blk, L.flash); else batch.box(BM, skin.x + x.u, skin.y + x.v, skin.layer, 0, x.tw, x.th, x.td, 0, t[0], t[1], t[2], x.a * (L.a ?? 1), L.sky, L.blk, L.flash); } }
  }
  mat(name) { return this.mats[this.ix[name]]; }
}
const WH = [1, 1, 1];
