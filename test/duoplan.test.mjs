// What two players on one machine can play (src/client/duoplan.js), each choice against the world it makes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, stateHash } from '../src/sim/index.js';
import { SCENE, playScene } from '../src/sim/scenes.js';
import { MODE_IDS } from '../src/client/setupscreen.js';
import { GAMES, canFight, roomsFor, cleanPlay, duoPlan, stepIn } from '../src/client/duoplan.js';

const made = (plan, more = {}) => createWorld({ own: true, crouch: true, freeHands: true, roll: true, battle: plan.battle, map: 'steel', arms: 'mixed', ...(plan.opts.map ? { map: plan.opts.map } : {}), ...(plan.opts.arms ? { arms: plan.opts.arms } : {}), ...more, ...plan.opts.duo });

test('two players can play every mode there is, in every room it has, and each choice makes a battle with a seat for each', () => {
  for (const m of MODE_IDS) assert.ok(GAMES.includes(m), m);
  for (const game of GAMES) for (const room of roomsFor(game).length ? roomsFor(game) : [null]) for (const versus of canFight(game) ? [false, true] : [false]) {
    const plan = duoPlan({ game, room, versus }, {}, 7), what = `${game} ${room} ${versus}`; if (plan.scene) { assert.equal(playScene(SCENE[plan.scene]).pilots.length, 2, what); continue; }
    const w = made(plan); assert.deepEqual(w.pilots.map(p => p.soldier.army.side), versus ? [0, 1] : [0, 0], what); if (room) assert.equal(w.map, room, what); assert.equal(w.seed, 7, what); }
});
test('two halves given the same choice step one battle, whichever side each sits on', () => {
  for (const [game, versus] of [['sword', true], ['duel', false], ['tdm', true], ['ctf', false], ['survival', false], ['army', false], ['command', false], ['hull', true]]) {
    const plan = duoPlan({ game, versus }, { teams: [3, 5] }, 9), a = made(plan), b = made(plan);
    for (let i = 0; i < 240; i++) for (const w of [a, b]) { for (const p of [0, 1]) setCommand(w, p, { ...emptyCommand(), move: [p ? 1 : -1, 1], fire: i % 20 < 3, slash: i % 50 === 9 }); step(w); }
    assert.equal(stateHash(a), stateHash(b), game); }
});
test('a duel against each other is only the two of them, together it is two against two, and a team fight has the sizes set in Modes', () => {
  const sizes = (play, set) => made(duoPlan(play, set)).armies.map(a => a.soldiers.length);
  assert.deepEqual(sizes({ game: 'sword', versus: true }), [1, 1]); assert.deepEqual(sizes({ game: 'duel', versus: false }), [2, 2]); assert.deepEqual(sizes({ game: 'tdm', versus: true }, { teams: [3, 5] }), [3, 5]);
});
test('what was stored and is no choice of today becomes one, and the arrows go round', () => {
  assert.deepEqual(cleanPlay(null), { game: 'police', room: null, versus: false }); assert.equal(cleanPlay({ game: 'survival', room: 'wreck', versus: true }).versus, false); assert.ok(roomsFor('survival').includes(cleanPlay({ game: 'survival', room: 'wreck' }).room));
  assert.equal(cleanPlay({ game: 'sword' }).versus, true); assert.equal(stepIn(GAMES, GAMES[0], -1), GAMES.at(-1)); assert.equal(stepIn(GAMES, GAMES.at(-1), 1), GAMES[0]);
});
