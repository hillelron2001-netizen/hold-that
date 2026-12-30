// The people in the streets of the Open City (src/sim/people.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, stateHash, OPEN, PEOPLE, MOOD, PLAY, wetAt, drainEvents } from '../src/sim/index.js';
import { peopleStep } from '../src/sim/people.js';
import { bind } from '../src/sim/ctx.js';

const AT = PLAY.stops[0].at, begin = (seed = 11, secs = 3) => { const w = playScene(SCENE.opencity, [], { seed, tick: 120 }), me = w.pilots[0].soldier; me.pos.set(...AT); me.vel.set(0, 0, 0); me.contact = null; go(w, secs); return { w, me, l: w.people.list }; };
const go = (w, secs, cmd = {}, each) => { for (let i = 0; i < secs * 60; i++) { setCommand(w, 0, { move: [0, 0], ...(typeof cmd === 'function' ? cmd() : cmd) }); step(w); if (each && each()) return true; } return false; };
// one of them, alone, where we want him, standing
const one = (w, x, z) => { const p = w.people.list[0]; w.people.list.length = 1; w.people.most = 0; Object.assign(p, { x, y: OPEN.floor, z, mood: MOOD.stand, t: 60, v: null, who: null }); return p; };

test('the streets round him fill, they walk about, and nobody walks in the river, in a wall or on a roof', () => {
  const { w, l } = begin(); assert.equal(l.length, PEOPLE.most); const at = l.map(p => [p.id, p.x, p.z]); go(w, 6); const moved = at.filter(([id, x, z]) => { const p = l.find(q => q.id === id); return p && Math.hypot(p.x - x, p.z - z) > 3; }); assert.ok(moved.length > PEOPLE.most * 0.5, moved.length + ' walked');
  for (const p of l) { assert.equal(wetAt(p.x, p.z), null); assert.equal(p.y, OPEN.floor); assert.ok(!w.stars.some(b => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && b.max.y > OPEN.floor + 0.4 && b.min.y < OPEN.floor + 1.5), `${p.x}, ${p.z} is in a wall`); }
});

test('far behind him nobody is left, and round him there are people again', () => {
  const { w, me, l } = begin(); const ids = new Set(l.map(p => p.id)); me.pos.set(OPEN.start.at[0], OPEN.start.at[1], OPEN.start.at[2]); me.vel.set(0, 0, 0); go(w, 8); assert.ok(l.length > PEOPLE.most / 2); for (const p of l) assert.ok(Math.hypot(p.x - me.pos.x, p.z - me.pos.z) < PEOPLE.gone + 1); assert.ok(l.some(p => !ids.has(p.id)));
});

const drive = (w, me, speed) => { const C = w.car, p = one(w, AT[0], AT[2] + 9); p.wake = 99; C.by = me.id; me.drives = true; C.pos.set(AT[0], OPEN.floor + 1.2, AT[2]); C.yaw = 0; C.vel.set(0, 0, speed); return p; };

// the car driven on at one speed until he is no longer standing, or the time is up: his mood
const met = (speed, x = 0) => { const { w, me } = begin(), p = drive(w, me, speed); p.x += x; drainEvents(w); const seen = []; go(w, Math.min(3, 14 / speed), () => { w.car.vel.set(0, 0, speed); w.car.pos.x = AT[0]; return { aim: [0, 0, 1] }; }, () => { seen.push(...drainEvents(w).filter(e => e.type === 'person').map(e => e.what)); return p.mood === MOOD.down || p.mood === MOOD.dead; }); return { w, me, p, seen }; };
test('a slow touch of the car, or a brush of its side at speed, only makes him stumble, and he walks on', () => {
  for (const [v, x] of [[3, 0], [7, 0], [27, 1.4]]) { const { w, p, seen } = met(v, x); assert.ok(seen.includes('stumble') && !seen.includes('down') && !seen.includes('dead'), [v, x, seen].join()); w.car.vel.set(0, 0, 0); w.car.pos.z -= 30; go(w, 3); assert.ok(p.mood < MOOD.down, 'mood ' + p.mood); }
});
test('hit by the car as it drives he goes down, gets up angry and comes at the one who did it', () => {
  for (const v of [12, 27]) assert.equal(met(v).p.mood, MOOD.down, v + ' m/s'); const { w, me, p } = met(12); w.car.vel.set(0, 0, 0); drainEvents(w); assert.ok(go(w, 6, {}, () => p.mood === MOOD.angry)); assert.equal(p.who, me.id);
  assert.ok(go(w, 8, {}, () => drainEvents(w).some(e => e.type === 'person' && e.what === 'bang')), 'he bangs on the car');
});
test('the car that stands, the others and a policeman running by do nothing to him', () => {
  const { w } = begin(), C = w.car, L = w.people.list; L.length = 6; w.people.most = 0; C.pos.set(AT[0], OPEN.floor + 1.1, AT[2] + 8); C.vel.set(0, 0, 0); L.forEach((p, i) => Object.assign(p, { x: AT[0] + (i % 3) * 0.5 - 0.5, z: AT[2] + 3 + i * 0.3, mood: MOOD.walk, way: 1, t: 60, v: null, who: null })); drainEvents(w); const got = []; const cop = w.soldiers.find(s => s.cop);
  go(w, 12, () => { if (cop) { cop.dormant = false; cop.pos.set(L[0].x, OPEN.floor + 1, L[0].z - 1 + (w.tick % 60) / 30); cop.vel.set(0, 0, 9); } return {}; }, () => { got.push(...drainEvents(w).filter(e => e.type === 'person' && e.what !== 'run').map(e => e.what)); }); assert.ok(cop); assert.deepEqual(got, []);
});
test('they stand well apart, and stay so as they walk', () => {
  for (const seed of [11, 5]) { const { w, l } = begin(seed, 40), n = l.filter(p => l.some(o => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 3)).length; assert.ok(n <= 4, n + ' of ' + l.length + ' within 3 m of another'); assert.ok(w.people.list.length === PEOPLE.most); }
});

