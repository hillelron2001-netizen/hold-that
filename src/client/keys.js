// The keyboard: what each action is bound to, kept in this browser. Everything else asks here, so a rebind reaches the
// controls, the hints, the help screen and the tutorial's words at once.
import { store } from './settings.js';
import { clash } from './keyshare.js';

export const ACTIONS = [
  ['Move', [['forward', 'Forward: crawl, or trim in the air', 'KeyW'], ['back', 'Back: crawl, or brake in the air', 'KeyS'], ['left', 'Left', 'KeyA'], ['right', 'Right', 'KeyD'],
    ['push', 'Push off where you look (hold to charge). In the air: kick', 'Space'], ['grab', 'Grab: hold on, catch, swing, grip a body', 'ShiftLeft'], ['tuck', 'Tuck your knees; on a surface, crouch. Twice quickly: your view level again', 'KeyC'],
    ['lineL', 'Rope, left hand (hold)', 'KeyQ'], ['lineR', 'Rope, right hand (hold)', 'KeyE'],
    ['stow', 'Hands: weapon on its clip, both hands free, and the two mouse buttons are your two ropes. Again takes it out', 'KeyY'],
    ['kick', 'Kick. Held, both feet', null], ['lookL', 'Look left', null], ['lookR', 'Look right', null], ['lookU', 'Look up', null], ['lookD', 'Look down', null], ['lookSlow', 'Look slower, while you hold it: for a careful shot', null],
    ['turnBack', 'Turn round, to what is behind you', null], ['levelView', 'Look straight ahead again, neither up nor down', null]]],
  ['Weapons', [['use', 'Use: your weapons back at your crate, or the machine gun within reach', 'KeyF'],
    ['slot1', 'Weapon 1: the gun, where you carry one', 'Digit1'], ['slot2', 'Weapon 2: the knife, where you carry one', 'Digit2'], ['slot3', 'Weapon 3: the M24, where you carry one', 'Digit3'], ['slot4', 'Weapon 4: the grenades, where you carry any', 'Digit4'],
    ['reload', 'Reload: a tap puts your fullest spare magazine in, a second tap drops the old one (faster), held on it tops your magazines up', 'KeyR'], ['last', 'Last weapon: the one you held before this one', 'Tab'], ['nade', 'Throw a grenade, without changing weapons', 'KeyG'], ['lay', 'Lay a mine on the surface you touch (a battle with mines)', 'KeyU'], ['detonate', 'Set off every mine you laid, wherever you are', 'KeyI'], ['throw', 'Throw the blade', 'KeyT'],
    ['fire', 'Fire. With the knife in your hand, cut', null], ['blade', 'The knife: a tap cuts, held it guards. With a rifle in your hand, its sights', null]]],
  ['Orders', [['follow', 'Follow me', 'KeyZ'], ['hold', 'Hold that star', 'KeyX'], ['gate', 'Rush the gate', 'KeyV'], ['spread', 'Spread out', 'KeyB'], ['lock', 'Lock on me: fly as one block', 'KeyL'], ['talk', 'Hold, say an order, let go (Voice orders, in Settings)', 'KeyK'],
    ['squad1', 'Your orders go to squad 1', 'Digit5'], ['squad2', 'Your orders go to squad 2', 'Digit6'], ['squad3', 'Your orders go to squad 3', 'Digit7'], ['squad4', 'Your orders go to squad 4', 'Digit8'], ['squad5', 'Your orders go to squad 5', 'Digit9'], ['squadAll', 'Your orders go to every squad', 'Digit0']]],
  ['View', [['replay', 'Replay: your last strike, or the last one on you. Again, or any key, goes back to the fight', 'KeyN'], ['view', 'Third person: see yourself from behind. Again for your own eyes', 'Comma'],
    ['watch', 'The watch, once it is on in Settings: a tap opens it, held you talk to it', 'F4'],
    ['ghost', 'Ghost: out of your body once you are out of the fight, and out of any body you entered; on the title, into the battle behind it', 'KeyO'],
    ['inspect', 'Inspect, as a ghost: see yourself from outside. 1 to 5 change the shot, the mouse turns round you, the wheel comes nearer', 'KeyP'], ['film', 'Inspect: film what you see, to a video on this computer. Again to stop', 'Period'], ['help', 'The key card: every key at a glance, over the battle. Again, or held and let go, puts it away', 'KeyH'], ['map', 'Tactical map', 'Backquote'], ['mapRange', 'Tactical map: near, middle, the whole room', 'KeyJ'], ['mute', 'Sound on or off', 'KeyM'], ['restart', 'Restart on the spot (a battle of your own)', 'Backspace']]],
];
// what the real swing adds (an experiment): listed and bindable only where the swing is on
// the weapons by number, in the order of the rules' SLOTS (the command's `slot` is the place, from 1), and the squads your orders go to, the last of them every squad
export const SLOT_ACTIONS = ['slot1', 'slot2', 'slot3', 'slot4'];
export const SQUAD_ACTIONS = ['squad1', 'squad2', 'squad3', 'squad4', 'squad5', 'squadAll'];
// Hold to speak an order: listed and bindable only with Voice orders on
export const VOICE_ACTIONS = ['talk'];
// What the mouse does, for a player without one. On no key in the ordinary map: null is that, in a saved map too. Listed only where it is asked for (noMouse)
export const MOUSE_ACTIONS = ['lookL', 'lookR', 'lookU', 'lookD', 'fire', 'blade', 'kick', 'lookSlow', 'turnBack', 'levelView'];
export const actionsFor = (voiceOn, noMouse = false) => ACTIONS.map(([group, list]) => [group, list.filter(([id]) => (voiceOn || !VOICE_ACTIONS.includes(id)) && (noMouse || !MOUSE_ACTIONS.includes(id)))]);
const DEFAULTS = Object.fromEntries(ACTIONS.flatMap(([, list]) => list.map(([id, , code]) => [id, code])));
// a keymap saved before an action existed. Anything else a person chose stays, and a new action it is in the way of takes a free key.
// An action that is gone (freezing your own legs was on F) is dropped from a saved map, so its key is free again
const SPARE = ['BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyJ', 'KeyK', 'KeyN', 'KeyF', 'Minus', 'Equal', 'Backslash', 'Slash', 'Backquote', 'F6', 'F7', 'F8', 'F9', 'F10', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'Delete'];
/* KEYS_V: the key map's version, saved beside it. 2: the weapons took the numbers and Tab (1 to 4 put a weapon in your hand, Tab the one before it), the action came (F),
   the squads became actions of their own (5 to 9, and 0 for all of them; they were 1 to 6 and on no key map) and the map moved off Tab.
   A map saved before that holds every action as it stood, so a key somebody chose and a key nobody touched look the same in it. One thing can be told: the map still on Tab was never moved,
   so it goes to its new key and Tab is the last weapon's. Everything else in it stays as saved, and a new action whose key is taken by one of those gets a free one */
