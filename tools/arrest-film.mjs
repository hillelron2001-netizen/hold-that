// The whole arrest, filmed as the player sees it: node tools/arrest-film.mjs <url> [--out dir] [--views first,third] [--step 20] [--stages all|pin,march] [--size 960x480] [--cols 4] [--max 5000] [--fight 0|1]
// <url>: a server of your own with this build (never the live one). He stands and is taken: the same chase is stepped once for each view, a picture every --step ticks, in sheets with the stage under each,
// and every line a policeman says in says.txt. --stages: only these are photographed. --fight 1: he pulls against them all the way. --jail n: ticks of the cell after he is thrown in (default 300)
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; }, url = argv[0], out = path.resolve(opt('--out', path.join(os.tmpdir(), 'hold-that-arrest'))), views = opt('--views', 'first,third').split(','), step = +opt('--step', 20), stages = opt('--stages', 'all'), [W, H] = opt('--size', '960x480').split('x').map(Number), cols = +opt('--cols', 4), max = +opt('--max', 5000), jail = +opt('--jail', 300), fight = opt('--fight', '0') === '1';
const { launch, flownPlayers, frames, wait } = createRequire(import.meta.url)('./e2e-lib.cjs');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const br = await launch(); flownPlayers(br); const says = [];
for (const v of views) {
  const c = await br.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', v, e.message.slice(0, 300))); let threw = false; p.on('console', m => { if (!threw && m.type() === 'error' && m.text().startsWith('frame:')) { threw = true; console.log('ERR', v, m.text().slice(0, 400)); } }); /* (a frame that throws is caught by the page and only said) */
  await p.goto(url); await p.waitForFunction(() => window.__holdthat, null, { timeout: 60000 }); await wait(2000);
  await p.evaluate(t => { const h = __holdthat; h.SET.third = t; h.SET.fov = 68; h.SET.comic = 0; window.__said = []; document.getElementById('chaseBtn').click(); }, v === 'third' ? 1 : 0); await wait(1200); await p.mouse.click(W / 2, H / 2); await wait(300);
  await p.evaluate(() => { const h = __holdthat; h.setManual(true); h.tap && h.tap((w, k) => { if (k) for (const e of w.events) if (e.type === 'chase' && e.what !== 'stage') window.__said.push(w.tick + ' ' + (w.chase.stage || w.chase.phase) + ' ' + e.what + (e.k ? ' ' + e.k : '')); }); }); if (fight) await p.keyboard.down('KeyW');
  const shots = []; let was = '', after = 0, last = '';
  for (let t = 0; t < max; t += step) {
    const k = await p.evaluate(n => { __holdthat.step(n); const C = __holdthat.world.chase; return C.stage || (C.angry ? 'jail-' + C.angry : C.phase); }, step), near = await p.evaluate(() => { const w = __holdthat.world, m = w.pilots[0].soldier; return Math.min(99, ...w.chase.cops.filter(s => !s.dormant).map(s => s.pos.distanceTo(m.pos))); });
    if (k === 'jail' && (after += step) > jail) break; if (stages !== 'all' ? !stages.split(',').includes(k) : k === 'run' && near > 14 && was === 'run') { was = k; continue; } was = k;
    await frames(p, 2); const f = path.join(out, v + '-' + String(shots.length).padStart(3, '0') + '-' + k + '.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 82 }); const say = await p.evaluate(() => { const e = document.getElementById('copSay'); return e && !e.hidden ? e.textContent : ''; }); if (say && say !== last) says.push(v + ' ' + k + ': ' + say); last = say; shots.push([f, k + ' ' + t]);
  }
  says.push(v + ' events: ' + (await p.evaluate(() => window.__said.join(' | ')))); await c.close();
  const per = cols * 5; for (let i = 0; i * per < shots.length; i++) execFileSync('montage', [...shots.slice(i * per, (i + 1) * per).flatMap(([f, l]) => ['-label', l, f]), '-tile', cols + 'x', '-geometry', Math.round(1920 / cols) + 'x+3+3', '-pointsize', '15', path.join(out, 'sheet-' + v + '-' + i + '.jpg')]); console.log(v, shots.length);
}
await br.close(); fs.writeFileSync(path.join(out, 'says.txt'), says.join('\n') + '\n'); console.log(says.join('\n')); console.log(out); process.exit(0);
