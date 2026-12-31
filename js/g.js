// g.js — the shared game object, a tiny event bus and message helpers. No DOM, so the simulation can also run in tests.
export const G = { S: null, W: null, R: null, P: null, t: 0, dt: 0, paused: true, headless: false, set: { voices: 1, tts: 0, music: .5, sfx: .8, dist: 7, far: 1, crowd: 1, sens: 1, padSens: 1, rumble: 1, fov: 72, bob: 1, clouds: 1, scale: 1, invert: 0, hints: 1, particles: 1, shake: 1, mapB: 1 } };
// playing alone: nobody to ask, nobody to share with (net.js replaces these)
Object.assign(G, { pals: [], guest: 0, live: 0, ask: () => false, lead: () => true, take: () => true, ghost: () => { }, growFar: () => false }); const H = {}; export const on = (e, f) => { (H[e] = H[e] || []).push(f); return f; }; export const emit = (e, ...a) => { const l = H[e]; if (l) for (const f of l) f(...a); };
import { low } from './util.js';
// small message at the side of the screen. kind: info good bad war sci eco rare gold
export const toast = (txt, kind = 'info', o = {}) => { txt = low(txt); const S = G.S; if (S) { S.news.push([Math.round(S.t), kind, txt]); if (S.news.length > 160) S.news.shift(); } emit('toast', { txt, kind, ...o }); };
export const banner = (title, sub, o = {}) => emit('banner', { title: low(title), sub: low(sub), ...o });
export const PACES = { epic: { n: 'Epic', k: 1, d: 'The full journey. About 10 minutes to the Stone Age and 4 hours to the Modern Age.' }, quick: { n: 'Quick', k: 4, d: 'Everything happens four times faster. Modern Age in about an hour.' }, blitz: { n: 'Blitz', k: 12, d: 'Twelve times faster. See the whole story in about half an hour.' } };
export const pace = () => PACES[G.S?.pace || 'epic'].k;