// 3: the grenade is on G and Rush the gate on V. Both on their old keys were never moved, so they swap; anything else stays as saved
// 4: Reload is on R, where Turn upright was; that one is gone since, so R is free in any map saved before
export const KEYS_V = 4;
// Ctrl, Alt and the system key are the browser's: held with a move key they are its shortcuts, which a page cannot stop (Ctrl+W closes the tab,
// Ctrl+S and Ctrl+D open a dialog that takes the mouse, Alt alone goes to the browser's menu). None of them can be an action's key, and a saved map that has one gets its default back
export const BROWSER_KEYS = ['ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight'];
// what a browser calls a key: letters and digits, nothing else. A map comes from storage or from another player's code, and its keys are written into the page
const isKey = code => typeof code === 'string' && /^[A-Za-z0-9]{1,32}$/.test(code);
export function settleKeys(saved, v = KEYS_V) {
  const kept = { ...saved }; if (v < 2 && kept.map === 'Tab') delete kept.map; if (v < 3 && (kept.nade ?? 'KeyV') === 'KeyV' && (kept.gate ?? 'KeyG') === 'KeyG' && !Object.keys(kept).some(id => id !== 'nade' && id in DEFAULTS && kept[id] === 'KeyV')) { delete kept.nade; delete kept.gate; }  
  for (const id in kept) if (!(id in DEFAULTS) || kept[id] !== null && !isKey(kept[id]) || BROWSER_KEYS.includes(kept[id])) delete kept[id];
  const out = { ...kept }, used = new Set(Object.values(kept));
  for (const id in DEFAULTS) if (!(id in kept)) { if (DEFAULTS[id] === null) { out[id] = null; continue; } const code = !used.has(DEFAULTS[id]) ? DEFAULTS[id] : SPARE.find(c => !used.has(c)); out[id] = code; used.add(code); }
  return out;
}
export const KEY = settleKeys(store.get('keys', {}), store.get('keysV', 1));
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
  if (BROWSER_KEYS.includes(code)) return false; const old = KEY[id], moved = actionsOn(code).filter(o => clash(o, id)); KEY[id] = code;
  for (const m of moved) { KEY[m] = null; KEY[m] = old && old !== code && !actionsOn(old).some(o => clash(o, m)) ? old : SPARE.find(c => !actionsOn(c).length) || old; } save(); return moved;
}
// the keys and the controller's buttons of a setup brought from elsewhere (combos.js readSetup)
export function takeKeys(keys) { Object.assign(KEY, settleKeys(Object.fromEntries(Object.entries(keys).filter(([id]) => Object.hasOwn(DEFAULTS, id))))); save(); }
export function takePad(map) { Object.assign(PAD_MAP, cleanPad(map)); store.set('pad', PAD_MAP); }
export function resetKeys() { Object.assign(KEY, DEFAULTS); save(); store.set('keysMine', null); }
// the actions a press turns on and the next one off (KEYBOARDS' toggles), and those that are on now. None with a mouse
export const latch = { ids: [], on: new Set() };
export const held = (keys, id) => latch.ids.includes(id) ? latch.on.has(id) : (keys.has(KEY[id]) && means(KEY[id], id)) || (id === 'grab' && KEY.grab === 'ShiftLeft' && keys.has('ShiftRight') && !Object.values(KEY).includes('ShiftRight') && !(quiet.has('ShiftRight') && quiet.get('ShiftRight').has('grab')));

