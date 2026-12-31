// The page's one door to what is not the game (beside/services/): the Board, Tell us, What's new, play moments, Voice orders, an operator's extras.
// No other file of src/ imports from beside/ (test/beside.test.mjs). A build made with BESIDE=0, or with no such folder, gets `services` as null from vite.config.js:
// each name below is then something that does nothing, and what only they need on the screen (data-beside in index.html) is not shown.
import { services as S } from '../../beside/services/client.js';
import { SET } from './settings.js';

export const BESIDE = !!S; // whether they are here
const nothing = () => { }, no = () => false, nobody = async () => false;
if (!S) { document.documentElement.classList.add('alone'); SET.voice = 0; } // (Voice orders left on in a whole build of the same address: there is nobody to hear them here)

export const { initBoard, boardHere, NOTE_LINK, putCard } = S ? S.board : { initBoard: () => ({ open: nothing, back: nothing, goTo: nothing, compose: nothing }), boardHere: nobody, NOTE_LINK: /(?!)/, putCard: async () => null };
export const { initTell, openTell, closeTell, tellSend, tellKey, tellOn, reportNow, sendReport, tellKeeps, hasNotes, openNotes, TELL } = S ? S.tell : {
  initTell: nothing, openTell: nothing, closeTell: nothing, tellSend: nothing, tellKey: nothing, tellOn: no, reportNow: () => ({}), sendReport: async () => ({ ok: false }), tellKeeps: no, hasNotes: no, openNotes: nothing, TELL: { maxShot: 0 } };
// (reloadOk is asked in every build: a new build of the game is taken on the title, where a reload loses nothing)
export const { NEWS, drawGet, getButton, updateNote, updateState, reloadOk } = S ? S.news : { NEWS: [], drawGet: nothing, getButton: () => null, updateNote: () => ({ hidden: true, text: '', button: null, busy: false }), updateState: () => null, reloadOk: s => !!s && s.mode === 'title' && !s.online && !s.watching && !s.inRoom && !s.recording };
export const { startJourney } = S ? S.counts : { startJourney: () => new Proxy({}, { get: () => nothing }) };
export const { VOICE, voiceOn, voiceOff, voiceWords, holdToTalk, letGo, holdToDictate, letGoDictated, hearSamples, voiceMore, talkDrop, earsOpen, FREE, ORDER_KINDS, settleWords, plainWords, matchTyped, things, understand, sentences, woken } = S ? S.voice : {
  VOICE: { state: 'off', got: 0, total: 0, heard: '', raw: '', live: '', level: 0, auto: false, onState: nothing }, FREE: { on: false, start: nothing, done: nothing },
  voiceOn: nobody, voiceOff: nothing, voiceWords: nothing, holdToTalk: nobody, letGo: async () => null, holdToDictate: nobody, letGoDictated: async () => '', hearSamples: async () => null, voiceMore: nothing, talkDrop: nothing, earsOpen: nothing,
  ORDER_KINDS: [], settleWords: () => ({}), plainWords: () => '', matchTyped: () => null, things: () => [], understand: () => null, sentences: () => [], woken: () => null };
export const { startExtras, extrasFrame, extrasStep, XAPPS } = S ? S.extras : { startExtras: nothing, extrasFrame: nothing, extrasStep: nothing, XAPPS: { lists: {}, ids: [], show: {}, rows: () => [] } };
