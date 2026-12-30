/* An annoying floating robot companion (a world made with `robot: true`, solo battles only):
   it orbits the player in space (or under gravity), periodically darts right in front of their crosshair
   to photobomb their view, nudges them gently, and comments dryly when they miss, stand still, get hit,
   or score a freeze. Shooting, slashing, or kicking it sends it spinning back across the room before it
   recovers and zips right back into their face.
   Own seeded dice (never W.rng, never Math.random), zero DOM/renderer, and zero effect on worlds
   without `robot: true`. */
import { V3, H, HX, HY, SPHERE_R, R, mulberry, dsin, dcos } from './constants.js';
import { W, emit } from './ctx.js';

// r: body radius (m). orbitR, orbitH: hover distance and vertical offset (m). blockDist: metres in front of eye when photobombing.
// blockEvery, blockFor: seconds between and during view-blocking. speed, accel, drag: thruster kinematics (m/s, m/s2, 1/s).
// swatKick, swatSpin, stunFor: knockback impulse speed (m/s), tumble spin (rad/s), recovery time (s) when shot/slashed/kicked.
// idleAfter: seconds nearly still before mocking. talkCd: minimum seconds between spoken lines. cutReach: sword reach (m).
export const ROBOT = {
  r: 0.34, orbitR: 2.3, orbitH: 0.35, blockDist: 1.55, blockEvery: [5.5, 9.5], blockFor: [2.6, 3.8],
  speed: 12, accel: 28, drag: 3.6, swatKick: 15, swatSpin: 13, stunFor: 2.4,
  idleAfter: 5.5, talkCd: 3.4, cutReach: 2.4, kickReach: 2.2, bumpSpeed: 5.5, bounce: 0.65,
};
export const ROBOT_MOOD = { follow: 0, block: 1, stunned: 2 };
// number of lines per category in src/client/words.js (kept in step by test/robot.test.mjs)
export const ROBOT_LINES = { greet: 1, block: 4, miss: 4, idle: 3, hit: 4, hurt: 3, kill: 3, back: 3 };

const _t = V3(), _d = V3(), _e = V3(), _r = V3(), _u = V3(), _n = V3(), _f = V3();
const OCT_K = 1 / Math.sqrt(3);

function owner() { return (W.pilots[0] && W.pilots[0].soldier) || W.soldiers[0] || null; }

// keep the robot strictly inside the room's walls (round glass sphere with flat polar hubs, or box room) and outside stars
function keepInside(pos, vel, bounce) {
  const m = ROBOT.r + 0.15;
  if (W.round) {
    const mz = H - m;
    if (pos.z > mz) { pos.z = mz; if (vel.z > 0) vel.z *= -bounce; }
    else if (pos.z < -mz) { pos.z = -mz; if (vel.z < 0) vel.z *= -bounce; }
    const mr = SPHERE_R - m, l2 = pos.lengthSq();
    if (l2 > mr * mr) {
      const l = Math.sqrt(l2); _n.copy(pos).divideScalar(l);
      pos.copy(_n).multiplyScalar(mr);
      const vn = vel.dot(_n); if (vn > 0) vel.addScaledVector(_n, -(1 + bounce) * vn);
    }
  } else {
    const hx = HX - m, hy = HY - m, hz = H - m;
    if (pos.x > hx) { pos.x = hx; if (vel.x > 0) vel.x *= -bounce; } else if (pos.x < -hx) { pos.x = -hx; if (vel.x < 0) vel.x *= -bounce; }
    if (pos.y > hy) { pos.y = hy; if (vel.y > 0) vel.y *= -bounce; } else if (pos.y < -hy) { pos.y = -hy; if (vel.y < 0) vel.y *= -bounce; }
    if (pos.z > hz) { pos.z = hz; if (vel.z > 0) vel.z *= -bounce; } else if (pos.z < -hz) { pos.z = -hz; if (vel.z < 0) vel.z *= -bounce; }
  }
  for (const st of W.stars) {
    if (st.s) {
      const rx = pos.x - st.c.x, ry = pos.y - st.c.y, rz = pos.z - st.c.z;
      const dist = (Math.abs(rx) + Math.abs(ry) + Math.abs(rz) - st.s) * OCT_K;
      if (dist < ROBOT.r) {
        _n.set(rx < 0 ? -OCT_K : OCT_K, ry < 0 ? -OCT_K : OCT_K, rz < 0 ? -OCT_K : OCT_K);
        pos.addScaledVector(_n, ROBOT.r - dist + 0.01);
        const vn = vel.dot(_n); if (vn < 0) vel.addScaledVector(_n, -(1 + bounce) * vn);
      }
    } else {
      const dx = pos.x - st.c.x, dy = pos.y - st.c.y, dz = pos.z - st.c.z;
      const ox = st.h.x + ROBOT.r - Math.abs(dx), oy = st.h.y + ROBOT.r - Math.abs(dy), oz = st.h.z + ROBOT.r - Math.abs(dz);
      if (ox > 0 && oy > 0 && oz > 0) {
        if (ox <= oy && ox <= oz) { const sg = dx < 0 ? -1 : 1; pos.x += sg * ox; if (vel.x * sg < 0) vel.x *= -bounce; }
        else if (oy <= oz) { const sg = dy < 0 ? -1 : 1; pos.y += sg * oy; if (vel.y * sg < 0) vel.y *= -bounce; }
        else { const sg = dz < 0 ? -1 : 1; pos.z += sg * oz; if (vel.z * sg < 0) vel.z *= -bounce; }
      }
    }
  }
}

