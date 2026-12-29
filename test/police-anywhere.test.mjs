// Police put into any battle of your own, at any moment (src/sim/police.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, setCommand, emptyCommand, drainEvents, stateHash, copsNow, COPS, SCENES, GAME_MIND } from '../src/sim/index.js';

const own = o => createWorld({ own: true, crouch: true, freeHands: true, handgun: true, roll: true, mind: GAME_MIND, seed: 5, ...o });
const ask = (w, n = 1, op = { op: 'cop' }, p = 0) => setCommand(w, p, { ...emptyCommand(), sbx: Array.from({ length: n }, () => op) });
const run = (w, n) => { const out = []; for (let i = 0; i < n; i++) { step(w); out.push(...drainEvents(w)); } return out; };
const answer = ev => ev.filter(e => e.type === 'sbx' && e.op === 'cop');
const ROOMS = [['duel', 'dojo'], ['duel', 'city'], ['duel', 'playground'], ['duel', 'steel'], ['duel', 'sphere'], ...['steel', 'sphere', 'deep', 'cube'].map(m => ['tdm', m]), ['ctf', 'steel'], ['survival', 'steel'], [0, 'steel'], [2, 'sphere'], ['train', 'steel']];

test('a policeman can be added in every mode and every room, and he is near you, inside, with his rod in his hand', () => {
  for (const [battle, map] of ROOMS) {
    const w = own({ battle, map, ...(battle === 'survival' || battle === 'train' || typeof battle === 'number' ? {} : { seats: [0] }) }), at = battle + ' in ' + map; run(w, 70); const me = w.pilots[0].soldier; ask(w, 2); const said = answer(run(w, 1));
    assert.ok(said.length === 2 && said.every(e => e.ok), at + ' ' + JSON.stringify(said)); assert.equal(copsNow(w), 2, at);
    for (const s of w.police) { assert.ok(s.army.side !== me.army.side && s.blade && s.hand === 'blade', at); const d = s.pos.distanceTo(me.pos); assert.ok(d < 45, at + ' ' + d.toFixed(1)); assert.ok(!w.stars.some(b => s.pos.x > b.min.x && s.pos.x < b.max.x && s.pos.y > b.min.y && s.pos.y < b.max.y && s.pos.z > b.min.z && s.pos.z < b.max.z && !b.s), at + ' in a wall'); }
    run(w, 240); assert.ok(w.police.every(s => Number.isFinite(s.pos.x) && Number.isFinite(s.pos.y)), at); }
});
test('he comes for the player, takes the sword out of a hand first, and only the next blow freezes', () => {
  for (const map of ['steel', 'dojo', 'city']) { let hit = 0, took = 0;
    for (let seed = 1; seed < 7; seed++) { const w = own({ battle: 'duel', map, seats: [0], arms: 'blades', seed }); run(w, 70); const me = w.pilots[0].soldier; for (const s of w.soldiers) if (s !== me) { s.held = true; s.gone = true; s.dormant = true; } ask(w, 3); let ev = run(w, 60 * 25);
      const shock = ev.findIndex(e => e.type === 'chase' && e.what === 'shock' && e.id === me.id), froze = ev.findIndex(e => e.type === 'freeze' && e.id === me.id); if (shock >= 0) took++; if (shock >= 0 || froze >= 0) hit++; }
    assert.ok(hit >= 3, map + ' ' + hit); assert.ok(took >= 1, map); }
});
test('they can be added while you are frozen, and as a ghost', () => {
  const w = own({ battle: 'tdm', map: 'steel', seats: [0] }); run(w, 70); const me = w.pilots[0].soldier; setCommand(w, 0, { ...emptyCommand(), sbx: [{ op: 'set', id: me.id, ice: 'torso' }] }); run(w, 2); assert.ok(me.full); ask(w); assert.ok(answer(run(w, 1))[0].ok);
  setCommand(w, 0, { ...emptyCommand(), sbx: [{ op: 'ghost', into: null }] }); run(w, 2); assert.ok(w.pilots[0].ghost); ask(w); assert.ok(answer(run(w, 1))[0].ok); assert.equal(copsNow(w), 2);
});
test('there is a most, one who is out makes room, and they can all be sent away', () => {
  const w = own({ battle: 'duel', map: 'steel', seats: [0] }); run(w, 70); for (let i = 0; i < COPS.most / 8; i++) { ask(w, 8); run(w, 1); } assert.equal(copsNow(w), COPS.most); ask(w); assert.equal(answer(run(w, 1))[0].ok, false);
  w.police[3].full = true; ask(w); assert.ok(answer(run(w, 1))[0].ok); assert.equal(copsNow(w), COPS.most); ask(w, 1, { op: 'cop', off: true }); run(w, 1); assert.equal(copsNow(w), 0);
});
test('in the chase one more comes at once, beside the ones it sends, and in the cell he stands at the gate', () => {
  for (const id of ['chase', 'pair']) { const w = createWorld({ ...SCENES.find(s => s.id === id).world }); run(w, 200); const was = w.chase.cops.length; ask(w, 4); run(w, 200); assert.ok(w.chase.extra >= 4, id + ' ' + w.chase.extra + ' of 4, owed ' + w.chase.owed); assert.ok(w.chase.cops.length >= was + 4, id); }
  const w = createWorld({ ...SCENES.find(s => s.id === 'chase').world, chase: 'jail' }); run(w, 120); assert.equal(w.chase.phase, 'jail'); const was = w.chase.cops.length; ask(w, 2); run(w, 60); assert.equal(w.chase.cops.length, was + 2);
});
test('free of them, one more and they are after you again', () => {
  const w = createWorld({ ...SCENES.find(s => s.id === 'chase').world }); run(w, 300); w.chase.phase = 'free'; ask(w); run(w, 60); assert.equal(w.chase.phase, 'run');
});
test('the same commands make the same battle, police and all, and a room on a server adds none', () => {
  const play = () => { const w = own({ battle: 'tdm', map: 'steel', seats: [0] }); run(w, 70); ask(w, 3); run(w, 600); return stateHash(w); }; assert.equal(play(), play());
  const w = createWorld({ battle: 'tdm', map: 'steel', seats: [0] }); run(w, 70); ask(w); run(w, 2); assert.equal(w.police, undefined);
});
test('tagged, every policeman goes after that one, on either side, and back to the player when the tag is taken off', () => {
  for (const [battle, map, mate] of [['tdm', 'steel', false], ['tdm', 'steel', true], ['duel', 'dojo', false], ['duel', 'city', false]]) { let got = 0;
    for (let seed = 1; seed < 7; seed++) { const w = own({ battle, map, seats: [0], arms: 'blades', seed }); run(w, 70); const me = w.pilots[0].soldier, him = w.soldiers.find(s => s !== me && (s.army.side === me.army.side) === mate); ask(w, 3); run(w, 1); ask(w, 1, { op: 'cop', after: him.id }); assert.ok(answer(run(w, 1))[0].ok); assert.ok(w.police.every(s => s.army.side !== him.army.side), map);
      if (run(w, 60 * 20).some(e => e.type === 'freeze' && e.id === him.id && w.police.some(s => s.id === e.by))) got++;
      ask(w, 1, { op: 'cop', after: null }); run(w, 30); assert.equal(w.wanted, undefined); assert.ok(w.police.every(s => s.army.side !== me.army.side), map); }
    assert.ok(got >= (mate ? 2 : 3), battle + ' ' + map + (mate ? ' a friend' : '') + ': reached in ' + got + ' of 6'); }
});
test('a tag with no police there brings one, a tag on nobody is refused, and of two who run the tagged one is chased', () => {
  const w = own({ battle: 'tdm', map: 'steel', seats: [0] }); run(w, 70); const him = w.soldiers.find(s => s.army.side === 1); ask(w, 1, { op: 'cop', after: him.id }); run(w, 1); assert.equal(copsNow(w), 1); assert.ok(w.police[0].pos.distanceTo(him.pos) < 25); ask(w, 1, { op: 'cop', after: w.police[0].id }); assert.equal(answer(run(w, 1))[0].ok, false);
  const c = createWorld({ ...SCENES.find(s => s.id === 'pair').world }); run(c, 300); ask(c, 1, { op: 'cop', after: c.pilots[1].soldier.id }); run(c, 30); assert.ok(c.chase.cops.length && c.chase.cops.every(s => s.cop.who === 1));
});