/* Playing without a mouse: whole key maps, the ready ones (setKeyboard), by name; their names are WORDS.set.keyboards. The first is what the setting starts with.
   toggles: what a press should turn on and the next press off, because one hand has no finger left to hold it.
   Which finger is on what decided the keys: whatever is held together is under different fingers, and the knife's key (held for the sights) is never under the finger that fires.
   No Ctrl, Alt, system or F key (the browser's). Shift is only ever held (five taps open Sticky Keys), the right one never (held for eight seconds it opens Filter Keys), and none beside the numpad, whose keys it changes */
export const KEYBOARDS = {
  // the left hand as it always was. The right: middle and ring on the arrows, index on Enter and ', thumb on /
  arrows: { toggles: [], keys: { ...DEFAULTS, lookL: 'ArrowLeft', lookR: 'ArrowRight', lookU: 'ArrowUp', lookD: 'ArrowDown', fire: 'Enter', blade: 'Slash', kick: 'Quote', lookSlow: 'KeyX', turnBack: 'KeyZ', levelView: 'KeyV',
    follow: 'Semicolon', hold: 'BracketLeft', gate: 'BracketRight', watch: 'Backslash' } },
  // only keys every small keyboard has. The right hand: index J, middle I and K, ring L, little finger ; and P, thumb M
  laptop: { toggles: [], keys: { ...DEFAULTS, lookL: 'KeyJ', lookR: 'KeyL', lookU: 'KeyI', lookD: 'KeyK', fire: 'Semicolon', blade: 'KeyM', kick: 'KeyP', lookSlow: 'KeyX', turnBack: 'KeyZ', levelView: 'KeyV',
    throw: 'KeyR', detonate: 'KeyU', talk: 'KeyT', follow: 'Quote', hold: 'BracketLeft', gate: 'BracketRight', lock: 'Enter', watch: 'Slash', mute: 'Minus', mapRange: 'Equal', inspect: 'Backslash' } },
  // the laptop's mirror. The right hand moves, its little finger on ; to hold on and run (never the right Shift: held for eight seconds it is Windows' own Filter Keys); the left looks: index F, middle E and D, ring S, little finger A and Q, thumb V
  lefty: { toggles: [], keys: {
    forward: 'KeyI', back: 'KeyK', left: 'KeyJ', right: 'KeyL', push: 'Space', grab: 'Semicolon', tuck: 'Comma', lineL: 'KeyU', lineR: 'KeyO', stow: 'BracketLeft',
    lookL: 'KeyS', lookR: 'KeyF', lookU: 'KeyE', lookD: 'KeyD', fire: 'KeyA', blade: 'KeyV', kick: 'KeyQ', lookSlow: 'Period', turnBack: 'Slash', levelView: 'KeyM',
    use: 'KeyH', slot1: 'Digit7', slot2: 'Digit8', slot3: 'Digit9', slot4: 'Digit0', reload: 'KeyY', throw: 'KeyY', last: 'Minus', nade: 'Quote', lay: 'KeyP', detonate: 'KeyP',
    follow: 'KeyZ', hold: 'KeyX', gate: 'KeyC', spread: 'KeyB', lock: 'KeyG', talk: 'KeyT', squad1: 'Digit1', squad2: 'Digit2', squad3: 'Digit3', squad4: 'Digit4', squad5: 'Digit5', squadAll: 'Digit6',
    replay: 'KeyN', view: 'BracketRight', watch: 'Enter', ghost: 'KeyR', inspect: 'KeyW', film: 'Delete', help: 'Tab', map: 'Backquote', mapRange: 'Equal', mute: 'Backslash', restart: 'Backspace' } },
  // little finger Tab, ring A and Q, middle W and S, index D, E, R and F, thumb Space and C. The hand rests on the look (WASD), so he looks every way and fires at once; a press of R walks on until the next, or until he steps back.
  // Given up: stepping aside and looking to that same side, and walking back while looking right. What a fight does not need lies under the other half
  left: { toggles: ['forward', 'lineL', 'lineR', 'tuck', 'grab', 'lookSlow'], keys: {
    forward: 'KeyR', back: 'KeyF', left: 'KeyQ', right: 'KeyE', push: 'Space', grab: 'KeyZ', tuck: 'KeyG', lineL: 'KeyX', lineR: 'KeyV', stow: 'KeyY',
    lookL: 'KeyA', lookR: 'KeyD', lookU: 'KeyW', lookD: 'KeyS', fire: 'Tab', blade: 'KeyC', kick: 'KeyT', lookSlow: 'Digit5', turnBack: 'Backquote', levelView: 'KeyU',
    use: 'KeyB', reload: 'KeyB', throw: 'KeyB', slot1: 'Digit1', slot2: 'Digit2', slot3: 'Digit3', slot4: 'Digit4', last: 'KeyH', nade: 'Digit6', lay: 'KeyJ', detonate: 'KeyJ',
    follow: 'Semicolon', hold: 'Quote', gate: 'BracketLeft', spread: 'BracketRight', lock: 'KeyL', talk: 'KeyK', squad1: 'Digit7', squad2: 'Digit8', squad3: 'Digit9', squad4: 'Digit0', squad5: 'Minus', squadAll: 'Equal',
    replay: 'KeyN', view: 'Comma', watch: 'Enter', ghost: 'KeyO', inspect: 'KeyP', film: 'Period', help: 'KeyI', map: 'Slash', mapRange: 'Backslash', mute: 'KeyM', restart: 'Backspace' } },
  // the numpad: index 7 4 1, middle 8 5 2, ring 9 6 3, little finger Enter, + and -, thumb 0 and the dot. The look is 4 8 5 6 and walking on is a press of +, as in the one above, and the same is given up (back is under the middle finger, with up and down). The weapons are on the six keys beside it, the rest on the near side of the letters
  right: { toggles: ['forward', 'lineL', 'lineR', 'tuck', 'grab', 'lookSlow'], keys: { ...DEFAULTS,
    forward: 'NumpadAdd', back: 'Numpad2', left: 'Numpad7', right: 'Numpad9', push: 'Numpad0', grab: 'NumpadSubtract', tuck: 'ArrowRight', lineL: 'Numpad1', lineR: 'Numpad3', stow: 'ArrowLeft',
    lookL: 'Numpad4', lookR: 'Numpad6', lookU: 'Numpad8', lookD: 'Numpad5', fire: 'NumpadEnter', blade: 'NumpadDecimal', kick: 'NumpadMultiply', lookSlow: 'ArrowDown', turnBack: 'ArrowUp', levelView: 'Backslash',
    use: 'NumpadDivide', reload: 'NumpadDivide', throw: 'NumpadDivide', slot1: 'Insert', slot2: 'Home', slot3: 'PageUp', slot4: 'Delete', last: 'End', nade: 'PageDown',
    follow: 'BracketLeft', hold: 'BracketRight', gate: 'Semicolon', spread: 'Quote', watch: 'Equal', map: 'Minus' } },
};
/* The mouse in the left hand (Settings, Left-handed): every key under the right one. What the mouse does stays on the mouse, so the look, fire, knife and kick are on no key here.
   The hand rests on J K L ; as the left one does on A S D and Shift: index J and L's neighbours U H Y M N T, middle I K and the comma, ring L, O and the full stop, little finger ; P ' [ ] \ and /, thumb Space.
   Held together, so under different fingers: forward or back (middle), aside (index, ring), hold on and run (little, at rest on ;), a rope (U index, O ring), push (thumb), tuck (M index).
   Weapons 7 8 9 0 stand over the fingers. The far half has what a fight can wait for: the squads, the view, the card, the replay's friends */
