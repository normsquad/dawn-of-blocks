// bldtex.js — every building gets its own wall, roof and crest texture, painted here from its material + colour + name seed. No DOM.
import { Tex, MAT } from './textures.js';
import { RNG, hashStr, hex, mulc, mixc, hsl, clamp } from './util.js';
import { BUILDINGS } from './buildings.js';
import { DYES } from './blocks.js';

const W = [255, 255, 255];
const EXTRA = {
  wool(t, c) { t.blot([.84, .94, 1.02, 1.1].map(k => mulc(c, k)), { cx: 2, mix: .4 }); for (let i = 0; i < 16; i++) { t.mul(i, 15, .85); if (i & 1) t.mul(i, 0, 1.12); } },
  girder(t, c) { t.each((x, y) => { const a = Math.abs(x - y) < 2 || Math.abs(15 - x - y) < 2 || x < 2 || x > 13 || y < 2 || y > 13; t.set(x, y, a ? mulc(c, x < 2 || y < 2 ? 1.1 : .92) : mulc(c, .28)); }); },
  glassroof(t, c) { t.each((x, y) => { const e = x % 8 === 7 || y % 8 === 7; t.set(x, y, e ? [214, 220, 224] : mulc(c, 1 + ((x + y) % 8 === 2 ? .3 : 0) - (y & 7) * .02)); }); },
  gable(t, c) { MAT.plaster(t, c); },
};
const DEFW = [['mud:96704a', 'wattle:98784c', 'hide:a88058'], ['cobble:8a8a86', 'logs:7a5a36'], ['adobe:d0a878', 'plaster:e8dcc4'], ['timber:e0d4b4', 'stonebrick:90908a'], ['brick:a05040', 'siding:d8d0bc'], ['panel:d8dce0', 'concrete:b0b0ac'], ['hull:d8dee4', 'hex:b8c4d0']];
const DEFR = [['thatch:c0a050'], ['thatch:b49848'], ['terracotta:b86040'], ['shingle:6c4434'], ['shingle:4c5058'], ['tar:505458'], ['hull:7090b0']];
export function matSpec(b, k) { const s = (k ? b.o.R : b.o.W) || (k ? DEFR : DEFW)[b.era][b.i % (k ? 1 : 2)]; const [m, c] = s.split(':'), [col, v] = (c || '888888').split('/'); return { m, c: hex(parseInt(col, 16)), v }; }

// seeded variation so that no two buildings share a texture
function options(m, r, c, v) {
  const o = {}; switch (m) {
    case 'planks': o.bh = r.pick([4, 4, 8]); o.vert = r.chance(.35); break; case 'cobble': o.n = r.pick([3, 4, 4, 5]); o.gap = r.f(.46, .62); break;
    case 'stonebrick': [o.bw, o.bh] = r.pick([[8, 8], [16, 8], [8, 4], [16, 8]]); o.gap = r.f(.56, .7); break; case 'brick': o.mort = mixc([172, 164, 154], mulc(c, .55), r.f(0, .8)); break; case 'ashlar': o.gap = r.f(.6, .74); break;
    case 'timber': o.v = r.i(6); o.wood = mulc(r.pick([[90, 60, 34], [70, 46, 28], [54, 38, 30], [112, 74, 42]]), r.f(.9, 1.1)); break; case 'siding': o.h = r.pick([4, 4, 2, 8]); break; case 'corrugated': o.horiz = r.chance(.3); o.rust = r.chance(.35); break; case 'concrete': o.seam = r.chance(.7); break;
    case 'tile': o.s = r.pick([4, 4, 8, 2]); if (r.chance(.4)) o.c2 = mulc(c, r.pick([.8, 1.15])); o.grout = r.chance(.5) ? [236, 236, 232] : undefined; break; case 'hull': o.accent = hsl(r.f(360), r.f(.5, .9), .52); o.ay = r.pick([3, 4, 11, 12]); o.two = r.chance(.3); o.vent = r.chance(.3); break;
    case 'shingle': o.h = r.pick([4, 4, 8]); o.w = r.pick([4, 4, 8]); o.round = r.chance(.5); break; case 'panel': o.x = r.pick([7, 7, 15, 3]); break; case 'woven': o.c2 = mulc(c, r.f(.58, .8)); break;
    case 'curtain': { const F = { 1: [mixc(c, W, .6), 4, 8], 2: [[64, 70, 78], 8, 8], 3: [mixc(mulc(c, .5), [40, 40, 44], .3), 4, 8], 4: [[232, 240, 232], 8, 8], 5: [[226, 230, 232], 16, 8], 6: [[208, 212, 214], 2, 16], 7: [[232, 238, 244], 8, 16] }[v] || [[70, 76, 84], 8, 8]; o.frame = F[0]; o.pw = F[1]; o.ph = F[2]; break; }
  } return o;
}
const BAND = { // little per-era wall ornaments
  0: (t, r, c) => { const p = r.pick([[196, 72, 40], [240, 232, 210], [40, 30, 26], [220, 150, 50]]), k = r.i(5); if (k === 0) for (let x = 0; x < 16; x += 2) t.set(x, 7 + (x >> 1 & 1), mixc(t.get(x, 7), p, .8)); else if (k === 1) for (const [x, y] of [[4, 4], [5, 3], [6, 4], [11, 10], [12, 9], [13, 10]]) t.set(x, y, mixc(t.get(x, y), p, .75)); else if (k === 2) for (let x = 0; x < 16; x++) t.set(x, 3 + Math.abs((x % 8) - 4), mixc(t.get(x, 5), p, .7)); else if (k === 3) for (let y = 2; y < 14; y += 3) t.set(8, y, mixc(t.get(8, y), p, .8)); },
  2: (t, r, c) => { const p = r.pick([[180, 60, 44], [52, 96, 160], [216, 168, 60], [60, 130, 110]]), k = r.i(5); if (k === 0) for (let x = 0; x < 16; x++) { t.set(x, 0, p); t.set(x, 2, mulc(p, .8)); } else if (k === 1) for (let x = 0; x < 16; x++) { const q = x % 8; if (q < 6) t.set(x, 1, p); if (q === 0 || q === 5) { t.set(x, 2, p); t.set(x, 3, p); } if (q > 1 && q < 6) t.set(x, 4, p); } else if (k === 2) for (let x = 0; x < 16; x++) t.set(x, 13 + (x >> 1 & 1), p); },
  4: (t, r, c) => { if (r.chance(.4)) { const p = mixc(c, W, .55); for (let x = 0; x < 16; x++) { t.set(x, 0, p); t.set(x, 1, mulc(p, .8)); } } },
  5: (t, r, c) => { if (r.chance(.3)) { const p = hsl(r.f(360), .6, .5); for (let x = 0; x < 16; x++) t.set(x, 14, p); } },
};
const paintMat = (t, m, c, o) => (MAT[m] || EXTRA[m] || MAT.plaster)(t, c, o);

