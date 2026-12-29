// What a man in the cell says to be let out (the rule is sorryStep in src/sim/chase.js), said out loud: which of the sentences somebody spoke, from the words the listener heard. No DOM: test/sorry.test.mjs runs it.
const MARKS = [/\bsorry\b/, /\bagain\b/, /\bpiece\b/]; // (one word of each: a small recogniser loses the others, and nobody says it the same way twice)
// next: how many are said already. How many more this says, in their order: all three in one breath count as three
export function sorryHeard(text, next = 0) { let t = String(text || '').toLowerCase(), n = 0; for (let i = next; i < MARKS.length; i++) { const m = MARKS[i].exec(t); if (!m) break; t = t.slice(m.index + m[0].length); n++; } return n; }
export const SORRY_WORDS = ["i am sorry", "i'm sorry", "i won't do it again", "i will not do it again", 'i am a piece of shit', "i'm a piece of shit", "i am sorry i won't do it again i am a piece of shit"];
