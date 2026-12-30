// What two players can play, on one machine or on two, with no DOM in it: which games there are, the rooms each is played in, whether they are on one side or against each other, and the battle a choice starts. The start card (duo.js) shows it; test/duoplan.test.mjs loads it
import { MODE_IDS, modeFacts, startPlan, swordDuel, teamSize } from './setupscreen.js';
import { ROOM_IDS } from './chooser.js';

// the police, the city and the Playground are scenes made for two (src/sim/scenes.js); the sword duel is the title's own; the rest are the cards of Modes
export const SCENES_FOR_TWO = { police: 'pair', city: 'paircity', roofs: 'pairroofs', ride: 'ride', playground: 'pairfree' };
export const GAMES = ['police', 'sword', ...MODE_IDS, 'playground', 'city', 'roofs', 'ride'];
// where the two can be against each other, and which of the two ways such a game opens with
const APART = ['sword', 'hull', 'duel', 'tdm', 'ctf'];
export const canFight = game => APART.includes(game);
// the rooms a game leaves to choose: none where it has one of its own
export function roomsFor(game) { if (!MODE_IDS.includes(game)) return []; const f = modeFacts(game); return f.room ? [] : f.rooms || ROOM_IDS; }
const DUELS = ['sword', 'duel'];
// a stored choice as one of today's. A duel begins against each other, anything else together; a room the game is not played in becomes its first
export function cleanPlay(p) {
  const game = p && GAMES.includes(p.game) ? p.game : 'police', rooms = roomsFor(game);
  return { game, room: p && rooms.includes(p.room) ? p.room : rooms[0] ?? null, versus: canFight(game) && (p && typeof p.versus === 'boolean' ? p.versus : DUELS.includes(game)) };
}
export const stepIn = (list, cur, d) => list[(list.indexOf(cur) + d + list.length) % list.length];
/* what both halves start: { scene } or { battle, opts }. opts.duo is what the world of two needs over a player's own battle (createWorld's names): a seat each, a seed, and how many a side.
   set: what Modes keeps (bodies, nades, mines, teams), so a battle for two is the one set up there. The sizes are said by side here, never by who asks: the halves sit on different sides and must build one world.
   A duel together is two against two */
export function duoPlan(play, set = {}, seed = 1) {
  const p = cleanPlay(play); if (SCENES_FOR_TWO[p.game]) return { scene: SCENES_FOR_TWO[p.game] };
  const { battle, opts } = p.game === 'sword' ? swordDuel() : startPlan({ mode: p.game, side: 0 }, set.bodies ?? null, set.nades === true, set.mines === true), { team, side, ...own } = opts, T = set.teams || [null, null];
  const size = DUELS.includes(p.game) ? (p.versus ? [1, 1] : [2, 2]) : modeFacts(p.game).sized ? [teamSize(T[0]), teamSize(T[1])] : null;
  return { battle, opts: { ...own, duo: { seats: p.versus ? [0, 1] : [0, 0], seed, ...(p.room ? { map: p.room } : {}), ...(size ? { team: size } : {}) } } };
}
