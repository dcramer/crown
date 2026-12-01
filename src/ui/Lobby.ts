/**
 * The room screen for a networked match (`/?room=<CODE>`): the invite link, the seats, each player's
 * faction, and the host's Start. Everyone who opens the same link is in the same room, as in slag; the
 * first to arrive hosts.
 */
import { ALL_FACTIONS, FACTIONS, type Faction } from '../core/defs';
import type { LobbyState, NetSession } from '../net/session';
import { ROOM_ALPHABET } from '../net/signal-protocol';
import { TEAM_CSS } from '../pixel/palette';
import { mapFor } from '../world/maps';
import { pushLayer } from './layer';
import { shell } from '../shell';


/** A fresh room code: five characters players can read out to each other. */
export function newRoomCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('');
}

export function playerName(): string {
  let n = localStorage.getItem('crown.name');
  if (!n) {
    n = `Lord ${['Aldric', 'Brann', 'Cedric', 'Dunmore', 'Edda', 'Fenwick', 'Garrow', 'Hale'][Math.floor(Math.random() * 8)]}`;
    localStorage.setItem('crown.name', n);
  }
  return n;
}

const STATUS: Record<string, string> = {
  connecting: 'Finding the room…',
  open: 'Connected',
  reconnecting: 'Reconnecting…',
  closed: 'Disconnected',
  unavailable: 'Online play is unavailable',
};

export class Lobby {
  readonly el: HTMLDivElement;
  private state: LobbyState | null = null;

  private pop: () => void;

  /** `leave` backs out to the title (the Leave button, or Esc). */
  constructor(
    private session: NetSession,
    private leave: () => void = () => shell.toTitle(),
  ) {
    this.el = document.createElement('div');
    this.el.className = 'modal lobby';
    // up at once, before the signaling server answers
    this.el.innerHTML = `<div class="panel lobby-panel"><h2>War Council</h2><p class="sub">Room <b class="code">${esc(session.room)}</b> · Connecting…</p><div class="row"><button data-a="leave">Leave</button></div></div>`;
    this.el.querySelector<HTMLButtonElement>('[data-a=leave]')!.onclick = () => this.leave();
    document.body.appendChild(this.el);
    this.pop = pushLayer({ el: this.el, back: () => this.leave(), dismiss: () => this.close() });
    session.onLobby = (s) => this.render(s);
  }

  private render(s: LobbyState) {
    this.state = s;
    // don't snatch the name field from someone typing in it
    const typing = document.activeElement === this.el.querySelector('[data-a=name]') ? (document.activeElement as HTMLInputElement).value : null;
    const link = `${location.origin}${location.pathname}?room=${s.room}${new URLSearchParams(location.search).get('net') === 'bc' ? '&net=bc' : ''}`;
    const mine = s.seats.find((x) => x.peer === s.self);
    const seats = Array.from({ length: s.max }, (_, i) => {
      const x = s.seats[i];
      if (!x) return `<div class="seat open"><i style="background:${TEAM_CSS[i]}"></i><span class="who">Open seat</span></div>`;
      const me = x.peer === s.self;
      const facs = me
        ? `<span class="facs">${ALL_FACTIONS.map((f) => `<button data-f="${f}" class="${f === x.faction ? 'sel' : ''}">${FACTIONS[f].short}</button>`).join('')}</span>`
        : `<span class="fac">${FACTIONS[x.faction].short}</span>`;
      return `<div class="seat${me ? ' me' : ''}"><i style="background:${TEAM_CSS[i]}"></i><span class="who">${esc([x.name, i === 0 ? 'host' : '', me ? 'you' : ''].filter(Boolean).join(' · '))}</span>${facs}</div>`;
    }).join('');
    const ready = s.seats.length >= 2;
    const why = s.refused ?? (s.status === 'unavailable' ? `${STATUS.unavailable}${s.detail === 'unconfigured' ? ': this server has no signaling store set up' : s.detail ? ` (${s.detail})` : ''}` : '');
    this.el.innerHTML = `<div class="panel lobby-panel"><h2>War Council</h2>
      <p class="sub">Room <b class="code">${s.room}</b> · ${why ? `<span class="bad">${esc(why)}</span>` : STATUS[s.status]}</p>
      <div class="invite"><input readonly value="${link}"/><button data-a="copy">Copy Link</button></div>
      <label class="name">Your name <input data-a="name" maxlength="24" value="${esc(mine?.name ?? playerName())}"/></label>
      <div class="seats${s.max > 4 ? ' two' : ''}">${seats}</div>
      <p class="map-line">${(() => {
        const m = mapFor(Math.max(2, s.seats.length));
        return `${m.name} (${m.min === m.max ? `${m.min} players` : `${m.min} to ${m.max} players`}): ${m.blurb} Its veins, villages and lairs are drawn anew each battle.`;
      })()}</p>
      <div class="row">${
        s.isHost
          ? `<button data-a="start" class="primary" ${ready ? '' : 'disabled'}>${ready ? 'Start the Battle' : 'Waiting for players…'}</button>`
          : `<button disabled>${mine ? 'The host will start the battle' : 'Joining…'}</button>`
      }<button data-a="leave">Leave</button></div></div>`;
    this.el.querySelector<HTMLButtonElement>('[data-a=copy]')!.onclick = () => void navigator.clipboard?.writeText(link);
    this.el.querySelector<HTMLButtonElement>('[data-a=leave]')!.onclick = () => this.leave();
    this.el.querySelector<HTMLButtonElement>('[data-a=start]')?.addEventListener('click', () => this.session.start());
    this.el.querySelectorAll<HTMLButtonElement>('[data-f]').forEach((b) => (b.onclick = () => this.session.pick(b.dataset.f as Faction)));
    const name = this.el.querySelector<HTMLInputElement>('[data-a=name]')!;
    if (typing !== null) {
      name.value = typing;
      name.focus();
    }
    name.onchange = () => {
      const n = name.value.trim().slice(0, 24);
      if (!n) return;
      localStorage.setItem('crown.name', n);
      this.session.rename(n);
    };
  }

  close() {
    this.el.remove();
    this.pop();
  }
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
