/**
 * The signaling API's only state: a sliver of Redis. Handlers speak plain Redis commands, so production
 * (Upstash REST, from the Vercel Marketplace) and dev (in memory) run the same code. Every command is
 * billed, so each op is one pipeline. No client library: one `fetch`. Ported from slag.
 */

export type Cmd = (string | number)[];

export interface Store {
  /** Run commands in order (not atomically), one result per command. Throws if the store can't be reached. */
  run(cmds: Cmd[]): Promise<unknown[]>;
}

/** Credentials as the Vercel Marketplace integration injects them; which pair depends on its setup. */
const ENV_PAIRS = [
  ['KV_REST_API_URL', 'KV_REST_API_TOKEN'],
  ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
] as const;

function upstashStore(url: string, token: string): Store {
  return {
    async run(cmds) {
      const res = await fetch(`${url.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(cmds),
        cache: 'no-store',
      });
      // the token is in the request, never in this message
      if (!res.ok) throw new Error(`store responded ${res.status}`);
      const out = (await res.json()) as { result?: unknown; error?: string }[];
      return out.map((r) => {
        if (r.error) throw new Error('store rejected a command');
        return r.result;
      });
    },
  };
}

/** Upstash from the environment, or null when it isn't set up. */
export function storeFromEnv(env: Record<string, string | undefined>): Store | null {
  for (const [u, t] of ENV_PAIRS) if (env[u] && env[t]) return upstashStore(env[u]!, env[t]!);
  return null;
}

interface Entry {
  v: string | string[] | Map<string, number>;
  /** ms epoch; undefined = no TTL. */
  until?: number;
}

/**
 * The subset of Redis the handlers use, answering in Upstash's REST shapes (strings for scores, null for
 * missing). One process only: right for the dev server, useless across serverless instances.
 */
export class MemoryStore implements Store {
  private keys = new Map<string, Entry>();

  constructor(private now: () => number = Date.now) {}

  private live(key: string): Entry | undefined {
    const e = this.keys.get(key);
    if (e?.until !== undefined && e.until <= this.now()) {
      this.keys.delete(key);
      return undefined;
    }
    return e;
  }

  async run(cmds: Cmd[]): Promise<unknown[]> {
    return cmds.map((c) => this.one(c));
  }

  private one([op, key, ...a]: Cmd): unknown {
    const k = String(key);
    const e = this.live(k);
    switch (String(op).toUpperCase()) {
      case 'INCR': {
        const n = Number(e?.v ?? 0) + 1;
        this.keys.set(k, { v: String(n), until: e?.until });
        return n;
      }
      case 'SET': {
        const until = String(a[1]).toUpperCase() === 'EX' ? this.now() + Number(a[2]) * 1000 : undefined;
        this.keys.set(k, { v: String(a[0]), until });
        return 'OK';
      }
      case 'MGET':
        return [k, ...a.map(String)].map((x) => {
          const v = this.live(x)?.v;
          return typeof v === 'string' ? v : null;
        });
      case 'DEL':
        return this.keys.delete(k) ? 1 : 0;
      case 'EXPIRE':
        if (!e) return 0;
        e.until = this.now() + Number(a[0]) * 1000;
        return 1;
      case 'ZADD': {
        const m = e?.v instanceof Map ? e.v : new Map<string, number>();
        m.set(String(a[1]), Number(a[0]));
        this.keys.set(k, { v: m, until: e?.until });
        return 1;
      }
      case 'ZREM': {
        const m = e?.v instanceof Map ? e.v : null;
        return m?.delete(String(a[0])) ? 1 : 0;
      }
      case 'ZRANGE': {
        const m = e?.v instanceof Map ? e.v : new Map<string, number>();
        const all = [...m.entries()].sort((x, y) => x[1] - y[1]);
        const at = (i: number) => (i < 0 ? all.length + i : i);
        const part = all.slice(Math.max(0, at(Number(a[0]))), at(Number(a[1])) + 1);
        return a.some((x) => String(x).toUpperCase() === 'WITHSCORES') ? part.flatMap(([id, s]) => [id, String(s)]) : part.map(([id]) => id);
      }
      case 'ZREMRANGEBYSCORE': {
        const m = e?.v instanceof Map ? e.v : null;
        const lo = a[0] === '-inf' ? -Infinity : Number(a[0]);
        const hi = a[1] === '+inf' ? Infinity : Number(a[1]);
        let n = 0;
        for (const [id, sc] of m ?? []) if (sc >= lo && sc <= hi && m!.delete(id)) n++;
        return n;
      }
      case 'ZREMRANGEBYRANK': {
        const m = e?.v instanceof Map ? e.v : null;
        if (!m) return 0;
        const all = [...m.entries()].sort((x, y) => x[1] - y[1]);
        const at = (i: number) => (i < 0 ? all.length + i : i);
        const gone = all.slice(Math.max(0, at(Number(a[0]))), at(Number(a[1])) + 1);
        for (const [id] of gone) m.delete(id);
        return gone.length;
      }
      case 'RPUSH': {
        const l = Array.isArray(e?.v) ? e.v : [];
        l.push(...a.map(String));
        this.keys.set(k, { v: l, until: e?.until });
        return l.length;
      }
      case 'LTRIM': {
        if (!Array.isArray(e?.v)) return 'OK';
        const start = Number(a[0]);
        e.v = e.v.slice(start < 0 ? Math.max(0, e.v.length + start) : start);
        return 'OK';
      }
      case 'LPOP': {
        if (!Array.isArray(e?.v)) return null;
        const out = e.v.splice(0, Number(a[0] ?? 1));
        if (!e.v.length) this.keys.delete(k);
        return out;
      }
      default:
        throw new Error(`MemoryStore: unsupported ${String(op)}`);
    }
  }
}
