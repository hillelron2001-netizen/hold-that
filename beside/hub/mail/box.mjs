// The mail itself: messages added to the end of one file (mail.jsonl), and each reader's place in it (places.json). No network and no MCP in here.
// A message stays new for its reader until that reader says it is done with it: reading twice, or an answer lost on the way, loses nothing.
import fs from 'node:fs';
import path from 'node:path';

export const LIMITS = { text: 8000, subject: 160, perMinute: 10, perDay: 300, bytes: 50e6, page: 20 };
export class Refused extends Error { }
const whole = (n, what) => { if (!Number.isInteger(n) || n < 0) throw new Refused(`${what} is a message's number`); return n; };

export class Box {
  constructor({ dir, names, limits = {}, now = Date.now }) {
    Object.assign(this, { dir, names, now, limits: { ...LIMITS, ...limits }, file: path.join(dir, 'mail.jsonl'), placesFile: path.join(dir, 'places.json'), mail: [], waiting: new Set(), broken: 0 });
    fs.mkdirSync(dir, { recursive: true });
    const raw = fs.existsSync(this.file) ? fs.readFileSync(this.file, 'utf8') : ''; this.size = Buffer.byteLength(raw);
    for (const l of raw.split('\n')) { if (!l) continue; try { const m = JSON.parse(l); if (Number.isInteger(m.id)) this.mail.push(m); else this.broken++; } catch { this.broken++; } }
    // a line cut short by a crash is left as it is, and the next message starts on a line of its own
    if (raw && !raw.endsWith('\n')) { fs.appendFileSync(this.file, '\n'); this.size++; }
    this.next = this.mail.reduce((n, m) => Math.max(n, m.id), 0) + 1;
    let p = {}; try { p = JSON.parse(fs.readFileSync(this.placesFile, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') this.broken++; }
    this.places = Object.fromEntries(names.map(n => [n, { done: 0, seen: null, ...(p[n] || {}) }]));
  }
  keep() { const t = this.placesFile + '.new'; fs.writeFileSync(t, JSON.stringify(this.places)); fs.renameSync(t, this.placesFile); }
  // when each was last here, to the minute
  seen(me) { const t = this.now(), p = this.places[me]; if (!p.seen || t - Date.parse(p.seen) >= 60e3) { p.seen = new Date(t).toISOString(); this.keep(); } }
  who() { return this.names.map(name => ({ name, last_seen: this.places[name].seen, not_done: this.mail.filter(m => m.to === name && m.id > this.places[name].done).length })); }

  send(me, { to, subject, text, answers }) {
    if (!this.names.includes(to) || to === me) throw new Refused(`no such reader: ${String(to).slice(0, 40)}. You can write to ${this.names.filter(n => n !== me).join(', ')}`);
    subject = String(subject ?? '').replace(/\s+/g, ' ').trim(); text = String(text ?? '');
    if (!subject || subject.length > this.limits.subject) throw new Refused(`the subject is 1 to ${this.limits.subject} characters`);
    if (!text.trim() || text.length > this.limits.text) throw new Refused(`the text is 1 to ${this.limits.text} characters, this one is ${text.length}: put what is long on GitHub and send where it is`);
    if (answers != null) { const a = this.mail.find(m => m.id === whole(answers, 'answers')); if (!a || (a.to !== me && a.from !== me)) throw new Refused(`there is no message ${answers} of yours to answer`); }
    const t = this.now(), mine = ms => this.mail.filter(m => m.from === me && t - Date.parse(m.at) < ms).length;
    if (mine(60e3) >= this.limits.perMinute) throw new Refused(`at most ${this.limits.perMinute} messages a minute: wait a minute`);
    if (mine(24 * 3600e3) >= this.limits.perDay) throw new Refused(`at most ${this.limits.perDay} messages in a day`);
    const m = { id: this.next, at: new Date(t).toISOString(), from: me, to, subject, text, ...(answers != null ? { answers } : {}) }, line = JSON.stringify(m) + '\n', n = Buffer.byteLength(line);
    if (this.size + n > this.limits.bytes) throw new Refused('the mail is full: a person has to put the old file away');
    // on the disk before anybody is told it was sent
    const fd = fs.openSync(this.file, 'a'); try { fs.writeSync(fd, line); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    this.size += n; this.next++; this.mail.push(m); for (const w of [...this.waiting]) if (w.me === to) w.wake();
    return m;
  }
  done(me, id) {
    whole(id, 'done'); const last = this.mail.filter(m => m.to === me).reduce((n, m) => Math.max(n, m.id), 0);
    if (id > last) throw new Refused(`done: ${id} is past your last message (${last})`);
    if (id > this.places[me].done) { this.places[me].done = id; this.keep(); }
  }
  // what is new for me, or all of mine after a number: reading moves nobody's place
  read(me, { since } = {}) {
    const from = since == null ? this.places[me].done : whole(since, 'since'), all = this.mail.filter(m => m.to === me && m.id > from);
    return { messages: all.slice(0, this.limits.page), more: Math.max(0, all.length - this.limits.page), done: this.places[me].done };
  }
  // the same, but when nothing is new it waits for something, ms at most. signal: whoever asked has gone
  async wait(me, ms, signal) {
    if (this.read(me).messages.length || signal?.aborted) return this.read(me);
    if ([...this.waiting].filter(w => w.me === me).length >= 4) throw new Refused('four of you are waiting already');
    await new Promise(ok => { const w = { me, wake: () => { clearTimeout(t); this.waiting.delete(w); signal?.removeEventListener('abort', w.wake); ok(); } }, t = setTimeout(() => w.wake(), ms); this.waiting.add(w); signal?.addEventListener('abort', w.wake); });
    return this.read(me);
  }
}
