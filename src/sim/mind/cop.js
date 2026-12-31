// The mind of a man who fights on his feet: a policeman in a chase (chase.js), and the one who waits on a roof (games.js, roofThink). They share onFoot, how the fight itself goes. A policeman runs at the one he is after, over what is low, up a rope over what is high and off the edge of what he is on. Like every mind it writes a command and touches nothing else.
import { carryPace } from '../run.js';
import { R, EYE, V3, clamp } from '../constants.js';
import { W } from '../ctx.js';
import { los } from '../physics.js';
import { ropeOn, pickAnchor, canLine } from '../line.js';
import { CHASE, copPace, quarry } from '../chase.js';
import { WAYS8, CELL, N, cellAt, cellPos, stepCost } from '../ways.js';
import { gamePlayer, inGame, markOf, onSpot, homeOf } from '../games.js';
import { isActive } from '../combat.js';
import { swingFight, swingLevel } from './sword.js';

// ahead: squares of the way he looks along. far: metres before a wall that he sends his rope up it, tall walls from farther. most: seconds one rope is held. off: metres he keeps from the next man
// fight: metres inside which, while he has his sword, they go at him with the rod; step: how near they come for it
// ring: metres from him at which the ones whose turn it is not wait, round: how hard they walk round him there (a share of the sideways key)
const COP = { fight: 5, step: 1.7, ahead: 9, far: [5, 20], most: 6, off: 3.2, direct: 14, ring: 4, round: 0.35, car: [3.4, 7] };
const _to = V3(), _p = V3(), _e = V3(), _d = V3();
export const look = (s, c, x, y, z) => { const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-6) return; c.aim[0] = x / l; c.aim[1] = y / l; c.aim[2] = z / l; };
// the body stands upright and faces the way he looks over the ground (a command's q is a camera's, looking along -Z)
export function stand(c) { const x = c.aim[0], z = c.aim[2], l = Math.sqrt(x * x + z * z); if (l < 1e-6) return; const cos = -z / l, w = Math.sqrt(Math.max(0, (1 + cos) / 2)), y = Math.sqrt(Math.max(0, (1 - cos) / 2)); c.q[0] = 0; c.q[1] = x > 0 ? -y : y; c.q[2] = 0; c.q[3] = w; }

/* The fight on foot, for one whose foe `me` has a sword and is on his level. Between two cuts he keeps out of reach and goes round; he comes in when he has rested, or at once when the other's cut is spent; from a blade on its way he steps back; and his own cut done, he is out again.
   go: whether it is his turn to come in (a policeman's: chase.js, turns). S: the roof he keeps to (a spot's row), or null
   step: how near he comes to cut, metres, and reach: how near you must be for him to press. wide: how far off he keeps between two cuts, for `rest` seconds. round: how hard he goes round you (a share of the sideways key), turns: seconds one way. slip: metres inside which he steps back from a cut on its way, sees: seconds until he has seen it, by level.
   spent: metres inside which he comes in at once after your cut. edge: metres from the roof's edge at which he steers in, and brake: how much before that he no longer sprints at it. en: how far off he stands in the count, home: metres from his mark that are near enough, look: how far off he turns to look at you. cop: a policeman's own level with the sword */
