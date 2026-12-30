// Who has what in their hands when two play on one machine (duo.js): the keys of a player with no mouse, and who gets which controller. The keys come out as a controller's sticks and buttons, so the game has one more pad and nothing else to learn.
// A page cannot tell two keyboards apart (a KeyboardEvent names no device, and WebHID's blocklist refuses keyboards), so two keyboards are one with every key twice: no key of one player's is the other's.
// No DOM in here: node --test runs it (test/duokeys.test.mjs)
/* Each is WASD's own shape: the left hand moves, with the two hands (Q and E's places) over it, the right hand looks. one: the left player's. two: the right player's, the same shape on P L ; ' and the arrows, clear of the ordinary keys of a player with a mouse.
   far: the right player's when the left one has the mouse in their left hand and so plays on I J K L.
   Never Ctrl, Alt or the system key: held on one keyboard they are held for both, and the other player's W would close the tab. One Shift only: Windows forgets a key let go while both are down. No numpad: with NumLock on, Windows lets go of a held Shift at every press of it, and the other player stops running */
export const LAYOUTS = {
  one: { move: ['KeyW', 'KeyS', 'KeyA', 'KeyD'], look: ['KeyU', 'KeyJ', 'KeyH', 'KeyK'], buttons: { ShiftLeft: 4, Space: 0, KeyQ: 6, KeyE: 7, KeyC: 2, KeyX: 10, KeyR: 5, KeyF: 11, KeyG: 1 } },
  two: { move: ['KeyP', 'Semicolon', 'KeyL', 'Quote'], look: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], buttons: { Comma: 4, Enter: 0, KeyO: 6, BracketLeft: 7, Slash: 2, KeyI: 10, BracketRight: 5, Backslash: 11, Period: 1 } },
  far: { move: ['KeyW', 'KeyS', 'KeyA', 'KeyD'], look: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], buttons: { KeyZ: 4, KeyF: 0, KeyQ: 6, KeyE: 7, KeyX: 2, KeyC: 10, KeyR: 5, KeyV: 11, Digit1: 1 } },
};
export const codesOf = L => [...L.move, ...L.look, ...Object.keys(L.buttons)];
// what each player may choose, in the order of the number keys that choose it on the card
export const CHOICES = [['mouse', 'keys', 'pad'], ['keys', 'pad']];
// a player's layout. mouseKeys: the keys the left player uses with a mouse; the right player's is the one that takes the fewest of them
export function layoutFor(seat, hands, mouseKeys = []) {
  if (seat === 0) return LAYOUTS.one; if (hands[0] !== 'mouse') return LAYOUTS.two;
  const taken = L => codesOf(L).filter(c => mouseKeys.includes(c)).length; return taken(LAYOUTS.far) < taken(LAYOUTS.two) ? LAYOUTS.far : LAYOUTS.two;
}
export const RAMP = 0.3, FIRST = 0.35; // seconds until a held look key turns at full speed, and the share of it that it begins at
// down: the codes held; since: when the look keys began to be held (ms), or null; place: where the player's settings have put a button (keys.js padButton), so a changed controller changes no key
export function padOf(L, down, since, now, place = i => i) {
  const ax = ([u, d, l, r]) => [(down.has(r) ? 1 : 0) - (down.has(l) ? 1 : 0), (down.has(d) ? 1 : 0) - (down.has(u) ? 1 : 0)], k = since == null ? 0 : Math.min(1, FIRST + (1 - FIRST) * (now - since) / (RAMP * 1000));
  const [mx, my] = ax(L.move), [lx, ly] = ax(L.look), buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); for (const c of Object.keys(L.buttons)) if (down.has(c)) buttons[place(L.buttons[c])] = { pressed: true, value: 1 };
  return { id: 'keys', index: 9, connected: true, mapping: 'standard', axes: [mx, my, lx * k, ly * k * 0.7], buttons };
}
export const looking = (L, down) => L.look.some(c => down.has(c));

/* The controllers. Any the browser lists is taken, as the game itself takes them, with the standard layout or without; only what has no stick or no buttons is no controller */
export const isPad = g => !!g && g.connected && g.axes.length >= 2 && g.buttons.length >= 4;
export const padKey = g => g.index + ' ' + g.id;
export const padPressed = g => g.buttons.some(b => b.pressed || b.value > 0.5);
// what a browser calls it, shortened: no numbers and no brackets (Chrome puts them after the name, Firefox before it)
export function padLabel(id) {
  const name = String(id || '').replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '').replace(/\s*\(.*$/, '').replace(/\s+/g, ' ').trim();
  if (/^xinput$/i.test(name)) return 'Xbox controller'; if (/^wireless controller$/i.test(name) && /054c/i.test(id)) return 'PlayStation controller'; if (!name || /^(unknown|standard) gamepad$/i.test(name)) return 'Controller'; return name.length > 30 ? name.slice(0, 29).trim() + '…' : name;
}
/* Whose is which, by padKey: whoever chose a controller has one. mine: as it was; pressed: the ones a button was pressed on.
   One that was pressed stays with its player; one never pressed gives way to one that is, for some things a browser lists are not controllers at all. strict (in play): what a player has stays while it is there, and only a pressed one is given */
export function assign(pads, hands, mine, pressed, strict = false) {
  const keys = pads.map(padKey), stays = (k, i) => hands[i] === 'pad' && k && keys.includes(k) && (strict || pressed.has(k)) ? k : null, out = [stays(mine[0], 0), stays(mine[1], 1)], rank = g => (pressed.has(padKey(g)) ? 0 : 2) + (g.mapping === 'standard' ? 0 : 1), best = pads.filter(g => !strict || pressed.has(padKey(g))).sort((a, b) => rank(a) - rank(b));
  for (const i of [0, 1]) if (hands[i] === 'pad' && !out[i]) { const g = best.find(g => !out.includes(padKey(g))); if (g) out[i] = padKey(g); }
  return out;
}
// what the two have in their hands: what they chose, and where nobody chose, the mouse for the left one (keys, if they always play without one) and a controller for the right one if there is one to spare
export function handsOf(picks, pads, pressed, noMouse = false) {
  const a = CHOICES[0].includes(picks[0]) ? picks[0] : noMouse ? 'keys' : 'mouse', spare = pads.filter(g => g.mapping === 'standard' || pressed.has(padKey(g))).length - (a === 'pad' ? 1 : 0);
  return [a, CHOICES[1].includes(picks[1]) ? picks[1] : spare > 0 ? 'pad' : 'keys'];
}
