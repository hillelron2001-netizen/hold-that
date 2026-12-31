// Two players in the Open City and on the Rooftops (the scenes paircity and pairroofs): every rule treats the second as it does the first
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, PLAY, OPEN, drainEvents, seatOf } from '../src/sim/index.js';
import { freezePart } from '../src/sim/combat.js';
import { hitPerson } from '../src/sim/people.js';
import { bind } from '../src/sim/ctx.js';

const begin = (id = 'paircity', seed = 11) => { const w = playScene(SCENE[id], [], { seed, tick: 120 }); drainEvents(w); return { w, a: w.pilots[0].soldier, b: w.pilots[1].soldier }; };
const put = (s, x, y, z) => { s.pos.set(x, y, z); s.vel.set(0, 0, 0); s.contact = null; s.grab = false; }, sound = w => w.soldiers.every(s => Number.isFinite(s.pos.x + s.pos.y + s.pos.z + s.vel.x + s.vel.y + s.vel.z));
// secs of play, cmds(i): [the first's keys, the second's]; ends when each() says so. Every event of it
const go = (w, secs, cmds = () => [], each) => { const got = []; for (let i = 0; i < secs * 60; i++) { const c = cmds(i); for (const p of [0, 1]) setCommand(w, p, { move: [0, 0], ...c[p] }); step(w); got.push(...drainEvents(w)); if (each && each()) break; } assert.ok(sound(w), 'no NaN'); return got; };
const street = (s, x = 0) => put(s, PLAY.stops[0].at[0] + x, PLAY.stops[0].at[1], PLAY.stops[0].at[2]), cops = w => w.chase.cops.filter(s => !s.dormant), hit = (w, by) => { bind(w); freezePart(cops(w)[0], 'legs', by); };
const step1 = (s, S, x = 0, z = 0) => put(s, S.at[0] + x, S.at[1] + 0.02, S.at[2] + z);
const said = (got, what) => got.filter(e => e.type === 'chase' && e.what === what);
// the second is down in the street with his hands empty until they have him
const caught = (w, b) => { b.blade = false; b.hand = null; const got = go(w, 90, () => [], () => { b.blade = false; return w.chase.phase === 'caught'; }); assert.equal(w.chase.phase, 'caught'); return got; };

test('two players stand side by side in both scenes, and the man of the duel and the teams wait there', () => {
  for (const id of ['paircity', 'pairroofs']) { const { w, a, b } = begin(id); assert.ok(Math.abs(a.pos.distanceTo(b.pos) - 3) < 0.2, id); assert.ok(Math.abs(a.pos.y - b.pos.y) < 0.1 && a.contact && b.contact, id); const one = playScene(SCENE[id === 'paircity' ? 'opencity' : 'rooftops'], [], { tick: 120 });
    const here = v => v.soldiers.filter(s => !s.gone && !s.cop && !s.inmate && s.pilot == null).length; assert.equal(here(w), here(one)); assert.ok(!w.soldiers[w.games.foe].gone); }
});

test('a minute of two players who run, cut, rope and get in the car replays to the same hash in both scenes', () => {
  const keys = i => [0, 1].map(p => { const k = Math.floor(i / 40) + p * 3, t = i / 90 + p * 2; return { move: [k % 3 - 1, k % 4 ? 1 : 0], aim: [Math.sin(t), -0.1 + 0.3 * (k % 2), -Math.cos(t)], sprint: k % 5 > 2, slash: i % 50 === p * 7, charge: k % 6 === 4 ? 0.5 : 0, line: k % 7 === 3 ? 1 : 0, use: i % 400 === 30 + p * 50 }; });
  for (const id of ['paircity', 'pairroofs']) { const play = () => { const { w } = begin(id); go(w, 60, keys); return stateHash(w); }; assert.equal(play(), play(), id); }
});

