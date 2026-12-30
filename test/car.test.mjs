// The police's flying car, driven by a player (src/sim/car.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { playScene, SCENE } from '../src/sim/scenes.js';
import { step, setCommand, createWorld, stateHash, drainEvents, ROOFS, DRIVE, carInReach, nearestSurface } from '../src/sim/index.js';
import * as THREE from 'three';

const start = (seed = 11) => { const w = playScene(SCENE.rooftops, [], { seed, tick: 90 }), me = w.pilots[0].soldier; drainEvents(w); return { w, me, C: w.car }; };
// secs of one command: look, and what else is held
const drive = (w, secs, look, more = {}) => { const got = [], v = new THREE.Vector3(...look).normalize(); for (let i = 0; i < Math.round(secs * 60); i++) { setCommand(w, 0, { aim: v.toArray(), q: [0, 0, 0, 1], ...more, use: !!more.use && !i }); step(w); got.push(...drainEvents(w).filter(e => e.type === 'car')); } return got; };
const board = o => { o.me.pos.set(o.C.pos.x, ROOFS.start.at[1] + 0.02, o.C.pos.z + 2.4); o.me.vel.set(0, 0, 0); assert.ok(carInReach(o.w, o.me)); const got = drive(o.w, 0.05, [0, 0, -1], { use: true }); assert.equal(got[0].what, 'in'); assert.equal(o.C.by, o.me.id); return o; };

test('it stands on the roof you start on and stays there; from too far Use does nothing', () => {
  const { w, me, C } = start(), at = C.pos.clone(); drive(w, 3, [0, 0, -1]); assert.ok(C.pos.distanceTo(at) < 0.1, `${C.pos.distanceTo(at)}`); me.pos.set(10, ROOFS.start.at[1], 44); assert.ok(!carInReach(w, me)); drive(w, 0.1, [0, 0, -1], { use: true }); assert.equal(C.by, null);
});

test('it goes where you look, up as well, half a stick is slower, and with no key it stops and hangs there', () => {
  const o = board(start()), { w, me, C } = o; drive(w, 1.5, [0, 0.6, -1], { move: [0, 1] }); assert.ok(C.pos.y > ROOFS.start.at[1] + 6 && C.vel.z < -12, `${C.pos.toArray()} ${C.vel.toArray()}`); assert.ok(me.pos.distanceTo(C.pos) < 1);
  drive(w, 3, [0, 0, -1]); assert.ok(C.vel.length() < 0.5); const y = C.pos.y; drive(w, 1, [0, 0, -1], { charge: 0.5 }); assert.ok(C.pos.y > y + 5, 'the jump key lifts it'); drive(w, 3, [1, 0, 0]);
  drive(w, 2, [0, 0, 1], { move: [0, 0.5] }); assert.ok(C.vel.z > 9 && C.vel.z < DRIVE.speed * 0.6, `${C.vel.z}`);
});

test('walls stop it and it is never inside one, however it is driven', () => {
  const { w, C } = board(start()), n = new THREE.Vector3(); let deep = 0, bumps = 0; const looks = [[1, -0.4, 0.2], [-1, 0, -1], [0.3, -0.9, 1], [1, 0.1, -0.6], [-0.4, -0.3, 1], [-1, -0.2, 0.1]];
  for (let k = 0; k < 18; k++) { bumps += drive(w, 1.5, looks[k % 6], { move: [0, 1], sprint: k % 2 === 0 }).filter(e => e.what === 'bump').length; deep = Math.max(deep, DRIVE.r - nearestSurface(C.pos, n, DRIVE.r).d); assert.ok([C.pos.x, C.pos.z].every(v => Math.abs(v) < ROOFS.size / 2) && C.pos.y > ROOFS.floor); } assert.ok(bumps > 3 && deep < 0.35, `${bumps} ${deep}`);
});

test('Use gets you out with the speed it has, and empty it comes down and waits', () => {
  const { w, me, C } = board(start()); drive(w, 1.2, [0, 0.5, -1], { move: [0, 1] }); const v = C.vel.length(); assert.equal(drive(w, 0.02, [0, 0, -1], { use: true })[0].what, 'out'); assert.ok(!me.drives && me.vel.length() > v * 0.6); drive(w, 12, [0, 0, -1]); assert.ok(C.vel.length() < 0.1); assert.ok(!me.full);
});

test('it throws the man it runs into and hurts nobody', () => {
  const { w, me, C } = board(start()), foe = w.soldiers[w.games.foe]; drive(w, 1, [0, 0.3, -1], { charge: 0.5 }); C.pos.set(0, ROOFS.spots[0].at[1] + 0.3, 12); C.vel.set(0, 0, 0); const got = drive(w, 1, [0, 0, -1], { move: [0, 1], sprint: true }); assert.ok(got.some(e => e.what === 'hit' && e.id === foe.id)); assert.ok(!foe.full && !me.full); assert.equal(w.games.phase, 'wait');
});

test('a world that does not ask has no car, and one that has steps to the same hash twice', () => {
  const sc = SCENE.rooftops.world; assert.equal(createWorld({ ...sc, car: false }).car, undefined); const [a, b] = [0, 1].map(() => { const { w } = board(start(4)); drive(w, 4, [0.4, 0.2, -1], { move: [0.3, 1] }); return stateHash(w); }); assert.equal(a, b);
});
