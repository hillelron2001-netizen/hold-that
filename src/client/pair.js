// Two players on two computers (pair.html), only the two of them: the whole game in a frame, as one half of a game for two (duoseat.js), and the other half on the other computer. Both step the same battle (lockstep.js); the server passes what one says to the other (server/pair.mjs).
// The first who opens the page gets a session, whose code is then in the page's own address: that address is the link to send. The one with seat 0 says which battle it is, whoever pressed Start.
import '@fontsource/big-shoulders-display/700';
import './duo.css';
import { WORDS } from './words.js';
import { store, SET } from './settings.js';
import { GAMES, cleanPlay, duoPlan } from './duoplan.js';
import { lockstep } from './lockstep.js';
import { el, playRow, ruleOf, screensRow } from './duocard.js';

// HOST: the game this page is open over (together.js); null when the page was opened by itself
const HOST = (() => { try { return window.parent !== window && window.parent.__together || null; } catch { return null; } })(); if (HOST) document.body.classList.add('over');
const AGAIN = 7, W = WORDS.pair, D = WORDS.duo, root = document.getElementById('duo'), code = () => (/^#([a-z0-9]{16})$/.exec(location.hash) || [])[1] || '';
// both: the other one is here; round: which battle this is, counted by seat 0; stopped, theirStop: a pause, here and there; caught: what seat 0 remembers of the police
const S = { seat: null, both: false, api: null, began: false, round: 0, play: cleanPlay(HOST && HOST.play || store.get('duoPlay', null)), auto: !!(HOST && HOST.play), link: '', plan: {}, cfg: '', caught: null, over: null, apart: 0, stopped: false, theirStop: false, no: '', live: false, build: '', other: '', talk: false, https: '' };
const keyAt = c => 'hold-that.pair.' + c, kept = c => { try { return sessionStorage.getItem(keyAt(c)) || ''; } catch { return ''; } }, keep = (c, k) => { try { sessionStorage.setItem(keyAt(c), k); } catch { /* (a page that may keep nothing: a reload is then a stranger) */ } };
let ws = null, tries = 0, frame = null;
const say = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const link = lockstep({ seat: 0, send: say, apart: n => { S.apart++; console.error('pair: the two pages are not the same battle, tick', n); link.end(); if (S.seat === 0) begin(); else say({ t: 'go' }); }, lost: () => { link.end(); if (S.seat === 0) begin(); else say({ t: 'go' }); },
  game: { ask: () => JSON.stringify(S.api.ask()), step: c => S.api.step(c), hash: () => S.api.hash(), rate: () => S.api.rate() } });

// what the frame asks of the page round it (duoseat.js)
window.__duo = {
  far: true, hands: () => 'mouse', pads: () => { try { return [...(navigator.getGamepads() || [])].filter(g => g && g.connected); } catch { return []; } }, key: () => false, pass() { },
  get plan() { return S.plan; }, world(seat, cfg) { if (!seat) S.cfg = JSON.stringify(cfg); return JSON.parse(S.cfg); }, caught(mine) { if (S.seat === 0) S.caught = mine; return S.caught; },
  join(seat, api) { S.api = api; const s = frame.contentDocument.querySelector('script[type=module][src]'); S.build = s ? new URL(s.src).pathname : ''; hello(); draw(); if (!S.began) window.focus(); /* (the game in the frame took the keys as it loaded; the card has them) */ },
  again() { if (S.seat === 0) begin(); else say({ t: 'go' }); }, leave() { if (ws) { ws.onclose = null; ws.close(); } if (HOST) HOST.close(); else location.href = './'; }, state: S, link,
  // (for the checks: the line cut, every game there is, and one of them begun)
  games: GAMES, cut() { ws.close(); },
  // the two talk (pairtalk.js, in the frame): whether the server lets them, and the words
  talk: () => S.both && S.talk, get https() { return S.https; }, tell(text) { say({ t: 'say', text }); }, play(game) { S.play = cleanPlay({ game }); begin(); },
};

/* ---- the battle ---- */
// seat 0 builds it, and what it was built from goes to the other page
function begin() { if (!S.api || !S.both || S.no) return; S.plan = duoPlan(S.play, SET, 1 + Math.floor(Math.random() * 1e6)); S.cfg = ''; enter(S.round + 1); say({ t: 'start', r: S.round, plan: S.plan, cfg: S.cfg, caught: S.caught, play: S.play }); }
function enter(round) { S.round = round; S.over = null; S.began = true; S.theirStop = false; card.hidden = true; link.begin(round); S.api.start(S.plan); frame.contentWindow.focus(); }
const hello = () => { if (S.api && S.both) { say({ t: 'hello', build: S.build, r: S.began ? S.round : -1 }); say({ t: 'play', play: S.play, by: S.seat }); } };
const HEAR = {
  you(m) { S.seat = m.seat; keep(m.code, m.key); if (code() !== m.code) history.replaceState(null, '', '#' + m.code); S.link = HOST ? HOST.code(m.code) : location.href; link.seat = m.seat; if (!frame) up(); },
  seats(m) { const was = S.both; S.both = m.both; S.talk = m.talk === true; S.https = typeof m.https === 'string' ? m.https : ''; if (m.both && !was) hello(); },
  no(m) { S.no = m.why; },
  // the other page is here, or back. In the same battle: each says what it still misses. Not in it: it was loaded again, and a new battle begins for both
  hello(m) { S.other = String(m.build || ''); if (S.build && S.other && S.other !== S.build) { S.no = 'version'; link.end(); S.began = false; return; } if (S.began && m.r === S.round) link.back(); else if (S.began && S.seat === 0) begin(); else if (S.began && m.r < 0) { S.began = false; link.end(); release(); } else if (S.auto && S.seat === 0 && m.r < 0) { S.auto = false; begin(); } }, // (asked from inside a game: it begins where he stood, as soon as his friend is here)
  play(m) { if (S.began || m.by === 1 && !m.picked) return; S.play = cleanPlay(m.play); }, // (as they meet, what seat 0 had chosen counts)
  go() { if (S.seat === 0) begin(); },
  start(m) { if (S.seat !== 1 || !S.api || !m.plan || typeof m.plan !== 'object') return; S.plan = m.plan; S.cfg = typeof m.cfg === 'string' ? m.cfg : ''; S.caught = m.caught === 'jail' || m.caught === 'hurt' ? m.caught : null; S.play = cleanPlay(m.play); enter(m.r); },
  say(m) { if (S.api && S.began && S.both && S.talk) S.api.hear(m.text); },
  stop(m) { S.theirStop = m.on === true; },
};
function connect() {
  const q = new URLSearchParams(); if (code()) { q.set('code', code()); if (kept(code())) q.set('key', kept(code())); }
  const u = new URL('ws/pair?' + q, location.href); u.protocol = u.protocol.replace('http', 'ws'); u.hash = ''; const me = ws = new WebSocket(u);
  me.onopen = () => { S.live = true; tries = 0; draw(); };
  me.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'c' || m.t === 'h' || m.t === 'have') { link.hear(m); return; } if (Object.hasOwn(HEAR, m.t)) { HEAR[m.t](m); draw(); } };
  me.onclose = e => { if (ws !== me) return; S.live = S.both = false; if (e.code === 4001) S.no = 'elsewhere'; if (e.code === 4000) S.no = e.reason || 'gone'; if (!S.no) setTimeout(connect, Math.min(4000, 300 * 2 ** tries++)); draw(); };
}
// the line is kept open, and a dead one is found out
setInterval(() => { if (ws && ws.readyState === 1) ws.send('ping'); }, 20000);