export function paintBuilding(i, k) { // k: 0 wall, 1 roof, 2 crest -> Uint8ClampedArray(1024)
  const b = BUILDINGS[i], seed = hashStr(b.name + '|' + k), t = new Tex(seed), r = new RNG(seed ^ 0x77); if (k < 2) {
    const s = matSpec(b, k), c = s.c.map(v => clamp(v * r.f(.97, 1.03), 0, 255)); paintMat(t, s.m, c, options(s.m, r, c, s.v)); if (!k && BAND[b.era] && s.m !== 'curtain') BAND[b.era](t, r, c); if (s.m !== 'curtain') { const x = r.i(2, 13), y = r.i(2, 13), q = r.f(.86, .94); t.mul(x, y, q); t.mul(15 - x, (y + 5) & 15, q); if (k) t.jitter(.025); for (let a = 3; a < 1024; a += 4) t.d[a] = 255; } return t.d;
  }
  crest(t, r, b); return t.d;
}
const CATC = { home: 40, food: 95, work: 24, sci: 205, mil: 2, cult: 285, trade: 48, civic: 218 };
function crest(t, r, b) {
  const e = b.era, h = CATC[b.cat] + r.f(-14, 14), fg = hsl(h, .72, e >= 5 ? .6 : .52), fg2 = hsl(h + r.pick([40, -40, 150, 180]), .6, e >= 5 ? .66 : .7); let bg, rim;
  if (e === 0) { MAT.hide(t, [206, 170, 118]); bg = null; rim = [226, 214, 184]; } else if (e === 1) { MAT.stonebrick(t, [150, 148, 142], { bw: 16, bh: 16 }); rim = [92, 90, 86]; } else if (e === 2) { MAT.marble(t, [226, 214, 184]); rim = [212, 164, 56]; } else if (e === 3) { MAT.planks(t, [104, 70, 42], { bh: 4, vert: true }); rim = [52, 44, 40]; } else if (e === 4) { MAT.rivet(t, [58, 50, 46]); rim = [204, 160, 78]; } else if (e === 5) { t.rect(0, 0, 15, 15, [22, 24, 30], 255); rim = [120, 126, 134]; } else { t.rect(0, 0, 15, 15, [18, 26, 44], 255); rim = [206, 216, 226]; }
  for (let q = 0; q < 16; q++) { t.set(q, 0, mulc(rim, 1.08)); t.set(0, q, mulc(rim, 1.02)); t.set(q, 15, mulc(rim, .7)); t.set(15, q, mulc(rim, .76)); } const a = e >= 5 ? 40 : 255;
  if (e === 3) { const f = hsl(h + 180, .35, .3); for (let y = 2; y < 14; y++) { const wd = y < 8 ? 5 : Math.max(0, 5 - (y - 7) * .85); for (let x = 0; x < 16; x++) if (Math.abs(x - 7.5) <= wd + .6) t.set(x, y, x < 8 ? f : mulc(f, 1.35)); } }
  let ok = 0; for (let tries = 0; tries < 9 && ok < 11; tries++) { ok = 0; const cells = []; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { const on = r.chance(.56); cells.push(on ? (r.chance(.25) ? 2 : 1) : 0); if (on) ok++; } if (ok < 6 || ok > 12) { ok = 0; continue; } ok = 11; cells.forEach((q, i) => { if (!q) return; const x = i % 3, y = (i / 3) | 0, c = q === 2 ? fg2 : fg; for (const X of x === 2 ? [2] : [x, 4 - x]) t.rect(3 + X * 2, 3 + y * 2, 4 + X * 2, 4 + y * 2, c, a); }); }
  if (e >= 5) for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) if (y % 4 === 3 && t.alpha(x, y) === 255) t.set(x, y, [30, 34, 44]);
}
export { DYES };
