import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeIn, gameAt } from '../src/client/together.js';
import { cleanPlay } from '../src/client/duoplan.js';
import { MODE_IDS } from '../src/client/setupscreen.js';

test('a friend\'s link is the game\'s own address with the session\'s code in it, and nothing else is taken for one', () => {
  assert.equal(codeIn('#with=abcdefgh01234567'), 'abcdefgh01234567');
  for (const h of ['', '#settings', '#seat0', '#with=short', '#with=ABCDEFGH01234567', '#with=abcdefgh01234567x', '#with=../../../../../a']) assert.equal(codeIn(h), '', h);
});

test('the place he stands in is a game two can play, and stays that game when the other page checks it', () => {
  for (const [scene, game] of [['playground', 'playground'], ['opencity', 'city'], ['rooftops', 'roofs'], ['chase', 'police'], ['duel-swing', 'sword']]) assert.equal(cleanPlay(gameAt(scene, 'duel', 'playground', MODE_IDS)).game, game);
  assert.deepEqual(gameAt(null, 'tdm', 'steel', MODE_IDS), { game: 'tdm', room: 'steel' }); assert.equal(cleanPlay(gameAt(null, 'tdm', 'steel', MODE_IDS)).room, 'steel');
});

test('where two have no game, nothing is offered', () => {
  assert.equal(gameAt('sandbox', 'duel', 'cube', MODE_IDS), null); assert.equal(gameAt('toString', 'duel', 'cube', MODE_IDS), null); assert.equal(gameAt(null, 3, 'sphere', MODE_IDS), null);
});
