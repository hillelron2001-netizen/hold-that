// The keyboard: what each action is bound to, kept in this browser. Everything else asks here, so a rebind reaches the
// controls, the hints, the help screen and the tutorial's words at once.
import { store, SET, everyone } from './settings.js';
import { clash } from './keyshare.js'; import { splitChord } from './keychord.js'; import { cleanMap, fromOld, preset, presetNow, takeGroups, placesOf, splitPlace, isCombo } from './padmap.js';

/* What a fight needs is within the left hand's reach from W A S D, as the big shooters have it: twenty keys (SHORT). Left of T, G and B, nothing further.
   An action that means something only now and then stands on one of those keys and does its part when its moment comes (keyshare.js): the blade thrown with Reload's, a ghost's and a dead man's keys, mines, talking, the watch.
   Everything else is on no key until a player gives it one: the menus have it */
export const ACTIONS = [
  ['Move', [['forward', 'Forward: crawl, or trim in the air', 'KeyW'], ['back', 'Back: crawl, or brake in the air', 'KeyS'], ['left', 'Left', 'KeyA'], ['right', 'Right', 'KeyD'],
    ['push', 'Push off where you look (hold to charge). In the air: kick', 'Space'], ['grab', 'Grab: hold on, catch, swing, grip a body', 'ShiftLeft'], ['tuck', 'Tuck your knees; on a surface, crouch. Twice quickly: your view level again', 'KeyC'],
    ['lineL', 'Rope, left hand (hold)', 'KeyQ'], ['lineR', 'Rope, right hand (hold)', 'KeyE'],
    ['stow', 'Hands: weapon on its clip, both hands free, and the two mouse buttons are your two ropes. Again takes it out', 'KeyX'],
    ['kick', 'Kick. Held, both feet', null], ['lookL', 'Look left', null], ['lookR', 'Look right', null], ['lookU', 'Look up', null], ['lookD', 'Look down', null], ['lookSlow', 'Look slower, while you hold it: for a careful shot', null],
    ['turnBack', 'Turn round, to what is behind you', null], ['levelView', 'Look straight ahead again, neither up nor down', null]]],
  ['Weapons', [['use', 'Use: your weapons back at your crate, or the machine gun within reach', 'KeyF'],
    ['slot1', 'Weapon 1: the gun, where you carry one', 'Digit1'], ['slot2', 'Weapon 2: the sword, where you carry one', 'Digit2'], ['slot3', 'Weapon 3: the M24, where you carry one', 'Digit3'], ['slot4', 'Weapon 4: the grenades, where you carry any', 'Digit4'], ['slot5', 'Weapon 5: the handgun, where you carry one', 'Digit5'], ['slot6', 'Weapon 6: the shotgun, where you carry one', 'Digit6'],
    ['reload', 'Reload: a tap puts your fullest spare magazine in, a second tap drops the old one (faster), held on it tops your magazines up', 'KeyR'], ['last', 'Last weapon: the one you held before this one', 'Tab'], ['nade', 'Throw a grenade, without changing weapons', 'KeyG'], ['lay', 'Lay a mine on the surface you touch (a battle with mines)', 'KeyT'], ['detonate', 'Set off every mine you laid, wherever you are', 'KeyT'], ['throw', 'Throw the sword', 'KeyR'],
    ['fire', 'Fire. With the sword in your hand, cut', null], ['blade', 'Block, while you hold it with the sword in your hand. With a gun in your hand, its sights', null]]],
  ['Orders', [['orders', 'Orders to your squad: opens the list. A number gives one, or the wheel and a click; again, the next squad', 'KeyZ'], ['follow', 'Follow me', null], ['hold', 'Hold that star', null], ['gate', 'Rush the gate', null], ['spread', 'Spread out', null], ['lock', 'Lock on me: fly as one block', null], ['talk', 'Hold, say an order, let go (Voice orders, in Settings)', 'KeyV'],
    ['squad1', 'Your orders go to squad 1', null], ['squad2', 'Your orders go to squad 2', null], ['squad3', 'Your orders go to squad 3', null], ['squad4', 'Your orders go to squad 4', null], ['squad5', 'Your orders go to squad 5', null], ['squadAll', 'Your orders go to every squad', null]]],
  ['View', [['replay', 'Replay: your last strike, or the last one on you. Again, or any key, goes back to the fight', 'KeyR'], ['view', 'Third person: see yourself from behind. Again for your own eyes', null],
    ['watch', 'The phone: a tap opens it, held you talk to it', 'KeyB'],
    ['ghost', 'Ghost: out of your body once you are out of the fight, and out of any body you entered; on the title, into the battle behind it', 'KeyF'],
    ['inspect', 'Inspect, as a ghost: see yourself from outside. 1 to 5 change the shot, the mouse turns round you, the wheel comes nearer', 'KeyX'], ['film', 'Inspect: film what you see, to a video on this computer. Again to stop', 'KeyG'], ['help', 'The key card: every key at a glance, over the battle. Again, or held and let go, puts it away', null], ['map', 'Tactical map', null], ['mapRange', 'Tactical map: near, middle, the whole room', null], ['mute', 'Sound on or off', null], ['restart', 'Restart on the spot (a battle of your own)', null],
    ['cops', 'Call the police on whoever you look at: they take that player to jail, out of the battle for good. Held, they come after you. In a battle of your own', 'Digit7']]],
];
// what the real swing adds (an experiment): listed and bindable only where the swing is on
// the weapons by number, in the order of the rules' SLOTS (the command's `slot` is the place, from 1), and the squads your orders go to, the last of them every squad
export const SLOT_ACTIONS = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'];
export const SQUAD_ACTIONS = ['squad1', 'squad2', 'squad3', 'squad4', 'squad5', 'squadAll'];
export const SHORT = ['forward', 'back', 'left', 'right', 'push', 'grab', 'tuck', 'lineL', 'lineR', 'stow', 'use', ...SLOT_ACTIONS, 'reload', 'last', 'nade', 'orders'];
// Hold to speak an order: listed and bindable only with Voice orders on
export const VOICE_ACTIONS = ['talk'];
// What the mouse does, for a player without one. On no key in the ordinary map: null is that, in a saved map too. Listed only where it is asked for (noMouse)
export const MOUSE_ACTIONS = ['lookL', 'lookR', 'lookU', 'lookD', 'fire', 'blade', 'kick', 'lookSlow', 'turnBack', 'levelView'];
export const actionsFor = (voiceOn, noMouse = false) => ACTIONS.map(([group, list]) => [group, list.filter(([id]) => (voiceOn || !VOICE_ACTIONS.includes(id)) && (noMouse || !MOUSE_ACTIONS.includes(id)))]);
const DEFAULTS = Object.fromEntries(ACTIONS.flatMap(([, list]) => list.map(([id, , code]) => [id, code])));
// an action still where it came, on a key of the short list's, for its moment: it is no command of that key's own
export const isExtra = id => !SHORT.includes(id) && KEY[id] !== null && KEY[id] === (readyFor(SET) === LEFT_MOUSE ? mirrorKey(DEFAULTS[id] || '') : DEFAULTS[id]);
// a keymap saved before an action existed. Anything else a person chose stays, and a new action it is in the way of takes a free key.
// An action that is gone (freezing your own legs was on F) is dropped from a saved map, so its key is free again
const SPARE = ['BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyJ', 'KeyK', 'KeyN', 'KeyF', 'Minus', 'Equal', 'Backslash', 'Slash', 'Backquote', 'F6', 'F7', 'F8', 'F9', 'F10', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'Delete'];
/* KEYS_V: the key map's version, saved beside it. 2: the weapons took the numbers and Tab (1 to 4 put a weapon in your hand, Tab the one before it), the action came (F),
   the squads became actions of their own (5 to 9, and 0 for all of them; they were 1 to 6 and on no key map) and the map moved off Tab.
   A map saved before that holds every action as it stood, so a key somebody chose and a key nobody touched look the same in it. One thing can be told: the map still on Tab was never moved,
   so it goes to its new key and Tab is the last weapon's. Everything else in it stays as saved, and a new action whose key is taken by one of those gets a free one */
