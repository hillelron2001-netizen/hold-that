// The controller: what every button does, and the clock that tells a press from a hold. No DOM and no storage: test/padmap.test.mjs runs it, keys.js keeps the map.
/* A place is a button and how it is pressed, as one short text: '0' pressed, '0h' held, '0d' pressed twice, '6+0' pressed with button 6 held. Buttons are numbered as the standard layout has them.
   A map is { place: [ids] }: any action of keys.js ACTIONS, on as many places as the player likes, or 'c3', the combo in slot 3 (touchkeys.js groups). Several on one place share it as they do on a key (keyshare.js).
   Start is never changed (the way out of a battle), nor is out of the body (both sticks pressed) */
export const BUTTONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
export const splitPlace = p => { const m = /^(?:(\d+)\+)?(\d+)([hd]?)$/.exec(p || ''); return m ? { held: m[1] == null ? null : +m[1], at: +m[2], how: m[3], mod: m[1] != null ? m[1] + '+' : m[3] } : { held: null, at: null, how: '', mod: '' }; };
export const placeOf = (mod, at) => /\+$/.test(mod) ? mod + at : at + mod;
export const isPlace = p => { const s = splitPlace(p); return BUTTONS.includes(s.at) && (s.held == null || BUTTONS.includes(s.held) && s.held !== s.at && !s.how); };

/* The ready ones. standard: the triggers attack and guard, A jumps, B crouches, X reloads and picks up, Y changes weapon, R3 kicks and L3 holds on, as shooters and first-person sword games have them; the bumpers are the two ropes, a hand each.
   classic: how it was until 2026-12-29 */
const ORDERS = { 12: ['follow'], '12h': ['lock'], 13: ['hold'], 14: ['spread'], 15: ['gate'], 8: ['help'], '8h': ['watch'] };
export const PRESETS = {
  standard: { 7: ['fire'], 6: ['blade'], 4: ['lineL'], 5: ['lineR'], 0: ['push'], 1: ['tuck'], 2: ['reload', 'use'], 3: ['last'], '3h': ['stow'], '6+3': ['throw'], '6+2': ['nade'], 10: ['grab'], 11: ['kick'], ...ORDERS, '6+12': ['squadNext'] },
  classic: { 7: ['fire'], 6: ['blade'], 4: ['grab'], 5: ['squadNext'], '5h': ['lineR'], '5+11': ['lineL'], 0: ['push'], 2: ['tuck'], 1: ['use'], '1h': ['reload'], 3: ['nade'], '6+3': ['throw'], 10: ['last'], '10h': ['stow'], 11: ['kick'], ...ORDERS },
};
// what the keys of one of two on one machine come out as (duokeys.js): their own, whatever the player made of a controller
export const KEYS_PAD = { 7: ['fire'], 6: ['blade'], 4: ['grab'], 5: ['lineR'], '5+11': ['lineL'], 0: ['push'], 2: ['tuck'], 1: ['use'], 3: ['nade'], 10: ['stow'], '10h': ['last'], 11: ['kick'] };
const copy = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [...v]]));
export const preset = name => copy(PRESETS[name] || PRESETS.standard);
const flat = m => JSON.stringify(Object.keys(m).sort().map(k => [k, [...m[k]].sort()]));
export const presetNow = m => Object.keys(PRESETS).find(n => flat(PRESETS[n]) === flat(m)) || '';
// a map from storage or from somebody's code: known actions on real places. null: it is no map
export function cleanMap(v, known) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const out = {};
  for (const p of Object.keys(v)) if (isPlace(p) && Array.isArray(v[p])) { const l = [...new Set(v[p].filter(id => known(id)))].slice(0, 4), c = l.find(id => isCombo(id)); if (l.length) out[p] = c ? [c] : l; }
  return Object.keys(out).length ? out : null;
}
export const isCombo = id => /^c(\d|1[01])$/.test(id), comboSlot = id => +id.slice(1);
// the map before this one, { made on: now on }, ten acts that changed places: classic with those buttons moved. A player who changed nothing has the new standard
export function fromOld(old) {
  if (!old || typeof old !== 'object') return null; const ks = [0, 1, 2, 3, 4, 5, 6, 7, 10, 11], got = ks.map(i => old[i]); if (new Set(got).size !== ks.length || !got.every(i => ks.includes(i)) || got.every((g, n) => g === ks[n])) return null;
  const to = i => old[i] ?? i, out = {}; for (const [p, l] of Object.entries(PRESETS.classic)) { const s = splitPlace(p); out[(s.held != null ? to(s.held) + '+' : '') + to(s.at) + s.how] = [...l]; } return out;
}
// combos kept a controller's button of their own until then (groups' pad: [button] or [held, button]): on the map now. What was there gives way, as it did
export function takeGroups(map, groups) { let n = 0; for (const g of groups || []) if (g && Array.isArray(g.pad)) { const p = g.pad.join('+'); if (isPlace(p) && Number.isInteger(g.k)) { map[p] = ['c' + g.k]; n++; } delete g.pad; } return n; }
// every place an action is on, the plainest first
const plain = p => { const s = splitPlace(p); return s.held != null ? 3 : s.how === 'd' ? 2 : s.how === 'h' ? 1 : 0; };
export const placesOf = (map, id) => Object.keys(map).filter(p => map[p].includes(id)).sort((a, b) => plain(a) - plain(b) || splitPlace(a).at - splitPlace(b).at);
// everything on one button, by how it is pressed: [[place, ids]]
export const rowsOf = (map, at) => Object.keys(map).filter(p => splitPlace(p).at === at).sort((a, b) => plain(a) - plain(b) || splitPlace(a).held - splitPlace(b).held).map(p => [p, map[p]]);

