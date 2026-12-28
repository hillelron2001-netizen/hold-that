// The situations (the advert's and the scenes' source): the ids old links name, each once, and the rooms they stand in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SITUATIONS } from '../beside/testroom/situations.js';
import { MAPS, DEV_MAPS } from '../src/sim/index.js';

const OLD = ['duel-swing', 'duel-swing-big', 'city', 'playground', 'guard-shot', 'guard-shot-eyes', 'parry', 'clash', 'clash-late', 'rope-swing', 'whip-guard', 'frozen-suit', 'battle-opening', 'battle-blades', 'battle-gun'];

test('every id an old link names is still there, once', () => {
  for (const id of OLD) assert.ok(SITUATIONS.some(s => s.id === id), id);
  assert.equal(new Set(SITUATIONS.map(s => s.id)).size, SITUATIONS.length);
});

test('every situation stands in a room the game has', () => {
  for (const s of SITUATIONS) if (s.map) assert.ok(Object.hasOwn(MAPS, s.map) || Object.hasOwn(DEV_MAPS, s.map), `${s.id}: ${s.map}`);
});
