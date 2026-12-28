// Two players on one machine (duo.html): the screen in two halves, each the whole game in a frame of its own (./#seat0, ./#seat1: duoseat.js), both stepping the same battle.
// This page is the clock: every tick it asks each half for its player's command and gives both to both. The rules replay to the last bit, so the halves stay one battle; their hashes are compared as they go.
import '@fontsource/big-shoulders-display/700';
import './duo.css';
import { WORDS } from './words.js';
import { keyName } from './keys.js';
import { SIDES, sideFor, padOf, isTheirs, looking, deal } from './duokeys.js';

const STEP = 1 / 60, AGAIN = 7, CHECK = 120, W = WORDS.duo, el = (t, c, text) => { const e = document.createElement(t); if (c) e.className = c; if (text) e.textContent = text; return e; };
const S = { seats: [null, null], began: false, acc: 0, tick: 0, over: null, apart: 0, side: 'right', down: new Set(), since: null }, root = document.getElementById('duo');
const real = () => (navigator.getGamepads ? [...(navigator.getGamepads() || [])] : []).filter(g => g && g.connected && g.mapping === 'standard'), byKeys = () => !real().length;
window.__duo = {
  pads(seat) { const d = deal(real()); return seat && !d[1].length ? [padOf(S.side, S.down, S.since, performance.now())] : d[seat]; },
  // a key, from whichever half has the keyboard: true when it is the second player's (never with a modifier of the browser's, or in a field)
  key(e) { if (!S.began || !byKeys() || e.ctrlKey || e.metaKey || e.altKey || !isTheirs(S.side, e.code) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName)) return false; if (e.type === 'keydown') S.down.add(e.code); else S.down.delete(e.code); const l = looking(S.side, S.down); S.since = l ? S.since ?? performance.now() : null; return true; },
  join(seat, api) { S.seats[seat] = api; if (S.seats[0] && S.seats[1]) { S.side = sideFor(S.seats[0].forward()); start.disabled = false; start.textContent = W.start; start.focus(); drawCard(); } },
  again() { S.over = null; S.acc = 0; for (const s of S.seats) s.start(); frames[0].contentWindow.focus(); }, leave() { location.href = './'; }, state: S,
};
const halves = [0, 1].map(i => { const h = el('div', 'half'), f = el('iframe'), tag = el('div', 'tag'); f.src = './#seat' + i; f.title = W.who[i]; f.allow = 'gamepad; autoplay; fullscreen; pointer-lock'; tag.hidden = true; h.append(f); let shield = null; if (i) { shield = el('div', 'shield'); shield.onmousedown = e => { e.preventDefault(); frames[0].contentWindow.focus(); }; h.append(shield); } h.append(tag); root.append(h); return { f, tag, shield }; });
const frames = halves.map(h => h.f), card = el('div'), start = el('button', '', W.wait), back = el('button', 'back', W.back); card.id = 'card'; start.disabled = true;
const keysRow = (codes, says) => { const dt = el('dt'); for (const c of codes) dt.append(el('kbd', '', keyName(c))); return [dt, el('dd', '', says)]; };
const first = B => { const s = S.seats[0]; if (!s) return []; const k = s.keys(), on = (...a) => a.map(x => k[x]).filter(Boolean); return [[on('forward', 'back', 'left', 'right'), B.move], [on('grab'), B.run], [on('push'), B.jump], [on('lineL', 'lineR'), B.ropes], [on('tuck'), B.roll]].filter(r => r[0].length).map(r => keysRow(...r)); };
let drawn = '';
function drawCard() {
  const pads = real().length, k = pads + S.side + !!S.seats[0]; if (k === drawn && card.children.length) return; drawn = k; const two = el('div', 'two'), sec = (i, line, rows) => { const s = el('section'), dl = el('dl'); s.append(el('h2', '', W.who[i]), el('p', '', line)); for (const r of rows) dl.append(...r); s.append(dl); return s; };
  const K = SIDES[S.side], of = n => Object.keys(K.buttons).filter(c => K.buttons[c] === n), B = W.does;
  two.append(sec(0, pads > 1 ? W.mousePad : W.mouse, first(B)), sec(1, pads ? W.pad : W.keys, pads ? [] : [keysRow(K.move, B.move), keysRow(K.look, B.look), keysRow(of(4), B.run), keysRow(of(0), B.jump), keysRow([...of(6), ...of(7)], B.hands), keysRow(of(2), B.roll)]));
  const row = el('div', 'row'); row.append(start, back); card.replaceChildren(el('h1', '', W.title), two, el('p', 'rule', W.rule), row);
}
document.body.append(card); drawCard();
start.onclick = () => { if (start.disabled || S.began) return; S.began = true; card.hidden = true; window.__duo.again(); }; back.onclick = () => window.__duo.leave();
for (const t of ['keydown', 'keyup']) window.addEventListener(t, e => { if (window.__duo.key(e)) e.preventDefault(); }, true); window.addEventListener('blur', () => { if (!document.hasFocus()) { S.down.clear(); S.since = null; } });

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, 0.1); last = now; if (!S.began) { drawCard(); return; }
  const k = byKeys(); if (k !== S.keysOn) S.seats[1].says(S.keysOn = k);
  const ok = S.seats.map(s => s.ready()), paused = S.seats.map(s => s.paused()); halves.forEach((h, i) => { h.tag.hidden = !(paused[1 - i] && !paused[i]); h.tag.textContent = W.paused; if (h.shield) h.shield.hidden = paused[i]; });
  if (!ok[0] || !ok[1]) { S.acc = 0; return; } if (document.activeElement !== frames[0] && document.hasFocus()) frames[0].contentWindow.focus(); // (the keyboard is heard by the first half, for both)
  S.acc += dt * S.seats[0].rate(); let n = 0;
  while (S.acc >= STEP && n < 6) { const c = S.seats.map(s => JSON.stringify(s.ask())); for (const s of S.seats) s.step(c.map(j => JSON.parse(j))); S.acc -= STEP; n++; if (++S.tick % CHECK === 0 && S.seats[0].hash() !== S.seats[1].hash()) { S.apart++; console.error('duo: the two halves are not the same battle, tick', S.tick); window.__duo.again(); return; } }
  if (n === 6) S.acc = 0; for (const s of S.seats) s.at(S.acc);
  // it is over: the next one begins by itself
  const p = S.seats[0].phase(); if (p === 'lost' || p === 'free') { S.over ??= now; if (now - S.over > AGAIN * 1000) window.__duo.again(); } else S.over = null;
}
requestAnimationFrame(frame);
