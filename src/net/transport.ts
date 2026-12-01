/**
 * Room transports, after slag's. A transport links this browser to the others in room `<CODE>` and
 * carries JSON messages. The topology is a star around the host: the member with the lowest join order.
 * Guests link only to the host; the host relays nothing itself, it sequences (src/net/session.ts).
 *
 * - `WebRtcTransport`: the real one. Peers find each other through the signaling API
 *   (src/net/server/handlers.ts), trade one offer and one answer, then talk over a reliable, ordered
 *   data channel. The API only sees a heartbeat after that.
 * - `BroadcastTransport`: BroadcastChannel between tabs of one browser, no server at all (`&net=bc`).
 */
import { BEAT_MS, type IceServer, type JoinReply, type Mail, type MemberInfo, type Signal, type SignalErrorCode } from './signal-protocol';

export type LinkStatus = 'connecting' | 'open' | 'reconnecting' | 'closed' | 'unavailable';

export interface TransportHandlers {
  status(s: LinkStatus, detail?: SignalErrorCode | string): void;
  /** Peers this one has an open link to, changed (the host: its guests; a guest: the host). */
  links(peers: string[]): void;
  message(from: string, data: unknown): void;
}

export interface Transport {
  readonly self: string;
  /** The host's peer id once known: this peer's own when it hosts. */
  readonly host: string | null;
  start(h: TransportHandlers): void;
  /** To one peer, or to every linked peer. */
  send(data: unknown, to?: string): void;
  close(): void;
}

/** A peer id for this tab: kept across a refresh (sessionStorage), new for a new tab. */
export function peerId(): string {
  const k = 'crown.peer';
  let id = sessionStorage.getItem(k);
  if (!id) {
    id = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
    sessionStorage.setItem(k, id);
  }
  return id;
}

// ---------------------------------------------------------------- signaling client

class SignalError extends Error {
  constructor(readonly code: SignalErrorCode | 'network') {
    super(code);
  }
}

