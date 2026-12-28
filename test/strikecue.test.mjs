// The strike cue (src/client/strikecue.js): the crosshair lights when a swing started now could decide, as the rules read it (the whip's band, ARC.strong).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, drainEvents, GRAV, EYE, ARC, STEP, BLADE, arcAngle, lookTicks } from '../src/sim/index.js';
import { stillBots, pillarRoom } from './helpers.mjs';
import { strikeCue } from '../src/client/strikecue.js';

// the pilot hangs at height looking down -Z; the foe hangs `d` metres ahead. Both still unless given a velocity
function stage(vel = [0, 0, 0], d = 1.8) {
  const w = stillBots(pillarRoom()), s = w.pilots[0].soldier, e = w.soldiers.find(m => m.army.side !== s.army.side);
  for (const m of [s, e]) { m.vel.set(0, 0, 0); m.blade = true; m.hand = 'blade'; m.dormant = false; m.contact = null; } // (hanging: nothing underfoot, or the spawn's footing would read as both on their feet)
  s.pos.set(0, 40, 0); s.aim.set(0, 0, -1); e.pos.set(0, 40, -d); s.vel.set(...vel);
  return { w, s, e };
}

test('the cue stays dark standing still in reach of a foe, and lights flying in on one at the whip\'s band (ARC.strong)', () => {
  const still = stage(); let c = strikeCue(still.w, still.s); assert.equal(c.kind, 'foe'); assert.equal(c.on, false, 'standing: no flight behind it');
  const fast = stage([0, 0, -(ARC.strong + 1)], 3); /* 3 m ahead: it closes through the wind-up and is in reach when the blade is out */ c = strikeCue(fast.w, fast.s); assert.equal(c.on, true, JSON.stringify({ close: c.close, bite: c.bite }));
  assert.ok(Math.abs(c.bite - (ARC.strong + 1)) < 1e-9, 'the two suits\' speed against each other'); assert.equal(c.need, ARC.strong);
  const slow = stage([0, 0, -(ARC.strong - 1)], 3); assert.equal(strikeCue(slow.w, slow.s).on, false, 'just under the whip\'s band');
});

test('the cue sees nothing behind the look, out of reach, or in a room with no gravity', () => {
  const far = stage([0, 0, -20], 30); assert.equal(strikeCue(far.w, far.s).kind, null);
  const behind = stage([0, 0, -20]); behind.e.pos.set(0, 40, 2.5); assert.equal(strikeCue(behind.w, behind.s).kind, null);
  const zero = stage([0, 0, -20]); zero.w.gravity = 0; assert.equal(strikeCue(zero.w, zero.s).on, false);
});

// against the rules themselves: the pilot hangs at 40 m looking down -Z, flying at `vel`; the foe hangs still at [x, z] at the grip's height (as test/strike.test.mjs stages it).
// The cue is read, then one swing is pressed through a command and the world stepped: what it did is the rules' answer
function pressed(vel, [x, z], prep = () => {}) {
  const w = stillBots(pillarRoom()), s = w.pilots[0].soldier, e = w.soldiers.find(m => m.army.side !== s.army.side);
  for (const m of [s, e]) { m.vel.set(0, 0, 0); m.spin.set(0, 0, 0); m.grab = false; m.contact = null; m.dormant = false; m.blade = true; m.hand = 'blade'; m.guard = false; }
  e.ai.think = 1e9; s.pos.set(0, 40, 0); s.aim.set(0, 0, -1); e.pos.set(x, 40 + EYE - ARC.drop, z); s.vel.set(...vel); prep(s);
  const lit = strikeCue(w, s).on, ev = [];
  for (let i = 0; i < ARC.wind + ARC.ticks + 6; i++) { const c = emptyCommand(); c.aim = [0, 0, -1]; c.q = [0, 0, 0, 1]; c.slash = i === 0; setCommand(w, 0, c); step(w); ev.push(...drainEvents(w)); }
  return { lit, decided: ev.some(x => x.type === 'cut' && x.id === e.id && x.whip) };
}

test('the rules agree with the cue: lit flying past a foe, the swing pressed then decides; dark standing, or in the wait after a swing, it does not', () => {
  const fly = pressed([-20, 0, 0], [-3, -1.2]); /* 3 m off to the side: by the time the wind-up is over and the blade is out, it is in front */ assert.deepEqual(fly, { lit: true, decided: true });
  const still = pressed([0, 0, 0], [0, -1.8]); assert.deepEqual(still, { lit: false, decided: false });
  const wait = pressed([-20, 0, 0], [-3, -2], s => { s.slashCd = 1; }); assert.deepEqual(wait, { lit: false, decided: false }, 'a press in the wait starts nothing');
});
