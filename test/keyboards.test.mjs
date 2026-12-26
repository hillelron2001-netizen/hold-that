// Playing without a mouse: the actions a mouse does, on no key in the ordinary map, and the ready key maps (src/client/keys.js KEYBOARDS).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latch, playKeys, bringKeys, defaultKeys, ownKeys, enterDoes, enterFor, input, ACTIONS, KEY, KEYBOARDS, KEYS_V, MOUSE_ACTIONS, BROWSER_KEYS, settleKeys, setKeyboard, keyboardOf, rebind, resetKeys, actionsOn, actionsFor, keyName, held } from '../src/client/keys.js';
import { clash } from '../src/client/keyshare.js';
import { WORDS, FIXED, say, keyCard, keyLabel } from '../src/client/words.js';

const ALL = ACTIONS.flatMap(([, l]) => l.map(([id]) => id)), TODAY = Object.fromEntries(ACTIONS.flatMap(([, l]) => l.filter(([, , c]) => c).map(([id, , c]) => [id, c])));
// what a hand holds at once, and the finger each layout puts on those keys (hand, then little, ring, middle, index, thumb)
const TOGETHER = [['forward', 'grab', 'lookL', 'fire'], ['forward', 'grab', 'lookR', 'fire'], ['forward', 'lookSlow', 'lookL', 'fire'], ['blade', 'fire', 'lookL'], ['blade', 'fire', 'lookR'], ['forward', 'lineL', 'lineR'], ['forward', 'push', 'lookL', 'fire'], ['forward', 'push', 'lookR', 'fire'],
  ['lookU', 'fire', 'forward'], ['lookD', 'fire', 'forward'], ['lookU', 'lookR', 'fire'], ['lookD', 'lookR', 'fire'], ['forward', 'grab', 'lookSlow', 'lookL', 'fire'], ['grab', 'lookSlow', 'lookU'], ['blade', 'fire', 'lookU'], ['push', 'lookU', 'fire']];
const FINGERS = {
  arrows: { Ll: 'ShiftLeft KeyZ', Lr: 'KeyQ KeyX', Lm: 'KeyW', Li: 'KeyE', Lt: 'Space', Rr: 'ArrowRight', Rm: 'ArrowLeft ArrowUp ArrowDown', Ri: 'Enter', Rt: 'Slash' },
  laptop: { Ll: 'ShiftLeft KeyZ', Lr: 'KeyQ KeyX', Lm: 'KeyW', Li: 'KeyE', Lt: 'Space', Rl: 'Semicolon', Rr: 'KeyL', Rm: 'KeyI KeyK', Ri: 'KeyJ', Rt: 'KeyM' },
  lefty: { Rl: 'ShiftRight Slash', Rr: 'KeyO Period', Rm: 'KeyI', Ri: 'KeyU', Rt: 'Space', Ll: 'KeyA', Lr: 'KeyS', Lm: 'KeyE KeyD', Li: 'KeyF', Lt: 'KeyV' },
  left: { Ll: 'Tab', Lr: 'KeyA', Lm: 'KeyW KeyS', Li: 'KeyD', Lt: 'Space KeyC' },
  right: { Ri: 'Numpad4', Rm: 'Numpad8 Numpad5', Rr: 'Numpad6', Rl: 'NumpadEnter', Rt: 'Numpad0 NumpadDecimal' },
};

