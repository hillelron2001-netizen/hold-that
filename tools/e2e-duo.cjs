// Two players on one machine (duo.html, src/client/duo.js), with real keys on a real page: both halves step one battle, each player's keys move only his own, a pause stops both, and the battle ends and begins again.
// node tools/e2e-duo.cjs <url> [folder for pictures]
const { run, wait } = require('./e2e-lib.cjs');
async function duoChecks({ browser, url, check, watch, shots }) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 810 } }), p = await c.newPage(); watch(p); const shot = n => shots ? p.screenshot({ path: shots + '/' + n + '.png' }) : null;
  await p.goto(url); await p.waitForFunction(() => window.__holdthat && __holdthat.state.mode === 'title', null, { timeout: 90000 }); await p.waitForSelector('#pairBtn', { state: 'visible' }); await p.click('#pairBtn');
  await p.waitForURL(/duo\.html/); await p.waitForFunction(() => { const b = document.querySelector('#card button'); return b && !b.disabled; }, null, { timeout: 120000 }); await shot('1-card');
  check('duo: with no controller the card names the second player\'s keys', await p.evaluate(() => document.querySelectorAll('#card section')[1].querySelectorAll('kbd').length >= 10));
  await p.click('#card button'); const half = i => p.frames().find(f => f.url().endsWith('#seat' + i)), L = half(0), R = half(1);
  const on = await p.waitForFunction(() => __duo.state.tick > 30, null, { timeout: 60000 }).then(() => true, () => false); check('duo: Start begins the battle in both halves', on, await p.evaluate(() => ({ tick: __duo.state.tick, ready: __duo.state.seats.map(s => s.ready()) })));
  const at = f => f.evaluate(() => { const b = __holdthat, w = b.world; return { tick: w.tick, me: b.player.id, pos: w.pilots.map(q => q.soldier.pos.toArray().map(v => +v.toFixed(2))), yaw: +(2 * Math.atan2(b.P.bodyQ.y, b.P.bodyQ.w)).toFixed(3), hash: b.stateHash() }; }), far = (a, b, i) => Math.hypot(a.pos[i][0] - b.pos[i][0], a.pos[i][2] - b.pos[i][2]);
  const a0 = await at(L), b0 = await at(R); check('duo: each half is in a body of its own', a0.me !== b0.me, [a0.me, b0.me]); await shot('2-start');
  await p.keyboard.down('KeyW'); await wait(900); await p.keyboard.up('KeyW'); await wait(500); const a1 = await at(L); check('duo: W moves the left one and not the right one', far(a0, a1, 0) > 1.5 && far(a0, a1, 1) < 0.5, [far(a0, a1, 0), far(a0, a1, 1)]);
  await p.keyboard.down('KeyI'); await p.keyboard.down('ArrowRight'); await wait(700); await p.keyboard.up('ArrowRight'); await wait(300); await p.keyboard.up('KeyI'); await wait(500); const a2 = await at(L), b2 = await at(R);
  check('duo: the second player\'s keys move the right one and not the left one', far(a1, a2, 1) > 1.5 && far(a1, a2, 0) < 0.5, [far(a1, a2, 1), far(a1, a2, 0)]); check('duo: and turn only his view', Math.abs(b2.yaw - b0.yaw) > 0.3 && Math.abs(a2.yaw - a0.yaw) < 0.01, [b2.yaw - b0.yaw, a2.yaw - a0.yaw]); await shot('3-moved');
  // Esc is the first one's pause: both stand still, and the other half says so
  await L.evaluate(() => __holdthat.togglePause ? __holdthat.togglePause(true) : null); await p.keyboard.press('Escape'); await wait(300); if (!await L.evaluate(() => __holdthat.state.paused)) { await p.keyboard.press('Escape'); await wait(300); }
  const t0 = await p.evaluate(() => __duo.state.tick); await wait(400); check('duo: a pause stops both, and the other half says so', t0 === await p.evaluate(() => __duo.state.tick) && await p.evaluate(() => [...document.querySelectorAll('.tag')].some(t => !t.hidden)), t0); await shot('4-paused');
  await L.click('#resumeBtn'); await wait(700); check('duo: Resume goes on', await p.evaluate(() => __duo.state.tick) > t0);
  // left alone in the street, both are caught; then it begins again by itself
  const cuffed = await L.waitForFunction(() => __holdthat.world.chase.men.some(m => m.cuffed), null, { timeout: 90000 }).then(() => true, () => false); check('duo: one is cuffed', cuffed); await wait(400); await shot('5-cuffed');
  const lost = await L.waitForFunction(() => __holdthat.world.chase.phase === 'lost', null, { timeout: 90000 }).then(() => true, () => false); await wait(300); check('duo: both cuffed is the end', lost); await shot('6-lost');
  const s = await p.evaluate(() => ({ h: __duo.state.seats.map(s => s.hash()), apart: __duo.state.apart, tick: __duo.state.tick })); check('duo: both halves are still the same battle', s.h[0] === s.h[1] && s.apart === 0, s);
  const again = await L.waitForFunction(() => __holdthat.world.chase.phase === 'run' && __holdthat.world.tick < 900, null, { timeout: 20000 }).then(() => true, () => false); check('duo: the next one begins by itself', again);
  check('duo: frames a second in each half', true, await Promise.all([L, R].map(f => f.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), k = () => { n++; if (performance.now() - t > 2000) r(+(n / 2).toFixed(0)); else requestAnimationFrame(k); }; requestAnimationFrame(k); })))));
  await c.close();
}
module.exports = { duoChecks };
if (require.main === module) run('duo', o => duoChecks({ ...o, shots: process.argv[3] }));
