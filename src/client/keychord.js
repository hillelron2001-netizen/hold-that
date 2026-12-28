// A key pressed with Shift, Ctrl or Alt held is a key of its own: Ctrl and G is 'CtrlKeyG', letters and digits like every other code, so a map, a card and a setup carry it as they are. No DOM: test/keychord.test.mjs runs it.
export const MODS = ['Shift', 'Ctrl', 'Alt'];
const MOD_OF = { ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt' }, KEY_OF = { Shift: 'ShiftLeft', Ctrl: 'ControlLeft', Alt: 'AltLeft' };
export const modOf = code => MOD_OF[code] || '';
export const chord = (mod, code) => mod && !modOf(code) ? mod + code : code;
export function splitChord(c) { const m = /^(Shift|Ctrl|Alt)(?!(?:Left|Right)$)([A-Z].*)$/.exec(c || ''); return m ? { mod: m[1], code: m[2] } : { mod: '', code: c }; }
// a combo's keys (the last one pressed, the others held) as one code, and back. Null: two held with it, which is a combo's alone
export function chordOfKeys(l) { if (!l || !l.length) return null; const held = l.slice(0, -1), last = l.at(-1); return !held.length ? last : held.length === 1 && modOf(held[0]) && !modOf(last) ? modOf(held[0]) + last : null; }
export const keysOfChord = c => { const { mod, code } = splitChord(c); return mod ? [KEY_OF[mod], code] : [code]; };
// what a browser or the system does whatever a page says: closing, opening and changing tabs and windows
const KEPT = ['CtrlKeyW', 'CtrlKeyT', 'CtrlKeyN', 'CtrlTab', 'CtrlF4', 'AltTab', 'AltF4', 'AltSpace', 'AltEscape', 'CtrlEscape', 'ShiftEscape'];
export const isKept = c => KEPT.includes(c) || splitChord(c).code === 'Escape' || /^(Meta|OS)/.test(splitChord(c).code || '');
// what this press is: the pair, when something is on it, else the key alone
export function pressed(e, bound) { if (modOf(e.code)) return e.code; for (const [m, d] of [['Ctrl', e.ctrlKey], ['Alt', e.altKey], ['Shift', e.shiftKey]]) if (d && bound(m + e.code)) return m + e.code; return e.code; }
