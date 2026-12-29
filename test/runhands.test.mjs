// Your own hands while you run, in your own eyes (src/client/runhands.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { RUNH, runHand, carryOf } from '../src/client/runhands.js';

const at = (sx, phase, R = {}, held = false) => ({ ...runHand({}, sx, { phase, run: 1, drive: 1, ...R }, held) }), over = (sx, R, held) => Array.from({ length: 60 }, (_, i) => at(sx, i / 60, R, held)), span = (L, k) => Math.max(...L.map(p => p[k])) - Math.min(...L.map(p => p[k]));
test('the two hands go by turns: as one comes ahead and up the other goes back and down', () => {
  for (let i = 0; i < 60; i++) { const r = at(1, i / 60), l = at(-1, i / 60); assert.ok(r.z * l.z <= 1e-9, 'one ahead, one behind'); const q = at(1, i / 60 + 0.5); assert.ok(Math.abs(q.z - l.z) < 1e-9 && Math.abs(q.y - l.y) < 1e-9 && Math.abs(q.x + l.x) < 1e-9, 'half a stride apart'); }
});
test('they swing farther in a sprint than at a run, less with a weapon in the hand, and not at all when he stands', () => {
  const run = over(1, { drive: 0 }), fast = over(1), held = over(1, {}, true); assert.ok(span(fast, 'z') > 1.8 * span(run, 'z') && span(run, 'z') > 0.08); assert.ok(span(held, 'z') < 0.6 * span(fast, 'z')); const still = at(1, 0.3, { run: 0 }); assert.ok(Math.hypot(still.x, still.y, still.z) < 1e-9);
  assert.equal(carryOf({ drive: 0 }), 0); assert.equal(carryOf({ drive: 1 }), 1); assert.ok(RUNH.carry.d[0] > 0.3, 'the blade leans out of the picture');
});
