// More soldiers than the drawing holds (src/client/drawslots.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSlots } from '../src/client/drawslots.js';

const men = n => Array.from({ length: n }, (_, id) => ({ id, pos: { x: id, y: 0, z: 0 } }));
test('a battle that fits is drawn as it is, every soldier in the place of his number', () => { const S = makeSlots(5), L = men(5); assert.equal(S.pick(L, { x: 0, y: 0, z: 0 }), L); assert.equal(S.of(3), 3); assert.equal(S.id(3), 3); });
test('of more, the nearest are drawn, you among them wherever you are, and nobody who is still drawn changes his place', () => {
  const S = makeSlots(5), L = men(9), a = S.pick(L, { x: 0, y: 0, z: 0 }, L[8]).slice(); assert.deepEqual(a.map(s => s.id).sort(), [0, 1, 2, 3, 8]); const b = S.pick(L, { x: 2.6, y: 0, z: 0 }, L[8]).slice(); assert.deepEqual(b.map(s => s.id).sort(), [1, 2, 3, 4, 8]);
  for (const s of b) if (a.includes(s)) assert.equal(a.indexOf(s), b.indexOf(s)); assert.equal(S.of(0), -1); assert.equal(S.id(S.of(4)), 4); L[1].gone = true; assert.ok(!S.pick(L, { x: 0, y: 0, z: 0 }).includes(L[1])); assert.equal(S.pick(L.slice(0, 4), { x: 0, y: 0, z: 0 }).length, 4); assert.equal(S.of(2), 2);
});
