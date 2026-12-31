// The weapons as Hillel remade them (constants.GAME_GUNS), each an option of createWorld: the shotgun, a most range for every firearm, the pace by what is in the hand, the sight at the eye, magazines whose spares never end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, kitOf, setCommand, sanitizeCommand, emptyCommand, drainEvents, bind, stateHash, SLOTS, AMMO, RANGE, MOVE_SPEED, SHOTGUN, GAME_GUNS, GUARD, fireRay, freshAmmo, V3 } from '../src/sim/index.js';
import { createMirror, applySnapshot, encodeSnapshot, worldConfig } from '../src/net/protocol.js';
import { settleKeys } from '../src/client/keys.js';

const GAME = { crouch: true, freeHands: true, handgun: true, roll: true, mind: 'new', ...GAME_GUNS };
function room(more = {}) { const w = createWorld({ battle: 'tdm', team: 2, seats: [0], map: 'dojo', seed: 3, arms: 'all', ...GAME, ...more }); bind(w); for (const army of w.armies) army.inert = true; const a = w.pilots[0].soldier; a.shieldT = -9; a.pos.set(0, 0, 9); a.vel.set(0, 0, 0); a.contact = null; return { w, a, b: w.soldiers.find(s => s.army.side === 1) }; }
const send = (w, extra = {}) => { setCommand(w, 0, { ...emptyCommand(), trim: false, aim: [0, 0, -1], ...extra }); step(w); return drainEvents(w); };
const run = (w, secs, extra) => { const ev = []; for (let i = 0; i < Math.round(secs * 60); i++) ev.push(...send(w, extra)); return ev; };
const at = (b, z) => { b.pos.set(0, 0, z); b.vel.set(0, 0, 0); b.spin.set(0, 0, 0); b.contact = null; b.shieldT = -9; b.fwd.set(0, 0, 1); b.up.set(0, 1, 0); };
const of = (ev, type) => ev.filter(e => e.type === type);
const wire = w => JSON.parse(JSON.stringify(encodeSnapshot(w)));

test('the shotgun is the sixth weapon of All weapons: one pull is nine pellets that stop at 15 m, one shot and at most one hit in the count, and a shell less', () => {
  const { w, a, b } = room(); assert.deepEqual(kitOf(a, w), SLOTS); assert.equal(SLOTS.indexOf('shotgun'), 5); send(w, { slot: 6 }); run(w, 0.5); assert.equal(a.hand, 'shotgun');
  a.pos.set(0, 0, 9); a.vel.set(0, 0, 0); at(b, 6.5); const st = w.pilots[0].stats, was = { shots: st.shots, hits: st.hits }, ev = of(send(w, { fire: true }), 'shot');
  assert.equal(ev.length, SHOTGUN.pellets); assert.ok(ev.every(e => e.weapon === 'shotgun')); assert.ok(ev.filter(e => e.hit === b.id).length > 1, 'more than one pellet met him'); assert.equal(st.shots - was.shots, 1); assert.equal(st.hits - was.hits, 1); assert.equal(a.am.shotgun.in, 1);
  for (const e of ev) assert.ok(Math.hypot(...e.to.map((x, i) => x - e.from[i])) <= RANGE.shotgun + 1e-6);
  assert.equal(of(send(w, { fire: true }), 'shot').length, 0, 'not again before its wait is over');
});

test('its shells go in one at a time, a shot in the middle ends the loading, and holding Reload never makes two shells one', () => {
  const { w, a } = room({ ammo: 2 }); send(w, { slot: 6 }); run(w, 0.5); const A = a.am.shotgun; assert.deepEqual([A.in, A.sp.length], [2, AMMO.shotgun.spares]);
  run(w, 4, { reload: true }); assert.deepEqual([A.in, A.sp], [2, Array(AMMO.shotgun.spares).fill(1)], 'full, and Reload held: nothing moves'); send(w);
  A.in = 0; const G = AMMO.shotgun, t1 = G.open + G.shell + 0.1; run(w, t1); assert.deepEqual([A.in, A.sp.length, a.sgStage], [1, G.spares - 1, 'shell']);
  assert.equal(of(send(w, { fire: true }), 'shot').length, SHOTGUN.pellets); assert.equal(A.in, 0); assert.equal(a.sgStage === 'shell', false);
  run(w, G.open + 2 * G.shell + G.close + 0.2); assert.deepEqual([A.in, A.sp.length, a.rl, a.sgStage], [2, G.spares - 3, 0, null]);
  A.in = 0; A.sp = []; assert.equal(of(send(w, { fire: true }), 'dry').length, 1, 'none left');
});

