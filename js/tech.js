// tech.js — the ideas your researchers can discover. Costs are in seconds of normal research; fx are bonuses added to the economy.
export const TECHS = [], TK = {};
const era = (e, secs, rows) => rows.trim().split('\n').forEach(l => { const q = l.split('|').map(s => s.trim()), [k, n, key, fx, d, req] = q, inv = q.slice(6).join('|'); const t = { i: TECHS.length, k, n, e, key: key === 'K', fx: {}, d, req: req ? req.split(',') : [], inv: inv ? new RegExp(inv) : null, cost: secs * (key === 'K' ? 1.25 : 1) }; for (const p of (fx || '').split(',')) { const [a, v] = p.split(':'); if (a) t.fx[a.trim()] = +v; } TECHS.push(t); TK[k] = t; });
// key | name | K = needed for the next era | bonuses | what it does | requires | items it invents
era(0, 32, `
fire|Fire Making|K|food:.15,mood:4|Cook food and keep the night away.||campfire
sharp_sticks|Sharpened Sticks||hunt:.25,army:.1|Hunters bring back more meat.||_spear$|javelin
foraging|Foraging Lore||food:.2|Everyone knows which berries are safe.||
shelters|Better Shelters||house:.15|Huts hold more people.||hut_kit
spoken_word|Spoken Words|K|grow:.12,learn:.05|Recruiters can finally explain themselves.||
hides|Hide Working||health:.06,mood:2|Warm clothes for everyone.|sharp_sticks|^hide_|furbed
rafts|Raft Building||fish:.3,trade:.05|Lash logs together and float.||raft|canoe
friends|Animal Friendship||tame:.4|Calm wild animals with their favourite food.|foraging|lasso
paint|Cave Painting||mood:6,sci:.05|Tell stories on stone walls.|fire|cavepaint|totem
knapping|Stone Knapping|K|mine:.2,wood:.15|Strike flint into sharp edges. The road to the Stone Age.|sharp_sticks|^flint_
herbs|Herbal Lore||health:.1|Healers learn which leaves help.|foraging|herbs|bandage
signals|Drum Signals||army:.08,safe:.15|Warnings travel fast. People reach shelter sooner.|spoken_word|drum|horn
bone_tools|Bone Tools||craft:.15|Nothing from the hunt is wasted.|sharp_sticks|^bone_`);
era(1, 58, `
masonry|Stone Masonry|K|house:.15,build:.15|Stack stone into real walls.||stonebrick|chiseled
farming|Agriculture|K|food:.3,grow:.05|Plant seeds instead of chasing dinner.||hoe|bread|flatbread
pottery|Pottery||food:.1,trade:.05|Store grain in fired clay.|farming|pot$|vase
weaving|Weaving||mood:4,health:.04|Cloth from fibre and wool.||cloth|banner|carpet
herding|Animal Herding||tame:.3,food:.1|Keep animals close for milk and wool.|farming|saddle
archery|Archery||army:.15,hunt:.2|Arrows fly further than spears.||bow|arrow
wheel|The Wheel||travel:.3,build:.1|Round things roll.|masonry|wheel|cart
calendar|Sky Calendar||food:.1,sci:.1|Know when to plant by watching the stars.|farming|
granaries|Granaries||food:.15,safe:.05|Save food for bad times.|pottery|
shafts|Mine Shafts||mine:.25|Dig deeper for better ore.|masonry|
copper|Copper Smelting|K|mine:.15,craft:.15|Melt shining rocks. The road to the Ancient Era.|pottery|copper|furnace
warbands|War Bands||army:.2|Warriors who train together win together.|archery|stone_(mace|battleaxe)
barter|Barter||gold:.2,trade:.1|Three shells for one goat.||shell|basket
dugouts|Dugout Canoes||fish:.2,sea:1|Cross open water.|wheel|canoe
shamans|Shaman Rites||mood:6,health:.05|The spirits approve.||mask|headdress
palisades|Palisades||def:.25|Sharp logs keep neighbours polite.|warbands|spikes|fence
elders|Council of Elders||learn:.1,grow:.05|Old heads, good plans.||staff`);
era(2, 118, `
bronze|Bronze Casting|K|army:.2,craft:.2,mine:.1|Copper and tin make a stronger metal.||^bronze_|bronze_block
writing|Writing|K|sci:.25,learn:.1|Ideas survive their inventors.||scroll|book|paper|letter
riding|Horse Riding||travel:.35,army:.1|People ride horses across the land.||saddle|composite
maths|Mathematics||sci:.15,build:.1|Count higher than ten.|writing|compass
irrigation|Irrigation||food:.25|Canals bring rivers to the fields.||
sailing|Sailing|K|sea:1,trade:.2,fish:.2|Catch the wind and cross the sea.||sailboat
philosophy|Philosophy||sci:.15,mood:3|What if we are all just blocks?|writing|
aqueducts|Aqueducts||health:.15,house:.1|Clean water for growing cities.|maths|
currency|Coinage||gold:.3|Shiny round things everyone wants.||coin|purse
roads|Paved Roads||travel:.25,trade:.1|All roads lead to you.|maths|pave|path
stars|Astronomy||sci:.12|Map the night sky.|maths|telescope|glass
medicine|Medicine||health:.15|Potions that mostly work.|writing|potion|bandage
siege|Siege Engines||army:.2,siege:.3|Throw big rocks at big walls.|maths|firebomb
drama|Drama||mood:6|Tragedy, comedy and masks.|philosophy|lyre
arches|Arches and Columns|K|build:.2,house:.1|Build larger than ever before.|maths|marble|pillar
legions|Legion Tactics||army:.25,def:.1|March in step, win in step.|bronze|shield|chain
laws|Code of Laws||gold:.1,mood:3,def:.05|Everyone knows the rules.|writing|treaty
glass|Glassmaking||trade:.1,mood:2|Melt sand into windows.|bronze|glass|perfume`);
era(3, 196, `
iron|Iron Working|K|army:.2,mine:.2,craft:.15|Hotter fires, harder metal.||^iron_|anvil|forge
feudal|Feudalism||gold:.15,army:.1|Everyone owes someone something.||
castles|Castle Building||def:.35,house:.05|Thick walls and a moat.|iron|shield
guilds|Craft Guilds||craft:.3,trade:.1|Masters train apprentices.||
banking|Banking||gold:.3|Money that makes money.|guilds|coin_purse
printing|Printing Press|K|sci:.25,learn:.15|Books for everyone.||book|newspaper|bookshelf
powder|Gunpowder|K|army:.2,siege:.2|A loud discovery.|alchemy|gunpowder|fire_lance
alchemy|Alchemy||sci:.12,health:.05|Lead is still lead, but we learned a lot.||potion|flasks
rotation|Crop Rotation||food:.25|Let the soil rest.||
mills|Windmills||food:.15,craft:.1|The wind grinds the grain.|rotation|
university|Universities||sci:.2,learn:.1|Hats, robes and arguments.|printing|
faith|Great Cathedrals||mood:8|Towers that touch the clouds.||bell|rose
navigation|Navigation|K|sea:1,trade:.2,travel:.1|Compass and stars guide ships to far islands.||spyglass|compass
knights|Heavy Cavalry||army:.2|Armoured riders.|iron|^iron_(helmet|chest|legs|boots)
crossbows|Crossbows||army:.12,def:.1|Point and click.|iron|crossbow|bolt
clocks|Clockwork||build:.1,craft:.1|Time, now with ticking.|guilds|clock|gear
optics|Optics||sci:.1|Glass that makes small things big.|alchemy|lens|glasses`);
era(4, 250, `
steam|Steam Power|K|craft:.3,mine:.25,travel:.2|Boil water, move the world.||engine|steam_boat
rails|Railways||travel:.4,trade:.2|Iron horses that never sleep.|steam|
electric|Electricity|K|sci:.2,house:.1,mood:3|Lightning in a bottle.|steam|lamp|bulb|wire
factories|Mass Production|K|craft:.35,build:.2|A thousand of everything.|steam|machine|girder
engine|Combustion Engine|K|travel:.3,army:.1|Inventors drive the first early cars.|factories|early_car|motor
rifling|Rifling||army:.25|Bullets that go where you point.||rifle|revolver|musket|bullet
explosives|Bombs and Dynamite||army:.2,siege:.4,mine:.1|Handle with care.|chemistry|bomb|dynamite|grenade|tnt
telegraph|Telegraph||trade:.15,safe:.15|News at the speed of a spark.|electric|radio
photo|Photography||mood:4|Hold still please.|chemistry|camera
vaccines|Vaccination||health:.25,grow:.05|A tiny scratch saves millions.|chemistry|syringe
sewers|City Sewers||health:.15,house:.1|Nobody talks about it. Everyone loves it.|factories|pipe
steelframe|Steel Framing||house:.2,build:.15|Taller, lighter, stronger.|factories|steel|beam
oil|Oil Drilling||mine:.2,gold:.15|Black gold.|engine|oil|plastic|rubber
flight|Aviation||army:.15,travel:.2|Wood, cloth and courage.|engine|parachute|plane
chemistry|Chemistry||sci:.15,food:.1|Mix, stir, step back.||cement|soap
schools|Public Schools||learn:.25,sci:.1|Every child can read.||
spans|Suspension Bridges||bridge:1,travel:.1|Builders can now bridge the sea to islands you own.|steelframe|
gatling|Machine Guns||army:.25,def:.15|A terrible invention.|rifling|gatling|blunder`);
era(5, 180, `
computers|Computers|K|sci:.35,craft:.1|They only filled one whole room.||computer|chip|laptop|screen
plastics|Plastics||craft:.2,trade:.1|Everything, in any colour.||plastic
fission|Nuclear Fission|K|craft:.15,nuke:1|Endless power, and a terrible weapon.|computers|nuke|uranium|warhead|fuel
antibiotics|Antibiotics||health:.25,grow:.05|Germs hate it.||medkit
jets|Jet Engines||army:.2,travel:.3|Faster than sound.||jet|heli
towers|Skyscrapers||house:.3|Whole neighbourhoods on one lot.||
internet|The Internet|K|sci:.2,mood:4,trade:.2|Mostly pictures of cats.|computers|phone|tablet
robotics|Robotics||craft:.3,build:.2|Beep boop.|computers|drill|circuit
satellites|Satellites||safe:.3,trade:.1,army:.1|See storms and armies from above.|jets|
genetics|Genetics||food:.25,health:.1|Read the book of life.|computers|
green|Green Energy||mood:5,food:.05|Sun and wind power the city.||solar
missiles|Guided Missiles||army:.3,siege:.3|They always find you.|jets|rocket|launcher
stealth|Special Forces||army:.2|You did not read this.|missiles|sniper|smoke|kevlar
ai|Artificial Minds||sci:.3|Politely asks good questions.|internet|
rocketry|Rocketry|K|sci:.1,rocket:1|Reach for the stars.|jets|rocket_part|space_
megafarms|Vertical Farms||food:.3|Fields stacked to the sky.|green|`);
era(6, 200, `
xenobio|Xenobiology||sci:.2,hunt:.2|Study the strange life here.||scanner|xeno
terraform|Terraforming||food:.3,grow:.1|Teach the soil to be friendly.|xenobio|hydro
plasma|Plasma Science||army:.3,mine:.2|Bottled sunlight.||plasma
fusion|Fusion Power||craft:.3,build:.2|A star in a box.|plasma|cell
shields|Energy Shields||def:.4,safe:.2|Walls made of light.|plasma|shield|forcefield
antigrav|Anti-Gravity||travel:.4|Down is optional.|fusion|hover|jetpack
cloning|Fast Cryo-Revival||grow:.25|Wake the sleepers faster.||
quantum|Quantum Computing||sci:.35|Yes and no at once.|fusion|
hivetalk|Hive Speech||mood:5,trade:.2|Learn to chirp politely.|xenobio|
nanotech|Nanotechnology||craft:.25,health:.2|Machines too small to see.|quantum|nano
domes|Mega Domes||house:.35|Cities under glass.||
beasts|Alien Taming||tame:.5|Some of them like head rubs.|xenobio|
warp|Warp Theory||sci:.2,travel:.3|Fold the map.|quantum|singularity|star
unity|One People||mood:10,grow:.1|A new home, together.|terraform|`);
for (const t of TECHS) for (const r of t.req) if (!TK[r]) throw new Error('tech ' + t.k + ' needs unknown ' + r);
export const eraTechs = e => TECHS.filter(t => t.e === e); export const keyTechs = e => TECHS.filter(t => t.e === e && t.key);
export const FXN = { food: 'Food', wood: 'Wood', mine: 'Mining', hunt: 'Hunting', fish: 'Fishing', tame: 'Taming', craft: 'Crafting', gold: 'Gold', trade: 'Trade', travel: 'Transport', sci: 'Science', learn: 'Skill', grow: 'Growth', house: 'Housing', army: 'Army', def: 'Defence', siege: 'Siege', mood: 'Mood', health: 'Health', build: 'Building', safe: 'Safety' };
export const fxText = fx => Object.entries(fx).filter(([k]) => FXN[k]).map(([k, v]) => k === 'mood' ? `+${v} Mood` : `+${Math.round(v * 100)}% ${FXN[k]}`).join(', ');
