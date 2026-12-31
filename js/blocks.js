// blocks.js — every block type: shape, textures (by name), light, hardness, drops. Shared with the worker (no DOM).
export const CW = 16, CH = 160, SEA = 48;
export const FACE = { N: 0, S: 1, W: 2, E: 3, T: 4, B: 5 };
export const SH = { AIR: 0, CUBE: 1, CROSS: 2, BOXES: 3, LIQUID: 4, CROP: 5, FENCE: 6 };
export const FL = { CUT: 1, TMASK: 2, SWAY: 4, GLOW: 8 };       // per-vertex flags used by the shader
export const DYES = { white: 0xe4e6e2, lgray: 0xa0a29c, gray: 0x4c5254, black: 0x22222a, brown: 0x7c5030, red: 0xb03028, orange: 0xe87a20, yellow: 0xf2c838, lime: 0x7cc228, green: 0x587820, cyan: 0x189494, lblue: 0x46a8d8, blue: 0x3a48a8, purple: 0x8238ac, magenta: 0xbc4cb4, pink: 0xee8cac };
export const DYE_NAMES = Object.keys(DYES);
export const WOODS = ['oak', 'birch', 'pine', 'jungle', 'acacia', 'palm', 'redwood', 'cherry', 'maple', 'willow'];
const WL = { oak: 'Oak', birch: 'Birch', pine: 'Pine', jungle: 'Jungle', acacia: 'Acacia', palm: 'Palm', redwood: 'Redwood', cherry: 'Cherry', maple: 'Maple', willow: 'Willow' };

export const TEX = []; const texIdx = new Map();
export const tex = n => { let i = texIdx.get(n); if (i === undefined) { i = TEX.length; TEX.push(n); texIdx.set(n, i); } return i; };
export const blocks = []; export const B = {};
const MAXID = 8192;
export const SHAPE = new Uint8Array(MAXID), SOLID = new Uint8Array(MAXID), OPAQUE = new Uint8Array(MAXID), LIGHT = new Uint8Array(MAXID), ATTEN = new Uint8Array(MAXID), TINT = new Uint8Array(MAXID), FLAGS = new Uint8Array(MAXID), TRANS = new Uint8Array(MAXID);
export const LAYERS = new Uint16Array(MAXID * 6), ROT = new Uint16Array(MAXID), BOXES = new Array(MAXID).fill(null), EXTRA_CROSS = new Uint16Array(MAXID);
for (let i = 0; i < MAXID; i++) ROT[i] = i;