function placeNear(rb, s) {
  _u.copy(s.up).normalize(); _f.copy(s.aim).normalize(); _r.crossVectors(_f, _u);
  if (_r.lengthSq() < 1e-4) _r.set(1, 0, 0); else _r.normalize();
  rb.pos.copy(s.pos).addScaledVector(_r, 1.3).addScaledVector(_u, 0.55).addScaledVector(_f, 2.4);
  rb.vel.set(0, 0, 0);
  keepInside(rb.pos, rb.vel, 0);
}

export function startRobot(w) {
  const rng = mulberry((w.seed ^ 0x524f424f) >>> 0);
  const rb = {
    pos: V3(1.5, 0.7, 1.6), vel: V3(), spin: V3(), yaw: 0, pitch: 0,
    mood: ROBOT_MOOD.follow, t: 4.4, orbitA: 0.7, sayCd: 0.6, idleT: 0,
    hitKey: -1, lastKickT: -1, wasFull: false, wasLimbs: 0, hits: 0, blocks: 0,
    greeted: false, rng,
  };
  w.robot = rb;
  const s = (w.pilots[0] && w.pilots[0].soldier) || w.soldiers[0];
  if (s) placeNear(rb, s);
  else keepInside(rb.pos, rb.vel, 0);
}

function say(rb, kind, force = false) {
  if (!force && rb.sayCd > 0) return false;
  const n = ROBOT_LINES[kind] || 1, idx = 0 | (rb.rng() * n);
  rb.sayCd = ROBOT.talkCd;
  emit('robot', { what: kind === 'hit' ? 'hit' : 'say', line: kind, idx, pos: rb.pos.toArray(), mood: rb.mood });
  return true;
}

// ray-sphere hit test for gun shots (combat.js fireRay): returns { t } nearer than `most`, or null
export function robotAlong(o, d, most) {
  const rb = W.robot; if (!rb) return null;
  const ox = o.x - rb.pos.x, oy = o.y - rb.pos.y, oz = o.z - rb.pos.z;
  const b = ox * d.x + oy * d.y + oz * d.z, c = ox * ox + oy * oy + oz * oz - ROBOT.r * ROBOT.r, k = b * b - c;
  if (k < 0) return null;
  const t = -b - Math.sqrt(k);
  return t >= 0 && t < most ? { t } : null;
}

