// Your own two hands while you run, in your own eyes: each goes ahead and up, and back and down, with the other side's leg, as the body others see does it (weightgait.js, weightHand). The sword is carried low and out to the
// side in a sprint, so what is ahead is seen, and comes back up by itself. Shipped games do the same (Mirror's Edge: the hands come into the picture one at a time; Dying Light: the weapon goes down as he sprints).
// Nothing here moves the view or the aim. Metres, in the view's frame: x right, y up, -z ahead. No renderer: a test can run it
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// swing: how far a hand goes each way from its middle [in to the middle, up, ahead] at a run, and in a sprint. held: the share of it with a weapon in the hand. free: where an empty hand swings about, [out, up, ahead]. dip: how far both go down as a foot lands
export const RUNH = { run: [0.02, 0.05, 0.07], sprint: [0.05, 0.12, 0.17], held: 0.45, free: [0.27, -0.43, -0.44], dip: 0.014, late: 0.17,
  // the sword in a sprint: the fist, the way the blade points and the way its edge faces (render.js VM_KNIFE); roll: how far the blade rocks with the steps (radians)
  carry: { h: [0.4, -0.38, -0.5], d: [0.42, 0.62, -0.66], e: [-0.5, 0.2, -0.8] }, rock: 0.09,
  // a gun in a sprint: turned in across the body and its muzzle up a little [pitch, turn, x, y, z]
  gun: [0.22, 0.5, -0.05, -0.05, 0.06] };
// how far through its swing the hand on side sx (1 right, -1 left) is: 1 all the way ahead, -1 behind. phase: the stride's, 0 to 1 a cycle of two steps
export const swingOf = (sx, phase, run) => -Math.cos(TAU * (phase + (sx > 0 ? 0.5 : 0) + RUNH.late * run));
// what a hand is moved by. R: { phase, run (0 to 1), drive (0 to 1: a sprint) }
export function runHand(out, sx, R, held) {
  const s = swingOf(sx, R.phase, R.run), k = R.run * (held ? RUNH.held : 1), a = RUNH.run, b = RUNH.sprint, m = i => (a[i] + (b[i] - a[i]) * R.drive) * k;
  out.x = -sx * m(0) * Math.max(0, s); out.y = m(1) * s - RUNH.dip * R.run * (0.5 + 0.5 * Math.cos(2 * TAU * R.phase)); out.z = -m(2) * s; return out;
}
// how much of the sprint's carry there is: all of it once he is at it, none for a man who strikes, guards or has both hands on the sword
export const carryOf = R => { const x = clamp(R.drive * 1.25, 0, 1); return x * x * (3 - 2 * x); };
