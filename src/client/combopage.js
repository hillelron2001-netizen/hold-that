// Combos, the page: Settings, Keys. The player's own, each with what begins it, and one of them opened to put its steps together. What a combo is, and what it does in a battle, is combos.js
import { ORDERS, ACTS, EXTRA, GROUPS_MAX, cleanKeys, withGroups } from './touchkeys.js';
import { GROUP_ICONS, iconSvg, stepIcon } from './touchicons.js';
import { READY, freeSlot, delayOf, holdOf, MINE } from './combos.js';
const GALLERY = [['moves', ['tPush', 'tGrab', 'xWall', 'xView', 'tTuck', 'tKick', 'tLineL', 'tLineR', 'tUse', 'xThird', 'xMap', 'xCops']], ['arms', ['tFire', 'tBlade', 'tThrow', 'xScope', 'tNade', 'tReload', 'xGun', 'xKnife', 'xRifle', 'xNades', 'xPistol', 'xShotgun', 'xLast', 'tStow', 'xLay', 'xBoom']], ['orders', ORDERS]];
/* get, set: the stored layout, combos in it. words(): the page's words; names(id): a move's; on(g): the names of what begins it.
   touch: a phone; roomy(): whether this layout has buttons to stand among; placed(k), place(k): whether it has a button on the screen, and to it; canTry(), tryIt(): into a battle; gone(): the one open was deleted, where there is no list to go back to (the panel at a key) */