test('called on somebody, the police come, hold them, take them away and are gone themselves, and nobody taken to jail ever comes back', () => {
  for (const [battle, map, mate] of [['tdm', 'steel', false], ['tdm', 'sphere', false], ['tdm', 'steel', true], ['ctf', 'steel', false], ['duel', 'dojo', false], ['duel', 'city', false]]) for (let seed = 1; seed < 4; seed++) {
    const w = own({ battle, map, seats: [0], seed }), at = battle + ' ' + map + ' ' + seed; run(w, 100); const me = w.pilots[0].soldier, him = w.soldiers.find(s => s !== me && (s.army.side === me.army.side) === mate); ask(w, 1, { op: 'cop', call: him.id }); const said = []; let hurt = false;
    for (let i = 0; i < 120 && !said.includes('jail'); i++) for (const e of run(w, 60)) { if (e.type === 'police' && e.what !== 'blow') said.push(e.what); if (e.type === 'freeze' && e.id === me.id && (w.police || []).some(s => s.id === e.by)) hurt = true; }
    assert.deepEqual(said, ['ring', 'come', 'hunt', 'held', 'in', 'jail'], at); assert.ok(!hurt, at + ': they went for the one who called'); assert.equal(copsNow(w), 0, at);
    run(w, 60 * 30); assert.ok(him.gone && him.dormant && him.jailed, at + ': back again'); if (battle === 'duel') assert.equal(w.result && w.result.how + w.result.winner, 'jail0', at);
  }
});
test('a second call waits for the first, a call is not taken for you or for a policeman, and the same one makes the same battle', () => {
  const play = () => { const w = own({ battle: 'tdm', map: 'steel', seats: [0], seed: 3 }); run(w, 100); const L = w.soldiers.filter(s => s.army.side === 1); ask(w, 1, { op: 'cop', call: L[0].id }); let n = 0; while (!(w.call && w.call.stage === 'held') && n++ < 90 * 60) run(w, 1); ask(w, 1, { op: 'cop', call: L[1].id }); run(w, 60 * 120); assert.ok(L[0].jailed && L[1].jailed); return stateHash(w); }; assert.equal(play(), play());
  const w = own({ battle: 'tdm', map: 'steel', seats: [0] }); run(w, 70); ask(w, 1, { op: 'cop', call: w.pilots[0].soldier.id }); assert.equal(answer(run(w, 1))[0].ok, false); ask(w); run(w, 1); ask(w, 1, { op: 'cop', call: w.police[0].id }); assert.equal(answer(run(w, 1))[0].ok, false);
});
test('a call with cuff: he is cuffed, the policemen stay upright at his arms, where there is a floor he is on it and is walked to the car, and it replays to the same hash', () => {
  for (const map of ['city', 'sphere']) {
    const play = () => {
      const w = own({ battle: map === 'city' ? 'duel' : 'tdm', map, seats: [0], seed: 5 }); run(w, 100); const him = w.soldiers.find(s => s.army.side === 1); ask(w, 1, { op: 'cop', call: him.id, cuff: true }); let down = 0, put = 0, tilt = 1, far = 0;
      for (let i = 0; i < 9000 && !him.gone; i++) { run(w, 1); const Q = w.call; if (!Q || !him.nabbed) continue; assert.ok(him.noHands, map); if (him.prone) down++; if (Q.stage !== 'put') continue; if (++put < 30) continue; for (const s of Q.held.slice(0, 2)) { tilt = Math.min(tilt, s.up.dot(him.up)); far = Math.max(far, s.pos.distanceTo(him.pos)); } }
      assert.ok(him.gone, map + ': he was never taken'); assert.ok(put > 30, map); assert.ok(tilt > 0.9, map + ' tilt ' + tilt); assert.ok(far < 1.3, map + ' far ' + far); assert.equal(down > 0, map === 'city', map); return stateHash(w); };
    assert.equal(play(), play(), map); }
});