export const LEFT_MOUSE = 'mouseLeft';
const READY_MAPS = { ...KEYBOARDS, [LEFT_MOUSE]: { toggles: [], keys: { ...DEFAULTS,
  forward: 'KeyI', back: 'KeyK', left: 'KeyJ', right: 'KeyL', push: 'Space', grab: 'Semicolon', tuck: 'KeyM', lineL: 'KeyU', lineR: 'KeyO', stow: 'BracketLeft',
  use: 'KeyH', slot1: 'Digit7', slot2: 'Digit8', slot3: 'Digit9', slot4: 'Digit0', reload: 'KeyY', last: 'KeyP', nade: 'Quote', lay: 'BracketRight', detonate: 'Backslash', throw: 'KeyT',
  follow: 'Comma', hold: 'Period', gate: 'Slash', spread: 'KeyB', lock: 'KeyG', talk: 'KeyV', squad1: 'Digit1', squad2: 'Digit2', squad3: 'Digit3', squad4: 'Digit4', squad5: 'Digit5', squadAll: 'Digit6',
  replay: 'KeyN', view: 'KeyC', watch: 'KeyW', ghost: 'KeyE', inspect: 'KeyX', film: 'KeyZ', help: 'Tab', map: 'Minus', mapRange: 'Equal', mute: 'KeyQ', restart: 'Backspace' } } };