test('a guard stops the whole blast and is met once, in its first moment and after it', () => {
  for (const keen of [true, false]) { const { w, a, b } = room(); send(w, { slot: 6 }); run(w, 0.5); a.pos.set(0, 0, 9); a.vel.set(0, 0, 0); at(b, 7); b.hand = 'blade'; b.blade = true; b.guard = true; b.guardT = keen ? w.time : -99; b.aim.set(0, 0, 1); bind(w);
    const blast = new Map(), from = V3(0, a.pos.y + 0.5, 9); for (let i = 0; i < SHOTGUN.pellets; i++) fireRay(a, from, V3(0, 0, -1), null, false, false, 'shotgun', i === 0, blast);
    const ev = drainEvents(w); assert.equal(of(ev, 'guard').length, 1); assert.equal(of(ev, 'guard')[0].keen, keen); assert.equal(of(ev, 'freeze').filter(e => e.id === b.id).length, 0); assert.equal(of(ev, 'shot').filter(e => e.back).length, keen ? 1 : 0); }
  assert.ok(GUARD.window > 0);
});

test('one blast takes one hit off a chest plate', () => {
  const { w, a, b } = room(); at(b, 7); b.armor = 1; bind(w); const blast = new Map(); for (let i = 0; i < 9; i++) fireRay(a, V3(0, b.pos.y, 9), V3(0, 0, -1), null, false, false, 'shotgun', i === 0, blast);
  assert.equal(b.armor, 0); assert.equal(b.full, false); fireRay(a, V3(0, b.pos.y, 9), V3(0, 0, -1), null, false, false, 'shotgun', true, new Map()); assert.equal(b.full || b.fr.torso || b.fr.legs || b.fr.arms, true, 'the next one lands');
});

test('every firearm has a most range in a world made with `ranges`, and none in one that does not ask', () => {
  for (const ranges of [true, false]) { const { w, a, b } = room({ map: 'steel', ranges }); a.pos.set(0, 0, 45); at(b, -45); b.dormant = false; w.stars = []; w.cover = []; bind(w);
    const r = fireRay(a, V3(0, b.pos.y, 45), V3(0, 0, -1)); assert.equal(r.hit === b, !ranges); if (ranges) assert.ok(Math.abs(r.end.z - (45 - RANGE.gun)) < 1e-6);
    const m = room({ map: 'steel', ranges }); m.a.pos.set(0, 0, 45); at(m.b, -45); m.b.dormant = false; m.w.stars = []; m.w.cover = []; bind(m.w); assert.equal(fireRay(m.a, V3(0, m.b.pos.y, 45), V3(0, 0, -1), null, false, true).hit === m.b, true, 'the M24 reaches him either way'); }
});

test('what is in the hand sets the pace on foot, at a half stick too, and empty hands are the quickest everywhere, in a sprint and where a body has weight too', () => {
  const pace = (hand, move, more = {}, sprint = false) => { const w = createWorld({ ...GAME, battle: 'duel', map: 'playground', arms: 'all', moves: 'weight', lines: 'endless', seats: [0], seed: 7, noIntro: true, sandbox: true, ...more }), a = w.pilots[0].soldier; for (const o of w.soldiers) if (o !== a) o.puppet = true; run(w, 0.5); if (hand) { a.hand = hand; a.stowed = false; } else { a.hand = null; a.stowed = true; } run(w, 1.5, { move: [0, move], sprint }); return Math.hypot(a.vel.x, a.vel.z); };
  const plain = pace('blade', 1, { pace: false }); assert.ok(plain > 2, `he runs: ${plain}`); const near = (x, y) => assert.ok(Math.abs(x - y) < 0.05 * plain, `${x} for ${y}`);
  near(pace('blade', 1), plain); near(pace(null, 1), plain * MOVE_SPEED.none); near(pace('m24', 1), plain * MOVE_SPEED.m24); near(pace('shotgun', 1), plain * MOVE_SPEED.shotgun); near(pace('gun', 0.5), pace('gun', 0.5, { pace: false }) * MOVE_SPEED.gun);
  const fast = pace('blade', 1, { pace: false }, true); assert.ok(fast > plain * 1.2, `he sprints: ${fast}`); near(pace('blade', 1, {}, true), fast); near(pace(null, 1, {}, true), fast * MOVE_SPEED.none); near(pace('m24', 1, {}, true), fast * MOVE_SPEED.m24);
});

test('the sight crosses in the command, tightens the shot, and does nothing in a world that does not ask', () => {
  assert.equal(sanitizeCommand({ sight: 1 }).sight, true); assert.equal(sanitizeCommand({}).sight, false);
  const wide = (sight, more) => { const { w, a } = room(more); send(w, { slot: 6 }); let sum = 0, n = 0; for (let k = 0; k < 12; k++) { a.am && (a.am.shotgun.in = 2); a.rl = 0; a.rlK = a.sgStage = null; a.fireCd = 0; a.pos.set(0, 0, 9); a.vel.set(0, 0, 0); for (const e of of(send(w, { fire: true, sight }), 'shot')) { const d = V3(...e.to).sub(V3(...e.from)).normalize(); sum += Math.acos(Math.min(1, -d.z)); n++; } } return sum / n; };
  assert.ok(wide(true) < 0.65 * wide(false)); assert.ok(Math.abs(wide(true, { sights: false }) - wide(false, { sights: false })) < 1e-9);
});

