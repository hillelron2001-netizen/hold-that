// A test room (beside/hub/room/room.mjs) against bare repositories on this disk: ours, and a fork whose main is old. No network and no Docker.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const noGit = (() => { try { execFileSync('git', ['--version'], { stdio: 'ignore' }); return false; } catch { return 'there is no git here (the image the game is built in has none)'; } })();
const dirs = [], rooms = []; after(() => { for (const r of rooms) r.kill('SIGKILL'); for (const d of dirs) fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); });
// stands for tools/try.mjs: the same rule about main, a build that is one file, and a page that says what was built
const TRY = `import fs from 'node:fs'; import http from 'node:http'; import { execFileSync } from 'node:child_process';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
export const serve = ({ port, dist }) => new Promise(r => http.createServer((q, s) => s.end(fs.readFileSync(dist + '/build.json'))).listen(port, '127.0.0.1', r));
if (process.argv[2] === 'build') { git('fetch', '--quiet', 'origin', 'main'); const n = +git('rev-list', '--count', 'HEAD..origin/main'); if (n) { console.error('this checkout is ' + n + ' commits behind main'); process.exit(2); }
  fs.mkdirSync('dist-try', { recursive: true }); fs.writeFileSync('dist-try/build.json', fs.readFileSync('what')); console.log('ok'); }
`;
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => r(port)); }); });
const until = async (f, what) => { const end = Date.now() + 20e3; for (; ;) { const v = await f(); if (v) return v; if (Date.now() > end) throw new Error(`never: ${what()}`); await new Promise(r => setTimeout(r, 50)); } };

test('a guest\'s room builds a fork\'s branch when it comes, measured against our main, and keeps the last good build up until then', { skip: process.platform !== 'linux' ? 'a room is a Linux container' : noGit }, async () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'room-')), at = n => path.join(D, n), work = at('work'), ours = at('ours.git'), fork = at('fork.git'), home = at('home'); dirs.push(D); fs.mkdirSync(home);
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = what => { fs.writeFileSync(path.join(work, 'what'), what); git('add', '.'); git('commit', '-qm', what); };
  for (const r of [ours, fork]) execFileSync('git', ['init', '-q', '--bare', '-b', 'main', r]);
  fs.mkdirSync(path.join(work, 'tools'), { recursive: true }); execFileSync('git', ['init', '-q', '-b', 'main', work]); fs.writeFileSync(path.join(work, 'tools/try.mjs'), TRY);
  fs.writeFileSync(path.join(work, 'package.json'), '{"name":"t","version":"1.0.0","type":"module"}'); fs.writeFileSync(path.join(work, 'package-lock.json'), '{"name":"t","version":"1.0.0","lockfileVersion":3,"packages":{"":{"name":"t","version":"1.0.0"}}}');
  commit('old main'); git('push', '-q', fork, 'main'); git('branch', 'old'); commit('our main'); git('push', '-q', ours, 'main', 'main:features');
  const port = await freePort(), log = () => { try { return fs.readFileSync(path.join(home, 'room.log'), 'utf8'); } catch { return ''; } }, shows = () => fetch(`http://127.0.0.1:${port}/`).then(r => r.text(), () => '');
  const start = env => { const p = spawn(process.execPath, [fileURLToPath(new URL('./room.mjs', import.meta.url))], { env: { ...process.env, HOME: home, PORT: port, REPO: ours, LOOK_MS: 150, ...env }, stdio: 'ignore', detached: true }); const r = { kill: s => { try { process.kill(-p.pid, s); } catch { } }, gone: new Promise(ok => p.on('close', ok)) }; rooms.push(r); return r; };
  const see = what => until(async () => await shows() === what, () => `"${what}" on the page. ${log()}`), said = s => until(() => log().includes(s), () => `"${s}" in ${log()}`);

  const first = start({ BRANCH: 'features' }); await see('our main'); first.kill('SIGKILL'); await first.gone;
  // the same disk, now on a fork that has no such branch yet
  start({ BRANCH: 'robot', FROM: fork }); await said('there is no branch "robot" in'); await see('our main');
  // it comes, but without what is on our main: refused, though it holds all of the fork's own
  git('checkout', '-q', 'old'); commit('robot, too old'); git('push', '-q', fork, 'HEAD:robot'); await said('1 commits behind main'); assert.equal(await shows(), 'our main');
  git('checkout', '-q', '-b', 'robot', 'main'); commit('robot'); git('push', '-q', '-f', fork, 'robot'); await see('robot');
  git('push', '-q', fork, ':robot'); await until(() => log().split('there is no branch').length === 3, log); assert.equal(await shows(), 'robot', 'a branch taken away takes nothing down');
});
test('only the guest\'s room is given a fork', () => {
  const y = fs.readFileSync(new URL('../compose.yaml', import.meta.url), 'utf8'), block = n => y.match(new RegExp(`^  ${n}:\\n((?:    .*\\n|\\s*\\n)+)`, 'm'))[1];
  assert.match(block('guest'), /FROM: "\$\{GUEST_REPO:-\}"/); assert.doesNotMatch(block('owner'), /FROM|GUEST/); assert.equal(y.split('GUEST_REPO').length, 2);
});
