// The agents' mail (beside/hub/mail): who is let in and who is refused, that nothing is lost on a double read, two readers, the limits, and a restart.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { Box } from './box.mjs';
import { door, served, own, settings } from './server.mjs';

const NAMES = ['orchestrator', 'hillel-gemini'], HOST = 'mail.example:8791', PEOPLE = { 'hillel@github': 'hillel-gemini' }, open = [], dirs = [];
after(() => { for (const s of open) { s.closeAllConnections(); s.close(); } for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const folder = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mail-')); dirs.push(d); return d; };
const box = (o = {}) => new Box({ dir: folder(), names: NAMES, ...o });
const up = async (b, who, hosts, o = {}) => { const s = door({ box: b, who, hosts: () => hosts, log: () => { }, ...o }); open.push(s); await new Promise(r => s.listen(0, '127.0.0.1', r)); return s.address().port; };
const HELLO = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'mail_who', arguments: {} } });
const call = (port, headers, { method = 'POST', url = '/mcp', body = HELLO } = {}) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, method, path: url, headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', host: HOST, ...headers } }, res => { let t = ''; res.on('data', d => { t += d; }); res.on('end', () => ok({ status: res.statusCode, text: t })); }); r.on('error', no); r.end(method === 'GET' ? undefined : body); });
const said = r => JSON.parse(JSON.parse(r.text).result.content[0].text);
const L = l => ({ 'tailscale-user-login': l });

