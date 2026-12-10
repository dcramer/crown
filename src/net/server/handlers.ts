/**
 * The signaling API: one function per op, over a `Store`. Shared by the Vercel function
 * (api/net/[op].ts) and the dev server's middleware (vite.config.ts), so dev runs what ships.
 *
 * Keys, all with a TTL: `crown:<ROOM>:n` the join counter, `crown:<ROOM>:m` the members (a sorted set
 * scored by join order), `crown:<ROOM>:p:<peer>` liveness (holds the peer's current order, renewed by
 * `beat`), `crown:<ROOM>:b:<peer>` the peer's mailbox of handshakes. The public list: `crown:rooms` (a sorted set of
 * rooms scored by their last advert, ms) and `crown:ad:<ROOM>` each listed room's advert.
 */
import type { Store } from './store.js';
import {
  AD_TTL_S,
  DEFAULT_ICE,
  isRoomAd,
  MAX_LISTED,
  SIGNAL_OPS,
  type ListReply,
  type RoomAd,
  isSignal,
  MAILBOX_TTL_S,
  MAX_MAILBOX,
  MAX_BODY_BYTES,
  MAX_PEERS,
  PEER_RE,
  PEER_TTL_S,
  ROOM_RE,
  ROOM_TTL_S,
  type BeatReply,
  type IceServer,
  type JoinReply,
  type Mail,
  type MemberInfo,
  type PollReply,
  type SignalErrorCode,
  type SignalOp,
  type SignalReply,
} from '../signal-protocol.js';

class ApiError extends Error {
  constructor(
    readonly code: SignalErrorCode,
    readonly status: number,
  ) {
    super(code);
  }
}

export interface Ctx {
  store: Store;
  ice: IceServer[];
}

const K = (room: string, part: string) => `crown:${room}:${part}`;

function field(body: unknown, name: string, re: RegExp): string {
  const v = (body as Record<string, unknown> | null)?.[name];
  if (typeof v !== 'string' || !re.test(v)) throw new ApiError('bad-request', 400);
  return v;
}
function order(body: unknown): number {
  const v = (body as Record<string, unknown> | null)?.order;
  if (!Number.isSafeInteger(v) || (v as number) < 1) throw new ApiError('bad-request', 400);
  return v as number;
}

/** Members whose liveness still names the order they joined with (a refreshed peer's old session drops out). */
async function live(store: Store, room: string): Promise<MemberInfo[]> {
  const [flat] = (await store.run([['ZRANGE', K(room, 'm'), 0, -1, 'WITHSCORES']])) as [string[]];
  const all: MemberInfo[] = [];
  for (let i = 0; i + 1 < (flat?.length ?? 0); i += 2) all.push({ id: flat[i], order: Number(flat[i + 1]) });
  if (!all.length) return [];
  const [alive] = (await store.run([['MGET', ...all.map((m) => K(room, `p:${m.id}`))]])) as [(string | null)[]];
  return all.filter((m, i) => alive[i] === String(m.order));
}

const ROOMS = 'crown:rooms';

/** The public list: the newest adverts still alive (old entries are swept as it's read). Two pipelines. */
async function list(store: Store): Promise<ListReply> {
  const [, ids] = (await store.run([
    ['ZREMRANGEBYSCORE', ROOMS, '-inf', Date.now() - AD_TTL_S * 1000],
    ['ZRANGE', ROOMS, -MAX_LISTED, -1],
  ])) as [unknown, string[] | null];
  if (!ids?.length) return { rooms: [] };
  const [ads] = (await store.run([['MGET', ...ids.map((r) => `crown:ad:${r}`)]])) as [(string | null)[]];
  const rooms: RoomAd[] = [];
  for (const a of ads) {
    try {
      const ad = a ? (JSON.parse(a) as unknown) : null;
      if (isRoomAd(ad)) rooms.push(ad);
    } catch {
      // a junk entry: skip it
    }
  }
  return { rooms: rooms.reverse() };
}

