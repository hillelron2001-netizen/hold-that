import test from 'node:test'; import assert from 'node:assert/strict';
import { soldierLook } from '../src/client/kitlook.js'; import { mapGravity } from '../src/sim/index.js';

test('The City draws the regular soldier, though it has gravity', () => {
  assert.equal(soldierLook('city', mapGravity('city'), false), 'body');
});
test('The other rooms with gravity still draw the pilot', () => {
  for (const map of ['forest', 'wilds', 'deepwood', 'lab']) { assert.ok(mapGravity(map) > 0, map); assert.equal(soldierLook(map, mapGravity(map), false), 'pilot', map); }
});
test('The rooms without gravity are drawn as before: the one suit, and the plain one where it is not worn', () => {
  for (const map of ['steel', 'sphere', 'deep', 'hull', 'dojo', 'cube']) { assert.equal(soldierLook(map, 0, false), 'body', map); }
  assert.equal(soldierLook('nowhere', 0, false), 'plain'); assert.equal(soldierLook('forest', 14, true), 'plain');
});
