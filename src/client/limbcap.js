// Where a body has weight no limb goes from one place on him to another in a frame: whatever asks for it, a hand or a foot goes there no faster than a person throws one. No renderer: a test can run it.
import * as THREE from 'three';
// foot, hand: the most a second over his own body (m/s). own: a foot that is down stays on the street while he goes past it, so there it is his own speed and this much more
export const LIMB = { foot: 9, hand: 8, own: 1.2 };
export const newFeet = () => ({ on: false, at: [new THREE.Vector3(), new THREE.Vector3()] });
// the feet as they are drawn, from where they are to be (both in the body's frame). down: is one of them on the ground or on a wall; speed: his
export function stepFeet(F, to, dt, down, speed) { const most = (down ? Math.max(LIMB.foot, speed * LIMB.own) : LIMB.foot) * dt;
  for (let i = 0; i < 2; i++) { const P = F.at[i], d = P.distanceTo(to[i]); if (!F.on || !(dt > 0) || d <= most) P.copy(to[i]); else P.lerp(to[i], most / d); } F.on = true; return F.at; }
// is the way from where a hand was drawn to where it is asked to be more than a hand goes in that time?
export const leaps = (was, to, dt) => dt > 0 && was.distanceTo(to) > LIMB.hand * dt;
/* how wide the view is, eased: a kick or a rope let go asks for more all at once, and the picture opens over a fifth of a second. W: { x, v }; a spring that does not swing past */
export const WIDE = 17;
export function stepWide(W, to, dt) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { W.v += ((to - W.x) * WIDE * WIDE - 2 * WIDE * W.v) * h; W.x += W.v * h; } return W.x; }
