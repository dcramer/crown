/**
 * A minimal static host for `dist/`: files only, no SPA fallback, the way Vercel serves the build.
 * Used by the smoke test and tools/balance.mjs.
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(fileURLToPath(import.meta.url), '../../..');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webm': 'video/webm',
};

/** Serve `dir` (default dist/) on a free local port; resolves to `{ server, url }`. */
export function serveDist(dir = join(root, 'dist')) {
  if (!existsSync(join(dir, 'index.html'))) {
    console.error(`${dir}/index.html is missing: run \`npm run build\` first`);
    process.exit(2);
  }
  const server = createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(dir, path));
    if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

/** The Chromium to drive: $CHROME, else the local playwright cache, else playwright's own download (CI). */
export function browserPath() {
  if (process.env.CHROME) return process.env.CHROME;
  const local = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;
  if (!process.env.CI && existsSync(local)) return local;
  return undefined;
}

/** Software WebGL, and no throttling of pages that aren't in front (the balance runner keeps many open). */
export const CHROME_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
