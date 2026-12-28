// How a body moves in each room (src/sim/moves.js): one table, and what every room did before there was one. The hashes are the code's from before the table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, drainEvents, bind, stateHash, applyOps, GRAV, MOVES, movesOf } from '../src/sim/index.js';
import { worldConfig, worldOptions } from '../src/net/config.js';
import { configOf } from '../beside/testroom/record.js';
import { ownConfig } from '../src/client/lastkill.js';

// every tick's hash folded into one, so a difference that comes and goes shows too
const fold = (h, x) => Math.imul(h ^ parseInt(x, 16), 16777619) >>> 0;
const bots = (cfg, ticks = 600) => { const w = createWorld({ pilots: 0, seed: 21, crouch: true, freeHands: true, roll: true, ...cfg }); bind(w); let h = 2166136261, ropes = 0;
  for (let i = 0; i < ticks; i++) { step(w); h = fold(h, stateHash(w)); for (const e of drainEvents(w)) if (e.type === 'line') ropes++; } return { hash: h.toString(16), ropes }; };
const ROOMS = {
  sphere: [{ battle: 0, map: 'sphere' }, '4caa892'], steel: [{ battle: 0, map: 'steel' }, 'fee81794'], 'a city duel': [{ battle: 'duel', map: 'city' }, '42dad039'],
  playground: [{ battle: 'duel', map: 'playground' }, '65149d0'], 'a steel cube with gravity': [{ battle: 'tdm', map: 'steel', gravity: 14 }, '92d377f3'],
  'a sphere with gravity': [{ battle: 0, map: 'sphere', gravity: 14 }, 'f7d141af'], 'a city without': [{ battle: 'duel', map: 'city', gravity: 0 }, '93e82124'],
  'a dojo with both old options': [{ battle: 'duel', map: 'dojo', reelRope: true, wallMoves: true }, '4cb72dbb'], 'a steel cube with gravity and both': [{ battle: 'duel', map: 'steel', gravity: 14, reelRope: true, wallMoves: true }, 'c9cd403d'] };
test('bots in every kind of room fight as they did before the table, tick by tick', () => {
  for (const [name, [cfg, hash]] of Object.entries(ROOMS)) assert.equal(bots(cfg).hash, hash, name);
});

// one flight in the City: a jump at a wall and a kick off it, a rope a hand, W and S on them, a climb up a face and round its ledge, a rope on a body adrift that is held a moment, and a fast pass by a wall with Grab held
const flight = more => { const w = createWorld({ battle: 'duel', map: 'city', crouch: true, freeHands: true, roll: true, lines: 'endless', seats: [0], seed: 7, sandbox: true, ...more }); bind(w); const s = w.pilots[0].soldier, o = w.soldiers.find(x => x !== s); o.puppet = true;
  let h = 2166136261; const saw = { rope: 0, two: 0, fold: 0, climb: 0, body: 0, swing: 0 };
  const go = (n, set) => { for (let i = 0; i < n; i++) { const c = emptyCommand(); set(c, i); setCommand(w, 0, c); step(w); h = fold(h, stateHash(w)); if (s.line) saw[s.line.body ? 'body' : 'rope']++; if (s.line2) saw.two++; if (s.absorb) saw.fold++; if (s.crawl && s.contact && s.contact.n.y < 0.7) saw.climb++; if (s.swing) saw.swing++; } };
  const put = (b, p, v) => { b.pos.set(...p); b.vel.set(...v); b.contact = null; b.grab = false; b.crawl = null; b.absorb = null; };
  const UP = [Math.SQRT1_2, Math.SQRT1_2, 0], BACK = [-Math.SQRT1_2, Math.SQRT1_2, 0], DOWN = [0, 0.48, -0.877];
  go(10, () => {}); put(o, [150, -78.93, 150], [0, 0, 0]); put(s, [-22, -78.93, -141], [0, 0, 0]); go(20, () => {});
  go(150, (c, i) => { const back = i > 30; c.aim = back ? BACK : UP; if (i === 0 || i > 30 && i % 12 === 0) c.push = { dir: c.aim, power: 1 }; });
  put(s, [22, -44, 138], [0, 4, -20]);
  go(240, (c, i) => { c.aim = DOWN; c.line = i % 80 < 60 ? i % 160 < 80 ? 1 : -1 : 0; c.move = [0, i % 90 < 30 ? 1 : i % 90 < 60 ? -1 : 0]; });
  put(s, [47, -56, -30.93], [0, 0, 0]); go(150, c => { c.aim = [0, 0, -1]; c.move = [0, 1]; c.grab = true; }); go(20, c => { c.aim = [0, 0, -1]; });
  put(s, [22, -40, 60], [0, 0, 0]); put(o, [22, -36, 45], [3, 6, 0]); go(90, (c, i) => { if (i === 40) o.block = null; const d = o.pos.clone().sub(s.pos).normalize(); c.aim = [d.x, d.y, d.z]; c.line = 1; });
  go(15, () => {}); put(s, [-15.7, -63.93, -138.3], [0, 2, 9]); go(50, c => { c.aim = [-0.2, 0.4, 1]; c.line = 1; c.grab = s.pos.z > -135.1; });
  go(15, () => {}); put(s, [22, -30, 20], [6, 0, -14]); go(90, (c, i) => { const x = i < 45 ? 0 : i % 2 ? 1 : -1; c.aim = [x * 0.6, 0.5, -1]; c.line = 2; });
  // (gravity gone and back in the middle of a rope, as the workbench and a sandbox op do it)
  put(s, [22, -44, 138], [0, 4, -20]); for (const g of [0, 9]) { w.gravity = g; go(3, () => {}); go(60, c => { c.aim = DOWN; c.line = 1; c.push = s.contact ? { dir: DOWN, power: 1 } : null; }); }
  return { hash: h.toString(16), saw, w }; };
