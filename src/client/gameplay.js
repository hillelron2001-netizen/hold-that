// The games that wait on the roofs (src/sim/games.js) as they are seen and heard: the ring painted on the roof, the words when one begins, scores and ends, and the marker that says where it is. It reads the world and changes nothing in it.
import * as THREE from 'three';
import { R, GAMES } from '../sim/index.js';
import { scene } from './render.js';
import { Audio } from './audio.js';
import { WORDS } from './words.js';

let ring = null, el = null, since = 0, long = 0, beat = 0;
function make(S) {
  ring = new THREE.Group(); const flat = (geo, color, opacity) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ring.add(m); return m; };
  flat(new THREE.CircleGeometry(S.ring, 64), 0xd8482a, 0.55); flat(new THREE.RingGeometry(S.ring - 0.35, S.ring, 64), 0xfff4dc, 0.95).position.y = 0.01; for (const [x, z] of S.marks) flat(new THREE.PlaneGeometry(1.8, 0.22), 0xfff4dc, 0.95).position.set(x * 0.4, 0.01, z * 0.4);
  scene.add(ring);
}
function say(big, small, secs) {
  if (!el) { el = document.createElement('div'); el.id = 'gameSay'; el.innerHTML = '<b></b><span></span>'; document.body.append(el); }
  el.firstChild.textContent = big; el.lastChild.textContent = small; el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); since = 0; long = secs;
}
export function gameEvent(e, side = 0) {
  const T = WORDS.games, a = e.score[side], b = e.score[1 - side], score = `${a} – ${b}`;
  if (e.what === 'begin') { beat = GAMES.count; Audio.tick(); say(T.name[e.spot], T.to(e.to), GAMES.count); }
  else if (e.what === 'go') { Audio.horn(); say(T.go, '', 0.7); } else if (e.what === 'point') { Audio.chime(2); say(score, '', 1.3); }
  else if (e.what === 'won') { Audio.fanfare(true); say(T.won, score, 3); } else if (e.what === 'lost') { Audio.fanfare(false); say(T.lost, score, 3); } else say(T.left, '', 2);
}
// every frame: live is false in a menu or a watched battle's end
export function gameFrame(world, dt, live) {
  const G = world && world.games, on = !!G && G.phase !== 'wait'; document.body.classList.toggle('roofgame', on);
  if (G && !ring) make(G.spot); if (ring) { ring.visible = !!G; if (G) ring.position.set(G.spot.at[0], G.spot.at[1] - R + 0.03, G.spot.at[2]); }
  if (beat > 0) { const was = Math.ceil(beat); beat -= dt; if (beat > 0 && Math.ceil(beat) !== was) Audio.tick(); }
  if (el && !el.hidden) { since += dt; if (!live || !G || since > long) el.hidden = true; }
}
// where the next game is, for the marker, while none is on: { pos, name } or null. Near it he can be seen, and it goes
const _at = new THREE.Vector3();
export function gameAt(world, s) { const G = world.games; if (!G || G.phase !== 'wait' || !s) return null; _at.set(G.spot.at[0], G.spot.at[1] + 2, G.spot.at[2]); return _at.distanceTo(s.pos) < 18 ? null : { pos: _at, name: WORDS.games.name[G.spot.id] }; }
