// How often the fast cut lands, and how hard: one press at an opponent who stands, strafes or flies by, from a grid of distances and angles, with the cut going each way. No browser, seconds to run.
//   node tools/sword-probe.mjs [--old] [--json]     --old: the sword from before the longsword (a world made without it)
// m/s: the edge's speed where it touches, against the body (with the longsword the speed they close at is in it: LONG.deep and LONG.graze are measured on it).
// d: metres between the two bodies' middles at the press. off: degrees the look is beside his chest, as a player's hand is. A row's share counts every way of the cut and every angle at that distance.
// Then the timing: three cuts at a post, pressed as the last one ends (timed) against pressed all the time (mashed): how many land in two seconds and how hard.
import { createWorld, step, setCommand, emptyCommand, drainEvents, bind, GAME_GUNS, EYE, STEP } from '../src/sim/index.js';
const OLD = process.argv.includes('--old'), JSON_ = process.argv.includes('--json');
const WAYS = { none: [0, 0], left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] }, OFF = [-20, -10, 0, 10, 20], DIST = [0.8, 1.2, 1.6, 2, 2.3, 2.6, 3];
const FOES = { standing: [0, 0], strafing: [4, 0], 'flying at him': [0, 6], 'flying by': [7, 3] }; // his m/s: across the look, and toward the cutter
function duel(d, vel) {
  const w = createWorld({ map: 'sphere', battle: 'duel', seats: [0], seed: 3, crouch: true, freeHands: true, handgun: true, roll: true, ...GAME_GUNS, ...(OLD ? { longsword: false } : {}) }); bind(w);
  const a = w.pilots[0].soldier, b = w.soldiers.find(s => s.army.side === 1); for (const s of w.soldiers) { if (s.ai) { s.ai.think = 1e9; Object.assign(s.ai.cmd, emptyCommand(), { q: [0, 0, 0, 1], aim: [0, 0, 1] }); } }
  a.pos.set(0, 0, 0); b.pos.set(0, 0, -d); a.vel.set(0, 0, 0); b.vel.set(vel[0], 0, vel[1]); for (const s of [a, b]) { s.grab = false; s.contact = null; s.hand = 'blade'; s.blade = true; } return { w, a, b };
}
function look(a, b, off) { const x = b.pos.x - a.pos.x, y = b.pos.y + 0.25 - a.pos.y - EYE, z = b.pos.z - a.pos.z, g = off * Math.PI / 180, X = x * Math.cos(g) - z * Math.sin(g), Z = x * Math.sin(g) + z * Math.cos(g), l = Math.hypot(X, y, Z); return [X / l, y / l, Z / l]; }
function once(d, vel, move, off) {
  const { w, a, b } = duel(d, vel); let r = { land: 0, p: 0, t: 0 };
  for (let i = 0; i < 45; i++) { const c = emptyCommand(), aim = look(a, b, off); Object.assign(c, { aim, q: [0, 1, 0, 0], move, slash: i === 0 }); setCommand(w, 0, c); const v0 = b.vel.clone(); step(w);
    for (const e of drainEvents(w)) if (e.by === a.id && (e.type === 'cut' || e.type === 'glance')) { r = { land: e.type === 'cut' ? 1 : 0, graze: e.type === 'glance' ? 1 : 0, v: e.hard ?? e.speed, deep: e.deep ? 1 : 0, p: b.vel.clone().sub(v0).length() * b.mass, t: i * STEP }; i = 99; break; } }
  return r;
}
const mean = l => l.length ? l.reduce((x, y) => x + y, 0) / l.length : 0, out = [];
for (const [foe, vel] of Object.entries(FOES)) for (const d of DIST) { const all = [], by = {}; for (const [way, m] of Object.entries(WAYS)) { const l = OFF.map(o => once(d, vel, m, o)); all.push(...l); by[way] = mean(l.map(r => r.land)); } const hit = all.filter(r => r.land);
  out.push({ foe, d, land: mean(all.map(r => r.land)), aimed: mean(all.filter((_, i) => Math.abs(OFF[i % OFF.length]) <= 10).map(r => r.land)), graze: mean(all.map(r => r.graze || 0)), v: mean(hit.map(r => r.v)), deep: mean(hit.map(r => r.deep || 0)), p: mean(hit.map(r => r.p)), t: mean(hit.map(r => r.t)), by }); }
// a post that never freezes or moves: every contact counted, with a press rule of its own
function flurry(press) { const { w, a, b } = duel(1.7, [0, 0]), got = []; let last = false; for (let i = 0; i < 180; i++) { const c = emptyCommand(), s = press(a, w, i, last); last = s; Object.assign(c, { aim: look(a, b, 0), q: [0, 1, 0, 0], move: [0, 0], slash: s }); setCommand(w, 0, c); step(w);
  for (const e of drainEvents(w)) if (e.by === a.id && (e.type === 'cut' || e.type === 'glance')) got.push({ t: i * STEP, v: e.hard ?? e.speed, deep: !!e.deep, cut: e.type === 'cut' }); for (const k in b.fr) b.fr[k] = false; b.full = false; b.staggerT = 0; b.armor = 0; b.pos.set(0, 0, -1.7); b.vel.set(0, 0, 0); a.pos.set(0, 0, 0); a.vel.set(0, 0, 0); a.spin.set(0, 0, 0); b.spin.set(0, 0, 0); } return got; }
const RULES = { 'mashed (every 4 ticks)': (a, w, i) => i % 4 === 0, 'timed (as the last ends)': (a, w, i) => { const s = a.arc; return i === 0 || (s ? w.tick - s.t0 >= s.ticks * 0.75 && !s.q : a.slashCd <= 0); }, 'slow (once a second)': (a, w, i) => i % 60 === 0 };
const flur = Object.entries(RULES).map(([n, f]) => { const g = flurry(f); return { rule: n, cuts: g.filter(x => x.cut).length, grazes: g.filter(x => !x.cut).length, deep: g.filter(x => x.deep).length, v: mean(g.filter(x => x.cut).map(x => x.v)) }; });
if (JSON_) console.log(JSON.stringify({ out, flur })); else {
  const pc = x => String(Math.round(x * 100)).padStart(4) + '%'; let was = '';
  console.log('the opponent      d m   lands  aimed<=10  graze  deep   m/s  kg m/s   after s   ' + Object.keys(WAYS).map(k => k.padStart(5)).join(' '));
  for (const r of out) { console.log((r.foe === was ? '' : r.foe).padEnd(16), String(r.d).padStart(4), pc(r.land), '    ' + pc(r.aimed), '  ' + pc(r.graze), pc(r.deep), r.v.toFixed(1).padStart(6), r.p.toFixed(0).padStart(6), r.t.toFixed(2).padStart(9), '  ', Object.values(r.by).map(pc).join(' ')); was = r.foe; }
  console.log('\nthree seconds at a post, 1.7 m:'); for (const r of flur) console.log(r.rule.padEnd(26), `${r.cuts} cuts, ${r.grazes} grazes, ${r.deep} deep, ${r.v.toFixed(1)} m/s at the blade`);
}
