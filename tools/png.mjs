// tiny PNG writer for contact sheets (dev only)
import zlib from 'zlib'; import fs from 'fs';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
export function writePNG(file, w, h, rgba) { const h1 = Buffer.alloc(13); h1.writeUInt32BE(w, 0); h1.writeUInt32BE(h, 4); h1[8] = 8; h1[9] = 6; const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h1), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); }
export class Sheet { constructor(w, h, bg = [96, 110, 120]) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { this.d[i * 4] = bg[0]; this.d[i * 4 + 1] = bg[1]; this.d[i * 4 + 2] = bg[2]; this.d[i * 4 + 3] = 255; } }
  blit(src, sw, sh, x0, y0, s = 1) { for (let y = 0; y < sh * s; y++) for (let x = 0; x < sw * s; x++) { const o = ((y / s | 0) * sw + (x / s | 0)) * 4, a = src[o + 3] / 255, X = x0 + x, Y = y0 + y; if (X >= this.w || Y >= this.h || !a) continue; const p = (Y * this.w + X) * 4; for (let k = 0; k < 3; k++) this.d[p + k] = src[o + k] * a + this.d[p + k] * (1 - a); } }
  save(f) { writePNG(f, this.w, this.h, this.d); } }
