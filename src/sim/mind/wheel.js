// A bot at the wheel of the police's flying car, for whoever rides with it (car.js, the op `wheel`): it waits until somebody is beside it or on top, then flies its map's round (OPEN.tour) for as long as he stays.
// He lets go, or is thrown: it comes over to him, low, and waits again. It gives the same command a player at the wheel gives, and nothing else
import { V3, clamp } from '../constants.js';
import { W } from '../ctx.js';
import { rayEnv } from '../physics.js';
import { OPEN } from '../opencity.js';
import { towed } from '../tow.js';

// near: metres from a point of the round at which it is passed. slew: rad/s its look turns at most, so that two hands on the roof hold. ready: seconds with a passenger before it goes. tight: how sharp (the cosine) the next turn is for it to leave the sprint, before metres ahead of it; brake: seconds of its way it wants free, or it slows and climbs
// side: metres from him it comes down at; over: metres over him and over what is in its way that it crosses at; ahead: metres it looks for a wall; close: m/s it comes in at for each metre left
export const WHEEL = { near: 13, slew: 1.05, ready: 1.4, tight: 0.75, before: 34, brake: 0.55, side: 4, over: 9, ahead: 26, close: 0.09 };
const TOURS = { opencity: OPEN.tour }, _t = V3(), _d = V3(), _r = V3();
const clearAhead = (C, d, far) => rayEnv(_r.copy(C.pos), d) > far;
export function wheelThink(s, dt) {
  const C = W.car, c = s.ai.cmd, T = TOURS[W.map] || []; c.move[0] = c.move[1] = 0; c.charge = 0; c.tuck = c.sprint = c.fire = c.slash = c.guard = c.grab = c.use = false; c.line = 0; c.push = null;
  const look = turn => { const a = s.aim, dot = clamp(a.dot(turn), -1, 1), off = Math.acos(dot), most = WHEEL.slew * dt; if (off > most) turn.sub(_r.copy(a).multiplyScalar(dot)).normalize().multiplyScalar(Math.sin(most)).addScaledVector(a, Math.cos(most)).normalize(); c.aim[0] = turn.x; c.aim[1] = turn.y; c.aim[2] = turn.z; return off; };
  if (C.mate != null || C.top != null || W.pilots.some(p => p.soldier && towed(p.soldier))) { // (or hangs from it on a rope)
    C.waitT += dt; if (C.waitT < WHEEL.ready || !T.length) return; let P = T[C.lap % T.length]; if (C.pos.distanceTo(_t.fromArray(P)) < WHEEL.near) { C.lap = (C.lap + 1) % T.length; P = T[C.lap]; }
    const N = T[(C.lap + 1) % T.length]; _t.fromArray(P); _d.subVectors(_t, C.pos); const far = _d.length(); _d.divideScalar(far || 1); _r.fromArray(N).sub(_t).normalize(); const bend = _r.dot(_d), off = look(_d);
    c.move[1] = off > 1.2 ? 0.35 : off > 0.5 ? 0.6 : 1; c.sprint = off < 0.25 && !(far < WHEEL.before && bend < WHEEL.tight); if (C.vel.lengthSq() > 25 && !clearAhead(C, _d.copy(C.vel).normalize(), Math.min(far, C.vel.length() * WHEEL.brake))) { c.charge = 0.5; c.sprint = false; c.move[1] = 0.4; } return;
  }
  C.waitT = 0; const p = W.pilots[0], me = p && p.soldier; if (!me || me.full) return;
  _d.subVectors(me.pos, C.pos); const side = me.swim ? 1.5 : WHEEL.side, flat = Math.sqrt(_d.x * _d.x + _d.z * _d.z), up = _d.y; if (flat < side + 1.5) { if (up < -1.5 && clearAhead(C, _r.set(0, -1, 0).clone(), 2.2)) c.tuck = true; else if (up > 2.5) c.charge = 0.5; return; }
  _d.y = 0; _d.divideScalar(flat); const wall = !clearAhead(C, _d, Math.min(WHEEL.ahead, flat - 1)); if (flat > 14 && (wall || up > -WHEEL.over)) c.charge = 0.5; else if (flat < 14 && up > 1.5) c.charge = 0.5;
  _t.copy(_d); const off = look(_t); if (!wall && off < 0.6) { c.move[1] = clamp((flat - side) * WHEEL.close, 0.12, 1); }
}
