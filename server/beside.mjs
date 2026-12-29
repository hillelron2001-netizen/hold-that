// The server's one door to what is not the game (beside/services/): the Board, Tell us, play moments, the status page, an operator's extras.
// No other file of server/ or src/ imports from beside/ (test/beside.test.mjs). BESIDE=0, or no such folder, and the game runs without them: their addresses are not there and /api/info says so.
import fs from 'node:fs';
import { json } from './limits.mjs';

const at = new URL('../beside/services/server.mjs', import.meta.url);
const S = process.env.BESIDE !== '0' && fs.existsSync(at) ? await import(at.href) : null;

const THEIRS = /^\/(api\/(board|setup|report|journey|status)|status|x)(\/|$)/;
const none = (set, { SECURITY }) => ({ info: () => ({ inbox: false, board: false, journey: false, extras: false }), board: false, watched: false, hear() { }, host: () => false, close() { },
  handle(req, res, url) { if (!THEIRS.test(url.pathname)) return false; json(res, 404, { error: 'not here' }, SECURITY); return true; } });

export const openServices = S ? S.openServices : none;
export const loadExtras = S ? S.loadExtras : async () => null;
export const startLines = S ? S.startLines : () => [];