/* The clock. HOLD: this long down is held. TWICE: a second press within this is a double one. TAP: how long a press made at the let-go lasts, so the rules see it.
   A button with nothing but a press on it answers at once; one that has a hold or a double as well can only tell which it was a moment later. One held with another answers at once.
   down(place, ids), up(place, ids, ms, cancelled); spare(button): another was pressed with this one held, so what letting this one go would have done is not done */
export const HOLD = 0.22, TWICE = 0.25, TAP = 0.06, STEP_MAX = 0.05;
export function makePad({ down, up, spare = () => { } }) {
  let map = {}; const at = new Map(), taps = [];
  const has = p => map[p] && map[p].length, begin = (b, p) => { b.on = p; b.ids = map[p]; b.t = 0; b.wait = ''; down(p, b.ids); }, end = (b, cancelled) => { if (b.on) up(b.on, b.ids, b.t * 1000, cancelled); b.on = null; };
  const tap = p => { const old = taps.find(q => q.on === p); if (old) { taps.splice(taps.indexOf(old), 1); end(old); } /* (tapped again before the last tap was over: two taps, not one long one) */ const b = { on: null, t: 0 }; begin(b, p); taps.push(b); };
  const press = i => {
    const was = at.get(i); if (was && was.wait === 'twice') { begin(was, i + 'd'); return; }
    const b = { on: null, ids: null, t: 0, wait: '' }; at.set(i, b);
    const held = [...at.keys()].reverse().find(k => k !== i && at.get(k).wait !== 'twice' && has(k + '+' + i)); // (the last one pressed, of those held)
    if (held != null) { const h = at.get(held); if (h.wait) h.wait = 'spent'; spare(held); begin(b, held + '+' + i); return; }
    if (has(i + 'h') || has(i + 'd')) b.wait = 'hold'; else if (has(i)) begin(b, String(i));
  };
  const lift = i => { const b = at.get(i); if (!b || b.wait === 'twice') return; if (b.on) end(b); else if (b.wait === 'hold') { if (has(i + 'd')) { b.wait = 'twice'; b.t = 0; return; } if (has(i)) tap(String(i)); } at.delete(i); };
  const api = {
    use(m) { if (m !== map) { api.stop(); map = m; } }, get map() { return map; },
    // once a poll: isDown(i), and the seconds since the last one, capped, so a slow frame makes no press a hold
    poll(isDown, dt) {
      dt = Math.min(dt, STEP_MAX); for (const b of [...taps]) { b.t += dt; if (b.t > TAP) { taps.splice(taps.indexOf(b), 1); end(b); } }
      for (const [i, b] of [...at]) { b.t += dt; if (b.wait === 'hold' && b.t >= HOLD && isDown(i)) { if (has(i + 'h')) begin(b, i + 'h'); else if (has(i)) begin(b, String(i)); else b.wait = 'spent'; } else if (b.wait === 'twice' && b.t >= TWICE && !isDown(i)) { at.delete(i); if (has(i)) tap(String(i)); } }
      for (const i of BUTTONS) { const d = isDown(i), b = at.get(i), was = !!b && b.wait !== 'twice'; if (d && !was) press(i); else if (!d && was) lift(i); }
    },
    // everything let go as if taken away; a button still down does nothing more until it is pressed again
    stop(isDown = null) { for (const b of [...taps, ...at.values()]) end(b, true); taps.length = 0; at.clear(); if (isDown) for (const i of BUTTONS) if (isDown(i)) at.set(i, { on: null, ids: null, t: 0, wait: 'spent' }); },
    get busy() { return at.size + taps.length > 0; },
  }; return api;
}
