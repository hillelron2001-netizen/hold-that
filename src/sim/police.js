/* Police anywhere: a policeman more, put into any battle of your own at any moment (sandbox.js, the op 'cop').
   In a chase he joins the ones there (chase.js, chaseMore). Everywhere else he is one of W.police: a bot of an army of their own, on the side against whoever asked, with a sword that is drawn as a rod. He thinks as any bot of that room does, but the
   players are all he sees (mind/sense.js, enemyList), and his first blow takes the sword out of a player's hand instead of freezing him (rod): the next one freezes, as anybody's would.
   Somebody can be tagged (tagFor, W.wanted: his id): every policeman goes after him and nobody else, whichever side he is on, for theirs is always the other one. With nobody tagged, or while he is out, they are after the players again.
   A world nobody asks in has no W.police, and plays and hashes as it always did */
import { R, EYE, V3, dcos, dsin } from './constants.js';
import { W, emit, rand } from './ctx.js';
import { makeArmy, makeSoldier } from './world.js';
import { issueLoadout } from './weapons.js';
import { faceBody, initOrders } from './ai.js';
import { isActive, lowerGuard } from './combat.js';
import { los, rayEnv } from './physics.js';
import { knockBlade } from './blade.js';
import { POLICE, chaseMore } from './chase.js';

/* most: how many there are at once, the chase's own among them (chaseplay.js draws that many). near, far: metres from him that one comes in at. drop: metres down to something to stand on, where there is weight, that it is first looked for within.
   lost: metres from every player beyond which, where there is weight, one that stays there `wait` seconds comes in again near one. reel: seconds a rod's blow takes his hands */
export const COPS = { most: 32, near: 9, far: 18, drop: 8, lost: 50, wait: 6, reel: 0.7 };
const _a = V3(), _b = V3(), _d = V3(), DOWN = V3(0, -1, 0);

// a place near him with nothing between: before him first, then anywhere round him, nearer each time; where there is weight, on whatever is under it
function placeNear(s, me) {
  const heavy = W.gravity > 0; let ok = false, fx = me.aim.x, fz = me.aim.z; const fl = Math.sqrt(fx * fx + fz * fz); if (fl > 1e-3) { fx /= fl; fz /= fl; } else { fx = 0; fz = -1; }
  for (let i = 0; i < 60 && !ok; i++) {
    const d = (COPS.near + rand(COPS.far - COPS.near)) * (1 - i / 80), a = (rand() * 2 - 1) * (i < 20 ? 0.6 : Math.PI), c = dcos(a), n = dsin(a); _d.set(fx * c - fz * n, heavy ? 0 : (rand() * 2 - 1) * 0.5, fx * n + fz * c).normalize();
    _b.copy(me.pos); if (heavy) _b.y += EYE; _a.copy(_b).addScaledVector(_d, d + 1.5); if (!los(_b, _a)) continue; _a.copy(_b).addScaledVector(_d, d);
    if (heavy) { let y = _a.y - rayEnv(_a, DOWN); if (W.groundAt) y = Math.max(y, W.groundAt(_a.x, _a.z)); if (i < 40 && _a.y - y > COPS.drop) continue; _a.y = y + R + 0.02; }
    ok = Number.isFinite(_a.y);
  }
  if (!ok) _a.copy(me.pos).addScaledVector(me.fwd, 2 * R + 0.3); // (no room anywhere: right beside him)
  s.pos.copy(_a); s.vel.set(0, 0, 0); s.contact = null; s.crawl = null; s.grab = true; s.home = s.pos.clone(); s.ai.think = 0; s.farT = W.time; faceBody(s);
}
const inRoom = s => !s.gone && !s.dormant;
export const copsNow = w => (w.chase ? w.chase.cops : w.police || []).filter(inRoom).length;
const playerNear = s => { let best = null, bd = Infinity; for (const p of W.pilots) { const o = p.soldier; if (!o || o.gone || o.army.side === s.army.side) continue; const d = o.pos.distanceToSquared(s.pos); if (d < bd) { bd = d; best = o; } } return best; };

