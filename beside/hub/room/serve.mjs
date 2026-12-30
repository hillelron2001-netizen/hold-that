// The room's page, with the test room's own server (tools/try.mjs) of the checkout it is given: node serve.mjs <checkout> <port> <verdicts' folder>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [root, port, dir] = process.argv.slice(2), { serve } = await import(pathToFileURL(path.join(root, 'tools/try.mjs')));
await serve({ port: +port, host: '0.0.0.0', dir, dist: path.join(root, 'dist-try'), names: (process.env.NAMES || '').toLowerCase().split(/[\s,]+/).filter(Boolean) });
console.log(`room: open on ${port}`);
