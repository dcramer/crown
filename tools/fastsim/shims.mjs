/**
 * Just enough of a browser for a headless Game in Node: elements that take any call, 2D canvases
 * whose pixels are zeros, a window that never fires an event, an animation frame that never comes.
 * Only presentation touches these (art baking, the renderer's canvas, listeners), and the hash check
 * (`tools/balance.mjs --check`) proves the sim plays the same as in Chromium.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './png.mjs';
import { root } from './build.mjs';

const noop = () => {};

/** An object that takes any call or field: methods are no-ops, fields remember what was set. */
function anything(base = {}) {
  return new Proxy(base, {
    get: (t, k) => (k in t ? t[k] : k === Symbol.toPrimitive || k === 'then' ? undefined : noop),
    set: (t, k, v) => ((t[k] = v), true),
  });
}

const imageData = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) });

function ctx2d(canvas) {
  // a whole image drawn at the origin is kept, so reading the sheets back (src/pixel/mw.ts) gets the art
  let drawn = null;
  return anything({
    canvas,
    createImageData: (w, h) => (typeof w === 'object' ? imageData(w.width, w.height) : imageData(w, h)),
    drawImage: (img, x, y) => {
      if (img?.pixels?.data && !x && !y) drawn = img.pixels;
    },
    getImageData: (x, y, w, h) => (drawn && !x && !y && w === canvas.width && h === canvas.height ? { width: w, height: h, data: drawn.data } : imageData(w, h)),
    measureText: (s) => ({ width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    createLinearGradient: () => anything(),
    createRadialGradient: () => anything(),
    createPattern: () => anything(),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  });
}

function element(tag) {
  const el = anything({
    tagName: String(tag).toUpperCase(),
    nodeName: String(tag).toUpperCase(),
    style: anything(),
    dataset: {},
    children: [],
    childNodes: [],
    classList: anything({ contains: () => false }),
    width: 300,
    height: 150,
    clientWidth: 800,
    clientHeight: 600,
    offsetWidth: 800,
    offsetHeight: 600,
    textContent: '',
    innerHTML: '',
    appendChild: (c) => c,
    removeChild: (c) => c,
    insertBefore: (c) => c,
    querySelector: () => null,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0 }),
    getAttribute: () => null,
    hasAttribute: () => false,
    contains: () => false,
  });
  let ctx = null;
  el.getContext = (kind) => (kind === '2d' ? (ctx ??= ctx2d(el)) : null);
  el.toDataURL = () => 'data:,';
  return el;
}

export function installShims() {
  const g = globalThis;
  if (g.document) return;
  const body = element('body');
  g.document = anything({
    body,
    head: element('head'),
    documentElement: element('html'),
    createElement: element,
    createElementNS: (_ns, t) => element(t),
    createTextNode: () => element('#text'),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    visibilityState: 'hidden',
    hidden: true,
    fonts: anything({ ready: Promise.resolve() }),
  });
  g.window = g;
  g.innerWidth = 800;
  g.innerHeight = 600;
  g.devicePixelRatio = 1;
  g.addEventListener = noop;
  g.removeEventListener = noop;
  g.dispatchEvent = noop;
  g.requestAnimationFrame = () => 0;
  g.cancelAnimationFrame = noop;
  g.matchMedia = () => anything({ matches: false });
  g.getComputedStyle = () => anything({ getPropertyValue: () => '' });
  const store = new Map();
  g.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), clear: () => store.clear(), key: () => null, length: 0 };
  g.sessionStorage = g.localStorage;
  g.HTMLElement = class {};
  g.HTMLCanvasElement = class {};
  g.HTMLImageElement = class {};
  g.ImageData = class {
    constructor(a, b, c) {
      return typeof a === 'number' ? imageData(a, b) : { data: a, width: b, height: c ?? a.length / 4 / b };
    }
  };
  // images load from public/ and decode at once (the art sheets: src/pixel/mw.ts)
  g.Image = class {
    width = 0;
    height = 0;
    pixels = null;
    onload = null;
    onerror = null;
    set src(url) {
      queueMicrotask(() => {
        try {
          this.pixels = decodePng(readFileSync(join(root, 'public', decodeURIComponent(String(url).replace(/^\//, '')))));
          this.width = this.pixels.width;
          this.height = this.pixels.height;
        } catch (e) {
          this.onerror?.(e);
          return;
        }
        this.onload?.();
      });
    }
  };
  g.OffscreenCanvas = class {
    constructor(w, h) {
      const el = element('canvas');
      el.width = w;
      el.height = h;
      return el;
    }
  };
  g.AudioContext = class {};
  g.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  if (!g.navigator?.userAgent) Object.defineProperty(g, 'navigator', { value: { userAgent: 'node', language: 'en', languages: ['en'], hardwareConcurrency: 1 }, configurable: true });
}
