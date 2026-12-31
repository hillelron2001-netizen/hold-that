// Two players on two computers talk: who may (server/known.mjs, server/pair.mjs), what is passed on (src/net/pairsay.js), and how loud it is (src/client/pairtalk.js). The people here are made up.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { WebSocket as Ws } from 'ws';
import { createGameServer } from '../server/app.mjs';
import { loginOf, knows, parsePeople } from '../server/known.mjs';
import { cleanSay, PAIR_SAY_MAX } from '../src/net/pairsay.js';
import { loudness, NEAR, FAR } from '../src/client/pairtalk.js';
import { sayAloud, hush } from '../src/client/aloud.js';
import { sleep } from './helpers.mjs';

const ANN = 'ann@example.com', BOB = 'bob@example.com', open = [], servers = [];
after(async () => { for (const w of open) w.terminate(); for (const s of servers) await s.close(); });
const server = async o => { const app = createGameServer({ dist: 'dist', ...o }); servers.push(app); return (await app.listen(0, '0.0.0.0')).port; };
const port = await server({ talkFor: ` ${ANN}, Bob@Example.com `, secure: () => 'https://box.example/' }), closed = await server({});
// a page's socket. as: the login the header names; from, to: the addresses the connection goes between
const page = ({ as, q = '', at = port, from, to = '127.0.0.1', more } = {}) => new Promise((ok, no) => { const ws = new Ws(`ws://${to}:${at}/ws/pair${q}`, { headers: { ...(as && { 'Tailscale-User-Login': as }), ...more }, ...(from && { localAddress: from }) }), all = [], raw = []; open.push(ws);
  const P = { all, raw, ws, send: m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), async see(f) { for (let i = 0; i < 300; i++) { const m = all.find(f); if (m) return m; await sleep(10); } throw new Error('never came: ' + JSON.stringify(all)); } };
  ws.on('message', d => { raw.push(String(d)); all.push(JSON.parse(d)); }); ws.on('open', () => ok(P)); ws.on('error', no); });
const pair = async (a, b) => { const A = await page(a), c = (await A.see(m => m.t === 'you')).code, B = await page({ ...b, q: '?code=' + c }); await A.see(m => m.both); await B.see(m => m.both); return [A, B, c]; };
// what of `words` reached B: a message sent after it has come, so it is not that it is late
const reached = async (A, B, words) => { A.send(words); A.send({ t: 'after' }); await B.see(m => m.t === 'after'); return B.all.filter(m => m.t === 'say'); };
const offered = P => P.all.some(m => 'talk' in m || 'https' in m);

