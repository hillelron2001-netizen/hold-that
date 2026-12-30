// One city (games.js and chase.js in one world, createWorld's games with chase: 'calm'): the games, the car, the police, the cell and out again, with no loading between them
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, OPEN, PLAY, CHASE, R, drainEvents } from '../src/sim/index.js';
import { freezePart } from '../src/sim/combat.js';
import { hitPerson } from '../src/sim/people.js';
import { bind } from '../src/sim/ctx.js';

const begin = (seed = 11) => { const w = playScene(SCENE.opencity, [], { seed, tick: 120 }); drainEvents(w); return { w, me: w.pilots[0].soldier }; };
const go = (w, secs, cmd = {}, each) => { for (let i = 0; i < secs * 60; i++) { setCommand(w, 0, { move: [0, 0], ...(typeof cmd === 'function' ? cmd() : cmd) }); step(w); if (each && each()) return true; } return false; };
const put = (s, x, y, z) => { s.pos.set(x, y, z); s.vel.set(0, 0, 0); s.contact = null; s.grab = false; };
const cops = w => w.chase.cops.filter(s => !s.dormant), posted = w => cops(w).filter(s => !s.cop.beatWalk), street = me => put(me, PLAY.stops[0].at[0], PLAY.stops[0].at[1], PLAY.stops[0].at[2]);
const provoke = (w, me, s = cops(w)[0]) => { bind(w); freezePart(s, 'legs', me); };

test('nobody is after him in the city at peace: two policemen stand at the station and the games wait', () => {
  const { w, me } = begin(); street(me); go(w, 20); assert.equal(w.chase.phase, 'free'); assert.equal(posted(w).length, 2); assert.equal(w.games.phase, 'wait');
  for (const s of posted(w)) assert.ok(Math.abs(s.pos.x - PLAY.east.x) < 3, String(s.pos.toArray()));
});

test('a duel is fought to a point with the police in the same world, and a policeman who goes down is no point in it', () => {
  const { w, me } = begin(), S = w.games.spots[0]; put(me, S.at[0], S.at[1] + 0.02, S.at[2]); go(w, 5, {}, () => w.games.phase === 'fight'); const foe = w.soldiers[w.games.foe];
  bind(w); assert.equal(freezePart(cops(w)[0], 'torso', me), true); assert.deepEqual([...w.score], [0, 0]); freezePart(foe, 'torso', me); assert.deepEqual([...w.score], [1, 0]);
});

test('hit a policeman and they are after him, and no game begins while they are', () => {
  const { w, me } = begin(); street(me); provoke(w, me); assert.equal(w.chase.phase, 'run'); const S = w.games.spots[0]; go(w, 4); assert.ok(cops(w).length > 2, 'more of them come');
  put(me, S.at[0], S.at[1] + 0.02, S.at[2]); go(w, 1); assert.equal(w.games.phase, 'wait');
});

test('a man of the games who hits a policeman hurts nobody, and nobody is after him', () => {
  const { w } = begin(); bind(w); assert.equal(freezePart(cops(w)[0], 'torso', w.soldiers[w.games.foe]), false); assert.equal(w.chase.phase, 'free');
});

test('unseen long enough he is free again, and the same policemen come the next time', () => {
  const { w, me } = begin(); street(me); provoke(w, me); go(w, 10); const S = w.games.spots[1]; w.chase.met = true;
  assert.ok(go(w, 60, () => { put(me, 390, OPEN.floor + 115, 390); return {}; }, () => w.chase.phase === 'free'), 'they give up'); street(me); go(w, 12); assert.equal(w.chase.phase, 'free'); assert.ok(w.chase.cops.length <= CHASE.most);
  const n = w.chase.cops.length; provoke(w, me); go(w, 10); assert.ok(['run', 'caught'].includes(w.chase.phase), 'after him again: ' + w.chase.phase); assert.ok(cops(w).length >= CHASE.first); assert.ok(w.chase.cops.length <= Math.max(n, CHASE.most)); assert.ok(S);
});

test('caught, in the cell, sorry, out: he is in the same city, a game begins there, and hitting one brings them again', () => {
  const { w, me } = begin(); street(me); provoke(w, me); assert.ok(go(w, 100, {}, () => w.chase.phase === 'jail'), 'he is in the cell'); go(w, 3);
  let i = 0; assert.ok(go(w, 60, () => ({ use: i++ % 80 === 0 }), () => w.chase.phase === 'free'), 'he is out: ' + w.chase.sorry + ' ' + w.chase.out);
  go(w, 5); assert.ok(!me.noHands && me.blade); const S = w.games.spots[0]; put(me, S.at[0], S.at[1] + 0.02, S.at[2]); go(w, 3); assert.equal(w.games.phase, 'fight');
  street(me); go(w, 12); assert.equal(w.games.phase, 'wait'); assert.equal(posted(w).length, 2); provoke(w, me); go(w, 3); assert.equal(w.chase.phase, 'run');
});

