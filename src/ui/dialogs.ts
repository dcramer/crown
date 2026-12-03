/**
 * The shell around the game: interface sounds for every control, the settings dialog, confirmation
 * prompts and the loading card. Shared by the main menu and the in-game HUD.
 */
import type { Sound } from '../audio/Sound';
import { onSettings, setSetting, settings, type Settings } from '../core/settings';
import { ACTIONS, assign, bound, gridKeys, keyLabel, keyWord, orderKey, resetKeys, setGridKeys, setWasdKeys, slotId, wasdKeys, type Action, type Binding } from './keybinds';
import { pushLayer } from './layer';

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

let settingsOpen: (() => void) | null = null;

/**
 * The chrome's size as drawn (style.css zooms the HUD by --ui-scale): the setting, held down so the
 * console always lays out at least 1280 px wide, or its centre panel crowds and overlaps.
 */
let drawnScale = 1;
export const uiScale = () => drawnScale;
/**
 * Auto (the setting's 0): the chrome keeps its share of the screen, as SC2's and AoE IV's do at 100%:
 * its height over 1080 (1.33 at 1440p, 2 at 2160p). Quarter steps (1.25 at 1440p) left it small.
 */
const autoScale = () => Math.max(1, Math.round((window.innerHeight / 1080) * 100) / 100);
const scaleUi = () => {
  drawnScale = Math.max(UI_SIZES[0], Math.min(settings.uiScale || autoScale(), window.innerWidth / 1280));
  document.documentElement.style.setProperty('--ui-scale', String(drawnScale));
};

/** The palette is fixed at load (pixel/palette.ts), so the dialog says when a change waits for the next one. */
const cbAtLoad = settings.colourBlind;
/** The frame art is pixel art: 100% and 150% land its pixels whole; 85% and 125% soften it a little. */
const UI_SIZES = [0.85, 1, 1.25, 1.5];
const pct = (v: number) => `${Math.round(v * 100)}%`;
scaleUi();
onSettings(scaleUi);
window.addEventListener('resize', scaleUi);

