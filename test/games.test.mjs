// The Rooftops (src/sim/rooftops.js) and the game that waits on one of its roofs (src/sim/games.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, createWorld, stateHash, drainEvents, ROOFS, GAMES, rooftopsLayout, bind } from '../src/sim/index.js';
import { freezePart } from '../src/sim/combat.js';

const S = ROOFS.spots[0], begin = (seed = 11) => { const w = playScene(SCENE.rooftops, [], { seed, tick: 90 }); drainEvents(w); return { w, me: w.pilots[0].soldier, foe: w.soldiers[w.games.foe] }; };
const put = (s, x, z, y = S.at[1]) => { s.pos.set(S.at[0] + x, y + 0.02, S.at[2] + z); s.vel.set(0, 0, 0); };
const run = (w, secs, each) => { const got = []; for (let i = 0; i < secs * 60; i++) { step(w); got.push(...drainEvents(w).filter(e => e.type === 'game').map(e => e.what)); if (each && each() === false) break; } return got; };
const onRoof = s => Math.abs(s.pos.x) < S.half[0] + 1 && Math.abs(s.pos.z) < S.half[1] + 1 && Math.abs(s.pos.y - S.at[1]) < 2.5;
const out = (w, s, by) => { bind(w); s.shieldT = -99; freezePart(s, 'torso', by); };

test('a man waits on the roof, and nothing begins until you step into his ring', () => {
  const { w, me, foe } = begin(); assert.ok(me.pos.distanceTo({ x: ROOFS.start.at[0], y: ROOFS.start.at[1], z: ROOFS.start.at[2] }) < 0.5);
  assert.deepEqual(run(w, 10), []); assert.equal(w.games.phase, 'wait'); assert.ok(onRoof(foe) && foe.pos.distanceTo(me.pos) > 35);
  out(w, foe, me); assert.equal(foe.full, false, 'he cannot be hurt while he waits');
  put(me, 0, 4); assert.deepEqual(run(w, GAMES.count + 0.2), ['begin', 'go']); assert.equal(w.games.phase, 'fight');
});

test('a point brings the one who is out back on the roof, three win it, and you are free to go again', () => {
  const { w, me, foe } = begin(); put(me, 0, 4); run(w, GAMES.count + 0.1);
  for (let k = 1; k <= S.to; k++) { foe.staggerT = 1e9; out(w, foe, me); assert.equal(foe.full, true); const got = run(w, 0.1); assert.deepEqual(got, [k < S.to ? 'point' : 'won']); assert.equal(w.score[0], k); run(w, GAMES.back + 0.2, () => { me.shieldT = 1e9; }); assert.ok(!foe.full && onRoof(foe), 'back on the roof'); }
  me.shieldT = -99; run(w, GAMES.over); assert.equal(w.games.phase, 'wait'); assert.deepEqual([...w.score], [0, 0]);
  put(me, 0, 4); run(w, 1); assert.equal(w.games.phase, 'wait', 'still in the ring: not again by itself'); put(me, 14, 14); run(w, 0.5); put(me, 0, 4); assert.deepEqual(run(w, 0.5), ['begin']);
});

test('out in a duel you come back on the roof, and losing says so', () => {
  const { w, me, foe } = begin(); put(me, 0, 4); run(w, GAMES.count + 0.1); let last = [];
  for (let k = 0; k < S.to; k++) { out(w, me, foe); last = run(w, GAMES.back + 0.3); assert.ok(!me.full && onRoof(me)); }
  assert.deepEqual(last, ['lost']);
});

test('off the roof some seconds ends it, and he waits again', () => {
  const { w, me } = begin(); put(me, 0, 4); run(w, GAMES.count + 0.1); const at = () => put(me, 0, S.half[1] + 30, ROOFS.start.at[1]); at();
  assert.deepEqual(run(w, GAMES.off + 0.3, at), ['left']); run(w, GAMES.over + 0.2, at); assert.equal(w.games.phase, 'wait');
});

test('knocked off the roof he gives you the point and is back on it', () => {
  const { w, me, foe } = begin(); put(me, 0, 4); run(w, GAMES.count + 0.1); put(foe, 0, -S.half[1] - 5, S.at[1] - GAMES.fall - 1); assert.deepEqual(run(w, 0.1), ['point']); assert.equal(w.score[0], 1); assert.ok(onRoof(foe));
});

test('he closes in, cuts, and never leaves the roof, whatever the seed', () => {
  for (let seed = 1; seed <= 6; seed++) { const { w, me, foe } = begin(seed); put(me, 0, 4); let near = 0, cuts = 0, was = null, off = 0, lost = 0, n = 0;
    for (let i = 0; i < 60 * 40; i++) { step(w); n++; for (const e of drainEvents(w)) if (e.type === 'game' && e.what === 'lost') lost++; if (foe.pos.distanceTo(me.pos) < 3.6) near++; if (foe.arc && foe.arc !== was) cuts++; was = foe.arc; if (!onRoof(foe)) off++; if (w.games.phase === 'wait' && lost) break; }
    assert.equal(off, 0, `seed ${seed}: off the roof`); assert.ok(cuts >= 3 && near > 60, `seed ${seed}: ${cuts} cuts, near ${near} of ${n}`); assert.ok(lost === 1, `seed ${seed}: a man who stands still loses`); }
});

test('a world that does not ask has no game in it, and one that does replays to the same hash', () => {
  const more = { battle: 'duel', map: 'rooftops', seats: [0], sandbox: true, seed: 3 }; assert.equal(createWorld(more).games, undefined); assert.equal(createWorld({ ...more, map: 'playground', games: true }).games, undefined); assert.notEqual(createWorld({ ...more, battle: 'tdm' }).map, 'rooftops');
  const hash = () => { const { w, me } = begin(5); put(me, 0, 4); run(w, 8); return stateHash(w); }; assert.equal(hash(), hash());
  assert.deepEqual(rooftopsLayout(3).boxes, rooftopsLayout(3).boxes); assert.notDeepEqual(rooftopsLayout(3).boxes, rooftopsLayout(4).boxes);
});