async function handleOp(op: SignalOp, body: unknown, ctx: Ctx): Promise<unknown> {
  const { store } = ctx;
  if (op === 'list') return list(store);
  const room = field(body, 'room', ROOM_RE);
  const peer = field(body, 'peer', PEER_RE);
  switch (op) {
    case 'join': {
      const others = (await live(store, room)).filter((m) => m.id !== peer);
      if (others.length >= MAX_PEERS - 1) throw new ApiError('full', 409);
      const [n] = (await store.run([
        ['INCR', K(room, 'n')],
        ['EXPIRE', K(room, 'n'), ROOM_TTL_S],
      ])) as [number];
      await store.run([
        ['ZADD', K(room, 'm'), n, peer],
        ['EXPIRE', K(room, 'm'), ROOM_TTL_S],
        ['SET', K(room, `p:${peer}`), n, 'EX', PEER_TTL_S],
      ]);
      const reply: JoinReply = { order: n, members: [...others, { id: peer, order: n }].sort((a, b) => a.order - b.order), ice: ctx.ice };
      return reply;
    }
    case 'beat': {
      const o = order(body);
      const [[held]] = (await store.run([['MGET', K(room, `p:${peer}`)]])) as [(string | null)[]];
      if (held !== String(o)) return { alive: false, members: await live(store, room) } satisfies BeatReply;
      await store.run([
        ['SET', K(room, `p:${peer}`), o, 'EX', PEER_TTL_S],
        ['EXPIRE', K(room, 'm'), ROOM_TTL_S],
        ['EXPIRE', K(room, 'n'), ROOM_TTL_S],
      ]);
      return { alive: true, members: await live(store, room) } satisfies BeatReply;
    }
    case 'leave': {
      const o = order(body);
      const [[held]] = (await store.run([['MGET', K(room, `p:${peer}`)]])) as [(string | null)[]];
      // only the session that holds the place may give it up: a stale tab's goodbye mustn't evict its refresh
      if (held === String(o)) {
        await store.run([['DEL', K(room, `p:${peer}`)], ['ZREM', K(room, 'm'), peer]]);
        // the last one out takes the room off the public list
        if (!(await live(store, room)).length) await store.run([['DEL', `crown:ad:${room}`], ['ZREM', ROOMS, room]]);
      }
      return { ok: true };
    }
    case 'signal': {
      const to = field(body, 'to', PEER_RE);
      const s = (body as Record<string, unknown>).s;
      if (!isSignal(s)) throw new ApiError('bad-request', 400);
      const mail: Mail = { from: peer, s };
      const box = K(room, `b:${to}`);
      await store.run([
        ['RPUSH', box, JSON.stringify(mail)],
        ['LTRIM', box, -MAX_MAILBOX, -1],
        ['EXPIRE', box, MAILBOX_TTL_S],
      ]);
      return { delivered: true } satisfies SignalReply;
    }
    case 'advert': {
      // only the room's host lists it, and only as the place it holds now
      const o = order(body);
      const host = (await live(store, room))[0];
      if (host?.id !== peer || host.order !== o) throw new ApiError('forbidden', 403);
      const ad = (body as Record<string, unknown>).ad;
      if (ad === null) {
        await store.run([['DEL', `crown:ad:${room}`], ['ZREM', ROOMS, room]]);
        return { ok: true };
      }
      if (!isRoomAd(ad) || ad.room !== room) throw new ApiError('bad-request', 400);
      await store.run([
        ['SET', `crown:ad:${room}`, JSON.stringify(ad), 'EX', AD_TTL_S],
        ['ZADD', ROOMS, Date.now(), room],
        ['ZREMRANGEBYRANK', ROOMS, 0, -(MAX_LISTED + 1)],
      ]);
      return { ok: true };
    }
    case 'poll': {
      const [raw] = (await store.run([['LPOP', K(room, `b:${peer}`), MAX_MAILBOX]])) as [string[] | null];
      const mail: Mail[] = [];
      for (const r of raw ?? []) {
        try {
          const m = JSON.parse(r) as Mail;
          if (typeof m.from === 'string' && isSignal(m.s)) mail.push(m);
        } catch {
          // a junk entry: skip it
        }
      }
      return { mail } satisfies PollReply;
    }
  }
}