// the ready keyboard a player's settings ask for: one without a mouse, else the left-hander's with the mouse in his left hand, else null: his own keys
export const readyFor = S => typeof S.noMouse === 'string' && Object.hasOwn(KEYBOARDS, S.noMouse) ? S.noMouse : S.lefty && S.mouseLeft ? LEFT_MOUSE : null;
// A ready keyboard on or off: a ready keyboard is put on and the player's own map kept (keysMine), or, with null, his own comes back
export function playKeys(name) {
  if (name) { if (!Object.hasOwn(READY_MAPS, name)) return false; if (!store.get('keysMine', null)) store.set('keysMine', { v: KEYS_V, keys: { ...KEY } }); return setKeyboard(name); }
  const m = ownKeys(); if (m && m.keys) { Object.assign(KEY, settleKeys(m.keys, m.v)); save(); store.set('keysMine', null); } else if (MOUSE_ACTIONS.some(id => KEY[id]) || keyboardOf()) resetKeys(); return true; // (with the mouse already on there is nothing to give back, and nothing changes)
}
export const ownKeys = () => store.get('keysMine', null);
// Default keys: the ordinary map, or, without a mouse, the ready keyboard he chose as it was made, his own map left where it is kept
export function defaultKeys(name) { if (!name || !setKeyboard(name)) resetKeys(); }
// The keys of a setup brought from elsewhere (combos.js), with the ready keyboard they were made from, or none. An ordinary map is his own from now on, so one kept from before must not come back over it.
// One made to play without a mouse goes on like a ready keyboard, his own kept (own: the one to keep, when a setup is taken back). The name of the keyboard he is on after it, or null
export function bringKeys(keys, name, own = null) {
  if (typeof name !== 'string' || !Object.hasOwn(READY_MAPS, name) || name !== LEFT_MOUSE && !['lookL', 'lookR', 'fire'].every(id => keys[id])) name = null;
  if (name) store.set('keysMine', own || ownKeys() || { v: KEYS_V, keys: { ...KEY } }); else store.set('keysMine', null); if (!name || name === LEFT_MOUSE) keys = Object.fromEntries(Object.entries(keys).filter(([id]) => !MOUSE_ACTIONS.includes(id)));
  takeKeys(keys); return name;
}
/* Enter opens the chat and skips a step of the tutorial; a keyboard without a mouse may have it for something of the game's. A watcher and a ghost have no use for most of those, so there it talks, but for the keys they fly and look with;
   and in the tutorial the two it never teaches or needs give way. what: 'talk' or 'skip' */
