/**
 * The shell around the game: interface sounds for every control, the settings dialog, confirmation
 * prompts and the loading card. Shared by the main menu and the in-game HUD.
 */
import type { Sound } from '../audio/Sound';
import { setSetting, settings, type Settings } from '../core/settings';

let current: () => Sound | null = () => null;
let installed = false;

/**
 * One delegated hook gives every button, card and command a hover tick and a click, so menus,
 * dialogs and the HUD sound alike. `get` returns whichever game's sound bank is live.
 */
export function installUiSounds(get: () => Sound | null) {
  current = get;
  if (installed) return;
  installed = true;
  const SEL = 'button, .fcard, .cmd, .chip, [data-snd]';
  let over: Element | null = null;
  document.addEventListener('pointerover', (e) => {
    const t = (e.target as Element | null)?.closest(SEL) ?? null;
    if (t === over) return;
    over = t;
    if (!t || (t as HTMLButtonElement).disabled || t.classList.contains('empty') || t.classList.contains('off')) return;
    current()?.play('uiHover');
  });
  document.addEventListener(
    'click',
    (e) => {
      const t = (e.target as Element | null)?.closest('button, .fcard, [data-snd]');
      // the HUD's own controls already make their command sounds
      if (!t || t.closest('.hud') || (t as HTMLElement).dataset.snd === 'none') return;
      current()?.play(t.classList.contains('close') || t.classList.contains('back') ? 'uiBack' : 'uiSelect');
    },
    true,
  );
}

function modal(inner: string, cls = '') {
  const el = document.createElement('div');
  el.className = `modal shell-modal ${cls}`;
  el.innerHTML = `<div class="panel">${inner}</div>`;
  document.body.appendChild(el);
  return el;
}

/** Settings: volumes and camera scrolling, saved between visits. */
export function openSettings(onClose?: () => void) {
  const slider = (k: keyof Settings, label: string, max = 1, step = 0.05) =>
    `<label class="set-row"><span>${label}</span><input type="range" min="0" max="${max}" step="${step}" data-k="${k}" value="${settings[k]}"/><b data-v="${k}"></b></label>`;
  const el = modal(
    `<h2>Settings</h2>
    <div class="set-group"><h3>Sound</h3>
      ${slider('master', 'Master volume')}
      ${slider('music', 'Music')}
      ${slider('sfx', 'Effects')}
      ${slider('voices', 'Voices')}
    </div>
    <div class="set-group"><h3>Camera</h3>
      ${slider('scrollSpeed', 'Scroll speed', 2, 0.1)}
      <label class="set-row check"><span>Scroll at the screen edge</span><input type="checkbox" data-k="edgeScroll" ${settings.edgeScroll ? 'checked' : ''}/></label>
    </div>
    <p class="set-note">WASD or the arrow keys scroll · wheel to zoom · zoom out past the widest view (or press Tab) for the war table</p>
    <button class="close primary">Done</button>`,
    'settings',
  );
  const show = () =>
    el.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => {
      const k = b.dataset.v as keyof Settings;
      const v = settings[k] as number;
      b.textContent = k === 'scrollSpeed' ? `${v.toFixed(1)}×` : `${Math.round(v * 100)}%`;
    });
  show();
  el.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) => {
    inp.oninput = () => {
      setSetting(inp.dataset.k as 'master', Number(inp.value));
      show();
    };
    // a sample of the effect level as you let go
    inp.onchange = () => current()?.play(inp.dataset.k === 'voices' ? 'ack' : 'uiSelect');
  });
  el.querySelector<HTMLInputElement>('input[type=checkbox]')!.onchange = (e) => setSetting('edgeScroll', (e.target as HTMLInputElement).checked);
  const close = () => {
    el.remove();
    window.removeEventListener('keydown', esc, true);
    onClose?.();
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', esc, true);
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
}

/** A yes / no question before something that can't be undone. */
export function confirmDialog(text: string, yes: string, onYes: () => void) {
  const el = modal(`<h2>${text}</h2><div class="confirm-actions"><button class="danger yes">${yes}</button><button class="close back">Cancel</button></div>`, 'confirm');
  const close = () => {
    el.remove();
    window.removeEventListener('keydown', esc, true);
  };
  const esc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', esc, true);
  el.querySelector<HTMLButtonElement>('.yes')!.onclick = () => {
    close();
    onYes();
  };
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
}

/** The card shown while the realm is generated and painted. */
export function showLoading(text = 'Raising the realm…') {
  const el = document.createElement('div');
  el.className = 'loading-card';
  el.innerHTML = `<div class="logo">Crown</div><div class="lbl">${text}</div><div class="bar"><i></i></div>`;
  document.body.appendChild(el);
  return {
    done() {
      el.classList.add('out');
      setTimeout(() => el.remove(), 500);
    },
  };
}
