// What the tests share. Not a test file itself: `npm test` only runs *.test.mjs.
import fs from 'node:fs';
import { createWorld, bind, step, STEP, GRAV, V3, R } from '../src/sim/index.js';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

// step a world through that many seconds of battle; each(w, i) runs before every step
// a world whose bots stand still: a rule's test that needs no opponent keeps a bot from flying at the pilot (soldierThink skips an inert army)
export const stillBots = w => { for (const a of w.armies) a.inert = true; return w; };
// a room with a floor, a roof and gravity, and pillars to swing between: the Steel Cube given gravity, its cubes put away for 36 square pillars and four ledges. It moves by the plain row of moves.js (MOVES.ground),
// which no room of the game has of its own and any weightless one gets when gravity is turned on in a sandbox: a fall hurts, a rope pulls, and nothing but a body or a box catches a rope
export const PILLARS = { floor: -60, thick: 3 };
const HALF = [[-55.4, -55.1, 34.3], [-30.3, -52.4, 17.2], [-10.7, -54.1, 21.6], [11.9, -54, 9.7], [33.1, -52.4, 10.9], [51.7, -53.7, 21], [-53.7, -28.6, 12.4], [-29.2, -33.4, 9.3], [-12.6, -32.8, 21.4],
  [12.1, -34.1, 32.4], [31.8, -30.8, 25.4], [55.3, -30.8, 32.6], [-50.5, -13.3, 10.2], [-32.4, -10.9, 5.6], [-13, -8.9, 16.1], [10.1, -10.7, 33.4], [32.7, -9.4, 14.9], [51.6, -12.7, 9]]; // x, z, top; the other half is these turned about the middle
export function pillarRoom(o = {}) {
  const w = createWorld({ battle: 'duel', map: 'steel', gravity: GRAV.g, seats: [0], seed: 7, ...o }), F = PILLARS.floor;
  const box = (x, z, low, top, hx, hz, part) => { const c = V3(x, (top + low) / 2, z), h = V3(hx, (top - low) / 2, hz); return { i: 0, c, h, min: c.clone().sub(h), max: c.clone().add(h), part }; }, t = PILLARS.thick / 2;
  w.stars = [...HALF.flatMap(([x, z, top]) => [[x, z, top], [-x, -z, top]]).map(([x, z, top]) => box(x, z, F, top, t, t, 'tower')), // (a tower and a roof are what a pilot can perch on: GRAV.perchOn)
    ...[[15.1, -10.7], [-15.1, 10.7], [-12.1, 39.1], [12.1, -39.1]].map(([x, z]) => box(x, z, -7, -5, Math.abs(z) < 20 ? 5 : 1, Math.abs(z) < 20 ? 1 : 5, 'roof'))]; // four ledges out from a pillar each, part way up
  w.stars.forEach((st, i) => { st.i = i; });
  for (const side of [0, 1]) w.soldiers.filter(s => s.army.side === side).forEach((s, k) => { const m = side === 0 ? 1 : -1; s.pos.set((k * 2.8 - 9.8) * m, F + R, 44 * m); s.vel.set(0, 0, 0); s.contact = null; s.grab = false; });
  bind(w); return w;
}
export const run = (w, seconds, each) => { const n = Math.round(seconds / STEP); for (let i = 0; i < n; i++) { if (each) each(w, i); step(w); } return w; };

// A player's socket to a room server on this machine. next(pred) is the next message that matches, whether it
// has come already or not, and each message is handed out once. closed is the close code, when it comes.
export function wsClient(port, token) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws${token ? '?token=' + token : ''}`), inbox = [], waiters = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); const w = waiters.find(x => x.pred(m)); if (w) { waiters.splice(waiters.indexOf(w), 1); w.res(m); } else inbox.push(m); };
  const next = (pred, ms = 15000) => /* (reached only by a test that fails: a busy machine gets the time it needs) */ { const i = inbox.findIndex(pred); if (i >= 0) return Promise.resolve(inbox.splice(i, 1)[0]);
    // (a wait that ran out is taken off the list: left there it swallowed the next message that matched, and a test missed the one it was about)
    return new Promise((res, rej) => { const w = { pred, res }; waiters.push(w); setTimeout(() => { const k = waiters.indexOf(w); if (k >= 0) waiters.splice(k, 1); rej(new Error('timeout waiting')); }, ms); }); };
  const closed = new Promise(r => ws.addEventListener('close', e => r(e.code)));
  return { ws, inbox, next, closed, open: new Promise(r => { ws.onopen = r; }), send: m => ws.send(JSON.stringify(m)), close: () => ws.close() };
}
// the whole of a soldier's mind as text, ai.js and its parts in mind/: for a test about what it may and may not do
export const mindSource = () => [new URL('../src/sim/ai.js', import.meta.url), ...fs.readdirSync(new URL('../src/sim/mind/', import.meta.url)).sort().map(f => new URL(`../src/sim/mind/${f}`, import.meta.url))].map(f => fs.readFileSync(f, 'utf8')).join('\n');

// a step that, when a swing is winding up (ARC.wind), steps on until its blade leaves, its events kept, and puts every body back where it was and as fast at the press, a raised guard as long up as it was then:
// the tests of the sweep were staged for the moment the blade leaves, and the wind-up is its own rule (test/swingbots, test/giants)
export const pastWindup = step => w => { step(w); if (!w.soldiers.some(s => s.arc && !s.arc.out)) return; const at = w.soldiers.map(s => [s.pos.clone(), s.vel.clone()]), t = w.time;
  while (w.soldiers.some(s => s.arc && !s.arc.out)) step(w); w.soldiers.forEach((s, i) => { s.pos.copy(at[i][0]); s.vel.copy(at[i][1]); if (s.guard) s.guardT += w.time - t; }); };
