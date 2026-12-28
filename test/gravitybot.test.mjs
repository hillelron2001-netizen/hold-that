// Bots in a room with gravity (src/sim/gravitybot.js): they fly on the two ropes and fight with the sword, through the command a pilot sends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, sanitizeCommand, drainEvents, stateHash, bind, tuneOf, BOT_GRAVITY, GRAV, R } from '../src/sim/index.js';
import { pillarRoom, PILLARS } from './helpers.mjs';

const inCity = seed => createWorld({ map: 'city', battle: 'duel', pilots: 0, seed });
const duelIn = seed => pillarRoom({ seats: undefined, pilots: 0, seed });
// a duel among the pillars between two bots of the given levels, for `seconds`: what each did, the score and the hash. each(w) runs after every tick
function botDuel(seed, levels = [1, 1], seconds = 60, each = null, room = duelIn) {
  const w = room(seed); w.soldiers.forEach((s, i) => { s.ai.level = levels[i]; });
  const st = w.soldiers.map(() => ({ ropes: 0, air: 0, top: 0, hits: 0, swings: 0, downs: 0, nan: false }));
  for (let i = 0; i < seconds * 60; i++) { step(w); if (each) each(w);
    for (const e of drainEvents(w)) { if (e.type === 'line') st[e.id].ropes++; if (e.type === 'slash') st[e.id].swings++; if (e.type === 'impact' && e.tier === 'full') st[e.id].downs++; if (e.type === 'freeze' && e.by >= 0 && e.by !== e.id) st[e.by].hits++; }
    w.soldiers.forEach((s, k) => { if (!s.contact) st[k].air++; st[k].top = Math.max(st[k].top, s.vel.length()); if (!s.pos.toArray().concat(s.vel.toArray()).every(Number.isFinite)) st[k].nan = true; }); }
  for (const x of st) x.air /= seconds * 60;
  return { st, score: w.score.slice(), hash: stateHash(w) };
}

test('two level-1 bots among pillars fly on their ropes, mostly off the ground and under the top speed anything may fly (GRAV.hard), swing at least 3 times and land over 1 a minute on average, each lands some, down themselves under once a minute, and replay to the same hash', () => {
  const sum = { swings: 0, hits: 0, downs: 0, top: 0 }, bySide = [0, 0];
  for (let seed = 1; seed <= 8; seed++) { const d = botDuel(seed);
    d.st.forEach((x, k) => { const say = `seed ${seed}: ${JSON.stringify(x)}`;
      assert.ok(x.ropes >= 15 && x.air >= 0.4 && x.top > 25 && x.top < GRAV.hard, say); assert.equal(x.nan, false, say); for (const n in sum) sum[n] += x[n] / 16; bySide[k] += x.hits; });
    if (seed === 1) assert.equal(botDuel(seed).hash, d.hash, 'the same duel again');
  }
  const say = JSON.stringify({ ...sum, bySide }); assert.ok(sum.swings >= 3 && sum.hits > 1, say); assert.ok(bySide[0] >= 1 && bySide[1] >= 1, say); assert.ok(sum.downs < 1, say); assert.ok(sum.top < GRAV.soft, say); // (on average no faster than a rope takes anyone: GRAV.soft)
});

test('a level-2 bot wins strictly more duels in the City against a level-0 bot than it loses, with at least 6 of 12 decided', () => {
  let won = 0, lost = 0; for (let seed = 1; seed <= 12; seed++) { const { score } = botDuel(seed, [2, 0], 60, null, inCity); if (score[0] > score[1]) won++; else if (score[0] < score[1]) lost++; }
  assert.ok(won > lost && won + lost >= 6, `won ${won}, lost ${lost} of 12`);
});

test('every command such a bot writes is one a pilot could send: sanitizeCommand passes it unchanged', () => {
  let n = 0;
  botDuel(2, [1, 0], 30, w => { for (const s of w.soldiers) { const c = s.ai.cmd, san = sanitizeCommand(c); for (const k in san) assert.deepEqual(san[k], c[k] ?? san[k], `${k} at tick ${w.tick}`); n++; } }, inCity);
  assert.ok(n > 3000);
});


test('a bot fires a rope only along a look within 15 degrees of its look the tick before, in the City and among pillars, so it never ropes behind its back', () => {
  const fires = { city: 0, pillars: 0 }; let worst = 0;
  for (const room of ['city', 'pillars']) for (let seed = 1; seed <= 2; seed++) {
    const w = (room === 'city' ? inCity : duelIn)(seed); w.soldiers.forEach((s, i) => { s.ai.level = i % 3; });
    for (let i = 0; i < 1200; i++) { const was = w.soldiers.map(s => s.aim.clone()); step(w);
      for (const e of drainEvents(w)) if (e.type === 'line') { fires[room]++; worst = Math.max(worst, Math.acos(Math.min(1, w.soldiers[e.id].aim.dot(was[e.id]))) * 180 / Math.PI); } }
  }
  // (a floor for each, so neither half passes on the other's ropes)
  assert.ok(fires.city > 85 && fires.pillars > 85 && worst <= 15, `${JSON.stringify(fires)} ropes, the worst ${worst.toFixed(1)} degrees off the last look`);
});

