import * as THREE from 'three';

const quad = new THREE.PlaneGeometry(1, 1);

/**
 * Instanced quads, their per-instance data interleaved in one buffer. Three buffers take turns, one a frame:
 * rewriting a buffer the GPU may still be drawing from stalled ANGLE for ~50 µs an upload.
 */
export class QuadBatch {
  readonly mesh: THREE.Mesh;
  private sets: { geo: THREE.InstancedBufferGeometry; buf: THREE.InstancedInterleavedBuffer }[] = [];
  private k = 0;
  /** This frame's instance data: `stride` floats an instance. */
  d: Float32Array<ArrayBufferLike> = new Float32Array(0);
  n = 0;
  constructor(
    scene: THREE.Scene,
    mat: THREE.ShaderMaterial,
    private layout: [string, number][],
  ) {
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = quad.index;
      geo.setAttribute('position', quad.getAttribute('position'));
      geo.setAttribute('uv', quad.getAttribute('uv'));
      this.sets.push({ geo, buf: this.grow(geo, 64) });
    }
    this.mesh = new THREE.Mesh(this.sets[0].geo, mat);
    this.mesh.frustumCulled = false;
    // sorts first among its renderOrder (the far north): the instances' own order and the depth test, not
    // three.js's sort, settle what lies over what inside a batch, and other things at the same order land on top
    this.mesh.position.set(0, 0, -1e4);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
    scene.add(this.mesh);
    this.begin();
  }
  get stride() {
    return this.layout.reduce((a, [, n]) => a + n, 0);
  }
  private grow(geo: THREE.InstancedBufferGeometry, cap: number, old?: Float32Array) {
    const stride = this.stride;
    const data = new Float32Array(cap * stride);
    if (old) data.set(old);
    const buf = new THREE.InstancedInterleavedBuffer(data, stride).setUsage(THREE.DynamicDrawUsage);
    let off = 0;
    for (const [name, size] of this.layout) {
      geo.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, size, off));
      off += size;
    }
    // three.js caches an instanced geometry's capacity the first time it draws it and clamps every later draw to
    // it, cleared only on dispose: grown without this, a batch drew its first capacity's worth for good (the woods
    // past the first 1,024 trees painted went bare, 2026-12-10)
    delete (geo as { _maxInstanceCount?: number })._maxInstanceCount;
    return buf;
  }
  /** Start this frame's instances, in the next buffer of the three. */
  begin() {
    this.k = (this.k + 1) % 3;
    this.d = this.sets[this.k].buf.array as Float32Array;
    this.n = 0;
  }
  /** The index of a new instance (the buffer grown as needed). */
  next(): number {
    const set = this.sets[this.k];
    if ((this.n + 1) * set.buf.stride > this.d.length) {
      set.buf = this.grow(set.geo, (this.d.length / set.buf.stride) * 2, this.d);
      this.d = set.buf.array as Float32Array;
    }
    return this.n++;
  }
  /** Upload the instances written this frame. */
  finish() {
    const set = this.sets[this.k];
    this.mesh.geometry = set.geo;
    set.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    set.buf.clearUpdateRanges();
    set.buf.addUpdateRange(0, this.n * set.buf.stride);
    set.buf.needsUpdate = true;
  }
}
