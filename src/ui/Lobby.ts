/**
 * The room screen for a networked match (`/?room=<CODE>`): the invite link, the seats, each player's
 * faction, and the host's Start. Everyone who opens the same link is in the same room, as in slag; the
 * first to arrive hosts.
 */
import { ALL_FACTIONS, FACTIONS, type Faction } from '../core/defs';
import { MAX_OBSERVERS, TEAM_BASE, type LobbyState, type NetSession } from '../net/session';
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
    // each filled slot is a side, in slot order: its colour is that side's
    let side = 0;
    const teamName = (a: number) => (a >= TEAM_BASE ? `Team ${a - TEAM_BASE}` : 'On their own');
    const teamPick = (i: number, a: number) =>
      `<select data-team="${i}" title="Team">${[`<option value="${i}"${a < TEAM_BASE ? ' selected' : ''}>On their own</option>`, ...[1, 2, 3, 4].map((n) => `<option value="${TEAM_BASE + n}"${a === TEAM_BASE + n ? ' selected' : ''}>Team ${n}</option>`)].join('')}</select>`;
    const seats = s.slots
      .map((sl, i) => {
        if (sl.kind === 'open' || sl.kind === 'closed') {
          const kind = s.isHost
            ? `<select data-kind="${i}">${['open', 'closed', 'easy', 'normal', 'hard'].map((k) => `<option value="${k}"${k === sl.kind ? ' selected' : ''}>${k === 'open' ? 'Open' : k === 'closed' ? 'Closed' : `${k[0].toUpperCase()}${k.slice(1)} AI`}</option>`).join('')}</select>`
            : '';
          return `<div class="seat ${sl.kind}"><i></i><span class="who">${sl.kind === 'open' ? 'Open seat' : 'Closed'}</span>${kind}</div>`;
        }
        const colour = TEAM_CSS[side++];
        const me = sl.kind === 'human' && sl.peer === s.self;
        const host = i === 0 && sl.kind === 'human';
        let facs: string;
        if (me) facs = `<span class="facs">${ALL_FACTIONS.map((f) => `<button data-f="${f}" class="${f === sl.faction ? 'sel' : ''}">${FACTIONS[f].short}</button>`).join('')}</span>`;
        else if (sl.kind === 'ai' && s.isHost) facs = `<select data-fac="${i}">${ALL_FACTIONS.map((f) => `<option value="${f}"${f === sl.faction ? ' selected' : ''}>${FACTIONS[f].short}</option>`).join('')}</select>`;
        else facs = `<span class="fac">${FACTIONS[sl.faction].short}</span>`;
        const kind = sl.kind === 'ai' && s.isHost ? `<select data-kind="${i}">${['open', 'closed', 'easy', 'normal', 'hard'].map((k) => `<option value="${k}"${k === sl.ai ? ' selected' : ''}>${k === 'open' ? 'Open' : k === 'closed' ? 'Closed' : `${k[0].toUpperCase()}${k.slice(1)} AI`}</option>`).join('')}</select>` : '';
        const team = me || s.isHost ? teamPick(i, sl.alliance) : `<span class="fac">${teamName(sl.alliance)}</span>`;
        const label = [sl.name, host ? 'host' : '', me ? 'you' : ''].filter(Boolean).join(' · ');
        return `<div class="seat${me ? ' me' : ''}"><i style="background:${colour}"></i><span class="who">${esc(label)}</span>${kind}${facs}${team}</div>`;
      })
      .join('');
    const ready = s.ready === true;
    const why = s.refused ?? (s.status === 'unavailable' ? `${STATUS.unavailable}${s.detail === 'unconfigured' ? ': this server has no signaling store set up' : s.detail ? ` (${s.detail})` : ''}` : '');
    this.el.innerHTML = `<div class="panel lobby-panel"><h2>War Council</h2>
      <p class="sub">Room <b class="code">${s.room}</b> · ${why ? `<span class="bad">${esc(why)}</span>` : STATUS[s.status]}</p>
      <div class="invite"><input readonly value="${link}"/><button data-a="copy">Copy Link</button></div>
      <label class="name">Your name <input data-a="name" maxlength="24" value="${esc(mine?.name ?? playerName())}"/></label>
      <div class="seats">${seats}</div>
      <p class="watchers">${s.observers.length ? `Watching (${s.observers.length} of ${MAX_OBSERVERS}): ${esc(s.observers.map((o) => (o.peer === s.self ? `${o.name} (you)` : o.name)).join(', '))}` : `No one watching yet (up to ${MAX_OBSERVERS} may)`}
        <button data-a="watch">${s.watching ? 'Take a seat' : 'Watch instead'}</button></p>
      <p class="map-line">${(() => {
        const m = mapFor(Math.max(2, s.seats.length));
        return `${m.name} (${m.min === m.max ? `${m.min} players` : `${m.min} to ${m.max} players`}): ${m.blurb} Its veins, villages and lairs are drawn anew each battle.`;
      })()}</p>
      <div class="row">${
        s.isHost
          ? `<button data-a="start" class="primary" ${ready ? '' : 'disabled'}>${ready ? 'Start the Battle' : esc(s.ready as string)}</button>`
          : `<button disabled>${mine || s.watching ? 'The host will start the battle' : 'Joining…'}</button>`
      }<button data-a="leave">Leave</button></div></div>`;
    this.el.querySelector<HTMLButtonElement>('[data-a=copy]')!.onclick = () => void navigator.clipboard?.writeText(link);
    this.el.querySelector<HTMLButtonElement>('[data-a=watch]')!.onclick = () => this.session.watch(!s.watching);
    this.el.querySelector<HTMLButtonElement>('[data-a=leave]')!.onclick = () => this.leave();
    this.el.querySelector<HTMLButtonElement>('[data-a=start]')?.addEventListener('click', () => this.session.start());
    this.el.querySelectorAll<HTMLButtonElement>('[data-f]').forEach((b) => (b.onclick = () => this.session.pick(b.dataset.f as Faction)));
    this.el.querySelectorAll<HTMLSelectElement>('[data-kind]').forEach((sel) => {
      sel.onchange = () => {
        const v = sel.value;
        this.session.setSlot(Number(sel.dataset.kind), v === 'open' || v === 'closed' ? { kind: v } : { kind: 'ai', ai: v as 'easy' | 'normal' | 'hard' });
      };
    });
    this.el.querySelectorAll<HTMLSelectElement>('[data-fac]').forEach((sel) => (sel.onchange = () => this.session.setSlot(Number(sel.dataset.fac), { faction: sel.value as Faction })));
    this.el.querySelectorAll<HTMLSelectElement>('[data-team]').forEach((sel) => {
      sel.onchange = () => {
        const i = Number(sel.dataset.team);
        const sl = s.slots[i];
        if (sl.kind === 'human' && sl.peer === s.self) this.session.pick({ alliance: Number(sel.value) });
        else this.session.setSlot(i, { alliance: Number(sel.value) });
      };
    });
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
