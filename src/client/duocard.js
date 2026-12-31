// What the start card of a game for two has on one computer (duo.js) and on two (pair.js): the game, its room where it has several, and one side or two (duoplan.js)
import { WORDS } from './words.js';
import { MAPS, MODES } from '../sim/index.js';
import { GAMES, canFight, roomsFor, stepIn } from './duoplan.js';

const W = WORDS.duo;
export const el = (t, c, text) => { const e = document.createElement(t); if (c) e.className = c; if (text) e.textContent = text; return e; };
export const nameOf = g => W.games[g] || WORDS.modes.names[g] || MODES[g].name;
export const ruleOf = P => (W.rules[P.game] || W.rules.any)[+P.versus];
function stepper(id, says, list, cur, name, set) {
  const box = el('div', 'step'), arrow = (d, t) => { const b = el('button', 'arr', d < 0 ? '\u2039' : '\u203a'); b.dataset.pick = id + (d < 0 ? '-' : '+'); b.setAttribute('aria-label', `${says}: ${t}`); b.onclick = () => set(stepIn(list, cur, d)); return b; };
  const v = el('b', '', name(cur)); v.setAttribute('aria-live', 'polite'); box.append(el('small', '', says), arrow(-1, WORDS.title.prev), v, arrow(1, WORDS.title.next)); box.dataset.is = cur; box.id = id; return box;
}
export function playRow(P, pick) {
  const row = el('div', 'play'), rooms = roomsFor(P.game); row.append(stepper('duoGame', WORDS.title.mode, GAMES, P.game, nameOf, game => pick({ game, versus: undefined })));
  if (rooms.length > 1) row.append(stepper('duoRoom', WORDS.title.map, rooms, P.room, r => MAPS[r], room => pick({ room })));
  if (canFight(P.game)) { const o = el('div', 'opts ways'); [false, true].forEach(v => { const b = el('button', 'pick', W.ways[+v]); b.dataset.pick = 'way' + +v; b.setAttribute('aria-pressed', P.versus === v); b.onclick = () => pick({ versus: v }); o.append(b); }); row.append(o); }
  return row;
}
// on the card for two computers: the way to the other card (duo.js has the same row, with its two screens in it)
export function screensRow() {
  const row = el('div', 'opts screens'), one = el('button', 'pick', W.screens[0]), far = el('button', 'pick', WORDS.pair.far); row.setAttribute('role', 'group'); one.dataset.pick = 'one'; far.dataset.pick = 'far'; one.setAttribute('aria-pressed', 'false'); far.setAttribute('aria-pressed', 'true'); one.onclick = () => { location.href = 'duo.html'; }; row.append(one, far); return row;
}