// knock the robot away when shot, slashed, kicked, or slammed into
export function hitRobot(by, dir, kind, blast = null) {
  const rb = W.robot; if (!rb) return;
  if (blast) { if (blast.has('robot')) return; blast.set('robot', 'took'); }
  _d.copy(dir); if (_d.lengthSq() < 1e-6) _d.set(0, 1, 0); else _d.normalize();
  rb.vel.copy(_d).multiplyScalar(ROBOT.swatKick);
  rb.spin.set((rb.rng() - 0.5) * 2 * ROBOT.swatSpin, (rb.rng() - 0.5) * 2 * ROBOT.swatSpin, (rb.rng() - 0.5) * 2 * ROBOT.swatSpin);
  rb.mood = ROBOT_MOOD.stunned;
  rb.t = ROBOT.stunFor;
  rb.hits++;
  say(rb, 'hit', true);
}

export function robotStep(dt) {
  const rb = W.robot; if (!rb) return;
  const s = owner();
  if (rb.sayCd > 0) rb.sayCd = Math.max(0, rb.sayCd - dt);
  if (!s || s.gone) { keepInside(rb.pos, rb.vel, ROBOT.bounce); return; }

  // catch up immediately after a scene teleport or respawn so it is right beside the player
  if (rb.mood !== ROBOT_MOOD.stunned && rb.pos.distanceToSquared(s.pos) > 35 * 35) placeNear(rb, s);

  // read events emitted earlier in this exact tick (shots, freezes) without touching W.events
  let fired = false, landed = false, robotShot = false, killed = false;
  for (let i = W.events.length - 1; i >= 0; i--) {
    const e = W.events[i];
    if (e.t !== W.time) break;
    if (e.type === 'shot' && e.id === s.id) {
      fired = true;
      if (e.robot) robotShot = true;
      else if (e.hit >= 0 || e.person != null || e.mine != null) landed = true;
      if (e.full && e.hit >= 0 && e.hit !== s.id) killed = true;
    } else if (e.type === 'cut' && e.by === s.id && e.full) {
      killed = true;
    }
  }

  // player sword slash against the robot (existing command, no side door)
  if (s.arc && W.tick >= s.arc.t0 && s.arc.th > -0.4 && rb.hitKey !== s.arc.t0) {
    _d.subVectors(rb.pos, s.pos); const dist = _d.length();
    if (dist < ROBOT.cutReach && dist > 1e-4 && _d.dot(s.aim) / dist > 0.35) {
      rb.hitKey = s.arc.t0;
      hitRobot(s.id, _d, 'cut');
    }
  }
  // player kick against the robot
  const kt = s.kickT ?? -1;
  if (kt > rb.lastKickT) {
    if (rb.lastKickT >= 0) {
      _d.subVectors(rb.pos, s.pos); const dist = _d.length();
      if (dist < ROBOT.kickReach && dist > 1e-4 && _d.dot(s.aim) / dist > 0.4) hitRobot(s.id, _d, 'kick');
    }
    rb.lastKickT = kt;
  }
  // player flying hard into the robot
  if (rb.mood !== ROBOT_MOOD.stunned) {
    _d.subVectors(rb.pos, s.pos); const dist = _d.length(), minD = R * 0.7 + ROBOT.r;
    if (dist < minD && dist > 1e-4) {
      _n.copy(_d).divideScalar(dist);
      const into = s.vel.dot(_n) - rb.vel.dot(_n);
      if (into > ROBOT.bumpSpeed) hitRobot(s.id, _n, 'bump');
      else rb.pos.addScaledVector(_n, minD - dist);
    }
  }

  // first greeting shortly after spawn
  if (!rb.greeted && W.time >= 0.8) { rb.greeted = true; say(rb, 'greet', true); }

  // dry commentary on kills, misses, getting hurt, or standing still
  const limbs = (s.fr.legs ? 1 : 0) + (s.fr.arms ? 2 : 0);
  const newlyHurt = (s.full && !rb.wasFull) || (limbs > rb.wasLimbs);
  rb.wasFull = !!s.full; rb.wasLimbs = limbs;
  if (killed) say(rb, 'kill');
  else if (newlyHurt) say(rb, 'hurt');
  else if (fired && !landed && !robotShot) say(rb, 'miss');

  if (s.vel.lengthSq() < 0.36 && !fired && !s.arc && !s.full) {
    rb.idleT += dt;
    if (rb.idleT >= ROBOT.idleAfter && say(rb, 'idle')) rb.idleT = 0;
  } else {
    rb.idleT = 0;
  }

  // state machine & movement
  _u.copy(s.up).normalize();
  _f.copy(s.aim).normalize();
  _r.crossVectors(_f, _u); if (_r.lengthSq() < 1e-4) _r.set(1, 0, 0); else _r.normalize();
  _e.copy(s.pos).addScaledVector(_u, 0.62); // player's eye

  rb.t -= dt;
  if (rb.mood === ROBOT_MOOD.stunned) {
    rb.vel.multiplyScalar(Math.max(0, 1 - 0.8 * dt));
    rb.spin.multiplyScalar(Math.max(0, 1 - 0.5 * dt));
    rb.pos.addScaledVector(rb.vel, dt);
    keepInside(rb.pos, rb.vel, ROBOT.bounce);
    if (rb.t <= 0) {
      rb.mood = ROBOT_MOOD.follow;
      rb.spin.set(0, 0, 0);
      rb.t = ROBOT.blockEvery[0] * 0.6;
      say(rb, 'back');
    }
  } else {
    if (rb.mood === ROBOT_MOOD.follow) {
      rb.orbitA += dt * 1.15;
      _t.copy(s.pos)
        .addScaledVector(_r, dcos(rb.orbitA) * ROBOT.orbitR)
        .addScaledVector(_f, Math.max(1.4, dsin(rb.orbitA) * ROBOT.orbitR * 0.8 + 1.9))
        .addScaledVector(_u, ROBOT.orbitH + dsin(W.time * 2.4) * 0.22);
      if (rb.t <= 0) {
        rb.mood = ROBOT_MOOD.block;
        rb.t = ROBOT.blockFor[0] + rb.rng() * (ROBOT.blockFor[1] - ROBOT.blockFor[0]);
        rb.blocks++;
        say(rb, 'block', true);
      }
    } else {
      // photobomb: dart right in front of the player's eyes and bob smugly
      _t.copy(_e)
        .addScaledVector(_f, ROBOT.blockDist)
        .addScaledVector(_r, dcos(W.time * 3.1) * 0.08)
        .addScaledVector(_u, dsin(W.time * 4.5) * 0.07 - 0.02);
      if (rb.t <= 0) {
        rb.mood = ROBOT_MOOD.follow;
        rb.t = ROBOT.blockEvery[0] + rb.rng() * (ROBOT.blockEvery[1] - ROBOT.blockEvery[0]);
      }
    }
    _d.subVectors(_t, rb.pos);
    const dist = _d.length();
    if (dist > 1e-4) {
      const want = Math.min(ROBOT.speed, dist * (rb.mood === ROBOT_MOOD.block ? 7 : 4.5));
      _d.multiplyScalar(want / dist);
      // match player's drift so it sticks annoyingly close even at high speed
      _d.add(s.vel);
    } else {
      _d.copy(s.vel);
    }
    const steer = Math.min(1, (rb.mood === ROBOT_MOOD.block ? ROBOT.accel * 1.6 : ROBOT.accel) * dt / Math.max(1, ROBOT.speed));
    rb.vel.lerp(_d, steer);
    rb.pos.addScaledVector(rb.vel, dt);
    keepInside(rb.pos, rb.vel, ROBOT.bounce);
  }

  // face the player's eye smoothly (when not tumbling)
  _d.subVectors(_e, rb.pos);
  const hl = Math.hypot(_d.x, _d.z);
  if (hl > 1e-4) {
    rb.yaw = Math.atan2(_d.x, _d.z);
    rb.pitch = Math.atan2(_d.y, hl);
  }
}

export function robotMix(w, mix) {
  const rb = w.robot;
  mix(-37); mix(rb.pos.x); mix(rb.pos.y); mix(rb.pos.z);
  mix(rb.vel.x); mix(rb.vel.y); mix(rb.vel.z);
  mix(rb.mood); mix(rb.t); mix(rb.hits); mix(rb.blocks);
}
