// The sandbox's ops that change a room's boxes (sim/sandbox.js, op box): off unless somebody sends one, recorded and replayed as every op, refused online.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, setCommand, emptyCommand, sanitizeSbx, drainEvents, step, stateHash, playScene, sandboxReset, SCENE, SBX } from '../src/sim/index.js';
import { gridOf, gridOfList, near } from '../src/sim/grid.js';

const ops = (w, list) => { drainEvents(w); setCommand(w, 0, { ...emptyCommand(), sbx: list }); step(w); return drainEvents(w).filter(e => e.type === 'sbx'); };
const idle = (w, s) => { for (let i = 0; i < s * 60; i++) { setCommand(w, 0, emptyCommand()); step(w); } };
let made = []; afterEach(() => { for (const w of made) sandboxReset(w); made = []; });
const keep = w => { made.push(w); return w; };
// the City with a sandbox: its boxes as its plan lays them
const city = (more = {}) => keep(createWorld({ battle: 'duel', map: 'city', seats: [0], sandbox: true, ...more }));
// the tower nearest to (x, z)
const towerNear = (w, x, z) => w.stars.filter(b => b.part === 'tower').sort((a, b) => Math.hypot(a.c.x - x, a.c.z - z) - Math.hypot(b.c.x - x, b.c.z - z))[0];
// every box the grid gives for a rectangle that really meets it, against the full loop over the list
function sameAsLoop(w, rects) {
  const g = gridOf(w), out = []; for (const [ax, az, bx, bz] of rects) {
    const meets = b => b.max.x >= ax && b.min.x <= bx && b.max.z >= az && b.min.z <= bz;
    const got = Array.from(near(g, ax, az, bx, bz, out)).filter(k => meets(w.stars[k])), all = w.stars.filter(meets).map(b => b.i);
    assert.deepEqual(got, all, `rect ${[ax, az, bx, bz]}`);
  }
}

test('box is sanitized to a clean op, the same again when sanitized twice, and nothing malformed is let through', () => {
  const clean = l => sanitizeSbx(l), B = SBX.box;
  assert.deepEqual(clean({ op: 'box', at: [1, 2, 3], r: 1e9 }), [{ op: 'box', at: [1, 2, 3], r: B.r }]);
  assert.deepEqual(clean({ op: 'box', add: [0, 1e9, 0, 0, 2, 1e9], part: 'house' }), [{ op: 'box', add: [0, SBX.far, 0, B.size[0], 2, B.size[1]], part: 'rock' }]);
  assert.deepEqual(clean({ op: 'box', add: [0, 0, 0, 2, 2, 2], part: 'log', at: [1, 1, 1], r: 3 }), [{ op: 'box', add: [0, 0, 0, 2, 2, 2], part: 'log' }], 'one or the other: a box put in');
  for (const o of [{ op: 'box' }, { op: 'box', at: [1, 2], r: 1 }, { op: 'box', at: [1, 2, 3] }, { op: 'box', add: [1, 2, 3, 4, 5] }, { op: 'box', add: [1, 2, 3, 4, 5, NaN] }]) assert.equal(clean(o), null, JSON.stringify(o));
  for (const o of [{ op: 'box', at: [1, 2, 3], r: 4 }, { op: 'box', add: [1, 2, 3, 4, 5, 6], part: 'wall' }]) { const a = clean(o); assert.deepEqual(clean(a), a); }
});

// stateHash every 120 ticks and at the end, 960 ticks past each scene's own start, as the game stepped them before this op existed (the City's taken on 37c1bb56, when the forests whose hashes stood here were taken out)
const BEFORE = {
  city: ['24f29325 921b4355 20f71a85 8e2616b5 041ff465 85d2e795 3cd856c5 aa0106f5', '5346db3d'],
  'steel-watch': ['b7539f87 90401c38 1bb08f6d 00c49377 c447f83f fa33cf7e c37fe5e9 94443361', 'a7323ccf'],
};
const run = (id, log = []) => { const of = SCENE[id], s = { ...of, world: { ...of.world, shotgun: false, ranges: false, pace: false, sights: false, clips: false } } /* (the weapons came after these hashes) */, h = []; const w = keep(playScene(s, log, { tick: s.tick + 960, each: x => { if (x.tick % 120 === 0) h.push(stateHash(x)); } })); return { w, h: h.join(' '), end: stateHash(w) }; };

test('with no box sent, the City and a public room step 960 ticks exactly as before it', () => {
  for (const id of Object.keys(BEFORE)) { const { w, h, end } = run(id); assert.equal(h, BEFORE[id][0], id); assert.equal(end, BEFORE[id][1], id); assert.equal(w.edits, undefined); }
});

