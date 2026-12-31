// Is the page opened on our own network, a tailnet, or on this very machine? There the watch shows what is not released yet (watchapps.js, the Sandbox).
// It is a matter of what is shown, not a lock: everything it hides is in the page all the same, and whoever wants to can start it. Nothing that must be kept from anybody may lean on this. No DOM here.
const TAIL6 = /^fd7a:115c:a1e0(?::|$)/;
// host: location.hostname (an IPv6 address stands in brackets there)
export function onTailnet(host) {
  const h = String(host ?? '').trim().toLowerCase().replace(/\.$/, ''); if (!h) return false;
  if (h[0] === '[' || h.includes(':')) { const a = h.replace(/^\[|\]$/g, ''); return a === '::1' || TAIL6.test(a); }
  if (h === 'localhost' || h === '127.0.0.1' || h.endsWith('.ts.net')) return true;
  const ip = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h); if (ip) return ip.slice(1).every(n => +n < 256) && +ip[1] === 100 && +ip[2] >= 64 && +ip[2] < 128;
  return /^[a-z][a-z0-9-]*$/.test(h); // (one word: the short name of a machine on it)
}
// the page's own address. The desktop app's pages (app://) have a host too, and it is nobody's machine
export const tailnetPage = loc => !!loc && /^https?:$/.test(loc.protocol) && onTailnet(loc.hostname);
