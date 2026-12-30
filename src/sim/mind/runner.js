// The mind of a man in Capture the Flag over a city (games.js): he runs for their flag and home with it, goes after whoever has his own, or keeps his tower. How he gets about is the police's way over a city, and how he fights is their fight on foot (cop.js); only what he wants is here. Like every mind it writes a command and touches nothing else.
import { V3 } from '../constants.js';
import { W } from '../ctx.js';
import { isActive } from '../combat.js';
import { flagsOn, homeOf, inGame, wayHome, wayFlag } from '../games.js';
import { cellAt } from '../ways.js';
import { blank, climbing, look, newWay, onFoot, stand, walkWay } from './cop.js';

// fight: metres at which one on his level is fought, keep: the same for the one who keeps the tower. level: how far over or under him is still his level. near: metres from their flag at which he goes for it, whoever stands there. hit: metres at which he who has the flag strikes with it
// post: metres from his flag that he who keeps it stands, on the side they come from. with: metres he stays from a man of his own who has the flag. chase: how many go after his own flag, besides the one who keeps it
const RUN = { fight: 4.5, keep: 12, level: 2.2, near: 5, hit: 2.4, post: 5, with: 4, chase: 1 };
const _still = V3(), _at = { pos: V3(), vel: _still };
export const runsFor = s => W.flags && flagsOn(W) && s.gamer.spot === W.games.spot;
const wayOf = name => { const F = W.ways && W.ways.to && W.ways.to[name]; return F && F.ready ? F.cost : null; };
const mates = s => W.soldiers.filter(m => m.army === s.army && m.gamer && m.gamer.spot === s.gamer.spot && !m.gone);
const keeper = s => s.gamer.k === s.gamer.spot.men - 1;
// to where their flag, or his own, is now
const toFlag = f => wayOf(f.state === 'home' ? wayHome(f.side) : wayFlag(f.side));
function foeNear(s, far) { let best = null, bd = far; for (const o of W.soldiers) { if (o.army === s.army || o.gone || !isActive(o) || !inGame(o) || Math.abs(o.pos.y - s.pos.y) > RUN.level) continue; const d = o.pos.distanceTo(s.pos) - (o.carry ? 3 : 0); if (d < bd) { bd = d; best = o; } } return best; }
// is he one of those who go after his own flag? The one who keeps it, and the nearest of the others by the way there; all of them once a man of his own has theirs
function after(s, mine, theirs, all, cost) {
  if (keeper(s) || theirs.state === 'carried') return true; if (!cost) return false;
  const own = cost[cellAt(s.pos)]; let n = 0; for (const m of all) if (m !== s && !keeper(m) && isActive(m)) { const v = cost[cellAt(m.pos)]; if (v < own || v === own && m.id < s.id) n++; } return n < RUN.chase;
}
export function flagThink(s) {
  const a = s.ai, c = a.cmd; blank(s); if (!isActive(s)) return;
  const m = a.way || (a.way = newWay(s.gamer.k % 2 ? 1 : -1)), side = s.army.side, mine = W.flags[side], theirs = W.flags[1 - side], all = mates(s);
  if (climbing(s, m)) return;
  const go = (cost, thing) => { if (cost) walkWay(s, m, cost, thing, all, 1); };
  if (s.carry) {
    const f = foeNear(s, RUN.hit); if (f && s.slashCd <= 0) { look(s, c, f.pos.x - s.pos.x, f.pos.y - s.pos.y, f.pos.z - s.pos.z); stand(c); c.move[1] = 1; c.slash = true; return; }
    go(wayOf(wayHome(side)), _at0(mine.home)); if (mine.state !== 'home' && s.pos.distanceTo(mine.home) < 3) { c.move[1] = 0; c.sprint = false; } return;
  }
  const lost = mine.state !== 'home', back = lost ? toFlag(mine) : null, hunt = lost && after(s, mine, theirs, all, back), home = homeOf(s);
  // the one in his way, or the one he is after
  const on = Math.abs(s.pos.x - home.at[0]) < home.half[0] + 1 && Math.abs(s.pos.z - home.at[2]) < home.half[1] + 1 && Math.abs(s.pos.y - home.at[1]) < RUN.level, keep = keeper(s) && !lost;
  const grab = !hunt && !keep && theirs.state !== 'carried' && s.pos.distanceTo(theirs.pos) < RUN.near, pick = lost && mine.state === 'loose' && s.pos.distanceTo(mine.pos) < RUN.near;
  const foe = grab || pick ? null : foeNear(s, keep && on ? RUN.keep : RUN.fight);
  if (foe) { if (foe.carry) a.restT = 0; onFoot(s, foe, true, keep && on ? home : null); if (!foe.carry) c.sprint = false; return; } // (two who both sprint in run rings round each other)
  if (hunt) { go(back, mine.carrier || mine); return; }
  if (keep) { _at.pos.set(home.at[0] + (side ? -1 : 1) * RUN.post, home.at[1], home.at[2]); if (!on || s.pos.distanceTo(_at.pos) > 1) { go(wayOf(wayHome(side)), _at); if (on) c.sprint = false; } else { look(s, c, side ? -1 : 1, 0, 0); stand(c); } return; }
  const w = theirs.carrier; if (w && s.pos.distanceTo(w.pos) < RUN.with) { look(s, c, w.vel.x, 0, w.vel.z); stand(c); c.move[1] = 0.5; return; }
  go(toFlag(theirs), w || theirs);
}
function _at0(p) { _at.pos.copy(p); return _at; }
