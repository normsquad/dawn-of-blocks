// worldgen.js — islands, regions (biome + territory), terrain columns, trees, caves, ores. Shared with the worker.
import { Noise, RNG, hash2, rnd2, rnd3, smooth, clamp, lerp, mixc, pack565, mod } from './util.js';
import { B, CW, CH, SEA, OPAQUE, SHAPE, SH, WOODS } from './blocks.js';

const T = c => { const l = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map(v => Math.min(255, (v * .8 + l * .2) * .95 / .74)); }; // grass texture is ~74% grey, so convert "final colour" to tint
// base/low/mid/hi/ridge = terrain shape, cliff = 3D overhangs, trees [[type,weight]], td = tree density, plants [[block,prob]]
export const BIOMES = [
  { k: 'ocean', n: 'Ocean', g: [90, 150, 70], f: [80, 140, 60], map: [38, 60, 170] },
  { k: 'jungle', n: 'Jungle', base: 6, low: 7, mid: 4, hi: 1.4, ridge: 4, cliff: 7, g: [66, 160, 44], f: [60, 158, 40], map: [44, 128, 34], td: .34, trees: [['jungle', 6], ['jungle_big', 2.2], ['palm', 1], ['banana', .6], ['fruit', .5]], plants: [['tallgrass', .1], ['fern', .11], ['bigleaf', .05], ['berrybush', .012], ['orchid', .01], ['banana_plant', .008], ['sticks', .012], ['pebbles', .006], ['melon', .0012], ['herb', .003]] },
  { k: 'forest', n: 'Forest', base: 6, low: 7, mid: 3, hi: 1, ridge: 3, g: [96, 160, 58], f: [84, 158, 52], map: [70, 134, 44], td: .24, trees: [['oak', 6], ['birch', 2], ['bigoak', 1], ['fruit', .5]], plants: [['tallgrass', .08], ['fern', .02], ['poppy', .006], ['daisy', .006], ['berrybush', .008], ['shroom_brown', .004], ['shroom_red', .003], ['sticks', .012], ['pebbles', .006], ['herb', .002]] },
  { k: 'plains', n: 'Plains', base: 5, low: 4, mid: 1.4, hi: .5, ridge: 0, g: [122, 174, 68], f: [110, 166, 60], map: [116, 164, 66], td: .012, trees: [['oak', 4], ['bigoak', 1]], plants: [['tallgrass', .2], ['poppy', .008], ['dandelion', .01], ['daisy', .008], ['cornflower', .006], ['pebbles', .004], ['wheat_crop', .003], ['cotton', .002]] },
  { k: 'savanna', n: 'Savanna', base: 6, low: 4, mid: 2, hi: .7, ridge: 0, g: [176, 164, 70], f: [146, 150, 60], map: [170, 156, 72], td: .03, trees: [['acacia', 6], ['dead', .6]], plants: [['tallgrass', .22], ['deadbush', .01], ['pebbles', .008], ['bones', .0025], ['flints', .003]] },
  { k: 'desert', n: 'Desert', base: 6, low: 4, mid: 2, hi: .6, ridge: 2, dune: 7, top: 'sand', under: 'sandstone', g: [190, 176, 90], f: [120, 150, 60], map: [218, 206, 150], td: .02, trees: [['cactus', 6], ['dead', 1]], plants: [['deadbush', .014], ['pebbles', .005], ['bones', .003], ['flints', .004]] },
  { k: 'mesa', n: 'Badlands', base: 9, low: 6, mid: 3, hi: .8, ridge: 6, terrace: 1, top: 'red_sand', under: 'mesa', g: [160, 140, 70], f: [130, 130, 60], map: [178, 92, 48], td: .012, trees: [['cactus', 3], ['dead', 2]], plants: [['deadbush', .014], ['pebbles', .008], ['flints', .004]] },
  { k: 'swamp', n: 'Swamp', base: 1.2, low: 1.6, mid: 1.3, hi: .8, ridge: 0, g: [90, 104, 50], f: [84, 106, 46], map: [74, 92, 46], td: .14, trees: [['willow', 6], ['dead', 1], ['mush_brown', .5]], plants: [['tallgrass', .1], ['reeds', .02], ['shroom_brown', .012], ['shroom_red', .008], ['fern', .03], ['herb', .006], ['berrybush', .004]] },
  { k: 'redwood', n: 'Redwoods', base: 9, low: 10, mid: 4, hi: 1.2, ridge: 5, cliff: 4, top: 'podzol', topMix: 'grass', g: [92, 140, 74], f: [74, 124, 60], map: [66, 96, 52], td: .105, trees: [['redwood', 6], ['pine', 3]], plants: [['fern', .16], ['tallgrass', .04], ['shroom_brown', .01], ['berrybush', .006], ['sticks', .014], ['pebbles', .006]] },
  { k: 'snow', n: 'Frozen North', base: 8, low: 7, mid: 3, hi: .8, ridge: 9, top: 'snowgrass', cold: 1, g: [130, 176, 150], f: [96, 142, 110], map: [232, 240, 246], td: .055, trees: [['pine', 6], ['dead', .3]], plants: [['pebbles', .005], ['bones', .002], ['flints', .003]] },
  { k: 'mountains', n: 'Mountains', base: 18, low: 14, mid: 9, hi: 3, ridge: 44, cliff: 15, rocky: 1, g: [112, 162, 84], f: [90, 144, 70], map: [128, 128, 126], td: .05, trees: [['pine', 5], ['oak', 2]], plants: [['tallgrass', .05], ['daisy', .008], ['pebbles', .02], ['flints', .006]] },
  { k: 'volcano', n: 'Volcano', base: 9, low: 6, mid: 4, hi: 1.6, ridge: 4, cone: 66, top: 'ash', under: 'basalt', g: [104, 112, 56], f: [96, 104, 50], map: [76, 70, 70], td: .02, trees: [['dead', 5]], plants: [['pebbles', .02], ['flints', .02], ['bones', .003]] },
  { k: 'autumn', n: 'Maple Woods', base: 7, low: 7, mid: 3, hi: 1, ridge: 3, g: [160, 156, 60], f: [200, 110, 40], map: [204, 104, 40], td: .22, trees: [['maple', 6], ['oak', 1], ['birch', .7]], plants: [['tallgrass', .07], ['marigold', .014], ['shroom_red', .01], ['pumpkin', .0025], ['berrybush', .008], ['sticks', .014]] },
  { k: 'cherry', n: 'Blossom Hills', base: 8, low: 8, mid: 3, hi: .8, ridge: 6, g: [132, 190, 96], f: [120, 180, 90], map: [232, 150, 186], td: .13, trees: [['cherry', 6], ['bamboo', 1.4]], plants: [['tallgrass', .08], ['tulip', .03], ['allium', .014], ['daisy', .01], ['herb', .003]] },
  { k: 'primeval', n: 'Primeval Valley', base: 5, low: 6, mid: 3, hi: 1.2, ridge: 3, cliff: 5, tar: 1, g: [92, 152, 48], f: [70, 140, 46], map: [92, 140, 60], td: .13, trees: [['palm', 4], ['treefern', 4], ['redwood', .6], ['jungle', 1]], plants: [['fern', .24], ['bigleaf', .06], ['tallgrass', .06], ['nest', .0014], ['bones', .005], ['pebbles', .006], ['flints', .003]] },
  { k: 'birch', n: 'Birch Grove', base: 6, low: 6, mid: 2, hi: .7, ridge: 1, g: [126, 182, 78], f: [128, 178, 74], map: [140, 178, 96], td: .2, trees: [['birch', 8], ['fruit', .5]], plants: [['tallgrass', .1], ['dandelion', .012], ['cornflower', .012], ['berrybush', .007], ['pebbles', .004]] },
  { k: 'bamboo', n: 'Bamboo Jungle', base: 6, low: 8, mid: 4, hi: 1.2, ridge: 4, cliff: 4, g: [92, 176, 48], f: [86, 170, 44], map: [106, 160, 52], td: .52, trees: [['bamboo', 12], ['jungle', 1]], plants: [['fern', .12], ['bigleaf', .05], ['orchid', .01], ['tallgrass', .07]] },
  { k: 'mushroom', n: 'Mushroom Glen', base: 6, low: 6, mid: 3, hi: 1, ridge: 2, g: [140, 120, 150], f: [120, 130, 90], map: [150, 100, 120], td: .09, trees: [['mush_red', 4], ['mush_brown', 4]], plants: [['shroom_red', .05], ['shroom_brown', .05], ['tallgrass', .04]] },
  // alien biomes -------------------------------------------------------------
  { k: 'a_glow', n: 'Luminous Forest', alien: 1, base: 7, low: 7, mid: 4, hi: 1, ridge: 3, cliff: 6, g: [40, 170, 160], f: [60, 230, 210], map: [40, 180, 170], td: .22, trees: [['a_bulb', 5], ['a_glow', 5]], plants: [['bulbgrass', .12], ['glowshroom', .04], ['tendril', .06], ['spiralreed', .02]] },
  { k: 'a_violet', n: 'Violet Steppe', alien: 1, base: 6, low: 5, mid: 2, hi: .6, ridge: 1, g: [168, 90, 200], f: [200, 110, 230], map: [160, 86, 190], td: .03, trees: [['a_umbrella', 5], ['a_spiral', 1]], plants: [['bulbgrass', .2], ['tendril', .08], ['eyestalk', .01], ['crystalflower', .012]] },
  { k: 'a_crystal', n: 'Crystal Flats', alien: 1, base: 6, low: 4, mid: 2, hi: .6, ridge: 4, top: 'astone', g: [120, 160, 200], f: [120, 200, 230], map: [120, 190, 226], td: .07, trees: [['a_crystal', 8]], plants: [['crystalflower', .04], ['pebbles', .01]] },
  { k: 'a_dunes', n: 'Rose Dunes', alien: 1, base: 6, low: 5, mid: 2, hi: .6, ridge: 1, dune: 9, top: 'asand', under: 'astone', g: [220, 150, 150], f: [220, 120, 100], map: [226, 176, 180], td: .02, trees: [['a_spiral', 3], ['a_crystal', 1]], plants: [['firefern', .02], ['sporepod', .006]] },
  { k: 'a_crimson', n: 'Crimson Jungle', alien: 1, base: 6, low: 8, mid: 4, hi: 1.4, ridge: 5, cliff: 8, g: [200, 50, 60], f: [230, 60, 70], map: [190, 44, 54], td: .3, trees: [['a_bulb', 4], ['a_umbrella', 3], ['a_coral', 3]], plants: [['firefern', .12], ['tendril', .1], ['sporepod', .03], ['eyestalk', .02]] },
  { k: 'a_spore', n: 'Spore Marsh', alien: 1, base: 1.4, low: 1.8, mid: 1.4, hi: .8, ridge: 0, acid: 1, g: [150, 180, 60], f: [170, 200, 60], map: [150, 176, 70], td: .11, trees: [['a_shroom', 6], ['a_coral', 1]], plants: [['sporepod', .05], ['glowshroom', .05], ['bulbgrass', .08], ['eyestalk', .01]] },
  { k: 'a_peaks', n: 'Shattered Peaks', alien: 1, base: 18, low: 14, mid: 9, hi: 3, ridge: 46, cliff: 26, rocky: 1, g: [90, 130, 200], f: [110, 150, 230], map: [100, 110, 150], td: .04, trees: [['a_spiral', 3], ['a_crystal', 3]], plants: [['bulbgrass', .05], ['crystalflower', .02]] },
  { k: 'a_ice', n: 'Methane Snows', alien: 1, base: 8, low: 7, mid: 3, hi: .8, ridge: 9, top: 'snow', cold: 1, g: [190, 220, 255], f: [150, 200, 255], map: [214, 230, 250], td: .05, trees: [['a_crystal', 4], ['a_spiral', 2]], plants: [['crystalflower', .01]] },
];
export const BI = {}; BIOMES.forEach((b, i) => { b.i = i; BI[b.k] = i; b.tg = pack565(T(b.g)); b.tf = pack565(T(b.f)); if (b.trees) { let s = 0; for (const t of b.trees) s += t[1]; b.ts = s; } });

