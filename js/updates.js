// updates.js — the version of the game and what changed. Raise VERSION and add an entry on top for every update.
export const VERSION = '1.3.1';
export const UPDATES = [
  { v: '1.3.1', n: 'Small fix', l: ['Friends who join with one click are called by the name of their account'] },
  { v: '1.3.0', n: 'Your own account', l: [
    'Sign in: make an account on the title screen. Your saved games and achievements are then there on every computer',
    'Friends list: add friends by name, see who is playing, and join their open world with one click, without a code',
    'The switch for buildings on the minimap is on the minimap now: press P, or click the little house while the menu is open',
    'When a friend closes their world, your mouse is free again right away'] },
  { v: '1.2.2', n: 'Playing together works again', l: [
    'Fixed: the game froze when enemy tanks drove into a battle',
    'Before you open your world or join a friend, the game looks for a new version and offers it, so that everybody has the same one',
    'Small fixes no longer keep friends apart: 1.2.2 and a later 1.2.3 can play together'] },
  { v: '1.2.0', n: 'Play together', l: [
    'Play with friends: open your world in the menu, give them the 5-letter code, and up to 8 people can explore, build and fight together',
    'Friends keep their own bag and pets in your world for the next visit. Press Enter to say something',
    '50 achievements, on their own page in the menu',
    'Controller support for Xbox and PlayStation controllers, in the game and in every window. Look speed and vibration are in the settings',
    'A Tyrannosaurus Rex can be tamed with raw meat and ridden'] },
  { v: '1.1.1', n: 'Small fixes', l: ['Cavewomen have eyebrows again', 'New building: Terrace Gardens, stepped floors with trees on every terrace, in place of the Twin Towers'] },
  { v: '1.1.0', n: 'The big one', l: [
    'People look like classic block game skins now: flat hair and hats, bald cavemen, and no eyebrows',
    'Cannibals and enemy soldiers dressed for their land, and real animals, instead of zombies, skeletons and fairies',
    'Armour and shields show on your body',
    'Early game: wolf sleds, raptor chariots, bear claws that make you run faster, vine hooks, secret recipes, and question marks on the minimap to discover',
    'Maker\'s Memory Stone: craft workbench items anywhere',
    'Watch battles from above, or travel there and fight',
    'Sandbox: take any item for free, and spawn eggs for every creature',
    'Water flows and dries up properly, and you can climb out of it. Rain and snow just happen',
    'New world in space: one big island, alien nations, 72 more animals, 8 more bosses, and an ending',
    'Dinosaurs die out slowly instead of all at once',
    'The towns of other nations are full of people now, with a leader you can visit',
    'Faster rides, brighter caves, easier bosses, more kinds of letters and fewer of them',
    'Buildings on the minimap, F to get out, X to cancel a building, Q to drop from the bag',
  ] },
  { v: '1.0.0', n: 'First version', l: ['From caveman to a new planet'] },
];
/** Two versions that only differ in the last number can play together. */ export const fits = (a, b) => { const q = v => String(v).split('.').slice(0, 2).join('.'); return q(a) === q(b); };
export const newer = (a, b) => { const A = String(a).split('.'), B = String(b).split('.'); for (let i = 0; i < 3; i++) { const d = (+A[i] || 0) - (+B[i] || 0); if (d) return d > 0; } return false; };
// --- noticing a newer version ----------------------------------------------------------------------------------------------------------------------------
const K = 'dawn-of-blocks:ver'; export const seen = () => { try { return localStorage.getItem(K); } catch { return VERSION; } }; export const markSeen = () => { try { localStorage.setItem(K, VERSION); } catch { } };
let next = null; export const waiting = () => next;
/** Asks whether there is a newer version: the desktop game looks at its update address, a copy on a website looks at its own files. */
export async function check() { try { let r = null; if (window.desktop) r = await window.desktop.check(); else if (!window.claude && location.protocol.startsWith('http')) { const q = await fetch('files.json?t=' + Date.now(), { cache: 'no-store' }); if (q.ok) r = await q.json(); } next = r && r.version && newer(r.version, VERSION) ? { version: r.version, news: Array.isArray(r.news) ? r.news.filter(x => typeof x === 'string').slice(0, 20) : [] } : null; } catch { } return next; }
export async function install(say) { if (window.desktop) { const r = await window.desktop.update(say); if (!r.ok) return r.why || 'The update could not be downloaded. Try again later.'; return ''; } location.reload(); return ''; }
