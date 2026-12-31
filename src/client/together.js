// Two players, opened over the game that is running: the card and the battle of two (pair.js, two computers; duo.js, one screen) are a page in a frame on top of this one, and what was here stands still under it, to be gone back to.
// The link for the friend is the game's own address, #with=<the session's code>. window.__together is what the page in the frame asks of this one.
const CODE = /^#with=([a-z0-9]{16})$/;
export const codeIn = hash => (CODE.exec(hash) || [])[1] || '';
// where he stands, as the two's game (duoplan.js): a scene of the city, or a battle of Modes in the room it is played in. Null: no game of theirs is played there
const PLACES = { playground: 'playground', opencity: 'city', rooftops: 'roofs', chase: 'police', 'duel-swing': 'sword' };
export const gameAt = (scene, battle, map, modes) => scene ? Object.hasOwn(PLACES, scene) ? { game: PLACES[scene] } : null : modes.includes(battle) ? { game: battle, room: map } : null;

export const TOGETHER = { on: false };
let frame = null, done = null;
const address = hash => history.replaceState(null, '', location.pathname + location.search + hash);
// page: which of the two cards; code: the session a friend's link asks for; play: what they begin as soon as the friend is here; closed(): the game under it goes on
export function openTogether({ page = 'pair.html', code = '', play = null, title = '', closed }) {
  if (frame) return; done = closed; TOGETHER.on = true;
  window.__together = { play, code(c) { address('#with=' + c); return location.href; }, close: closeTogether };
  frame = document.createElement('iframe'); frame.id = 'together'; frame.title = title; frame.allow = 'gamepad; autoplay; fullscreen; pointer-lock; microphone; clipboard-write; window-management'; frame.src = page + (code ? '#' + code : ''); frame.onload = () => frame && frame.contentWindow.focus();
  document.body.append(frame); window.addEventListener('keydown', held, true);
}
// a key that still comes here is not for the game that stands still: Escape goes back to it, as on the card
function held(e) { e.stopImmediatePropagation(); const d = frame && frame.contentWindow.__duo; if (e.key === 'Escape' && !(d && d.state.began)) closeTogether(); else if (frame) frame.contentWindow.focus(); }
export function closeTogether() { if (!frame) return; const f = frame; frame = null; window.removeEventListener('keydown', held, true); delete window.__together; f.remove(); TOGETHER.on = false; if (codeIn(location.hash)) address(''); window.focus(); if (done) done(); }
