// terrain.js — TerrainServer: owns chunks, light, meshes and far LOD tiles. Runs in a Web Worker (or on the page as a fallback).
import { B, CW, CH, SEA, SH, FL, SHAPE, OPAQUE, SOLID, LIGHT, ATTEN, TINT, TRANS, FLAGS, LAYERS, BOXES, EXTRA_CROSS, NBASE, isLiquid, liqKind, liqLevel } from './blocks.js';
import { WorldGen, BIOMES } from './worldgen.js';
import { hash2, rnd2, clamp, mod } from './util.js';
import { template, setupBuildingBlocks } from './buildings.js';

export const ck = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
const H = CH, PS = 18 * 18 * CH;
// neighbour offsets inside the padded array: N S W E T B
const DZ = 18 * CH, DX = CH, OFF = [-DZ, DZ, -DX, DX, 1, -1];
// for each face: 4 corners as [x,y,z,u,v] (counter-clockwise from outside) + tangent steps for ambient occlusion
const FV = [
  [[1, 1, 0, 0, 0], [1, 0, 0, 0, 1], [0, 0, 0, 1, 1], [0, 1, 0, 1, 0]], [[0, 1, 1, 0, 0], [0, 0, 1, 0, 1], [1, 0, 1, 1, 1], [1, 1, 1, 1, 0]],
  [[0, 1, 0, 0, 0], [0, 0, 0, 0, 1], [0, 0, 1, 1, 1], [0, 1, 1, 1, 0]], [[1, 1, 1, 0, 0], [1, 0, 1, 0, 1], [1, 0, 0, 1, 1], [1, 1, 0, 1, 0]],
  [[0, 1, 0, 0, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1], [1, 1, 0, 1, 0]], [[0, 0, 1, 0, 0], [0, 0, 0, 0, 1], [1, 0, 0, 1, 1], [1, 0, 1, 1, 0]]];
const AO1 = [], AO2 = [], AO3 = [];
for (let f = 0; f < 6; f++) { const a = [], b = [], c = []; for (const [x, y, z] of FV[f]) { const ox = x ? DX : -DX, oy = y ? 1 : -1, oz = z ? DZ : -DZ; const t = f < 2 ? [ox, oy] : f < 4 ? [oz, oy] : [ox, oz]; a.push(t[0]); b.push(t[1]); c.push(t[0] + t[1]); } AO1.push(a); AO2.push(b); AO3.push(c); }

class Buf { constructor(n) { this.a = new Uint32Array(n); this.n = 0; } grow() { const b = new Uint32Array(this.a.length * 2); b.set(this.a); this.a = b; } }
const bufS = new Buf(1 << 18), bufD = new Buf(1 << 17), bufT = new Buf(1 << 16);
const PB = new Uint16Array(PS), PL = new Uint8Array(PS);
// running water: does this cell or a neighbour hold a flow, and how high does the surface stand at a corner (1/16)
const nearFlow = (p, K) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const id = PB[p + i * DX + j * DZ]; if (liqKind[id] === K && liqLevel[id] < 9) return true; } return false; };
const corner = (p, K, cx, cz) => { let h = 0; for (let j = cz - 1; j <= cz; j++) for (let i = cx - 1; i <= cx; i++) { const q = p + i * DX + j * DZ; if (liqKind[PB[q]] !== K) continue; if (liqKind[PB[q + 1]] === K) return 16; const l = liqLevel[PB[q]]; h = Math.max(h, l > 7 ? 14 : 1 + Math.round(l * 1.7)); } return h; };
const sk = new Uint8Array(4), bk = new Uint8Array(4), ao = new Uint8Array(4);

