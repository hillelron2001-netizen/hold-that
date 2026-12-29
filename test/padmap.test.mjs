import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePad, cleanMap, preset, presetNow, fromOld, takeGroups, placesOf, rowsOf, splitPlace, placeOf, isPlace, PRESETS, HOLD, TWICE } from '../src/client/padmap.js';
import { DOES, clash } from '../src/client/keyshare.js';

const rig = map => { const log = [], D = new Set(), P = makePad({ down: (p, l) => log.push('+' + l.join('&')), up: (p, l, ms, c) => log.push((c ? 'x' : '-') + l.join('&')), spare: i => log.push('spare' + i) }); P.use(map);
  const run = (s = 1 / 60) => { for (let t = 0; t < s - 1e-9; t += 1 / 60) P.poll(i => D.has(i), 1 / 60); }; return { log, P, run, press: (i, s) => { D.add(i); run(s); }, lift: (i, s) => { D.delete(i); run(s); }, took: () => log.splice(0).join(' '), D }; };

test('a button with only a press on it answers at the poll it goes down, and lets go with it', () => {
  const r = rig({ 0: ['push'] }); r.press(0); assert.equal(r.took(), '+push'); r.run(1); r.lift(0); assert.equal(r.took(), '-push'); assert.ok(!r.P.busy);
});
test('a press and a hold on one button are told apart: let go early it is the press, held it is the other and only that', () => {
  const r = rig({ 3: ['last'], '3h': ['stow'] }); r.press(3, 0.1); assert.equal(r.took(), ''); r.lift(3, 0.2); assert.equal(r.took(), '+last -last'); r.press(3, HOLD + 0.05); assert.equal(r.took(), '+stow'); r.lift(3, 0.3); assert.equal(r.took(), '-stow');
});
test('two quick taps of a button that has a hold too are two presses, however close', () => {
  const r = rig({ 3: ['last'], '3h': ['stow'] }); for (let i = 0; i < 2; i++) { r.press(3); r.lift(3); } r.run(0.2); assert.equal(r.took(), '+last -last +last -last');
});
test('pressed twice is an action of its own, and once is still the press, a moment later', () => {
  const r = rig({ 1: ['tuck'], '1d': ['kick'] }); r.press(1, 0.05); r.lift(1, 0.05); r.press(1, 0.05); assert.equal(r.took(), '+kick'); r.lift(1); assert.equal(r.took(), '-kick'); r.run(0.5); assert.equal(r.took(), '');
  r.press(1, 0.05); r.lift(1, TWICE + 0.15); assert.equal(r.took(), '+tuck -tuck'); r.press(1, 0.5); assert.equal(r.took(), '+tuck'); r.lift(1); assert.equal(r.took(), '-tuck');
});
test('a button pressed with another held does what the pair does, at once, and the held one goes on', () => {
  const r = rig({ 6: ['blade'], 3: ['last'], '3h': ['stow'], '6+3': ['throw'] }); r.press(6); r.press(3); assert.equal(r.took(), '+blade spare6 +throw'); r.lift(3); r.lift(6); assert.equal(r.took(), '-throw -blade');
});
test('a held button that was still waiting to know what it was does nothing of its own once a pair is made with it', () => {
  const r = rig(preset('classic')); r.press(5, 0.05); r.D.add(11); r.run(0.05); r.lift(11, 0.05); r.lift(5, 0.3); assert.ok(!/squadNext|lineR/.test(r.took().replace('+lineL', '').replace('-lineL', '')));
  r.press(5, 0.4); assert.equal(r.took(), '+lineR'); r.press(11); assert.equal(r.took(), 'spare5 +lineL'); r.lift(11); r.lift(5); assert.equal(r.took(), '-lineL -lineR');
});
test('everything taken away is let go as cancelled, and a button still down waits to be pressed again', () => {
  const r = rig({ 0: ['push'], 7: ['fire'] }); r.press(0); r.took(); r.P.stop(i => r.D.has(i)); assert.equal(r.took(), 'xpush'); r.run(0.5); assert.equal(r.took(), ''); r.lift(0); r.press(0); assert.equal(r.took(), '+push');
});
test('one action may be on several places, and its places are named plainest first', () => {
  const m = { 0: ['push'], '4+2': ['push'], '1h': ['push', 'tuck'] }; assert.deepEqual(placesOf(m, 'push'), ['0', '1h', '4+2']); assert.deepEqual(rowsOf({ ...m, 2: ['use'], '2h': ['kick'] }, 2).map(r => r[0]), ['2', '2h', '4+2']);
  assert.deepEqual(splitPlace('6+3'), { held: 6, at: 3, how: '', mod: '6+' }); assert.equal(placeOf('6+', 3), '6+3'); assert.equal(placeOf('h', 3), '3h'); assert.ok(isPlace('15h') && !isPlace('9') && !isPlace('3+3') && !isPlace('9+3') && !isPlace('16'));
});
test('the ready layouts hold only what can share a button, and no fight action is missing from them', () => {
  for (const [n, m] of Object.entries(PRESETS)) { for (const p in m) { assert.ok(isPlace(p), n + p); for (const a of m[p]) for (const b of m[p]) assert.ok(!clash(a, b), n + ' ' + a + ' ' + b); }
    const all = Object.values(m).flat(); for (const id of ['fire', 'blade', 'push', 'grab', 'tuck', 'kick', 'lineL', 'lineR', 'stow', 'last', 'use', 'reload', 'nade', 'throw', 'follow', 'hold', 'gate', 'spread', 'lock', 'help']) assert.ok(all.includes(id), n + ' has no ' + id); assert.equal(presetNow(preset(n)), n); }
});
test('a saved map keeps what is real and nothing else', () => {
  const known = id => id in DOES || /^c\d$/.test(id); assert.equal(cleanMap(null, known), null); assert.equal(cleanMap({ 9: ['push'] }, known), null); assert.deepEqual(cleanMap({ 0: ['push', 'push', '<b>'], 9: ['fire'], 1: 'x', '2h': ['c3', 'tuck'] }, known), { 0: ['push'], '2h': ['c3'] });
});
test('a controller the player had changed before keeps every button where they put it, combos too, and one never changed is the new standard', () => {
  const old = { 0: 1, 1: 0, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 10: 10, 11: 11 }, m = fromOld(old); assert.deepEqual(m[1], ['push']); assert.deepEqual(m['0h'], ['reload']); assert.deepEqual(m['6+3'], ['throw']);
  assert.equal(fromOld({ ...old, 0: 0, 1: 1 }), null); const G = [{ k: 2, pad: [4, 3] }, { k: 5, pad: [2] }]; assert.equal(takeGroups(m, G), 2); assert.deepEqual([m['4+3'], m[2]], [['c2'], ['c5']]); assert.equal(G[0].pad, undefined);
});