export const FOOT = { step: 1.6, reach: 2.1, wide: 3.2, rest: [0.25, 0.75], round: 0.5, turns: [0.8, 2], slip: 2.8, sees: [0.16, 0.09, 0.05], spent: 4.2, edge: 2.6, brake: 3, en: 4.5, home: 0.5, look: 45, cop: 2 };
const _go = V3(), between = ([a, b]) => a + (b - a) * W.rng();
// the keys that take him along _go over the ground, as he faces now
function keysTo(c) { const f = Math.sqrt(c.aim[0] * c.aim[0] + c.aim[2] * c.aim[2]) || 1, fx = c.aim[0] / f, fz = c.aim[2] / f; let r = _go.z * fx - _go.x * fz, a = _go.x * fx + _go.z * fz; const l = Math.sqrt(r * r + a * a); if (l > 1) { r /= l; a /= l; } c.move[0] = r; c.move[1] = a; }
// nothing asked for: what a thought begins with
export function blank(s) { const c = s.ai.cmd; c.move[0] = c.move[1] = 0; c.grab = c.both = c.tuck = c.trim = c.autoCatch = c.guard = c.fire = c.slash = c.thrust = c.sprint = false; c.push = null; c.charge = 0; c.line = 0; s.ai.keysOut = false; s.ai.target = null; }
function inFromEdge(s, c, S) {
  const dx = s.pos.x - S.at[0], dz = s.pos.z - S.at[2], ex = Math.abs(dx) - S.half[0] + FOOT.edge, ez = Math.abs(dz) - S.half[1] + FOOT.edge;
  if (ex > -FOOT.brake && s.vel.x * dx > 0 || ez > -FOOT.brake && s.vel.z * dz > 0) c.sprint = false; // (at a sprint he would run on over it)
  if (ex > 0) { if (_go.x * dx > 0) { _go.x = 0; c.sprint = false; } _go.x -= Math.sign(dx) * ex / FOOT.edge; } if (ez > 0) { if (_go.z * dz > 0) { _go.z = 0; c.sprint = false; } _go.z -= Math.sign(dz) * ez / FOOT.edge; }
}
export function onFoot(s, me, go, S) {
  const c = s.ai.cmd, a = s.ai, x = me.pos.x - s.pos.x, z = me.pos.z - s.pos.z, flat = Math.sqrt(x * x + z * z) || 1e-6; look(s, c, x, me.pos.y - s.pos.y, z); stand(c); a.target = me;
  if (s.arc) a.cutAt = s.arc.t0; else if (a.cutAt != null) { a.cutAt = null; a.restT = W.time + between(S && S.sides ? TEAM.rest : FOOT.rest); }
  if (!(W.time < a.sideT)) { a.sideT = W.time + between(FOOT.turns); a.side = W.rng() < 0.5 ? -1 : 1; }
  // the other's cut: seen, he slips back from it; over, it is the time to come in
  const cut = me.arc; if (cut) { if (a.sawT0 !== cut.t0) { a.sawT0 = cut.t0; a.sawT = W.time + FOOT.sees[swingLevel(s)]; } a.spentT = W.time + 0.35; } else if (W.time < a.spentT && flat < FOOT.spent && !(S && S.sides)) a.restT = 0;
  const slip = !!cut && !s.arc && W.time >= a.sawT && flat < FOOT.slip, rest = !go || W.time < a.restT;
  const want = slip ? 9 : rest ? FOOT.wide : FOOT.step, k = clamp((flat - want) * 1.5, -1, 1) / flat, t = flat < 6 ? FOOT.round * (rest || slip ? 1 : 0.5) * a.side / flat : 0;
  _go.set(x * k - z * t, 0, z * k + x * t); c.sprint = flat > FOOT.wide + 1 || !rest && !slip && flat > 2.4; if (S) { if (S.sides) spread(s); inFromEdge(s, c, S); } keysTo(c);
  // the sword, with the real swing's own timing; the keys that sweep it are its own for as long as they are out. (While he keeps off he only guards and answers: a reach of nothing)
  const mx = c.move[0], my = c.move[1]; a.reach = rest || slip ? 0 : FOOT.reach; swingFight(s); if (!c.slash && !a.keysOut) { c.move[0] = mx; c.move[1] = my; }
}
// whom a man of a team goes for: the nearest, but rather one nobody of his own is on, and the one he is on already before another; and whether it is his turn to come in: one at a time on one man, the others stand off round him
const TEAM = { each: 4, keep: 2, most: 1, off: 1.8, rest: [1.2, 3] };
function pickFoe(s, S) {
  let best = null, bd = Infinity; for (const o of W.soldiers) { if (o.army.side === s.army.side || !inGame(o) || !isActive(o) || o.gone || !onSpot(o, S)) continue; let d = o.pos.distanceTo(s.pos) - (s.ai.foe === o.id ? TEAM.keep : 0);
    for (const m of W.soldiers) if (m !== s && m.gamer && m.gamer.spot === S && m.army === s.army && isActive(m) && m.ai.foe === o.id) d += TEAM.each; if (d < bd) { bd = d; best = o; } }
  s.ai.foe = best ? best.id : null; return best;
}
const turnOf = (s, foe, S) => { const d = s.pos.distanceTo(foe.pos); let n = 0; for (const m of W.soldiers) if (m !== s && m.gamer && m.gamer.spot === S && m.army === s.army && isActive(m) && m.ai.foe === foe.id) { const e = m.pos.distanceTo(foe.pos); if (e < d || e === d && m.id < s.id) n++; } return n < TEAM.most; };
// (a little away from the next of his own)
function spread(s) { for (const m of W.soldiers) { if (m === s || m.army !== s.army || !isActive(m) || m.gone) continue; const x = s.pos.x - m.pos.x, z = s.pos.z - m.pos.z, d = Math.sqrt(x * x + z * z); if (d < TEAM.off && d > 1e-3) { const k = 0.7 * (1 - d / TEAM.off) / d; _go.x += x * k; _go.z += z * k; } } }
// one who waits on a roof (games.js): at his mark until you step into the ring, then at a sword's distance for the count, then the fight
export function roofThink(s) {
  const c = s.ai.cmd, a = s.ai, G = W.games, S = s.gamer.spot, on = inGame(s), team = !!S.sides, me = gamePlayer(W, s);
  blank(s); if (!me || !isActive(s)) return;
  if (a.gameT !== G.t) { a.gameT = G.t; a.restT = W.time + between(team ? TEAM.rest : FOOT.rest); } // (a breath as it starts)
  const fight = on && G.phase === 'fight', foe = !fight ? null : team ? pickFoe(s, S) : isActive(me) && onSpot(me, S) ? me : null; if (!fight) a.foe = null;
  if (foe) { onFoot(s, foe, !team || turnOf(s, foe, S), S); return; }
  const x = me.pos.x - s.pos.x, z = me.pos.z - s.pos.z, flat = Math.sqrt(x * x + z * z) || 1e-6, across = team && (on || s.army === me.army); // (a team looks at the other one, and yours always)
  if (across) { const k = s.army.side ? 1 : -1; if (S.homes) look(s, c, -k, 0, 0); else look(s, c, 0, 0, k); } else if (flat < FOOT.look) look(s, c, x, me.pos.y - s.pos.y, z); else look(s, c, 0, 0, 1); stand(c); _go.set(0, 0, 0);
  if (!team && on && G.phase === 'count' && onSpot(me, S)) { const d = flat - FOOT.en; if (Math.abs(d) > 0.4) { const k = clamp(d, -1, 1) / flat; _go.set(x * k, 0, z * k); } }
  else { const m = fight && !team ? null : markOf(s), hx = S.at[0] + (m ? m[0] : 0) - s.pos.x, hz = S.at[2] + (m ? m[1] : 0) - s.pos.z, d = Math.sqrt(hx * hx + hz * hz); if (d > FOOT.home) _go.set(hx / d * 0.7, 0, hz / d * 0.7); }
  inFromEdge(s, c, homeOf(s)); keysTo(c);
}

