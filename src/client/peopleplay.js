// The people in the streets (src/sim/people.js) as they are seen and heard: one plain figure in many clothes, walking, lying, or coming at you with a fist up, and what they mumble. It reads the world and changes nothing in it.
// All of them are seven instanced boxes and balls, drawn as far as the rules have any; the legs of one farther than FAR do not move
import * as THREE from 'three';
import { MOOD, PEOPLE } from '../sim/index.js';
import { scene } from './render.js';
import { Audio } from './audio.js';

const FAR = 70, HEAR = 22, SKIN = [0xf2c9a0, 0xd9a273, 0xa86f45, 0x7a4a2c, 0xf7dcc0], CLOTH = [0xc8502d, 0x2f6fb0, 0xe0b030, 0x4f8f5a, 0x8a5fa8, 0xe8e2d2, 0x39424f, 0xc97f9b, 0x5aa7b8], LEGS = [0x2b3240, 0x54453a, 0x6d7480, 0x243a5c], HAIR = [0x1d1a18, 0x5b3a1e, 0xc79a4a, 0x8a8a8a, 0x702f1c];
// each part: its shape, where it hangs from (metres over the feet, and to the side), and whose colour it wears. Limbs turn about their top
const limb = (w, l, d) => new THREE.BoxGeometry(w, l, d).translate(0, -l / 2, 0), PARTS = [
  { geo: () => new THREE.BoxGeometry(0.42, 0.62, 0.25), at: [0, 1.13, 0], wear: 'cloth' }, { geo: () => new THREE.SphereGeometry(0.15, 10, 8), at: [0, 1.61, 0], wear: 'skin' }, { geo: () => new THREE.SphereGeometry(0.165, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), at: [0, 1.64, -0.02], wear: 'hair' },
  { geo: () => limb(0.17, 0.84, 0.19), at: [0.11, 0.84, 0], wear: 'legs', leg: 1 }, { geo: () => limb(0.17, 0.84, 0.19), at: [-0.11, 0.84, 0], wear: 'legs', leg: -1 }, { geo: () => limb(0.12, 0.64, 0.14), at: [0.28, 1.4, 0], wear: 'cloth', arm: 1 }, { geo: () => limb(0.12, 0.64, 0.14), at: [-0.28, 1.4, 0], wear: 'cloth', arm: -1 }];
let meshes = null; const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), kept = new Map();
const DRAWN = PEOPLE.most + PEOPLE.dead; // (the living and the dead)
function make() { meshes = PARTS.map(P => { const m = new THREE.InstancedMesh(P.geo(), new THREE.MeshLambertMaterial(), DRAWN); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set(0xffffff)); scene.add(m); return m; }); }
const of = (list, n) => list[n % list.length], wear = (p, what) => what === 'skin' ? of(SKIN, p.look) : what === 'hair' ? of(HAIR, p.look >> 3) : what === 'legs' ? of(LEGS, p.look >> 5) : of(CLOTH, p.look >> 7);
let said = 0;
export function peopleFrame(world, eye, now, dt) {
  const P = world && world.people; if (!P) { if (meshes) for (const m of meshes) m.count = 0; return; } if (!meshes) make(); let n = 0, near = null, nd = HEAR * HEAR; if (kept.size > PEOPLE.most * 3) kept.clear();
  for (const p of P.list) {
    if (n >= DRAWN) break; let k = kept.get(p.id); if (!k) kept.set(p.id, k = { x: p.x, z: p.z, yaw: p.yaw, lie: 0, step: p.id }); const s = Math.min(1, dt * 14), dx = p.x - k.x, dz = p.z - k.z; if (dx * dx + dz * dz > 25) { k.x = p.x; k.z = p.z; } else { k.x += dx * s; k.z += dz * s; k.step += Math.sqrt(dx * dx + dz * dz) * s * 2.6; }
    let t = p.yaw - k.yaw; t -= Math.round(t / (2 * Math.PI)) * 2 * Math.PI; k.yaw += t * Math.min(1, dt * 7); const flat = p.mood === MOOD.dead || p.mood === MOOD.dive || p.mood === MOOD.down && (p.v || p.t > 0.7); k.lie += ((flat ? 1 : 0) - k.lie) * Math.min(1, dt * (flat ? 11 : 4)); const d2 = (p.x - eye.x) ** 2 + (p.y + 1 - eye.y) ** 2 + (p.z - eye.z) ** 2, live = d2 < FAR * FAR, mad = p.mood === MOOD.angry;
    if (d2 < nd && p.mood < MOOD.down) { nd = d2; near = p; }
    const trip = p.mood === MOOD.stumble ? Math.sin(Math.min(1, p.t / PEOPLE.reel) * Math.PI) : 0; _e.set(-k.lie * Math.PI / 2 + trip * 0.45, k.yaw, trip * (p.id % 2 ? 0.22 : -0.22)); _b.compose(_p.set(k.x, p.y + k.lie * 0.16, k.z), _q.setFromEuler(_e), _one); const swing = live && !flat && p.mood !== MOOD.stand ? Math.sin(k.step) * (mad || p.mood === MOOD.run ? 0.9 : 0.5) : 0;
    for (let i = 0; i < PARTS.length; i++) { const Q = PARTS[i], a = Q.leg ? swing * Q.leg : Q.arm ? (mad && Q.arm > 0 ? -2.5 + Math.sin(now / 70) * 0.35 : -swing * Q.arm) : 0, out = Q.arm ? Q.arm * (0.08 + k.lie * 0.9) : Q.leg ? Q.leg * k.lie * 0.25 : 0; _m.compose(_p.set(...Q.at), _q.setFromEuler(_e.set(a, 0, out)), _one).premultiply(_b); meshes[i].setMatrixAt(n, _m); meshes[i].setColorAt(n, _c.set(wear(p, Q.wear))); }
    n++;
  }
  for (const m of meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  if (near && now > said) { said = now + 2600 + (near.look % 3000); Audio.mumble(0.5 * (1 - Math.sqrt(nd) / HEAR), near.look, 0); }
}
// what the rules say of one: a bump, a shout, a fist. eye: where it is heard from
export function personEvent(e, eye) {
  const d = Math.hypot(e.pos[0] - eye.x, e.pos[1] - eye.y, e.pos[2] - eye.z), near = Math.max(0, 1 - d / 70); if (near <= 0) return;
  if (e.what === 'down' || e.what === 'dead') { Audio.thud(near); if (e.what === 'down') Audio.mumble(0.8 * near, e.id * 37, 2); } else if (e.what === 'stumble') { Audio.thud(0.35 * near); Audio.mumble(0.8 * near, e.id * 37, 1); } else if (e.what === 'angry') Audio.mumble(near, e.id * 37, 1); else if (e.what === 'dive' || e.what === 'run' && e.id % 3 === 0) Audio.mumble(0.8 * near, e.id * 37 + 1, 1); else if (e.what === 'blow') Audio.thud(0.9 * near); else if (e.what === 'bang') Audio.bump(0.4 * near);
}