const ISL = [
  { r: 650, cx: 0, cz: 0, layout: [['jungle', -.3, .6], ['primeval', -.66, .22], ['bamboo', .16, .74], ['savanna', .56, .52], ['desert', .8, .1], ['mesa', .42, .1], ['plains', -.06, .16], ['forest', -.3, -.2], ['swamp', -.76, -.24], ['redwood', -.44, -.62], ['autumn', .12, -.34], ['mountains', .52, -.36], ['snow', .06, -.8], ['volcano', .74, -.16]] },
  { r: 940, cx: 2090, cz: -260, n: 20, want: [['forest', -.2, .1], ['plains', 0, 0], ['desert', .5, .6], ['snow', 0, -.9], ['mountains', .3, -.4], ['jungle', -.5, .7], ['savanna', .2, .6], ['cherry', -.5, -.2], ['autumn', .1, -.5], ['redwood', -.5, -.6], ['swamp', -.8, .2], ['mesa', .8, .3], ['birch', .5, 0], ['mushroom', .8, -.4]] },
  { r: 1300, cx: 560, cz: 2680, n: 24, want: [['plains', 0, 0], ['forest', -.2, -.2], ['desert', .6, .5], ['snow', .1, .95], ['mountains', -.3, .3], ['savanna', .4, -.4], ['mesa', .8, 0], ['redwood', -.6, .4], ['cherry', -.6, -.3], ['autumn', .2, .5], ['birch', -.1, -.6], ['jungle', .4, -.8], ['swamp', -.9, 0], ['volcano', .6, .8], ['bamboo', 0, -.9]] },
];
// worlds settled after the update are one island as big as the Far Continent. Older saves keep the land they know
const ALIEN2 = [{ r: 1300, cx: 700, cz: 700, n: 24, want: [['a_glow', -.2, .5], ['a_violet', 0, 0], ['a_crystal', .5, .2], ['a_dunes', .7, -.3], ['a_crimson', -.6, .2], ['a_spore', -.7, -.3], ['a_peaks', .1, -.5], ['a_ice', .1, -.9]] }];
const ALIEN = [{ r: 1050, cx: 0, cz: 0, n: 18, want: [['a_glow', -.2, .5], ['a_violet', 0, 0], ['a_crystal', .5, .2], ['a_dunes', .7, -.3], ['a_crimson', -.6, .2], ['a_spore', -.7, -.3], ['a_peaks', .1, -.5], ['a_ice', .1, -.9]] }];
export const HOME_R = 132, SITE_R = 64;

