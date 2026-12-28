import test from 'node:test'; import assert from 'node:assert/strict';
import { chord, splitChord, chordOfKeys, keysOfChord, isKept, pressed } from '../src/client/keychord.js';
import { KEY, keyName, takers, setKeys, settleKeys, KEYS_V, actionsOn } from '../src/client/keys.js';
test('a key with Shift, Ctrl or Alt is a key of its own, there and back', () => {
  for (const c of ['CtrlKeyG', 'ShiftDigit4', 'AltArrowLeft', 'ShiftSpace']) assert.deepEqual(chordOfKeys(keysOfChord(c)), c); assert.equal(chord('Ctrl', 'KeyG'), 'CtrlKeyG'); assert.equal(chord('Ctrl', 'ShiftLeft'), 'ShiftLeft');
  for (const c of ['ShiftLeft', 'AltRight', 'ControlLeft', 'KeyA']) assert.deepEqual(splitChord(c), { mod: '', code: c }); assert.equal(chordOfKeys(['ShiftLeft', 'ControlLeft', 'KeyC']), null);
});
test('a press is the pair only when something is on the pair', () => { const e = { code: 'KeyG', ctrlKey: true }; assert.equal(pressed(e, c => c === 'CtrlKeyG'), 'CtrlKeyG'); assert.equal(pressed(e, () => false), 'KeyG'); });
test('what closes a tab or a window can never be bound', () => { for (const c of ['CtrlKeyW', 'AltF4', 'Escape', 'MetaLeft']) assert.ok(isKept(c), c); for (const c of ['ControlLeft', 'AltLeft', 'CtrlKeyG']) assert.ok(!isKept(c), c); });
test('a pair is kept in a saved map, is named as people say it, and leaves the key alone as it was', () => {
  const was = { ...KEY }, g = actionsOn('KeyG'); setKeys({ help: 'CtrlKeyG' }); assert.equal(keyName('CtrlKeyG'), 'Ctrl+G'); assert.deepEqual(actionsOn('KeyG'), g); assert.equal(settleKeys({ ...KEY }, KEYS_V).help, 'CtrlKeyG'); setKeys(was);
});
test('a taken key names who would have to leave it, and who could stay', () => { const was = { ...KEY }; setKeys({ reload: 'KeyR', back: 'KeyS' }); assert.deepEqual(takers('forward', 'KeyS'), { leave: ['back'], stay: [] }); assert.deepEqual(takers('forward', 'KeyR').leave, []); assert.ok(takers('forward', 'KeyR').stay.includes('reload')); setKeys(was); });
