// Names other people get to read: which ones are not allowed, and when two of them are too much alike. Used by the game and by the server.
// The words are written shifted by 13 letters, so nobody has to look at them here.
const un = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)).split(' ');
const ANY = un('shpx sipx shx spx cuhpx fuvg ovgpu ovngpu phag avttre avttn snttbg ergneq juber fyhg nffubyr nefrubyr nffjvcr wnpxnff qhzonff zbgures cbea cravf intvan chffl chffvrf pbpxfhpx qvpxurnq encvfg anmv uvgyre urvyu genaal jnaxre gjng obyybpx wvmm qvyqb obbo gvggvrf oybjwbo unaqwbo evzwbo uragnv crqbcuvy cnrqb zbyrfg vaprfg xvyylbhefry rwnphyng znfgheong betnfz pyvgbevf fpebghz grfgvpyr cebfgvghg onfgneq cvff zvreqn craqrwb fpurvff fpurvffr nefpuybpu sbgmr uherafbua jvpufre chgnva fnybcr raphyr pbaaneq xhxyhkxyna juvgrcbjre tnfpunzore frkl');
const WORD = un('nff nefr snt sntf qvpx qvpxf phz phzf encr encrq encrf xvxr fcvp puvax tbbx qlxr pbba jnax gvgf gvg nany nahf obare zvys crqb xlf xxx pyvg frzra ubbxre frk chgn chgb zreqr ubr ubrf gubg avt avtf shd urvy cevpx');
/** Harmless words with a bad one inside. */
const FINE = /scunthorpe|torpedo|shii?take|therapist|snigger|salt ?water|melt ?water|wrist ?watch|matsushita/g;
const ALIKE = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's', к: 'k', м: 'm', т: 't', в: 'b', н: 'h', ԁ: 'd', һ: 'h', α: 'a', ε: 'e', ο: 'o', ρ: 'p', ν: 'v', κ: 'k', τ: 't', ι: 'i', υ: 'u', χ: 'x', ı: 'i', ø: 'o', ł: 'l', đ: 'd', ß: 'ss', æ: 'ae', œ: 'oe' }, LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', 9: 'g', '@': 'a', $: 's', '!': 'i' };
/** Letters without accents, and letters of other alphabets that look the same turned into plain ones. */
const plain = s => String(s || '').normalize('NFKC').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\x00-\x7f]/g, c => ALIKE[c] || c);
/** Two names with the same key count as the same name: capitals, accents, spaces, dots and dashes do not matter, and neither do letters that look the same. */
export const nameKey = s => plain(s).replace(/[-_. ]/g, '').replace(/[1l|]/g, 'i').replace(/0/g, 'o');
/** Every letter may be repeated, doubled letters have to be at least double, and i may be an l. */
const rx = w => w.replace(/(.)\1*/g, (m, c) => (c === 'i' ? '[il]' : c) + (m.length > 1 ? `{${m.length},}` : '+')).replace(/^(t\+w\+a\+t\+)$/, '$1(?!er|ch)');
const BAD = new RegExp(ANY.map(rx).join('|')), ONE = new RegExp('^(?:' + WORD.map(rx).join('|') + ')$');
/** Is there a word in this name that nobody should have to read? */
export function rude(name) {
  const raw = String(name || '').normalize('NFKC'), leet = s => plain(s).replace(/[0-9@$!]/g, c => LEET[c] || ''), all = s => s.replace(FINE, ' ').replace(/[^a-z]/g, '');
  if (BAD.test(all(leet(raw))) || BAD.test(all(plain(raw)))) return true;
  const parts = raw.replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2').split(/[\s_.\-]+/), W = [raw.replace(/[\s_.\-]+/g, ''), ...parts, ...parts.map(p => p.replace(/\d+/g, '')), ...parts.flatMap(p => p.split(/\d+/))];
  return W.some(w => { const q = leet(w).replace(/[^a-z]/g, ''); return q.length > 2 && (ONE.test(q) || ONE.test(q.replace(/^x+|x+$/g, ''))); });
}
export const RUDE = 'Please pick a name without bad words in it.';
