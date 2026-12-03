/**
 * In-match chat for online games. Enter opens a one-line box at the foot of the HUD (a layer, so no key
 * reaches the game while typing); Enter sends and Esc closes. Tab, or a `/t ` prefix, sends to allies only
 * (`/a ` to everyone). Lines show among the notices with the speaker's name in their side's colour for about
 * eight seconds, built as text, never as markup.
 *
 * Presentation only: a line goes through the session beside the commands (src/net/session.ts `chat`), never
 * into the sim, the state hash or the replay. In a game on this machine alone, Enter says chat is for online games.
 */
import type { Game } from '../core/Game';
import type { NetSession, ChatLine } from '../net/session';
import { CHAT_MAX } from '../net/session';
import { TEAM_CSS } from '../pixel/palette';
import { layersOpen, pushLayer } from './layer';

/** How long a line stays up, in seconds. */
const LIFE = 8;

interface Notices {
  message(text: string, kind: 'good' | 'bad' | 'warn' | 'info'): void;
  notice(el: HTMLElement, life: number): void;
}

export function mountChat(game: Game, hud: Notices, session: NetSession | null) {
  const signal = game.life.signal;
  const bar = document.createElement('div');
  bar.className = 'chat-bar hidden';
  bar.innerHTML = `<span class="chat-to"></span><input class="chat-in" maxlength="${CHAT_MAX}" spellcheck="false" autocomplete="off" aria-label="Chat"/><span class="chat-keys">Tab: all or allies · Enter: send · Esc: close</span>`;
  document.body.append(bar);
  signal.addEventListener('abort', () => bar.remove());
  const to = bar.querySelector<HTMLElement>('.chat-to')!;
  const input = bar.querySelector<HTMLInputElement>('.chat-in')!;

  const hasAllies = () => game.teams().some((t) => t !== game.localTeam && game.allied(t, game.localTeam));
  let team = false;
  const label = () => {
    to.textContent = team ? 'To allies:' : 'To all:';
    bar.classList.toggle('team', team);
  };

  let close: (() => void) | null = null;
  const shut = () => {
    bar.classList.add('hidden');
    input.value = '';
    const c = close;
    close = null;
    c?.();
  };
  const send = () => {
    let text = input.value;
    let toTeam = team;
    // a prefix picks who hears this one line
    const pre = /^\/(t|team|a|all)\s+/i.exec(text);
    if (pre) {
      toTeam = pre[1][0].toLowerCase() === 't';
      text = text.slice(pre[0].length);
    }
    if (text.trim()) session!.chat(text, toTeam);
    shut();
  };
  const open = () => {
    if (!session) return hud.message('Chat is for online games', 'info');
    if (session.observer) return hud.message('Watchers listen: they cannot speak to the players', 'info');
    if (close) return;
    team = team && hasAllies();
    label();
    bar.classList.remove('hidden');
    close = pushLayer({
      el: bar,
      back: shut,
      initial: input,
      key: (e) => {
        if (e.key === 'Enter') return send(), true;
        if (e.key === 'Tab') {
          if (hasAllies()) team = !team;
          label();
          return true;
        }
        return false;
      },
    });
  };

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Enter' || layersOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (game.state === 'won' || game.state === 'lost') return;
      e.preventDefault();
      open();
    },
    { signal },
  );

  if (session)
    session.onChat = (l: ChatLine) => {
      if (signal.aborted) return;
      const el = document.createElement('div');
      el.className = `chat-line${l.team ? ' team' : ''}`;
      const who = document.createElement('b');
      who.textContent = `${l.name}${l.team ? ' (allies)' : ''}: `;
      who.style.color = TEAM_CSS[l.side];
      el.append(who, document.createTextNode(l.text));
      hud.notice(el, LIFE);
      game.sound.play('click');
    };
}
