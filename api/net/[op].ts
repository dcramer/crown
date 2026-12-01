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
import { handleRequest, iceFromEnv, RateLimiter } from '../../src/net/server/handlers.js';
import { storeFromEnv } from '../../src/net/server/store.js';

declare const process: { env: Record<string, string | undefined> };

/** One per function instance: limits are per instance, best effort. */
const limiter = new RateLimiter();

export async function POST(req: Request): Promise<Response> {
  const h = req.headers;
  const r = await handleRequest(
    {
      op: new URL(req.url).pathname.split('/').pop() ?? '',
      method: req.method,
      origin: h.get('origin'),
      host: h.get('host'),
      forwardedHost: h.get('x-forwarded-host'),
      client: h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown',
      // a body past the cap isn't read further than needed to refuse it
      text: Number(h.get('content-length') ?? 0) > 20_000 ? 'x'.repeat(20_001) : await req.text(),
    },
    storeFromEnv(process.env),
    iceFromEnv(process.env.CROWN_ICE_SERVERS),
    limiter,
  );
  return Response.json(r.body, { status: r.status, headers: { 'Cache-Control': 'no-store' } });
}