// --- box shapes (1/16 units) -------------------------------------------------
const rotBox = b => [16 - b[5], b[1], b[0], 16 - b[2], b[4], b[3]]; // 90deg clockwise seen from above: N->E
const rotBoxes = bs => bs.map(rotBox);
export const SHAPES = {
  slab: [[0, 0, 0, 16, 8, 16]], tslab: [[0, 8, 0, 16, 16, 16]], carpet: [[0, 0, 0, 16, 1, 16]], path: [[0, 0, 0, 16, 15, 16]],
  stN: [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]],
  table: [[0, 13, 0, 16, 16, 16], [1, 0, 1, 3, 13, 3], [13, 0, 1, 15, 13, 3], [1, 0, 13, 3, 13, 15], [13, 0, 13, 15, 13, 15]],
  chairN: [[3, 6, 3, 13, 8, 13], [3, 8, 11, 13, 17, 13], [3, 0, 3, 5, 6, 5], [11, 0, 3, 13, 6, 5], [3, 0, 11, 5, 6, 13], [11, 0, 11, 13, 6, 13]],
  post: [[6, 0, 6, 10, 16, 10]], pole: [[7, 0, 7, 9, 16, 9]], pillar: [[3, 0, 3, 13, 16, 13]], torch: [[7, 0, 7, 9, 10, 9]],
  lantern: [[5, 1, 5, 11, 9, 11], [6, 9, 6, 10, 10, 10], [7, 10, 7, 9, 16, 9]], paneX: [[0, 0, 7, 16, 16, 9]], cactus: [[1, 0, 1, 15, 16, 15]], bed: [[0, 0, 0, 16, 9, 16]],
  chest: [[1, 0, 1, 15, 14, 15]], pot: [[2, 0, 2, 14, 12, 14], [1, 12, 1, 15, 14, 15]], wallN: [[0, 0, 0, 16, 16, 1]], stones: [[3, 0, 4, 8, 3, 9], [9, 0, 8, 13, 2, 12], [6, 0, 11, 9, 2, 14]],
  campfire: [[1, 0, 3, 15, 4, 6], [1, 0, 10, 15, 4, 13], [3, 3, 1, 6, 7, 15], [10, 3, 1, 13, 7, 15]], bell: [[1, 14, 7, 15, 16, 9], [5, 5, 5, 11, 13, 11], [4, 3, 4, 12, 5, 12], [7, 1, 7, 9, 3, 9], [7, 13, 7, 9, 14, 9]],
  small: [[5, 0, 5, 11, 6, 11]], desk: [[0, 12, 0, 16, 16, 16], [0, 0, 1, 2, 12, 15], [14, 0, 1, 16, 12, 15]], stalag: [[4, 0, 4, 12, 6, 12], [5, 6, 5, 11, 11, 11], [7, 11, 7, 9, 16, 9]],
  spikes: [[2, 0, 2, 4, 10, 4], [11, 0, 3, 13, 12, 5], [6, 0, 7, 8, 13, 9], [3, 0, 11, 5, 11, 13], [11, 0, 11, 13, 9, 13]], layer4: [[0, 0, 0, 16, 4, 16]], stool: [[4, 6, 4, 12, 8, 12], [5, 0, 5, 11, 6, 11]],
};
let nextId = 0;
const PLACE = { cube: SH.CUBE, cross: SH.CROSS, crop: SH.CROP, liquid: SH.LIQUID, fence: SH.FENCE };
function setTex(id, t) {
  if (typeof t === 'string') t = [t];
  const L = LAYERS, o = id * 6; let top, bot, n, s, w, e;
  if (t.length === 1) top = bot = n = s = w = e = t[0]; else if (t.length === 2) { top = bot = t[0]; n = s = w = e = t[1]; } else if (t.length === 3) { top = t[0]; bot = t[1]; n = s = w = e = t[2]; } else[top, bot, n, s, w, e] = t;
  L[o] = tex(n); L[o + 1] = tex(s); L[o + 2] = tex(w); L[o + 3] = tex(e); L[o + 4] = tex(top); L[o + 5] = tex(bot);
}
export function def(name, label, t, o = {}) {
  const id = nextId++; B[name] = id; const sh = o.sh || 'cube';
  const b = { id, name, label, hard: o.h ?? 1, tool: o.tool || 'any', tier: o.tier || 0, drop: o.drop, snd: o.snd || 'stone', cat: o.cat || 'build', val: o.val, food: o.food, use: o.use, hidden: o.hidden, kind: o.kind };
  blocks[id] = b; setTex(id, t);
  SHAPE[id] = PLACE[sh] ?? SH.BOXES; if (SHAPE[id] === SH.BOXES) BOXES[id] = typeof sh === 'string' ? SHAPES[sh] : sh;
  const cube = SHAPE[id] === SH.CUBE; SOLID[id] = o.s ?? (cube || SHAPE[id] === SH.BOXES || SHAPE[id] === SH.FENCE ? 1 : 0);
  OPAQUE[id] = o.o ?? (cube ? 1 : 0); LIGHT[id] = o.l || 0; TINT[id] = o.tint || 0; TRANS[id] = o.tr || 0;
  FLAGS[id] = o.f || 0; if (sh === 'cross' || sh === 'crop') FLAGS[id] |= FL.CUT; ATTEN[id] = o.at ?? (OPAQUE[id] ? 15 : 0); if (o.fire) EXTRA_CROSS[id] = tex(o.fire) + 1;
  return id;
}
// four rotated variants name_N/E/S/W  (N = "front/high side" at -z)
function def4(name, label, t, o) {
  const ids = []; let boxes = typeof o.sh === 'string' ? SHAPES[o.sh] : o.sh; const front = o.front;
  ['N', 'E', 'S', 'W'].forEach((d, i) => {
    let tt = t; if (front) { const f = { N: 2, S: 3, W: 4, E: 5 }[d]; tt = [t[0], t[1], t[2], t[2], t[2], t[2]]; tt[f] = front; }
    ids.push(def(name + '_' + d, label, tt, { ...o, sh: boxes ? boxes : 'cube', hidden: i > 0 || o.hidden })); if (boxes) boxes = rotBoxes(boxes);
  });
  ids.forEach((id, i) => ROT[id] = ids[(i + 1) % 4]); B[name] = ids[0]; return ids;
}
function defAxis(name, label, t, o) { // name (x axis pane) and name_z
  const a = def(name, label, t, o), b = def(name + '_z', label, t, { ...o, sh: rotBoxes(SHAPES[o.sh]), hidden: true }); ROT[a] = b; ROT[b] = a;
}
export const FAMILIES = [];
function family(name, label, t, o = {}) { // cube + slab + 4 stairs
  if (B[name] === undefined) def(name, label, t, o); const oo = { ...o, o: 0, at: 15, kind: undefined, drop: name };
  def(name + '_slab', label + ' Slab', t, { ...oo, sh: 'slab', cat: 'shape' }); def4(name + '_st', label + ' Stairs', t, { ...oo, sh: 'stN', cat: 'shape' }); FAMILIES.push(name);
}

