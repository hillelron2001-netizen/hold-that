// A rope on the police's flying car (src/sim/tow.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, drainEvents, seatOf, pickAnchor, bind, OPEN, TOW } from '../src/sim/index.js';

// high over the open city: the car flown by a at the speed we say, b in the air beside it
const start = (seed = 11) => { const w = playScene(SCENE.ride, [], { seed, tick: 90 }), [a, b] = w.pilots.map(p => p.soldier), C = w.car; C.by = a.id; a.drives = true; C.pos.set(0, 40, 300); C.yaw = Math.PI; C.vel.set(0, 0, 0); drainEvents(w); return { w, a, b, C }; };
const put = (o, x, y, z, v = [0, 0, 0]) => { const { b, C } = o; b.pos.set(C.pos.x + x, C.pos.y + y, C.pos.z + z); b.vel.set(...v); b.contact = b.crawl = b.absorb = b.run = null; b.grab = false; };
const look = o => { const v = new Vector3().subVectors(o.C.pos, o.b.pos); v.y -= 0.6; return v.normalize().toArray(); };
// secs with the car held at `speed` along -z (or its own way), b's command on top; each: stop when true
const go = (o, secs, speed, cmd = {}, each) => { const got = []; for (let i = 0; i < Math.round(secs * 60); i++) { const { w, C } = o; if (speed != null) C.vel.set(0, 0, -speed); setCommand(w, 0, { aim: [0, 0, -1], move: [0, 0] }); setCommand(w, 1, { move: [0, 0], aim: look(o), ...(typeof cmd === 'function' ? cmd(i) : cmd) }); step(w); got.push(...drainEvents(w)); if (each && each(i)) return got; } return each ? null : got; };
const far = o => o.b.pos.distanceTo(o.C.pos);

