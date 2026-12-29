// The fight's loud moments, decided with no DOM, no WebAudio and no renderer:
// which callout a tick's events earn, and the tone of a blade through the air.
import { clamp } from '../sim/index.js';

// how soon after your dash a down is a DASH STRIKE (world seconds)
export const CALLOUT = { dash: 1, ms: 1200 };
// the callouts from the strongest down: when one tick earns several, the first of these is the one shown
export const CALLOUT_ORDER = ['dash', 'air'];

/* createCallouts(): one a battle. take(events, ctx) reads one batch of events (one drain of the world) and returns the key of the callout it earns
   (a key of WORDS.callout), or null. ctx: { me (your soldier's id, -1 for none), time (world seconds), air (you are off the ground now), foe (id => a soldier on the other side),
   grav (a room with gravity: nothing is called anywhere else) }.
   AIR KILL: a foe put Out by you while you are off the ground.
   DASH STRIKE: a foe down by you within CALLOUT.dash s of your dash. */
export function createCallouts() {
  let dashT = -1e9;
  return {
    take(events, ctx) {
      if (!ctx || !ctx.grav || !(ctx.me >= 0)) return null;
      let best = -1; const pick = k => { const i = CALLOUT_ORDER.indexOf(k); if (best < 0 || i < best) best = i; };
      for (const e of events) {
        if (e.type === 'roll' && e.kind === 'dash' && e.id === ctx.me) dashT = ctx.time;
        else if (e.type === 'out' && e.by === ctx.me && e.id !== ctx.me && ctx.foe && ctx.foe(e.id)) { if (ctx.time - dashT <= CALLOUT.dash) pick('dash'); if (ctx.air) pick('air'); }
      }
      return best < 0 ? null : CALLOUT_ORDER[best];
    },
    reset() { dashT = -1e9; },
  };
}


/* why a suit went Out, for the kill feed's one line: createOutCauses() one a battle; take(events) reads one batch of events and keeps, for each Out in it, its cause, read back by causeOf(id).
   fell: a landing put it down (an impact whose tier is full, this tick). cut: another put it down (by). self: by itself. other: anything else (a frozen weightless suit, a wall) */
export function createOutCauses() {
  const cause = new Map();
  return {
    take(events) {
      cause.clear();
      for (const e of events) { if (e.type !== 'out') continue; const id = e.id; let c = 'other';
        if (e.by >= 0) c = e.by === id ? 'self' : 'cut';
        else if (events.some(x => x.type === 'impact' && x.id === id && x.tier === 'full')) c = 'fell';
        cause.set(id, c); }
      return cause;
    },
    causeOf(id) { return cause.get(id) || 'other'; },
    reset() { cause.clear(); },
  };
}

/* a blade's whoosh voice following one soldier's swings: A holds the arc it last read (t0, th), when (t, ms) and the speed it found (v). airTrack(A, arc, now) reads the arc and returns its point's angular speed
   (radians a second). A new arc (a new t0: a fresh swing, or the next in a chain in the same voice) starts again from where its blade is, at no speed: never the jump from the last swing's end */
export function airTrack(A, arc, now) {
  if (arc.t0 !== A.t0) { A.t0 = arc.t0; A.th = arc.th; A.t = now; A.v = 0; return 0; }
  if (arc.th !== A.th) { const dt = (now - A.t) / 1000; if (dt > 0.001) A.v = Math.abs(arc.th - A.th) / dt; A.th = arc.th; A.t = now; } else if (now - A.t > 80) A.v = 0; // (the sim moves it 60 times a second; a frame between ticks keeps the last speed, a blade held still for longer has none)
  return A.v;
}

/* the whoosh of a blade through the air, from how fast its point moves (speed, m/s), at how far through its sweep it is (p, 0..1). Written into out (no allocation: it is read every frame): f the band's centre (Hz), q its narrowness, g the noise's level,
   sub the level of a low tone under it and sf that tone's pitch. The one sword is light and fast: a thin quick hiss */
export function whooshTone(speed, p, out) {
  const v = Math.max(0, speed || 0), heavy = 0, swell = 0.55 + 0.45 * Math.sin(Math.PI * clamp(p || 0, 0, 1)), k = Math.min(1.3, v / 16);
  out.f = clamp(220 + v * 120 * (1.3 - 0.9 * heavy), 180, 4200); out.q = 0.7 + 2 * (1 - heavy);
  out.g = k * k * (0.1 + 0.09 * heavy) * swell; out.sub = heavy * Math.min(1, v / 14) ** 2 * 0.14 * swell; out.sf = 48 + v * 2.2;
  return out;
}
