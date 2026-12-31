// The Sandbox's places: the cube is good to be in, the Open City's games open where they are, and "Remove everyone" empties a city for good.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playScene, replayScene, recordScene, step, setCommand, stateHash, SCENE } from '../src/sim/index.js';
import { freezePart } from '../src/sim/combat.js';
import { sanitizeSbx } from '../src/sim/sandbox.js';
import { CASES } from '../beside/testroom/cases.js';

const run = (w, n) => { for (let i = 0; i < n; i++) step(w); }, ops = (w, ...sbx) => { setCommand(w, 0, { ...w.pilots[0].cmd, sbx }); step(w); };
const others = w => w.soldiers.filter(s => !s.gone && !s.dormant && s.pilot == null && !s.cop);
test('in the cube the dummies stand again, still do nothing, and a gun never runs out', () => {
  const w = playScene('sandbox'), me = w.pilots[0].soldier; for (const id of [1, 2]) for (const p of ['torso', 'arms', 'legs']) freezePart(w.soldiers[id], p, me); assert.ok(w.soldiers[1].full && w.soldiers[2].full); run(w, 600); assert.ok(!w.soldiers[1].full && !w.soldiers[2].full);
  let shots = 0; for (let i = 0; i < 1800; i++) { setCommand(w, 0, { ...w.pilots[0].cmd, fire: i % 20 < 10 }); step(w); shots += w.events.filter(e => e.type === 'shot').length; w.events.length = 0; } assert.ok(shots > 60, String(shots)); assert.ok(!me.full && !me.fr.arms && !me.fr.torso && !me.fr.legs, 'nobody shoots back');
});
test('each of the Open City\'s scenes opens, with its game waiting or its car driven, and is the test room\'s moment of that name', () => {
  for (const id of ['open-duel', 'open-team', 'open-flag', 'open-ride']) { const w = playScene(id), c = CASES.find(x => x.id === id); assert.equal(w.map, 'opencity'); assert.deepEqual(c.scene.world, SCENE[id].world); assert.deepEqual(c.scene.ops, SCENE[id].ops); run(w, 60); assert.ok(!w.pilots[0].soldier.full); if (id === 'open-ride') assert.ok(w.car.bot != null); else assert.equal(w.games.phase, 'wait'); }
});
test('clear leaves a city\'s own people, as it always did; with all they go too, nobody comes back and no game begins', () => {
  assert.deepEqual(sanitizeSbx({ op: 'clear', keep: [] }), [{ op: 'clear', keep: [] }]); assert.deepEqual(sanitizeSbx({ op: 'clear', keep: [], all: 'yes' }), [{ op: 'clear', keep: [] }]);
  for (const id of ['opencity', 'open-flag', 'rooftops']) {
    const a = playScene(id); run(a, 120); ops(a, { op: 'clear', keep: [] }); assert.ok(a.games && others(a).length > 10, 'without all they stay');
    const w = playScene(id); run(w, 120); const S = w.games.spots.find(x => x.kind !== 'ctf'); ops(w, { op: 'clear', keep: [], all: true }); assert.equal(others(w).length, 0); assert.equal(w.games, null); assert.equal(w.flags, null);
    ops(w, { op: 'set', id: 0, at: [S.at[0], S.at[1] + 0.02, S.at[2]] }); run(w, 900); assert.equal(others(w).length, 0); if (w.people) assert.equal(w.people.list.length, 0); assert.ok(stateHash(w) != null); assert.ok(!w.events.some(e => e.type === 'game' && e.what === 'begin'));
  }
});
test('a city emptied replays to the same battle', () => {
  const { rec } = recordScene('opencity', [{ t: 90, p: 0, c: { sbx: [{ op: 'clear', keep: [], all: true }] } }], { tick: 240 }); assert.ok(replayScene(rec).ok);
});
test('where games wait nobody is hurt but in one; who is put in to fight (brawl) is, by the player, and hurts him', () => {
  for (const brawl of [false, true]) { const w = playScene('rooftops'), me = w.pilots[0].soldier; ops(w, { op: 'bot', at: [me.pos.x, me.pos.y, me.pos.z + 4], side: 1, level: 1, ...(brawl ? { brawl: true } : {}) }); const b = w.soldiers.findLast(s => s.sbxBot); assert.equal(!!freezePart(b, 'legs', me), brawl); assert.equal(!!freezePart(me, 'legs', b), brawl); const g = w.soldiers.find(s => s.gamer && s.army.side === 1); assert.ok(!freezePart(g, 'legs', me), 'the men of the games wait on'); }
});
