// Anonymous play moments on the server: POST /api/journey, kept by journey.mjs in a folder of daily files.
import fs from 'node:fs';
import path from 'node:path';
import { createJourneyLog } from './journey.mjs';
import { cleanJourney, JOURNEY } from './moments.js';
import { slidingWindow, json as reply } from '../../../server/limits.mjs';

// null when no folder is named or it cannot be made. The address is only the key of the window below and is never written
export function openCounts({ journey = '', journeyMaxMb = JOURNEY.maxMb, journeyHitsMax = JOURNEY.hitsMax }, { SECURITY, serverLog }) {
  let moments = null; if (journey) try { fs.mkdirSync(path.resolve(journey), { recursive: true }); moments = createJourneyLog(path.resolve(journey), { maxMb: journeyMaxMb }); } catch (e) { console.error(`Play moments are OFF: ${e.message}`); } if (!moments) return null;
  const momentsBy = slidingWindow(journeyHitsMax, 600e3); // an address's batches: journeyHitsMax a ten minutes

  // play moments: POST one batch (beside/services/counts/moments.js), JSON only, kept whole or refused. Same page only: no CORS header, so another site cannot post one from a browser
  function journeyApi(req, res, ip) {
    const json = (code, o) => reply(res, code, o, SECURITY);
    if (req.method !== 'POST') return json(405, { error: 'POST a batch' }); if (!/^application\/json\b/.test(req.headers['content-type'] || '')) return json(415, { error: 'send JSON' });
    if (momentsBy.full(ip)) return json(429, { error: 'too many' });
    const parts = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > JOURNEY.maxBody) { if (!res.writableEnded) json(413, { error: 'too big' }); req.destroy(); return; } parts.push(c); });
    req.on('end', () => {
      if (res.writableEnded) return; momentsBy.add(ip);
      let b; try { b = cleanJourney(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { } if (!b) return json(400, { error: 'not a batch' });
      try { if (!moments.keep(b)) return json(507, { error: 'full' }); } catch (e) { serverLog('journey-failed', { why: e.code || e.message }); return json(500, { error: 'not kept' }); }
      res.writeHead(204, { 'cache-control': 'no-store', ...SECURITY }); res.end();
    });
  }

  return { handle(req, res, url, ip) { if (url.pathname !== '/api/journey') return false; journeyApi(req, res, ip); return true; } };
}
