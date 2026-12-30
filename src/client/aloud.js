// Words said aloud by the browser's own voice: the police (chaseplay.js) and the robot (robotplay.js). Only a voice of this machine is used, so nothing a player hears is sent anywhere.
// With no such voice nothing is said, and the words are on the screen all the same.
const synth = () => globalThis.speechSynthesis || null;
try { synth()?.getVoices(); } catch { /* (asked for once now: a browser has none ready the first time, and the first line was silent) */ }

// the voice a speaker has: the first of this machine's English ones his own test likes, or the first there is
export function voiceFor(voices, likes) { const V = voices.filter(o => /^en/i.test(o.lang) && o.localService !== false); return V.find(likes) || V[0] || null; }
export const MAN = o => /male|david|daniel|guy|george|fred|alex/i.test(o.name) && !/female/i.test(o.name);
export const NOT_A_MAN = o => /female|zira|hazel|susan|samantha|karen|victoria/i.test(o.name); // the robot's: any but the policeman's, where the machine has two

// says it, and cuts short what was being said. vol 0 to 1. True if there was a voice to say it
export function sayAloud(text, { likes = MAN, pitch = 1, rate = 1, vol = 1 } = {}) {
  const S = synth(); if (!S || !(vol > 0)) return false;
  try { const v = voiceFor(S.getVoices(), likes); if (!v) return false; const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.pitch = pitch; u.rate = rate; u.volume = Math.min(1, vol); S.cancel(); S.speak(u); return true; } catch { return false; }
}
export function hush() { try { synth()?.cancel(); } catch { /* (nothing to stop) */ } }
