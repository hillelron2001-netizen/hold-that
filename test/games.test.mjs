// The Rooftops (src/sim/rooftops.js) and the game that waits on one of its roofs (src/sim/games.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { canLine, step, setCommand, createWorld, stateHash, drainEvents, ROOFS, GAMES, rooftopsLayout, bind } from '../src/sim/index.js';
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

/* ---- teams ---- */
const T = ROOFS.spots.find(s => s.id === 'team'), men = w => w.soldiers.filter(s => s.gamer && s.gamer.spot === T), onTeam = s => Math.abs(s.pos.x - T.at[0]) < T.half[0] + 1 && Math.abs(s.pos.z - T.at[2]) < T.half[1] + 1 && Math.abs(s.pos.y - T.at[1]) < 2.5;
const join = (w, me) => { me.pos.set(T.at[0], T.at[1] + 0.02, T.at[2] + 3); me.vel.set(0, 0, 0); };

test('two teams wait on the next roof, yours one short of theirs, and the ring there begins their game and not the duel', () => {
  const { w, me, foe } = begin(); assert.deepEqual([0, 1].map(k => men(w).filter(s => s.army.side === k).length), [T.men - 1, T.men]); run(w, 5); assert.ok(men(w).every(onTeam)); assert.equal(w.games.phase, 'wait');
  join(w, me); assert.deepEqual(run(w, GAMES.count + 0.1), ['begin', 'go']); assert.equal(w.games.spot, T); out(w, foe, me); assert.equal(foe.full, false, "the duel's man is not in it"); const [mate] = men(w).filter(s => s.army.side === 0); out(w, mate, me); assert.equal(mate.full, false, 'nobody is hurt by his own side');
});

test('the teams fight it out on foot, never leave the roof, and somebody wins, whatever the seed', () => {
  for (let seed = 1; seed <= 6; seed++) { const { w, me } = begin(seed); join(w, me); let off = 0, end = null, ours = 0, secs = 0; const outs = new Set();
    for (let i = 0; i < 60 * 150 && !end; i++) { step(w); secs = i / 60; for (const e of drainEvents(w)) { if (e.type === 'game' && (e.what === 'won' || e.what === 'lost')) end = e; if (e.type === 'out') { outs.add(e.id); if (w.soldiers[e.id].army.side === 1) ours++; } } for (const s of men(w)) if (!s.full && !onTeam(s)) off++; } // (a frozen body may be knocked off the edge)
    assert.ok(end, `seed ${seed}: over in 150 s`); assert.equal(off, 0, `seed ${seed}`); assert.ok(Math.max(...end.score) === T.to && ours >= 3 && outs.size >= 6, `seed ${seed}: ${end.score}, ${secs} s`); }
});

test('after a team game everyone is back at his place, and the duel can begin', () => {
  const { w, me } = begin(); join(w, me); run(w, GAMES.count + 6); w.score[0] = T.to; w.games.n = -1; assert.ok(run(w, 0.1).includes('won')); run(w, GAMES.over + 6, () => put(me, 14, 14)); assert.equal(w.games.phase, 'wait');
  for (const s of men(w)) { const [x, z] = T.sides[s.army.side][s.gamer.k]; assert.ok(!s.full && Math.hypot(s.pos.x - T.at[0] - x, s.pos.z - T.at[2] - z) < 1.5, 'at his mark'); }
  put(me, 0, 4); assert.deepEqual(run(w, 0.2), ['begin']); assert.equal(w.games.spot, S);
});

test('among teams a fall off the edge is their point and you are back on the roof; far from it you have left', () => {
  const { w, me } = begin(); join(w, me); run(w, GAMES.count + 0.1); const was = w.score[1]; me.pos.set(T.at[0], T.at[1] - GAMES.fall - 1, T.at[2] + T.half[1] + 3); step(w); assert.ok(onTeam(me) && w.score[1] === was + 1 && w.games.phase === 'fight');
  assert.ok(run(w, GAMES.off + 0.3, () => { me.pos.set(T.at[0], T.at[1], T.at[2] + T.half[1] + 30); }).includes('left'));
});

/* ---- the flags ---- */
const F = ROOFS.spots.find(s => s.id === 'flag'), runners = w => w.soldiers.filter(s => s.gamer && s.gamer.spot === F), toFlag = (w, me) => { me.pos.set(F.at[0], F.at[1] + 0.02, F.at[2] + 3); me.vel.set(0, 0, 0); };
const begun = (seed, bot = false) => { const { w, me } = begin(seed); toFlag(w, me); if (bot) { me.pilot = null; me.gamer = { spot: F, k: 0 }; } run(w, GAMES.count + 0.1); return { w, me }; };