const FLIES = ['forward', 'back', 'left', 'right', 'grab', 'lookL', 'lookR', 'lookU', 'lookD', 'lookSlow', 'turnBack', 'levelView'], UNTAUGHT = ['lock', 'watch'];
export function enterDoes(code, what) { const on = actionsOn(code); return what === 'talk' ? !input.noMouse || !on.some(id => FLIES.includes(id)) : !on.some(id => !input.noMouse || !UNTAUGHT.includes(id)); }
export const enterFor = what => ['Enter', 'NumpadEnter'].filter(c => enterDoes(c, what)).map(keyName)[0] || '';
export function setKeyboard(name) { if (!Object.hasOwn(READY_MAPS, name)) return false; Object.assign(KEY, READY_MAPS[name].keys); save(); return true; }
// which of them a map is, key for key. Null: the ordinary one, or one somebody changed
export const keyboardOf = (map = KEY) => Object.keys(READY_MAPS).find(n => Object.keys(DEFAULTS).every(id => map[id] === READY_MAPS[n].keys[id])) || null;

// a code as a person reads it
export function keyName(code) {
  if (!code) return 'No key';
  if (code.startsWith('Numpad')) { const k = code.slice(6); return 'Num ' + ({ Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: '.' }[k] || k); }
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return ({ ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '~', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', CapsLock: 'Caps', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Delete: 'Del' })[code] || code;
}
// the pad's buttons, and whether a pad was the last thing touched: while it was, the same words name those instead
// noMouse: the keys do what the mouse did, and the words name them
export const input = { pad: false, ps: false, touch: false, noMouse: false };
const PAD = { ghost: 'L3 + R3', forward: 'L stick ↑', back: 'L stick ↓', left: 'L stick ←', right: 'L stick →', push: 'A', grab: 'LB', tuck: 'X', kick: 'R3', lineL: 'hold RB, R stick ←', lineR: 'hold RB', line2: 'R3',
  last: 'L3', nade: 'Y', use: 'B', reload: 'hold B', stow: 'hold L3', throw: 'LT + Y', follow: 'D-pad ↑', hold: 'D-pad ↓', spread: 'D-pad ←', gate: 'D-pad →', lock: 'hold D-pad ↑', help: 'Back', fire: 'RT', blade: 'LT', scope: 'hold LT', look: 'R stick', pause: 'Start', toons: 'RB', skip: 'B' };
const PS = { A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', Back: 'Share', Start: 'Options' };
/* a controller's buttons can be changed too: PADS is each button by its place in the standard layout, PAD_ACTS what is changed, by the button it is made on, and PAD_MAP where each now is ({ made on: now on }).
   The d-pad, Start and Back stay, and out of the body is both sticks pressed whatever they do */
const PADS = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, L3: 10, R3: 11 }, padAt = Object.fromEntries(Object.entries(PADS).map(([k, i]) => [i, k]));
export const PAD_ACTS = [7, 6, 0, 4, 5, 2, 11, 1, 3, 10];
export function cleanPad(v) { const out = Object.fromEntries(PAD_ACTS.map(i => [i, i])); if (!v || typeof v !== 'object') return out; const got = PAD_ACTS.map(i => v[i]); if (new Set(got).size === PAD_ACTS.length && got.every(i => PAD_ACTS.includes(i))) for (const i of PAD_ACTS) out[i] = v[i]; return out; }
export const PAD_MAP = cleanPad(store.get('pad', null));
export const padButton = i => PAD_MAP[i] ?? i;
// a button already doing something else swaps with it, as a key does. False: not a button that can be changed
export function rebindPad(act, now) { if (!PAD_ACTS.includes(now)) return false; const other = PAD_ACTS.find(i => PAD_MAP[i] === now); PAD_MAP[other] = PAD_MAP[act]; PAD_MAP[act] = now; store.set('pad', PAD_MAP); return true; }
// the ready ones. shooter: Reload on X and Tuck on B, as most shooters have reload and crouch
export const PAD_PRESETS = { standard: {}, shooter: { 1: 2, 2: 1 } };
export function setPad(name) { Object.assign(PAD_MAP, cleanPad({ ...cleanPad(null), ...PAD_PRESETS[name] })); store.set('pad', PAD_MAP); }
const called = t => input.ps && PS[t] || t;
export const padButtonName = act => called(padAt[padButton(act)]);
// any of its buttons by its place, the d-pad too, for a combo
const DPAD = { 8: 'Back', 9: 'Start', 12: 'D-pad ↑', 13: 'D-pad ↓', 14: 'D-pad ←', 15: 'D-pad →' };
export const padPlace = i => called(padAt[i] || DPAD[i]);
export const padName = id => !PAD[id] ? '' : PAD[id].replace(/\b(LB|RB|LT|RT|L3|R3|Back|Start|[ABXY])\b/g, m => called(id !== 'ghost' && m in PADS ? padAt[padButton(PADS[m])] : m));
// the buttons on a touch screen, by the names they carry. No roll, no map, no mute there: those have no name. Use is there only while there is something to use
const TOUCH = { ghost: 'Be a ghost', forward: 'Move stick ↑', back: 'Move stick ↓', left: 'Move stick ←', right: 'Move stick →', push: 'Push', grab: 'Grab', tuck: 'Tuck', kick: 'Kick', lineL: 'Rope L', lineR: 'Rope R',
  last: 'Gun', nade: 'Grenade', use: 'Use', reload: 'Reload', stow: 'Hands', throw: 'Throw', follow: 'Orders: Follow me', hold: 'Orders: Hold that star', spread: 'Orders: Spread out', gate: 'Orders: Rush the gate', lock: 'Orders: Lock on me', help: 'II, then Help', fire: 'Fire', blade: 'Knife', scope: 'Scope', look: 'Drag', pause: 'II', toons: 'Tap a squad' };
export const touchName = id => TOUCH[id];
export const kbd = id => `<kbd>${input.pad && PAD[id] ? padName(id) : input.touch && TOUCH[id] ? TOUCH[id] : keyName(KEY[id])}</kbd>`;
// the four move keys together
export const kbdMove = () => input.pad ? '<kbd>L stick</kbd>' : input.touch ? '<kbd>Move stick</kbd>' : ['forward', 'left', 'back', 'right'].map(kbd).join('');