// The way over a city, for the police and for the men who run with a flag: to where `cost` (ways.js) leads, over what is low, up a rope over what is high and off the edge of what he is on.
// m: what he remembers of it: { rope, side, since, to, top, wait }. Both say whether his hands are busy with it
export const newWay = side => ({ rope: 0, side, since: 0, to: V3(), top: 0, wait: 0 });
export function climbing(s, m) {
  const c = s.ai.cmd, feet = s.pos.y - R;
  // on the rope: wound in, his face to the wall, until the edge has him or he is over it
  if (m.rope) {
    const l = ropeOn(s, m.side), up = feet > m.top + 0.3, tired = W.time - m.since > COP.most;
    look(s, c, m.to.x - s.pos.x, 0.1, m.to.z - s.pos.z); stand(c); c.move[1] = 1;
    if (!l && W.time - m.since > 0.1 || up || tired || s.ledge) { m.rope = 0; m.wait = W.time + (s.ledge || up ? 0 : 0.12); } else c.line = m.side;
    return true;
  }
  if (s.ledge) { look(s, c, m.to.x - s.pos.x, 0, m.to.z - s.pos.z); stand(c); c.move[1] = 1; return true; }
  return false;
}
// me: the one, or the thing, he is after ({ pos, vel }). mates: whom he keeps off a little. pace: how hard he runs
export function walkWay(s, m, cost, me, mates, pace) {
  const c = s.ai.cmd, K = W.ways, feet = s.pos.y - R, own = cellAt(s.pos), ground = !!s.contact && s.contact.n.y >= 0.7;
  _to.subVectors(me.pos, s.pos); const flat = Math.sqrt(_to.x * _to.x + _to.z * _to.z);
  // near him and on his level: straight at him, a little ahead of him
  let wall = -Infinity, wx = 0, wz = 0, foot = 0; const dy = me.pos.y - s.pos.y;
  if (flat < COP.direct && Math.abs(dy) < 2.6 && los(s.pos, me.pos)) { const t = Math.min(0.5, flat / 14); _to.set(me.pos.x + me.vel.x * t, 0, me.pos.z + me.vel.z * t); }
  else {
    // along the way: as far as it is one straight run, or to the wall it goes up. (Beside a wall his square may be the wall's own: then the lowest beside it is where he is)
    let at = own, h = K.h[own]; if (h > feet + 1.5) { let low = Infinity; for (const [dx, dz] of WAYS8) { const i = own % N + dx, j = Math.floor(own / N) + dz; if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = i + N * j; if (K.h[o] <= feet + 1.5 && cost[o] < low) { low = cost[o]; at = o; h = K.h[o]; } } }
    _to.copy(s.pos); let straight = true;
    for (let n = 0; n < COP.ahead; n++) {
      const x = at % N, z = (at - x) / N; let next = -1, bc = Infinity;
      for (const [dx, dz] of WAYS8) { const i = x + dx, j = z + dz; if (i < 0 || j < 0 || i >= N || j >= N) continue; const o = i + N * j; if (dx && dz) { const most = Math.max(K.h[o], K.h[at]) + 0.6; if (K.h[i + N * z] > most || K.h[x + N * j] > most || Math.abs(K.h[o] - K.h[at]) > 2.1) continue; } const v = cost[o] + stepCost(K.h[at], K.h[o], dx && dz ? CELL * 1.4142 : CELL); if (v < bc) { bc = v; next = o; } }
      if (next < 0 || cost[next] >= cost[at] && n) break;
      if (K.h[next] - K.h[at] > 2.1) { wall = K.h[next]; foot = K.h[at]; wx = next % N - x; wz = Math.floor(next / N) - z; cellPos(at, _p); _p.x += wx * CELL / 2; _p.z += wz * CELL / 2; if (straight || !n) _to.copy(_p); break; }
      cellPos(next, _p); _p.y = s.pos.y;
      // (the way bends where he could not run straight to it)
      if (straight && n && Math.abs(K.h[next] - K.h[own]) < 2.1 && !los(_e.set(s.pos.x, Math.max(s.pos.y, K.h[next] + R), s.pos.z), _d.set(_p.x, Math.max(s.pos.y, K.h[next] + R), _p.z))) straight = false;
      if (straight) _to.copy(_p); else if (n > 2) break; at = next;
    }
  }
  const gx = _to.x - s.pos.x, gz = _to.z - s.pos.z, gl = Math.sqrt(gx * gx + gz * gz);
  // up: a rope to just under the top, over the place where the way meets the wall
  if (wall > feet + 2 && gl < COP.far[1] && W.time >= m.wait && canLine(s) && !s.line) {
    const near = gl < COP.far[0] + (wall - foot) * 0.15;
    if (near || !ground) { _e.copy(s.pos).addScaledVector(s.up, EYE); m.side = -m.side; const face = _d.set(_p.x + wx * 1.2, 0, _p.z + wz * 1.2);
      let hit = null; for (const y of [Math.min(wall - 0.5, _e.y + 50), Math.min(wall - 1.6, _e.y + 40), Math.min(wall - 3, _e.y + 25), s.pos.y + EYE]) { look(s, c, face.x - _e.x, y - _e.y, face.z - _e.z); s.aim.fromArray(c.aim); const a = pickAnchor(s, W, 0, m.side); if (a && !a.body && a.at.y > s.pos.y + 1.5 && Math.abs(a.at.x - _p.x) + Math.abs(a.at.z - _p.z) < 6) { hit = a; break; } }
      if (hit) { stand(c); c.line = m.side; c.move[1] = 1; m.rope = 1; m.since = W.time; m.to.set(_p.x + wx * 3, 0, _p.z + wz * 3); m.top = wall; return true; } m.wait = W.time + 0.15; }
  }
  let x = gx, z = gz; if (gl > 1e-3) { x /= gl; z /= gl; }
  // not all in one place: a little away from the next man
  if (flat > 5) for (const o of mates) { if (o === s || !o.cop && !o.gamer) continue; const ox = s.pos.x - o.pos.x, oz = s.pos.z - o.pos.z, d = Math.sqrt(ox * ox + oz * oz); if (d < COP.off && d > 1e-3 && Math.abs(o.pos.y - s.pos.y) < 3) { const k = 0.5 * (1 - d / COP.off) / d; x += ox * k; z += oz * k; } }
  // a car that stands in his way is on no map (ways.js): round it, on the side he is on already
  const C = W.car; if (C && C.vel.lengthSq() < 1 && Math.abs(C.pos.y - s.pos.y) < 2) { const ox = C.pos.x - s.pos.x, oz = C.pos.z - s.pos.z, d = Math.sqrt(ox * ox + oz * oz), l = Math.sqrt(x * x + z * z) || 1, on = (ox * x + oz * z) / l, by = (x * oz - z * ox) / l;
    if (on > 0 && d < COP.car[1] && d < flat && Math.abs(by) < COP.car[0]) { const k = by > 0 ? 1 : -1, out = d < COP.car[0] ? 0.35 : 0; x = k * oz / d - out * ox / d; z = -k * ox / d - out * oz / d; } }
  look(s, c, x, 0, z); stand(c); c.sprint = true; c.move[1] = pace;
  return false;
}

