// Two players on one machine (duo.html): the screen in two halves, each the whole game in a frame of its own (./#seat0, ./#seat1: duoseat.js), both stepping the same battle.
// This page is the clock: every tick it asks each half for its player's command and gives both to both. The rules replay to the last bit, so the halves stay one battle; their hashes are compared as they go.
// Or each has a screen of their own: the second half is then a window of its own on the other one, opened from the card, and this page holds the first alone.
// It also has the keyboard and the controllers: what each player plays with is chosen on the card before the start (duokeys.js), and whatever is no mouse reaches a half as a controller.
import '@fontsource/big-shoulders-display/700';
import './duo.css';
import { WORDS } from './words.js';
import { keyName, MOUSE_ACTIONS } from './keys.js';
import { store, SET } from './settings.js';
import { MAPS, MODES } from '../sim/index.js';
import { GAMES, canFight, roomsFor, cleanPlay, duoPlan, stepIn } from './duoplan.js';
import { CHOICES, layoutFor, codesOf, padOf, looking, isPad, padKey, padPressed, padLabel, assign, handsOf } from './duokeys.js';

const STEP = 1 / 60, AGAIN = 7, CHECK = 120, W = WORDS.duo, el = (t, c, text) => { const e = document.createElement(t); if (c) e.className = c; if (text) e.textContent = text; return e; };
// picks: what was chosen (null: nothing yet); hands: what each plays with; mine: whose controller is which; pressed: the controllers a button was pressed on; down, since: the keys held, and since when each looks with them; lost: the player whose controller is gone
// duo.html?ride: the two of them with the police's flying car in the Open City, nobody after them (the scene `ride`)
const RIDE = new URLSearchParams(location.search).has('ride');
const kept = store.get('duoHands', null), S = { seats: [null, null], began: false, acc: 0, tick: 0, over: null, apart: 0, picks: [0, 1].map(i => Array.isArray(kept) && CHOICES[i].includes(kept[i]) ? kept[i] : null), hands: ['mouse', 'keys'], mine: [null, null], pressed: new Set(), down: new Set(), since: [null, null], lost: null, stopped: false, play: cleanPlay(store.get('duoPlay', null)), plan: {}, cfg: '', screens: store.get('duoScreens', 1) === 2 ? 2 : 1, win: null }, root = document.getElementById('duo');
// (a page may be refused the controllers, or have none to ask for)
let deaf = false; const real = () => { try { deaf = !navigator.getGamepads; return deaf ? [] : [...(navigator.getGamepads() || [])].filter(isPad); } catch { deaf = true; return []; } };
const mouseKeys = () => { const k = S.seats[0] ? S.seats[0].keys() : {}; return Object.keys(k).filter(a => k[a] && !MOUSE_ACTIONS.includes(a)).map(a => k[a]); };
const layout = i => layoutFor(i, S.hands, mouseKeys()), byKeys = i => S.hands[i] === 'keys', letGo = () => { S.down.clear(); S.since = [null, null]; };
const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName);
window.__duo = {
  hands: seat => S.hands[seat],
  // what a half reads as its controllers: none before the start, or while one is gone
  pads(seat) { if (!S.began || S.lost !== null) return []; if (byKeys(seat)) return [padOf(layout(seat), S.down, S.since[seat], performance.now())]; return S.hands[seat] === 'pad' ? real().filter(g => padKey(g) === S.mine[seat]) : []; },
  // a key, from whichever half has the keyboard: true when it is no business of the left half's
  key(e) {
    if (e.type === 'keyup') { const had = S.down.delete(e.code); lookKeys(); return had; }
    if (!S.began) return cardKey(e); if (S.lost !== null) { if (e.code === 'Digit1' && !e.repeat) useKeys(S.lost); return !e.ctrlKey && !e.metaKey; }
    if (S.stopped || e.metaKey || typing(e)) return false; // (stopped: the menu over a half has the keys)
    // (taken with Ctrl or Alt held too: they may be held on the other keyboard, and Alt and an arrow would leave the page)
    for (const i of [0, 1]) if (byKeys(i) && codesOf(layout(i)).includes(e.code)) { if (!e.repeat) S.down.add(e.code); lookKeys(); return true; }
    return S.hands[0] !== 'mouse' && !e.ctrlKey && !e.altKey && e.code !== 'Escape' && !/^F\d/.test(e.code); // (nobody plays on the game's own keys: a wrong key does nothing)
  },
  join(seat, api) { S.seats[seat] = api; if (seat && S.win) dress(); if (S.seats[0] && S.seats[1]) { drawCard(); start.focus(); } },
  // a key the second window heard and the first player's game is waiting for: said again there
  pass(e) { if (S.began && S.hands[0] === 'mouse' && !S.stopped) wins(0).dispatchEvent(new KeyboardEvent(e.type, { code: e.code, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, bubbles: true, cancelable: true })); },
  get plan() { return S.plan; },
  // the battle both halves build: the left one says what it is, with the settings it has now, and the right one is given the very same
  world(seat, cfg) { if (!seat) S.cfg = JSON.stringify(cfg); return JSON.parse(S.cfg); },
  again() { S.over = null; S.acc = 0; S.plan = RIDE ? { scene: 'ride' } : duoPlan(S.play, SET, 1 + Math.floor(Math.random() * 1e6)); for (const s of S.seats) s.start(S.plan); wins(0).focus(); }, leave() { shut(); location.href = './'; }, state: S,
};
const lookKeys = () => { for (const i of [0, 1]) S.since[i] = byKeys(i) && looking(layout(i), S.down) ? S.since[i] ?? performance.now() : null; };
// a half whose player has no mouse is under a shield: a stray click is nobody's, and leaves the keyboard where it is
const halves = [0, 1].map(i => { const h = el('div', 'half'), tag = el('div', 'tag'), shield = el('div', 'shield'); tag.hidden = true; shield.onmousedown = e => { e.preventDefault(); wins(0).focus(); }; h.append(shield, tag); root.append(h); return { h, f: null, tag, shield }; });
const wins = i => i && S.win || halves[i].f && halves[i].f.contentWindow, focused = () => { try { return document.hasFocus() || !!S.win && S.win.document.hasFocus(); } catch { return document.hasFocus(); } };
function frameUp(i) { const f = el('iframe'); f.src = './#seat' + i; f.title = W.who[i]; f.allow = 'gamepad; autoplay; fullscreen; pointer-lock'; halves[i].f = f; halves[i].h.prepend(f); } function frameDown(i) { if (halves[i].f) halves[i].f.remove(); halves[i].f = null; S.seats[i] = null; }