const CITY = { neither: [{}, '71f1308d'], reelRope: [{ reelRope: true }, '5f84c6f4'], wallMoves: [{ wallMoves: true }, 'e9a2ef9b'], both: [{ reelRope: true, wallMoves: true }, 'd7ebf57e'],
  'neither, no gravity': [{ gravity: 0 }, 'a30d4b37'], 'both, no gravity': [{ gravity: 0, reelRope: true, wallMoves: true }, '62447b77'] };
test('one flight in the City, with each of its two old options, both and neither, goes as it did before the table, tick by tick', () => {
  for (const [name, [more, hash]] of Object.entries(CITY)) { const f = flight(more); for (const k of ['rope', 'fold', 'climb', 'body', 'swing']) assert.ok(f.saw[k], `${name}: the flight has a ${k}`); assert.equal(f.hash, hash, name); }
});

test('a world is given its row by its map and its gravity, and a tuned number of the rules is read as it is now', () => {
  const at = (map, gravity, more) => movesOf({ map, gravity, ...more });
  assert.equal(at('sphere', 0), MOVES.space); assert.equal(at('steel', 0), MOVES.space); assert.equal(at('sphere', 14), MOVES.ground); assert.equal(at('steel', 14), MOVES.ground); assert.equal(at('city', 14), MOVES.city); assert.equal(at('playground', 14), MOVES.swing); assert.equal(at('city', 14, { moves: 'swing' }), MOVES.swing); assert.equal(at('playground', 0).rope.reel, MOVES.space.rope.reel); assert.equal(at('playground', 0).rope.swing, null);
  const w = createWorld({ battle: 'duel', map: 'steel', gravity: 14, seats: [0], seed: 3 }), was = GRAV.walk; assert.equal(w.mv, MOVES.ground); w.gravity = 0; step(w); assert.equal(w.mv, MOVES.space); w.gravity = 14; step(w); assert.equal(w.mv, MOVES.ground);
  const o = createWorld({ battle: 'duel', map: 'steel', gravity: 14, seats: [0], seed: 3, own: true }); applyOps(o, [{ op: 'gravity', g: 0 }]); assert.equal(o.mv, MOVES.space); applyOps(o, [{ op: 'rule', key: 'world.gravity', value: 9 }]); assert.equal(o.mv, MOVES.ground);
  try { GRAV.walk = 9; assert.equal(w.mv.walk, 9); assert.equal(MOVES.city.walk, 9); } finally { GRAV.walk = was; }
});
test('the option moves names a row, goes with the world\'s config, and a name that is no row is as none', () => {
  const w = createWorld({ battle: 'duel', map: 'city', seats: [0], seed: 3, moves: 'swing' }); assert.equal(w.mv, MOVES.swing);
  for (const cfg of [configOf(w), ownConfig(w), worldOptions(worldConfig(w))]) { assert.equal(cfg.moves, 'swing'); assert.equal(createWorld(cfg).mv, MOVES.swing); }
  for (const moves of [undefined, 'nowhere', 'constructor', 3]) { const o = createWorld({ battle: 'duel', map: 'city', seats: [0], seed: 3, moves }); assert.equal(o.mv, MOVES.city); assert.ok(!('moves' in worldConfig(o)) && !('moves' in ownConfig(o))); }
});
