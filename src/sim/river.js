/* The river of the Open City (opencity.js): real water. It bears a body up with the head out, takes the speed out of whatever falls in, carries it along, and he swims in it with the keys he walks with; the jump key throws him up out of it, high enough to get his hands on the quay; the crouch key takes him under.
   A frozen body floats and is carried too. Nobody is hurt by it and nothing here is a pit: every bank can be climbed, on a rope or by the steps. A room with no river has none of it */
import { V3, clamp } from './constants.js';
import { W, emit } from './ctx.js';
import { OPEN, wetAt } from './opencity.js';

// lift: what bears him up, in shares of his weight, all under; tall: metres from where he touches the water to all under; high: his middle over the water where he touches it. dive: the lift that is left with the crouch key. swim, fast: m/s through the water by the keys, and with the sprint key. gain: how quickly he comes to that (shares a second). rope: the share of that left on a rope
// slow: the share of his speed through the water that a metre of it takes. calm: how quickly he stops bobbing. leap: m/s up, out of it, and near: how far under his middle may be for that. splash: m/s from which going in is seen and heard
export const RIVER = { lift: 1.6, tall: 2, high: 0.9, dive: 0.45, swim: 3.6, fast: 5.6, gain: 2.6, rope: 0.3, slow: 1.2, calm: 2.4, leap: 9.5, near: 0.7, splash: 3 };
const TOP = OPEN.floor - OPEN.water, _f = V3();
export const riverOn = map => map === 'opencity';
// metres his middle is under the water's surface, or null: he is not in it
export function underWater(w, p) { if (!riverOn(w.map) || p.y - TOP > RIVER.high || !wetAt(p.x, p.z)) return null; return TOP - p.y; }

// metres p is over the water (less than none: under it), or Infinity where there is none
export const overWater = (w, p) => riverOn(w.map) && wetAt(p.x, p.z) ? p.y - TOP : Infinity;

// before the bodies move, once a tick: what the water does to every one who is in it
export function riverStep(dt) {
  for (const s of W.soldiers) {
    if (s.dormant || s.gone || s.drives || s.heldBy) { s.swim = false; continue; }
    const d = underWater(W, s.pos); if (d == null) { s.swim = false; continue; }
    const q = wetAt(s.pos.x, s.pos.z), c = s.full ? null : s.pilot != null ? W.pilots[s.pilot].cmd : s.ai.cmd, v = s.vel, k = clamp((d + RIVER.high) / RIVER.tall, 0, 1), some = Math.min(1, k * 2);
    if (!s.swim) { s.swim = true; const hit = v.length(); if (hit > RIVER.splash) emit('splash', { id: s.id, pos: [s.pos.x, TOP, s.pos.z], v: hit }); }
    // on the bed he is let go of and comes up; a hand on the quay holds
    if (s.grab && s.contact) { if (s.contact.n.y < 0.7 || d < RIVER.high || c && c.tuck) continue; s.grab = false; s.contact = null; v.y = 1; }
    // where the water would have him go: with it, and by his own arms
    _f.set(q[4] * OPEN.flow, 0, q[5] * OPEN.flow); let own = 0;
    if (c && c.move) { const a = s.aim, l = Math.sqrt(a.x * a.x + a.z * a.z), x = clamp(c.move[0], -1, 1), y = clamp(c.move[1], -1, 1), m = Math.max(1, Math.sqrt(x * x + y * y)), sp = (c.sprint ? RIVER.fast : RIVER.swim) / m; if (l > 1e-3 && (x || y)) { own = 1; _f.x += (a.x * y - a.z * x) / l * sp; _f.z += (a.z * y + a.x * x) / l * sp; } }
    const g = (s.line || s.line2 ? RIVER.rope : 1) * RIVER.gain * some * dt; v.x += (_f.x - v.x) * g; v.z += (_f.z - v.z) * g;
    const fast = Math.sqrt((v.x - _f.x) * (v.x - _f.x) + v.y * v.y + (v.z - _f.z) * (v.z - _f.z)), cut = 1 / (1 + RIVER.slow * some * fast * dt * (s.line || s.line2 ? 0.2 : 1)); v.x = _f.x + (v.x - _f.x) * cut; v.z = _f.z + (v.z - _f.z) * cut; v.y *= cut;
    v.y += W.gravity * (c && c.tuck ? RIVER.dive : RIVER.lift) * k * dt; v.y -= v.y * RIVER.calm * some * dt;
    if (c && !s.fr.legs && c.charge > 0 && d < RIVER.near && v.y < 2 && !s.line && !s.line2) { v.y = RIVER.leap; if (own) { const a = s.aim, l = Math.sqrt(a.x * a.x + a.z * a.z) || 1; v.x += a.x / l * 2; v.z += a.z / l * 2; } }
  }
}