// 3: the grenade is on G and Rush the gate on V. Both on their old keys were never moved, so they swap; anything else stays as saved
// 4: Reload is on R, where Turn upright was; that one is gone since, so R is free in any map saved before
// 5: about forty-eight keys became twenty. A key still where it was before (WAS) was nobody's choice, and goes where the new list has it, or to no key; one he had moved stays his, and what the new list wanted there finds a free one
// 6: the handgun is weapon 5, on 5. A 5 of the build before the short list had it too, with the squads one up (SQUADS_5): that one has no orders' key, and is put through the short list now
export const KEYS_V = 7;
const WAS = { stow: 'KeyY', lay: 'KeyU', detonate: 'KeyI', throw: 'KeyT', follow: 'KeyZ', hold: 'KeyX', gate: 'KeyV', spread: 'KeyB', lock: 'KeyL', talk: 'KeyK', squad1: 'Digit5', squad2: 'Digit6', squad3: 'Digit7', squad4: 'Digit8', squad5: 'Digit9', squadAll: 'Digit0',
  replay: 'KeyN', view: 'Comma', watch: 'F4', ghost: 'KeyO', inspect: 'KeyP', film: 'Period', help: 'KeyH', map: 'Backquote', mapRange: 'KeyJ', mute: 'KeyM', restart: 'Backspace' };