// ============================ natural blocks =============================
const wood = { h: 1.6, tool: 'axe', snd: 'wood' }, dirt = { h: .55, tool: 'shovel', snd: 'dirt' }, stone = { h: 1.6, tool: 'pick', snd: 'stone' }, plant = { h: 0, snd: 'grass', at: 0 };
def('air', 'Air', 'dirt', { s: 0, o: 0, hidden: true, sh: 'cross' }); SHAPE[0] = 0; FLAGS[0] = 0;
def('bedrock', 'Bedrock', 'bedrock', { h: 1e9, hidden: true });
def('stone', 'Stone', 'stone', { ...stone, drop: 'cobble', cat: 'natural' });
def('dirt', 'Dirt', 'dirt', { ...dirt, cat: 'natural' });
def('grass', 'Grass Block', ['grass_top', 'dirt', 'grass_side'], { ...dirt, drop: 'dirt', tint: 1, f: FL.TMASK, snd: 'grass', cat: 'natural' });
def('sand', 'Sand', 'sand', { ...dirt, snd: 'sand', cat: 'natural' });
def('gravel', 'Gravel', 'gravel', { ...dirt, snd: 'gravel', cat: 'natural' });
def('clay', 'Clay', 'clay', { ...dirt, cat: 'natural' });
def('mud', 'Mud', 'mud', { ...dirt, cat: 'natural' });
def('snowgrass', 'Snowy Grass', ['snow', 'dirt', 'snow_side'], { ...dirt, drop: 'dirt', snd: 'snow', cat: 'natural' });
def('snow', 'Snow Block', 'snow', { ...dirt, h: .3, snd: 'snow', cat: 'natural' });
def('ice', 'Ice', 'ice', { h: .5, tool: 'pick', o: 0, tr: 1, at: 2, snd: 'glass', cat: 'natural' });
def('packed_ice', 'Packed Ice', 'packed_ice', { h: .7, tool: 'pick', snd: 'glass', cat: 'natural' });
def('water', 'Water', 'water', { sh: 'liquid', s: 0, tr: 1, at: 2, tint: 3, hidden: true, h: 1e9 });
def('lava', 'Lava', 'lava', { sh: 'liquid', s: 0, l: 15, hidden: true, h: 1e9 });
def('acid', 'Acid', 'acid', { sh: 'liquid', s: 0, tr: 1, l: 7, at: 2, hidden: true, h: 1e9 });
def('tar', 'Tar', 'tar', { ...dirt, h: 1.2, snd: 'dirt', cat: 'natural' });
def('red_sand', 'Red Sand', 'red_sand', { ...dirt, snd: 'sand', cat: 'natural' });
def('podzol', 'Forest Floor', ['podzol_top', 'dirt', 'podzol_side'], { ...dirt, drop: 'dirt', cat: 'natural' });
def('ash', 'Ash', 'ash', { ...dirt, snd: 'sand', cat: 'natural' });
def('basalt', 'Basalt', 'basalt', { ...stone, h: 2.2, cat: 'natural' });
def('obsidian', 'Obsidian', 'obsidian', { ...stone, h: 9, tier: 3, cat: 'natural' });
def('granite', 'Granite', 'granite', { ...stone, cat: 'natural' });
def('limestone', 'Limestone', 'limestone', { ...stone, cat: 'natural' });
def('chalk', 'Chalk', 'chalk', { ...stone, h: 1, cat: 'natural' });
def('mossy', 'Mossy Stone', 'mossy', { ...stone, cat: 'natural' });
['mesa_red', 'mesa_orange', 'mesa_yellow', 'mesa_white', 'mesa_brown'].forEach((n, i) => def(n, ['Red', 'Orange', 'Yellow', 'Pale', 'Brown'][i] + ' Hardclay', n, { ...stone, h: 1.3, cat: 'natural' }));
for (const w of WOODS) { def(w + '_log', WL[w] + ' Log', [w + '_logtop', w + '_log'], { ...wood, cat: 'natural', kind: 'log' }); }
{ const a = def('log_x', 'Log', ['oak_log', 'oak_log', 'oak_log', 'oak_log', 'oak_logtop', 'oak_logtop'], { ...wood, hidden: true, drop: 'oak_log' }), b = def('log_z', 'Log', ['oak_log', 'oak_log', 'oak_logtop', 'oak_logtop', 'oak_log', 'oak_log'], { ...wood, hidden: true, drop: 'oak_log' }); ROT[a] = b; ROT[b] = a; }
for (const w of WOODS) def(w + '_leaves', WL[w] + ' Leaves', w + '_leaves', { h: .25, tool: 'any', snd: 'grass', o: 0, at: 1, tint: w === 'cherry' || w === 'maple' ? 0 : 2, f: FL.CUT | FL.SWAY, cat: 'natural', kind: 'leaves' });
def('fruit_leaves', 'Fruit Leaves', 'fruit_leaves', { h: .25, snd: 'grass', o: 0, at: 1, tint: 0, f: FL.CUT | FL.SWAY, cat: 'natural', kind: 'leaves', drop: 'apple' });
def('cactus', 'Cactus', ['cactus_top', 'cactus_side'], { h: .5, sh: 'cactus', snd: 'grass', cat: 'natural' });
def('bamboo', 'Bamboo', 'bamboo', { h: .4, sh: 'post', tool: 'axe', snd: 'wood', cat: 'natural' });
def('mushstem', 'Mushroom Stem', 'mushstem', { h: .3, tool: 'axe', snd: 'wood', cat: 'natural', kind: 'log' });
def('mushcap_red', 'Red Mushroom Cap', 'mushcap_red', { h: .25, snd: 'grass', cat: 'natural', kind: 'leaves' });
def('mushcap_brown', 'Brown Mushroom Cap', 'mushcap_brown', { h: .25, snd: 'grass', cat: 'natural', kind: 'leaves' });
def('web', 'Cobweb', 'web', { ...plant, sh: 'cross', drop: 'string', cat: 'natural' });
def('coral_pink', 'Pink Coral', 'coral_pink', { ...stone, h: .6, cat: 'natural' }); def('coral_blue', 'Blue Coral', 'coral_blue', { ...stone, h: .6, cat: 'natural' }); def('coral_yellow', 'Yellow Coral', 'coral_yellow', { ...stone, h: .6, cat: 'natural' });
const PL = (n, l, o = {}) => def(n, l, n, { ...plant, sh: 'cross', f: FL.SWAY, cat: 'plant', ...o });
PL('tallgrass', 'Tall Grass', { tint: 1, drop: 'fiber' }); PL('fern', 'Fern', { tint: 1, drop: 'fiber' }); PL('bigleaf', 'Giant Leaf Plant', { tint: 2, drop: 'fiber' }); PL('deadbush', 'Dead Bush', { drop: 'stick' });
[['poppy', 'Poppy'], ['dandelion', 'Dandelion'], ['cornflower', 'Cornflower'], ['daisy', 'Daisy'], ['tulip', 'Pink Tulip'], ['allium', 'Allium'], ['marigold', 'Marigold'], ['orchid', 'Orchid']].forEach(([n, l]) => PL(n, l, { kind: 'flower' }));
PL('shroom_red', 'Red Mushroom'); PL('shroom_brown', 'Brown Mushroom'); PL('berrybush', 'Berry Bush', { drop: 'berries', use: 'harvest', s: 0 }); PL('berrybush_empty', 'Berry Bush', { drop: 'fiber', hidden: true }); PL('reeds', 'Reeds'); PL('sapling', 'Sapling'); PL('seaweed', 'Seaweed', { hidden: false }); PL('cotton', 'Cotton Plant', { drop: 'cotton' }); PL('herb', 'Healing Herb', {}); PL('banana_plant', 'Banana Plant', { drop: 'banana' });
def('lilypad', 'Lily Pad', 'lilypad', { ...plant, sh: 'carpet', s: 0, f: FL.CUT, tint: 0, cat: 'plant' });
def('sticks', 'Sticks', 'sticks', { ...plant, sh: 'carpet', s: 0, f: FL.CUT, drop: 'stick', cat: 'plant', hidden: true });
def('pebbles', 'Loose Stones', 'stone', { h: 0, sh: 'stones', s: 0, drop: 'rock', snd: 'stone', cat: 'plant', hidden: true });
def('flints', 'Flint Nodule', 'flintrock', { h: 0, sh: 'stones', s: 0, drop: 'flint', snd: 'stone', cat: 'plant', hidden: true });
def('bones', 'Old Bones', 'bones', { ...plant, sh: 'carpet', s: 0, f: FL.CUT, drop: 'bone', cat: 'plant', hidden: true });
def('nest', 'Dino Nest', ['nest_top', 'nest_side'], { h: .3, sh: 'layer4', snd: 'grass', drop: 'dino_egg', cat: 'plant', hidden: true });
def('seashell', 'Seashell', 'seashell', { ...plant, sh: 'carpet', s: 0, f: FL.CUT, drop: 'shell', cat: 'plant', hidden: true });
// crops
[['wheat', 'Wheat'], ['corn', 'Corn'], ['carrots', 'Carrots'], ['potatoes', 'Potatoes'], ['rice', 'Rice'], ['tomatoes', 'Tomatoes'], ['cabbage', 'Cabbages'], ['flax', 'Flax'], ['grapes', 'Grapes']].forEach(([n, l]) => def(n + '_crop', l, n + '_crop', { ...plant, sh: 'crop', f: FL.SWAY, drop: n === 'flax' ? 'fiber' : n, cat: 'plant', hidden: true }));
def('sprout', 'Sprouts', 'sprout', { ...plant, sh: 'crop', f: FL.SWAY, drop: 'seeds', cat: 'plant', hidden: true });
def('farmland', 'Farmland', ['farmland', 'dirt', 'dirt'], { ...dirt, sh: 'path', drop: 'dirt', cat: 'natural' });
def('pumpkin', 'Pumpkin', ['pumpkin_top', 'pumpkin_side'], { h: .6, tool: 'axe', snd: 'wood', cat: 'natural' }); def('melon', 'Melon', ['melon_top', 'melon_side'], { h: .6, tool: 'axe', snd: 'wood', cat: 'natural' });
// ores
export const ORES = [['coal', 'Coal', 0], ['copper', 'Copper', 0], ['tin', 'Tin', 0], ['iron', 'Iron', 1], ['silver', 'Silver', 1], ['gold', 'Gold', 2], ['quartz', 'Quartz', 1], ['sulfur', 'Sulfur', 1], ['ruby', 'Ruby', 2], ['sapphire', 'Sapphire', 2], ['emerald', 'Emerald', 2], ['diamond', 'Diamond', 3], ['amethyst', 'Amethyst', 1], ['titanium', 'Titanium', 4], ['uranium', 'Uranium', 4], ['oil', 'Oil Shale', 2],
['xenite', 'Xenite', 2], ['plasmite', 'Plasmite', 3], ['lumen', 'Lumen', 1], ['voidstone', 'Voidstone', 4]];
const GEMS = new Set(['coal', 'quartz', 'sulfur', 'ruby', 'sapphire', 'emerald', 'diamond', 'amethyst', 'uranium', 'xenite', 'plasmite', 'lumen', 'voidstone', 'oil']);
for (const [n, l, t] of ORES) def(n + '_ore', l + ' Ore', n + '_ore', { ...stone, h: 2.4 + t * .4, tier: t, drop: GEMS.has(n) ? n : 'raw_' + n, cat: 'natural', kind: 'ore', l: n === 'lumen' ? 9 : n === 'uranium' ? 4 : 0 });
// alien nature
def('agrass', 'Alien Turf', ['agrass_top', 'adirt', 'agrass_side'], { ...dirt, drop: 'adirt', tint: 1, f: FL.TMASK, snd: 'grass', cat: 'alien' });
def('adirt', 'Alien Soil', 'adirt', { ...dirt, cat: 'alien' }); def('astone', 'Alien Stone', 'astone', { ...stone, cat: 'alien' }); def('asand', 'Alien Sand', 'asand', { ...dirt, snd: 'sand', cat: 'alien' });
def('alog', 'Alien Trunk', ['alog_top', 'alog'], { ...wood, cat: 'alien', kind: 'log' }); def('alog2', 'Ribbed Trunk', ['alog2_top', 'alog2'], { ...wood, cat: 'alien', kind: 'log' });
def('aleaves', 'Alien Foliage', 'aleaves', { h: .25, snd: 'grass', o: 0, at: 1, tint: 2, f: FL.CUT | FL.SWAY, cat: 'alien', kind: 'leaves' });
def('aglow_leaves', 'Glowing Foliage', 'aglow_leaves', { h: .25, snd: 'grass', o: 0, at: 1, l: 10, tint: 2, f: FL.CUT | FL.SWAY, cat: 'alien', kind: 'leaves' });
['cyan', 'purple', 'orange', 'green'].forEach(c => def('crystal_' + c, { cyan: 'Azure', purple: 'Violet', orange: 'Amber', green: 'Jade' }[c] + ' Crystal', 'crystal_' + c, { ...stone, h: 1.4, l: 11, at: 3, o: 0, snd: 'glass', cat: 'alien' }));
def('spore', 'Spore Block', 'spore', { h: .4, snd: 'grass', l: 4, cat: 'alien' }); def('aflesh', 'Living Rock', 'aflesh', { h: .9, tool: 'pick', snd: 'dirt', cat: 'alien' });
[['glowshroom', 'Glowshroom', 8], ['tendril', 'Tendril', 0], ['eyestalk', 'Eyestalk', 0], ['crystalflower', 'Crystal Flower', 7], ['sporepod', 'Spore Pod', 0], ['firefern', 'Fire Fern', 5], ['spiralreed', 'Spiral Reed', 0], ['bulbgrass', 'Bulb Grass', 0]].forEach(([n, l, g]) => def(n, l, n, { ...plant, sh: 'cross', l: g, f: FL.SWAY, cat: 'plant', tint: n === 'bulbgrass' || n === 'tendril' ? 1 : 0 }));

