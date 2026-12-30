// Two players on one machine: the keys that come as a controller, and who gets which controller (src/client/duokeys.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, CHOICES, codesOf, layoutFor, padOf, looking, isPad, padKey, padLabel, assign, handsOf, FIRST } from '../src/client/duokeys.js';
import { mapOf, LEFT_MOUSE, MOUSE_ACTIONS } from '../src/client/keys.js';

const ordinary = name => { const m = mapOf(name); return Object.keys(m).filter(a => m[a] && !MOUSE_ACTIONS.includes(a)).map(a => m[a]); }, MOUSE = ordinary(null), MIRRORED = ordinary(LEFT_MOUSE);
const pad = (index, id = 'Pad ' + index, mapping = 'standard') => ({ index, id, mapping, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });

test('no key is shared by any two layouts that can be chosen together, the ordinary keys and the left-handed ones among them', () => {
  for (const a of CHOICES[0]) for (const b of CHOICES[1]) for (const mouse of [MOUSE, MIRRORED]) {
    const hands = [a, b], keys = [a === 'mouse' ? mouse : a === 'keys' ? codesOf(layoutFor(0, hands)) : [], b === 'keys' ? codesOf(layoutFor(1, hands, mouse)) : []];
    assert.deepEqual(keys[0].filter(c => keys[1].includes(c)), [], a + ' and ' + b);
  }
  assert.equal(layoutFor(1, ['mouse', 'keys'], MIRRORED), LAYOUTS.far); assert.equal(layoutFor(1, ['keys', 'keys'], MIRRORED), LAYOUTS.two);
});
test('every layout moves, looks, runs, jumps, rolls, kicks and has both hands, with no key twice and none that two keyboards would fight over', () => {
  for (const [name, L] of Object.entries(LAYOUTS)) { const all = codesOf(L); assert.equal(new Set(all).size, all.length, name); assert.deepEqual(Object.values(L.buttons).sort((a, b) => a - b), [0, 1, 2, 4, 5, 6, 7, 10, 11], name); for (const c of all) assert.doesNotMatch(c, /^(Control|Alt|Meta|Numpad|Escape|Tab|F\d)/, name); }
  assert.ok(![...codesOf(LAYOUTS.one), ...codesOf(LAYOUTS.two)].includes('ShiftRight'));
});
test('held keys are full sticks and pressed buttons, and a look key begins slowly', () => {
  const L = LAYOUTS.two, g = padOf(L, new Set(['KeyP', 'ArrowRight', 'Enter']), 0, 0); assert.deepEqual(g.axes.slice(0, 2), [0, -1]); assert.ok(Math.abs(g.axes[2] - FIRST) < 1e-9); assert.ok(g.buttons[0].pressed && !g.buttons[7].pressed);
  assert.equal(padOf(L, new Set(['ArrowRight']), 0, 1000).axes[2], 1); assert.deepEqual(padOf(L, new Set(), null, 0).axes.map(Math.abs), [0, 0, 0, 0]);
});
test('the keys of both held at once make two controllers, each with its own player\'s keys and nothing of the other\'s', () => {
  const down = new Set(['KeyW', 'KeyK', 'ShiftLeft', 'KeyQ', 'KeyL', 'ArrowLeft', 'Enter', 'BracketLeft']), a = padOf(LAYOUTS.one, down, 0, 1000), b = padOf(LAYOUTS.two, down, 0, 1000), on = g => g.buttons.flatMap((x, i) => x.pressed ? [i] : []);
  assert.deepEqual([a.axes[0], a.axes[1], a.axes[2]], [0, -1, 1]); assert.deepEqual(on(a), [4, 6]); assert.deepEqual([b.axes[0], b.axes[1], b.axes[2]], [-1, 0, -1]); assert.deepEqual(on(b), [0, 7]); assert.ok(looking(LAYOUTS.one, down) && !looking(LAYOUTS.one, new Set(['ArrowLeft'])));
});
test('a button the player moved in Settings moves no key', () => { const g = padOf(LAYOUTS.one, new Set(['Space']), null, 0, i => i === 0 ? 5 : i); assert.ok(g.buttons[5].pressed && !g.buttons[0].pressed); });
test('one controller goes to whoever chose it, and of two each has one, with the standard layout or without', () => {
  const a = pad(0), b = pad(1, 'USB Gamepad', ''), none = [null, null], no = new Set();
  assert.deepEqual(assign([b], ['mouse', 'pad'], none, no), [null, padKey(b)]); assert.deepEqual(assign([b], ['pad', 'keys'], none, no), [padKey(b), null]); assert.deepEqual(assign([a, b], ['pad', 'pad'], none, no), [padKey(a), padKey(b)]); assert.deepEqual(assign([a], ['pad', 'pad'], none, no), [padKey(a), null]); assert.deepEqual(assign([a, b], ['mouse', 'keys'], none, no), none);
});
test('a controller somebody pressed comes before one nobody has, and stays with its player when another is pressed', () => {
  const odd = pad(0, 'Receiver', ''), b = pad(1), c = pad(2); let mine = assign([odd, b, c], ['mouse', 'pad'], [null, null], new Set()); assert.equal(mine[1], padKey(b));
  mine = assign([odd, b, c], ['mouse', 'pad'], mine, new Set([padKey(c)])); assert.equal(mine[1], padKey(c)); mine = assign([odd, b, c], ['mouse', 'pad'], mine, new Set([padKey(c), padKey(b)])); assert.equal(mine[1], padKey(c));
});
test('in play a lost controller is not replaced by one that only lies there, and the other player keeps theirs', () => {
  const a = pad(0), c = pad(2, 'Receiver', ''), was = [padKey(a), null]; assert.deepEqual(assign([a, c], ['pad', 'pad'], was, new Set(), true), was); assert.deepEqual(assign([a, c], ['pad', 'pad'], was, new Set([padKey(c)]), true), [padKey(a), padKey(c)]);
});
test('with nothing chosen the right player has a controller if there is one, else keys; a choice is kept whatever is plugged in', () => {
  const no = new Set(), odd = pad(1, 'x', ''); assert.deepEqual(handsOf([null, null], [], no), ['mouse', 'keys']); assert.deepEqual(handsOf([null, null], [pad(0)], no), ['mouse', 'pad']); assert.deepEqual(handsOf(['pad', null], [pad(0)], no), ['pad', 'keys']); assert.deepEqual(handsOf(['keys', 'keys'], [pad(0)], no), ['keys', 'keys']);
  assert.deepEqual(handsOf([null, null], [odd], no), ['mouse', 'keys']); assert.deepEqual(handsOf([null, null], [odd], new Set([padKey(odd)])), ['mouse', 'pad']); assert.deepEqual(handsOf(['banana', 'mouse'], [], no, true), ['keys', 'keys']);
});
test('a controller\'s name is short, and a thing with no stick or no buttons is no controller', () => {
  assert.equal(padLabel('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'), 'Xbox Wireless Controller'); assert.equal(padLabel('045e-02fd-Xbox Wireless Controller'), 'Xbox Wireless Controller'); assert.equal(padLabel('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), 'PlayStation controller'); assert.equal(padLabel('xinput'), 'Xbox controller'); assert.equal(padLabel(''), 'Controller'); assert.ok(padLabel('A very long name of a controller nobody knows').length <= 30);
  assert.ok(isPad(pad(0, 'x', '')) && !isPad(null) && !isPad({ ...pad(0), axes: [] }) && !isPad({ ...pad(0), buttons: [] }) && !isPad({ ...pad(0), connected: false }));
});
