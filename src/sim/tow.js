/* A rope on the police's flying car (car.js), moving or parked: the third thing a rope can be on, beside a place and a body. l.car is where on the car its end is, in the car's own frame (its nose is +z), and l.at, the end as everything else reads it, is moved with the car every tick.
   He is held as on any rope, but against the car's speed, not the room's: it drags him off his feet, swings him under it, and turns with him behind it. The car is far heavier than he is and feels nothing.
   Wound in, the end runs up the car's side to the roof, so that the reel brings him over it and not against the door; there his hands take the roof (car.js, topStep) and the rope comes off.
   Only in a world whose car has a roof to hold (car: 'shared'), and only a player's: whoever else throws a rope means the wall behind it. It bends round the room's corners as a rope on a place does (gravity.js, wrapRope), and then it is the bend he hangs from, and the car's flight only draws the rope round it */
import { V3, clamp, dsin, dcos } from './constants.js';
import { W } from './ctx.js';

// boxes: [half its width, from, to (up), from, to (along)] of its body and its cabin. near: metres under which no rope goes to it. pad, and more for each metre away: how far beside it a look still finds it. min: how short a rope on it winds
// climb: m/s the end runs up to the roof while he winds, from so many metres of rope on (from). top: where on the roof it goes; calm: the share a second he then loses of his speed across the rope, against the car, or he would wind himself round and round it. drag: m/s the car must do for its rope to pull him off his feet
export const TOW = { boxes: [[1.1, -0.3, 0.85, -2.9, 2.95], [1.02, 0.85, 1.7, -1.6, 0.78]], near: 4, pad: 0.4, more: 0.035, min: 0.6, climb: 7, from: 7, top: [0, 1.75, -0.5], calm: 5, drag: 1.5 };
const _p = V3(), _q = V3(), _v = V3();
const towable = w => !!w.car && w.car.top !== undefined;
const out = (C, [x, y, z], to) => { const s = dsin(C.yaw), c = dcos(C.yaw); return to.set(C.pos.x + x * c + z * s, C.pos.y + y, C.pos.z - x * s + z * c); };
const inside = (C, v, to) => { const s = dsin(C.yaw), c = dcos(C.yaw), x = v.x, z = v.z; return to.set(x * c - z * s, v.y, x * s + z * c); };
// the car under a look from `eye` along d, within range: { at, car, body, star, dist } or null
export function carUnder(w, s, eye, d, range) {
  if (!towable(w) || s.pilot == null) return null; const C = w.car; inside(C, _v.subVectors(eye, C.pos), _p); const far = _p.length(); if (far < TOW.near || far > range + 3) return null; inside(C, d, _q); const pad = TOW.pad + TOW.more * far; let best = Infinity, on = null;
  for (const [hx, y0, y1, z0, z1] of TOW.boxes) { let t0 = 0, t1 = range; const lo = [-hx - pad, y0 - pad, z0 - pad], hi = [hx + pad, y1 + pad, z1 + pad], o = [_p.x, _p.y, _p.z], v = [_q.x, _q.y, _q.z];
    for (let k = 0; k < 3; k++) { if (Math.abs(v[k]) < 1e-9) { if (o[k] < lo[k] || o[k] > hi[k]) t1 = -1; continue; } const a = (lo[k] - o[k]) / v[k], b = (hi[k] - o[k]) / v[k]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 <= t1 && t0 < best) { best = t0; on = [clamp(o[0] + v[0] * t0, -hx, hx), clamp(o[1] + v[1] * t0, y0, y1), clamp(o[2] + v[2] * t0, z0, z1)]; } }
  if (!on) return null; const at = out(C, on, V3()), dist = at.distanceTo(eye); return dist > range ? null : { at, car: on, body: null, star: null, dist };
}
// the speed of what a rope is on, into `to`: the car's, or none
export const towSpeed = (l, to) => l.car && W.car && !W.still ? to.copy(W.car.vel) : to.set(0, 0, 0);
export const straight = s => [s.line, s.line2].some(l => l && l.car && !(l.wraps && l.wraps.length));
export const towed = s => !!s.line && (!!s.line.car || !!s.line2 && !!s.line2.car);
/* the ends of the ropes on it, before the bodies move (ahead: where the car will be when they have, by the speed it has) and again when it has moved */
export function towStep(dt, ahead) {
  const C = W.car; if (!towable(W)) return;
  for (const s of W.soldiers) for (const l of [s.line, s.line2]) { if (!l || !l.car) continue;
    if (ahead && s.reel > 0 && l.r < TOW.from && !(l.wraps && l.wraps.length)) { const T = TOW.top, x = T[0] - l.car[0], y = T[1] - l.car[1], z = T[2] - l.car[2], d = Math.sqrt(x * x + y * y + z * z), k = d > 1e-6 ? Math.min(1, TOW.climb * dt / d) : 0; l.car[0] += x * k; l.car[1] += y * k; l.car[2] += z * k;
      const V = towSpeed(l, _v); _p.subVectors(s.vel, V); _q.subVectors(l.at, s.pos).normalize(); _q.multiplyScalar(_p.dot(_q)); s.vel.copy(V).add(_q).addScaledVector(_p.sub(_q), Math.max(0, 1 - TOW.calm * dt)); }
    out(C, l.car, l.at); if (ahead && !W.still) l.at.addScaledVector(C.vel, dt); }
}
