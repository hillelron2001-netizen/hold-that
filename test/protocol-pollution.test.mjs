import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMirror, applySnapshot, encodeSnapshot, worldConfig } from '../src/net/protocol.js';
import { createWorld, step, stateHash } from '../src/sim/index.js';

const BAD = ['__proto__', 'constructor', 'prototype'];
const WRITTEN = ['look', 'scale', 'hp', 'mount', 'respawnAt', 'reviveT', 'pilot', 'outT', 'trim', 'trimming', 'lines', 'contact', 'arc', 'windup'];
const clean = () => WRITTEN.every(k => !(k in Object.prototype) && !(k in Array.prototype) && !(k in Function.prototype));

test('a snapshot that names a soldier __proto__, constructor or prototype writes nothing onto any prototype and leaves the mirror as the honest snapshot would', () => {
  const w = createWorld({ battle: 'tdm', pilots: 1, seed: 3 }); for (let i = 0; i < 30; i++) step(w);
  const snap = JSON.parse(JSON.stringify(encodeSnapshot(w))), bad = JSON.parse(JSON.stringify(snap));
  for (const k of BAD) { bad.arena.timers.push([k, 5, 1]); (bad.arcs ||= []).push([k, 0, 0, 0, 0, 0, 0, 1, 0]); (bad.windups ||= []).push([k, 0, 0, 9, 0, 0, 1]); (bad.xs ||= []).push([k, 'abc', 1, 5]); }
  const a = createMirror(worldConfig(w)), b = createMirror(worldConfig(w)); applySnapshot(a, snap, 0); applySnapshot(b, bad, 0);
  assert.ok(clean(), 'no prototype gained a field'); assert.equal(stateHash(b), stateHash(a), 'the mirror is the same as with the honest snapshot');
  for (const k of BAD) { const p = JSON.parse(JSON.stringify(snap)); p.pilots[0][1] = k; p.pilots[0][4] = 0; applySnapshot(b, p, 0); }
  assert.ok(clean(), 'nor through a pilot row');
});

// what the page does with an event: it looks a soldier up by one of the event's fields and writes on whoever it finds
const FIELDS = ['id', 'by', 'a', 'b', 'off', 'to', 'from', 'hit', 'body', 'into', 'after', 'owner', 'star', 'gun', 'side', 'army', 'p'];
test('an event from a hostile server that names somebody __proto__, or anything but a number, never reaches the page', () => {
  const w = createWorld({ battle: 'tdm', pilots: 1, seed: 3 }), snap = JSON.parse(JSON.stringify(encodeSnapshot(w))), m = createMirror(worldConfig(w));
  const names = [...BAD, 'length', 'push', ['__proto__'], [['__proto__']]], good = { type: 'kick', id: 0, off: -1, feet: 2 };
  const ev = [null, 7, 'x', [], {}, good]; for (const k of FIELDS) for (const n of names) ev.push({ type: 'kick', [k]: n }, { type: '__proto__', [k]: n });
  applySnapshot(m, JSON.parse(JSON.stringify({ ...snap, ev })), 0);
  for (const e of m.events) for (const k of FIELDS) { const s = e && m.soldiers[e[k]]; if (s && typeof s === 'object') s.fxWritten = 1; }
  const onEvery = [].fxWritten; delete Array.prototype.fxWritten; assert.equal(onEvery, undefined, 'nothing was written on every array'); assert.deepEqual(m.events, [good], 'the honest event is the only one let in');
});

test('every event of an honest battle still crosses the wire, a shot with its line and a burst with whom it reached included', () => {
  const w = createWorld({ battle: 'tdm', pilots: 0, seed: 5 }), m = createMirror(worldConfig(w)), sent = [{ type: 'shot', id: 1, from: [0, 1, 2], to: [3, 4, 5], hit: 2 }, { type: 'burst', by: 1, hit: [2, 3], at: [0, 0, 0] }];
  for (let i = 0; i < 1200; i++) { step(w); sent.push(...w.events.splice(0)); }
  assert.ok(sent.length > 50, 'the battle had events'); const ev = JSON.parse(JSON.stringify(sent)); applySnapshot(m, { ...JSON.parse(JSON.stringify(encodeSnapshot(w))), ev }, 0);
  assert.deepEqual(m.events, ev);
});
