/* Games that begin where you are: a map has spots (rooftops.js ROOFS.spots), and in a world made with `games: true` a man waits at one. Step into his ring and there is a short count, then you fight, first to `to`; then you are free to go again.
   He is the other side's first soldier, and the score is the world's own. Nobody can be hurt but in a fight. Leave the roof for a few seconds and it is over; knock him off it and the point is yours. Only this file says where the two come back (modes.respawn asks gameHome) */
import { V3 } from './constants.js';
import { W, emit } from './ctx.js';
import { ROOFS } from './rooftops.js';
import { thaw } from './modes.js';
import { isActive } from './combat.js';

// count: seconds before the first blow. over: seconds the result stands before he waits again. off: seconds away from the roof that end it. back: seconds until one who is out is back. fall: metres under the roof at which he is off it. out: metres past its edge that are away from it
export const GAMES = { count: 2, over: 4, off: 5, back: 2, fall: 3, out: 6 };
const SPOTS = { rooftops: ROOFS.spots }, _d = V3();
export const gamesOn = map => Object.hasOwn(SPOTS, map);

// phase: 'wait', 'count', 'fight', 'over'. t: when it began. foe: his id. ready: you have been out of the ring since the last one. offT: seconds you have been away. n: games played
export function startGames(w) {
  const spot = SPOTS[w.map][0], s = w.armies.find(a => a.side === 1).soldiers[0]; if (!s) return;
  w.games = { spot, phase: 'wait', t: 0, foe: s.id, ready: true, offT: 0, n: 0 }; s.gamer = true; stand(s, spot, 1);
}
function stand(s, spot, k) { const [x, z] = spot.marks[k]; s.pos.set(spot.at[0] + x, spot.at[1] + 0.02, spot.at[2] + z); s.vel.set(0, 0, 0); s.grab = true; }
const away = (s, S, more = 0) => Math.abs(s.pos.x - S.at[0]) > S.half[0] + more || Math.abs(s.pos.z - S.at[2]) > S.half[1] + more;
const inRing = (s, S) => { _d.set(s.pos.x - S.at[0], 0, s.pos.z - S.at[2]); return _d.lengthSq() < S.ring * S.ring && Math.abs(s.pos.y - S.at[1]) < 1.5; };
export const gamePlayer = w => { const p = w.pilots.find(q => q && q.soldier && !q.soldier.gone); return p ? p.soldier : null; };
// nobody is hurt but in a fight (combat.freezePart)
export const spared = () => W.games.phase !== 'fight';
// where one of the two comes back in a game: the mark farther from the other. False: not in a game, or not one of them
export function gameHome(s) {
  const G = W.games; if (!G || s.pilot == null && !s.gamer) return false; if (G.phase === 'wait' && !s.gamer) return false;
  const o = s.gamer ? gamePlayer(W) : W.soldiers[G.foe], far = k => { const [x, z] = G.spot.marks[k]; const dx = o ? o.pos.x - G.spot.at[0] - x : k, dz = o ? o.pos.z - G.spot.at[2] - z : 0; return dx * dx + dz * dz; };
  stand(s, G.spot, far(0) > far(1) ? 0 : 1); return true;
}
function phase(G, name, what) { G.phase = name; G.t = W.time; G.offT = 0; if (what) emit('game', { what, spot: G.spot.id, score: [...W.score], to: G.spot.to }); }

export function gamesStep(dt) {
  const G = W.games, S = G.spot, foe = W.soldiers[G.foe], me = gamePlayer(W); if (!me || !foe || foe.gone) return;
  for (const s of [me, foe]) if (s.respawnAt != null && G.phase !== 'wait') s.respawnAt = Math.min(s.respawnAt, W.time + GAMES.back);
  if (G.phase === 'wait') {
    if (!inRing(me, S)) G.ready = true; else if (G.ready && isActive(me) && isActive(foe)) { G.ready = false; W.score[0] = W.score[1] = 0; phase(G, 'count', 'begin'); }
    if (away(foe, S) || foe.pos.y < S.at[1] - GAMES.fall) { if (isActive(foe)) stand(foe, S, 1); }
    return;
  }
  if (G.phase === 'over') { if (W.time - G.t >= GAMES.over) { W.score[0] = W.score[1] = 0; phase(G, 'wait'); } return; }
  // you went away
  G.offT = isActive(me) && (away(me, S, GAMES.out) || me.pos.y < S.at[1] - GAMES.fall) ? G.offT + dt : 0;
  if (G.offT > GAMES.off) { if (foe.outT != null) { thaw(foe); gameHome(foe); } phase(G, 'over', 'left'); return; }
  if (G.phase === 'count') { if (W.time - G.t >= GAMES.count) phase(G, 'fight', 'go'); return; }
  // he fell off: the point is yours, and he is back on his mark
  if (isActive(foe) && foe.pos.y < S.at[1] - GAMES.fall) { thaw(foe); foe.vel.set(0, 0, 0); foe.contact = null; gameHome(foe); W.score[0]++; }
  const [a, b] = W.score; if (a + b === G.n) return; G.n = a + b;
  if (Math.max(a, b) >= S.to) { G.n = 0; phase(G, 'over', a > b ? 'won' : 'lost'); } else emit('game', { what: 'point', spot: S.id, score: [a, b], to: S.to, mine: me.outT == null });
}
export function gamesMix(w, mix) { const G = w.games; mix(-23); mix(['wait', 'count', 'fight', 'over'].indexOf(G.phase)); mix(G.t); mix(G.ready ? 1 : 0); mix(G.offT); mix(G.n); }
