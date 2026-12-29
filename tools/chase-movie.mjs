// The whole chase as a film with its sound, at true speed: node tools/chase-movie.mjs <url> [--out dir] [--views first,third] [--size 1280x720] [--fps 30] [--most 150] [--sound]
// <url>: a server of your own with this build (never the live one). He runs down the street, is taken, driven in and thrown in the cell, and there he throws a rope at the guard. The page's clock is held and stepped
// a frame at a time, so it plays at true speed however long a frame took to draw. Every call the page makes for a sound is noted with its moment in the film; afterwards a second page makes the same calls at
// the same moments and computes what they sound like, so sound and picture fall together. (What the police say is the browser's own voice, which cannot be recorded: in the film it is only written.) Writes chase-<view>.mp4 and chase-<view>.jpg (a picture every few seconds, to read).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; }, url = argv[0], out = path.resolve(opt('--out', path.join(os.tmpdir(), 'hold-that-movie'))), views = opt('--views', 'first,third').split(','), [W, H] = opt('--size', '1280x720').split('x').map(Number), FPS = +opt('--fps', 30), most = +opt('--most', 150);
const need = createRequire(import.meta.url), { launch, flownPlayers, wait } = need('./e2e-lib.cjs'), { holdClock } = need('./clip.cjs'), ff = a => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
fs.mkdirSync(out, { recursive: true }); const br = await launch(); flownPlayers(br);
const open = async clock => { const c = await br.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(180000); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'error' && m.text().startsWith('frame:')) console.log('ERR', m.text().slice(0, 300)); }); if (clock) await p.clock.install(); await p.goto(url); await p.waitForFunction(() => window.__holdthat, null, { polling: 250 }); return { c, p }; };
// the same calls again on a page of its own whose sound is computed and not played: each call falls on its own moment of the film however busy the machine is (played and recorded in real time a third of it was lost). Writes a WAV
async function voice(sounds, secs, to) {
  const c = await br.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(900000); p.on('pageerror', e => console.log('ERR', e.message));
  await p.addInitScript(secs => { const Off = window.OfflineAudioContext; let one = null; const make = function () { if (one) return one; one = new Off(2, Math.ceil(secs * 48000), 48000); window.__off = one; window.__go = Off.prototype.resume.bind(one); one.resume = () => Promise.resolve(); one.close = () => Promise.resolve(); return one; }; window.AudioContext = window.webkitAudioContext = make; }, secs);
  await p.goto(url); await p.waitForFunction(() => window.__holdthat, null, { polling: 250 });
  const n = await p.evaluate(async ([list, secs]) => {
    const h = __holdthat, A = h.Audio; h.setManual(true); h.SET.music = 0; A.init(); A.applyVolumes(); const c = window.__off, Q = 128 / 48000, at = new Map(); if (!c) return 0;
    for (const s of list) { const k = Math.max(1, Math.round(s[0] / 1000 / Q / 4) * 4); if (k * Q < secs - 0.05) { if (!at.has(k)) at.set(k, []); at.get(k).push(s); } }
    performance.now = () => c.currentTime * 1000 + 10000; /* (what spaces its own sounds by the clock goes by the film's) */ let bad = 0;
    for (const [k, calls] of at) c.suspend(k * Q).then(() => { for (const s of calls) try { A[s[1]](...s[2]); } catch { bad++; } window.__go(); });
    const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = window.__wav = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } if (bad) console.log(bad + ' calls failed'); return o.length; }, [sounds, secs]);
  if (!n) { await c.close(); return null; } const parts = [], STEP = 1 << 21; for (let i = 0; i < n; i += STEP) parts.push(Buffer.from(await p.evaluate(([i, m]) => { const u = new Uint8Array(__wav.buffer, i * 2, Math.min(m, __wav.length - i) * 2); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); }, [i, STEP]), 'base64'));
  await c.close(); const d = Buffer.concat(parts), H = Buffer.alloc(44); H.write('RIFF', 0); H.writeUInt32LE(36 + d.length, 4); H.write('WAVEfmt ', 8); H.writeUInt32LE(16, 16); H.writeUInt16LE(1, 20); H.writeUInt16LE(2, 22); H.writeUInt32LE(48000, 24); H.writeUInt32LE(192000, 28); H.writeUInt16LE(4, 32); H.writeUInt16LE(16, 34); H.write('data', 36); H.writeUInt32LE(d.length, 40); fs.writeFileSync(to, Buffer.concat([H, d])); console.log('sound: ' + (d.length / 192000).toFixed(2) + ' s for ' + secs.toFixed(2) + ' s of picture'); return to;
}
const SOUND = ['-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k'];
// --sound: the films in --out are kept, and only their sound is recorded again
if (argv.includes('--sound')) { for (const v of views) { const mp4 = path.join(out, 'chase-' + v + '.mp4'), secs = +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=duration', '-of', 'csv=p=0', mp4]); const snd = await voice(JSON.parse(fs.readFileSync(path.join(out, 'sounds-' + v + '.json'))), secs, path.join(out, 'sound-' + v + '.wav')); if (snd) { ff(['-i', mp4, '-i', snd, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...SOUND, '-t', String(secs), '-movflags', '+faststart', mp4 + '.new.mp4']); fs.renameSync(mp4 + '.new.mp4', mp4); } console.log(mp4); } await br.close(); process.exit(0); }
for (const v of views) {
  const dir = path.join(out, 'frames-' + v); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const { c, p } = await open(true); await p.clock.runFor(3000);
  await p.evaluate(t => { const h = __holdthat; h.GFX.auto = false; h.applyQuality(h.QUALITY.length - 1, 'film'); Object.assign(h.SET, { third: t, fov: 68, comic: 0, music: 0 }); document.getElementById('chaseBtn').click(); }, v === 'third' ? 1 : 0);
  await p.clock.runFor(800); await p.mouse.click(W / 2, H / 2); await p.clock.runFor(300); await p.evaluate(() => __holdthat.setManual(true)); await p.addStyleTag({ content: '#lockhint,#hint{display:none!important}' }); await holdClock(p, FPS);
  await p.evaluate(() => { const A = __holdthat.Audio, S = window.__sounds = []; window.__at = 0; for (const k of Object.keys(A)) { const d = Object.getOwnPropertyDescriptor(A, k); if (d.get || typeof A[k] !== 'function' || ['tap', 'untap', 'init', 'hear', 'health', 'sfxLevel', 'outLevel', 'applyVolumes'].includes(k)) continue; const f = A[k]; let deep = false; A[k] = (...a) => { if (!deep) try { S.push([window.__f0 === undefined ? 0 : performance.now() - window.__f0, k, JSON.parse(JSON.stringify(a))]); } catch { } deep = true; try { return f(...a); } finally { deep = false; } }; } window.__f0 = performance.now(); __holdthat.setManual(false); });
  await p.keyboard.down('KeyW'); await p.keyboard.down('ShiftLeft'); let n = 0, runs = true, key = 0, wait2 = 0, ended = 0, was = ''; const T0 = Date.now();
  for (; n < most * FPS; n++) {
    await p.clock.runFor(1000 / FPS); await p.screenshot({ path: path.join(dir, String(n).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 90 });
    const s = await p.evaluate(() => { const C = __holdthat.world.chase, m = __holdthat.player, g = C.guard; return { k: C.stage || (C.angry ? 'cell-' + C.angry : C.phase), hands: C.hands, dx: g ? g.pos.x - m.pos.x : 99, tick: __holdthat.world.tick }; });
    if (s.k !== was) { console.log(v, (n / FPS).toFixed(1) + ' s', s.k, 'tick', s.tick); was = s.k; }
    if (runs && (s.k !== 'run' || n > 24 * FPS)) { runs = false; await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft'); }
    // in the cell, once the guard has had his word: he turns to him and throws a rope
    if (s.k === 'jail' && s.hands) { wait2++; if (wait2 > 10 * FPS && Math.abs(s.dx) < 4 || key) { await p.evaluate(() => { const h = __holdthat, g = h.world.chase.guard, V = h.THREE.Vector3, d = new V().subVectors(g.pos, h.camera.getWorldPosition(new V())), yaw = Math.atan2(-d.x, -d.z), e = new h.THREE.Euler().setFromQuaternion(h.P.bodyQ, 'YXZ'); let q = yaw - e.y; q -= Math.round(q / 6.28318) * 6.28318; h.P.bodyQ.setFromAxisAngle(new V(0, 1, 0), e.y + q * 0.35); h.P.pitch += (Math.atan2(d.y, Math.hypot(d.x, d.z)) - h.P.pitch) * 0.35; }); key++; if (key === 14) await p.keyboard.down('KeyE'); if (key === 26) { await p.keyboard.up('KeyE'); key = 0; wait2 = 9.8 * FPS; } } }
    else if (key) { await p.keyboard.up('KeyE'); key = 0; }
    if (s.k === 'jail' && !s.hands && ++ended > 14 * FPS) break; if (n % 300 === 0) console.log(v, n, 'frames', Math.round((Date.now() - T0) / 1000) + ' s');
  }
  const sounds = await p.evaluate(() => window.__sounds), secs = n / FPS; fs.writeFileSync(path.join(out, 'sounds-' + v + '.json'), JSON.stringify(sounds)); await c.close(); console.log(v, secs.toFixed(1) + ' s,', sounds.length, 'sound calls');
  const mp4 = path.join(out, 'chase-' + v + '.mp4'), pic = ['-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg')], snd = await voice(sounds, secs, path.join(out, 'sound-' + v + '.wav')); if (!snd) console.log(v, 'no sound could be recorded');
  ff([...pic, ...(snd ? ['-i', snd, ...SOUND] : []), '-c:v', 'libx264', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-crf', '21', '-t', String(secs), '-movflags', '+faststart', mp4]);
  ff([...pic, '-vf', `select='not(mod(n\\,${Math.max(1, Math.floor(n / 40))}))',scale=480:-1,tile=5x8`, '-frames:v', '1', '-q:v', '4', path.join(out, 'chase-' + v + '.jpg')]); fs.rmSync(dir, { recursive: true, force: true }); console.log(mp4);
}
await br.close(); process.exit(0);