test('the car at its full speed kills him, and he stays where he lies', () => {
  const { w, me } = begin(), p = drive(w, me, 38); assert.ok(go(w, 2, () => { if (p.mood === MOOD.stand) w.car.vel.set(0, 0, 38); return { aim: [0, 0, 1] }; }, () => p.mood === MOOD.dead)); go(w, 6); const at = [p.x, p.z]; assert.equal(p.v, null); assert.equal(p.y, OPEN.floor); go(w, 20); assert.equal(p.mood, MOOD.dead); assert.deepEqual([p.x, p.z], at); assert.ok(w.people.list.includes(p));
});

test('one cut makes him stumble and turns him on you, the third puts him down, none kills, and up again he hits back', () => {
  const { w, me } = begin(), p = one(w, AT[0], AT[2] - 1.5), got = []; let i = 0; const seen = () => { got.push(...drainEvents(w).filter(e => e.type === 'person' && e.id === p.id).map(e => e.what)); };
  drainEvents(w); go(w, 0.9, () => ({ aim: [0, 0, -1], slash: i++ === 5 }), seen); assert.deepEqual(got.filter(k => k !== 'angry' && k !== 'run'), ['stumble']); assert.notEqual(p.mood, MOOD.down);
  i = 0; assert.ok(go(w, 6, () => ({ aim: [p.x - me.pos.x, 0, p.z - me.pos.z], slash: i++ % 60 === 5 }), () => { seen(); return p.mood === MOOD.down; }), 'he is down: ' + got); assert.equal(got.filter(k => k === 'stumble').length, PEOPLE.blows - 1); assert.ok(go(w, 6, { aim: [0, 0, -1] }, () => p.mood === MOOD.angry)); drainEvents(w);
  assert.ok(go(w, 8, {}, () => drainEvents(w).some(e => e.type === 'person' && e.what === 'blow' && e.on === me.id)), 'he hits back'); assert.ok(go(w, PEOPLE.cross + 4, {}, () => p.mood < MOOD.down), 'and has had enough');
});

test('walked past slowly he only steps aside', () => {
  const { w } = begin(), p = one(w, AT[0], AT[2] - 2); go(w, 3, { aim: [0, 0, -1], move: [0, 0.3] }); assert.ok(p.mood < MOOD.down, 'mood ' + p.mood);
});

test('a full street costs less than its budget a tick, and the same seed gives the same crowd', () => {
  const t = [], { w, l } = begin(); assert.equal(l.length, PEOPLE.most); bind(w); for (let i = 0; i < 5; i++) { const c = process.cpuUsage(); for (let k = 0; k < 2000; k++) peopleStep(1 / 60); const u = process.cpuUsage(c); drainEvents(w); t.push((u.user + u.system) / 1000 / 2000); }
  t.sort((x, y) => x - y); assert.ok(t[2] < PEOPLE.budget, `${t[2].toFixed(3)} ms a tick`);
  const h = () => stateHash(begin(5, 4).w); assert.equal(h(), h());
});

test('they see the car coming: at a fair speed most are out of its way, and at full speed out of nowhere some are hit', () => {
  const run = (speed, from) => { const { w, me } = begin(7), C = w.car, L = w.people.list; while (L.length < 24) L.push({ ...L[0], id: 900 + L.length }); L.length = 24; w.people.most = 0; L.forEach((p, i) => Object.assign(p, { x: AT[0] + (i % 3 - 1) * 0.8, y: OPEN.floor, z: AT[2] - from - Math.floor(i / 3) * 0.6, mood: MOOD.stand, t: 60, v: null, who: null, seen: 0, wake: 0 })); C.by = me.id; me.drives = true; C.pos.set(AT[0], OPEN.floor + 1.2, AT[2] + 6); C.yaw = Math.PI; drainEvents(w); const hit = new Set(), dive = new Set(), ran = new Set();
    for (let i = 0; i < 60 * (from + 18) / speed; i++) { C.vel.set(0, 0, -speed); C.pos.x = AT[0]; go(w, 1 / 60, { aim: [0, 0, -1] }); for (const e of drainEvents(w)) if (e.type === 'person') (e.what === 'down' || e.what === 'dead' ? hit : e.what === 'dive' ? dive : e.what === 'run' ? ran : new Set()).add(e.id); } return [hit.size, dive.size, ran.size]; };
  const slow = run(10, 22), fast = run(38, 12); assert.ok(slow[0] <= 4, 'hit at 10 m/s: ' + slow); assert.ok(slow[2] > 12, 'ran: ' + slow); assert.ok(fast[0] >= 4, 'hit at 38 m/s: ' + fast); assert.ok(slow[1] + fast[1] > 0, 'some throw themselves aside: ' + slow + ' ' + fast);
});

