import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, drainEvents, stateHash, H, HX, HY, SPHERE_R, ROBOT, ROBOT_MOOD, ROBOT_LINES } from '../src/sim/index.js';
import { WORDS } from '../src/client/words.js';

function runWorld(opts, ticks, cmdAt = null) {
  const w = createWorld(opts), all = [];
  for (let i = 0; i < ticks; i++) {
    const c = cmdAt ? cmdAt(w, i) : emptyCommand();
    if (c) setCommand(w, 0, c);
    step(w);
    all.push(...drainEvents(w));
  }
  return { w, all, hash: stateHash(w) };
}

const BASELINE_HASH = 'c103c9ea'; // upstream/features hash for duel, sphere, seats: [0], seed: 19 after 180 ticks

test('a world without robot: true creates no robot and keeps the exact same stateHash as features', () => {
  const a = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 19 }, 180);
  const b = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 19, robot: false }, 180);
  assert.equal(a.w.robot, undefined);
  assert.equal(b.w.robot, undefined);
  assert.equal(a.hash, BASELINE_HASH);
  assert.equal(b.hash, BASELINE_HASH);
});

test('the robot is deterministic: same seed and commands give the exact same stateHash twice', () => {
  const cmd = (w, i) => {
    const c = emptyCommand();
    c.aim = [0, 0, -1];
    if (i === 40) c.fire = true;
    return c;
  };
  const a = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 42, robot: true }, 360, cmd);
  const b = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 42, robot: true }, 360, cmd);
  assert.ok(a.w.robot);
  assert.equal(a.hash, b.hash);
  assert.deepEqual(a.w.robot.pos.toArray(), b.w.robot.pos.toArray());
  const plain = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 42 }, 360, cmd);
  assert.notEqual(a.hash, plain.hash, 'robot state is folded into stateHash');
});

test('the robot stays inside round and box rooms even when swatted repeatedly', () => {
  for (const map of ['sphere', 'steel', 'dojo']) {
    const w = createWorld({ battle: 'duel', map, seats: [0], seed: 7, robot: true });
    for (let i = 0; i < 600; i++) {
      const s = w.pilots[0].soldier, rb = w.robot;
      const c = emptyCommand();
      if (i % 90 === 30) {
        const d = rb.pos.clone().sub(s.pos).normalize();
        c.aim = d.toArray(); c.fire = true;
      }
      setCommand(w, 0, c);
      step(w);
      drainEvents(w);
      if (w.round) {
        assert.ok(rb.pos.length() <= SPHERE_R, `${map} tick ${i}: outside sphere radius`);
        assert.ok(Math.abs(rb.pos.z) <= H, `${map} tick ${i}: outside hub z`);
      } else {
        assert.ok(Math.abs(rb.pos.x) <= HX && Math.abs(rb.pos.y) <= HY && Math.abs(rb.pos.z) <= H, `${map} tick ${i}: outside box`);
      }
    }
  }
});

test('the robot photobombs in front of the player view, comments on misses and idle, and tumbles when shot or slashed', () => {
  const { w, all } = runWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 11, robot: true }, 760, (w, i) => {
    const c = emptyCommand();
    c.aim = [0, 1, 0]; // look straight up at empty wall so shots miss cleanly
    if (i === 700) c.fire = true;
    return c;
  });
  assert.ok(all.some(e => e.type === 'robot' && e.line === 'greet'), 'greets the player');
  assert.ok(w.robot.blocks >= 1, 'photobombs the view at least once');
  assert.ok(all.some(e => e.type === 'robot' && e.line === 'block'), 'comments when blocking view');
  assert.ok(all.some(e => e.type === 'robot' && e.line === 'miss'), 'comments when player misses a shot');
  assert.ok(all.some(e => e.type === 'robot' && e.line === 'idle'), 'comments when player sits idle');

  // shooting straight at the robot knocks it into stunned mood and increments hits
  const w2 = createWorld({ battle: 'duel', map: 'sphere', seats: [0], seed: 11, robot: true });
  for (let i = 0; i < 60; i++) { setCommand(w2, 0, emptyCommand()); step(w2); drainEvents(w2); }
  const s = w2.pilots[0].soldier, rb = w2.robot;
  const eye = s.pos.clone().addScaledVector(s.up, 0.62);
  const toBot = rb.pos.clone().sub(eye).normalize();
  const c = emptyCommand(); c.aim = toBot.toArray(); c.fire = true;
  setCommand(w2, 0, c);
  step(w2);
  const evs = drainEvents(w2);
  assert.equal(rb.mood, ROBOT_MOOD.stunned, 'shot puts robot in stunned mood');
  assert.equal(rb.hits, 1);
  assert.ok(evs.some(e => e.type === 'robot' && e.what === 'hit'));
  assert.ok(evs.some(e => e.type === 'shot' && e.robot === true));

  // recovers after stunFor seconds
  for (let i = 0; i < Math.ceil((ROBOT.stunFor + 0.5) * 60); i++) { setCommand(w2, 0, emptyCommand()); step(w2); drainEvents(w2); }
  assert.notEqual(rb.mood, ROBOT_MOOD.stunned, 'robot recovers after being swatted');
});

test('every robot commentary key has matching lines in words.js', () => {
  assert.ok(WORDS.robot && typeof WORDS.robot.name === 'string');
  for (const [k, n] of Object.entries(ROBOT_LINES)) {
    assert.ok(Array.isArray(WORDS.robot[k]) && WORDS.robot[k].length === n, `WORDS.robot.${k} matches ROBOT_LINES`);
  }
});
