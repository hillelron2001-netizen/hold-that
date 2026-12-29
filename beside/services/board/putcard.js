// Settings put on the Board as a card (Settings, Extras: src/client/sharepage.js asks for it).
import { WORDS } from '../../../src/client/words.js'; import { shareSays, cardText } from '../../../src/client/sharesays.js'; import { BOARD } from './rules.js';

const post = async (url, method, body) => { try { const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), o = await r.json().catch(() => ({})); return { ...o, ok: r.ok }; } catch { return { ok: false }; } };
// a card in the Board's column for settings, which is made when there is none (the To do column when there may be no more). Its id, or null
export async function putCard(share) {
  const name = WORDS.set.share.lane, at = '/api/board?a=5', by = share.name, find = o => (o.lanes || []).find(l => l.name.toLowerCase() === name.toLowerCase());
  let o; try { o = await (await fetch(at, { cache: 'no-store' })).json(); } catch { return null; } let area = find(o)?.id;
  if (!area) { const r = await post(at, 'POST', { op: 'lane', name, by }); area = r.ok ? r.id : find(r)?.id || 'todo'; }
  const r = await post(at, 'POST', { op: 'add', area, by, text: cardText(shareSays(share, WORDS), BOARD.text), setup: share }); return r.ok ? r.id : null;
}
