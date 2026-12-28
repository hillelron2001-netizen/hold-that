// The grid every room's boxes are found by (src/sim/grid.js): what it answers, and that a battle never knows whether it was asked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, stateHash, bind, nearestSurface, rayEnv, sweepEnv, blockingStar, nearestStar, los, pickAnchor, mulberry, GRID, R, H, HX, HY, V3 } from '../src/sim/index.js';

const withGrid = (off, fn) => { GRID.off = off; try { return fn(); } finally { GRID.off = false; } };
const edgeStars = () => { const out = []; for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) { if ((i + j) % 2) continue; const c = V3(i * 16 + 8, (i - j) * 4, j * 16 + 8), h = V3(8, 8, 8); out.push({ i: out.length, c, h, min: c.clone().sub(h), max: c.clone().add(h) }); } return out; };
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
test('the grid answers every question about the boxes exactly as asking every box does: in every kind of room, on cell edges, along the axes, for rays of no length and sweeps wider than a cell', () => {
  const least = GRID.least, rooms = [[{ map: 'city' }], [{ map: 'playground' }], [{ map: 'sphere' }], [{ map: 'steel', battle: 'tdm' }], [{ map: 'deep', battle: 0, team: 4 }], [{ map: 'steel', battle: 'tdm' }, 'forced'], [{ map: 'steel', battle: 'tdm' }, 'edges']];
  try { for (const [o, how] of rooms) {
    GRID.least = how ? 0 : least; // (forced: the grid even for the steel cube's 17 stars, which would ask them all)
    const w = createWorld({ battle: 'duel', seats: [0], seed: 7, ...o }); bind(w); if (how === 'edges') { w.stars = edgeStars(); w.cover = w.stars; }
    const s = w.pilots[0].soldier, rnd = mulberry(1234), n = V3(), stars = w.stars, room = [HX, HY, H];
    const ask = (p, d, r, maxT) => { const a = nearestSurface(p, n, r); s.pos.copy(p); s.aim.copy(d); const pick = pickAnchor(s, w, 3), b = blockingStar(p, d, maxT);
      return [rayEnv(p, d), sweepEnv(p, d, r), a.d, a.kind, a.star, n.toArray(), b && b.star, b && b.t, pick && pick.star, pick && pick.at.toArray(), los(p, V3(p.x + d.x * maxT, p.y + d.y * maxT, p.z + d.z * maxT)), los(p, p), blockingStar(p, d, 0), nearestStar(p), nearestStar(p, x => x.c.y > p.y)]; };
    for (let k = 0; k < 400; k++) {
      // a third of the points anywhere, a third within a few metres of a box (where contact and ties are decided), a third on the 4 m lattice, which holds every cell edge
      const st = stars[Math.floor(rnd() * stars.length)], q = k % 3;
      const p = q === 0 ? V3(...room.map(h => (rnd() * 2 - 1) * h * 0.98)) : q === 1 ? st.c.clone().add(V3(...[st.h.x, st.h.y, st.h.z].map(h => (rnd() * 2 - 1) * (h + 3)))) : V3(...room.map(h => Math.round((rnd() * 2 - 1) * h * 0.9 / 4) * 4));
      const d = k % 4 === 0 ? V3(...AXES[(k >> 2) % 6]) : V3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(), r = [0, 0.3, R, 3, 16, 20][k % 6], maxT = k % 10 === 0 ? 0 : 5 + rnd() * 200;
      assert.deepEqual(ask(p, d, r, maxT), withGrid(true, () => ask(p, d, r, maxT)), `${o.map}${how ? ' ' + how : ''} query ${k}`);
    }
  } } finally { GRID.least = least; }
});

test('a duel of bots in the City is the same to the hash with the grid and without it', () => {
  const half = off => withGrid(off, () => { const w = createWorld({ map: 'city', battle: 'duel', pilots: 0, seed: 7 }); for (let i = 0; i < 1200; i++) step(w); return stateHash(w); });
  assert.equal(half(false), half(true));
});
