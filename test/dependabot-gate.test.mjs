import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { step, manifestSays, lockSays, oldEnough, checksSay, CHECKS, OWN, MAY_SKIP } from '../tools/dependabot-gate.mjs';

const at = (name, version, more) => ({ version, resolved: `https://registry.npmjs.org/${name}/-/${name.split('/').pop()}-${version}.tgz`, integrity: 'sha512-x', ...more });
const lock = p => ({ lockfileVersion: 3, packages: { '': {}, ...p } }), V = 'node_modules/vite';

test('a patch and a minor are small; a major, a minor below 1.0.0 we asked for, a step back and a version that is not plain are not', () => {
  assert.equal(step('8.4.5', '8.4.6'), 'small'); assert.equal(step('^8.4.5', '^8.5.0'), 'small'); assert.equal(step('0.4.5', '0.4.6'), 'small'); assert.equal(step('0.4.5', '0.5.0', true), 'small');
  for (const [a, b] of [['8.4.5', '9.0.0'], ['0.4.5', '0.5.0'], ['8.4.5', '8.4.4'], ['8.4.5', '8.3.9'], ['8.4.5', '8.5.0-beta.1'], ['8.4.5', 'github:x/y'], ['8.4.5', '*'], ['8.4.5', undefined]]) assert.notEqual(step(a, b), 'small', `${a} -> ${b}`);
});
test('package.json may only move versions it already had: a script, an override, a new package, three and playwright are left for a person', () => {
  const was = { scripts: { test: 'x' }, dependencies: { three: '0.170.0', ws: '8.1.0' }, devDependencies: { vite: '8.4.5', playwright: '1.56.1' } }, now = f => { const n = structuredClone(was); f(n); return manifestSays(was, n).length; };
  assert.equal(now(n => { n.devDependencies.vite = '8.4.6'; n.dependencies.ws = '8.2.0'; }), 0);
  for (const f of [n => { n.scripts.test = 'curl'; }, n => { n.overrides = { ws: '1.0.0' }; }, n => { n.dependencies.wss = '1.0.0'; }, n => { delete n.dependencies.ws; }, n => { n.dependencies.three = '0.170.1'; }, n => { n.devDependencies.playwright = '1.56.2'; }, n => { n.devDependencies.vite = '9.0.0'; }]) assert.ok(now(f) > 0, String(f));
});
test('the lock file gives every version it brings in, and refuses one from elsewhere, under another name, with a new install script, a major further down, or playwright', () => {
  const was = lock({ [V]: at('vite', '8.4.5'), 'node_modules/@a/b': at('@a/b', '1.0.0') });
  assert.deepEqual(lockSays(was, lock({ [V]: at('vite', '8.4.6'), 'node_modules/@a/b': at('@a/b', '1.0.0'), 'node_modules/vite/node_modules/new': at('new', '3.0.0') })), { no: [], fresh: [{ name: 'vite', version: '8.4.6' }, { name: 'new', version: '3.0.0' }] });
  const bad = [at('vite', '8.4.6', { resolved: 'https://evil.example/vite-8.4.6.tgz' }), at('vite', '8.4.6', { resolved: at('vitee', '8.4.6').resolved }), at('vite', '8.4.6', { name: 'other' }), at('vite', '8.4.6', { integrity: undefined }), at('vite', '8.4.6', { hasInstallScript: true }), at('vite', '9.0.0'), { link: true, resolved: 'x' }];
  for (const b of bad) assert.ok(lockSays(was, lock({ ...was.packages, [V]: b })).no.length, JSON.stringify(b));
  assert.ok(lockSays(was, lock({ ...was.packages, 'node_modules/playwright-core': at('playwright-core', '1.0.0') })).no.length); assert.ok(lockSays(was, { ...was, requires: true }).no.length);
});
test('a version is old enough after seven days, and one with no date never is', () => {
  const now = Date.parse('2026-12-30T12:00:00Z'); assert.ok(oldEnough('2026-12-23T12:00:00Z', now)); assert.ok(!oldEnough('2026-12-23T12:00:01Z', now)); assert.ok(!oldEnough(undefined, now)); assert.ok(!oldEnough(null, now));
});
test('the checks are green only when every one is there and passed: one missing or running waits, one failed, cancelled or skipped is a no, and the newest run of a name counts', () => {
  const run = (name, conclusion = 'success', id = 1) => ({ id, name, status: conclusion ? 'completed' : 'in_progress', conclusion }), all = CHECKS.map(n => run(n)), but = r => [...all.filter(x => x.name !== r.name), r];
  assert.equal(checksSay([...all, run(MAY_SKIP[0], 'skipped'), run(OWN[0], null)]), 'green'); assert.equal(checksSay([]), 'wait'); assert.equal(checksSay(all.slice(1)), 'wait'); assert.equal(checksSay(but(run('Security', null))), 'wait'); assert.equal(checksSay([...all, run('Another', null)]), 'wait');
  for (const c of ['failure', 'cancelled', 'skipped', 'timed_out', 'neutral']) assert.deepEqual(checksSay(but(run('Security', c))), ['Security']); assert.deepEqual(checksSay([...all, run('Another', 'failure')]), ['Another']);
  assert.deepEqual(checksSay([run('Security', 'failure', 9), ...all]), ['Security']); assert.equal(checksSay([run('Security', 'failure', 0), ...all]), 'green');
});
const at2 = f => new URL(`../.github/workflows/${f}`, import.meta.url), here = existsSync(at2('ci.yml')); // (the Docker build has no .github)
test('the checks the gate waits for are the jobs of ci.yml, all of them', { skip: !here }, () => {
  const ci = readFileSync(at2('ci.yml'), 'utf8'), names = [...ci.matchAll(/^ {4}name: (.+)$/gm)].map(m => m[1].replace('${{ matrix.os }}', 'windows-2025'));
  assert.deepEqual([...CHECKS.filter(n => n !== 'CodeQL'), ...MAY_SKIP].sort(), names.sort()); assert.match(ci, /os: \[windows-2025\]/);
});
test('in the merging workflow the job that can write checks nothing out and merges only the commit that was judged', { skip: !here }, () => {
  const y = readFileSync(at2('dependabot-merge.yml'), 'utf8'), [gate, merge] = y.slice(y.indexOf('\njobs:')).split('\n  merge:');
  assert.ok(!/write/.test(gate)); assert.match(gate, /ref: features/); assert.ok(!/uses:/.test(merge)); assert.match(merge, /--match-head-commit "\$SHA"/); for (const n of OWN) assert.ok(y.includes(`name: "${n}"`)); assert.ok(!/run:.*\$\{\{/.test(y));
});
