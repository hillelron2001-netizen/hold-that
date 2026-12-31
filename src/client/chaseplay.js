// The chase (src/sim/chase.js) as it is seen and heard: the lamps on the policemen's helmets, their siren, the line at the top that says how near you are to being held or free, and how it ends.
// It reads the world and changes nothing in it. main.js calls chaseEvent for each 'chase' event and chaseFrame before a frame is drawn.
import * as THREE from 'three';
import { CHASE, COPS, PLAY, wantedNow, copsNow } from '../sim/index.js';
import { scene, camera, RODS, FILMS, knifeDrawn } from './render.js';
import { Audio } from './audio.js';
import { WORDS } from './words.js';
import { SET } from './settings.js';
import { makeCar, sign, SEAT } from './copcar.js';
import { makeStation, stationFrame } from './station.js';
import { nearFade, NEAR } from './nearfade.js';

const MOST = COPS.most, V = () => new THREE.Vector3(), _m = new THREE.Matrix4(), _p = V(), _s = V().set(1, 1, 1), _c = new THREE.Color(), _r = V(), _q = new THREE.Quaternion(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
let kit = null, bar = null, end = null, ring = null, zap = null, hit = null, dark = null, cam = null, car = null, cell = null, wail = 0, was = null, shown = '', yaw = 0, slid = 0, hurt = 0, shots = 0, snap = 0;
// somebody caught stays caught: this browser keeps it ('1' in the cell, '2' with his hands broken) until he takes it out of its storage himself
const KEPT = 'hold-that.caught', kept = () => { try { return localStorage.getItem(KEPT); } catch { return null; } }, unkeep = () => { try { localStorage.removeItem(KEPT); } catch { /* (no storage) */ } }, keep = v => { try { if ((kept() || '0') < v) localStorage.setItem(KEPT, v); } catch { /* (no storage: he is free next time) */ } };
export const caughtAs = () => { const k = kept(); return k === '2' ? 'hurt' : k === '1' ? 'jail' : null; };
const UP = V().set(0, 1, 0), _d = V();
// his own bed thins out while it stands between the camera and him (seen from behind, it filled the picture for as long as they beat him): the whole of it, for a hole in it would still hide the men round him
const BED = { value: 1 }, bedFade = m => { m.onBeforeCompile = sh => { sh.uniforms.uBed = BED; sh.fragmentShader = 'uniform float uBed;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
 if (uBed < .5) discard;`); }; m.customProgramCacheKey = () => 'bed'; return m; };
function bedFrame(me, dt) {
  const [bx, bz] = PLAY.jail.bunks[0]; let hit = false; if (NEAR.value.w > 0 && me) { camera.getWorldPosition(_r); _d.copy(me.headAt || me.pos).sub(_r); let a = 0, b = 1; for (const [o, d, lo, hi] of [[_r.x, _d.x, bx - 1.5, bx + 1.5], [_r.y, _d.y, PLAY.floor, PLAY.floor + 2.8], [_r.z, _d.z, bz - 0.85, bz + 0.85]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) b = -1; continue; } const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } hit = a <= b; }
  BED.value = Math.max(0, Math.min(1, BED.value + (hit ? -dt : dt) * 5));
}
// two lamps on the helmet, red and blue by turns
function make() {
  const g = new THREE.Group(), of = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, MOST); m.frustumCulled = false; g.add(m); return m; }, lit = () => new THREE.MeshBasicMaterial({ color: 0xffffff });
  // a low bar of lamps over the crown, and what is written on his chest and his back
  const lamp = x => new THREE.BoxGeometry(0.105, 0.05, 0.1).translate(x, 0.372, 0), word = new THREE.MeshBasicMaterial({ map: sign('POLICE'), transparent: true, depthWrite: false, alphaTest: 0.3 });
  kit = { g, parts: [of(new THREE.BoxGeometry(0.25, 0.03, 0.12).translate(0, 0.338, 0), new THREE.MeshLambertMaterial({ color: 0x18233a }))], lamps: [of(lamp(0.058), lit()), of(lamp(-0.058), lit())],
    words: [of(new THREE.PlaneGeometry(0.25, 0.0625).translate(0, 0.448, 0.216), word), of(new THREE.PlaneGeometry(0.27, 0.0675).rotateY(Math.PI).translate(0, 0.25, -0.292), word)],
    // the rod: a dark stick, its far half alive
    rod: [of(new THREE.CylinderGeometry(0.024, 0.03, 0.55, 8).translate(0, 0.275, 0), new THREE.MeshLambertMaterial({ color: 0x10141c })), of(new THREE.CylinderGeometry(0.036, 0.036, 0.45, 8).translate(0, 0.775, 0), lit())] }; scene.add(g); for (const m of [...kit.parts, ...kit.lamps, ...kit.rod]) nearFade(m.material); /* (they thin out before the lens with the man who wears them, or his lamps hang in the air) */
  // the phone one of them films with: its back is what the filmed man sees, a lens, a lamp and a red light
  { const p = new THREE.Group(), add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; }; add(new THREE.BoxGeometry(0.085, 0.17, 0.012).scale(1.5, 1.5, 1.5), new THREE.MeshLambertMaterial({ color: 0x1a1f2a }), 0, 0, 0); add(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05070a }), 0.02, 0.055, 0.008);
    const lampM = add(new THREE.SphereGeometry(0.011, 8, 6), lit(), -0.012, 0.055, 0.008), rec = add(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.05, 0.05) }), 0.02, 0.03, 0.008); p.visible = false; scene.add(p); for (const m of p.children.slice(1)) m.position.multiplyScalar(1.5);
    /* its lamp glares in the face of the one it films: a soft white round it, drawn over the dark */
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,250,235,.75)'); gr.addColorStop(0.5, 'rgba(255,240,210,.18)'); gr.addColorStop(1, 'rgba(255,240,210,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glare.position.copy(lampM.position); glare.position.z += 0.02; p.add(glare); cam = { g: p, lamp: lampM, rec, glare }; }
  car = makeCar(); scene.add(car.g); const paint = col => new THREE.MeshLambertMaterial({ color: col });
  // the station's inside: his cell's gate, the beds, and the books of those who read
  const J = PLAY.jail, y0 = PLAY.floor, s = new THREE.Group(), steel = paint(0x1b2a33), cloth = paint(0xb9c4c9), put = (geo, mat, x, y, z, to = s) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const gateG = new THREE.Group(), bars = nearFade(steel.clone()), gw = J.gate[1] - J.gate[0]; for (let x = 0.15; x < gw; x += 0.42) put(new THREE.BoxGeometry(0.1, J.head, 0.1), bars, x, J.head / 2, 0, gateG); put(new THREE.BoxGeometry(gw, 0.14, 0.14), bars, gw / 2, 0.07, 0, gateG); put(new THREE.BoxGeometry(gw, 0.14, 0.14), bars, gw / 2, J.head - 0.07, 0, gateG); put(new THREE.BoxGeometry(gw, 0.14, 0.14), bars, gw / 2, 1.3, 0, gateG);
  gateG.position.set(J.gate[0], y0, J.z[1]); s.add(gateG);
  const clothAll = cloth, steelAll = steel; J.bunks.forEach(([x, z], n) => { const cloth = n ? clothAll : bedFade(clothAll.clone()), steel = n ? steelAll : bedFade(steelAll.clone()), pillow = n ? paint(0xe9eef5) : bedFade(paint(0xe9eef5)); for (const top of [0.7, 2.1]) { put(new THREE.BoxGeometry(2.3, 0.14, 1), cloth, x, y0 + top - 0.07, z); put(new THREE.BoxGeometry(2.4, 0.1, 1.1), steel, x, y0 + top - 0.19, z); } for (const dx of [-1.15, 1.15]) for (const dz of [-0.5, 0.5]) put(new THREE.BoxGeometry(0.1, 2.5, 0.1), steel, x + dx, y0 + 1.25, z + dz); put(new THREE.BoxGeometry(0.5, 0.12, 0.7), pillow, x - 0.8, y0 + 0.76, z); });
  const books = J.inmates.map(() => { const b = new THREE.Group(); put(new THREE.BoxGeometry(0.17, 0.02, 0.24), paint(0x8c2f24), -0.09, 0, 0, b).rotation.z = 0.22; put(new THREE.BoxGeometry(0.17, 0.02, 0.24), paint(0x8c2f24), 0.09, 0, 0, b).rotation.z = -0.22; put(new THREE.BoxGeometry(0.3, 0.012, 0.22), paint(0xf2ead8), 0, 0.02, 0, b); b.visible = false; s.add(b); return b; });
  // (a box has no underside drawn: the ceiling is its own sheet)
  put(new THREE.PlaneGeometry(J.hall.x[1] - PLAY.east.x + 1, J.lobby.z[1] - J.z[0] + 1).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8fb3ad, side: THREE.DoubleSide }), (J.hall.x[1] + PLAY.east.x) / 2, y0 + J.h - 0.02, (J.lobby.z[1] + J.z[0]) / 2);
  s.add(makeStation()); s.visible = false; scene.add(s); cell = { g: s, gate: gateG, books };
}
function boxes() {
  bar = document.createElement('div'); bar.id = 'chaseBar'; bar.hidden = true; bar.innerHTML = '<b></b><i><u></u></i>'; ring = document.createElement('div'); ring.id = 'chaseRing'; ring.hidden = true; ring.innerHTML = '<i></i><b></b>'; zap = document.createElement('div'); zap.id = 'chaseZap'; end = document.createElement('div'); end.id = 'chaseEnd'; end.hidden = true; end.innerHTML = '<b></b><span></span>'; hit = document.createElement('div'); hit.id = 'chaseHit'; hit.innerHTML = '<i></i>'; dark = document.createElement('div'); dark.id = 'chaseDark'; document.body.append(bar, ring, zap, hit, dark, end);
}
const flash = () => { if (zap) { zap.classList.remove('on'); void zap.offsetWidth; zap.classList.add('on'); }
}
// a blow lands on him in the cell (a rod, a boot once he is down, the last one): a dark flash from the edges and the picture thrown aside. Each one leaves him seeing worse; the last puts the light out
const rnd = (a, b) => a + Math.random() * (b - a);
let felt = null; // the last blow, for his body to feel (render.js, s.fxBlow)
function struck(e) {
  felt = e; if (!hit) boxes(); const boot = e.how === 'boot', last = e.how === 'last', big = last ? 2.2 : e.legs ? 1.7 : boot ? 1.3 : 1, c = document.getElementById('c'); hurt = Math.min(1, hurt + 0.07 * big);
  Audio.slam(Math.min(1, (boot ? 1 : 0.75) * big), rnd(-0.7, 0.7)); if (!boot && (e.n % 2 || e.legs || last)) Audio.pop(0.9, rnd(-0.5, 0.5)); if (e.legs || last) Audio.slam(1, 0); Audio.hurt(Math.min(1, 0.8 * big), rnd(-0.4, 0.4), !!e.legs || last); /* (the blow on his body, dull; lower again at the one that takes his legs and at the last) */
  hit.classList.remove('on'); void hit.offsetWidth; hit.classList.add('on');
  if (last) { hurt = 1; dark.classList.remove('on'); void dark.offsetWidth; dark.classList.add('on'); } /* (the light goes out, and comes back slowly on an empty cell) */
  if (SET.motion && c) { c.style.setProperty('--jx', rnd(-34, 34) * big + 'px'); c.style.setProperty('--jy', (boot ? rnd(-46, -22) : rnd(10, 30)) * big + 'px'); c.style.setProperty('--jr', rnd(-4, 4) * big + 'deg'); c.classList.remove('jolt'); void c.offsetWidth; c.classList.add('jolt'); }
}
/* What a policeman says: written at the foot of the picture, and said aloud by the browser's own voice where it has an English one, low and close; as loud as Settings has the police, and not at all with the sound off */
let broken = false, line = null, lineT = 0, saidT = -9e9, shoutT = 0; // where the man a policeman is beating lies, or null when he is still on his feet (render.js arcPose: the rod comes down on him)
const DOWN = V(), lying = (world, s) => { if (!s.cop || !s.cop.beat) return null; let at = null, least = 6; for (const p of world.pilots) { const m = p.soldier; if (m && m.prone && m.pos.distanceToSquared(s.pos) < least) { least = m.pos.distanceToSquared(s.pos); at = m; } } return at ? DOWN.set(at.pos.x, PLAY.floor + 0.3, at.pos.z).clone() : null; };
const SAID = {}, DESK = { said: false };
try { window.speechSynthesis?.getVoices(); } catch { /* (asked for once now: a browser has none ready the first time, and his first line was silent) */ }
function speak(k) {
  const L = WORDS.chase.says[k], n = SAID[k] = (SAID[k] ?? -1) + 1, t = L[n % L.length]; if (!line) { line = document.createElement('div'); line.id = 'copSay'; document.body.append(line); } line.textContent = t; line.hidden = false; line.classList.toggle('near', k === 'look' || k === 'threat' || k === 'again'); line.classList.toggle('mate', k === 'mate' || k === 'hurt'); line.classList.toggle('me', k === 'sorry'); line.classList.remove('in'); void line.offsetWidth; line.classList.add('in'); saidT = performance.now(); lineT = saidT + 2300;
  const v = Math.min(1, SET.police / 25) * SET.sfx / 100, /* (the sirens are set low by default; he is a hand's width away) */ S = window.speechSynthesis; if (!S || !(v > 0) || Audio.muted || k === 'sorry') /* (his own words are his own to say) */ return; try { const u = new SpeechSynthesisUtterance(t), V = S.getVoices().filter(o => /^en/i.test(o.lang) && o.localService !== false); /* (a voice of this machine: nothing he hears is sent anywhere) */ if (!V.length) return; u.voice = V.find(o => /male|david|daniel|guy|george|fred|alex/i.test(o.name) && !/female/i.test(o.name)) || V[0]; u.lang = u.voice.lang; const low = k === 'look' || k === 'threat' || k === 'again'; u.pitch = low ? 0.35 : 0.6; u.rate = low ? 0.85 : 1.2; u.volume = Math.min(1, v); S.cancel(); S.speak(u); } catch { /* (no voice: it is written) */ }
}
// while they are after him and near, one of them shouts at him, now and then
function shout(L, me, now, live) {
  if (!live || !me || now < shoutT) return; let d = 28; for (const s of L) if (!s.gone && !s.full && !s.dormant) d = Math.min(d, s.pos.distanceTo(me.pos)); if (d >= 28) return; shoutT = now + rnd(4500, 7500); if (now - saidT > 2500) speak('stop');
}
// where he is made to look: the eyes of the one before his face, while they have him on the floor. Null: he looks where he likes
// with two players the police have one of them at a time (C.who): what is seen, heard and said of an arrest is that player's, and the other one's page goes on as it was. seatNow: whose page this is
let seatNow = 0; const PRISON = new Set(['sorry', 'agreed', 'taken', 'released', 'landed', 'out', 'say', 'tackle', 'cuffs', 'broke', 'stage', 'thrown', 'blow', 'left', 'jail', 'warn', 'zap']);
export const isHeld = (world, seat = seatNow) => { const C = world && world.chase; return !!C && (!C.men || C.who === seat); };
const held1 = world => { const p = world.pilots[world.chase && world.chase.who || 0]; return p ? p.soldier : null; };
export const stareAt = world => { const C = world && world.chase; if (!C || !isHeld(world) || C.phase !== 'caught' || C.stage !== 'slam' && C.stage !== 'pin') return null; const L = C.holders, s = L[L.length > 2 ? 2 : L.length - 1]; return s && s.headAt ? s.headAt : null; };
// mine: in a chase of two, whose page this is (his soldier's id); null with one player
export function chaseEvent(e, mine = null) {
  if (mine != null) {
    if (PRISON.has(e.what) && was && !isHeld(was)) return;
    if (e.what === 'shock' && e.id !== mine) return; if (e.what === 'free') { Audio.chime(3); say('pair'); return; }
    if (e.what === 'lost') { Audio.slam(0.9, 0); say('lost'); return; } if (e.what === 'cuffed') { Audio.slam(0.8, 0); if (e.id === mine) flash(); say(e.id === mine ? 'cuffed' : 'mate'); if (e.id === mine) speak('cuffs'); return; } if (e.what === 'loose') { Audio.chime(2); if (e.id === mine) say('loose'); else end.hidden = true; shown = e.id === mine ? shown : ''; return; }
  }
  if (e.what === 'sorry') { SAID.sorry = e.n - 2; mouth = null; speak('sorry'); return; } if (e.what === 'agreed') { mouth = was && was.chase ? was.chase.guard : null; speak('agreed'); return; } if (e.what === 'taken') { Audio.slam(0.5, 0); Audio.thud(0.6, 0); return; }
  if (e.what === 'released') { unkeep(); broken = false; hurt = 0; Audio.slam(0.8, 0); Audio.whoosh(0.9); return; } if (e.what === 'landed') { Audio.thud(1, 0); Audio.hurt(0.8, 0, true); return; } if (e.what === 'out') { say('out'); return; } // (thrown out: nobody keeps him any more)
  if (e.what === 'saw') { mouth = was && was.chase ? was.chase.cops.find(s => s.id === e.id) || null : null; Audio.whistle(1); speak('saw'); return; }
  if (e.what === 'again') { shown = ''; if (end) end.hidden = true; return; }
  if (e.what === 'say') { if (e.k === 'up' && performance.now() - saidT < 1500) return; /* (he has just been told he is under arrest) */ speak(e.k === 'threat' && e.n ? 'again' : e.k); return; } if (e.what === 'tackle') { Audio.slam(1, 0); Audio.hurt(1, 0, true); Audio.thud(1, 0); flash(); struck({ how: 'boot', legs: true, n: 1 }); speak('down'); return; }
  if (e.what === 'cuffs') { Audio.magIn ? Audio.clink(0.9, 0) : 0; Audio.slam(0.4, 0); speak('cuffs'); return; } if (e.what === 'broke') { Audio.whistle(0.9); Audio.whoosh(0.8); say('broke'); speak('broke'); return; }
  if (e.what === 'stage' && e.stage === 'walk') speak('walk'); else if (e.what === 'stage' && e.stage === 'fly') { RIDE.talk = 2.4; speak('ride'); } else if (e.what === 'thrown') speak('cell');
  if (e.what === 'blow') struck(e); else if (e.what === 'left') { Audio.whistle(0.3); setTimeout(() => { if (was && was.chase && was.chase.angry === 'out') { mouth = was.chase.guard; speak('left'); } }, 900); } else if (e.what === 'cop') Audio.whistle(0.5); else if (e.what === 'shock') { Audio.zap(1, 0, 0.7); if (e.disarmed) Audio.slam(0.5, 0); flash(); } else if (e.what === 'zap') { Audio.zap(0.8, 0, 0.9); flash(); } else if (e.what === 'gate') Audio.cellDoor(0.8); else if (e.what === 'thrown') Audio.slam(0.8, 0); else if (e.what === 'warn') Audio.whistle(0.4); else if (e.what === 'angry') { Audio.whistle(0.9); if (e.gang) Audio.siren(0.5, 0); BEAT.t = 1.6; BEAT.n = 0; mouth = was && was.chase ? was.chase.guard : null; speak('rope'); } else if (e.what === 'hands') { Audio.slam(1, 0); Audio.hurt(1, 0, true); flash(); keep('2'); broken = true; /* (what it means is said when they have gone: chaseFrame) */ } else if (e.what === 'stage' && e.stage === 'fly') Audio.whoosh(0.9); else if (e.what === 'car') Audio.whoosh(0.8); else if (e.what === 'board') Audio.slam(0.6, 0); else if (e.what === 'caught') Audio.slam(0.9, 0); else if (e.what === 'jail') { if (!e.put) Audio.cellDoor(1); keep('1'); say(e.put ? 'still' : 'jail'); } else if (e.what === 'free') { Audio.chime(3); say('free'); }
}
// how long each stays, in seconds, as style.css fades it (#chaseEnd). Gone by the clock and not only by the fade, which begins again whenever the words are hidden and shown: they stood there for good
const STAYS = { free: 3, caught: 2, broke: 2, hands: 3, lost: 7, pair: 7 }; let shownT = 0;
function say(k) { if (!end) boxes(); shown = k; shownT = performance.now(); const [a, b] = WORDS.chase.end[k]; end.firstChild.textContent = a; end.lastChild.textContent = b; end.dataset.k = k; end.hidden = false; end.classList.remove('in'); void end.offsetWidth; end.classList.add('in'); }
// where the other one is: his name over him, held at the edge of the picture when he is not in it
let mate = null;
function mateFrame(world, C, seat, live) {
  const o = world.pilots[1 - seat], s = o && o.soldier, on = !!s && live && C.phase === 'run'; if (!mate) { if (!on) return; mate = document.createElement('div'); mate.id = 'chaseMate'; document.body.append(mate); } mate.hidden = !on; if (!on) return;
  _p.copy(s.rpos || s.pos); _p.y += 1.35; const d = camera.getWorldPosition(_r).distanceTo(_p); _p.project(camera); let x = _p.x, y = _p.y; if (_p.z > 1) { x = -x; y = -0.8; } const k = Math.max(1, Math.abs(x) / 0.68, y / 0.72, -y / 0.2); x /= k; y /= k; /* (not under the name's own width at the sides, nor over the map below) */
  const held = C.men[1 - seat].cuffed, t = (held ? WORDS.chase.mateCuffed : WORDS.chase.mate) + ' ' + Math.round(d) + ' m'; if (mate.textContent !== t) mate.textContent = t; mate.classList.toggle('held', held); mate.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
// the one the police were set on (sim/police.js, W.wanted): a mark over his head, held at the edge of the picture when he is not in it. None over you
let tag = null;
function tagFrame(world, live, seat) {
  const Q = world && world.call, s = world && live ? (Q && Q.stage !== 'off' && !world.soldiers[Q.id].gone && !world.soldiers[Q.id].dormant ? world.soldiers[Q.id] : wantedNow(world)) : null, me = s && world.pilots[seat], on = !!s && !(me && me.soldier === s); if (!tag) { if (!on) return; tag = document.createElement('div'); tag.id = 'copTag'; document.body.append(tag); } tag.hidden = !on; if (!on) return;
  _p.copy(s.rpos || s.pos); _p.y += 1.35; const d = camera.getWorldPosition(_r).distanceTo(_p); _p.project(camera); let x = _p.x, y = _p.y; if (_p.z > 1) { x = -x; y = -0.8; } const k = Math.max(1, Math.abs(x) / 0.68, y / 0.72, -y / 0.2); x /= k; y /= k;
  const t = s.nabbed ? WORDS.chase.call.held[0] : WORDS.chase.wanted + ' ' + Math.round(d) + ' m'; if (tag.textContent !== t) tag.textContent = t; tag.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
}
// how loud the one who is speaking is, 0 to 1, a moment at a time: his eyes flare with it. The one who speaks is the nearest to the listener's eye
let mouth = null;
const talks = (s, now) => s === mouth && now < saidT + 1500 ? 0.45 + 0.55 * Math.abs(Math.sin(now / 61) * Math.sin(now / 143)) : 0;
// while they beat him in the cell one of them has something to say every few blows; the third time it is the one who films
const BEAT = { t: 0, n: 0 };
function beatTalk(C, dt, live) { const low = C.angry === 'beat' && !!C.guard && C.guard.cop.kneel; if (low && !BEAT.low && live) { BEAT.low = true; BEAT.t = 2.6; BEAT.n++; mouth = C.guard; speak('beat'); return; } BEAT.low = low; /* (down before his face, it is the guard who speaks) */ if (C.angry !== 'beat' || !live || (BEAT.t -= dt) > 0) return; const L = [C.guard, ...C.gang.filter(s => s !== C.filmer)], film = BEAT.n % 4 === 2 && C.filmer; mouth = film || L[BEAT.n % L.length]; BEAT.n++; BEAT.t = rnd(2.3, 2.9); speak(film ? 'film' : 'beat'); }
// what is said in the cell: the guard drags his rod along the bars as he passes and has a word for him, and the one who shares the cell talks, a line now and then, each once. Silent while they beat him
const CELL = { of: null, t: 0, n: 0, hurt: 0, pass: 0, near: false };
function cellTalk(world, C, dt, live) {
  if (C.phase !== 'jail' || !isHeld(world)) { CELL.of = null; return; } if (CELL.of !== world) Object.assign(CELL, { of: world, t: 7, n: 0, hurt: 0, pass: 9, near: true });
  const me = held1(world), g = C.guard, W = WORDS.chase.says; if (!live || !me || C.angry || C.out) { if (C.angry) CELL.t = 6; return; } CELL.t -= dt; CELL.pass -= dt; const quiet = performance.now() > saidT + 2800;
  const by = !!g && !g.full && !g.dormant && Math.abs(g.pos.x - me.pos.x) < 1.5 && Math.abs(g.pos.z - me.pos.z) < 8; if (by && !CELL.near && CELL.pass <= 0 && quiet) { CELL.pass = 20; mouth = g; speak('pass'); for (let i = 0; i < 5; i++) setTimeout(() => { if (was === world) Audio.cellDoor(0.16); }, i * 170); } CELL.near = by;
  const k = C.hands ? 'mate' : 'hurt', n = C.hands ? CELL.n : CELL.hurt; if (CELL.t <= 0 && quiet && n < W[k].length && C.inmates[0] && !C.inmates[0].full) { CELL.t = rnd(11, 16); if (C.hands) CELL.n++; else CELL.hurt++; mouth = C.inmates[0]; SAID[k] = n - 1; speak(k); }
}
// what he has to say to be let out: the next sentence, and the key that says it. On a phone the plate itself is the button
let plead = null; export const PLEAD = { press: () => { }, next: 0, on: false };
function pleadFrame(world, C, live) {
  PLEAD.next = C.sorry | 0; const quiet = performance.now(); if (C.phase !== 'jail') PLEAD.from = 0; else PLEAD.from ||= quiet + 3500;
  const on = PLEAD.on = live && !!world.rough && isHeld(world) && C.phase === 'jail' && !C.angry && !C.out && PLEAD.next < 3 && quiet > PLEAD.from; if (!plead) { if (!on) return; plead = document.createElement('button'); plead.id = 'plead'; plead.type = 'button'; plead.tabIndex = -1; plead.innerHTML = '<small></small><b></b><span></span>'; plead.addEventListener('pointerdown', e => { e.preventDefault(); PLEAD.press(); }); document.body.append(plead); }
  plead.hidden = !on; document.body.classList.toggle('pleads', on); if (!on) return; const t = WORDS.chase.says.sorry[PLEAD.next], k = WORDS.chase.sorry.key(); if (plead.t === t + k) return; plead.t = t + k; plead.children[0].textContent = WORDS.chase.sorry.ask; plead.children[1].textContent = t; plead.children[2].innerHTML = k;
}
// the policemen of any battle: the lamps on their helmets, the rod where the sword would be, and the siren of the nearest
// led along in his own eyes: the rod of the one behind him comes down through his head, a white plank across the picture. Not drawn while it is that near; the blow is felt as ever. (On the floor they come at his face from the front, and are seen)
const LEDBY = ['march', 'load', 'out', 'walk', 'open'], EYES = 0.5, _e = V(), _f = V();
const inEyes = K => { const C = was && was.chase; if (!C || C.phase !== 'caught' || !LEDBY.includes(C.stage) || NEAR.value.w > 0) return false; camera.getWorldPosition(_e); _f.subVectors(K.tip, K.from); const u = Math.max(0, Math.min(1, ((_e.x - K.from.x) * _f.x + (_e.y - K.from.y) * _f.y + (_e.z - K.from.z) * _f.z) / (_f.lengthSq() || 1))); return _e.distanceToSquared(_f.multiplyScalar(u).add(K.from)) < EYES * EYES; };
function drawCops(L, dt, now, wails) {
  if (performance.now() > saidT + 1500) mouth = null; let near = null, nd = Infinity; const beat = Math.floor(now / 170) % 2;
  for (let i = 0; i < MOST; i++) { const s = L[i], on = s && !s.dormant && !s.gone && s.headAt; if (s) RODS.add(s.id); const K = on && !s.full ? knifeDrawn(s.id) : null;
    if (K && K.on && !inEyes(K)) { const l = _d.subVectors(K.tip, K.from).length(); _m.compose(K.from, _q.setFromUnitVectors(UP, _d.divideScalar(l || 1)), _r.set(1, l, 1)); kit.rod[0].setMatrixAt(i, _m); kit.rod[1].setMatrixAt(i, _m); const f = 0.75 + 0.25 * Math.sin(now / 37 + i * 2); kit.rod[1].setColorAt(i, _c.setRGB(0.9 * f, 2.2 * f, 3.4 * f)); } else for (const m of kit.rod) m.setMatrixAt(i, HIDE);
    if (!on) { for (const m of [...kit.parts, ...kit.lamps, ...kit.words]) m.setMatrixAt(i, HIDE); continue; }
    _m.compose(s.headAt, s.headQ, _s); for (const m of kit.parts) m.setMatrixAt(i, _m); s.flare = talks(s, now); s.rodDown = lying(was, s); /* (his eyes, figuredraw.js) */ kit.lamps.forEach((m, k) => { const lit = !s.full && (beat + i + k) % 2; m.setMatrixAt(i, _m); m.setColorAt(i, k ? _c.setRGB(lit ? 0.2 : 0.02, lit ? 0.5 : 0.05, lit ? 4 : 0.35) : _c.setRGB(lit ? 1.5 : 0.35, 0.02, 0.02)); });
    if (s.chestAt) { _m.compose(s.chestAt, s.chestQ, _s); for (const m of kit.words) m.setMatrixAt(i, _m); } else for (const m of kit.words) m.setMatrixAt(i, HIDE);
    if (!s.full) { const d = s.pos.distanceToSquared(camera.getWorldPosition(_p)); if (d < nd) { nd = d; near = s; } } }
  for (let i = L.length; i < MOST; i++) for (const m of kit.rod) m.setMatrixAt(i, HIDE);
  for (const m of [...kit.parts, ...kit.lamps, ...kit.rod, ...kit.words]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  if (!mouth && performance.now() < saidT + 1500) mouth = near;
  if (wails && near && (wail -= dt) <= 0) { wail = 1.05; const d = Math.sqrt(nd); camera.getWorldPosition(_p); _r.set(1, 0, 0).applyQuaternion(camera.getWorldQuaternion(_q)); Audio.siren(Math.max(0.05, 0.55 * Math.max(0, 1 - d / 110) ** 1.5), Math.max(-0.9, Math.min(0.9, _r.dot(_p.subVectors(near.pos, _p).normalize())))); }
}
/* The call (sim/police.js, W.call), as a phone at the top of the picture: who it is about and how far it has got. It stays for as long as they are here, so it always says whom they are after; you, when it is you */
let card = null, cardT = 0; const CARD = { id: null, k: '' }, nameOf = s => s ? `${s.army.short} ${s.toon + 1}-${s.idx + 1}` : '';
export function policeEvent(e) {
  if (e.what === 'ring') { Audio.dial(); setTimeout(() => Audio.dial(), 1150); } else if (e.what === 'come') { Audio.dial(true); Audio.siren(0.4, 0); } else if (e.what === 'hunt') { Audio.whistle(0.6); } else if (e.what === 'held') { Audio.zap(0.8, 0, 0.7); Audio.slam(0.6, 0); } else if (e.what === 'blow') { camera.getWorldPosition(_p); const d = _p.distanceTo(_r.fromArray(e.at)); Audio.slam(Math.max(0.08, 1 - d / 60), 0); } else if (e.what === 'in') Audio.slam(0.5, 0); else if (e.what === 'jail') { Audio.cellDoor(0.9); Audio.whoosh(0.8); }
  if (e.what === 'jail') { CARD.id = e.id; cardT = performance.now() + 4500; }
}
function cardFrame(world, live, seat) {
  const Q = world && world.call, me = world && world.pilots[seat] && world.pilots[seat].soldier, done = performance.now() < cardT; let k = '', s = null;
  if (live && world && !world.chase) { if (Q && Q.stage !== 'off') { s = world.soldiers[Q.id]; k = { ring: 'ring', drive: 'come', hunt: 'hunt', held: 'held', put: 'held' }[Q.stage]; } else if (done && world.soldiers[CARD.id] && world.soldiers[CARD.id].jailed) { s = world.soldiers[CARD.id]; k = 'jail'; } else if (copsNow(world)) { s = wantedNow(world); k = s && s !== me ? 'hunt' : 'you'; } }
  if (!card) { if (!k) return; card = document.createElement('div'); card.id = 'copCall'; card.innerHTML = '<i></i><b></b><span></span>'; document.body.append(card); } card.hidden = !k; if (!k) { CARD.k = ''; return; }
  const key = k + (s ? s.id : ''); if (CARD.k === key) return; CARD.k = key; const [a, b] = WORDS.chase.call[k]; card.dataset.k = k; card.children[1].textContent = a; card.children[2].textContent = b(nameOf(s)); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
}
// a line from every policeman to the one they are after, red and blue by turns: which way they go is seen from anywhere
let ways = null;
function waysFrame(world, live, now, seat) {
  const Q = world && world.call, s = world && live && !world.chase ? (Q && Q.stage !== 'off' ? world.soldiers[Q.id] : wantedNow(world)) : null, on = !!s && !s.gone && !s.dormant && !(world.pilots[seat] && world.pilots[seat].soldier === s); if (!ways) { if (!on) return; ways = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }), MOST + 1); ways.frustumCulled = false; scene.add(ways); }
  ways.visible = on; if (!on) return; const to = s.rpos || s.pos, beat = Math.floor(now / 170); camera.getWorldPosition(_r); const eye = _r.clone(); let n = 0;
  // (as thick on the screen near and far: by how far its middle is)
  const line = (from, i) => { _d.subVectors(to, from); const l = _d.length(); if (l < 0.5) return; const r = Math.min(0.09, 0.0022 * _p.copy(from).add(to).multiplyScalar(0.5).distanceTo(eye) + 0.008); _m.compose(from, _q.setFromUnitVectors(UP, _d.divideScalar(l)), _r.set(r, l, r)); ways.setMatrixAt(n, _m); ways.setColorAt(n++, (beat + i) % 2 ? _c.setRGB(2.4, 0.15, 0.12) : _c.setRGB(0.15, 0.35, 3)); };
  (world.police || []).forEach((o, i) => { if (n < MOST && !o.gone && !o.dormant && !o.full && !o.nabbed) line(o.rpos || o.pos, i); }); if (Q && Q.car && Q.stage === 'drive') line(Q.car.pos, 0); ways.count = n; ways.instanceMatrix.needsUpdate = true; if (ways.instanceColor) ways.instanceColor.needsUpdate = true;
}
// their car, in any room: its nose the way it goes, its lamps by turns
function callCar(Q, dt, now) {
  const A = Q && Q.car, on = !!A && Q.stage !== 'ring'; car.g.visible = on; if (!on) return; const beat = Math.floor(now / 170) % 2; car.beam.visible = car.man.visible = false; car.glass.visible = true; car.g.position.copy(A.pos); car.g.position.y += Math.sin(now / 400) * 0.12;
  const sp = Math.hypot(A.vel.x, A.vel.z); if (sp > 2) { const w = Math.atan2(A.vel.x, A.vel.z); let dy = w - yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI; yaw += dy * Math.min(1, dt * 6); } if (Q.down && Q.stage !== 'off' && A.pos.distanceTo(A.to) < 12) { const w = Math.atan2(-A.dir.z, A.dir.x); let dy = w - yaw; dy -= Math.round(dy / Math.PI) * Math.PI; yaw += dy * Math.min(1, dt * 7); } /* (its side to the one they came for, whichever is nearer) */ car.g.rotation.set(0, yaw, 0); lamps(beat, now);
}
function lamps(beat, now) { car.tell[0].material.color.setRGB(beat ? 3 : 0.3, 0.04, 0.04); car.tell[1].material.color.setRGB(0.04, beat ? 0.08 : 0.4, beat ? 0.4 : 3); car.red.material.color.setRGB(beat ? 4 : 0.5, 0.05, 0.05); car.blue.material.color.setRGB(0.05, beat ? 0.1 : 0.5, beat ? 0.6 : 4); const f = 2 + 0.5 * Math.sin(now / 60); for (const p of car.pads) p.material.color.setRGB(0.4 * f, 0.9 * f, f); }
// police put into a battle that is no chase (sim/police.js): they and nothing else of the chase
function policeFrame(world, dt, now, live) {
  if (!kit) make(); if (!bar) boxes(); if (was !== world) { was = world; shown = ''; wail = 0; RODS.clear(); } kit.g.visible = true; cell.g.visible = cam.g.visible = false; callCar(world.call, dt, now); bar.hidden = ring.hidden = end.hidden = true; if (mate) mate.hidden = true; FILMS.id = -1;
  const L = world.police || []; if (free.world !== world || free.n !== L.length) { free.world = world; free.n = L.length; RODS.clear(); } drawCops(L.filter(s => !s.gone).slice(0, MOST), dt, now, live); { const p = world.pilots[free.seat], me = p && p.soldier; if (me && wantedNow(world) === me) shout(L, me, now, live); }
}
const free = { world: null, n: 0, seat: 0 };
export function chaseFrame(world, dt, now, live, seat = 0) { seatNow = seat;
  free.seat = seat; tagFrame(world, live, seat); cardFrame(world, live, seat); waysFrame(world, live, now, seat); const C = world && world.chase; if (!C && world && (world.call || world.police && world.police.length)) { policeFrame(world, dt, now, live); return; } if (!C) { if (plead) plead.hidden = true; PLEAD.on = false; document.body.classList.remove('pleads'); if (was) { was = null; if (kit) kit.g.visible = car.g.visible = cell.g.visible = cam.g.visible = false; hurt = 0; document.body.classList.remove('chase-beat'); bar.hidden = ring.hidden = end.hidden = true; shown = ''; RODS.clear(); if (mate) mate.hidden = true; if (line) line.hidden = true; document.body.classList.remove('chase-cuffs', 'chase-gray', 'chase-held', 'chase-taken', 'chase-jail'); FILMS.id = -1; if (dark) dark.classList.remove('on'); } return; }
  if (felt) { const me = held1(world); if (me) me.fxBlow = { t: world.time, t0: me.fxBlow ? me.fxBlow.t0 : world.time, side: felt.n % 2 ? 1 : -1, k: felt.how === 'last' ? 1.4 : 1 }; felt = null; }
  if (!kit) make(); if (!bar) boxes(); if (was !== world) { was = world; broken = false; shown = ''; end.hidden = true; wail = 0; RODS.clear(); } kit.g.visible = true;
  drawCops(C.cops, dt, now, live && C.phase === 'run'); if (C.phase === 'run') shout(C.cops, world.pilots[seat] && world.pilots[seat].soldier, now, live); const beat = Math.floor(now / 170) % 2;
  // the one who films: no rod in his hand but a phone held up before his face, its back to the beaten man, a red light that blinks and a lamp that glares
  const F = C.filmer && C.filmer.cop.film && !C.filmer.dormant && C.filmer.headAt ? C.filmer : null; cam.g.visible = !!F; FILMS.id = F ? F.id : -1; /* (render.js lifts his hand before his face for it) */
  if (cam.g.visible) { const i = C.cops.indexOf(F); if (i >= 0 && i < MOST) { for (const m of kit.rod) { m.setMatrixAt(i, HIDE); m.instanceMatrix.needsUpdate = true; } } const me = held1(world), H = F.anim && F.anim.hand, h = H ? (H[0].y > H[1].y ? H[0] : H[1]) : null; if (me) _p.copy(me.pos); else camera.getWorldPosition(_p); _d.subVectors(_p, F.headAt).setY(0).normalize(); if (h && h.distanceToSquared(F.headAt) < 0.6) { cam.g.position.copy(h).addScaledVector(_d, 0.03); cam.g.position.y += 0.085; } else { cam.g.position.copy(F.headAt).addScaledVector(_d, 0.36); cam.g.position.y -= 0.03; } cam.g.lookAt(_p.x, cam.g.position.y - 0.25 * (cam.g.position.y - _p.y), _p.z); /* (in the hand he holds up before his visor, its back to the one he films) */ cam.rec.visible = Math.floor(now / 420) % 2 === 0; const f = 2.6 + 0.5 * Math.sin(now / 45); cam.lamp.material.color.setRGB(f, f, f * 0.95); const k = 0.55 + 0.06 * Math.sin(now / 45); cam.glare.scale.set(k, k, 1); }
  // the one who films: his phone's shutter, now and then, for as long as they beat him
  if (C.angry === 'beat' && C.filmer && live) { snap -= dt; if (snap <= 0) { Audio.click(); snap = rnd(0.8, 2.1); } } else snap = 0.6;
  // beaten, he sees worse with every blow, and it clears slowly once they are gone
  { const me = held1(world); if (me) me.fxAlone = C.phase === 'jail' && !C.hands && !C.angry; }
  if (broken && !C.angry && live) { broken = false; say('hands'); }
  if (!C.angry && hurt > 0) hurt = Math.max(0, hurt - dt * 0.05); if (C.phase === 'free' || C.phase === 'run' && !C.cuffed) hurt = 0; if (line && !line.hidden && (performance.now() > lineT || !live)) line.hidden = true; document.body.classList.toggle('chase-beat', hurt > 0.002); if (hit) { hit.style.setProperty('--hurt', hurt.toFixed(3)); } document.documentElement.style.setProperty('--hurt', hurt.toFixed(3));
  // the car: its nose the way it goes, its lamps by turns, its light on him while it looks for him
  const A = C.car, cv = !!A && A.mode !== 'gone'; car.g.visible = cv;
  if (cv) { const riding = !!RIDE.on; car.man.visible = riding && !RIDE.eyes; car.glass.visible = !(riding && RIDE.eyes); if (riding) car.g.position.copy(RIDE.at); else car.g.position.copy(A.pos); if (!riding && A.mode !== 'wait' && A.mode !== 'lift') car.g.position.y += Math.sin(now / 400) * 0.12; if (!riding) nose(A, dt); { const k = riding && RIDE.eyes ? 0.22 : 1; car.g.rotation.set(RIDE.tip * k, yaw, RIDE.roll * k); } /* (round his own head it leans a little and no more) */
    lamps(beat, now); if (riding) rideTalk(C, dt, live); else RIDE.next = 4.8; RIDE.talk = Math.max(0, RIDE.talk - dt); { const k = Math.min(1, dt * 7), H = car.other.head, on = riding && RIDE.talk > 0; H.rotation.y += ((on ? 2.35 : 0) - H.rotation.y) * k; H.rotation.x = on ? Math.sin(now / 90) * 0.07 : 0; car.drives.head.rotation.y = Math.sin(now / 1900) * 0.25; }
    const me = world.pilots[C.men ? Math.max(0, C.men.findIndex(m => !m.cuffed)) : 0]?.soldier, B = car.beam; B.visible = A.mode === 'follow' && !!me; if (B.visible) { _d.subVectors(me.pos, A.pos); _d.y -= 1; const l = _d.length(); B.quaternion.setFromUnitVectors(_r.set(0, -1, 0), _d.divideScalar(l)).premultiply(_q.copy(car.g.quaternion).invert()); B.scale.set(1, l, 1); } }
  // the station: the gate slides, a book for each who reads
  cell.g.visible = true; { const me = held1(world); if (me) { bedFrame(me, dt); stationFrame(dt, me.pos); if (C.stage !== 'walk') DESK.said = false; else if (live && !DESK.said && C.in) { DESK.said = true; setTimeout(() => { if (was === world && C.stage === 'walk') speak('desk'); }, 700); } } } slid += ((C.gate ? 1 : 0) - slid) * Math.min(1, dt * 5); cell.gate.position.x = PLAY.jail.gate[0] + slid * (PLAY.jail.gate[1] - PLAY.jail.gate[0] - 0.1);
  C.inmates.forEach((s, i) => { const b = cell.books[i], m = s.inmate; if (!b) return; b.visible = m.pose === 'read' && !s.full && !m.watch; /* (he has put it down to look) */ if (!b.visible) return; const l = Math.hypot(m.face[0], m.face[2]) || 1, fx = m.face[0] / l, fz = m.face[2] / l; b.position.set(s.pos.x + fx * 0.46, s.pos.y - 0.12, s.pos.z + fz * 0.46); b.rotation.set(-0.5, Math.atan2(fx, fz), 0, 'YXZ'); });
  cellTalk(world, C, dt, live); beatTalk(C, dt, live); pleadFrame(world, C, live); const M = C.men ? C.men[seat] : null, O = C.men ? C.men[1 - seat] : null; if (M) mateFrame(world, C, seat, live);
  const run = C.phase === 'run' && live, held = (M ? M.grip : C.grip) > 0.02, hid = !held && C.hidden > 0.3; bar.hidden = !run || !hid; document.body.classList.toggle('chase-held', run && held); document.body.classList.toggle('chase-gray', C.stage === 'slam'); document.body.classList.toggle('chase-cuffs', !!C.cuffed); document.body.classList.toggle('chase-jail', live && C.phase === 'jail'); document.body.classList.toggle('chase-taken', live && (C.phase === 'caught' || !!C.angry || !!M && M.cuffed)); // (taken: no crosshair, no name plate, no hint and no weapons, style.css)
  // the circle that fills while they hold him: full, he is theirs. Once he is, it is there only while he pulls
  const took = C.phase === 'caught' && C.stage !== 'thrown'; ring.hidden = !live || !(run && held || took && (C.stage === 'march' || C.strain > 0.02)); ring.classList.toggle('low', took); ring.classList.toggle('good', took && C.stage === 'march'); if (!ring.hidden) { ring.style.setProperty('--p', took ? C.strain : C.grip); ring.lastChild.textContent = took && C.stage === 'march' ? WORDS.chase.pull : WORDS.chase.held; }
  // (in cuffs, or at the other one's: the circle is how near he is to being out of them)
  if (M && run && (M.cuffed || O.cuffed && O.cut > 0 && !held)) { const u = M.cuffed ? M.cut : O.cut; ring.hidden = false; ring.classList.toggle('low', false); ring.style.setProperty('--p', Math.min(1, u)); ring.lastChild.textContent = u > 0 ? WORDS.chase.cutting : WORDS.chase.cuffed; } if (M) ring.classList.toggle('good', run && !held && ring.hidden === false); // (pulled at, it gives a little; never enough)
  if (!bar.hidden) { bar.dataset.k = 'hid'; bar.firstChild.textContent = WORDS.chase.hidden; bar.querySelector('u').style.width = Math.round(100 * Math.min(1, C.hidden / CHASE.lose)) + '%'; }
  if (shown && performance.now() - shownT > (STAYS[shown] || 5) * 1000) { shown = ''; end.hidden = true; }
  if (!live) end.hidden = true; else if (shown) end.hidden = false;
}

// how fast time runs: slow in the moment he is caught, and still slowed while they drag him
/* The ride, as the camera needs it before the car is drawn (main.js, updateCamera): where the car is between two ticks of the rules (by the body in it, which the page already draws so), and how far its nose has turned since the last frame: his view turns
   with the car he sits in. eyes: he looks out of his own. The bank and the dip are the car's alone: they never tip the view */
export const RIDE = { on: false, eyes: true, at: V(), turn: 0, roll: 0, tip: 0, talk: 0, t: 0, in: 0, bang: 0 };
function nose(A, dt) { const sp = Math.hypot(A.vel.x, A.vel.z); let dy = 0; if (sp > 2) { dy = Math.atan2(A.vel.x, A.vel.z) - yaw; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI; dy *= Math.min(1, dt * 2.2); yaw += dy; } const k = Math.min(1, dt * 3), w = dt > 0 ? dy / dt : 0; RIDE.roll += (Math.max(-0.22, Math.min(0.22, -w * 0.3)) - RIDE.roll) * k; RIDE.tip += (Math.min(0.09, sp * 0.0022) - RIDE.tip) * k; return dy; }
export function rideFrame(world, dt, third) {
  const C = world && world.chase, A = C && C.car, me = world && held1(world); RIDE.on = !!(A && me && C.phase === 'caught' && (C.stage === 'load' || C.stage === 'fly')); if (me && !!me.riding !== RIDE.on) { me.riding = RIDE.on; me.aside = RIDE.on; } RIDE.on &&= isHeld(world); if (!RIDE.on) { RIDE.t = RIDE.in = 0; return RIDE; } RIDE.in += dt;
  RIDE.eyes = !third; RIDE.at.copy(me.rpos || me.pos); RIDE.at.y -= 0.7; RIDE.at.addScaledVector(C.tug, -0.8); /* (his pulling rocks it a little) */ RIDE.turn = nose(A, dt); if (C.stage === 'fly') RIDE.t += dt; return RIDE;
}
// the way its nose points, over the ground
export const noseAt = out => out.set(Math.sin(yaw), 0, Math.cos(yaw));
// where his eye is in it
export const seatAt = out => out.set(...SEAT).applyAxisAngle(UP, yaw).add(RIDE.at);
// what is said on the way, one of them turning round to say it; and what he gets for shaking the cage
function rideTalk(C, dt, live) {
  if (!live) return; RIDE.bang -= dt; if (C.strain > 0.97 && RIDE.bang <= 0) { RIDE.bang = 3.2; RIDE.talk = 2.2; RIDE.next = 4.5; Audio.slam(0.8, 0); speak('sit'); } if (C.stage === 'fly' && (RIDE.next = (RIDE.next ?? 4.8) - dt) <= 0) { RIDE.next = rnd(4.4, 5.6); RIDE.talk = 2.4; speak('ride'); }
}
export const chaseRate = world => { const C = world && world.chase; if (!C || C.phase !== 'caught') return 1; return C.stage === 'slam' ? 0.45 : 1; };