test('a rope thrown at the car is on the car, parked or moving, and its end goes where the car goes', () => {
  for (const v of [0, 27]) { const o = start(); put(o, 6, -6, 8, [0, 0, -v]); go(o, 0.1, v, { line: 1 }); const l = o.b.line; assert.ok(l && l.car, v + ': on the car'); go(o, 1, v, { line: 1 }); assert.equal(o.b.line, l); assert.ok(l.at.distanceTo(o.C.pos) < 3.6, `${l.at.distanceTo(o.C.pos)}`); }
});
test('it takes what the look means: the car a little beside the crosshair, the wall when the car is behind it, nothing when it is too near', () => {
  const o = start(), { w, b, C } = o; put(o, 0, -2, 25); bind(w); const at = (x, y) => { b.aim.subVectors(C.pos, b.pos).normalize(); b.aim.x += x; b.aim.y += y; b.aim.normalize(); const a = pickAnchor(b, w); return !!(a && a.car); };
  assert.ok(at(0, 0)); assert.ok(at(0.09, 0)); assert.ok(!at(0.4, 0)); put(o, 0, 1, 2.5); assert.ok(!at(0, 0), 'too near'); put(o, 0, 0, 160); assert.ok(!at(0, 0), 'too far');
  const s = w.stars.find(q => !q.s && q.max.y - q.min.y > 20 && q.max.x - q.min.x < 40); C.pos.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, s.min.z - 5); b.pos.set(C.pos.x, C.pos.y, s.max.z + 5); if (b.pos.distanceTo(C.pos) < 45) assert.ok(!at(0, 0), 'a wall between');
});
test('hanging from a car that flies on he is carried along, stays under his rope, and no jolt is past what a rope may do', () => {
  const o = start(), { b } = o; put(o, 0, -12, 6); go(o, 0.1, 0, { line: 1 }); assert.ok(b.line && b.line.car); let most = 0, len = 0; const was = new Vector3();
  let v = 0; for (let i = 0; i < 60 * 6; i++) { v = Math.min(27, v + 0.4); was.copy(b.vel); go(o, 1 / 60, v, { line: 1 }); assert.ok(b.line, 'lost it at ' + i); most = Math.max(most, was.distanceTo(b.vel)); len = Math.max(len, far(o)); } assert.ok(b.vel.z < -20, 'with it: ' + b.vel.toArray().map(Math.round)); assert.ok(most < 5, 'a jolt of ' + most); assert.ok(len < 24, 'as far as ' + len);
});
test('hung still under a car that stands he stays still, and swinging he does not gain', () => {
  for (const flown of [0, 27]) { const o = start(); put(o, 0, -14, 0, [6, 0, -flown]); go(o, 0.1, flown, { line: 1 }); let top = 0; go(o, 8, flown, { line: 1 }, () => { top = Math.max(top, Math.hypot(o.b.vel.x, o.b.vel.y, o.b.vel.z + flown)); return false; }); assert.ok(o.b.line); assert.ok(top < 11, flown + ': ' + top); }
});
test('wound in he comes up its side on to the roof and has hold of it, the car standing or flying, from below, beside or behind', () => {
  for (const v of [0, 15, 27]) for (const [x, y, z] of [[0, -14, 2], [10, -3, 0], [1, -4, 14], [6, 8, 6]]) { const o = start(); put(o, x, y, z, [0, 0, -v]); go(o, 0.1, v, { line: 1 }); assert.ok(o.b.line && o.b.line.car, [v, x, y, z].join()); const got = go(o, 6, v, { line: 1, move: [0, 1] }, () => seatOf(o.C, o.b) === 'top'); assert.ok(got, 'on the roof: ' + [v, x, y, z, far(o).toFixed(1)].join()); assert.equal(o.b.line, null); assert.ok(!got.some(e => e.type === 'car' && e.what === 'hit'), 'and not run over'); }
});
test('it pulls him off his feet, and a car that stands does not', () => {
  const o = start(), { w, b, C } = o; C.by = null; o.a.drives = false; b.pos.set(OPEN.start.at[0], OPEN.start.at[1], OPEN.start.at[2]); b.vel.set(0, 0, 0); C.pos.set(b.pos.x, b.pos.y + 9, b.pos.z - 9); C.yaw = Math.PI; C.by = o.a.id; o.a.drives = true; const at = b.pos.clone(); go(o, 0.2, 0, { line: 1 }); assert.ok(b.line && b.line.car); go(o, 1.5, 0, { line: 1 }); assert.ok(b.pos.distanceTo(at) < 1.5, 'stood: ' + b.pos.distanceTo(at)); for (let i = 0; i < 90; i++) { C.vel.set(0, 6, -14); go(o, 1 / 60, null, { line: 1 }); } assert.ok(b.pos.distanceTo(at) > 9 && b.line, 'taken: ' + b.pos.distanceTo(at)); assert.ok(w.time > 0);
});
test('with the roof taken he hangs there and nobody is thrown off; and let go he flies on with the speed he has', () => {
  const o = start(), { b, C } = o; C.top = o.a.id; C.by = null; put(o, 3, -8, 3); go(o, 0.1, 0, { line: 1 }); go(o, 3, 0, { line: 1, move: [0, 1] }); assert.equal(C.top, o.a.id); assert.ok(b.line && !b.drives); const q = start(); put(q, 0, -10, 5, [0, 0, -27]); go(q, 2, 27, { line: 1 }); go(q, 0.1, 27); assert.equal(q.b.line, null); assert.ok(q.b.vel.z < -15, `${q.b.vel.z}`);
});
test('the same rope twice is the same world twice', () => {
  const [p, q] = [0, 1].map(() => { const o = start(4); put(o, 4, -9, 6); go(o, 2, 20, { line: 1 }); go(o, 1, 20, { line: 1, move: [0, 1] }); return stateHash(o.w); }); assert.equal(p, q); assert.ok(TOW.min > 0);
});
test('up on the roof he stays, with the rope key still held and when it is let go', () => {
  for (const v of [0, 20]) { const o = start(); put(o, 0, -12, 4, [0, 0, -v]); go(o, 0.1, v, { line: 1 }); assert.ok(go(o, 6, v, { line: 1, move: [0, 1] }, () => seatOf(o.C, o.b) === 'top')); const got = [...go(o, 1, v, { line: 1, move: [0, 1] }), ...go(o, 1, v, { move: [0, 1] }), ...go(o, 1, v)]; assert.equal(seatOf(o.C, o.b), 'top', v + ' ' + JSON.stringify(got.filter(e => e.type === 'car'))); }
});
test('a bot at the wheel flies off with one who hangs from the car on a rope, and he is still on it, or up on the roof, after a while', () => {
  const { w, C, ...r } = start(), o = { w, C, ...r }, { a } = r; C.by = null; a.drives = false; a.pos.set(0, -69, 380); setCommand(w, 0, { aim: [0, 0, -1], sbx: [{ op: 'wheel' }] }); step(w); assert.notEqual(C.by, null); C.pos.set(0, 40, 300); put(o, 0, -12, 4); go(o, 0.1, null, { line: 1 }); assert.ok(o.b.line && o.b.line.car);
  const at = C.pos.clone(); go(o, 6, null, { line: 1 }); assert.ok(C.pos.distanceTo(at) > 40, 'it flew ' + C.pos.distanceTo(at)); assert.ok(o.b.line && o.b.line.car, 'he is on it'); assert.ok(go(o, 6, null, { line: 1, move: [0, 1] }, () => seatOf(C, o.b) === 'top'), 'and up');
});
// a building with the air free round its corner at +x +z, for 20 m down from its roof
const tower = w => w.stars.find(q => { if (q.s || q.max.y - q.min.y < 20 || q.max.x - q.min.x < 10 || q.max.z - q.min.z < 10) return false; const X = q.max.x, Z = q.max.z, Y = q.max.y; return !w.stars.some(p => p !== q && !p.s && p.max.y > Y - 20 && p.min.y < Y + 4 && p.min.x < X + 9 && p.max.x > X - 45 && p.min.z < Z + 8 && p.max.z > Z - 14); });
test('the rope bends round the corner of a building as any rope does, never through it, and straightens when the car comes back', () => {
  const o = start(), { w, b, C } = o, s = tower(w); assert.ok(s, 'a building that stands clear');
  const pts = l => [l.at, ...(l.wraps || []).map(q => q.at), b.pos], cuts = (p, q) => { for (let k = 1; k < 60; k++) { const v = new Vector3().lerpVectors(p, q, k / 60); if (v.x > s.min.x + 0.3 && v.x < s.max.x - 0.3 && v.z > s.min.z + 0.3 && v.z < s.max.z - 0.3 && v.y < s.max.y - 0.3 && v.y > s.min.y) return true; } return false; };
   C.pos.set(s.max.x + 3, s.max.y + 3, s.max.z - 5); C.yaw = Math.PI / 2; b.pos.set(s.max.x + 3, s.max.y - 9, s.max.z - 5); b.vel.set(0, 0, 0); b.contact = b.crawl = null; go(o, 0.1, 0, { line: 1 }); assert.ok(b.line && b.line.car, 'on the car');
  let bent = 0; const fly = (vx, secs) => { for (let i = 0; i < secs * 60 && b.line; i++) { C.vel.set(vx, 0, 0); go(o, 1 / 60, null, { line: 1 }); const p = pts(b.line); for (let k = 1; k < p.length; k++) assert.ok(!cuts(p[k - 1], p[k]), `through the building at ${i}: ${b.line.wraps && b.line.wraps.length} bends`); if (b.line.wraps && b.line.wraps.length) bent++; } };
  fly(-6, 1.6); assert.ok(bent > 20, 'bent for ' + bent); assert.ok(b.line, 'still on it'); fly(6, 1.6); assert.ok(b.line, 'and still'); assert.ok(!(b.line.wraps && b.line.wraps.length), 'straight again');
});
test('a car that flies on behind a building draws him to the corner, and round it or off: he is never pulled through the wall, nor left on a rope with no end', () => {
  const o = start(), { w, b, C } = o, s = tower(w);
  for (const v of [8, 16, 27]) {  go(o, 1, 0); C.pos.set(s.max.x + 3, s.max.y + 3, s.max.z - 5); C.yaw = Math.PI / 2; b.pos.set(s.max.x + 3, s.max.y - 9, s.max.z - 5); b.vel.set(0, 0, 0); b.contact = b.crawl = null; go(o, 0.1, 0, { line: 1 }); assert.ok(b.line && b.line.car); let most = 0, bent = 0; const was = new Vector3();
    for (let i = 0; i < 240 && b.line; i++) { was.copy(b.vel); C.vel.set(-v, 0, 0); go(o, 1 / 60, null, { line: 1 }); most = Math.max(most, was.distanceTo(b.vel)); assert.ok(!(b.pos.x < s.max.x && b.pos.x > s.min.x && b.pos.z < s.max.z && b.pos.z > s.min.z && b.pos.y < s.max.y), 'in the wall'); if (b.line) { const p = [b.line.at, ...(b.line.wraps || []).map(q => q.at), b.pos]; let l = 0; for (let k = 1; k < p.length; k++) l += p[k].distanceTo(p[k - 1]); assert.ok(l < 32, `a rope of ${l} m at ${v}, tick ${i}`); if (p.length > 2) bent++; } }
    assert.ok(bent > 3, v + ': bent for ' + bent); assert.ok(most < v + 12, `a jolt of ${most} at ${v}`); }
});
