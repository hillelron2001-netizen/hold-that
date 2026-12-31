#!/usr/bin/env node
// How long a soldier's sword is drawn, guard to point, in every tick of a cut, as others see it: the point is always where the rules have it, so a hand the arm cannot bring that far makes the blade longer than it is at rest.
//   node tools/sword-length.cjs <url> [pictures' folder]     the longsword and the sword before it; metres. With a folder: a picture of each cut at its longest, from the side
const path = require('node:path'), { frames } = require('./e2e-lib.cjs');
const ready = page => page.waitForFunction(() => window.__holdthat && __holdthat.state.mode === 'title', null, { polling: 250, timeout: 90000 });
async function lengths({ browser, url, check, watch }, dir = process.argv[3]) {
  const { GAME_GUNS } = await import('../src/sim/index.js'), ctx = await browser.newContext({ viewport: { width: 800, height: 450 } }), page = await ctx.newPage(); watch(page);
  await page.addInitScript(() => { Element.prototype.requestPointerLock = function () { return Promise.reject(new Error('refused here')); }; }); await page.goto(url); await ready(page); await page.mouse.move(400, 225);
  const step = async () => { await page.evaluate(() => __holdthat.step(1)); await frames(page, 1); };
  for (const long of [false, true]) for (const [way, key] of [['none', null], ['right', 'KeyD'], ['up', 'KeyS']]) {
    await page.evaluate(({ long, guns }) => { const h = __holdthat; h.sandbox.load({ id: 'len', title: 'len', group: 'x', world: { battle: 'duel', map: 'steel', arms: 'all', crouch: true, freeHands: true, handgun: true, ...guns, longsword: long, seats: [0], sandbox: true }, tick: 60, ops: { 60: [{ op: 'set', id: 0, at: [0, 14, 0] }, { op: 'set', id: 1, at: [0, 14, -40], face: [0, 0, 1], puppet: true }] }, setup: null }); h.setManual(true); h.P.dragLook = true; h.P.bodyQ.identity(); h.P.pitch = 0; h.drawSlot(2); }, { long, guns: GAME_GUNS });
    for (let i = 0; i < 40; i++) await step();
    await page.evaluate(() => { const h = __holdthat, s = h.player, M = window.__len = { rest: 0, cut: [] }; h.freecam([s.pos.x - 2.6, s.pos.y + 0.7, s.pos.z - 1.4], s.pos.toArray(), [0, 1, 0]);
      h.onDraw(() => { const d = h.drawnBlade(s.id); if (!d) return; const l = +d.tip.distanceTo(d.from).toFixed(3); if (s.arc && s.arc.out) M.cut.push(l); else if (!M.cut.length) M.rest = l; }); });
    await step(); if (key) await page.keyboard.down(key); await step(); await page.mouse.down(); await step(); await page.mouse.up(); let most = 0;
    for (let i = 0; i < 40; i++) { await step(); const n = await page.evaluate(() => Math.max(0, ...window.__len.cut.slice(-1))); if (dir && n > most) { most = n; await page.screenshot({ path: path.join(dir, `length-${long ? 'long' : 'before'}-${way}.png`) }); } }
    if (key) await page.keyboard.up(key); const m = await page.evaluate(() => { __holdthat.onDraw(null); __holdthat.freecam(null); return window.__len; }), top = Math.max(...m.cut);
    check(`${long ? 'longsword' : 'before'}, keys ${way}: at rest ${m.rest} m, in the cut ${Math.min(...m.cut)} to ${top} m (${Math.round((top / m.rest - 1) * 100)}% longer)`, m.cut.length > 3, m.cut.join(' '));
  }
  await ctx.close();
}
module.exports = { lengths };
if (require.main === module) require('./e2e-lib.cjs').run('length', lengths, { quality: 0 });
