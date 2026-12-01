/**
 * Signaling for online play on Vercel: POST /api/net/<op> with a JSON body sent as text/plain.
 * The logic is shared with the dev server's middleware (src/net/server/handlers.ts). Needs a Redis
 * store from the Vercel Marketplace (Upstash); without one every op answers 503 `unconfigured`.
 * See docs/MULTIPLAYER.md → Deploying.
 *
 * Vercel runs this as Node ESM (package.json `"type": "module"`), which resolves no extensionless
 * imports: everything this file reaches imports with an explicit `.js`, which TypeScript and Vite map
 * back to the `.ts` source.
 */
import { handleRequest, iceFromEnv } from '../../src/net/server/handlers.js';
import { storeFromEnv } from '../../src/net/server/store.js';

declare const process: { env: Record<string, string | undefined> };

export async function POST(req: Request): Promise<Response> {
  const op = new URL(req.url).pathname.split('/').pop() ?? '';
  const text = await req.text();
  const r = await handleRequest(op, req.method, req.headers.get('origin'), req.headers.get('host'), text, storeFromEnv(process.env), iceFromEnv(process.env.CROWN_ICE_SERVERS));
  return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