/* ---- a screen each ---- */
// the second player's window, on the screen this one is not on where the browser says which that is (Chrome and Edge, once allowed); elsewhere it opens beside this one, to be dragged over and clicked, which fills that screen with it
let opening = false;
async function openSecond() {
  if (S.win || opening) return; opening = true; let at = null; drawCard();
  try { if (window.getScreenDetails) { const d = await window.getScreenDetails(); at = d.screens.find(s => s !== d.currentScreen) || null; } } catch { /* (not allowed: he puts it there himself) */ }
  const w = at ? [at.availLeft, at.availTop, at.availWidth, at.availHeight] : [screenX + 60, screenY + 60, 1100, 700], win = window.open('./#seat1', 'holdthat-two', 'popup,left=' + w[0] + ',top=' + w[1] + ',width=' + w[2] + ',height=' + w[3] + (at ? ',fullscreen' : ''));
  opening = false; if (S.screens !== 2) { if (win) win.close(); return; } S.win = win; drawn = ''; drawCard();
}
function shut() { const w = S.win; S.win = null; second = null; if (w && !w.closed) w.close(); }
// how many screens: with two the second half leaves this page. Chosen before the start only
function screens(n) { if (S.began || n === S.screens && (n === 1 || S.win)) return; if (n !== S.screens) { S.screens = n; store.set('duoScreens', n); frameDown(1); shut(); root.classList.toggle('two', n === 2); if (n === 1) frameUp(1); } if (n === 2) openSecond(); drawn = ''; drawCard(); }
// the second window's own shield and word: a click there fills its screen, and gives the keyboard back to this page
let second = null; const full = () => { try { return !S.win || S.win.innerHeight >= S.win.screen.height - 2; } catch { return true; } };
function dress() {
  const d = S.win.document, put = (css, text = '') => { const e = d.createElement('div'); e.style.cssText = css; e.textContent = text; d.body.append(e); return e; }; d.title = 'Hold That: ' + W.who[1];
  const shield = put('position:fixed;inset:0;z-index:9998'), tag = put("position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;padding:14px 26px;max-width:80vw;text-align:center;background:rgba(16,19,22,.9);color:#dde4e8;font:700 30px/1.2 'Big Shoulders Display',sans-serif;letter-spacing:.04em;text-transform:uppercase;pointer-events:none"); second = { shield, tag };
  const w = S.win; shield.onmousedown = e => e.preventDefault(); shield.onclick = () => { const p = full() ? null : d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); Promise.resolve(p).catch(() => { }).then(() => { try { w.opener.focus(); } catch { } window.focus(); if (S.began) wins(0).focus(); }); };
}
// it was closed: the battle stops at the card, where it can be opened again, or both put on this screen
function goneWindow() { S.win = null; second = null; S.seats[1] = null; S.began = false; letGo(); card.hidden = false; gone.hidden = true; S.lost = null; drawn = ''; const d = halves[0].f.contentDocument; if (d.pointerLockElement) d.exitPointerLock(); drawCard(); } // (the mouse is held by the first half, and the card needs it)
window.addEventListener('pagehide', shut);

