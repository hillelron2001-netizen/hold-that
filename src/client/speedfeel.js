// The feel of speed in a room with gravity, as plain numbers: no DOM and no WebGL, so node --test can run it (test/speedfeel.test.mjs). main.js reads it.

// what speed feels like: k from 0 at a jog to 1 at the speed a pull tops out at. fov: degrees added to the view; lines: how strong the
// speed lines are; wind: the wind's level. With the motion setting off there are no lines and no change of view, only the wind
export const FEEL = { from: 12, to: 40, fov: 10 };
export function speedFeel(speed, motion = true) {
  const k = Math.min(1, Math.max(0, (speed - FEEL.from) / (FEEL.to - FEEL.from))), e = k * k * (3 - 2 * k);
  return { k, fov: motion ? FEEL.fov * e : 0, lines: motion ? e : 0, wind: e };
}
