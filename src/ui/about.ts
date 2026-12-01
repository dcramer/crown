/**
 * About: who made Crown, what it ships that it didn't make, and which build this is. Modelled on
 * slag's About screen (docs/FROM-SLAG.md): it says first that the game is AI-generated, then the
 * makers, then a credit for every outside asset with its license, then links. The source is
 * private, so there is no source link; the build line and "Copy build info" serve bug reports.
 */
import { BUILD, buildReport, shortCommit } from '../build';

interface Credit {
  /** What it is to the game, since a font's own name says nothing. */
  role: string;
  name: string;
  who?: string;
  license?: string;
  href?: string;
}

const MAKERS: Credit[] = [
  { role: 'Direction', name: 'David Cramer' },
  { role: 'Code, art, sound and story', name: 'Claude', who: 'Anthropic' },
];

/** What Crown ships that it didn't make. public/mw/LICENSE.txt has the sprites' terms. */
const CREDITS: Credit[] = [
  { role: 'Pixel art base', name: 'MiniWorld Sprites', who: 'Shade', license: 'CC0', href: 'https://merchant-shade.itch.io/16x16-mini-world-sprites' },
  { role: 'Display font', name: 'Cinzel', who: 'Natanael Gama', license: 'OFL 1.1', href: 'https://fonts.google.com/specimen/Cinzel' },
  { role: 'Text font', name: 'Alegreya Sans', who: 'Juan Pablo del Peral, Huerta Tipográfica', license: 'OFL 1.1', href: 'https://fonts.google.com/specimen/Alegreya+Sans' },
  { role: '3D engine', name: 'three.js', who: 'its authors', license: 'MIT', href: 'https://threejs.org' },
  { role: 'Terrain noise', name: 'simplex-noise', who: 'Jonas Wagner', license: 'MIT', href: 'https://github.com/jwagner/simplex-noise.js' },
];

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const credit = (c: Credit) =>
  `<li><span class="ab-role">${esc(c.role)}</span><span class="ab-name">${c.href ? `<a href="${c.href}" target="_blank" rel="noopener">${esc(c.name)}</a>` : `<b>${esc(c.name)}</b>`}${c.who ? ` by ${esc(c.who)}` : ''}</span>${c.license ? `<span class="ab-lic">${esc(c.license)}</span>` : ''}</li>`;

let openEl: HTMLElement | null = null;

export function openAbout(opts: { permalink?: boolean; onClose?: () => void } = {}) {
  if (openEl?.isConnected) return;
  const built = new Date(BUILD.time);
  const when = isNaN(built.getTime()) ? BUILD.time : built.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const el = document.createElement('div');
  el.className = 'modal shell-modal about';
  el.innerHTML = `<div class="panel">
    <div class="ab-logo">Crown</div>
    <p class="ab-tag">The War for the Sundered Vale</p>
    <p class="ab-by">Entirely AI-generated</p>
    <h3>Made by</h3><ul class="ab-credits">${MAKERS.map(credit).join('')}</ul>
    <h3>Credits</h3><ul class="ab-credits">${CREDITS.map(credit).join('')}</ul>
    <h3>Build</h3>
    <dl class="ab-build">
      <dt>Version</dt><dd>${esc(BUILD.version)}</dd>
      <dt>Commit</dt><dd>${shortCommit ? esc(shortCommit) : '—'}${BUILD.branch && BUILD.branch !== 'HEAD' ? ` <small>${esc(BUILD.branch)}</small>` : ''}</dd>
      <dt>Built</dt><dd>${esc(when)}</dd>
      <dt>Where</dt><dd>${esc(BUILD.env)}</dd>
    </dl>
    <div class="ab-actions"><button class="copy">Copy build info</button><button class="close primary">Done</button></div>
  </div>`;
  document.body.appendChild(el);
  openEl = el;
  const close = () => {
    el.remove();
    openEl = null;
    window.removeEventListener('keydown', keys, true);
    if (opts.permalink) history.replaceState(null, '', location.pathname + location.search);
    opts.onClose?.();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
    if (e.key !== 'Tab') e.stopPropagation();
  };
  window.addEventListener('keydown', keys, true);
  if (opts.permalink) history.replaceState(null, '', '#about');
  el.querySelector<HTMLButtonElement>('.close')!.onclick = close;
  el.addEventListener('pointerdown', (e) => e.target === el && close());
  const copy = el.querySelector<HTMLButtonElement>('.copy')!;
  copy.onclick = () => {
    const text = buildReport();
    const done = (ok: boolean) => {
      copy.textContent = ok ? 'Copied' : 'Copy failed';
      setTimeout(() => (copy.textContent = 'Copy build info'), 1600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else done(false);
  };
  return { close };
}
