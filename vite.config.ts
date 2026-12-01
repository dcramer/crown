import { defineConfig, type Connect, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { handleRequest, iceFromEnv, RateLimiter } from './src/net/server/handlers';
import { MemoryStore, storeFromEnv } from './src/net/server/store';

/**
 * The signaling API for `vite` and `vite preview`: the same handlers as the Vercel function
 * (api/net/[op].ts), on an in-memory store unless Upstash credentials are in the environment.
 */
function signaling(): Plugin {
  const store = storeFromEnv(process.env) ?? new MemoryStore();
  const ice = iceFromEnv(process.env.CROWN_ICE_SERVERS);
  const limiter = new RateLimiter();
  const mw: Connect.NextHandleFunction = (req, res, next) => {
    const m = req.url?.match(/^\/api\/net\/([a-z]+)/);
    if (!m) return next();
    let text = '';
    req.on('data', (c: Buffer) => (text += c.toString()));
    req.on('end', async () => {
      const r = await handleRequest(
        { op: m[1], method: req.method ?? 'GET', origin: (req.headers.origin as string) ?? null, host: req.headers.host ?? null, client: req.socket.remoteAddress ?? 'local', text },
        store,
        ice,
        limiter,
      );
      res.statusCode = r.status;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(r.body));
    });
  };
  return {
    name: 'crown-signaling',
    configureServer: (s) => void s.middlewares.use(mw),
    configurePreviewServer: (s) => void s.middlewares.use(mw),
  };
}

/** A git answer, or undefined where there is no git (a tarball build). */
const git = (args: string) => {
  try {
    return execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || undefined;
  } catch {
    return undefined;
  }
};

export default defineConfig(({ command }) => {
  const env = process.env;
  const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
  // which build this is, for the About dialog and the title screen's corner (src/build.ts)
  const build = {
    version: pkg.version,
    commit: env.VERCEL_GIT_COMMIT_SHA ?? git('rev-parse HEAD') ?? '',
    branch: env.VERCEL_GIT_COMMIT_REF ?? git('rev-parse --abbrev-ref HEAD') ?? '',
    time: new Date().toISOString(),
    env: env.VERCEL_ENV ?? (command === 'serve' ? 'dev' : 'local'),
  };
  return {
    plugins: [signaling()],
    define: { __BUILD__: JSON.stringify(build) },
    build: {
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        input: {
          crown: resolve(__dirname, 'index.html'),
        },
      },
    },
  };
});