test('two people the host knows are told that they may talk, and the words of one reach the other', async () => {
  const [A, B] = await pair({ as: ANN }, { as: 'BOB@example.com' }); for (const P of [A, B]) assert.deepEqual([P.all.find(m => m.both).talk, P.all.find(m => m.both).https], [true, 'https://box.example/']);
  assert.deepEqual(await reached(A, B, { t: 'say', text: 'come  here\n', by: 'x' }), [{ t: 'say', text: 'come here' }]);
});
test('with one stranger in it nobody is told and no word passes, in either direction, however it is written', async () => {
  for (const [a, b] of [[{ as: ANN }, {}], [{}, { as: BOB }], [{}, {}], [{ as: ANN }, { as: 'eve@example.com' }], [{ as: ANN }, { as: `${ANN}, ${BOB}` }]]) {
    const [A, B] = await pair(a, b); assert.ok(!offered(A) && !offered(B)); assert.deepEqual(await reached(A, B, { t: 'say', text: 'hello' }), []); assert.deepEqual(await reached(B, A, '{"\\u0074":"\\u0073ay","text":"hello"}'), []); assert.deepEqual(await reached(B, A, '{ "t" : "x", "t" : "say","text":"hello"}'), []);
  }
});
test('a server with no list knows nobody, whatever the header says', async () => { const [A, B] = await pair({ as: ANN, at: closed }, { as: BOB, at: closed }); assert.ok(!offered(A) && !offered(B)); assert.deepEqual(await reached(A, B, { t: 'say', text: 'hello' }), []); });
test('the header is not believed from another address than this machine\'s own, nor through a funnel', async () => {
  for (const forged of [{ as: BOB, from: '127.0.0.2' }, { as: BOB, more: { 'Tailscale-Funnel-Request': '?1' } }, { as: BOB, from: '127.0.0.2', more: { 'X-Forwarded-For': '127.0.0.1' } }]) { const [A, B] = await pair({ as: ANN }, forged); assert.ok(!offered(A) && !offered(B)); assert.deepEqual(await reached(B, A, { t: 'say', text: 'hello' }), []); }
  const req = (remoteAddress, localAddress, l = ANN) => ({ socket: { remoteAddress, localAddress }, headers: { 'tailscale-user-login': l } }), known = knows(parsePeople(ANN));
  assert.equal(loginOf(req('::ffff:100.64.0.1', '100.64.0.1')), ANN); assert.ok(known(req('127.0.0.1', '::ffff:127.0.0.1'))); assert.ok(!known(req('100.64.0.2', '100.64.0.1'))); assert.ok(!known(req('172.18.0.1', '172.18.0.2'))); assert.ok(!known(req(undefined, undefined)));
});
const mine = Object.values(os.networkInterfaces()).flat().find(a => a.family === 'IPv4' && !a.internal);
test('a connection this machine makes to its own outside address, as serve does for a page on it, comes from that same address', { skip: !mine }, async () => { const [A, B] = await pair({ as: ANN, to: mine.address }, { as: BOB, to: mine.address }); assert.ok(offered(A) && offered(B)); });
test('one who comes back to his seat without the login may not talk any more', async () => {
  const [A, B, code] = await pair({ as: ANN }, { as: BOB }), key = B.all.find(m => m.t === 'you').key; A.all.length = 0; const C = await page({ q: `?code=${code}&key=${key}` }); await C.see(m => m.both); await A.see(m => m.both); assert.ok(!offered(C) && !offered(A)); assert.deepEqual(await reached(C, A, { t: 'say', text: 'hello' }), []);
});
test('too long is cut, and what is not text is not passed on', async () => {
  const [A, B] = await pair({ as: ANN }, { as: BOB }); for (const text of [undefined, 7, ['hi'], { a: 1 }, '', ' \n ', '...']) A.send({ t: 'say', text }); const got = await reached(A, B, { t: 'say', text: 'a'.repeat(5000) }); assert.deepEqual(got.map(m => m.text.length), [PAIR_SAY_MAX]);
});
test('every other message arrives exactly as it was sent', async () => {
  const [A, B] = await pair({ as: ANN }, {}), odd = ['{"t":"c",  "n":1.0}', '{"t":"start","cfg":"{\\"say\\":1}","x":"\\u0061"}', '{"t":"play","play":"say"}', '"say"', 'null', '{"t":"end"}']; for (const m of odd) A.send(m); await B.see(m => m && m.t === 'end'); assert.deepEqual(B.raw.slice(-odd.length), odd);
});
test('the words are cleaned of signs and unseen characters, and keep any language', () => {
  assert.equal(cleanSay("  Don't\u0000 <b>go</b>\u202e there! "), "Don't b go /b there!"); assert.equal(cleanSay('בוא לכאן'), 'בוא לכאן'); assert.equal(cleanSay('é'.repeat(300)).length, PAIR_SAY_MAX); assert.equal(cleanSay(null), '');
});
test('a friend is as loud as can be within four metres, quieter with every step, and not heard from sixty', () => {
  assert.deepEqual([0, NEAR, FAR, 500, NaN].map(loudness), [1, 1, 0, 0, 0]); for (let d = NEAR; d < FAR; d++) assert.ok(loudness(d) > loudness(d + 1)); assert.ok(loudness(20) > 0.4 && loudness(20) < 0.6);
});
test('a friend\'s words are not cut short by the police, and the next of them waits its turn', () => {
  const did = []; globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } }; globalThis.speechSynthesis = { getVoices: () => [{ name: 'David', lang: 'en-US', localService: true }], cancel: () => did.push('cut'), speak: u => did.push(u) };
  try { sayAloud('Stop!'); assert.ok(sayAloud('come here', { keep: true })); assert.equal(sayAloud('Stop!'), false); hush(); assert.ok(sayAloud('quick', { keep: true })); assert.deepEqual(did.map(u => u.text || u), ['cut', 'Stop!', 'cut', 'come here', 'quick']); did[3].onend(); assert.equal(sayAloud('Stop!'), false); did[4].onend(); assert.ok(sayAloud('Stop!')); } finally { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; }
});