export function makeComboPage({ box, get, set, words, names, on, touch, roomy, placed, place, canTry, tryIt, gone = () => { }, click }) {
  let cur = null, sel = -1, faces = false, kind = GALLERY[0][0], note = '', undo = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), W = () => words(), all = () => cleanKeys(get()).groups, one = () => all().find(g => g.k === cur) || null;
  const change = f => { set(withGroups(get(), G => { const g = G.find(q => q.k === cur); if (g) f(g, G); })); }, label = c => c.o ? W().orders[c.o] : names(c.id);
  const caps = g => on(g).map(n => `<kbd>${esc(n)}</kbd>`).join('');
  const seg = (k, vals, on, name) => `<div class="cbo"><b>${esc(name)}</b><div class="seg" role="group" aria-label="${esc(name)}">${vals.map(([v, t]) => `<button data-f="${k}${v}" data-${k}="${v}" aria-pressed="${v === on}">${esc(t)}</button>`).join('')}</div></div>`;
  const said = () => `<p class="cbn" role="status">${esc(note)}${undo ? ` <button class="chip" data-f="undo" data-undo>${esc(W().undo)}</button>` : ''}</p>`;
  const list = () => { const w = W(), G = all(), room = G.length < GROUPS_MAX, have = r => G.some(g => g.n === w.readyNames[r.n]), mini = c => `<span class="mini">${c.map(s => iconSvg(stepIcon(s))).join('')}</span>`;
    return `${note ? said() : ''}<div class="cbl">${G.map(g => `<button class="cbc" data-f="o${g.k}" data-open="${g.k}"><i>${iconSvg(g.i)}</i><b>${esc(g.n)}</b>${mini(g.c)}<span class="on">${caps(g)}</span></button>`).join('')}${room ? `<button class="cbc new" data-f="new" data-new><i>+</i><b>${esc(w.new)}</b></button>` : ''}</div>
      ${room && READY.some(r => !have(r)) ? `<h3>${esc(w.ready)}</h3><div class="cbl">${READY.map((r, i) => have(r) ? '' : `<button class="cbc" data-f="r${i}" data-ready="${i}"><i>${iconSvg(r.i)}</i><b>${esc(w.readyNames[r.n])}</b>${mini(r.c)}<span class="on">+</span></button>`).join('')}</div>` : ''}`; };
  const edit = g => { const w = W(), s = g.c[sel];
    const link = (c, i) => { if (!i) return ''; const d = delayOf(c); return `<i class="lk${d ? '' : ' with'}">${d ? d > 1 ? `${esc(w.whens[d])}<br>→` : '→' : '+'}</i>`; }, under = c => c.o ? w.who({ n: c.who === 'all' ? 0 : c.who + 1 }) : holdOf(c) ? w.holds[holdOf(c)] : '';
    return `<div class="cbe"><div class="cbh"><button data-f="back" data-back aria-label="${esc(w.back)}">${iconSvg('back')}</button><button data-f="faces" data-faces aria-expanded="${faces}" aria-label="${esc(w.symbol)}">${iconSvg(g.i)}</button><input id="cbName" maxlength="14" aria-label="${esc(w.name)}" value="${esc(g.n)}">${canTry() && g.c.length ? `<button class="try" data-f="try" data-try aria-label="${esc(w.try)}">${iconSvg('try')}<span>${esc(w.try)}</span></button>` : ''}<button data-f="del" data-del aria-label="${esc(w.del)}">${iconSvg('bin')}</button></div>
      ${faces ? `<div class="cbi">${GROUP_ICONS.map((k, i) => `<button data-f="i${k}" data-icon="${k}" aria-pressed="${k === g.i}" aria-label="${esc(`${w.symbol} ${i + 1}`)}">${iconSvg(k)}</button>`).join('')}</div>` : ''}
      <div class="cbs" role="group" aria-label="${esc(w.steps)}">${g.c.map((c, i) => `${link(c, i)}<button data-f="s${i}" data-step="${i}" aria-pressed="${i === sel}">${iconSvg(stepIcon(c))}<b>${esc(label(c))}</b><small>${esc(under(c))}</small></button>`).join('') || `<p>${esc(w.first)}</p>`}</div>
      ${s ? `<div class="cbx">${sel ? seg('d', w.whens.map((t, v) => [v, t]), delayOf(s), w.when) : ''}${s.o ? seg('who', ['all', 0, 1, 2, 3, 4].map(v => [v, v === 'all' ? w.everyone : v + 1]), s.who, w.whoLabel) : seg('h', w.holds.map((t, v) => [v, t]), holdOf(s), w.hold)}<div class="cbf"><button class="chip" data-f="mv-1" data-mv="-1" aria-label="${esc(w.sooner)}" ${sel ? '' : 'disabled'}>←</button><button class="chip" data-f="mv1" data-mv="1" aria-label="${esc(w.later)}" ${sel < g.c.length - 1 ? '' : 'disabled'}>→</button><button class="chip" data-f="cut" data-cut>${esc(w.cut)}</button></div></div>` : g.c.length ? `<p class="cbt">${esc(w.tapStep)}</p>` : ''}
      ${touch ? `<div class="cbon"><div class="cbb"><b>${esc(w.phone)}</b>${roomy() ? `<button class="keybtn" data-f="place" data-place>${esc(placed(g.k) ? w.move : w.place)}</button>` : `<small>${esc(w.noRoom)}</small>`}</div></div>` : ''}${said()}
      ${touch && g.c.length ? seg('all', [[1, w.doesAll], [0, w.opens]], g.all, w.tap) : ''}
      </div>${g.c.length < 12 ? `<div class="cba"><div class="seg cbk">${GALLERY.map(([k]) => `<button data-f="k${k}" data-kind="${k}" aria-pressed="${k === kind}">${esc(w.add[k])}</button>`).join('')}</div>` + GALLERY.map(([k, l]) => `<h3>${esc(w.add[k])}</h3><div class="cbg${k === kind ? ' on' : ''}">${l.filter(a => k === 'orders' || ACTS.includes(a) || EXTRA.includes(a)).map(a => { const c = k === 'orders' ? { o: a } : { id: a }; return `<button data-f="a${a}" data-add${c.o ? '-o' : ''}="${a}">${iconSvg(stepIcon(c))}<b>${esc(label(c))}</b></button>`; }).join('')}</div>`).join('') + '</div>' : ''}`; };
  // drawn again after every change; the lit control stays lit, by its data-f, for a keyboard and a controller
  const draw = focus => { const f = focus || (box.contains(document.activeElement) && document.activeElement.dataset.f), g = one(), y = box.querySelector('.cbs')?.scrollLeft; if (!g) { cur = null; sel = -1; } box.innerHTML = g ? edit(g) : list(); const strip = box.querySelector('.cbs'); if (strip) strip.scrollLeft = y ?? 0;
    const b = f && [...box.querySelectorAll('[data-f]')].find(e => e.dataset.f === f); if (b) b.focus({ preventScroll: true }); };
  // another page of the same place: from its top
  const turn = f => { draw(f); if (box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' }); };
  const put = (g, G) => { G.push(g); };
  const api = {
    get at() { return cur; },
    // shown again, from the top or at one of them
    open(k = null) { cur = k; sel = -1; faces = false; note = ''; undo = null; draw(); },
    // back one: from a combo to them all. False: it was at them all
    up() { if (cur === null) return false; const k = cur; cur = null; sel = -1; faces = false; note = ''; turn(`o${k}`); return true; },
  };
  const scroll = () => { const s = box.querySelector('[data-step][aria-pressed=true]'); if (s) s.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset; click(); if (!('undo' in d)) { note = ''; undo = null; }
    if (d.open) { cur = +d.open; sel = -1; turn('back'); } else if ('back' in d) api.up();
    else if ('new' in d || d.ready) { const r = READY[d.ready], G = all(), k = freeSlot(G); if (k < 0) return; set(withGroups(get(), l => put(r ? { k, n: W().readyNames[r.n], i: r.i, all: 1, c: r.c, ...(r.key && !G.some(g => g.key && g.key.join() === r.key.join()) ? { key: r.key } : {}) } : { k, n: W().fresh({ n: k + 1 }), i: GROUP_ICONS[k % GROUP_ICONS.length], all: 1, c: [] }, l))); cur = k; sel = -1; turn('back'); }
    else if (d.kind) { kind = d.kind; draw(); } else if ('faces' in d) { faces = !faces; draw(); } else if (d.icon) { change(g => { g.i = d.icon; }); faces = false; draw('faces'); }
    else if ('del' in d) { const was = get(); undo = () => set(was); note = W().gone({ name: one().n }); set(withGroups(was, G => { G.splice(G.findIndex(g => g.k === cur), 1); })); cur = null; sel = -1; if (touch) turn('undo'); else gone(); }
    else if ('undo' in d) { const f = undo; undo = null; note = ''; f(); draw('new'); }
    else if (d.step) { sel = sel === +d.step ? -1 : +d.step; draw(); scroll(); } else if (d.add || d.addO) { change(g => { g.c.push(d.add ? { id: d.add } : { o: d.addO, who: 'all' }); }); draw(); const s = box.querySelector('.cbs'); s.scrollLeft = s.scrollWidth; }
    else if (d.d) { change(g => { g.c[sel].d = +d.d; }); draw(); } else if (d.h) { change(g => { g.c[sel].h = +d.h; }); draw(); } else if (d.who) { change(g => { g.c[sel].who = d.who === 'all' ? 'all' : +d.who; }); draw(); }
    else if (d.mv) { const to = sel + +d.mv; change(g => { const [s] = g.c.splice(sel, 1); g.c.splice(to, 0, s); }); sel = to; draw(); scroll(); } else if ('cut' in d) { change(g => { g.c.splice(sel, 1); }); sel = Math.min(sel, one().c.length - 1); draw(sel < 0 ? 'back' : `s${sel}`); }
    else if (d.all) { change(g => { g.all = +d.all; }); draw(); }
    else if ('place' in d) place(cur); else if ('try' in d) tryIt(); });
  // a name typed: the page is not drawn again under the keyboard
  box.addEventListener('input', e => { if (e.target.id === 'cbName') change(g => { g.n = e.target.value; }); });
  return api;
}