test('they run from a fight, away from it, and walk again after', () => {
  const { w, me } = begin(), p = one(w, AT[0] + 1, AT[2] - 4); p.mood = MOOD.stand; let i = 0; go(w, 1, () => ({ aim: [0, 0, -1], slash: i++ === 5 })); assert.equal(p.mood, MOOD.run); const d = Math.hypot(p.x - me.pos.x, p.z - me.pos.z); go(w, 1); assert.ok(Math.hypot(p.x - me.pos.x, p.z - me.pos.z) > d + 2); go(w, 6); assert.ok(p.mood < MOOD.down);
});

test('a blast of the shotgun puts one of them down once, stops at him, and does nothing past its range', () => {
  for (const [far, falls] of [[6, true], [22, false]]) {
    const w = playScene({ ...SCENE.opencity, world: { ...SCENE.opencity.world, arms: 'all' } }, [], { seed: 11, tick: 120 }), me = w.pilots[0].soldier; me.pos.set(...AT); me.vel.set(0, 0, 0); me.contact = null; go(w, 3); const p = one(w, AT[0], me.pos.z - far), got = [];
    const aim = () => { const v = [p.x - me.pos.x, p.y + 1 - me.pos.y - 0.5, p.z - me.pos.z], l = Math.hypot(...v); return v.map(x => x / l); }; go(w, 1, () => ({ slot: 6, aim: aim() })); assert.equal(me.hand, 'shotgun'); drainEvents(w); let i = 0; go(w, 0.5, () => ({ aim: aim(), fire: i++ === 2 }), () => { got.push(...drainEvents(w)); });
    assert.equal(got.filter(e => e.type === 'shot').length, 9); assert.equal(got.filter(e => e.type === 'person' && e.what === 'down').length, falls ? 1 : 0, far + ' m'); assert.equal(got.some(e => e.type === 'shot' && e.person === p.id), falls); if (falls) assert.ok(go(w, 6, {}, () => p.mood === MOOD.angry), 'up again, and angry');
  }
});

test('from a car that comes down the street they run aside and never along it, those who see one hit before them too, and nobody runs back into it', () => {
  for (const speed of [15, 27]) { const { w, me } = begin(7), C = w.car, L = w.people.list; while (L.length < 13) L.push({ ...L[0], id: 900 + L.length }); L.length = 13; w.people.most = 0;
    // one near enough to be hit, the rest over the width of the road behind him
    L.forEach((p, i) => Object.assign(p, { x: AT[0] + (i ? (i % 5 - 2) * 1.5 : 0), y: OPEN.floor, z: AT[2] - (i ? 14 + i * 1.3 : 7), mood: MOOD.stand, t: 60, v: null, who: null, seen: 0, wake: i ? 0 : 9 })); C.by = me.id; me.drives = true; C.pos.set(AT[0], OPEN.floor + 1.2, AT[2] + 2); C.yaw = Math.PI; drainEvents(w); const hit = new Set(), ran = new Set(), along = new Set(), off = new Set(), back = new Set();
    for (let i = 0; i < 60 * 50 / speed; i++) { C.vel.set(0, 0, -speed); C.pos.x = AT[0]; const was = L.map(p => [p.x, p.z]); go(w, 1 / 60, { aim: [0, 0, -1] }); for (const e of drainEvents(w)) if (e.type === 'person' && (e.what === 'down' || e.what === 'dead')) hit.add(e.id);
      L.forEach((p, k) => { const o = Math.abs(p.x - AT[0]), dx = Math.abs(p.x - was[k][0]), dz = Math.abs(p.z - was[k][1]); if (p.mood !== MOOD.run || p.z > C.pos.z) return; ran.add(p.id); if (dz > 0.03 && dz > dx * 1.5) along.add(p.id); if (o > 3) off.add(p.id); else if (off.has(p.id) && o < 2.4) back.add(p.id); }); }
    assert.ok(hit.has(L[0].id), 'the first was hit'); assert.ok(ran.size >= 8, `${ran.size} ran at ${speed}`); assert.equal(along.size, 0, `${along.size} ran along the road at ${speed} m/s`); assert.equal(back.size, 0, `${back.size} ran back into it at ${speed}`); }
});