test('every ready keyboard has a name and a key for every action, and two actions on one key only where they can share it', () => {
  assert.deepEqual(Object.keys(WORDS.set.keyboards), Object.keys(KEYBOARDS)); assert.equal(Object.keys(KEYBOARDS)[0], 'arrows');
  for (const [n, { keys }] of Object.entries(KEYBOARDS)) { assert.deepEqual(Object.keys(keys).sort(), [...ALL].sort(), n); for (const a of ALL) { assert.ok(keys[a], n + ' ' + a); for (const b of ALL) assert.ok(a === b || keys[a] !== keys[b] || !clash(a, b), `${n}: ${a} and ${b} on ${keys[a]}`); } }
});
test('no ready keyboard has a key of the browser\'s, Esc or an F key, and Shift is only for what is held, never beside the numpad', () => {
  for (const [n, { keys, toggles }] of Object.entries(KEYBOARDS)) for (const [id, c] of Object.entries(keys)) { assert.ok(!BROWSER_KEYS.includes(c) && c !== 'Escape' && !/^F\d+$/.test(c), `${n} ${id} ${c}`); if (c.startsWith('Shift')) assert.ok(id === 'grab' && !toggles.includes(id) && n !== 'right', n + ' ' + id); }
  for (const c of Object.values(KEYBOARDS.laptop.keys)) assert.ok(!/^(Numpad|Arrow|Page|Home|End|Insert|Delete)/.test(c), c);
});
test('what is held together is under different fingers, but for what a one-handed keyboard turns on with a press', () => {
  for (const [n, { keys, toggles }] of Object.entries(KEYBOARDS)) { const on = c => Object.keys(FINGERS[n]).find(f => FINGERS[n][f].split(' ').includes(c));
    for (const set of TOGETHER) { const f = set.filter(id => !toggles.includes(id)).map(id => on(keys[id])); assert.ok(f.every(Boolean), n + ' ' + set); assert.equal(new Set(f).size, f.length, n + ' ' + set); } }
});
test('a map saved today loads as it was, with what the mouse does on no key, and the lists a mouse player sees have none of it', () => {
  const mine = { ...TODAY, tuck: 'KeyX', hold: 'KeyC' }, k = settleKeys(JSON.parse(JSON.stringify(mine)), KEYS_V); for (const id of ALL) assert.equal(k[id], MOUSE_ACTIONS.includes(id) ? null : mine[id], id);
  assert.deepEqual(settleKeys(JSON.parse(JSON.stringify(k)), KEYS_V), k, 'and again'); assert.ok(!Object.values(k).some(c => /^Arrow|Enter/.test(c)), 'the arrows and Enter are the menus\''); assert.equal(keyName(null), 'No key');
  const listed = (...a) => actionsFor(...a).flatMap(([, l]) => l.map(([id]) => id)); assert.ok(!listed(true).some(id => MOUSE_ACTIONS.includes(id))); assert.deepEqual(listed(true, true), ALL); for (const id of MOUSE_ACTIONS) assert.ok(keyLabel(id), id);
});
test('an action on no key takes one, and what it takes it from gets a free one', () => {
  resetKeys(); try { assert.deepEqual(actionsOn(null), []); assert.ok(!held(new Set(['KeyW']), 'fire')); assert.deepEqual(rebind('fire', 'KeyF'), ['use']); assert.equal(KEY.fire, 'KeyF'); assert.ok(KEY.use && KEY.use !== 'KeyF'); assert.equal(KEY.blade, null); } finally { resetKeys(); }
  assert.equal(KEY.fire, null);
});
test('a ready keyboard is put on whole, known again by its keys, and Default keys takes it off', () => {
  try { for (const n of Object.keys(KEYBOARDS)) { assert.ok(setKeyboard(n)); assert.equal(keyboardOf(), n); assert.deepEqual(settleKeys(JSON.parse(JSON.stringify(KEY)), KEYS_V), { ...KEY }); } rebind('fire', 'KeyF'); assert.equal(keyboardOf(), null); assert.ok(!setKeyboard('toString')); } finally { resetKeys(); }
  assert.equal(keyboardOf(), null); assert.equal(KEY.lookL, null);
});
test('an action a press turns on is held until it is turned off, whatever its key does, and any other goes by its key', () => {
  try { latch.ids = ['grab']; const down = new Set([KEY.grab, KEY.forward]); assert.ok(!held(down, 'grab')); latch.on.add('grab'); assert.ok(held(new Set(), 'grab')); assert.ok(held(down, 'forward')); } finally { latch.ids = []; latch.on.clear(); }
});
test('playing without a mouse keeps the player\'s own map, through a change of keyboard, and gives it back', () => {
  const kept = new Map(), was = globalThis.localStorage; globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
  try { resetKeys(); rebind('tuck', 'KeyM'); const mine = { ...KEY }; assert.ok(playKeys('arrows')); assert.ok(playKeys('left')); assert.equal(keyboardOf(), 'left'); assert.ok(!playKeys('toString')); assert.ok(playKeys(null)); assert.deepEqual({ ...KEY }, mine); } finally { resetKeys(); globalThis.localStorage = was; }
});
const stored = f => { const kept = new Map(), was = globalThis.localStorage; globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) }; try { resetKeys(); f(); } finally { input.noMouse = false; resetKeys(); globalThis.localStorage = was; } };
test('choosing the mouse while playing with the mouse changes no key', () => stored(() => {
  rebind('tuck', 'KeyM'); const mine = { ...KEY }; assert.ok(playKeys(null)); assert.deepEqual({ ...KEY }, mine);
}));
test('Default keys without a mouse puts the ready keyboard back and leaves the player\'s own map for later', () => stored(() => {
  rebind('tuck', 'KeyM'); const mine = { ...KEY }; playKeys('laptop'); rebind('fire', 'KeyB'); assert.equal(keyboardOf(), null); defaultKeys('laptop'); assert.equal(keyboardOf(), 'laptop'); playKeys(null); assert.deepEqual({ ...KEY }, mine);
  defaultKeys(null); assert.notDeepEqual({ ...KEY }, mine); assert.equal(KEY.lookL, null);
}));
test('a ready keyboard with a key moved is no longer the ready one, and put on again it is, its look, fire, knife and kick in the list', () => stored(() => {
  for (const n in KEYBOARDS) { playKeys(n); assert.equal(keyboardOf(), n); rebind('fire', 'F9'); assert.equal(keyboardOf(), null); playKeys(n); assert.equal(keyboardOf(), n); }
  const ids = actionsFor(false, true).flatMap(([, l]) => l.map(([id]) => id)); for (const id of MOUSE_ACTIONS) assert.ok(ids.includes(id), id);
}));
test('a setup brought in is his map from then on, one made without a mouse keeps his own aside, and taking it back restores both', () => stored(() => {
  rebind('tuck', 'KeyM'); const mine = { ...KEY }; playKeys('left'); const left = { ...KEY }, own = ownKeys(), theirs = { ...mine, tuck: 'KeyC', push: 'KeyM', lookL: 'KeyJ' };
  assert.equal(bringKeys(theirs, undefined), null); assert.equal(KEY.push, 'KeyM'); assert.equal(KEY.lookL, null); assert.equal(ownKeys(), null); const now = { ...KEY }; playKeys(null); assert.deepEqual({ ...KEY }, now, 'his old map does not come back over it');
  assert.equal(bringKeys(left, 'left', own), 'left'); assert.deepEqual({ ...KEY }, left); playKeys(null); assert.deepEqual({ ...KEY }, mine);
  assert.equal(bringKeys(KEYBOARDS.arrows.keys, 'arrows'), 'arrows'); playKeys(null); assert.deepEqual({ ...KEY }, mine);
  assert.equal(bringKeys(mine, 'arrows'), null, 'a keyboard with nothing to look with is an ordinary one'); assert.equal(bringKeys(KEYBOARDS.arrows.keys, 'toString'), null);
}));
test('a ghost and a watcher open the chat with Enter on every ready keyboard, and a step of the tutorial can be skipped on each', () => stored(() => {
  assert.ok(enterDoes('Enter', 'talk') && enterDoes('Enter', 'skip')); input.noMouse = true;
  for (const n in KEYBOARDS) { setKeyboard(n); assert.ok(enterDoes('Enter', 'talk'), n); assert.ok(say(WORDS.hud.ghost.online).includes('Enter to say'), n); assert.ok(enterFor('skip'), n); assert.ok(say(WORDS.tutorial.skipStep, {}, 'key').includes(enterFor('skip')), n); }
  for (const n of ['laptop', 'lefty', 'left']) { setKeyboard(n); assert.equal(enterFor('skip'), 'Enter', n); } setKeyboard('arrows'); assert.ok(!enterDoes('Enter', 'skip')); rebind('forward', 'Enter'); assert.ok(!enterDoes('Enter', 'talk')); assert.ok(say(WORDS.hud.ghost.online).includes('Num'));
}));
test('the words name the keys that stand for the mouse while he plays without one, and the mouse again after', () => {
  const lines = () => [FIXED.fire, FIXED.scope, FIXED.look, say(WORDS.first.skip, {}, 'key')];
  try { setKeyboard('arrows'); input.noMouse = true; assert.deepEqual(lines(), ['Enter', 'hold /', '← ↑ ↓ →', 'Skip <kbd>Num Enter</kbd>']); assert.ok(keyCard({}).includes('turn round') && !keyCard({}).includes('LMB')); } finally { input.noMouse = false; resetKeys(); }
  assert.deepEqual(lines(), ['LMB', 'hold RMB', 'Mouse', 'Skip <kbd>Enter</kbd>']); assert.ok(!keyCard({}).includes('turn round'));
});