/** Settings: sound, camera, the interface and the keys, saved between visits. One at a time. */
export function openSettings(onClose?: () => void) {
  if (settingsOpen) return;
  const slider = (k: keyof Settings, label: string, max = 1, step = 0.05) =>
    `<label class="set-row"><span>${label}</span><input type="range" min="0" max="${max}" step="${step}" data-k="${k}" value="${settings[k]}"/><b data-v="${k}"></b></label>`;
  const check = (k: keyof Settings, label: string) => `<label class="set-row check"><span>${label}</span><input type="checkbox" data-k="${k}" ${settings[k] ? 'checked' : ''}/></label>`;
  const choice = (name: string, label: string, opts: [string, string][], on: string) =>
    `<div class="set-row choice"><span>${label}</span><div class="seg" data-seg="${name}">${opts.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v === on}">${t}</button>`).join('')}</div></div>`;
  const el = modal(
    `<h2>Settings</h2>
    <div class="set-cols"><div>
    <div class="set-group"><h3>Sound</h3>
      ${slider('master', 'Master volume')}
      ${slider('music', 'Music')}
      ${slider('sfx', 'Effects')}
      ${slider('voices', 'Voices')}
    </div>
    <div class="set-group"><h3>Camera</h3>
      ${slider('scrollSpeed', 'Scroll speed', 2, 0.1)}
      ${check('edgeScroll', 'Scroll at the screen edge')}
    </div>
    <div class="set-group"><h3>Interface</h3>
      ${choice('uiScale', 'Interface size', [['0', 'Auto'], ...UI_SIZES.map((v): [string, string] => [String(v), pct(v)])], settings.uiScale ? String(UI_SIZES.reduce((a, b) => (Math.abs(b - settings.uiScale) < Math.abs(a - settings.uiScale) ? b : a))) : '0')}
      <p class="set-note size-note hidden"></p>
      ${choice('healthBars', 'Health bars', [['damaged', 'Selected &amp; hurt'], ['wounded', 'Hurt'], ['always', 'Always'], ['never', 'Never']], settings.healthBars)}
      ${check('colourBlind', 'Colour-blind side colours')}
      <p class="set-note cb-note${settings.colourBlind === cbAtLoad ? ' hidden' : ''}">Side colours change the next time Crown loads.</p>
    </div>
    </div><div class="set-group keys"><h3>Keys</h3>
      ${choice('preset', 'Hotkeys', [['standard', 'Standard'], ['wasd', 'WASD camera']], wasdKeys() ? 'wasd' : 'standard')}
      <p class="set-note preset-note"></p>
      ${choice('grid', 'Command card', [['name', 'By name'], ['grid', 'By position']], gridKeys() ? 'grid' : 'name')}
      <div class="key-slots"></div>
      <div class="key-list"></div>
      <p class="set-note key-note">Click a key, then press the new one. Taking a key another shortcut holds swaps the two.</p>
      <button class="key-reset">Reset keys</button>
    </div></div>
    <p class="set-note scroll-note"><span class="scroll-keys"></span> scroll · 1–9 recall groups · wheel to zoom · zoom out past the widest view (or press <kbd>${keyWord(keyLabel(bound('warTable')))}</kbd>) for the war table</p>
    <button class="close primary">Done</button>`,
    'settings',
  );
  const show = () =>
    el.querySelectorAll<HTMLElement>('b[data-v]').forEach((b) => {
      const k = b.dataset.v as keyof Settings;
      const v = settings[k] as number;
      b.textContent = k === 'scrollSpeed' ? `${v.toFixed(1)}×` : pct(v);
    });
  show();
  el.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((inp) => {
    inp.oninput = () => {
      setSetting(inp.dataset.k as 'master', Number(inp.value));
      show();
    };
    // a sample of the effect level as you let go
    inp.onchange = () => (inp.dataset.k === 'voices' ? current()?.sampleCall() : current()?.play('uiSelect'));
  });
  el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach((inp) => {
    inp.onchange = () => {
      setSetting(inp.dataset.k as 'edgeScroll', inp.checked);
      el.querySelector('.cb-note')!.classList.toggle('hidden', settings.colourBlind === cbAtLoad);
    };
  });
  const seg = (name: string, pick: (v: string) => void) =>
    el.querySelectorAll<HTMLButtonElement>(`[data-seg=${name}] button`).forEach((b, _, all) => {
      b.onclick = () => {
        all.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        pick(b.dataset.v!);
      };
    });
  seg('healthBars', (v) => setSetting('healthBars', v as Settings['healthBars']));
  const sizeNote = () => {
    const n = el.querySelector<HTMLElement>('.size-note')!;
    n.textContent = `Held at ${pct(uiScale())} on a screen this narrow.`;
    n.classList.toggle('hidden', !settings.uiScale || uiScale() >= settings.uiScale - 0.001);
  };
  sizeNote();
  seg('uiScale', (v) => {
    setSetting('uiScale', Number(v));
    sizeNote();
  });
  seg('grid', (v) => {
    setGridKeys(v === 'grid');
    drawKeys();
  });
  // what the preset means, in its own keys (the card and the codex read the same table)
  const presetNote = () => {
    const scroll = wasdKeys() ? 'WASD, the arrow keys and the screen edge' : 'The arrow keys and the screen edge';
    el.querySelector('.preset-note')!.textContent = `${orderKey('attack')} attacks, ${orderKey('stop')} stops, ${orderKey('stand')} holds, ${orderKey('patrol')} patrols, ${orderKey('move')} moves. ${scroll} scroll.`;
    el.querySelector('.scroll-keys')!.textContent = scroll;
  };
  presetNote();
  seg('preset', (v) => {
    setWasdKeys(v === 'wasd');
    presetNote();
  });

  // ---- keys
  const note = el.querySelector<HTMLElement>('.key-note')!;
  const keyBtn = (id: string, label: string) => `<button class="key" data-id="${id}" title="${label}">${keyWord(keyLabel(bound(id as Binding)))}</button>`;
  const drawKeys = () => {
    el.querySelector('.key-list')!.innerHTML = (Object.keys(ACTIONS) as Action[]).map((a) => `<div class="set-row key-row"><span>${ACTIONS[a][0]}</span>${keyBtn(a, ACTIONS[a][0])}</div>`).join('');
    const slots = el.querySelector<HTMLElement>('.key-slots')!;
    slots.classList.toggle('hidden', !gridKeys());
    slots.innerHTML = Array.from({ length: 9 }, (_, i) => keyBtn(slotId(i), `Card slot ${i + 1}`)).join('');
    el.querySelectorAll<HTMLButtonElement>('button.key').forEach((b) => (b.onclick = () => capture(b.dataset.id!, b.title)));
  };
  // waiting for a key is a layer of its own: Esc backs out of it, and every other key is the answer
  const capture = (id: string, label: string) => {
    const ask = document.createElement('div');
    ask.className = 'modal shell-modal key-capture';
    ask.innerHTML = `<div class="panel"><h2>${label}</h2><p>Press a key · Esc to keep <kbd>${keyWord(keyLabel(bound(id as Binding)))}</kbd></p></div>`;
    document.body.appendChild(ask);
    const done = () => {
      ask.remove();
      pop();
    };
    const pop = pushLayer({
      el: ask,
      back: done,
      key: (e) => {
        if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return true;
        const r = assign(id as Binding, e.code);
        done();
        const kb = (c: string) => `<kbd>${keyWord(keyLabel(c))}</kbd>`;
        if (!r.ok) note.textContent = `${r.why}.`;
        else note.innerHTML = r.swapped ? `${label}: ${kb(e.code)}. ${nameOf(r.swapped)} moved to ${kb(bound(r.swapped))}.` : `${label}: ${kb(e.code)}.`;
        note.classList.toggle('warn', !r.ok || !!r.swapped);
        drawKeys();
        return true;
      },
    });
  };
  const nameOf = (id: string) => (id in ACTIONS ? ACTIONS[id as Action][0] : `Card slot ${Number(id.slice(4)) + 1}`);
  el.querySelector<HTMLButtonElement>('.key-reset')!.onclick = () => {
    resetKeys();
    el.querySelectorAll<HTMLButtonElement>('[data-seg=grid] button').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.v === 'name')));
    el.querySelectorAll<HTMLButtonElement>('[data-seg=preset] button').forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.v === 'standard')));
    presetNote();
    note.textContent = 'Every key is back to its default.';
    note.classList.remove('warn');
    drawKeys();
  };
  drawKeys();

  const close = () => {
    el.remove();
    pop();
    settingsOpen = null;
    onClose?.();
  };
  const pop = pushLayer({ el, back: close, pauses: true });
  settingsOpen = close;
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
}

/** A yes / no question before something that can't be undone. */
export function confirmDialog(text: string, yes: string, onYes: () => void) {
  // the question is the title, what follows it the small print: "Leave the battle? Your side surrenders."
  const q = text.indexOf('?') + 1;
  const [title, body] = q > 0 ? [text.slice(0, q), text.slice(q).trim()] : [text, ''];
  const el = modal(`<h2>${title}</h2>${body ? `<p class="confirm-body">${body}</p>` : ''}<div class="confirm-actions"><button class="danger yes">${yes}</button><button class="close back">Cancel</button></div>`, 'confirm');
  const close = () => {
    el.remove();
    pop();
  };
  const pop = pushLayer({ el, back: close, pauses: true, initial: el.querySelector<HTMLElement>('.close') });
  el.querySelector<HTMLButtonElement>('.yes')!.onclick = () => {
    close();
    onYes();
  };
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
}
