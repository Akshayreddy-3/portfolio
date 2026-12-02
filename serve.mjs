// Local preview: builds the site and every saved design version, then serves
// them at http://localhost:4321 (current site) and
// http://localhost:4321/versions/ (all versions).
// Run with: npm run dev     Stop with Ctrl+C.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 4321;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.woff2': 'font/woff2',
};

// The main build empties dist/, so it runs first; the versions go in after.
execFileSync(process.execPath, [join(ROOT, 'build.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [join(ROOT, 'versions', 'build-all.mjs')], { stdio: 'inherit' });

async function handle(req, res) {
  try {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = join(DIST, path);
    if (!file.startsWith(DIST)) throw new Error('outside dist');
    if ((await stat(file)).isDirectory()) {
      // A folder address without a trailing slash would break relative links.
      if (!req.url.split('?')[0].endsWith('/')) {
        res.writeHead(301, { Location: req.url.split('?')[0] + '/' });
        return res.end();
      }
      file = join(file, 'index.html');
    }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
  }
}

// Listen on both loopback addresses: "localhost" can mean either one, and
// some browsers try the IPv6 one first. Neither is reachable from other devices.
let ready = 0;
for (const host of ['127.0.0.1', '::1']) {
  createServer(handle)
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\nPort ${PORT} is already in use on ${host}. Another preview is probably running:`);
        console.error(`open http://localhost:${PORT}, or stop the other one and run "npm run dev" again.\n`);
        process.exit(1);
      }
      if (host === '::1') return; // no IPv6 on this machine: IPv4 alone is fine
      throw err;
    })
    .listen(PORT, host, () => {
      if (++ready === 1) {
        console.log(`\nPreview running. Leave this window open.`);
        console.log(`  Current site:  http://localhost:${PORT}/`);
        console.log(`  All versions:  http://localhost:${PORT}/versions/`);
        console.log(`Stop with Ctrl+C.\n`);
      }
    });
}