export class WorldGen {
  constructor({ seed = 1, planet = 0, unlocked = 1 } = {}) {
    this.seed = seed | 0; this.planet = planet; this.unlocked = planet ? 1 : unlocked;
    const s = this.seed ^ (planet * 9176263); this.na = new Noise(s + 1); this.nb = new Noise(s + 2); this.nc = new Noise(s + 3); this.nd = new Noise(s + 4); this.cave = new Noise(s + 5); this.cave2 = new Noise(s + 6);
    this.h = 0; this.bi = 0; this.ri = -1; this.land = 0; this.flat = 0; this.gr = 0; this.gg = 0; this.gb = 0; this.fr = 0; this.fg = 0; this.fb = 0; this.cliff = 0; this.treeCache = new Map();
    this.wd = new Float32Array(32); this.ns = {}; this.makeRegions();
  }
  makeRegions() {
    const defs = this.planet > 1 ? ALIEN2 : this.planet ? ALIEN : ISL; this.islands = []; this.regions = []; const rng = new RNG(this.seed * 7 + 13 + this.planet);
    const flip = rng.chance(.5) ? -1 : 1;
    defs.forEach((d, ii) => {
      const isl = { id: ii, cx: d.cx, cz: d.cz, r: d.r, regs: [] }; this.islands.push(isl); const pts = [];
      if (d.layout) for (const [k, u, v] of d.layout) pts.push({ x: d.cx + (u * flip + rng.f(-.045, .045)) * d.r, z: d.cz + (v + rng.f(-.045, .045)) * d.r, k });
      else {
        const raw = []; for (let i = 0; i < d.n; i++) { let best = null, bs = -1; for (let t = 0; t < 24; t++) { const a = rng.f(Math.PI * 2), q = Math.sqrt(rng.next()) * .84, p = { x: Math.cos(a) * q, z: Math.sin(a) * q }; let m = 9; for (const o of raw) m = Math.min(m, Math.hypot(o.x - p.x, o.z - p.z)); if (m > bs) { bs = m; best = p; } } raw.push(best); }
        const samp = []; for (let i = 0; i < 900; i++) { const a = rng.f(Math.PI * 2), q = Math.sqrt(rng.next()) * .97; samp.push([Math.cos(a) * q, Math.sin(a) * q]); }
        for (let it = 0; it < 4; it++) { const acc = raw.map(() => [0, 0, 0]); for (const [x, z] of samp) { let bi = 0, bd = 9; raw.forEach((p, i) => { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; bi = i; } }); acc[bi][0] += x; acc[bi][1] += z; acc[bi][2]++; } raw.forEach((p, i) => { if (acc[i][2]) { p.x = acc[i][0] / acc[i][2]; p.z = acc[i][1] / acc[i][2]; } }); }
        const used = {}, left = raw.map((p, i) => i), out = new Array(raw.length);
        while (left.length) { let bs = 1e9, bi = 0, bk = null; for (const i of left) for (const [k, u, v] of d.want) { const sc = Math.hypot(raw[i].x - u, raw[i].z - v) + (used[k] || 0) * .85; if (sc < bs) { bs = sc; bi = i; bk = k; } } used[bk] = (used[bk] || 0) + 1; out[bi] = bk; left.splice(left.indexOf(bi), 1); }
        raw.forEach((p, i) => pts.push({ x: d.cx + p.x * d.r, z: d.cz + p.z * d.r, k: out[i] }));
      }
      pts.forEach((p, i) => { const r = { id: this.regions.length, isl: ii, x: Math.round(p.x), z: Math.round(p.z), bi: BI[p.k], home: ii === 0 && i === 0, sx: 0, sz: 0, sy: 0, sr: 0, nb: [] }; this.regions.push(r); isl.regs.push(r); });
    });
    // settlement sites: gentle land near the region centre, then flattened
    for (const r of this.regions) {
      const isl = this.islands[r.isl]; let best = 1e9; const cone = BIOMES[r.bi].cone; const R = r.home ? HOME_R : SITE_R; const save = this.unlocked; this.unlocked = 9;
      for (let i = 0; i < 90; i++) { const a = rnd2(i, r.id, this.seed) * 6.283, q = (cone ? 118 + rnd2(i, r.id, 9) * 60 : Math.sqrt(rnd2(i, r.id, 7)) * (r.home ? 70 : 100)), x = Math.round(r.x + Math.cos(a) * q), z = Math.round(r.z + Math.sin(a) * q); const h = this.sample(x, z); if (this.ri !== r.id) continue; const l = this.land; const h2 = this.sample(x + 26, z), h3 = this.sample(x, z + 26), h4 = this.sample(x - 26, z), h5 = this.sample(x, z - 26); const want = R / isl.r * .75 + .02; const sc = Math.abs(h - (SEA + 6)) * .8 + (Math.abs(h - h2) + Math.abs(h - h3) + Math.abs(h - h4) + Math.abs(h - h5)) * .8 + q * .04 + Math.max(0, want - l) * 420 + (r.home ? Math.max(0, l - want - .12) * 160 : 0); if (sc < best) { best = sc; r.sx = x; r.sz = z; r.sy = clamp(Math.round((h + h2 + h3 + h4 + h5) / 5), SEA + 3, SEA + (BIOMES[r.bi].rocky ? 24 : 9)); } }
      this.unlocked = save; if (best === 1e9) { r.sx = r.x; r.sz = r.z; r.sy = SEA + 5; }
    }
    for (const r of this.regions) r.sr = r.home ? HOME_R : SITE_R;
    // neighbours by sampling the warped voronoi
    const save = this.unlocked; this.unlocked = 9; for (const isl of this.islands) { const st = 20; for (let z = isl.cz - isl.r * 1.1; z < isl.cz + isl.r * 1.1; z += st) { let prev = -1; for (let x = isl.cx - isl.r * 1.1; x < isl.cx + isl.r * 1.1; x += st) { this.sample(x, z); const a = this.land > 0 ? this.ri : -1; this.sample(x, z + st); const b = this.land > 0 ? this.ri : -1; this.link(a, prev); this.link(a, b); prev = a; } } } this.unlocked = save;
  }
  link(a, b) { if (a < 0 || b < 0 || a === b) return; const A = this.regions[a], C = this.regions[b]; if (!A.nb.includes(b)) A.nb.push(b); if (!C.nb.includes(a)) C.nb.push(a); }
  // height + biome + tints for one column. Results are left on `this` (h, bi, ri, land, cliff, flat, gr..fb)
  sample(x, z) {
    this.ri = -1; this.bi = 0; this.land = -1; this.cliff = 0; this.flat = 0; let isl = null, land = -9;
    for (let i = 0; i < this.islands.length && i < this.unlocked; i++) { const I = this.islands[i], dx = x - I.cx, dz = z - I.cz, d = Math.sqrt(dx * dx + dz * dz) / I.r; if (d > 1.35) continue; const l = 1 - d - this.na.n2(x * .0029, z * .0029) * .19 - this.na.n2(x * .0083 + 40, z * .0083) * .085 - this.nb.n2(x * .037, z * .037) * .014; if (l > land) { land = l; isl = I; } }
    if (!isl) { const n = this.na.n2(x * .01, z * .01); this.h = SEA - 19 + n * 4; return this.h; }
    this.land = land;
    const wx = x + this.nb.n2(x * .009 + 7, z * .009) * 42 + this.nb.n2(x * .033, z * .033 + 5) * 9, wz = z + this.nb.n2(x * .009, z * .009 + 31) * 42 + this.nb.n2(x * .033 + 9, z * .033) * 9;
    const regs = isl.regs, n = regs.length, wd = this.wd; let d1 = 1e9, r1 = null; for (let i = 0; i < n; i++) { const r = regs[i], dx = wx - r.x, dz = wz - r.z, d = Math.sqrt(dx * dx + dz * dz); wd[i] = d; if (d < d1) { d1 = d; r1 = r; } }
    const nl = this.nc.fbm(x * .0062, z * .0062, 2) * 1.5, nm = this.nc.n2(x * .021 + 50, z * .021), nh = this.nd.n2(x * .062, z * .062), nr = 1 - Math.abs(this.nd.n2(x * .0078 + 11, z * .0078)) * 2.1, rid = nr > 0 ? nr * nr : 0, dn = 1 - Math.abs(this.nd.n2(x * .019 + 3, z * .011 + 8)) * 2;
    const BL = 78; let ws = 0, h = 0, cl = 0, gr = 0, gg = 0, gb = 0, fr = 0, fg = 0, fb = 0;
    for (let i = 0; i < n; i++) {
      const q = 1 - (wd[i] - d1) / BL; if (q <= 0) continue; const w = q * q, b = BIOMES[regs[i].bi]; ws += w;
      let hh = b.base + nl * b.low + nm * b.mid + nh * b.hi + rid * b.ridge * (.55 + nl * .6 > 0 ? .55 + nl * .6 : 0); if (b.dune) hh += (dn > 0 ? dn : 0) * b.dune;
      if (b.terrace) { const st = 8, k = hh / st, f = Math.floor(k), t = k - f; hh = (f + smooth(.62, .95, t)) * st + 1; }
      if (b.cone) { const r = regs[i], dx = x - r.x, dz = z - r.z, d = Math.sqrt(dx * dx + dz * dz) + nm * 6; const c = d < 13 ? b.cone - 9 - (13 - d) * .9 : Math.max(0, b.cone - d * .62); if (c > 0) hh = Math.max(hh, c + hh * .15); }
      h += hh * w; cl += (b.cliff || 0) * w; const g = b.g, f = b.f; gr += g[0] * w; gg += g[1] * w; gb += g[2] * w; fr += f[0] * w; fg += f[1] * w; fb += f[2] * w;
    }
    h /= ws; this.cliff = cl / ws; ws *= .74; this.gr = gr / ws; this.gg = gg / ws; this.gb = gb / ws; this.fr = fr / ws; this.fg = fg / ws; this.fb = fb / ws;
    this.ri = r1.id; this.bi = r1.bi;
    // rivers
    const rv = Math.abs(this.na.n2(x * .0027 + 90, z * .0027 + 20) + this.na.n2(x * .012, z * .012 + 70) * .12); const sdx = x - r1.sx, sdz = z - r1.sz, sd = Math.sqrt(sdx * sdx + sdz * sdz);
    if (rv < .05 && h < 34) { const t = smooth(.05, .018, rv) * (r1.sr ? smooth(r1.sr * .9, r1.sr * 1.25, sd) : 1); h = lerp(h, -3.4, t); if (t > .3) this.cliff *= 1 - t; }
    // coast profile
    const c = smooth(-.012, .1, land); h = SEA + (land > 0 ? lerp(.6, h, c) : lerp(.6, -19 + nm * 3, smooth(0, -.11, land)));
    if (land < .1 && land > 0) this.cliff *= c;
    if (r1.sr) { const t = (1 - smooth(r1.sr * .62, r1.sr * 1.12, sd)) * smooth(.012, .05, land); if (t > 0) { h = lerp(h, r1.sy + nm * .55, t); this.flat = t; this.cliff *= 1 - t; } }
    this.h = h; return h;
  }
  // ---- trees -----------------------------------------------------------------------
  trees(cx, cz) {
    const key = (cx + 4096) * 8192 + cz + 4096; let l = this.treeCache.get(key); if (l) return l; l = [];
    for (let i = 0; i < 16; i++) {
      const gx = i & 3, gz = i >> 2, sx = cx * 4 + gx, sz = cz * 4 + gz, q = rnd2(sx, sz, this.seed + 11), x = sx * 4 + (hash2(sx, sz, this.seed + 12) & 3), z = sz * 4 + (hash2(sx, sz, this.seed + 13) & 3); if (q > .56) continue;
      const h = this.sample(x, z), b = BIOMES[this.bi]; const y = Math.floor(h);
      if (this.land > 0 && y <= SEA && y > SEA - 1 && this.land < .06) continue; if (this.ri < 0 || y < SEA) continue;
      let td = b.td || 0; const beach = y <= SEA + 1 && this.land < .09; if (beach) { if (b.alien || b.cold) continue; if (q < .05) l.push({ x, y, z, t: 'palm', s: hash2(x, z, this.seed + 5) }); continue; }
      if (b.td > .06 && b.td < .5) td *= .55 + .9 * clamp(this.nc.n2(x * .02, z * .02 + 77) + .5, 0, 1);
      const r = this.regions[this.ri], sd = Math.hypot(x - r.sx, z - r.sz); td *= smooth(7, 30, sd); if (y > SEA + 58) td *= .2;
      if (q < td) { let k = rnd2(x, z, this.seed + 14) * b.ts, t = b.trees[0][0]; for (const [n, w] of b.trees) { if ((k -= w) <= 0) { t = n; break; } } l.push({ x, y, z, t, s: hash2(x, z, this.seed + 5) }); }
      else if (q > .553 && this.cliff < 9 && this.flat < .7) l.push({ x, y, z, t: 'boulder', s: hash2(x, z, this.seed + 6) });
    }
    for (const t of l) t.y = this.surface(t.x, t.z, t.y); l = l.filter(t => t.y >= SEA);
    if (this.treeCache.size > 4000) this.treeCache.clear(); this.treeCache.set(key, l); return l;
  }
  // where the ground really ends in one column: cliffs lift or lower it and caves may open it (same sums as chunk() below)
  surface(x, z, y0) {
    const h = this.sample(x, z), cl = this.cliff, flat = this.flat, land = this.land, hi = Math.floor(h), cones = BIOMES[this.bi].cone; const i0 = x >> 2, j0 = z >> 2, u = (x & 3) / 4, w = (z & 3) / 4, memo = new Map();
    const f3 = (f, sx, sy, o, y, id) => { const k0 = y >> 3, v = (y & 7) / 8, col = k => { const key = id * 1000 + k; let c = memo.get(key); if (c === undefined) { const g = (i, j) => f.n3((i0 + i) * 4 * sx + o, k * 8 * sy, (j0 + j) * 4 * sx + o * .7), a = g(0, 0), b = g(1, 0), d = g(0, 1), e = g(1, 1), p = a + (b - a) * u, q = d + (e - d) * u; c = p + (q - p) * w; memo.set(key, c); } return c; }; const a = col(k0); return a + (col(k0 + 1) - a) * v; };
    const cavesOk = land > .02 && hi >= SEA - 1, lim = hi - (flat > .2 ? 9 : land < .06 ? 6 : -1); let y = cl > .5 ? Math.min(CH - 8, Math.ceil(h + cl)) : hi; const yBot = cl > .5 ? Math.floor(h - cl) : hi + 1; let depth = -1;
    for (; y > SEA - 3; y--) { let solid = y <= hi; if (cl > .5 && y >= yBot) solid = (h - y) + f3(this.cave, .034, .042, 55, y, 2) * cl * 1.7 > 0; if (!solid) { depth = -1; continue; } depth++; if (cavesOk && y < lim) { const a = f3(this.cave, .021, .034, 0, y, 0), c = f3(this.cave2, .021, .034, 19, y, 1); if (a * a + c * c < (y < 34 ? .0088 : .0062) && !(depth < 3 && y <= SEA + 1)) { depth = -1; continue; } } return y; } return cones ? y0 : -1;
  }
  // ---- full chunk -------------------------------------------------------------------
  chunk(cx, cz) {
    const X0 = cx * 16, Z0 = cz * 16, bl = new Uint16Array(256 * CH), tg = new Uint16Array(256), tf = new Uint16Array(256), hs = new Int16Array(256), rg = new Int8Array(256), alien = this.planet > 0; let maxY = SEA + 1, minH = CH, maxH = 0, anyCliff = 0;
    const H = new Float32Array(256), C = new Float32Array(256), BIo = new Uint8Array(256), L = new Float32Array(256), F = new Float32Array(256);
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const i = x + z * 16, h = this.sample(X0 + x, Z0 + z); H[i] = h; C[i] = this.cliff; BIo[i] = this.bi; L[i] = this.land; F[i] = this.flat; rg[i] = this.ri; if (this.ri >= 0) { tg[i] = pack565([this.gr, this.gg, this.gb]); tf[i] = pack565([this.fr, this.fg, this.fb]); } if (h < minH) minH = h; if (h > maxH) maxH = h; if (this.cliff > anyCliff) anyCliff = this.cliff; }
    // coarse 3D fields
    const top = Math.min(CH - 8, Math.ceil(maxH + anyCliff + 2)), ny = Math.ceil((top + 1) / 8) + 2, G = (f, sx, sy, o) => { const a = new Float32Array(25 * ny); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) for (let k = 0; k < ny; k++) a[(i + j * 5) * ny + k] = f.n3((X0 + i * 4) * sx + o, k * 8 * sy, (Z0 + j * 4) * sx + o * .7); return a; };
    const tri = (a, x, y, z) => { const i = x >> 2, j = z >> 2, k = y >> 3, u = (x & 3) / 4, w = (z & 3) / 4, v = (y & 7) / 8, p = (i + j * 5) * ny + k, q = p + ny, r = p + 5 * ny, s = r + ny; const a0 = a[p] + (a[p + 1] - a[p]) * v, a1 = a[q] + (a[q + 1] - a[q]) * v, a2 = a[r] + (a[r + 1] - a[r]) * v, a3 = a[s] + (a[s + 1] - a[s]) * v; const b0 = a0 + (a1 - a0) * u, b1 = a2 + (a3 - a2) * u; return b0 + (b1 - b0) * w; };
    const cvA = G(this.cave, .021, .034, 0), cvB = G(this.cave2, .021, .034, 19), clf = anyCliff > .5 ? G(this.cave, .034, .042, 55) : null;
    const STONE = alien ? B.astone : B.stone, DIRT = alien ? B.adirt : B.dirt, GRASS = alien ? B.agrass : B.grass, SAND = alien ? B.asand : B.sand, mesas = [B.mesa_red, B.mesa_orange, B.mesa_orange, B.mesa_yellow, B.mesa_red, B.mesa_white, B.mesa_brown, B.mesa_orange, B.mesa_red];
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      const i = x + z * 16, wx = X0 + x, wz = Z0 + z, h = H[i], b = BIOMES[BIo[i]], o = i * CH, cl = C[i], land = L[i], hi = Math.floor(h); const rn = rnd2(wx, wz, this.seed);
      const beach = land < .085 && hi <= SEA + 1 + (rn < .5 ? 1 : 0) && land > -.4 && !b.cold, under = hi < SEA;
      let topB = GRASS, sub = DIRT, deep = STONE;
      if (land <= 0 || under) { topB = sub = land > -.1 || b.k === 'swamp' ? (rn < .12 && !alien ? B.clay : SAND) : (rn < .3 ? B.gravel : SAND); if (b.k === 'swamp' && land > 0) topB = sub = B.mud; }
      else if (beach) { topB = SAND; sub = SAND; }
      else {
        if (b.top) topB = B[b.top]; if (b.top === 'sand') { sub = B.sand; deep = B.sandstone; } else if (b.top === 'red_sand') sub = B.red_sand; else if (b.top === 'asand') sub = B.asand; else if (b.top === 'astone') sub = B.astone; else if (b.top === 'ash') { sub = B.basalt; if (hi > SEA + 10) topB = rn < .5 ? B.basalt : B.ash; }
        if (b.topMix && this.nc.n2(wx * .07, wz * .07) > .12) topB = B[b.topMix]; if (b.k === 'swamp' && rn < .2) topB = B.mud;
        if (b.rocky) { const a = hi - SEA; if (a > 60 + rn * 6) { topB = B.snow; sub = B.snow; } else if (a > 40 + this.nd.n2(wx * .05, wz * .05) * 14) topB = sub = STONE; }
        if (b.cold && hi > SEA + 30) sub = B.snow;
        if (b.tar && this.nc.n2(wx * .03 + 9, wz * .03) > .46 && F[i] < .3) topB = sub = B.tar;
        if (b.k === 'plains' || b.k === 'forest') if (this.nc.n2(wx * .05 + 80, wz * .05) > .62) topB = DIRT;
      }
      const yTop = cl > .5 ? Math.min(CH - 8, Math.ceil(h + cl)) : hi, yBot = cl > .5 ? Math.floor(h - cl) : hi + 1; let depth = -1; const cavesOk = land > .02 && hi >= SEA - 1;
      for (let y = yTop; y > 0; y--) {
        let solid = y <= hi; if (cl > .5 && y >= yBot) solid = (h - y) + tri(clf, x, y, z) * cl * 1.7 > 0;
        if (!solid) { depth = -1; if (y <= SEA) bl[o + y] = b.acid && land > 0 ? B.acid : B.water; continue; }
        depth++; let id;
        if (depth === 0) id = topB; else if (depth < 4) id = sub; else if (deep !== STONE && depth < 10) id = deep; else id = b.under === 'mesa' && y > SEA - 6 ? mesas[(y + Math.floor(this.nc.n2(wx * .01, wz * .01) * 3)) % 9] : b.under === 'basalt' && y > SEA - 10 ? B.basalt : STONE;
        if (depth === 0 && y < SEA && id === GRASS) id = DIRT;
        if (cavesOk && y > 3 && y < hi - (F[i] > .2 ? 9 : land < .06 ? 6 : -1)) { const a = tri(cvA, x, y, z), c = tri(cvB, x, y, z); if (a * a + c * c < (y < 34 ? .0088 : .0062) && !(depth < 3 && y <= SEA + 1)) { bl[o + y] = y < 9 ? B.lava : 0; if (depth === 0) depth = -1; continue; } }
        bl[o + y] = id;
      }
      bl[o] = B.bedrock; if (rn < .6) bl[o + 1] = B.bedrock; if (rn < .25) bl[o + 2] = B.bedrock;
      if (hi < SEA) { for (let y = hi + 1; y <= SEA; y++) if (!bl[o + y]) bl[o + y] = b.acid && land > 0 ? B.acid : B.water; if (b.cold && land > -.12) bl[o + SEA] = B.ice; }
      if (b.cone) { const r = this.regions[rg[i]], d = Math.hypot(wx - r.x, wz - r.z); if (d < 11.5) { const ly = SEA + b.cone - 14; for (let y = Math.floor(h) + 1; y <= ly; y++) bl[o + y] = B.lava; for (let y = 6; y <= hi; y++) if (d < 6) bl[o + y] = B.lava; } }
      let yy = yTop; while (yy > 0 && !(bl[o + yy] && SHAPE[bl[o + yy]] === SH.CUBE)) yy--; hs[i] = yy; if (yy > maxY) maxY = yy;
    }
    this.ores(cx, cz, bl, STONE);
    // plants
    for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) { const i = x + z * 16, y = hs[i], o = i * CH + y, b = BIOMES[BIo[i]]; if (bl[o + 1] && bl[o + 1] !== B.water) continue; const wx = X0 + x, wz = Z0 + z; let q = rnd2(wx, wz, this.seed + 21);
      if (y < SEA) { if (bl[o + 1] === B.water && !alien && y > SEA - 14 && L[i] > -.2) { if (q < .05) { const n = Math.min(SEA - y - 1, 1 + (hash2(wx, wz, 3) % 5)); for (let k = 1; k <= n; k++) bl[o + k] = B.seaweed; } else if (q > .985 && y < SEA - 4 && !b.cold) { const c = [B.coral_pink, B.coral_blue, B.coral_yellow][hash2(wx >> 3, wz >> 3, 4) % 3]; for (let k = 0; k < 1 + hash2(wx, wz, 6) % 3; k++) bl[o + 1 + k] = c; } else if (y === SEA - 1 && b.k === 'swamp' && q > .9 && q < .96) bl[i * CH + SEA + 1] = B.lilypad; } continue; }
      const t = bl[o]; if (t === SAND && L[i] < .085) { if (q < .004) bl[o + 1] = alien ? 0 : B.seashell; else if (q < .008 && !alien) bl[o + 1] = B.reeds; else if (q < .012) bl[o + 1] = B.pebbles; continue; } if (!b.plants || t === B.tar || t === B.lava) continue; const soft = t === GRASS || t === DIRT || t === B.podzol || t === B.mud || t === B.snowgrass || t === B.sand || t === B.red_sand || t === B.asand || t === B.ash || t === B.astone; if (!soft && q > .03) continue;
      const cl = clamp(this.nb.n2(wx * .06, wz * .06) + .75, .2, 1.4); for (const [n, p] of b.plants) { if ((q -= p * cl) < 0) { bl[o + 1] = B[n]; break; } } }
    // trees (own + neighbours so canopies cross chunk borders)
    const self = this; let mt = maxY; const set = (x, y, z, id, force) => { x -= X0; z -= Z0; if (x < 0 || z < 0 || x > 15 || z > 15 || y < 1 || y >= CH - 1) return; const o = (x + z * 16) * CH + y, c = bl[o]; if (c && SHAPE[c] === SH.CUBE && OPAQUE[c] && !force) return; if (c === B.water && !force) return; if (!force && OPAQUE[c]) return; if (c && !OPAQUE[c] && SHAPE[c] === SH.CUBE && !force && !OPAQUE[id]) return; bl[o] = id; if (y > mt) mt = y; };
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const t of this.trees(cx + i, cz + j)) if (!this.felled || !this.felled(t.x, t.z)) growTree(t, set, self);
    maxY = mt;
    return { cx, cz, blocks: bl, tg, tf, hs, rg, bio: BIo, maxY: Math.min(CH - 1, maxY + 1) };
  }
  ores(cx, cz, bl, STONE) {
    const r = new RNG(hash2(cx, cz, this.seed + 77)), alien = this.planet > 0; const put = (id, n, size, lo, hi) => { for (let k = 0; k < n; k++) { let x = r.i(16), y = r.i(lo, hi), z = r.i(16); for (let s = 0; s < size; s++) { if (x >= 0 && z >= 0 && x < 16 && z < 16 && y > 1 && y < CH) { const o = (x + z * 16) * CH + y, c = bl[o]; if (c === STONE || c === B.basalt || c === B.sandstone || (c >= B.mesa_red && c <= B.mesa_brown)) bl[o] = id; } const d = r.i(6); if (d === 0) x++; else if (d === 1) x--; else if (d === 2) y++; else if (d === 3) y--; else if (d === 4) z++; else z--; } } };
    if (alien) { put(B.lumen_ore, 5, 7, 20, 100); put(B.xenite_ore, 5, 7, 5, 70); put(B.plasmite_ore, 3, 5, 4, 34); put(B.voidstone_ore, 2, 4, 3, 20); put(B.iron_ore, 5, 7, 5, 60); put(B.titanium_ore, 3, 6, 5, 40); put(B.crystal_purple, 2, 8, 6, 40); return; }
    put(B.granite, 2, 26, 5, 90); put(B.limestone, 2, 26, 20, 110); put(B.gravel, 1, 16, 10, 50); put(B.coal_ore, 9, 9, 8, 110); put(B.copper_ore, 7, 8, 20, 100); put(B.tin_ore, 6, 7, 20, 90); put(B.iron_ore, 8, 7, 4, 62); put(B.sulfur_ore, 2, 5, 5, 40); put(B.silver_ore, 3, 6, 5, 36); put(B.gold_ore, 3, 6, 4, 30); put(B.quartz_ore, 3, 6, 6, 70); put(B.amethyst_ore, 1, 5, 8, 44); put(B.ruby_ore, 1, 4, 4, 26); put(B.sapphire_ore, 1, 4, 4, 26); put(B.emerald_ore, 1, 4, 4, 28); put(B.diamond_ore, 2, 4, 3, 15); put(B.titanium_ore, 2, 5, 3, 20); if (r.chance(.4)) put(B.uranium_ore, 1, 4, 3, 16); put(B.oil_ore, 2, 10, 8, 30);
  }
  color(x, z) { // far-terrain colour of a column (after sample)
    const b = BIOMES[this.bi], h = this.h; if (h < SEA) return [40, 60, 170]; if (this.land < .085 && h <= SEA + 1.5 && !b.cold) return this.planet ? [226, 184, 188] : [219, 207, 156];
    if (b.rocky) { const a = h - SEA; if (a > 60) return [240, 246, 252]; if (a > 42) return this.planet ? [108, 116, 144] : [126, 126, 126]; } if (b.cone) return h > SEA + 10 ? [74, 72, 78] : [98, 92, 90];
    if (b.top === 'sand') return [219, 207, 156]; if (b.top === 'red_sand') return h > SEA + 18 ? [168, 90, 50] : [190, 106, 46]; if (b.top === 'snowgrass' || b.top === 'snow') return [240, 246, 252]; if (b.top === 'asand') return [226, 184, 188]; if (b.top === 'astone') return [110, 120, 150]; if (b.top === 'podzol') return [112, 96, 48];
    return [this.gr * .74, this.gg * .74, this.gb * .74];
  }
}
// ================================ tree shapes ================================
function growTree(t, set, gen) {
  const r = new RNG(t.s), { x, z } = t, y = t.y + 1, L = w => B[w + '_leaves'], K = w => B[w + '_log'];
  const trunk = (h, id, ox = 0, oz = 0, y0 = 0) => { for (let i = y0; i < h; i++) set(x + ox, y + i, z + oz, id, 1); };
  const blob = (cx, cy, cz, rx, ry, id, q = .25) => { const R = Math.ceil(rx), RY = Math.ceil(ry); for (let j = -RY; j <= RY; j++) for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { const d = (i * i + k * k) / (rx * rx) + (j * j) / (ry * ry); if (d <= 1 - q + ((hash2(cx + i, cy + j, cz + k) & 255) / 255) * q * 1.6) set(cx + i, cy + j, cz + k, id); } };
  const simple = (w, h, lf) => { const lv = lf || L(w); for (let j = h - 3; j <= h; j++) { const R = j >= h - 1 ? 1 : 2; for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { if (Math.abs(i) === R && Math.abs(k) === R && (j === h || r.chance(.5))) continue; set(x + i, y + j, z + k, lv); } } trunk(h, K(w)); };
  switch (t.t) {
    case 'oak': simple('oak', r.i(4, 6)); break; case 'birch': simple('birch', r.i(5, 8)); break; case 'fruit': simple('oak', r.i(4, 5), B.fruit_leaves); break;
    case 'bigoak': { const h = r.i(7, 11); trunk(h, K('oak')); blob(x, y + h, z, 3.4, 2.6, L('oak')); for (let i = 0; i < 4; i++) { const a = i * 1.57 + r.f(1), d = r.i(2, 4), by = r.i(4, h - 1), ex = x + Math.round(Math.cos(a) * d), ez = z + Math.round(Math.sin(a) * d); for (let s = 0; s <= d; s++) set(x + Math.round(Math.cos(a) * s), y + by + (s >> 1), z + Math.round(Math.sin(a) * s), K('oak'), 1); blob(ex, y + by + (d >> 1) + 1, ez, 2.4, 1.8, L('oak')); } break; }
    case 'pine': { const h = r.i(8, 14); let R = 1, dir = 0; for (let j = h + 1; j >= 3; j--) { const rr = j > h - 1 ? (j > h ? 0 : 1) : [1, 2, 2, 3, 2, 3, 3, 3][Math.min(7, h - 1 - j)] - ((h - j) & 1); for (let i = -rr; i <= rr; i++) for (let k = -rr; k <= rr; k++) if (Math.abs(i) + Math.abs(k) <= rr + (rr > 1 ? 1 : 0)) set(x + i, y + j, z + k, L('pine')); } trunk(h, K('pine')); break; }
    case 'redwood': { const h = r.i(26, 44), wide = h > 32; for (let i = 0; i < h; i++) { set(x, y + i, z, K('redwood'), 1); if (i < h - 6) { set(x + 1, y + i, z, K('redwood'), 1); set(x, y + i, z + 1, K('redwood'), 1); set(x + 1, y + i, z + 1, K('redwood'), 1); } if (wide && i < h * .35) { set(x - 1, y + i, z, K('redwood'), 1); set(x, y + i, z - 1, K('redwood'), 1); } if (i < 2) { set(x + 2, y + i, z + 1, K('redwood'), 1); set(x - 1, y + i, z + 1, K('redwood'), 1); set(x + 1, y + i, z - 1, K('redwood'), 1); set(x, y + i, z + 2, K('redwood'), 1); } } const s = Math.floor(h * .34); for (let j = s; j < h + 2; j++) { const f = (j - s) / (h + 2 - s), rr = Math.max(.7, (Math.sin(Math.min(1, f * 2.2) * 1.57) * 4.6) * (1 - f * f) * ((j & 1) ? 1 : .68) + .5); const R = Math.ceil(rr); for (let i = -R; i <= R + 1; i++) for (let k = -R; k <= R + 1; k++) { const d = Math.hypot(i - .5, k - .5); if (d < rr && r.next() > .16 + d * .03) set(x + i, y + j, z + k, L('redwood')); } } break; }
    case 'jungle': { const h = r.i(7, 13); blob(x, y + h, z, 3.3, 1.8, L('jungle'), .3); trunk(h, K('jungle')); if (r.chance(.5)) { const a = r.f(6.28), ex = x + Math.round(Math.cos(a) * 3), ez = z + Math.round(Math.sin(a) * 3); set(x + Math.round(Math.cos(a)), y + h - 4, z + Math.round(Math.sin(a)), K('jungle'), 1); blob(ex, y + h - 3, ez, 2, 1.3, L('jungle')); } vines(4, h, 1); break; }
    case 'jungle_big': { const h = r.i(18, 28); for (let i = 0; i < h; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) set(x + a, y + i, z + b, K('jungle'), 1); for (const [a, b] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) { const k = r.i(1, 3); for (let i = 0; i < k; i++) set(x + a, y + i, z + b, K('jungle'), 1); } blob(x, y + h, z, 5.6, 2.4, L('jungle'), .3); blob(x, y + h + 1, z, 3.6, 2.4, L('jungle'), .3); for (let i = 0; i < 3; i++) { const a = r.f(6.28), by = r.i(8, h - 5), d = r.i(3, 5); for (let s = 1; s <= d; s++) set(x + Math.round(Math.cos(a) * s), y + by + (s >> 1), z + Math.round(Math.sin(a) * s), K('jungle'), 1); blob(x + Math.round(Math.cos(a) * d), y + by + 3, z + Math.round(Math.sin(a) * d), 3, 1.5, L('jungle')); } vines(10, h, 2); break; }
    case 'palm': { const h = r.i(6, 10), a = r.f(6.28), b = r.f(.6, 2.6); let px = x, pz = z; for (let i = 0; i < h; i++) { const f = (i / h) ** 2 * b; px = x + Math.round(Math.cos(a) * f); pz = z + Math.round(Math.sin(a) * f); set(px, y + i, pz, K('palm'), 1); } const ty = y + h; set(px, ty, pz, L('palm')); for (let q = 0; q < 8; q++) { const g = q * .785, n = q & 1 ? 3 : 4; for (let s = 1; s <= n; s++) { const yy = ty + (s < 2 ? 1 : s < 3 ? 1 : s < 4 ? 0 : -1); set(px + Math.round(Math.cos(g) * s), yy, pz + Math.round(Math.sin(g) * s), L('palm')); if (s === n) set(px + Math.round(Math.cos(g) * s), yy - 1, pz + Math.round(Math.sin(g) * s), L('palm')); } } break; }
    case 'treefern': { const h = r.i(4, 8); trunk(h, K('palm')); for (let q = 0; q < 8; q++) { const g = q * .785; for (let s = 1; s <= 3; s++) set(x + Math.round(Math.cos(g) * s), y + h + (s === 3 ? -1 : 0), z + Math.round(Math.sin(g) * s), L('willow')); } set(x, y + h, z, L('willow')); set(x, y + h + 1, z, L('willow')); break; }
    case 'banana': { trunk(2, K('palm')); for (let q = 0; q < 4; q++) { const g = q * 1.57; for (let s = 1; s <= 2; s++) set(x + Math.round(Math.cos(g) * s), y + 2, z + Math.round(Math.sin(g) * s), L('palm')); } set(x, y + 2, z, L('palm')); set(x, y + 3, z, L('palm')); break; }
    case 'acacia': { const h = r.i(5, 8), a = r.f(6.28); let px = x, pz = z; for (let i = 0; i < h; i++) { if (i > h * .45) { px = x + Math.round(Math.cos(a) * (i - h * .45) * .8); pz = z + Math.round(Math.sin(a) * (i - h * .45) * .8); } set(px, y + i, pz, K('acacia'), 1); } const disc = (cx, cy, cz, R) => { for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) if (i * i + k * k <= R * R + 1) set(cx + i, cy, cz + k, L('acacia')); }; disc(px, y + h, pz, 3); disc(px, y + h + 1, pz, 2); break; }
    case 'willow': { const h = r.i(5, 7); blob(x, y + h, z, 3.4, 1.9, L('willow')); trunk(h, K('willow')); for (let i = 0; i < 16; i++) { const a = r.f(6.28), d = r.f(2.4, 3.4), n = r.i(2, 4); for (let s = 0; s < n; s++) set(x + Math.round(Math.cos(a) * d), y + h - 1 - s, z + Math.round(Math.sin(a) * d), L('willow')); } break; }
    case 'cherry': { const h = r.i(5, 7); trunk(h, K('cherry')); blob(x, y + h, z, 3.4, 2, L('cherry')); for (let i = 0; i < 2; i++) { const a = r.f(6.28); for (let s = 1; s < 4; s++) set(x + Math.round(Math.cos(a) * s), y + h - 3 + s, z + Math.round(Math.sin(a) * s), K('cherry'), 1); blob(x + Math.round(Math.cos(a) * 3), y + h, z + Math.round(Math.sin(a) * 3), 2.4, 1.6, L('cherry')); } break; }
    case 'maple': { const h = r.i(6, 9); trunk(h, K('maple')); blob(x, y + h - 1, z, 3, 3.1, L('maple')); break; }
    case 'dead': { const h = r.i(4, 7); trunk(h, K('willow')); for (let i = 0; i < 3; i++) { const a = r.f(6.28), by = r.i(2, h - 1); for (let s = 1; s <= r.i(1, 3); s++) set(x + Math.round(Math.cos(a) * s), y + by + (s >> 1), z + Math.round(Math.sin(a) * s), K('willow'), 1); } break; }
    case 'cactus': { const h = r.i(2, 5); trunk(h, B.cactus); if (h > 3 && r.chance(.6)) { const d = r.chance(.5) ? 1 : -1; set(x + d, y + 2, z, B.cactus, 1); set(x + d, y + 3, z, B.cactus, 1); } break; }
    case 'bamboo': { const h = r.i(8, 15); trunk(h, B.bamboo); for (let i = 0; i < 4; i++) { const g = i * 1.57; if (r.chance(.7)) set(x + Math.round(Math.cos(g)), y + h - 1 - (i & 1), z + Math.round(Math.sin(g)), L('jungle')); } set(x, y + h, z, L('jungle')); break; }
    case 'mush_red': { const h = r.i(5, 8); trunk(h, B.mushstem); for (let j = 0; j < 3; j++) { const R = j === 2 ? 2 : 3; for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) if (!(Math.abs(i) === R && Math.abs(k) === R) && (j === 2 || Math.abs(i) === R || Math.abs(k) === R)) set(x + i, y + h - 2 + j, z + k, B.mushcap_red); } break; }
    case 'mush_brown': { const h = r.i(4, 7), R = 3; trunk(h, B.mushstem); for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) if (!(Math.abs(i) === R && Math.abs(k) === R)) set(x + i, y + h, z + k, B.mushcap_brown); break; }
    case 'boulder': { const R = r.f(1.2, 2.6), al = gen.planet > 0, ids = al ? [B.astone, B.lumen_ore, B.xenite_ore, B.astone] : [B.stone, B.coal_ore, B.copper_ore, B.tin_ore, B.iron_ore, B.mossy], ore = ids[r.i(ids.length)]; for (let j = -2; j <= 3; j++) for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) { const d = Math.hypot(i, j * 1.2, k) + r.f(-.3, .3); if (d < R) set(x + i, y + j, z + k, r.chance(.22) ? ore : al ? B.astone : r.chance(.3) ? B.mossy : B.stone, 1); } break; }
    // alien trees
    case 'a_bulb': { const h = r.i(6, 12); trunk(h, B.alog); blob(x, y + h, z, 3.2, 3, B.aleaves, .12); break; }
    case 'a_glow': { const h = r.i(8, 15); trunk(h, B.alog); for (let q = 0; q < 6; q++) { const g = q * 1.047 + r.f(.3), n = r.i(3, 5); for (let s = 1; s <= n; s++) set(x + Math.round(Math.cos(g) * s), y + h + (s < 3 ? 0 : -(s - 2)), z + Math.round(Math.sin(g) * s), s === n ? B.aglow_leaves : B.aleaves); set(x + Math.round(Math.cos(g) * n), y + h - n, z + Math.round(Math.sin(g) * n), B.aglow_leaves); } set(x, y + h, z, B.aglow_leaves); break; }
    case 'a_umbrella': { const h = r.i(9, 16), R = r.i(3, 5); trunk(h, B.alog2); for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { const d = Math.hypot(i, k); if (d <= R + .3) { set(x + i, y + h - (d > R - 1 ? 1 : 0), z + k, B.aleaves); if (d < R - 1.5) set(x + i, y + h + 1, z + k, B.aleaves); } } break; }
    case 'a_spiral': { const h = r.i(8, 16); for (let i = 0; i < h; i++) { const a = i * .55, q = 1.6; set(x + Math.round(Math.cos(a) * q), y + i, z + Math.round(Math.sin(a) * q), B.alog2, 1); if (i % 4 === 3) set(x + Math.round(Math.cos(a) * 3), y + i, z + Math.round(Math.sin(a) * 3), B.aglow_leaves); } blob(x + Math.round(Math.cos(h * .55) * 1.6), y + h, z + Math.round(Math.sin(h * .55) * 1.6), 1.7, 1.4, B.aglow_leaves); break; }
    case 'a_crystal': { const c = [B.crystal_cyan, B.crystal_purple, B.crystal_orange, B.crystal_green][hash2(x >> 5, z >> 5, 3) & 3]; for (let q = 0; q < r.i(1, 4); q++) { const a = r.f(6.28), h = r.i(3, q ? 6 : 12), lx = Math.cos(a) * .3, lz = Math.sin(a) * .3; for (let i = -1; i < h; i++) { const X = x + Math.round(lx * i + Math.cos(a) * q * .8), Z = z + Math.round(lz * i + Math.sin(a) * q * .8); set(X, y + i, Z, c, 1); if (i < h * .55) { set(X + 1, y + i, Z, c, 1); set(X, y + i, Z + 1, c, 1); } } } break; }
    case 'a_coral': { const h = r.i(4, 8); trunk(h, B.alog); for (let i = 0; i < 5; i++) { const a = i * 1.256 + r.f(.5), by = r.i(2, h - 1); let px = x, pz = z, py = y + by; for (let s = 0; s < r.i(3, 6); s++) { if (s & 1) { px += Math.round(Math.cos(a)); pz += Math.round(Math.sin(a)); } else py++; set(px, py, pz, B.alog, 1); } blob(px, py + 1, pz, 1.4, 1.2, B.aleaves); } break; }
    case 'a_shroom': { const h = r.i(5, 11), R = r.i(3, 4); trunk(h, B.alog2); for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { const d = Math.hypot(i, k); if (d <= R + .3) { set(x + i, y + h, z + k, B.spore); if (d > R - .8) set(x + i, y + h - 1, z + k, B.aglow_leaves); if (d < R - 1.4) set(x + i, y + h + 1, z + k, B.spore); } } break; }
  }
  function vines(n, h, w) { const ids = [B.vine_N, B.vine_E, B.vine_S, B.vine_W]; for (let i = 0; i < n; i++) { const s = r.i(4), l = r.i(3, 8), y0 = r.i(2, h - 2); const [dx, dz] = [[0, w], [-1, 0], [0, -1], [w, 0]][s]; const ox = dx || r.i(w), oz = dz || r.i(w); for (let k = 0; k < l; k++) set(x + (dx ? dx : ox), y + y0 - k, z + (dz ? dz : oz), ids[s]); } }
}
export { growTree };
