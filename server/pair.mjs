// Two players on two computers, each pair in a session of its own (the page: src/client/pair.js). The server holds no battle: both pages step the same one, and this passes what one says to the other.
// A session is two seats and a code nobody can guess, which is in the link the first player sends. The seats are taken by the first two who come with it; a third is refused, whatever they know.
// A seat is its player's for as long as the session lives: a connection that broke comes back to it with the key it was given.
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { cleanSay } from '../src/net/pairsay.js';

const CODE = /^[a-z0-9]{16}$/, KEY = /^[a-f0-9-]{36}$/, GONE_MS = 10 * 60_000, BEAT_MS = 15_000;
export const PAIR_MAX = 64 * 1024;
const RATE = { burst: 600, perSec: 300 }, BEHIND = 4 << 20; // (a page sends at most one message a picture)
const newCode = () => { const A = 'abcdefghijklmnopqrstuvwxyz0123456789'; let c = ''; for (let i = 0; i < 16; i++) c += A[crypto.randomInt(A.length)]; return c; };

export function createPairs({ maxPairs = 64, maxPerIp = 24, goneMs = GONE_MS, allowedOrigins = [], log = () => { }, known = () => false, secure = () => null } = {}) { // known(req): whether this is one of the people who may talk (known.mjs); secure(): this server's https address, if it has one
  const pairs = new Map(), byIp = new Map(), wss = new WebSocketServer({ noServer: true, maxPayload: PAIR_MAX, perMessageDeflate: false });
  const no = (socket, line) => { socket.write(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`); socket.destroy(); };
  const say = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  const both = p => p.seats.every(s => s.ws);
  const talk = p => p.seats.every(s => s.ws && s.ws.known); // (of the connection and not of the seat: whoever comes back to a seat is looked at again)
  const tell = p => p.seats.forEach((s, seat) => say(s.ws, { t: 'seats', seat, both: both(p), ...(talk(p) && { talk: true, https: secure() || undefined }) })); // (anybody else is not told that there is talking)
  // the words one says to the other, the only message that is read: null when it is another, '' when it is not to be passed on. Every way of writing "say" in JSON has the word in quotes or a backslash, so the rest is not parsed
  const spoken = (p, text) => { if (!text.includes('"say"') && !text.includes('\\')) return null; let m; try { m = JSON.parse(text); } catch { return null; } if (!m || m.t !== 'say') return null; const t = talk(p) ? cleanSay(m.text) : ''; return t && JSON.stringify({ t: 'say', text: t }); };
  // refused in words, on a connection that is opened for it: a page cannot read why an upgrade failed
  const refuse = (ws, why) => { say(ws, { t: 'no', why }); ws.close(4000, why); };
  function join(ws, ip, code, key) {
    let p = code ? pairs.get(code) : null; if (code && !p) return refuse(ws, 'gone');
    if (!p) { if (pairs.size >= maxPairs) return refuse(ws, 'busy'); p = { code: newCode(), seats: [0, 1].map(() => ({ key: null, ws: null })), empty: 0 }; pairs.set(p.code, p); log('pair', { ev: 'opened', open: pairs.size }); }
    let seat = key ? p.seats.findIndex(s => s.key === key) : -1; if (seat < 0) seat = p.seats.findIndex(s => !s.key); if (seat < 0) return refuse(ws, 'full');
    const me = p.seats[seat], old = me.ws; me.key ||= crypto.randomUUID(); me.ws = ws; p.empty = 0; if (old) old.close(4001, 'elsewhere'); // (the same seat opened again: the newer page has it)
    byIp.set(ip, (byIp.get(ip) || 0) + 1); ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    let tokens = RATE.burst, last = performance.now();
    ws.on('message', (data, binary) => {
      const now = performance.now(); tokens = Math.min(RATE.burst, tokens + (now - last) / 1000 * RATE.perSec); last = now; if (binary || me.ws !== ws) return;
      if (tokens < 1) { ws.close(4002, 'too fast'); return; } tokens--; // (closed and not dropped: a command that is missing would stop both for good, and a page that comes back sends again what is missing)
      const you = p.seats[1 - seat].ws, text = data.toString(); if (text === 'ping') { say(ws, '{"t":"pong"}'); return; } if (!you) return;
      if (you.bufferedAmount > BEHIND) { you.terminate(); return; } const s = spoken(p, text); if (s !== '') say(you, s || text);
    });
    ws.on('close', () => { const n = byIp.get(ip) - 1; if (n > 0) byIp.set(ip, n); else byIp.delete(ip); if (me.ws !== ws) return; me.ws = null; if (!p.seats[1 - seat].ws) p.empty = Date.now(); tell(p); });
    ws.on('error', () => { });
    say(ws, { t: 'you', seat, code: p.code, key: me.key }); tell(p);
  }
  const beat = setInterval(() => { for (const p of pairs.values()) { for (const s of p.seats) if (s.ws) { if (!s.ws.alive) s.ws.terminate(); else { s.ws.alive = false; s.ws.ping(); } } if (p.empty && Date.now() - p.empty > goneMs) { pairs.delete(p.code); log('pair', { ev: 'closed', open: pairs.size }); } } }, Math.min(BEAT_MS, goneMs)); beat.unref?.();
  return {
    upgrade(req, socket, head, ip = '?') {
      const origin = req.headers.origin; let q; try { q = new URL(req.url, 'http://x').searchParams; } catch { return no(socket, '400 Bad Request'); }
      if (allowedOrigins.length && origin && !allowedOrigins.includes(origin)) return no(socket, '403 Forbidden');
      if ((byIp.get(ip) || 0) >= maxPerIp) return no(socket, '429 Too Many Requests');
      const code = q.get('code'), key = q.get('key'); if (code && !CODE.test(code) || key && !KEY.test(key)) return no(socket, '400 Bad Request');
      wss.handleUpgrade(req, socket, head, ws => { ws.known = known(req); join(ws, ip, code, key); });
    },
    get open() { return pairs.size; },
    close() { clearInterval(beat); for (const p of pairs.values()) for (const s of p.seats) if (s.ws) s.ws.close(1001, 'server shutting down'); wss.close(); },
  };
}
