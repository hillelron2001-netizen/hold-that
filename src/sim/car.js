/* The police's flying car, driven by a player: in a world made with `car: true` one stands empty where its map has room for it (PARK). Walk up to it and Use is in; Use again is out, wherever it is, with the speed it has.
   It flies: the games are on the roofs, and a car that kept to the road would never reach them. It goes where he looks, up and down too: ahead and back with the forward key, sideways with the others, up with the jump key and down with the crouch, quicker with the sprint.
   Its nose comes round after his look; nothing here ever turns him. It is a body in the world: it stops at walls, sets down on roofs, stands in the way of whoever walks into it, and throws whoever it runs into. Left alone it comes down where it is and waits.
   Nobody but a player drives, and not with a flag. The driver's own body is out of the physics (s.drives, physics.js): this file says where it is */
import { V3, R, clamp, dsin, dcos } from './constants.js';
import { W, emit } from './ctx.js';
import { nearestSurface, rayEnv } from './physics.js';
import { lowerGuard } from './combat.js';
import { releaseLine } from './line.js';
import { ROOFS } from './rooftops.js';
import { OPEN } from './opencity.js';

// reach: metres from its middle, over the ground, that Use gets him in, and tall: how far over or under him it may be. speed, sprint, back, side: m/s. lift: m/s up and down by the keys. gain: how quickly it comes to a speed, and ease: how quickly it stops with no key (shares a second). turn: rad/s its nose comes round, at most
// level: the share of straight up that a look may be off level and still be level flight. hover: metres over what it stands on its middle stays. sink: m/s it comes down empty. balls: where along it the balls are that meet the walls, and r: how big. bump: what is left of the speed into a wall
// half: half its width, height and length, for who walks into it. hit: m/s at which it throws a man, up: m/s of that upward, and stun: seconds he then has no hands. door: metres from its middle to beside its door. seat: where the driver's middle is in it (its nose is +z)
export const DRIVE = { reach: 3.6, tall: 2.6, speed: 27, sprint: 40, back: 12, side: 14, lift: 13, gain: 2.4, ease: 1.8, turn: 3.2, level: 0.14, hover: 1.1, sink: 9, balls: [-1.8, 0, 1.8], r: 1.02, bump: 0.25, half: [1.15, 1.7, 2.9], hit: 7, up: 5, stun: 0.6, door: 2.1, seat: [0.46, 0.35, 0.3] };
// where it stands, and which way its nose is
const PARK = { rooftops: { at: [ROOFS.start.at[0] - 5.2, ROOFS.start.at[1] - R + DRIVE.hover, ROOFS.start.at[2] - 3.6], yaw: Math.PI / 2 }, opencity: OPEN.car };
export const carOn = map => Object.hasOwn(PARK, map);
const DOWN = V3(0, -1, 0), _n = V3(), _p = V3(), _w = V3(), _o = V3();

