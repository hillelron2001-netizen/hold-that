// Who is far from every player rests (src/sim/far.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, OPEN, PLAY, REST, drainEvents } from '../src/sim/index.js';
import { freezePart } from '../src/sim/combat.js';
import { bind } from '../src/sim/ctx.js';

const begin = (id = 'opencity') => { const w = playScene(SCENE[id], [], { seed: 11, tick: 120 }); drainEvents(w); return { w, me: w.pilots[0].soldier }; };
const go = (w, secs, cmd = {}) => { for (let i = 0; i < secs * 60; i++) { setCommand(w, 0, { move: [0, 0], ...cmd }); step(w); } };
const put = (s, x, y, z) => { s.pos.set(x, y, z); s.vel.set(0, 0, 0); s.contact = null; s.grab = false; };

test('the men on roofs far from him rest where they stand, and wake when he comes', () => {
  const { w, me } = begin(), men = w.soldiers.filter(s => s.gamer), S = w.games.spots[1]; put(me, 380, OPEN.floor + 1.1, 380); go(w, 2); assert.ok(men.every(s => s.far && s.rest), String(men.filter(s => !s.rest).map(s => [s.id, s.far, s.vel.length()])));
  const at = men.map(s => s.pos.toArray()); go(w, 3); assert.deepEqual(men.map(s => s.pos.toArray()), at);
  put(me, S.at[0], S.at[1] + 0.02, S.at[2] + S.half[1] - 1); go(w, 0.5); assert.ok(men.filter(s => s.gamer.spot === S).every(s => !s.far));
});

test('one who walks when he is left behind stops, and one in the air comes down first', () => {
  const { w, me } = begin(), s = w.soldiers.find(q => q.gamer); put(me, 380, OPEN.floor + 1.1, 380); go(w, 1); s.pos.y += 3; s.vel.y = -1; s.contact = null; go(w, 0.05); assert.ok(!s.rest); go(w, 3); assert.ok(s.rest && s.contact);
});

test('a hit reaches one who rests', () => {
  const { w, me } = begin(), s = w.chase.cops.find(q => !q.dormant); put(me, -380, OPEN.floor + 1.1, 380); go(w, 1); assert.ok(s.rest); bind(w); freezePart(s, 'legs', me); go(w, 0.1); assert.ok(!s.rest); assert.equal(w.chase.phase, 'run');
});

test('the whole field is awake while the flags are played for, and nobody rests in a room that is not a city', () => {
  const { w, me } = begin(), S = w.games.spots[2]; put(me, S.at[0], S.at[1] + 0.02, S.at[2]); go(w, 4); assert.equal(w.games.phase, 'fight'); assert.ok(w.soldiers.filter(s => s.gamer && s.gamer.spot === S).every(s => !s.far));
  const o = begin('rooftops'); assert.ok(!o.w.rests && o.w.soldiers.every(s => !s.far)); assert.ok(REST.back < REST.off); assert.ok(PLAY.floor === OPEN.floor);
});

test('the same seed and the same commands give the same city, whoever rests', () => {
  const play = () => { const { w } = begin(); go(w, 6, { move: [0.2, 1], sprint: true }); return stateHash(w); }; assert.equal(play(), play());
});
