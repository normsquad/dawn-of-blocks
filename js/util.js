// util.js — math, random, noise. Shared by the page and the terrain worker (no DOM here).
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz); // the distance squared
export const sign = Math.sign;

export function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 16)) >>> 0;
}
export const rnd2 = (x, y, s) => hash2(x, y, s) / 4294967296;
export function hash3(x, y, z, s) { return hash2(hash2(x, y, s) | 0, z, s ^ 0x5bd1e995); }
export const rnd3 = (x, y, z, s) => hash3(x, y, z, s) / 4294967296;
export function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export class RNG {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() { let t = this.s += 0x6D2B79F5; this.s >>>= 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  f(a = 1, b) { return b === undefined ? this.next() * a : a + this.next() * (b - a); }
  i(a, b) { return b === undefined ? Math.floor(this.next() * a) : a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = this.i(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
}
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randi = (a, b) => b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const chance = p => Math.random() < p;

// --- gradient noise -------------------------------------------------------
const G3 = new Float32Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);
const G2 = new Float32Array(32); for (let i = 0; i < 16; i++) { G2[i * 2] = Math.cos(i / 16 * TAU) * 1.42; G2[i * 2 + 1] = Math.sin(i / 16 * TAU) * 1.42; }
export class Noise {
  constructor(seed) {
    const r = new RNG(seed), p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = r.i(i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
    this.p = new Uint8Array(512); this.m12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { this.p[i] = p[i & 255]; this.m12[i] = (p[i & 255] % 12) * 3; }
  }
  n2(x, y) {
    const p = this.p, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = p[X] + Y, b = p[X + 1] + Y;
    const g = (h, fx, fy) => { h = (h & 15) << 1; return G2[h] * fx + G2[h + 1] * fy; };
    const x0 = g(p[a], xf, yf), x1 = g(p[b], xf - 1, yf), y0 = g(p[a + 1], xf, yf - 1), y1 = g(p[b + 1], xf - 1, yf - 1);
    const l0 = x0 + (x1 - x0) * u, l1 = y0 + (y1 - y0) * u;
    return l0 + (l1 - l0) * v;
  }
  n3(x, y, z) {
    const p = this.p, m = this.m12, xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi, X = xi & 255, Y = yi & 255, Z = zi & 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10), w = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const g = (h, a, b, c) => G3[h] * a + G3[h + 1] * b + G3[h + 2] * c;
    const x00 = g(m[AA], xf, yf, zf), x10 = g(m[BA], xf - 1, yf, zf), x01 = g(m[AB], xf, yf - 1, zf), x11 = g(m[BB], xf - 1, yf - 1, zf);
    const y00 = g(m[AA + 1], xf, yf, zf - 1), y10 = g(m[BA + 1], xf - 1, yf, zf - 1), y01 = g(m[AB + 1], xf, yf - 1, zf - 1), y11 = g(m[BB + 1], xf - 1, yf - 1, zf - 1);
    const a = x00 + (x10 - x00) * u, b = x01 + (x11 - x01) * u, c = y00 + (y10 - y00) * u, d = y01 + (y11 - y01) * u;
    const e = a + (b - a) * v, f = c + (d - c) * v;
    return e + (f - e) * w;
  }
  fbm(x, y, oct = 3) { let a = 1, s = 0, t = 0; for (let i = 0; i < oct; i++) { s += this.n2(x, y) * a; t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; }
}

// --- colour helpers ---------------------------------------------------------
export const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export function hsl(h, s, l) { // h 0..360, s,l 0..1 -> [r,g,b] 0..255
  h = mod(h, 360) / 360; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = mod(t, 1); return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
export const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
export const pack565 = c => ((clamp(c[0] | 0, 0, 255) >> 3) << 11) | ((clamp(c[1] | 0, 0, 255) >> 2) << 5) | (clamp(c[2] | 0, 0, 255) >> 3);

// --- number formatting --------------------------------------------------------
export function fmt(n) {
  n = Math.floor(n); const a = Math.abs(n);
  if (a < 10000) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (a < 1e6) return (n / 1e3).toFixed(a < 1e5 ? 1 : 0) + 'K';
  if (a < 1e9) return (n / 1e6).toFixed(a < 1e7 ? 2 : a < 1e8 ? 1 : 0) + 'M';
  return (n / 1e9).toFixed(2) + 'B';
}
export const fmtTime = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
// "...joined The Red Hands" reads better as "...joined the Red Hands"
export const low = s => typeof s === 'string' ? s.replace(/([a-z0-9,] )The (?=[A-Z])/g, '$1the ') : s;
export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// --- mat4 (column major) ---------------------------------------------------------
export function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far); out.fill(0);
  out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf; return out;
}
export function viewMatrix(out, x, y, z, yaw, pitch, roll = 0) { // world -> eye, looking along yaw/pitch
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  // basis: right, up, back
  let rx = cy, ry = 0, rz = -sy; const fx = -sy * cp, fy = sp, fz = -cy * cp;
  let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); const a = rx * c + ux * s, b = ry * c + uy * s, d = rz * c + uz * s; ux = ux * c - rx * s; uy = uy * c - ry * s; uz = uz * c - rz * s; rx = a; ry = b; rz = d; }
  out[0] = rx; out[4] = ry; out[8] = rz; out[12] = -(rx * x + ry * y + rz * z);
  out[1] = ux; out[5] = uy; out[9] = uz; out[13] = -(ux * x + uy * y + uz * z);
  out[2] = -fx; out[6] = -fy; out[10] = -fz; out[14] = fx * x + fy * y + fz * z;
  out[3] = 0; out[7] = 0; out[11] = 0; out[15] = 1; return out;
}
export function mul4(out, a, b) {
  for (let c = 0; c < 4; c++) { const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r] * b0 + a[4 + r] * b1 + a[8 + r] * b2 + a[12 + r] * b3; }
  return out;
}
export function invert4(out, a) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = a;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!d) return out; d = 1 / d;
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
  return out;
}
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const turnTo = (a, b, max) => { const d = angDiff(a, b); return a + clamp(d, -max, max); };
