import { TEX } from '../js/blocks.js'; import { paintNamed, hasPainter } from '../js/textures.js'; import { Sheet } from './png.mjs';
const miss = TEX.filter(n => !hasPainter(n)); console.log('missing painters:', miss.join(' ') || 'none');
const S = 3, C = 16 * S + 4, N = 22, sh = new Sheet(N * C, Math.ceil(TEX.length / N) * C); const t0 = performance.now();
const OPQ = new Set(['grass_side', 'agrass_side']);
TEX.forEach((n, i) => { let d = paintNamed(n); if (n.startsWith('win') || OPQ.has(n) || n === 'rose_window' || n === 'clock') { d = d.slice(); for (let k = 3; k < 1024; k += 4) d[k] = 255; } if (/grass_top|tallgrass|fern$|_leaves|vine|bigleaf|grass_side/.test(n) && !/cherry|maple|fruit/.test(n)) { const s = d; d = d.slice(); const raw = paintNamed(n); for (let k = 0; k < 1024; k += 4) { if (OPQ.has(n) && raw[k + 3] > 128) continue; d[k] *= .5; d[k + 1] *= .85; d[k + 2] *= .33; } } sh.blit(d, 16, 16, (i % N) * C + 2, Math.floor(i / N) * C + 2, S); });
console.log('painted in', performance.now() - t0); sh.save(process.argv[2] || 'blocks.png');