export function copThink(s, dt) {
  const c = s.ai.cmd, C = W.chase, m = s.cop, K = W.ways, me = quarry(s); if (s.inmate) return;
  c.move[0] = c.move[1] = 0; c.grab = c.both = c.tuck = c.trim = c.autoCatch = c.guard = c.fire = c.slash = c.thrust = c.sprint = false; c.push = null; c.charge = 0; c.line = 0; s.ai.keysOut = false; s.ai.target = me;
  if (!m || !me) return;
  if (W.time < m.downT) { look(s, c, me.pos.x - s.pos.x, 0, me.pos.z - s.pos.z); stand(c); return; } // (thrown off him, he is on the ground: chase.js)
  _to.subVectors(me.pos, s.pos); const flat = Math.sqrt(_to.x * _to.x + _to.z * _to.z);
  if (C.phase === 'caught' && (m.beat || m.kneel) && C.holders.includes(s)) { look(s, c, _to.x, m.eye ? -0.35 : _to.y - (me.prone ? 0.75 : 0.25), _to.z); stand(c); c.tuck = !!m.kneel; if (W.tick - m.swing < 3) c.slash = true; if (W.tick === m.boot) c.kick = 1; return; } // (on him: a knee, a rod, a boot, or his face before his)
  if (C.phase === 'caught' && C.stage !== 'hold' && C.holders && C.holders.includes(s)) return; // (he walks the caught man: chase.js turns him the way they go)
  if (C.phase === 'jail' && (m.beat || m.film)) { c.tuck = !!m.kneel; look(s, c, _to.x, m.eye ? -0.35 : m.beat ? _to.y - (me.prone ? 0.75 : 0.25) : me.prone ? _to.y - 0.6 : _to.y, _to.z); stand(c); if (m.beat && W.tick - m.swing < 3) c.slash = true; if (m.beat && W.tick === m.boot) c.kick = 1; return; } /* (down, he is on the floor: the rod comes down on him there, and a boot) */ /* (the one who films only looks at him: the page puts a phone before his face) */ // (in the cell with him: chase.js says when his rod comes down, and one of them only films)
  if (C.phase !== 'run' || m.walk) { const v = s.vel; if (v.x * v.x + v.z * v.z > 0.04) look(s, c, v.x, 0, v.z); else look(s, c, _to.x, 0, _to.z); stand(c); return; } // (he is walked, or stands and watches: chase.js moves him)
  if (!K || !K.ready) return; // (the ways are for the street only: in the cell he looks and strikes without them, and a world begun there never makes them)
  const own = cellAt(s.pos);
  if (K.cost[own] < m.best - 0.5) { m.best = K.cost[own]; m.bestT = W.time; } else if (K.cost[own] < 3 || K.cost[own] > m.best + 3) { m.best = K.cost[own]; m.bestT = W.time; }
  if (climbing(s, m)) return;
  // he has his sword: the rod, swung as a sword is, with the real swing's own timing (sword.js). One that lands knocks the sword out of his hand
  // (one or two at a time, chase.js's turns: the others stand off round him, facing him, and walk round)
  if (W.footwork && me.blade && flat < COP.fight && Math.abs(me.pos.y - s.pos.y) < 2.2) { s.ai.level = FOOT.cop; onFoot(s, me, m.go, null); return; }
  if (me.blade && flat < COP.fight && Math.abs(me.pos.y - s.pos.y) < 2.2 && !m.go) { look(s, c, _to.x, _to.y, _to.z); stand(c); c.move[1] = Math.max(-1, Math.min(1, (flat - COP.ring) * 1.5)); c.move[0] = m.side * COP.round; return; }
  if (me.blade && flat < COP.fight && Math.abs(me.pos.y - s.pos.y) < 2.2) { look(s, c, _to.x, _to.y, _to.z); stand(c); const my = Math.max(-0.5, Math.min(1, (flat - COP.step) * 1.5)); c.move[1] = my; c.sprint = flat > 3; s.ai.reach = 2.15; swingFight(s); if (!c.slash && !s.ai.keysOut) { c.move[0] = 0; c.move[1] = my; } return; }
  if (walkWay(s, m, K.cost, me, C.cops, copPace() * Math.max(1, carryPace(me)) / carryPace(s))) return; // (their pace is a share of his sprint as he runs it now: a man with free hands is run after faster, and a gun in his hands does not slow them)
  // his hands go out for him
  const dy = me.pos.y - s.pos.y; if (flat < 4 && Math.abs(dy) < 3) look(s, c, me.pos.x - s.pos.x, dy, me.pos.z - s.pos.z);
}
