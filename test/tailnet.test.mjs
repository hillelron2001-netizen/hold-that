// The page knows it is opened on our own network, or on this machine: what is not released yet is shown there and nowhere else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onTailnet, tailnetPage } from '../src/client/tailnet.js';

test('a tailnet name or address, this machine, and the short name of a machine are ours', () => {
  for (const h of ['box.tail1234.ts.net', 'Box.Tail1234.TS.NET', 'box.tail1234.ts.net.', '100.64.0.0', '100.74.17.114', '100.127.255.255', '[fd7a:115c:a1e0::1]', 'fd7a:115c:a1e0:ab12::9', 'localhost', '127.0.0.1', '[::1]', 'mybox', 'my-box2']) assert.equal(onTailnet(h), true, h);
});
test('everything else is not', () => {
  for (const h of ['', null, undefined, 'omershachar.com', 'ts.net', 'evil-ts.net', 'box.ts.net.example.com', '100.63.255.255', '100.128.0.1', '100.64.0.300', '10.0.0.5', '192.168.1.4', '1100.64.0.1', '[fd7a:115c:a1e1::1]', '[fd7a:115c:a1e01::1]', '[2001:db8::1]', '8.8.8.8', '12']) assert.equal(onTailnet(h), false, String(h));
});
test('the desktop app\'s page is nobody\'s machine, whatever its host is called', () => {
  assert.equal(tailnetPage({ protocol: 'app:', hostname: 'game' }), false); assert.equal(tailnetPage({ protocol: 'file:', hostname: '' }), false); assert.equal(tailnetPage({ protocol: 'http:', hostname: 'localhost' }), true); assert.equal(tailnetPage({ protocol: 'https:', hostname: 'omershachar.com' }), false);
});
