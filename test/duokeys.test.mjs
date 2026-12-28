// The second player's keys as a controller, and who gets which controller (src/client/duokeys.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDES, sideFor, padOf, isTheirs, deal, FIRST } from '../src/client/duokeys.js';

test('the second player has the side of the keyboard the first does not move on, and no key twice', () => {
  assert.equal(sideFor('KeyW'), 'right'); for (const k of ['KeyI', 'ArrowUp', 'Numpad8']) assert.equal(sideFor(k), 'left');
  for (const s of Object.values(SIDES)) { const all = [...s.move, ...s.look, ...Object.keys(s.buttons)]; assert.equal(new Set(all).size, all.length); assert.deepEqual(new Set(Object.values(s.buttons)), new Set([0, 2, 4, 5, 6, 7, 11])); }
  assert.ok(isTheirs('right', 'KeyI') && !isTheirs('right', 'KeyW') && !isTheirs('left', 'Space'));
});
test('held keys are full sticks and pressed buttons, and a look key begins slowly', () => {
  const g = padOf('right', new Set(['KeyI', 'ArrowRight', 'Enter']), 0, 0); assert.deepEqual(g.axes.slice(0, 2), [0, -1]); assert.ok(Math.abs(g.axes[2] - FIRST) < 1e-9); assert.ok(g.buttons[0].pressed && !g.buttons[7].pressed);
  assert.equal(padOf('right', new Set(['ArrowRight']), 0, 1000).axes[2], 1); assert.deepEqual(padOf('right', new Set(), null, 0).axes.map(Math.abs), [0, 0, 0, 0]);
});
test('one controller is the second player\'s; of two each has one', () => { assert.deepEqual(deal(['a']), [[], ['a']]); assert.deepEqual(deal(['a', 'b']), [['a'], ['b']]); assert.deepEqual(deal([]), [[], []]); });
