// The controller's names and its stored map (src/client/keys.js); the model itself is padmap.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { putPad, setPad, takePad, padFromGroups, padDrop, padName, padPlace, padPreset, padActions, PAD_MAP, input } from '../src/client/keys.js';
import { stepOf } from '../src/client/combos.js'; import { cleanKeys } from '../src/client/touchkeys.js';

test('any action goes on any button by any way of pressing it, and its hint names that button; one on no button is a dash', () => {
  setPad('standard'); assert.equal(padName('push'), 'A'); assert.equal(padName('throw'), 'LT + Y'); assert.equal(padName('stow'), 'hold Y'); assert.equal(padName('scope'), 'hold LT');
  for (const [, l] of padActions(true)) for (const id of l) { putPad({ '15d': [id] }); assert.equal(padName(id), 'D-pad → twice', id); } assert.equal(padName('push'), ''); setPad('standard');
});
test('a PlayStation controller is named by its own buttons', () => {
  input.ps = true; try { assert.equal(padName('throw'), 'L2 + Triangle'); assert.equal(padPlace('2h'), 'hold Square'); assert.equal(padName('ghost'), 'L3 + R3'); } finally { input.ps = false; }
});
test('the ready layouts are told by name until a button is changed, and nothing from somebody\'s code gets in that is no action', () => {
  setPad('classic'); assert.equal(padPreset(), 'classic'); assert.equal(padName('lineL'), 'RB + R3'); putPad({ ...PAD_MAP, 0: ['kick', '<b>', 'forward'] }); assert.equal(padPreset(), ''); assert.deepEqual(PAD_MAP[0], ['kick']); setPad('standard'); assert.equal(padPreset(), 'standard');
});
test('a setup made before the map still brings its buttons and its combos, and a combo that is gone leaves its button', () => {
  const G = [{ k: 3, pad: [4, 0] }], old = { 0: 1, 1: 0, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 10: 10, 11: 11 }; takePad(old, G); assert.equal(padName('push'), 'B'); assert.equal(padName('c3'), 'LB + A'); padDrop([]); assert.equal(padName('c3'), '');
  setPad('standard'); assert.ok(padFromGroups([{ k: 1, pad: [2] }])); assert.equal(padName('c1'), 'X'); assert.ok(!padFromGroups([{ k: 1 }])); setPad('standard');
});
test('what a button does can be the first step of a combo that goes on from it, and is a step the combos know', () => {
  for (const [, l] of padActions(false)) for (const id of l) { const s = stepOf(id); if (s) assert.equal(cleanKeys({ groups: [{ k: 0, all: 1, c: [s] }] }).groups[0].c.length, 1, id); } assert.deepEqual(stepOf('lineL'), { id: 'tLineL', h: 3 }); assert.equal(stepOf('gate').o, 'gate'); assert.equal(stepOf('help'), null);
});
