// itemart.js — finished 16x16 pictures for every item (flat icons from templates, blocks as little isometric cubes).
import { ITEMS } from './items2.js'; import { drawIcon } from './icons2.js'; import { isoRender } from './iso.js'; import { blocks, B, SHAPE, SH, LAYERS, BASE_LAYERS, TINT, BOXES, TEX } from './blocks.js'; import { paintNamed } from './textures.js';
const cache = new Map(), layer = l => { let t = cache.get(l); if (!t) cache.set(l, t = paintNamed(TEX[l], 0)); return t; };
const shrink = (s, w, h, W) => { // nearest-ish area sample keeps the chunky look
  const o = new Uint8ClampedArray(W * W * 4), k = Math.max(w, h) / W, ox = (W - w / k) / 2, oy = (W - h / k) / 2; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0, n = 0, m = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const X = Math.floor((x - ox + (i + .5) / 3) * k), Y = Math.floor((y - oy + (j + .5) / 3) * k); m++; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = (Y * w + X) * 4; if (s[q + 3] < 128) continue; r += s[q]; g += s[q + 1]; b += s[q + 2]; n++; } const p = (y * W + x) * 4; if (n >= m * .45) { o[p] = r / n; o[p + 1] = g / n; o[p + 2] = b / n; o[p + 3] = 255; } } return o;
};
const FLAT = new Set([SH.CROSS, SH.CROP]);
export function blockIcon(id, S = 32) { // S px square
  const T = [.5, .85, .33], s = SHAPE[id]; if (FLAT.has(s) || /^(ladder|vine|pane|web|carpet)/.test(blocks[id].name) && !blocks[id].name.startsWith('carpet')) { const t = layer(LAYERS[id * 6]), o = new Uint8ClampedArray(S * S * 4), f = S / 16, tn = TINT[id]; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const q = (((y / f) | 0) * 16 + ((x / f) | 0)) * 4, p = (y * S + x) * 4; for (let k = 0; k < 3; k++) o[p + k] = t[q + k] * (tn ? T[k] : 1); o[p + 3] = t[q + 3] > 100 ? 255 : 0; } return o; }
  const r = isoRender({ w: 1, h: 1, d: 1, get: () => id }, layer, S * .46, { tint: T }); return shrink(r.d, r.w, r.h, S);
}
export const itemIcon = (it, S = 16) => it.cat === 'block' || (it.place && !it.tpl) ? blockIcon(it.place, S) : drawIcon(it.k, it.tpl, it.cols);
