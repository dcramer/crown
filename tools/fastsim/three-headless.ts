/**
 * Three.js for the Node sim: everything as is, except a WebGLRenderer that never touches a GPU. A
 * headless game builds a renderer it never draws with; in Node there is no WebGL to build it on.
 * The bundle aliases `three` to this module (tools/fastsim/build.mjs).
 */
// @ts-expect-error: the real three, past the alias
export * from '../../node_modules/three/build/three.module.js';

const noop = () => {};
export class WebGLRenderer {
  domElement = (globalThis as unknown as { document: { createElement(t: string): unknown } }).document.createElement('canvas');
  capabilities = { isWebGL2: true, maxTextureSize: 4096, getMaxAnisotropy: () => 1 };
  info = { render: {}, memory: {} };
  outputColorSpace = '';
  toneMapping = 0;
  constructor() {
    // any other call (setRenderTarget, render, compile, …) is a no-op
    return new Proxy(this, { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) });
  }
}
