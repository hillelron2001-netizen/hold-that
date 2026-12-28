// The panel that opens at a key of the drawn keyboard (Settings, Keys): what is on it, alone and with Shift, Ctrl or Alt held, everything that may be put on it, a combo made on the spot, and the words an order hears.
// Nothing taken is run over: a key somebody has asks first (ask). What a key does and how it is changed is main.js's (the hooks); here is only the panel
import { MODS, chord, modOf, splitChord, isKept } from './keychord.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* words(); icon(id), combIcon(i); name(code); label(id); keyOf(x): the key of { id } or { k }; groups(): [[title, [id]]]; on(code): { ids, combo }; fixed(code); combos(); ask(x, code): null when nothing is in its way, else { what, both, swap };
   put(x, code, how): what came of it, in words; off(x); fresh(code): a new combo's k; undo(): puts the last change back; combo(k, on): the combo's own page shown in here, or put back; hearing(): a combo waits for its key;
   voice: { on, turn, words(id), say(id, text) }; changed(): the drawing is drawn again; click() */
export function makeKeyPanel(H) {
  const box = document.createElement('div'); box.id = 'keyPanel'; box.hidden = true; box.setAttribute('role', 'dialog'); H.host.append(box);
  let at = null, mod = '', view = 'key', tab = 0, moving = null, asked = null, note = '', undoable = false, spot = null, editing = null, down = null;
  const code = () => at && chord(mod, at), W = () => H.words(), nameOf = x => x.id ? H.label(x.id) : (H.combos().find(g => g.k === x.k) || {}).n || '', faceOf = x => x.id ? H.icon(x.id) : H.combIcon((H.combos().find(g => g.k === x.k) || {}).i);
  const row = x => '<div class="kpr"><i>' + faceOf(x) + '</i><b>' + esc(nameOf(x)) + '</b>' + (x.id ? '' : '<button class="chip" data-edit="' + x.k + '">' + esc(W().edit) + '</button>') + '<button class="chip" data-move="' + esc(x.id || '') + '" data-k="' + (x.k ?? '') + '">' + esc(W().other) + '</button><button class="chip" data-off="' + esc(x.id || '') + '" data-k="' + (x.k ?? '') + '">' + esc(W().off) + '</button></div>' + said(x);
  // an order hears the player's own words for it, and Talk is what listens: both are set where their key is
  const said = x => { const w = x.id && H.voice.words(x.id); return w == null && x.id !== 'talk' ? '' : '<label class="kpv"><span>' + esc(x.id === 'talk' ? W().voice : W().says) + '</span>' + (x.id === 'talk' ? '' : '<input data-say="' + x.id + '" maxlength="40" spellcheck="false" autocomplete="off" value="' + esc(w) + '">') + '<button class="chip" data-voice aria-pressed="' + !!H.voice.on() + '">' + esc(H.voice.on() ? W().voiceOn : W().voiceOff) + '</button></label>'; };
  const head = () => '<div class="kph"><kbd>' + esc(at ? H.name(code()) : W().none) + '</kbd>' + (moving ? '<b>' + esc(nameOf(moving)) + '</b>' : '') + '<span></span>' + (undoable ? '<button class="chip" data-undo>' + esc(W().undo) + '</button>' : '') + '<button class="kpx" data-close aria-label="' + esc(W().close) + '">×</button></div>';
  const mods = () => !at || modOf(at) ? '' : '<div class="seg kpm">' + ['', ...MODS].map(m => { const c = chord(m, at), o = H.on(c), x = o.combo || o.ids[0]; return '<button data-mod="' + m + '" aria-pressed="' + (m === mod) + '" ' + (isKept(c) ? 'disabled title="' + esc(W().browser) + '"' : '') + '>' + esc(m ? m + ' +' : W().alone) + (x ? '<i>' + (o.combo ? H.combIcon(o.combo.i) : H.icon(x)) + '</i>' : '') + '</button>'; }).join('') + '</div>';
  function main() {
    const c = code(), o = H.on(c), G = H.groups(), n = G.length, xs = [...o.ids.map(id => ({ id })), ...(o.combo ? [{ k: o.combo.k }] : [])], tile = (x, k) => '<button class="kpt" data-put="' + esc(x.id || '') + '" data-k="' + (x.k ?? '') + '" title="' + esc(nameOf(x)) + '" aria-pressed="' + (k === c) + '"><i>' + faceOf(x) + '</i><b>' + esc(nameOf(x)) + '</b><small>' + esc(k ? H.name(k) : '') + '</small></button>';
    return mods() + (xs.length ? xs.map(row).join('') : '<p class="kpn">' + esc(W().nothing) + '</p>') + (note ? '<p class="kpn on" role="status">' + esc(note) + '</p>' : '')
      + (/^(Control|Alt|Ctrl)/.test(c) ? '<p class="kpn">' + esc(W().warn) + '</p>' : '')
      + '<div class="seg kpg">' + [...G.map(g => g[0]), W().combos].map((t, i) => '<button data-tab="' + i + '" aria-pressed="' + (i === tab) + '">' + esc(t) + '</button>').join('') + '</div><div class="kpa">'
      + (tab < n ? G[tab][1].map(id => tile({ id }, H.keyOf({ id }))).join('') : (modOf(c) ? '' : '<button class="kpt new" data-fresh><i>+</i><b>' + esc(W().fresh) + '</b><small></small></button>') + H.combos().map(g => tile({ k: g.k }, H.keyOf({ k: g.k }))).join('')) + '</div>';
  }
  const ask = () => '<p class="kpq">' + esc(W().taken({ k: H.name(asked.code), what: asked.what })) + '</p><div class="kpo">' + (asked.both ? '<button class="btn" data-how="both">' + esc(W().both) + '</button>' : '') + (asked.swap ? '<button class="btn' + (asked.both ? ' ghost' : '') + '" data-how="swap">' + esc(W().swap({ what: asked.what, k: H.name(asked.swap) })) + '</button>' : '') + '<button class="btn ghost" data-how="take">' + esc(W().take({ what: asked.what })) + '</button><button class="btn ghost" data-cancel>' + esc(W().cancel) + '</button></div>';
  function draw() {
    box.dataset.view = view; if (view === 'combo') { box.innerHTML = head(); H.combo(editing, box); } else { if (editing != null) { H.combo(editing, null); editing = null; } box.innerHTML = head() + (view === 'ask' ? ask() : view === 'press' ? '<p class="kpq">' + esc(W().press) + '</p>' + (note ? '<p class="kpn on" role="status">' + esc(note) + '</p>' : '') + '<div class="kpo"><button class="btn ghost" data-cancel>' + esc(W().cancel) + '</button></div>' : main()); }
    H.changed(); stand();
  }
  // over its key, or under it where there is no room, and never off the screen
  function stand() {
    const el = at && H.host.querySelector('#keyboard [data-code="' + at + '"]') || spot, r = el && el.isConnected && el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, c = r && r.width ? r : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0 };
    const x = Math.max(8, Math.min(innerWidth - w - 8, c.left + c.width / 2 - w / 2)), y = c.top - h - 8 >= 8 ? c.top - h - 8 : c.bottom + h + 8 <= innerHeight ? c.bottom + 8 : Math.max(8, innerHeight - h - 8);
    box.style.left = x + 'px'; box.style.top = y + 'px'; const b = box.getBoundingClientRect(); if (Math.abs(b.left - x) > 1 || Math.abs(b.top - y) > 1) { box.style.left = 2 * x - b.left + 'px'; box.style.top = 2 * y - b.top + 'px'; }
  }
  const go = v => { view = v; draw(); };
  function to(x, c, how) { if (!how) { const a = H.ask(x, c); if (a) { asked = { x, code: c, ...a }; moving = x; go('ask'); return; } } note = H.put(x, c, how) || ''; undoable = true; moving = asked = null; const s = splitChord(c); at = s.code; mod = s.mod; go('key'); }
  const api = {
    get code() { return box.hidden ? null : at; }, get open() { return !box.hidden; }, get listening() { return !box.hidden && view === 'press'; }, box,
    // at a key; or, for an action (or a combo) chosen from the list, straight to waiting for its new key
    show(c, el = null, x = null) { if (editing != null) H.combo(editing, null); editing = null; const s = splitChord(c); at = c ? s.code : null; mod = s.mod; spot = el; moving = x; asked = null; note = ''; undoable = false; box.hidden = false; const has = H.on(code()), g = H.groups().findIndex(q => q[1].includes(has.ids[0])); tab = has.combo ? H.groups().length : Math.max(0, g); go(x ? 'press' : 'key'); },
    close() { if (box.hidden) return; if (editing != null) H.combo(editing, null); editing = null; box.hidden = true; at = spot = moving = null; box.innerHTML = ''; H.changed(); },
    stand,
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || editing != null && b.closest('#combos')) return; e.stopPropagation(); const d = b.dataset, x = d.k ? { k: +d.k } : { id: d.put || d.move || d.off }; H.click();
    if ('close' in d) { if (view === 'combo') go('key'); else api.close(); } else if ('mod' in d) { mod = d.mod; note = ''; go('key'); } else if ('tab' in d) { tab = +d.tab; draw(); }
    else if ('put' in d) { if (H.keyOf(x) !== code()) { note = ''; to(x, code()); } } else if ('move' in d) { moving = x; note = ''; go('press'); } else if ('off' in d) { note = H.off(x) || ''; undoable = true; draw(); }
    else if ('how' in d) to(asked.x, asked.code, d.how); else if ('cancel' in d) { moving = asked = null; note = ''; if (at) go('key'); else api.close(); } else if ('undo' in d) { H.undo(); undoable = false; note = ''; draw(); }
    else if ('edit' in d) { editing = +d.edit; go('combo'); } else if ('fresh' in d) { const c = code(), a = H.ask({ k: -1 }, c); if (a && !b.dataset.sure) { asked = null; note = W().taken({ k: H.name(c), what: a.what }) + ' ' + W().freeFirst; draw(); return; } const k = H.fresh(c); if (k == null) return; undoable = true; editing = k; go('combo'); }
    else if ('voice' in d) { H.voice.turn(!H.voice.on()); draw(); }
  });
  box.addEventListener('input', e => { if (e.target.dataset.say) H.voice.say(e.target.dataset.say, e.target.value); });
  // the panel's keys, before the game's: Esc is the way out of it, and a key awaited is the answer. Shift, Ctrl or Alt let go alone is itself
  const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('keydown', e => {
    if (box.hidden || H.hearing()) return; if (e.code === 'Escape') { eat(e); if (e.repeat) return; if (view === 'key') api.close(); else if (at) { moving = asked = null; note = ''; go('key'); } else api.close(); return; }
    if (view !== 'press') return; eat(e); if (e.repeat) return; if (modOf(e.code)) { down = e.code; return; } down = null; const c = chord(e.ctrlKey ? 'Ctrl' : e.altKey ? 'Alt' : e.shiftKey ? 'Shift' : '', e.code); if (isKept(c) || H.fixed(c)) { note = W().browser; draw(); return; } note = ''; to(moving, c);
  }, true);
  addEventListener('keyup', e => { if (box.hidden || view !== 'press' || !down || e.code !== down) return; eat(e); down = null; to(moving, e.code); }, true);
  addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !(e.target.closest && e.target.closest('#keyboard [data-code],#keymap [data-act]'))) api.close(); }, true);
  for (const k of ['pointerdown', 'mousedown', 'mouseup', 'wheel']) box.addEventListener(k, e => e.stopPropagation());
  addEventListener('resize', () => { if (!box.hidden) stand(); });
  return api;
}
