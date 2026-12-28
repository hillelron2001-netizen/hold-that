// The game and what stands beside it (beside/): one door on each side, and a server that runs with the door shut.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { wsClient } from './helpers.mjs';

// (the test room comes in through main.js, in a build of its own)
const TRY = "if (import.meta.env.VITE_TRY && !LAB_ASKS && !DUO) import('../../beside/testroom/tryroom.js')";
const root = fileURLToPath(new URL('..', import.meta.url)), DOORS = ['src/client/beside.js', 'server/beside.mjs'];
// `from`, `import`, `import()`, `new URL()` or `require()` of an address with a folder named beside in it
const INTO = /(?:\bfrom|\bimport|\bURL|\brequire)\s*\(?\s*['"`][^'"`]*\bbeside\//;

test('only the two doors of the game import from beside/, but for the test room in its own build', () => {
  assert.ok(INTO.test("import { x } from '../../beside/services/client.js';") && INTO.test("await import('../beside/services/server.mjs')") && !INTO.test("import { openServices } from './beside.mjs';"));
  const files = ['src', 'server'].flatMap(d => fs.readdirSync(path.join(root, d), { recursive: true }).map(f => path.join(d, f).split(path.sep).join('/'))).filter(f => /\.(m?js|cjs|html)$/.test(f));
  assert.ok(fs.readFileSync(path.join(root, 'src/client/main.js'), 'utf8').includes(TRY));
  for (const d of DOORS) assert.doesNotMatch(fs.readFileSync(path.join(root, d), 'utf8'), /beside\/(lab|testroom|agents|shops)\//, d);
  assert.deepEqual(files.filter(f => INTO.test(fs.readFileSync(path.join(root, f), 'utf8').replace(TRY, ''))).sort(), [...DOORS].sort());
});

test('a server with BESIDE=0 starts, says the services are off, answers 404 for them, and serves a room', async () => {
  const p = spawn(process.execPath, ['server/serve.mjs'], { cwd: root, env: { ...process.env, BESIDE: '0', PORT: '0', HOST: '127.0.0.1', BOARD_DIR: 'never-made', INBOX_DIR: 'never-made', JOURNEY_DIR: 'never-made', STATUS_TOKEN: 'a-token-long-enough-to-count' } });
  try {
    let said = ''; const port = await new Promise((ok, no) => { p.stdout.on('data', d => { said += d; const m = /:(\d+)\//.exec(said); if (m) ok(+m[1]); }); p.on('exit', c => no(new Error(`it ended with ${c}: ${said}`))); });
    const at = `http://127.0.0.1:${port}`, info = await (await fetch(at + '/api/info')).json();
    assert.deepEqual([info.multiplayer, info.board, info.inbox, info.journey, info.extras], [true, false, false, false, false]);
    for (const [url, method] of [['/api/board', 'GET'], ['/api/board', 'POST'], ['/api/board/voice', 'POST'], ['/api/report', 'POST'], ['/api/journey', 'POST'], ['/api/setup', 'GET'], ['/api/status?token=a-token-long-enough-to-count', 'GET'], ['/status', 'GET'], ['/x/unlock', 'POST']]) assert.equal((await fetch(at + url, { method })).status, 404, `${method} ${url}`);
    const c = wsClient(port); await c.open; c.send({ t: 'hello', name: 'Ann' }); await c.next(m => m.t === 'welcome'); c.send({ t: 'create' }); assert.match((await c.next(m => m.t === 'room')).code, /^[A-Z]{4}$/); c.close();
    assert.ok(!fs.existsSync(path.join(root, 'never-made')));
  } finally { p.kill(); }
});