// ============================ building materials =============================
family('thatch', 'Thatch', 'thatch', { h: .5, snd: 'grass', tool: 'axe' }); def('hide_block', 'Hide Wall', 'hide_block', { h: .5, snd: 'wool', tool: 'axe' }); def('hide_dark', 'Dark Hide Wall', 'hide_dark', { h: .5, snd: 'wool', tool: 'axe' });
def('bone_block', 'Bone Block', ['bone_top', 'bone_block'], { h: 1, tool: 'pick' }); def('wattle', 'Wattle Wall', 'wattle', { h: .7, snd: 'wood', tool: 'axe' }); def('mat', 'Reed Mat', 'mat', { h: .2, sh: 'carpet', snd: 'grass' });
family('mudbrick', 'Mud Brick', 'mudbrick', { ...stone, h: 1 }); def('mudwall', 'Mud Wall', 'mudwall', { ...dirt, h: .8 }); def('cavepaint', 'Cave Painting', 'cavepaint', stone); def('tusk', 'Mammoth Tusk', 'ivory', { h: 1, sh: 'post' });
for (const w of WOODS) family(w + '_planks', WL[w] + ' Planks', w + '_planks', { ...wood, h: 1.2, kind: 'planks' });
family('cobble', 'Cobblestone', 'cobble', stone); def('mossy_cobble', 'Mossy Cobblestone', 'mossy_cobble', stone);
family('stonebrick', 'Stone Bricks', 'stonebrick', stone); def('cracked_brick', 'Cracked Stone Bricks', 'cracked_brick', stone); def('chiseled', 'Chiseled Stone', 'chiseled', stone);
family('smoothstone', 'Smooth Stone', 'smoothstone', stone); family('sandstone', 'Sandstone', ['sandstone_top', 'sandstone_top', 'sandstone'], { ...stone, h: 1.1 }); def('sandstone_carved', 'Carved Sandstone', ['sandstone_top', 'sandstone_carved'], { ...stone, h: 1.1 });
family('marble', 'Marble', 'marble', stone); def('marble_pillar', 'Marble Pillar', ['marble_pillar_top', 'marble_pillar'], { ...stone, sh: 'pillar' }); def('marble_gold', 'Gilded Marble', 'marble_gold', stone);
family('brick', 'Red Bricks', 'brick', stone); family('terracotta', 'Terracotta Tile', 'terracotta', { ...stone, h: 1 }); family('slate', 'Slate', 'slate', stone); family('copper_roof', 'Copper Plates', 'copper_roof', { ...stone, tier: 1 });
family('concrete', 'Concrete', 'concrete', { ...stone, h: 1.8 }); family('hull', 'Hull Plating', 'hull', { ...stone, h: 2, snd: 'metal' });
for (const c of DYE_NAMES) def('plaster_' + c, 'Plaster', 'plaster_' + c, { ...stone, h: .8 }); for (const c of DYE_NAMES) def('wool_' + c, 'Cloth', 'wool_' + c, { h: .5, snd: 'wool' });
for (const c of DYE_NAMES) def('carpet_' + c, 'Carpet', 'wool_' + c, { h: .1, sh: 'carpet', snd: 'wool' }); for (const c of DYE_NAMES) def('conc_' + c, 'Painted Concrete', 'conc_' + c, { ...stone, h: 1.8 });
for (const c of DYE_NAMES) def('glass_' + c, 'Stained Glass', 'glass_' + c, { h: .3, o: 0, tr: 1, at: 0, snd: 'glass' });
for (const c of ['red', 'orange', 'yellow', 'lime', 'cyan', 'blue', 'purple', 'pink', 'white']) def('neon_' + c, 'Neon', 'neon_' + c, { h: .3, l: 11, snd: 'glass' });
def('glass', 'Glass', 'glass', { h: .3, o: 0, f: FL.CUT, at: 0, snd: 'glass', drop: 'glass' }); defAxis('pane', 'Glass Pane', 'glass', { h: .3, sh: 'paneX', f: FL.CUT, snd: 'glass' }); defAxis('bars', 'Iron Bars', 'bars', { ...stone, sh: 'paneX', f: FL.CUT, snd: 'metal' });
[['win_wood', 'Shuttered Window'], ['win_lead', 'Leaded Window'], ['win_sash', 'Sash Window'], ['win_arch', 'Arched Window'], ['win_office', 'Office Window'], ['win_office2', 'Tinted Office Window'], ['win_strip', 'Strip Window'], ['win_tower', 'Tower Glass'], ['win_tower2', 'Bronze Tower Glass'], ['win_tower3', 'Green Tower Glass'], ['win_shop', 'Shop Window'], ['win_port', 'Porthole'], ['win_space', 'Habitat Window'], ['win_hole', 'Small Opening'], ['win_paper', 'Paper Screen'], ['win_factory', 'Factory Window']].forEach(([n, l]) => def(n, l, n, { h: .4, snd: 'glass', f: FL.GLOW }));
[['timber_a', 'Timber Frame'], ['timber_b', 'Cross Timber Frame'], ['timber_c', 'Diagonal Timber Frame']].forEach(([n, l]) => def(n, l, n, wood)); def('gold_block', 'Gold Block', 'gold_block', { ...stone, h: 2, snd: 'metal' }); def('iron_block', 'Iron Block', 'iron_block', { ...stone, h: 2.4, snd: 'metal' }); def('steel', 'Steel Panel', 'steel', { ...stone, h: 2.6, snd: 'metal' }); def('rivet', 'Riveted Iron', 'rivet', { ...stone, h: 2.4, snd: 'metal' }); def('grate', 'Steel Grate', 'grate', { ...stone, h: 1.5, snd: 'metal' }); def('bronze_block', 'Bronze Block', 'bronze_block', { ...stone, h: 2, snd: 'metal' });
def('corrugated', 'Corrugated Metal', 'corrugated', { ...stone, h: 1.6, snd: 'metal' }); def('pipe', 'Pipe', 'pipe', { ...stone, h: 1.2, sh: 'post', snd: 'metal' }); def('girder', 'Girder', 'girder', { ...stone, h: 1.5, f: FL.CUT, o: 0, at: 0, snd: 'metal' });
def('asphalt', 'Asphalt', 'asphalt', { ...stone, h: 1.4 }); { const a = def('asphalt_line', 'Marked Asphalt', ['asphalt_lx', 'asphalt', 'asphalt'], { ...stone, h: 1.4 }), b = def('asphalt_line_z', 'Marked Asphalt', ['asphalt_lz', 'asphalt', 'asphalt'], { ...stone, h: 1.4, hidden: true }); ROT[a] = b; ROT[b] = a; } def('sidewalk', 'Paving', 'sidewalk', stone); def('path', 'Dirt Path', ['path_top', 'dirt', 'path_side'], { ...dirt, sh: 'path', drop: 'dirt' }); def('pave_cobble', 'Cobbled Road', ['pave_cobble', 'dirt', 'cobble'], { ...stone, h: 1.2 }); def('pave_stone', 'Flagstone Road', ['pave_stone', 'dirt', 'stonebrick'], { ...stone, h: 1.2 }); def('pave_hex', 'Hex Paving', 'pave_hex', stone);
def('tile_check', 'Checker Tile', 'tile_check', stone); def('tile_white', 'White Tile', 'tile_white', stone); def('tile_blue', 'Mosaic Tile', 'tile_blue', stone); def('tile_warm', 'Clay Floor Tile', 'tile_warm', stone);
// furniture and machines
def('torch', 'Torch', 'torch_tex', { sh: 'torch', h: 0, l: 14, s: 0, snd: 'wood', fire: 'torch_flame' }); def('lantern', 'Lantern', 'lantern_tex', { sh: 'lantern', h: .2, l: 15, s: 0, snd: 'metal' }); def('campfire', 'Campfire', ['oak_logtop', 'oak_log'], { sh: 'campfire', h: .6, tool: 'axe', l: 15, snd: 'wood', fire: 'fire', drop: 'campfire' }); def('fire', 'Fire', 'fire', { sh: 'cross', h: 0, l: 14, hidden: true, drop: 'none', snd: 'fire' });
def('lamp', 'Glow Lamp', 'lamp', { h: .4, l: 15, snd: 'glass' }); def('streetlamp', 'Street Lamp', 'streetlamp', { h: .5, l: 15, snd: 'glass', sh: 'pillar', o: 0 }); def('lamppost', 'Iron Post', 'ironpost', { sh: 'pole', h: 1, tool: 'pick', snd: 'metal' }); def('ledpanel', 'Light Panel', 'ledpanel', { h: .4, l: 14, snd: 'glass' });
def('workbench', 'Workbench', ['workbench_top', 'oak_planks', 'workbench_side'], { ...wood, use: 'craft' }); def4('furnace', 'Furnace', ['cobble', 'cobble', 'cobble'], { ...stone, front: 'furnace_front', l: 6, use: 'craft' }); def4('forge', 'Forge', ['stonebrick', 'stonebrick', 'stonebrick'], { ...stone, front: 'forge_front', l: 8, use: 'craft' }); def('anvil', 'Anvil', 'anvil', { ...stone, sh: [[2, 0, 4, 14, 4, 12], [5, 4, 6, 11, 9, 10], [1, 9, 4, 15, 15, 12]], snd: 'metal' });
def('crate', 'Crate', 'crate', wood); def('barrel', 'Barrel', ['barrel_top', 'barrel_side'], wood); def4('chest', 'Storage Chest', ['chest_top', 'chest_top', 'chest_side'], { ...wood, front: 'chest_front', sh: 'chest', use: 'storage' }); def4('drawers', 'Drawers', ['oak_planks', 'oak_planks', 'oak_planks'], { ...wood, front: 'drawers_front' }); def('bookshelf', 'Bookshelf', ['oak_planks', 'bookshelf'], wood);
def('table', 'Table', 'oak_planks', { ...wood, sh: 'table' }); def4('chair', 'Chair', 'oak_planks', { ...wood, sh: 'chairN' }); def('stool', 'Stool', 'log_seat', { ...wood, sh: 'stool' }); def('bed_head', 'Bed', ['bed_head', 'oak_planks', 'bed_side'], { ...wood, h: .4, sh: 'bed', use: 'sleep', snd: 'wool' }); def('bed_foot', 'Bed Foot', ['bed_foot', 'oak_planks', 'bed_side'], { ...wood, h: .4, sh: 'bed', use: 'sleep', hidden: true, snd: 'wool' }); def('furbed', 'Fur Bed', 'furbed', { h: .3, sh: 'layer4', use: 'sleep', snd: 'wool' });
def('pot', 'Clay Pot', 'pot_tex', { sh: 'pot', h: .3 }); def('cauldron', 'Cooking Pot', 'cauldron', { sh: 'pot', h: 1, tool: 'pick', snd: 'metal' }); def('skullpost', 'Skull Totem', 'skull_tex', { h: .6 }); def('totem_a', 'Totem Face', ['totem_top', 'totem_a'], wood); def('totem_b', 'Totem Eyes', ['totem_top', 'totem_b'], wood); def('totem_c', 'Totem Beast', ['totem_top', 'totem_c'], wood);
def('bell', 'Village Bell', 'bell_tex', { sh: 'bell', h: 1, tool: 'pick', use: 'bell', snd: 'metal' }); def('hay', 'Hay Bale', ['hay_top', 'hay_side'], { h: .4, snd: 'grass' }); def('spikes', 'Wooden Spikes', 'oak_log', { sh: 'spikes', h: .8, tool: 'axe', snd: 'wood' }); def('statue_stone', 'Carved Stone', 'chiseled', { sh: 'pillar', ...stone });
def('labbench', 'Lab Bench', ['labbench_top', 'labbench_side'], { h: 1, sh: 'desk', snd: 'metal' }); def('flasks', 'Flasks', 'flasks', { ...plant, sh: 'cross', cat: 'build', snd: 'glass' }); def('computer', 'Computer', ['steel', 'steel', 'steel'], { h: .8, snd: 'metal', l: 5, use: 'none' }); setTex(B.computer, ['steel', 'steel', 'screen_a', 'screen_a', 'steel', 'steel']); def('server', 'Server Rack', ['steel', 'server'], { h: 1, snd: 'metal', l: 5 }); def('screen', 'Big Screen', 'screen_b', { h: .5, l: 8, snd: 'glass' }); def('console', 'Control Console', ['console_top', 'steel', 'console_side'], { h: 1, sh: [[0, 0, 0, 16, 11, 16]], l: 6, snd: 'metal' }); def('reactor', 'Reactor Core', 'reactor', { h: 3, tool: 'pick', l: 14, snd: 'metal' }); def('machine', 'Machine Block', 'machine', { h: 2, tool: 'pick', snd: 'metal' }); def('vent', 'Vent', 'vent', { h: 1.4, tool: 'pick', snd: 'metal' }); def('solar', 'Solar Panel', ['solar', 'steel', 'steel'], { h: .8, sh: [[0, 0, 0, 16, 4, 16]], snd: 'glass' }); def('tv', 'Television', ['oak_planks', 'oak_planks', 'tv', 'tv', 'oak_planks', 'oak_planks'], { h: .6, l: 6, snd: 'glass' });
def('fence', 'Wooden Fence', 'oak_planks', { ...wood, sh: 'fence' }); def('fence_stone', 'Stone Wall', 'cobble', { ...stone, sh: 'fence' }); def('fence_iron', 'Iron Fence', 'ironpost', { ...stone, sh: 'fence', snd: 'metal' }); def('fence_bone', 'Bone Fence', 'bone_block', { ...stone, h: .8, sh: 'fence' }); def('fence_white', 'White Fence', 'plaster_white', { ...wood, sh: 'fence' });
def4('ladder', 'Ladder', 'ladder', { ...wood, h: .4, sh: [[0, 0, 14, 16, 16, 15]], f: FL.CUT, s: 0, use: 'climb' }); def4('vine', 'Vine', 'vine', { h: .2, sh: [[0, 0, 15, 16, 16, 16]], f: FL.CUT | FL.SWAY, s: 0, tint: 2, use: 'climb', snd: 'grass', cat: 'plant' });
def('gravestone', 'Gravestone', 'stone', { ...stone, sh: [[3, 0, 6, 13, 12, 10], [5, 12, 6, 11, 14, 10]] }); def('warhead', 'Warhead Casing', ['warhead_top', 'warhead'], { ...stone, snd: 'metal' }); def('tnt', 'Dynamite Crate', ['tnt_top', 'tnt_top', 'tnt_side'], { h: .2, snd: 'grass', use: 'ignite' }); def('launchpad', 'Launch Pad', 'launchpad', { ...stone, h: 2 }); def('forcefield', 'Force Field', 'forcefield', { h: 2, o: 0, tr: 1, l: 9, at: 0, snd: 'glass' }); def('hexhull', 'Hex Plating', 'hexhull', { ...stone, h: 2, snd: 'metal' }); def('hydro', 'Hydroponics', ['hydro_top', 'hull', 'hydro_side'], { h: 1, l: 9, snd: 'glass' }); def('cryo', 'Cryo Pod', ['hull', 'hull', 'cryo'], { h: 1.5, l: 7, snd: 'glass' });
[['sign_shop', 'Shop Sign'], ['sign_food', 'Food Sign'], ['sign_med', 'Medical Cross'], ['sign_anchor', 'Harbour Sign'], ['sign_gear', 'Workshop Sign'], ['sign_book', 'Library Sign'], ['sign_sword', 'Barracks Sign'], ['sign_coin', 'Bank Sign'], ['clock', 'Clock Face'], ['rose_window', 'Rose Window']].forEach(([n, l]) => def(n, l, n, { h: .8, snd: 'wood', f: n === 'rose_window' || n === 'clock' ? FL.GLOW : 0, l: 0 }));
def('banner', 'Tribe Banner', 'banner_own', { h: .3, sh: [[1, 0, 7, 15, 16, 9]], s: 0, snd: 'wool' }); def('banner_foe', 'Enemy Banner', 'banner_foe', { h: .3, sh: [[1, 0, 7, 15, 16, 9]], s: 0, snd: 'wool', hidden: true });
def('meteorite', 'Meteorite', 'meteorite', { ...stone, h: 3, l: 5, drop: 'star_metal', cat: 'natural' }); def('rubble', 'Rubble', 'rubble', { ...stone, h: .8, drop: 'cobble', cat: 'natural' }); def('scorched', 'Scorched Earth', 'scorched', { ...dirt, cat: 'natural' });
for (const n of ['crack0', 'crack1', 'crack2', 'crack3', 'crack4', 'crack5', 'blob', 'p_smoke', 'p_flame', 'p_heart', 'p_note', 'p_star', 'p_zzz', 'p_drop', 'p_snow', 'p_exclam', 'p_ring', 'p_leaf', 'p_spark', 'p_angry', 'p_flash']) tex(n); // overlays and particles
export const NBASE = nextId;                       // number of ordinary blocks
export const BASE_LAYERS = TEX.length;             // textures below this index are shared; building textures follow

