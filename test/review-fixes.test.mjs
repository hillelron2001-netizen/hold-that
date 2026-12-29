// Rules a code review found unfair or unsafe: a flag guarded for one side only, two pilots in one suit, commands that overflow, a sweep won by being counted first, ropes left hooked by a thawed suit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, bind, freezePart, isActive, outcome, sanitizeCommand, setPilotConnected, addPilot, setCommand, emptyCommand, STEP, FLAG, V3 } from '../src/sim/index.js';

test('a defender beside his own flag at home does not stop an attacker taking it, for either side alike', () => {
  const taken = [];
  for (const side of [0, 1]) {
    const w = createWorld({ battle: 'ctf', pilots: 0, map: 'steel', seed: 3 }); bind(w); step(w);
    const f = w.flags[side], def = w.armies[side].soldiers.find(isActive), att = w.armies[1 - side].soldiers.find(isActive);
    for (const s of w.soldiers) if (s !== def && s !== att) s.pos.set(40 + s.id * 3, 50, 0);
    def.pos.copy(f.home).add(V3(1, 0, 0)); att.pos.copy(f.home).add(V3(-1, 0, 0));
    for (const s of [def, att]) { s.vel.set(0, 0, 0); s.grab = false; s.contact = null; s.ai.think = 99; }
    step(w); taken.push(f.state === 'carried' && f.carrier === att);
  }
  assert.equal(taken[0], taken[1], `side 0's flag taken: ${taken[0]}, side 1's: ${taken[1]}`);
  assert.ok(taken[0], 'an owner beside a flag at home does not stand in the taker\'s way');
});

test('a pilot who comes back to a suit another pilot now flies is not put in it too', () => {
  const w = createWorld({ battle: 'duel', seats: [0], map: 'steel' }); bind(w);
  setPilotConnected(w, 0, false); const b = addPilot(w, 0); assert.ok(b, 'a second pilot took the free suit');
  setPilotConnected(w, 0, true);
  const flying = w.pilots.filter(p => p.connected).map(p => p.soldier.id);
  assert.equal(new Set(flying).size, flying.length, `two connected pilots in one suit: ${flying}`);
  assert.equal(b.soldier.pilot, b.id, 'the suit stays with the pilot who has it');
});

test('a pilot who comes back to his own suit still free gets it again', () => {
  const w = createWorld({ battle: 0, seats: [0, 0], map: 'steel' }); bind(w); const s = w.pilots[1].soldier;
  setPilotConnected(w, 1, false); setPilotConnected(w, 1, true);
  assert.equal(w.pilots[1].soldier, s); assert.equal(s.pilot, 1); assert.ok(w.pilots[1].connected);
});

test('a command with parts near the largest number keeps a unit aim, push and turn rather than a zero one', () => {
  const M = Number.MAX_VALUE, c = sanitizeCommand({ aim: [M, M, 0], push: { dir: [0, M, M], power: 1 }, q: [M, M, M, M] });
  assert.deepEqual(c.aim, sanitizeCommand({}).aim, 'an aim too long to measure falls back as one too short does');
  assert.ok(Math.abs(Math.hypot(...c.push.dir) - 1) < 1e-9, `push dir ${c.push.dir}`);
  assert.ok(Math.abs(Math.hypot(...c.q) - 1) < 1e-9, `q ${c.q}`);
});

test('a battle in which both sides are swept out in the same tick is a draw', () => {
  const w = createWorld({ battle: 0, pilots: 0, map: 'steel' }); bind(w); step(w);
  for (const s of w.soldiers) freezePart(s, 'torso', null);
  for (let i = 0; i < 40 && !w.result; i++) step(w); // the result is looked at twice a second
  assert.ok(w.result, 'the battle ended'); assert.equal(w.result.winner, -1); assert.equal(w.result.how, 'freeze');
  assert.equal(outcome(w, 0), 'draw'); assert.equal(outcome(w, 1), 'draw');
});

test('a suit that stands again lets go of its ropes, so the body it had one on is no longer hooked by it', () => {
  const w = createWorld({ battle: 'command', seats: [0] }); bind(w); step(w);
  const o = w.pilots[0].soldier, it = w.soldiers.find(s => s.army.side !== 0 && !s.dormant);
  for (const part of ['head', 'torso', 'arms', 'legs']) freezePart(it, part, null); step(w); assert.ok(it.backAt != null, 'the Command Range will stand the target again');
  o.pos.copy(it.pos).add(V3(0, 0, 2)); it.line = { side: -1, at: o.pos.clone(), body: o, r: it.pos.distanceTo(o.pos), u: 0, t: 0, v0: 0 }; o.hookedBy = it; it.wasLine = -1;
  it.backAt = w.time + STEP / 2; step(w);
  assert.equal(it.full, false, 'it stood again'); assert.equal(it.line, null);
  assert.equal(o.hookedBy, null, 'nothing still says it is on a rope');
});