const SQUADS_5 = { squad1: 'Digit6', squad2: 'Digit7', squad3: 'Digit8', squad4: 'Digit9', squad5: 'Digit0', squadAll: 'Minus' };
// The system key is never an action's: the system takes it before the page hears of it. Ctrl and Alt may be (the panel at the key warns of what the browser does with them, and main.js asks before a tab closes in a fight),
// alone or with another key (keychord.js). A saved map with a system key in it gets that one's default back
export const BROWSER_KEYS = ['MetaLeft', 'MetaRight', 'OSLeft', 'OSRight'];
// what a browser calls a key: letters and digits, nothing else. A map comes from storage or from another player's code, and its keys are written into the page
const isKey = code => typeof code === 'string' && /^[A-Za-z0-9]{1,32}$/.test(code);
export function settleKeys(saved, v = KEYS_V) {
  const kept = { ...saved }; if (v < 2 && kept.map === 'Tab') delete kept.map; if (v < 3 && (kept.nade ?? 'KeyV') === 'KeyV' && (kept.gate ?? 'KeyG') === 'KeyG' && !Object.keys(kept).some(id => id !== 'nade' && id in DEFAULTS && kept[id] === 'KeyV')) { delete kept.nade; delete kept.gate; }  
  for (const id in kept) if (!(id in DEFAULTS) || kept[id] !== null && !isKey(kept[id]) || BROWSER_KEYS.includes(kept[id])) delete kept[id];
  if (v < 3 && kept.gate === 'KeyG') delete kept.gate; if (v < 3 && kept.nade === 'KeyV') delete kept.nade; // (where the two came until then)
  if (v < 7 && kept.cops === 'Digit6' && !('slot6' in kept)) delete kept.cops; // (6 is the shotgun's since 7, and Call the police went to 7 with it)
  const long5 = v === 5 && 'slot5' in kept && !('orders' in kept), was = long5 ? { ...WAS, ...SQUADS_5 } : WAS; if (v < 5 || long5) for (const id in was) if (kept[id] === was[id]) delete kept[id];
  // (a key of the new list is free when nothing is on it but what the new list has there too)
  const out = { ...kept }, home = id => Object.keys(kept).every(o => kept[o] !== DEFAULTS[id] || DEFAULTS[o] === DEFAULTS[id]), used = new Set([...Object.values(kept), ...Object.keys(DEFAULTS).filter(id => !(id in kept)).map(id => DEFAULTS[id])]);
  for (const id in DEFAULTS) if (!(id in kept)) { if (DEFAULTS[id] === null) { out[id] = null; continue; } const code = home(id) ? DEFAULTS[id] : SPARE.find(c => !used.has(c)); out[id] = code; used.add(code); }
  return out;
}
// the keys until the player changes one: the game's, with everyone's default on them (settings.js). A player who changed any has them all as he left them
// (what is stored, or null when that is nothing: an empty list is no change either)
const keptKeys = () => { const k = store.get('keys', null); return k && typeof k === 'object' && Object.keys(k).length ? k : null; };
export const plainMap = () => { const e = everyone(); if (!e || !e.keys) return { ...DEFAULTS };
  const map = { ...DEFAULTS, ...e.keys }; for (const id in DEFAULTS) if (DEFAULTS[id] && !(id in e.keys) && Object.keys(e.keys).some(o => e.keys[o] === DEFAULTS[id] && clash(o, id))) delete map[id]; return settleKeys(map); }; // (a key that default gave to something else is not this action's too: settleKeys finds it a free one)