const card = el('div'), start = el('button', '', W.wait), back = el('button', 'back', W.back), gone = el('div'); card.id = 'card'; start.id = 'go'; start.disabled = true; gone.id = 'gone'; gone.hidden = true;

/* ---- the card ---- */
const keysRow = (codes, says) => { const dt = el('dt'); for (const c of codes) dt.append(el('kbd', '', keyName(c))); return [dt, el('dd', '', says)]; }, list = rows => { const dl = el('dl'); for (const r of rows) dl.append(...r); return dl; }, B = W.does;
// the same keys do other things where nothing falls: what they are called goes by the game picked
const D = () => RIDE || S.play.game === 'police' || S.play.game === 'playground' ? B : { ...B, ...(S.play.game === 'sword' ? W.doesDojo : W.doesSpace) };
const mouseRows = () => { const s = S.seats[0]; if (!s) return []; const k = s.keys(), on = (...a) => a.map(x => k[x]).filter(Boolean); return [[on('forward', 'back', 'left', 'right'), B.move], [on('grab'), D().run], [on('push'), D().jump], [on('lineL', 'lineR'), D().ropes], [on('tuck'), D().roll], [on('stow'), D().stow], ...(RIDE ? [[on('use'), B.use]] : [])].filter(r => r[0].length).map(r => keysRow(...r)); };
/* ---- what they play (duoplan.js): the game, its room where it has several, and one side or two ---- */
const nameOf = g => W.games[g] || WORDS.modes.names[g] || MODES[g].name;
function pick(more) { if (S.began) return; S.play = cleanPlay({ ...S.play, ...more }); store.set('duoPlay', S.play); drawCard(); }
function stepper(id, says, list, cur, name, set) {
  const box = el('div', 'step'), arrow = (d, t) => { const b = el('button', 'arr', d < 0 ? '\u2039' : '\u203a'); b.dataset.pick = id + (d < 0 ? '-' : '+'); b.setAttribute('aria-label', `${says}: ${t}`); b.onclick = () => set(stepIn(list, cur, d)); return b; };
  const v = el('b', '', name(cur)); v.setAttribute('aria-live', 'polite'); box.append(el('small', '', says), arrow(-1, WORDS.title.prev), v, arrow(1, WORDS.title.next)); box.dataset.is = cur; box.id = id; return box;
}
function playRow() {
  const row = el('div', 'play'), P = S.play, rooms = roomsFor(P.game); row.append(stepper('duoGame', WORDS.title.mode, GAMES, P.game, nameOf, game => pick({ game, versus: undefined })));
  if (rooms.length > 1) row.append(stepper('duoRoom', WORDS.title.map, rooms, P.room, r => MAPS[r], room => pick({ room })));
  if (canFight(P.game)) { const o = el('div', 'opts ways'); [false, true].forEach(v => { const b = el('button', 'pick', W.ways[+v]); b.dataset.pick = 'way' + +v; b.setAttribute('aria-pressed', P.versus === v); b.onclick = () => pick({ versus: v }); o.append(b); }); row.append(o); }
  return row;
}
const place = () => S.screens !== 2 ? '' : opening ? W.allow : S.win && !full() ? W.place : '';
const keyRows = L => { const of = (...n) => n.flatMap(n => Object.keys(L.buttons).filter(c => L.buttons[c] === n)); return [[L.move, B.move], [L.look, B.look], [of(4), D().run], [of(0), D().jump], [of(6, 7), D().hands], [of(2), D().roll], [of(10), D().stow], [of(5), D().rope], [of(11), B.kick], ...(RIDE ? [[of(1), B.use]] : [])].map(r => keysRow(...r)); };
const padLine = i => { const g = real().find(g => padKey(g) === S.mine[i]); return g ? W.found(padLabel(g.id)) + (g.mapping === 'standard' ? '' : ' ' + W.odd) : deaf ? W.deaf : W.press + (window.isSecureContext ? '' : ' ' + W.plain); };
function choose(i, v) { if (S.began) return; S.picks[i] = v; store.set('duoHands', S.picks); S.mine[i] = null; plugs(); drawCard(); }
function cardKey(e) { if (e.ctrlKey || e.altKey || e.metaKey) return false; const n = /^(?:Digit|Numpad)([1-7])$/.exec(e.code), all = CHOICES.flatMap((l, i) => l.map(v => [i, v])); if (n) { if (!e.repeat) { if (n[1] > 5) screens(n[1] - 5); else choose(...all[n[1] - 1]); } return true; } if (e.target && e.target.ownerDocument !== document) { if (e.code === 'Enter' && !e.repeat) go(); return true; } return false; }
let drawn = '';
function drawCard() {
  const lines = [0, 1].map(i => S.hands[i] === 'pad' ? padLine(i) : byKeys(i) ? '' : W.mouse), k = JSON.stringify([S.hands, lines, S.seats.map(Boolean), S.screens, !!S.win, place(), S.play]); if (k === drawn) return; drawn = k;
  const was = document.activeElement, at = was && was.dataset.pick && was.matches(':focus-visible') ? was.dataset.pick : null, two = el('div', 'two'); let n = 0;
  for (const i of [0, 1]) {
    const s = el('section'), opts = el('div', 'opts'); s.append(el('h2', '', W.who[i]), opts); opts.setAttribute('role', 'group'); opts.setAttribute('aria-label', W.who[i]);
    for (const v of CHOICES[i]) { const b = el('button', 'pick'); b.append(el('kbd', '', String(++n)), W.with[i][v]); b.dataset.pick = i + v; b.setAttribute('aria-pressed', String(S.hands[i] === v)); b.onclick = () => choose(i, v); opts.append(b); }
    if (lines[i]) s.append(el('p', S.hands[i] === 'pad' && !S.mine[i] ? 'wait' : '', lines[i])); if (S.hands[i] === 'mouse') s.append(list(mouseRows())); else if (byKeys(i)) s.append(list(keyRows(layout(i)))); two.append(s);
  }
  const row = el('div', 'row'), ready = S.seats[0] && S.seats[1], shut2 = S.screens === 2 && !S.win; start.disabled = !shut2 && (!ready || [0, 1].some(i => S.hands[i] === 'pad' && !S.mine[i])); start.textContent = shut2 ? W.open : ready ? W.start : W.wait; row.append(start, back);
  const scr = el('div', 'opts screens'); scr.setAttribute('role', 'group'); for (const v of [1, 2]) { const b = el('button', 'pick'); b.append(el('kbd', '', String(++n)), W.screens[v - 1]); b.dataset.pick = 's' + v; b.setAttribute('aria-pressed', String(S.screens === v)); b.onclick = () => screens(v); scr.append(b); }
  card.replaceChildren(el('h1', '', RIDE ? WORDS.ride.title : W.title), ...(RIDE ? [] : [playRow()]), scr, two, ...(place() ? [el('p', 'rule wait', place())] : []), ...(S.hands.includes('pad') ? [] : [el('p', 'rule', W.own)]), el('p', 'rule', RIDE ? WORDS.ride.rule : (W.rules[S.play.game] || W.rules.any)[+S.play.versus]), row); const f = at && card.querySelector('[data-pick="' + at + '"]'); (f || start).focus();
}
function go() { if (start.disabled || S.began) return; if (S.screens === 2 && !S.win) { openSecond(); return; } S.began = true; card.hidden = true; letGo(); window.__duo.again(); for (const i of [0, 1]) S.seats[i].says(byKeys(i)); }

