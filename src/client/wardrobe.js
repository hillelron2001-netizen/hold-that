// The colours of the two armies: the army's own, the cloth and the visor of its men, kept in this browser. Everyone wears the one suit (bodies.js). { ours: { color, second, accent }, theirs: the same }. No DOM here
import { SUITS } from './bodies.js';
const hex = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
// (one saved when there were suits to pick kept its cloth and visor under `all`: those are read, and its pieces, squads and men are left out)
const cleanSide = o => { const out = {}; if (!o || typeof o !== 'object') return out; const all = o.all && typeof o.all === 'object' ? o.all : {}; if (hex(o.color)) out.color = o.color; for (const k of ['second', 'accent']) { const v = hex(o[k]) ? o[k] : all[k]; if (hex(v)) out[k] = v; } return out; };
export const cleanWardrobe = w => ({ ours: cleanSide(w && w.ours), theirs: cleanSide(w && w.theirs) });
// what a soldier of a side wears, whole: { second, accent, fig, bulk, big }
export const suitFor = (W, side, base = 'base') => { const b = SUITS[base] || SUITS.base, S = W[side]; return { second: S.second ?? b.second, accent: S.accent ?? b.accent, fig: b.fig, bulk: 1, big: 1 }; };
export const SWATCH = { army: [0x4f9fd8, 0x2f6bff, 0x27c2b0, 0x46c35f, 0xd6c02a, 0xf08a24, 0xc8431f, 0xe0407f, 0x9b5cf0, 0xe8ecef],
  second: [0xc9ced3, 0x8b949c, 0x4a525a, 0x1d2227, 0xd8c7a0, 0x7a5c40, 0x4c5a3a, 0x2b3f5c, 0x5c2b34, 0xf2b8c6], accent: [0xffb545, 0xff5a34, 0x5ff0c0, 0x7fd6f2, 0xff7ad0, 0xffffff] };
