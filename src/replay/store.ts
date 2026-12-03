/** Replays kept in this browser (IndexedDB), the newest few. Export and import move one as a small gzipped file. */
import type { Recording } from './log';
import { validCommand } from '../core/Commands';
import { ALL_FACTIONS, MAX_SIDES, PURSE_KEYS } from '../core/defs';
import { mapById } from '../world/maps';

export type Stored = Recording & { id: number };
const DIFFS = ['easy', 'normal', 'hard'];

/** How many are kept; the oldest go first. */
const KEEP = 20;

let db: Promise<IDBDatabase> | null = null;
function open() {
  db ??= new Promise((ok, fail) => {
    const req = indexedDB.open('crown', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('replays', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => {
      db = null;
      fail(req.error);
    };
  });
  return db;
}

function done<T>(req: IDBRequest<T>) {
  return new Promise<T>((ok, fail) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}

async function store(mode: IDBTransactionMode) {
  return (await open()).transaction('replays', mode).objectStore('replays');
}

/** Newest first. */
export async function list(): Promise<Stored[]> {
  const all = await done((await store('readonly')).getAll() as IDBRequest<Stored[]>);
  return all.sort((a, b) => b.id - a.id);
}

export async function get(id: number): Promise<Stored | undefined> {
  return done((await store('readonly')).get(id) as IDBRequest<Stored | undefined>);
}

/** Keep a recording; the oldest past the limit are let go. Returns its id. */
export async function put(r: Recording): Promise<number> {
  const id = (await done((await store('readwrite')).add(r))) as number;
  for (const old of (await list()).slice(KEEP)) await remove(old.id);
  return id;
}

export async function remove(id: number) {
  await done((await store('readwrite')).delete(id));
}

/** A recording as a small file: gzipped JSON. */
export async function toFile(r: Recording): Promise<Blob> {
  const { id: _, ...plain } = r as Stored;
  const json = new Blob([JSON.stringify(plain)]);
  return new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}

/** A file from `toFile` (or plain JSON). Throws on anything that isn't a recording. */
export async function fromFile(f: Blob): Promise<Recording> {
  const head = new Uint8Array(await f.slice(0, 2).arrayBuffer());
  const gz = head[0] === 0x1f && head[1] === 0x8b;
  const text = await new Response(gz ? f.stream().pipeThrough(new DecompressionStream('gzip')) : f).text();
  const r = JSON.parse(text) as Recording;
  if (!valid(r)) throw new Error('Not a Crown recording');
  // only what a recording holds: no id of another browser's, and no options beyond the sim's own
  const o = r.opts;
  const opts: Recording['opts'] = { faction: o.faction, enemyFaction: o.enemyFaction, difficulty: o.difficulty, spectate: !!o.spectate, seed: o.seed };
  if (o.difficulty0 && DIFFS.includes(o.difficulty0)) opts.difficulty0 = o.difficulty0;
  if (Number.isSafeInteger(o.localTeam)) opts.localTeam = o.localTeam;
  if (o.online) opts.online = true;
  if (o.sides) opts.sides = o.sides;
  if (o.layout !== undefined) opts.layout = o.layout;
  if (o.map) opts.map = o.map;
  if (o.alliances) opts.alliances = o.alliances;
  if (o.ai) opts.ai = o.ai;
  const out: Recording = { v: 1, build: r.build, opts, log: r.log.map((s) => ({ f: s.f, t: s.t, c: s.c })), frames: r.frames, hash: r.hash, result: r.result, at: r.at };
  const tl = r.timeline;
  // only drawn, never simulated: kept when it's the right shape, dropped otherwise
  const nums = (a: unknown): a is number[] => Array.isArray(a) && a.length === tl!.t.length && a.every(Number.isFinite);
  const rows = (a: unknown): a is number[][] => Array.isArray(a) && a.length <= MAX_SIDES && a.every(nums);
  if (tl && Array.isArray(tl.t) && tl.t.length <= 10000 && tl.t.every(Number.isFinite) && rows(tl.army) && rows(tl.income)) out.timeline = { t: tl.t, army: tl.army, income: tl.income };
  return out;
}

/** A file is someone else's data: the shape playback relies on, with every command as a peer's would be checked. */
function valid(r: Recording) {
  if (r?.v !== 1 || typeof r.opts !== 'object' || !Array.isArray(r.log) || !Number.isSafeInteger(r.frames) || !Number.isSafeInteger(r.hash)) return false;
  const o = r.opts;
  const sides = o.sides ?? [o.faction, o.enemyFaction];
  if (!Array.isArray(sides) || sides.length < 2 || sides.length > MAX_SIDES || !sides.every((f) => ALL_FACTIONS.includes(f))) return false;
  if (!DIFFS.includes(o.difficulty) || !Number.isSafeInteger(o.seed)) return false;
  if (o.layout !== undefined && !Number.isSafeInteger(o.layout)) return false;
  if (o.map !== undefined && !mapById(o.map)) return false;
  if (o.alliances !== undefined && !(Array.isArray(o.alliances) && o.alliances.length === sides.length && o.alliances.every((a) => Number.isSafeInteger(a) && a >= 0))) return false;
  if (o.ai !== undefined && !(Array.isArray(o.ai) && o.ai.length === sides.length && o.ai.every((d) => d === null || DIFFS.includes(d)))) return false;
  if (o.purse !== undefined && !PURSE_KEYS.includes(o.purse)) return false;
  if (o.localTeam !== undefined && !(Number.isSafeInteger(o.localTeam) && o.localTeam >= 0 && o.localTeam < sides.length)) return false;
  let f = 0;
  for (const s of r.log) {
    if (!Number.isSafeInteger(s?.f) || s.f < f || s.f > r.frames || !Number.isSafeInteger(s.t) || s.t < 0 || s.t >= sides.length || !validCommand(s.c)) return false;
    f = s.f;
  }
  return typeof r.build === 'string' && Number.isFinite(r.at) && ['won', 'lost', 'unfinished'].includes(r.result);
}
