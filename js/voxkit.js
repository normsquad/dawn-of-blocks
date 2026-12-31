// voxkit.js — the little construction kit every building generator uses (boxes, roofs, windows, furniture, trees). No DOM.
// Local space: x 0..w-1 west->east, z 0..d-1 north->south, front door faces south (+z). y=0 is the floor layer that replaces the ground.
import { B, bblock, SOLID, OPAQUE, SHAPE, DYE_NAMES } from './blocks.js';
import { RNG, hashStr } from './util.js';
export const NAT = 0xffff, HMAX = 98;                      // NAT = leave the natural ground alone (only valid at y=0)
export const bid = n => { if (typeof n !== 'string') return n; const id = B[n]; if (id === undefined) throw new Error('unknown block ' + n); return id; };

// default helper materials per era (walls, roofs and crests are unique per building)
const PAL = [
  { base: 'path', floor: 'path', trim: 'oak_log', post: 'oak_log', wall2: 'mudwall', win: 'win_hole', fence: 'fence', light: 'torch', up: 'oak_planks', stone: 'cobble', wood: 'jungle_planks' },
  { base: 'cobble', floor: 'oak_planks', trim: 'oak_log', post: 'oak_log', wall2: 'cobble', win: 'win_hole', fence: 'fence', light: 'torch', up: 'oak_planks', stone: 'cobble', wood: 'oak_planks' },
  { base: 'sandstone', floor: 'tile_warm', trim: 'sandstone_carved', post: 'marble_pillar', wall2: 'sandstone', win: 'win_arch', fence: 'fence_stone', light: 'torch', up: 'palm_planks', stone: 'sandstone', wood: 'palm_planks' },
  { base: 'cobble', floor: 'oak_planks', trim: 'pine_log', post: 'pine_log', wall2: 'timber_a', win: 'win_lead', fence: 'fence', light: 'lantern', up: 'oak_planks', stone: 'stonebrick', wood: 'pine_planks' },
  { base: 'stonebrick', floor: 'oak_planks', trim: 'smoothstone', post: 'smoothstone', wall2: 'brick', win: 'win_sash', fence: 'fence_iron', light: 'lantern', up: 'maple_planks', stone: 'smoothstone', wood: 'maple_planks' },
  { base: 'concrete', floor: 'tile_white', trim: 'concrete', post: 'concrete', wall2: 'conc_white', win: 'win_office', fence: 'fence_iron', light: 'ledpanel', up: 'smoothstone', stone: 'concrete', wood: 'birch_planks' },
  { base: 'hull', floor: 'hexhull', trim: 'hull', post: 'hull', wall2: 'hexhull', win: 'win_space', fence: 'fence_iron', light: 'ledpanel', up: 'hexhull', stone: 'hull', wood: 'hull' },
];