test('a side\'s own bot numbers are read by that side\'s bots only, and a world with none hashes as it did', () => {
  const w = createWorld({ map: 'city', battle: 'duel', pilots: 0, seed: 2 }), [a, b] = w.soldiers; bind(w);
  w.botTune = { 1: { cruise: 40, early: [9, 8, 7] } };
  assert.equal(tuneOf(a, w), BOT_GRAVITY); const t = tuneOf(b, w); assert.deepEqual(t.cruise, [40, 40, 40]); assert.deepEqual(t.early, [9, 8, 7]); assert.equal(t.pick, BOT_GRAVITY.pick); assert.deepEqual(BOT_GRAVITY.cruise, [20, 24, 26], 'the rules\' own table is untouched');
  // numbers for a side change what that side's bot does; and they are in the hash from the first tick, before anybody has moved
  const play = (tune, ticks) => { const m = inCity(3); if (tune) m.botTune = tune; for (let i = 0; i < ticks; i++) step(m); return m; }, at = (m, i) => m.soldiers[i].pos.toArray().join(), T = { 1: { cruise: 40, early: [9, 8, 7] } };
  assert.equal(at(play(null, 1200), 1), at(play(null, 1200), 1)); assert.notEqual(at(play(T, 1200), 1), at(play(null, 1200), 1)); assert.notEqual(stateHash(play(T, 0)), stateHash(play(null, 0)), 'numbers set are in the hash');
  w.botTune = null; const h0 = stateHash(w); w.botTune = {}; assert.equal(stateHash(w), h0);
});

/* ---- landing (the duel's bots fly fast and land on the brake or the roll) ---- */
test('a bot holding on to a wall with both ropes still in hand and a full tank lets go of them and flies on', () => {
  const w = inCity(3); w.soldiers.forEach(s => { s.ai.level = 1; });
  let stuck = 0; for (let i = 0; i < 3600; i++) { step(w); drainEvents(w); for (const s of w.soldiers) if (s.contact && s.line && s.line2 && s.gas >= GRAV.gas - 0.01) stuck++; }
  assert.ok(stuck < 120, `${stuck} bot-ticks on a wall with both ropes and a full tank`);
});

/* ---- the duel's refill (a perch fills the tank three times as fast as the ground) ---- */
test('a duel bot that runs low on gas in the air goes up and refills on a pillar or a ledge, not on the ground, and one whose side is tuned off comes down instead', () => {
  const where = upRefill => { const w = duelIn(5), b = w.soldiers[0]; w.soldiers.forEach(s => { s.ai.level = 1; }); if (upRefill != null) w.botTune = [{ upRefill }, null];
    for (let i = 0; i < 600; i++) { step(w); drainEvents(w); } // (a few seconds in, flying)
    const o = w.soldiers[1]; for (let i = 0; i < 1200 && (b.contact || o.disabled || o.full); i++) { step(w); drainEvents(w); } assert.equal(b.contact, null, 'in the air'); assert.ok(!o.disabled && !o.full, 'with a foe to fight'); /* (decisive cuts come quickly now: the foe may be Out at 10 s) */ b.gas = BOT_GRAVITY.upLow - 1; // low, in the air
    let up = false, down = false; for (let i = 0, g = b.gas; i < 900; i++) { step(w); drainEvents(w); up ||= !!b.ai.f.up; down ||= !!b.ai.f.down; if (b.gas > g + 0.01 && b.contact) return { at: b.contact.kind === 'star' && GRAV.perchOn.includes(b.contact.star.part) ? 'perch' : 'ground', up, down }; g = b.gas; } return null; };
  assert.deepEqual(where(null), { at: 'perch', up: true, down: false }, 'up, and the first refill on a perch'); const off = where(0); assert.ok(off && off.down && !off.up, `tuned off: ${JSON.stringify(off)}`);
});

test('a duel bot on the ground with gas just over dry stands and refills there until it has enough to reach a perch, rather than firing a rope it cannot finish', () => {
  const w = duelIn(5), F = PILLARS.floor + R, [b, o] = w.soldiers; w.soldiers.forEach(s => { s.ai.level = 1; });
  o.pos.set(0, F, 50); o.vel.set(0, 0, 0); o.ai.think = 1e9; b.ai.target = o; b.pos.set(0, F, 0); b.vel.set(0, 0, 0); // (the foe far off and asleep: nothing calls b off the ground)
  for (let i = 0; i < 30; i++) { step(w); drainEvents(w); b.gas = BOT_GRAVITY.dry + 0.2; } // (settled on its feet)
  let ropes = 0; const g0 = b.gas, n = Math.floor(0.8 * (BOT_GRAVITY.rideOff - g0) / GRAV.refill * 60); for (let i = 0; i < n; i++) { // (most of the time the ground takes to fill it to rideOff)
    step(w); ropes += drainEvents(w).filter(e => e.type === 'line' && e.id === b.id).length; }
  assert.equal(ropes, 0, 'no rope'); assert.ok(n >= 10 && b.gas > g0 + 0.5 * GRAV.refill * n / 60 && b.gas < BOT_GRAVITY.rideOff, `gas ${g0.toFixed(2)} -> ${b.gas.toFixed(2)}`);
});

