// Alone, in a game of his own on our own network, the same key says his words aloud to himself (main.js, ALONE).
// Two players on two computers talk (pair.js): one holds the talk key and speaks, his own computer turns it into words (voiceorders.js), the words go to the other page, and that says them aloud, louder the nearer the two stand, and writes them.
// Only where the server said both are people it knows (server/known.mjs). Nothing here touches the battle: no command, nothing in the world, so the two pages stay the same battle.
import { cleanSay } from '../net/pairsay.js';
import { WORDS } from './words.js';
import { sayAloud, MAN } from './aloud.js';

export const NEAR = 4, FAR = 60; // metres: as loud as he can be up to the first, nothing from the second
// how loud somebody that far off is, 0 to 1. Squared, because half the number is not half as loud to an ear
export function loudness(d) { return !(d < FAR) ? 0 : d <= NEAR ? 1 : ((FAR - d) / (FAR - NEAR)) ** 2; }

// H, what the game gives: allowed(), ears { state(), why(), load(ask), hold(), letGo(), live() }, away() (metres between the two), name() (his), volume() (0 to 1, 0 when muted), send(text), https() (this page's secure address, if the server knows it), hasKey()
export function pairTalk(H) {
  const W = WORDS.pair.talk; let held = false, let_go = null, turn = Promise.resolve(), told = false, box = null; const timers = {};
  const T = { ears: H.ears, said: [], on: () => H.allowed() };
  // two lines, his and one's own: which is '' or 'mine'
  function line(which, who, text, ms) {
    if (!box) { box = document.createElement('div'); box.id = 'pairSay'; box.setAttribute('role', 'status'); box.innerHTML = '<p hidden><b></b><span></span></p><p class="mine" hidden><b></b><span></span></p>'; document.body.append(box); }
    const p = box.children[which ? 1 : 0]; p.hidden = !text; p.firstChild.textContent = who; p.lastChild.textContent = text; clearTimeout(timers[which]); if (ms) timers[which] = setTimeout(() => { p.hidden = true; }, ms);
  }
  const mine = (text, ms = 4000, who = '') => line('mine', who, text, ms), lasts = t => 3000 + t.length * 70;
  async function load(ask) { const was = T.ears.state(); if (was === 'getting' || was === 'starting') { mine(T.ears.why()); return; } const n = ask ? setInterval(() => mine(T.ears.why() || W.ask), 300) : 0, ok = await T.ears.load(ask); clearInterval(n); if (ask) mine(ok ? W.hint() : T.ears.state() === 'nomic' ? W.nomic : T.ears.why()); }
  async function once() {
    if (!held) return; const up = new Promise(ok => { let_go = ok; }); if (!await T.ears.hold()) { mine(W.none); return; }
    const show = () => mine(T.ears.live() || W.listening, 0), n = setInterval(show, 120); show(); if (held) await up; clearInterval(n);
    const text = cleanSay(await T.ears.letGo()); if (!text || !H.allowed()) { mine(W.none, 2000); return; }
    H.send(text); mine(H.away() < FAR ? text : W.far, lasts(text), W.you); const vol = H.volume(); if (vol > 0) sayAloud(text, { likes: MAN, vol, keep: true }); // (his own words too, as loud as beside him, however far his friend is: he hears what was understood)
  }
  T.down = () => {
    if (held) return; if (!window.isSecureContext) { mine(W.plain(H.https()), 8000); return; } // (a browser gives no microphone to a page that is not)
    held = true; if (T.ears.state() !== 'ready') { load(true).then(async () => { while (held && ['getting', 'starting'].includes(T.ears.state())) { mine(T.ears.why() || W.ask); await new Promise(ok => setTimeout(ok, 200)); } if (held && T.ears.state() === 'ready') turn = turn.then(once).catch(() => mine(W.none)); }); return; } /* (still held when they are ready: he may speak) */ turn = turn.then(once).catch(e => { console.warn('pair talk:', e); mine(W.none); });
  };
  T.up = () => { held = false; if (let_go) { let_go(); let_go = null; } };
  // what the other one said
  T.hear = v => {
    const text = cleanSay(v); if (!text || !H.allowed()) return; const d = H.away(), vol = loudness(d) * H.volume(); T.said.push({ text, d, vol }); if (T.said.length > 20) T.said.shift(); if (!(d < FAR)) return;
    line('', H.name(), text, lasts(text)); if (vol > 0) sayAloud(text, { likes: MAN, vol, keep: true });
  };
  // a battle began: the key is named once, and the ears are made ready if the microphone was allowed before (it asks nothing here, in a fight)
  T.began = () => { if (told) return; told = true; if (H.hasKey()) mine(W.hint(), 7000); if (window.isSecureContext && T.ears.state() !== 'ready') load(false); };
  return T;
}
