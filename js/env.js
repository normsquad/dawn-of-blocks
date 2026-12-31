// env.js — sky colours, light and fog for a time of day, weather and planet.
import { clamp, smooth, mixc, TAU } from './util.js';
const PAL = [
  { zen: [.33, .56, 1], hor: [.70, .85, 1], nz: [.012, .018, .06], nh: [.045, .07, .16], dusk: [1, .46, .16], cloud: [1, 1, 1], fog: [.09, .22, .62] },
  { zen: [.42, .22, .62], hor: [.96, .62, .60], nz: [.05, .012, .09], nh: [.20, .07, .24], dusk: [1, .35, .55], cloud: [1, .84, .92], fog: [.34, .14, .42] },
];
// t: 0..1 (0 midnight, .25 sunrise, .5 noon). w: {rain, dark, red, dust}
export function dayEnv(e, t, planet, w, view, phase) {
  const P = PAL[planet ? 1 : 0], a = (t - .25) * TAU, sy = Math.sin(a), sx = Math.cos(a), n = Math.hypot(sx, sy, .28); e.sun = [sx / n, sy / n, .28 / n]; e.moon = [-sx / n, -sy / n, -.2 / n]; const ml = Math.hypot(...e.moon); e.moon = e.moon.map(v => v / ml);
  const day = smooth(-.13, .2, sy), dusk = clamp(1 - Math.abs(sy) / .3, 0, 1) * smooth(-.3, -.02, sy + .08), rain = w.rain || 0, dark = w.dark || 0; let zen = mixc(P.nz, P.zen, day), hor = mixc(P.nh, P.hor, day); hor = mixc(hor, [.98, .62, .42], dusk * .45); zen = mixc(zen, [.40, .34, .60], dusk * .3);
  const gray = .30 * day + .05; zen = mixc(zen, [gray, gray * 1.03, gray * 1.1], rain * .8); hor = mixc(hor, [gray * 1.35, gray * 1.38, gray * 1.42], rain * .8); if (dark) { zen = zen.map(v => v * (1 - dark * .92)); hor = mixc(hor, [.36, .16, .1], dark * .85); } if (w.red) { zen = mixc(zen, [.22, .02, .02], w.red); hor = mixc(hor, [.62, .12, .06], w.red); } if (w.dust) { zen = mixc(zen, [.66, .5, .3], w.dust * .85); hor = mixc(hor, [.76, .6, .38], w.dust * .92); }
  e.zen = zen; e.hor = hor; e.glow = P.dusk.map(v => v * (dusk * .9 + day * .12) * (1 - rain) * (1 - dark)); let L = mixc([.17, .215, .36], [1, 1, .985], day); L = mixc(L, [1, .74, .55], dusk * .5 * smooth(-.05, .2, sy + .1)); if (planet) L = mixc(L, [1, .82, .95], .3); const k = (1 - rain * .28) * (1 - dark * .55); e.skyL = L.map(v => v * k); if (w.red) e.skyL = mixc(e.skyL, [.8, .3, .24], w.red * .6); if (w.flash) e.skyL = mixc(e.skyL, [1.3, 1.3, 1.5], w.flash);
  e.day = day; e.night = clamp(1 - day * 1.25 + dark * .5, 0, 1); e.stars = clamp(1 - day * 1.6, 0, 1) * (1 - rain) + dark * .5; e.phase = phase; e.alien = planet ? 1 : 0; e.rain = rain; const c = .18 + .82 * day; e.cloud = [P.cloud[0] * c * (1 - rain * .45), P.cloud[1] * c * (1 - rain * .43), P.cloud[2] * (c + .03) * (1 - rain * .4), .8]; if (dusk > 0) { e.cloud[0] += dusk * .16; e.cloud[2] -= dusk * .12; }
  const far = view.lod > 0 ? view.lod : view.r * 16; e.fog = view.under === 1 ? [0, 1, 1, .055] : view.under === 2 ? [0, 1, 1, .5] : [far * .5 * (1 - rain * .5), far * (1 - rain * .3), 0, .00005 + (w.dust || 0) * .035 + rain * .0009 + (w.fog || 0) * .03]; e.fogC = view.under === 2 ? [.75, .22, .04] : P.fog.map(v => v * (.25 + .75 * day) + .02);
  return e;
}