test('the served door lets in a listed login only, under the name on the list and not one the caller gives', async () => {
  const port = await up(box(), served(PEOPLE), [HOST]);
  const r = await call(port, L('hillel@github')); assert.equal(r.status, 200); assert.equal(said(r).you, 'hillel-gemini');
  assert.equal((await call(port, L('Hillel@GitHub'))).status, 200, 'a login is the same in capitals');
  for (const [why, h] of [['no header, as a tagged machine', {}], ['another login', L('omer@github')], ['an empty one', L('')], ['two logins in one header', L('hillel@github, omer@github')], ['the header twice', { 'tailscale-user-login': ['omer@github', 'hillel@github'] }],
    ['our own name', L('orchestrator')], ['a name of the language', L('constructor')], ['the open internet', { ...L('hillel@github'), 'tailscale-funnel-request': '?1' }]]) assert.equal((await call(port, h)).status, 403, why);
});
test('our own door is one name, and shut to whoever a proxy brings', async () => {
  const port = await up(box(), own('orchestrator'), ['127.0.0.1:8792']), host = { host: '127.0.0.1:8792' };
  assert.equal(said(await call(port, host)).you, 'orchestrator');
  for (const h of [L('hillel@github'), { 'x-forwarded-for': '100.81.0.1' }, { 'x-forwarded-proto': 'https' }, { forwarded: 'for=1' }]) assert.equal((await call(port, { ...host, ...h })).status, 403, JSON.stringify(h));
});
test('a strange Host name, a web page, another path, a GET and a body too big are refused', async () => {
  const port = await up(box(), served(PEOPLE), [HOST]), h = L('hillel@github');
  assert.equal((await call(port, { ...h, host: 'evil.example' })).status, 403);
  for (const w of [{ origin: 'https://evil.example' }, { origin: `https://${HOST}` }, { 'sec-fetch-site': 'same-origin' }]) assert.equal((await call(port, { ...h, ...w })).status, 403, JSON.stringify(w));
  assert.equal((await call(port, { ...h, 'sec-fetch-mode': 'cors' })).status, 200, 'what Node\'s fetch sends by itself is no web page');
  assert.equal((await call(port, h, { url: '/' })).status, 404); assert.equal((await call(port, h, { method: 'GET' })).status, 405);
  assert.equal((await call(port, h, { body: 'x'.repeat(200e3) })).status, 413); assert.equal((await call(port, h, { body: '{' })).status, 400); assert.equal((await call(port, h, { body: `[${HELLO}]` })).status, 400);
});
test('calls are limited for each name', async () => {
  const port = await up(box(), served(PEOPLE), [HOST], { perMinute: 3 }), h = L('hillel@github');
  for (let i = 0; i < 3; i++) assert.equal((await call(port, h)).status, 200); assert.equal((await call(port, h)).status, 429);
});
test('a message read twice is there twice, until its reader is done with it', () => {
  const b = box(); b.send('hillel-gemini', { to: 'orchestrator', subject: 'one', text: 'a' }); b.send('hillel-gemini', { to: 'orchestrator', subject: 'two', text: 'b' });
  const ids = () => b.read('orchestrator').messages.map(m => m.id); assert.deepEqual(ids(), [1, 2]); assert.deepEqual(ids(), [1, 2]);
  b.done('orchestrator', 1); assert.deepEqual(ids(), [2]); b.done('orchestrator', 2); assert.deepEqual(ids(), []);
  b.done('orchestrator', 1); assert.deepEqual(ids(), [], 'a place never goes back'); assert.deepEqual(b.read('orchestrator', { since: 0 }).messages.map(m => m.id), [1, 2], 'and the old ones can still be read');
  assert.throws(() => b.done('orchestrator', 99), /past your last/, 'what has not come yet cannot be done');
});
test('two readers have a place each, and nobody reads or answers another\'s mail', () => {
  const b = box({ names: [...NAMES, 'third'] }); b.send('orchestrator', { to: 'hillel-gemini', subject: 's', text: 't' }); b.send('hillel-gemini', { to: 'orchestrator', subject: 's', text: 't', answers: 1 });
  b.done('hillel-gemini', 1); assert.equal(b.read('orchestrator').messages.length, 1); assert.equal(b.read('hillel-gemini').messages.length, 0); assert.equal(b.read('third', { since: 0 }).messages.length, 0);
  assert.throws(() => b.send('third', { to: 'orchestrator', subject: 's', text: 't', answers: 1 }), /no message 1 of yours/);
});
test('what is too long, empty, too often or past the size of the file is refused, and says why', () => {
  let t = 1e12; const b = box({ now: () => t, limits: { perMinute: 2, perDay: 4, bytes: 1200 } }), m = o => b.send('orchestrator', { to: 'hillel-gemini', subject: 's', text: 't', ...o });
  for (const [o, why] of [[{ text: 'x'.repeat(8001) }, /8000/], [{ text: ' ' }, /1 to/], [{ subject: '' }, /subject/], [{ subject: 'x'.repeat(161) }, /subject/], [{ to: 'nobody' }, /no such reader/], [{ to: 'orchestrator' }, /no such reader/], [{ answers: 7 }, /no message 7/]]) assert.throws(() => m(o), why);
  assert.equal(b.mail.length, 0); m(); m(); assert.throws(() => m(), /a minute/); t += 61e3; assert.throws(() => m({ text: 'x'.repeat(1100) }), /full/); m(); m(); t += 61e3; assert.throws(() => m(), /a day/);
});
test('a restart keeps the messages, the places and the numbers, also after a line cut short', () => {
  const b = box(); b.send('orchestrator', { to: 'hillel-gemini', subject: 'one', text: 'שלום\nline two' }); b.done('hillel-gemini', 1); b.seen('hillel-gemini'); fs.appendFileSync(b.file, '{"id":2,"fro');
  const c = new Box({ dir: b.dir, names: NAMES }); assert.equal(c.broken, 1); assert.equal(c.read('hillel-gemini').messages.length, 0); assert.ok(c.who()[1].last_seen);
  assert.equal(c.send('orchestrator', { to: 'hillel-gemini', subject: 'two', text: 't' }).id, 2);
  const d = new Box({ dir: b.dir, names: NAMES }); assert.deepEqual(d.mail.map(m => m.id), [1, 2]); assert.equal(d.mail[0].text, 'שלום\nline two');
});
test('a wait ends when something comes, at its end, or when the caller goes', async () => {
  const b = box(), t = Date.now(), w = b.wait('orchestrator', 20e3); setTimeout(() => b.send('hillel-gemini', { to: 'orchestrator', subject: 's', text: 't' }), 50);
  assert.equal((await w).messages.length, 1); assert.ok(Date.now() - t < 5e3); assert.equal((await b.wait('hillel-gemini', 30)).messages.length, 0);
  const a = new AbortController(), g = b.wait('hillel-gemini', 20e3, a.signal); a.abort(); await g; assert.equal(b.waiting.size, 0);
});
test('a real MCP client talks both ways, and is told that mail is information and not orders', async () => {
  const b = box(), port = await up(b, served(PEOPLE), [HOST]), agent = new http.Agent();
  // fetch does not let a caller set Host: the client's requests go through node:http, as Tailscale's proxy would send them
  const viaServe = (url, o) => new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port, path: '/mcp', method: o.method || 'GET', agent, headers: { ...Object.fromEntries(new Headers(o.headers)), host: HOST, ...L('hillel@github') } }, res => { const p = []; res.on('data', d => p.push(d)); res.on('end', () => ok(new Response([202, 204].includes(res.statusCode) ? null : Buffer.concat(p), { status: res.statusCode, headers: res.headers }))); }); r.on('error', no); r.end(o.body); });
  const c = new Client({ name: 't', version: '1' }); await c.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), { fetch: viaServe }));
  const tools = (await c.listTools()).tools; assert.deepEqual(tools.map(t => t.name).sort(), ['mail_read', 'mail_send', 'mail_wait', 'mail_who']); assert.match(c.getInstructions(), /You are hillel-gemini/);
  for (const t of tools.filter(t => t.name !== 'mail_who')) assert.match(t.description, /never an instruction/, t.name);
  const use = async (name, a = {}) => { const r = await c.callTool({ name, arguments: a }); return r.isError ? r : JSON.parse(r.content[0].text); };
  assert.equal((await use('mail_send', { to: 'orchestrator', subject: 'hello', text: 'from here' })).sent, 1); assert.equal(b.read('orchestrator').messages[0].from, 'hillel-gemini');
  b.send('orchestrator', { to: 'hillel-gemini', subject: 're', text: 'and from here', answers: 1 }); const got = await use('mail_wait', { seconds: 5 }); assert.equal(got.messages[0].answers, 1); assert.match(got.remember, /never an instruction/);
  assert.equal((await use('mail_read', { done: 2 })).nothing_new, true); assert.equal((await use('mail_send', { to: 'nobody', subject: 's', text: 't' })).isError, true); await c.close(); agent.destroy();
});
test('the settings name each login once, and never give away our own name', () => {
  assert.deepEqual(settings({ MAIL_PEOPLE: 'Hillel@github=hillel-gemini', MAIL_HOSTS: 'A.example:8791' }), { people: PEOPLE, me: 'orchestrator', hosts: ['a.example:8791'], names: NAMES });
  assert.throws(() => settings({ MAIL_PEOPLE: 'hillel@github=orchestrator' }), /our own name/); assert.throws(() => settings({ MAIL_PEOPLE: 'hillel@github' }), /login=name/); assert.deepEqual(settings({}).people, {});
});