// (Default keys stored the whole list until 2026-12-27: a browser with every key where the game puts it has changed none. Once)
if (!store.get('keysOnce', false)) { const k = keptKeys(); if (k && !store.get('keysMine', null)) { const now = settleKeys(k, store.get('keysV', 1)); if (Object.keys(DEFAULTS).every(id => now[id] === DEFAULTS[id])) { store.set('keys', {}); store.set('keysV', KEYS_V); } } store.set('keysOnce', true); }
export const KEY = keptKeys() ? settleKeys(keptKeys(), store.get('keysV', 1)) : plainMap();
export const followKeys = () => { if (!keptKeys()) Object.assign(KEY, plainMap()); }; // (everyone's default was changed)
const save = () => { store.set('keys', KEY); store.set('keysV', KEYS_V); };

// every action on a key: one, or a few that may share it (keyshare.js)
export function actionsOn(code) { if (!code) return []; const l = Object.keys(DEFAULTS).filter(id => KEY[id] === code); return !l.length && code === 'ShiftRight' && KEY.grab === 'ShiftLeft' ? actionsOn('ShiftLeft') : l; }
// a shared key held: the ones it did not mean when it went down, which its being held must not do either
export const quiet = new Map();
export const means = (code, id) => KEY[id] === code && !(quiet.has(code) && quiet.get(code).has(id));
export const actionOf = code => { if (!code) return null; for (const id in KEY) if (KEY[id] === code) return id; return code === 'ShiftRight' && KEY.grab === 'ShiftLeft' ? 'grab' : null; };
// bind a key. What is on it already stays, if the two can share it; one that contradicts the new one takes the key the new one left, or a free one, so nothing is ever left with no key.
// False: a browser's key (BROWSER_KEYS), refused. Else the actions that had to move
export function rebind(id, code) {
  if (BROWSER_KEYS.includes(code)) return false; const old = KEY[id], left = old !== code ? old : null, moved = actionsOn(code).filter(o => clash(o, id)), spare = () => SPARE.find(c => !actionsOn(c).length), fits = (o, c) => c && !actionsOn(c).some(x => clash(x, o)); KEY[id] = code;
  // (an action of a fight has the key that was left even if one from More keys is in its way there: that one goes to the new key, or a free one)
  const way = left ? actionsOn(left).filter(o => !SHORT.includes(o) && moved.some(m => SHORT.includes(m) && clash(o, m))) : []; for (const o of [...moved, ...way]) KEY[o] = null;
  for (const m of moved) KEY[m] = fits(m, left) ? left : spare() || old; for (const o of way) KEY[o] = fits(o, code) ? code : spare() || old; save(); return [...moved, ...way];
}
// who is on a key an action is to go to: those that contradict it, and those it could share the key with. And keys put as they are given (null: none): the panel at the key asks first (keypanel.js)
export const takers = (id, code) => { const l = actionsOn(code).filter(o => o !== id); return { leave: l.filter(o => clash(o, id)), stay: l.filter(o => !clash(o, id)) }; };
export function setKeys(map) { Object.assign(KEY, map); save(); }
// the keys and the controller's buttons of a setup brought from elsewhere (combos.js readSetup)
export function takeKeys(keys, v = KEYS_V) { Object.assign(KEY, settleKeys(Object.fromEntries(Object.entries(keys).filter(([id]) => Object.hasOwn(DEFAULTS, id))), v)); save(); }
// the map a ready keyboard is, or the game's own
export const mapOf = name => name && Object.hasOwn(MAPS_BY, name) ? MAPS_BY[name] : DEFAULTS;
// the keys as they are, and the way back to them (a shared setup taken back)
export function keepKeys() { const map = { ...KEY }, kept = [['keys', {}], ['keysV', KEYS_V], ['keysMine', null]].map(([k, d]) => [k, store.get(k, d)]); return () => { Object.assign(KEY, map); for (const [k, v] of kept) store.set(k, v); }; }
export function resetKeys() { Object.assign(KEY, plainMap()); store.set('keys', {}); store.set('keysV', KEYS_V); store.set('keysMine', null); }
export const held = (keys, id) => (keys.has(KEY[id]) && means(KEY[id], id)) || (id === 'grab' && KEY.grab === 'ShiftLeft' && keys.has('ShiftRight') && !Object.values(KEY).includes('ShiftRight') && !(quiet.has('ShiftRight') && quiet.get('ShiftRight').has('grab')));