// Build the mesh for blocks held in PB/PL (padded 18x18). tg/tf: 16x16 tint arrays (rgb565)
function meshPadded(maxY, tg, tf, waterTint, X0, Z0, noDeep) {
  bufS.n = bufD.n = bufT.n = 0;
  const quad = (b, layer, n, fl, tint, xs, ys, zs, us, vs, flip) => {
    if (b.n + 12 > b.a.length) b.grow(); const a = b.a; let o = b.n; for (let q = 0; q < 4; q++) { const i = flip ? (q + 1) & 3 : q; a[o++] = (xs[i] | (zs[i] << 9) | (ys[i] << 18) | (ao[i] << 30)) >>> 0; a[o++] = layer | (us[i] << 11) | (vs[i] << 16) | (n << 21) | (sk[i] << 24); a[o++] = tint | (fl << 16) | (bk[i] << 20); } b.n = o;
  };
  const xs = [0, 0, 0, 0], ys = [0, 0, 0, 0], zs = [0, 0, 0, 0], us = [0, 0, 0, 0], vs = [0, 0, 0, 0];
  const flat = p => { const l = PL[p]; sk.fill((l >> 4) * 4); bk.fill((l & 15) * 4); ao.fill(3); };
  const around = p => { let s = 0, b = 0; for (let f = 0; f < 6; f++) { const l = PL[p + OFF[f]]; if (l >> 4 > s) s = l >> 4; if ((l & 15) > b) b = l & 15; } sk.fill(s * 4); bk.fill(b * 4); ao.fill(3); }; // slabs & stairs hold no light themselves
  for (let z = 1; z < 17; z++) for (let x = 1; x < 17; x++) {
    const col = (x + z * 18) * CH, ci = (x - 1) + (z - 1) * 16, bx = (x - 1) * 16, bz = (z - 1) * 16;
    for (let y = 1; y <= maxY; y++) {
      const p = col + y, id = PB[p]; if (!id) continue; const sh = SHAPE[id];
      if (sh === 1) {
        if (OPAQUE[id] && OPAQUE[PB[p - DZ]] && OPAQUE[PB[p + DZ]] && OPAQUE[PB[p - DX]] && OPAQUE[PB[p + DX]] && OPAQUE[PB[p + 1]] && OPAQUE[PB[p - 1]]) continue;
        const t = TINT[id], tint = t === 1 ? tg[ci] : t === 2 ? tf[ci] : 0xffff, fl = FLAGS[id], tr = TRANS[id], by = y * 16;
        for (let f = 0; f < 6; f++) {
          const q = p + OFF[f], ni = PB[q]; if (OPAQUE[ni] || (ni === id && !OPAQUE[id])) continue; if (tr && TRANS[ni] && ni === id) continue;
          const fv = FV[f], A1 = AO1[f], A2 = AO2[f], A3 = AO3[f], l0 = PL[q]; let dark = 1;
          for (let k = 0; k < 4; k++) { const c = fv[k]; xs[k] = bx + c[0] * 16; ys[k] = by + c[1] * 16; zs[k] = bz + c[2] * 16; us[k] = c[3] * 16; vs[k] = c[4] * 16;
            const q1 = q + A1[k], q2 = q + A2[k], o1 = OPAQUE[PB[q1]], o2 = OPAQUE[PB[q2]], q3 = q + A3[k], o3 = (o1 && o2) ? 1 : OPAQUE[PB[q3]]; let s = l0 >> 4, b = l0 & 15, n = 1; if (!o1) { const l = PL[q1]; s += l >> 4; b += l & 15; n++; } if (!o2) { const l = PL[q2]; s += l >> 4; b += l & 15; n++; } if (!o3) { const l = PL[q3]; s += l >> 4; b += l & 15; n++; }
            ao[k] = 3 - (o1 + o2 + o3 > 3 ? 3 : o1 + o2 + o3); sk[k] = (s * 4 / n) | 0; bk[k] = (b * 4 / n) | 0; if (sk[k]) dark = 0; }
          quad(tr ? bufT : dark && !noDeep ? bufD : bufS, LAYERS[id * 6 + f], f, f === 4 ? fl & ~FL.TMASK : fl, tint, xs, ys, zs, us, vs, ao[0] + ao[2] + (sk[0] + sk[2] + bk[0] + bk[2]) * .02 < ao[1] + ao[3] + (sk[1] + sk[3] + bk[1] + bk[3]) * .02);
        }
      } else if (sh === 4) { // liquid
        const K = liqKind[id], top = liqKind[PB[p + 1]] !== K, by = y * 16, hh = top ? 14 : 16, run = top && nearFlow(p, K), lay = LAYERS[id * 6], tr = TRANS[id] ? bufT : bufS, tint = TINT[id] === 3 ? waterTint : 0xffff;
        for (let f = 0; f < 6; f++) { const q = p + OFF[f], ni = PB[q]; if (liqKind[ni] === K || (f !== 4 && OPAQUE[ni])) continue; if (f === 4 && !top) continue; const fv = FV[f]; for (let k = 0; k < 4; k++) { const c = fv[k]; xs[k] = bx + c[0] * 16; ys[k] = by + (c[1] ? run ? corner(p, K, c[0], c[2]) : hh : 0); zs[k] = bz + c[2] * 16; us[k] = c[3] * 16; vs[k] = c[4] * 16; } flat(OPAQUE[ni] ? p : q); const deep = !(PL[q] >> 4) && !noDeep; quad(TRANS[id] ? tr : deep ? bufD : tr, lay, f, 0, tint, xs, ys, zs, us, vs, 0); if (f === 4) { xs.reverse(); ys.reverse(); zs.reverse(); us.reverse(); vs.reverse(); quad(tr, lay, f, 0, tint, xs, ys, zs, us, vs, 0); } }
      } else if (sh === 2 || sh === 5) cross(id, p, x, y, z, bx, bz, ci, sh);
      else { // boxes / fences
        let bs = BOXES[id]; if (sh === 6) { bs = [[6, 0, 6, 10, 16, 10]]; const con = q => { const n = PB[q]; return SHAPE[n] === 6 || OPAQUE[n]; }; const arm = (x0, z0, x1, z1) => { bs.push([x0, 12, z0, x1, 15, z1], [x0, 6, z0, x1, 9, z1]); }; if (con(p - DZ)) arm(7, 0, 9, 6); if (con(p + DZ)) arm(7, 10, 9, 16); if (con(p - DX)) arm(0, 7, 6, 9); if (con(p + DX)) arm(10, 7, 16, 9); }
        const t = TINT[id], tint = t === 1 ? tg[ci] : t === 2 ? tf[ci] : 0xffff, fl = FLAGS[id], by = y * 16;
        for (const b of bs) for (let f = 0; f < 6; f++) {
          const edge = f === 0 ? b[2] === 0 : f === 1 ? b[5] === 16 : f === 2 ? b[0] === 0 : f === 3 ? b[3] === 16 : f === 4 ? b[4] >= 16 : b[1] === 0; const q = p + OFF[f], ni = PB[q]; if (edge && (OPAQUE[ni] || (ni === id && sh !== 6 && b[4] === 16 && f < 4 && b[1] === 0 && (f < 2 ? b[0] === 0 && b[3] === 16 : b[2] === 0 && b[5] === 16)))) continue;
          const fv = FV[f]; for (let k = 0; k < 4; k++) { const c = fv[k], X = c[0] ? b[3] : b[0], Y = c[1] ? b[4] : b[1], Z = c[2] ? b[5] : b[2]; xs[k] = bx + X; ys[k] = by + Y; zs[k] = bz + Z; const yy = Math.max(0, 16 - Y); if (f === 0) { us[k] = 16 - X; vs[k] = yy; } else if (f === 1) { us[k] = X; vs[k] = yy; } else if (f === 2) { us[k] = Z; vs[k] = yy; } else if (f === 3) { us[k] = 16 - Z; vs[k] = yy; } else { us[k] = X; vs[k] = Z; } }
          const thick = ATTEN[id] >= 15; if (thick && !(edge && ATTEN[ni] < 15)) around(p); else flat(p); if (edge && !OPAQUE[ni]) { const l = PL[q]; if ((l >> 4) * 4 > sk[0]) sk.fill((l >> 4) * 4); if ((l & 15) * 4 > bk[0]) bk.fill((l & 15) * 4); } if (LIGHT[id] > 8) bk.fill(60); const deep = !sk[0] && !noDeep; quad(TRANS[id] ? bufT : deep ? bufD : bufS, LAYERS[id * 6 + f], f, fl, tint, xs, ys, zs, us, vs, 0);
        }
        if (EXTRA_CROSS[id]) cross(id, p, x, y, z, bx, bz, ci, 2, EXTRA_CROSS[id] - 1);
      }
    }
  }
  function cross(id, p, x, y, z, bx, bz, ci, sh, lay) {
    const t = TINT[id], tint = t === 1 ? tg[ci] : t === 2 ? tf[ci] : 0xffff, by = y * 16, fl = lay !== undefined ? 1 : FLAGS[id], L = lay ?? LAYERS[id * 6]; flat(p); if (LIGHT[id] > 5) bk.fill(60); const deep = !sk[0] && !noDeep, buf = deep ? bufD : bufS;
    let ox = 0, oz = 0; if (sh === 2 && lay === undefined && id !== B.web) { const h = hash2(X0 + x, Z0 + z, 9); ox = (h & 7) - 3; oz = ((h >> 3) & 7) - 3; if (id === B.fire) ox = oz = 0; } if (bx + ox < 0) ox = 0; if (bz + oz < 0) oz = 0;
    const planes = sh === 2 ? [[0, 0, 16, 16], [16, 0, 0, 16]] : [[4, 0, 4, 16], [12, 0, 12, 16], [0, 4, 16, 4], [0, 12, 16, 12]];
    for (const [a, b, c, d] of planes) for (let s = 0; s < 2; s++) { const x0 = bx + ox + (s ? c : a), z0 = bz + oz + (s ? d : b), x1 = bx + ox + (s ? a : c), z1 = bz + oz + (s ? b : d); xs[0] = x0; ys[0] = by + 16; zs[0] = z0; us[0] = 0; vs[0] = 0; xs[1] = x0; ys[1] = by; zs[1] = z0; us[1] = 0; vs[1] = 16; xs[2] = x1; ys[2] = by; zs[2] = z1; us[2] = 16; vs[2] = 16; xs[3] = x1; ys[3] = by + 16; zs[3] = z1; us[3] = 16; vs[3] = 0; quad(buf, L, 6, fl, tint, xs, ys, zs, us, vs, 0); }
  }
  const tot = bufS.n + bufD.n + bufT.n, out = new Uint32Array(tot); out.set(bufS.a.subarray(0, bufS.n), 0); out.set(bufD.a.subarray(0, bufD.n), bufS.n); out.set(bufT.a.subarray(0, bufT.n), bufS.n + bufD.n);
  return { buf: out, s: bufS.n / 12, d: bufD.n / 12, t: bufT.n / 12 };
}
// mesh an arbitrary little block model (item cubes, building ghosts). get(x,y,z) -> id, size up to 16x?x16 is tiled by the caller
export function meshModel(w, h, d, get, tintG = 0x9f0a, tintF = 0x7e8a) {
  const parts = []; for (let cz = 0; cz < d; cz += 16) for (let cx = 0; cx < w; cx += 16) {
    PB.fill(0); PL.fill(0xf0); for (let z = -1; z < 17; z++) for (let x = -1; x < 17; x++) { const X = cx + x, Z = cz + z; if (X < 0 || Z < 0 || X >= w || Z >= d) continue; const o = ((x + 1) + (z + 1) * 18) * CH; for (let y = 0; y < h && y < CH - 2; y++) { const id = get(X, y, Z); PB[o + y + 1] = id === 0xffff ? 0 : id; } }
    const g = new Uint16Array(256).fill(tintG), f = new Uint16Array(256).fill(tintF); const m = meshPadded(Math.min(CH - 2, h), g, f, 0xffff, cx, cz, true); parts.push({ x: cx, z: cz, ...m });
  } return parts; // y is offset by +1
}