// the one they are all after, while he is up
export const wantedNow = w => { const s = w.wanted == null ? null : w.soldiers[w.wanted]; return s && !s.gone && isActive(s) ? s : null; };
const sideWith = side => { for (const a of W.armies) if (a.police && a.side !== side) a.side = side; W.enemyCache.clear(); for (const s of W.police || []) { s.ai.target = null; s.ai.goal = null; s.ai.think = 0; s.farT = W.time; } };
// id: who they go after from now on (null: the player who asks). Returns why not, or null
export function tagFor(p, id) {
  const me = p ? p.soldier : W.pilots[0] && W.pilots[0].soldier, s = id == null ? null : W.soldiers[id]; if (!me) return 'Nobody to go after';
  if (id != null && (!s || s.gone || s.dormant || s.orb || s.police || s.cop || s.inmate)) return 'They cannot go after that one';
  if (!s) { delete W.wanted; if (!W.chase) sideWith(1 - me.army.side); return null; }
  W.wanted = s.id; if (W.chase) return null; sideWith(1 - s.army.side); return copsNow(W) ? null : addCop(p); // (nobody there to send: one comes)
}
// one more, for the player who asked (or the first there is). Returns why not, or null
export function addCop(p) {
  const me = p ? p.soldier : W.pilots[0] ? W.pilots[0].soldier : null; if (!me) return 'Nobody to go after';
  if (W.chase) return copsNow(W) >= COPS.most ? 'No more fit in here' : chaseMore(p ? p.id : 0);
  const L = W.police || (W.police = []); if (copsNow(W) >= COPS.most) return 'No more fit in here';
  const to = wantedNow(W) || me, side = 1 - to.army.side; let a = W.armies.find(x => x.police); if (!a) { a = makeArmy(W, POLICE, W.armies.length, side, 'sandbox'); a.police = true; initOrders(a); }
  const s = makeSoldier(W, a, 0, a.soldiers.length); s.police = true; s.sbxBot = true; s.backAt = null; (W.ownArms || (W.ownArms = {}))[s.id] = { arms: 'blades', hand: 'blade' }; issueLoadout(s, W);
  if (a.side !== side) sideWith(side); placeNear(s, to); a.soldiers.push(s); a.toons[0].push(s); W.soldiers.push(s); L.push(s); W.enemyCache.clear(); return null; // (who everybody's enemies are is kept from one tick to the next: he is one now)
}
// a rod's blow on a player with a sword in his hand (combat.freezePart sends it here): out of it, and his hands gone for a moment. True: that was all of it
export function rod(o, by) {
  if (o.pilot == null || o.full || !o.blade || o.hand !== 'blade' || o.stowed || o.shieldT > W.time) return false;
  _a.subVectors(o.pos, by.pos); if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0); _a.normalize(); lowerGuard(o); knockBlade(o, _a);
  o.staggerT = Math.max(o.staggerT, W.time + COPS.reel); o.slashCd = Math.max(o.slashCd, COPS.reel); o.vel.addScaledVector(_a, W.gravity > 0 ? 3 : 1.6);
  emit('chase', { what: 'shock', id: o.id, by: by.id, disarmed: true, at: o.pos.toArray() }); return true;
}
// (every tick) where there is weight one he has left far behind comes in again near him
export function policeStep() {
  if (!(W.gravity > 0)) return;
  for (const s of W.police) { if (!inRoom(s) || !isActive(s) || s.pin) continue; const me = wantedNow(W) || playerNear(s); if (!me || !isActive(me) || me.pos.distanceTo(s.pos) < COPS.lost) { s.farT = W.time; continue; } if (W.time - s.farT > COPS.wait) placeNear(s, me); }
}
