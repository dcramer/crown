/**
 * The pause key (Pause/Break, rebindable). A local game stops under a "Paused" banner until the key
 * comes again; a dialog that pauses (./layer.ts) holds it too, and closing the dialog leaves the
 * player's own pause in place. A lockstep match (online, or a replay's driver) never pauses here.
 */
import type { Game } from '../core/Game';
import { bound, keyLabel } from './keybinds';

export function pauseControl(game: Game, root: HTMLElement, notice: (text: string) => void) {
  const banner = document.createElement('div');
  banner.className = 'pause-banner hidden';
  root.append(banner);
  let held = false,
    mine = false;
  const apply = () => {
    game.setPaused(held || mine);
    game.rig.held = held || mine;
    banner.innerHTML = `Paused<small>${keyLabel(bound('pause'))} to resume</small>`;
    banner.classList.toggle('hidden', !mine);
  };
  return {
    /** The layer stack's pause hook: a pausing dialog is open. */
    layer(on: boolean) {
      held = on;
      apply();
    },
    toggle() {
      if (game.opts.online) return notice('An online match runs on for everyone: it cannot be paused');
      if (game.lockstep || game.state === 'won' || game.state === 'lost') return;
      mine = !mine;
      apply();
    },
    get paused() {
      return mine;
    },
  };
}