test('the second player hits a policeman and he alone is wanted, caught, jailed, and let go when he says he is sorry', () => {
  const { w, a, b } = begin(), C = w.chase; street(b); street(a, 30); hit(w, b); assert.equal(C.phase, 'run'); assert.deepEqual(C.men.map(m => m.wanted), [false, true]);
  const got = caught(w, b); assert.ok(said(got, 'cop').length || cops(w).length > 2); assert.ok(cops(w).every(s => s.cop.who === 1)); assert.ok(!said(got, 'shock').some(e => e.id === a.id), 'the other is let be'); assert.equal(C.who, 1);
  go(w, 90, () => [], () => C.phase === 'jail'); assert.equal(C.phase, 'jail'); const J = PLAY.jail; go(w, 1); assert.ok(b.pos.x > J.x[0] && b.pos.x < J.x[1] && b.pos.z < J.z[1], 'he is in the cell'); assert.ok(a.pos.x < J.x[0] || a.pos.z > J.z[1]);
  go(w, 5, i => [{ use: i % 60 === 0 }]); assert.equal(C.sorry | 0, 0, 'the word of the one outside is not his'); const out = go(w, 60, i => [{}, { use: i % 70 === 0 }], () => C.phase === 'free'); assert.equal(said(out, 'out')[0]?.id, b.id); assert.equal(C.phase, 'free'); assert.ok(!b.noHands && !b.prone); go(w, 3); assert.equal(C.phase, 'free');
});

test('a friend beside him takes the second player out of their hands with his sword back, and is wanted for it', () => {
  const { w, a, b } = begin(), C = w.chase; street(b); street(a, 40); hit(w, b); caught(w, b); go(w, 20, () => [], () => C.stage === 'march'); assert.equal(C.stage, 'march'); assert.ok(b.noHands);
  const got = go(w, 4, () => [], () => { put(a, b.pos.x + 1.5, b.pos.y, b.pos.z); return C.phase === 'run'; }); assert.deepEqual(said(got, 'loose').map(e => [e.id, e.by]), [[b.id, a.id]]); assert.ok(!b.noHands && b.blade); assert.deepEqual(C.men.map(m => m.wanted), [true, true]); go(w, 20);
});

test('the second player pulls himself loose on the way to the car, and a friend has him out of his cuffs as he runs', () => {
  const { w, a, b } = begin(), C = w.chase; street(b); street(a, 60); hit(w, b); caught(w, b); const got = go(w, 30, () => [{}, { move: [0, 1] }], () => C.phase === 'run'); assert.equal(said(got, 'broke')[0]?.id, b.id); assert.ok(b.noHands && C.men[1].tied);
  const loose = go(w, 10, () => [], () => { put(a, b.pos.x + 1.5, b.pos.y, b.pos.z); return !b.noHands; }); assert.equal(said(loose, 'loose')[0]?.by, a.id); assert.ok(b.blade && !C.men[1].tied);
});

test('a friend who cuts the guard down does not leave the second player in the cell for good, nor is he shut in with him', () => {
  const { w, a, b } = begin(), C = w.chase, J = PLAY.jail; street(b); street(a, 60); hit(w, b); caught(w, b); go(w, 90, () => [], () => C.phase === 'jail'); go(w, 1); assert.equal(C.phase, 'jail'); put(a, b.pos.x + 1.5, b.pos.y, b.pos.z - 1); go(w, 0.1); assert.ok(a.pos.z > J.z[1], 'he is outside the gate');
  bind(w); C.guard.shieldT = -99; assert.equal(freezePart(C.guard, 'torso', a), true); assert.ok(C.guard.full); go(w, 40, () => [], () => !C.guard.full); assert.ok(!C.guard.full); put(a, 81.6, b.pos.y, J.z[1] + 0.9); /* (in the guard's way) */ const got = go(w, 40, i => [{}, { use: i % 70 === 0 }], () => C.phase !== 'jail'); assert.equal(said(got, 'out')[0]?.id, b.id);
});

test('with both wanted one is taken at a time, and they come for the other when the first is out', () => {
  const { w, a, b } = begin(), C = w.chase; street(b); street(a, 6); hit(w, b); hit(w, a); assert.deepEqual(C.men.map(m => m.wanted), [true, true]); for (const s of [a, b]) s.blade = false;
  go(w, 90, () => [], () => { a.blade = b.blade = false; return C.phase === 'caught'; }); assert.equal(C.phase, 'caught'); const first = C.who, other = w.pilots[1 - first].soldier; go(w, 90, () => [], () => C.phase === 'jail'); assert.equal(C.phase, 'jail'); put(other, PLAY.stops[0].at[0], PLAY.stops[0].at[1], PLAY.stops[0].at[2]);
  go(w, 60, i => { const c = [{}, {}]; c[first] = { use: i % 70 === 0 }; return c; }, () => C.phase !== 'jail'); go(w, 1); assert.equal(C.phase, 'run'); assert.deepEqual(C.men.map(m => m.wanted), first ? [true, false] : [false, true]);
});

