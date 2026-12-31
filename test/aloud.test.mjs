import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sayAloud, voiceFor, hush, MAN, NOT_A_MAN } from '../src/client/aloud.js';

const v = (name, lang = 'en-US', localService = true) => ({ name, lang, localService });
const WINDOWS = [v('Microsoft David - English (United States)'), v('Microsoft Zira - English (United States)'), v('Google US English', 'en-US', false), v('Microsoft Asaf - Hebrew', 'he-IL')];

test('on a Windows machine the policeman and the robot have two different voices', () => {
  assert.match(voiceFor(WINDOWS, MAN).name, /David/);
  assert.match(voiceFor(WINDOWS, NOT_A_MAN).name, /Zira/);
});

test('a voice that sends the words to a server, or is not English, is never used', () => {
  assert.equal(voiceFor([v('Google US English', 'en-US', false), v('Asaf', 'he-IL')], NOT_A_MAN), null);
});

test('one voice on the machine is everybody\'s', () => {
  assert.equal(voiceFor([v('eSpeak English')], NOT_A_MAN).name, 'eSpeak English');
});

test('a line is said with the pitch and loudness asked for, cuts the last one short, and is not said at no loudness or with no voice', () => {
  const did = []; let voices = WINDOWS;
  globalThis.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  globalThis.speechSynthesis = { getVoices: () => voices, cancel: () => did.push('cut'), speak: u => did.push(u) };
  try {
    assert.equal(sayAloud('Rude.', { likes: NOT_A_MAN, pitch: 1.7, vol: 0.4 }), true);
    assert.equal(did[0], 'cut'); assert.equal(did[1].text, 'Rude.'); assert.equal(did[1].pitch, 1.7); assert.equal(did[1].volume, 0.4); assert.match(did[1].voice.name, /Zira/);
    assert.equal(sayAloud('Rude.', { vol: 0 }), false); voices = []; assert.equal(sayAloud('Rude.'), false); assert.equal(did.length, 2);
  } finally { delete globalThis.speechSynthesis; delete globalThis.SpeechSynthesisUtterance; }
  assert.equal(sayAloud('Rude.'), false, 'and in a browser that cannot speak'); hush();
});
