// What a man in the cell says to be let out (src/client/sorry.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sorryHeard } from '../src/client/sorry.js';
import { SORRY } from '../src/sim/chase.js';
import { WORDS } from '../src/client/words.js';

test('each sentence counts in its turn, all of them in one breath count as all, and anything else is nothing', () => {
  assert.equal(sorryHeard('I am sorry.', 0), 1); assert.equal(sorryHeard("i won't do it again", 0), 0); assert.equal(sorryHeard("i won't do it again", 1), 1); assert.equal(sorryHeard('i am a piece of [unk]', 2), 1);
  assert.equal(sorryHeard("I am sorry, I won't do it again. I am a piece of shit.", 0), 3); assert.equal(sorryHeard('follow me', 0), 0); assert.equal(sorryHeard('', 0), 0); assert.equal(sorryHeard('sorry', 3), 0);
});
test('the sentences on the screen are the ones that are heard, as many as the rules ask for', () => {
  const L = WORDS.chase.says.sorry; assert.equal(L.length, SORRY.lines); L.forEach((t, i) => assert.equal(sorryHeard(t, i), 1, t));
});