test('a flag stands on each far tower with its side beside it, and nobody can take one until you step into your ring', () => {
  const { w, me } = begin(); assert.deepEqual([0, 1].map(k => runners(w).filter(s => s.army.side === k).length), [F.men - 1, F.men]); run(w, 4); assert.equal(w.games.phase, 'wait');
  for (const s of runners(w)) assert.ok(s.pos.distanceTo(w.flags[s.army.side].home) < 12, 'each at his own tower');
  me.pos.copy(w.flags[1].home); run(w, 0.5); assert.equal(w.flags[1].state, 'home'); toFlag(w, me); assert.deepEqual(run(w, GAMES.count + 0.1), ['begin', 'go']); assert.equal(w.games.spot, F);
});

test('you carry their flag, a rope still works with it in your hands, and it scores at home; one frozen is no point, and drops it', () => {
  const { w, me } = begun(3); me.pos.copy(w.flags[1].home); me.vel.set(0, 0, 0); step(w); assert.equal(me.carry, w.flags[1]); assert.ok(canLine(me));
  me.pos.copy(w.flags[0].home); step(w); assert.deepEqual([...w.score], [1, 0]); assert.equal(w.flags[1].state, 'home'); assert.equal(me.carry, null);
  const foe = runners(w).find(s => s.army.side === 1); foe.pos.copy(w.flags[0].home); step(w); assert.equal(foe.carry, w.flags[0]); foe.pos.set(0, ROOFS.floor + 4, 72); step(w); out(w, foe, me); assert.ok(foe.full); assert.deepEqual([...w.score], [1, 0]); assert.equal(w.flags[0].state, 'loose');
  for (const s of runners(w)) s.pos.set(80, ROOFS.floor + 1, 90); run(w, 1.5); assert.ok(w.flags[0].pos.y < ROOFS.floor + 1.5 && w.flags[0].vel.length() < 1.5, 'it falls and lies there');
});

test('bots alone play it over the whole city: both sides capture, and nobody stands still for long', () => {
  let caps = [0, 0], worst = 0; for (const seed of [1, 7]) { const { w } = begun(seed, true), at = new Map();
    for (let i = 0; i < 60 * 130 && w.games.phase === 'fight'; i++) { step(w); for (const e of drainEvents(w)) if (e.type === 'flag' && e.what === 'captured') caps[1 - e.side]++;
      for (const s of runners(w)) { const o = at.get(s.id); if (!o || s.full || s.pos.distanceTo(o.p) > 4) at.set(s.id, { p: s.pos.clone(), i }); else if (s.gamer.k < F.men - 1) worst = Math.max(worst, (i - o.i) / 60); } } }
  assert.ok(caps[0] && caps[1], `${caps}`); assert.ok(worst < 14, `${worst} s in one place`);
});

test('a car that stands in the way: who sprints into it is stopped, not thrown, and a man who runs for a flag goes round it', () => {
  const { w } = begun(1, true), y = -44.95, C = w.car, he = runners(w).find(s => s.army.side === 1 && s.gamer.k === 0); for (const s of w.soldiers) if (s !== he) s.dormant = true; // (the roof of the battle that found it, 32 m by 32, the car across his way to the west)
  run(w, 3); C.pos.set(-5.2, y + 0.05, 29.9); C.vel.set(0, 0, 0); he.pos.set(9, y, 29.1); he.vel.set(0, 0, 0); let hits = 0, west = 9, near = 9;
  for (let i = 0; i < 60 * 5; i++) { step(w); for (const e of drainEvents(w)) if (e.type === 'car' && e.what === 'hit' && e.id === he.id) hits++; west = Math.min(west, he.pos.x); near = Math.min(near, he.pos.distanceTo(C.pos)); }
  assert.ok(near < 7, `the car was in his way: ${near}`); assert.equal(hits, 0, 'a parked car throws nobody'); assert.ok(west < -10, `he came no farther west than ${west.toFixed(1)}`);
});

test('Capture the Flag steps to the same hash twice, and running away does not end it', () => {
  const [a, b] = [0, 1].map(() => { const { w, me } = begun(5); me.pos.set(0, ROOFS.floor + 1, 100); run(w, 12); return w; }); assert.equal(a.games.phase, 'fight'); assert.equal(stateHash(a), stateHash(b));
});