export class G {
  constructor(def, i) {
    this.def = def; this.i = i; this.w = def.w; this.d = def.d; this.era = def.era; this.v = new Uint16Array(def.w * def.d * HMAX); this.r = new RNG(hashStr(def.name) ^ 0x51ed270b);
    for (let c = 0; c < def.w * def.d; c++) this.v[c * HMAX] = NAT;
    const pal = { ...PAL[def.era], ...(def.o.p || {}) }, P = this.P = {}; for (const k in pal) P[k] = bid(pal[k]);
    P.wall = bblock(i, 0); P.roof = bblock(i, 1); P.slab = bblock(i, 2); P.st = [3, 4, 5, 6].map(k => bblock(i, k)); P.crest = bblock(i, 7);
    this.doorAt = null; this.smoke = []; this.cx = (def.w - 1) / 2; this.cz = (def.d - 1) / 2;
  }
  ok(x, y, z) { return x >= 0 && z >= 0 && y >= 0 && x < this.w && z < this.d && y < HMAX; }
  at(x, y, z) { return (x + z * this.w) * HMAX + y; }
  get(x, y, z) { return this.ok(x, y, z) ? this.v[this.at(x, y, z)] : 0; }
  set(x, y, z, id) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.ok(x, y, z)) this.v[this.at(x, y, z)] = typeof id === 'string' ? bid(id) : id; return this; }
  put(x, y, z, id) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.ok(x, y, z) && !this.v[this.at(x, y, z)]) this.v[this.at(x, y, z)] = bid(id); return this; } // only into air
  box(x0, y0, z0, x1, y1, z1, id) {
    const f = typeof id === 'function'; if (!f) id = bid(id); x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.round(y0); y1 = Math.round(y1); z0 = Math.round(z0); z1 = Math.round(z1);
    for (let z = Math.max(0, z0); z <= z1 && z < this.d; z++) for (let x = Math.max(0, x0); x <= x1 && x < this.w; x++) for (let y = Math.max(0, y0); y <= y1 && y < HMAX; y++) { const q = f ? id(x, y, z) : id; if (q !== undefined && q !== null) this.v[(x + z * this.w) * HMAX + y] = f ? bid(q) : q; } return this;
  }
  clear(x0, y0, z0, x1, y1, z1) { return this.box(x0, y0, z0, x1, y1, z1, 0); }
  walls(x0, y0, z0, x1, y1, z1, id) { const f = typeof id === 'function'; if (!f) id = bid(id); return this.box(x0, y0, z0, x1, y1, z1, (x, y, z) => x === Math.round(x0) || x === Math.round(x1) || z === Math.round(z0) || z === Math.round(z1) ? (f ? id(x, y, z) : id) : undefined); }
  room(x0, y0, z0, x1, y1, z1, id) { this.box(x0, y0, z0, x1, y1, z1, 0); return this.walls(x0, y0, z0, x1, y1, z1, id); }  // emptied inside
  col(x, z, y0, y1, id) { return this.box(x, y0, z, x, y1, z, id); }
  corners(x0, z0, x1, z1, y0, y1, id) { for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) this.col(x, z, y0, y1, id); return this; }
  line(x0, y0, z0, x1, y1, z1, id) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1); for (let k = 0; k <= n; k++) this.set(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, z0 + (z1 - z0) * k / n, id); return this; }
  // --- round shapes -------------------------------------------------------------
  disc(cx, cz, r, y, id, r0 = -1) { const f = typeof id === 'function'; for (let z = Math.floor(cz - r); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r); x <= cx + r + 1; x++) { const q = Math.hypot(x - cx, z - cz); if (q <= r + .35 && q > r0 + .35) this.set(x, y, z, f ? id(x, y, z, q) : id); } return this; }
  cyl(cx, cz, r, y0, y1, id, r0 = -1) { for (let y = y0; y <= y1; y++) this.disc(cx, cz, r, y, id, r0); return this; }
  tube(cx, cz, r, y0, y1, id) { this.cyl(cx, cz, r - 1, y0, y1, 0); return this.cyl(cx, cz, r, y0, y1, id, r - 1); }
  dome(cx, cz, r, y, id, o = {}) { const hy = o.h || r, t = o.t || 1; const f = typeof id === 'function'; for (let k = 0; k <= hy; k++) for (let z = Math.floor(cz - r); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r); x <= cx + r + 1; x++) { const q = Math.hypot(x - cx, z - cz, k * r / hy); if (q > r + .35) continue; if (q > r + .35 - t || o.solid) this.set(x, y + k, z, f ? id(x, y + k, z) : id); else this.set(x, y + k, z, 0); } return this; }
  ball(cx, cy, cz, r, id) { for (let y = Math.floor(cy - r); y <= cy + r + 1; y++) for (let z = Math.floor(cz - r); z <= cz + r + 1; z++) for (let x = Math.floor(cx - r); x <= cx + r + 1; x++) if (Math.hypot(x - cx, y - cy, z - cz) <= r + .3) this.set(x, y, z, id); return this; }
  // --- roofs. st index: 0 high side N, 1 E, 2 S, 3 W --------------------------------
  topY(x, z) { if (!this.ok(x, 0, z)) return -1; const o = (x + z * this.w) * HMAX; let y = HMAX - 1; while (y >= 0 && !this.v[o + y]) y--; return y; }
  gable(x0, z0, x1, z1, y, ax = 'x', o = {}) { // ridge runs along ax; bounds include the overhang. wall = block for the triangular ends, gi = how far the end walls sit in, gam = steep rows before it flattens, over = merge onto an existing roof
    const { P } = this, R = o.roof ?? P.roof, S = o.st ?? P.st, SL = o.slab ?? P.slab, wall = o.wall ?? P.wall, gi = o.gi ?? 1; let k = 0, yy = y;
    const lo = ax === 'x' ? z0 : x0, hi = ax === 'x' ? z1 : x1, a0 = ax === 'x' ? x0 : z0, a1 = ax === 'x' ? x1 : z1; const put = (a, b, q, id) => { const X = ax === 'x' ? a : b, Z = ax === 'x' ? b : a; if (o.over && (id === 0 || q <= this.topY(X, Z))) return; this.set(X, q, Z, id); };
    for (; lo + k <= hi - k; k++) { const l = lo + k, h = hi - k, st = o.gam ? (k < o.gam ? 2 : 1) : o.steep ? 2 : 1; for (let a = a0; a <= a1; a++) { const end = (a === a0 + gi && !o.over) || a === a1 - gi;
      if (l === h) { if (st === 2) { put(a, l, yy, R); put(a, l, yy + 1, SL); } else put(a, l, yy, end ? R : o.ridge ?? SL); }
      else { if (!end || o.over) for (let b = l + 1; b < h; b++) for (let e = 0; e < st; e++) put(a, b, yy + e, 0); if (st === 2) { put(a, l, yy, R); put(a, h, yy, R); } put(a, l, yy + st - 1, S[ax === 'x' ? 2 : 1]); put(a, h, yy + st - 1, S[ax === 'x' ? 0 : 3]); if (end) for (let b = l + 1; b < h; b++) for (let e = 0; e < st; e++) put(a, b, yy + e, wall); } } yy += st; }
    this.ry = yy - 1; return this;
  }
  hip(x0, z0, x1, z1, y, o = {}) {
    const { P } = this, R = o.roof ?? P.roof, S = o.st ?? P.st, SL = o.slab ?? P.slab, st = o.steep ? 2 : 1, max = o.max ?? 99; let k = 0;
    for (; k < max; k++) { const a = x0 + k, b = x1 - k, c = z0 + k, e = z1 - k, yy = y + k * st; if (a > b || c > e) break; if (a === b || c === e) { this.box(a, yy, c, b, yy, e, st === 2 ? R : SL); if (st === 2) this.box(a, yy + 1, c, b, yy + 1, e, SL); k++; break; }
      this.box(a, yy, c, b, yy + st - 1, e, 0); if (st === 2) this.walls(a, yy, c, b, yy, e, R); const t = yy + st - 1; for (let x = a; x <= b; x++) { this.set(x, t, c, S[2]); this.set(x, t, e, S[0]); } for (let z = c + 1; z < e; z++) { this.set(a, t, z, S[1]); this.set(b, t, z, S[3]); } for (const [x, z] of [[a, c], [b, c], [a, e], [b, e]]) this.set(x, t, z, st === 2 ? R : SL); }
    this.ry = y + (k - 1) * st; this.rk = k; return this;
  }
  cone(cx, cz, r, y, h, o = {}) { const R = o.roof ?? this.P.roof; for (let k = 0; k < h; k++) { const q = r * (1 - k / h); this.disc(cx, cz, q, y + k, 0); this.disc(cx, cz, q, y + k, R, q - 1.6); if (k === h - 1) this.disc(cx, cz, Math.max(0, q), y + k, R); } if (o.tip) this.col(Math.round(cx), Math.round(cz), y + h, y + h + (o.tipH || 0), o.tip); this.ry = y + h; return this; }
  flat(x0, z0, x1, z1, y, o = {}) { this.box(x0, y, z0, x1, y, z1, o.roof ?? this.P.roof); if (o.par) this.walls(x0, y + 1, z0, x1, y + o.par, z1, o.pid ?? this.P.trim); if (o.cren) for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if ((x === x0 || x === x1 || z === z0 || z === z1) && ((x + z) & 1) === 0) this.set(x, y + (o.par || 0) + 1, z, o.pid ?? this.P.trim); this.ry = y; return this; }
  shed(x0, z0, x1, z1, y, dir = 'N') { // single slope rising toward dir
    const S = this.P.st, i = { N: 0, E: 1, S: 2, W: 3 }[dir], n = dir === 'N' || dir === 'S' ? z1 - z0 : x1 - x0; for (let k = 0; k <= n; k++) { const a = dir === 'N' ? z1 - k : dir === 'S' ? z0 + k : dir === 'E' ? x0 + k : x1 - k; if (dir === 'N' || dir === 'S') this.box(x0, y + k, a, x1, y + k, a, S[i]); else this.box(a, y + k, z0, a, y + k, z1, S[i]); } this.ry = y + n; return this; }
  barrelRoof(x0, z0, x1, z1, y, ax = 'z', o = {}) { // half-cylinder
    const R = o.roof ?? this.P.roof, W = o.wall ?? this.P.wall, lo = ax === 'z' ? x0 : z0, hi = ax === 'z' ? x1 : z1, c = (lo + hi) / 2, r = (hi - lo) / 2, a0 = ax === 'z' ? z0 : x0, a1 = ax === 'z' ? z1 : x1, hh = o.h || r; const put = (a, b, yy, id) => ax === 'z' ? this.set(b, yy, a, id) : this.set(a, yy, b, id);
    for (let b = lo; b <= hi; b++) for (let k = 0; k <= hh; k++) { const q = Math.hypot(b - c, k * r / hh); if (q > r + .4) continue; const shell = q > r - .75; for (let a = a0; a <= a1; a++) put(a, b, y + k, shell ? R : (a === a0 || a === a1) && !o.open ? W : 0); } this.ry = y + Math.ceil(hh); return this; }
  // --- openings -------------------------------------------------------------------
  door(x, z, h = 2, wide = 1, y = 1) { x = Math.round(x); z = Math.round(z); this.box(x, y, z, x + wide - 1, y + h - 1, z, 0); if (!this.doorAt) this.doorAt = [x + ((wide - 1) >> 1), y, z]; return this; }
  // windows along the four sides of a rectangular body
  wins(x0, z0, x1, z1, y, o = {}) {
    const id = bid(o.id ?? this.P.win), sp = o.sp ?? 2, h = o.h ?? 1, off = o.off ?? 0, sides = o.sides || 'NSEW', nx = x1 - x0, nz = z1 - z0; const okc = (q, n) => { const m = Math.min(q, n - q); return m >= 1 && (sp === 1 || m % sp === off); };
    for (let k = 1; k < nx; k++) if (okc(k, nx)) for (let e = 0; e < h; e++) { if (sides.includes('N')) this.set(x0 + k, y + e, z0, id); if (sides.includes('S')) this.set(x0 + k, y + e, z1, id); }
    for (let k = 1; k < nz; k++) if (okc(k, nz)) for (let e = 0; e < h; e++) { if (sides.includes('W')) this.set(x0, y + e, z0 + k, id); if (sides.includes('E')) this.set(x1, y + e, z0 + k, id); } return this;
  }
  // an arch-shaped hole in the wall x0..x1 at z (thickness t), from y0, total height h
  archZ(x0, x1, z0, z1, y0, h) { const c = (x0 + x1) / 2, r = (x1 - x0) / 2; for (let x = x0; x <= x1; x++) for (let y = y0; y < y0 + h; y++) { const top = y0 + h - 1 - r; if (y > top && Math.hypot(x - c, y - top) > r + .35) continue; this.box(x, y, z0, x, y, z1, 0); } return this; }
  archX(z0, z1, x0, x1, y0, h) { const c = (z0 + z1) / 2, r = (z1 - z0) / 2; for (let z = z0; z <= z1; z++) for (let y = y0; y < y0 + h; y++) { const top = y0 + h - 1 - r; if (y > top && Math.hypot(z - c, y - top) > r + .35) continue; this.box(x0, y, z, x1, y, z, 0); } return this; }
  ladder(x, z, y0, y1) { for (let y = y0; y <= y1; y++) this.set(x, y, z, B.ladder_S); return this; } // stands against the block to the north
  chimney(x, z, y0, y1, id) { this.col(x, z, y0, y1, id ?? (this.era < 3 ? B.cobble : this.era === 3 ? B.stonebrick : B.brick)); this.smoke.push([Math.round(x), y1 + 1, Math.round(z)]); return this; }
  // --- plants & decoration -----------------------------------------------------------
  tree(x, z, kind = 'oak', h = 5, y = 1) { const L = bid(kind + '_log'), F = bid(kind + '_leaves'); if (kind === 'pine') { for (let k = 0; k < h + 1; k++) { const q = Math.max(0, (h + 1 - k) * .42 * (k & 1 ? 1 : .62)); if (k > 1) this.disc(x, z, q, y + k, F); } this.set(x, y + h + 1, z, F); } else if (kind === 'palm') { for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { this.put(x + a, y + h, z + b, F); this.put(x + 2 * a, y + h, z + 2 * b, F); this.put(x + a, y + h - 1, z + b, 0); } this.set(x, y + h, z, F); } else { this.ball(x, y + h - 1, z, h > 5 ? 2 : 1.45, F); if (h > 6) this.disc(x, z, 2.4, y + h - 2, F); } this.col(x, z, y, y + h - 1, L); return this; }
  bush(x, y, z, kind = 'oak') { return this.put(x, y, z, kind + '_leaves'); }
  flowers(x0, z0, x1, z1, p = .4, list = ['poppy', 'dandelion', 'cornflower', 'daisy', 'tulip', 'allium', 'marigold']) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (this.get(x, 1, z) === 0 && this.get(x, 0, z) === NAT && this.r.chance(p)) this.set(x, 1, z, this.r.pick(list)); return this; }
  fence(x0, z0, x1, z1, id, gate, y = 1) { this.walls(x0, y, z0, x1, y, z1, id ?? this.P.fence); if (gate !== undefined) { this.set(gate, y, z1, 0); if (gate + 1 < x1) this.set(gate + 1, y, z1, 0); if (!this.doorAt) this.doorAt = [gate, 1, z1]; } return this; }
  pool(x0, z0, x1, z1, rim) { if (rim !== undefined) this.walls(x0 - 1, 0, z0 - 1, x1 + 1, 0, z1 + 1, rim); return this.box(x0, 0, z0, x1, 0, z1, B.water); }
  lamp(x, z, h = 4) { const e = this.era; if (e < 2) { this.set(x, 1, z, B.fence); this.set(x, 2, z, B.torch); } else if (e < 4) { this.col(x, z, 1, h - 1, B.fence); this.set(x, h, z, B.lamp); } else if (e < 6) { this.col(x, z, 1, h, B.lamppost); this.set(x, h + 1, z, B.streetlamp); } else { this.set(x, 1, z, B.hull); this.col(x, z, 2, h - 1, B.neon_cyan); } return this; }
  // a blocky statue. s = size of a "pixel" in blocks; pose: 0 standing, 1 arm raised, 2 both arms out
  figure(cx, y, cz, s, id, o = {}) { const b = (x0, y0, z0, x1, y1, z1, c = id) => this.box(cx + x0 * s, y + y0 * s, cz + z0 * s, cx + (x1 + 1) * s - 1, y + (y1 + 1) * s - 1, cz + (z1 + 1) * s - 1, c), t = s > 1 ? 0 : 0;
    b(-1, 0, t, -1, 2, t); b(1, 0, t, 1, 2, t); b(-1, 3, t, 1, 5, t, o.shirt ?? id); b(0, 6, t, 0, 7, t, o.head ?? id); if (s === 1) { if (o.big) b(-1, 6, 0, 1, 8, 0, o.head ?? id); } if (o.pose === 1) { b(-2, 3, t, -2, 5, t); b(2, 5, t, 2, 8, t); b(2, 9, t, 2, 9, t, o.item ?? B.lamp); } else if (o.pose === 2) { b(-4, 5, t, -2, 5, t); b(2, 5, t, 4, 5, t); } else { b(-2, 3, t, -2, 5, t); b(2, 3, t, 2, 5, t); } if (o.crown) b(0, 8, t, 0, 8, t, o.crown); return this; }
  // --- furniture ----------------------------------------------------------------------
  // fills the room x0..x1,z0..z1 (inner cells) standing on level y with things that fit the job of the building
  furnish(x0, z0, x1, z1, y, cat, o = {}) {
    const r = this.r, e = this.era, dens = o.dens ?? .55, list = FURN[cat] || FURN.home, items = list.filter(f => e >= (f[1] ?? 0) && e <= (f[2] ?? 9)); if (x1 < x0 || z1 < z0 || !items.length) return this;
    const dr = this.doorAt, free = (x, z) => this.get(x, y, z) === 0 && this.get(x, y + 1, z) === 0 && this.get(x, y - 1, z) !== 0 && !(dr && Math.abs(x - dr[0]) <= 1 && Math.abs(z - dr[2]) <= 2) && !(o.keep && o.keep(x, z)); const nearLadder = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([a, b]) => { const q = this.get(x + a, y, z + b); return q >= B.ladder_N && q <= B.ladder_W; });
    const cells = []; for (let x = x0; x <= x1; x++) { cells.push([x, z0, 'S', 0, 1]); if (z1 > z0) cells.push([x, z1, 'N', 0, -1]); } for (let z = z0 + 1; z < z1; z++) { cells.push([x0, z, 'E', 1, 0]); if (x1 > x0) cells.push([x1, z, 'W', -1, 0]); } r.shuffle(cells);
    let must = items.filter(f => f[3]).map(f => f[0]); let n = 0; const max = Math.ceil(cells.length * dens);
    for (const [x, z, dir, dx, dz] of cells) { if (n >= max) break; if (!free(x, z) || nearLadder(x, z)) continue; let f = must.length ? must.shift() : r.pick(items)[0]; if (f === 'bed') { if (!free(x + dx, z + dz) || Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) < 2) { must.length || must.push('bed'); f = r.pick(items)[0]; if (f === 'bed') continue; } else { this.set(x, y, z, B.bed_head); this.set(x + dx, y, z + dz, B.bed_foot); n += 1; continue; } } if (f === 'desk') { this.set(x, y, z, B.labbench); this.set(x, y + 1, z, e < 5 ? B.flasks : B.computer); n++; continue; } if (f === 'racks') { this.set(x, y, z, B.server); this.put(x, y + 1, z, B.server); n++; continue; } if (f === 'shelf2') { this.set(x, y, z, B.bookshelf); this.put(x, y + 1, z, B.bookshelf); n++; continue; } if (f === 'tabletorch') { this.set(x, y, z, B.table); this.set(x, y + 1, z, B.torch); n++; continue; } if (f === 'crates2') { this.set(x, y, z, B.crate); if (r.chance(.5)) this.set(x, y + 1, z, r.pick([B.crate, B.barrel])); n++; continue; }
      const id = B[f + '_N'] !== undefined && f !== 'pane' ? B[f + '_' + dir] : bid(f); this.set(x, y, z, id); n++; }
    // middle of the room: rug, table, chairs
    const mx = (x0 + x1) >> 1, mz = (z0 + z1) >> 1; if (x1 - x0 >= 4 && z1 - z0 >= 4 && !o.plain) { const c = r.pick(DYE_NAMES.slice(4)); if (e > 0 && (cat === 'home' || cat === 'civic' || cat === 'trade')) for (let z = mz - 1; z <= mz + 1; z++) for (let x = mx - 1; x <= mx + 1; x++) if (this.get(x, y, z) === 0) this.set(x, y, z, e === 1 ? B.mat : B['carpet_' + c]); const T = { home: 'table', civic: 'table', trade: 'table', food: e < 2 ? 'cauldron' : 'table', sci: 'labbench', work: e < 4 ? 'anvil' : 'machine', mil: 'table', cult: 'statue_stone' }[cat] || 'table'; if (free(mx, mz) || this.get(mx, y, mz) !== 0) { this.set(mx, y, mz, T); if (T === 'table') { this.set(mx - 1, y, mz, B.chair_E); this.set(mx + 1, y, mz, B.chair_W); } if (T === 'labbench') this.set(mx, y + 1, mz, B.flasks); } }
    if (!o.dark) { let cy = y + 1; while (cy < y + 7 && !this.get(mx, cy, mz)) cy++; if (cy < y + 7 && cy > y + 1) this.set(mx, cy - 1, mz, e >= 5 ? B.lamp : e >= 2 ? B.lantern : B.lantern); else this.put(x0, y, z0, B.torch); }
    return this;
  }
  ladderHole(x, z, y) { this.set(x, y, z, B.ladder_S); return this; }
}
// what stands along the walls: [block, first era, last era, must-have]
const FURN = {
  home: [['furbed', 0, 1, 1], ['furbed', 0, 1], ['bed', 2, 9, 1], ['bed', 2, 9], ['pot', 0, 3], ['chest', 1, 9], ['furnace', 1, 4], ['hay', 0, 1], ['stool', 0, 2], ['drawers', 3, 6], ['bookshelf', 3, 6], ['table', 1, 5], ['tv', 5, 5, 1], ['barrel', 2, 4], ['cryo', 6, 6], ['console', 6, 6], ['skullpost', 0, 0]],
  food: [['furnace', 1, 5, 1], ['cauldron', 1, 6, 1], ['pot', 0, 3], ['barrel', 1, 5], ['hay', 0, 3], ['crates2', 1, 6], ['table', 1, 5], ['chest', 1, 5], ['hydro', 6, 6, 1], ['machine', 4, 6], ['melon', 0, 4], ['pumpkin', 0, 4]],
  work: [['workbench', 0, 5, 1], ['forge', 2, 4, 1], ['anvil', 2, 5], ['crates2', 1, 6], ['barrel', 1, 5], ['chest', 1, 6], ['furnace', 1, 4], ['machine', 4, 6, 1], ['machine', 4, 6], ['vent', 5, 6], ['console', 5, 6], ['pot', 0, 2], ['pipe', 4, 6]],
  sci: [['desk', 1, 9, 1], ['desk', 1, 9], ['shelf2', 2, 6], ['tabletorch', 0, 3], ['skullpost', 0, 1], ['pot', 0, 2], ['racks', 5, 6, 1], ['racks', 5, 6], ['console', 5, 6], ['screen', 5, 6], ['cauldron', 0, 3], ['chest', 2, 4]],
  mil: [['chest', 1, 6, 1], ['crates2', 1, 6], ['bed', 2, 9], ['furbed', 0, 1], ['anvil', 2, 4], ['iron_block', 4, 5], ['barrel', 1, 5], ['console', 5, 6], ['spikes', 0, 1], ['screen', 5, 6]],
  cult: [['torch', 0, 3, 1], ['skullpost', 0, 1], ['statue_stone', 1, 5], ['pot', 0, 3], ['shelf2', 3, 6], ['lamp', 4, 6], ['marble_pillar', 2, 5]],
  trade: [['drawers', 2, 6, 1], ['crates2', 0, 6, 1], ['barrel', 1, 5], ['chest', 1, 6], ['pot', 0, 3], ['shelf2', 3, 6], ['hay', 0, 3], ['screen', 5, 6]],
  civic: [['shelf2', 2, 6, 1], ['drawers', 2, 6], ['chest', 1, 6], ['chair', 1, 6], ['bed', 3, 6], ['tabletorch', 0, 3], ['pot', 0, 2], ['computer', 5, 6], ['screen', 5, 6]],
};
export const solidAt = id => id && id !== NAT ? SOLID[id] : id === NAT ? 1 : 0;
export { OPAQUE, SHAPE };