test('the second player alone begins the duel, and the first, beside it, can neither hurt nor be hurt', () => {
  for (const id of ['paircity', 'pairroofs']) { const { w, a, b } = begin(id), G = w.games, S = G.spots[0], foe = w.soldiers[G.foe]; step1(b, S); go(w, 5, () => [], () => G.phase === 'fight'); assert.equal(G.phase, 'fight'); assert.equal(G.who, 1);
    step1(a, S, 10, 10); go(w, 0.2); bind(w); foe.shieldT = b.shieldT = a.shieldT = -99; assert.equal(freezePart(foe, 'torso', a), false); assert.equal(freezePart(a, 'torso', foe), false); assert.equal(freezePart(foe, 'torso', b), true); assert.deepEqual([...w.score], [1, 0]); }
});

test('the first player leaves the ring he fought in, and the second can begin the next game there', () => {
  const { w, a, b } = begin('pairroofs'), G = w.games, S = G.spots[0]; step1(a, S); go(w, 0.1); assert.equal(G.phase, 'count'); put(a, 0, S.at[1] + 7, 40); go(w, 14, () => [], () => G.phase === 'wait'); assert.equal(G.phase, 'wait'); step1(b, S); go(w, 0.1); assert.equal(G.phase, 'count'); assert.equal(G.who, 1);
});

test('both in the team game and in the flag are on one side, and it goes on for the one who stays', () => {
  const { w, a, b } = begin('pairroofs'), G = w.games; for (const k of [1, 2]) { const S = G.spots[k]; step1(b, S, 0, 3); go(w, 0.1); assert.equal(G.phase, 'count'); assert.deepEqual(G.each.map(E => E.in), [false, true]); step1(a, S, 3, 3); go(w, 0.1); assert.deepEqual(G.each.map(E => E.in), [true, true]); go(w, 2.2); assert.equal(G.phase, 'fight');
    bind(w); a.shieldT = b.shieldT = -99; const foe = w.soldiers.find(s => s.gamer && s.gamer.spot === S && s.army.side === 1); assert.equal(a.army.side, b.army.side); assert.equal(freezePart(a, 'torso', b), false); assert.equal(freezePart(a, 'torso', foe), true); go(w, (S.back || 2) + 0.2); assert.ok(!a.full, 'he is back');
    if (k === 1) { a.shieldT = b.shieldT = 1e9; go(w, 5, () => [], () => !a.full && !b.full); put(b, 0, S.at[1] + 7, 90); go(w, 5.5); assert.equal(G.phase, 'fight'); assert.deepEqual(G.each.map(E => E.in), [true, false]); put(a, 0, S.at[1] + 7, 90); go(w, 11, () => [], () => G.phase === 'wait'); assert.equal(G.phase, 'wait'); } }
});

test('a policeman after one of them does not stop the other from beginning a game', () => {
  const { w, a, b } = begin(), G = w.games, S = G.spots[0]; street(a); hit(w, a); assert.equal(w.chase.phase, 'run'); step1(b, S); go(w, 0.2); assert.equal(G.phase, 'count'); put(b, 0, OPEN.floor + 60, 0); step1(a, S); go(w, 0.2); assert.equal(G.who, 1);
});

test('the car takes both, and somebody the second player put down turns on him', () => {
  const { w, a, b } = begin(), C = w.car; for (const s of [a, b]) put(s, C.pos.x + (s === a ? 1.5 : -1.5), C.pos.y, C.pos.z + 2); go(w, 0.1, i => [{ use: !i }]); go(w, 0.1, i => [{}, { use: !i }]); assert.ok(seatOf(C, a) && seatOf(C, b), 'both are in it');
  const v = begin(); street(v.b); put(v.a, OPEN.start.at[0], OPEN.start.at[1], OPEN.start.at[2]); go(v.w, 6); const p = v.w.people.list.find(o => o.y < OPEN.floor + 1); assert.ok(p, 'people come for the second player alone'); bind(v.w); hitPerson(p, v.b.id, { x: 0, z: 0 }, false); assert.equal(p.who, v.b.id);
});
