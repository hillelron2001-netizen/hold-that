#!/usr/bin/env node
// The gamepad, end to end, with no hardware: navigator.getGamepads is stubbed with a standard-mapping pad and the checks
// change its buttons and axes frame by frame, so the game's own poll reads them. Nothing here calls pushDown, togglePause or
// the like: the debug hook only places bodies, steps the sim and reads back the effect. No physical pad has run this.
//   node tools/e2e-pad.cjs <url>        CHROME=<binary> uses another Chromium. tools/e2e.cjs runs it too
const { wait } = require('./e2e-lib.cjs');

const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const LX = 0, LY = 1, RX = 2, RY = 3;
const frames = (page, n = 1) => page.evaluate(n => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

function stubPad() {
  const pad = window.__pad = { id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  window.__pads = [pad, null, null, null];
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => window.__pads });
  window.__btn = (i, v) => { const b = pad.buttons[i]; b.value = v; b.pressed = v > 0.1; b.touched = v > 0; pad.timestamp = performance.now(); };
  window.__axis = (i, v) => { pad.axes[i] = v; pad.timestamp = performance.now(); };
  // the game's own clock: its frames' dt, capped as it caps them. On a slow software-rendered page this, not the wall clock, is what a speed is per
  window.__clock = 0; let last = null; const tick = now => { if (last != null) window.__clock += Math.min((now - last) / 1000, 0.1); last = now; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}

async function padChecks({ browser, url, check, watch = () => { }, shotsDir = process.env.PAD_SHOTS }) {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } }); await ctx.addInitScript(stubPad); const { PRESETS } = await import('../src/client/padmap.js'); await ctx.addInitScript(m => { try { if (!localStorage.getItem('hold-that.padmap')) localStorage.setItem('hold-that.padmap', m); } catch { } }, JSON.stringify(PRESETS.classic)); // (played on Classic, which has every way of pressing a button in it; Standard has its own part at the end)
  const page = await ctx.newPage(); watch(page);
  const { PUSH_MIN, PUSH_MAX } = await import('../src/sim/index.js'); // the push's range from the rules, not a copy of it
  const B = (fn, arg) => page.evaluate(fn, arg);
  const down = async (i, v = 1) => { await B(([i, v]) => __btn(i, v), [i, v]); await frames(page); };
  const up = async i => { await B(i => __btn(i, 0), i); await frames(page); };
  const tap = async i => { await down(i); await up(i); };
  // pressed for one poll and let go at the next, the shortest a pad can do on this frame rate
  const flick = i => page.evaluate(i => new Promise(r => { __btn(i, 1); const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => { __btn(i, 0); const ms = performance.now() - t; requestAnimationFrame(() => r(ms)); })); }), i);
  const axis = async (i, v) => { await B(([i, v]) => __axis(i, v), [i, v]); await frames(page); };
  const until = (fn, ms = 8000, arg) => page.waitForFunction(fn, arg, { polling: 50, timeout: ms }).then(() => true, () => false);
  const shot = n => shotsDir ? page.screenshot({ path: `${shotsDir}/pad-${n}.png`, timeout: 90000 }).catch(() => { }) : null;
  const mode = () => B(() => __holdthat.state.mode);
  const focus = () => B(() => document.activeElement && document.activeElement.id);
  const toTitle = async () => { await B(() => { const b = __holdthat; b.setManual(false); b.toTitle(); }); await frames(page); };
  // a world to act in, entered by the hook: the menus have their own checks below
  const enter = async (battle = 0, opts = {}) => { await B(([n, o]) => { const b = __holdthat; b.startBattle(n, o); b.skipIntro(); b.setManual(true); b.step(30); }, [battle, opts]); await frames(page); };
  // somewhere in the open on our own half: nothing to catch, nothing in reach, nobody shooting yet
  const fly = (vz = 2) => B(vz => { const b = __holdthat, s = b.player; let p = null, best = -1;
    for (let y = -16; y <= 16; y += 4) for (let x = -16; x <= 16; x += 4) for (let z = 12; z <= 48; z += 6) { let room = Infinity; for (const c of b.world.cover) room = Math.min(room, Math.hypot(c.c.x - x, c.c.y - y, c.c.z - z) - (c.s || c.h.x) * 1.8); for (const o of b.world.soldiers) if (o !== s) room = Math.min(room, Math.hypot(o.pos.x - x, o.pos.y - y, o.pos.z - z)); if (room > best) { best = room; p = [x, y, z]; } }
    s.contact = null; s.grab = false; s.crawl = null; s.absorb = null; s.swing = null; s.pos.set(...p); s.vel.set(0, 0, vz); b.step(1); return { p, room: best, contact: !!s.contact }; }, vz);

  await page.goto(url); await page.waitForFunction(() => window.__holdthat && __holdthat.state.mode === 'title', null, { polling: 250, timeout: 90000 }); await wait(500);
  // these checks are about input, not pixels: a smaller render gets far more polls out of a software-rendered page
  await B(() => { const b = __holdthat; b.SET.hints = 1; b.SET.diff = 1; b.QUALITY[0].scale = 0.3; b.applyQuality(0, 'pad checks'); });

  /* ---------- menus, with no mouse and no keyboard: every press below is the pad ---------- */
  // the title's own light is on Play from the start: a pad that has done nothing has not moved it, and the screen is not in pad mode
  const untouched = await B(() => !document.body.classList.contains('padmode') && document.activeElement.id === 'startBtn');
  await axis(RY, 0.1); await axis(RY, 0);
  const resting = await B(() => !document.body.classList.contains('padmode') && document.activeElement.id === 'startBtn');
  check('pad: a pad plugged in but not touched, or with a stick resting inside its dead zone, leaves the screen as it was', untouched && resting, { untouched, resting });
  await tap(BTN.DOWN);
  const lit = await B(() => document.body.classList.contains('padmode') && document.getElementById('title').contains(document.activeElement) && document.activeElement !== document.body);
  // (which button Down from Play reaches follows the layout: the pointer under Play, lit by an outline, or the next menu item, which the title lights its own way: a bar of your colour down its left edge)
  await wait(250); const ring = await B(() => { const e = document.activeElement, s = getComputedStyle(e); return { outline: s.outlineStyle + ' ' + s.outlineWidth, bar: e.classList.contains('menu-item') ? s.borderLeftWidth + ' ' + s.borderLeftColor : null }; });
  check('pad: the first press lights a button on the title screen, visibly: an outline, or a menu item\'s bar of colour', lit && ((/solid/.test(ring.outline) && !/^solid 0/.test(ring.outline)) || (!!ring.bar && !/^0px|rgba\(0, 0, 0, 0\)|transparent/.test(ring.bar))), { at: await focus(), ring });

  await shot('title');
  // What's new, beside the version: reached, opened and closed with the pad alone
  // (it is on the strip under the menu: down to the strip's first button, then along it)
  let guard = 0; while ((await focus()) !== 'helpBtn' && guard++ < 10) await tap(BTN.DOWN); guard = 0; while ((await focus()) !== 'newsBtn' && guard++ < 6) await tap(BTN.RIGHT); // (the strip has grown: Fly in is on it)
  const newsAt = await focus(); await tap(BTN.A); const newsOpen = await B(() => ({ mode: __holdthat.state.mode, open: !document.getElementById('news').hidden, at: document.activeElement.id, items: document.querySelectorAll('#news #newsList li').length }));
  // up from Back is a version's Download: A opens its panel on the link, B closes the panel only, with the light back on that version
  await tap(BTN.UP); const getFrom = await B(() => document.activeElement.dataset.v); await tap(BTN.A); const getOpen = await B(() => ({ mode: __holdthat.state.mode, at: document.activeElement.id })); await tap(BTN.DOWN); const getDown = await focus(); await tap(BTN.B); const getShut = await B(() => ({ mode: __holdthat.state.mode, v: document.activeElement.dataset.v }));
  check("pad: a version's Download opens with A, lit on its link, the d-pad moves on it, and B closes it back to What's new", !!getFrom && getOpen.mode === 'get' && getOpen.at === 'getLink' && getDown === 'getClose' && getShut.mode === 'news' && getShut.v === getFrom, { getFrom, getOpen, getDown, getShut });
  await tap(BTN.B); const newsShut = await B(() => ({ mode: __holdthat.state.mode, shut: document.getElementById('news').hidden, onTitle: document.getElementById('title').contains(document.activeElement) && document.activeElement !== document.body }));
  check("pad: the d-pad reaches What's new, A opens it, B closes it and the light is back on the title", newsAt === 'newsBtn' && newsOpen.mode === 'news' && newsOpen.open && newsOpen.at === 'newsClose' && newsOpen.items > 0 && newsShut.mode === 'title' && newsShut.shut && newsShut.onTitle, { newsAt, newsOpen, newsShut });
  // the drills are on Modes: up the menu to Play, down to Modes, A, then the second drill's chip: the chips are redrawn by the click, the light must stay on it
  guard = 0; while ((await focus()) !== 'startBtn' && guard++ < 10) await tap(BTN.UP); guard = 0; while ((await focus()) !== 'modesBtn' && guard++ < 6) await tap(BTN.DOWN);
  const modesAt = await focus(); await tap(BTN.A); const onModes = { mode: await mode(), open: await B(() => !document.getElementById('modes').hidden && document.getElementById('title').hidden), at: await focus() };
  check('pad: the d-pad walks the title\'s menu to Modes and A opens it, with Start lit', modesAt === 'modesBtn' && onModes.mode === 'modes' && onModes.open && onModes.at === 'modesStart', { modesAt, onModes });
  // (up the screen to the cards and along them to the armies' card, the last: A picks it, the cards are redrawn by the click, and the light must stay on it)
  const onCard = () => B(() => { const e = document.activeElement; return e.closest('#modes #modeCards') ? e.dataset.v : null; }), toStart = async () => { const at = () => B(() => { const r = document.activeElement.getBoundingClientRect(); return document.activeElement.id + Math.round(r.left) + ',' + Math.round(r.top + document.getElementById('modes').scrollTop); }); let g = 0; while ((await focus()) !== 'modesStart' && g++ < 30) { const was = await at(); await tap(BTN.DOWN); if ((await at()) === was) break; } g = 0; while ((await focus()) !== 'modesStart' && g++ < 4) await tap(BTN.LEFT); }; // down to the foot of the screen, then along it
  guard = 0; while (!(await onCard()) && guard++ < 30) await tap(BTN.UP); for (let i = 0; i < 6; i++) await tap(BTN.LEFT);
  // (along the row; where the cards wrap, Right at a row's end goes nowhere and Down is the next row)
  guard = 0; while ((await onCard()) !== 'army' && guard++ < 12) { const was = await onCard(); await tap(BTN.RIGHT); if ((await onCard()) === was) await tap(BTN.DOWN); }
  await tap(BTN.A); await frames(page);
  const chip = await B(() => ({ on: document.querySelector('#modes #modeCards [aria-checked="true"]')?.dataset.v, at: document.activeElement.dataset?.v, pick: __holdthat.modesPick.mode }));
  await toStart();
  const backAt = await focus();
  check('pad: d-pad and A choose the armies\' card on Modes, the light survives the redraw, and the d-pad walks down the screen to Start', chip.on === 'army' && chip.at === 'army' && chip.pick === 'army' && backAt === 'modesStart', { chip, backAt });
  // Start is that battle at once, with no menu between
  await down(BTN.A); await frames(page, 3); // A launches, and stays held
  check('pad: A on Start launches that battle at once, and holding it through does not skip the intro', (await mode()) === 'intro' && await B(() => document.getElementById('modes').hidden), await mode());
  await up(BTN.A); await tap(BTN.A); await frames(page);
  const started = await B(() => { const b = __holdthat; return { mode: b.state.mode, battle: b.state.battle, armies: !b.world.arena && b.world.soldiers.length === 80, charge: !!b.P.charge, dragLook: b.P.dragLook, lockhint: !document.getElementById('lockhint').hidden, lockTried: !!window.__lockTried }; });
  check('pad: A skips the intro into the chosen battle, the armies, with no push coiled and no click-the-room prompt', started.mode === 'play' && started.battle === 0 && started.armies && !started.charge && !started.lockhint && !started.dragLook, started);

  /* ---------- pause, resume, help, settings, leave ---------- */
  await tap(BTN.START);
  const paused = { mode: await mode(), focus: await focus() };
  const t0 = await B(() => __holdthat.world.time); await wait(400); await frames(page); const t1 = await B(() => __holdthat.world.time);
  check('pad: Start pauses with Resume lit, and the battle does not run while paused', paused.mode === 'pause' && paused.focus === 'resumeBtn' && t1 === t0, { ...paused, t0, t1 });
  await tap(BTN.A);
  check('pad: A on Resume plays on, with no click-the-room prompt', (await mode()) === 'play' && await B(() => document.getElementById('lockhint').hidden));
  await down(BTN.START); await frames(page, 4); await up(BTN.START);
  check('pad: holding Start does not flicker the pause', (await mode()) === 'pause');
  await tap(BTN.B); const byB = await mode();
  await tap(BTN.START); await tap(BTN.START); const byStart = await mode();
  check('pad: B resumes from the pause screen, and so does Start', byB === 'play' && byStart === 'play', { byB, byStart });

  await tap(BTN.BACK);
  const help = await B(() => ({ open: !document.getElementById('help').hidden, mode: __holdthat.state.mode, paused: !!__holdthat.state.paused, text: document.getElementById('help').textContent, caps: [...document.querySelectorAll('#help kbd')].map(k => k.textContent) }));
  check('pad: Back puts the key card over the battle, which goes on unpaused, and it names pad buttons', help.open && help.mode === 'play' && !help.paused && ['A', 'LB', 'RT', 'LT', 'RB', 'Start', 'Back', 'R3', 'D-pad ↑', 'R stick'].every(k => help.caps.includes(k)) && !/\bLMB\b|\bRMB\b|Shift|Space|\bEsc\b/.test(help.text), { mode: help.mode, paused: help.paused, caps: help.caps.join(' ') });
  await shot('help');
  await tap(BTN.BACK); const cardShut = await B(() => ({ shut: document.getElementById('help').hidden, mode: __holdthat.state.mode }));
  check('pad: Back again puts the key card away, and play goes on', cardShut.shut && cardShut.mode === 'play', cardShut);
  { const ph = () => B(() => { const m = __holdthat.wrist.menu; return { up: !document.getElementById('phone').hidden, home: !!(m && m.grid), app: m ? m.app : null, sel: m ? m.sel : -1, mode: __holdthat.state.mode, card: !document.getElementById('help').hidden }; }), hold = async () => { await down(BTN.BACK); await wait(400); await frames(page, 2); await up(BTN.BACK); await frames(page, 2); };
    await B(() => __holdthat.setManual(true)); // (the battle waits meanwhile: somebody hit in it puts Replay on the pause, which the next checks do not walk)
    await hold(); const p1 = await ph(); await tap(BTN.RIGHT); const p2 = await ph(); await tap(BTN.LEFT); await tap(BTN.A); const p3 = await ph(); await tap(BTN.B); const p4 = await ph(); await hold(); const p5 = await ph(); await B(() => __holdthat.setManual(false));
    check('pad: Back held brings the phone, the d-pad walks its apps, A opens one, B steps back, and Back held puts it away', p1.up && p1.home && !p1.card && p2.sel === p1.sel + 1 && p3.up && !p3.home && p4.home && !p5.up && p5.mode === 'play', { p1, p2, p3, p4, p5 }); }
  // from the pause screen Help is a screen of its own: Back, B and Start each close it, back to the pause
  const closed = {}; await tap(BTN.START);
  for (const [k, btn] of [['back', BTN.BACK], ['b', BTN.B], ['start', BTN.START]]) { await B(() => document.getElementById('pauseHelp').focus()); await tap(BTN.A); const open = await mode(); await tap(btn); closed[k] = `${open} > ${await mode()}`; }
  check('pad: Help from the pause screen is a screen, and Back, B and Start each close it back to the pause', Object.values(closed).every(v => v === 'help > pause'), closed);
  await tap(BTN.B);

  await tap(BTN.START); await tap(BTN.DOWN); // the pause screen is two columns under Resume: Settings is the first below it
  const toSettings = await focus();
  await tap(BTN.A); const inSettings = await mode();
  check('pad: d-pad walks the pause screen to Settings and A opens it', toSettings === 'pauseSettings' && inSettings === 'settings', { toSettings, inSettings });
  guard = 0; while ((await focus()) !== 'setTab-keys' && guard++ < 8) await tap(BTN.RIGHT); await tap(BTN.A); // Settings is in tabs: Keys, open at the controller because it is in use, holds its look speed
  guard = 0; const lines = []; while ((await focus()) !== 'sPadLook' && guard++ < 30) { const at = await B(() => { const a = document.activeElement; return (a.closest('.seg') || {}).id || a.dataset.at; }); if (/^\d+$/.test(at)) lines.push(at); await tap(at === 'sLefty' || at === 'sStickSwap' ? BTN.RIGHT : /^s[A-Z]/.test(at || '') ? BTN.UP : BTN.DOWN); } // (past the controller's lines; it stands beside Left-handed)
  await shot('settings');
  const lookRow = await focus();
  const before = await B(() => __holdthat.SET.padLook); await tap(BTN.RIGHT); await tap(BTN.RIGHT); await tap(BTN.LEFT);
  const slid = await B(() => __holdthat.SET.padLook), shown = await B(() => document.getElementById('sPadLookV').textContent === __holdthat.SET.padLook.toFixed(1));
  check('pad: Settings has a look speed for the stick, and d-pad left and right move its slider', lookRow === 'sPadLook' && lines.length > 5 && Math.abs(slid - before - 0.1) < 1e-6 && shown, { lookRow, lines: lines.join(), before, slid, shown });
  await tap(BTN.LEFT);
  const line = i => B(i => document.querySelector(`#padPic .pl[data-at="${i}"]`).textContent, i), inPanel = async q => { await page.click('#padPanel ' + q); await frames(page, 2); };
  await B(() => document.querySelector('#padPic .pl[data-at="2"]').focus()); await tap(BTN.A); const opened = await B(() => !document.getElementById('padPanel').hidden); await inPanel('[data-move=tuck]'); await tap(BTN.Y); if (await page.$('#padPanel [data-how=take]')) await inPanel('[data-how=take]'); const gave = [await line(2), await line(3)], still = await mode(); await inPanel('[data-close]');
  await page.click('#padFrom [data-v="standard"]'); await frames(page, 2); const stood = [await line(0), await line(6), await line(5)]; await page.click('#padFrom [data-v="classic"]'); await page.mouse.move(798, 200); await frames(page, 2); // (the mouse out of the way: it lights what it is over)
  check('pad: Settings, Keys: a line opens its button, an action moves to the button pressed next, and Standard is one press', opened && !/Tuck/.test(gave[0]) && /Tuck/.test(gave[1]) && still === 'settings' && /Push/.test(stood[0]) && /Sword/.test(stood[1]) && /Rope right/.test(stood[2]), { opened, gave, still, stood });
  await tap(BTN.B); check('pad: B leaves Settings back to the pause screen', (await mode()) === 'pause', await mode());
  guard = 0; while ((await focus()) !== 'quitBtn' && guard++ < 8) await tap(BTN.DOWN); const toQuit = await focus(); // Main menu is the last row
  await tap(BTN.A); const left0 = await mode();
  check('pad: d-pad reaches Main menu and A leaves the battle for the title', toQuit === 'quitBtn' && left0 === 'title', { toQuit, left0 });

  // held d-pad repeats, a stick walks too
  await B(() => document.getElementById('modesBtn').focus()); await tap(BTN.START); await frames(page);
  check('pad: Start on a menu presses the lit button', (await mode()) === 'modes', await mode());
  await tap(BTN.B); await B(() => document.getElementById('startBtn').focus()); await axis(LY, 0.9); await axis(LY, 0);
  { const at = await B(() => { const e = document.activeElement; return { id: e.id, onTitle: document.getElementById('title').contains(e) }; }); check('pad: the left stick walks a menu', at.onTitle && at.id !== 'startBtn', at); }
  // the fights are cards on Modes: down to Modes, A, and it is a long screen, which the right stick scrolls: down first, then back up
  guard = 0; while ((await focus()) !== 'modesBtn' && guard++ < 6) await tap(BTN.DOWN); await tap(BTN.A);
  const modesTop = () => B(() => document.getElementById('modes').scrollTop), scrollBefore = await modesTop(); await axis(RY, 1); await frames(page, 4); await axis(RY, 0);
  const scrollDown = await modesTop(); await axis(RY, -1); await frames(page, 4); await axis(RY, 0); const scrollAfter = await modesTop();
  check('pad: the right stick scrolls a long screen', scrollDown > scrollBefore && scrollAfter < scrollDown, { scrollBefore, scrollDown, scrollAfter });
  // up the screen to the cards, along them to the team fight's, A, down to Start, A
  guard = 0; while (!(await onCard()) && guard++ < 30) await tap(BTN.UP);
  for (let i = 0; i < 6; i++) await tap(BTN.LEFT); guard = 0; while ((await onCard()) !== 'tdm' && guard++ < 6) await tap(BTN.RIGHT);
  await tap(BTN.A); await frames(page); const picked = await B(() => ({ pick: __holdthat.modesPick.mode, at: document.activeElement.dataset?.v, mode: __holdthat.state.mode }));
  await toStart();
  await tap(BTN.A); await frames(page); await tap(BTN.A); await frames(page);
  const arenaPlay = await B(() => __holdthat.state.mode === 'play' && __holdthat.world.arena === 'tdm'), arenaMode = await mode();
  await tap(BTN.START); await B(() => document.getElementById('quitBtn').focus()); await tap(BTN.A); const arenaLeft = await mode();
  check('pad: a fight\'s card is picked on Modes with the light staying on it, Start starts that fight, and the pause screen leaves it for the title, all on the pad', picked.pick === 'tdm' && picked.at === 'tdm' && picked.mode === 'modes' && arenaPlay && arenaLeft === 'title', { picked, arenaMode, arenaLeft });
  await B(() => { __holdthat.openModes({ mode: 'army' }); __holdthat.toTitle(); }); // the armies are picked again, as the checks below found them

  // multiplayer: connect, make a room, start it and leave, on this server, all on the pad
  await B(() => document.getElementById('mpBtn').focus()); await tap(BTN.A); await frames(page, 3);
  const mp = { mode: await mode(), at: await focus() };
  await tap(BTN.A); const lobby = await until(() => !document.getElementById('mpLobby').hidden); await frames(page); mp.lobbyAt = await focus();
  await tap(BTN.A); const room = await until(() => !document.getElementById('mpRoom').hidden); await frames(page); mp.roomAt = await focus();
  check('pad: Multiplayer opens with Connect lit, A connects to the lobby, and A creates a room with Start lit', mp.mode === 'mp' && mp.at === 'mpConnectBtn' && lobby && mp.lobbyAt === 'mpCreate' && room && mp.roomAt === 'mpStart', { ...mp, lobby, room });
  await tap(BTN.A); const live = await until(() => __holdthat.state.online && ['intro', 'play'].includes(__holdthat.state.mode), 15000); await frames(page);
  await tap(BTN.A); await frames(page);
  const onlineMode = await mode();
  await tap(BTN.START); await B(() => document.getElementById('quitBtn').focus()); await tap(BTN.A); await frames(page, 3);
  const offMode = await mode(), stillOnline = await B(() => __holdthat.state.online);
  check('pad: A starts the online battle and skips its intro, and the pause screen leaves it for the title', live && onlineMode === 'play' && offMode === 'title' && !stillOnline, { live, onlineMode, offMode, stillOnline });

  // the end screen: a player mashing A as the battle ends does not skip past the score
  await enter(0); await B(() => { __holdthat.setManual(false); __holdthat.endBattle('time'); });
  const ended = await until(() => __holdthat.state.mode === 'end', 90000);
  await tap(BTN.A);
  const mashed = await mode();
  await wait(800); await tap(BTN.START); await frames(page); const settled = await mode();
  check('pad: the push button mashed as the end screen lands does nothing, and the screen answers once it has settled', ended && mashed === 'end' && ['intro', 'play'].includes(settled), { ended, mashed, settled });
  // Play again, the lit button there, is that battle again at once
  const anew = await B(() => ({ battle: __holdthat.state.battle, attract: !!__holdthat.state.attract, end: document.getElementById('end').hidden }));
  check('pad: Play again on the end screen starts that battle again at once', ['intro', 'play'].includes(settled) && anew.battle === 0 && !anew.attract && anew.end, { settled, anew });
  // the training's end screen leads on to Modes (no other battle's does): its button, A, Modes with Start lit, and B leaves it for the title
  await B(() => { const b = __holdthat; b.startBattle('train'); b.skipIntro(); b.endBattle('time'); b.showEnd(); }); await until(() => __holdthat.state.mode === 'end', 30000); await wait(800);
  const nextUp = await B(() => { const n = document.getElementById('nextBtn'); n.focus(); return { shown: !n.hidden, text: n.textContent }; }); await tap(BTN.A); await frames(page);
  const nextAt = await B(() => ({ mode: __holdthat.state.mode, at: document.activeElement.id }));
  await tap(BTN.B); await frames(page); const nextLeft = { mode: await mode(), at: await focus() };
  check('pad: after the training the end screen\'s Modes button opens Modes with Start lit, and B goes back from it to the title, with Play lit', nextUp.shown && nextUp.text === 'Modes' && nextAt.mode === 'modes' && nextAt.at === 'modesStart' && nextLeft.mode === 'title' && nextLeft.at === 'startBtn', { nextUp, nextAt, nextLeft });
  // from the end of a battle in a room B is Menu, and the Credits' links and a text box are no stops of a pad's
  await B(() => { const b = __holdthat; b.startBattle('duel'); b.skipIntro(); b.endBattle('time'); b.showEnd(); }); await until(() => __holdthat.state.mode === 'end', 30000); await wait(800);
  await B(() => { __holdthat.state.online = true; window.__hit = []; window.__stop = e => { const t = e.target.closest('button'); if (t) window.__hit.push(t.id); e.stopImmediatePropagation(); }; addEventListener('click', __stop, true); }); await tap(BTN.B); const onMenu = await B(() => { removeEventListener('click', __stop, true); __holdthat.state.online = false; return window.__hit; });
  await toTitle(); await B(() => document.getElementById('creditsBtn').click()); await frames(page, 2); const stops = []; for (let i = 0; i < 6; i++) { await tap(BTN.UP); stops.push(await B(() => document.activeElement.tagName)); } await tap(BTN.B); const tells = await B(() => { const t = document.getElementById('tellBtn'); if (t.hidden) return null; t.click(); return true; }); await frames(page, 2); if (tells) { await tap(BTN.DOWN); stops.push(await B(() => document.activeElement.tagName)); await tap(BTN.B); }
  check('pad: B at the end of a battle in a room is Menu, and a pad stops at no link of the Credits and at no text box', onMenu.join() === 'menuBtn' && stops.every(t => t === 'BUTTON'), { onMenu, stops, tells }); await toTitle();

  /* ---------- look ---------- */
  await enter(0); await B(() => { __holdthat.SET.padLook = 1; __holdthat.SET.sens = 1; __holdthat.SET.invert = 0; });
  const yawOf = () => B(() => { const q = __holdthat.P.bodyQ, b = new __holdthat.THREE.Vector3(0, 0, -1).applyQuaternion(q); return { b: b.toArray(), pitch: __holdthat.P.pitch }; });
  const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.b[0] * b.b[0] + a.b[1] * b.b[1] + a.b[2] * b.b[2])));
  // radians per second of the game's own clock with the stick held for some frames
  const rateOf = async (i, v, n = 8) => { await axis(i, v); await frames(page, 2); const a = await yawOf(), t = await B(() => __clock); await frames(page, n); const e = await yawOf(), t1 = await B(() => __clock); await axis(i, 0); await frames(page); return { rate: (i === RX ? angle(a, e) : Math.abs(e.pitch - a.pitch)) / Math.max(t1 - t, 1e-3), dir: e.pitch - a.pitch }; };
  const fps = await B(() => __holdthat.fps);
  const full = await rateOf(RX, 1);
  check('pad: right stick turns at a set speed whatever the frame rate', full.rate > 2.2 && full.rate < 3.4, { radPerSec: +full.rate.toFixed(2), fps: +fps.toFixed(1) });
  check('pad: inside the dead zone the view holds still', (await rateOf(RX, 0.15, 4)).rate < 1e-5 && (await rateOf(RY, 0.15, 4)).rate < 1e-5);
  const fine = await rateOf(RX, 0.35);
  check('pad: a small tilt past the dead zone is a slow fine turn, not a jump', fine.rate > 0 && fine.rate < full.rate * 0.15, { fine: +fine.rate.toFixed(3), full: +full.rate.toFixed(2) });
  await B(() => { __holdthat.SET.padLook = 2; }); const quick = await rateOf(RX, 0.6); await B(() => { __holdthat.SET.padLook = 1; }); const slow = await rateOf(RX, 0.6);
  check('pad: the look speed setting scales the stick', quick.rate > slow.rate * 1.5, { x2: +quick.rate.toFixed(2), x1: +slow.rate.toFixed(2) });
  await B(() => { __holdthat.SET.sens = 2.5; }); const mouseSens = await rateOf(RX, 0.6); await B(() => { __holdthat.SET.sens = 1; });
  check('pad: the mouse sensitivity leaves the stick alone', mouseSens.rate < slow.rate * 1.4, { sens25: +mouseSens.rate.toFixed(2), sens1: +slow.rate.toFixed(2) });
  await B(() => { __holdthat.P.pitch = 0; }); const pdown = await rateOf(RY, 1, 4); await B(() => { __holdthat.SET.invert = 1; __holdthat.P.pitch = 0; }); const pinv = await rateOf(RY, 1, 4); await B(() => { __holdthat.SET.invert = 0; __holdthat.P.pitch = 0; });
  check('pad: stick down looks down, and invert flips it', pdown.dir < 0 && pinv.dir > 0, { down: +pdown.dir.toFixed(2), inverted: +pinv.dir.toFixed(2) });

  /* ---------- crawl and trim ---------- */
  await enter(0);
  const crawl = async (x, y) => { const a = await B(() => __holdthat.player.pos.toArray()); await axis(LX, x); await axis(LY, y); const r = await B(() => { const b = __holdthat, s = b.player, had = !!s.contact; let crawling = false; for (let i = 0; i < 40; i++) { b.step(1); if (s.crawl) crawling = true; } return { had, crawling, p: s.pos.toArray() }; }); await axis(LX, 0); await axis(LY, 0); return { ...r, moved: Math.hypot(r.p[0] - a[0], r.p[1] - a[1], r.p[2] - a[2]) }; };
  const crawled = await crawl(0, -1);
  check('pad: left stick crawls along a surface', crawled.had && crawled.crawling && crawled.moved > 1, crawled);
  const noCrawl = await crawl(0.15, -0.1);
  check('pad: a stick inside its dead zone does not crawl', !noCrawl.crawling && noCrawl.moved < 0.2, noCrawl);
  await fly(2);
  const v0 = await B(() => __holdthat.player.vel.toArray()); await axis(LY, -1);
  const trim = await B(() => { const b = __holdthat; b.step(30); const s = b.player; return { trimmed: b.pilot.stats.trimmed, v: s.vel.toArray(), full: s.full }; }); await axis(LY, 0);
  check('pad: left stick trims a flight', trim.trimmed > 0 && Math.hypot(trim.v[0] - v0[0], trim.v[1] - v0[1], trim.v[2] - v0[2]) > 0.2, trim);

  /* ---------- fire ---------- */
  await enter(0);
  const shots = () => B(() => { __holdthat.step(20); return __holdthat.pilot.stats.shots; });
  const s0 = await shots(); await down(BTN.RT, 0.15); const sLight = await shots(); await up(BTN.RT);
  await down(BTN.RT, 0.8); const s1 = await shots(); await up(BTN.RT);
  check('pad: a trigger barely touched does not fire, and RT pressed fires', sLight === s0 && s1 > s0, { s0, sLight, s1 });

  /* ---------- push ---------- */
  await enter(0);
  const speed = () => B(() => { __holdthat.step(3); return __holdthat.player.vel.length(); });
  await down(BTN.A); const coiled = await B(() => !!__holdthat.P.charge); await wait(900); await frames(page);
  const coilGrab = await B(() => { __holdthat.step(1); return __holdthat.player.grab; }); await up(BTN.A);
  const long = await speed(); const pushes = await B(() => __holdthat.pilot.stats.pushes);
  check('pad: hold A on a surface coils, release pushes hard', coiled && coilGrab && long > 8 && pushes >= 1, { coiled, coilGrab, long: +long.toFixed(1), pushes });
  // the coil runs on the wall clock and a loaded software-rendered page can take a second over a frame: its clock is held still across the tap, so this is the tap's own effect
  await enter(0); await B(() => { window.__now = performance.now; const t = performance.now(); performance.now = () => t; }); await flick(BTN.A); await B(() => { performance.now = window.__now; }); const short = await speed();
  check('pad: a tap of A is the shortest push, and the held one near the hardest', Math.abs(short - PUSH_MIN) < 0.5 && long > PUSH_MAX - 1, { short: +short.toFixed(1), long: +long.toFixed(1), PUSH_MIN, PUSH_MAX });
  await enter('train', { practice: true });
  const inReach = () => B(() => { const b = __holdthat, s = b.player, o = b.world.soldiers.find(x => x.orb); s.contact = null; s.grab = false; s.crawl = null; s.pos.copy(o.pos); s.pos.z += 2; s.vel.copy(o.vel); b.step(1); return b.pilot.stats.kicks; });
  const k0 = await inReach(); await down(BTN.A); const noCoil = await B(() => !__holdthat.P.charge); const k1 = await B(() => { __holdthat.step(2); return __holdthat.pilot.stats.kicks; }); await up(BTN.A);
  check('pad: in the air A kicks on the press, off a ball in reach', noCoil && k1 > k0, { k0, k1, noCoil });

  /* ---------- grab, swing, hold, throw ---------- */
  await enter(0); await fly(0); await down(BTN.LB);
  check('pad: LB grabs', await B(() => { __holdthat.step(1); return __holdthat.player.wantGrab || __holdthat.player.grab; })); await up(BTN.LB);
  await B(() => { __holdthat.SET.map = 'sphere'; }); await enter('train', { practice: true }); await B(() => { __holdthat.SET.map = 'steel'; });
  await B(() => { const b = __holdthat, s = b.player, st = b.world.cover.slice().sort((x, y) => y.s - x.s).find(x => Math.abs(x.c.z) < 30) || b.world.cover[0]; s.pos.set(st.max.x + 2, st.c.y, st.c.z + 16); s.vel.set(0, 0, -10); s.contact = null; s.grab = false; b.step(1); });
  await down(BTN.LB);
  const sw = await B(() => { const b = __holdthat, s = b.player; let swung = false, turn = 0; for (let i = 0; i < 200; i++) { b.step(1); if (s.swing) swung = true; if (swung) turn = Math.max(turn, Math.acos(Math.max(-1, Math.min(1, -s.vel.z / (s.vel.length() || 1))))); if (turn > 0.8) break; } return { swung, turn: +(turn * 57.3).toFixed(0), swings: b.pilot.stats.swings }; });
  await frames(page);
  const swingHint = await B(() => document.getElementById('hint').textContent);
  await up(BTN.LB);
  const off = await B(() => { const b = __holdthat, s = b.player; b.step(3); return { after: +s.vel.length().toFixed(1), still: !!s.swing }; });
  check('pad: LB past a star swings round it with a hint that names the pad, and letting go flies on', sw.swung && sw.turn > 40 && off.after > 8 && !off.still && /\bLB\b/.test(swingHint) && /\bA\b/.test(swingHint) && !/Shift|Space/.test(swingHint), { ...sw, ...off, swingHint });

  await enter('train', { practice: true });
  await B(() => { const b = __holdthat, s = b.player, o = b.world.soldiers.find(x => x.orb); s.contact = null; s.grab = false; s.crawl = null; s.pos.copy(o.pos); s.pos.z += 2; s.vel.copy(o.vel); window.__ball = o; b.step(1); });
  await down(BTN.LB);
  const held = await B(() => { const b = __holdthat; b.step(3); return !!b.player.hold; }); await frames(page);
  const holdHint = await B(() => document.getElementById('hint').textContent);
  await shot('hold-hint');
  check('pad: LB beside a body holds it, with a hint that names the pad', held && /\bA throw\b/.test(holdHint) && /\bLB\b/.test(holdHint) && !/Shift|Space/.test(holdHint), { held, holdHint });
  await tap(BTN.A);
  const thrown = await B(() => { const b = __holdthat, s = b.player; b.step(6); return { hold: !!s.hold, rel: +__ball.vel.clone().sub(s.vel).length().toFixed(1) }; });
  await up(BTN.LB);
  await B(() => { const b = __holdthat, s = b.player; s.pos.copy(__ball.pos); s.pos.z += 2; s.vel.copy(__ball.vel); s.gripT = 0; b.step(1); }); await down(BTN.LB);
  const again = await B(() => { __holdthat.step(3); return !!__holdthat.player.hold; }); await up(BTN.LB);
  check('pad: A throws what you hold with LB still down, it stays thrown, and LB pressed again holds again', !thrown.hold && thrown.rel > 2 && again, { ...thrown, again });

  /* ---------- R3 kicks: a tap with one foot, held with both ---------- */
  const kickOf = async held => { await enter(0); await B(() => { window.__feet = []; const s = __holdthat.player; window.__kt = setInterval(() => { const w = s.windup; if (w && /^kick/.test(w.act)) __feet.push(w.act); }, 5); }); await B(() => __holdthat.setManual(false)); if (held) { await down(BTN.R3); await wait(700); await up(BTN.R3); } else { await tap(BTN.R3); await wait(400); } return B(() => { clearInterval(__kt); __holdthat.setManual(true); return [...new Set(__feet)]; }); };
  const one = await kickOf(false), both = await kickOf(true); check('pad: R3 kicks with one foot, and held, with both', one.join() === 'kick' && both.includes('kick2'), { one, both });

  /* ---------- tuck, and twice: the way back to a level view ---------- */
  await enter(0);
  await tap(BTN.X); const tucked = await B(() => { __holdthat.step(1); return __holdthat.P.tucked && __holdthat.player.tucked; });
  await tap(BTN.X); const untucked = await B(() => { __holdthat.step(1); return !__holdthat.P.tucked && !__holdthat.player.tucked; });
  await B(m => __holdthat.putPad(m), PRESETS.standard); await tap(BTN.B); const onB = await B(() => { __holdthat.step(1); return __holdthat.P.tucked; }); await tap(BTN.B); await B(() => { __holdthat.step(1); }); await B(m => __holdthat.putPad(m), PRESETS.classic); check('pad: with Standard chosen, B tucks in the battle', onB);
  check('pad: X tucks, and X again untucks', tucked && untucked, { tucked, untucked });
  // X twice, quickly, is the way back to a level view, with the knees as they were; and Y with no grenade carried, and B with nothing in reach, turn nothing
  const lv0 = await B(() => { const b = __holdthat; b.player.grenades = 0; return b.P.levels; }); await tap(BTN.Y); await tap(BTN.B); const lv1 = await B(() => __holdthat.P.levels);
  await B(() => { const b = __holdthat, u = new b.THREE.Vector3(0, 0, 1); b.player.contact = null; b.player.grab = false; b.P.bodyQ.setFromAxisAngle(u, 2); b.step(1); }); await wait(100); await tap(BTN.X, 60); await tap(BTN.X, 60);
  await page.waitForFunction(() => new __holdthat.THREE.Vector3(0, 1, 0).applyQuaternion(__holdthat.P.bodyQ).y > 0.999, null, { timeout: 8000 }).catch(() => {});
  const lv2 = await B(() => { const b = __holdthat; b.step(2); return { n: b.P.levels, up: new b.THREE.Vector3(0, 1, 0).applyQuaternion(b.P.bodyQ).y, tucked: b.P.tucked, legs: b.player.fr.legs, stowed: b.player.stowed }; });
  check('pad: X twice levels the view and leaves the knees as they were; Y and B with nothing to use turn nothing', lv1 === lv0 && lv2.n === lv0 + 1 && lv2.up > 0.999 && !lv2.tucked && !lv2.legs && !lv2.stowed, { lv0, lv1, ...lv2 });

  /* ---------- blade and swap ---------- */
  await enter(0);
  const blade = () => B(() => { const b = __holdthat; b.step(2); return { hand: b.player.hand, on: b.player.blade, draws: b.pilot.stats.draws, flying: b.world.blades.length }; });
  const b0 = await blade();
  await flick(BTN.LT); const looked = await blade();
  check('pad: a short press of LT with the gun in hand draws nothing and cuts nothing', looked.hand === 'gun' && looked.draws === b0.draws && looked.flying === 0, { b0, looked });
  await tap(BTN.L3); const cut = await blade();
  check('pad: L3 draws the blade, and keeps it', cut.hand === 'blade' && cut.on && cut.draws === b0.draws + 1 && cut.flying === 0, { b0, cut });
  await tap(BTN.L3); const swapped = await blade();
  await tap(BTN.L3); const swapped2 = await blade();
  check('pad: L3 swaps back to the gun, and again to the blade', swapped.hand === 'gun' && swapped.on && swapped2.hand === 'blade', { swapped, swapped2 });
  await down(BTN.LT); await frames(page, 4); const up1 = await B(() => { __holdthat.step(2); return __holdthat.player.guard; }); await up(BTN.LT); const stayed = await blade(), down1 = await B(() => __holdthat.player.guard);
  check('pad: with the blade out LT is the guard while it is held, and throws nothing', up1 && !down1 && stayed.on && stayed.flying === 0, { up1, down1, stayed });
  await down(BTN.LT); await frames(page, 2); await tap(BTN.Y); await up(BTN.LT); const flew = await blade();
  check('pad: Y with LT held throws the blade', !flew.on && flew.flying === 1, flew);
  // a hold that spans a pause must not come out as a throw when the game resumes
  await enter(0); await down(BTN.LT); await down(BTN.START); await up(BTN.START); await up(BTN.LT); await wait(400); await tap(BTN.START); const kept = await blade();
  check('pad: LT let go during a pause throws nothing on resume', kept.on && kept.flying === 0 && (await mode()) === 'play', kept);

  /* ---------- toons, orders ---------- */
  await enter(0);
  const toon = () => B(() => ({ sel: __holdthat.P.selected, hud: document.querySelectorAll('#toons .toon.sel').length }));
  const seen = []; for (let i = 0; i < 6; i++) { await tap(BTN.RB); seen.push((await toon()).sel); }
  await tap(BTN.RB); const roster = await toon();
  check('pad: RB cycles the toons and then all, and the roster shows the toon picked', JSON.stringify(seen) === JSON.stringify([0, 1, 2, 3, 4, 'all']) && roster.hud === 1, { seen, roster });
  await B(() => { const b = __holdthat; b.P.pitch = 0; b.P.bodyQ.identity(); });
  // look along -Z: the room has stars ahead of the gate you start on, and the order takes the one under the crosshair
  const given = [];
  for (const [btn, kind] of [[BTN.UP, 'follow'], [BTN.DOWN, 'hold'], [BTN.LEFT, 'spread'], [BTN.RIGHT, 'gate'], [BTN.UP, 'lock']]) {
    if (kind === 'lock') { await down(btn); const c = await B(() => __clock); await page.waitForFunction(c => __clock - c > 1, c, { polling: 50, timeout: 60000 }); await up(btn); } else await tap(btn); // (up held is Lock on me, up tapped Follow me)
    const o = await B(() => { const b = __holdthat; do b.step(1); while (b.P.pendingOrders.length); const a = b.world.armies.find(x => x === b.pilot.army); return { kind: a.orders[b.P.selected].kind, orders: b.pilot.stats.orders, on: document.querySelector('#orders button.on[data-order]')?.dataset.order }; }); await frames(page);
    const on = await B(() => document.querySelector('#orders button.on[data-order]')?.dataset.order);
    given.push({ want: kind, ...o, on });
  }
  check('pad: each of the five orders is given, Lock on me by holding up on the D-pad, and lit on the panel', given.every(o => o.kind === o.want && o.on === o.want), given);
  const locked = await B(() => { const b = __holdthat, a = b.pilot.army; a.toons[b.P.selected].filter(s => s !== b.player).slice(0, 4).forEach((m, i) => { m.pos.copy(b.player.pos); m.pos.x += 0.6 + i * 0.4; m.vel.set(0, 0, 0); }); b.step(10); return { block: !!b.player.block, members: b.player.block ? b.player.block.members.length : 0, toon: b.P.selected, mine: b.player.toon }; });
  await shot('orders');
  check('pad: lock on me links the toon into a block', locked.block && locked.members > 1, locked);
  await frames(page); const orderLabel = await B(() => document.querySelector('#orders button[data-order="lock"] kbd').textContent);
  check('pad: the orders panel names pad buttons', orderLabel === 'hold ↑', orderLabel);

  /* ---------- the rope on RB: a tap is still the next toon, a hold fires, the stick picks the hand, and R3 with it adds the other hand ---------- */
  // a wall in range off both shoulders, nobody else about. Held past the tap by the game's own polls: the wait is on its clock
  const wall = async (battle = 'tdm', opts = { side: 0 }) => { await enter(battle, opts); await B(() => { const b = __holdthat, me = b.player; b.world.stars = []; b.world.cover = []; for (const s of b.world.soldiers) if (s !== me) { s.dormant = true; s.pos.set(40, 50, s.id * 3); if (s.ai) s.ai.think = 99; } me.shieldT = 1e9; me.contact = null; me.grab = false; me.pos.set(0, 0, -30); me.vel.set(0, 0, 0); me.lines = 2; b.P.bodyQ.identity(); b.P.pitch = 0; b.step(1); me.pos.set(0, 0, -30); me.vel.set(0, 0, 0); }); await frames(page); };
  const pastTap = () => until(() => { const b = __holdthat; b.step(1); return !!b.player.line || b.pilot.stats.lines > 0; }, 6000);
  const lineOf = () => B(() => { const b = __holdthat, l = b.player.line; return { on: !!l, side: l && l.side, lines: b.pilot.stats.lines, q: b.P.bodyQ.toArray() }; });
  const lookSpeed = await B(() => { const v = __holdthat.SET.padLook; __holdthat.SET.padLook = 0.001; return v; }); // the stick still turns the view: on this slow page, by a lot, and the wall has to stay off the shoulder
  await wall(); const sel0 = (await toon()).sel, q0 = await B(() => __holdthat.P.bodyQ.toArray());
  await tap(BTN.RB); await B(() => __holdthat.step(2)); const tapped = await lineOf();
  check('pad: a tap of RB is the next toon, and fires no line', (await toon()).sel !== sel0 && !tapped.on && tapped.lines === 0, { sel: (await toon()).sel, tapped });
  await wall(); const sel1 = (await toon()).sel; await down(BTN.RB); const fired = await pastTap(); const c1 = await lineOf();
  check('pad: RB held past the tap fires a line, off the right shoulder with the stick centred', fired && c1.on && c1.side === 1, c1);
  await B(() => { __holdthat.player.lines = 2; }); await axis(RX, 0.3); await frames(page, 3); await B(() => __holdthat.step(1)); const lean = await lineOf();
  await axis(RX, -1); await frames(page, 3); await B(() => __holdthat.step(1)); const crossed = await lineOf(); await axis(RX, 0); await frames(page, 2);
  await up(BTN.RB); await B(() => __holdthat.step(1)); const freed = await lineOf(); const rolled = await B(q => { const T = __holdthat.THREE, u = q => new T.Vector3(0, 1, 0).applyQuaternion(new T.Quaternion(...q)); return u(q).angleTo(u(__holdthat.P.bodyQ.toArray())); }, q0);
  check('pad: letting go of RB lets go, leaves the toon as it was, and nothing rolled the view', !freed.on && (await toon()).sel === sel1 && rolled < 1e-3, { freed, sel: (await toon()).sel, rolled });
  check('pad: RB is the right hand\'s rope wherever the stick is, before and after it fires', lean.side === 1 && crossed.on && crossed.side === 1, { lean, crossed });
  await wall(); await down(BTN.RB); await pastTap(); const c2 = await lineOf(); await tap(BTN.START); await B(() => __holdthat.step(2)); const held2 = await lineOf(); await up(BTN.RB); await tap(BTN.START); await B(() => __holdthat.step(2)); const after2 = await lineOf();
  check('pad: Start with RB down lets go, and nothing latches on the way back', c2.on && !held2.on && !after2.on && after2.lines === c2.lines, { c2, held2, after2 });
  const ropes = () => B(() => { const s = __holdthat.player; return { sides: [s.line, s.line2].filter(Boolean).map(l => l.side).sort((a, b) => a - b), at: [s.line, s.line2].filter(Boolean).map(l => l.at.toArray()), block: !!s.block, lockOrders: __holdthat.pilot.stats.orders }; });
  await wall(); await down(BTN.RB); await pastTap(); const r1 = await ropes(); await B(() => __holdthat.look(160, 0)); await down(BTN.R3); await B(() => __holdthat.step(1)); const r2 = await ropes();
  check('pad: RB held, a turn, R3: both ropes, on different anchors, and R3 gave no lock order', r1.sides.join() === '1' && r2.sides.join() === '-1,1' && Math.hypot(...r2.at[0].map((v, i) => v - r2.at[1][i])) > 3 && r2.lockOrders === r1.lockOrders && !r2.block, { r1, r2 });
  await axis(RX, -1); await frames(page, 3); await B(() => __holdthat.step(1)); const noSwap = await ropes(); await axis(RX, 0); await frames(page, 2); await up(BTN.R3); await B(() => __holdthat.step(1)); const r3 = await ropes(); await up(BTN.RB); await B(() => __holdthat.step(1)); const r5 = await ropes();
  check('pad: with both ropes out the stick swaps nothing, and each button lets go of its own', noSwap.sides.join() === '-1,1' && r3.sides.join() === '1' && !r5.sides.length, { noSwap, r3, r5 });
  await wall(0, {}); const o0 = (await ropes()).lockOrders; await down(BTN.RB); await pastTap(); await tap(BTN.R3); await B(() => __holdthat.step(1)); const noOrder = await ropes(); await up(BTN.RB); await B(() => __holdthat.step(1)); await tap(BTN.R3); await B(() => __holdthat.step(1)); const lockStill = await ropes();
  check('pad: in a drill, where orders count: R3 with RB held is the rope and no order, and with no rope out no order either', noOrder.sides.length === 2 && noOrder.lockOrders === o0 && lockStill.lockOrders === o0 && !lockStill.sides.length, { o0, noOrder, lockStill });
  await B(v => { __holdthat.SET.padLook = v; }, lookSpeed);

  /* ---------- Hands on a hold of L3: a tap stays the swap ---------- */
  const hands = () => B(() => { const b = __holdthat, s = b.player; b.step(1); return { hand: s.hand, stowed: !!s.stowed, shots: b.pilot.stats.shots, legs: s.fr.legs }; });
  await wall(); const hz = await hands(); await tap(BTN.L3); const tapL3 = await hands(); await tap(BTN.L3); await hands();
  check('pad: a tap of L3 swaps, and does not stow', hz.hand === 'gun' && tapL3.hand === 'blade' && !tapL3.stowed, tapL3);
  await wall(); await down(BTN.L3); const heldL3 = await until(() => { const b = __holdthat; b.step(1); return b.player.stowed; }, 6000); await up(BTN.L3); const afterL3 = await hands();
  const roped = () => B(() => { const s = __holdthat.player; return !!(s.line || s.line2); }), padRopes = []; for (const t of [BTN.RT, BTN.LT]) { await down(t); await hands(); padRopes.push(await roped()); await up(t); await hands(); await hands(); padRopes.push(await roped()); } const yetFree = await hands();
  await down(BTN.L3); const backL3 = await until(() => { const b = __holdthat; b.step(1); return !b.player.stowed; }, 6000); await up(BTN.L3); const drawn = await hands();
  check('pad: L3 held stows, both hands free, the release swaps nothing, each trigger is then a rope with no shot, and L3 held again takes the weapon back out', heldL3 && afterL3.stowed && afterL3.hand === null && padRopes.join() === 'true,false,true,false' && yetFree.stowed && backL3 && drawn.hand === 'gun' && drawn.shots === 0, { afterL3, padRopes, yetFree, drawn });

  /* ---------- pad names against the keyboard's, and the last device used ---------- */
  await enter(0); await tap(BTN.X); await tap(BTN.X);
  await page.keyboard.press('KeyK'); await frames(page);
  await fly(4); await frames(page, 3);
  const keysHint = await B(() => document.getElementById('hint').textContent);
  await axis(LX, 0.6); await axis(LX, 0); await fly(4); await frames(page, 3);
  const padHint = await B(() => document.getElementById('hint').textContent);
  check('pad: after a key the hint names the keyboard, and after the stick moves it names the pad again', /Shift/.test(keysHint) && /QE/.test(keysHint) && /\bLB\b/.test(padHint) && /\bRB\b/.test(padHint) && !/Space|Shift|QE/.test(padHint), { keysHint, padHint });
  await page.keyboard.press('Escape'); await page.keyboard.press('KeyK'); await page.click('#pauseHelp'); await page.keyboard.press('KeyK'); await frames(page);
  const keysHelp = await B(() => document.getElementById('help').textContent);
  check('pad: the key card, a key pressed last, names the keyboard', /Space/.test(keysHelp) && /RMB/.test(keysHelp), keysHelp.slice(0, 200));
  await page.keyboard.press('Escape'); await frames(page); await page.keyboard.press('Escape'); await frames(page);

  // the pad is the last device again before the next check
  await tap(BTN.X); await tap(BTN.X); await toTitle();

  // a pad that is not an Xbox one is told apart by name
  await B(() => { __pad.id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'; });
  await enter(0); await tap(BTN.BACK); const ps = await B(() => [...document.querySelectorAll('#help kbd')].map(k => k.textContent)); await tap(BTN.BACK);
  check('pad: a PlayStation pad gets its own button names', ['Cross', 'L1', 'R2', 'L2', 'R1', 'Options', 'Share'].every(k => ps.includes(k)) && !ps.includes('LB'), ps.join(' '));
  await B(() => { __pad.id = 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)'; });

  /* ---------- the machine gun, on the Hull: B is the action. The bots sleep, the pilot is stood beside a free gun, and every press is the pad's ---------- */
  await enter('tdm', { side: 0, map: 'hull', arms: 'standard' });
  const gunAt = await B(() => { const b = __holdthat, w = b.world, s = b.player; for (const o of w.soldiers) if (o !== s && o.ai) o.ai.think = 99; const g = w.guns.find(g => g.by == null); window.__gun = g; s.contact = null; s.grab = false; s.vel.set(0, 0, 0); s.pos.copy(g.seat).addScaledVector(g.up, 1.5); b.step(1); return g.id; });
  const seat = () => B(() => { const b = __holdthat, g = window.__gun; return { mount: b.player.mount, by: g.by === b.player.id, heat: +g.heat.toFixed(3), panel: !document.querySelector('#hud #gunhud').hidden }; });
  await tap(BTN.B); await B(() => __holdthat.step(2)); await frames(page, 2); const onGun = await seat();
  await down(BTN.RT); const mg = await B(() => { const b = __holdthat; let n = 0, last = b.lastShot; for (let i = 0; i < 40; i++) { b.step(1); if (b.lastShot !== last) { last = b.lastShot; if (last.weapon === 'mg') n++; } } return n; }); await up(BTN.RT); const hot = await seat();
  await tap(BTN.B); await B(() => __holdthat.step(2)); await frames(page, 2); const offGun = await seat();
  check('pad: beside the machine gun B takes it, RT held fires it shot after shot and it heats, and B leaves it', onGun.mount === gunAt && onGun.by && onGun.panel && mg >= 3 && hot.heat > onGun.heat && offGun.mount == null && !offGun.by && !offGun.panel, { gunAt, onGun, mg, hot, offGun });

  /* ---------- odd devices ---------- */
  // a device that is not really a pad: no standard mapping and an axis resting at full tilt must not spin the view or claim the input
  await toTitle(); await page.keyboard.press('KeyK');
  await B(() => { const ghost = { id: 'Some HID thing', index: 0, connected: true, mapping: '', timestamp: 0, axes: [0, 0, 1, -1], buttons: [] }; window.__pads = [ghost, null, null, null]; });
  await frames(page, 3); await enter(0); await frames(page, 3); const g0 = await yawOf(); await wait(300); await frames(page); const g1 = await yawOf();
  check('pad: a non-pad device with a stuck axis does not spin the view', angle(g0, g1) < 1e-6 && g0.pitch === g1.pitch, { turned: angle(g0, g1) });
  // and the real pad next to it wins
  await B(() => { window.__pads = [window.__pads[0], __pad, null, null]; __pad.index = 1; }); await frames(page, 2); await tap(BTN.X);
  check('pad: a standard pad beside it is the one read', await B(() => __holdthat.P.tucked)); await tap(BTN.X);
  await B(() => { window.__pads = [__pad, null, null, null]; __pad.index = 0; });

  // unplugged mid-coil: nothing stays held, and the game stops and waits rather than playing on with nobody on the controls
  await enter(0); await tap(BTN.X); await tap(BTN.X); await down(BTN.A); await down(BTN.RT); await down(BTN.LB);
  await B(() => { __pad.connected = false; window.__pads = [null, null, null, null]; }); await frames(page, 3);
  const lost = await B(() => { const b = __holdthat; return { mode: b.state.mode, charge: !!b.P.charge, padmode: document.body.classList.contains('padmode') }; });
  await B(() => { __pad.connected = true; __btn(0, 0); __btn(7, 0); __btn(4, 0); window.__pads = [__pad, null, null, null]; }); await frames(page, 3); await tap(BTN.START); const back = await mode();
  check('pad: unplugged in a battle it pauses with nothing left coiled, and plugged back in, Start plays on', lost.mode === 'pause' && !lost.charge && back === 'play', { ...lost, back });

  // out of your body: both sticks pressed leave it and moving one does not, the trigger takes and does not enter, LT freezes, X stops time, A enters, both sticks leave again
  await enter('tdm', { map: 'steel' }); await B(() => { const b = __holdthat; b.ops({ op: 'set', id: b.player.id, ice: 'torso' }); b.step(2); }); await frames(page, 2);
  await axis(LY, -1); await axis(LY, 0); const byStick = await B(() => { __holdthat.step(2); return __holdthat.ghostNow.on; }); await down(BTN.L3); await down(BTN.R3); await up(BTN.R3); await up(BTN.L3); await B(() => __holdthat.step(2)); const gone = await B(() => __holdthat.ghostNow.on);
  // he rises out of his body and glides on for a moment: ahead of each press he is stopped and the foe put before his eyes again
  const foe = await B(() => __holdthat.world.soldiers.find(s => s.army.side === 1 && !s.full).id), ahead = async () => { await B(id => { const b = __holdthat, c = b.camera, s = b.world.soldiers[id]; s.pos.copy(c.getWorldDirection(c.position.clone()).multiplyScalar(15).add(c.position)); if (s.rpos) s.rpos.copy(s.pos); s.vel.set(0, 0, 0); b.ghostNow.v = [0, 0, 0]; b.ghostNow.t = 0; }, foe); }; await ahead();
  await down(BTN.RT); await frames(page, 2); const took = await B(() => ({ on: __holdthat.ghostNow.on, id: (__holdthat.ghostNow.hold || {}).id })); await up(BTN.RT); await B(() => __holdthat.step(1));
  await ahead(); await tap(BTN.LT); const iced = await B(id => { __holdthat.step(2); return __holdthat.world.soldiers[id].full; }, foe); await tap(BTN.X); const stopped = await B(() => { __holdthat.step(2); return !!__holdthat.world.still; });
  await ahead(); await tap(BTN.A); const into = await B(() => { __holdthat.step(2); return __holdthat.player.id; }); await frames(page); await down(BTN.L3); await down(BTN.R3); await up(BTN.R3); await up(BTN.L3); const out2 = await B(() => { __holdthat.step(2); return __holdthat.ghostNow.on; });
  check('pad: out of your body by both sticks pressed and never by moving one, RT takes, LT freezes, X stops time, A enters and both sticks leave', !byStick && gone && took.on && took.id === foe && iced && stopped && into === foe && out2, { byStick, gone, took, foe, iced, stopped, into, out2 });

  /* ---------- combos: one press that does several things, on a key and on the pad ---------- */
  { const co = async (host, q) => { const k = await B(q => { const b = document.querySelector('#combos ' + q), g = b && b.closest('.cbg'); return g && !g.getClientRects().length ? [...document.querySelectorAll('#combos .cbg')].indexOf(g) : -1; }, q); if (k >= 0) await page.click(`#combos .cbk button:nth-child(${k + 1})`); await page.click('#combos ' + q); }, // (on a small screen what to add is one kind at a time)
      orders = () => B(() => { __holdthat.step(2); return __holdthat.world.armies[0].orders.map(o => o && o.kind); }), G = () => B(() => (__holdthat.SET.touchKeys || { groups: [] }).groups), M = () => B(() => __holdthat.padMap), settings = async dev => { await tap(BTN.START); await wait(100); await B(() => { __holdthat.openSettings('pause'); }); await page.click(`#setDev [data-dev=${dev}]`); };
  await enter(0); await settings('key'); const K = q => page.click('#keyPanel ' + q), Q = q => page.click('#padPanel ' + q), at = i => page.click(`#padPic .pl[data-at="${i}"]`);
  await page.click('#keyboard [data-code=KeyY]'); await K('.kpg button:last-child'); await K('[data-fresh]'); await co(0, '[data-add-o=gate]'); await co(0, '[data-add=tTuck]'); await K('[data-close]'); await K('[data-mod=Shift]'); await K('.kpg button:last-child'); await K('[data-fresh]'); await co(0, '[data-add-o=follow]'); await K('[data-close]'); await K('[data-close]'); const g1 = await G();
  check('combos: made where its key is, saved as it is made, and one more on the same key with Shift', g1.length === 2 && g1[0].c.length === 2 && g1[0].key.join() === 'KeyY' && g1[1].key.join() === 'ShiftLeft,KeyY', g1);
  await page.click('#setDev [data-dev=pad]'); await at(2); await Q('[data-withs]'); await Q('[data-mod="4+"]'); await Q('.kpg button:last-child'); await Q('[data-put][data-k="0"]'); if (await page.$('#padPanel [data-how=take]')) await Q('[data-how=take]'); await Q('[data-close]');
  await at(3); await Q('.kpg button:last-child'); await Q('[data-ready="0"]'); await Q('[data-close]'); await at(1); await Q('[data-mod=h]'); await Q('[data-grow=reload]'); await co(0, '[data-add-o=spread]'); await Q('[data-close]'); await shot('combos'); await Q('[data-close]'); const m2 = await M(), g3 = await G();
  check('combos: the same one goes on LB and X held together, a ready one on Y, and a step added to what a button does makes it one', m2['4+2'].join() === 'c0' && /^c\d$/.test(m2[3].join()) && /^c\d$/.test(m2['1h'].join()) && g3.length === 4 && g3[3].c.length === 2, { m2, g3 });
  await page.click('#settingsClose'); await page.click('#resumeBtn'); await frames(page, 3); const was = await B(() => { __holdthat.step(1); return { tuck: !!__holdthat.P.tucked, nade: __holdthat.player.nades }; });
  await page.keyboard.press('KeyY'); await wait(700); await frames(page, 2); const did = await orders(), now = await B(() => ({ tuck: !!__holdthat.P.tucked, nade: __holdthat.player.nades, thrown: !!__holdthat.P.pendingNade })); check('combos: its key sends the order and tucks, and throws no grenade', did.every(k => k === 'gate') && now.tuck !== was.tuck && now.nade === was.nade && !now.thrown, { did, was, now });
  await page.keyboard.down('ShiftLeft'); await page.keyboard.press('KeyY'); await wait(300); const pair = await orders(); await page.keyboard.up('ShiftLeft'); check('combos: the same key with Shift held is the other combo', pair.every(k => k === 'follow'), pair);
  const t0 = await B(() => !!__holdthat.P.tucked); await down(BTN.LB); await tap(BTN.X); await wait(700); const byPad = await orders(), t1 = await B(() => !!__holdthat.P.tucked); await up(BTN.LB); check('combos: on the controller LB and X run the first one, and X does not tuck a second time', byPad.every(k => k === 'gate') && t1 !== t0, { byPad, t0, t1 });
  const lines = () => B(() => { __holdthat.step(1); return __holdthat.pilot.cmd.line; }); await down(BTN.Y); await wait(150); const l1 = await lines(); await wait(300); const l2 = await lines(); await up(BTN.Y); await frames(page, 2); const l3 = await lines(); check('combos: both ropes stay out as long as the button is held, and go with it', !!l1 && !!l2 && !l3, { l1, l2, l3 });
  await down(BTN.Y); await wait(100); await tap(BTN.START); await frames(page, 2); await up(BTN.Y); await tap(BTN.START); await frames(page, 2); check('combos: a pause lets go of all a combo holds', !await lines());
  // Grab held by a combo on A: a second combo on A and X leaves it held till A is let go, a pause ends it, and two that hold it end it only together
  const put = (groups, pads = {}) => B(([groups, m]) => { const b = __holdthat; b.SET.touchKeys = { wide: null, tall: null, look: {}, groups }; b.putPad(m); }, [groups, { ...PRESETS.classic, ...pads }]), grab = () => B(() => { __holdthat.step(2); return !!__holdthat.pilot.cmd.grab; }), hold = (k, o) => ({ k, n: 'h' + k, i: 'star', all: 1, c: [{ id: 'tGrab', h: 3 }], ...o });
  await put([hold(0, { key: ['KeyQ'] }), { k: 1, n: 'g', i: 'star', all: 1, c: [{ o: 'gate', who: 'all' }], key: ['KeyQ', 'KeyG'] }, hold(2, {})], { 0: ['c0'], '0+2': ['c1'], 3: ['c2'] });
  await down(BTN.A); const h1 = await grab(); await tap(BTN.X); await wait(200); const h2 = await grab(), sent = await orders(); await up(BTN.A); await frames(page, 2); const h3 = await grab(); check('combos: a button that holds one combo and begins another with a second button still lets its own go', h1 && h2 && !h3 && sent.every(k => k === 'gate'), { h1, h2, h3, sent });
  await down(BTN.A); await down(BTN.Y); await up(BTN.A); await frames(page, 2); const both1 = await grab(); await up(BTN.Y); await frames(page, 2); const both0 = await grab(); check('combos: two that hold Grab let it go only when both are let go', both1 && !both0, { both1, both0 });
  await down(BTN.A); await tap(BTN.START); await up(BTN.A); await tap(BTN.START); await frames(page, 2); check('combos: a pause ends a Grab a combo held', !await grab());
  await page.keyboard.press('KeyB'); await page.keyboard.down('KeyQ'); await page.keyboard.press('KeyG'); await wait(200); const kq = await orders(); await page.keyboard.up('KeyQ'); await frames(page, 2); check('combos: on the keyboard too, a key with a combo of its own can be the first of a pair', kq.every(k => k === 'gate') && !await grab(), kq);
  // left while it waits for a button: the battle has its keys
  await put([hold(0, {}), hold(1, {}), hold(2, {})], { 3: ['c2'] }); await settings('pad'); await at(2); await Q('[data-move=tuck]'); await page.click('#settingsClose'); await page.click('#resumeBtn'); await frames(page, 3); const t8 = await B(() => !!__holdthat.P.tucked); await page.keyboard.press('KeyC'); await frames(page, 2);
  check('combos: Settings left while it waits for a button leaves the keyboard to the battle', await B(() => !!__holdthat.P.tucked) !== t8 && (await M())[2].join() === 'tuck', t8);
  // the whole setup as a code, there and back
  await settings('pad'); await page.click('#setupBox [data-copy]'); const code = await page.inputValue('#setupBox textarea'); await put([], {}); const less = (await G()).length; await page.click('#setupBox [data-paste]'); await page.fill('#setupBox textarea', 'nonsense'); const bad = (await G()).length; await page.fill('#setupBox textarea', code); const whole = [(await G()).length, (await M())[3].join()];
  check('combos: a setup pasted as a code is the one copied, its buttons too, where nonsense changes nothing', less === 0 && bad === 0 && whole.join() === '3,c2', { less, bad, whole });
  await put([], {}); await B(() => { __holdthat.SET.touchKeys = null; }); await page.click('#settingsClose'); await frames(page, 2); }

  /* ---------- the standard layout: what a new player has ---------- */
  { await B(m => __holdthat.putPad(m), PRESETS.standard); const cmd = () => B(() => { __holdthat.step(1); const b = __holdthat, s = b.player; return { side: (s.line || s.line2 || {}).side, grab: !!b.pilot.cmd.grab, tuck: !!b.P.tucked, hand: s.hand, stowed: !!s.stowed, blade: s.blade, sel: 0 }; }), out = {};
    for (const [n, b] of [['left', BTN.LB], ['right', BTN.RB]]) { await wall(); await down(b); out[n] = (await cmd()).side; await up(b); await cmd(); }
    await wall(); const s0 = await cmd(); await tap(BTN.B); out.tuck = (await cmd()).tuck !== s0.tuck; await tap(BTN.B); await down(BTN.L3); out.grab = (await cmd()).grab; await up(BTN.L3); out.let = !(await cmd()).grab;
    await tap(BTN.Y); await wait(350); await cmd(); out.swap = (await cmd()).hand; await down(BTN.Y); await wait(400); await cmd(); out.stow = (await cmd()).stowed; await up(BTN.Y); await frames(page, 2); out.kept = (await cmd()).stowed; await shot('standard');
    check('pad, standard: LB and RB are a rope each, B tucks, L3 holds on, Y changes weapon and held puts them away', out.left === -1 && out.right === 1 && out.tuck && out.grab && out.let && out.swap === 'blade' && out.stow && out.kept, out);
    await B(m => __holdthat.putPad(m), PRESETS.classic); }

  /* ---------- the keyboard and the controller drawn in Settings, and tried on somebody in the room ---------- */
  { await enter(0); await B(() => __holdthat.step(60)); await tap(BTN.START); await wait(100); const hash = () => B(() => __holdthat.stateHash()), act = c => B(c => document.querySelector(`#keyboard [data-code=${c}]`).getAttribute('aria-label'), c), who = () => B(() => { const b = __holdthat, s = b.player; return { mode: b.state.mode, pilots: b.world.pilots.length, at: s && s.pos.toArray(), hand: s && s.hand, tuck: !!b.P.tucked, still: !!b.world.still }; });
    const h0 = await hash(); await B(() => __holdthat.openSettings('pause')); await page.click('#setDev [data-dev=key]'); await page.keyboard.press('KeyR'); const said = await B(() => document.getElementById('keySay').textContent);
    const on = async (code, id, how) => { await page.click(`#keyboard [data-code=${code}]`); for (const t of ['0', '1', '2', '3']) { if (await page.$(`#keyPanel [data-put=${id}]`)) break; await page.click(`#keyPanel [data-tab="${t}"]`); } await page.click(`#keyPanel [data-put=${id}]`); const asked = await B(() => document.getElementById('keyPanel').textContent); if (how) await page.click(`#keyPanel [data-how=${how}]`); await page.click('#keyPanel [data-close]'); return asked; };
    const asked = await on('KeyG', 'reload', 'swap'), swap = [await act('KeyR'), await act('KeyG')]; await on('F9', 'reload'); const free = [await act('F9'), await act('KeyG')]; await page.click('#keysReset');
    check('drawn keys: a key pressed says what it does, one that is taken asks before anything moves and swaps when told to, and a free one takes what is chosen', /Reload/.test(said) && /G is taken/.test(asked) && /Grenade/.test(swap[0]) && /Reload/.test(swap[1]) && /Reload/.test(free[0]) && !/Reload|Grenade/.test(free[1]), { said, asked, swap, free });
    // one key, two commands: Tuck onto the knife's key, and a press does both; Back onto Forward's, and Forward moves
    await on('Digit2', 'tuck', 'both'); const both = await act('Digit2'), asks = await on('KeyW', 'back', 'swap'), apart = [await act('KeyW'), await act('KeyS')]; await shot('shared');
    await page.click('#tryLive'); await frames(page, 2); const t0 = await B(() => !!__holdthat.P.tucked); await page.keyboard.press('Digit2'); await B(() => __holdthat.step(20)); const go = await B(() => ({ tuck: !!__holdthat.P.tucked, hand: __holdthat.player.hand })); await page.keyboard.press('KeyC'); await page.keyboard.press('Digit2'); await page.click('#liveDone').catch(() => page.keyboard.press('Escape')); await B(() => { if (__holdthat.state.mode !== 'settings') __holdthat.openSettings('pause'); }); await page.click('#keysReset');
    check('one key for two commands: they share it and go together, and one that contradicts cannot stay beside the other', !/Keep both/.test(asks) && /\+/.test(both) && /Tuck/.test(both) && !/\+/.test(apart[0]) && /Forward|ahead/i.test(apart[1]) && go.tuck !== t0 && go.hand === 'blade', { both, asks, apart, t0, go });
    await page.click('#tryLive'); await frames(page, 2); const a = await who(); await page.keyboard.press('Digit2'); await page.keyboard.press('KeyC'); await B(() => __holdthat.step(20)); await page.keyboard.down('Space'); await wait(150); await page.keyboard.up('Space'); await B(() => __holdthat.step(40)); const b = await who(), voice = await B(() => __holdthat.SET.voice); await page.keyboard.press('KeyK'); await page.keyboard.press('Backspace'); await shot('live');
    check('try it, from a pause: the keys reach him, he stays where he is and time stands still', a.mode === 'play' && a.still && b.hand === 'blade' && b.tuck !== a.tuck && Math.hypot(...a.at.map((v, i) => v - b.at[i])) < 0.01 && voice === await B(() => __holdthat.SET.voice), { a, b });
    await page.keyboard.press('F5'); await page.click('#liveStill'); await B(() => { const s = __holdthat.player; s.fr.torso = true; s.full = true; }); await down(BTN.L3); await down(BTN.R3); await frames(page, 2); await up(BTN.L3); await up(BTN.R3); const g = await B(() => ({ ghost: document.body.classList.contains('ghost'), live: document.body.classList.contains('live') })); await wait(1500); await B(() => __holdthat.step(3)); const well = await B(() => !__holdthat.player.full); await page.click('#liveStill');
    check('try it: F5 does not load the page again, a frozen one is no ghost, and he thaws by himself', !g.ghost && g.live && well, { g, well });
    await page.keyboard.press('KeyM'); await page.keyboard.press('KeyM'); /* (a key pressed brings the keyboard back) */ await page.click('#keyboard [data-code=KeyC]'); await page.click('#keyPanel [data-move=tuck]'); await page.keyboard.press('KeyU'); const now = await act('KeyU'); await page.click('#keyPanel [data-move=tuck]'); await page.keyboard.press('KeyC'); await page.click('#keyPanel [data-close]'); await tap(BTN.X); await frames(page, 2); const pic = await B(() => document.getElementById('settings').dataset.dev), said2 = await B(() => document.querySelector('#padPic .pl[data-at="2"]').textContent);
    check('try it: a key can be moved while he is up, and a controller picked up brings its own drawing', /Tuck/.test(now) && pic === 'pad' && /Tuck/.test(said2), { now, pic, said2 });
    await tap(BTN.START); await frames(page, 2); const back = await mode(); await page.click('#settingsClose'); const h1 = await hash(); check('try it: Start goes back to Settings, and the battle is to the bit what it was', back === 'settings' && h1 === h0 && await mode() === 'pause', { back, h0, h1 });
    await toTitle(); await B(() => { __holdthat.setManual(true); __holdthat.step(200); __holdthat.openSettings('title'); }); await page.click('#tryLive'); await frames(page, 2); const t = await who(), others = () => B(() => { const b = __holdthat; return b.world.soldiers.filter(s => s !== b.player).map(s => s.pos.toArray()); }), o0 = await others(); await B(() => __holdthat.step(60)); const o1 = await others(), t1 = await who(); await page.click('#liveStill'); await B(() => __holdthat.step(2)); const o2 = await others(); await B(() => __holdthat.step(60)); const o3 = await others(), moved = (p, q) => p.filter((v, i) => Math.hypot(...v.map((x, k) => x - q[i][k])) > 0.05).length;
    check('try it, from the menu: somebody out of the battle behind it, who stands still while it goes on, till everyone is frozen', t.mode === 'play' && t.pilots === 1 && moved([t.at], [t1.at]) === 0 && moved(o0, o1) > 3 && moved(o2, o3) === 0, { t, went: moved(o0, o1), froze: moved(o2, o3) });
    await page.keyboard.press('Escape'); await frames(page, 2); const m = await B(() => ({ mode: __holdthat.state.mode, attract: __holdthat.state.attract, held: __holdthat.world.soldiers.filter(s => s.pin || s.pilot != null).length, still: !!__holdthat.world.still })); check('try it: Esc gives him back to his bot, and the menu has its battle', m.mode === 'settings' && m.attract && m.held === 0 && !m.still, m);
    await B(() => __holdthat.setManual(false)); await page.click('#settingsClose'); }

  await toTitle();
  await ctx.close();
}

module.exports = { padChecks };

if (require.main === module) require('./e2e-lib.cjs').run('pad', padChecks, { quality: 0 });
