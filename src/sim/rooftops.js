/* The Rooftops: a small city with the old games in it (games.js). Five blocks by five with streets between them: in the middle a wide flat roof where a man waits for a duel, beside it a wider one where two teams stand, and behind you, a little higher, the roof you start on, near enough to run and jump across.
   Two flat towers face each other over it, a flag on each: Capture the Flag is played over the whole city, from one to the other. One block is an open yard: room kept, nothing in it yet. The rest are towers to swing between. Its boxes are the City's kinds (city.js); the seed changes how tall the towers are and nothing else */
import { mulberry, R } from './constants.js';

// size, tall, floor: as the City's. pitch: from one block's middle to the next; block: a block's side; n: blocks each way. duel, start: the two low roofs' heights, and near: how much nearer than its block the start roof stands, so a run and a jump take you over. team: the teams' roof, its height and its side. flag: the flat towers'. tower: [least, most]. terrace: how far a tower's upper part steps back. lip: how far a roof stands out, and how thick it is
const P = { size: 256, tall: 140, floor: -70, pitch: 48, block: 32, n: 2, duel: 18, start: 24, near: 4, team: { h: 14, side: 40 }, flag: 44, tower: [40, 96], terrace: 4, lip: [0.7, 1] };
const up = h => P.floor + h + R;
const FAR = [-1, 1].map(k => ({ at: [k * P.pitch * 2, up(P.flag), 0], half: [P.block / 2, P.block / 2] })); // (the flag towers)
// spots: where a game is, one row each (games.js reads them). at: the middle of its roof, a body's middle there. half: the roof's half sides. ring: how near its middle you step in. marks: where he stands and where you come back, from the middle; sides: for teams, the same for each side's men, side 0 first, yours the first of it. men: how many a side. homes: where each side is at home, where that is not one place for both (then `at` is yours). back: seconds until one who is out is back, where it is not GAMES.back. to: points to win
export const ROOFS = { ...P, start: { h: P.start, at: [0, up(P.start), P.pitch - 14.5], face: [0, 0, -1] },
  spots: [{ id: 'duel', kind: 'duel', at: [0, up(P.duel), 0], half: [P.block / 2, P.block / 2], ring: 8, marks: [[0, 7], [0, -7]], men: 1, to: 3 },
    { id: 'team', kind: 'tdm', at: [P.pitch, up(P.team.h), 0], half: [P.team.side / 2, P.team.side / 2], ring: 7, sides: [1, -1].map(k => [-3, 3, -9, 9].map(x => [x, k * 14])), men: 4, to: 25, back: 4 },
    { id: 'flag', kind: 'ctf', at: FAR[0].at, half: FAR[0].half, homes: FAR, ring: 7, sides: [1, -1].map(k => [[0, 5], [3, -6], [3, 6], [-5, 0]].map(([x, z]) => [k * x + (k > 0 ? 0 : FAR[1].at[0] - FAR[0].at[0]), z])), men: 4, to: 3, back: 5 }] };

// { boxes: [[x, y, z, sx, sy, sz, part]], starts, ground(x, z) }, as city.js gives them
export function rooftopsLayout(seed) {
  const r = mulberry(Math.imul((seed >>> 0) ^ 0x2f0b, 0x9E3779B1)), boxes = [], y0 = P.floor, B = P.block, L = P.lip;
  const box = (x, z, sx, sz, from, to, part) => boxes.push([x, y0 + (from + to) / 2, z, sx, to - from, sz, part]);
  // a block with a flat roof, a lip all round it
  const flat = (x, z, s, from, h, part) => { box(x, z, s, s, from, h - L[1], part); box(x, z, s + L[0] * 2, s + L[0] * 2, h - L[1], h, 'roof'); };
  for (let j = -P.n; j <= P.n; j++) for (let i = -P.n; i <= P.n; i++) {
    const x = i * P.pitch, z = j * P.pitch, h = Math.round(P.tower[0] + r() * (P.tower[1] - P.tower[0]));
    if (!i && !j) flat(x, z, B, 0, P.duel, 'building'); else if (!i && j === 1) flat(x, z - P.near, B, 0, P.start, 'building');
    else if (!j && i === 1) flat(x, z, P.team.side, 0, P.team.h, 'building');
    else if (!j && Math.abs(i) === 2) flat(x, z, B, 0, P.flag, 'tower'); else if (!i && j === -2) continue; // (the flag towers; the yard)
    else { const at = Math.round(h * 0.6); flat(x, z, B, 0, at, 'tower'); flat(x, z, B - P.terrace * 2, at, h, 'tower'); box(x, z, 5, 4, h, h + 3.2, 'building'); }
  }
  const [x, , z] = ROOFS.start.at, row = 9.8; return { boxes, starts: [[x + row, y0 + P.start, z], [row, y0 + P.duel, -7]], ground: () => y0 }; // (row: a duel's one soldier is the first of a row of eight, world.placeAtGateWall)
}