// w.car: pos, vel, yaw (0: its nose at +z), by: the driver's id or null, ctl: what he asks for this tick
export function startCar(w) { const P = PARK[w.map]; w.car = { pos: V3().fromArray(P.at), vel: V3(), yaw: P.yaw, by: null, ctl: { x: 0, y: 0, z: 0, face: null } }; }
const able = s => s.pilot != null && !s.full && !s.fr.arms && !s.carry && !s.hold && !s.heldBy && !s.block && !s.noHands && !s.zombie && s.mount == null;
const near = (C, s) => { const x = s.pos.x - C.pos.x, z = s.pos.z - C.pos.z; return x * x + z * z < DRIVE.reach * DRIVE.reach && Math.abs(s.pos.y - C.pos.y) < DRIVE.tall; };
// may he get in now? (the page's word for the key asks it too)
export const carInReach = (w, s) => !!w.car && w.car.by == null && able(s) && near(w.car, s);
const place = (C, [x, y, z], out) => { const s = dsin(C.yaw), c = dcos(C.yaw); return out.set(C.pos.x + x * c + z * s, C.pos.y + y, C.pos.z - x * s + z * c); };
function sit(C, s) { place(C, DRIVE.seat, s.pos); s.vel.copy(C.vel); s.spin.set(0, 0, 0); }
function getIn(C, s) {
  for (const l of [s.line2, s.line]) if (l) releaseLine(s, false, l);
  lowerGuard(s); s.arc = null; s.windT = -1; s.cutT = -1; s.cutAim = null; s.kickBuf = null; s.charge = 0; s.contact = s.absorb = s.run = s.swing = s.crawl = s.roll = s.ledge = s.kerb = s.glove = null; s.grab = s.wantGrab = s.tucked = s.crouched = s.prone = false;
  C.by = s.id; s.drives = true; sit(C, s); emit('car', { what: 'in', id: s.id });
}
// out of it, beside the door that has room, or over the roof when neither has; he keeps the car's speed
export function getOut(w, s) {
  const C = w.car; if (!C || C.by !== s.id) return; C.by = null; s.drives = false; s.vel.copy(C.vel); if (s.gone) return;
  for (const [x, y] of [[DRIVE.door, 0], [-DRIVE.door, 0], [0, 2.9]]) { place(C, [x, y, 0.3], s.pos); if (y || nearestSurface(s.pos, _n, R).d > R * 0.9) break; } emit('car', { what: 'out', id: s.id });
}
/* a player's command, before anything else it asks for: true, he is at the wheel and it has been used. Use gets in and out (a Use with no car in reach is left for others) */
export function carSeat(s, c, p) {
  const C = W.car; if (!s.drives) { if (!c.use || !p || !carInReach(W, s)) return false; c.use = false; getIn(C, s); } else if (c.use) { c.use = false; getOut(W, s); return false; }
  const a = s.aim, l = Math.sqrt(a.x * a.x + a.z * a.z), f = clamp(c.move[1], -1, 1), r = clamp(c.move[0], -1, 1), k = f > 0 ? c.sprint ? DRIVE.sprint : DRIVE.speed : DRIVE.back, y = Math.abs(a.y) < DRIVE.level ? 0 : a.y - Math.sign(a.y) * DRIVE.level, T = C.ctl;
  const ax = l > 1e-3 ? a.x / l : 0, az = l > 1e-3 ? a.z / l : 0, flat = Math.sqrt(Math.max(0, 1 - y * y)); T.face = l > 0.05 ? [ax, az] : null;
  T.x = ax * flat * f * k - az * r * DRIVE.side; T.z = az * flat * f * k + ax * r * DRIVE.side; T.y = y * f * k + (c.charge > 0 ? DRIVE.lift : 0) - (c.tuck ? DRIVE.lift : 0);
  c.push = null; c.fire = c.slash = c.throw = c.swap = c.stow = c.last = c.lay = c.detonate = false; c.slot = 0; c.kick = 0; s.charge = 0; s.trimming = false; s.kickBuf = null; s.wasLine = c.line; return true;
}
// the car itself, once a tick after the bodies have moved
export function carStep(dt) {
  const C = W.car, d = C.by == null ? null : W.soldiers[C.by], T = C.ctl, v = C.vel; if (d && (d.full || d.gone || d.dormant || d.pilot == null)) getOut(W, d); const by = C.by == null ? null : d;
  const under = rayEnv(C.pos, DOWN);
  if (!by) { T.x = T.z = 0; T.y = under > DRIVE.hover + 0.02 ? -Math.min(DRIVE.sink, (under - DRIVE.hover) * 3) : 0; T.face = null; }
  const going = T.x * T.x + T.y * T.y + T.z * T.z > 0.01, k = Math.min(1, (going ? DRIVE.gain : DRIVE.ease) * dt);
  v.x += (T.x - v.x) * k; v.z += (T.z - v.z) * k; v.y += (T.y - v.y) * Math.min(1, k * 1.5); if (!going && v.lengthSq() < 0.0025) v.set(0, 0, 0);
  if (T.face) { // (round to his look, the short way, no faster than it can)
    const s = dsin(C.yaw), c = dcos(C.yaw), cross = c * T.face[0] - s * T.face[1], dot = s * T.face[0] + c * T.face[1], off = Math.atan2(cross, dot); C.yaw += clamp(off * Math.min(1, 8 * dt), -DRIVE.turn * dt, DRIVE.turn * dt); if (C.yaw > Math.PI) C.yaw -= 2 * Math.PI; else if (C.yaw < -Math.PI) C.yaw += 2 * Math.PI;
  }
  C.pos.addScaledVector(v, dt); let hard = 0;
  for (let n = 0; n < 2; n++) for (const z of DRIVE.balls) for (const y of [0, 0.75]) { // (two rounds: out of one wall may be into the next)
    place(C, [0, y, z], _p); const res = nearestSurface(_p, _n, DRIVE.r); if (!(res.d < DRIVE.r)) continue; C.pos.addScaledVector(_n, DRIVE.r - res.d); const into = v.dot(_n); if (into < 0) { v.addScaledVector(_n, -into * (into < -3 ? 1 + DRIVE.bump : 1)); hard = Math.max(hard, -into); }
  }
  if (hard > 5) emit('car', { what: 'bump', id: C.by ?? -1, speed: hard });
  if (by) sit(C, by);
  // who is in its way: put beside it, and thrown when it comes at him fast
  const [hx, hy, hz] = DRIVE.half, sn = dsin(C.yaw), cs = dcos(C.yaw);
  for (const s of W.soldiers) {
    if (s === by || s.dormant || s.gone || s.heldBy) continue; _o.subVectors(s.pos, C.pos); if (Math.abs(_o.y - 0.5) > hy + 0.4 || _o.x * _o.x + _o.z * _o.z > 16) continue;
    const x = _o.x * cs - _o.z * sn, z = _o.x * sn + _o.z * cs, r = R * 0.7, ox = hx + r - Math.abs(x), oz = hz + r - Math.abs(z); if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) _w.set(Math.sign(x || 1) * cs, 0, -Math.sign(x || 1) * sn); else _w.set(Math.sign(z || 1) * sn, 0, Math.sign(z || 1) * cs); s.pos.addScaledVector(_w, Math.min(ox, oz));
    const rel = _o.copy(v).sub(s.vel).dot(_w); if (rel <= 0) continue; s.vel.addScaledVector(_w, rel);
    if (rel > DRIVE.hit) { for (const l of [s.line2, s.line]) if (l) releaseLine(s, false, l); s.vel.y = Math.max(s.vel.y, DRIVE.up); s.contact = s.crawl = s.absorb = s.run = s.ledge = null; s.grab = false; s.stunT = Math.max(s.stunT, W.tick + Math.round(DRIVE.stun * 60)); emit('car', { what: 'hit', id: s.id, by: C.by ?? -1, speed: rel }); }
  }
}
export function carMix(w, mix) { const C = w.car; mix(-29); mix(C.by ?? -1); mix(C.yaw); for (const v of [C.pos, C.vel]) { mix(v.x); mix(v.y); mix(v.z); } }
