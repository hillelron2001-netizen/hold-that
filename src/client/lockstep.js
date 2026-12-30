// Two pages on two computers step one battle (pair.js): each sends its player's command for a tick a little ahead of that tick, and steps the tick once it has both. No DOM and no socket in here: test/pairfar.test.mjs runs two of these against each other.
// The rules replay to the last bit, so nothing else has to cross: the pages compare their hashes as they go.
// How far ahead a page sends (delay, in ticks) is the time a command is on its way. It grows when the other page had to wait for one, and shrinks when they lie waiting; a page that runs ahead of the other slows a little until they are level.
const STEP = 1 / 60, CHECK = 120, KEEP = 1200, LOOK = 30, BATCH = 90;
export const DELAY = { min: 2, start: 4, max: 24 };

// send(message): to the other page. game: { ask(): this player's command as JSON, step([command, command]), hash(), rate() }. apart(tick): the two battles are not the same one. lost(): what the other page misses is no longer kept
export function lockstep({ seat, send, game, apart = () => { }, lost = () => { } }) {
  const L = { seat, round: -1, tick: 0, sent: 0, got: 0, delay: DELAY.start, acc: 0, waits: 0, waiting: 0, room: 3, theirRoom: 3 };
  let mine = new Map(), theirs = new Map(), hashes = [new Map(), new Map()], low = Infinity, calm = 0, need = 2; // (need: how long it has to be calm before it sends less far ahead. Longer after each wait, or it would try the same again and again)
  const send1 = (from, to) => { for (let n = from; n < to; n += BATCH) { const c = []; for (let i = n; i < Math.min(to, n + BATCH); i++) { if (!mine.has(i)) return lost(); c.push(mine.get(i)); } send({ t: 'c', r: L.round, n, c, b: L.room }); } };
  const agree = n => { const [a, b] = hashes; if (!a.has(n) || !b.has(n)) return; const same = a.get(n) === b.get(n); a.delete(n); b.delete(n); if (!same) apart(n); };
  // once every half a second: how many of the other's commands lay ready at the worst moment (room), and what follows from it
  function level() {
    L.room = low === Infinity ? L.room : low; low = Infinity; const all = L.room + L.theirRoom;
    if (L.theirRoom < 1 && L.room <= 2) { L.delay = Math.min(DELAY.max, L.delay + 1); calm = 0; need = Math.min(12, need * 2); } else if (all >= 5) { if (++calm >= need) { calm = 0; need = Math.max(2, need - 1); L.delay = Math.max(DELAY.min, L.delay - 1); } } else calm = 0;
  }
  return Object.assign(L, {
    begin(round) { Object.assign(L, { round, tick: 0, sent: 0, got: 0, acc: 0, waiting: 0, room: 3, theirRoom: 3 }); mine = new Map(); theirs = new Map(); hashes = [new Map(), new Map()]; low = Infinity; calm = 0; },
    end() { L.round = -1; },
    // a message of the other page's. What is not one, or is of another round, changes nothing
    hear(m) {
      if (m.r !== L.round || L.round < 0) return;
      if (m.t === 'c' && Number.isInteger(m.n) && m.n >= 0 && Array.isArray(m.c) && m.c.length <= BATCH && m.c.every(c => typeof c === 'string')) {
        m.c.forEach((c, i) => { const n = m.n + i; if (n >= L.tick && n < L.tick + KEEP && !theirs.has(n)) theirs.set(n, c); }); while (theirs.has(L.got)) L.got++; if (Number.isFinite(m.b)) L.theirRoom = m.b;
      } else if (m.t === 'h' && Number.isInteger(m.n)) { hashes[1].set(m.n, m.h); agree(m.n); }
      else if (m.t === 'have' && Number.isInteger(m.n) && m.n >= 0 && m.n <= L.sent) send1(m.n, L.sent);
    },
    // after a connection that broke: what the other page still has to send
    back() { if (L.round >= 0) send({ t: 'have', r: L.round, n: L.got }); },
    // a picture's worth of time. Leaves in acc how far the picture is past the last tick
    run(dt) {
      if (L.round < 0) return 0; const from = L.sent; let n = 0; const ahead = () => { while (L.sent <= L.tick + L.delay) mine.set(L.sent++, game.ask()); };
      const pace = L.room < L.theirRoom - 1 ? 0.95 : 1; L.acc = Math.min(L.acc + dt * game.rate() * pace, STEP * 6); ahead();
      while (L.acc >= STEP) {
        low = Math.min(low, L.got - L.tick); if (L.got <= L.tick) { if (!L.waiting) L.waits++; L.waiting += dt; L.acc = Math.min(L.acc, STEP); break; }
        L.waiting = 0; const a = mine.get(L.tick), b = theirs.get(L.tick); theirs.delete(L.tick); mine.delete(L.tick - KEEP); game.step((L.seat ? [b, a] : [a, b]).map(j => JSON.parse(j))); L.acc -= STEP; L.tick++; n++;
        if (L.tick % CHECK === 0) { const h = game.hash(), at = L.tick; hashes[0].set(at, h); send({ t: 'h', r: L.round, n: at, h }); agree(at); if (L.round < 0 || L.tick !== at) return n; } // (apart: a new round has begun)
        if (L.tick % LOOK === 0) level(); ahead();
      }
      send1(from, L.sent); return n;
    },
  });
}
