// The second player's keys, where there is no controller for them: one hand moves, the other looks, on the side of the keyboard the first player does not use. They come out as a controller's sticks and buttons, so the game has one more pad and nothing else to learn.
// No DOM in here: node --test runs it (test/duokeys.test.mjs)
export const SIDES = {
  right: { move: ['KeyI', 'KeyK', 'KeyJ', 'KeyL'], look: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], buttons: { ShiftRight: 4, Enter: 0, KeyU: 6, KeyO: 7, KeyP: 5, KeyM: 2, KeyN: 11 } },
  left: { move: ['KeyW', 'KeyS', 'KeyA', 'KeyD'], look: ['KeyT', 'KeyG', 'KeyF', 'KeyH'], buttons: { ShiftLeft: 4, KeyV: 0, KeyQ: 6, KeyE: 7, KeyR: 5, KeyC: 2, KeyX: 11 } },
};
const RIGHT = /^(Key[YUIOPHJKLNM]|Arrow|Numpad|Bracket|Semicolon|Quote|Comma|Period|Slash|Enter|ShiftRight|ControlRight)/;
export const sideFor = forward => RIGHT.test(forward || '') ? 'left' : 'right';
export const RAMP = 0.3, FIRST = 0.35; // seconds until a held look key turns at full speed, and the share of it that it begins at
// down: the codes held; since: when the look keys began to be held (ms), or null
export function padOf(side, down, since, now) {
  const S = SIDES[side], ax = ([u, d, l, r]) => [(down.has(r) ? 1 : 0) - (down.has(l) ? 1 : 0), (down.has(d) ? 1 : 0) - (down.has(u) ? 1 : 0)], k = since == null ? 0 : Math.min(1, FIRST + (1 - FIRST) * (now - since) / (RAMP * 1000));
  const [mx, my] = ax(S.move), [lx, ly] = ax(S.look), buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })); for (const c of Object.keys(S.buttons)) if (down.has(c)) buttons[S.buttons[c]] = { pressed: true, value: 1 };
  return { id: 'keys', index: 9, connected: true, mapping: 'standard', axes: [mx, my, lx * k, ly * k * 0.7], buttons };
}
export const isTheirs = (side, code) => { const S = SIDES[side]; return S.move.includes(code) || S.look.includes(code) || Object.hasOwn(S.buttons, code); };
export const looking = (side, down) => SIDES[side].look.some(c => down.has(c));
// the controllers there are, dealt out: the last one is the second player's (the first has the mouse), and only with two does the first player get one
export const deal = pads => pads.length > 1 ? [[pads[0]], [pads[pads.length - 1]]] : [[], pads];
