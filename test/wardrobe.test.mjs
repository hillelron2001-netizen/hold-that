// Who wears what (src/client/wardrobe.js): one suit, in the colours of its army
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanWardrobe, suitFor } from '../src/client/wardrobe.js';
import { SUITS } from '../src/client/bodies.js';

test('everyone wears the one suit, a colour dyes it, and nothing saved can take the body the run is made for away', () => {
  const W = cleanWardrobe(null); assert.equal(suitFor(W, 'ours').fig, 'suit'); W.ours.accent = 0xff0000; assert.equal(suitFor(W, 'ours').accent, 0xff0000); assert.notEqual(suitFor(W, 'theirs').accent, 0xff0000);
  for (const old of ['cadet', 'trooper', 'kit', 'nothing', undefined]) assert.equal(suitFor(W, 'ours', old).fig, 'suit', String(old));
  assert.ok(Object.values(SUITS).every(s => s.fig), 'a suit with no figure has no legs to run with (render.js)');
});
test('colours saved when there were suits to pick are kept, and the pieces are not', () => {
  const W = cleanWardrobe({ ours: { color: 0x112233, all: { head: 2, second: 5 }, squads: { 1: { accent: 7 } } }, theirs: { all: { limbs: 1 } }, me: { pack: 1 } });
  assert.deepEqual(W, { ours: { color: 0x112233, second: 5 }, theirs: {} }); assert.deepEqual(cleanWardrobe(W), W);
});
