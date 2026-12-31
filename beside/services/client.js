// Everything beside the game that a page has, by the names the game calls it. Only src/client/beside.js imports this.
import { initBoard, boardHere, NOTE_LINK } from './board/board.js';
import { putCard } from './board/putcard.js';
import { initTell, openTell, closeTell, tellSend, tellKey, tellOn, reportNow, sendReport, tellKeeps, hasNotes, openNotes } from './tellus/tellpanel.js';
import { TELL } from './tellus/report.js';
import { NEWS } from './news/news.js';
import { drawGet, getButton } from './news/getpanel.js';
import { updateNote, updateState, reloadOk } from './news/updatenote.js';
import { startJourney } from './counts/journeywire.js';
import { V as VOICE, voiceOn, voiceOff, voiceWords, holdToTalk, letGo, holdToDictate, letGoDictated, hearSamples, voiceMore, talkDrop, earsOpen, FREE } from './voice/voiceorders.js';
import { ORDER_KINDS, settleWords, plain as plainWords, matchTyped } from './voice/voicewords.js';
import { things, understand, sentences, woken } from './voice/watchvoice.js';
import { startExtras, extrasFrame, extrasStep, XAPPS } from './extras/extras.js';

export const services = {
  board: { initBoard, boardHere, NOTE_LINK, putCard },
  tell: { initTell, openTell, closeTell, tellSend, tellKey, tellOn, reportNow, sendReport, tellKeeps, hasNotes, openNotes, TELL },
  news: { NEWS, drawGet, getButton, updateNote, updateState, reloadOk },
  counts: { startJourney },
  voice: { VOICE, voiceOn, voiceOff, voiceWords, holdToTalk, letGo, holdToDictate, letGoDictated, hearSamples, voiceMore, talkDrop, earsOpen, FREE, ORDER_KINDS, settleWords, plainWords, matchTyped, things, understand, sentences, woken },
  extras: { startExtras, extrasFrame, extrasStep, XAPPS },
};