class Signaling {
  constructor(
    private room: string,
    private peer: string,
  ) {}
  private async call<T>(op: string, extra: Record<string, unknown> = {}): Promise<T> {
    let res: Response;
    try {
      // text/plain keeps it a CORS-simple request, as slag's does
      res = await fetch(`/api/net/${op}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ room: this.room, peer: this.peer, ...extra }) });
    } catch {
      throw new SignalError('network');
    }
    const body = (await res.json().catch(() => ({}))) as T & { error?: SignalErrorCode };
    if (!res.ok) throw new SignalError(body.error ?? 'store-failed');
    return body;
  }
  join = () => this.call<JoinReply>('join');
  beat = (order: number) => this.call<{ alive: boolean; members: MemberInfo[] }>('beat', { order });
  send = (to: string, s: Signal) => this.call<{ delivered: boolean }>('signal', { to, s });
  poll = () => this.call<{ mail: Mail[] }>('poll').then((r) => r.mail);
  leave(order: number) {
    navigator.sendBeacon?.(`/api/net/leave`, JSON.stringify({ room: this.room, peer: this.peer, order }));
  }
}

// ---------------------------------------------------------------- WebRTC

const ICE_GATHER_MS = 1500;
/** A guest's handshake that hasn't opened by now is tried again. */
const LINK_TIMEOUT_MS = 10_000;

function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', check);
      resolve();
    };
    const check = () => pc.iceGatheringState === 'complete' && done();
    const timer = setTimeout(done, ICE_GATHER_MS);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

interface Link {
  pc: RTCPeerConnection;
  ch: RTCDataChannel | null;
  attempt: string;
}

export class WebRtcTransport implements Transport {
  readonly self = peerId();
  host: string | null = null;
  private sig: Signaling;
  private h: TransportHandlers | null = null;
  private order = 0;
  private ice: IceServer[] = [];
  private links = new Map<string, Link>();
  private timers: ReturnType<typeof setInterval>[] = [];
  private closed = false;
  private polling = false;

  constructor(readonly room: string) {
    this.sig = new Signaling(room, this.self);
  }

  start(h: TransportHandlers) {
    this.h = h;
    h.status('connecting');
    addEventListener('pagehide', () => this.close());
    void this.join();
  }

  private async join() {
    try {
      const r = await this.sig.join();
      this.order = r.order;
      this.ice = r.ice;
      this.host = r.members[0].id;
    } catch (e) {
      this.h?.status('unavailable', e instanceof SignalError ? e.code : 'network');
      return;
    }
    this.timers.push(setInterval(() => void this.beat(), BEAT_MS));
    // the host polls for guests' offers all match long (a refresh or a dropped link offers again);
    // a guest only while its handshake is in flight
    this.timers.push(setInterval(() => void this.pollMail(), this.host === this.self ? 1000 : 500));
    if (this.host === this.self) this.h?.status('open');
    else void this.connect();
  }

  private async beat() {
    try {
      const r = await this.sig.beat(this.order);
      if (!r.alive) {
        // the store forgot us (a long stall): take a new place; links already up carry on
        const j = await this.sig.join();
        this.order = j.order;
      }
    } catch {
      // the API being down doesn't touch open links
    }
  }

  private linked() {
    this.h?.links([...this.links.entries()].filter(([, l]) => l.ch?.readyState === 'open').map(([id]) => id));
  }

  private wire(peer: string, l: Link, ch: RTCDataChannel) {
    l.ch = ch;
    ch.onopen = () => {
      if (peer === this.host) this.h?.status('open');
      this.linked();
    };
    ch.onmessage = (e) => {
      try {
        this.h?.message(peer, JSON.parse(String(e.data)));
      } catch {
        // not ours: drop it
      }
    };
    ch.onclose = () => {
      if (this.links.get(peer) !== l) return;
      this.links.delete(peer);
      l.pc.close();
      this.linked();
      if (peer === this.host && !this.closed) {
        this.h?.status('reconnecting');
        setTimeout(() => void this.connect(), 1000);
      }
    };
  }

  /** A guest offers to the host, and tries again until a link opens. */
  private async connect() {
    if (this.closed || !this.host || this.host === this.self) return;
    const host = this.host;
    const old = this.links.get(host);
    if (old?.ch?.readyState === 'open') return;
    old?.pc.close();
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const l: Link = { pc, ch: null, attempt: Math.random().toString(36).slice(2, 10) };
    this.links.set(host, l);
    this.wire(host, l, pc.createDataChannel('rel', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    try {
      await this.sig.send(host, { k: 'offer', c: l.attempt, sdp: pc.localDescription!.sdp });
    } catch {
      // the API hiccuped: the timeout below tries again
    }
    this.polling = true;
    setTimeout(() => {
      if (this.links.get(host) !== l || l.ch?.readyState === 'open' || this.closed) return;
      // no answer: perhaps the host we picked left without a goodbye. Ask the store who's still here.
      void this.sig
        .beat(this.order)
        .then((r) => {
          if (r.alive && r.members.length) this.host = r.members[0].id;
        })
        .catch(() => {})
        .finally(() => {
          if (this.host === this.self) {
            this.links.delete(host);
            l.pc.close();
            this.h?.status('open');
          } else void this.connect();
        });
    }, LINK_TIMEOUT_MS);
  }

  private async pollMail() {
    if (this.closed || (this.host !== this.self && !this.polling)) return;
    let mail: Mail[];
    try {
      mail = await this.sig.poll();
    } catch {
      return;
    }
    for (const m of mail) {
      if (m.s.k === 'answer') {
        const l = this.links.get(m.from);
        if (!l || l.attempt !== m.s.c || l.pc.signalingState !== 'have-local-offer') continue;
        await l.pc.setRemoteDescription({ type: 'answer', sdp: m.s.sdp }).catch(() => {});
        this.polling = false;
      } else if (this.host === this.self) await this.answer(m.from, m.s.c, m.s.sdp);
    }
  }

  /** The host takes a guest's offer: a fresh link replaces any old one with that peer. */
  private async answer(peer: string, attempt: string, sdp: string) {
    this.links.get(peer)?.pc.close();
    const pc = new RTCPeerConnection({ iceServers: this.ice });
    const l: Link = { pc, ch: null, attempt };
    this.links.set(peer, l);
    pc.ondatachannel = (e) => this.wire(peer, l, e.channel);
    await pc.setRemoteDescription({ type: 'offer', sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    await this.sig.send(peer, { k: 'answer', c: attempt, sdp: pc.localDescription!.sdp }).catch(() => {});
  }

  send(data: unknown, to?: string) {
    const s = JSON.stringify(data);
    for (const [id, l] of this.links) {
      if (to && id !== to) continue;
      if (l.ch?.readyState === 'open') l.ch.send(s);
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    for (const t of this.timers) clearInterval(t);
    for (const l of this.links.values()) l.pc.close();
    this.links.clear();
    if (this.order) this.sig.leave(this.order);
    this.h?.status('closed');
  }
}

// ---------------------------------------------------------------- BroadcastChannel

type BcPacket = { k: 'hello' | 'beat' | 'bye'; from: string; at: number; reply?: boolean } | { k: 'msg'; from: string; to?: string; d: string };

/**
 * Tabs of one browser, no server: `&net=bc`. Join order is when each tab arrived; the earliest hosts.
 * Every tab hears everything, so the star is only in who talks to whom.
 */
export class BroadcastTransport implements Transport {
  readonly self = peerId();
  host: string | null = null;
  private ch: BroadcastChannel | null = null;
  private h: TransportHandlers | null = null;
  private seen = new Map<string, { at: number; last: number }>();
  private at = Date.now();
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastLinks = '';

  constructor(readonly room: string) {}

  start(h: TransportHandlers) {
    this.h = h;
    this.ch = new BroadcastChannel(`crown-room-${this.room}`);
    this.ch.onmessage = (e) => this.onPacket(e.data as BcPacket);
    this.post({ k: 'hello', from: this.self, at: this.at });
    addEventListener('pagehide', () => this.close());
    this.timer = setInterval(() => {
      this.post({ k: 'beat', from: this.self, at: this.at });
      for (const [id, s] of this.seen) if (Date.now() - s.last > 3000) this.seen.delete(id);
      this.emit();
    }, 500);
    // give tabs already here a moment to answer, so a newcomer doesn't take itself for the host
    setTimeout(() => {
      this.ready = true;
      this.emit();
      h.status('open');
    }, 400);
  }
  private ready = false;

  private post(p: BcPacket) {
    try {
      this.ch?.postMessage(p);
    } catch {
      // closed
    }
  }

  private onPacket(p: BcPacket) {
    if (p.from === this.self) return;
    if (p.k === 'msg') {
      if ((!p.to || p.to === this.self) && this.seen.has(p.from)) this.h?.message(p.from, JSON.parse(p.d));
      return;
    }
    if (p.k === 'bye') this.seen.delete(p.from);
    else {
      this.seen.set(p.from, { at: p.at, last: Date.now() });
      if (p.k === 'hello' && !p.reply) this.post({ k: 'hello', from: this.self, at: this.at, reply: true });
    }
    this.emit();
  }

  private emit() {
    if (!this.ready) return;
    const all = [{ id: this.self, at: this.at }, ...[...this.seen].map(([id, s]) => ({ id, at: s.at }))].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
    this.host = all[0].id;
    const links = this.host === this.self ? all.slice(1).map((m) => m.id) : [this.host];
    const sig = links.join();
    if (sig === this.lastLinks) return;
    this.lastLinks = sig;
    this.h?.links(links);
  }

  send(data: unknown, to?: string) {
    if (!to && this.host !== this.self) to = this.host ?? undefined;
    this.post({ k: 'msg', from: this.self, to, d: JSON.stringify(data) });
  }

  close() {
    if (!this.ch) return;
    this.post({ k: 'bye', from: this.self, at: this.at });
    if (this.timer) clearInterval(this.timer);
    this.ch.close();
    this.ch = null;
    this.h?.status('closed');
  }
}
