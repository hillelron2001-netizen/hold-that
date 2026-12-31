import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorld, bind, arcShape } from '../src/sim/index.js';
import { poseLegs } from '../src/client/rig.js';
import { springVec, HANDLAG, blowOf } from '../src/client/motion.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = new THREE.Quaternion();
const flying = vel => ({ id: 0, pos: V(0, 0, 0), vel, fr: {}, up: V(0, 1, 0), charge: 0 });

// a soldier in the air with a frame every 1/fps s, flown the way `vel` says; the legs' state after `secs`
function fly(vel, secs, fps) { const w = createWorld({ battle: 'duel', seats: [0], map: 'sphere' }); w.stars = []; w.cover = []; bind(w); const s = flying(vel); s.contact = null; let r, now = 1000; for (let i = 0; i < secs * fps; i++) { now += 1000 / fps; r = poseLegs(s, Q, now, 1 / fps); } return r; }

test('in the air one foot is ahead with the knee up and the other behind, still and at speed: his legs never hang side by side', () => {
  for (const vel of [V(), V(0, 0, 5), V(5, 0, 0), V(0, 0, -5), V(0, 0, 14)]) { const r = fly(vel, 1.5, 60), [a, b] = r.feet;
    assert.ok(a.z - b.z > 0.25, `flying ${vel.toArray()}: the feet are ${(a.z - b.z).toFixed(2)} m apart, front to back`); assert.ok(b.x - a.x > 0.25, 'and a shoulder\'s width across'); assert.ok(a.y > b.y + 0.05, 'the front one is drawn up'); }
});
test('his feet are in the same place at 30, 60 and 144 pictures a second', () => {
  const at = [30, 60, 144].map(f => fly(V(0, 0, 5), 0.5, f).feet.map(v => v.clone())); for (const f of at) for (let i = 0; i < 2; i++) assert.ok(f[i].distanceTo(at[2][i]) < 0.02, `foot ${i} is ${f[i].distanceTo(at[2][i]).toFixed(3)} m off`);
});
test('an empty hand is back where it belongs a quarter of a second after a shove, and swings past it by next to nothing', () => {
  const p = V(0.3, 0, 0), v = V(), to = V(); let past = 0; for (let i = 0; i < 15; i++) { springVec(p, v, to, HANDLAG.omega, 1 / 60, HANDLAG.zeta); past = Math.max(past, -p.x); } assert.ok(Math.abs(p.x) < 0.012, `still ${p.x.toFixed(3)} m off`); assert.ok(past < 0.012, `it went ${past.toFixed(3)} m past`);
});
test('a stopped blade is thrown back as hard as the blow was: hurried cuts least, a plain one more, one timed or out of a flight most', () => {
  const cut = (kind, n, closing = 0) => { const a = { ...arcShape(kind, true), t0: 100, kind }; return blowOf(a, 100 + n * a.ticks, closing); };
  const hurried = cut(8, 0.5), plain = cut(0, 0.5), timed = cut(7, 0.5), flown = cut(0, 0.5, 12), begun = cut(0, 0.1);
  assert.ok(hurried < plain * 0.75 && plain < timed && plain < flown && begun < plain * 0.75, JSON.stringify({ hurried, plain, timed, flown, begun })); assert.ok(plain > 0.8 && plain < 1.15, `a plain cut is about one: ${plain}`);
});