/** ICE servers for browsers: public STUN, plus whatever `CROWN_ICE_SERVERS` adds (that's how TURN is set up). */
export function iceFromEnv(raw: string | undefined): IceServer[] {
  if (!raw) return DEFAULT_ICE;
  try {
    const extra = JSON.parse(raw) as IceServer[];
    return Array.isArray(extra) ? [...DEFAULT_ICE, ...extra] : DEFAULT_ICE;
  } catch {
    return DEFAULT_ICE;
  }
}

const WINDOW_MS = 60_000;
/** Far above what a NAT full of players needs (a guest polls twice a second while it links, then beats). */
const MAX_PER_WINDOW = 600;
const MAX_TRACKED = 5_000;

/**
 * Fixed-window request limit per client, per function instance (slag's). Best effort: it blunts a loop or a
 * script without spending Redis commands on counting. Real protection against a determined caller is the
 * Vercel Firewall, and Upstash's free tier is a hard cap, so the worst case is online play stopping, not a bill.
 */
export class RateLimiter {
  private hits = new Map<string, number>();
  private start = 0;

  constructor(
    private now: () => number = Date.now,
    private max = MAX_PER_WINDOW,
  ) {}

  allow(client: string): boolean {
    const t = this.now();
    if (t - this.start >= WINDOW_MS || this.hits.size >= MAX_TRACKED) {
      this.start = t;
      this.hits.clear();
    }
    const n = (this.hits.get(client) ?? 0) + 1;
    this.hits.set(client, n);
    return n <= this.max;
  }
}

export interface EdgeRequest {
  op: string;
  method: string;
  /** The browser's Origin header, the Host and X-Forwarded-Host headers. */
  origin: string | null;
  host: string | null;
  forwardedHost?: string | null;
  /** Who's calling, for the rate limit: the client IP as the platform reports it. */
  client: string;
  text: string;
}

/**
 * The HTTP edge, shared by the Vercel function and the dev middleware: method, rate, origin and size checks,
 * then the op. `store` null means the deployment has no Redis connected. Every gate runs before any Redis
 * command, so junk traffic costs a function invocation at most.
 */
export async function handleRequest(req: EdgeRequest, store: Store | null, ice: IceServer[], limiter: RateLimiter): Promise<{ status: number; body: unknown }> {
  const fail = (error: SignalErrorCode, status: number) => ({ status, body: { error } });
  if (req.method !== 'POST') return fail('bad-request', 405);
  if (!(SIGNAL_OPS as readonly string[]).includes(req.op)) return fail('bad-request', 404);
  // browsers on other sites may not use this API (a missing Origin is a non-browser caller: allowed)
  if (req.origin) {
    let host: string;
    try {
      host = new URL(req.origin).host;
    } catch {
      return fail('forbidden', 403);
    }
    if (host !== req.host && host !== req.forwardedHost) return fail('forbidden', 403);
  }
  if (!limiter.allow(req.client)) return fail('rate-limited', 429);
  if (!store) return fail('unconfigured', 503);
  if (req.text.length > MAX_BODY_BYTES) return fail('too-large', 413);
  let body: unknown;
  try {
    body = JSON.parse(req.text);
  } catch {
    return fail('bad-request', 400);
  }
  try {
    return { status: 200, body: await handleOp(req.op as SignalOp, body, { store, ice }) };
  } catch (e) {
    if (e instanceof ApiError) return fail(e.code, e.status);
    console.error('signal store failed:', e instanceof Error ? e.message : 'unknown');
    return fail('store-failed', 503);
  }
}