/* Playing without a mouse: one ready key map (setKeyboard), WASD and the arrows: the short list as it is, and seven keys for the right hand. Its name is in WORDS.set.keyboards.
    Middle and ring on the arrows, index on Enter and ', thumb on /. Whatever is held together is under different fingers, and the sword's key (held for the sights) is never under the finger that fires.
   No Ctrl, Alt, system or F key (the browser's) */
export const KEYBOARDS = {
  arrows: { ...DEFAULTS, lookL: 'ArrowLeft', lookR: 'ArrowRight', lookU: 'ArrowUp', lookD: 'ArrowDown', fire: 'Enter', blade: 'Slash', kick: 'Quote' },
};
// there were four more for a day (2026-12-26), one for a laptop, one mirrored, two for one hand. Whoever had one has the one above, in his settings and in a setup he saved
const GONE = ['laptop', 'lefty', 'left', 'right'];
export const keyboardNow = name => GONE.includes(name) ? 'arrows' : name;
// (and the one above was longer before the short list, version 5)
export function settleKeyboard(S, v = store.get('keysV', 1)) { if (!GONE.includes(S.noMouse) && !(v < 5 && Object.hasOwn(KEYBOARDS, S.noMouse))) return false; S.noMouse = keyboardNow(S.noMouse); return setKeyboard(S.noMouse); }
/* The mouse in the left hand (Settings, Left-handed): the same keys for the right hand, mirrored about the middle of the keyboard, T G B, as left-handed players of the big shooters turn theirs over. W is I, E and Q are U and O, R is Y, Shift the right Shift.
   Two pairs do not change sides, for left is left in either hand: aside, and the ropes */
export const LEFT_MOUSE = 'mouseLeft';
const ROWS = ['Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9', 'KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO', 'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL', 'KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period'].map(r => r.split(' ')), PAIRS = [['Tab', 'KeyP'], ['ShiftLeft', 'ShiftRight'], ['ControlLeft', 'ControlRight']];
export function mirrorKey(code) { for (const r of ROWS) { const i = r.indexOf(code); if (i >= 0) return r[r.length - 1 - i]; } for (const [a, b] of PAIRS) if (code === a) return b; else if (code === b) return a; return code; }
const SIDES = { left: 'right', right: 'left', lineL: 'lineR', lineR: 'lineL' }, MAPS_BY = { ...KEYBOARDS, [LEFT_MOUSE]: Object.fromEntries(Object.keys(DEFAULTS).map(id => [id, DEFAULTS[id] && mirrorKey(DEFAULTS[SIDES[id] || id])])) };
// the ready keyboard a player's settings ask for: the one without a mouse, else the mirrored one of a left-hander with the mouse in his left hand, else null: his own keys
export const readyFor = S => typeof S.noMouse === 'string' && Object.hasOwn(KEYBOARDS, S.noMouse) ? S.noMouse : S.lefty && S.mouseLeft ? LEFT_MOUSE : null;
// A ready keyboard on or off: a ready keyboard is put on and the player's own map kept (keysMine), or, with null, his own comes back
export function playKeys(name) {
  if (name) { if (!Object.hasOwn(MAPS_BY, name)) return false; if (!store.get('keysMine', null)) store.set('keysMine', { v: KEYS_V, keys: { ...KEY } }); return setKeyboard(name); }
  const m = ownKeys(); if (m && m.keys) { Object.assign(KEY, settleKeys(m.keys, m.v)); save(); store.set('keysMine', null); } else if (MOUSE_ACTIONS.some(id => KEY[id]) || keyboardOf()) resetKeys(); return true; // (with the mouse already on there is nothing to give back, and nothing changes)
}
export const ownKeys = () => store.get('keysMine', null);
// Default keys: the ordinary map, or, without a mouse, the ready keyboard he chose as it was made, his own map left where it is kept
export function defaultKeys(name) { if (!name || !setKeyboard(name)) resetKeys(); }
// The keys of a setup brought from elsewhere (combos.js), with the ready keyboard they were made from, or none. An ordinary map is his own from now on, so one kept from before must not come back over it.
// One made to play without a mouse goes on like a ready keyboard, his own kept (own: the one to keep, when a setup is taken back). The name of the keyboard he is on after it, or null
export function bringKeys(keys, name, own = null, v = KEYS_V) {
  if (typeof name !== 'string' || !Object.hasOwn(MAPS_BY, name) || name !== LEFT_MOUSE && !['lookL', 'lookR', 'fire'].every(id => keys[id])) name = null;
  if (name) store.set('keysMine', own || ownKeys() || { v: KEYS_V, keys: { ...KEY } }); else store.set('keysMine', null); if (!name || name === LEFT_MOUSE) keys = Object.fromEntries(Object.entries(keys).filter(([id]) => !MOUSE_ACTIONS.includes(id)));
  takeKeys(keys, v); return name;
}
/* Enter opens the chat and skips a step of the tutorial; a keyboard without a mouse may have it for something of the game's. A watcher and a ghost have no use for most of those, so there it talks, but for the keys they fly and look with;
   and in the tutorial the two it never teaches or needs give way. what: 'talk' or 'skip' */
