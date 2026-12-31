// What two players on two computers say to each other (src/client/pairtalk.js): the words only, never a sound. The page that sends them, the server that passes them on (server/pair.mjs) and the page that says them aloud all clean them with this.
export const PAIR_SAY_MAX = 200;
// letters, numbers and ordinary punctuation of any language, on one line; '' for what is not text or has none in it. (No signs such as < and no unseen characters: a voice may read them out, and they can turn a line of text round)
export function cleanSay(v) {
  if (typeof v !== 'string') return ''; const t = [...v.slice(0, 8 * PAIR_SAY_MAX).replace(/[^\p{L}\p{M}\p{N}\p{P}]+/gu, ' ').trim()].slice(0, PAIR_SAY_MAX).join('').trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : '';
}
