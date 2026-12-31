// The Open City (src/sim/opencity.js), its river (src/sim/river.js) and the ways over a room that wide (src/sim/ways.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, OPEN, PLAY, ROOFS, openLayout, wetAt, rayEnv, bind, drainEvents, V3 } from '../src/sim/index.js';

const DOWN = V3(0, -1, 0), begin = (seed = 11) => { const w = playScene(SCENE.opencity, [], { seed, tick: 90 }); drainEvents(w); return { w, me: w.pilots[0].soldier }; };
const put = (s, x, y, z) => { s.pos.set(x, y, z); s.vel.set(0, 0, 0); s.contact = null; s.grab = false; };
const go = (w, secs, cmd = {}, each) => { for (let i = 0; i < secs * 60; i++) { setCommand(w, 0, { move: [0, 0], ...(typeof cmd === 'function' ? cmd() : cmd) }); step(w); if (each && each()) return true; } return false; };

test('every box is inside the room, and the seed moves no place', () => {
  const h = OPEN.size / 2 + 1e-6, a = openLayout(3).boxes, b = openLayout(4).boxes;
  for (const [x, y, z, sx, sy, sz, part] of a) assert.ok(sx > 0 && sy > 0 && sz > 0 && Math.abs(x) + sx / 2 <= h && Math.abs(z) + sz / 2 <= h && y + sy / 2 < 75 && y - sy / 2 >= OPEN.floor - OPEN.deep - 1e-6, part + ' at ' + [x, y, z]);
  const land = l => l.filter(q => q[6] === 'ground' || q[6] === 'station').map(String); assert.deepEqual(land(a), land(b)); assert.notDeepEqual(a, b);
});

test('there is ground under every dry place and water in every wet one, and no building stands in the river', () => {
  const { w } = begin(); bind(w); for (let x = -412; x < 416; x += 13) for (let z = -412; z < 416; z += 13) { const top = OPEN.floor + 60 - rayEnv(V3(x, OPEN.floor + 60, z), DOWN); assert.ok(wetAt(x, z) || top >= OPEN.floor - 1e-6, `a hole at ${x}, ${z}`); }
  for (const s of w.stars) if (s.part === 'building' || s.part === 'trunk' || s.part === 'tower') assert.equal(wetAt(s.c.x, s.c.z), null, `${s.part} at ${s.c.x}, ${s.c.z}`);
});

test('a fall into the river from high up hurts nobody: he comes up and is carried along', () => {
  const { w, me } = begin(); put(me, -156, -10, 0); go(w, 4); const z = me.pos.z; assert.ok(me.swim && !me.full); assert.ok(drainEvents(w).some(e => e.type === 'splash'));
  assert.ok(Math.abs(me.pos.y - (OPEN.floor - OPEN.water)) < 0.8, 'his head is out'); go(w, 2); assert.ok(me.pos.z - z > OPEN.flow, `carried ${me.pos.z - z} m`);
});

test('he swims to the bank with half a stick or a whole one, and the jump key gets him out on the quay', () => {
  for (const k of [0.5, 1]) { const { w, me } = begin(); put(me, -146, OPEN.floor - 2, 20); let i = 0;
    assert.ok(go(w, 14, () => ({ move: [0, k], aim: [1, 0, 0], charge: me.pos.x > -138 && i++ % 40 < 12 ? 1 : 0 }), () => !me.swim && me.pos.x > -135 && me.pos.y > OPEN.floor), `stick ${k}: he is at ${me.pos.toArray()}`); }
});

test('the police station and the games stand in it as they do at home', () => {
  const { w } = begin(); assert.ok(w.stars.some(s => s.part === 'bar')); assert.equal(w.games.spots.length, 3); assert.ok(w.car);
  w.games.spots.forEach((S, i) => { const o = ROOFS.spots[i]; assert.equal(S.at[0], o.at[0] + OPEN.roofs[0]); assert.equal(S.at[2], o.at[2] + OPEN.roofs[1]); assert.equal(S.men, o.men); });
  assert.equal(PLAY.floor, OPEN.floor); assert.ok(me0(w).pos.y > OPEN.floor + 20);
});
const me0 = w => w.pilots[0].soldier;

test('the same seed and the same commands give the same battle, swum or not', () => {
  const play = () => { const { w, me } = begin(5); put(me, -156, -60, 40); go(w, 5, { move: [0.3, 1] }); return stateHash(w); }; assert.equal(play(), play());
});

test('the police run him down in it, and the way ends in the same cell', () => {
  const base = SCENE.chase, w = playScene({ ...base, world: { ...base.world, map: 'opencity' } }, [], { seed: 11, tick: 90 }); const s = w.pilots[0].soldier; go(w, 75, {}, () => w.chase.phase === 'jail'); go(w, 3);
  assert.equal(w.chase.phase, 'jail'); const { x, z } = PLAY.jail; assert.ok(s.pos.x > x[0] && s.pos.x < x[1] && s.pos.z > z[0] && s.pos.z < z[1], String(s.pos.toArray()));
});
