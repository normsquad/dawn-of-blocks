// achieve.js — 50 achievements. They belong to the player, not to one saved game, and are earned in every game except sandbox games.
import { G, on, emit, toast } from './g.js'; import { h, btn, icon, meter } from './ui.js'; import { owned, ownPct } from './diplo.js'; import { I } from './items2.js';
// what this game has counted since it began: a story that starts in a later age does not get the older achievements for free
const A = () => G.S.ach || (G.S.ach = {}), n = k => (G.S.stats[k] || 0) - (A().b?.[k] || 0), made = k => !!(G.S.made?.[k] || G.S.stats.made?.[k]), era = e => G.S.era >= e && (A().era || 0) < e, pop = v => G.S.pop >= v && (A().pop || 0) < v, up = k => { if (G.S) A()[k] = (A()[k] || 0) + 1; }, c = k => A()[k] || 0, has = k => !!G.inv && G.inv.count(k) > 0;
const beaten = () => Object.keys(G.S.stats.bosses || {}).length - (A().bo || 0);
export const GROUPS = ['First days', 'Your people', 'Wild animals', 'War and peace', 'Out and about', 'New worlds'];
export const LIST = [ // key, group, name, how, picture, done?, how far [now, goal]
  ['wood', 0, 'Punching wood', 'Break a tree with your bare hands.', 'stick', () => n('wood') >= 1],
  ['bench', 0, 'Tools of the trade', 'Craft a workbench.', 'workbench', () => made('workbench')],
  ['friend', 0, 'Not alone anymore', 'Invite the first person to your tribe.', 'berries', () => n('recruits') >= 1],
  ['hut', 0, 'A roof over your head', 'Build a hut.', 'hut_kit', () => n('huts') >= 1],
  ['eat', 0, 'Always hungry', 'Eat 50 times.', 'cooked_meat', () => [n('eaten'), 50]],
  ['dig', 0, 'Digging holes', 'Break 1,000 blocks.', 'stone_pickaxe', () => [n('mined'), 1000]],
  ['place', 0, 'Block by block', 'Place 500 blocks.', 'torch', () => [n('placed'), 500]],
  ['craft', 0, 'Busy hands', 'Craft 100 times.', 'stone_axe', () => [n('crafted'), 100]],
  ['shiny', 0, 'Shiny!', 'Get a diamond.', 'diamond', () => has('diamond')],
  ['farm', 0, 'Green fingers', 'Plant 30 crops or trees.', 'seeds', () => [n('planted'), 30]],
  ['memory', 0, 'It is all in my head', "Craft the Maker's Memory Stone.", 'bench_memory', () => made('bench_memory')],
  ['pop100', 1, 'A real tribe', 'Lead 100 people.', 'fiber', () => pop(100)],
  ['stone', 1, 'Ooga booga', 'Enter the Stone Age.', 'stone_sword', () => era(1)],
  ['pop10k', 1, 'So many names', 'Lead 10,000 people.', 'bread', () => pop(1e4)],
  ['medieval', 1, 'Knights and castles', 'Enter the Medieval Era.', 'iron_sword', () => era(3)],
  ['modern', 1, 'Lights on', 'Enter the Modern Age.', 'binoculars', () => era(5)],
  ['pop1m', 1, 'One million', 'Lead 1,000,000 people.', 'royal_crown', () => pop(1e6)],
  ['wonder', 1, 'They will remember us', 'Finish a wonder.', 'ruby', () => c('wonder') >= 1],
  ['favour', 1, 'Good neighbour', 'Do 10 favours for your people.', 'honey_berries', () => [n('favours'), 10]],
  ['donate', 1, 'Sharing is caring', 'Give 500 things to your tribe.', 'gold_nugget', () => [n('donated'), 500]],
  ['bell', 1, 'Better safe than sorry', 'Get through a disaster without losing anybody.', 'bell', () => c('safe') >= 1],
  ['party', 1, 'Party time', 'Your people celebrate a festival.', 'drum', () => c('party') >= 1],
  ['tame', 2, 'Best friend', 'Tame an animal.', 'bone', () => n('tamed') >= 1],
  ['trex', 2, 'Who is a good boy?', 'Tame a Tyrannosaurus Rex.', 'dino_bone', () => c('trex') >= 1],
  ['zoo', 2, 'My own zoo', 'Tame 15 animals.', 'apple', () => [n('tamed'), 15]],
  ['ride', 2, 'Giddy up', 'Ride an animal.', 'saddle', () => n('rode') >= 1],
  ['gold', 2, 'Golden friend', 'Tame a golden animal.', 'golden_apple', () => c('gold') >= 1],
  ['book', 2, 'Animal expert', 'Look at 60 kinds of animals.', 'book', () => [Object.keys(G.S.seenA || {}).length, 60]],
  ['boss', 2, 'Big trouble', 'Defeat a boss.', 'fang', () => beaten() >= 1],
  ['boss10', 2, 'Legend of the wild', 'Defeat 10 different bosses.', 'medal_gold', () => [beaten(), 10]],
  ['raid', 3, 'Not today!', 'Beat raiders who attack your people.', 'iron_shield', () => n('raidsWon') >= 1],
  ['win', 3, 'More land', 'Win a region from another nation.', 'medal_bronze', () => n('won') >= 1],
  ['treaty', 3, 'Shake on it', 'Sign a treaty.', 'treaty', () => n('treaties') >= 1],
  ['ally', 3, 'Friends everywhere', 'Have 3 allies at the same time.', 'letter', () => [G.S.rivals.filter(v => v.alive && v.st === 'ally').length, 3]],
  ['join', 3, 'Come and join us', 'Another nation joins yours peacefully.', 'royal_crown', () => c('join') >= 1],
  ['home', 3, 'King of the island', 'Own the whole Home Island.', 'map_item', () => c('isl0') >= 1],
  ['peace', 3, 'Win without a war', 'Own the whole Home Island and never declare war.', 'emerald', () => c('calm') >= 1],
  ['world', 3, 'The whole world', 'Own all three islands.', 'champion_trophy', () => c('isl2') >= 1],
  ['find', 4, 'What is that?', 'Explore a ? on the minimap.', 'amber', () => n('finds') >= 1],
  ['find15', 4, 'Nothing left to find', 'Explore 15 strange places.', 'spyglass', () => [n('finds'), 15]],
  ['treasure', 4, 'X marks the spot', 'Dig up a treasure.', 'treasure_map', () => n('treasures') >= 1],
  ['walk', 4, 'Sore feet', 'Walk 20,000 blocks.', 'bear_claws', () => [Math.floor(n('walked')), 20000]],
  ['sail', 4, 'Across the sea', 'Set foot on the Great Island.', 'compass', () => c('sea') >= 1],
  ['drive', 4, 'Watch the road', 'Drive a vehicle.', 'engine', () => n('drove') >= 1],
  ['fly', 4, 'Look, no wings!', 'Fly something.', 'parachute', () => n('flew') >= 1],
  ['photo', 4, 'Say cheese', 'Take 10 photos.', 'camera', () => [n('photos'), 10]],
  ['pals', 4, 'Better together', 'Play in one world with a friend.', 'cooked_fish', () => c('pals') >= 1],
  ['space', 5, 'Goodbye, Earth', 'Land on a new world.', 'plasma_rifle', () => c('space') >= 1],
  ['alien', 5, 'We come in peace', 'Meet 25 alien species.', 'scanner', () => [G.S.planet ? n('seenA') : 0, 25]],
  ['end', 5, 'A new dawn', 'Own the whole new world.', 'medal_silver', () => !!G.S.planet && !!G.S.won],
];
// --- what is earned -----------------------------------------------------------------------------------------------------------------------------------
const K0 = 'dawn-of-blocks:ach', rd = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } }; let K = K0, got = rd(K); const keep = () => { try { localStorage.setItem(K, JSON.stringify(got)); } catch { } };
/** Whose achievements these are: '' = nobody is signed in. Somebody who signs in takes along what was earned here without an account. */
export function achUse(id, bring) { const g = bring ? rd(K0) : {}; K = id ? K0 + ':' + id : K0; got = rd(K); if (id && bring) { achMix(g); keep(); try { localStorage.removeItem(K0); } catch { } } } export const achMine = () => ({ ...got }), achMix = o => { let n = 0; for (const a of LIST) { const t = o?.[a[0]]; if (typeof t === 'number' && t > 0 && !(got[a[0]] <= t)) { got[a[0]] = t; n = 1; } } if (n) keep(); };
export const count = () => LIST.filter(a => got[a[0]]).length, earned = k => !!got[k]; const look = a => { try { const r = a[5](); return Array.isArray(r) ? [r[0] >= r[1], Math.max(0, Math.min(r[0], r[1])), r[1]] : [!!r]; } catch { return [false]; } };
/** The first look at a story: remember what it was given for free, so that only what is played counts. */
export function achStart(jumped) { const S = G.S; S.ach = {}; if (!jumped) return; const b = {}; for (const k in S.stats) if (typeof S.stats[k] === 'number' && S.stats[k]) b[k] = S.stats[k]; S.ach = { b, era: S.era, pop: S.pop }; }
function give(a, quiet) { if (got[a[0]]) return; got[a[0]] = Date.now(); keep(); if (quiet) return; toast(`Achievement ${count()} of ${LIST.length}: ${a[2]}${/[.!?]$/.test(a[2]) ? '' : '.'} ${a[3]}`, 'ach', { item: a[4] }); emit('achieved', a); }
let t = 0, first = 0; on('begin', () => { t = -2; first = 1; const S = G.S; if (!S.ach) S.ach = { war: S.stats.wars || 0 }; });
export function tickAchieve(dt) { t += dt; if (t < 1) return; t = 0; const S = G.S; if (S.sandbox) return; const q = []; for (const a of LIST) if (!got[a[0]] && !(G.guest && a[1] % 2) && look(a)[0]) q.push(a); /* a visitor did not build this nation */ if (first && q.length > 3) { for (const a of q) give(a, 1); toast(`You earned ${q.length} achievements in this story already. See them in the menu (Esc).`, 'ach', { icon: 'champion_trophy' }); } else for (const a of q) give(a); first = 0; if (!S.planet) { const w = A(); if (!w.isl0 && ownPct(0) >= 1 && (w.era || 0) < 4) { w.isl0 = 1; if (!w.war) w.calm = 1; } if (!w.isl2 && [0, 1, 2].every(i => ownPct(i) >= 1)) w.isl2 = 1; if (!w.sea && S.stats.isl1 && (w.era || 0) < 4) w.sea = 1; if (!w.wonder && Object.values(S.blds).some(b => !b.o && b.p >= 1 && !b.keep && G.bsize(b.b) === 2 && G.bcat(b.b) === 'cult')) w.wonder = 1; } }
on('war', (v, by) => { if (!by) up('war'); }); on('disEnd', (k, dead) => { if (!dead) up('safe'); }); on('festival', () => up('party')); on('fall', (v, joined) => { if (joined) up('join'); }); on('planet', () => { if (!G.quiet) up('space'); }); on('landed', () => up('space')); on('pals', () => { if (G.S) { up('pals'); const a = LIST.find(x => x[0] === 'pals'); give(a); } });
on('tamed', e => { if (/^tyrannosaurus/.test(e.sp.k)) up('trex'); if (e.gold) up('gold'); });
// --- the page -------------------------------------------------------------------------------------------------------------------------------------------
export function achPage() { const live = G.S && !G.S.sandbox && !G.guest; return [h('div', { style: 'flex:none' }, meter(count() / LIST.length, 'gold', `${count()} of ${LIST.length}`)), G.S?.sandbox ? h('div.dim', null, 'Sandbox games do not count.') : null, h('div.scroll.col.g2.grow', { style: 'min-height:0' }, GROUPS.map((g, i) => [h('div', { style: 'font-size:1.25rem' }, g), h('div.achs', null, LIST.filter(a => a[1] === i).map(a => { const on = got[a[0]], p = !on && live ? look(a) : null; return h('div.card.ach' + (on ? '.on' : ''), null, icon(I[a[4]] ? a[4] : 'book', 'l'), h('div.col.grow', null, h('div', null, a[2]), h('div.dim', null, a[3]), p && p[2] ? h('div.dim', null, `${p[1].toLocaleString()} / ${p[2].toLocaleString()}`) : null)); }))]))]; }