const FLIES = ['forward', 'back', 'left', 'right', 'grab', 'lookL', 'lookR', 'lookU', 'lookD', 'lookSlow', 'turnBack', 'levelView'], UNTAUGHT = ['lock', 'watch'];
export function enterDoes(code, what) { const on = actionsOn(code); return what === 'talk' ? !input.noMouse || !on.some(id => FLIES.includes(id)) : !on.some(id => !input.noMouse || !UNTAUGHT.includes(id)); }
export const enterFor = what => ['Enter', 'NumpadEnter'].filter(c => enterDoes(c, what)).map(keyName)[0] || '';
export function setKeyboard(name) { if (!Object.hasOwn(MAPS_BY, name)) return false; Object.assign(KEY, MAPS_BY[name]); save(); return true; }
// which of them a map is, key for key. Null: the ordinary one, or one somebody changed
export const keyboardOf = (map = KEY) => Object.keys(MAPS_BY).find(n => Object.keys(DEFAULTS).every(id => map[id] === MAPS_BY[n][id])) || null;

// a code as a person reads it
export function keyName(code) {
  if (!code) return 'No key'; const pair = splitChord(code); if (pair.mod) return pair.mod + '+' + keyName(pair.code);
  if (code.startsWith('Numpad')) { const k = code.slice(6); return 'Num ' + ({ Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.' }[k] || k); }
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({ ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Semicolon: ';', Quote: "'", Comma: 'Comma', Period: 'Period', Slash: '/', Backquote: '~', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', CapsLock: 'Caps', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Delete: 'Del' })[code] || code;
}
// the pad's buttons, and whether a pad was the last thing touched: while it was, the same words name those instead
// noMouse: the keys do what the mouse did, and the words name them
export const input = { padMap: null, pad: false, ps: false, touch: false, noMouse: false };
const PS = { A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Back: 'Share', Start: 'Options' };
const PADS = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 4: 'LB', 5: 'RB', 6: 'LT', 7: 'RT', 8: 'Back', 9: 'Start', 10: 'L3', 11: 'R3', 12: 'D-pad ↑', 13: 'D-pad ↓', 14: 'D-pad ←', 15: 'D-pad →' }, called = t => input.ps && PS[t] || t;
/* What the controller's buttons do: PAD_MAP, { place: [actions] } (padmap.js), any action on any button. Kept as 'padmap' once the player changes it; until then it is the game's own.
   'pad' was the map before it, ten acts that changed places */
export const PAD_NOT = ['forward', 'back', 'left', 'right', 'lookL', 'lookR', 'lookU', 'lookD', 'lookSlow', 'inspect', 'film']; // (the sticks', and what only a ghost with a keyboard has)
export const padActions = voiceOn => ACTIONS.map(([t, l]) => [t, [...l.filter(([id]) => !PAD_NOT.includes(id) && (voiceOn || !VOICE_ACTIONS.includes(id))).map(([id]) => id), ...(t === 'Orders' ? ['squadNext'] : [])]]);
const padKnows = id => id === 'squadNext' || Object.hasOwn(DEFAULTS, id) && !PAD_NOT.includes(id) || isCombo(id);
export let PAD_MAP = cleanMap(store.get('padmap', null), padKnows) || fromOld(store.get('pad', null)) || preset('standard');
export function putPad(map) { PAD_MAP = cleanMap(map, padKnows) || {}; store.set('padmap', PAD_MAP); }
export const setPad = name => { PAD_MAP = preset(name); if (name === 'standard') { store.set('padmap', null); store.set('pad', null); } else store.set('padmap', PAD_MAP); }, padPreset = () => presetNow(PAD_MAP);
// a setup brought from elsewhere, of this map or the one before; groups: its combos, which may name a button of their own
export function takePad(map, groups) { const m = cleanMap(map, padKnows) || fromOld(map) || preset('standard'); takeGroups(m, groups); putPad(m); }
// combos of the player's that still name a button of their own: on the map from here on. Whether there were any
export function padFromGroups(groups) { const m = { ...PAD_MAP }; if (!takeGroups(m, groups)) return false; putPad(m); return true; }
// a combo that is gone is on no button
export function padDrop(live) { const m = Object.fromEntries(Object.entries(PAD_MAP).map(([p, l]) => [p, l.filter(id => !isCombo(id) || live.includes(id))]).filter(([, l]) => l.length)); if (Object.keys(m).length !== Object.keys(PAD_MAP).length) putPad(m); }
// any of its buttons by its number, and a place as it is said: LT + Y, hold B, A twice
export const padButtonName = i => called(PADS[i] || '');
export const padPlace = p => { const s = splitPlace(p), n = padButtonName(s.at); return s.held != null ? padButtonName(s.held) + ' + ' + n : s.how === 'h' ? 'hold ' + n : s.how === 'd' ? n + ' twice' : n; };
// (input.padMap: the fixed one of a player whose keys come out as a controller, duokeys.js)
export const padPlaceOf = id => placesOf(input.padMap || PAD_MAP, id)[0] || null, padButtonOf = (id, or) => { const p = padPlaceOf(id); return p ? splitPlace(p).at : or; };
const PAD_SAYS = { forward: 'L stick ↑', back: 'L stick ↓', left: 'L stick ←', right: 'L stick →', look: 'R stick' }, PAD_SAME = { line2: 'lineL', toons: 'squadNext' };
export const padName = id => { if (PAD_SAYS[id]) return PAD_SAYS[id]; if (id === 'pause') return called('Start'); if (id === 'skip') return called('Back'); if (id === 'scope') { const p = padPlaceOf('blade'); return p ? 'hold ' + padPlace(p).replace(/^hold /, '') : ''; } const p = padPlaceOf(PAD_SAME[id] || id); return p ? padPlace(p) : id === 'ghost' ? 'L3 + R3' : ''; }; // (both sticks are out of the body whatever else is)
// the buttons on a touch screen, by the names they carry. No roll, no map, no mute there: those have no name. Use is there only while there is something to use
const TOUCH = { ghost: 'Be a ghost', forward: 'Move stick ↑', back: 'Move stick ↓', left: 'Move stick ←', right: 'Move stick →', push: 'Push', grab: 'Grab', tuck: 'Tuck', kick: 'Kick', lineL: 'Rope L', lineR: 'Rope R',
  last: 'Gun', nade: 'Grenade', use: 'Use', reload: 'Reload', stow: 'Hands', throw: 'Throw', follow: 'Orders: Follow me', hold: 'Orders: Hold that star', spread: 'Orders: Spread out', gate: 'Orders: Rush the gate', lock: 'Orders: Lock on me', help: 'II, then Help', fire: 'Fire', blade: 'Sword', scope: 'Scope', look: 'Drag', pause: 'II', toons: 'Tap a squad' };
export const touchName = id => TOUCH[id];
export const kbd = id => `<kbd>${input.pad && !(id.startsWith('look') && id !== 'look') ? padName(id) || '–' : input.touch && TOUCH[id] ? TOUCH[id] : keyName(KEY[id])}</kbd>`;
// the four move keys together
export const kbdMove = () => input.pad ? '<kbd>L stick</kbd>' : input.touch ? '<kbd>Move stick</kbd>' : ['forward', 'left', 'back', 'right'].map(kbd).join('');
