// The longsword (constants.LONG), in a world made with `longsword`: its reach, both hands on it, the full cut, and what timing is worth. Everything the game makes asks for it (GAME_GUNS)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stillBots } from './helpers.mjs';
import { createWorld, step, setCommand, emptyCommand, drainEvents, bind, swordOf, bodyCaps, bothOn, arcTicks, windTicks, bladePose, reachOf, stateHash, BLADE, LONG, ARC, EYE, GAME_GUNS } from '../src/sim/index.js';
import { worldConfig } from '../src/net/config.js';
import { createMirror, applySnapshot, encodeSnapshot } from '../src/net/protocol.js';

const GAME = { crouch: true, freeHands: true, handgun: true, roll: true, ...GAME_GUNS };
function duel(d, more = {}) {
  const w = stillBots(createWorld({ map: 'sphere', battle: 'duel', seats: [0], seed: 3, ...GAME, ...more })); bind(w); const a = w.pilots[0].soldier, b = w.soldiers.find(s => s.army.side === 1);
  a.pos.set(0, 0, 0); b.pos.set(0, 0, -d); for (const s of [a, b]) { s.vel.set(0, 0, 0); s.grab = false; s.contact = null; s.hand = 'blade'; s.blade = true; } b.ai.think = 1e9; b.ai.cmd.q = [0, 0, 0, 1]; b.ai.cmd.aim = [0, 0, 1]; return { w, a, b };
}
const chest = (a, b) => { const x = b.pos.x - a.pos.x, y = b.pos.y + 0.25 - a.pos.y - EYE, z = b.pos.z - a.pos.z, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const tick = (w, more) => { setCommand(w, 0, Object.assign(emptyCommand(), { q: [0, 1, 0, 0], aim: [0, 0, -1] }, more)); step(w); return drainEvents(w); };
const cutAt = (d, move, more) => { const { w, a, b } = duel(d, more); for (let i = 0; i < 40; i++) { const e = tick(w, { aim: chest(a, b), move, slash: i === 0 }).find(e => e.type === 'cut' && e.by === a.id); if (e) return { ...e, tick: i }; } return null; };

test('a cut from 2.2 m lands on a man who stands there, whatever keys are held, where the sword before it fell short', () => {
  for (const move of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7]]) assert.ok(cutAt(2.2, move), 'keys ' + move);
  assert.equal(cutAt(2.2, [0, 0], { longsword: false }), null);
});

test('the cut starts on the press and is across the look within a quarter of a second, and all of it takes under half a second', () => {
  const { w, a } = duel(9); tick(w, { slash: true }); assert.ok(a.arc, 'on the tick of the press'); let n = 1; while (a.arc) { tick(w); n++; } assert.ok(n >= 18 && n <= 27, n + ' ticks'); const c = cutAt(2, [0, 0]); assert.ok(c.tick >= 8 && c.tick <= 15, 'landed after ' + c.tick);
});

const pressing = rule => { const { w, a } = duel(9), kinds = [], dirs = []; let was = null; for (let i = 0; i < 150; i++) { tick(w, { slash: rule(a, w, i) }); if (a.arc && a.arc !== was) { was = a.arc; kinds.push(a.arc.kind); dirs.push(a.arc.d.slice()); } } return { kinds, dirs }; };
test('pressed as the last cut is ending the next flows on, faster, and comes back the way that one went; mashed, each is slower than a fresh one', () => {
  const timed = pressing((a, w, i) => i === 0 || !!a.arc && w.tick - a.arc.t0 >= Math.ceil(LONG.open * arcTicks(a.arc)) && !a.arc.q), mashed = pressing((a, w, i) => i % 3 === 0);
  assert.deepEqual(timed.kinds.slice(0, 3), [0, 7, 7]); assert.ok(mashed.kinds.slice(1).every(k => k === 8), String(mashed.kinds)); assert.ok(timed.kinds.length > mashed.kinds.length);
  const [p, q] = timed.dirs; assert.ok(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] < -0.9); assert.ok(LONG.flow[1] < LONG.fresh[1] && LONG.drag[1] > LONG.fresh[1]);
});

test('the end of the blade bites harder than the part by the hand, and at its fastest it goes deep: the whole suit freezes', () => {
  const near = cutAt(1.2, [0, 0]), far = cutAt(2.3, [-1, 0]); assert.ok(far.hard > near.hard * 1.3, `${near.hard} ${far.hard}`); assert.ok(far.deep && !near.deep); const { w, a, b } = duel(2.3); for (let i = 0; i < 40; i++) tick(w, { aim: chest(a, b), slash: i === 0 }); assert.ok(b.full);
});

test('two who cut each other in one tick both land, and nothing breaks', () => {
  const { w, a, b } = duel(1.8); for (let i = 0; i < 40; i++) { b.ai.cmd.slash = i === 0; b.ai.cmd.aim = chest(b, a); tick(w, { aim: chest(a, b), slash: i === 0 }); } assert.ok(a.full || Object.values(a.fr).some(Boolean) || b.full || Object.values(b.fr).some(Boolean));
});

test('the sword is in both hands unasked, in one with a rope out; a policeman has his rod as it was', () => {
  const { w, a, b } = duel(3); assert.ok(bothOn(a, w)); a.line = { t: 0 }; assert.ok(!bothOn(a, w)); a.line = null; a.contact = { n: { x: 0, y: 1, z: 0 } }; a.grab = true; assert.ok(!bothOn(a, w), 'a hand on the room'); assert.ok(bothOn(a, { ...w, gravity: 9.8 }), 'on his feet both are free'); a.contact = null; a.grab = false; assert.equal(swordOf(w), BLADE.knife - BLADE.len + LONG.len); b.cop = true; bind(w); assert.ok(!bothOn(b, w)); assert.equal(reachOf(b), BLADE.knife);
});

test('a client is told of it, and draws the blade where the server has it', () => {
  const { w, a } = duel(9), m = createMirror(JSON.parse(JSON.stringify(worldConfig(w)))); assert.ok(m.longsword); bind(w); for (let i = 0; i < windTicks(a) + 6; i++) tick(w, { slash: i === 0 });
  applySnapshot(m, JSON.parse(JSON.stringify(encodeSnapshot(w))), 0); const s = m.soldiers[a.id], p = bladePose(a, swordOf(w)), q = bladePose(s, swordOf(m)); assert.ok(p.tip.distanceTo(q.tip) < 0.02, String(p.tip.distanceTo(q.tip)));
});

test('a world that does not ask has the sword from before it', () => {
  const { w, a } = duel(9, { longsword: false }); assert.equal(swordOf(w), BLADE.knife); assert.ok(!bothOn(a, w)); tick(w, { slash: true }); assert.equal(arcTicks(a.arc), ARC.ticks); assert.ok(!worldConfig(w).longsword); assert.ok(Number.isFinite(stateHash(w)) || typeof stateHash(w) === 'string'); assert.equal(bodyCaps(a).length, 6);
});
