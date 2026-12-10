/**
 * Wire contract between browsers and the signaling API (api/net/[op].ts on Vercel, a Vite middleware in
 * dev). Pure data and validators: the server imports this and nothing else from the game.
 *
 * The API only finds the other player and carries the WebRTC handshake (an offer and an answer, each
 * with its ICE candidates). Once the data channel is up the game talks peer to peer; the API sees a
 * heartbeat every 20 s. Modelled on slag's (docs/MULTIPLAYER.md).
 */

export const SIGNAL_OPS = ['join', 'beat', 'leave', 'signal', 'poll', 'advert', 'list'] as const;
export type SignalOp = (typeof SIGNAL_OPS)[number];

/** Players in one match. The host uploads every bundle to each, so this stays small. */
export const MAX_PLAYERS = 8;
/**
 * People watching one match. Each is one more link from the host carrying only the command stream (tens of
 * bytes a frame); docs/MULTIPLAYER.md "Observers" has what one host was measured to carry.
 */
export const MAX_OBSERVERS = 16;
/** Peers in a room: the players and the watchers, plus room for stale entries while someone reconnects. */
export const MAX_PEERS = MAX_PLAYERS + MAX_OBSERVERS + 2;
const MAX_SDP_CHARS = 16_000;
export const MAX_BODY_BYTES = 20_000;
/** Messages queued for one peer; older ones are dropped. */
export const MAX_MAILBOX = 16;
/** A peer that hasn't beaten for this long is gone. Several BEAT_MS. */
export const PEER_TTL_S = 50;
/** The room's member set outlives its peers briefly; every beat renews it. */
export const ROOM_TTL_S = 600;
/** Unread handshakes are useless after this. */
export const MAILBOX_TTL_S = 30;
export const BEAT_MS = 20_000;

/** Room codes: what players read out to each other, so no 0/O or 1/I. */
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_RE = /^[A-Z0-9]{4,12}$/;
export const PEER_RE = /^[A-Za-z0-9_-]{4,40}$/;
const ATTEMPT_RE = /^[a-z0-9]{1,16}$/;

export interface MemberInfo {
  id: string;
  /** Join order: lower joined earlier. The lowest live order hosts. */
  order: number;
}

/** Same fields as the DOM's RTCIceServer, restated so the server needs no DOM types. */
export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** A handshake message from one peer to another. `c` names the attempt, so a stale answer is ignored. */
export type Signal = { k: 'offer'; c: string; sdp: string } | { k: 'answer'; c: string; sdp: string };

export interface Mail {
  from: string;
  s: Signal;
}

export interface JoinReply {
  order: number;
  members: MemberInfo[];
  ice: IceServer[];
}
export interface BeatReply {
  /** False when the store has forgotten this peer (it lapsed): join again. */
  alive: boolean;
  members: MemberInfo[];
}
export interface SignalReply {
  delivered: boolean;
}
export interface PollReply {
  mail: Mail[];
}

export type SignalErrorCode = 'unconfigured' | 'full' | 'bad-request' | 'forbidden' | 'too-large' | 'rate-limited' | 'store-failed';

export function isSignal(v: unknown): v is Signal {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  if (typeof s.c !== 'string' || !ATTEMPT_RE.test(s.c)) return false;
  if (typeof s.sdp !== 'string' || s.sdp.length === 0 || s.sdp.length > MAX_SDP_CHARS) return false;
  return s.k === 'offer' || s.k === 'answer';
}

/**
 * A room on the public list (the title's Open Games): what its host advertises. The host renews it every beat and
 * when its lobby changes; it lapses AD_TTL_S after the host goes quiet.
 */
export interface RoomAd {
  room: string;
  /** The host's name. */
  host: string;
  mode: string;
  map: string;
  /** Seats filled (people and computers), of `seats` in play; `open` of them free for a joiner. */
  filled: number;
  seats: number;
  open: number;
  watchers: number;
  /** Under way: a joiner watches. */
  playing: boolean;
}
export const AD_TTL_S = 50;
/** Rooms the list holds at most (the newest adverts). */
export const MAX_LISTED = 40;
export interface ListReply {
  rooms: RoomAd[];
}
const ID_RE = /^[a-z0-9-]{1,16}$/;
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= 64;

/** A well-formed advert (its room is checked against the request's own). */
export function isRoomAd(v: unknown): v is RoomAd {
  if (typeof v !== 'object' || v === null) return false;
  const a = v as Record<string, unknown>;
  return (
    typeof a.room === 'string' && ROOM_RE.test(a.room) &&
    typeof a.host === 'string' && a.host.length <= 24 && !/[\u0000-\u001f\u007f<>]/.test(a.host) &&
    typeof a.mode === 'string' && ID_RE.test(a.mode) &&
    typeof a.map === 'string' && ID_RE.test(a.map) &&
    count(a.filled) && count(a.seats) && count(a.open) && count(a.watchers) &&
    typeof a.playing === 'boolean'
  );
}

/** Public STUN only. TURN comes from the server's `CROWN_ICE_SERVERS`. */
export const DEFAULT_ICE: IceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