test('the same op sent where it finds nothing to change is refused and changes nothing: every hash as before', () => {
  for (const id of Object.keys(BEFORE)) { const s = SCENE[id], { w, h, end } = run(id, [{ t: s.tick + 5, p: 0, sbx: [{ op: 'box', at: [0, 900, 0], r: 2 }] }]); assert.equal(h, BEFORE[id][0], id); assert.equal(end, BEFORE[id][1], id); assert.equal(w.edits, undefined); }
});

test('box: every box the ball meets is taken out and no other; the grid answers as the full loop does, and nothing is built again', () => {
  const w = city(), t = towerNear(w, 0, 0), g0 = gridOf(w), n = w.stars.length, at = [t.max.x, t.c.y, t.c.z], r = 3;
  const gap = b => Math.hypot(...['x', 'y', 'z'].map((k, i) => at[i] - Math.max(b.min[k], Math.min(b.max[k], at[i])))), met = w.stars.filter(b => gap(b) < r), rest = w.stars.length - met.length;
  const [e] = ops(w, [{ op: 'box', at, r }]); assert.ok(e.ok, e.why); assert.equal(e.n, met.length);
  for (const b of met) assert.equal(b.part, 'gone'); assert.equal(t.part, 'gone'); assert.ok(t.max.y < -900, 'sunk far under the room'); assert.equal(w.stars.filter(b => b.part !== 'gone').length, rest);
  assert.equal(w.stars.length, n); assert.equal(gridOf(w), g0, 'the same grid'); assert.ok(!w.cover.includes(t), 'no longer cover'); assert.equal(w.edits.length, 1); assert.equal(w.edits[0].kind, 'box');
  sameAsLoop(w, [[at[0] - 20, at[2] - 20, at[0] + 20, at[2] + 20], [at[0] - 3, at[2] - 3, at[0] + 3, at[2] + 3]]);
  assert.equal(ops(w, [{ op: 'box', at, r: 0.5 }])[0].ok, false, 'nothing left there');
});

test('box add: a box put in is filed in the grid as one built again would be, it holds a body up, and the world\'s hash says so', () => {
  const w = city(), s = w.soldiers[0], x = s.pos.x, z = s.pos.z - 8, gy = w.groundAt(x, z), g0 = gridOf(w), h0 = stateHash(w);
  const [e] = ops(w, [{ op: 'box', add: [x, gy + 3, z, 6, 6, 6], part: 'rock' }]); assert.ok(e.ok); const st = w.stars[e.add];
  assert.equal(st.i, w.stars.length - 1); assert.equal(st.part, 'rock'); assert.equal(gridOf(w), g0, 'filed in place, not built again'); assert.equal(g0.n, w.stars.length);
  // the incremental grid answers exactly as a grid built fresh over the same boxes
  const fresh = gridOfList(w.stars.slice()), out1 = [], out2 = [];
  for (let k = 0; k < 60; k++) { const ax = x - 40 + k * 1.37, az = z - 9; assert.deepEqual(Array.from(near(g0, ax, az, ax + 12, az + 18, out1)), Array.from(near(fresh, ax, az, ax + 12, az + 18, out2)), `at ${ax}`); }
  sameAsLoop(w, [[x - 5, z - 5, x + 5, z + 5], [x + 2.9, z - 1, x + 3.1, z + 1]]);
  ops(w, [{ op: 'set', id: s.id, at: [x, gy + 12, z] }]); idle(w, 3); assert.ok(Math.abs(s.pos.y - (gy + 6) - 0.75) < 0.6, `stands on it at ${s.pos.y - gy - 6} m over its top`);
  assert.notEqual(stateHash(w), h0);
});

test('a box op is recorded with the scene and replays to the same world, and only a world of your own takes it', () => {
  const s = SCENE.city, a = keep(playScene(s, [], { tick: s.tick + 1 })), me = a.soldiers[0], t = towerNear(a, me.pos.x, me.pos.z), gy = a.groundAt(me.pos.x, me.pos.z);
  const sbx = [{ op: 'box', add: [me.pos.x, gy + 2, me.pos.z - 9, 4, 4, 4] }, { op: 'box', at: [t.c.x, t.min.y + 1, t.c.z], r: 4 }];
  const log = [{ t: s.tick + 2, p: 0, sbx }], one = run('city', log), two = run('city', log);
  assert.equal(one.h, two.h); assert.equal(one.end, two.end); assert.equal(one.w.edits.length, 2); assert.notEqual(one.end, BEFORE.city[1]);
  const online = keep(createWorld({ battle: 'duel', map: 'city', seats: [0] })); drainEvents(online); setCommand(online, 0, { ...emptyCommand(), sbx }); step(online);
  const evs = drainEvents(online); assert.ok(evs.some(e => e.type === 'deny')); assert.ok(!evs.some(e => e.type === 'sbx')); assert.equal(online.edits, undefined);
});