// ============================ per-building unique blocks =============================
// building i owns 8 ids: wall, roof, roof slab, roof stairs N/E/S/W, crest — with 3 unique textures (wall, roof, crest)
export const BB = 4096, BK = { WALL: 0, ROOF: 1, RSLAB: 2, RN: 3, RE: 4, RS: 5, RW: 6, CREST: 7 };
export const bblock = (i, k) => BB + i * 8 + k;
export let NBUILD = 0;
export function registerBuildingBlocks(n, info) { // info(i) -> {wallSolid, glow, glass}
  NBUILD = n; const st = [SHAPES.stN]; for (let i = 0; i < 3; i++) st.push(rotBoxes(st[i]));
  for (let i = 0; i < n; i++) {
    const base = BB + i * 8, lw = BASE_LAYERS + i * 3, inf = info ? info(i) : {};
    for (let k = 0; k < 8; k++) {
      const id = base + k, layer = k === 0 ? lw : k === 7 ? lw + 2 : lw + 1; for (let f = 0; f < 6; f++) LAYERS[id * 6 + f] = layer;
      const cube = k < 2 || k === 7; SHAPE[id] = cube ? SH.CUBE : SH.BOXES; SOLID[id] = 1; OPAQUE[id] = cube ? 1 : 0; ATTEN[id] = 15; BOXES[id] = k === 2 ? SHAPES.slab : k >= 3 && k <= 6 ? st[k - 3] : null; if (k >= 3 && k <= 6) ROT[id] = base + 3 + (k - 2) % 4;
      FLAGS[id] = (k === 0 && inf.wallGlow) || (k === 7 && inf.crestGlow) ? FL.GLOW : 0;
      blocks[id] = { id, name: 'b' + i + '_' + k, label: (inf.name || 'Building') + ' ' + ['Wall', 'Roof', 'Roof', 'Roof', 'Roof', 'Roof', 'Roof', 'Crest'][k], hard: inf.hard ?? 1.2, tool: inf.tool || 'any', tier: 0, drop: inf.drop, snd: inf.snd || 'stone', cat: 'building', hidden: true };
    }
  }
}
// liquids that run: 8 ids for water and 8 for lava between the ordinary blocks and the building blocks (level 1..7, 8 = falling)
export const FLW = 4070, FLL = 4080, liqKind = new Uint8Array(MAXID), liqLevel = new Uint8Array(MAXID);
for (const [k, src] of [[1, B.water], [2, B.lava], [3, B.acid]]) { liqKind[src] = k; liqLevel[src] = 9; if (k < 3) for (let l = 1; l < 9; l++) { const id = (k === 1 ? FLW : FLL) + l; blocks[id] = { ...blocks[src], id, name: blocks[src].name + '_flow' }; for (const A of [SHAPE, SOLID, OPAQUE, LIGHT, ATTEN, TINT, FLAGS, TRANS]) A[id] = A[src]; for (let f = 0; f < 6; f++) LAYERS[id * 6 + f] = LAYERS[src * 6 + f]; liqKind[id] = k; liqLevel[id] = l; } }
export const isWat = id => liqKind[id] === 1, isLava = id => liqKind[id] === 2, isWet = id => liqKind[id] & 1;
export const isLiquid = id => SHAPE[id] === SH.LIQUID;
export const isLeaves = id => id < NBASE && blocks[id].kind === 'leaves';
export const isLog = id => id < NBASE && blocks[id].kind === 'log';
