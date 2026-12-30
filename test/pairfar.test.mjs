// Two players on two computers: the session on the server (server/pair.mjs), and the two pages in step (src/client/lockstep.js), with real worlds over real sockets.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createGameServer } from '../server/app.mjs';
import { lockstep, DELAY } from '../src/client/lockstep.js';
import { SCENE, playScene, setCommand, step, stateHash, emptyCommand } from '../src/sim/index.js';
import { sleep } from './helpers.mjs';

const app = createGameServer({ dist: 'dist' }), { port } = await app.listen(0, '127.0.0.1'), open = []; after(() => { for (const w of open) w.close(); return app.close(); });
// a page's socket: every message it got, and a wait for one that matches
const page = (q = '') => new Promise((ok, no) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/pair${q}`), all = [], P = { ws, all, closed: null, send: m => ws.send(JSON.stringify(m)), on: null, async see(f) { for (let i = 0; i < 200; i++) { const m = all.find(f); if (m) return m; await sleep(10); } throw new Error('never came: ' + JSON.stringify(all).slice(0, 300)); } }; open.push(ws);
  ws.onmessage = e => { const m = JSON.parse(e.data); all.push(m); if (P.on) P.on(m); }; ws.onclose = e => { P.closed = e.code; }; ws.onopen = () => ok(P); ws.onerror = () => no(new Error('refused')); });
const you = p => p.see(m => m.t === 'you');

test('the first opens a session, the second comes in by its code, and a third is refused', async () => {
  const a = await page(), A = await you(a); assert.equal(A.seat, 0); assert.match(A.code, /^[a-z0-9]{16}$/); await a.see(m => m.t === 'seats' && !m.both);
  const b = await page('?code=' + A.code), B = await you(b); assert.equal(B.seat, 1); await a.see(m => m.both); await b.see(m => m.both);
  const c = await page('?code=' + A.code); assert.equal((await c.see(m => m.t === 'no')).why, 'full'); a.send({ t: 'secret' }); await b.see(m => m.t === 'secret'); await sleep(50); assert.ok(!c.all.some(m => m.t === 'secret'), 'the third hears nothing');
  const d = await page('?code=' + 'x'.repeat(16)); assert.equal((await d.see(m => m.t === 'no')).why, 'gone'); await assert.rejects(page('?code=short'));
});
test('each pair has its own session, and hears nothing of another', async () => {
  const pair = async () => { const a = await page(), A = await you(a), b = await page('?code=' + A.code); await b.see(m => m.both); return [a, b, A.code]; }, one = await pair(), two = await pair(); assert.notEqual(one[2], two[2]);
  one[0].send({ t: 'x', from: 1 }); two[0].send({ t: 'x', from: 2 }); assert.equal((await one[1].see(m => m.t === 'x')).from, 1); assert.equal((await two[1].see(m => m.t === 'x')).from, 2); await sleep(30); assert.equal(one[1].all.filter(m => m.t === 'x').length, 1);
});
test('a seat is kept for who had it: with the key you are back in it, without it nobody takes it', async () => {
  const a = await page(), A = await you(a), b = await page('?code=' + A.code), B = await you(b); b.ws.close(); await a.see((m) => m.t === 'seats' && !m.both && a.all.some(x => x.both));
  const c = await page('?code=' + A.code); assert.equal((await c.see(m => m.t === 'no')).why, 'full'); const d = await page(`?code=${A.code}&key=${B.key}`); assert.equal((await you(d)).seat, 1); await d.see(m => m.both);
});

// a player of a page with no screen: a world, and commands made up from the tick and the seat
const SCENE_TWO = 'pairfree', walker = seat => { const w = playScene(SCENE[SCENE_TWO]); let n = 0; const W = { w, ask: () => { const c = emptyCommand(), t = n++; c.q = w.pilots[seat].soldier.q.toArray(); c.aim = [Math.sin(t / 40 + seat), 0, Math.cos(t / 40 + seat)]; c.move = [seat ? 0.7 : -0.3, 1]; c.sprint = t % 200 > 90; if (t % 70 === 0) c.push = { power: 0.5 }; if (t % 50 === 0) c.slash = true; return JSON.stringify(c); }, step: l => { l.forEach((c, i) => setCommand(w, i, c)); step(w); }, hash: () => stateHash(w), rate: () => 1 }; return W; };
// the two of them with a way between that takes ms, and not always the same
function two({ ms = 0, jitter = 0 } = {}) {
  const apart = [], G = [walker(0), walker(1)], q = [[], []]; let t = 0, cut = false; const Ls = [0, 1].map(seat => lockstep({ seat, game: G[seat], apart: n => apart.push(n), send: m => { if (cut) return; const l = q[1 - seat], at = Math.max(t + ms + (l.length * 7919 % 13) / 13 * jitter, l.length ? l.at(-1).at : 0); l.push({ at, m: JSON.parse(JSON.stringify(m)) }); } }));
  Ls.forEach(l => l.begin(1)); return { apart, G, Ls, cut: v => { cut = v; if (v) q.forEach(l => { l.length = 0; }); }, go(seconds, fps = [60, 60]) { const end = t + seconds * 1000, last = [t, t]; while (t < end) { t += 1; for (const i of [0, 1]) { while (q[i].length && q[i][0].at <= t) Ls[i].hear(q[i].shift().m); if (t - last[i] >= 1000 / fps[i]) { Ls[i].run((t - last[i]) / 1000); last[i] = t; } } } } };
}
test('two pages far apart play one battle at full speed, on screens of different speed', () => {
  const s = two({ ms: 45, jitter: 20 }); s.go(4, [60, 144]); const t0 = s.Ls[0].tick, w0 = s.Ls[0].waits + s.Ls[1].waits; s.go(8, [60, 144]);
  const speed = (s.Ls[0].tick - t0) / 8; assert.ok(speed > 57, `${speed} ticks a second`); assert.ok(s.Ls[0].waits + s.Ls[1].waits - w0 < 12, `${s.Ls[0].waits + s.Ls[1].waits - w0} waits`); assert.deepEqual(s.apart, []); assert.ok(s.Ls[0].delay <= 12, `${s.Ls[0].delay} ticks ahead`);
  const moved = s.G[0].w.pilots.map(p => p.soldier.pos.toArray()); assert.ok(moved.flat().some(v => Math.abs(v) > 1)); const n = Math.min(...s.Ls.map(l => l.tick)); assert.ok(n > 600 && Math.abs(s.Ls[0].tick - s.Ls[1].tick) < 14);
});
test('close by, a command is a few ticks old and no more', () => { const s = two({ ms: 3 }); s.go(12); assert.ok(s.Ls.every(l => l.delay <= DELAY.start + 1), s.Ls.map(l => l.delay).join()); assert.deepEqual(s.apart, []); });
test('one stops: the other waits for them and loses nothing, and after a broken connection both go on in the same battle', () => {
  const s = two({ ms: 20 }); s.go(3); s.cut(true); s.go(2); const [a, b] = s.Ls.map(l => l.tick); s.go(1); assert.deepEqual(s.Ls.map(l => l.tick), [a, b]); assert.ok(s.Ls[0].waiting > 0.5);
  s.cut(false); s.Ls.forEach(l => l.back()); s.go(4); assert.ok(s.Ls.every(l => l.tick > a + 150), s.Ls.map(l => l.tick).join()); assert.deepEqual(s.apart, []);
});
test('two battles that are not the same one are noticed on both sides', () => { const s = two({ ms: 10 }); s.go(3); assert.deepEqual(s.apart, []); s.G[1].w.pilots[0].soldier.pos.x += 0.01; s.go(3); assert.ok(s.apart.length >= 2); });
test('what a stranger makes up is not believed', () => { const s = two(); s.go(1); const l = s.Ls[0], t = l.tick; for (const m of [{ t: 'c', r: 0, n: 5, c: ['{}'] }, { t: 'c', r: 1, n: -4, c: ['{}'] }, { t: 'c', r: 1, n: 1e9, c: ['{}'] }, { t: 'c', r: 1, n: t, c: [{}] }, { t: 'c', r: 1, n: t, c: 'x' }, { t: 'have', r: 1, n: 1e9 }, { t: 'z' }]) l.hear(m); s.go(1); assert.ok(l.tick > t + 50); assert.deepEqual(s.apart, []); });