/* the whole setup as a code, out and in: every key, the controller, the phone's buttons and the combos. code(): it; take(text): puts one on and gives back the way to undo it, or null for no setup */
export function makeSetup({ box, words, code, take, click }) {
  let sheet = '', note = '', undo = null; const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), W = () => words();
  const draw = () => { const w = W(); box.innerHTML = `<label>${esc(w.setup)}</label><div class="chips"><button class="chip" data-copy>${esc(w.copy)}</button><button class="chip" data-paste aria-expanded="${sheet === 'in'}">${esc(w.paste)}</button>${undo ? `<button class="chip" data-undo>${esc(w.undo)}</button>` : ''}</div>${sheet ? `<textarea rows="2" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(w.codeLabel)}" placeholder="${esc(w.codeHere)}" ${sheet === 'in' ? '' : 'readonly'}>${sheet === 'in' ? '' : esc(code())}</textarea>` : ''}<p class="cbn" role="status">${esc(note)}</p>`; }, say = t => { note = t; box.querySelector('.cbn').textContent = t; };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; click(); note = '';
    if ('copy' in b.dataset) { sheet = 'out'; undo = null; draw(); const t = box.querySelector('textarea'); t.focus({ preventScroll: true }); t.select(); if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => say(W().copied), () => say(W().copyIt)); else say(W().copyIt); }
    else if ('paste' in b.dataset) { sheet = sheet === 'in' ? '' : 'in'; undo = null; draw(); const t = box.querySelector('textarea'); if (t) t.focus(); } else { const f = undo; undo = null; sheet = ''; f(); draw(); } });
  box.addEventListener('input', e => { const v = e.target.value; if (sheet !== 'in' || !v.trim()) return; const was = take(v); if (!was) { say(W().badCode); return; } undo = was; note = W().taken; sheet = ''; draw(); });
  draw(); return { close() { sheet = note = ''; undo = null; draw(); } };
}
