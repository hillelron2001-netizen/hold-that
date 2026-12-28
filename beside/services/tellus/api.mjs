// Tell us on the server: POST /api/report takes a player's note, GET /api/report/:id says what became of it.
import fs from 'node:fs';
import path from 'node:path';
import { cleanReport, MAX_REPORT } from './report.js';
import { keepReport, INBOX_MB } from './inbox.mjs';
import { slidingWindow, json as reply } from '../../../server/limits.mjs';

export function openInbox({ inbox = '', inboxMaxMb = INBOX_MB, reportsMax = 6, reportsHourMax = 30, reportsDayMax = 120, triesMaxBytes = 1048576 }, { SECURITY, serverLog, logFile, clean }) {
  if (!inbox) return null; inbox = path.resolve(inbox);
  const reportsBy = slidingWindow(reportsMax, 600e3); // an address's reports: reportsMax a ten minutes
  const ALL = ''; // the one key of the two windows below: every report of the server, whoever sent it: reportsHourMax an hour and reportsDayMax a day, however many addresses (a public address is one proxy for many players)
  const reportsHour = slidingWindow(reportsHourMax, 3600e3), reportsDay = slidingWindow(reportsDayMax, 86400e3);
  let triesLog = null; // tries.log of the inbox, opened by the first try (logFile)
  const nids = new Map(); // the notes' own numbers, and what each was kept as
  // the inbox: one folder a report (report.json, brief.md, shot.jpg, voice.webm), read by tools/inbox.mjs. Answers carry no secrets, so any page may send
  function report(req, res, url, ip) {
    const json = (code, o) => reply(res, code, o, { 'access-control-allow-origin': '*', ...SECURITY });
    const id = url.pathname.slice('/api/report/'.length);
    // every try leaves a line beside the notes, taken or not, so a note somebody says they sent can be looked for
    const tried = (code, o, size) => { try { (triesLog ??= (fs.mkdirSync(inbox, { recursive: true }), logFile(path.join(inbox, 'tries.log'), triesMaxBytes))).write(`${new Date().toISOString()} ${code} ${Math.round(size / 1024)} KB ${clean(o.id || o.error || '', 80)}`); } catch { } json(code, o); }; // (a refusal for too many is not written: a flood would fill the file; past triesMaxBytes it is kept once as tries.log.1)
    if (req.method === 'GET' && /^\d{8}-[a-z0-9]{4}$/.test(id)) {
      const dir = path.join(inbox, id); if (!fs.existsSync(dir)) return json(404, { error: 'no such report' });
      const read = f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return null; } };
      const st = read('status.json') || {}; return json(200, { id, status: st.status || 'new', branch: st.branch || null, pr: st.pr || null, questions: read('questions.json') || [] });
    }
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' }); res.end(); return; }
    if (req.method !== 'POST' || url.pathname !== '/api/report') return json(405, { error: 'POST a report' });
    const TOO_MANY = 'Too many notes right now. Put it on the Board instead.';
    if (reportsBy.full(ip) || reportsDay.full(ALL) || reportsHour.full(ALL)) return json(429, { error: TOO_MANY });
    const parts = []; let size = 0; // joined once at the end: a letter of two bytes may be cut by the edge of a chunk
    req.on('data', c => { size += c.length; if (size > MAX_REPORT) { if (!res.writableEnded) tried(413, { error: 'too big' }, size); req.destroy(); return; } parts.push(c); });
    req.on('end', async () => {
      if (res.writableEnded) return;
      let r; try { r = cleanReport(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { } if (!r) return tried(400, { error: 'nothing in it: words, or a recording of more than a moment' }, size);
      if (r.nid && nids.has(r.nid)) return tried(200, { id: await nids.get(r.nid) }, size);
      reportsBy.add(ip); reportsDay.add(ALL); reportsHour.add(ALL);
      let id; try { id = await keepReport(inbox, r, { maxMb: inboxMaxMb }); } catch (e) { serverLog('report-failed', { why: e.code || e.message }); return tried(500, { error: 'the report could not be kept' }, size); }
      if (!id) return tried(507, { error: 'the inbox is full' }, size);
      serverLog('report', { id, kind: r.kind, name: r.name, text: (r.text || '(voice)').slice(0, 80), battle: r.meta.battle, map: r.meta.map });
      if (r.nid) { nids.set(r.nid, id); if (nids.size > 500) nids.delete(nids.keys().next().value); } tried(201, { id }, size);
    });
  }

  return { close() { if (triesLog) triesLog.end(); }, handle(req, res, url, ip) { if (!url.pathname.startsWith('/api/report')) return false; report(req, res, url, ip); return true; } };
}
