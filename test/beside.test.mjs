// The game is src/ and server/; beside/ is the workshop round it (the Bot Lab, the test room, the agents' server, the shops' pages). A game that players get holds none of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url), ALLOWED = ["src/client/main.js: if (import.meta.env.VITE_TRY && !LAB_ASKS && !DUO) import('../../beside/testroom/tryroom.js')"];
// a quoted path into beside/, however it is asked for: from, import(), require(), new URL()
const hits = (f, text) => text.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l) && /['"`][^'"`\s]*\.\.?\/[^'"`\s]*beside\//.test(l)).map(l => f + ': ' + l.trim());

test('the game imports nothing from the workshop, but for the test room in its own build', () => {
  assert.equal(hits('a.js', "import { x } from '../beside/lab/page.js';\n// from '../beside/lab/page.js'").length, 1);
  const found = ['src', 'server'].flatMap(d => readdirSync(new URL(d, ROOT), { recursive: true }).filter(f => /\.(m?js|cjs|css|html)$/.test(f)).flatMap(f => hits(d + '/' + f, readFileSync(new URL(d + '/' + f, ROOT), 'utf8'))));
  assert.equal(found.length, ALLOWED.length, found.join('\n')); ALLOWED.forEach((a, i) => assert.ok(found[i].startsWith(a), found[i]));
});
