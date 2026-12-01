import { defineConfig, type Connect, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { handleRequest, iceFromEnv } from './src/net/server/handlers';
import { MemoryStore, storeFromEnv } from './src/net/server/store';

/**
 * The signaling API for `vite` and `vite preview`: the same handlers as the Vercel function
 * (api/net/[op].ts), on an in-memory store unless Upstash credentials are in the environment.
 */
function signaling(): Plugin {
  const store = storeFromEnv(process.env) ?? new MemoryStore();
  const ice = iceFromEnv(process.env.CROWN_ICE_SERVERS);
  const mw: Connect.NextHandleFunction = (req, res, next) => {
    const m = req.url?.match(/^\/api\/net\/([a-z]+)/);
    if (!m) return next();
    let text = '';
    req.on('data', (c: Buffer) => (text += c.toString()));
    req.on('end', async () => {
      const r = await handleRequest(m[1], req.method ?? 'GET', (req.headers.origin as string) ?? null, req.headers.host ?? null, text, store, ice);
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

export default defineConfig({
  plugins: [signaling()],
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      input: {
        crown: resolve(__dirname, 'index.html'),
      },
    },
  },
});