test('an arrest in the middle of a game ends the game', () => {
  const { w, me } = begin(), S = w.games.spots[0]; put(me, S.at[0], S.at[1] + 0.02, S.at[2]); go(w, 5, {}, () => w.games.phase === 'fight'); provoke(w, me); w.soldiers[w.games.foe].stunT = w.tick + 9999;
  go(w, 12, () => { me.blade = false; if (cops(w).length >= 3) { w.chase.grip = 1; cops(w).forEach((s, i) => put(s, me.pos.x + 1.4 * Math.cos(i * 2), me.pos.y, me.pos.z + 1.4 * Math.sin(i * 2))); } return {}; }, () => w.chase.phase === 'caught');
  assert.equal(w.chase.phase, 'caught'); go(w, 0.1); assert.equal(w.games.phase, 'over');
});

test('he drives off in the car: the ones it throws are after him, no hand reaches into it as it flies, and standing they pull him out', () => {
  const { w, me } = begin(), C = w.car, s = cops(w)[0]; put(me, C.pos.x + 1.2, OPEN.start.at[1], C.pos.z + 2.5); go(w, 0.1); go(w, 0.05, { use: true }); assert.ok(me.drives, 'he is in');
  C.pos.set(s.pos.x - 12, PLAY.floor + 1.3, s.pos.z); C.yaw = Math.PI / 2; go(w, 2, { move: [0, 1], aim: [1, 0, 0] }, () => w.chase.phase === 'run'); assert.equal(w.chase.phase, 'run', 'he ran one over');
  C.pos.set(PLAY.stops[0].at[0], PLAY.floor + 1.2, PLAY.stops[0].at[2]); C.vel.set(0, 0, 0); assert.ok(go(w, 60, {}, () => w.chase.phase === 'caught'), 'standing, they have him'); assert.ok(!me.drives && C.by == null); assert.ok(me.pos.y > PLAY.floor + R * 0.5);
});

test('the same seed and the same commands give the same city', () => {
  const play = () => { const { w, me } = begin(5); street(me); provoke(w, me); go(w, 8, { move: [0.3, 1], sprint: true }); return stateHash(w); }; assert.equal(play(), play());
});

test('policemen walk a beat in the streets round him, at a walk, and hitting one of those brings them all', () => {
  const { w, me } = begin(); street(me); go(w, 10); const walk = () => cops(w).filter(s => s.cop.beatWalk); assert.equal(walk().length, 4); assert.equal(cops(w).length, 6);
  const s = walk()[0]; let far = 0, last = s.pos.clone(); go(w, 5, {}, () => { far += s.pos.distanceTo(last); last = s.pos.clone(); }); assert.ok(far > 5 && far < 8.5, `${far} m in 5 s`); assert.ok(Math.abs(s.pos.y - (OPEN.floor + R)) < 0.1);
  provoke(w, me, s); assert.equal(w.chase.phase, 'run'); go(w, 5); assert.ok(cops(w).every(q => !q.cop.beatWalk)); assert.equal(w.chase.phase, 'run');
});

test('a policeman who sees him put somebody down comes for him; behind a wall, far off or behind his back nobody does', () => {
  const at = (px, pz, dir) => { const { w, me } = begin(); street(me); go(w, 3); const p = w.people.list[0]; w.people.list.length = 1; w.people.most = 0; const s = cops(w).find(q => q.cop.beatWalk); for (const q of w.chase.cops) if (q !== s) q.dormant = true;
    const [x, y, z] = PLAY.stops[0].at; put(s, x, OPEN.floor + R, z); s.vel.set(dir[0], 0, dir[1]); Object.assign(p, { x: x + px, y: OPEN.floor, z: z + pz, mood: 1, t: 60, v: null }); bind(w); hitPerson(p, me.id, { x: 0, y: 0, z: -1 }, false); return w.chase.phase; };
  assert.equal(at(0, -15, [0, -1]), 'run', 'before his eyes'); assert.equal(at(0, -15, [0, 1]), 'free', 'behind his back'); assert.equal(at(0, 5, [0, -1]), 'run', 'right behind him'); assert.equal(at(300, 0, [1, 0]), 'free', 'far off');
});