/* ---- the controllers: who has which, once a frame ---- */
function plugs() {
  const all = real(), keys = all.map(padKey); for (const g of all) if (padPressed(g)) S.pressed.add(padKey(g)); for (const k of S.pressed) if (!keys.includes(k)) S.pressed.delete(k);
  if (!S.began) { S.hands = handsOf(S.picks, all, S.pressed, !!SET.noMouse); S.mine = assign(all, S.hands, S.mine, S.pressed); return; }
  // one plugged in while the right player is on keys nobody chose: it is theirs from its first button
  if (S.lost === null && byKeys(1) && S.picks[1] === null) { const [, k] = assign(all, [S.hands[0], 'pad'], S.mine, S.pressed, true); if (k) { S.hands[1] = 'pad'; S.mine[1] = k; letGo(); S.seats[1].says(false); } }
  // one is gone: both halves stand still until a button is pressed on it, or on another, and let go again
  if (S.lost === null) for (const i of [0, 1]) if (S.hands[i] === 'pad' && !keys.includes(S.mine[i])) { S.lost = i; S.mine[i] = null; S.pressed.clear(); letGo(); drawGone(); break; }
  if (S.lost !== null) { S.mine[S.lost] = assign(all, S.hands, S.mine, S.pressed, true)[S.lost]; const g = all.find(g => padKey(g) === S.mine[S.lost]); if (g && !padPressed(g)) found(); }
}
function found() { S.lost = null; S.acc = 0; gone.hidden = true; }
function useKeys(i) { S.hands[i] = 'keys'; S.mine[i] = null; S.seats[i].says(true); found(); }
function drawGone() { const i = S.lost, b = el('button'), was = S.hands[i]; S.hands[i] = 'keys'; const rows = keyRows(layout(i)); S.hands[i] = was; b.append(el('kbd', '', '1'), W.useKeys); b.onclick = () => useKeys(i); gone.replaceChildren(el('h2', '', W.gone[i]), el('p', '', W.again), b, list(rows)); gone.hidden = false; }

