// Which body a room's soldiers are drawn as. No DOM and no WebGL here, so node --test can read it; render.js draws it
import { MAPS, isArenaRoom } from '../sim/index.js';
import { cityRoom } from './citylook.js';

// 'pilot' (pilot.js, the rooms with gravity), 'body' (the suit of the floating rooms: bodies.js and the one figure, models/figure.json) or 'plain'.
// The City and the Playground (citylook.js) have gravity and still draw the regular soldier. round: a glass ball's slate suits (world.round)
export const CITY_BODY = map => !!cityRoom(map);
export const soldierLook = (map, gravity, round) => CITY_BODY(map) ? 'body' : gravity > 0 ? (round ? 'plain' : 'pilot') : !floatingRoom(map) ? 'plain' : 'body';
// the weightless rooms a player can pick. And the dojo, the small white room a fight is tried in, so what is judged there is the game's own look
const floatingRoom = map => Object.prototype.hasOwnProperty.call(MAPS, map) || map === 'dojo' || map === 'cube' || isArenaRoom(map);

// the sword on the back sits behind the suit's pack, not through it (the plain suit's own BACK_* points are at z -0.2)
export const BACK_Z = -0.42;
