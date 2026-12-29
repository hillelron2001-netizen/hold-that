// Two players and the police (src/sim/chase.js, pairStep).
import test from 'node:test';
import assert from 'node:assert/strict';
import { step, setCommand, emptyCommand, drainEvents, stateHash, PAIR, CHASE, PLAY } from '../src/sim/index.js';
import { SCENE, playScene } from '../src/sim/scenes.js';

const start = () => playScene(SCENE.pair), until = (w, secs, done) => { const said = []; while (w.time < secs && !done(w)) { step(w); for (const e of drainEvents(w)) if (e.type === 'chase') said.push(e); } return said; };
// the second one is kept a long way off, on a roof
const away = w => { const s = w.pilots[1].soldier; s.pos.set(...PLAY.stops[4].at); s.vel.set(0, 0, 0); };

test('both start side by side on one side, each with a sword', () => { const w = start(), [a, b] = w.pilots.map(p => p.soldier); assert.notEqual(a, b); assert.equal(a.army, b.army); assert.ok(a.pos.distanceTo(b.pos) < 4); assert.ok(a.blade && b.blade); });
test('two who stand still are both cuffed, and that is the end of it: nobody is walked to a cell', () => {
  const w = start(), said = until(w, 150, w => w.chase.phase !== 'run'); assert.equal(w.chase.phase, 'lost'); assert.equal(said.filter(e => e.what === 'cuffed').length, 2); assert.ok(!said.some(e => ['caught', 'jail'].includes(e.what)));
});
test('one in cuffs cannot go anywhere, the police leave him for the other, and a friend beside him has him out with a sword and a moment of peace', () => {
  const w = start(), [a, b] = w.pilots.map(p => p.soldier), run = emptyCommand(); run.move = [0, 1]; run.sprint = true;
  until(w, 150, w => { away(w); return w.chase.men[0].cuffed; }); const m = w.chase.men[0]; assert.ok(m.cuffed); assert.equal(w.chase.phase, 'run'); for (let i = 0; i < 30; i++) { away(w); step(w); }
  const x = a.pos.x, z = a.pos.z; for (let i = 0; i < 60; i++) { away(w); setCommand(w, 0, run); step(w); } assert.ok(Math.hypot(a.pos.x - x, a.pos.z - z) < 0.6); assert.ok(w.chase.cops.filter(s => !s.dormant && !s.full).every(s => s.cop.who === 1));
  let n = 0; while (m.cuffed && n++ < 60 * (PAIR.cut + 1)) { b.pos.set(a.pos.x + 1.2, a.pos.y, a.pos.z); b.vel.set(0, 0, 0); b.blade = true; step(w); }
  assert.ok(!m.cuffed, 'he is out'); assert.ok(a.blade && !a.noHands); assert.ok(m.graceT > w.time);
});
test('they are free only when nobody has seen either of them, and nobody is in cuffs', () => {
  const w = start(); w.chase.met = true; Object.assign(w.chase.men[1], { cuffed: true, at: [0, 0] }); const hide = w => { w.chase.next = Infinity; return w.chase.phase !== 'run'; };
  until(w, CHASE.lose + 6, w => { w.pilots[0].soldier.pos.set(...PLAY.stops[4].at); return hide(w); }); assert.equal(w.chase.phase, 'run'); w.chase.men[1].cuffed = false; until(w, 60, hide); assert.equal(w.chase.phase, 'free');
});
test('the same commands give the same chase: two pages that step it side by side stay in step', () => {
  const l = [start(), start()]; for (let i = 0; i < 1800; i++) for (const w of l) { for (const p of [0, 1]) { const c = emptyCommand(), a = i / 90 + p; c.aim = [Math.cos(a), 0, Math.sin(a)]; c.move = [0, 1]; c.sprint = i % 200 < 150; c.slash = i % 40 === 0; c.line = i % 90 < 40 ? p + 1 : 0; setCommand(w, p, JSON.parse(JSON.stringify(c))); } step(w); if (w.events.length > 400) drainEvents(w); }
  assert.equal(stateHash(l[0]), stateHash(l[1]));
});