root.classList.toggle('two', S.screens === 2); frameUp(0); if (S.screens === 1) frameUp(1); document.body.append(card, gone); drawCard();
start.onclick = go; back.onclick = () => window.__duo.leave();
for (const t of ['keydown', 'keyup']) window.addEventListener(t, e => { if (window.__duo.key(e)) e.preventDefault(); }, true);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, 0.1); last = now; plugs(); if (S.win && S.win.closed) goneWindow();
  if (second) { const big = full(); second.tag.textContent = S.began ? W.paused : big ? W.two : W.place; /* (in play nothing lies over the game, whatever the window's size) */ second.tag.hidden = S.began && !(S.stopped && S.seats[0].paused()); second.shield.hidden = S.began && S.seats[1] && S.seats[1].paused(); second.shield.style.background = S.began ? '' : '#101316'; }
  if (!S.began) { drawCard(); return; }
  if (!focused() && S.down.size) letGo(); // (a key let go while the window is away is never heard of)
  const ok = S.seats.map(s => s.ready()), paused = S.seats.map(s => s.paused()), stopped = paused[0] || paused[1]; halves.forEach((h, i) => { h.tag.hidden = !(paused[1 - i] && !paused[i]) || S.lost !== null; h.tag.textContent = W.paused; h.shield.hidden = paused[i] || S.hands[i] === 'mouse'; });
  if (stopped !== S.stopped) { S.stopped = stopped; letGo(); if (stopped && S.lost === null) wins(paused[0] ? 0 : 1).focus(); }
  if (!ok[0] || !ok[1] || S.lost !== null) { S.acc = 0; return; } if (document.activeElement !== halves[0].f && document.hasFocus()) wins(0).focus(); // (the keyboard is heard by the first half, for both)
  S.acc += dt * S.seats[0].rate(); let n = 0;
  while (S.acc >= STEP && n < 6) { const c = S.seats.map(s => JSON.stringify(s.ask())); for (const s of S.seats) s.step(c.map(j => JSON.parse(j))); S.acc -= STEP; n++; if (++S.tick % CHECK === 0 && S.seats[0].hash() !== S.seats[1].hash()) { S.apart++; console.error('duo: the two halves are not the same battle, tick', S.tick); window.__duo.again(); return; } }
  if (n === 6) S.acc = 0; for (const s of S.seats) s.at(S.acc);
  // it is over: the next one begins by itself
  const p = S.seats[0].phase(); if (p === 'lost' || p === 'free') { S.over ??= now; if (now - S.over > AGAIN * 1000) window.__duo.again(); } else S.over = null;
}
requestAnimationFrame(frame);