/* ---- what is on the page ---- */
const half = el('div', 'half'), tag = el('div', 'tag'), card = el('div'); card.id = 'card'; tag.hidden = true; half.append(tag); root.append(half); document.body.append(card);
function up() { frame = el('iframe'); frame.src = './#seat' + S.seat; frame.title = D.title; frame.allow = 'gamepad; autoplay; fullscreen; pointer-lock; microphone; clipboard-write'; half.prepend(frame);
  // while the card is up the keys are the card's, though the game loading in the frame takes them
  const f = frame; if (HOST) f.addEventListener('load', () => f.contentWindow.addEventListener('keydown', e => { if (S.began) return; e.stopImmediatePropagation(); if (e.key === 'Escape') window.__duo.leave(); else window.focus(); }, true)); }
function release() { const d = frame && frame.contentDocument; if (d && d.pointerLockElement) d.exitPointerLock(); card.hidden = false; }
function pick(more) { if (S.began) return; S.play = cleanPlay({ ...S.play, ...more }); store.set('duoPlay', S.play); say({ t: 'play', play: S.play, by: S.seat, picked: true }); draw(); }
async function copy(b, field) { try { await navigator.clipboard.writeText(field.value); } catch { field.select(); document.execCommand('copy'); } b.textContent = W.copied; setTimeout(() => { b.textContent = W.copy; }, 1600); }
let drawn = '';
function draw() {
  if (S.no) { S.began = false; release(); } if (S.began) return; const k = JSON.stringify([S.no, S.live, S.both, !!S.api, S.seat, S.play, location.hash]); if (k === drawn) return; drawn = k;
  const at = document.activeElement && document.activeElement.dataset.pick, back = el('button', 'back', D.back), row = el('div', 'row'); back.onclick = () => window.__duo.leave(); card.replaceChildren(el('h1', '', D.title));
  if (S.no) { const n = el('button', '', S.no === 'version' ? W.reload : W.fresh); n.id = 'go'; n.onclick = () => { if (S.no !== 'version') history.replaceState(null, '', location.pathname); location.reload(); }; row.append(n, back); card.append(el('p', 'rule', W.no[S.no] || W.no.gone), row); return; }
  if (!S.both && S.seat === 0) { const l = el('div', 'link'), f = el('input'), b = el('button', '', W.copy); f.readOnly = true; f.value = S.link; f.setAttribute('aria-label', W.send); f.onfocus = () => f.select(); b.id = 'copy'; b.onclick = () => copy(b, f); l.append(f, b); card.append(el('p', 'rule', W.send), l); }
  const go = el('button', '', !S.both ? S.live ? W.wait : W.link : S.api ? D.start : D.wait); go.id = 'go'; go.disabled = !S.both || !S.api; go.onclick = () => window.__duo.again();
  row.append(go, back); card.append(playRow(S.play, pick), ...(S.both ? [] : [screensRow()]), el('p', 'rule', ruleOf(S.play)), ...(S.both ? [el('p', 'rule here', W.here)] : []), row); const f = at && card.querySelector(`[data-pick="${at}"]`); if (f) f.focus(); else if (S.both) go.focus();
}
if (HOST) window.addEventListener('keydown', e => { if (e.key === 'Escape' && !S.began) window.__duo.leave(); }); // (back to the game under it)
window.addEventListener('hashchange', () => location.reload()); // (another link pasted over this one)

let last = performance.now();
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min((now - last) / 1000, 0.1); last = now; if (!S.began || !S.api) return;
  const ready = S.api.ready(), stopped = S.api.paused(); if (stopped !== S.stopped) { S.stopped = stopped; say({ t: 'stop', on: stopped }); }
  if (ready && link.round >= 0) { link.run(dt); if (S.began) S.api.at(Math.min(link.acc, 1 / 60)); }
  // over the picture only when the other one is why it stands still
  const why = stopped ? '' : !S.live ? W.link : !S.both ? W.away : S.theirStop ? W.paused : link.waiting > 0.6 ? W.wait : ''; if (tag.textContent !== why) tag.textContent = why; tag.hidden = !why;
  const p = S.api.phase(); if (p === 'lost' || p === 'free') { S.over ??= now; if (now - S.over > AGAIN * 1000 && S.seat === 0) begin(); } else S.over = null;
}
draw(); connect(); requestAnimationFrame(tick);
