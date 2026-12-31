// Keeps a test room on a branch of GitHub: looks once a minute, builds what is new, serves it. A build that fails leaves the last good one up.
// The branch is the first line of ~/branch, else BRANCH, in FROM (somebody's fork), else in REPO. REPO is ours, and it is REPO's main that a branch must hold,
// whatever the fork's own main is: so REPO is the checkout's `origin` (tools/try.mjs measures against that) and the branch comes from a second remote, `room`.
// A branch that is not there yet is no fault: what was built last stays up, and the room looks again. The checkout it builds (~/.hub/checkout) is its own: nobody works in it.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { HOME, PORT, REPO, BRANCH } = process.env, FROM = process.env.FROM || REPO, EVERY = +process.env.LOOK_MS || 60e3, ROOT = path.join(HOME, '.hub/checkout'), TRY = path.join(HOME, 'try'), DONE = path.join(HOME, '.hub/built'), LOG = path.join(HOME, 'room.log');
const say = s => { const l = `${new Date().toISOString().slice(0, 19)}Z ${s}`; console.log(l); try { if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1e6) fs.renameSync(LOG, LOG + '.old'); fs.appendFileSync(LOG, l + '\n'); } catch { } };
const read = f => { try { return fs.readFileSync(f, 'utf8').trim(); } catch { return ''; } };
const run = (cmd, args, cwd = ROOT, mins = 10) => new Promise((ok, no) => {
  let out = ''; const p = spawn(cmd, args, { cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }), t = setTimeout(() => p.kill('SIGKILL'), mins * 60e3);
  for (const s of [p.stdout, p.stderr]) s.on('data', d => { out = (out + d).slice(-4000); });
  p.on('error', no); p.on('close', c => { clearTimeout(t); c === 0 ? ok(out.trim()) : no(new Error(`${cmd} ${args[0]}: ${out.trim().split('\n').slice(-6).join(' | ') || 'stopped'}`)); });
});

// while there is no build to serve, the port says why
let why = 'getting the game from GitHub', page = null, stand = null, last = '';
const standIn = on => { if (on && !stand) { stand = http.createServer((q, r) => { r.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'refresh': '10' }); r.end(`This room has nothing to play yet: ${why}\n`); }); stand.on('error', () => { stand = null; }); stand.listen(+PORT, '0.0.0.0'); }
  else if (!on && stand) { const s = stand; stand = null; s.closeAllConnections(); return new Promise(r => s.close(r)); } };
async function open() {
  await standIn(false); if (page) { const p = page; page = null; await new Promise(r => { p.once('close', r); p.kill('SIGTERM'); setTimeout(() => p.kill('SIGKILL'), 3000).unref(); }); }
  const p = page = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), ROOT, PORT, TRY], { cwd: ROOT, stdio: 'inherit' });
  p.on('close', c => { if (page !== p) return; page = null; say(`the page's server stopped (${c}); again in 5 s`); setTimeout(() => { if (!page) open(); }, 5000); });
}

async function look() {
  const branch = read(path.join(HOME, 'branch')).split('\n')[0].trim() || BRANCH;
  if (!/^[\w][\w./-]*$/.test(branch)) throw new Error(`"${branch}" is not a branch's name`);
  if (!fs.existsSync(path.join(ROOT, '.git'))) { fs.rmSync(ROOT, { recursive: true, force: true }); await run('git', ['clone', '--quiet', '--no-checkout', REPO, ROOT], HOME); }
  // the addresses are set at every look, so a checkout made before FROM or REPO changed moves to the new ones
  await run('git', ['config', 'remote.origin.url', REPO]); await run('git', ['config', 'remote.room.url', FROM]);
  await run('git', ['fetch', '--quiet', '--prune', 'origin', '+refs/heads/*:refs/remotes/origin/*']); await run('git', ['fetch', '--quiet', '--prune', '--no-tags', 'room', '+refs/heads/*:refs/remotes/room/*']);
  const want = await run('git', ['rev-parse', '--verify', `refs/remotes/room/${branch}^{commit}`]).catch(() => { throw new Error(`there is no branch "${branch}" in ${FROM} yet`); }), key = `${branch} ${want} ${await run('git', ['rev-parse', 'refs/remotes/origin/main'])}`;
  if (key === last) return; // tried already: built, or failed and still the same code
  if (read(DONE) === key && fs.existsSync(path.join(ROOT, 'dist-try/build.json'))) { last = key; return page || open(); }
  why = `building ${branch} ${want.slice(0, 8)}`; say(why);
  const lock = read(path.join(ROOT, 'package-lock.json')); await run('git', ['checkout', '--quiet', '--force', '--detach', want]);
  if (lock !== read(path.join(ROOT, 'package-lock.json')) || !fs.existsSync(path.join(ROOT, 'node_modules/.package-lock.json'))) await run('npm', ['ci', '--no-audit', '--no-fund']);
  last = key; // from here a failure is the code's own, and the same code is not built again
  const id = await run(process.execPath, ['tools/try.mjs', 'build', '--note', `${branch}: ${await run('git', ['log', '-1', '--format=%s'])}`.slice(0, 160)]);
  fs.writeFileSync(DONE, key); say(`built ${branch} ${want.slice(0, 8)}: ${id.split('\n').pop()}`); await open();
}

fs.mkdirSync(TRY, { recursive: true }); standIn(true);
// what was built last is up at once, before GitHub is asked
if (read(DONE) && fs.existsSync(path.join(ROOT, 'dist-try/build.json'))) await open();
for (let before = ''; ; await new Promise(r => setTimeout(r, EVERY))) try {
  // its network was made again and this one is dead: started again, it joins the new one
  if (!fs.readdirSync('/sys/class/net').some(n => n !== 'lo')) { say('no network: starting again'); process.exit(1); }
  await look(); before = ''; } catch (e) { why = e.message; if (why !== before) say(`not built: ${why}`); before = why; }
