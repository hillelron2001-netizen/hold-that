/* Whoever is far from every player rests (a world on a map as wide as a city, REST.maps): he has no thought, no keys, and once he stands still not even a body to move. He is where he was, can be seen and can be hit; a push, a hit or a player who comes nearer wakes him.
   Not one who is in the game that is on, nor a policeman while they are after somebody: those are wanted where they are.
   s.far: he does not think. s.rest: he does not move either */
import { W } from './ctx.js';
import { noMove } from './mind/steer.js';
import { isActive } from './combat.js';
import { inGame } from './games.js';

// off: metres from the nearest player past which he rests, back: inside which he is awake again (they differ, so that nobody blinks at the line). every: ticks between two looks at how far he is; still: m/s under which he stands
export const REST = { maps: ['opencity'], off: 150, back: 130, every: 15, still: 0.05 };
export const restsOn = map => REST.maps.includes(map);
const near2 = s => { let d = Infinity; for (const p of W.pilots) if (p && p.soldier) d = Math.min(d, p.soldier.pos.distanceToSquared(s.pos)); return d; };
const wanted = s => s.pilot != null || s.drives || s.heldBy || s.hold || s.nabbed || s.carry || !isActive(s) || !!W.games && !!s.gamer && inGame(s) || !!s.cop && !!W.chase && W.chase.phase !== 'free';
const quiet = c => { noMove(c); c.fire = c.slash = c.thrust = c.guard = c.sprint = c.tuck = false; c.push = null; c.charge = 0; c.line = 0; };
// at the start of a tick
export function restStep() {
  for (const s of W.soldiers) {
    if (wanted(s)) { s.far = s.rest = false; continue; }
    if ((W.tick + s.id) % REST.every === 0) { const m = s.far ? REST.back : REST.off, was = s.far; s.far = near2(s) > m * m; if (s.far && !was) quiet(s.ai.cmd); }
    s.rest = !!s.far && !!s.contact && !s.arc && !s.line && !s.line2 && s.vel.lengthSq() < REST.still * REST.still;
  }
}