export class TerrainServer {
  constructor(post) { this.post = post; this.chunks = new Map(); this.edits = new Map(); this.structs = new Map(); this.sgrid = new Map(); this.cities = new Map(); this.bridges = []; this.view = null; this.dirty = new Set(); this.urgent = new Set(); this.lod = new Map(); this.lodDirty = new Set(); this.genQ = []; this.ready = false; this.nb = new Array(9); this.cells = []; this.epoch = 0; }
  msg(m) {
    switch (m.t) {
      case 'init': { setupBuildingBlocks(); this.gen = new WorldGen(m.cfg); this.gen.felled = (x, z) => this.built(x, z); this.colors = m.colors; this.epoch = m.epoch; this.chunks.clear(); this.edits.clear(); this.structs.clear(); this.sgrid.clear(); this.cities.clear(); this.bridges = m.bridges || []; this.lod.clear(); this.lodDirty.clear(); this.dirty.clear(); this.urgent.clear(); this.view = null; this.genQ = [];
        for (const [k, arr] of m.edits || []) this.edits.set(k, new Map(arr)); for (const s of m.structs || []) this.addStruct(s, false); for (const c of m.cities || []) this.cities.set(c.id, this.fixCity(c)); this.ready = true; break; }
      case 'view': { const v = this.view, n = { cx: m.cx, cz: m.cz, r: m.r, lod: m.lod, fx: m.fx || 0, fz: m.fz || 0 }; const ch = !v || v.cx !== n.cx || v.cz !== n.cz || v.r !== n.r || v.lod !== n.lod; this.view = n; if (ch) this.plan(); break; }
      case 'set': this.setCells(m.d, m.save); break;
      case 'struct': for (const s of m.list) this.addStruct(s, true); break;
      case 'unstruct': for (const id of m.ids) this.removeStruct(id, m.keep); break;
      case 'progress': this.progress(m.id, m.p); break;
      case 'cities': for (const c of m.list) this.setCity(c); break;
      case 'bridges': this.bridges = m.list; this.refreshArea(m.x0, m.z0, m.x1, m.z1); break;
      case 'unlock': this.gen.unlocked = m.n; this.refreshAll(); break;
      case 'map': this.mapTile(m); break;
      case 'refresh': this.refreshArea(m.x0, m.z0, m.x1, m.z1); break;
    }
  }
  fixCity(c) { return { ...c, set: new Set(c.sb) }; }
  // does a town or a building cover this column? A tree that stood here is gone, crown and all
  built(x, z) {
    const l = this.sgrid.get(ck(x >> 4, z >> 4)); if (l) for (const id of l) { const s = this.structs.get(id); if (s && x >= s.x && z >= s.z && x < s.x + s.w && z < s.z + s.d) return true; }
    for (const ct of this.cities.values()) { const R = (ct.rad || 6) * 50 + 60; if (Math.abs(x - ct.x) > R || Math.abs(z - ct.z) > R) continue; const lx = x - ct.x + 25, lz = z - ct.z + 25, I = Math.floor(lx / 50), J = Math.floor(lz / 50), t = ct.set; if (t.has(I + ',' + J)) return true; const u = lx - I * 50 < 6, v = lz - J * 50 < 6; if (u && t.has((I - 1) + ',' + J) || v && t.has(I + ',' + (J - 1)) || u && v && t.has((I - 1) + ',' + (J - 1))) return true; }
    return false;
  }
  hasTree(x0, z0, x1, z1) { for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) for (const t of this.gen.trees(cx, cz)) if (t.x >= x0 && t.x <= x1 && t.z >= z0 && t.z <= z1) return true; return false; }
  // --- planning -------------------------------------------------------------------
  plan() {
    const { cx, cz, r } = this.view, q = []; for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = i * i + j * j; if (d > (r + 1.5) * (r + 1.5)) continue; if (!this.chunks.has(ck(cx + i, cz + j))) q.push([d, cx + i, cz + j]); }
    q.sort((a, b) => a[0] - b[0]); this.genQ = q; this.gi = 0;
    for (const [k, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > r + 3) { this.chunks.delete(k); this.dirty.delete(c); this.urgent.delete(c); this.post({ t: 'drop', cx: c.cx, cz: c.cz }); }
    this.planLod();
  }
  // returns true if there is more to do
  tick(ms) {
    if (!this.ready || !this.view) return false; const t0 = performance.now(); let did = true;
    while (performance.now() - t0 < ms && did) {
      did = false;
      if (this.urgent.size) { const c = this.urgent.values().next().value; this.urgent.delete(c); this.dirty.delete(c); this.mesh(c); did = true; continue; }
      if (this.gi < this.genQ.length) { const [, x, z] = this.genQ[this.gi++]; if (!this.chunks.has(ck(x, z))) this.generate(x, z); did = true; continue; }
      if (this.dirty.size) { const v = this.view; let best = null, bd = 1e9; for (const c of this.dirty) { const dx = c.cx - v.cx, dz = c.cz - v.cz, d = dx * dx + dz * dz - (dx * v.fx + dz * v.fz) * 1.5; if (d < bd) { bd = d; best = c; } } this.dirty.delete(best); if (this.full(best)) this.mesh(best); did = true; continue; }
      if (this.lodQ && this.lodQ.length) { this.buildLod(this.lodQ.shift()); did = true; }
    }
    return did;
  }
  full(c) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!this.chunks.has(ck(c.cx + i, c.cz + j))) return false; return true; }
  // --- generation -------------------------------------------------------------------
  build(cx, cz) {
    const c = this.gen.chunk(cx, cz); c.light = new Uint8Array(256 * CH); this.roads(c); this.bridgeStamp(c); const k = ck(cx, cz), sl = this.sgrid.get(k); if (sl) for (const id of sl) this.stamp(c, this.structs.get(id));
    const e = this.edits.get(k); if (e) for (const [i, id] of e) { c.blocks[i] = id; const y = i % CH; if (id && y >= c.maxY) c.maxY = Math.min(CH - 1, y + 1); } return c;
  }
  generate(cx, cz) {
    const c = this.build(cx, cz), k = ck(cx, cz); this.chunks.set(k, c); this.light(c); this.post({ t: 'chunk', cx, cz, blocks: c.blocks.slice().buffer, hs: c.hs.slice().buffer, bio: c.bio.slice().buffer, reg: c.rg.slice().buffer, map: this.mapColors(c).buffer, maxY: c.maxY }, 'b');
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = this.chunks.get(ck(cx + i, cz + j)); if (n && this.full(n)) this.dirty.add(n); }
  }
  mapColors(c) { const out = new Uint8Array(256 * 3), col = this.colors; for (let i = 0; i < 256; i++) { const o = i * CH; let y = c.maxY; while (y > 0 && (!c.blocks[o + y] || SHAPE[c.blocks[o + y]] === 2)) y--; const id = c.blocks[o + y], l = LAYERS[id * 6 + 4] * 3; let r = col[l], g = col[l + 1], b = col[l + 2]; const t = TINT[id]; if (liqKind[id] === 1) { let d = y; while (d > 0 && liqKind[c.blocks[o + d]] === 1) d--; const k = clamp(1.15 - (y - d) * .045, .55, 1.1); r = 44 * k; g = 76 * k; b = 196 * k; } else if (t === 1 || t === 2) { const v = t === 1 ? c.tg[i] : c.tf[i]; r = r * ((v >> 11) & 31) / 31; g = g * ((v >> 5) & 63) / 63; b = b * (v & 31) / 31; } const k = liqKind[id] === 1 ? 1 : clamp(1 + (y - SEA - 6) * .008, .75, 1.35); out[i * 3] = Math.min(255, r * k); out[i * 3 + 1] = Math.min(255, g * k); out[i * 3 + 2] = Math.min(255, b * k); } return out; }
  // --- light -------------------------------------------------------------------------
  hood(cx, cz) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.nb[(i + 1) + (j + 1) * 3] = this.chunks.get(ck(cx + i, cz + j)) || null; return this.nb; }
  light(c) { // sun columns + emitters, then flood within the 3x3 hood
    const bl = c.blocks, L = c.light; L.fill(0); const lo = new Int16Array(256), Q = this.q || (this.q = new Int32Array(1 << 20)); let qn = 0; const top = Math.min(CH - 1, c.maxY + 1); const em = [];
    for (let i = 0; i < 256; i++) { const o = i * CH; for (let y = CH - 1; y > top; y--) L[o + y] = 0xf0; let s = 15, y = top; for (; y >= 0; y--) { const id = bl[o + y]; if (id) { const a = ATTEN[id]; if (a) { s = a >= 15 ? 0 : Math.max(0, s - a); } if (s === 0) break; } L[o + y] = s << 4; } lo[i] = y + 1; }
    for (let i = 0; i < 256; i++) { const o = i * CH; for (let y = 1; y <= top; y++) { const e = LIGHT[bl[o + y]]; if (e) { L[o + y] = (L[o + y] & 0xf0) | e; em.push(((i & 15) + 16) | (((i >> 4) + 16) << 6) | (y << 12)); } } }
    const nb = this.hood(c.cx, c.cz).slice();
    // sun seeds
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const i = x + z * 16, o = i * CH; let mx = lo[i]; for (const [dx, dz] of N4) { const X = x + dx, Z = z + dz; let l2; if (X >= 0 && Z >= 0 && X < 16 && Z < 16) l2 = lo[X + Z * 16]; else { const n = nb[((X + 16) >> 4) + ((Z + 16) >> 4) * 3]; if (!n) continue; l2 = top; } if (l2 > mx) mx = l2; } for (let y = lo[i]; y <= mx && y < CH; y++) if (L[o + y] >> 4 > 1) Q[qn++] = (x + 16) | ((z + 16) << 6) | (y << 12); }
    // seeds coming in from neighbours
    for (let s = 0; s < 4; s++) { const [dx, dz] = N4[s], n = nb[(dx + 1) + (dz + 1) * 3]; if (!n) continue; for (let k = 0; k < 16; k++) { const x = dx ? (dx > 0 ? 0 : 15) : k, z = dz ? (dz > 0 ? 0 : 15) : k, o = (x + z * 16) * CH, mt = Math.min(CH - 1, Math.max(n.maxY, c.maxY) + 1); for (let y = 1; y <= mt; y++) { const l = n.light[o + y]; if (l) { const pk = (x + 16 + dx * 16) | ((z + 16 + dz * 16) << 6) | (y << 12); if (l >> 4 > 1) Q[qn++] = pk; if ((l & 15) > 1) em.push(pk); } } } }
    this.flood(nb, Q, qn, 4, null); for (let i = 0; i < em.length; i++) Q[i] = em[i]; this.flood(nb, Q, em.length, 0, null);
  }
  flood(nb, Q, qn, sh, touched) { // breadth-first light spread. sh 4 = sky nibble, 0 = block nibble
    const mask = sh ? 0x0f : 0xf0, QM = Q.length - 1; let qi = 0;
    while (qi !== qn) {
      const v = Q[qi & QM]; qi++; const x = v & 63, z = (v >> 6) & 63, y = v >> 12, c = nb[(x >> 4) + (z >> 4) * 3]; if (!c) continue; const i = ((x & 15) + (z & 15) * 16) * CH + y, l = (c.light[i] >> sh) & 15; if (l < 2) continue;
      for (let d = 0; d < 6; d++) { const X = x + D6[d][0], Y = y + D6[d][1], Z = z + D6[d][2]; if (Y < 1 || Y >= CH || X < 0 || Z < 0 || X > 47 || Z > 47) continue; const n = nb[(X >> 4) + (Z >> 4) * 3]; if (!n) continue; const j = ((X & 15) + (Z & 15) * 16) * CH + Y, at = ATTEN[n.blocks[j]]; if (at >= 15) continue; const nl = sh && d === 1 && l === 15 ? 15 - at : l - (at > 1 ? at : 1); if (nl > 0 && nl > ((n.light[j] >> sh) & 15)) { n.light[j] = (n.light[j] & mask) | (nl << sh); Q[qn & QM] = X | (Z << 6) | (Y << 12); qn++; if (touched) touched.add(n); } }
    }
  }
  unflood(nb, seeds, sh, touched) { // remove light starting at seeds [[packed, oldLevel]], returns re-add queue
    const mask = sh ? 0x0f : 0xf0, q = seeds, add = []; let qi = 0;
    while (qi < q.length) { const v = q[qi], l = q[qi + 1]; qi += 2; const x = v & 63, z = (v >> 6) & 63, y = v >> 12; for (let d = 0; d < 6; d++) { const X = x + D6[d][0], Y = y + D6[d][1], Z = z + D6[d][2]; if (Y < 1 || Y >= CH || X < 0 || Z < 0 || X > 47 || Z > 47) continue; const n = nb[(X >> 4) + (Z >> 4) * 3]; if (!n) continue; const j = ((X & 15) + (Z & 15) * 16) * CH + Y, m = (n.light[j] >> sh) & 15; if (!m) continue; const pk = X | (Z << 6) | (Y << 12); if (m < l || (sh && d === 1 && l === 15 && m === 15)) { n.light[j] &= mask; q.push(pk, m); touched.add(n); const e = sh ? 0 : LIGHT[n.blocks[j]]; if (e) { n.light[j] |= e; add.push(pk); } } else add.push(pk); } }
    return add;
  }
  relightCell(x, y, z, old, id) {
    const cx = x >> 4, cz = z >> 4, nb = this.hood(cx, cz).slice(), c = nb[4]; if (!c) return; const lx = (x & 15) + 16, lz = (z & 15) + 16, pk = lx | (lz << 6) | (y << 12), i = ((x & 15) + (z & 15) * 16) * CH + y, T = this.touched, Q = this.q || (this.q = new Int32Array(1 << 20)); T.add(c);
    if (ATTEN[old] !== ATTEN[id]) for (const sh of [4, 0]) { const l = (c.light[i] >> sh) & 15; let add; if (l) { c.light[i] &= sh ? 0x0f : 0xf0; add = this.unflood(nb, [pk, l], sh, T); } else add = []; for (let d = 0; d < 6; d++) { const X = lx + D6[d][0], Y = y + D6[d][1], Z = lz + D6[d][2]; if (Y > 0 && Y < CH) add.push(X | (Z << 6) | (Y << 12)); } if (sh && y === CH - 1) c.light[i] |= 0xf0; let n = 0; for (const a of add) Q[n++] = a; this.flood(nb, Q, n, sh, T); }
    const eo = LIGHT[old], en = LIGHT[id]; if (eo !== en) { const l = c.light[i] & 15; if (l) { c.light[i] &= 0xf0; const add = this.unflood(nb, [pk, l], 0, T); let n = 0; for (const a of add) Q[n++] = a; this.flood(nb, Q, n, 0, T); } if (en) { c.light[i] = (c.light[i] & 0xf0) | en; Q[0] = pk; this.flood(nb, Q, 1, 0, T); } }
  }
  touchMesh(x, z, urgent) { const S = urgent ? this.urgent : this.dirty; const cx = x >> 4, cz = z >> 4, lx = x & 15, lz = z & 15; for (let j = lz === 0 ? -1 : 0; j <= (lz === 15 ? 1 : 0); j++) for (let i = lx === 0 ? -1 : 0; i <= (lx === 15 ? 1 : 0); i++) { const n = this.chunks.get(ck(cx + i, cz + j)); if (n && this.full(n)) S.add(n); } }
  setCells(d, save) { // d: Int32Array [x,y,z,id,...]
    this.touched = new Set(); const big = d.length > 4 * 700; const relit = new Set();
    for (let k = 0; k < d.length; k += 4) {
      const x = d[k], y = d[k + 1], z = d[k + 2], id = d[k + 3]; if (y < 1 || y >= CH) continue; const key = ck(x >> 4, z >> 4), i = ((x & 15) + (z & 15) * 16) * CH + y; if (save) { let e = this.edits.get(key); if (!e) this.edits.set(key, e = new Map()); e.set(i, id); }
      const c = this.chunks.get(key); if (!c) continue; const old = c.blocks[i]; if (old === id) continue; c.blocks[i] = id; if (id && y >= c.maxY) c.maxY = Math.min(CH - 1, y + 1); if (big) relit.add(c); else this.relightCell(x, y, z, old, id); this.touchMesh(x, z, d.length <= 400);
    }
    if (big) this.relightMany(relit); else for (const c of this.touched) if (this.full(c)) this.dirty.add(c);
  }
  relightMany(set) { const all = new Set(); for (const c of set) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = this.chunks.get(ck(c.cx + i, c.cz + j)); if (n) all.add(n); } for (const c of all) c.light.fill(0); for (const c of all) this.light(c); for (const c of all) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = this.chunks.get(ck(c.cx + i, c.cz + j)); if (n && this.full(n)) this.dirty.add(n); } }
  // --- structures -----------------------------------------------------------------------
  addStruct(s, live) {
    if (this.structs.has(s.id)) this.unindex(this.structs.get(s.id)); this.structs.set(s.id, s); const t = template(s.b, s.r); s.w = t.w; s.d = t.d; s.h = t.h;
    for (let cz = s.z >> 4; cz <= (s.z + t.d - 1) >> 4; cz++) for (let cx = s.x >> 4; cx <= (s.x + t.w - 1) >> 4; cx++) { const k = ck(cx, cz); let l = this.sgrid.get(k); if (!l) this.sgrid.set(k, l = []); l.push(s.id); if (live) { const e = this.edits.get(k); if (e) for (const i of [...e.keys()]) { const y = i % CH, q = (i / CH) | 0, x = cx * 16 + (q & 15), z = cz * 16 + (q >> 4); if (x >= s.x && z >= s.z && x < s.x + t.w && z < s.z + t.d && y >= s.y - 1) e.delete(i); } } }
    if (live) { const g = this.hasTree(s.x, s.z, s.x + t.w - 1, s.z + t.d - 1) ? 7 : 0; this.refreshArea(s.x - g, s.z - g, s.x + t.w - 1 + g, s.z + t.d - 1 + g); }
  }
  unindex(s) { for (let cz = s.z >> 4; cz <= (s.z + s.d - 1) >> 4; cz++) for (let cx = s.x >> 4; cx <= (s.x + s.w - 1) >> 4; cx++) { const l = this.sgrid.get(ck(cx, cz)); if (l) { const i = l.indexOf(s.id); if (i >= 0) l.splice(i, 1); } } }
  removeStruct(id, keep) { const s = this.structs.get(id); if (!s) return; this.unindex(s); this.structs.delete(id); if (!keep) this.refreshArea(s.x, s.z, s.x + s.w - 1, s.z + s.d - 1); }
  // regenerate loaded chunks in an area from scratch (terrain + roads + structures + edits)
  refreshArea(x0, z0, x1, z1) {
    const set = new Set(); for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) { const k = ck(cx, cz), o = this.chunks.get(k); if (!o) continue; const c = this.build(cx, cz); o.blocks = c.blocks; o.maxY = c.maxY; o.hs = c.hs; set.add(o); this.post({ t: 'chunk', cx, cz, blocks: c.blocks.slice().buffer, hs: c.hs.slice().buffer, bio: c.bio.slice().buffer, reg: c.rg.slice().buffer, map: this.mapColors(o).buffer, maxY: c.maxY, re: 1 }, 'b'); }
    if (set.size) this.relightMany(set); for (const [k, l] of this.lod) if (l.x < x1 + 1 && l.x + l.s > x0 && l.z < z1 + 1 && l.z + l.s > z0) l.stale = true; this.planLod();
  }
  refreshAll() { for (const [, c] of this.chunks) this.post({ t: 'drop', cx: c.cx, cz: c.cz }); this.chunks.clear(); this.dirty.clear(); this.urgent.clear(); this.gen.treeCache.clear(); for (const l of this.lod.values()) l.stale = true; if (this.view) this.plan(); }
  stamp(c, s) {
    const t = template(s.b, s.r), X0 = c.cx * 16, Z0 = c.cz * 16, bl = c.blocks, w = t.w, h = t.h; const cut = s.p === undefined || s.p >= 1 ? 1e9 : Math.floor(s.p * t.n), era = t.era, rank = cut < 1e9 ? t.rank : null;
    const FND = era < 2 ? B.dirt : era < 4 ? B.cobble : B.concrete;
    for (let z = Math.max(0, s.z - Z0); z < Math.min(16, s.z + t.d - Z0); z++) for (let x = Math.max(0, s.x - X0); x < Math.min(16, s.x + w - X0); x++) {
      const ci = x + z * 16, o = ci * CH, to = ((X0 + x - s.x) + (Z0 + z - s.z) * w) * h; const gt = c.hs[ci], gb = gt > 0 ? bl[o + gt] : B.grass;
      for (let y = 0; y < h; y++) { const Y = s.y + y; if (Y >= CH - 1) break; let id = t.v[to + y]; if (rank && id !== 0xffff && id && rank[to + y] >= cut) id = 0; if (id === 0xffff) id = y === 0 ? (gb && SHAPE[gb] === 1 && gb !== B.water && gb < NBASE && !(gb >= B.oak_log && gb <= B.willow_log) ? gb : B.grass) : 0; else if (!id && y === 0) id = t.v[to] ? B.path : gb && SHAPE[gb] === 1 ? gb : B.grass; bl[o + Y] = id; }
      for (let y = s.y + h; y <= c.maxY; y++) bl[o + y] = 0; for (let y = s.y - 1; y > 2; y--) { const id = bl[o + y]; if (id && SHAPE[id] === 1 && OPAQUE[id] && !(id >= B.oak_log && id <= B.willow_log) && y <= gt) break; bl[o + y] = y < s.y - 3 ? (this.gen.planet ? B.astone : B.stone) : FND; } c.hs[ci] = s.y;
    } if (s.y + h > c.maxY) c.maxY = Math.min(CH - 1, s.y + h);
  }
  progress(id, p) { // builders added more blocks: apply only the difference, tell the page
    const s = this.structs.get(id); if (!s) return; const t = template(s.b, s.r), a = Math.floor((s.p ?? 1) * t.n), b = Math.floor(Math.min(1, p) * t.n + 1e-4); s.p = p; if (b <= a) return; const out = []; for (let k = a; k < b; k++) { const o = t.order[k], y = o % t.h, q = (o / t.h) | 0, x = q % t.w, z = (q / t.w) | 0; out.push(s.x + x, s.y + y, s.z + z, t.v[o]); }
    const d = Int32Array.from(out); this.setCells(d, false); this.post({ t: 'cells', d: d.buffer, sid: id }, 'c'); if (p >= 1) { for (const [, l] of this.lod) if (l.x < s.x + s.w && l.x + l.s > s.x && l.z < s.z + s.d && l.z + l.s > s.z) l.stale = true; this.planLod(); }
  }
  setCity(c) { const n = this.fixCity(c), o = this.cities.get(c.id); this.cities.set(c.id, n); const ch = []; for (const k of n.set) if (!o || !o.set.has(k) || o.era !== n.era) ch.push(k); if (o) for (const k of o.set) if (!n.set.has(k)) ch.push(k); if (!ch.length) return; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const k of ch) { const [i, j] = k.split(',').map(Number); x0 = Math.min(x0, c.x - 25 + i * 50); z0 = Math.min(z0, c.z - 25 + j * 50); x1 = Math.max(x1, c.x - 25 + i * 50 + 56); z1 = Math.max(z1, c.z - 25 + j * 50 + 56); } if (o || ch.length < 60) this.refreshArea(x0 - 7, z0 - 7, x1 + 7, z1 + 7); }
  roads(c) {
    for (const ct of this.cities.values()) {
      const X0 = c.cx * 16, Z0 = c.cz * 16, R = (ct.rad || 6) * 50 + 60; if (X0 + 16 < ct.x - R || X0 > ct.x + R || Z0 + 16 < ct.z - R || Z0 > ct.z + R) continue; const e = ct.era, set = ct.set, bl = c.blocks;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
        const lx = X0 + x - ct.x + 25, lz = Z0 + z - ct.z + 25, I = Math.floor(lx / 50), J = Math.floor(lz / 50), u = lx - I * 50, v = lz - J * 50, au = u < 6, av = v < 6, own = set.has(I + ',' + J); let on = own || (au && set.has((I - 1) + ',' + J)) || (av && set.has(I + ',' + (J - 1))) || (au && av && set.has((I - 1) + ',' + (J - 1))); if (!on) continue;
        const ci = x + z * 16, y = c.hs[ci], o = ci * CH; if (y < SEA || y > CH - 12) continue; let id = -1; const r = rnd2(lx, lz, 5), lane = (u === 16 || u === 17 || u === 27 || u === 28 || u === 38 || u === 39 || v === 16 || v === 17 || v === 27 || v === 28 || v === 38 || v === 39) && !au && !av, side = !au && !av && (u === 6 || v === 6 || u === 49 || v === 49), plaza = I === 0 && J === 0 && !au && !av && !side;
        if (au || av) { const inX = au && !av, k = inX ? u : v; if (e === 0) id = (k > 0 && k < 5 && r < .92) || (au && av) ? B.path : -1; else if (e === 1) id = k > 0 && k < 5 ? (r < .25 ? B.gravel : B.path) : r < .5 ? B.path : -1; else if (e === 2) id = B.pave_stone; else if (e === 3) id = B.pave_cobble; else if (e === 4) id = B.pave_cobble; else if (e === 5) id = (k === 2 && !(au && av)) && (mod(inX ? v : u, 6) < 3) ? (inX ? B.asphalt_line_z : B.asphalt_line) : B.asphalt; else id = k === 0 || k === 5 ? B.hexhull : B.pave_hex; if (e === 4 && (k < 1 || k > 4)) id = B.sidewalk; }
        else if (side) id = e < 2 ? -1 : e === 2 ? B.sandstone : e === 3 ? B.pave_stone : e === 6 ? B.hull : B.sidewalk; else if (plaza) { const d = Math.hypot(u - 25, v - 25); id = e === 0 ? (d < 8 + r * 3 ? B.path : -1) : e === 1 ? (d < 12 + r * 3 ? (r < .3 ? B.gravel : B.path) : -1) : e === 2 ? (((u >> 1) + (v >> 1)) & 1 ? B.sandstone : B.pave_stone) : e === 3 ? (r < .5 ? B.pave_cobble : B.pave_stone) : e === 6 ? B.pave_hex : (((u >> 2) + (v >> 2)) & 1 ? B.sidewalk : B.pave_stone); } else if (lane) id = e === 0 ? (r < .7 ? B.path : -1) : e === 1 ? B.path : e === 2 ? (r < .5 ? B.path : B.pave_stone) : e < 5 ? B.pave_cobble : e === 5 ? B.sidewalk : B.pave_hex;
        if (!own && !au && !av) continue; for (let k = y + 1; k <= c.maxY; k++) { const q = bl[o + k]; if (!q) continue; if (id < 0 && k === y + 1 && SHAPE[q] === 2) continue; bl[o + k] = 0; } if (id >= 0) bl[o + y] = id;
        // lamps
        if (side && e > 0 && ((u === 6 && mod(v, 11) === 5) || (v === 6 && mod(u, 11) === 5) || (u === 49 && mod(v, 11) === 10) || (v === 49 && mod(u, 11) === 10))) { if (e === 1) { bl[o + y + 1] = B.fence; bl[o + y + 2] = B.torch; } else if (e === 2) { bl[o + y + 1] = B.marble_pillar; bl[o + y + 2] = B.marble_pillar; bl[o + y + 3] = B.torch; } else if (e === 3) { bl[o + y + 1] = B.fence; bl[o + y + 2] = B.fence; bl[o + y + 3] = B.fence; bl[o + y + 4] = B.lamp; } else if (e < 6) { for (let k = 1; k < 5; k++) bl[o + y + k] = B.lamppost; bl[o + y + 5] = B.streetlamp; } else { bl[o + y + 1] = B.hull; bl[o + y + 2] = B.neon_cyan; bl[o + y + 3] = B.neon_cyan; bl[o + y + 4] = B.hull; } if (y + 6 > c.maxY) c.maxY = y + 6; }
      }
    }
  }
  bridgeStamp(c) {
    for (const b of this.bridges) { const X0 = c.cx * 16, Z0 = c.cz * 16, dx = b.x1 - b.x0, dz = b.z1 - b.z0, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len; { const mx = X0 + 8 - b.x0, mz = Z0 + 8 - b.z0; if (Math.abs(mx * uz - mz * ux) > 20) continue; } const e = b.era, deck = e < 4 ? B.stonebrick : e < 6 ? B.asphalt : B.hexhull, edge = e < 4 ? B.stonebrick : e === 4 ? B.brick : B.concrete;
      for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const mx = X0 + x - b.x0, mz = Z0 + z - b.z0, t = mx * ux + mz * uz, s = mx * uz - mz * ux; if (t < 0 || t > len * b.p || Math.abs(s) > 4.6) continue; const o = (x + z * 16) * CH, y = SEA + 2 + Math.round(Math.min(9, t / 5, (len - t) / 5)); const a = Math.abs(s); for (let k = y + 1; k < Math.min(CH, y + 14); k++) c.blocks[o + k] = 0; c.blocks[o + y] = a > 3.6 ? edge : a < .6 && e > 3 && mod(t, 6) < 3 ? B.neon_yellow : deck; c.blocks[o + y - 1] = edge; if (a > 3.6) { c.blocks[o + y + 1] = e < 4 ? B.fence_stone : B.fence_iron; if (mod(Math.round(t), 24) === 0) { for (let k = 1; k < 5; k++) c.blocks[o + y + k] = e < 4 ? B.stonebrick : B.lamppost; c.blocks[o + y + 5] = B.lamp; } } if (mod(Math.round(t), 24) < 3 && a < 4.2) for (let k = y - 2; k > 3; k--) { if (OPAQUE[c.blocks[o + k]]) break; c.blocks[o + k] = edge; } if (y + 7 > c.maxY) c.maxY = y + 7; } }
  }
  // --- meshing ------------------------------------------------------------------------
  mesh(c) {
    const nb = this.hood(c.cx, c.cz); let mt = c.maxY; for (let i = 0; i < 9; i++) if (!nb[i]) return;
    const top = Math.min(CH, mt + 3); for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) { const X = x + 15, Z = z + 15, n = nb[(X >> 4) + (Z >> 4) * 3], s = ((X & 15) + (Z & 15) * 16) * CH, o = (x + z * 18) * CH; PB.set(n.blocks.subarray(s, s + top), o); PL.set(n.light.subarray(s, s + top), o); }
    const m = meshPadded(Math.min(CH - 2, mt + 1), c.tg, c.tf, 0xffff, c.cx * 16, c.cz * 16, false);
    this.post({ t: 'mesh', cx: c.cx, cz: c.cz, buf: m.buf.buffer, s: m.s, d: m.d, tr: m.t, light: c.light.slice().buffer, maxY: mt }, 'm');
  }
  // --- far LOD ---------------------------------------------------------------------------
  planLod() {
    if (!this.view || !this.ready) return; const v = this.view, R = v.lod, px = v.cx * 16 + 8, pz = v.cz * 16 + 8, near = 440, q = [], want = new Set();
    if (R > 0) for (const I of this.gen.islands) { if (I.id >= this.gen.unlocked) continue; const E = I.r * 1.34; const add = (s, lvl, test) => { for (let z = Math.floor(Math.max(I.cz - E, pz - R) / s); z <= Math.floor(Math.min(I.cz + E, pz + R) / s); z++) for (let x = Math.floor(Math.max(I.cx - E, px - R) / s); x <= Math.floor(Math.min(I.cx + E, px + R) / s); x++) { const mx = x * s + s / 2, mz = z * s + s / 2, d = Math.hypot(mx - px, mz - pz); if (!test(d, x, z)) continue; if (Math.hypot(mx - I.cx, mz - I.cz) > E + s) continue; const k = lvl + ':' + x + ':' + z; if (want.has(k)) continue; want.add(k); const l = this.lod.get(k); if (!l || l.stale) q.push({ d, k, lvl, x: x * s, z: z * s, s }); } };
      const isNear = (x, z) => Math.hypot(x * 128 + 64 - px, z * 128 + 64 - pz) < near; add(128, 1, (d, x, z) => d < R && !isNear(x, z)); add(64, 0, (d, x, z) => isNear(x >> 1, z >> 1)); }
    for (const k of [...this.lod.keys()]) if (!want.has(k)) { this.lod.delete(k); this.post({ t: 'unlod', k }); } q.sort((a, b) => a.d - b.d); this.lodQ = q;
  }
  buildLod(t) {
    const cs = t.lvl ? 8 : 4, n = t.s / cs, g = this.gen, N2 = n + 2, hs = new Float32Array(N2 * N2), col = new Uint8Array(N2 * N2 * 3), sc = new Uint8Array(N2 * N2 * 3); let any = false;
    for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const x = t.x + (i - 1) * cs + cs / 2, z = t.z + (j - 1) * cs + cs / 2, o = j * N2 + i; let h = g.sample(x, z), c = g.color(x, z); const b = BIOMES[g.bi], ri = g.ri; let s0 = b.top === 'sand' ? [206, 192, 142] : b.rocky || b.cone ? [118, 116, 114] : b.top === 'red_sand' ? [160, 80, 46] : b.top === 'snowgrass' ? [214, 224, 232] : [122, 94, 66]; h = Math.floor(h); if (h >= SEA) any = true;
      if (h >= SEA && b.td > .1 && g.land > .09) { const r = g.regions[ri], sd = Math.hypot(x - r.sx, z - r.sz), q = rnd2(x | 0, z | 0, 3); if (q < b.td * 2.1 && sd > 34) { h += b.k === 'redwood' ? 10 + q * 60 : 4 + q * 9; const f = b.k === 'autumn' ? [206, 96, 36] : b.k === 'cherry' ? [236, 160, 194] : [g.fr * .5, g.fg * .5, g.fb * .5]; const k = .75 + rnd2(x | 0, z | 0, 8) * .4; c = f.map(v => v * k); s0 = f.map(v => v * k * .85); } }
      hs[o] = h; for (let k = 0; k < 3; k++) { col[o * 3 + k] = clamp(c[k], 0, 255); sc[o * 3 + k] = s0[k]; } }
    for (const s of this.structsIn(t.x - cs, t.z - cs, t.x + t.s + cs, t.z + t.s + cs)) { const T = template(s.b, s.r); if ((s.p ?? 1) < .5) continue; for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) { const x0 = t.x + (i - 1) * cs - s.x, z0 = t.z + (j - 1) * cs - s.z; if (x0 + cs <= 0 || z0 + cs <= 0 || x0 >= T.w || z0 >= T.d) continue; let mh = 0, top = 0; for (let b = Math.max(0, z0); b < Math.min(T.d, z0 + cs); b++) for (let a = Math.max(0, x0); a < Math.min(T.w, x0 + cs); a++) { const y = T.top[a + b * T.w]; if (y > mh) { mh = y; top = a + b * T.w; } } if (mh < 2) continue; const o = j * N2 + i; hs[o] = s.y + mh; any = true; const ct = this.blockColor(T.v[top * T.h + mh]), cw = this.blockColor(T.wall); for (let k = 0; k < 3; k++) { col[o * 3 + k] = ct[k]; sc[o * 3 + k] = cw[k]; } } }
    this.lod.set(t.k, { x: t.x, z: t.z, s: t.s, stale: false }); if (!any) { this.post({ t: 'lod', k: t.k, n: 0 }); return; }
    const out = []; const V = (x, y, z, r, gg, b, k) => { out.push((x | (z << 16)) >>> 0, y, ((Math.min(255, r * k)) | (Math.min(255, gg * k) << 8) | (Math.min(255, b * k) << 16)) >>> 0); };
    for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const o = j * N2 + i, h = hs[o]; if (h < SEA) continue; const y = h + 1, x0 = (i - 1) * cs, z0 = (j - 1) * cs, x1 = x0 + cs, z1 = z0 + cs, r = col[o * 3], gg = col[o * 3 + 1], b = col[o * 3 + 2]; V(x0, y, z0, r, gg, b, 1); V(x0, y, z1, r, gg, b, 1); V(x1, y, z1, r, gg, b, 1); V(x1, y, z0, r, gg, b, 1);
      const side = (q, xa, za, xb, zb, k) => { const h2 = Math.max(hs[q], SEA - 2) + 1; if (h2 >= y) return; const dp = y - h2; const sr = dp > 3 ? sc[o * 3] : (sc[o * 3] + r) / 2, sg = dp > 3 ? sc[o * 3 + 1] : (sc[o * 3 + 1] + gg) / 2, sb = dp > 3 ? sc[o * 3 + 2] : (sc[o * 3 + 2] + b) / 2; V(xa, y, za, sr, sg, sb, k); V(xa, h2, za, sr, sg, sb, k); V(xb, h2, zb, sr, sg, sb, k); V(xb, y, zb, sr, sg, sb, k); }; side(o - N2, x1, z0, x0, z0, .8); side(o + N2, x0, z1, x1, z1, .8); side(o - 1, x0, z0, x0, z1, .66); side(o + 1, x1, z1, x1, z0, .66); }
    const a = Uint32Array.from(out); this.post({ t: 'lod', k: t.k, x: t.x, z: t.z, s: t.s, n: a.length / 12, buf: a.buffer }, 'l');
  }
  blockColor(id) { const l = LAYERS[id * 6 + 4] * 3, c = this.colors, t = TINT[id]; return t ? [c[l] * .45, c[l + 1] * .75, c[l + 2] * .3] : [c[l], c[l + 1], c[l + 2]]; }
  structsIn(x0, z0, x1, z1) { const ids = new Set(); for (let cz = z0 >> 4; cz <= (z1 - 1) >> 4; cz++) for (let cx = x0 >> 4; cx <= (x1 - 1) >> 4; cx++) { const l = this.sgrid.get(ck(cx, cz)); if (l) for (const i of l) ids.add(i); } return [...ids].map(i => this.structs.get(i)); }
  // coarse overview picture for the world map
  mapTile(m) { const { x0, z0, w, h, st } = m, out = new Uint8Array(w * h * 3), reg = new Int8Array(w * h), g = this.gen; for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) { const x = x0 + i * st, z = z0 + j * st, hh = g.sample(x, z), o = j * w + i; reg[o] = g.land > 0 ? g.ri : -1; let c = g.color(x, z); if (hh < SEA) { const k = clamp((hh - 26) / 22, 0, 1); c = [28 + k * 30, 48 + k * 60, 140 + k * 60]; } else { const k = clamp(1 + (hh - g.sample(x - st, z - st)) * .035, .7, 1.3); c = [c[0] * k, c[1] * k, c[2] * k]; } out[o * 3] = clamp(c[0], 0, 255); out[o * 3 + 1] = clamp(c[1], 0, 255); out[o * 3 + 2] = clamp(c[2], 0, 255); } } this.post({ t: 'map', x0, z0, w, h, st, buf: out.buffer, reg: reg.buffer, tag: m.tag }, 'p'); }
}
const N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]], D6 = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
export const TRANSFER = { b: m => [m.blocks, m.hs, m.bio, m.reg, m.map], m: m => [m.buf, m.light], l: m => [m.buf], c: m => [m.d], p: m => [m.buf, m.reg] };
