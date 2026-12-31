// Who two players on two computers must be to talk to each other (pair.mjs): the people the host names in TALK_FOR, by their Tailscale login, and nobody else. Empty, as it is by default: nobody, and no page is told there is such a thing.
// `tailscale serve` on this machine writes the caller's login in a header, and takes out any such header the caller sent himself. Somebody who comes past it could write what he likes, so the header is
// believed only on a connection that this machine made to itself: the address it comes from is the very address it came to (127.0.0.1 to 127.0.0.1, or this machine's own tailnet address to itself, where serve hands on to that).
// Nobody outside can have that address. What this cannot see is a bare forward on this machine (`tailscale serve --tcp`, ssh -L, a container's port): never put one in front of a server that has TALK_FOR. A funnel is the open internet: nobody is known through it.
const bare = a => String(a || '').replace(/^::ffff:/i, '');
export const parsePeople = list => new Set(String(list || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
export function loginOf(req) {
  const from = bare(req.socket.remoteAddress), l = req.headers['tailscale-user-login']; if (!from || from !== bare(req.socket.localAddress) || req.headers['tailscale-funnel-request']) return '';
  return typeof l === 'string' ? l.trim().toLowerCase() : '';
}
export const knows = people => req => { const l = people.size ? loginOf(req) : ''; return !!l && people.has(l); };
