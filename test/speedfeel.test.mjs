// The feel of speed in a room with gravity (src/client/speedfeel.js), as numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speedFeel, FEEL } from '../src/client/speedfeel.js';

test('speed feels like nothing at a jog, grows to its top at the fastest pull, and the motion setting turns off the lines and the view change', () => {
  assert.deepEqual(speedFeel(5), { k: 0, fov: 0, lines: 0, wind: 0 });
  const top = speedFeel(FEEL.to + 10); assert.equal(top.fov, FEEL.fov); assert.equal(top.lines, 1); assert.equal(top.wind, 1);
  const mid = speedFeel(26); assert.ok(mid.fov > 0 && mid.fov < FEEL.fov);
  const off = speedFeel(40, false); assert.equal(off.fov, 0); assert.equal(off.lines, 0); assert.equal(off.wind, 1);
});
