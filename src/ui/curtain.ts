/**
 * The handoff between two worlds (src/main.ts `show`). The old world's last frame is held as a still
 * over the screen while the next one builds under it, with a slim bar of real progress and one of the
 * boot loader's lines, then dissolved in a pixel dither from the middle out, onto the new world already
 * running. On the first screen the boot loader (index.html) plays the curtain instead.
 */

interface Boot {
  lines: string[];
  marks: Record<string, number>;
  at(stage: 'art' | 'vale' | 'paint', f?: number): void;
  done(): void;
}
declare global {
  interface Window {
    crownBoot?: Boot;
  }
}

/** The boot loader, while it is still up. */
export const boot = (): Boot | undefined => (document.getElementById('boot') ? window.crownBoot : undefined);

export interface Curtain {
  /** How far the next screen is built, 0–1. */
  progress(f: number): void;
  /** The next screen is drawn: dissolve onto it. */
  lift(): Promise<void>;
  /** Gone at once (a screen that failed). */
  drop(): void;
}

const LIFT_MS = 650;
/** Dissolve blocks, in CSS pixels: the battle's own art pixel is 2 to 4. */
const BLOCK = 6;

export function curtain(still: HTMLCanvasElement | null): Curtain {
  const b = boot();
  if (b)
    return {
      progress: (f) => b.at('vale', f),
      lift: () => (b.done(), new Promise((r) => setTimeout(r, 600))),
      drop: () => b.done(),
    };
  const el = document.createElement('div');
  el.className = 'curtain';
  const c = still ?? document.createElement('canvas');
  if (!still) {
    c.width = innerWidth;
    c.height = innerHeight;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0c0a08';
    g.fillRect(0, 0, c.width, c.height);
  }
  const lines = window.crownBoot?.lines ?? ['The Vale is being reset'];
  el.innerHTML = `<div class="cu-foot"><p class="cu-line"></p><div class="cu-bar"><i></i></div></div>`;
  el.prepend(c);
  el.querySelector('.cu-line')!.textContent = lines[Math.floor(Math.random() * lines.length)];
  const bar = el.querySelector<HTMLElement>('.cu-bar i')!;
  document.body.appendChild(el);
  let shown = 0;
  return {
    progress(f) {
      shown = Math.max(shown, Math.min(1, f));
      bar.style.transform = `scaleX(${shown})`;
    },
    drop: () => el.remove(),
    lift() {
      el.classList.add('lifting');
      const g = c.getContext('2d')!;
      // blocks clear in order of a Bayer threshold blended with distance from the middle
      const k = c.width / innerWidth;
      const s = Math.max(1, Math.round(BLOCK * k));
      const cols = Math.ceil(c.width / s),
        rows = Math.ceil(c.height / s);
      const n = cols * rows;
      const key = new Float32Array(n);
      const order = new Uint32Array(n);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const d = Math.hypot((x / cols - 0.5) * 1.6, y / rows - 0.5);
          key[i] = 0.55 * (bayer8(x, y) / 64) + 0.45 * Math.min(1, d / 0.85);
          order[i] = i;
        }
      order.sort((a, b) => key[a] - key[b]);
      const t0 = performance.now();
      let done = 0;
      return new Promise((resolve) => {
        const step = () => {
          const t = Math.min(1, (performance.now() - t0) / LIFT_MS);
          const to = Math.floor(n * t * t * (3 - 2 * t));
          for (; done < to; done++) {
            const i = order[done];
            g.clearRect((i % cols) * s, Math.floor(i / cols) * s, s, s);
          }
          if (t < 1) return void requestAnimationFrame(step);
          el.remove();
          resolve();
        };
        requestAnimationFrame(step);
      });
    },
  };
}

/** The 8×8 ordered-dither matrix, 0–63. */
function bayer8(x: number, y: number) {
  let v = 0;
  for (let bit = 0; bit < 3; bit++) {
    const xb = (x >> bit) & 1,
      yb = (y >> bit) & 1;
    v |= (((xb ^ yb) << 1) | yb) << (2 * (2 - bit));
  }
  return v;
}
