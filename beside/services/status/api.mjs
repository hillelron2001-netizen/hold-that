// The host's status page as the server uses it: the two routes, the last room events, and who counts as the host.
import { createStatus, MIN_TOKEN } from './status.mjs';

const RECENT = 50;
export function openStatus({ statusToken = '' }, { root, facts, stamp }) {
  if (statusToken.length < MIN_TOKEN) return null;
  const status = createStatus({ token: statusToken, root }), recent = [], started = Date.now(); // recent: a line a room event, so nothing a tick does adds to it
  const body = () => { const { name, version, protocol, settings, ...rooms } = facts();
    return JSON.stringify({ name, version, protocol, commit: status.commit, node: process.version, at: stamp(), started: new Date(started).toISOString(), uptime: Math.round((Date.now() - started) / 1000),
      memoryMb: Math.round(process.memoryUsage.rss() / 1048576), settings, ...rooms, recent }); };
  return {
    hear(line) { recent.push(line); if (recent.length > RECENT) recent.shift(); },
    // the host is who is let into the page: by the cookie or the header, never by a token in the address
    host: (req, url) => ['cookie', 'bearer'].includes(status.allowed(req, url)),
    // to a request that does not carry the token these two are paths with no file behind them: the same 404
    handle(req, res, url) {
      if (url.pathname !== '/status' && url.pathname !== '/api/status') return false; if (req.method !== 'GET' && req.method !== 'HEAD') return false;
      const how = status.allowed(req, url); if (!how) return false;
      const cookie = how === 'query' ? { 'set-cookie': status.cookie(req) } : {}, api = url.pathname === '/api/status';
      if (how === 'query' && !api) { res.writeHead(302, { location: '/status', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', ...cookie }); res.end(); return true; } // the token leaves the address bar
      res.writeHead(200, { ...(api ? status.jsonHeaders : status.pageHeaders), ...cookie }); res.end(req.method === 'HEAD' ? undefined : api ? body() : status.page); return true;
    },
  };
}
// what the host reads when the server starts
export const statusLine = token => !token ? [] : [token.length >= MIN_TOKEN ? "The host's status page is on /status, for who has STATUS_TOKEN"
  : `The host's status page is OFF: STATUS_TOKEN is shorter than ${MIN_TOKEN} characters, which is short enough to guess. openssl rand -hex 24 makes a good one`];