test('where the spares never end a firearm still fires from a magazine and reloads, one picked up fires too, and nothing is left floating', () => {
  const { w, a } = room({ arms: 'standard' }); assert.equal(w.ammo, undefined); a.am.gun.in = 1; assert.equal(of(send(w, { fire: true }), 'shot').length, 1); assert.equal(a.am.gun.in, 0); assert.ok(a.rl > 0, 'it reloads by itself');
  run(w, 3); assert.deepEqual([a.am.gun.in, a.am.gun.sp], [AMMO.gun.mag, freshAmmo(w, 'gun').sp]); a.am.gun.in = 5; send(w, { reload: true }); send(w); send(w, { reload: true }); run(w, 3); assert.equal(a.am.gun.in, AMMO.gun.mag); assert.equal(w.mags.length, 0);
  const old = room({ arms: 'standard', clips: false }); for (let i = 0; i < AMMO.gun.mag * 3; i++) { old.a.fireCd = 0; assert.equal(of(send(old.w, { fire: true }), 'shot').length, 1); } assert.ok(!old.a.am);
});

test('a mirror sees the shotgun in the hand, its barrels and how far its loading is, with counted magazines and with endless ones', () => {
  for (const ammo of [2, undefined]) { const { w, a } = room({ ammo }); send(w, { slot: 6 }); run(w, 0.5); a.am.shotgun.in = 0; run(w, AMMO.shotgun.open + 0.3); assert.equal(a.sgStage, 'shell'); a.am.gun.in = 7;
    const cfg = JSON.parse(JSON.stringify(worldConfig(w))); for (const k of Object.keys(GAME_GUNS)) assert.equal(cfg[k], true); const m = createMirror(cfg); applySnapshot(m, wire(w), 0); const s = m.soldiers[a.id];
    assert.deepEqual([s.hand, s.rlK, s.sgStage, s.am.shotgun.in, s.am.gun.in, s.am.shotgun.sp.length], ['shotgun', 'shotgun', 'shell', 0, 7, a.am.shotgun.sp.length]); assert.ok(Math.abs(s.rl - a.rl) < 0.01);
    run(w, 3.5); a.am.gun.in = AMMO.gun.mag; applySnapshot(m, wire(w), 0.1); assert.deepEqual([s.am.shotgun.in, s.am.gun.in, s.rl, s.sgStage], [2, AMMO.gun.mag, 0, null]); }
});

test('a battle of today replays to the same hash, and one that does not ask for the new weapons hashes as it did before them', () => {
  const play = (o, n = 900) => { const w = createWorld(o); for (let i = 0; i < n; i++) { if (o.seats) setCommand(w, 0, { move: [0, i % 300 < 200 ? 1 : 0], grab: true, sight: true, fire: i % 60 === 0 }); step(w); } return stateHash(w); };
  const now = { ...GAME, arms: 'all', battle: 'tdm', pilots: 0, seed: 4242 }; assert.equal(play(now), play(now));
  // taken on main before them (2ec59ba2)
  const O = { crouch: true, freeHands: true, handgun: true, roll: true, mind: 'new' };
  assert.equal(play({ ...O, arms: 'all', battle: 'tdm', pilots: 0, seed: 4242 }), '5c7ba538');
  assert.equal(play({ ...O, arms: 'all', battle: 'tdm', pilots: 0, seed: 77, ammo: 2 }), '481b0608');
  assert.equal(play({ ...O, arms: 'sidearm', battle: 'tdm', pilots: 0, seed: 7 }), '798f9d32');
  assert.equal(play({ ...O, arms: 'sniper', battle: 0, pilots: 0, seed: 5 }), '764be78d');
  assert.equal(play({ ...O, arms: 'all', battle: 'duel', map: 'playground', seats: [0], seed: 11, own: true, lines: 'endless', moves: 'weight', wind: true, sandbox: true }), 'bd1b9553');
});

test('a player who changed a key keeps his keys, 6 becomes the shotgun\'s and Call the police goes to 7', () => {
  const now = settleKeys({ push: 'KeyJ', cops: 'Digit6' }, 6); assert.deepEqual([now.push, now.slot6, now.cops], ['KeyJ', 'Digit6', 'Digit7']);
  assert.equal(settleKeys({ cops: 'KeyP' }, 6).cops, 'KeyP');
});
